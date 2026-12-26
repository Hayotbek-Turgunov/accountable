"""Who added and last changed each record (accounts.md 6.3, S41)."""

from datetime import datetime

from app.tables import activities, contacts, deals, organizations
from sqlalchemy import insert

from tests.conftest import PERSON_A, PERSON_B, Person

ADA = {"id": PERSON_A.id, "name": "Ada Lovelace"}
GRACE = {"id": PERSON_B.id, "name": "Grace Hopper"}
NO_NAME = Person("user-c", "kay@example.com", None)


def authors(record: dict) -> tuple:
    return record["created_by"], record["updated_by"]


def test_creating_each_kind_of_record_sets_both_fields_to_the_person(client, make):
    org = make.org()
    contact = make.contact(org["id"])
    deal = make.deal(org["id"])
    activity = make.activity(deal_id=deal["id"])
    for record in (org, contact, deal, activity):
        assert authors(record) == (ADA, ADA)


def test_the_author_comes_back_on_reads_too(client, make):
    org = make.org()
    make.contact(org["id"])
    make.deal(org["id"])
    for path in ("/api/organizations", "/api/contacts", "/api/deals"):
        assert authors(client.get(path).json()[0]) == (ADA, ADA)
    assert authors(client.get(f"/api/organizations/{org['id']}").json()) == (ADA, ADA)


def test_a_person_with_no_name_is_shown_by_their_email(client_as):
    person = client_as(NO_NAME)
    org = person.post("/api/organizations", json={"name": "Acme"}).json()
    assert org["created_by"] == {"id": NO_NAME.id, "name": "kay@example.com"}


def test_editing_sets_updated_by_and_keeps_created_by(client, client_as, make):
    org = make.org()
    changed = client_as(PERSON_B).patch(f"/api/organizations/{org['id']}", json={"industry": "Retail"}).json()
    assert authors(changed) == (ADA, GRACE)
    again = client.patch(f"/api/organizations/{org['id']}", json={"notes": "x"}).json()
    assert authors(again) == (ADA, ADA)

    contact = make.contact(org["id"])
    changed = client_as(PERSON_B).patch(f"/api/contacts/{contact['id']}", json={"phone": "555"}).json()
    assert authors(changed) == (ADA, GRACE)

    deal = make.deal(org["id"])
    changed = client_as(PERSON_B).patch(f"/api/deals/{deal['id']}", json={"value": 5}).json()
    assert authors(changed) == (ADA, GRACE)

    activity = make.activity(deal_id=deal["id"])
    changed = client_as(PERSON_B).patch(f"/api/activities/{activity['id']}", json={"description": "New"}).json()
    assert authors(changed) == (ADA, GRACE)


def test_a_body_cannot_set_the_author(client, make):
    body = {"created_by": PERSON_B.id, "updated_by": PERSON_B.id}
    org = client.post("/api/organizations", json={"name": "Acme", **body}).json()
    assert authors(org) == (ADA, ADA)
    contact = client.post("/api/contacts", json={"first_name": "A", "organization_id": org["id"], **body}).json()
    assert authors(contact) == (ADA, ADA)
    deal = client.post("/api/deals", json={"name": "D", "organization_id": org["id"], **body}).json()
    assert authors(deal) == (ADA, ADA)
    activity = client.post("/api/activities", json={"description": "x", "deal_id": deal["id"], **body}).json()
    assert authors(activity) == (ADA, ADA)

    for path, record in (
        ("organizations", org),
        ("contacts", contact),
        ("deals", deal),
        ("activities", activity),
    ):
        patched = client.patch(f"/api/{path}/{record['id']}", json={"created_by": PERSON_B.id, "updated_by": None})
        assert patched.status_code == 200, patched.text
        assert authors(patched.json()) == (ADA, ADA)


def test_moving_a_deal_by_drag_or_by_the_form_sets_updated_by(client, client_as, make):
    deal = make.deal()
    grace = client_as(PERSON_B)

    moved = grace.post(f"/api/deals/{deal['id']}/move", json={"stage": "proposal", "index": 0}).json()
    assert authors(moved) == (ADA, GRACE)

    # Same stage, another place: still a change.
    other = make.deal(deal["organization_id"], stage="proposal")
    assert authors(other) == (ADA, ADA)
    moved = grace.post(f"/api/deals/{other['id']}/move", json={"stage": "proposal", "index": 1}).json()
    assert authors(moved) == (ADA, GRACE)

    edited = grace.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation"}).json()
    assert authors(edited) == (ADA, GRACE)


def test_a_stage_change_entry_is_by_whoever_moved_the_deal(client_as, make):
    deal = make.deal()
    client_as(PERSON_B).post(f"/api/deals/{deal['id']}/move", json={"stage": "qualified", "index": 0})
    ada = client_as(PERSON_A)
    ada.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"})
    timeline = ada.get(f"/api/deals/{deal['id']}").json()["timeline"]
    entries = [entry for entry in timeline if entry["type"] == "stage_change"]
    assert [entry["created_by"] for entry in entries] == [ADA, GRACE]
    assert [entry["updated_by"] for entry in entries] == [ADA, GRACE]


