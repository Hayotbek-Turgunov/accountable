from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    false,
    func,
)

metadata = MetaData()


def _timestamps() -> list[Column]:
    return [
        Column("created_at", DateTime, nullable=False, server_default=func.current_timestamp()),
        Column("updated_at", DateTime, nullable=False, server_default=func.current_timestamp()),
    ]


def _authors(table_name: str) -> list:
    """Who added and last changed a record. Null for sample data and for records from before sign-in existed."""
    return [
        Column("created_by", Text, ForeignKey("users.id")),
        Column("updated_by", Text, ForeignKey("users.id")),
        Index(f"ix_{table_name}_created_by", "created_by"),
        Index(f"ix_{table_name}_updated_by", "updated_by"),
    ]


users = Table(
    "users",
    metadata,
    Column("id", Text, primary_key=True),
    Column("email", Text, nullable=False),
    Column("name", Text),
    *_timestamps(),
)

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("website", String(300)),
    Column("industry", String(120)),
    Column("notes", Text),
    *_timestamps(),
    *_authors("organizations"),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("first_name", String(120), nullable=False),
    Column("last_name", String(120)),
    Column("email", String(254)),
    Column("phone", String(60)),
    Column("job_title", String(160)),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("status", String(20), nullable=False, server_default="lead"),
    *_timestamps(),
    *_authors("contacts"),
    Index("ix_contacts_organization_id", "organization_id"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL")),
    Column("stage", String(20), nullable=False, server_default="new"),
    Column("value", BigInteger, nullable=False, server_default="0"),
    Column("probability", Integer, nullable=False, server_default="5"),
    Column("close_date", Date),
    Column("position", Integer, nullable=False, server_default="0"),
    *_timestamps(),
    *_authors("deals"),
    Index("ix_deals_organization_id", "organization_id"),
    Index("ix_deals_contact_id", "contact_id"),
    Index("ix_deals_stage", "stage"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String(20), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE")),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE")),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, server_default=false()),
    *_timestamps(),
    *_authors("activities"),
    Index("ix_activities_contact_id", "contact_id"),
    Index("ix_activities_deal_id", "deal_id"),
    Index("ix_activities_follow_up_date", "follow_up_date"),
)

ALL_TABLES = [organizations, contacts, deals, activities]
