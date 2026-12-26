from datetime import datetime
from io import StringIO

from alembic import command
from app.db import alembic_config, inserted_id, make_engine, migrate, rollback
from app.tables import ALL_TABLES, activities, contacts, deals, metadata, organizations
from sqlalchemy import insert, inspect, select

RECORD_TABLES = {"organizations", "contacts", "deals", "activities"}
TABLES = RECORD_TABLES | {"users"}
INDEXES = {
    "contacts": {"ix_contacts_organization_id"},
    "deals": {"ix_deals_organization_id", "ix_deals_contact_id", "ix_deals_stage"},
    "activities": {"ix_activities_contact_id", "ix_activities_deal_id", "ix_activities_follow_up_date"},
}
AUTHOR_INDEXES = {table: {f"ix_{table}_created_by", f"ix_{table}_updated_by"} for table in RECORD_TABLES}
FIRST_REVISION = "0001"


def column_names(engine, table):
    return {column["name"] for column in inspect(engine).get_columns(table)}


def index_names(engine, table):
    return {index["name"] for index in inspect(engine).get_indexes(table)}


def test_upgrading_a_new_database_creates_the_tables_and_indexes(tmp_path):
    engine = make_engine(tmp_path / "new.db")
    migrate(engine)
    inspector = inspect(engine)
    assert TABLES <= set(inspector.get_table_names())
    for table, expected in INDEXES.items():
        assert expected <= index_names(engine, table)


def test_a_new_database_gets_users_and_the_author_columns_with_their_indexes(tmp_path):
    engine = make_engine(tmp_path / "authors.db")
    migrate(engine)

    assert column_names(engine, "users") == {"id", "email", "name", "created_at", "updated_at"}
    for table, expected in AUTHOR_INDEXES.items():
        assert {"created_by", "updated_by"} <= column_names(engine, table)
        assert expected <= index_names(engine, table)
        targets = {
            (fk["constrained_columns"][0], fk["referred_table"]) for fk in inspect(engine).get_foreign_keys(table)
        }
        assert {("created_by", "users"), ("updated_by", "users")} <= targets


def test_upgrade_on_an_up_to_date_database_changes_nothing_and_keeps_rows(tmp_path):
    engine = make_engine(tmp_path / "existing.db")
    migrate(engine)
    with engine.begin() as conn:
        conn.execute(insert(organizations).values(name="Kept"))
    schema_before = {t: column_names(engine, t) for t in TABLES}

    migrate(engine)

    assert {t: column_names(engine, t) for t in TABLES} == schema_before
    with engine.connect() as conn:
        assert conn.scalars(select(organizations.c.name)).all() == ["Kept"]


def test_an_existing_database_with_records_keeps_every_row_and_link_and_the_new_columns_are_null(tmp_path):
    engine = make_engine(tmp_path / "before.db")
    migrate(engine, FIRST_REVISION)
    moment = datetime(2026, 6, 1, 9, 0)
    with engine.begin() as conn:
        org_id = inserted_id(conn.execute(insert(organizations).values(name="Acme")))
        contact_id = inserted_id(conn.execute(insert(contacts).values(first_name="Ada", organization_id=org_id)))
        deal_id = inserted_id(
            conn.execute(
                insert(deals).values(name="Big", organization_id=org_id, contact_id=contact_id, value=2_000_000_000)
            )
        )
        conn.execute(insert(activities).values(type="note", description="Hi", occurred_at=moment, deal_id=deal_id))
        conn.execute(
            insert(activities).values(type="call", description="Yo", occurred_at=moment, contact_id=contact_id)
        )

    migrate(engine)

    with engine.connect() as conn:
        assert conn.scalars(select(organizations.c.name)).all() == ["Acme"]
        assert conn.execute(select(contacts.c.first_name, contacts.c.organization_id)).all() == [("Ada", org_id)]
        deal = conn.execute(select(deals.c.name, deals.c.organization_id, deals.c.contact_id, deals.c.value)).one()
        assert tuple(deal) == ("Big", org_id, contact_id, 2_000_000_000)
        assert conn.execute(select(activities.c.description, activities.c.deal_id)).all() == [
            ("Hi", deal_id),
            ("Yo", None),
        ]
        for table in ALL_TABLES:
            authors = conn.execute(select(table.c.created_by, table.c.updated_by)).all()
            assert authors
            assert all(tuple(row) == (None, None) for row in authors)


def test_the_database_connection_has_foreign_keys_on_again_after_a_migration(tmp_path):
    engine = make_engine(tmp_path / "pragma-after.db")
    migrate(engine)
    with engine.connect() as connection:
        assert connection.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1


def test_downgrade_removes_what_upgrade_added_and_keeps_the_records(tmp_path):
    engine = make_engine(tmp_path / "down.db")
    migrate(engine)
    with engine.begin() as conn:
        conn.execute(insert(organizations).values(name="Kept"))

    rollback(engine, FIRST_REVISION)

    assert "users" not in inspect(engine).get_table_names()
    for table in RECORD_TABLES:
        assert not {"created_by", "updated_by"} & column_names(engine, table)
    with engine.connect() as conn:
        assert conn.scalars(select(organizations.c.name)).all() == ["Kept"]

    migrate(engine)
    assert "users" in inspect(engine).get_table_names()


def postgres_script(direction="upgrade") -> str:
    """The SQL that a new Postgres database would be given, made without connecting to one."""
    config = alembic_config()
    config.set_main_option("sqlalchemy.url", "postgresql+psycopg://nobody@localhost.invalid/none")
    config.output_buffer = StringIO()
    if direction == "upgrade":
        command.upgrade(config, "head", sql=True)
    else:
        command.downgrade(config, f"head:{FIRST_REVISION}", sql=True)
    return config.output_buffer.getvalue()


def test_the_migration_turns_on_row_level_security_for_every_table_on_postgres():
    script = postgres_script()
    expected = {table.name for table in metadata.sorted_tables} | {"alembic_version"}
    for name in expected:
        assert f"ALTER TABLE {name} ENABLE ROW LEVEL SECURITY" in script, name


def test_the_migration_widens_deal_values_on_postgres():
    script = postgres_script()
    assert "ALTER TABLE deals ALTER COLUMN value TYPE BIGINT" in script


def test_the_postgres_downgrade_turns_row_level_security_off_and_drops_users():
    script = postgres_script("downgrade")
    assert "ALTER TABLE users DISABLE ROW LEVEL SECURITY" in script
    assert "DROP TABLE users" in script
