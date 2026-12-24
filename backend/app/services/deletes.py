"""What a delete affects (for the confirm dialog), and the deletes themselves (spec 6.3)."""

from datetime import datetime

from sqlalchemy import Connection, delete, func, select, update

from app.services.deals import column_ids, get_deal_row, renumber
from app.services.records import get_contact_row, get_organization_row
from app.tables import activities, contacts, deals, organizations


def _count(conn: Connection, table, condition) -> int:
    return conn.scalar(select(func.count()).select_from(table).where(condition)) or 0


def organization_impact(conn: Connection, org_id: int) -> dict:
    get_organization_row(conn, org_id)
    return {
        "contacts": _count(conn, contacts, contacts.c.organization_id == org_id),
        "deals": _count(conn, deals, deals.c.organization_id == org_id),
    }


def contact_impact(conn: Connection, contact_id: int) -> dict:
    get_contact_row(conn, contact_id)
    return {
        "activities": _count(conn, activities, activities.c.contact_id == contact_id),
        "deals": _count(conn, deals, deals.c.contact_id == contact_id),
    }


def deal_impact(conn: Connection, deal_id: int) -> dict:
    get_deal_row(conn, deal_id)
    return {"activities": _count(conn, activities, activities.c.deal_id == deal_id)}


def delete_organization(conn: Connection, org_id: int, now: datetime) -> None:
    """Its contacts and deals are kept, no longer linked to an organization."""
    get_organization_row(conn, org_id)
    conn.execute(
        update(contacts).where(contacts.c.organization_id == org_id).values(organization_id=None, updated_at=now)
    )
    conn.execute(update(deals).where(deals.c.organization_id == org_id).values(organization_id=None, updated_at=now))
    conn.execute(delete(organizations).where(organizations.c.id == org_id))


def delete_contact(conn: Connection, contact_id: int, now: datetime) -> None:
    """Their activities are deleted, and their deals keep going without a main contact (C5)."""
    get_contact_row(conn, contact_id)
    conn.execute(delete(activities).where(activities.c.contact_id == contact_id))
    conn.execute(update(deals).where(deals.c.contact_id == contact_id).values(contact_id=None, updated_at=now))
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))


def delete_deal(conn: Connection, deal_id: int) -> None:
    """Its activities are deleted with it, and its column closes the gap."""
    row = get_deal_row(conn, deal_id)
    conn.execute(delete(activities).where(activities.c.deal_id == deal_id))
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    renumber(conn, column_ids(conn, row.stage))
