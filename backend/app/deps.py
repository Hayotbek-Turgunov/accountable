from datetime import UTC, date, datetime
from typing import Annotated

from fastapi import Depends
from sqlalchemy import Connection

from app import config
from app.auth import User, current_user
from app.db import get_conn


def utc_now() -> datetime:
    """The current instant. Tests replace this to fix it, and TEAM_TIME_ZONE to move the zone."""
    return datetime.now(UTC)


def get_now() -> datetime:
    """The time in the team time zone (D42), to the second, with no zone attached. Tests override this
    along with get_today."""
    return utc_now().astimezone(config.team_zone()).replace(microsecond=0, tzinfo=None)


def get_today() -> date:
    """Today's date in the team time zone, not the computer's clock. Tests override this to fix the date."""
    return get_now().date()


# "function" commits before the response is sent. FastAPI's default commits after it, so the frontend's
# refetch, sent as soon as a save returns, could still read the old data.
Conn = Annotated[Connection, Depends(get_conn, scope="function")]
Today = Annotated[date, Depends(get_today)]
Now = Annotated[datetime, Depends(get_now)]
CurrentUser = Annotated[User, Depends(current_user)]
