import { useState, type FormEvent } from "react";
import { login } from "@/lib/api";

type LoginFormProps = {
  onLogin: () => void;
};

const labelClassName = "block text-sm font-semibold text-[var(--navy-dark)]";
const inputClassName =
  "mt-2 w-full rounded-lg border border-[var(--stroke)] bg-white px-3 py-2 text-sm text-[var(--navy-dark)] outline-none transition focus:border-[var(--primary-blue)]";

export const LoginForm = ({ onLogin }: LoginFormProps) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    const result = await login(username, password);
    if (result === "signed-in") {
      onLogin();
    } else if (result === "incorrect") {
      setError("Incorrect username or password.");
    } else {
      setError("Unable to sign in. Please try again.");
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[var(--navy-dark)] px-6">
      <div className="w-full max-w-sm rounded-xl border border-[var(--stroke)] bg-[var(--surface-strong)] p-8 shadow-[var(--shadow-raised)]">
        <div className="h-2 w-10 rounded-full bg-[var(--accent-yellow)]" />
        <h1 className="mt-4 font-display text-3xl font-semibold text-[var(--navy-dark)]">
          Kanban Studio
        </h1>
        <p className="mt-2 text-sm text-[var(--gray-text)]">
          Sign in to see your board.
        </p>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className={labelClassName}>
            Username
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              className={inputClassName}
              required
            />
          </label>
          <label className={labelClassName}>
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              className={inputClassName}
              required
            />
          </label>
          {error && (
            <p role="alert" className="text-sm font-semibold text-red-700">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="w-full rounded-lg bg-[var(--secondary-purple)] px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Sign in
          </button>
        </form>
      </div>
    </main>
  );
};
