from datetime import date, datetime

from fastapi import APIRouter, Depends
from sqlalchemy import Connection

from app.db import get_conn
from app.deps import get_now, get_today
from app.schemas import OrganizationCreate, OrganizationUpdate
from app.services import deletes, records, timeline
from app.services.deals import list_deals

router = APIRouter(prefix="/organizations", tags=["organizations"])


def _summary(conn: Connection, org_id: int) -> dict:
    row = records.get_organization_row(conn, org_id)
    for item in records.list_organizations(conn):
        if item["id"] == org_id:
            return item
    return records.org_dict(row)


@router.get("")
def list_organizations(q: str | None = None, conn: Connection = Depends(get_conn)):
    return records.list_organizations(conn, q)


@router.post("", status_code=201)
def create_organization(
    body: OrganizationCreate,
    conn: Connection = Depends(get_conn),
    at: datetime = Depends(get_now),
):
    org_id = records.create_organization(conn, body.model_dump(), at)
    return _summary(conn, org_id)


@router.get("/{org_id}")
def get_organization(
    org_id: int,
    conn: Connection = Depends(get_conn),
    today: date = Depends(get_today),
):
    return {
        **_summary(conn, org_id),
        "contacts": records.list_contacts(conn, organization_id=org_id),
        "deals": list_deals(conn, today, organization_id=org_id),
        "timeline": timeline.organization_timeline(conn, org_id, today),
    }


@router.patch("/{org_id}")
def update_organization(
    org_id: int,
    body: OrganizationUpdate,
    conn: Connection = Depends(get_conn),
    at: datetime = Depends(get_now),
):
    records.update_organization(conn, org_id, body.model_dump(exclude_unset=True), at)
    return _summary(conn, org_id)


@router.get("/{org_id}/delete-impact")
def delete_impact(org_id: int, conn: Connection = Depends(get_conn)):
    return deletes.organization_impact(conn, org_id)


@router.delete("/{org_id}", status_code=204)
def delete_organization(
    org_id: int,
    conn: Connection = Depends(get_conn),
    at: datetime = Depends(get_now),
):
    deletes.delete_organization(conn, org_id, at)
