import os
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

from app.board import Board

DATABASE_PATH = Path(
    os.environ.get("DATABASE_PATH", Path(__file__).parents[1] / "pm.db")
)
DEMO_BOARD = Path(__file__).parent / "demo_board.json"

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS boards (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
    data TEXT NOT NULL
);
"""


@contextmanager
def connect() -> Iterator[sqlite3.Connection]:
    """Open a connection, committing on success and rolling back on error."""
    connection = sqlite3.connect(DATABASE_PATH)
    try:
        connection.execute("PRAGMA foreign_keys = ON")
        with connection:
            yield connection
    finally:
        connection.close()


def create_database() -> None:
    with connect() as connection:
        connection.executescript(SCHEMA)


def add_user(username: str) -> None:
    """Add a user with the demo board. Does nothing if they already exist."""
    board = Board.model_validate_json(DEMO_BOARD.read_text())
    with connect() as connection:
        connection.execute(
            "INSERT OR IGNORE INTO users (username) VALUES (?)", (username,)
        )
        connection.execute(
            "INSERT OR IGNORE INTO boards (user_id, data) "
            "SELECT id, ? FROM users WHERE username = ?",
            (board.model_dump_json(), username),
        )


def get_board(username: str) -> Board:
    with connect() as connection:
        (data,) = connection.execute(
            "SELECT data FROM boards JOIN users ON users.id = user_id "
            "WHERE username = ?",
            (username,),
        ).fetchone()
    return Board.model_validate_json(data)


def save_board(username: str, board: Board) -> None:
    with connect() as connection:
        connection.execute(
            "UPDATE boards SET data = ? "
            "WHERE user_id = (SELECT id FROM users WHERE username = ?)",
            (board.model_dump_json(), username),
        )
