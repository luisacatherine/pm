"use client";

import { useEffect, useState } from "react";
import { KanbanBoard } from "@/components/KanbanBoard";
import { LoginForm } from "@/components/LoginForm";
import { fetchIsSignedIn, logout } from "@/lib/api";

export const App = () => {
  // null until the session check completes.
  const [isSignedIn, setIsSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    fetchIsSignedIn().then(setIsSignedIn);
  }, []);

  const handleLogout = async () => {
    await logout();
    setIsSignedIn(false);
  };

  if (isSignedIn === null) {
    return null;
  }

  return isSignedIn ? (
    <KanbanBoard onLogout={handleLogout} />
  ) : (
    <LoginForm onLogin={() => setIsSignedIn(true)} />
  );
};
