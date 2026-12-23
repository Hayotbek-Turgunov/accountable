def test_impact_counts(client, make):
    org = make.org()
    contact = make.contact(org["id"])
    make.contact(org["id"])
    deal = make.deal(org["id"], contact_id=contact["id"])
    make.deal(org["id"], contact_id=contact["id"])
    make.activity(contact_id=contact["id"])
    make.activity(contact_id=contact["id"])
    make.activity(deal_id=deal["id"])

    assert client.get(f"/api/organizations/{org['id']}/delete-impact").json() == {"contacts": 2, "deals": 2}
    assert client.get(f"/api/contacts/{contact['id']}/delete-impact").json() == {"activities": 2, "deals": 2}
    assert client.get(f"/api/deals/{deal['id']}/delete-impact").json() == {"activities": 1}
    assert client.get("/api/deals/999/delete-impact").status_code == 404


def test_deleting_an_organization_keeps_and_unlinks_its_records(client, make):
    org = make.org()
    contact = make.contact(org["id"])
    deal = make.deal(org["id"], contact_id=contact["id"])

    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404
    kept_contact = client.get(f"/api/contacts/{contact['id']}").json()
    kept_deal = client.get(f"/api/deals/{deal['id']}").json()
    assert kept_contact["organization_id"] is None and kept_contact["organization_name"] is None
    assert kept_deal["organization_id"] is None and kept_deal["contact_id"] == contact["id"]


def test_deleting_a_contact_deletes_activities_and_clears_main_contact(client, make):
    org = make.org()
    contact = make.contact(org["id"])
    deal = make.deal(org["id"], contact_id=contact["id"])
    make.activity(contact_id=contact["id"])
    deal_note = make.activity(deal_id=deal["id"], description="Stays with the deal")

    assert client.delete(f"/api/contacts/{contact['id']}").status_code == 204
    kept = client.get(f"/api/deals/{deal['id']}").json()
    assert kept["contact_id"] is None
    assert [t["id"] for t in kept["timeline"]] == [deal_note["id"]]
    assert [r["id"] for r in client.get("/api/dashboard").json()["recent"]] == [deal_note["id"]]


def test_deleting_a_deal_deletes_its_activities(client, make):
    org = make.org()
    deal = make.deal(org["id"])
    other = make.deal(org["id"])
    make.activity(deal_id=deal["id"])
    make.activity(deal_id=other["id"], description="Unrelated")

    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404
    assert [r["description"] for r in client.get("/api/dashboard").json()["recent"]] == ["Unrelated"]
    assert client.get(f"/api/deals/{other['id']}").json()["position"] == 0
