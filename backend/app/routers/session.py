from fastapi import APIRouter

from app import config
from app.deps import CurrentUser

router = APIRouter(tags=["session"])


@router.get("/me")
def me(user: CurrentUser) -> dict:
    return {"id": user.id, "name": user.name, "email": user.email, "time_zone": config.team_zone().key}
