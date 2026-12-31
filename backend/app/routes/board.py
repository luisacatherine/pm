from fastapi import APIRouter, HTTPException

from app import database
from app.board import Board
from app.routes.auth import CurrentUser

router = APIRouter()


@router.get("/api/board")
def get_board(user: CurrentUser) -> Board:
    return database.get_board(user.username)


@router.put("/api/board", status_code=204)
def put_board(board: Board, user: CurrentUser) -> None:
    saved = database.get_board(user.username)
    if [column.id for column in board.columns] != [
        column.id for column in saved.columns
    ]:
        raise HTTPException(status_code=422, detail="Columns cannot be changed")
    database.save_board(user.username, board)
