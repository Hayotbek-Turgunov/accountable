"""The local account: one fixed person, so development, the tests and ui-check sign in without Supabase.

Only the locally started app (`app.local:app`) has this route and accepts these tokens. The deployed app
neither mounts the route nor trusts the secret, and which one runs is decided by the entry point, not by
a setting, so a mistake in the deployed settings can't turn it on.
"""

import hmac
import time

import jwt
from fastapi import APIRouter
from pydantic import BaseModel

from app.auth import AUDIENCE, Claims, claims_from_payload
from app.errors import Unauthorized

LOCAL_USER_ID = "local-account"
LOCAL_EMAIL = "local@accountable.test"
LOCAL_PASSWORD = "local-password"
LOCAL_NAME = "Local User"

LOCAL_ISSUER = "accountable-local"
LOCAL_SECRET = "accountable-local-secret-for-development-only"
LOCAL_TOKEN_SECONDS = 7 * 24 * 3600

router = APIRouter(prefix="/local", tags=["local"])


class SignInBody(BaseModel):
    email: str
    password: str


def make_token(expires_in: int = LOCAL_TOKEN_SECONDS) -> str:
    now = int(time.time())
    payload = {
        "sub": LOCAL_USER_ID,
        "email": LOCAL_EMAIL,
        "user_metadata": {"name": LOCAL_NAME},
        "aud": AUDIENCE,
        "iss": LOCAL_ISSUER,
        "iat": now,
        "exp": now + expires_in,
    }
    return jwt.encode(payload, LOCAL_SECRET, algorithm="HS256")


class LocalVerifier:
    def verify(self, token: str) -> Claims:
        try:
            payload = jwt.decode(
                token,
                LOCAL_SECRET,
                algorithms=["HS256"],
                audience=AUDIENCE,
                issuer=LOCAL_ISSUER,
                options={"require": ["exp", "sub", "iss", "aud"]},
            )
        except jwt.PyJWTError as error:
            raise Unauthorized("The sign-in isn't valid") from error
        return claims_from_payload(payload)


def _same(given: str, expected: str) -> bool:
    return hmac.compare_digest(given.encode(), expected.encode())


@router.post("/sign-in")
def sign_in(body: SignInBody) -> dict:
    # Both are compared before deciding, so the answer doesn't say which one was wrong.
    email_matches = _same(body.email, LOCAL_EMAIL)
    password_matches = _same(body.password, LOCAL_PASSWORD)
    if not (email_matches and password_matches):
        raise Unauthorized("Wrong email or password")
    return {"access_token": make_token()}
