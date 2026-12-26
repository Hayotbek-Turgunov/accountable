"""Deals: creating, editing, the stage rules and pipeline order."""

from datetime import date, datetime
from typing import Any

from sqlalchemy import Connection, insert, select, update

from app import rules
from app.auth import User
from app.db import inserted_id
from app.errors import FieldError, NotFound
from app.services.records import (
    add_stage_change,
    author_columns,
    author_fields,
    can_exist,
    contact_name,
    join_authors,
    search_condition,
)
from app.tables import contacts, deals, organizations


def deal_dict(row, today: date) -> dict:
    return {
        "id": row.id,
        "name": row.name,
        "organization_id": row.organization_id,
        "organization_name": row.organization_name,
        "contact_id": row.contact_id,
        "contact_name": contact_name(row.contact_first_name, row.contact_last_name) or None,
        "stage": row.stage,
        "value": row.value,
        "probability": row.probability,
        "expected_revenue": rules.expected_revenue(row.value, row.probability),
        "close_date": row.close_date,
        "late": rules.is_late(row.stage, row.close_date, today),
        "position": row.position,
        "created_at": row.created_at,
        "updated_at": row.updated_at,
        **author_fields(row),
    }


def _deal_query():
    query = (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.first_name.label("contact_first_name"),
            contacts.c.last_name.label("contact_last_name"),
            *author_columns(),
        )
        .outerjoin(organizations, organizations.c.id == deals.c.organization_id)
        .outerjoin(contacts, contacts.c.id == deals.c.contact_id)
    )
    return join_authors(query, deals)


def list_deals(
    conn: Connection,
    today: date,
    q: str | None = None,
    stage: str | None = None,
    organization_id: int | None = None,
    contact_id: int | None = None,
) -> list[dict]:
    query = _deal_query().order_by(deals.c.close_date.is_(None), deals.c.close_date, deals.c.id)
    condition = search_condition([deals.c.name], q)
    if condition is not None:
        query = query.where(condition)
    if stage:
        query = query.where(deals.c.stage == stage)
    if organization_id is not None:
        query = query.where(deals.c.organization_id == organization_id)
    if contact_id is not None:
        query = query.where(deals.c.contact_id == contact_id)
    return [deal_dict(row, today) for row in conn.execute(query)]


def get_deal(conn: Connection, deal_id: int, today: date) -> dict:
    if not can_exist(deal_id):
        raise NotFound("Deal")
    row = conn.execute(_deal_query().where(deals.c.id == deal_id)).first()
    if row is None:
        raise NotFound("Deal")
    return deal_dict(row, today)


def get_deal_row(conn: Connection, deal_id: int):
    if not can_exist(deal_id):
        raise NotFound("Deal")
    row = conn.execute(select(deals).where(deals.c.id == deal_id)).first()
    if row is None:
        raise NotFound("Deal")
    return row


def _check_links(conn: Connection, organization_id: int | None, contact_id: int | None) -> None:
    if organization_id is not None:
        if (
            not can_exist(organization_id)
            or conn.execute(select(organizations.c.id).where(organizations.c.id == organization_id)).first() is None
        ):
            raise FieldError("organization_id", "That organization doesn't exist")
    if contact_id is not None:
        if organization_id is None:
            raise FieldError("contact_id", "Choose an organization before a main contact")
        contact = can_exist(contact_id) and conn.execute(select(contacts).where(contacts.c.id == contact_id)).first()
        if not contact:
            raise FieldError("contact_id", "That contact doesn't exist")
        if organization_id is None or contact.organization_id != organization_id:
            raise FieldError("contact_id", "The main contact must work at the deal's organization")


def column_ids(conn: Connection, stage: str, exclude: int | None = None) -> list[int]:
    query = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    return [deal_id for deal_id in conn.scalars(query) if deal_id != exclude]


def renumber(conn: Connection, ids: list[int]) -> None:
    for position, deal_id in enumerate(ids):
        conn.execute(update(deals).where(deals.c.id == deal_id).values(position=position))


