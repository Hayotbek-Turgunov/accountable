def test_health(anonymous):
    response = anonymous.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_health_in_the_local_app(local_client):
    assert local_client.get("/api/health").status_code == 200
