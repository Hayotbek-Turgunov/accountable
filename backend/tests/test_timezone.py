"""The team's time zone decides what "today" is (D42). These tests fix the instant and the zone, and use the real clock
dependencies instead of the fixed 15 June the other tests use."""

from datetime import UTC, datetime

import pytest
from app import deps
from app.deps import get_now, get_today
from app.seed import seed
from app.tables import activities
from sqlalchemy import func, select

# 02:30 UTC on 16 June is 22:30 on 15 June in New York, and 14:30 on 16 June in Auckland.
EARLY_16_JUNE = datetime(2026, 6, 16, 2, 30, tzinfo=UTC)
# 02:30 UTC on 1 July is still 30 June in New York.
EARLY_1_JULY = datetime(2026, 7, 1, 2, 30, tzinfo=UTC)


@pytest.fixture
def at(app, monkeypatch):
    """Use the real clock dependencies, with the instant and the zone chosen by the test."""
    del app.dependency_overrides[get_today]
    del app.dependency_overrides[get_now]

    def set_clock(instant: datetime, zone: str | None = None) -> None:
        monkeypatch.setattr(deps, "utc_now", lambda: instant)
        if zone:
            monkeypatch.setenv("TEAM_TIME_ZONE", zone)

    return set_clock


def test_today_is_the_date_in_the_team_zone_and_a_deal_due_that_day_is_not_late(client, make, at):
    at(EARLY_16_JUNE)
    deal = make.deal(close_date="2026-06-15")
    assert client.get("/api/dashboard").json()["today"] == "2026-06-15"
    assert deal["late"] is False


def test_the_same_instant_in_auckland_is_another_day(client, make, at):
    at(EARLY_16_JUNE, "Pacific/Auckland")
    deal = make.deal(close_date="2026-06-15")
    assert client.get("/api/dashboard").json()["today"] == "2026-06-16"
    assert deal["late"] is True


def test_winning_a_deal_sets_the_close_date_to_todays_date_in_the_team_zone(client, make, at):
    at(EARLY_16_JUNE)
    deal = make.deal(stage="won")
    assert deal["close_date"] == "2026-06-15"
    open_deal = make.deal()
    moved = client.post(f"/api/deals/{open_deal['id']}/move", json={"stage": "won", "index": 0}).json()
    assert moved["close_date"] == "2026-06-15"


def test_follow_up_states_change_over_at_the_team_midnight(client, make, at):
    at(EARLY_16_JUNE)
    contact = make.contact()
    due = make.activity(contact_id=contact["id"], follow_up_date="2026-06-15")
    assert due["follow_up_state"] == "upcoming"
    assert client.get(f"/api/contacts/{contact['id']}").json()["timeline"][0]["follow_up_state"] == "upcoming"
    at(EARLY_16_JUNE, "Pacific/Auckland")
    assert client.get(f"/api/contacts/{contact['id']}").json()["timeline"][0]["follow_up_state"] == "overdue"


def test_this_month_changes_over_at_the_team_midnight_on_the_last_day_of_a_month(client, make, at):
    at(EARLY_1_JULY)
    make.deal(stage="won", value=700)
    new_york = client.get("/api/dashboard").json()
    assert new_york["today"] == "2026-06-30"
    assert new_york["won_this_month"] == {"value": 700, "count": 1}
    assert new_york["months"][-1]["label"] == "Jun"
    assert new_york["forecast"][0]["label"] == "Jul"

    at(EARLY_1_JULY, "Pacific/Auckland")
    auckland = client.get("/api/dashboard").json()
    assert auckland["today"] == "2026-07-01"
    # The deal was won on 30 June, which is last month in Auckland.
    assert auckland["won_this_month"] == {"value": 0, "count": 0}
    assert auckland["months"][-1]["label"] == "Jul"
    assert auckland["months"][-2]["revenue"] == 700


def test_a_new_activitys_time_defaults_to_now_in_the_team_zone(client, make, at):
    at(EARLY_16_JUNE)
    activity = make.activity(contact_id=make.contact()["id"])
    assert activity["occurred_at"] == "2026-06-15T22:30:00"


def test_the_sample_data_is_dated_from_the_teams_today(engine, monkeypatch):
    monkeypatch.setattr(deps, "utc_now", lambda: EARLY_16_JUNE)
    with engine.begin() as conn:
        seed(conn)
    with engine.connect() as conn:
        latest = conn.scalar(select(func.max(activities.c.occurred_at)))
    assert latest.date() <= datetime(2026, 6, 15).date()
    assert latest.date() >= datetime(2026, 6, 14).date()
