import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { KanbanBoard } from "@/components/KanbanBoard";

const getFirstColumn = () => screen.getAllByTestId(/column-/i)[0];

describe("KanbanBoard", () => {
  it("renders five columns", () => {
    render(<KanbanBoard onLogout={() => {}} />);
    expect(screen.getAllByTestId(/column-/i)).toHaveLength(5);
  });

  it("renames a column", async () => {
    render(<KanbanBoard onLogout={() => {}} />);
    const column = getFirstColumn();
    const input = within(column).getByLabelText("Column title");
    await userEvent.clear(input);
    await userEvent.type(input, "New Name");
    expect(input).toHaveValue("New Name");
  });

  it("adds and removes a card", async () => {
    render(<KanbanBoard onLogout={() => {}} />);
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
    render(<KanbanBoard onLogout={() => {}} />);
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
    render(<KanbanBoard onLogout={() => {}} />);
    const card = screen.getByTestId("card-card-1");
    await userEvent.click(within(card).getByRole("button", { name: /^edit/i }));
    await userEvent.type(within(card).getByLabelText("Card title"), " changed");
    await userEvent.click(within(card).getByRole("button", { name: "Cancel" }));

    expect(within(card).getByText("Align roadmap themes")).toBeInTheDocument();
  });

  it("does not save a blank title", async () => {
    render(<KanbanBoard onLogout={() => {}} />);
    const card = screen.getByTestId("card-card-1");
    await userEvent.click(within(card).getByRole("button", { name: /^edit/i }));
    const titleInput = within(card).getByLabelText("Card title");
    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, "   ");
    await userEvent.click(within(card).getByRole("button", { name: "Save" }));

    expect(titleInput).toBeInTheDocument();
  });

  it("discards a new card when cancelled", async () => {
    render(<KanbanBoard onLogout={() => {}} />);
    const column = getFirstColumn();
    await userEvent.click(within(column).getByRole("button", { name: /add a card/i }));
    await userEvent.type(within(column).getByLabelText("Card title"), "Unwanted");
    await userEvent.click(within(column).getByRole("button", { name: "Cancel" }));

    expect(within(column).queryByText("Unwanted")).not.toBeInTheDocument();
    expect(within(column).getAllByTestId(/^card-/)).toHaveLength(2);

    await userEvent.click(within(column).getByRole("button", { name: /add a card/i }));
    expect(within(column).getByLabelText("Card title")).toHaveValue("");
  });

  it("adds placeholder text to a card without details", async () => {
    render(<KanbanBoard onLogout={() => {}} />);
    const column = getFirstColumn();
    await userEvent.click(within(column).getByRole("button", { name: /add a card/i }));
    await userEvent.type(within(column).getByLabelText("Card title"), "Title only");
    await userEvent.click(within(column).getByRole("button", { name: "Add card" }));

    expect(within(column).getByText("Title only")).toBeInTheDocument();
    expect(within(column).getByText("No details yet.")).toBeInTheDocument();
  });
});
