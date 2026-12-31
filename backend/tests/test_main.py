import re

import pytest
from fastapi.testclient import TestClient

from app.main import app


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


@pytest.mark.parametrize("key", [None, ""])
def test_does_not_start_without_api_key(monkeypatch, key):
    if key is None:
        monkeypatch.delenv("OPENROUTER_API_KEY")
    else:
        monkeypatch.setenv("OPENROUTER_API_KEY", key)
    with pytest.raises(RuntimeError, match="OPENROUTER_API_KEY"), TestClient(app):
        pass


def test_serves_board_page(client):
    response = client.get("/")
    assert response.status_code == 200
    assert "text/html" in response.headers["content-type"]
    assert "Kanban Studio" in response.text


def test_serves_static_assets(client):
    assets = set(re.findall(r'"(/_next/static/[^"\\]+)"', client.get("/").text))
    assert assets
    for asset in assets:
        assert client.get(asset).status_code == 200


def test_unknown_path_returns_404(client):
    assert client.get("/nope").status_code == 404
