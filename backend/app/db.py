from collections.abc import Iterator
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import Connection, CursorResult, Engine, create_engine, event

from app.config import BACKEND_DIR

_engine: Engine | None = None


def make_engine(path: Path) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}", connect_args={"check_same_thread": False})

    # The one place with raw SQL: SQLAlchemy has no Core construct for SQLite's connection
    # settings, so foreign keys and WAL are turned on with PRAGMA (spec 6.2).
    @event.listens_for(engine, "connect")
    def _on_connect(dbapi_connection, _record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.close()

    return engine


def set_engine(engine: Engine) -> None:
    global _engine
    _engine = engine


def get_engine() -> Engine:
    if _engine is None:
        raise RuntimeError("The database engine hasn't been set up")
    return _engine


def migrate(engine: Engine) -> None:
    """Apply any missing Alembic migrations to the engine's database."""
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "migrations"))
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        command.upgrade(config, "head")


def get_conn() -> Iterator[Connection]:
    """FastAPI dependency: one transaction per request."""
    with get_engine().begin() as connection:
        yield connection


def inserted_id(result: CursorResult) -> int:
    """The id of the row an insert just created."""
    primary_key = result.inserted_primary_key
    if primary_key is None:
        raise RuntimeError("The insert did not create a row")
    return primary_key[0]
