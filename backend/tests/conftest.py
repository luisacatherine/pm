import pytest
from fastapi.testclient import TestClient

from app import database
from app.main import app

CREDENTIALS = {"username": "user", "password": "password"}


@pytest.fixture(autouse=True)
def database_path(tmp_path, monkeypatch):
    path = tmp_path / "test.db"
    monkeypatch.setattr(database, "DATABASE_PATH", path)
    return path


@pytest.fixture
def client():
    with TestClient(app) as client:
        yield client


@pytest.fixture
def signed_in(client):
    client.post("/api/login", json=CREDENTIALS)
    return client
