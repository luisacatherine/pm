import { expect, test, type Page } from "@playwright/test";
import { andSave, expectBoardVisible, resetBoard, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await signIn(page);
  await resetBoard(page);
});

const expectChanges = async (page: Page) => {
  await expectBoardVisible(page);
  const backlog = page.getByTestId("column-col-backlog");
  await expect(backlog.getByLabel("Column title")).toHaveValue("Ideas");
  await expect(backlog.getByText("Added card")).toBeVisible();
  await expect(page.getByTestId("card-card-3").getByText("Edited title")).toBeVisible();
  await expect(page.getByTestId("card-card-6")).toHaveCount(0);
  await expect(
    page.getByTestId("column-col-review").getByTestId("card-card-1")
  ).toBeVisible();
};

test("keeps every kind of change after a refresh and a new sign in", async ({ page }) => {
  const backlog = page.getByTestId("column-col-backlog");

  await andSave(page, async () => {
    await backlog.getByLabel("Column title").fill("Ideas");
    await backlog.getByLabel("Column title").blur();
  });

  await backlog.getByRole("button", { name: "Add a card" }).click();
  await backlog.getByLabel("Card title").fill("Added card");
  await andSave(page, () => backlog.getByRole("button", { name: "Add card" }).click());

  const edited = page.getByTestId("card-card-3");
  await edited.getByRole("button", { name: /^edit/i }).click();
  await edited.getByLabel("Card title").fill("Edited title");
  await andSave(page, () => edited.getByRole("button", { name: "Save" }).click());

  await andSave(page, () =>
    page.getByTestId("card-card-6").getByRole("button", { name: /^delete/i }).click()
  );

  const from = await page.getByTestId("card-card-1").boundingBox();
  const to = await page.getByTestId("column-col-review").boundingBox();
  if (!from || !to) {
    throw new Error("Unable to resolve drag coordinates.");
  }
  await andSave(page, async () => {
    await page.mouse.move(from.x + from.width / 2, from.y + 20);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + 200, { steps: 12 });
    await page.mouse.up();
  });
  await expectChanges(page);

  await page.reload();
  await expectChanges(page);

  await page.getByRole("button", { name: "Log out" }).click();
  await signIn(page);
  await expectChanges(page);
});

test("returns to the login form when the session ends", async ({ page }) => {
  await page.context().clearCookies();
  await page.getByTestId("card-card-1").getByRole("button", { name: /^delete/i }).click();
  await expect(page.getByLabel("Username")).toBeVisible();
});

test("shows an unsaved change and recovers when retried", async ({ page }) => {
  await page.route("**/api/board", (route) => route.abort());
  await page.getByTestId("card-card-1").getByRole("button", { name: /^delete/i }).click();
  await expect(page.getByText("Your latest changes are not saved.")).toBeVisible();

  await page.unroute("**/api/board");
  await andSave(page, () => page.getByRole("button", { name: "Try again" }).click());
  await expect(page.getByText("Your latest changes are not saved.")).toHaveCount(0);

  await page.reload();
  await expectBoardVisible(page);
  await expect(page.getByTestId("card-card-1")).toHaveCount(0);
});

test("keeps a column title saved with Enter", async ({ page }) => {
  const title = page.getByTestId("column-col-backlog").getByLabel("Column title");
  await title.fill("Ideas");
  await andSave(page, () => title.press("Enter"));

  await page.reload();
  await expect(title).toHaveValue("Ideas");
});

test("keeps a card added in another tab when a title is only clicked", async ({ page }) => {
  const otherTab = await page.context().newPage();
  await otherTab.goto("/");
  const review = otherTab.getByTestId("column-col-review");
  await review.getByRole("button", { name: "Add a card" }).click();
  await review.getByLabel("Card title").fill("From another tab");
  await andSave(otherTab, () => review.getByRole("button", { name: "Add card" }).click());

  const title = page.getByTestId("column-col-backlog").getByLabel("Column title");
  await title.click();
  await title.blur();
  // Logging out waits for any save to finish.
  await page.getByRole("button", { name: "Log out" }).click();
  await signIn(page);
  await expect(page.getByText("From another tab")).toBeVisible();
});
