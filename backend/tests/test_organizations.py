def test_create_read_update(client):
    created = client.post(
        "/api/organizations", json={"name": "  Atlas Manufacturing ", "website": "atlas.example", "industry": ""}
    )
    assert created.status_code == 201
    org = created.json()
    assert org["name"] == "Atlas Manufacturing"
    assert org["industry"] is None

    fetched = client.get(f"/api/organizations/{org['id']}").json()
    assert fetched["website"] == "atlas.example"
    assert fetched["contacts"] == [] and fetched["deals"] == [] and fetched["timeline"] == []

    updated = client.patch(f"/api/organizations/{org['id']}", json={"industry": "Manufacturing"}).json()
    assert updated["industry"] == "Manufacturing"
    assert updated["name"] == "Atlas Manufacturing"


def test_list_has_counts_and_open_pipeline(client, make):
    org = make.org(name="Cobalt Finance")
    make.contact(org["id"])
    make.contact(org["id"], first_name="Bo")
    make.deal(org["id"], value=10000)
    make.deal(org["id"], value=5000, stage="proposal")
    make.deal(org["id"], value=99000, stage="won")
    make.org(name="Empty Co")

    rows = {row["name"]: row for row in client.get("/api/organizations").json()}
    assert rows["Cobalt Finance"]["contact_count"] == 2
    assert rows["Cobalt Finance"]["open_deal_count"] == 2
    assert rows["Cobalt Finance"]["open_value"] == 15000
    assert rows["Empty Co"]["contact_count"] == 0
    assert rows["Empty Co"]["open_value"] == 0


def test_search_by_name_website_and_industry(client, make):
    make.org(name="Harbor Logistics", website="harbor.example", industry="Logistics")
    make.org(name="Lumen Health", website="lumen.example", industry="Healthcare")

    def names(q):
        return [row["name"] for row in client.get("/api/organizations", params={"q": q}).json()]

    assert names("harbor") == ["Harbor Logistics"]
    assert names("LUMEN.EXAMPLE") == ["Lumen Health"]
    assert names("health") == ["Lumen Health"]
    assert names("nothing like it") == []
    assert names("%") == []


def test_name_is_required(client):
    response = client.post("/api/organizations", json={"name": "   "})
    assert response.status_code == 422
    assert response.json()["errors"]["name"] == "Enter a name"
    assert client.post("/api/organizations", json={}).status_code == 422


def test_missing_record_is_404(client):
    assert client.get("/api/organizations/999").status_code == 404
    assert client.patch("/api/organizations/999", json={"name": "X"}).status_code == 404
    assert client.delete("/api/organizations/999").status_code == 404


def test_totals_are_whole_numbers(client, make):
    from decimal import Decimal

    from app.services.records import whole

    org = make.org()
    make.deal(org["id"], value=10000)
    value = client.get(f"/api/organizations/{org['id']}").json()["open_value"]
    assert value == 10000 and type(value) is int
    # Postgres SUM gives a decimal, which JSON would turn into text or a float.
    assert whole(Decimal("10000")) == 10000 and type(whole(Decimal("10000"))) is int
    assert whole(None) == 0
