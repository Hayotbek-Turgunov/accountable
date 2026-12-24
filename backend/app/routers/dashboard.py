from fastapi import APIRouter

from app.deps import Conn, Today
from app.services.dashboard import dashboard

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard")
def get_dashboard(
    conn: Conn,
    today: Today,
):
    return dashboard(conn, today)
