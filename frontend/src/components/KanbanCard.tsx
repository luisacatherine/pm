import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS, useCombinedRefs } from "@dnd-kit/utilities";
import clsx from "clsx";
import type { Card } from "@/lib/kanban";
import { CardForm } from "@/components/CardForm";

type KanbanCardProps = {
  card: Card;
  onEdit: (cardId: string, title: string, details: string) => void;
  onDelete: (cardId: string) => void;
};

const actionClassName =
  "rounded-full border border-transparent px-2 py-1 text-xs font-semibold text-[var(--gray-text)] transition hover:border-[var(--stroke)] hover:text-[var(--navy-dark)]";

export const KanbanCard = ({ card, onEdit, onDelete }: KanbanCardProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: card.id, disabled: isEditing });
  // As the activator, only the card starts a keyboard drag, not its buttons.
  const cardRef = useCombinedRefs(setNodeRef, setActivatorNodeRef);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  // Drag handling is removed while editing so text can be selected.
  const dragProps = isEditing ? {} : { ...attributes, ...listeners };

  return (
    <article
      ref={cardRef}
      style={style}
      className={clsx(
        "rounded-2xl border border-transparent bg-white px-4 py-4 shadow-[0_12px_24px_rgba(3,33,71,0.08)]",
        "transition-all duration-150",
        !isEditing && "cursor-grab hover:border-[var(--primary-blue)]",
        isDragging && "opacity-60 shadow-[0_18px_32px_rgba(3,33,71,0.16)]"
      )}
      {...dragProps}
      data-testid={`card-${card.id}`}
    >
      {isEditing ? (
        <CardForm
          // Starts again if the AI changes the card, so saving cannot undo that.
          key={JSON.stringify([card.title, card.details])}
          initialTitle={card.title}
          initialDetails={card.details}
          submitLabel="Save"
          onSubmit={(title, details) => {
            onEdit(card.id, title, details);
            setIsEditing(false);
          }}
          onCancel={() => setIsEditing(false)}
        />
      ) : (
        <>
          <h4 className="wrap-anywhere font-display text-base font-semibold text-[var(--navy-dark)]">
            {card.title}
          </h4>
          <p className="mt-2 whitespace-pre-wrap wrap-anywhere text-sm leading-6 text-[var(--gray-text)]">
            {card.details || "No details yet."}
          </p>
          <div className="mt-2 flex justify-end gap-1">
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className={actionClassName}
              aria-label={`Edit ${card.title}`}
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => onDelete(card.id)}
              className={actionClassName}
              aria-label={`Delete ${card.title}`}
            >
              Delete
            </button>
          </div>
        </>
      )}
    </article>
  );
};
