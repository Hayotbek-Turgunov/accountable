from datetime import date, datetime

from fastapi import APIRouter, Depends
from sqlalchemy import Connection

from app.db import get_conn
from app.deps import get_now, get_today
from app.schemas import ActivityCreate, ActivityUpdate
from app.services import records
from app.tables import activities

router = APIRouter(prefix="/activities", tags=["activities"])


def _one(conn: Connection, activity_id: int, today: date) -> dict:
    return records.labelled_activities(conn, activities.c.id == activity_id, today)[0]


@router.post("", status_code=201)
def create_activity(
    body: ActivityCreate,
    conn: Connection = Depends(get_conn),
    today: date = Depends(get_today),
    at: datetime = Depends(get_now),
):
    activity_id = records.create_activity(conn, body.model_dump(), at)
    return _one(conn, activity_id, today)


@router.patch("/{activity_id}")
def update_activity(
    activity_id: int, body: ActivityUpdate, conn: Connection = Depends(get_conn), today: date = Depends(get_today),
    at: datetime = Depends(get_now),
):
    records.update_activity(conn, activity_id, body.model_dump(exclude_unset=True), at)
    return _one(conn, activity_id, today)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Connection = Depends(get_conn)):
    records.delete_activity(conn, activity_id)
