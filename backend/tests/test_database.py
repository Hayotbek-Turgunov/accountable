from zoneinfo import ZoneInfo

import pytest
from app import config, db
from app.main import create_app
from app.seed import empty_all
from app.tables import ALL_TABLES, deals, metadata, organizations, users
from fastapi.testclient import TestClient
from sqlalchemy import BigInteger, String, event, func, insert, inspect, select
from sqlalchemy.dialects import postgresql
from sqlalchemy.schema import CreateTable

POSTGRES_ADDRESS = "postgresql://someone:secret@db.example.invalid:5432/postgres"


@pytest.fixture(autouse=True)
def clean_settings(monkeypatch):
    for name in ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "TEAM_TIME_ZONE"):
        monkeypatch.delenv(name, raising=False)


def test_the_local_app_builds_a_sqlite_engine_from_accountable_db(tmp_path, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "local.db"))
    monkeypatch.setenv("DATABASE_URL", POSTGRES_ADDRESS)

    engine = db.build_engine(local=True)

    assert engine.dialect.name == "sqlite"
    assert engine.url.database == str(tmp_path / "local.db")
    engine.dispose()


def test_the_deployed_app_builds_a_postgres_engine_with_the_psycopg_driver(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", POSTGRES_ADDRESS)
    monkeypatch.setenv("ACCOUNTABLE_DB", "data/never-used.db")

    engine = db.build_engine(local=False)

    assert engine.dialect.name == "postgresql"
    assert engine.dialect.driver == "psycopg"
    assert engine.url.host == "db.example.invalid"
    engine.dispose()


@pytest.mark.parametrize(
    ("given", "expected"),
    [
        ("postgresql://u:p@h/db", "postgresql+psycopg://u:p@h/db"),
        ("postgres://u:p@h/db", "postgresql+psycopg://u:p@h/db"),
        ("postgresql+psycopg://u:p@h/db", "postgresql+psycopg://u:p@h/db"),
    ],
)
def test_a_supabase_address_is_rewritten_to_the_psycopg_driver(given, expected):
    assert db.postgres_url(given) == expected


def test_the_postgres_engine_checks_connections_before_using_them(monkeypatch):
    created = {}

    def fake_create_engine(url, **options):
        created.update(options)

    monkeypatch.setattr(db, "create_engine", fake_create_engine)

    db.make_postgres_engine(POSTGRES_ADDRESS)

    assert created["pool_pre_ping"] is True


def test_the_deployed_app_without_settings_stops_and_names_each_one():
    with pytest.raises(config.SettingsError) as stopped:
        db.build_engine(local=False)
    assert "DATABASE_URL" in str(stopped.value)

    with pytest.raises(config.SettingsError) as stopped:
        config.check_settings(local=False)
    message = str(stopped.value)
    assert "DATABASE_URL" in message
    assert "SUPABASE_URL" in message
    assert "SUPABASE_PUBLISHABLE_KEY" in message


def test_the_deployed_settings_pass_when_all_three_are_there(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", POSTGRES_ADDRESS)
    monkeypatch.setenv("SUPABASE_URL", "https://abc.supabase.co/")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x")

    config.check_settings(local=False)

    assert config.supabase_url() == "https://abc.supabase.co"
    assert config.supabase_publishable_key() == "sb_publishable_x"


def test_a_blank_setting_counts_as_missing(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "   ")
    with pytest.raises(config.SettingsError, match="SUPABASE_URL"):
        config.supabase_url()


def test_the_team_time_zone_defaults_to_new_york():
    assert config.team_zone().key == "America/New_York"
    assert config.team_zone() == ZoneInfo("America/New_York")


def test_the_team_time_zone_can_be_set(monkeypatch):
    monkeypatch.setenv("TEAM_TIME_ZONE", "Pacific/Auckland")
    assert config.team_zone() == ZoneInfo("Pacific/Auckland")


@pytest.mark.parametrize("name", ["Mars/Olympus", "New York", "../etc/passwd"])
def test_a_time_zone_that_is_not_real_stops_the_start_with_a_clear_message(monkeypatch, name):
    monkeypatch.setenv("TEAM_TIME_ZONE", name)
    with pytest.raises(config.SettingsError) as stopped:
        config.team_zone()
    assert "TEAM_TIME_ZONE" in str(stopped.value)
    assert name in str(stopped.value)


def test_foreign_keys_and_wal_are_on_for_sqlite(tmp_path):
    engine = db.make_engine(tmp_path / "pragmas.db")
    with engine.connect() as connection:
        assert connection.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1
        assert connection.exec_driver_sql("PRAGMA journal_mode").scalar() == "wal"
    engine.dispose()


def test_the_sqlite_settings_are_only_attached_to_sqlite(tmp_path):
    sqlite_engine = db.make_engine(tmp_path / "only-sqlite.db")
    postgres_engine = db.make_postgres_engine(POSTGRES_ADDRESS)

    assert event.contains(sqlite_engine, "connect", db.enable_sqlite_pragmas)
    assert not event.contains(postgres_engine, "connect", db.enable_sqlite_pragmas)
    sqlite_engine.dispose()
    postgres_engine.dispose()


def test_a_database_with_no_tables_is_new(tmp_path):
    engine = db.make_engine(tmp_path / "new.db")
    assert db.database_is_new(engine)
    engine.dispose()


def test_a_migrated_database_is_not_new_even_with_every_record_deleted(tmp_path):
    engine = db.make_engine(tmp_path / "migrated.db")
    db.migrate(engine)
    assert not db.database_is_new(engine)
    engine.dispose()


def test_every_table_compiles_for_postgres():
    for table in metadata.sorted_tables:
        statement = str(CreateTable(table).compile(dialect=postgresql.dialect()))
        assert table.name in statement
    assert {table.name for table in metadata.sorted_tables} == {"users", *(table.name for table in ALL_TABLES)}


def test_deal_values_are_big_integers_and_user_ids_are_text():
    assert isinstance(deals.c.value.type, BigInteger)
    assert "BIGINT" in str(CreateTable(deals).compile(dialect=postgresql.dialect()))
    assert isinstance(users.c.id.type, String)
    assert "id TEXT" in str(CreateTable(users).compile(dialect=postgresql.dialect()))


def test_every_record_table_has_nullable_author_columns_pointing_at_users():
    for table in ALL_TABLES:
        for column_name in ("created_by", "updated_by"):
            column = table.c[column_name]
            assert column.nullable
            assert {foreign_key.target_fullname for foreign_key in column.foreign_keys} == {"users.id"}


def test_row_level_security_is_switched_on_for_every_table_on_postgres():
    names = [*(table.name for table in metadata.sorted_tables), "alembic_version"]

    statements = db.row_level_security_statements("postgresql", names)

    assert len(statements) == len(names)
    for name in names:
        assert f"ALTER TABLE {name} ENABLE ROW LEVEL SECURITY" in statements


def test_row_level_security_can_be_switched_off_again():
    assert db.row_level_security_statements("postgresql", ["users"], enable=False) == [
        "ALTER TABLE users DISABLE ROW LEVEL SECURITY"
    ]


def test_no_row_level_security_statements_are_made_for_sqlite():
    assert db.row_level_security_statements("sqlite", ["users", "deals"]) == []


def test_a_database_that_was_migrated_can_hold_a_user_and_a_trillion_dollar_deal(tmp_path):
    engine = db.make_engine(tmp_path / "values.db")
    db.migrate(engine)
    with engine.begin() as connection:
        connection.execute(insert(users).values(id="abc", email="a@example.com"))
        connection.execute(insert(deals).values(name="Huge", value=1_000_000_000_000))
    assert "users" in inspect(engine).get_table_names()
    engine.dispose()


def count_rows(path, table):
    engine = db.make_engine(path)
    with engine.connect() as connection:
        total = connection.scalar(select(func.count()).select_from(table))
    engine.dispose()
    return total


def test_startup_fills_a_new_database_with_sample_data_only_once(tmp_path, monkeypatch):
    path = tmp_path / "startup.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))

    with TestClient(create_app(local=True)):
        pass
    assert count_rows(path, organizations) == 12

    engine = db.make_engine(path)
    with engine.begin() as connection:
        empty_all(connection)
    engine.dispose()
    with TestClient(create_app(local=True)):
        pass
    assert count_rows(path, organizations) == 0


def test_the_deployed_app_refuses_to_start_without_its_settings():
    with pytest.raises(config.SettingsError, match="DATABASE_URL"), TestClient(create_app(local=False)):
        pass


def test_the_local_app_needs_no_supabase_settings_but_still_checks_the_time_zone(monkeypatch):
    config.check_settings(local=True)

    monkeypatch.setenv("TEAM_TIME_ZONE", "Mars/Olympus")
    with pytest.raises(config.SettingsError, match="TEAM_TIME_ZONE"):
        config.check_settings(local=True)


def test_a_blank_accountable_db_means_the_default_file(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_DB", "  ")
    assert config.db_path() == config.REPO_ROOT / "data" / "accountable.db"
