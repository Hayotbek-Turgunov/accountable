import pytest
from app.main import create_app
from fastapi.testclient import TestClient

INDEX = "<!doctype html><title>Accountable</title><div id=root></div>"


@pytest.fixture
def built_frontend(tmp_path):
    folder = tmp_path / "dist"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text(INDEX)
    (folder / "assets" / "app-123.js").write_text("console.log('app')")
    (tmp_path / "secret.txt").write_text("not for the web")
    return folder


@pytest.fixture
def served(built_frontend):
    return TestClient(create_app(local=True, frontend_dir=built_frontend))


def test_the_root_and_a_record_page_return_the_page(served):
    for address in ("/", "/deals/3", "/organizations"):
        response = served.get(address)
        assert response.status_code == 200
        assert response.text == INDEX
        assert response.headers["content-type"].startswith("text/html")


def test_an_asset_is_returned_as_itself(served):
    response = served.get("/assets/app-123.js")
    assert response.status_code == 200
    assert response.text == "console.log('app')"


def test_an_unknown_api_address_is_a_json_404_and_not_the_page(served):
    response = served.get("/api/nothing")
    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}
    assert served.get("/api").status_code == 404


def test_a_file_outside_the_built_folder_is_not_served(served):
    response = served.get("/..%2Fsecret.txt")
    assert "not for the web" not in response.text
    response = served.get("/%2e%2e/secret.txt")
    assert "not for the web" not in response.text


def test_a_post_to_an_unknown_address_is_not_answered_with_the_page(served):
    assert served.post("/nothing").status_code == 404


def test_the_api_still_answers_next_to_the_frontend(served):
    assert served.get("/api/health").json() == {"status": "ok"}


def test_with_no_built_frontend_the_api_works_and_other_addresses_are_404(tmp_path):
    client = TestClient(create_app(local=True, frontend_dir=tmp_path / "missing"))
    assert client.get("/api/health").status_code == 200
    assert client.get("/").status_code == 404
    assert client.get("/deals/3").status_code == 404


def test_a_folder_with_no_index_counts_as_no_built_frontend(tmp_path):
    client = TestClient(create_app(local=True, frontend_dir=tmp_path))
    assert client.get("/").status_code == 404
