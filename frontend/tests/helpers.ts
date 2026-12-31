import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Page } from "@playwright/test";

const demoBoard = JSON.parse(
  readFileSync(
    path.join(__dirname, "../../backend/app/demo_board.json"),
    "utf-8"
  )
);

export const signIn = async (page: Page, password = "password") => {
  await page.goto("/");
  await page.getByLabel("Username").fill("user");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
};

/** Waits for the login form, because leaving the page sooner cancels the log out. */
export const logOut = async (page: Page) => {
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByLabel("Username")).toBeVisible();
};

/** Restores the demo board. The page must be signed in. */
export const resetBoard = async (page: Page) => {
  await expectBoardVisible(page);
  const response = await page.request.put("/api/board", { data: demoBoard });
  expect(response.status()).toBe(204);
  await page.reload();
  await expectBoardVisible(page);
};

export const expectBoardVisible = (page: Page) =>
  expect(page.locator('[data-testid^="column-"]')).toHaveCount(5);

/** Runs an action and waits for the board save it triggers. */
export const andSave = async (page: Page, action: () => Promise<unknown>) => {
  const saved = page.waitForResponse(
    (response) => response.request().method() === "PUT" && response.ok()
  );
  await action();
  await saved;
};
