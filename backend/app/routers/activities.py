from datetime import date

from fastapi import APIRouter
from sqlalchemy import Connection

from app.deps import Conn, CurrentUser, Now, Today
from app.schemas import ActivityCreate, ActivityUpdate
from app.services import records
from app.tables import activities

router = APIRouter(prefix="/activities", tags=["activities"])


def _one(conn: Connection, activity_id: int, today: date) -> dict:
    return records.labelled_activities(conn, activities.c.id == activity_id, today)[0]


@router.post("", status_code=201)
def create_activity(
    body: ActivityCreate,
    conn: Conn,
    today: Today,
    at: Now,
    user: CurrentUser,
):
    activity_id = records.create_activity(conn, body.model_dump(), at, user)
    return _one(conn, activity_id, today)


@router.patch("/{activity_id}")
def update_activity(
    activity_id: int,
    body: ActivityUpdate,
    conn: Conn,
    today: Today,
    at: Now,
    user: CurrentUser,
):
    records.update_activity(conn, activity_id, body.model_dump(exclude_unset=True), at, user)
    return _one(conn, activity_id, today)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Conn):
    records.delete_activity(conn, activity_id)
