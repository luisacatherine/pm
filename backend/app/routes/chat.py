import logging
from typing import Annotated

from fastapi import APIRouter, HTTPException
from openai import OpenAIError
from pydantic import BaseModel, Field

from app import database
from app.ai.assistant import Message, ask_about_board
from app.ai.operations import apply_operations
from app.board import Board
from app.routes.auth import CurrentUser

logger = logging.getLogger("uvicorn.error")

router = APIRouter()


class ChatRequest(BaseModel):
    message: Annotated[str, Field(min_length=1)]
    history: list[Message]


class ChatResponse(BaseModel):
    reply: str
    board: Board


@router.post("/api/chat")
def chat(request: ChatRequest, user: CurrentUser) -> ChatResponse:
    try:
        answer = ask_about_board(
            database.get_board(user.username), request.history, request.message
        )
        # Applied to the latest board, which may have changed while the AI answered.
        board = database.update_board(
            user.username, lambda latest: apply_operations(latest, answer.operations)
        )
    except (OpenAIError, ValueError) as error:
        logger.exception("Chat failed")
        raise HTTPException(
            status_code=502, detail="The AI could not complete the request"
        ) from error
    return ChatResponse(reply=answer.reply, board=board)
