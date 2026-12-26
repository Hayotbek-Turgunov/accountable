"""Shared fixtures.

Sign-in helpers (the records and search tests build on these):

- `client`: a TestClient on the deployed-mode app, signed in as `PERSON_A`. It starts on an empty database.
- `client_as(person=PERSON_B)`: another TestClient on the same app, signed in as that `Person`.
  Make others with `Person(id, email, name)`; `name` may be None.
- `anonymous`: the same app with no token.
- `app`: the deployed-mode app itself, for `dependency_overrides` and `app.state`.
- `signer`: makes test tokens. `signer.token(person, **claims)` signs for the test key set, and a claim
  passed as a keyword replaces the usual one (`exp=...`, `aud="x"`). The app trusts only `signer`'s key.
- `local_app` and `local_client`: the local-mode app, which takes only the local account's tokens.

No test reaches the network: the deployed app's key set is replaced by the test key. The key is an elliptic
curve one, since making an RSA key takes long enough to matter for the one second limit on unit tests.
"""

import time
from dataclasses import dataclass
from datetime import date, datetime
from types import SimpleNamespace

import jwt
import pytest
from app.db import make_engine, migrate, set_engine
from app.main import create_app
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient

TODAY = date(2026, 6, 15)
NOW = datetime(2026, 6, 15, 12, 0, 0)

SUPABASE_URL = "https://test-project.supabase.co"
PUBLISHABLE_KEY = "sb_publishable_test_key"
TEST_KEY_ID = "test-key"


@dataclass(frozen=True)
class Person:
    id: str
    email: str
    name: str | None


PERSON_A = Person("user-a", "ada@example.com", "Ada Lovelace")
PERSON_B = Person("user-b", "grace@example.com", "Grace Hopper")


class Signer:
    """An elliptic curve key pair, and the methods the app's verifier asks a key set for."""

    def __init__(self):
        self.private_key = ec.generate_private_key(ec.SECP256R1())

    def get_signing_key_from_jwt(self, _token: str):
        return SimpleNamespace(key=self.private_key.public_key())

    def token(self, person: Person, signing_key=None, algorithm="ES256", **claims) -> str:
        """A token for the person, valid for an hour unless a claim says otherwise."""
        now = int(time.time())
        payload = {
            "sub": person.id,
            "email": person.email,
            "aud": "authenticated",
            "iss": f"{SUPABASE_URL}/auth/v1",
            "iat": now,
            "exp": now + 3600,
            "user_metadata": {"name": person.name} if person.name else {},
        }
        payload.update(claims)
        payload = {key: value for key, value in payload.items() if value is not None}
        return jwt.encode(payload, signing_key or self.private_key, algorithm=algorithm, headers={"kid": TEST_KEY_ID})


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="session")
def signer() -> Signer:
    return Signer()


@pytest.fixture
def engine(tmp_path, monkeypatch):
    path = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    engine = make_engine(path)
    migrate(engine)
    set_engine(engine)
    yield engine
    engine.dispose()


@pytest.fixture
def settings(monkeypatch):
    """The Supabase settings the deployed app reads. No database address: the tests set the engine themselves."""
    monkeypatch.setenv("SUPABASE_URL", SUPABASE_URL)
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", PUBLISHABLE_KEY)
    monkeypatch.delenv("TEAM_TIME_ZONE", raising=False)


def _fix_the_clock(app) -> None:
    from app.deps import get_now, get_today

    app.dependency_overrides[get_today] = lambda: TODAY
    app.dependency_overrides[get_now] = lambda: NOW


@pytest.fixture
def app(engine, settings, signer):
    """The deployed app, trusting only the test key. The startup (migrations, seed) doesn't run."""
    from app.auth import SupabaseVerifier

    deployed = create_app(local=False)
    deployed.state.token_verifier = SupabaseVerifier(SUPABASE_URL, key_set=signer)
    _fix_the_clock(deployed)
    yield deployed
    deployed.dependency_overrides.clear()


@pytest.fixture
def anonymous(app):
    return TestClient(app)


@pytest.fixture
def client(app, signer):
    return TestClient(app, headers=bearer(signer.token(PERSON_A)))


@pytest.fixture
def client_as(app, signer):
    def make(person: Person = PERSON_B) -> TestClient:
        return TestClient(app, headers=bearer(signer.token(person)))

    return make


@pytest.fixture
def local_app(engine, settings):
    local = create_app(local=True)
    _fix_the_clock(local)
    yield local
    local.dependency_overrides.clear()


@pytest.fixture
def local_client(local_app):
    return TestClient(local_app)


@pytest.fixture
def make(client):
    """Small factories that create records through the API and return the JSON."""

    class Factories:
        def org(self, **fields):
            body = {"name": "Acme", **fields}
            response = client.post("/api/organizations", json=body)
            assert response.status_code == 201, response.text
            return response.json()

        def contact(self, org_id=None, **fields):
            if org_id is None:
                org_id = self.org()["id"]
            body = {"first_name": "Ada", "organization_id": org_id, **fields}
            response = client.post("/api/contacts", json=body)
            assert response.status_code == 201, response.text
            return response.json()

        def deal(self, org_id=None, **fields):
            if org_id is None:
                org_id = self.org()["id"]
            body = {"name": "Big deal", "organization_id": org_id, "value": 1000, **fields}
            response = client.post("/api/deals", json=body)
            assert response.status_code == 201, response.text
            return response.json()

        def activity(self, **fields):
            body = {"type": "note", "description": "Something happened", **fields}
            response = client.post("/api/activities", json=body)
            assert response.status_code == 201, response.text
            return response.json()

    return Factories()
