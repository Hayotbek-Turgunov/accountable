"""Every dashboard figure, in one place (spec 6.6)."""

from calendar import month_abbr
from datetime import date

from sqlalchemy import Connection, func, select

from app import rules
from app.services.records import labelled_activities, open_follow_ups
from app.tables import activities, contacts, deals, organizations


def _lost_dates(conn: Connection) -> dict[int, date]:
    """For each deal, the date of its latest "Moved to Lost" entry (C1)."""
    query = select(activities.c.deal_id, activities.c.description, activities.c.occurred_at).where(
        activities.c.type == rules.STAGE_CHANGE
    )
    latest: dict[int, date] = {}
    for deal_id, description, occurred_at in conn.execute(query):
        if rules.is_moved_to_lost(description):
            day = occurred_at.date()
            if deal_id not in latest or day > latest[deal_id]:
                latest[deal_id] = day
    return latest


def dashboard(conn: Connection, today: date) -> dict:
    rows = conn.execute(
        select(deals.c.id, deals.c.stage, deals.c.value, deals.c.probability, deals.c.close_date, deals.c.created_at)
    ).all()
    start, _ = rules.twelve_month_window(today)
    this_month = rules.month_start(today)

    open_deals = [r for r in rows if rules.is_open(r.stage)]
    won_12m = [r for r in rows if r.stage == "won" and r.close_date and start <= r.close_date <= today]
    won_month = [r for r in won_12m if r.close_date >= this_month]

    lost_dates = _lost_dates(conn)
    lost_12m = []
    for r in rows:
        if r.stage != "lost":
            continue
        # A deal created as Lost has no entry, so its creation date stands in.
        lost_on = lost_dates.get(r.id) or r.created_at.date()
        if start <= lost_on <= today:
            lost_12m.append(r)
    decided = len(won_12m) + len(lost_12m)

    months = []
    for i in range(12):
        first = rules.add_months(start, i)
        nxt = rules.add_months(first, 1)
        won_in = [r for r in won_12m if first <= r.close_date < nxt]
        months.append(
            {
                "month": first,
                "label": month_abbr[first.month],
                "revenue": sum(r.value for r in won_in),
                "deals": len(won_in),
            }
        )

    # Open deals expected to close from today to the end of this month. The chart adds them to
    # this month's point, where the forecast line starts, so no open deal falls between the two.
    next_month = rules.add_months(today, 1)
    expected_this_month = sum(
        rules.expected_revenue(r.value, r.probability)
        for r in open_deals
        if r.close_date and today <= r.close_date < next_month
    )

    forecast = []
    for i in range(1, 7):
        first = rules.add_months(today, i)
        nxt = rules.add_months(first, 1)
        expected = sum(
            rules.expected_revenue(r.value, r.probability)
            for r in open_deals
            if r.close_date and first <= r.close_date < nxt
        )
        forecast.append({"month": first, "label": month_abbr[first.month], "expected": expected})

    stages = []
    for stage in rules.OPEN_STAGES:
        in_stage = [r for r in open_deals if r.stage == stage]
        stages.append(
            {
                "stage": stage,
                "value": sum(r.value for r in in_stage),
                "count": len(in_stage),
                "expected": sum(rules.expected_revenue(r.value, r.probability) for r in in_stage),
            }
        )

    follow_ups = open_follow_ups(conn, today)
    overdue = sorted(
        (f for f in follow_ups if f["follow_up_state"] == "overdue"), key=lambda f: (f["follow_up_date"], f["id"])
    )
    upcoming = sorted(
        (f for f in follow_ups if f["follow_up_state"] == "upcoming"), key=lambda f: (f["follow_up_date"], f["id"])
    )
    for item in overdue:
        item["days_late"] = (today - item["follow_up_date"]).days

    return {
        "today": today,
        "revenue_12m": {"value": sum(r.value for r in won_12m), "count": len(won_12m)},
        "open_pipeline": {"value": sum(r.value for r in open_deals), "count": len(open_deals)},
        "expected_revenue": sum(rules.expected_revenue(r.value, r.probability) for r in open_deals),
        "won_this_month": {"value": sum(r.value for r in won_month), "count": len(won_month)},
        "win_rate": {
            "rate": round(len(won_12m) / decided * 100) if decided else None,
            "won": len(won_12m),
            "lost": len(lost_12m),
        },
        "months": months,
        "expected_this_month": expected_this_month,
        "forecast": forecast,
        "stages": stages,
        "follow_ups": {"overdue": overdue, "upcoming": upcoming},
        "recent": labelled_activities(conn, activities.c.id.is_not(None), today, limit=10),
        "counts": {
            "organizations": conn.scalar(select(func.count()).select_from(organizations)),
            "contacts": conn.scalar(select(func.count()).select_from(contacts)),
            "deals": len(rows),
        },
    }
