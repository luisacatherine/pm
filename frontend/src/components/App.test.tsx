import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "@/components/App";
import { testBoard } from "@/test/board";

const fetchMock = vi.fn();

const respondWith = (...responses: (number | object)[]) =>
  responses.forEach((response) =>
    fetchMock.mockResolvedValueOnce(
      typeof response === "number"
        ? new Response(null, { status: response })
        : Response.json(response)
    )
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

  it("shows the saved board when already signed in", async () => {
    respondWith(testBoard);
    render(<App />);
    expect(await screen.findAllByTestId(/^column-/)).toHaveLength(5);
    expect(screen.getByText("Align roadmap themes")).toBeInTheDocument();
    expect(screen.queryByLabelText("Username")).not.toBeInTheDocument();
  });

  it("loads the board after signing in", async () => {
    respondWith(401, 200, testBoard);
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

  it("shows a general error when signing in fails", async () => {
    respondWith(401, 500);
    render(<App />);
    await signIn();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to sign in. Please try again."
    );
  });

  it("shows an error when signing in cannot reach the server", async () => {
    respondWith(401);
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    render(<App />);
    await signIn();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to sign in. Please try again."
    );
  });

  it("shows an error when the board cannot be loaded", async () => {
    respondWith(500);
    render(<App />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to load your board."
    );
  });

  it("returns to the login form after logging out", async () => {
    respondWith(testBoard, 204);
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Log out" }));

    expect(await screen.findByLabelText("Username")).toBeInTheDocument();
    expect(fetchMock.mock.calls[1][0]).toBe("/api/logout");
    expect(screen.queryAllByTestId(/^column-/)).toHaveLength(0);
  });

  it.each([
    ["the server fails", async () => new Response(null, { status: 500 })],
    ["the network fails", async () => Promise.reject(new TypeError("offline"))],
  ])("stays on the board if logging out fails because %s", async (_name, respond) => {
    respondWith(testBoard);
    fetchMock.mockImplementationOnce(respond);
    render(<App />);
    const button = await screen.findByRole("button", { name: "Log out" });
    await userEvent.click(button);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to log out. Please try again."
    );
    expect(screen.getAllByTestId(/^column-/)).toHaveLength(5);

    respondWith(204);
    await userEvent.click(button);
    expect(await screen.findByLabelText("Username")).toBeInTheDocument();
  });

  it("returns to the login form when the session has expired", async () => {
    respondWith(testBoard, 401);
    render(<App />);
    await userEvent.click(
      await screen.findByRole("button", { name: "Delete Align roadmap themes" })
    );

    expect(await screen.findByLabelText("Username")).toBeInTheDocument();
  });
});
