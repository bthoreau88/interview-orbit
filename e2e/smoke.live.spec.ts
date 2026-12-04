import { expect, test } from "@playwright/test";

/** BTHOR-15 smoke test on the public URL: open, practice, record, results with MEASURED values, deep link refresh. */
test("live site: open, choose a question, record, see MEASURED results", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your next interview starts here.");
  await page.getByRole("link", { name: /Start practice/ }).first().click();
  await expect(page).toHaveURL(/\/practice$/);
  await page.getByRole("link", { name: "Answer this" }).first().click();
  await page.getByRole("button", { name: "Start recording" }).click();
  await expect(page.getByText("Recording - microphone on")).toBeVisible();
  await page.waitForTimeout(3000);
  await page.getByRole("button", { name: "Stop recording" }).click();
  await page.getByRole("button", { name: "Use this answer" }).click();
  await page.getByRole("radio", { name: /Type what you said/ }).check();
  await page.getByLabel("Your answer, as you said it").fill("Um, I planned the sprint and, uh, shipped it on time.");
  await expect(page.locator(".metric dt [data-kind='measured']")).toHaveCount(4);
  await expect(page.getByTestId("metric-fillers")).toContainText("2");
});

test("live site: refreshing a deep link still loads the app", async ({ page }) => {
  await page.goto("./practice");
  await expect(page.getByRole("heading", { name: "Choose a question" })).toBeVisible();
});
