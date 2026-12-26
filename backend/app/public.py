"""The two routes that answer without a token (C19). Neither holds any data."""

from fastapi import APIRouter, Request

from app import config

router = APIRouter(tags=["public"])


@router.get("/health")
def health() -> dict:
    return {"status": "ok"}


@router.get("/config")
def sign_in_config(request: Request) -> dict:
    """What the sign-in screen needs before anyone has a token."""
    if request.app.state.local:
        return {"mode": "local", "supabase_url": None, "supabase_publishable_key": None}
    return {
        "mode": "supabase",
        "supabase_url": config.supabase_url(),
        "supabase_publishable_key": config.supabase_publishable_key(),
    }
