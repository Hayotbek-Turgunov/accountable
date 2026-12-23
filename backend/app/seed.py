"""The sample data (spec 6.10). Every date is relative to the day it's loaded."""
import random
from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection, delete, insert, select, update

from app import rules
from app.tables import ALL_TABLES, activities, contacts, deals, organizations

ORGANIZATIONS = [
    ("Atlas Manufacturing", "atlasmfg.com", "Manufacturing", "Family-owned, three plants in the Midwest. Slow to decide, loyal once they buy."),
    ("Kestrel Software", "kestrel.io", "Software", "Series B. Growing the support team fast."),
    ("Northwind Clinics", "northwindclinics.org", "Healthcare", "Twelve outpatient clinics. Procurement goes through the regional office."),
    ("Brightline Retail", "brightline.shop", "Retail", "Forty stores and a busy online shop. Peak season is November to January."),
    ("Harbor Logistics", "harborlogistics.com", "Logistics", "Freight forwarding and warehousing on the east coast."),
    ("Cobalt Finance", "cobaltfinance.com", "Finance", "Mid-sized lender. Security review needed for anything new."),
    ("Lumen Health", "lumenhealth.com", "Healthcare", "Digital health start-up with a small, technical team."),
    ("Orchard Foods", "orchardfoods.co", "Retail", "Regional grocery chain moving its ordering online."),
    ("Meridian Freight", "meridianfreight.com", "Logistics", "Trucking company with about 300 vehicles."),
    ("Granite Works", "graniteworks.com", "Manufacturing", None),
    ("Pinecrest Capital", "pinecrestcapital.com", "Finance", "Wealth management firm. Partners make the decisions together."),
    ("Tidewater Systems", "tidewater.dev", "Software", "Builds scheduling software for field teams."),
]

# (first, last, job title, organization index)
CONTACTS = [
    ("Dana", "Whitfield", "Operations Director", 0),
    ("Marcus", "Hale", "Plant Manager", 0),
    ("Elena", "Ruiz", "Procurement Lead", 0),
    ("Sam", "Porter", "Head of Customer Success", 1),
    ("Aiko", "Tanaka", "VP Engineering", 1),
    ("Leo", "Brandt", "Finance Manager", 1),
    ("Grace", "Okonkwo", "Practice Manager", 2),
    ("Ravi", "Menon", "IT Director", 2),
    ("Helen", "Marsh", "Chief Financial Officer", 2),
    ("Marco", "Bellini", "Head of Store Operations", 3),
    ("Chloe", "Dubois", "E-commerce Manager", 3),
    ("Owen", "Pryce", "IT Manager", 3),
    ("Tomas", "Okafor", "Warehouse Director", 4),
    ("Nina", "Kowalski", "Operations Analyst", 4),
    ("Priya", "Raman", "Chief Financial Officer", 5),
    ("James", "Whitaker", "Head of Risk", 5),
    ("Sofia", "Lindqvist", "Product Lead", 5),
    ("Ben", "Adler", "Co-founder", 6),
    ("Maya", "Fischer", "Head of Operations", 6),
    ("Daniel", "Cho", "Purchasing Manager", 7),
    ("Rosa", "Alvarez", "Digital Director", 7),
    ("Ken", "Murphy", "Store Systems Lead", 7),
    ("Fatima", "Haddad", "Fleet Manager", 8),
    ("Peter", "Novak", "Managing Director", 8),
    ("Lucy", "Grant", "Dispatch Lead", 8),
    ("Victor", "Stein", "Production Manager", 9),
    ("Amara", "Nwosu", "Quality Manager", 9),
    ("Hugo", "Laurent", "Partner", 10),
    ("Isabel", "Moreau", "Client Services Director", 10),
    ("Ethan", "Brooks", "Head of IT", 10),
    ("Zoe", "Carter", "CTO", 11),
    ("Liam", "O'Neill", "Customer Success Lead", 11),
    ("Hannah", "Vogel", "Office Manager", 4),
    ("Arjun", "Patel", "Data Lead", 6),
    ("Clara", "Jensen", "Finance Director", 3),
    ("Mateo", "Silva", "Logistics Coordinator", 4),
    ("Ingrid", "Berg", "Head of Compliance", 10),
    ("Noah", "Feld", "Engineering Manager", 11),
    ("Yara", "Mansour", "Regional Manager", 2),
    ("Felix", "Wagner", "Maintenance Lead", 9),
]

