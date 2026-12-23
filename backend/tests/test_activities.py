def test_log_on_a_contact(client, make):
    contact = make.contact()
    activity = make.activity(contact_id=contact["id"], type="call", description="Discovery call")
    assert activity["record"] == {"kind": "contact", "id": contact["id"], "name": "Ada"}
    assert activity["occurred_at"] == "2026-06-15T12:00:00"
    assert activity["locked"] is False
    timeline = client.get(f"/api/contacts/{contact['id']}").json()["timeline"]
    assert [t["description"] for t in timeline] == ["Discovery call"]


def test_log_on_a_deal_with_a_follow_up(client, make):
    deal = make.deal()
    activity = make.activity(
        deal_id=deal["id"], type="email", description="Sent pricing", follow_up_date="2026-06-20"
    )
    assert activity["follow_up_state"] == "upcoming"
    assert activity["record"]["kind"] == "deal"
    assert client.get(f"/api/deals/{deal['id']}").json()["timeline"][0]["id"] == activity["id"]


def test_exactly_one_of_contact_or_deal(client, make):
    contact = make.contact()
    deal = make.deal()
    neither = client.post("/api/activities", json={"type": "note", "description": "x"})
    both = client.post(
        "/api/activities",
        json={"type": "note", "description": "x", "contact_id": contact["id"], "deal_id": deal["id"]},
    )
    assert neither.status_code == 422
    assert both.status_code == 422


def test_validation(client, make):
    contact = make.contact()
    for body, field in [
        ({"description": "  "}, "description"),
        ({"description": "x", "type": "stage_change"}, "type"),
        ({"description": "x", "type": "fax"}, "type"),
        ({"description": "x", "follow_up_date": "soon"}, "follow_up_date"),
    ]:
        response = client.post("/api/activities", json={"contact_id": contact["id"], **body})
        assert response.status_code == 422, body
        assert field in response.json()["errors"], body


def test_edit_mark_done_and_delete(client, make):
    contact = make.contact()
    activity = make.activity(contact_id=contact["id"], description="Old", follow_up_date="2026-06-10")
    assert activity["follow_up_state"] == "overdue"

    edited = client.patch(f"/api/activities/{activity['id']}", json={"description": "New", "type": "call"}).json()
    assert edited["description"] == "New" and edited["type"] == "call"

    done = client.patch(f"/api/activities/{activity['id']}", json={"done": True}).json()
    assert done["done"] is True and done["follow_up_state"] == "done"

    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert client.get(f"/api/contacts/{contact['id']}").json()["timeline"] == []
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 404


def test_stage_change_entries_are_locked(client, make):
    deal = make.deal()
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    entry = client.get(f"/api/deals/{deal['id']}").json()["timeline"][0]
    assert entry["type"] == "stage_change" and entry["locked"] is True

    assert client.patch(f"/api/activities/{entry['id']}", json={"description": "Edited"}).status_code == 409
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 409
    assert client.get(f"/api/deals/{deal['id']}").json()["timeline"][0]["description"] == "Moved from New to Qualified"
