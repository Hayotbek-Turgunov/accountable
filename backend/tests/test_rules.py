from datetime import date, timedelta

import pytest

from app import rules

TODAY = date(2026, 6, 15)


@pytest.mark.parametrize(
    "stage, probability",
    [("new", 5), ("qualified", 20), ("proposal", 40), ("negotiation", 70), ("won", 100), ("lost", 0)],
)
def test_default_probability(stage, probability):
    assert rules.default_probability(stage) == probability


def test_is_late():
    yesterday = TODAY - timedelta(days=1)
    assert rules.is_late("proposal", yesterday, TODAY)
    assert not rules.is_late("proposal", TODAY, TODAY)
    assert not rules.is_late("won", yesterday, TODAY)
    assert not rules.is_late("lost", yesterday, TODAY)
    assert not rules.is_late("new", None, TODAY)


def test_expected_revenue_rounds_to_the_nearest_dollar():
    assert rules.expected_revenue(48200, 40) == 19280
    assert rules.expected_revenue(1250, 5) == 63  # 62.5 rounds up
    assert rules.expected_revenue(1249, 5) == 62  # 62.45 rounds down
    assert rules.expected_revenue(0, 70) == 0


def test_follow_up_state():
    assert rules.follow_up_state(None, False, TODAY) is None
    assert rules.follow_up_state(TODAY - timedelta(days=1), False, TODAY) == "overdue"
    assert rules.follow_up_state(TODAY, False, TODAY) == "upcoming"
    assert rules.follow_up_state(TODAY + timedelta(days=14), False, TODAY) == "upcoming"
    assert rules.follow_up_state(TODAY + timedelta(days=15), False, TODAY) == "later"
    assert rules.follow_up_state(TODAY - timedelta(days=3), True, TODAY) == "done"


def test_months():
    assert rules.add_months(date(2026, 12, 23), 1) == date(2027, 1, 1)
    assert rules.add_months(date(2026, 1, 31), -1) == date(2025, 12, 1)
    assert rules.twelve_month_window(date(2026, 12, 23)) == (date(2026, 1, 1), date(2026, 12, 23))
