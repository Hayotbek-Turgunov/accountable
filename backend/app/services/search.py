"""The top bar search: a few matches from each kind of record, with only what the dropdown shows."""

from sqlalchemy import Connection, func, select

from app.services.records import contact_name, search_condition
from app.tables import contacts, deals, organizations

LIMIT = 5


def _organizations(conn: Connection, q: str | None) -> list[dict]:
    condition = search_condition([organizations.c.name, organizations.c.website, organizations.c.industry], q)
    query = (
        select(organizations.c.id, organizations.c.name, organizations.c.industry)
        .where(condition)
        .order_by(func.lower(organizations.c.name), organizations.c.id)
        .limit(LIMIT)
    )
    return [{"id": row.id, "name": row.name, "industry": row.industry} for row in conn.execute(query)]


def _contacts(conn: Connection, q: str | None) -> list[dict]:
    full_name = contacts.c.first_name + " " + func.coalesce(contacts.c.last_name, "")
    condition = search_condition(
        [contacts.c.first_name, contacts.c.last_name, full_name, contacts.c.email, contacts.c.job_title], q
    )
    query = (
        select(
            contacts.c.id,
            contacts.c.first_name,
            contacts.c.last_name,
            contacts.c.job_title,
            organizations.c.name.label("organization_name"),
        )
        .outerjoin(organizations, organizations.c.id == contacts.c.organization_id)
        .where(condition)
        .order_by(func.lower(contacts.c.first_name), func.lower(contacts.c.last_name), contacts.c.id)
        .limit(LIMIT)
    )
    return [
        {
            "id": row.id,
            "name": contact_name(row.first_name, row.last_name),
            "organization_name": row.organization_name,
            "job_title": row.job_title,
        }
        for row in conn.execute(query)
    ]


def _deals(conn: Connection, q: str | None) -> list[dict]:
    query = (
        select(deals.c.id, deals.c.name, deals.c.stage, organizations.c.name.label("organization_name"))
        .outerjoin(organizations, organizations.c.id == deals.c.organization_id)
        .where(search_condition([deals.c.name], q))
        .order_by(func.lower(deals.c.name), deals.c.id)
        .limit(LIMIT)
    )
    return [
        {"id": row.id, "name": row.name, "organization_name": row.organization_name, "stage": row.stage}
        for row in conn.execute(query)
    ]


def search(conn: Connection, q: str | None) -> dict[str, list[dict]]:
    """Up to 5 organizations, contacts and deals matching q. No query gives three empty lists."""
    if not q or not q.strip():
        return {"organizations": [], "contacts": [], "deals": []}
    return {"organizations": _organizations(conn, q), "contacts": _contacts(conn, q), "deals": _deals(conn, q)}
