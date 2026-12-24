from fastapi import APIRouter
from sqlalchemy import Connection, select

from app.deps import Conn, Now, Today
from app.schemas import ContactCreate, ContactUpdate, Status
from app.services import deletes, records, timeline
from app.services.deals import list_deals
from app.tables import organizations

router = APIRouter(prefix="/contacts", tags=["contacts"])


def _one(conn: Connection, contact_id: int) -> dict:
    row = records.get_contact_row(conn, contact_id)
    org_name = None
    if row.organization_id is not None:
        org_name = conn.scalar(select(organizations.c.name).where(organizations.c.id == row.organization_id))
    return records.contact_dict(row, org_name)


@router.get("")
def list_contacts(
    conn: Conn,
    q: str | None = None,
    status: Status | None = None,
):
    return records.list_contacts(conn, q, status)


@router.post("", status_code=201)
def create_contact(
    body: ContactCreate,
    conn: Conn,
    at: Now,
):
    contact_id = records.create_contact(conn, body.model_dump(), at)
    return _one(conn, contact_id)


@router.get("/{contact_id}")
def get_contact(
    contact_id: int,
    conn: Conn,
    today: Today,
):
    return {
        **_one(conn, contact_id),
        "deals": list_deals(conn, today, contact_id=contact_id),
        "timeline": timeline.contact_timeline(conn, contact_id, today),
    }


@router.patch("/{contact_id}")
def update_contact(
    contact_id: int,
    body: ContactUpdate,
    conn: Conn,
    at: Now,
):
    records.update_contact(conn, contact_id, body.model_dump(exclude_unset=True), at)
    return _one(conn, contact_id)


@router.get("/{contact_id}/delete-impact")
def delete_impact(contact_id: int, conn: Conn):
    return deletes.contact_impact(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(
    contact_id: int,
    conn: Conn,
    at: Now,
):
    deletes.delete_contact(conn, contact_id, at)
