import { expect, test } from "@playwright/test";
import { resetBoard, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await signIn(page);
  await resetBoard(page);
});

test("updates the board from the reply and locks it meanwhile", async ({ page }) => {
  const reply = Promise.withResolvers<void>();
  await page.route("**/api/chat", async (route) => {
    await reply.promise;
    const board = await (await page.request.get("/api/board")).json();
    board.columns[0].cardIds = ["card-2"];
    board.columns[4].cardIds.push("card-1");
    await route.fulfill({ json: { reply: "Moved it to Done.", board } });
  });

  await page.getByLabel("Message").fill("Move the roadmap card to Done");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText(/^Thinking/)).toBeVisible();

  // Clicking a locked board does nothing.
  const box = await page
    .getByTestId("card-card-3")
    .getByRole("button", { name: /^delete/i, includeHidden: true })
    .boundingBox();
  if (!box) {
    throw new Error("Unable to find the button.");
  }
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.getByTestId("card-card-3")).toHaveCount(1);

  reply.resolve();
  await expect(page.getByText("Moved it to Done.")).toBeVisible();
  await expect(
    page.getByTestId("column-col-done").getByTestId("card-card-1")
  ).toBeVisible();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.getByTestId("card-card-3")).toHaveCount(0);
});

test("shows an error when the AI is unavailable", async ({ page }) => {
  await page.route("**/api/chat", (route) => route.fulfill({ status: 502 }));
  await page.getByLabel("Message").fill("Hello");
  await page.getByLabel("Message").press("Enter");

  await expect(page.getByText("The AI could not complete the request.")).toBeVisible();
  await expect(page.getByLabel("Message")).toHaveValue("Hello");
});

for (const width of [390, 820, 1100, 1440]) {
  test(`fits the chat and board in a ${width}px window`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByLabel("Message")).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await page.getByTestId("card-card-8").getByRole("button", { name: /^delete/i }).click();
    await expect(page.getByTestId("card-card-8")).toHaveCount(0);
    await page.screenshot({ path: `test-results/chat-${width}.png`, fullPage: true });
  });
}
