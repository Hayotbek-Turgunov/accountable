from tests.conftest import TODAY


def _timeline(client, deal_id):
    return [entry["description"] for entry in client.get(f"/api/deals/{deal_id}").json()["timeline"]]


def test_create_requires_an_organization(client):
    response = client.post("/api/deals", json={"name": "No org", "value": 100})
    assert response.status_code == 422
    assert response.json()["errors"]["organization_id"] == "Choose an organization"


def test_validation(client, make):
    org = make.org()
    for body, field in [
        ({"name": ""}, "name"),
        ({"name": "X", "value": -5}, "value"),
        ({"name": "X", "value": 10.5}, "value"),
        ({"name": "X", "probability": 101}, "probability"),
        ({"name": "X", "stage": "maybe"}, "stage"),
    ]:
        response = client.post("/api/deals", json={"organization_id": org["id"], **body})
        assert response.status_code == 422, body
        assert field in response.json()["errors"], body


def test_new_deal_takes_its_stages_probability(make):
    assert make.deal()["probability"] == 5
    deal = make.deal(stage="proposal", value=48200)
    assert deal["probability"] == 40
    assert deal["expected_revenue"] == 19280


def test_stage_change_resets_probability_and_adds_an_entry(client, make):
    deal = make.deal(stage="proposal")
    response = client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation"})
    assert response.json()["probability"] == 70
    assert _timeline(client, deal["id"]) == ["Moved from Proposal to Negotiation"]


def test_probability_set_by_hand_is_kept_until_the_stage_changes(client, make):
    deal = make.deal(stage="qualified")
    client.patch(f"/api/deals/{deal['id']}", json={"probability": 33})
    assert client.patch(f"/api/deals/{deal['id']}", json={"value": 2000}).json()["probability"] == 33
    assert client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"}).json()["probability"] == 40


def test_stage_and_probability_in_one_edit_keeps_the_typed_value(client, make):
    deal = make.deal(stage="qualified")
    response = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal", "probability": 55})
    assert response.json()["stage"] == "proposal"
    assert response.json()["probability"] == 55


def test_won_sets_close_date_and_makes_the_contact_a_customer(client, make):
    org = make.org()
    contact = make.contact(org["id"], status="qualified")
    deal = make.deal(org["id"], contact_id=contact["id"], stage="negotiation", close_date="2026-09-01")

    won = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}).json()
    assert won["close_date"] == TODAY.isoformat()
    assert won["probability"] == 100
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"
    assert _timeline(client, deal["id"]) == ["Moved from Negotiation to Won"]


def test_won_with_no_contact(client, make):
    deal = make.deal(stage="proposal")
    response = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "index": 0})
    assert response.status_code == 200
    assert response.json()["close_date"] == TODAY.isoformat()


def test_reopening_keeps_close_date_and_status(client, make):
    org = make.org()
    contact = make.contact(org["id"])
    deal = make.deal(org["id"], contact_id=contact["id"], stage="negotiation")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})

    reopened = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"}).json()
    assert reopened["close_date"] == TODAY.isoformat()
    assert reopened["probability"] == 40
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"
    assert _timeline(client, deal["id"])[0] == "Moved from Won to Proposal"


def test_main_contact_must_belong_to_the_organization(client, make):
    org = make.org()
    other = make.org(name="Other")
    outsider = make.contact(other["id"])
    response = client.post(
        "/api/deals", json={"name": "X", "organization_id": org["id"], "contact_id": outsider["id"]}
    )
    assert response.status_code == 422
    assert "contact_id" in response.json()["errors"]

    insider = make.contact(org["id"])
    deal = make.deal(org["id"], contact_id=insider["id"])
    assert deal["contact_name"] == "Ada"
    bad = client.patch(f"/api/deals/{deal['id']}", json={"contact_id": outsider["id"]})
    assert bad.status_code == 422


def _form_body(deal, **changes):
    """Everything the deal form sends on a save."""
    keys = ("name", "organization_id", "contact_id", "stage", "value", "probability", "close_date")
    return {**{key: deal[key] for key in keys}, **changes}


def test_a_deal_left_without_an_organization_can_be_edited_and_keeps_its_main_contact(client, make):
    org = make.org()
    contact = make.contact(org["id"])
    deal = make.deal(org["id"], contact_id=contact["id"])
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    deal = client.get(f"/api/deals/{deal['id']}").json()

    response = client.patch(f"/api/deals/{deal['id']}", json=_form_body(deal, value=2500))
    assert response.status_code == 200, response.text
    assert response.json()["value"] == 2500
    assert response.json()["contact_id"] == contact["id"]

    cleared = client.patch(f"/api/deals/{deal['id']}", json=_form_body(deal, contact_id=None))
    assert cleared.json()["contact_id"] is None
    # A new main contact still needs an organization.
    again = client.patch(f"/api/deals/{deal['id']}", json=_form_body(deal, contact_id=contact["id"]))
    assert again.status_code == 422
    assert "contact_id" in again.json()["errors"]


def test_a_deal_whose_main_contact_moved_away_can_still_be_edited(client, make):
    org = make.org()
    other = make.org(name="Other")
    contact = make.contact(org["id"])
    deal = make.deal(org["id"], contact_id=contact["id"])
    client.patch(f"/api/contacts/{contact['id']}", json={"organization_id": other["id"]})

    response = client.patch(f"/api/deals/{deal['id']}", json=_form_body(deal, name="Renamed"))
    assert response.status_code == 200, response.text
    assert response.json()["contact_id"] == contact["id"]


def test_bad_input_is_a_422_not_a_crash(client, make):
    org = make.org()
    for body, field in [
        ({"name": 5}, "name"),
        ({"name": "X", "value": "inf"}, "value"),
        ({"name": "X", "value": "nan"}, "value"),
        ({"name": "X", "value": 10**30}, "value"),
        ({"name": "X", "value": 1_000_000_000_001}, "value"),
        ({"name": "X", "value": True}, "value"),
        ({"name": "X", "probability": "inf"}, "probability"),
    ]:
        response = client.post("/api/deals", json={"organization_id": org["id"], **body})
        assert response.status_code == 422, body
        assert field in response.json()["errors"], body
    assert client.post("/api/organizations", json={"name": ["list"]}).status_code == 422
    assert client.post("/api/contacts", json={"first_name": 7, "organization_id": org["id"]}).status_code == 422
    assert make.deal(org["id"], value=1_000_000_000_000)["value"] == 1_000_000_000_000


def test_late_flag(client, make):
    late = make.deal(stage="proposal", close_date="2026-06-14")
    due_today = make.deal(stage="proposal", close_date="2026-06-15")
    won_past = make.deal(stage="lost", close_date="2026-01-01")
    flags = {d["id"]: d["late"] for d in client.get("/api/deals").json()}
    assert flags == {late["id"]: True, due_today["id"]: False, won_past["id"]: False}


def test_search_and_stage_filter(client, make):
    make.deal(name="Fleet telematics rollout", stage="proposal")
    make.deal(name="POS upgrade", stage="new")
    assert [d["name"] for d in client.get("/api/deals", params={"q": "TELEMATICS"}).json()] == [
        "Fleet telematics rollout"
    ]
    assert [d["name"] for d in client.get("/api/deals", params={"stage": "new"}).json()] == ["POS upgrade"]


def test_missing_deal_is_404(client):
    assert client.get("/api/deals/999").status_code == 404
    assert client.post("/api/deals/999/move", json={"stage": "new", "index": 0}).status_code == 404
