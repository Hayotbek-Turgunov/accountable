from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, Request
from fastapi.exception_handlers import http_exception_handler
from fastapi.responses import FileResponse, Response
from sqlalchemy import Engine
from starlette.exceptions import HTTPException

from app import config, errors, local_auth, public
from app.auth import current_user
from app.db import build_engine, database_is_new, migrate, set_engine
from app.routers import activities, contacts, dashboard, deals, organizations, search, session
from app.seed import seed

PROTECTED_ROUTERS = (session, organizations, contacts, deals, activities, dashboard, search)


def init_database(local: bool) -> Engine:
    """Choose the database, run any missing migrations, and fill a brand new one with the sample data (S38)."""
    config.check_settings(local)
    engine = build_engine(local)
    set_engine(engine)
    is_new = database_is_new(engine)
    migrate(engine)
    if is_new:
        with engine.begin() as connection:
            seed(connection)
    return engine


def _lifespan(local: bool):
    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncGenerator[None]:
        engine = init_database(local)
        yield
        engine.dispose()

    return lifespan


def _install_frontend(app: FastAPI, frontend_dir: Path) -> None:
    """Serve the built frontend: a file if the address is one, else index.html, so a refresh on /deals/3 works.
    An unknown /api address stays a JSON 404."""
    index = frontend_dir / "index.html"
    root = frontend_dir.resolve()

    @app.exception_handler(404)
    async def _not_found(request: Request, exc: HTTPException) -> Response:
        path = request.url.path
        if request.method not in ("GET", "HEAD") or path == "/api" or path.startswith("/api/"):
            return await http_exception_handler(request, exc)
        candidate = (root / path.lstrip("/")).resolve()
        if candidate.is_file() and candidate.is_relative_to(root):
            return FileResponse(candidate)
        # index.html names the hashed asset files, so a new deploy must be picked up on the next visit.
        return FileResponse(index, headers={"Cache-Control": "no-cache"})


def create_app(local: bool, frontend_dir: Path | None = None) -> FastAPI:
    """The one place the app is put together. `local` is not a setting: app.local:app and app.main:app are
    two different entry points, so nothing in .env or on Render can turn the local sign-in on (C18)."""
    app = FastAPI(title="Accountable", lifespan=_lifespan(local))
    app.state.local = local
    errors.install(app)
    app.include_router(public.router, prefix="/api")
    if local:
        app.include_router(local_auth.router, prefix="/api")
    for module in PROTECTED_ROUTERS:
        app.include_router(module.router, prefix="/api", dependencies=[Depends(current_user)])
    built = config.FRONTEND_DIST if frontend_dir is None else frontend_dir
    if (built / "index.html").is_file():
        _install_frontend(app, built)
    return app


app = create_app(local=False)
