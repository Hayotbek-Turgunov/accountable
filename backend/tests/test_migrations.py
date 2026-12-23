from sqlalchemy import inspect, insert, select

from app.db import make_engine, migrate
from app.tables import organizations

TABLES = {"organizations", "contacts", "deals", "activities"}
INDEXES = {
    "contacts": {"ix_contacts_organization_id"},
    "deals": {"ix_deals_organization_id", "ix_deals_contact_id", "ix_deals_stage"},
    "activities": {"ix_activities_contact_id", "ix_activities_deal_id", "ix_activities_follow_up_date"},
}


def test_upgrading_a_new_database_creates_the_tables_and_indexes(tmp_path):
    engine = make_engine(tmp_path / "new.db")
    migrate(engine)
    inspector = inspect(engine)
    assert TABLES <= set(inspector.get_table_names())
    for table, expected in INDEXES.items():
        assert expected <= {index["name"] for index in inspector.get_indexes(table)}


def test_upgrade_on_an_up_to_date_database_changes_nothing_and_keeps_rows(tmp_path):
    engine = make_engine(tmp_path / "existing.db")
    migrate(engine)
    with engine.begin() as conn:
        conn.execute(insert(organizations).values(name="Kept"))
    schema_before = {t: [c["name"] for c in inspect(engine).get_columns(t)] for t in TABLES}

    migrate(engine)

    schema_after = {t: [c["name"] for c in inspect(engine).get_columns(t)] for t in TABLES}
    assert schema_after == schema_before
    with engine.connect() as conn:
        assert conn.scalars(select(organizations.c.name)).all() == ["Kept"]
