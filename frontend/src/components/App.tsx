"use client";

import { useEffect, useState } from "react";
import { KanbanBoard } from "@/components/KanbanBoard";
import { LoginForm } from "@/components/LoginForm";
import { fetchBoard, logout } from "@/lib/api";
import type { BoardData } from "@/lib/kanban";

type AppState = "loading" | "signed-out" | "error" | BoardData;

const loadBoard = async (): Promise<AppState> => {
  try {
    return (await fetchBoard()) ?? "signed-out";
  } catch {
    return "error";
  }
};

export const App = () => {
  const [state, setState] = useState<AppState>("loading");

  useEffect(() => {
    loadBoard().then(setState);
  }, []);

  const handleLogout = async () => {
    const isLoggedOut = await logout();
    if (isLoggedOut) {
      setState("signed-out");
    }
    return isLoggedOut;
  };

  if (state === "loading") {
    return null;
  }

  if (state === "error") {
    return (
      <p role="alert" className="p-8 text-center font-semibold">
        Unable to load your board. Please refresh the page.
      </p>
    );
  }

  if (state === "signed-out") {
    return <LoginForm onLogin={async () => setState(await loadBoard())} />;
  }

  return (
    <KanbanBoard
      initialBoard={state}
      onLogout={handleLogout}
      onSessionExpired={() => setState("signed-out")}
    />
  );
};
