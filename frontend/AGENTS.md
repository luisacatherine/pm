# Frontend

The Kanban board app, in Next.js 16 (App Router), React 19, TypeScript and Tailwind CSS 4. It is built as a static export and served by the FastAPI backend. Sign in and the board use the backend API, so changes persist.

## Structure

- `src/app/page.tsx`: the only route, renders `App`
- `src/app/layout.tsx`: page metadata and Google fonts (Space Grotesk for headings, Manrope for body)
- `src/app/globals.css`: Tailwind import and the color scheme as CSS variables
- `src/lib/kanban.ts`: board types, `moveCard` and `createId`
- `src/lib/api.ts`: calls to the backend API
- `src/components/App.tsx`: client component that loads the board, or shows the login form when there is no session
- `src/components/LoginForm.tsx`: username and password form
- `src/components/KanbanBoard.tsx`: component that owns all board state and drag and drop handling
- `src/components/KanbanColumn.tsx`: drop target with an editable title, its cards and the new card form
- `src/components/KanbanCard.tsx`: draggable card with edit and delete icon buttons; editing happens in place
- `src/components/KanbanCardPreview.tsx`: card shown under the pointer while dragging
- `src/components/CardForm.tsx`: title and details form shared by adding and editing
- `src/components/NewCardForm.tsx`: button that expands into the form for adding a card
- `src/components/ChatSidebar.tsx`: AI chat, which owns the conversation. `KanbanBoard` sends the messages and applies the returned board
- `src/test/board.ts`: board used by the unit tests

## Data model

`BoardData` has `columns`, an ordered list, and `cards`, a lookup by card id. Each column holds an ordered `cardIds` list, which determines where each card appears.

## Behavior

- Five fixed columns that can be renamed
- Cards can be added, edited, removed and dragged within or between columns
- A card cannot be dragged while it is being edited
- Drag and drop uses dnd-kit with a pointer sensor that activates after 6px, so clicks still work, and a keyboard sensor (space, then the arrow keys). `getKeyboardCoordinates` in `KanbanBoard` decides where each arrow key goes

## Layout

- A header, then the board and the chat fill the rest of the window at any width. In short windows they keep a minimum height and the page scrolls
- From 1024px the chat is a panel on the right, as tall as the board, and the board scrolls inside its own area. Below that the chat is above the board
- From 768px the five columns share the width, and scroll sideways when each would be under 200px. Below that they stack
- Icons come from `lucide-react`. A button with only an icon needs an `aria-label` and a `title`

## Saving

- Every change updates the screen at once, then saves the whole board. Column titles are saved on Enter or when they lose focus, if they changed
- Saves run one at a time, so an older board never overwrites a newer one
- A failed save shows a message with a retry button. A 401 returns to the login form
- Logging out retries a failed save first, and does not go ahead if it fails again

## Chat

- The board is locked (`inert`) while the AI answers, so an edit cannot overwrite the AI's changes
- A message is sent only after pending saves succeed

## Conventions

- State changes are immutable and live in `KanbanBoard`; child components receive callbacks
- Import from `src` with the `@/` alias
- Use the CSS variables in `globals.css` for colors
- Tests find elements by `data-testid`: `column-<id>` and `card-<id>`

## Commands

- `npm run dev`: development server at http://localhost:3000. It has no backend, so signing in only works through the container
- `npm run build`: static export to `out/`, with type checking that includes test files
- `npm run lint`: ESLint
- `npm run test:unit`: Vitest, for tests beside the code in `src/`
- `npm run test:e2e`: Playwright, for tests in `tests/`. Uses the installed Google Chrome. It builds and starts its own container on port 18000 with a temporary database, so it needs Docker running but never touches the real board

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
