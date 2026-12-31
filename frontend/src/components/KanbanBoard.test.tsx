import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { KanbanBoard } from "@/components/KanbanBoard";
import type { BoardData } from "@/lib/kanban";
import { testBoard } from "@/test/board";

const fetchMock = vi.fn();
const onLogout = vi.fn();
const onSessionExpired = vi.fn();

const renderBoard = () =>
  render(
    <KanbanBoard
      initialBoard={testBoard}
      onLogout={onLogout}
      onSessionExpired={onSessionExpired}
    />
  );

const savedBoards = (): BoardData[] =>
  fetchMock.mock.calls.map(([, options]) => JSON.parse(options.body));

const deleteCard = (title: string) =>
  userEvent.click(screen.getByRole("button", { name: `Delete ${title}` }));

beforeEach(() => {
  vi.resetAllMocks();
  onLogout.mockResolvedValue(true);
  fetchMock.mockImplementation(async () => new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const getFirstColumn = () => screen.getAllByTestId(/column-/i)[0];

describe("KanbanBoard", () => {
  it("renders five columns", () => {
    renderBoard();
    expect(screen.getAllByTestId(/column-/i)).toHaveLength(5);
  });

  it("labels each column title and counts its cards", () => {
    renderBoard();
    expect(screen.getByLabelText("Column title: Backlog")).toHaveValue("Backlog");
    expect(screen.getByLabelText("Column title: Done")).toHaveValue("Done");
    expect(getFirstColumn()).toHaveTextContent("2 cards");
    expect(screen.getByTestId("column-col-review")).toHaveTextContent(/1 card(?!s)/);
  });

  it("renames a column", async () => {
    renderBoard();
    const column = getFirstColumn();
    const input = within(column).getByLabelText(/^Column title/);
    await userEvent.clear(input);
    await userEvent.type(input, "New Name");
    expect(input).toHaveValue("New Name");
  });

  it("adds and removes a card", async () => {
    renderBoard();
    const column = getFirstColumn();
    const addButton = within(column).getByRole("button", {
      name: /add a card/i,
    });
    await userEvent.click(addButton);

    const titleInput = within(column).getByPlaceholderText(/card title/i);
    await userEvent.type(titleInput, "New card");
    const detailsInput = within(column).getByPlaceholderText(/details/i);
    await userEvent.type(detailsInput, "Notes");

    await userEvent.click(within(column).getByRole("button", { name: /add card/i }));

    expect(within(column).getByText("New card")).toBeInTheDocument();

    const deleteButton = within(column).getByRole("button", {
      name: /delete new card/i,
    });
    await userEvent.click(deleteButton);

    expect(within(column).queryByText("New card")).not.toBeInTheDocument();
  });

  it("edits a card", async () => {
    renderBoard();
    const card = screen.getByTestId("card-card-1");
    await userEvent.click(within(card).getByRole("button", { name: /^edit/i }));

    const titleInput = within(card).getByLabelText("Card title");
    const detailsInput = within(card).getByLabelText("Details");
    expect(titleInput).toHaveValue("Align roadmap themes");

    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, "Edited title");
    await userEvent.clear(detailsInput);
    await userEvent.type(detailsInput, "Edited details");
    await userEvent.click(within(card).getByRole("button", { name: "Save" }));

    expect(within(card).getByText("Edited title")).toBeInTheDocument();
    expect(within(card).getByText("Edited details")).toBeInTheDocument();
  });

  it("discards changes when an edit is cancelled", async () => {
    renderBoard();
    const card = screen.getByTestId("card-card-1");
    await userEvent.click(within(card).getByRole("button", { name: /^edit/i }));
    await userEvent.type(within(card).getByLabelText("Card title"), " changed");
    await userEvent.click(within(card).getByRole("button", { name: "Cancel" }));

    expect(within(card).getByText("Align roadmap themes")).toBeInTheDocument();
  });

  it("does not save a blank title", async () => {
    renderBoard();
    const card = screen.getByTestId("card-card-1");
    await userEvent.click(within(card).getByRole("button", { name: /^edit/i }));
    const titleInput = within(card).getByLabelText("Card title");
    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, "   ");
    await userEvent.click(within(card).getByRole("button", { name: "Save" }));

    expect(titleInput).toBeInTheDocument();
  });

  it("discards a new card when cancelled", async () => {
    renderBoard();
    const column = getFirstColumn();
    await userEvent.click(within(column).getByRole("button", { name: /add a card/i }));
    await userEvent.type(within(column).getByLabelText("Card title"), "Unwanted");
    await userEvent.click(within(column).getByRole("button", { name: "Cancel" }));

    expect(within(column).queryByText("Unwanted")).not.toBeInTheDocument();
    expect(within(column).getAllByTestId(/^card-/)).toHaveLength(2);

    await userEvent.click(within(column).getByRole("button", { name: /add a card/i }));
    expect(within(column).getByLabelText("Card title")).toHaveValue("");
  });

  it("shows but does not save placeholder text for a card without details", async () => {
    renderBoard();
    const column = getFirstColumn();
    await userEvent.click(within(column).getByRole("button", { name: /add a card/i }));
    await userEvent.type(within(column).getByLabelText("Card title"), "Title only");
    await userEvent.click(within(column).getByRole("button", { name: "Add card" }));

    expect(within(column).getByText("Title only")).toBeInTheDocument();
    expect(within(column).getByText("No details yet.")).toBeInTheDocument();
    const [board] = savedBoards();
    expect(board.cards[board.columns[0].cardIds[2]].details).toBe("");
  });
});

describe("saving", () => {
  it("does not save until something changes", () => {
    renderBoard();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("saves a renamed column once, when it loses focus", async () => {
    renderBoard();
    const input = within(getFirstColumn()).getByLabelText(/^Column title/);
    await userEvent.type(input, " items");
    expect(fetchMock).not.toHaveBeenCalled();

    await userEvent.tab();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/board");
    expect(fetchMock.mock.calls[0][1].method).toBe("PUT");
    expect(savedBoards()[0].columns[0].title).toBe("Backlog items");
  });

  it("saves a renamed column once when Enter is pressed", async () => {
    renderBoard();
    const input = within(getFirstColumn()).getByLabelText(/^Column title/);
    await userEvent.type(input, " items{Enter}");

    expect(input).not.toHaveFocus();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(savedBoards()[0].columns[0].title).toBe("Backlog items");
  });

  it("does not save a column title that did not change", async () => {
    renderBoard();
    await userEvent.click(within(getFirstColumn()).getByLabelText(/^Column title/));
    await userEvent.tab();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("restores a column title that is left blank", async () => {
    renderBoard();
    const input = within(getFirstColumn()).getByLabelText(/^Column title/);
    await userEvent.clear(input);
    await userEvent.type(input, "  {Enter}");
    expect(input).toHaveValue("Backlog");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("saves an added card", async () => {
    renderBoard();
    const column = getFirstColumn();
    await userEvent.click(within(column).getByRole("button", { name: /add a card/i }));
    await userEvent.type(within(column).getByLabelText("Card title"), "New card");
    await userEvent.click(within(column).getByRole("button", { name: "Add card" }));

    const [board] = savedBoards();
    const newId = board.columns[0].cardIds[2];
    expect(board.cards[newId].title).toBe("New card");
  });

  it("saves an edited card", async () => {
    renderBoard();
    const card = screen.getByTestId("card-card-1");
    await userEvent.click(within(card).getByRole("button", { name: /^edit/i }));
    await userEvent.type(within(card).getByLabelText("Card title"), " v2");
    await userEvent.click(within(card).getByRole("button", { name: "Save" }));

    expect(savedBoards()[0].cards["card-1"].title).toBe("Align roadmap themes v2");
  });

  it("saves a deleted card", async () => {
    renderBoard();
    await deleteCard("Align roadmap themes");

    const [board] = savedBoards();
    expect(board.cards["card-1"]).toBeUndefined();
    expect(board.columns[0].cardIds).toEqual(["card-2"]);
  });

  it("waits for one save to finish before starting the next", async () => {
    const pending = Promise.withResolvers<Response>();
    fetchMock.mockReturnValueOnce(pending.promise);
    renderBoard();
    await deleteCard("Align roadmap themes");
    await deleteCard("Gather customer signals");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    pending.resolve(new Response(null, { status: 204 }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(savedBoards()[1].columns[0].cardIds).toEqual([]);
  });

  it("finishes saving before logging out", async () => {
    const pending = Promise.withResolvers<Response>();
    fetchMock.mockReturnValueOnce(pending.promise);
    renderBoard();
    await deleteCard("Align roadmap themes");
    await userEvent.click(screen.getByRole("button", { name: "Log out" }));
    expect(onLogout).not.toHaveBeenCalled();

    pending.resolve(new Response(null, { status: 204 }));
    await waitFor(() => expect(onLogout).toHaveBeenCalled());
  });

  it("saves failed changes before logging out", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    renderBoard();
    await deleteCard("Align roadmap themes");
    await userEvent.click(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => expect(onLogout).toHaveBeenCalled());
    expect(savedBoards()).toHaveLength(2);
    expect(savedBoards()[1]).toEqual(savedBoards()[0]);
  });

  it("does not log out while changes cannot be saved", async () => {
    fetchMock.mockImplementation(async () => new Response(null, { status: 500 }));
    renderBoard();
    await deleteCard("Align roadmap themes");
    await userEvent.click(screen.getByRole("button", { name: "Log out" }));

    expect(await screen.findByText(/^Unable to log out/)).toBeInTheDocument();
    expect(screen.getByText(/^Your latest changes are not saved/)).toBeInTheDocument();
    expect(onLogout).not.toHaveBeenCalled();
    expect(getFirstColumn().parentElement).not.toHaveAttribute("inert");
  });

  it.each([
    ["the server fails", async () => new Response(null, { status: 500 })],
    ["the network fails", async () => Promise.reject(new TypeError("offline"))],
  ])("shows an error when %s, and can retry", async (_name, respond) => {
    fetchMock.mockImplementationOnce(respond);
    renderBoard();
    await deleteCard("Align roadmap themes");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your latest changes are not saved."
    );
    expect(screen.queryByTestId("card-card-1")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() =>
      expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    );
    expect(savedBoards()[1]).toEqual(savedBoards()[0]);
  });

  it("reports an expired session", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }));
    renderBoard();
    await deleteCard("Align roadmap themes");
    await waitFor(() => expect(onSessionExpired).toHaveBeenCalled());
  });
});

describe("chat", () => {
  const changedBoard: BoardData = {
    ...testBoard,
    cards: {
      ...testBoard.cards,
      "card-1": { id: "card-1", title: "Changed by AI", details: "" },
    },
  };

  const sendMessage = (message: string) =>
    userEvent.type(screen.getByLabelText("Message"), `${message}{Enter}`);

  const board = () => getFirstColumn().parentElement;

  it("shows the reply and updates the board", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ reply: "Renamed it.", board: changedBoard })
    );
    renderBoard();
    await sendMessage("Rename the first card");

    expect(await screen.findByText("Renamed it.")).toBeInTheDocument();
    expect(screen.getByText("Rename the first card")).toBeInTheDocument();
    expect(screen.getByText("Changed by AI")).toBeInTheDocument();
    expect(screen.getByLabelText("Message")).toHaveValue("");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/chat");
    expect(JSON.parse(options.body)).toEqual({
      message: "Rename the first card",
      history: [],
    });
  });

  it("updates an open edit form when the AI changes its card", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ reply: "Renamed it.", board: changedBoard })
    );
    renderBoard();
    for (const id of ["card-1", "card-2"]) {
      const card = within(screen.getByTestId(`card-${id}`));
      await userEvent.click(card.getByRole("button", { name: /^edit/i }));
      await userEvent.type(card.getByLabelText("Card title"), " draft");
    }
    await sendMessage("Rename the first card");
    await screen.findByText("Renamed it.");

    const title = (id: string) =>
      within(screen.getByTestId(`card-${id}`)).getByLabelText("Card title");
    expect(title("card-1")).toHaveValue("Changed by AI");
    expect(title("card-2")).toHaveValue("Gather customer signals draft");
  });

  it("sends the conversation with the next message", async () => {
    fetchMock.mockImplementation(async () =>
      Response.json({ reply: "Hello.", board: testBoard })
    );
    renderBoard();
    await sendMessage("Hi");
    await screen.findByText("Hello.");
    await sendMessage("Again");

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      message: "Again",
      history: [
        { role: "user", content: "Hi" },
        { role: "assistant", content: "Hello." },
      ],
    });
  });

  it("locks the board and the chat until the AI replies", async () => {
    const pending = Promise.withResolvers<Response>();
    fetchMock.mockReturnValueOnce(pending.promise);
    renderBoard();
    await sendMessage("Hi");

    expect(screen.getByText(/^Thinking/)).toBeInTheDocument();
    expect(board()).toHaveAttribute("inert");
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    await sendMessage("Second");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    pending.resolve(Response.json({ reply: "Hello.", board: testBoard }));
    expect(await screen.findByText("Hello.")).toBeInTheDocument();
    expect(board()).not.toHaveAttribute("inert");
    expect(screen.queryByText(/^Thinking/)).not.toBeInTheDocument();
  });

  it("does not send a blank message", async () => {
    renderBoard();
    await sendMessage("   ");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["the AI fails", async () => new Response(null, { status: 502 })],
    ["the network fails", async () => Promise.reject(new TypeError("offline"))],
  ])("keeps the message and the board when %s", async (_name, respond) => {
    fetchMock.mockImplementationOnce(respond);
    renderBoard();
    await sendMessage("Hi");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The AI could not complete the request."
    );
    expect(screen.getByLabelText("Message")).toHaveValue("Hi");
    expect(screen.getByText("Align roadmap themes")).toBeInTheDocument();
    expect(board()).not.toHaveAttribute("inert");

    // The failed message is not part of the conversation.
    fetchMock.mockResolvedValueOnce(
      Response.json({ reply: "Hello.", board: testBoard })
    );
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Hello.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).history).toEqual([]);
  });

  it("waits for the board to be saved before sending", async () => {
    const pending = Promise.withResolvers<Response>();
    fetchMock.mockReturnValueOnce(pending.promise);
    renderBoard();
    await deleteCard("Align roadmap themes");
    await sendMessage("Hi");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    pending.resolve(new Response(null, { status: 204 }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock.mock.calls[1][0]).toBe("/api/chat");
  });

  it("does not send while changes are unsaved", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    renderBoard();
    await deleteCard("Align roadmap themes");
    await sendMessage("Hi");

    expect(await screen.findByText(/^Save your changes to the board/)).toBeInTheDocument();
    expect(screen.queryByText(/^The AI could not/)).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("card-card-1")).not.toBeInTheDocument();
  });

  it("reports an expired session", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }));
    renderBoard();
    await sendMessage("Hi");
    await waitFor(() => expect(onSessionExpired).toHaveBeenCalled());
  });
});
