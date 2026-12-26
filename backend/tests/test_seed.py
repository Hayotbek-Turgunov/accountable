from datetime import date

import pytest
from app import rules
from app.seed import empty_all, seed
from app.tables import ALL_TABLES, activities, contacts, deals, organizations
from sqlalchemy import func, select

from tests.conftest import TODAY


@pytest.fixture
def seeded(engine):
    with engine.begin() as conn:
        seed(conn, today=TODAY)
    return engine


def counts(engine) -> dict:
    with engine.connect() as conn:
        return {t.name: conn.scalar(select(func.count()).select_from(t)) for t in ALL_TABLES}


def test_sizes_match_the_spec(seeded):
    sizes = counts(seeded)
    assert sizes["organizations"] == 12
    assert 35 <= sizes["contacts"] <= 45
    assert 30 <= sizes["deals"] <= 40
    assert 100 <= sizes["activities"] <= 150


def test_every_status_and_stage(seeded):
    with seeded.connect() as conn:
        statuses = set(conn.scalars(select(contacts.c.status)))
        stages = set(conn.scalars(select(deals.c.stage)))
        industries = set(conn.scalars(select(organizations.c.industry)))
    assert statuses == {"lead", "qualified", "customer"}
    assert stages == set(rules.STAGES)
    assert {"Software", "Manufacturing", "Healthcare", "Retail", "Logistics", "Finance"} <= industries


def test_deals_over_time(client, seeded):
    rows = client.get("/api/deals").json()
    open_deals = [d for d in rows if d["stage"] in rules.OPEN_STAGES]
    assert len(open_deals) == 16
    assert 3 <= sum(d["late"] for d in rows) <= 4
    assert any(d["close_date"] > TODAY.isoformat() for d in open_deals)
    won_months = {d["close_date"][:7] for d in rows if d["stage"] == "won"}
    assert len(won_months) >= 10
    assert TODAY.isoformat()[:7] in won_months

    d = client.get("/api/dashboard").json()
    assert d["win_rate"]["won"] == 13 and d["win_rate"]["lost"] == 6
    assert d["won_this_month"]["count"] >= 1
    assert sum(f["expected"] for f in d["forecast"]) > 0


def test_won_and_lost_deals_have_stage_change_entries_and_customers(client, seeded):
    rows = client.get("/api/deals").json()
    for deal in rows:
        if deal["stage"] in ("won", "lost"):
            timeline = client.get(f"/api/deals/{deal['id']}").json()["timeline"]
            moves = [t["description"] for t in timeline if t["type"] == "stage_change"]
            assert moves and moves[0].endswith(rules.STAGE_LABELS[deal["stage"]])
            if deal["stage"] == "won":
                assert client.get(f"/api/contacts/{deal['contact_id']}").json()["status"] == "customer"
                assert timeline[0]["occurred_at"][:10] <= deal["close_date"]


def test_positions_are_clean(seeded):
    with seeded.connect() as conn:
        for stage in rules.STAGES:
            positions = conn.scalars(select(deals.c.position).where(deals.c.stage == stage)).all()
            assert sorted(positions) == list(range(len(positions)))


def test_follow_ups_overdue_upcoming_and_done(client, seeded):
    follow_ups = client.get("/api/dashboard").json()["follow_ups"]
    assert len(follow_ups["overdue"]) >= 2
    assert len(follow_ups["upcoming"]) >= 3
    assert any(f["follow_up_date"] <= "2026-06-18" for f in follow_ups["upcoming"])
    with seeded.connect() as conn:
        assert conn.scalar(select(func.count()).select_from(activities).where(activities.c.done.is_(True))) >= 2


def test_nothing_happens_in_the_future(seeded):
    with seeded.connect() as conn:
        latest = conn.scalar(select(func.max(activities.c.occurred_at)))
    assert latest.date() <= TODAY


def test_sample_records_have_no_author(client, seeded):
    for path in ("/api/organizations", "/api/contacts", "/api/deals"):
        for record in client.get(path).json():
            assert record["created_by"] is None and record["updated_by"] is None
    for entry in client.get("/api/dashboard").json()["recent"]:
        assert entry["created_by"] is None and entry["updated_by"] is None
    with seeded.connect() as conn:
        for table in ALL_TABLES:
            assert conn.scalar(select(func.count()).select_from(table).where(table.c.created_by.is_not(None))) == 0


def test_seeding_does_not_touch_the_users(engine):
    from app.tables import users

    with engine.begin() as conn:
        conn.execute(users.insert().values(id="u", email="a@example.com"))
        seed(conn, today=TODAY)
        empty_all(conn)
    with engine.connect() as conn:
        assert conn.scalar(select(func.count()).select_from(users)) == 1


def test_seeding_twice_resets_rather_than_doubles(seeded):
    before = counts(seeded)
    with seeded.begin() as conn:
        seed(conn, today=TODAY)
    assert counts(seeded) == before


def test_empty_leaves_no_rows(seeded):
    with seeded.begin() as conn:
        empty_all(conn)
    assert set(counts(seeded).values()) == {0}


@pytest.mark.parametrize("day", [date(2026, 1, 1), date(2026, 3, 31), date(2026, 12, 23)])
def test_seed_works_on_awkward_days(engine, day):
    with engine.begin() as conn:
        seed(conn, today=day)
    assert counts(engine)["deals"] > 0
