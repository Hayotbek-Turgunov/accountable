"""Reading and writing organizations, contacts and activities, plus the shapes the API returns."""

from datetime import date, datetime, timedelta

from sqlalchemy import Connection, and_, case, func, insert, or_, select, update

from app import rules
from app.auth import User
from app.db import inserted_id
from app.errors import FieldError, Locked, NotFound
from app.tables import activities, contacts, deals, organizations, users

# The largest integer Postgres stores in an ID column. A bigger ID can't belong to any record, and
# Postgres would refuse it, so it's a 404 (or a field error) before the database is asked.
MAX_ID = 2**31 - 1

# The people behind created_by and updated_by, joined to every record that returns them.
_CREATOR = users.alias("creator")
_EDITOR = users.alias("editor")


def can_exist(record_id: int) -> bool:
    return 0 < record_id <= MAX_ID


def whole(value) -> int:
    """A total as a whole number. Postgres SUM gives a decimal, which JSON would not send as a number."""
    return int(value or 0)


def _display_name(person):
    return func.coalesce(func.nullif(func.trim(person.c.name), ""), person.c.email)


def author_columns() -> list:
    """The names to read next to a record's created_by and updated_by, once `join_authors` has run."""
    return [_display_name(_CREATOR).label("created_by_name"), _display_name(_EDITOR).label("updated_by_name")]


def join_authors(query, table):
    """Add the two author joins for records of `table`. Nobody, if the record has no author."""
    return query.outerjoin(_CREATOR, _CREATOR.c.id == table.c.created_by).outerjoin(
        _EDITOR, _EDITOR.c.id == table.c.updated_by
    )


def _author(user_id: str | None, name: str | None) -> dict | None:
    return None if user_id is None else {"id": user_id, "name": name}


def author_fields(row) -> dict:
    """The two author fields of a response, each {id, name} or null."""
    return {
        "created_by": _author(row.created_by, row.created_by_name),
        "updated_by": _author(row.updated_by, row.updated_by_name),
    }


def search_condition(columns, q: str | None):
    """Case-insensitive match of q anywhere in any of the columns, or None when there is nothing to match."""
    if not q or not q.strip():
        return None
    needle = q.strip().lower()
    return or_(*[func.lower(column).contains(needle, autoescape=True) for column in columns])


def contact_name(first: str | None, last: str | None) -> str:
    return " ".join(part for part in (first, last) if part)


# Organizations


def org_dict(row) -> dict:
    return {
        "id": row.id,
        "name": row.name,
        "website": row.website,
        "industry": row.industry,
        "notes": row.notes,
        "created_at": row.created_at,
        "updated_at": row.updated_at,
        **author_fields(row),
    }


def list_organizations(conn: Connection, q: str | None = None, org_id: int | None = None) -> list[dict]:
    contact_counts = (
        select(contacts.c.organization_id, func.count().label("n")).group_by(contacts.c.organization_id).subquery()
    )
    open_deals = (
        select(
            deals.c.organization_id,
            func.count().label("n"),
            func.coalesce(func.sum(deals.c.value), 0).label("value"),
        )
        .where(deals.c.stage.in_(rules.OPEN_STAGES))
        .group_by(deals.c.organization_id)
        .subquery()
    )
    query = (
        select(
            organizations,
            *author_columns(),
            func.coalesce(contact_counts.c.n, 0).label("contact_count"),
            func.coalesce(open_deals.c.n, 0).label("open_deal_count"),
            func.coalesce(open_deals.c.value, 0).label("open_value"),
        )
        .outerjoin(contact_counts, contact_counts.c.organization_id == organizations.c.id)
        .outerjoin(open_deals, open_deals.c.organization_id == organizations.c.id)
    )
    query = join_authors(query, organizations).order_by(func.lower(organizations.c.name))
    condition = search_condition([organizations.c.name, organizations.c.website, organizations.c.industry], q)
    if condition is not None:
        query = query.where(condition)
    if org_id is not None:
        query = query.where(organizations.c.id == org_id)
    return [
        {
            **org_dict(row),
            "contact_count": row.contact_count,
            "open_deal_count": row.open_deal_count,
            "open_value": whole(row.open_value),
        }
        for row in conn.execute(query)
    ]


