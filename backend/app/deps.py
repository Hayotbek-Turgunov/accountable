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


Conn = Annotated[Connection, Depends(get_conn)]
Today = Annotated[date, Depends(get_today)]
Now = Annotated[datetime, Depends(get_now)]