def test_marking_a_follow_up_done_sets_updated_by(client, client_as, make):
    activity = make.activity(contact_id=make.contact()["id"], follow_up_date="2026-06-20")
    done = client_as(PERSON_B).patch(f"/api/activities/{activity['id']}", json={"done": True}).json()
    assert done["done"] is True
    assert authors(done) == (ADA, GRACE)


def test_winning_a_deal_marks_the_contact_who_becomes_a_customer(client, client_as, make, engine):
    org = make.org()
    contact = make.contact(org["id"])
    deal = make.deal(org["id"], contact_id=contact["id"])
    assert client.get(f"/api/contacts/{contact['id']}").json()["updated_by"] == ADA

    client_as(PERSON_B).post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "index": 0})
    fetched = client.get(f"/api/contacts/{contact['id']}").json()
    assert fetched["status"] == "customer"
    assert authors(fetched) == (ADA, GRACE)

    # Creating a deal that is already won does the same.
    second = make.contact(org["id"], first_name="Bo")
    client_as(PERSON_B).post(
        "/api/deals", json={"name": "Won", "organization_id": org["id"], "contact_id": second["id"], "stage": "won"}
    )
    assert authors(client.get(f"/api/contacts/{second['id']}").json()) == (ADA, GRACE)


def test_renumbering_the_other_cards_in_a_column_is_not_a_change(client, client_as, make):
    org = make.org()
    first = make.deal(org["id"], name="First")
    second = make.deal(org["id"], name="Second")  # a new deal goes to the top: Second, First
    grace = client_as(PERSON_B)

    # Moving First to the top pushes Second down one place.
    moved = grace.post(f"/api/deals/{first['id']}/move", json={"stage": "new", "index": 0}).json()
    assert authors(moved) == (ADA, GRACE)
    pushed = client.get(f"/api/deals/{second['id']}").json()
    assert pushed["position"] == 1
    assert authors(pushed) == (ADA, ADA)

    # A new deal at the top pushes both down.
    grace.post("/api/deals", json={"name": "Third", "organization_id": org["id"]})
    for other in (first, second):
        stored = client.get(f"/api/deals/{other['id']}").json()
        assert stored["position"] > 0
    assert authors(client.get(f"/api/deals/{second['id']}").json()) == (ADA, ADA)

    # Leaving a column closes the gap in the old one.
    grace.post(f"/api/deals/{first['id']}/move", json={"stage": "proposal", "index": 0})
    assert authors(client.get(f"/api/deals/{second['id']}").json()) == (ADA, ADA)


def test_records_with_no_author_show_null_and_the_first_edit_sets_only_updated_by(client, engine):
    with engine.begin() as conn:
        org = conn.execute(insert(organizations).values(name="Old Co")).inserted_primary_key[0]
        contact = conn.execute(insert(contacts).values(first_name="Old", organization_id=org)).inserted_primary_key[0]
        deal = conn.execute(insert(deals).values(name="Old deal", organization_id=org)).inserted_primary_key[0]
        activity = conn.execute(
            insert(activities).values(type="note", description="Old", occurred_at=datetime(2026, 1, 1), deal_id=deal)
        ).inserted_primary_key[0]

    assert authors(client.get(f"/api/organizations/{org}").json()) == (None, None)
    assert authors(client.get(f"/api/contacts/{contact}").json()) == (None, None)
    assert authors(client.get(f"/api/deals/{deal}").json()) == (None, None)
    timeline = client.get(f"/api/deals/{deal}").json()["timeline"]
    assert authors(timeline[0]) == (None, None)

    assert authors(client.patch(f"/api/organizations/{org}", json={"notes": "x"}).json()) == (None, ADA)
    assert authors(client.patch(f"/api/contacts/{contact}", json={"phone": "1"}).json()) == (None, ADA)
    assert authors(client.patch(f"/api/deals/{deal}", json={"value": 1}).json()) == (None, ADA)
    assert authors(client.patch(f"/api/activities/{activity}", json={"description": "x"}).json()) == (None, ADA)


def test_timelines_and_recent_activity_carry_the_author(client, client_as, make):
    org = make.org()
    contact = make.contact(org["id"])
    deal = make.deal(org["id"], contact_id=contact["id"])
    client_as(PERSON_B).post("/api/activities", json={"description": "On contact", "contact_id": contact["id"]})
    client.post("/api/activities", json={"description": "On deal", "deal_id": deal["id"]})

    def by(timeline):
        return {entry["description"]: entry["created_by"] for entry in timeline}

    deal_view = client.get(f"/api/deals/{deal['id']}").json()["timeline"]
    contact_view = client.get(f"/api/contacts/{contact['id']}").json()["timeline"]
    org_view = client.get(f"/api/organizations/{org['id']}").json()["timeline"]
    recent = client.get("/api/dashboard").json()["recent"]
    assert by(deal_view) == {"On deal": ADA}
    assert by(contact_view) == {"On contact": GRACE, "On deal": ADA}
    assert by(org_view) == {"On contact": GRACE, "On deal": ADA}
    assert by(recent) == {"On contact": GRACE, "On deal": ADA}
    assert all("updated_by" in entry for entry in recent)


def test_follow_ups_on_the_dashboard_carry_the_author(client, make):
    make.activity(contact_id=make.contact()["id"], follow_up_date="2026-06-14")
    overdue = client.get("/api/dashboard").json()["follow_ups"]["overdue"]
    assert authors(overdue[0]) == (ADA, ADA)
