"""Add users, who added and changed each record, and bigger deal values

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-26

On Postgres this also turns on row level security for every table, with no policies, so the key that
every browser holds can't read or change anything through Supabase's own data address (C20). The backend
connects as the database's owner, which row level security doesn't apply to.

SQLite and Postgres differ in two places:
- SQLite changes tables by copying them, which batch mode does. `app.db.migrate` runs it with foreign keys
  off, so the copy can't delete or unlink the rows that point at a table.
- SQLite's integers already hold 64 bits, so `deals.value` is only widened on Postgres, where they stop at
  about 2.1 billion.
"""

import sqlalchemy as sa
from alembic import op
from app.db import row_level_security_statements

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

RECORD_TABLES = ["organizations", "contacts", "deals", "activities"]
# Every table in the database, `alembic_version` included, or it would be open to anyone with the key.
ALL_TABLES = [*RECORD_TABLES, "users", "alembic_version"]
AUTHOR_COLUMNS = ["created_by", "updated_by"]


def _foreign_key_name(table: str, column: str) -> str:
    return f"fk_{table}_{column}_users"


def _index_name(table: str, column: str) -> str:
    return f"ix_{table}_{column}"


def _is_postgres() -> bool:
    return op.get_context().dialect.name == "postgresql"


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Text, primary_key=True),
        sa.Column("email", sa.Text, nullable=False),
        sa.Column("name", sa.Text),
        sa.Column("created_at", sa.DateTime, nullable=False, server_default=sa.func.current_timestamp()),
        sa.Column("updated_at", sa.DateTime, nullable=False, server_default=sa.func.current_timestamp()),
    )
    for table in RECORD_TABLES:
        with op.batch_alter_table(table) as batch:
            for column in AUTHOR_COLUMNS:
                batch.add_column(sa.Column(column, sa.Text))
                batch.create_foreign_key(_foreign_key_name(table, column), "users", [column], ["id"])
                batch.create_index(_index_name(table, column), [column])
    if _is_postgres():
        op.alter_column("deals", "value", existing_type=sa.Integer, type_=sa.BigInteger, existing_nullable=False)
    for statement in row_level_security_statements(op.get_context().dialect.name, ALL_TABLES):
        op.execute(statement)


def downgrade() -> None:
    for statement in row_level_security_statements(op.get_context().dialect.name, ALL_TABLES, enable=False):
        op.execute(statement)
    if _is_postgres():
        # Fails if a deal is worth more than Postgres's plain integer holds, which is the right answer.
        op.alter_column("deals", "value", existing_type=sa.BigInteger, type_=sa.Integer, existing_nullable=False)
    for table in RECORD_TABLES:
        with op.batch_alter_table(table) as batch:
            for column in AUTHOR_COLUMNS:
                batch.drop_index(_index_name(table, column))
                batch.drop_constraint(_foreign_key_name(table, column), type_="foreignkey")
                batch.drop_column(column)
    op.drop_table("users")
