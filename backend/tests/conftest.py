from datetime import date, datetime

import pytest
from fastapi.testclient import TestClient

from app.db import make_engine, migrate, set_engine
from app.main import app

TODAY = date(2026, 6, 15)
NOW = datetime(2026, 6, 15, 12, 0, 0)


@pytest.fixture
def engine(tmp_path, monkeypatch):
    path = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    engine = make_engine(path)
    migrate(engine)
    set_engine(engine)
    yield engine
    engine.dispose()


@pytest.fixture
def client(engine):
    # Not used as a context manager, so the startup seed doesn't run: each test starts empty.
    from app.deps import get_now, get_today

    app.dependency_overrides[get_today] = lambda: TODAY
    app.dependency_overrides[get_now] = lambda: NOW
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def make(client):
    """Small factories that create records through the API and return the JSON."""

    class Factories:
        def org(self, **fields):
            body = {"name": "Acme", **fields}
            response = client.post("/api/organizations", json=body)
            assert response.status_code == 201, response.text
            return response.json()

        def contact(self, org_id=None, **fields):
            if org_id is None:
                org_id = self.org()["id"]
            body = {"first_name": "Ada", "organization_id": org_id, **fields}
            response = client.post("/api/contacts", json=body)
            assert response.status_code == 201, response.text
            return response.json()

        def deal(self, org_id=None, **fields):
            if org_id is None:
                org_id = self.org()["id"]
            body = {"name": "Big deal", "organization_id": org_id, "value": 1000, **fields}
            response = client.post("/api/deals", json=body)
            assert response.status_code == 201, response.text
            return response.json()

        def activity(self, **fields):
            body = {"type": "note", "description": "Something happened", **fields}
            response = client.post("/api/activities", json=body)
            assert response.status_code == 201, response.text
            return response.json()

    return Factories()
