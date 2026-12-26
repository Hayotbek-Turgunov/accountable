"""The entry point for `npm run dev`, the tests and ui-check: `uvicorn app.local:app`.

It reads only ACCOUNTABLE_DB, never DATABASE_URL, and signs in with the local account (C18)."""

from app.main import create_app

app = create_app(local=True)
