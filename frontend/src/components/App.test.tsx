import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "@/components/App";

const fetchMock = vi.fn();

const respondWith = (...statuses: number[]) =>
  statuses.forEach((status) =>
    fetchMock.mockResolvedValueOnce(new Response(null, { status }))
  );

const signIn = async () => {
  await userEvent.type(await screen.findByLabelText("Username"), "user");
  await userEvent.type(screen.getByLabelText("Password"), "password");
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
};

describe("App", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the board when already signed in", async () => {
    respondWith(200);
    render(<App />);
    expect(await screen.findAllByTestId(/^column-/)).toHaveLength(5);
    expect(screen.queryByLabelText("Username")).not.toBeInTheDocument();
  });

  it("shows the board after signing in", async () => {
    respondWith(401, 200);
    render(<App />);
    await signIn();

    expect(await screen.findAllByTestId(/^column-/)).toHaveLength(5);
    const [url, options] = fetchMock.mock.calls[1];
    expect(url).toBe("/api/login");
    expect(JSON.parse(options.body)).toEqual({
      username: "user",
      password: "password",
    });
  });

  it("shows an error for wrong credentials", async () => {
    respondWith(401, 401);
    render(<App />);
    await signIn();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Incorrect username or password."
    );
    expect(screen.queryAllByTestId(/^column-/)).toHaveLength(0);
  });

  it("shows a general error when the server fails", async () => {
    respondWith(401, 500);
    render(<App />);
    await signIn();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to sign in. Please try again."
    );
  });

  it("returns to the login form after logging out", async () => {
    respondWith(200, 204);
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Log out" }));

    expect(await screen.findByLabelText("Username")).toBeInTheDocument();
    expect(fetchMock.mock.calls[1][0]).toBe("/api/logout");
    expect(screen.queryAllByTestId(/^column-/)).toHaveLength(0);
  });
});
