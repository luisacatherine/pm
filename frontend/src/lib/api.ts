export const fetchIsSignedIn = async () => {
  const response = await fetch("/api/me");
  return response.ok;
};

export const login = (username: string, password: string) =>
  fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });

export const logout = () => fetch("/api/logout", { method: "POST" });
