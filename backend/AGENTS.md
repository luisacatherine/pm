# Backend

A FastAPI app that serves the API under `/api` and static files at `/`. Python packages are managed with uv.

## Structure

- `app/main.py`: creates the app, and adds the routes and the static file mount
- `app/routes/`: the API routes, in `auth.py`, `board.py` and `chat.py`. `auth.py` also provides `CurrentUser`
- `app/board.py`: Pydantic models for the board, including the check that columns and cards agree
- `app/database.py`: all SQLite access. Creates the tables, adds users and reads and saves boards
- `app/ai/client.py`: calls the AI through OpenRouter and returns its answer as a Pydantic model
- `app/ai/assistant.py`: the AI's instructions and answer format, and asking it about a board
- `app/ai/operations.py`: the changes the AI can make, and applying them to a board
- `app/demo_board.json`: the board given to a new user
- `tests/`: pytest tests. Each test uses its own temporary database

## Sign in

The only account is hardcoded as `user` / `password`. Signing in stores the username in a signed, HTTP-only session cookie. The signing key is generated at startup, so restarting the app signs users out. Add a `CurrentUser` parameter to any route that requires a session; it returns 401 without one.

The page at `/` is the frontend's static export in `frontend/out`. Run `npm run build` in `frontend/` before running the backend or its tests outside Docker. The Docker build does this itself.

The static mount must stay after the API routes, because it matches every path.

## Chat

`POST /api/chat` sends the board, the conversation and the new message to the AI. The AI returns a reply and a list of operations: create, edit or move a card. They are applied to the latest saved board in one transaction, and if any is invalid none are applied and the route returns 502. The cause is written to the log.

## Database

The design is in `docs/DATABASE.md`. The file is set by `DATABASE_PATH`: `/data/pm.db` in Docker, and `backend/pm.db` by default when run locally. It is created at startup if missing.

## Commands

Run from `backend/`:

- `uv run pytest`: run the tests, without calling the real AI
- `uv run --env-file ../.env pytest -m live`: run the tests that call OpenRouter. The free model is sometimes overloaded (429), so retry after a minute
- `uv run --env-file ../.env uvicorn app.main:app --reload`: run without Docker at http://localhost:8000. The app does not start without `OPENROUTER_API_KEY`