# Contacts whose status is set by hand. The main contact of a won deal becomes a customer anyway.
QUALIFIED = {1, 4, 7, 10, 13, 15, 18, 20, 24, 27, 30, 33}

# Won deals: (name, contact index, value, months ago)
WON = [
    ("Plant floor tablets", 1, 24000, 11),
    ("Annual support plan", 3, 38000, 9),
    ("Clinic scheduling pilot", 6, 29000, 8),
    ("Store Wi-Fi refresh", 9, 41000, 7),
    ("Warehouse scanners", 12, 33000, 6),
    ("Compliance reporting", 14, 27000, 5),
    ("Data platform licence", 17, 52000, 4),
    ("Ordering portal phase 1", 19, 35000, 3),
    ("Annual licence renewal", 4, 36000, 3),
    ("Fleet tracking units", 22, 46000, 2),
    ("Partner portal", 27, 48000, 1),
    ("Quality dashboard", 26, 35000, 1),
    ("Kestrel Software annual licence", 5, 58000, 0),
]

# Lost deals: (name, contact index, value, the stage it was lost from, months ago)
LOST = [
    ("Loyalty app rebuild", 10, 64000, "proposal", 10),
    ("Telehealth add-on", 18, 22000, "qualified", 8),
    ("Route planning suite", 23, 57000, "negotiation", 6),
    ("Investor reporting", 28, 31000, "proposal", 4),
    ("Machine sensors trial", 25, 18000, "new", 2),
    ("Dispatch mobile app", 24, 26000, "qualified", 1),
]

# Open deals: (name, contact index or None, stage, value, close date in days from today)
OPEN = [
    ("Orchard Foods ordering portal", 20, "new", 28000, 120),
    ("Granite Works ERP connector", 25, "new", 21000, 150),
    ("Pinecrest client app", 29, "new", 32000, 165),
    ("Tidewater integration", 31, "new", 15000, 95),
    ("Northwind Clinics renewal", 7, "qualified", 34500, 40),
    ("Harbor yard management", 13, "qualified", 26000, 70),
    ("Cobalt mobile banking", 16, "qualified", 41000, 100),
    ("Lumen analytics", 33, "qualified", 18000, -9),
    ("Meridian driver app", 24, "qualified", 23000, 135),
    ("Brightline Retail POS upgrade", 11, "proposal", 39000, 25),
    ("Fleet telematics rollout", 22, "proposal", 31000, -4),
    ("Kestrel support expansion", 3, "proposal", 27000, 60),
    ("Granite safety training", 26, "proposal", 21000, 85),
    ("Atlas Manufacturing ERP link", 0, "negotiation", 44000, 18),
    ("Cobalt Finance risk module", 15, "negotiation", 36000, -12),
    ("Pinecrest advisor portal", 28, "negotiation", 24000, 48),
]

NOTES = [
    "Budget approved for next quarter",
    "Wants a three-year term",
    "Asked for references from a similar company",
    "Security review is underway",
    "Decision maker is back from leave next week",
    "Happy with the pilot so far",
    "Comparing us with two other vendors",
    "Needs sign-off from the board",
]
CALLS = [
    "Discovery call",
    "Talked through the rollout timeline",
    "Left a voicemail",
    "Walked through pricing",
    "Check-in call",
    "Call about the contract terms",
    "Intro call",
]
EMAILS = [
    "Sent the pricing sheet",
    "Shared a case study",
    "Sent the proposal",
    "Followed up on the demo",
    "Sent the contract for review",
    "Shared the onboarding plan",
]
FOLLOW_UPS = [
    "Send revised proposal",
    "Call back about pricing",
    "Demo for the finance team",
    "Check contract redlines",
    "Book the kickoff meeting",
    "Send the security questionnaire",
    "Ask for a decision date",
]


def empty_all(connection: Connection) -> None:
    for table in reversed(ALL_TABLES):
        connection.execute(delete(table))


def _at(day: date, hour: int, minute: int = 0) -> datetime:
    return datetime.combine(day, time(hour, minute))


