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

async function startSp(page: Page) {
  await page.goto("/");
  await page.locator("#coldOpen, .wordmark, .play-online, .hud, .mode").first().waitFor({ timeout: 10000 });
  const closeReveal = page.locator("[data-wild-close]");
  if (await closeReveal.count()) await closeReveal.click();
  if (await page.getByRole("button", { name: "Leave", exact: true }).count()) {
    await page.getByRole("button", { name: "Leave", exact: true }).click();
  }
  await enterRoom(page);
  await page.getByRole("button", { name: /^WWIII/ }).click();
  await page.getByRole("button", { name: "Choose Country" }).click();
  await page.locator(".country[data-p='usa']").click();
  await page.getByRole("button", { name: "PLAY" }).click();
  await expect(page.getByText(/YOU ARE United States/i)).toBeVisible();
}

async function tokenOf(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem("warroom") || "{}").token as string);
}

async function forceCard(page: Page, cardId: string) {
  const token = await tokenOf(page);
  const code = await page.evaluate(() => JSON.parse(localStorage.getItem("warroom") || "{}").code as string);
  const res = await page.evaluate(async ({ code, token, cardId }) => {
    const r = await fetch(`/api/rooms/${code}/force`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-warroom-token": token },
      body: JSON.stringify({ cardId, token }),
    });
    return { ok: r.ok, body: await r.json() };
  }, { code, token, cardId });
  expect(res.ok).toBe(true);
  await page.reload();
  await expect(page.locator(".hud, .wild-modal, .gameboard").first()).toBeVisible();
}

async function openMarket(page: Page, phone: boolean) {
  if (phone) {
    const dock = page.locator("#phoneDock");
    await dock.getByRole("button", { name: "MARKET" }).click();
    return dock;
  }
  await page.locator("[data-desk='market']").click();
  return page.locator(".market");
}

async function openIntel(page: Page, phone: boolean) {
  if (phone) {
    const dock = page.locator("#phoneDock");
    await dock.getByRole("button", { name: "INTEL" }).click();
    return dock;
  }
  await page.locator("[data-desk='intel']").click();
  return page.locator(".intelbox");
}

