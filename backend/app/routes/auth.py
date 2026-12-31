from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

# The MVP has a single hardcoded account.
USERNAME = "user"
PASSWORD = "password"

router = APIRouter()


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


@router.post("/api/login")
def login(credentials: Credentials, request: Request) -> User:
    if credentials.username != USERNAME or credentials.password != PASSWORD:
        raise HTTPException(status_code=401, detail="Incorrect username or password")
    request.session["username"] = credentials.username
    return User(username=credentials.username)


@router.post("/api/logout", status_code=204)
def logout(request: Request) -> None:
    request.session.clear()


@router.get("/api/me")
def me(user: CurrentUser) -> User:
    return user
