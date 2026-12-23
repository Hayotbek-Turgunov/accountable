from datetime import date, datetime


def get_today() -> date:
    """Today's local date. Tests override this to fix the date."""
    return date.today()


def get_now() -> datetime:
    """The local time, to the second. Tests override this along with get_today."""
    return datetime.now().replace(microsecond=0)
