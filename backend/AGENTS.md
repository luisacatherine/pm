# Backend

A FastAPI app that serves the API under `/api` and static files at `/`. Python packages are managed with uv.

## Structure

- `app/main.py`: the app, its API routes and the static file mount
- `tests/`: pytest tests

The page at `/` is the frontend's static export in `frontend/out`. Run `npm run build` in `frontend/` before running the backend or its tests outside Docker. The Docker build does this itself.

The static mount must stay after the API routes, because it matches every path.

## Commands

Run from `backend/`:

- `uv run pytest`: run the tests
- `uv run uvicorn app.main:app --reload`: run without Docker at http://localhost:8000
