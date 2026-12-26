import pytest


def search(client, q=None):
    params = {} if q is None else {"q": q}
    response = client.get("/api/search", params=params)
    assert response.status_code == 200, response.text
    return response.json()


def names(results, group):
    return [item["name"] for item in results[group]]


def test_organizations_match_name_website_and_industry_in_any_case(client, make):
    make.org(name="Northwind Traders", website="https://wind.example.com", industry="Logistics")
    make.org(name="Other", website="https://other.example.com", industry="Retail")

    assert names(search(client, "NORTH"), "organizations") == ["Northwind Traders"]
    assert names(search(client, "orthwi"), "organizations") == ["Northwind Traders"]
    assert names(search(client, "WIND.example"), "organizations") == ["Northwind Traders"]
    assert names(search(client, "logis"), "organizations") == ["Northwind Traders"]
    assert names(search(client, "retail"), "organizations") == ["Other"]


def test_contacts_match_every_field_in_any_case(client, make):
    org = make.org(name="Acme")
    make.contact(
        org["id"], first_name="Ada", last_name="Lovelace", email="ada@engine.example", job_title="Chief Analyst"
    )
    make.contact(org["id"], first_name="Zed", last_name="Other", email="zed@else.example", job_title="Clerk")

    for q in ("ADA", "lovel", "ada love", "LACE", "engine.EXAMPLE", "analyst"):
        assert names(search(client, q), "contacts") == ["Ada Lovelace"], q


def test_contact_without_last_name_is_found_by_first_name(client, make):
    make.contact(first_name="Cher", last_name=None)
    assert names(search(client, "che"), "contacts") == ["Cher"]


def test_deals_match_name_in_any_case(client, make):
    make.deal(name="Renewal Package")
    make.deal(name="Upsell")

    assert names(search(client, "RENEW"), "deals") == ["Renewal Package"]
    assert names(search(client, "age"), "deals") == ["Renewal Package"]


def test_a_query_matches_only_the_fields_of_its_group(client, make):
    org = make.org(name="Acme", notes="secret", website="https://acme.example")
    make.contact(org["id"], first_name="Ada", phone="555-0100")
    make.deal(org["id"], name="Big deal")

    assert search(client, "secret") == {"organizations": [], "contacts": [], "deals": []}
    assert search(client, "555") == {"organizations": [], "contacts": [], "deals": []}
    assert names(search(client, "big"), "organizations") == []
    assert names(search(client, "acme.example"), "deals") == []


def test_at_most_five_in_each_group_ordered_by_name(client, make):
    org = make.org(name="Zed Org")
    for name in ["Fig", "Cherry", "Apple", "Elder", "Banana", "Date", "Grape"]:
        make.org(name=f"{name} fruit")
        make.contact(org["id"], first_name=f"{name} fruit")
        make.deal(org["id"], name=f"{name} fruit")

    results = search(client, "FRUIT")

    expected = [f"{name} fruit" for name in ["Apple", "Banana", "Cherry", "Date", "Elder"]]
    assert names(results, "organizations") == expected
    assert names(results, "contacts") == expected
    assert names(results, "deals") == expected


def test_a_group_without_matches_is_an_empty_list(client, make):
    make.org(name="Acme")

    assert search(client, "acme") == {
        "organizations": [{"id": 1, "name": "Acme", "industry": None}],
        "contacts": [],
        "deals": [],
    }
    assert search(client, "nothing like it") == {"organizations": [], "contacts": [], "deals": []}


@pytest.mark.parametrize("q", [None, "", "   "])
def test_no_query_gives_three_empty_lists(client, make, q):
    make.org(name="Acme")
    assert search(client, q) == {"organizations": [], "contacts": [], "deals": []}


def test_percent_and_underscore_are_searched_for_as_themselves(client, make):
    make.org(name="100% Organic")
    make.org(name="Plain Co")
    make.org(name="snake_case Ltd")
    make.org(name="snakeXcase Ltd")

    assert names(search(client, "%"), "organizations") == ["100% Organic"]
    assert names(search(client, "0% o"), "organizations") == ["100% Organic"]
    assert names(search(client, "_"), "organizations") == ["snake_case Ltd"]
    assert names(search(client, "e_c"), "organizations") == ["snake_case Ltd"]


def test_items_carry_only_what_the_dropdown_shows(client, make):
    org = make.org(name="Acme", industry="Software", notes="private", website="https://acme.example")
    contact = make.contact(
        org["id"], first_name="Ada", last_name="Lovelace", job_title="Analyst", phone="555", email="a@x.example"
    )
    deal = make.deal(org["id"], name="Ada deal", stage="proposal", contact_id=contact["id"])

    results = search(client, "a")

    assert results["organizations"] == [{"id": org["id"], "name": "Acme", "industry": "Software"}]
    assert results["contacts"] == [
        {"id": contact["id"], "name": "Ada Lovelace", "organization_name": "Acme", "job_title": "Analyst"}
    ]
    assert results["deals"] == [
        {"id": deal["id"], "name": "Ada deal", "organization_name": "Acme", "stage": "proposal"}
    ]


def test_a_record_without_an_organization_still_shows(client, make, engine):
    from app.tables import contacts, deals
    from sqlalchemy import update

    org = make.org(name="Acme")
    contact = make.contact(org["id"], first_name="Ada")
    deal = make.deal(org["id"], name="Ada deal")
    with engine.begin() as conn:
        conn.execute(update(contacts).values(organization_id=None))
        conn.execute(update(deals).values(organization_id=None))

    results = search(client, "ada")

    assert results["contacts"][0]["id"] == contact["id"]
    assert results["contacts"][0]["organization_name"] is None
    assert results["deals"][0]["id"] == deal["id"]
    assert results["deals"][0]["organization_name"] is None


def test_every_signed_in_person_sees_the_same_records(client, client_as, make):
    make.org(name="Shared Org")
    assert names(search(client_as(), "shared"), "organizations") == ["Shared Org"]
