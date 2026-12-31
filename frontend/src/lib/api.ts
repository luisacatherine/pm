import type { BoardData } from "@/lib/kanban";

const sendJson = (url: string, method: string, body: unknown) =>
  fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

export const login = async (
  username: string,
  password: string
): Promise<"signed-in" | "incorrect" | "failed"> => {
  try {
    const response = await sendJson("/api/login", "POST", { username, password });
    if (response.status === 401) {
      return "incorrect";
    }
    return response.ok ? "signed-in" : "failed";
  } catch {
    return "failed";
  }
};

/** Returns whether it worked. */
export const logout = async (): Promise<boolean> => {
  try {
    return (await fetch("/api/logout", { method: "POST" })).ok;
  } catch {
    return false;
  }
};

/** Returns null when not signed in. */
export const fetchBoard = async (): Promise<BoardData | null> => {
  const response = await fetch("/api/board");
  if (response.status === 401) {
    return null;
  }
  if (!response.ok) {
    throw new Error("Unable to load the board");
  }
  return response.json();
};

export const saveBoard = async (
  board: BoardData
): Promise<"saved" | "signed-out" | "failed"> => {
  try {
    const response = await sendJson("/api/board", "PUT", board);
    if (response.status === 401) {
      return "signed-out";
    }
    return response.ok ? "saved" : "failed";
  } catch {
    return "failed";
  }
};

export type ChatMessage = { role: "user" | "assistant"; content: string };

export const sendChat = async (
  message: string,
  history: ChatMessage[]
): Promise<{ reply: string; board: BoardData } | "signed-out" | "failed"> => {
  try {
    const response = await sendJson("/api/chat", "POST", { message, history });
    if (response.status === 401) {
      return "signed-out";
    }
    return response.ok ? await response.json() : "failed";
  } catch {
    return "failed";
  }
};
