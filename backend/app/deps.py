from datetime import date, datetime
from typing import Annotated

from fastapi import Depends
from sqlalchemy import Connection

from app.db import get_conn


def get_today() -> date:
    """Today's local date. Tests override this to fix the date."""
    return date.today()


def get_now() -> datetime:
    """The local time, to the second. Tests override this along with get_today."""
    return datetime.now().replace(microsecond=0)


# "function" commits before the response is sent. FastAPI's default commits after it, so the frontend's
# refetch, sent as soon as a save returns, could still read the old data.
Conn = Annotated[Connection, Depends(get_conn, scope="function")]
Today = Annotated[date, Depends(get_today)]
Now = Annotated[datetime, Depends(get_now)]
