import os
from pathlib import Path
from zoneinfo import ZoneInfo

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
FRONTEND_DIST = REPO_ROOT / "frontend" / "dist"

DEFAULT_TIME_ZONE = "America/New_York"
DEPLOYED_SETTINGS = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")


class SettingsError(Exception):
    """A setting is missing or wrong. The message says which one, and is shown when the app refuses to start."""


def _setting(name: str) -> str:
    return os.environ.get(name, "").strip()


def _required(name: str) -> str:
    value = _setting(name)
    if not value:
        raise SettingsError(f"{name} is not set. Add it to .env, or to the settings on Render.")
    return value


def db_path() -> Path:
    """The SQLite file: ACCOUNTABLE_DB if set (relative paths are from the repo root), else data/accountable.db."""
    raw = _setting("ACCOUNTABLE_DB") or "data/accountable.db"
    path = Path(raw)
    if not path.is_absolute():
        path = REPO_ROOT / path
    return path


def database_url() -> str:
    return _required("DATABASE_URL")


def supabase_url() -> str:
    return _required("SUPABASE_URL").rstrip("/")


def supabase_publishable_key() -> str:
    return _required("SUPABASE_PUBLISHABLE_KEY")


def check_settings(local: bool) -> None:
    """Stop the app at the start when a setting is missing or wrong, naming it. The local app needs no
    Supabase settings (C18), so it only has the time zone to check."""
    if not local:
        missing = [name for name in DEPLOYED_SETTINGS if not _setting(name)]
        if missing:
            raise SettingsError(f"{', '.join(missing)} not set. Add them to .env, or to the settings on Render.")
    team_zone()


def _team_zone_name() -> str:
    return _setting("TEAM_TIME_ZONE") or DEFAULT_TIME_ZONE


def team_zone() -> ZoneInfo:
    name = _team_zone_name()
    try:
        return ZoneInfo(name)
    except (KeyError, ValueError, OSError) as error:
        # ZoneInfoNotFoundError is a KeyError. A name like "../x" is a ValueError.
        raise SettingsError(
            f"TEAM_TIME_ZONE is '{name}', which isn't a time zone. Use a name like {DEFAULT_TIME_ZONE}."
        ) from error
