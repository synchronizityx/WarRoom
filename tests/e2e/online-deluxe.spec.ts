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
  await page.locator("#coldOpen, .wordmark, .play-online, .hud").first().waitFor({ timeout: 10000 });
  const open = page.locator("#coldOpen");
  if (await open.count()) await open.click();
  await expect(page.locator("#coldOpen")).toHaveCount(0);
}

async function lockDeal(page: Page) {
  const crisis = page.locator(".crisiscard [data-choice]:visible").first();
  if (await crisis.count()) await crisis.click();
  const dock = page.locator("#phoneDock");
  if (await dock.isVisible().catch(() => false)) {
    await dock.getByRole("button", { name: "ACTIONS" }).click();
    await dock.getByRole("button", { name: "DEAL", exact: true }).click();
    await dock.getByRole("button", { name: "MAKE DEAL" }).click();
    await dock.getByRole("button", { name: "PASS TURN" }).click();
    return;
  }
  await page.locator(".deck .command").getByRole("button", { name: "DEAL", exact: true }).click();
  await page.locator(".deck .command").getByRole("button", { name: "MAKE DEAL" }).click();
  await page.getByRole("button", { name: "PASS TURN" }).click();
}

test("online deluxe gate: live turns, lock reload, solo autosave, globe", async ({ browser, page }) => {
  test.setTimeout(60000);
  const errors = await watchErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await enterRoom(page);
  await expect(page.locator(".globe-map")).toBeVisible();
  const globe = await page.locator(".globe-map").boundingBox();
  expect(globe).toBeTruthy();
  expect(globe!.x).toBeGreaterThanOrEqual(-1);
  expect(globe!.y + globe!.height).toBeLessThanOrEqual(844);
  await expect(page.getByRole("button", { name: /^PLAY ONLINE/ })).toBeVisible();
  expect(errors).toEqual([]);

  const room = `D${Date.now().toString(36).slice(-4).toUpperCase()}`;
  const p1 = await browser.newContext();
  const p2 = await browser.newContext();
  const a = await p1.newPage();
  const b = await p2.newPage();
  const errA = await watchErrors(a);
  const errB = await watchErrors(b);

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

  await lockDeal(a);
  await lockDeal(b);
  await expect(a.getByText("BREAKING NEWS")).toBeVisible({ timeout: 8000 });
  await expect(b.getByText("BREAKING NEWS")).toBeVisible({ timeout: 8000 });
  await a.getByRole("button", { name: "NEXT TURN" }).click();
  await b.getByRole("button", { name: "NEXT TURN" }).click();
  await expect(a.getByText("YOUR TURN").first()).toBeVisible();
  await expect(b.getByText("YOUR TURN").first()).toBeVisible();

  await b.reload();
  await expect(b.getByText(/YOU ARE People/i)).toBeVisible();
  const token = await b.evaluate(() => JSON.parse(localStorage.getItem("warroom") || "{}").token);
  const dup = await b.evaluate(async ({ room, token }) => {
    const body = { orders: [{ type: "grain", target: "usa", label: "TRADE" }], clientActionId: "dup-lock-1", expectedTurn: 2, token };
    const headers = { "content-type": "application/json", "x-warroom-token": token };
    const first = await fetch(`/api/rooms/${room}/orders`, { method: "POST", headers, body: JSON.stringify(body) });
    const second = await fetch(`/api/rooms/${room}/orders`, { method: "POST", headers, body: JSON.stringify(body) });
    return { first: first.status, second: second.status, a: await first.json(), b: await second.json() };
  }, { room, token });
  expect(dup.first).toBe(200);
  expect(dup.second).toBe(200);
  expect(dup.b.turn).toBe(dup.a.turn);

  await lockDeal(a);
  await expect(a.getByText("BREAKING NEWS")).toBeVisible({ timeout: 8000 });
  await b.reload();
  await expect(b.getByText(/BREAKING NEWS|YOU ARE People/i)).toBeVisible();

  const solo = await browser.newContext();
  const s = await solo.newPage();
  await s.goto("/");
  await enterRoom(s);
  await s.getByRole("button", { name: /^WWIII/ }).click();
  await s.getByRole("button", { name: "Choose Country" }).click();
  await s.locator(".country[data-p='usa']").click();
  await s.getByRole("button", { name: "PLAY" }).click();
  await expect(s.getByText(/YOU ARE United States/i)).toBeVisible();
  await lockDeal(s);
  const skip = s.locator("#skipAi");
  try { await skip.waitFor({ state: "visible", timeout: 4000 }); await skip.click(); } catch { /* already resolved */ }
  const news = s.getByText("BREAKING NEWS");
  try { await news.waitFor({ state: "visible", timeout: 8000 }); await s.getByRole("button", { name: "NEXT TURN" }).click(); } catch { /* clash path */ }
  await s.getByRole("button", { name: "Leave", exact: true }).click();
  await s.reload();
  await enterRoom(s);
  await expect(s.getByRole("button", { name: "CONTINUE" })).toBeVisible();
  const saved = await s.evaluate(() => JSON.parse(localStorage.getItem("warroom-saves") || "{}"));
  expect(saved.slots?.wwiii?.saveVersion).toBeGreaterThan(0);

  await a.goto("/");
  await enterRoom(a);
  const liveSeat = a.getByText(/YOU ARE United States/i);
  const titleReturn = a.getByRole("button", { name: /WELCOME BACK|CONTINUE|REJOIN LAST ROOM|PLAY ONLINE/ });
  await expect(liveSeat.or(titleReturn)).toBeVisible();

  expect(errA).toEqual([]);
  expect(errB).toEqual([]);
  await p1.close();
  await p2.close();
  await solo.close();
});