async function assertOnScreen(page: Page, locator: ReturnType<Page["locator"]>, height: number) {
  const box = await locator.boundingBox();
  expect(box).toBeTruthy();
  expect(box!.y).toBeGreaterThanOrEqual(-1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(height + 1);
}

test("blackmarket desk: desktop, iPhone, and 2-player wildcard reveal", async ({ browser, page }) => {
  test.setTimeout(60000);

  const desktopErrors = await watchErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await startSp(page);
  await openIntel(page, false);
  await expect(page.locator(".deck .intelbox")).toContainText("DOSSIERS");
  const file = page.locator(".deck [data-dossier]").first();
  await expect(file).toBeVisible();
  await file.click();
  const choice = page.locator(".deck [data-dossier-choice]").first();
  await expect(choice).toBeVisible();
  await choice.click();
  await expect(page.locator(".deck .intelbox")).toBeVisible();

  const goldBefore = await page.evaluate(() => {
    const nations = (window as any).match?.nations;
    return null;
  });
  void goldBefore;
  await openMarket(page, false);
  await expect(page.locator(".deck .market")).toContainText("ARBITRAGE DESK");
  const deskBuy = page.locator(".deck").getByRole("button", { name: "BUY LOW" }).first();
  await expect(deskBuy).toBeVisible();
  const marketBox = await page.locator(".deck .market").boundingBox();
  const buyBox = await deskBuy.boundingBox();
  expect(marketBox).toBeTruthy();
  expect(buyBox).toBeTruthy();
  expect(marketBox!.height).toBeGreaterThan(160);
  expect(buyBox!.y + buyBox!.height).toBeLessThanOrEqual(marketBox!.y + marketBox!.height + 1);
  const token = await tokenOf(page);
  const code = await page.evaluate(() => JSON.parse(localStorage.getItem("warroom") || "{}").code as string);
  const before = await page.evaluate(async ({ code, token }) => {
    const r = await fetch(`/api/rooms/${code}`, { headers: { "x-warroom-token": token } });
    const view = await r.json();
    return view.nations.find((n: any) => n.id === view.you)?.gold as number;
  }, { code, token });
  await page.locator(".deck").getByRole("button", { name: "BUY LOW" }).first().click();
  await page.locator(".deck").getByRole("button", { name: "SELL HIGH" }).first().click();
  await page.locator(".deck").getByRole("button", { name: "SHADOW SHIPMENT" }).first().click();
  const after = await page.evaluate(async ({ code, token }) => {
    const r = await fetch(`/api/rooms/${code}`, { headers: { "x-warroom-token": token } });
    const view = await r.json();
    return {
      gold: view.nations.find((n: any) => n.id === view.you)?.gold as number,
      held: view.market?.held,
    };
  }, { code, token });
  expect(after.gold).not.toBe(before);

  await forceCard(page, "pr-51");
  await expect(page.locator(".wild-modal")).toBeVisible();
  await expect(page.getByRole("button", { name: "YES" })).toBeVisible();
  await expect(page.getByRole("button", { name: "NO" })).toBeVisible();
  await page.getByRole("button", { name: "YES" }).click();
  await expect(page.locator(".wild-modal")).toContainText(/TABLE REVEAL|SEALED|YOUR VOTE|POLICY/i);
  expect(desktopErrors).toEqual([]);

  const phone = await browser.newPage();
  const phoneErrors = await watchErrors(phone);
  await phone.setViewportSize({ width: 390, height: 844 });
  await startSp(phone);
  const crisisPick = phone.locator("#phoneDock .crisiscard [data-choice]").first();
  if (await crisisPick.count()) await crisisPick.click();
  await openMarket(phone, true);
  await expect(phone.locator("#phoneDock .market")).toBeVisible();
  await assertOnScreen(phone, phone.getByRole("button", { name: "BUY LOW" }).first(), 844);
  await assertOnScreen(phone, phone.locator("#phoneDock").getByRole("button", { name: "MARKET" }), 844);
  await assertOnScreen(phone, phone.locator("#phoneDock").getByRole("button", { name: "INTEL" }), 844);
  await assertOnScreen(phone, phone.locator("#phoneDock").getByRole("button", { name: "PASS TURN" }), 844);
  await openIntel(phone, true);
  await expect(phone.locator("#phoneDock .intelbox")).toContainText("DOSSIERS");
  await assertOnScreen(phone, phone.locator("#phoneDock").getByRole("button", { name: "DOSSIERS" }), 844);
  await phone.locator("#phoneDock").getByRole("button", { name: "DOSSIERS" }).click();
  await expect(phone.locator("#phoneDock [data-dossier]").first()).toBeVisible();
  await forceCard(phone, "pr-51");
  await expect(phone.locator(".wild-modal")).toBeVisible();
  await assertOnScreen(phone, phone.getByRole("button", { name: "YES" }), 844);
  await assertOnScreen(phone, phone.getByRole("button", { name: "NO" }), 844);
  expect(phoneErrors).toEqual([]);
  await phone.close();

  const room = `B${Date.now().toString(36).slice(-4).toUpperCase()}`;
  const p1 = await browser.newContext();
  const p2 = await browser.newContext();
  const a = await p1.newPage();
  const b = await p2.newPage();
  const errA = await watchErrors(a);
  const errB = await watchErrors(b);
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

  await forceCard(a, "pr-51");
  await b.reload();
  await expect(a.locator(".wild-modal")).toBeVisible();
  await expect(b.locator(".wild-modal")).toBeVisible();
  await a.getByRole("button", { name: "YES" }).click();
  await expect(a.locator(".wild-modal")).toContainText(/SEALED|WAITING/i);
  await expect(b.locator(".wild-modal")).not.toContainText(/USA: YES|UNITED: YES/i);
  await b.getByRole("button", { name: "NO" }).click();
  await expect(a.locator(".wild-modal")).toContainText(/TABLE REVEAL/i);
  await expect(b.locator(".wild-modal")).toContainText(/TABLE REVEAL/i);
  await expect(a.locator(".wild-who")).toContainText(/YES/);
  await expect(a.locator(".wild-who")).toContainText(/NO/);
  await a.locator("[data-wild-close]").click();
  await b.locator("[data-wild-close]").click();
  expect(errA).toEqual([]);
  expect(errB).toEqual([]);
  await p1.close();
  await p2.close();
});
