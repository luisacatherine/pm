import { useRef } from "react";
import clsx from "clsx";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { Card, Column } from "@/lib/kanban";
import { KanbanCard } from "@/components/KanbanCard";
import { NewCardForm } from "@/components/NewCardForm";

type KanbanColumnProps = {
  column: Column;
  cards: Card[];
  onRename: (columnId: string, title: string) => void;
  onRenameEnd: () => void;
  onAddCard: (columnId: string, title: string, details: string) => void;
  onEditCard: (cardId: string, title: string, details: string) => void;
  onDeleteCard: (columnId: string, cardId: string) => void;
};

export const KanbanColumn = ({
  column,
  cards,
  onRename,
  onRenameEnd,
  onAddCard,
  onEditCard,
  onDeleteCard,
}: KanbanColumnProps) => {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  const titleOnFocus = useRef(column.title);

  return (
    <section
      ref={setNodeRef}
      className={clsx(
        "flex min-w-0 flex-col rounded-xl bg-[var(--lane)] p-2 transition",
        isOver && "ring-2 ring-[var(--accent-yellow)]"
      )}
      data-testid={`column-${column.id}`}
    >
      <div className="flex items-center gap-2">
        <input
          value={column.title}
          onChange={(event) => onRename(column.id, event.target.value)}
          onFocus={() => {
            titleOnFocus.current = column.title;
          }}
          onBlur={() => {
            if (!column.title.trim()) {
              onRename(column.id, titleOnFocus.current);
              return;
            }
            // Saving an unchanged board could overwrite changes from another tab.
            if (column.title !== titleOnFocus.current) {
              onRenameEnd();
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur();
            }
          }}
          className="min-w-0 flex-1 cursor-text text-ellipsis rounded-lg border border-transparent bg-transparent px-2 py-1 font-display text-base font-semibold text-[var(--navy-dark)] outline-none transition hover:border-[var(--gray-text)] focus:border-[var(--primary-blue)] focus:bg-white"
          title="Click to rename"
          aria-label={`Column title: ${column.title}`}
        />
        <span className="px-1 text-sm font-semibold tabular-nums">
          {cards.length}
          <span className="sr-only">{cards.length === 1 ? " card" : " cards"}</span>
        </span>
      </div>
      <div className="mt-2 flex flex-col gap-2">
        <SortableContext items={column.cardIds} strategy={verticalListSortingStrategy}>
          {cards.map((card) => (
            <KanbanCard
              key={card.id}
              card={card}
              onEdit={onEditCard}
              onDelete={(cardId) => onDeleteCard(column.id, cardId)}
            />
          ))}
        </SortableContext>
        {cards.length === 0 && (
          <div className="rounded-lg border border-dashed border-[var(--gray-text)] px-3 py-6 text-center text-sm">
            Drop a card here
          </div>
        )}
      </div>
      <NewCardForm
        onAdd={(title, details) => onAddCard(column.id, title, details)}
      />
    </section>
  );
};
