from fastapi import APIRouter
from pydantic import BaseModel

from app.deps import Conn
from app.services import search as search_service

router = APIRouter(prefix="/search", tags=["search"])


class OrganizationHit(BaseModel):
    id: int
    name: str
    industry: str | None


class ContactHit(BaseModel):
    id: int
    name: str
    organization_name: str | None
    job_title: str | None


class DealHit(BaseModel):
    id: int
    name: str
    organization_name: str | None
    stage: str


class SearchResults(BaseModel):
    organizations: list[OrganizationHit]
    contacts: list[ContactHit]
    deals: list[DealHit]


@router.get("", response_model=SearchResults)
def search(conn: Conn, q: str | None = None):
    return search_service.search(conn, q)
