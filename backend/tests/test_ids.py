"""IDs too big for SQLite can't belong to any record: a 404 in the URL, a 422 in a body, never a 500."""

import pytest

BIG = 10**30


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