def _won(conn: Connection, deal_id: int, contact_id: int | None, today: date, now: datetime, user: User) -> None:
    """Won: the close date becomes today, and the main contact becomes a customer (S41: by the same person)."""
    conn.execute(
        update(deals).where(deals.c.id == deal_id).values(close_date=today, updated_at=now, updated_by=user.id)
    )
    if contact_id is not None:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == contact_id)
            .values(status="customer", updated_at=now, updated_by=user.id)
        )


def create_deal(conn: Connection, fields: dict, today: date, now: datetime, user: User) -> int:
    _check_links(conn, fields["organization_id"], fields.get("contact_id"))
    stage = fields.get("stage") or "new"
    values: dict[str, Any] = {**fields, "stage": stage}
    if values.get("probability") is None:
        values["probability"] = rules.default_probability(stage)
    if stage == "won":
        values["close_date"] = today
    # A new deal goes to the top of its column (S11).
    column = column_ids(conn, stage)
    result = conn.execute(
        insert(deals).values(
            **values, position=0, created_at=now, updated_at=now, created_by=user.id, updated_by=user.id
        )
    )
    deal_id = inserted_id(result)
    renumber(conn, [deal_id, *column])
    if stage == "won" and values.get("contact_id") is not None:
        _won(conn, deal_id, values["contact_id"], today, now, user)
    return deal_id


def update_deal(conn: Connection, deal_id: int, fields: dict, today: date, now: datetime, user: User) -> None:
    row = get_deal_row(conn, deal_id)
    organization_id = fields.get("organization_id", row.organization_id)
    contact_id = fields.get("contact_id", row.contact_id)

    if "organization_id" in fields and fields["organization_id"] is None and row.organization_id is not None:
        # A deal that has an organization keeps one. One left without (C6) can stay without.
        raise FieldError("organization_id", "Choose an organization")
    if "organization_id" in fields and "contact_id" not in fields and organization_id != row.organization_id:
        # The old main contact works somewhere else, so it no longer fits.
        contact_id = None
        fields["contact_id"] = None
    if organization_id != row.organization_id or contact_id != row.contact_id:
        # Only a changed link is checked. An unchanged one is kept as it is, even when the
        # organization was deleted (C6) or the contact has since moved to another organization.
        _check_links(conn, organization_id, contact_id)

    new_stage = fields.pop("stage", row.stage)
    if "probability" in fields and fields["probability"] is None:
        del fields["probability"]
    if fields:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**fields, updated_at=now, updated_by=user.id))
    if new_stage != row.stage:
        # Goes to the top of its new column. A typed probability in the same edit is kept (S3).
        change_stage(conn, deal_id, new_stage, 0, today, now, user, keep_probability="probability" in fields)


def change_stage(
    conn: Connection,
    deal_id: int,
    stage: str,
    index: int,
    today: date,
    now: datetime,
    user: User,
    keep_probability: bool = False,
) -> None:
    """Puts the deal at `index` in `stage`'s column, applying the stage rules if the stage changes.
    The deal is changed by `user` either way. The other cards that get new positions aren't."""
    row = get_deal_row(conn, deal_id)
    old_stage = row.stage
    values: dict[str, Any] = {"updated_at": now, "updated_by": user.id}
    if stage != old_stage:
        values["stage"] = stage
        if not keep_probability:
            values["probability"] = rules.default_probability(stage)
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    if stage != old_stage:
        add_stage_change(conn, deal_id, old_stage, stage, now, user)
        if stage == "won":
            _won(conn, deal_id, row.contact_id, today, now, user)
        # Reopening a won deal keeps its close date and its contact's status (C11).

    column = column_ids(conn, stage, exclude=deal_id)
    index = max(0, min(index, len(column)))
    column.insert(index, deal_id)
    renumber(conn, column)
    if stage != old_stage:
        renumber(conn, column_ids(conn, old_stage))


def move(conn: Connection, deal_id: int, stage: str, index: int, today: date, now: datetime, user: User) -> None:
    change_stage(conn, deal_id, stage, index, today, now, user)
