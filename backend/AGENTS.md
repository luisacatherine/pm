# Backend

A FastAPI app that serves the API under `/api` and static files at `/`. Python packages are managed with uv.

## Structure

- `app/main.py`: the app, its API routes and the static file mount
- `app/board.py`: Pydantic models for the board, including the check that columns and cards agree
- `app/database.py`: all SQLite access. Creates the tables, adds users and reads and saves boards
- `app/demo_board.json`: the board given to a new user
- `tests/`: pytest tests. Each test uses its own temporary database

## Sign in

The only account is hardcoded as `user` / `password`. Signing in stores the username in a signed, HTTP-only session cookie. The signing key is generated at startup, so restarting the app signs users out. Add a `CurrentUser` parameter to any route that requires a session; it returns 401 without one.

The page at `/` is the frontend's static export in `frontend/out`. Run `npm run build` in `frontend/` before running the backend or its tests outside Docker. The Docker build does this itself.

The static mount must stay after the API routes, because it matches every path.

## Database

The design is in `docs/DATABASE.md`. The file is set by `DATABASE_PATH`: `/data/pm.db` in Docker, and `backend/pm.db` by default when run locally. It is created at startup if missing.

## Commands

Run from `backend/`:

- `uv run pytest`: run the tests
- `uv run uvicorn app.main:app --reload`: run without Docker at http://localhost:8000
