import { expect, test, type Page } from "@playwright/test";

async function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  return errors;
}

async function enterRoom(page: Page) {
  await page.locator("#coldOpen, .wordmark, .play-online, .mode, .hud").first().waitFor({ timeout: 10000 });
  const open = page.locator("#coldOpen");
  if (await open.count()) await open.click();
  await expect(page.locator("#coldOpen")).toHaveCount(0);
}

async function startSp(page: Page) {
  await page.goto("/");
  await enterRoom(page);
  await page.getByRole("button", { name: /^WWIII/ }).click();
  await page.getByRole("button", { name: "Choose Country" }).click();
  await page.locator(".country[data-p='usa']").click();
  await page.getByRole("button", { name: "PLAY" }).click();
  await expect(page.getByText(/YOU ARE United States/i)).toBeVisible();
}

async function pickCrisis(page: Page) {
  if (!(await page.locator(".crisiscard").count())) return;
  const dock = page.locator("#phoneDock");
  if (await dock.count() && await dock.isVisible()) {
    const dockChoice = dock.locator(".crisiscard [data-choice]").first();
    if (!(await dockChoice.count()) || !(await dockChoice.isVisible())) {
      await dock.getByRole("button", { name: "INTEL" }).click();
    }
  }
  const choice = page.locator(".crisiscard [data-choice]:visible").first();
  if (await choice.count()) await choice.click();
}

async function turnLocked(page: Page) {
  return (await page.locator("#skipAi").count()) > 0
    || (await page.getByText("BREAKING NEWS").count()) > 0
    || (await page.getByText("AI POWERS MOVING").count()) > 0;
}

async function ordersFull(page: Page) {
  const slots = (await page.locator(".slots").textContent()) || "";
  return !/Order\s*\d/.test(slots);
}

async function dealOnce(page: Page, phone: boolean) {
  if (await turnLocked(page) || await ordersFull(page)) return;
  if (phone) {
    const dock = page.locator("#phoneDock");
    if (!(await dock.evaluate((el) => el.classList.contains("open")))) {
      await dock.getByRole("button", { name: "ACTIONS" }).click();
    }
    await dock.getByRole("button", { name: "DEAL", exact: true }).click();
    await dock.getByRole("button", { name: "MAKE DEAL" }).click();
    await expect(dock).toHaveClass(/open/);
    return;
  }
  await page.locator(".deck .command").getByRole("button", { name: "DEAL", exact: true }).click();
  await page.locator(".deck .command").getByRole("button", { name: "MAKE DEAL" }).click();
  await expect(page.locator(".deck .command .pad-actions")).toHaveCount(0);
}

async function runFeelCheck(page: Page, phone: boolean) {
  const errors = await watchErrors(page);
  await page.goto("/");
  await enterRoom(page);
  await expect(page.locator(".globe-svg")).toBeVisible();
  const globe = await page.locator(".globe-map").boundingBox();
  expect(globe).toBeTruthy();
  expect(globe!.width).toBeGreaterThan(80);
  if (process.env.VITE_OFFLINE_ONLY === "1") {
    await expect(page.getByRole("button", { name: /^PLAY ONLINE/ })).toHaveCount(0);
  }

  await startSp(page);
  await pickCrisis(page);
  await expect(page.locator("#worldReset")).toBeVisible();
  await page.locator("#mapBox [data-n='can']").first().click();
  await dealOnce(page, phone);
  await expect(page.locator(".pop").first()).toBeVisible();
  await expect(page.locator(".pop").first()).toContainText(/TRADE PACT|\+GDP|TRADE|\+FOOD/i);

  for (let i = 0; i < 3; i++) {
    if (await turnLocked(page) || await ordersFull(page)) break;
    await dealOnce(page, phone);
  }
  await expect(page.locator("#skipAi, button:has-text('NEXT TURN')").first()).toBeVisible({ timeout: 8000 });
  if (await page.locator("#skipAi").count()) await page.locator("#skipAi").click();
  const news = page.getByText("BREAKING NEWS");
  try {
    await news.waitFor({ state: "visible", timeout: 8000 });
    await page.getByRole("button", { name: "NEXT TURN" }).click();
  } catch { /* clash turns return to the map */ }
  await expect(page.getByText("YOUR TURN").first()).toBeVisible({ timeout: 8000 });
  const view = await page.locator("#mapBox svg.map").getAttribute("viewBox");
  expect(view).toMatch(/^0 0 /);
  expect(errors).toEqual([]);
}

test("hotfix smoke desktop 1280x720", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await runFeelCheck(page, false);
});

test("hotfix smoke iPhone 390x844", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 390, height: 844 });
  await runFeelCheck(page, true);
});
