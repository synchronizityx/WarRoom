import { expect, test, type Page } from "@playwright/test";

async function enterRoom(page: Page) {
  await page.locator("#coldOpen, .wordmark, .play-online, .hud").first().waitFor({ timeout: 10000 });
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

async function dealOnce(page: Page, phone: boolean) {
  if (phone) {
    const dock = page.locator("#phoneDock");
    if (!(await dock.evaluate((el) => el.classList.contains("open")))) {
      await dock.getByRole("button", { name: "ACTIONS" }).click();
    }
    await dock.getByRole("button", { name: "DEAL", exact: true }).click();
    await dock.getByRole("button", { name: "MAKE DEAL" }).click();
    return;
  }
  await page.locator(".deck .command").getByRole("button", { name: "DEAL", exact: true }).click();
  await page.locator(".deck .command").getByRole("button", { name: "MAKE DEAL" }).click();
}

async function worldView(page: Page) {
  const view = await page.locator("#mapBox svg.map").getAttribute("viewBox");
  const [x, y] = String(view || "").split(/\s+/).map(Number);
  expect(Math.abs(x)).toBeLessThan(0.05);
  expect(Math.abs(y)).toBeLessThan(0.05);
}

async function boxesOverlap(page: Page, a: string, b: string) {
  return page.evaluate(([selA, selB]) => {
    const A = document.querySelector(selA)?.getBoundingClientRect();
    const B = document.querySelector(selB)?.getBoundingClientRect();
    if (!A || !B || A.width < 2 || B.width < 2) return false;
    return !(A.right <= B.left || A.left >= B.right || A.bottom <= B.top || A.top >= B.bottom);
  }, [a, b]);
}

async function runColdwire(page: Page, phone: boolean) {
  await startSp(page);
  await pickCrisis(page);
  await expect(page.locator("#stateBanner")).toContainText(/YOUR TURN|ACTIONS LEFT|TAP A NATION|CRISIS/);

  await page.locator("#mapBox [data-n='can']").first().click();
  await expect(page.locator("#mapBox svg.map")).not.toHaveAttribute("viewBox", /^0 0 /);
  await dealOnce(page, phone);
  await expect(page.locator("#stateBanner")).toContainText(/ACTION CONFIRMED|ACTIONS LEFT|TAP A NATION/);
  await page.waitForTimeout(1400);
  await worldView(page);
  await expect(page.locator("#stateBanner")).toContainText("2 ACTIONS LEFT — TAP A NATION");

  await page.locator("#mapBox [data-n='can']").first().click();
  await dealOnce(page, phone);
  await expect(page.locator("#stateBanner")).toContainText(/ACTION CONFIRMED|ACTIONS LEFT|TAP A NATION/);
  await page.waitForTimeout(1400);
  await worldView(page);
  await expect(page.locator("#stateBanner")).toContainText("1 ACTION LEFT — TAP A NATION");

  await page.locator("#mapBox").hover();
  await page.mouse.wheel(0, -80);
  await page.waitForTimeout(350);
  const zoomed = await page.locator("#mapBox svg.map").getAttribute("viewBox");
  expect(zoomed).toBeTruthy();
  await page.mouse.wheel(0, 80);
  await page.waitForTimeout(350);
  await worldView(page);

  await page.evaluate(() => {
    const el = document.createElement("div");
    el.id = "syncPill";
    el.className = "sync-pill";
    el.textContent = "SYNCING...";
    document.body.appendChild(el);
  });
  expect(await boxesOverlap(page, "#syncPill", "#sfxToggle")).toBe(false);
  expect(await boxesOverlap(page, "#syncPill", "#leave")).toBe(false);
  await expect(page.locator("#sfxToggle")).toBeVisible();
  await expect(page.locator("#leave")).toBeVisible();

  if (phone) {
    const dock = page.locator("#phoneDock");
    if (!(await dock.evaluate((el) => el.classList.contains("open")))) {
      await dock.getByRole("button", { name: "ACTIONS" }).click();
    }
  }
  expect(await boxesOverlap(page, "#chatterTicker", phone ? "#phoneDock" : ".deck")).toBe(false);
  expect(await boxesOverlap(page, "#chatterTicker", ".hud")).toBe(false);
}

test("coldwire desktop camera, chrome, ticker", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await runColdwire(page, false);
});

test("coldwire iPhone camera, chrome, ticker", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 390, height: 844 });
  await runColdwire(page, true);
});

test("coldwire online notes and live spectate", async ({ browser }) => {
  test.setTimeout(60000);
  const room = `C${Date.now().toString(36).slice(-4).toUpperCase()}`;
  const p1 = await browser.newContext();
  const p2 = await browser.newContext();
  const a = await p1.newPage();
  const b = await p2.newPage();
  await a.setViewportSize({ width: 1280, height: 720 });
  await b.setViewportSize({ width: 390, height: 844 });

  await a.goto("/");
  await enterRoom(a);
  await a.locator("#screenName").fill("HOUSE 1");
  await a.getByRole("button", { name: /^PLAY ONLINE/ }).click();
  await a.getByRole("button", { name: "Create Room" }).click();
  await a.locator("#roomName").fill(room);
  await a.locator(".country[data-p='usa']").click();
  await a.getByRole("button", { name: "PLAY" }).click();
  await expect(a.locator(".hud").getByText(`ROOM ${room}`)).toBeVisible();

  await b.goto(`/?room=${room}`);
  await expect(b.getByRole("button", { name: "PLAY" })).toBeVisible({ timeout: 15000 });
  await b.locator(".country[data-p='prc']").click();
  await b.getByRole("button", { name: "PLAY" }).click();
  await expect(b.getByText(/YOU ARE People/i)).toBeVisible();

  await a.locator("#notesToggle").click();
  await a.locator("#notesInput").fill("Hold the northern lane.");
  await a.locator("#notesSend").click();
  await expect(b.locator("#notesToggle .unread")).toBeVisible({ timeout: 8000 });

  await pickCrisis(b);
  await b.getByRole("button", { name: "PASS TURN" }).click();
  await expect(b.locator("#stateBanner")).toContainText(/WATCHING OPPONENT TURN|WAITING FOR OPPONENT|WATCHING/, { timeout: 8000 });

  await pickCrisis(a);
  await a.locator("#mapBox [data-n='can']").first().click();
  await dealOnce(a, false);
  await expect(b.getByText(/WATCHING|Opponent|AID|TRADE|CANADA|Moved|CAN/i).first()).toBeVisible({ timeout: 10000 });
  await expect(b.locator("#spectateBanner")).toBeVisible({ timeout: 10000 });
  await expect(b.locator("#mapBox .land.targeted, #mapBox .land.acting, #mapBox .pop").first()).toBeVisible({ timeout: 10000 });

  await p1.close();
  await p2.close();
});
