from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy import Connection

from app.db import get_conn
from app.deps import get_today
from app.services.dashboard import dashboard

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard")
def get_dashboard(
    conn: Connection = Depends(get_conn),
    today: date = Depends(get_today),
):
    return dashboard(conn, today)
