from fastapi import APIRouter

from app.deps import Conn, CurrentUser, Now, Today
from app.schemas import OrganizationCreate, OrganizationUpdate
from app.services import deletes, records, timeline
from app.services.deals import list_deals

router = APIRouter(prefix="/organizations", tags=["organizations"])


@router.get("")
def list_organizations(conn: Conn, q: str | None = None):
    return records.list_organizations(conn, q)


@router.post("", status_code=201)
def create_organization(
    body: OrganizationCreate,
    conn: Conn,
    at: Now,
    user: CurrentUser,
):
    org_id = records.create_organization(conn, body.model_dump(), at, user)
    return records.get_organization(conn, org_id)


@router.get("/{org_id}")
def get_organization(
    org_id: int,
    conn: Conn,
    today: Today,
):
    return {
        **records.get_organization(conn, org_id),
        "contacts": records.list_contacts(conn, organization_id=org_id),
        "deals": list_deals(conn, today, organization_id=org_id),
        "timeline": timeline.organization_timeline(conn, org_id, today),
    }


@router.patch("/{org_id}")
def update_organization(
    org_id: int,
    body: OrganizationUpdate,
    conn: Conn,
    at: Now,
    user: CurrentUser,
):
    records.update_organization(conn, org_id, body.model_dump(exclude_unset=True), at, user)
    return records.get_organization(conn, org_id)


@router.get("/{org_id}/delete-impact")
def delete_impact(org_id: int, conn: Conn):
    return deletes.organization_impact(conn, org_id)


@router.delete("/{org_id}", status_code=204)
def delete_organization(
    org_id: int,
    conn: Conn,
    at: Now,
):
    deletes.delete_organization(conn, org_id, at)
