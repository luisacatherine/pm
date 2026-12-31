import pytest
from fastapi.testclient import TestClient

from app import database
from app.main import app


def test_board_routes_require_session(client):
    board = database.get_board("user").model_dump()
    assert client.get("/api/board").status_code == 401
    assert client.put("/api/board", json=board).status_code == 401


def test_returns_demo_board(signed_in):
    response = signed_in.get("/api/board")
    assert response.status_code == 200
    board = response.json()
    assert [column["title"] for column in board["columns"]] == [
        "Backlog",
        "Discovery",
        "In Progress",
        "Review",
        "Done",
    ]
    assert board["columns"][0]["cardIds"] == ["card-1", "card-2"]
    assert board["cards"]["card-1"]["title"] == "Align roadmap themes"


def test_saves_every_kind_of_change(signed_in):
    board = signed_in.get("/api/board").json()
    first, second = board["columns"][:2]
    first["title"] = "Ideas"
    first["cardIds"] = ["card-2", "new"]
    second["cardIds"] = ["card-1"]
    del board["cards"]["card-3"]
    board["cards"]["card-1"]["title"] = "Edited"
    board["cards"]["new"] = {"id": "new", "title": "Café 日本", "details": ""}

    assert signed_in.put("/api/board", json=board).status_code == 204
    assert signed_in.get("/api/board").json() == board


def test_trims_titles(signed_in):
    board = signed_in.get("/api/board").json()
    board["columns"][0]["title"] = " Ideas "
    board["cards"]["card-1"]["title"] = " Edited "
    signed_in.put("/api/board", json=board)

    saved = signed_in.get("/api/board").json()
    assert saved["columns"][0]["title"] == "Ideas"
    assert saved["cards"]["card-1"]["title"] == "Edited"


def test_change_survives_restart(signed_in):
    board = signed_in.get("/api/board").json()
    board["columns"][0]["title"] = "Ideas"
    signed_in.put("/api/board", json=board)

    with TestClient(app):
        assert database.get_board("user").model_dump() == board


def add_unplaced_card(board):
    board["cards"]["new"] = {"id": "new", "title": "New", "details": ""}


def place_missing_card(board):
    board["columns"][0]["cardIds"].append("missing")


def place_card_twice(board):
    board["columns"][1]["cardIds"].append("card-1")


def mismatch_card_id(board):
    board["cards"]["card-1"]["id"] = "other"


def blank_card_title(board):
    board["cards"]["card-1"]["title"] = " "


def blank_column_title(board):
    board["columns"][0]["title"] = " "


def remove_column(board):
    for card_id in board["columns"].pop()["cardIds"]:
        del board["cards"][card_id]


def add_column(board):
    board["columns"].append({"id": "col-new", "title": "New", "cardIds": []})


def reorder_columns(board):
    board["columns"].reverse()


def add_unknown_field(board):
    board["owner"] = "someone"


@pytest.mark.parametrize(
    "change",
    [
        add_unplaced_card,
        place_missing_card,
        place_card_twice,
        mismatch_card_id,
        blank_card_title,
        blank_column_title,
        remove_column,
        add_column,
        reorder_columns,
        add_unknown_field,
    ],
)
def test_rejects_invalid_board(signed_in, change):
    original = signed_in.get("/api/board").json()
    board = signed_in.get("/api/board").json()
    change(board)

    assert signed_in.put("/api/board", json=board).status_code == 422
    assert signed_in.get("/api/board").json() == original
