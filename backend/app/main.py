import secrets
from pathlib import Path
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from starlette.middleware.sessions import SessionMiddleware

# The Docker image keeps the same folder layout as the repo.
STATIC_DIR = Path(__file__).parents[2] / "frontend" / "out"

# The MVP has a single hardcoded account.
USERNAME = "user"
PASSWORD = "password"

app = FastAPI(title="Kanban Studio")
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


# Mounted last so that API routes take precedence.
app.mount("/", StaticFiles(directory=STATIC_DIR, html=True))
