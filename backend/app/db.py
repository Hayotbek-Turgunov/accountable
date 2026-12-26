from collections.abc import Iterable, Iterator
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import Connection, CursorResult, Engine, create_engine, event, inspect
from sqlalchemy.dialects import postgresql

from app import config
from app.tables import ALL_TABLES

_engine: Engine | None = None


def enable_sqlite_pragmas(dbapi_connection, _record) -> None:
    # The one place with raw SQL: SQLAlchemy has no Core construct for SQLite's connection
    # settings, so foreign keys and WAL are turned on with PRAGMA (spec 6.2).
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.close()


def enable_sqlite_wal(dbapi_connection, _record) -> None:
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.close()


def make_engine(path: Path, enforce_foreign_keys: bool = True) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}", connect_args={"check_same_thread": False})
    event.listen(engine, "connect", enable_sqlite_pragmas if enforce_foreign_keys else enable_sqlite_wal)
    return engine


def postgres_url(url: str) -> str:
    """Supabase gives a `postgresql://` address, which SQLAlchemy would hand to a driver we don't use."""
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url.removeprefix(prefix)
    return url


def make_postgres_engine(url: str) -> Engine:
    # A free Supabase project sleeps and drops idle connections, so each one is checked before it's used.
    # Not preparing statements lets the same address work behind Supabase's transaction pooler.
    return create_engine(postgres_url(url), pool_pre_ping=True, connect_args={"prepare_threshold": None})


def build_engine(local: bool) -> Engine:
    """The local app reads only ACCOUNTABLE_DB and the deployed app only DATABASE_URL, so neither can end up
    on the other's database (NFR12)."""
    if local:
        return make_engine(config.db_path())
    return make_postgres_engine(config.database_url())


def set_engine(engine: Engine) -> None:
    global _engine
    _engine = engine


def get_engine() -> Engine:
    if _engine is None:
        raise RuntimeError("The database engine hasn't been set up")
    return _engine


def database_is_new(engine: Engine) -> bool:
    """True before the first migration has run, and never again, even if every record is deleted (S38)."""
    ours = {"alembic_version", "users", *(table.name for table in ALL_TABLES)}
    return not ours & set(inspect(engine).get_table_names())


def row_level_security_statements(dialect_name: str, table_names: Iterable[str], enable: bool = True) -> list[str]:
    """Switch row level security on or off, on Postgres only (C20). Alembic has no operation for it."""
    if dialect_name != "postgresql":
        return []
    quote = postgresql.dialect().identifier_preparer.quote
    action = "ENABLE" if enable else "DISABLE"
    return [f"ALTER TABLE {quote(name)} {action} ROW LEVEL SECURITY" for name in table_names]


def alembic_config() -> Config:
    alembic = Config(str(config.BACKEND_DIR / "alembic.ini"))
    alembic.set_main_option("script_location", str(config.BACKEND_DIR / "migrations"))
    return alembic


def _run_migrations(engine: Engine, action) -> None:
    alembic = alembic_config()
    migration_engine = engine
    if engine.dialect.name == "sqlite" and engine.url.database:
        # SQLite changes most columns by copying the table. With foreign keys on, dropping the old copy
        # would also delete or unlink the rows that point at it, so migrations run with them off. This is
        # SQLite's own advice for schema changes. Every other connection has them on.
        migration_engine = make_engine(Path(engine.url.database), enforce_foreign_keys=False)
    try:
        with migration_engine.begin() as connection:
            alembic.attributes["connection"] = connection
            action(alembic)
    finally:
        if migration_engine is not engine:
            migration_engine.dispose()


def migrate(engine: Engine, revision: str = "head") -> None:
    """Apply any missing Alembic migrations to the engine's database, up to the revision."""
    _run_migrations(engine, lambda alembic: command.upgrade(alembic, revision))


def rollback(engine: Engine, revision: str) -> None:
    """Undo migrations down to the revision. Only the tests do this."""
    _run_migrations(engine, lambda alembic: command.downgrade(alembic, revision))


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
