import pytest
from openai import PermissionDeniedError, RateLimitError
from pydantic import BaseModel, ValidationError

from app import ai
from tests.conftest import completion

QUESTION = [{"role": "user", "content": "What is 2+2?"}]


class Answer(BaseModel):
    answer: int


def test_sends_request_and_parses_answer(openrouter):
    openrouter.response = completion('{"answer": 4}')
    assert ai.ask(QUESTION, Answer) == Answer(answer=4)

    [(path, headers, body)] = openrouter.requests
    assert path == "/chat/completions"
    assert headers["Authorization"] == "Bearer test-key"
    assert body["model"] == "z-ai/glm-5.3:free"
    assert body["messages"] == QUESTION
    assert body["provider"] == {"require_parameters": True}
    assert body["response_format"]["type"] == "json_schema"
    assert body["response_format"]["json_schema"]["strict"] is True
    assert "answer" in body["response_format"]["json_schema"]["schema"]["properties"]


def test_rejects_answer_in_wrong_format(openrouter):
    openrouter.response = completion("The answer is 4")
    with pytest.raises(ValidationError):
        ai.ask(QUESTION, Answer)


def test_rejects_empty_answer(openrouter):
    openrouter.response = completion(None)
    with pytest.raises(ValueError, match="did not return a structured answer"):
        ai.ask(QUESTION, Answer)


@pytest.mark.parametrize(
    "response",
    [{"error": {"message": "Provider failed", "code": 502}}, {"choices": []}],
)
def test_rejects_response_without_choices(openrouter, response):
    openrouter.response = response
    with pytest.raises(ValueError, match="did not return an answer"):
        ai.ask(QUESTION, Answer)


def test_retries_once_when_overloaded(openrouter):
    openrouter.status = 429
    openrouter.response = {"error": {"message": "Busy", "code": 429}}
    with pytest.raises(RateLimitError):
        ai.ask(QUESTION, Answer)
    assert len(openrouter.requests) == 2


def test_reports_openrouter_errors(openrouter):
    openrouter.status = 403
    openrouter.response = {"error": {"message": "Key limit exceeded", "code": 403}}
    with pytest.raises(PermissionDeniedError, match="Key limit exceeded"):
        ai.ask(QUESTION, Answer)
