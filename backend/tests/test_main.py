import re

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_serves_board_page():
    response = client.get("/")
    assert response.status_code == 200
    assert "text/html" in response.headers["content-type"]
    assert "Kanban Studio" in response.text


def test_serves_static_assets():
    assets = set(re.findall(r'"(/_next/static/[^"\\]+)"', client.get("/").text))
    assert assets
    for asset in assets:
        assert client.get(asset).status_code == 200


def test_unknown_path_returns_404():
    assert client.get("/nope").status_code == 404
