import re


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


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
