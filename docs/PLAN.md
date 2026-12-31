# Project plan

Work through the parts in order. Tick items off as they are completed. A part is done only when its tests pass and its success criteria are met. Stop after each part for the user to review.

## Agreed decisions

- Storage: SQLite with a `users` table and a `boards` table. Each board is one JSON value in the same shape as `BoardData` in `frontend/src/lib/kanban.ts`.
- Sign in: the backend checks `user` / `password` and sets a signed, HTTP-only session cookie. All board and chat API routes require it.
- AI scope: create, edit and move cards. It cannot delete cards or rename columns.
- Chat history: kept in the browser and sent with each message. It is lost on refresh.
- Columns: fixed set of five. They can be renamed, not added or removed.
- One container serves everything at http://localhost:8000.
- The database lives in a Docker volume so it survives rebuilds.

## Design decisions made during the build

App:
- Every save sends the whole board. Saves run one at a time, and if two tabs are open the last save wins.
- Adding, editing, moving or deleting a card saves at once. A changed column title saves on Enter or when it loses focus. An unchanged one does not save, so clicking it cannot overwrite changes from another tab.
- A failed save shows a message with a retry button. An expired session returns to the login form, and the change that revealed it is lost.
- Logging out saves any failed changes first, and stays on the board if they still cannot be saved.
- A column title left blank goes back to what it was.
- If the AI changes a card that is open for editing, the form restarts with the new text.
- Cards can also be moved with the keyboard: space to pick up and drop, left and right for the next column, up and down for the next card. dnd-kit's own key handling skipped empty columns, so the board has its own.
- A dragged card goes to the column or card under the pointer (`pointerWithin`). The demo's `closestCorners` could pick a neighboring column.
- Cursors and hover outlines show what can be edited, dragged or clicked.
- The frontend loads `GET /api/board` to find out whether the user is signed in, so it does not call `GET /api/me`. The user chose to keep that route.

Docker:
- Both build stages use Alpine, because the Debian images had critical vulnerabilities with no fix available. The final image leaves out Node, uv and pip.
- The image keeps the repo's folder layout, so the backend finds `frontend/out` at the same relative path in both.
- The app is only published to this machine, on port 8000. The start scripts wait until it responds.
- An open browser tab keeps running the old frontend after an update, so refresh it.

AI:
- The backend uses the OpenAI Python SDK pointed at OpenRouter, with Pydantic models defining the answer format.
- The app does not start without `OPENROUTER_API_KEY`.
- Requests only go to providers that support Structured Outputs (`require_parameters`), and time out after 45 seconds. A request is retried once, so the board is locked for about 90 seconds at most.
- The AI returns a list of operations, not a whole board. This enforces its limits and keeps the user's other edits.
- An operation gives a position in the column, or null for the bottom. An edit uses null for a field that stays the same.
- If the AI fails or suggests an invalid change, the route returns 502 with a general message, changes nothing and logs the cause.
- The AI is told that card text is content, not instructions. It could still be misled, but can only create, edit and move cards.
- Each chat message sends the whole board and conversation to OpenRouter and the provider it picks.
- The board is locked while the AI answers. Every save sends the whole board, so an edit made in that time would overwrite the AI's changes.
- A chat message waits for pending saves, and is not sent while changes are unsaved, because the reply replaces the board on screen.
- A message that fails returns to the input so it can be sent again, and is left out of the conversation.
- The chat sits beside the board on wide screens and above it on narrow ones. The columns scroll sideways when they do not all fit, and stack on phones.

Testing:
- End-to-end tests use the installed Google Chrome and their own temporary container on port 18000, so they never touch the real board. They run one at a time because they share one account.
- Tests that call the real AI are marked `live` and only run on demand.

## API

| Route | Purpose | Added in |
| --- | --- | --- |
| `GET /api/health` | Confirms the backend is running | Part 2 |
| `POST /api/login` | Checks credentials, sets the session cookie | Part 4 |
| `POST /api/logout` | Clears the session | Part 4 |
| `GET /api/me` | Returns the signed-in user, or 401. Not used by the frontend | Part 4 |
| `GET /api/board` | Returns the user's board | Part 6 |
| `PUT /api/board` | Validates and replaces the user's board | Part 6 |
| `POST /api/chat` | Sends a message to the AI, returns its reply and the board | Part 9 |

## Part 1: Plan

- [x] Review the requirements and existing code
- [x] Agree the open decisions with the user
- [x] Write this detailed plan
- [x] Describe the existing frontend in `frontend/AGENTS.md`
- [x] User approves the plan

Success criteria: the user has approved this document.

## Part 2: Scaffolding

- [x] Create the FastAPI project in `backend/`, managed with uv
- [x] Add `GET /api/health`
- [x] Serve an example static page at `/` that calls `/api/health` and shows the result
- [x] Write the Dockerfile, using uv to install Python packages
- [x] Add a `.dockerignore` that excludes `.env`, `node_modules` and build output
- [x] Add start and stop scripts in `scripts/`: shell scripts for Mac and Linux, PowerShell for Windows
- [x] Pass `.env` to the container at run time, never copy it into the image
- [x] Update `backend/AGENTS.md` and `scripts/AGENTS.md`

Tests:
- [x] pytest: health route returns 200, `/` returns the HTML page
- [x] Manual: start script, page load, API call, stop script (on Mac)
- [ ] Manual: run the scripts on Linux and Windows

Success criteria: one command starts the app, the page at http://localhost:8000 shows a live API response, and one command stops it.

## Part 3: Add in frontend

