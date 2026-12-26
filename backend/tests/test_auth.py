"""Token checking, the users table and which routes need a token. Nothing here reaches the network."""

import re
import threading
import time
from concurrent.futures import ThreadPoolExecutor

import pytest
from app import tables
from app.auth import User
from app.local_auth import LOCAL_EMAIL, LOCAL_PASSWORD
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from sqlalchemy import select

from tests.conftest import PERSON_A, PERSON_B, PUBLISHABLE_KEY, SUPABASE_URL, Person, bearer


def user_rows(engine) -> list[dict]:
    with engine.connect() as connection:
        return [dict(row) for row in connection.execute(select(tables.users)).mappings()]


def test_a_good_token_gives_the_person(client):
    response = client.get("/api/me")
    assert response.status_code == 200
    assert response.json()["id"] == PERSON_A.id
    assert response.json()["email"] == PERSON_A.email
    assert response.json()["name"] == PERSON_A.name


def test_the_first_request_creates_the_persons_row(client, engine):
    assert user_rows(engine) == []
    client.get("/api/me")
    rows = user_rows(engine)
    assert [(row["id"], row["email"], row["name"]) for row in rows] == [(PERSON_A.id, PERSON_A.email, PERSON_A.name)]


def test_a_second_request_adds_no_second_row(client, engine):
    client.get("/api/me")
    client.get("/api/me")
    assert len(user_rows(engine)) == 1


def test_a_changed_name_and_email_are_updated_on_the_next_request(client, client_as, engine):
    client.get("/api/me")
    renamed = Person(PERSON_A.id, "ada@new.example.com", "Ada King")
    response = client_as(renamed).get("/api/me")
    assert response.json() == {**response.json(), "name": "Ada King", "email": "ada@new.example.com"}
    [row] = user_rows(engine)
    assert (row["name"], row["email"]) == ("Ada King", "ada@new.example.com")


def test_a_name_taken_away_is_cleared(client, client_as, engine):
    client.get("/api/me")
    client_as(Person(PERSON_A.id, PERSON_A.email, None)).get("/api/me")
    assert user_rows(engine)[0]["name"] is None


def test_a_person_with_no_name_is_shown_by_their_email(client_as):
    response = client_as(Person("user-c", "no.name@example.com", None)).get("/api/me")
    assert response.status_code == 200
    assert response.json()["name"] is None


@pytest.mark.parametrize(
    "name, shown",
    [("Ada Lovelace", "Ada Lovelace"), (None, "ada@example.com"), ("", "ada@example.com"), ("   ", "ada@example.com")],
)
def test_the_display_name_is_the_name_else_the_email(name, shown):
    assert User("u1", "ada@example.com", name).display_name == shown


def test_the_name_comes_from_the_accounts_metadata(anonymous, signer):
    for metadata in ({"full_name": "Full Name"}, {"display_name": "Display Name"}, {"name": "Plain Name"}):
        token = signer.token(PERSON_A, user_metadata=metadata)
        response = anonymous.get("/api/me", headers=bearer(token))
        assert response.json()["name"] == next(iter(metadata.values()))


def test_a_token_with_no_metadata_has_no_name(client, signer):
    token = signer.token(PERSON_A, user_metadata=None)
    response = client.get("/api/me", headers=bearer(token))
    assert response.status_code == 200
    assert response.json()["name"] is None


def other_key_token(signer, **claims):
    return signer.token(PERSON_A, signing_key=ec.generate_private_key(ec.SECP256R1()), **claims)


BAD_TOKENS = {
    "a wrong signature": lambda signer: other_key_token(signer),
    "an expired token": lambda signer: signer.token(PERSON_A, exp=int(time.time()) - 60),
    "a wrong audience": lambda signer: signer.token(PERSON_A, aud="someone-else"),
    "a wrong issuer": lambda signer: signer.token(PERSON_A, iss="https://other.supabase.co/auth/v1"),
    "no expiry": lambda signer: signer.token(PERSON_A, exp=None),
    "no subject": lambda signer: signer.token(PERSON_A, sub=None),
    "no email": lambda signer: signer.token(PERSON_A, email=None),
    "garbage": lambda _signer: "not-a-token",
    "a shared secret signature": lambda signer: signer.token(
        PERSON_A, signing_key="a-shared-secret-of-at-least-32-bytes!!", algorithm="HS256"
    ),
}


@pytest.mark.parametrize("make_token", BAD_TOKENS.values(), ids=BAD_TOKENS.keys())
def test_a_bad_token_is_a_401(anonymous, signer, engine, make_token):
    response = anonymous.get("/api/me", headers=bearer(make_token(signer)))
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert user_rows(engine) == []


def test_no_token_is_a_401(anonymous):
    response = anonymous.get("/api/me")
    assert response.status_code == 401
    assert response.json() == {"detail": "Sign in to continue"}


def test_another_kind_of_authorization_is_a_401(anonymous, signer):
    response = anonymous.get("/api/me", headers={"Authorization": f"Basic {signer.token(PERSON_A)}"})
    assert response.status_code == 401


def test_two_first_requests_at_the_same_time_both_succeed(app, signer, engine):
    verifier = app.state.token_verifier
    barrier = threading.Barrier(2)
    verify = verifier.verify

    def verify_together(token):
        claims = verify(token)
        barrier.wait(timeout=5)
        return claims

    verifier.verify = verify_together
    token = signer.token(PERSON_A)

    def first_request(_):
        return TestClient(app, headers=bearer(token)).get("/api/me").status_code

    with ThreadPoolExecutor(2) as pool:
        assert list(pool.map(first_request, range(2))) == [200, 200]
    assert len(user_rows(engine)) == 1


