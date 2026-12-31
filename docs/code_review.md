# Code review

Date: 2026-12-31. Reviewed at commit `63a2907`: backend, frontend, tests, Docker setup, scripts and docs.

## Status

Actions 1 to 11 and 15 were fixed on 2026-12-31. This covers all high and medium issues, and there were no critical ones. Still open: the color contrast decision in 12, the container user (13), two script items in 14, and the major dependency updates in 16. The findings below describe the code as it was reviewed.

## Summary

The code is in good shape for an MVP: small, readable and well tested, and it follows the decisions in `PLAN.md`. No critical problems were found. The most important finding is a way to lose saved cards without editing anything (action 1). The rest are mainly gaps in error handling, card display and accessibility.

| Priority | Actions | Meaning |
| --- | --- | --- |
| High | 1 | Loses saved data in normal use |
| Medium | 2 to 7 | A user will notice, or a feature does not work as described |
| Low | 8 to 16 | Edge cases, hardening and tidying |

"Reproduced" means the problem was triggered in a disposable container or a temporary test. "From reading" means it was not run.

### Test results

Lint, build, 41 frontend unit tests, 59 backend tests and 22 end-to-end tests pass. Of the 6 live AI tests, 2 passed at first and the other 4 on a rerun. `npm audit` reports 0 vulnerabilities. Python packages and the Docker image were not scanned.

## High priority

### 1. Clicking a column title can delete cards added in another tab

`frontend/src/components/KanbanColumn.tsx:49`, `frontend/src/components/KanbanBoard.tsx:238`. Reproduced.

A title saves the whole board whenever it loses focus, even if it did not change. With the board open in two tabs, a card was added in the second. Clicking into and out of a title in the first tab then removed that card from the database.

`PLAN.md` accepts that the last save wins, but here the user made no change to save.

- [x] Save on blur only if the title differs from its value on focus
- [x] Add a unit test that focusing and leaving a title does not save

## Medium priority

### 2. The board can be locked for about three minutes

`backend/app/ai.py:16`. Reproduced with a shorter timeout.

`PLAN.md` says AI requests time out after 60 seconds. The OpenAI SDK also retries twice by default, so a slow provider can take 3 x 60 seconds. The board stays locked throughout, with no way to cancel.

- [x] Set `max_retries` and `timeout` explicitly. Done with one retry and 45 seconds, so about 90 seconds at most. Good answers took up to 22 seconds, so 30 was too tight
- [x] Update the timeout in `PLAN.md`

### 3. Sign in and log out fail silently when the server is unreachable

`frontend/src/components/LoginForm.tsx:20`, `frontend/src/components/App.tsx:27`. Reproduced.

`fetch` throws on a network failure and neither place handles it. Nothing appears on screen. `fetchBoard`, `saveBoard` and `sendChat` do handle this.

- [x] Show "Unable to sign in. Please try again." for a network failure too
- [x] Show a message when logging out fails, and stay on the board, since the session is still active
- [x] Add a unit test for each

### 4. Logging out discards unsaved changes without warning

`frontend/src/components/KanbanBoard.tsx:82`. Reproduced.

Log out waits for pending saves but ignores whether they worked. If the "not saved" message is showing, logging out loses those changes.

- [x] If the last save failed, try it once more, and stay on the board if it fails again

### 5. Card text displays badly

`frontend/src/components/KanbanCard.tsx:56`, `KanbanCardPreview.tsx:11`. Reproduced.

- Line breaks typed into the details box are saved but shown as one line
- A long word or URL runs out of the card and is cut off at the edge of the column

- [x] Add `whitespace-pre-wrap` to the details, and `wrap-anywhere` to the title and details, in both components. The chat messages already do this

### 6. Cards cannot be moved with the keyboard, but claim they can

`frontend/src/components/KanbanBoard.tsx:40`. Reproduced.

Only a pointer sensor is set up. dnd-kit still tells screen reader users to press space and use the arrow keys, which does nothing.

- [x] Add `KeyboardSensor`. Done with the board's own arrow key handling, because `sortableKeyboardCoordinates` skipped empty columns
- [x] Check that space and Enter still work on the Edit and Remove buttons inside the card
- [x] Add an end-to-end test for a keyboard move

### 7. An open edit form can undo the AI's change

`frontend/src/components/CardForm.tsx:18`. Reproduced.

If a card is open for editing when the AI changes it, the form keeps the old text. Pressing Save then overwrites the AI's edit. This is the overlap that locking the board is meant to prevent.

- [x] Restart an open edit form when a chat reply changes that card, using its title and details as the form's `key`. Anything typed in that form is discarded

## Low priority

### 8. Some AI failures return 500 instead of 502

