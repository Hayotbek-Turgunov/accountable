from alembic import context
from app.config import db_path
from app.db import make_engine
from app.tables import metadata

config = context.config


def run_migrations() -> None:
    if context.is_offline_mode():
        run_offline()
        return
    # The app passes its own connection in, SQLite or Postgres. Running `alembic` by hand uses ACCOUNTABLE_DB.
    connection = config.attributes.get("connection")
    if connection is not None:
        _run(connection)
        return
    engine = make_engine(db_path(), enforce_foreign_keys=False)
    with engine.begin() as own_connection:
        _run(own_connection)


def run_offline() -> None:
    """Write the SQL out without connecting to anything. The tests use it to check what Postgres would be sent."""
    context.configure(
        url=config.get_main_option("sqlalchemy.url"),
        target_metadata=metadata,
        render_as_batch=True,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def _run(connection) -> None:
    context.configure(connection=connection, target_metadata=metadata, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()


run_migrations()
