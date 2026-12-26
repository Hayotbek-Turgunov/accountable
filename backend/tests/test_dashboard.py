"""The dashboard figures against a small fixed data set with known answers. Today is 15 June 2026."""

from datetime import date, datetime

import pytest
from app.tables import activities, contacts, deals, organizations
from sqlalchemy import insert


@pytest.fixture
def data(engine):
    with engine.begin() as conn:
        org = conn.execute(insert(organizations).values(name="Acme")).inserted_primary_key[0]
        contact = conn.execute(insert(contacts).values(first_name="Dana", organization_id=org)).inserted_primary_key[0]

        def deal(name, stage, value, probability, close_date):
            return conn.execute(
                insert(deals).values(
                    name=name,
                    organization_id=org,
                    stage=stage,
                    value=value,
                    probability=probability,
                    close_date=close_date,
                    created_at=datetime(2025, 1, 1),
                )
            ).inserted_primary_key[0]

        def activity(occurred_at, description="Note", type="note", follow_up_date=None, done=False, deal_id=None):
            conn.execute(
                insert(activities).values(
                    type=type,
                    description=description,
                    occurred_at=occurred_at,
                    follow_up_date=follow_up_date,
                    done=done,
                    contact_id=None if deal_id else contact,
                    deal_id=deal_id,
                )
            )

        # Open: 60,000 in all, 23,500 expected. The negotiation deal is late, with a probability set by hand.
        deal("New one", "new", 10000, 5, date(2026, 7, 10))
        deal("Proposal one", "proposal", 20000, 40, date(2026, 8, 5))
        deal("Late one", "negotiation", 30000, 50, date(2026, 6, 1))
        # Won: three in the last 12 months (one this month), one before that.
        deal("Won June", "won", 40000, 100, date(2026, 6, 2))
        deal("Won March A", "won", 25000, 100, date(2026, 3, 10))
        deal("Won March B", "won", 15000, 100, date(2026, 3, 20))
        deal("Won long ago", "won", 99000, 100, date(2025, 6, 30))
        # Lost: one in the window and one before it, dated by their "Moved to Lost" entries (C1).
        # Their close dates say the opposite, to prove the entry date is what counts.
        recent_loss = deal("Lost recently", "lost", 5000, 0, date(2024, 1, 1))
        old_loss = deal("Lost long ago", "lost", 5000, 0, date(2026, 5, 1))
        activity(datetime(2026, 2, 1, 10), "Moved from Proposal to Lost", "stage_change", deal_id=recent_loss)
        activity(datetime(2025, 5, 1, 10), "Moved from New to Lost", "stage_change", deal_id=old_loss)

        # Follow-ups
        activity(datetime(2026, 6, 1, 9), "Overdue five", follow_up_date=date(2026, 6, 10))
        activity(datetime(2026, 6, 1, 9), "Overdue two", follow_up_date=date(2026, 6, 13))
        activity(datetime(2026, 6, 1, 9), "Due today", follow_up_date=date(2026, 6, 15))
        activity(datetime(2026, 6, 1, 9), "Day fourteen", follow_up_date=date(2026, 6, 29))
        activity(datetime(2026, 6, 1, 9), "Day fifteen", follow_up_date=date(2026, 6, 30))
        activity(datetime(2026, 6, 1, 9), "Done already", follow_up_date=date(2026, 6, 5), done=True)

        # Recent activity: 12 more, on 3 to 14 June, newest last.
        for day in range(3, 15):
            activity(datetime(2026, 6, day, 9), f"Event {day}")


def test_figures(client, data):
    d = client.get("/api/dashboard").json()
    assert d["today"] == "2026-06-15"
    assert d["open_pipeline"] == {"value": 60000, "count": 3}
    assert d["expected_revenue"] == 500 + 8000 + 15000
    assert d["won_this_month"] == {"value": 40000, "count": 1}
    assert d["revenue_12m"] == {"value": 80000, "count": 3}
    assert d["win_rate"] == {"rate": 75, "won": 3, "lost": 1}
    assert d["counts"] == {"organizations": 1, "contacts": 1, "deals": 9}


