import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS, useCombinedRefs } from "@dnd-kit/utilities";
import clsx from "clsx";
import { Pencil, Trash2 } from "lucide-react";
import type { Card } from "@/lib/kanban";
import { CardForm } from "@/components/CardForm";

type KanbanCardProps = {
  card: Card;
  onEdit: (cardId: string, title: string, details: string) => void;
  onDelete: (cardId: string) => void;
};

const actionClassName =
  "rounded-md p-1 text-[var(--gray-text)] transition hover:bg-[var(--lane)]";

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
        "rounded-lg border border-transparent bg-white p-3 shadow-[var(--shadow)]",
        "transition-all duration-150",
        !isEditing && "cursor-grab hover:border-[var(--primary-blue)]",
        isDragging && "opacity-60"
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
          {/* Floated so a long title wraps underneath and uses the full width. */}
          <div className="float-right -mr-1 -mt-0.5 flex">
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className={clsx(actionClassName, "hover:text-[var(--navy-dark)]")}
              aria-label={`Edit ${card.title}`}
              title="Edit"
            >
              <Pencil size={16} aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => onDelete(card.id)}
              className={clsx(actionClassName, "hover:text-red-700")}
              aria-label={`Delete ${card.title}`}
              title="Delete"
            >
              <Trash2 size={16} aria-hidden />
            </button>
          </div>
          <h4 className="wrap-anywhere font-display text-[15px] leading-snug font-semibold text-[var(--navy-dark)]">
            {card.title}
          </h4>
          <p className="mt-1 whitespace-pre-wrap wrap-anywhere text-sm leading-normal text-[var(--gray-text)]">
            {card.details || "No details yet."}
          </p>
        </>
      )}
    </article>
  );
};
