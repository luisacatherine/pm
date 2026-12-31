# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

`frontend/`, `backend/` and `scripts/` each have their own `AGENTS.md`. Read it before working in that directory, and update it when what it describes changes. `docs/PLAN.md` records the design decisions and their reasons; check it before changing behavior that looks odd.

## Commands

Whole app, from the root (needs Docker and `.env`): `scripts/start.sh` rebuilds and serves http://localhost:8000, `scripts/stop.sh` stops it.

Backend, from `backend/`:

```bash
uv run pytest                                  # all tests except live ones
uv run pytest tests/test_board.py -k <name>    # a single test
uv run --env-file ../.env pytest -m live       # calls the real AI; a 429 means the free model is busy
uv run --env-file ../.env uvicorn app.main:app --reload
```

Frontend, from `frontend/`:

```bash
npm run build                                  # static export to out/, also type checks tests
npm run lint
npm run test:unit
npx vitest run src/lib/kanban.test.ts -t "<name>"      # a single unit test
npm run test:e2e                               # needs Docker and Google Chrome
npx playwright test tests/chat.spec.ts -g "<name>"     # a single e2e test
```

- The backend serves `frontend/out`, so run `npm run build` before running the backend or its tests outside Docker, and again after frontend changes.
- `npm run dev` has no backend or API proxy, so sign in does not work there. Use the container or uvicorn to see the app working.

## Architecture

One FastAPI process serves the API under `/api` and the Next.js static export at `/`. There is no Next.js server at run time, so features that need one (route handlers, server actions, middleware) are not available.

**The board is one JSON document.** The same shape passes through SQLite, the API, the browser and the AI prompt. Changing it means updating all of these together:

- `BoardData` in `frontend/src/lib/kanban.ts`
- the Pydantic models in `backend/app/board.py`, which forbid extra fields
- `docs/schema.json` and `docs/DATABASE.md`
- `backend/app/demo_board.json` (also used by the e2e tests) and `frontend/src/test/board.ts`
- boards already stored in the database, as there are no migrations

**Saving.** `KanbanBoard.tsx` owns all board state. Each change updates the screen, then `PUT`s the whole board through a queue that runs one save at a time. The backend rejects boards whose cards and columns disagree, or whose column ids or order changed.

**AI chat.** The AI returns a reply and a list of create, edit and move operations, never a board. `backend/app/routes/chat.py` applies them to the latest saved board in one transaction, all or nothing. A new AI ability needs an operation model and a case in `apply_operations` (`backend/app/ai/operations.py`), and an update to `INSTRUCTIONS` (`backend/app/ai/assistant.py`).

**Saves and chat must not overlap.** Because every save sends the whole board, an edit made while the AI is answering would overwrite its changes. `handleChat` therefore waits for pending saves, locks the board, and replaces it with the returned one. Keep this intact when adding new ways to edit the board.
