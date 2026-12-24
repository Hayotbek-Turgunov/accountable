"""The three timelines, newest first. Contact timelines are built when asked for (C10)."""

from datetime import date

from sqlalchemy import Connection, or_, select

from app.services.records import labelled_activities
from app.tables import activities, contacts, deals


def deal_timeline(conn: Connection, deal_id: int, today: date) -> list[dict]:
    return labelled_activities(conn, activities.c.deal_id == deal_id, today)


def contact_timeline(conn: Connection, contact_id: int, today: date) -> list[dict]:
    """Their own activities, plus those on deals where they're the main contact."""
    their_deals = select(deals.c.id).where(deals.c.contact_id == contact_id)
    condition = or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(their_deals))
    return labelled_activities(conn, condition, today)


def organization_timeline(conn: Connection, org_id: int, today: date) -> list[dict]:
    """Activities on the organization's contacts and deals."""
    its_contacts = select(contacts.c.id).where(contacts.c.organization_id == org_id)
    its_deals = select(deals.c.id).where(deals.c.organization_id == org_id)
    condition = or_(activities.c.contact_id.in_(its_contacts), activities.c.deal_id.in_(its_deals))
    return labelled_activities(conn, condition, today)
