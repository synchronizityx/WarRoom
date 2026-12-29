import { expect, test, type Page } from "@playwright/test";

async function enterRoom(page: Page) {
  await page.locator("#coldOpen, .wordmark, .mode, .hud").first().waitFor({ timeout: 10000 });
  const open = page.locator("#coldOpen");
  if (await open.count()) await open.click();
  await expect(page.locator("#coldOpen")).toHaveCount(0);
}

test("offline-new dist has no online chrome and no worker calls", async ({ page }) => {
  const requests: string[] = [];
  const errors: string[] = [];
  page.on("request", (req) => requests.push(req.url()));
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.goto("/");
  await enterRoom(page);
  await expect(page.getByRole("button", { name: /^PLAY ONLINE/ })).toHaveCount(0);
  await expect(page.locator(".play-online")).toHaveCount(0);
  await expect(page.locator(".mail-toast")).toHaveCount(0);
  await expect(page.locator(".notes-toggle")).toHaveCount(0);
  await expect(page.getByText("YOU'VE GOT MAIL")).toHaveCount(0);
  await expect(page.locator(".new-build")).toContainText(/NEW BUILD · [0-9a-f]{7}/i);

  await page.getByRole("button", { name: /^WWIII/ }).click();
  await page.getByRole("button", { name: "Choose Country" }).click();
  await page.locator(".country[data-p='usa']").click();
  await page.getByRole("button", { name: "PLAY" }).click();
  await expect(page.getByText(/YOU ARE United States/i)).toBeVisible();
  await expect(page.locator(".mail-toast")).toHaveCount(0);
  await expect(page.locator(".notes-toggle .unread")).toHaveCount(0);

  expect(requests.some((url) => url.includes("workers.dev"))).toBe(false);
  expect(requests.every((url) => url.startsWith("http://127.0.0.1:4179"))).toBe(true);
  expect(errors).toEqual([]);
});
