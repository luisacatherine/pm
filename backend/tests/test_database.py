import sqlite3

import pytest

from app import database


def test_creates_and_seeds_missing_database(database_path):
    assert not database_path.exists()
    database.create_database()
    database.add_user("user")

    assert database_path.exists()
    board = database.get_board("user")
    assert len(board.columns) == 5
    assert len(board.cards) == 8


def test_leaves_existing_data_alone():
    database.create_database()
    database.add_user("user")
    board = database.get_board("user")
    board.columns[0].title = "Renamed"
    database.save_board("user", board)

    database.create_database()
    database.add_user("user")
    assert database.get_board("user") == board


def test_users_have_separate_boards():
    database.create_database()
    database.add_user("user")
    database.add_user("other")
    original = database.get_board("other")

    board = database.get_board("user")
    board.columns[0].title = "Renamed"
    database.save_board("user", board)

    assert database.get_board("user") == board
    assert database.get_board("other") == original


def test_failed_transaction_is_rolled_back():
    database.create_database()
    with pytest.raises(sqlite3.IntegrityError), database.connect() as connection:
        connection.execute("INSERT INTO users (username) VALUES ('new')")
        connection.execute("INSERT INTO boards (user_id, data) VALUES (99, '{}')")

    with database.connect() as connection:
        assert connection.execute("SELECT count(*) FROM users").fetchone() == (0,)
