import { useEffect, useRef, useState, type FormEvent } from "react";
import clsx from "clsx";
import type { ChatMessage } from "@/lib/api";

type ChatSidebarProps = {
  onSend: (
    message: string,
    history: ChatMessage[]
  ) => Promise<{ reply: string } | keyof typeof errors>;
};

const errors = {
  unsaved: "Save your changes to the board before sending a message.",
  failed:
    "The AI could not complete the request. It may be busy, so please try again shortly.",
};

export const ChatSidebar = ({ onSend }: ChatSidebarProps) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<keyof typeof errors | null>(null);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (log.current) {
      log.current.scrollTop = log.current.scrollHeight;
    }
  }, [messages, pending]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = input.trim();
    if (!message || pending) {
      return;
    }
    setPending(message);
    setInput("");
    setError(null);

    const result = await onSend(message, messages);
    if (typeof result === "string") {
      // Put the message back so it can be sent again.
      setInput(message);
      setError(result);
    } else {
      setMessages([
        ...messages,
        { role: "user", content: message },
        { role: "assistant", content: result.reply },
      ]);
    }
    setPending(null);
  };

  const shown: ChatMessage[] = pending
    ? [...messages, { role: "user", content: pending }]
    : messages;

  return (
    <aside
      aria-label="AI assistant"
      className="flex w-full shrink-0 flex-col rounded-3xl border border-[var(--stroke)] bg-white p-5 shadow-[var(--shadow)] lg:sticky lg:top-6 lg:h-[min(720px,calc(100vh-3rem))] lg:w-72"
    >
      <div className="h-2 w-10 rounded-full bg-[var(--accent-yellow)]" />
      <h2 className="mt-3 font-display text-lg font-semibold text-[var(--navy-dark)]">
        AI assistant
      </h2>

      <div
        ref={log}
        role="log"
        className="mt-4 flex max-h-60 flex-1 flex-col gap-3 overflow-y-auto lg:max-h-none"
      >
        {shown.length === 0 && (
          <p className="text-sm leading-6 text-[var(--gray-text)]">
            Ask about your board, or ask me to create, edit or move cards.
          </p>
        )}
        {shown.map((message, index) => (
          <p
            key={index}
            className={clsx(
              "max-w-[90%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm leading-6 wrap-anywhere",
              message.role === "user"
                ? "self-end bg-[var(--navy-dark)] text-white"
                : "self-start bg-[var(--surface)] text-[var(--navy-dark)]"
            )}
          >
            {message.content}
          </p>
        ))}
        {pending && (
          <p className="text-sm text-[var(--gray-text)]">
            Thinking. The board is locked until I reply.
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
          {errors[error]}
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          readOnly={pending !== null}
          placeholder="Message"
          aria-label="Message"
          className="min-w-0 flex-1 rounded-xl border border-[var(--stroke)] bg-white px-3 py-2 text-sm text-[var(--navy-dark)] outline-none transition focus:border-[var(--primary-blue)]"
        />
        <button
          type="submit"
          disabled={pending !== null}
          className="rounded-full bg-[var(--secondary-purple)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white transition hover:brightness-110 disabled:cursor-default disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </aside>
  );
};
