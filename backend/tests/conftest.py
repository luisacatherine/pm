import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread

import pytest
from fastapi.testclient import TestClient

from app import database
from app.ai import client as ai_client
from app.main import app

# The app needs a key to start. Live tests provide a real one.
os.environ.setdefault("OPENROUTER_API_KEY", "test-key")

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


@pytest.fixture
def openrouter(monkeypatch):
    """A local stand-in for OpenRouter that records requests."""

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            server.before_answer()
            body = self.rfile.read(int(self.headers["Content-Length"]))
            server.requests.append((self.path, self.headers, json.loads(body)))
            self.send_response(server.status)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps(server.response).encode())

        def log_message(self, *args):
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    server.requests = []
    server.status = 200
    server.before_answer = lambda: None
    monkeypatch.setattr(ai_client, "BASE_URL", f"http://127.0.0.1:{server.server_port}")
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    Thread(target=server.serve_forever, args=(0.01,), daemon=True).start()
    yield server
    server.shutdown()
    server.server_close()


def completion(content):
    message = {"role": "assistant", "content": content}
    return {
        "id": "1",
        "object": "chat.completion",
        "created": 0,
        "model": ai_client.MODEL,
        "choices": [{"index": 0, "finish_reason": "stop", "message": message}],
    }
