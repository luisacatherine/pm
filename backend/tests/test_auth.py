import pytest
from fastapi.testclient import TestClient

from app.main import app

CREDENTIALS = {"username": "user", "password": "password"}


@pytest.fixture
def client():
    return TestClient(app)


def test_login_starts_session(client):
    response = client.post("/api/login", json=CREDENTIALS)
    assert response.status_code == 200
    assert response.json() == {"username": "user"}
    assert "httponly" in response.headers["set-cookie"].lower()

    response = client.get("/api/me")
    assert response.status_code == 200
    assert response.json() == {"username": "user"}


@pytest.mark.parametrize(
    "credentials",
    [
        {"username": "user", "password": "wrong"},
        {"username": "other", "password": "password"},
        {"username": "", "password": ""},
    ],
)
def test_wrong_credentials_are_rejected(client, credentials):
    response = client.post("/api/login", json=credentials)
    assert response.status_code == 401
    assert "set-cookie" not in response.headers
    assert client.get("/api/me").status_code == 401


def test_missing_credentials_are_rejected(client):
    assert client.post("/api/login", json={}).status_code == 422


def test_me_requires_session(client):
    assert client.get("/api/me").status_code == 401


def test_forged_cookie_is_rejected(client):
    client.cookies.set("session", "eyJ1c2VybmFtZSI6ICJ1c2VyIn0=.forged.signature")
    assert client.get("/api/me").status_code == 401


def test_logout_ends_session(client):
    client.post("/api/login", json=CREDENTIALS)
    assert client.post("/api/logout").status_code == 204
    assert client.get("/api/me").status_code == 401
