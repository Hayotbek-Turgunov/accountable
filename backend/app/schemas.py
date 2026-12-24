"""Request bodies. Field rules here give 422 errors with a plain message for each field."""

import math
import re
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]

EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

# A deal's value is capped well inside what SQLite and JavaScript numbers hold exactly, so totals stay exact.
MAX_VALUE = 1_000_000_000_000


def _clean(value):
    """Trim text, and treat blank optional text as empty."""
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


def _required_text(value, message: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ValueError(message)
    return value.strip()


def _number(value, message: str) -> float:
    """A finite number from a JSON number or numeric text, else a ValueError with the message."""
    if isinstance(value, bool):
        raise ValueError(message)
    try:
        number = float(value)
    except (TypeError, ValueError):
        raise ValueError(message) from None
    if not math.isfinite(number):
        raise ValueError(message)
    return number


class Body(BaseModel):
    model_config = ConfigDict(extra="ignore")


# Organizations


class OrganizationFields(Body):
    website: str | None = None
    industry: str | None = None
    notes: str | None = None

    @field_validator("website", "industry", "notes", mode="before")
    @classmethod
    def _optional(cls, value):
        return _clean(value)


class OrganizationCreate(OrganizationFields):
    name: str | None = Field(default=None, validate_default=True)

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, value):
        return _required_text(value, "Enter a name")


class OrganizationUpdate(OrganizationFields):
    name: str | None = None

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, value):
        return _required_text(value, "Enter a name")


# Contacts


class ContactFields(Body):
    last_name: str | None = None
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    status: Status = "lead"

    @field_validator("last_name", "email", "phone", "job_title", mode="before")
    @classmethod
    def _optional(cls, value):
        return _clean(value)

    @field_validator("email")
    @classmethod
    def _email(cls, value):
        if value is not None and not EMAIL.match(value):
            raise ValueError("Enter a valid email address, like name@example.com")
        return value

    @field_validator("status", mode="before")
    @classmethod
    def _status(cls, value):
        if value not in ("lead", "qualified", "customer"):
            raise ValueError("Choose lead, qualified or customer")
        return value


class ContactCreate(ContactFields):
    first_name: str | None = Field(default=None, validate_default=True)
    organization_id: int | None = Field(default=None, validate_default=True)

    @field_validator("first_name", mode="before")
    @classmethod
    def _first_name(cls, value):
        return _required_text(value, "Enter a first name")

    @field_validator("organization_id", mode="before")
    @classmethod
    def _organization(cls, value):
        if value in (None, ""):
            raise ValueError("Choose an organization")
        return value


class ContactUpdate(ContactFields):
    first_name: str | None = None
    organization_id: int | None = None

    @field_validator("first_name", mode="before")
    @classmethod
    def _first_name(cls, value):
        return _required_text(value, "Enter a first name")

    @field_validator("organization_id", mode="before")
    @classmethod
    def _organization(cls, value):
        return None if value == "" else value


# Deals


class DealFields(Body):
    contact_id: int | None = None
    stage: Stage = "new"
    value: int = Field(default=0)
    probability: int | None = None
    close_date: date | None = None

    @field_validator("contact_id", "probability", "close_date", mode="before")
    @classmethod
    def _blank(cls, value):
        return None if value == "" else value

    @field_validator("value", mode="before")
    @classmethod
    def _value(cls, value):
        if value in (None, ""):
            return 0
        number = _number(value, "Enter a whole number of dollars")
        if number < 0:
            raise ValueError("The value can't be negative")
        if number > MAX_VALUE:
            raise ValueError("Enter a value of $1,000,000,000,000 or less")
        if number != int(number):
            raise ValueError("Enter a whole number of dollars")
        return int(number)

    @field_validator("probability", mode="before")
    @classmethod
    def _probability(cls, value):
        if value in (None, ""):
            return None
        number = _number(value, "Enter a whole number from 0 to 100")
        if number != int(number) or not 0 <= number <= 100:
            raise ValueError("Enter a whole number from 0 to 100")
        return int(number)

    @field_validator("stage", mode="before")
    @classmethod
    def _stage(cls, value):
        if value not in ("new", "qualified", "proposal", "negotiation", "won", "lost"):
            raise ValueError("Choose a stage")
        return value


class DealCreate(DealFields):
    name: str | None = Field(default=None, validate_default=True)
    organization_id: int | None = Field(default=None, validate_default=True)

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, value):
        return _required_text(value, "Enter a name")

    @field_validator("organization_id", mode="before")
    @classmethod
    def _organization(cls, value):
        if value in (None, ""):
            raise ValueError("Choose an organization")
        return value


class DealUpdate(DealFields):
    name: str | None = None
    organization_id: int | None = None

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, value):
        return _required_text(value, "Enter a name")

    @field_validator("organization_id", mode="before")
    @classmethod
    def _organization(cls, value):
        return None if value == "" else value


class DealMove(Body):
    stage: Stage
    index: int = Field(ge=0)


# Activities


class ActivityFields(Body):
    type: ActivityType = "note"
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool = False

    @field_validator("type", mode="before")
    @classmethod
    def _type(cls, value):
        if value not in ("note", "call", "email"):
            raise ValueError("Choose note, call or email")
        return value

    @field_validator("occurred_at", "follow_up_date", mode="before")
    @classmethod
    def _blank(cls, value):
        return None if value == "" else value


class ActivityCreate(ActivityFields):
    description: str | None = Field(default=None, validate_default=True)
    contact_id: int | None = None
    deal_id: int | None = None

    @field_validator("description", mode="before")
    @classmethod
    def _description(cls, value):
        return _required_text(value, "Enter a description")


class ActivityUpdate(ActivityFields):
    description: str | None = None

    @field_validator("description", mode="before")
    @classmethod
    def _description(cls, value):
        return _required_text(value, "Enter a description")