def get_organization_row(conn: Connection, org_id: int):
    if not can_exist(org_id):
        raise NotFound("Organization")
    row = conn.execute(select(organizations).where(organizations.c.id == org_id)).first()
    if row is None:
        raise NotFound("Organization")
    return row


def get_organization(conn: Connection, org_id: int) -> dict:
    """The organization with its counts and open value."""
    get_organization_row(conn, org_id)
    return list_organizations(conn, org_id=org_id)[0]


def create_organization(conn: Connection, fields: dict, now: datetime, user: User) -> int:
    result = conn.execute(
        insert(organizations).values(**fields, created_at=now, updated_at=now, created_by=user.id, updated_by=user.id)
    )
    return inserted_id(result)


def update_organization(conn: Connection, org_id: int, fields: dict, now: datetime, user: User) -> None:
    get_organization_row(conn, org_id)
    if fields:
        conn.execute(
            update(organizations)
            .where(organizations.c.id == org_id)
            .values(**fields, updated_at=now, updated_by=user.id)
        )


# Contacts


def contact_dict(row, organization_name: str | None = None) -> dict:
    return {
        "id": row.id,
        "first_name": row.first_name,
        "last_name": row.last_name,
        "name": contact_name(row.first_name, row.last_name),
        "email": row.email,
        "phone": row.phone,
        "job_title": row.job_title,
        "organization_id": row.organization_id,
        "organization_name": organization_name,
        "status": row.status,
        "created_at": row.created_at,
        "updated_at": row.updated_at,
        **author_fields(row),
    }


def _contact_query():
    query = select(contacts, organizations.c.name.label("organization_name"), *author_columns()).outerjoin(
        organizations, organizations.c.id == contacts.c.organization_id
    )
    return join_authors(query, contacts)


def list_contacts(
    conn: Connection, q: str | None = None, status: str | None = None, organization_id: int | None = None
) -> list[dict]:
    query = _contact_query().order_by(func.lower(contacts.c.first_name), func.lower(contacts.c.last_name))
    full_name = contacts.c.first_name + " " + func.coalesce(contacts.c.last_name, "")
    condition = search_condition(
        [contacts.c.first_name, contacts.c.last_name, full_name, contacts.c.email, contacts.c.job_title], q
    )
    if condition is not None:
        query = query.where(condition)
    if status:
        query = query.where(contacts.c.status == status)
    if organization_id is not None:
        query = query.where(contacts.c.organization_id == organization_id)
    return [contact_dict(row, row.organization_name) for row in conn.execute(query)]


def get_contact_row(conn: Connection, contact_id: int):
    if not can_exist(contact_id):
        raise NotFound("Contact")
    row = conn.execute(select(contacts).where(contacts.c.id == contact_id)).first()
    if row is None:
        raise NotFound("Contact")
    return row


def get_contact(conn: Connection, contact_id: int) -> dict:
    if not can_exist(contact_id):
        raise NotFound("Contact")
    row = conn.execute(_contact_query().where(contacts.c.id == contact_id)).first()
    if row is None:
        raise NotFound("Contact")
    return contact_dict(row, row.organization_name)


def _check_organization(conn: Connection, org_id: int | None) -> None:
    if org_id is not None:
        exists = (
            can_exist(org_id) and conn.execute(select(organizations.c.id).where(organizations.c.id == org_id)).first()
        )
        if not exists:
            raise FieldError("organization_id", "That organization doesn't exist")


def create_contact(conn: Connection, fields: dict, now: datetime, user: User) -> int:
    _check_organization(conn, fields["organization_id"])
    result = conn.execute(
        insert(contacts).values(**fields, created_at=now, updated_at=now, created_by=user.id, updated_by=user.id)
    )
    return inserted_id(result)


def update_contact(conn: Connection, contact_id: int, fields: dict, now: datetime, user: User) -> None:
    row = get_contact_row(conn, contact_id)
    if "organization_id" in fields:
        # A contact that has an organization keeps one. One left without (C6) can stay without.
        if fields["organization_id"] is None and row.organization_id is not None:
            raise FieldError("organization_id", "Choose an organization")
        _check_organization(conn, fields["organization_id"])
    if fields:
        conn.execute(
            update(contacts).where(contacts.c.id == contact_id).values(**fields, updated_at=now, updated_by=user.id)
        )


# Activities


