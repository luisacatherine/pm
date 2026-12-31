import { useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  pointerWithin,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import clsx from "clsx";
import { ChatSidebar } from "@/components/ChatSidebar";
import { KanbanColumn } from "@/components/KanbanColumn";
import { KanbanCardPreview } from "@/components/KanbanCardPreview";
import { saveBoard, sendChat, type ChatMessage } from "@/lib/api";
import { createId, moveCard, type BoardData } from "@/lib/kanban";

type KanbanBoardProps = {
  initialBoard: BoardData;
  /** Returns whether it worked. */
  onLogout: () => Promise<boolean>;
  onSessionExpired: () => void;
};

// A keyboard drag has no pointer, so it uses a point just inside the card's corner.
const detectCollisions: CollisionDetection = (args) =>
  pointerWithin({
    ...args,
    pointerCoordinates: args.pointerCoordinates ?? {
      x: args.collisionRect.left + 8,
      y: args.collisionRect.top + 8,
    },
  });

export const KanbanBoard = ({
  initialBoard,
  onLogout,
  onSessionExpired,
}: KanbanBoardProps) => {
  const [board, setBoard] = useState(initialBoard);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  // Saves run one at a time so an older board never overwrites a newer one.
  // It resolves to whether the latest save worked.
  const saveQueue = useRef(Promise.resolve(true));
  // The board is locked while the AI answers, because saving an edit made in
  // that time would overwrite the AI's changes.
  const [isLocked, setIsLocked] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutFailed, setLogoutFailed] = useState(false);

  // Left and right go to the top of the next column, up and down to the next card.
  const getKeyboardCoordinates: KeyboardCoordinateGetter = (event, { context }) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[event.code];
    if (!step) {
      return;
    }
    event.preventDefault();
    const overId = context.over?.id as string;
    const columnIndex = board.columns.findIndex(
      (column) => column.id === overId || column.cardIds.includes(overId)
    );
    let targetId: string | undefined;
    if (event.code === "ArrowLeft" || event.code === "ArrowRight") {
      const column = board.columns[columnIndex + step];
      targetId = column?.cardIds[0] ?? column?.id;
    } else {
      const cardIds = board.columns[columnIndex]?.cardIds ?? [];
      targetId = cardIds[cardIds.indexOf(overId) + step];
    }
    const rect = targetId && context.droppableRects.get(targetId);
    return rect ? { x: rect.left, y: rect.top } : undefined;
  };

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: getKeyboardCoordinates,
      // A card dropped during a smooth scroll would land in the wrong place.
      scrollBehavior: "auto",
    })
  );

  const save = (nextBoard: BoardData) => {
    saveQueue.current = saveQueue.current.then(async () => {
      const result = await saveBoard(nextBoard);
      if (result === "signed-out") {
        onSessionExpired();
      } else {
        setSaveFailed(result === "failed");
      }
      return result === "saved";
    });
  };

  const updateBoard = (nextBoard: BoardData) => {
    setBoard(nextBoard);
    save(nextBoard);
  };

  const handleChat = async (message: string, history: ChatMessage[]) => {
    setIsLocked(true);
    // The AI works on the saved board, so unsaved changes would be lost.
    const result = (await saveQueue.current)
      ? await sendChat(message, history)
      : "failed";
    setIsLocked(false);

    if (result === "signed-out") {
      onSessionExpired();
      return null;
    }
    if (result === "failed") {
      return null;
    }
    setBoard(result.board);
    return result.reply;
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    setLogoutFailed(false);
    let isSaved = await saveQueue.current;
    if (!isSaved) {
      save(board);
      isSaved = await saveQueue.current;
    }
    // Logging out with unsaved changes would lose them.
    setLogoutFailed(!isSaved || !(await onLogout()));
    setIsLoggingOut(false);
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveCardId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveCardId(null);

    if (!over || active.id === over.id) {
      return;
    }

    updateBoard({
      ...board,
      columns: moveCard(board.columns, active.id as string, over.id as string),
    });
  };

  // Typing only updates the screen. A changed title is saved when it loses focus.
  const handleRenameColumn = (columnId: string, title: string) => {
    setBoard({
      ...board,
      columns: board.columns.map((column) =>
        column.id === columnId ? { ...column, title } : column
      ),
    });
  };

  const handleAddCard = (columnId: string, title: string, details: string) => {
    const id = createId("card");
    updateBoard({
      cards: {
        ...board.cards,
        [id]: { id, title, details: details || "No details yet." },
      },
      columns: board.columns.map((column) =>
        column.id === columnId
          ? { ...column, cardIds: [...column.cardIds, id] }
          : column
      ),
    });
  };

  const handleEditCard = (cardId: string, title: string, details: string) => {
    updateBoard({
      ...board,
      cards: { ...board.cards, [cardId]: { id: cardId, title, details } },
    });
  };

  const handleDeleteCard = (columnId: string, cardId: string) => {
    updateBoard({
      cards: Object.fromEntries(
        Object.entries(board.cards).filter(([id]) => id !== cardId)
      ),
      columns: board.columns.map((column) =>
        column.id === columnId
          ? { ...column, cardIds: column.cardIds.filter((id) => id !== cardId) }
          : column
      ),
    });
  };

  const activeCard = activeCardId ? board.cards[activeCardId] : null;

  return (
    <div className="relative overflow-clip">
      <div className="pointer-events-none absolute left-0 top-0 h-[420px] w-[420px] -translate-x-1/3 -translate-y-1/3 rounded-full bg-[radial-gradient(circle,_rgba(32,157,215,0.25)_0%,_rgba(32,157,215,0.05)_55%,_transparent_70%)]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-[520px] w-[520px] translate-x-1/4 translate-y-1/4 rounded-full bg-[radial-gradient(circle,_rgba(117,57,145,0.18)_0%,_rgba(117,57,145,0.05)_55%,_transparent_75%)]" />

      <main className="relative mx-auto flex min-h-screen max-w-[1500px] flex-col gap-10 px-6 pb-16 pt-12">
        <header className="flex flex-col gap-6 rounded-[32px] border border-[var(--stroke)] bg-white/80 p-8 shadow-[var(--shadow)] backdrop-blur">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.35em] text-[var(--gray-text)]">
                Single Board Kanban
              </p>
              <h1 className="mt-3 font-display text-4xl font-semibold text-[var(--navy-dark)]">
                Kanban Studio
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--gray-text)]">
                Keep momentum visible. Rename columns, drag cards between stages,
                and capture quick notes without getting buried in settings.
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--stroke)] bg-[var(--surface)] px-5 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[var(--gray-text)]">
                Focus
              </p>
              <p className="mt-2 text-lg font-semibold text-[var(--primary-blue)]">
                One board. Five columns. Zero clutter.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {board.columns.map((column) => (
              <div
                key={column.id}
                className="flex items-center gap-2 rounded-full border border-[var(--stroke)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--navy-dark)]"
              >
                <span className="h-2 w-2 rounded-full bg-[var(--accent-yellow)]" />
                {column.title}
              </div>
            ))}
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="ml-auto rounded-full border border-[var(--stroke)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--gray-text)] transition hover:text-[var(--navy-dark)]"
            >
              Log out
            </button>
          </div>
        </header>

        {saveFailed && (
          <div
            role="alert"
            className="flex items-center gap-4 rounded-2xl border border-red-200 bg-red-50 px-5 py-3 text-sm font-semibold text-red-700"
          >
            Your latest changes are not saved.
            <button
              type="button"
              onClick={() => save(board)}
              className="underline"
            >
              Try again
            </button>
          </div>
        )}

        {logoutFailed && (
          <p
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 px-5 py-3 text-sm font-semibold text-red-700"
          >
            Unable to log out. Please try again.
          </p>
        )}

        <div className="flex flex-col gap-6 lg:flex-row-reverse lg:items-start">
          <ChatSidebar onSend={handleChat} />
          <DndContext
            sensors={sensors}
            collisionDetection={detectCollisions}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <section
              inert={isLocked || isLoggingOut}
              className={clsx(
                "grid min-w-0 flex-1 gap-4 transition-opacity lg:grid-cols-[repeat(5,minmax(190px,1fr))] lg:overflow-x-auto lg:pb-14 min-[1400px]:overflow-visible",
                isLocked && "opacity-60"
              )}
            >
              {board.columns.map((column) => (
                <KanbanColumn
                  key={column.id}
                  column={column}
                  cards={column.cardIds.map((cardId) => board.cards[cardId])}
                  onRename={handleRenameColumn}
                  onRenameEnd={() => save(board)}
                  onAddCard={handleAddCard}
                  onEditCard={handleEditCard}
                  onDeleteCard={handleDeleteCard}
                />
              ))}
            </section>
            <DragOverlay>
              {activeCard ? (
                <div className="w-[260px]">
                  <KanbanCardPreview card={activeCard} />
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        </div>
      </main>
    </div>
  );
};