def seed(connection: Connection, today: date | None = None, now: datetime | None = None) -> None:
    """Replaces everything with fresh sample data."""
    today = today or date.today()
    now = now or datetime.now().replace(microsecond=0)
    if now.date() != today:
        now = _at(today, 12)
    rng = random.Random(2026)
    empty_all(connection)

    def stamp(moment: datetime) -> dict:
        return {"created_at": moment, "updated_at": moment}

    def past(days: int, hour: int = 10) -> datetime:
        """A moment `days` before today, never later than now."""
        return min(_at(today - timedelta(days=days), hour, rng.choice([0, 15, 30, 45])), now - timedelta(minutes=5))

    year_ago = past(400)
    org_ids = []
    for name, website, industry, notes in ORGANIZATIONS:
        values = {"name": name, "website": website, "industry": industry, "notes": notes, **stamp(year_ago)}
        org_ids.append(connection.execute(insert(organizations).values(**values)).inserted_primary_key[0])

    contact_ids = []
    contact_org = []
    for index, (first, last, title, org) in enumerate(CONTACTS):
        email_name = f"{first}.{last}".lower().replace("'", "")
        domain = ORGANIZATIONS[org][1]
        values = {
            "first_name": first,
            "last_name": last,
            "job_title": title,
            "email": f"{email_name}@{domain}",
            "phone": f"+1 555 {rng.randint(100, 999)} {rng.randint(1000, 9999)}",
            "organization_id": org_ids[org],
            "status": "qualified" if index in QUALIFIED else "lead",
            **stamp(year_ago),
        }
        contact_ids.append(connection.execute(insert(contacts).values(**values)).inserted_primary_key[0])
        contact_org.append(org_ids[org])

    def add_activity(kind: str, description: str, occurred_at: datetime, *, contact=None, deal=None, **extra):
        connection.execute(
            insert(activities).values(
                type=kind,
                description=description,
                occurred_at=occurred_at,
                contact_id=contact,
                deal_id=deal,
                done=extra.pop("done", False),
                **extra,
                **stamp(occurred_at),
            )
        )

    def add_deal(name, contact_index, stage, value, close_date, created_at) -> int:
        contact_id = contact_ids[contact_index] if contact_index is not None else None
        org_id = contact_org[contact_index] if contact_index is not None else org_ids[0]
        values = {
            "name": name,
            "organization_id": org_id,
            "contact_id": contact_id,
            "stage": stage,
            "value": value,
            "probability": rules.default_probability(stage),
            "close_date": close_date,
            "position": 0,
            **stamp(created_at),
        }
        return connection.execute(insert(deals).values(**values)).inserted_primary_key[0]

    def walk(deal_id, path: list[str], start: datetime, end: datetime) -> None:
        """Stage change entries along `path`, spread from start to end."""
        steps = len(path) - 1
        for i in range(steps):
            moment = start + (end - start) * (i + 1) / steps
            moment = min(moment.replace(microsecond=0), now - timedelta(minutes=5))
            add_activity(rules.STAGE_CHANGE, rules.stage_change_text(path[i], path[i + 1]), moment, deal=deal_id)

    def chatter(deal_id, start: datetime, end: datetime, count: int) -> None:
        for _ in range(count):
            moment = start + (end - start) * rng.uniform(0.05, 0.95)
            moment = moment.replace(second=0, microsecond=0)
            kind = rng.choice(["note", "call", "email"])
            text = rng.choice({"note": NOTES, "call": CALLS, "email": EMAILS}[kind])
            add_activity(kind, text, moment, deal=deal_id)

    path_to = {
        "new": ["new"],
        "qualified": ["new", "qualified"],
        "proposal": ["new", "qualified", "proposal"],
        "negotiation": ["new", "qualified", "proposal", "negotiation"],
    }

    # Won deals, spread over the last 12 months. The one this month closed a few days ago.
    for name, contact_index, value, months_ago in WON:
        if months_ago == 0:
            closed = today - timedelta(days=min(today.day - 1, 4))
        else:
            closed = rules.add_months(today, -months_ago) + timedelta(days=rng.randint(4, 24))
        won_at = min(_at(closed, 15), now - timedelta(hours=3))
        created = won_at - timedelta(days=rng.randint(50, 90))
        deal_id = add_deal(name, contact_index, "won", value, closed, created)
        walk(deal_id, ["proposal", "negotiation", "won"], created, won_at)
        chatter(deal_id, created, won_at, 1)
        connection.execute(update(contacts).where(contacts.c.id == contact_ids[contact_index]).values(status="customer"))

    # Lost deals. Each keeps its old expected close date; the "Moved to Lost" entry dates the loss (C1).
    for name, contact_index, value, lost_from, months_ago in LOST:
        lost_on = rules.add_months(today, -months_ago) + timedelta(days=rng.randint(3, 20))
        lost_on = min(lost_on, today - timedelta(days=2))
        lost_at = _at(lost_on, 11)
        created = lost_at - timedelta(days=rng.randint(40, 80))
        deal_id = add_deal(name, contact_index, "lost", value, lost_on + timedelta(days=rng.randint(10, 40)), created)
        walk(deal_id, [*path_to[lost_from], "lost"], created, lost_at)
        chatter(deal_id, created, lost_at, 1)

    # Open deals, expected to close over the next six months, with a few running late.
    recent_moves = iter([timedelta(hours=2), timedelta(days=3, hours=1), timedelta(days=6)])
    for name, contact_index, stage, value, days in OPEN:
        created = past(rng.randint(30, 110))
        deal_id = add_deal(name, contact_index, stage, value, today + timedelta(days=days), created)
        if stage != "new":
            # The latest move of a few deals happened in the last few days.
            last_move = now - next(recent_moves, timedelta(days=rng.randint(8, 25)))
            walk(deal_id, path_to[stage], created, max(last_move, created + timedelta(days=1)))
        chatter(deal_id, created, now - timedelta(days=1), 1)

    # Notes, calls and emails on every third contact, over the past year.
    for index, contact_id in enumerate(contact_ids):
        if index % 3 == 0:
            moment = past(rng.randint(5, 330), rng.randint(9, 17))
            kind = rng.choice(["note", "call", "email"])
            add_activity(kind, rng.choice({"note": NOTES, "call": CALLS, "email": EMAILS}[kind]), moment, contact=contact_id)

    # A handful of very recent entries, so the dashboard's recent activity looks alive.
    recent = [
        ("call", "Talked through the rollout timeline", timedelta(hours=4), 0),
        ("email", "Sent the pricing sheet", timedelta(hours=6), 14),
        ("note", "Budget approved for next quarter", timedelta(days=1, hours=2), 12),
        ("call", "Left a voicemail", timedelta(days=2, hours=1), 14),
        ("email", "Shared a case study", timedelta(days=2, hours=5), 17),
    ]
    for kind, text, ago, contact_index in recent:
        add_activity(kind, text, now - ago, contact=contact_ids[contact_index])

    # Follow-ups: some overdue, some coming up, some already done.
    open_deal_ids = {
        name: deal_id
        for name, deal_id in connection.execute(select(deals.c.name, deals.c.id).where(deals.c.stage.in_(rules.OPEN_STAGES)))
    }
    follow_ups = [
        ("email", FOLLOW_UPS[0], "deal", "Fleet telematics rollout", -4),
        ("call", FOLLOW_UPS[1], "contact", 14, -2),
        ("note", FOLLOW_UPS[6], "deal", "Cobalt Finance risk module", -6),
        ("call", FOLLOW_UPS[2], "deal", "Northwind Clinics renewal", 0),
        ("email", FOLLOW_UPS[3], "deal", "Brightline Retail POS upgrade", 6),
        ("call", "Intro call", "contact", 9, 13),
        ("note", FOLLOW_UPS[4], "deal", "Atlas Manufacturing ERP link", 3),
        ("email", FOLLOW_UPS[5], "deal", "Cobalt mobile banking", 10),
        ("call", "Check in after the trial", "deal", "Lumen analytics", 30),
    ]
    for kind, text, kind_of_record, ref, due_in in follow_ups:
        logged = now - timedelta(days=max(2, -due_in + 5), hours=rng.randint(1, 5))
        target = {"deal": open_deal_ids[ref]} if kind_of_record == "deal" else {"contact": contact_ids[ref]}
        add_activity(kind, text, logged, follow_up_date=today + timedelta(days=due_in), **target)
    for days_ago in (12, 25, 40):
        moment = past(days_ago + 7)
        add_activity(
            "call", "Confirm the delivery date", moment,
            contact=contact_ids[rng.randrange(len(contact_ids))],
            follow_up_date=today - timedelta(days=days_ago), done=True,
        )

    # Positions within each column: soonest close date at the top.
    for stage in rules.STAGES:
        ids = connection.scalars(
            select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.close_date, deals.c.id)
        ).all()
        for position, deal_id in enumerate(ids):
            connection.execute(update(deals).where(deals.c.id == deal_id).values(position=position))
