from datetime import date, datetime

from fastapi import APIRouter, Depends
from sqlalchemy import Connection

from app.db import get_conn
from app.deps import get_now, get_today
from app.schemas import DealCreate, DealMove, DealUpdate, Stage
from app.services import deals, deletes, timeline

router = APIRouter(prefix="/deals", tags=["deals"])


@router.get("")
def list_deals(
    q: str | None = None,
    stage: Stage | None = None,
    conn: Connection = Depends(get_conn),
    today: date = Depends(get_today),
):
    return deals.list_deals(conn, today, q, stage)


@router.post("", status_code=201)
def create_deal(
    body: DealCreate,
    conn: Connection = Depends(get_conn),
    today: date = Depends(get_today),
    at: datetime = Depends(get_now),
):
    deal_id = deals.create_deal(conn, body.model_dump(), today, at)
    return deals.get_deal(conn, deal_id, today)


@router.get("/{deal_id}")
def get_deal(
    deal_id: int,
    conn: Connection = Depends(get_conn),
    today: date = Depends(get_today),
):
    return {**deals.get_deal(conn, deal_id, today), "timeline": timeline.deal_timeline(conn, deal_id, today)}


@router.patch("/{deal_id}")
def update_deal(
    deal_id: int, body: DealUpdate, conn: Connection = Depends(get_conn), today: date = Depends(get_today),
    at: datetime = Depends(get_now),
):
    deals.update_deal(conn, deal_id, body.model_dump(exclude_unset=True), today, at)
    return deals.get_deal(conn, deal_id, today)


@router.post("/{deal_id}/move")
def move_deal(
    deal_id: int,
    body: DealMove,
    conn: Connection = Depends(get_conn),
    today: date = Depends(get_today),
    at: datetime = Depends(get_now),
):
    deals.move(conn, deal_id, body.stage, body.index, today, at)
    return deals.get_deal(conn, deal_id, today)


@router.get("/{deal_id}/delete-impact")
def delete_impact(deal_id: int, conn: Connection = Depends(get_conn)):
    return deletes.deal_impact(conn, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: Connection = Depends(get_conn)):
    deletes.delete_deal(conn, deal_id)
