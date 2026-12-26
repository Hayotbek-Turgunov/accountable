"""Who is asking: checks a token, keeps the person's `users` row and gives the routes the person.

The deployed app trusts tokens signed with Supabase's published public keys. The locally started app
trusts only the local account's tokens (`local_auth.py`). The way the app is
started decides which (`create_app(local)`), never a setting.
"""

import logging
from dataclasses import dataclass
from typing import Annotated, Any, Protocol

import jwt
from fastapi import Depends, FastAPI, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import Engine, func, insert, select, update
from sqlalchemy.exc import IntegrityError

from app import config, tables
from app.db import get_engine
from app.errors import Unauthorized, Unavailable

AUDIENCE = "authenticated"
SUPABASE_ALGORITHMS = ["ES256", "RS256"]
KEY_SET_SECONDS = 3600
KEY_SET_TIMEOUT_SECONDS = 5

log = logging.getLogger(__name__)


@dataclass(frozen=True)
class Claims:
    """What a checked token says about the person."""

    id: str
    email: str
    name: str | None


@dataclass(frozen=True)
class User:
    """The signed-in person, as the routes and services see them."""

    id: str
    email: str
    name: str | None

    @property
    def display_name(self) -> str:
        """The name on the account, or the email when the account has none."""
        return (self.name or "").strip() or self.email


class TokenVerifier(Protocol):
    def verify(self, token: str) -> Claims:
        """The claims of a good token. Raises Unauthorized for anything else."""
        ...


def claims_from_payload(payload: dict[str, Any]) -> Claims:
    subject, email = payload.get("sub"), payload.get("email")
    if not isinstance(subject, str) or not subject or not isinstance(email, str) or not email:
        raise Unauthorized("The sign-in has no person or email")
    metadata = payload.get("user_metadata")
    metadata = metadata if isinstance(metadata, dict) else {}
    for key in ("name", "full_name", "display_name"):
        value = metadata.get(key)
        if isinstance(value, str) and value.strip():
            return Claims(subject, email, value.strip())
    return Claims(subject, email, None)


class SupabaseVerifier:
    """Checks the signature, expiry, audience and issuer of a token Supabase signed.

    The public keys are fetched on first use and cached, so a quiet start costs no request. `key_set` is
    anything with `get_signing_key_from_jwt(token)`, which is how the tests give it their own key.
    """

    def __init__(self, supabase_url: str | None = None, key_set: Any = None):
        self._supabase_url = supabase_url
        self.key_set = key_set

    def _base_url(self) -> str:
        return (self._supabase_url or config.supabase_url()).rstrip("/")

    def _keys(self) -> Any:
        if self.key_set is None:
            self.key_set = jwt.PyJWKClient(
                f"{self._base_url()}/auth/v1/.well-known/jwks.json",
                cache_jwk_set=True,
                lifespan=KEY_SET_SECONDS,
                timeout=KEY_SET_TIMEOUT_SECONDS,
            )
        return self.key_set

    def verify(self, token: str) -> Claims:
        try:
            key = self._keys().get_signing_key_from_jwt(token).key
            payload = jwt.decode(
                token,
                key,
                algorithms=SUPABASE_ALGORITHMS,
                audience=AUDIENCE,
                issuer=f"{self._base_url()}/auth/v1",
                options={"require": ["exp", "sub", "iss", "aud"]},
            )
        except jwt.PyJWKClientConnectionError as error:
            log.warning("Couldn't fetch Supabase's public keys: %s", error)
            raise Unavailable("Couldn't check the sign-in. Try again in a moment.") from error
        except jwt.PyJWTError as error:
            raise Unauthorized("The sign-in isn't valid") from error
        return claims_from_payload(payload)


def verifier_for(app: FastAPI) -> TokenVerifier:
    """The app's token checker, chosen the first time it's needed from how the app was made (`app.state.local`)."""
    verifier = getattr(app.state, "token_verifier", None)
    if verifier is None:
        if app.state.local:
            from app.local_auth import LocalVerifier

            verifier = LocalVerifier()
        else:
            verifier = SupabaseVerifier()
        app.state.token_verifier = verifier
    return verifier


def _find_user(engine: Engine, user_id: str):
    with engine.connect() as connection:
        return connection.execute(select(tables.users).where(tables.users.c.id == user_id)).mappings().first()


def sync_user(engine: Engine, claims: Claims) -> None:
    """Make the `users` row match the token. A person's first requests can arrive together, so a row
    that someone else just created is not an error. Each step has its own transaction, so the row is
    there before the request's own transaction starts.
    """
    row = _find_user(engine, claims.id)
    if row is None:
        try:
            with engine.begin() as connection:
                connection.execute(insert(tables.users).values(id=claims.id, email=claims.email, name=claims.name))
            return
        except IntegrityError:
            row = _find_user(engine, claims.id)
    if row is not None and (row["email"], row["name"]) != (claims.email, claims.name):
        with engine.begin() as connection:
            connection.execute(
                update(tables.users)
                .where(tables.users.c.id == claims.id)
                .values(email=claims.email, name=claims.name, updated_at=func.current_timestamp())
            )


_bearer = HTTPBearer(auto_error=False)


def current_user(
    request: Request, credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)]
) -> User:
    """The person the token names, never anyone a request body or query says."""
    if credentials is None or not credentials.credentials:
        raise Unauthorized()
    claims = verifier_for(request.app).verify(credentials.credentials)
    sync_user(get_engine(), claims)
    return User(claims.id, claims.email, claims.name)
