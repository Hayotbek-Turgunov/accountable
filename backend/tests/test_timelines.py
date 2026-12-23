def test_deal_timeline_newest_first(client, make):
    deal = make.deal()
    make.activity(deal_id=deal["id"], description="First", occurred_at="2026-06-01T09:00:00")
    make.activity(deal_id=deal["id"], description="Third", occurred_at="2026-06-10T09:00:00")
    make.activity(deal_id=deal["id"], description="Second", occurred_at="2026-06-05T09:00:00")
    timeline = client.get(f"/api/deals/{deal['id']}").json()["timeline"]
    assert [t["description"] for t in timeline] == ["Third", "Second", "First"]


def test_contact_timeline_includes_their_deals_labelled(client, make):
    org = make.org()
    contact = make.contact(org["id"], first_name="Priya", last_name="Raman")
    deal = make.deal(org["id"], name="Renewal", contact_id=contact["id"])
    make.activity(contact_id=contact["id"], description="Own call", occurred_at="2026-06-01T09:00:00")
    make.activity(deal_id=deal["id"], description="On the deal", occurred_at="2026-06-02T09:00:00")

    timeline = client.get(f"/api/contacts/{contact['id']}").json()["timeline"]
    assert [(t["description"], t["record"]["kind"], t["record"]["name"]) for t in timeline] == [
        ("On the deal", "deal", "Renewal"),
        ("Own call", "contact", "Priya Raman"),
    ]


def test_changing_the_main_contact_moves_the_deal_history(client, make):
    org = make.org()
    first = make.contact(org["id"], first_name="First")
    second = make.contact(org["id"], first_name="Second")
    deal = make.deal(org["id"], contact_id=first["id"])
    make.activity(deal_id=deal["id"], description="Deal note")

    client.patch(f"/api/deals/{deal['id']}", json={"contact_id": second["id"]})
    assert client.get(f"/api/contacts/{first['id']}").json()["timeline"] == []
    assert [t["description"] for t in client.get(f"/api/contacts/{second['id']}").json()["timeline"]] == [
        "Deal note"
    ]


def test_organization_timeline_combines_contacts_and_deals(client, make):
    org = make.org()
    other = make.org(name="Other")
    contact = make.contact(org["id"], first_name="Dana")
    deal = make.deal(org["id"], name="ERP link")
    make.activity(contact_id=contact["id"], description="Contact note", occurred_at="2026-06-03T09:00:00")
    make.activity(deal_id=deal["id"], description="Deal note", occurred_at="2026-06-04T09:00:00")
    make.activity(contact_id=make.contact(other["id"])["id"], description="Elsewhere")

    timeline = client.get(f"/api/organizations/{org['id']}").json()["timeline"]
    assert [(t["description"], t["record"]["name"]) for t in timeline] == [
        ("Deal note", "ERP link"),
        ("Contact note", "Dana"),
    ]