def test_months_and_forecast(client, data):
    d = client.get("/api/dashboard").json()
    months = d["months"]
    assert len(months) == 12
    assert months[0]["month"] == "2025-07-01" and months[0]["label"] == "Jul"
    assert months[-1]["month"] == "2026-06-01"
    by_month = {m["month"]: (m["revenue"], m["deals"]) for m in months}
    assert by_month["2026-03-01"] == (40000, 2)
    assert by_month["2026-06-01"] == (40000, 1)
    assert sum(m["deals"] for m in months) == 3

    forecast = d["forecast"]
    assert [f["month"] for f in forecast] == [
        "2026-07-01",
        "2026-08-01",
        "2026-09-01",
        "2026-10-01",
        "2026-11-01",
        "2026-12-01",
    ]
    assert [f["expected"] for f in forecast] == [500, 8000, 0, 0, 0, 0]
    # Nothing open closes between today and the end of June: the late deal closed on 1 June.
    assert d["expected_this_month"] == 0


def test_deals_closing_later_this_month(client, data, make):
    # Closing today and on the last day of June count. The late deal from 1 June doesn't.
    org_id = make.org()["id"]
    make.deal(org_id, stage="proposal", value=10000, close_date="2026-06-15")
    make.deal(org_id, stage="negotiation", value=20000, close_date="2026-06-30")
    make.deal(org_id, stage="proposal", value=99999, close_date="2026-07-01")
    d = client.get("/api/dashboard").json()
    assert d["expected_this_month"] == 4000 + 14000
    assert d["forecast"][0]["expected"] == 500 + 40000


def test_value_at_each_stage(client, data):
    stages = client.get("/api/dashboard").json()["stages"]
    assert [(s["stage"], s["value"], s["count"], s["expected"]) for s in stages] == [
        ("new", 10000, 1, 500),
        ("qualified", 0, 0, 0),
        ("proposal", 20000, 1, 8000),
        ("negotiation", 30000, 1, 15000),
    ]


def test_follow_ups_split_and_ordered(client, data):
    follow_ups = client.get("/api/dashboard").json()["follow_ups"]
    assert [(f["description"], f["days_late"]) for f in follow_ups["overdue"]] == [
        ("Overdue five", 5),
        ("Overdue two", 2),
    ]
    assert [f["description"] for f in follow_ups["upcoming"]] == ["Due today", "Day fourteen"]


def test_latest_ten_activities_include_stage_changes(client, data, make):
    deal_id = client.get("/api/deals", params={"q": "New one"}).json()[0]["id"]
    client.post(f"/api/deals/{deal_id}/move", json={"stage": "qualified", "index": 0})
    recent = client.get("/api/dashboard").json()["recent"]
    assert len(recent) == 10
    assert recent[0]["description"] == "Moved from New to Qualified"
    assert recent[0]["record"] == {"kind": "deal", "id": deal_id, "name": "New one"}
    assert [r["description"] for r in recent[1:]] == [f"Event {day}" for day in range(14, 5, -1)]


def test_marking_won_shows_up(client, data):
    deal_id = client.get("/api/deals", params={"q": "Proposal one"}).json()[0]["id"]
    client.post(f"/api/deals/{deal_id}/move", json={"stage": "won", "index": 0})
    d = client.get("/api/dashboard").json()
    assert d["won_this_month"] == {"value": 60000, "count": 2}
    assert d["open_pipeline"] == {"value": 40000, "count": 2}


def test_empty_database(client):
    d = client.get("/api/dashboard").json()
    assert d["open_pipeline"] == {"value": 0, "count": 0}
    assert d["expected_revenue"] == 0
    assert d["won_this_month"] == {"value": 0, "count": 0}
    assert d["revenue_12m"] == {"value": 0, "count": 0}
    assert d["win_rate"] == {"rate": None, "won": 0, "lost": 0}
    assert all(m["revenue"] == 0 and m["deals"] == 0 for m in d["months"])
    assert all(f["expected"] == 0 for f in d["forecast"])
    assert d["expected_this_month"] == 0
    assert all(s["value"] == 0 for s in d["stages"])
    assert d["follow_ups"] == {"overdue": [], "upcoming": []}
    assert d["recent"] == []


def test_every_figure_is_a_whole_number(client, data):
    d = client.get("/api/dashboard").json()
    figures = [
        d["revenue_12m"]["value"],
        d["open_pipeline"]["value"],
        d["expected_revenue"],
        d["won_this_month"]["value"],
        d["expected_this_month"],
        *(m["revenue"] for m in d["months"]),
        *(f["expected"] for f in d["forecast"]),
        *(s["value"] for s in d["stages"]),
        *(s["expected"] for s in d["stages"]),
    ]
    assert figures and all(type(figure) is int for figure in figures)
