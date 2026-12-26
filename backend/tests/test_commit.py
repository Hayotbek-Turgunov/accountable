import pytest
from app.tables import organizations
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from tests.conftest import PERSON_A, bearer


@pytest.fixture
def rows_when_answered(app, signer, engine):
    """How many organizations another request would see at the moment each response starts."""
    seen = []

    async def watched(scope, receive, send):
        async def watched_send(message):
            if message["type"] == "http.response.start":
                with engine.connect() as other:
                    seen.append(other.scalar(select(func.count()).select_from(organizations)))
            await send(message)

        await app(scope, receive, watched_send)

    return TestClient(watched, headers=bearer(signer.token(PERSON_A))), seen


def test_a_change_is_committed_before_the_response_is_sent(rows_when_answered):
    # The frontend refetches as soon as a save returns, so a later commit would give it old data.
    client, seen = rows_when_answered
    created = client.post("/api/organizations", json={"name": "Acme"})
    assert created.status_code == 201
    assert client.delete(f"/api/organizations/{created.json()['id']}").status_code == 204
    assert seen == [1, 0]


def test_a_refused_change_leaves_nothing_behind(rows_when_answered):
    client, seen = rows_when_answered
    assert client.post("/api/organizations", json={"name": ""}).status_code == 422
    assert seen == [0]
