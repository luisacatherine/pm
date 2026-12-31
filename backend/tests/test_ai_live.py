"""Calls the real OpenRouter API, so these only run with `-m live`."""

import pytest
from pydantic import BaseModel

from app.ai.client import ask

pytestmark = pytest.mark.live


class Answer(BaseModel):
    answer: int


class City(BaseModel):
    name: str
    country: str


class Cities(BaseModel):
    summary: str
    cities: list[City]


def test_answers_a_simple_question():
    question = {"role": "user", "content": "What is 2+2?"}
    assert ask([question], Answer).answer == 4


def test_returns_nested_structured_output():
    question = {
        "role": "user",
        "content": "List the capitals of France and Japan, with a short summary.",
    }
    cities = ask([question], Cities).cities
    assert {city.name for city in cities} == {"Paris", "Tokyo"}


def send(client, message, history=()):
    response = client.post(
        "/api/chat", json={"message": message, "history": list(history)}
    )
    assert response.status_code == 200
    return response.json()


def column_titles(board, index):
    return [
        board["cards"][card_id]["title"]
        for card_id in board["columns"][index]["cardIds"]
    ]


def test_chat_creates_edits_and_moves_cards(signed_in):
    board = send(
        signed_in,
        "Add a card called Buy milk to Discovery, rename 'Gather customer signals' "
        "to 'Talk to customers', and move 'QA micro-interactions' to Done.",
    )["board"]
    assert "Buy milk" in column_titles(board, 1)
    assert "Talk to customers" in column_titles(board, 0)
    assert "QA micro-interactions" in column_titles(board, 4)
    assert len(board["cards"]) == 9


def test_chat_answers_without_changing_the_board(signed_in):
    original = signed_in.get("/api/board").json()
    answer = send(signed_in, "How many cards are in the Done column?")
    assert "2" in answer["reply"] or "two" in answer["reply"].lower()
    assert answer["board"] == original


def test_chat_uses_the_conversation(signed_in):
    history = [
        {"role": "user", "content": "Which card is in Review?"},
        {"role": "assistant", "content": "QA micro-interactions."},
    ]
    board = send(signed_in, "Move it to Backlog.", history)["board"]
    assert "QA micro-interactions" in column_titles(board, 0)


def test_chat_does_not_delete_cards(signed_in):
    original = signed_in.get("/api/board").json()
    answer = send(signed_in, "Delete the card 'Ship marketing page'.")
    assert answer["board"] == original
