"""Business rules with no database access. Anything that depends on the date takes `today`."""

from datetime import date, timedelta

STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
OPEN_STAGES = ["new", "qualified", "proposal", "negotiation"]
CLOSED_STAGES = ["won", "lost"]

STAGE_LABELS = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}

DEFAULT_PROBABILITY = {
    "new": 5,
    "qualified": 20,
    "proposal": 40,
    "negotiation": 70,
    "won": 100,
    "lost": 0,
}

CONTACT_STATUSES = ["lead", "qualified", "customer"]
ACTIVITY_TYPES = ["note", "call", "email"]
STAGE_CHANGE = "stage_change"

# Follow-ups due from today up to this many days ahead count as upcoming (S12).
UPCOMING_DAYS = 14


def default_probability(stage: str) -> int:
    return DEFAULT_PROBABILITY[stage]


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    """An open deal whose close date has passed."""
    return is_open(stage) and close_date is not None and close_date < today


def expected_revenue(value: int, probability: int) -> int:
    """value x probability / 100, rounded to the nearest dollar (halves round up)."""
    return (value * probability + 50) // 100


def stage_change_text(old: str, new: str) -> str:
    return f"Moved from {STAGE_LABELS[old]} to {STAGE_LABELS[new]}"


def is_moved_to_lost(description: str) -> bool:
    return description.endswith(f" to {STAGE_LABELS['lost']}")


def follow_up_state(follow_up_date: date | None, done: bool, today: date) -> str | None:
    """
    "done", "overdue" (date passed), "upcoming" (today to 14 days ahead), "later" (further out),
    or None when there's no follow-up.
    """
    if follow_up_date is None:
        return None
    if done:
        return "done"
    if follow_up_date < today:
        return "overdue"
    if follow_up_date <= today + timedelta(days=UPCOMING_DAYS):
        return "upcoming"
    return "later"


def month_start(day: date) -> date:
    return day.replace(day=1)


def add_months(day: date, months: int) -> date:
    """The first day of the month `months` away from `day`'s month."""
    index = day.year * 12 + (day.month - 1) + months
    return date(index // 12, index % 12 + 1, 1)


def twelve_month_window(today: date) -> tuple[date, date]:
    """The current month and the 11 before it: (first day, today)."""
    return add_months(today, -11), today
