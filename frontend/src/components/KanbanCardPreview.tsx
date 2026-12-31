import type { Card } from "@/lib/kanban";

type KanbanCardPreviewProps = {
  card: Card;
};

export const KanbanCardPreview = ({ card }: KanbanCardPreviewProps) => (
  <article className="cursor-grabbing rounded-lg border border-[var(--primary-blue)] bg-white p-3 shadow-[var(--shadow-raised)]">
    <h4 className="wrap-anywhere font-display text-[15px] leading-snug font-semibold text-[var(--navy-dark)]">
      {card.title}
    </h4>
    <p className="mt-1 whitespace-pre-wrap wrap-anywhere text-sm leading-normal text-[var(--gray-text)]">
      {card.details || "No details yet."}
    </p>
  </article>
);
