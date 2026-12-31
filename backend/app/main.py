import logging
import os
import secrets
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from openai import OpenAIError
from pydantic import BaseModel
from starlette.middleware.sessions import SessionMiddleware

from app import database
from app.board import Board
from app.chat import ChatRequest, ChatResponse, apply_operations, ask_about_board

# The Docker image keeps the same folder layout as the repo.
STATIC_DIR = Path(__file__).parents[2] / "frontend" / "out"

logger = logging.getLogger("uvicorn.error")

# The MVP has a single hardcoded account.
USERNAME = "user"
PASSWORD = "password"


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    if not os.environ.get("OPENROUTER_API_KEY"):
        raise RuntimeError("OPENROUTER_API_KEY is not set")
    database.create_database()
    database.add_user(USERNAME)
    yield


app = FastAPI(title="Kanban Studio", lifespan=lifespan)
# The key changes on every start, so restarting the app signs users out.
app.add_middleware(SessionMiddleware, secret_key=secrets.token_hex(32))


class Credentials(BaseModel):
    username: str
    password: str


class User(BaseModel):
    username: str


def get_current_user(request: Request) -> User:
    username = request.session.get("username")
    if username is None:
        raise HTTPException(status_code=401, detail="Not signed in")
    return User(username=username)


CurrentUser = Annotated[User, Depends(get_current_user)]


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/login")
def login(credentials: Credentials, request: Request) -> User:
    if credentials.username != USERNAME or credentials.password != PASSWORD:
        raise HTTPException(status_code=401, detail="Incorrect username or password")
    request.session["username"] = credentials.username
    return User(username=credentials.username)


@app.post("/api/logout", status_code=204)
def logout(request: Request) -> None:
    request.session.clear()


@app.get("/api/me")
def me(user: CurrentUser) -> User:
    return user


@app.get("/api/board")
def get_board(user: CurrentUser) -> Board:
    return database.get_board(user.username)


@app.put("/api/board", status_code=204)
def put_board(board: Board, user: CurrentUser) -> None:
    saved = database.get_board(user.username)
    if [column.id for column in board.columns] != [
        column.id for column in saved.columns
    ]:
        raise HTTPException(status_code=422, detail="Columns cannot be changed")
    database.save_board(user.username, board)


@app.post("/api/chat")
def chat(request: ChatRequest, user: CurrentUser) -> ChatResponse:
    try:
        answer = ask_about_board(database.get_board(user.username), request)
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


# Mounted last so that API routes take precedence.
app.mount("/", StaticFiles(directory=STATIC_DIR, html=True))
