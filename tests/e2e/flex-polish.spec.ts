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
  await page.locator("#coldOpen, .wordmark, .play-online, .hud").first().waitFor({ timeout: 10000 });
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

async function pickCrisis(page: Page) {
  const choice = page.locator(".crisiscard [data-choice]:visible, .dock .crisiscard [data-choice]").first();
  if (await choice.count()) await choice.click();
}

async function skipSpectate(page: Page) {
  const skip = page.locator("#skipAi");
  try {
    await skip.waitFor({ state: "visible", timeout: 4000 });
    await skip.click({ timeout: 3000 });
  } catch { /* already resolved */ }
}

async function commandRoot(page: Page) {
  const dock = page.locator("#phoneDock");
  if (await dock.isVisible().catch(() => false)) {
    if (!(await dock.evaluate((el) => el.classList.contains("open")))) {
      await dock.getByRole("button", { name: "ACTIONS" }).click();
    }
    return dock;
  }
  return page.locator(".deck .command");
}

async function assertNoClip(page: Page) {
  const clipped = await page.evaluate(() => {
    const nodes = [...document.querySelectorAll("button, .army-chips, .victory, .chatter, .state-banner, .hud")];
    return nodes.filter((el) => {
      const r = (el as HTMLElement).getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return false;
      return r.right < 0 || r.bottom < 0 || r.left > window.innerWidth + 2 || r.top > window.innerHeight + 2;
    }).map((el) => (el as HTMLElement).className || (el as HTMLElement).id || el.tagName);
  });
  expect(clipped).toEqual([]);
}

test("flex polish: units, forecast clash, ticker, tracks, online turn", async ({ browser, page }) => {
  test.setTimeout(60000);
  const errors = await watchErrors(page);

  await page.setViewportSize({ width: 1280, height: 720 });
  await startSp(page);
  await expect(page.locator("#armyChips")).toBeVisible();
  await expect(page.locator("#armyChips")).toContainText("ARMOR");
  await expect(page.locator("#chatterTicker")).toBeVisible();
  await expect(page.locator("#app #victoryTracks")).toBeVisible();
  await expect(page.locator("#app #victoryTracks")).toContainText("MILITARY");
  await expect(page.locator("#app #victoryTracks")).toContainText("COLLAPSE");
  await expect(page.locator("#stateBanner")).toContainText(/YOUR TURN|CRISIS/);
  await expect(page.getByRole("button", { name: "QUICK REMATCH" })).toBeVisible();
  await page.locator("#mapBox [data-n='can']").first().hover();
  await expect(page.locator("#hoverTip")).toContainText("Canada");
  await expect(page.locator("#hoverTip .leader, #hoverTip svg")).toHaveCount(2);
  await assertNoClip(page);

  await pickCrisis(page);
  const desk = await commandRoot(page);
  await desk.getByRole("button", { name: "BUILD", exact: true }).click();
  await desk.getByRole("button", { name: "BUILD ARMY" }).click();
  await expect(page.locator("#armyChips")).toContainText("+");
  await page.getByRole("button", { name: "PASS TURN" }).click();
  await skipSpectate(page);
  const news = page.getByText("BREAKING NEWS");
  try {
    await news.waitFor({ state: "visible", timeout: 6000 });
    await page.getByRole("button", { name: "NEXT TURN" }).click();
  } catch { /* clash path returns to map */ }
  await expect(page.locator("#armyChips")).toBeVisible();

  await pickCrisis(page);
  const armyBefore = await page.locator("#armyChips").innerText();
  const atk = await commandRoot(page);
  await atk.getByRole("button", { name: "ATTACK" }).click();
  await atk.getByRole("button", { name: "SEND TROOPS" }).click();
  await expect(page.getByText("BATTLE FORECAST")).toBeVisible();
  await expect(page.getByRole("button", { name: /^SMALL/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^MEDIUM/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^ALL-IN/ })).toBeVisible();
  await page.getByRole("button", { name: /^MEDIUM/ }).click();
  await page.getByRole("button", { name: "PASS TURN" }).click();
  await skipSpectate(page);
  const battle = page.locator(".battle");
  await expect(battle).toBeVisible({ timeout: 5000 });
  await expect(battle).toContainText("->");
  await battle.click();
  await expect(battle).toHaveCount(0);
  await expect(page.locator("#armyChips")).toBeVisible();
  const armyAfter = await page.locator("#armyChips").innerText();
  expect(armyAfter).not.toEqual("");
  expect(armyBefore).not.toEqual("");
  expect(errors).toEqual([]);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("#armyChips")).toBeVisible();
  await expect(page.locator("#chatterTicker")).toBeVisible();
  await expect(page.locator("#app #victoryTracks")).toBeVisible();
  await expect(page.locator("#stateBanner")).toBeVisible();
  await expect(page.getByRole("button", { name: "PASS TURN" }).first()).toBeVisible();
  await assertNoClip(page);
  expect(errors).toEqual([]);

  const room = `F${Date.now().toString(36).slice(-4).toUpperCase()}`;
  const p1 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const p2 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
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
  await expect(a.locator("#stateBanner")).toContainText(/YOUR TURN|CRISIS/);
  await pickCrisis(a);
  await pickCrisis(b);
  await a.locator(".deck .command").getByRole("button", { name: "DEAL", exact: true }).click();
  await a.locator(".deck .command").getByRole("button", { name: "MAKE DEAL" }).click();
  await a.getByRole("button", { name: "PASS TURN" }).click();
  await expect(a.locator("#stateBanner")).toContainText(/WAITING FOR OPPONENT|WATCHING OPPONENT TURN/);
  await b.locator(".deck .command").getByRole("button", { name: "DEAL", exact: true }).click();
  await b.locator(".deck .command").getByRole("button", { name: "MAKE DEAL" }).click();
  await b.getByRole("button", { name: "PASS TURN" }).click();
  await expect(a.getByText("BREAKING NEWS")).toBeVisible({ timeout: 8000 });
  await expect(b.getByText("BREAKING NEWS")).toBeVisible({ timeout: 8000 });
  expect(errA).toEqual([]);
  expect(errB).toEqual([]);
  await p1.close();
  await p2.close();
});