def protected_routes(app) -> list[tuple[str, str]]:
    """Every method and address under /api, from the app's own description of its routes."""
    return [
        (method.upper(), re.sub(r"\{[^}]+\}", "1", path))
        for path, operations in app.openapi()["paths"].items()
        if path.startswith("/api")
        for method in operations
    ]


PUBLIC = {("GET", "/api/health"), ("GET", "/api/config")}


def test_every_api_route_but_the_public_ones_needs_a_token(anonymous, app):
    routes = protected_routes(app)
    assert ("GET", "/api/organizations") in routes
    assert ("POST", "/api/deals/1/move") in routes
    open_routes = []
    for method, path in routes:
        if (method, path) in PUBLIC:
            continue
        response = anonymous.request(method, path, json={})
        if response.status_code != 401:
            open_routes.append((method, path, response.status_code))
    assert open_routes == []


def test_the_public_routes_answer_with_no_token(anonymous, app):
    assert PUBLIC <= set(protected_routes(app))
    for method, path in PUBLIC:
        assert anonymous.request(method, path).status_code == 200


def test_every_local_api_route_but_the_public_ones_needs_a_token(local_client, local_app):
    public = PUBLIC | {("POST", "/api/local/sign-in")}
    routes = protected_routes(local_app)
    assert public <= set(routes)
    open_routes = [
        (method, path)
        for method, path in routes
        if (method, path) not in public and local_client.request(method, path, json={}).status_code != 401
    ]
    assert open_routes == []


def test_an_unknown_api_address_with_no_token_is_still_a_404(anonymous):
    assert anonymous.get("/api/nothing").status_code == 404


def test_the_deployed_config_gives_the_supabase_address_and_key(anonymous):
    response = anonymous.get("/api/config")
    assert response.json() == {
        "mode": "supabase",
        "supabase_url": SUPABASE_URL,
        "supabase_publishable_key": PUBLISHABLE_KEY,
    }


def test_the_config_holds_nothing_secret(anonymous, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql://owner:hunter2@db.example.com/postgres")
    assert "hunter2" not in anonymous.get("/api/config").text


def test_the_local_config_is_local_whatever_the_settings_say(local_client):
    response = local_client.get("/api/config")
    assert response.json() == {"mode": "local", "supabase_url": None, "supabase_publishable_key": None}


def local_sign_in(client, **fields):
    return client.post("/api/local/sign-in", json={"email": LOCAL_EMAIL, "password": LOCAL_PASSWORD, **fields})


def test_the_local_account_gets_a_token_the_local_app_accepts(local_client):
    response = local_sign_in(local_client)
    assert response.status_code == 200
    token = response.json()["access_token"]
    me = local_client.get("/api/me", headers=bearer(token))
    assert me.status_code == 200
    assert me.json()["email"] == LOCAL_EMAIL


@pytest.mark.parametrize("fields", [{"password": "wrong"}, {"email": "someone@example.com"}, {"password": ""}])
def test_the_local_token_is_given_for_the_right_password_only(local_client, fields):
    response = local_sign_in(local_client, **fields)
    assert response.status_code == 401
    assert response.json() == {"detail": "Wrong email or password"}
    assert "access_token" not in response.text


def test_local_sign_in_needs_both_fields(local_client):
    assert local_client.post("/api/local/sign-in", json={"email": LOCAL_EMAIL}).status_code == 422


def test_the_local_app_refuses_a_supabase_token(local_client, signer):
    response = local_client.get("/api/me", headers=bearer(signer.token(PERSON_B)))
    assert response.status_code == 401


def test_the_local_app_refuses_a_local_token_that_has_expired(local_client):
    from app import local_auth

    token = local_auth.make_token()
    expired = local_auth.make_token(expires_in=-10)
    assert local_client.get("/api/me", headers=bearer(token)).status_code == 200
    assert local_client.get("/api/me", headers=bearer(expired)).status_code == 401


def test_the_deployed_app_has_no_local_sign_in(anonymous):
    response = anonymous.post("/api/local/sign-in", json={"email": LOCAL_EMAIL, "password": LOCAL_PASSWORD})
    assert response.status_code == 404


def test_the_deployed_app_refuses_the_local_token(local_client, anonymous):
    token = local_sign_in(local_client).json()["access_token"]
    assert anonymous.get("/api/me", headers=bearer(token)).status_code == 401


def test_the_public_keys_are_fetched_from_the_projects_address_once(signer, monkeypatch, settings):
    from app import auth

    made = []

    class FakeKeyClient:
        def __init__(self, uri, **options):
            made.append(uri)

        get_signing_key_from_jwt = staticmethod(signer.get_signing_key_from_jwt)

    monkeypatch.setattr(auth.jwt, "PyJWKClient", FakeKeyClient)
    verifier = auth.SupabaseVerifier()
    for _ in range(2):
        assert verifier.verify(signer.token(PERSON_A)).id == PERSON_A.id
    assert made == [f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json"]


def test_keys_that_cant_be_fetched_give_a_503_not_a_401_and_say_why(anonymous, app, signer, caplog):
    import jwt

    class Unreachable:
        def get_signing_key_from_jwt(self, _token):
            raise jwt.PyJWKClientConnectionError("no route to host")

    app.state.token_verifier.key_set = Unreachable()
    response = anonymous.get("/api/me", headers=bearer(signer.token(PERSON_A)))
    assert response.status_code == 503
    assert "no route to host" in caplog.text


def test_the_entry_point_decides_which_tokens_are_trusted():
    from app.auth import SupabaseVerifier, verifier_for
    from app.local_auth import LocalVerifier
    from app.main import create_app

    assert isinstance(verifier_for(create_app(local=False)), SupabaseVerifier)
    assert isinstance(verifier_for(create_app(local=True)), LocalVerifier)