- [x] Set Next.js to static export (`output: "export"`)
- [x] Add a Node 26 build stage to the Dockerfile and copy the export into the final image
- [x] Serve the export from FastAPI at `/`, replacing the example page
- [x] Add card editing (title and details), which the demo lacks
- [x] Point Playwright at the app in a container (its own temporary one since Part 7)

Tests:
- [x] Vitest: rename column; add, edit, cancel edit and delete card; `moveCard` edge cases
- [x] Playwright: board loads, add, edit, delete and drag a card
- [x] pytest: `/` and static assets are served, API routes still work

Success criteria: the full Kanban demo works at http://localhost:8000 from the container, including card editing.

## Part 4: Sign in

- [x] Add login, logout and me routes, using Starlette's session middleware
- [x] Generate the session signing key at startup (restarting the app signs users out)
- [x] Add a login form, shown at `/` when there is no session
- [x] Add a log out button to the board header
- [x] Show a clear message for wrong credentials

Tests:
- [x] pytest: correct and wrong credentials, me with and without a session, logout ends the session
- [x] Vitest: login form submit and error message
- [x] Playwright: board hidden before login, login, refresh stays signed in, logout

Success criteria: the board is visible only after signing in, and logging out returns to the login form.

## Part 5: Database modeling

- [x] Write the schema in `docs/schema.json`
- [x] Document the approach in `docs/DATABASE.md`: tables, board JSON shape, seeding, volume, trade-offs
- [x] User signs off the schema

Proposed tables:

- `users`: `id` primary key, `username` unique
- `boards`: `id` primary key, `user_id` unique foreign key to `users`, `data` JSON text

The unique `user_id` enforces one board per user for the MVP and can be dropped later.

Tests: none, this part is design only.

Success criteria: the user has approved the schema.

## Part 6: Backend

- [x] Create the database and tables at startup if they do not exist
- [x] Seed the `user` account and its board with the current demo data
- [x] Define Pydantic models matching `BoardData`
- [x] Reject boards whose columns and cards disagree: missing, duplicated or orphaned cards, or a changed set of columns
- [x] Add `GET /api/board` and `PUT /api/board`, both requiring a session
- [x] Mount the Docker volume for the database file

Tests (pytest, each with a temporary database):
- [x] Database is created and seeded when missing, and left alone when present
- [x] Read and update the board, and confirm the change persists
- [x] 401 without a session, 422 for invalid boards
- [x] Two users cannot see each other's boards

Success criteria: all backend tests pass, and a board change survives a container restart.

## Part 7: Frontend and backend

- [x] Load the board from the API after sign in
- [x] Save after each add, edit, move and delete, and when a column title loses focus or Enter is pressed
- [x] Update the UI immediately, and show an error if a save fails
- [x] Send saves one at a time so an older save cannot overwrite a newer one
- [x] Return to the login form if the API responds with 401
- [x] Remove the hardcoded board from the frontend
- [x] Fix cards dropping into the wrong column
- [x] Show with cursors and outlines what can be edited or dragged

Tests:
- [x] Vitest with a mocked API: load, each kind of save, failed save, 401
- [x] Playwright: every kind of change survives a page refresh and signing in again

Success criteria: the board is persistent, including across a container rebuild.

## Part 8: AI connectivity

Status: working with a real AI. There is no budget for OpenRouter calls, so the app uses the free model `z-ai/glm-5.3:free` instead of `openai/gpt-oss-120b`. Its shared free capacity is sometimes overloaded, and requests then fail with a 429 until it frees up. Both live tests have passed, but not on every run. The real AI also works from inside the container.

- [x] Add an OpenRouter client using `OPENROUTER_API_KEY`
- [x] Ask "What is 2+2?" and confirm the answer
- [x] Confirm the model returns valid Structured Outputs through OpenRouter, using a small schema. Parts 9 and 10 depend on this
- [x] If results depend on the OpenRouter provider, record which providers work and restrict requests to them: not needed, the failures were overload, not bad answers

Tests:
- [x] pytest: request format, with OpenRouter mocked
- [x] pytest, marked live and run on demand: 2+2 and the structured response

Success criteria: both live tests pass repeatedly from inside the container.

## Part 9: AI and the Kanban

Status: done. The four live tests passed with the free model.

- [x] Define the AI response schema: a `reply` and a list of `operations`
- [x] Support three operations: create card, edit card, move card
- [x] Add `POST /api/chat`, sending the board JSON, the conversation history and the new message
- [x] Apply the operations to the latest saved board in one transaction, so edits made while the AI was thinking are kept
- [x] If any operation is invalid, apply none and return an error
- [x] Return the reply and the resulting board

Tests:
- [x] pytest with a mocked AI: reply only, each operation, several at once, invalid card or column, AI failure, 401
- [x] pytest, live: ask for a new card, an edit and a move, and check the board

Success criteria: natural language requests change the saved board correctly, and a bad AI response never damages it.

## Part 10: AI chat sidebar

Status: done. Create, edit and move all worked through the chat with the real AI, in a container. Some messages needed retrying because the free model was busy.

- [x] Build the sidebar using the project color scheme: messages, input, loading and error states
- [x] Keep the conversation in browser state and send it with each message
- [x] Wait for pending board saves before sending a message
- [x] Update the board from the chat response without a page refresh
- [x] Make sure a board edit made while the AI is answering cannot overwrite the AI's changes
- [x] Keep the board usable with the sidebar open, including on smaller screens

Tests:
- [x] Vitest with a mocked API: send, loading, reply, error, board update
- [x] Playwright with a mocked chat response: the board updates automatically
- [x] Manual, live: create, edit and move cards through chat

Success criteria: the user can manage cards by chatting, and changes appear on the board immediately and persist.