`backend/app/ai.py:16` and `:25`, `backend/app/main.py:105`. Reproduced.

An AI response with no `choices`, or a missing `OPENROUTER_API_KEY`, raises an error the chat route does not catch. The board is unharmed and the user sees the usual message, so the effect is small.

- [x] Raise `ValueError` in `ask` when there are no choices
- [x] Check the API key at startup, so a missing key is obvious at once. The end-to-end container runs without a key and would need a dummy one

### 9. Blank titles are accepted

`backend/app/board.py:10` and `:18`, `KanbanColumn.tsx:46`. Reproduced.

The AI can create a card titled with only spaces, and a column can be renamed to nothing, leaving no visible name.

- [x] Strip whitespace and require at least one character for card and column titles in the backend. Check that existing saved boards have no blank titles first, or they will fail to load
- [x] Restore the previous column title if it is left blank

### 10. "No details yet." is saved as real text

`frontend/src/components/KanbanBoard.tsx:120`. Reproduced.

The placeholder is stored in the database, appears in the edit form and is sent to the AI.

- [x] Save an empty string and show the placeholder only when displaying the card
- [x] Update the existing unit test

### 11. An unsaved board is reported as an AI failure

`frontend/src/components/KanbanBoard.tsx:66`. Reproduced.

A chat message sent while changes are unsaved never reaches the AI, but the chat says the AI may be busy.

- [x] Show a different message, such as "Save your changes before sending a message."

### 12. Other accessibility problems

From reading, with contrast ratios calculated.

- [x] All five title inputs are labelled "Column title". Include the column's name
- [x] The button says "Remove" but its accessible name is "Delete". Use one word
- [ ] Gray text (`#888888`) has 3.5:1 contrast on white and blue (`#209dd7`) has 3.1:1, below the 4.5:1 WCAG AA minimum for small text. These are the project's chosen colors, so this is a decision for the owner
- [x] Columns with one card say "1 cards"

### 13. The container runs as root

`Dockerfile`. Reproduced.

The risk is low because the app is only published to this machine.

- [ ] Add a non-root user that owns `/data`. The existing `pm-data` volume is owned by root, so its ownership must be changed once

### 14. Start script gaps

`scripts/start.sh`, `scripts/start.ps1`. From reading.

- [x] If the app never responds, `start.sh` exits with only a curl error. Suggest `docker logs pm`, as `start.ps1` does
- [ ] Both scripts remove the running container before finding out that `.env` is missing. Check for it first
- [ ] Test the scripts on Linux and Windows, still open from Part 2

### 15. Leftover files and outdated text

- [x] Delete the five unused SVGs in `frontend/public/`
- [x] Delete `frontend/README.md`. It suggests `npm run dev`, where sign in does not work
- [x] Remove `@vitest/coverage-v8` and the coverage settings if coverage is not used. No script runs it
- [x] `frontend/AGENTS.md` still calls the app a demo

### 16. Dependency updates

`AGENTS.md` asks for the latest versions. Several packages are behind, including Playwright (1.58 to 1.66), Tailwind (4.1 to 4.3), React (19.2 to 19.3) and FastAPI (0.170.6 to 0.170.8). ESLint, TypeScript, jsdom and the Vite React plugin have new major versions.

- [x] Apply the minor updates and run all tests
- [ ] Take the major updates one at a time, checking first that `eslint-config-next` supports the new ESLint and TypeScript

## Accepted for the MVP

No action now, but these must be resolved before the app is used by several people or outside this machine:

- **Hardcoded credentials**, with no limit on sign in attempts
- **Sessions cannot be revoked.** A copied cookie still works after logging out, until the app restarts or 14 days pass. The cookie is also not marked `Secure`, which it should be over HTTPS
- **Last save wins.** Action 1 removes the worst case, but real edits in two tabs still overwrite each other. A version number on the board would fix it
- **Board content goes to a free AI provider.** Check OpenRouter's data policy for the free model before putting anything confidential on the board
- **The whole conversation is sent with every message**, so long chats get slower and may exceed the model's limit
- **No automated checks on push.** Tests only run when someone remembers to

## What works well

- The AI returns limited operations that are validated and applied in one transaction, so a bad answer cannot damage the board
- The save queue and board lock handle most of the difficult timing cases, and are tested
- Board rules are enforced in the backend, not just the interface
- All SQL uses parameters, and React escapes all displayed text
- Tests use temporary databases and containers, and never touch the real board
- `.env` is ignored by git, was never committed, and is not copied into the image

## Suggested order

1. Action 1, on its own
2. Actions 2 to 5: small changes that fix the most visible problems
3. Action 7, then 6, which needs the most care
4. Low priority actions as convenient, starting with 8 to 11