def activity_dict(row, today: date, record: dict | None = None) -> dict:
    return {
        "id": row.id,
        "type": row.type,
        "contact_id": row.contact_id,
        "deal_id": row.deal_id,
        "description": row.description,
        "occurred_at": row.occurred_at,
        "follow_up_date": row.follow_up_date,
        "done": bool(row.done),
        "follow_up_state": rules.follow_up_state(row.follow_up_date, bool(row.done), today),
        "locked": row.type == rules.STAGE_CHANGE,
        "record": record,
        **author_fields(row),
    }


def labelled_activities(conn: Connection, condition, today: date, limit: int | None = None) -> list[dict]:
    """Activities matching the condition, newest first, each with the contact or deal it belongs to."""
    contact_label = contacts.c.first_name + case(
        (contacts.c.last_name.is_not(None), " " + contacts.c.last_name), else_=""
    )
    query = (
        select(
            activities,
            contact_label.label("contact_label"),
            deals.c.name.label("deal_label"),
            *author_columns(),
        )
        .outerjoin(contacts, contacts.c.id == activities.c.contact_id)
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
    )
    query = (
        join_authors(query, activities)
        .where(condition)
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
    )
    if limit:
        query = query.limit(limit)
    items = []
    for row in conn.execute(query):
        if row.deal_id is not None:
            record = {"kind": "deal", "id": row.deal_id, "name": row.deal_label}
        else:
            record = {"kind": "contact", "id": row.contact_id, "name": row.contact_label}
        items.append(activity_dict(row, today, record))
    return items


def get_activity_row(conn: Connection, activity_id: int):
    if not can_exist(activity_id):
        raise NotFound("Activity")
    row = conn.execute(select(activities).where(activities.c.id == activity_id)).first()
    if row is None:
        raise NotFound("Activity")
    return row


def create_activity(conn: Connection, fields: dict, now: datetime, user: User) -> int:
    contact_id, deal_id = fields.get("contact_id"), fields.get("deal_id")
    if (contact_id is None) == (deal_id is None):
        raise FieldError("record", "An activity belongs to one contact or one deal")
    if contact_id is not None:
        if (
            not can_exist(contact_id)
            or conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first() is None
        ):
            raise FieldError("contact_id", "That contact doesn't exist")
    if deal_id is not None:
        if not can_exist(deal_id) or conn.execute(select(deals.c.id).where(deals.c.id == deal_id)).first() is None:
            raise FieldError("deal_id", "That deal doesn't exist")
    values = {**fields, "occurred_at": fields.get("occurred_at") or now}
    result = conn.execute(
        insert(activities).values(**values, created_at=now, updated_at=now, created_by=user.id, updated_by=user.id)
    )
    return inserted_id(result)


def _check_unlocked(row) -> None:
    if row.type == rules.STAGE_CHANGE:
        raise Locked("Stage change entries are a record of what happened, so they can't be changed or deleted")


def update_activity(conn: Connection, activity_id: int, fields: dict, now: datetime, user: User) -> None:
    row = get_activity_row(conn, activity_id)
    _check_unlocked(row)
    if "occurred_at" in fields and fields["occurred_at"] is None:
        del fields["occurred_at"]
    if fields:
        conn.execute(
            update(activities)
            .where(activities.c.id == activity_id)
            .values(**fields, updated_at=now, updated_by=user.id)
        )


def delete_activity(conn: Connection, activity_id: int) -> None:
    row = get_activity_row(conn, activity_id)
    _check_unlocked(row)
    conn.execute(activities.delete().where(activities.c.id == activity_id))


def add_stage_change(conn: Connection, deal_id: int, old: str, new: str, now: datetime, user: User) -> None:
    conn.execute(
        insert(activities).values(
            type=rules.STAGE_CHANGE,
            deal_id=deal_id,
            description=rules.stage_change_text(old, new),
            occurred_at=now,
            done=False,
            created_at=now,
            updated_at=now,
            created_by=user.id,
            updated_by=user.id,
        )
    )


def open_follow_ups(conn: Connection, today: date) -> list[dict]:
    """Follow-ups not done and due within the upcoming window or already overdue."""
    last = today + timedelta(days=rules.UPCOMING_DAYS)
    condition = and_(
        activities.c.follow_up_date.is_not(None),
        activities.c.done.is_(False),
        activities.c.follow_up_date <= last,
    )
    return labelled_activities(conn, condition, today)
