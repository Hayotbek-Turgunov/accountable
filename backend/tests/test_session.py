"""The signed-in person, the team time zone, and the clock built on it."""

from datetime import UTC, date, datetime

import pytest
from app import deps

from tests.conftest import PERSON_A, PERSON_B


def test_me_gives_the_person_and_the_team_time_zone(client):
    assert client.get("/api/me").json() == {
        "id": PERSON_A.id,
        "name": PERSON_A.name,
        "email": PERSON_A.email,
        "time_zone": "America/New_York",
    }


def test_me_gives_the_configured_time_zone(client, monkeypatch):
    monkeypatch.setenv("TEAM_TIME_ZONE", "Pacific/Auckland")
    assert client.get("/api/me").json()["time_zone"] == "Pacific/Auckland"


def test_me_is_the_person_the_token_names(client, client_as):
    assert client.get("/api/me").json()["id"] == PERSON_A.id
    assert client_as(PERSON_B).get("/api/me").json()["id"] == PERSON_B.id


def test_me_ignores_a_user_sent_in_the_request(client):
    response = client.get("/api/me", params={"id": "user-b"}, headers={"X-User-Id": "user-b"})
    assert response.json()["id"] == PERSON_A.id


def test_me_needs_a_token(anonymous):
    assert anonymous.get("/api/me").status_code == 401


@pytest.fixture
def late_evening(monkeypatch, settings):
    """02:30 UTC on 16 June: still the evening of 15 June in New York, already the afternoon of 16 June in Auckland."""
    monkeypatch.setattr(deps, "utc_now", lambda: datetime(2026, 6, 16, 2, 30, 45, 123456, tzinfo=UTC))


def test_today_is_the_date_in_the_team_zone(late_evening):
    assert deps.get_today() == date(2026, 6, 15)


def test_now_is_the_time_in_the_team_zone_to_the_second(late_evening):
    assert deps.get_now() == datetime(2026, 6, 15, 22, 30, 45)


def test_a_different_team_zone_gives_a_different_today(late_evening, monkeypatch):
    monkeypatch.setenv("TEAM_TIME_ZONE", "Pacific/Auckland")
    assert deps.get_today() == date(2026, 6, 16)
    assert deps.get_now() == datetime(2026, 6, 16, 14, 30, 45)


def test_the_real_clock_is_in_utc():
    assert abs((deps.utc_now() - datetime.now(UTC)).total_seconds()) < 5
    assert deps.utc_now().tzinfo is UTC
