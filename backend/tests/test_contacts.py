def test_create_requires_an_organization(client):
    response = client.post("/api/contacts", json={"first_name": "Ada"})
    assert response.status_code == 422
    assert response.json()["errors"]["organization_id"] == "Choose an organization"
    response = client.post("/api/contacts", json={"first_name": "Ada", "organization_id": 999})
    assert response.status_code == 422


def test_first_name_required_and_status_defaults_to_lead(client, make):
    org = make.org()
    assert client.post("/api/contacts", json={"organization_id": org["id"]}).status_code == 422
    contact = make.contact(org["id"], last_name="Lovelace")
    assert contact["status"] == "lead"
    assert contact["name"] == "Ada Lovelace"
    assert contact["organization_name"] == "Acme"


def test_invalid_email(client, make):
    org = make.org()
    response = client.post("/api/contacts", json={"first_name": "A", "organization_id": org["id"], "email": "nope"})
    assert response.status_code == 422
    assert "email" in response.json()["errors"]
    assert make.contact(org["id"], email="")["email"] is None


def test_status_filter(client, make):
    org = make.org()
    make.contact(org["id"], first_name="Lea", status="lead")
    make.contact(org["id"], first_name="Quinn", status="qualified")
    make.contact(org["id"], first_name="Cary", status="customer")

    def names(status):
        return [c["first_name"] for c in client.get("/api/contacts", params={"status": status}).json()]

    assert names("lead") == ["Lea"]
    assert names("qualified") == ["Quinn"]
    assert names("customer") == ["Cary"]
    assert len(client.get("/api/contacts").json()) == 3
    assert client.get("/api/contacts", params={"status": "vip"}).status_code == 422


def test_search_by_name_email_and_job_title(client, make):
    org = make.org()
    make.contact(org["id"], first_name="Priya", last_name="Raman", email="priya@cobalt.example", job_title="CFO")
    make.contact(org["id"], first_name="Tomas", last_name="Okafor", job_title="Head of IT")

    def names(q):
        return [c["name"] for c in client.get("/api/contacts", params={"q": q}).json()]

    assert names("priya raman") == ["Priya Raman"]
    assert names("okafor") == ["Tomas Okafor"]
    assert names("cobalt.example") == ["Priya Raman"]
    assert names("head of") == ["Tomas Okafor"]


def test_contact_left_without_organization_can_be_updated_without_one(client, make):
    org = make.org()
    contact = make.contact(org["id"])
    # It has an organization, so it can't be removed by editing.
    assert client.patch(f"/api/contacts/{contact['id']}", json={"organization_id": None}).status_code == 422

    client.delete(f"/api/organizations/{org['id']}")
    response = client.patch(f"/api/contacts/{contact['id']}", json={"phone": "555 0100", "organization_id": None})
    assert response.status_code == 200
    assert response.json()["phone"] == "555 0100"
    assert response.json()["organization_id"] is None
