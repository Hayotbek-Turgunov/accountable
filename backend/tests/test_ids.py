"""IDs too big for Postgres can't belong to any record: a 404 in the URL, a 422 in a body, never a 500."""

import pytest
from app.services import records

BIG = 10**30
LARGEST_POSTGRES_INTEGER = 2**31 - 1


@pytest.mark.parametrize(
    "method, path",
    [
        ("GET", f"/api/organizations/{BIG}"),
        ("PATCH", f"/api/organizations/{BIG}"),
        ("DELETE", f"/api/organizations/{BIG}"),
        ("GET", f"/api/organizations/{BIG}/delete-impact"),
        ("GET", f"/api/contacts/{BIG}"),
        ("PATCH", f"/api/contacts/{BIG}"),
        ("DELETE", f"/api/contacts/{BIG}"),
        ("GET", f"/api/contacts/{BIG}/delete-impact"),
        ("GET", f"/api/deals/{BIG}"),
        ("PATCH", f"/api/deals/{BIG}"),
        ("DELETE", f"/api/deals/{BIG}"),
        ("GET", f"/api/deals/{BIG}/delete-impact"),
        ("POST", f"/api/deals/{BIG}/move"),
        ("PATCH", f"/api/activities/{BIG}"),
        ("DELETE", f"/api/activities/{BIG}"),
    ],
)
def test_big_id_in_the_url_is_not_found(client, method, path):
    body = {"stage": "new", "index": 0} if path.endswith("/move") else {} if method == "PATCH" else None
    response = client.request(method, path, json=body)
    assert response.status_code == 404, response.text


def test_big_ids_in_a_body_are_field_errors(client, make):
    org = make.org()
    deal = make.deal(org["id"])
    contact = make.contact(org["id"])

    cases = [
        ("POST", "/api/contacts", {"first_name": "A", "organization_id": BIG}, "organization_id"),
        ("PATCH", f"/api/contacts/{contact['id']}", {"organization_id": BIG}, "organization_id"),
        ("POST", "/api/deals", {"name": "D", "organization_id": BIG}, "organization_id"),
        ("POST", "/api/deals", {"name": "D", "organization_id": org["id"], "contact_id": BIG}, "contact_id"),
        ("PATCH", f"/api/deals/{deal['id']}", {"contact_id": BIG}, "contact_id"),
        ("POST", "/api/activities", {"description": "x", "deal_id": BIG}, "deal_id"),
        ("POST", "/api/activities", {"description": "x", "contact_id": BIG}, "contact_id"),
    ]
    for method, path, body, field in cases:
        response = client.request(method, path, json=body)
        assert response.status_code == 422, (path, body, response.text)
        assert field in response.json()["errors"], (path, body, response.text)


def test_the_largest_id_postgres_stores_is_the_limit(client):
    assert records.MAX_ID == LARGEST_POSTGRES_INTEGER
    assert client.get(f"/api/organizations/{LARGEST_POSTGRES_INTEGER}").status_code == 404
    just_over = LARGEST_POSTGRES_INTEGER + 1
    assert client.get(f"/api/organizations/{just_over}").status_code == 404
    body = {"first_name": "A", "organization_id": just_over}
    assert client.post("/api/contacts", json=body).status_code == 422


def test_a_deal_worth_a_trillion_dollars_is_saved_and_read_back_unchanged(client, make):
    deal = make.deal(value=1_000_000_000_000)
    assert deal["value"] == 1_000_000_000_000
    assert client.get(f"/api/deals/{deal['id']}").json()["value"] == 1_000_000_000_000
    assert client.get("/api/deals").json()[0]["value"] == 1_000_000_000_000
    org = client.get(f"/api/organizations/{deal['organization_id']}").json()
    assert org["open_value"] == 1_000_000_000_000
    assert client.get("/api/dashboard").json()["open_pipeline"]["value"] == 1_000_000_000_000
