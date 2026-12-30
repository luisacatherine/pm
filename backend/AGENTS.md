# Backend

A FastAPI app that serves the API under `/api` and static files at `/`. Python packages are managed with uv.

## Structure

- `app/main.py`: the app, its API routes and the static file mount
- `static/`: files served at `/`, currently an example page
- `tests/`: pytest tests

The static mount must stay after the API routes, because it matches every path.

## Commands

Run from `backend/`:

- `uv run pytest`: run the tests
- `uv run uvicorn app.main:app --reload`: run without Docker at http://localhost:8000
