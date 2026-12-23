from contextlib import asynccontextmanager

from fastapi import FastAPI

from app import errors
from app.config import db_path
from app.db import make_engine, migrate, set_engine
from app.routers import activities, contacts, dashboard, deals, organizations


def init_database() -> None:
    """Run any missing migrations, and fill a brand new database with the sample data."""
    path = db_path()
    is_new = not path.exists()
    engine = make_engine(path)
    set_engine(engine)
    migrate(engine)
    if is_new:
        from app.seed import seed

        with engine.begin() as connection:
            seed(connection)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_database()
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)
errors.install(app)
for module in (organizations, contacts, deals, activities, dashboard):
    app.include_router(module.router, prefix="/api")


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}
