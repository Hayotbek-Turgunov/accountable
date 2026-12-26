from fastapi import APIRouter

from app.deps import Conn, CurrentUser, Now, Today
from app.schemas import DealCreate, DealMove, DealUpdate, Stage
from app.services import deals, deletes, timeline

router = APIRouter(prefix="/deals", tags=["deals"])


@router.get("")
def list_deals(
    conn: Conn,
    today: Today,
    q: str | None = None,
    stage: Stage | None = None,
):
    return deals.list_deals(conn, today, q, stage)


@router.post("", status_code=201)
def create_deal(
    body: DealCreate,
    conn: Conn,
    today: Today,
    at: Now,
    user: CurrentUser,
):
    deal_id = deals.create_deal(conn, body.model_dump(), today, at, user)
    return deals.get_deal(conn, deal_id, today)


@router.get("/{deal_id}")
def get_deal(
    deal_id: int,
    conn: Conn,
    today: Today,
):
    return {**deals.get_deal(conn, deal_id, today), "timeline": timeline.deal_timeline(conn, deal_id, today)}


@router.patch("/{deal_id}")
def update_deal(
    deal_id: int,
    body: DealUpdate,
    conn: Conn,
    today: Today,
    at: Now,
    user: CurrentUser,
):
    deals.update_deal(conn, deal_id, body.model_dump(exclude_unset=True), today, at, user)
    return deals.get_deal(conn, deal_id, today)


@router.post("/{deal_id}/move")
def move_deal(
    deal_id: int,
    body: DealMove,
    conn: Conn,
    today: Today,
    at: Now,
    user: CurrentUser,
):
    deals.move(conn, deal_id, body.stage, body.index, today, at, user)
    return deals.get_deal(conn, deal_id, today)


@router.get("/{deal_id}/delete-impact")
def delete_impact(deal_id: int, conn: Conn):
    return deletes.deal_impact(conn, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: Conn):
    deletes.delete_deal(conn, deal_id)
