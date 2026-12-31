import { expect, test } from "@playwright/test";
import { resetBoard, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await signIn(page);
  await resetBoard(page);
});

test("loads the kanban board", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "Kanban Studio" })).toBeVisible();
  await expect(page.locator('[data-testid^="column-"]')).toHaveCount(5);
});

test("adds a card to a column", async ({ page }) => {
  const firstColumn = page.locator('[data-testid^="column-"]').first();
  await firstColumn.getByRole("button", { name: /add a card/i }).click();
  await firstColumn.getByPlaceholder("Card title").fill("Playwright card");
  await firstColumn.getByPlaceholder("Details").fill("Added via e2e.");
  await firstColumn.getByRole("button", { name: /add card/i }).click();
  await expect(firstColumn.getByText("Playwright card")).toBeVisible();
});

test("moves a card between columns", async ({ page }) => {
  const card = page.getByTestId("card-card-1");
  const targetColumn = page.getByTestId("column-col-review");
  const cardBox = await card.boundingBox();
  const columnBox = await targetColumn.boundingBox();
  if (!cardBox || !columnBox) {
    throw new Error("Unable to resolve drag coordinates.");
  }

  await page.mouse.move(
    cardBox.x + cardBox.width / 2,
    cardBox.y + cardBox.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(
    columnBox.x + columnBox.width / 2,
    columnBox.y + 120,
    { steps: 12 }
  );
  await page.mouse.up();
  await expect(targetColumn.getByTestId("card-card-1")).toBeVisible();
});

test("edits a card", async ({ page }) => {
  const card = page.getByTestId("card-card-1");
  await card.getByRole("button", { name: /^edit/i }).click();
  await card.getByLabel("Card title").fill("Edited title");
  await card.getByLabel("Details").fill("Edited details");
  await card.getByRole("button", { name: "Save" }).click();
  await expect(card.getByText("Edited title")).toBeVisible();
  await expect(card.getByText("Edited details")).toBeVisible();
});

test("deletes a card", async ({ page }) => {
  const card = page.getByTestId("card-card-1");
  await card.getByRole("button", { name: /^delete/i }).click();
  await expect(card).toHaveCount(0);
});

test("renames a column", async ({ page }) => {
  const title = page.getByTestId("column-col-backlog").getByLabel("Column title");
  await title.fill("Ideas");
  await expect(title).toHaveValue("Ideas");
});

test("reorders cards within a column", async ({ page }) => {
  const cards = page
    .getByTestId("column-col-backlog")
    .locator('[data-testid^="card-"]');
  await expect(cards.first()).toHaveAttribute("data-testid", "card-card-1");

  const from = await cards.nth(0).boundingBox();
  const to = await cards.nth(1).boundingBox();
  if (!from || !to) {
    throw new Error("Unable to resolve drag coordinates.");
  }

  await page.mouse.move(from.x + from.width / 2, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();

  await expect(cards.nth(0)).toHaveAttribute("data-testid", "card-card-2");
  await expect(cards.nth(1)).toHaveAttribute("data-testid", "card-card-1");
});

test("drops a card into an empty column wherever the pointer is", async ({ page }) => {
  const card = page.getByTestId("card-card-1");
  const review = page.getByTestId("column-col-review");

  for (const offset of [60, 120, 200, 300]) {
    await resetBoard(page);
    await review.getByRole("button", { name: /^delete/i }).click();
    await expect(review.getByText("Drop a card here")).toBeVisible();

    const from = await card.boundingBox();
    const to = await review.boundingBox();
    if (!from || !to) {
      throw new Error("Unable to resolve drag coordinates.");
    }

    await page.mouse.move(from.x + from.width / 2, from.y + 20);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + offset, { steps: 12 });
    await page.mouse.up();
    await expect(review.getByTestId("card-card-1")).toBeVisible();
  }
});

test("shows what can be edited, dragged and clicked", async ({ page }) => {
  const title = page.getByTestId("column-col-backlog").getByLabel("Column title");
  const card = page.getByTestId("card-card-1");
  const edit = card.getByRole("button", { name: /^edit/i });

  await expect(title).toHaveCSS("cursor", "text");
  await expect(card).toHaveCSS("cursor", "grab");
  await expect(edit).toHaveCSS("cursor", "pointer");

  await edit.click();
  await expect(card).not.toHaveCSS("cursor", "grab");
});
