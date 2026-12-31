import os
import secrets
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from starlette.middleware.sessions import SessionMiddleware

from app import database
from app.routes import auth, board, chat

# The Docker image keeps the same folder layout as the repo.
STATIC_DIR = Path(__file__).parents[2] / "frontend" / "out"


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    if not os.environ.get("OPENROUTER_API_KEY"):
        raise RuntimeError("OPENROUTER_API_KEY is not set")
    database.create_database()
    database.add_user(auth.USERNAME)
    yield


app = FastAPI(title="Kanban Studio", lifespan=lifespan)
# The key changes on every start, so restarting the app signs users out.
app.add_middleware(SessionMiddleware, secret_key=secrets.token_hex(32))


@app.get("/api/health")
def health():
    return {"status": "ok"}


app.include_router(auth.router)
app.include_router(board.router)
app.include_router(chat.router)

# Mounted last so that API routes take precedence.
app.mount("/", StaticFiles(directory=STATIC_DIR, html=True))
