from alembic import context

from app.config import db_path
from app.db import make_engine
from app.tables import metadata

config = context.config


def run_migrations() -> None:
    # The app passes its own connection in. Running `alembic` by hand uses ACCOUNTABLE_DB.
    connection = config.attributes.get("connection")
    if connection is not None:
        _run(connection)
        return
    engine = make_engine(db_path())
    with engine.begin() as own_connection:
        _run(own_connection)


def _run(connection) -> None:
    context.configure(connection=connection, target_metadata=metadata, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()


run_migrations()
