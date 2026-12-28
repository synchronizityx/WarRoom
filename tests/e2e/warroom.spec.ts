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
  await page.locator("#coldOpen, .wordmark, .play-online, .hud, .country").first().waitFor({ timeout: 10000 });
  const open = page.locator("#coldOpen");
  if (await open.count()) await open.click();
  await expect(page.locator("#coldOpen")).toHaveCount(0);
}

async function startSp(page: Page) {
  await page.goto("/");
  await page.locator("#coldOpen, .wordmark, .play-online, .hud").first().waitFor({ timeout: 10000 });
  await dismissBlockingOverlays(page);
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
  const choice = page.locator(".crisiscard [data-choice]:visible").first();
  if (await choice.count()) await choice.click();
}

async function skipSpectate(page: Page) {
  const skip = page.locator("#skipAi");
  try {
    await skip.waitFor({ state: "visible", timeout: 5000 });
    await skip.click({ timeout: 4000 });
  } catch { /* spectate skipped or already finished */ }
}

async function confirmStrike(page: Page) {
  await page.locator(".deck .command").getByRole("button", { name: "SEND TROOPS" }).click();
  await expect(page.getByText("BATTLE FORECAST")).toBeVisible();
  await expect(page.locator(".forecast-odds b")).toBeVisible();
  await page.getByRole("button", { name: /^MEDIUM/ }).click();
}

async function waveBattleAway(page: Page) {
  const battle = page.locator(".battle");
  try {
    await expect(battle).toBeVisible({ timeout: 8000 });
    await battle.click();
    await expect(battle).toHaveCount(0);
  } catch {
    await expect(page.getByText(/YOUR TURN|BREAKING NEWS|TURN \d/).first()).toBeVisible();
  }
}

test("title never dumps into a board", async ({ page }) => {
  const errors = await watchErrors(page);
  const res = await page.goto("/");
  expect(res?.ok()).toBeTruthy();
  await expect(page.locator("#coldOpen")).toBeVisible();
  await expect(page.getByText("Everyone came to win the argument.")).toBeVisible();
  await expect(page.getByText("The planet kept score instead.")).toBeVisible();
  await enterRoom(page);
  await expect(page.getByRole("heading", { name: "WarRoom" })).toBeVisible();
  await expect(page.getByText("Bring the friend who disagrees.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^WWIII/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^WWII / })).toBeVisible();
  await expect(page.getByRole("button", { name: /Revolution \(1776\)/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Open World/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /1947/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^PLAY ONLINE/ })).toBeVisible();
  await expect(page.locator(".globe-map")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("WHY?");
  await expect(page.locator("body")).not.toContainText("v0.");
  await expect(page.locator("body")).not.toContainText("build 0.1");
  await expect(page.locator("body")).not.toContainText("DIAGNOSTICS");
  await page.keyboard.press("`");
  await expect(page.locator("body")).not.toContainText("DIAGNOSTICS");
  expect(errors).toEqual([]);
});

test("turn 1 military attack is 1-2 clicks", async ({ page }) => {
  const errors = await watchErrors(page);
  await startSp(page);
  await pickCrisis(page);
  await page.locator(".deck .command").getByRole("button", { name: "ATTACK" }).click();
  await confirmStrike(page);
  await expect(page.locator(".slots")).toContainText("SEND TROOPS");
  await page.getByRole("button", { name: "PASS TURN" }).click();
  await skipSpectate(page);
  await expect(page.locator(".battle")).toBeVisible({ timeout: 8000 });
  await waveBattleAway(page);
  await expect(page.getByText("YOUR TURN").first()).toBeVisible();
  await expect(page.locator("#mapBox")).toBeVisible();
  expect(errors).toEqual([]);
});

test("single player asks country then shows turn guide", async ({ page }) => {
  const errors = await watchErrors(page);
  await startSp(page);
  await expect(page.getByText("YOUR TURN").first()).toBeVisible();
  await page.locator("#mapBox [data-n='can']").first().hover();
  await expect(page.locator("#hoverTip")).toContainText("Canada");
  await pickCrisis(page);
  await page.locator(".deck .command").getByRole("button", { name: "DEAL", exact: true }).click();
  await page.locator(".deck .command").getByRole("button", { name: "MAKE DEAL" }).click();
  await expect(page.locator(".slots")).toContainText("MAKE DEAL");
  await page.getByRole("button", { name: "PASS TURN" }).click();
  await skipSpectate(page);
  await expect(page.getByText("BREAKING NEWS")).toBeVisible();
  await page.getByRole("button", { name: "NEXT TURN" }).click();
  expect(errors).toEqual([]);
});

test("two players create, persist, auto-update, multi-turn", async ({ browser }) => {
  const room = `T${Date.now().toString(36).slice(-4).toUpperCase()}`;
  const p1 = await browser.newContext();
  const p2 = await browser.newContext();
  const a = await p1.newPage();
  const b = await p2.newPage();
  const errA = await watchErrors(a);
  const errB = await watchErrors(b);
  await a.goto("/");
  await enterRoom(a);
  await a.locator("#screenName").fill("Host");
  await a.getByRole("button", { name: /^PLAY ONLINE/ }).click();
  await a.getByRole("button", { name: "Create Room" }).click();
  await a.locator("#roomName").fill(room);
  await a.locator(".country[data-p='usa']").click();
  await a.getByRole("button", { name: "PLAY" }).click();
  await expect(a.locator(".hud").getByText(`ROOM ${room}`)).toBeVisible();

  await b.goto(`/?room=${room}`);
  await b.locator(".country[data-p='prc']").click();
  await b.getByRole("button", { name: "PLAY" }).click();
  await expect(b.getByText(/YOU ARE People/i)).toBeVisible();

  await pickCrisis(a);
  await a.locator(".deck .command").getByRole("button", { name: "DEAL", exact: true }).click();
  await a.locator(".deck .command").getByRole("button", { name: "MAKE DEAL" }).click();
  await a.getByRole("button", { name: "PASS TURN" }).click();
  await expect(a.locator("#wait")).toContainText("Waiting");
  await expect(a.getByText("AI TURN")).toHaveCount(0);
  await expect(a.getByRole("button", { name: "Copy Invite Link" })).toBeVisible();

  await b.reload();
  await expect(b.getByText(/YOU ARE People/i)).toBeVisible();
  await pickCrisis(b);
  await b.locator(".deck .command").getByRole("button", { name: "DEAL", exact: true }).click();
  await b.locator(".deck .command").getByRole("button", { name: "MAKE DEAL" }).click();
  await b.getByRole("button", { name: "PASS TURN" }).click();
  await expect(a.getByText("BREAKING NEWS")).toBeVisible({ timeout: 8000 });
  await expect(b.getByText("BREAKING NEWS")).toBeVisible({ timeout: 8000 });
  await expect(a.locator(".headline")).toHaveCount(3);

  await a.getByRole("button", { name: "NEXT TURN" }).click();
  await b.getByRole("button", { name: "NEXT TURN" }).click();
  await a.reload();
  await expect(a.getByText(/YOU ARE United States/i)).toBeVisible();
  await b.reload();
  await expect(b.getByText(/YOU ARE People/i)).toBeVisible();
  await pickCrisis(a);
  await a.locator(".deck .command").getByRole("button", { name: "DEAL", exact: true }).click();
  await a.locator(".deck .command").getByRole("button", { name: "MAKE DEAL" }).click();
  await a.getByRole("button", { name: "PASS TURN" }).click();
  await pickCrisis(b);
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

test("Cold War loads from the red menu with USA vs USSR", async ({ page }) => {
  const errors = await watchErrors(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await enterRoom(page);
  await expect(page.getByRole("button", { name: /^Cold War/ })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  expect(overflow).toBe(false);
  await page.getByRole("button", { name: /^Cold War/ }).click();
  await page.getByRole("button", { name: "Choose Country" }).click();
  await expect(page.locator(".country[data-p='usa']")).toBeVisible();
  await expect(page.locator(".country[data-p='ussr']")).toBeVisible();
  await page.locator(".country[data-p='usa']").click();
  await page.getByRole("button", { name: "PLAY" }).click();
  await expect(page.getByText(/YOU ARE United States/i)).toBeVisible();
  await expect(page.locator("body")).toHaveClass(/era-coldwar/);
  expect(errors).toEqual([]);
});

test("WWII and 1776 load from the mode picker with period flags", async ({ page }) => {
  const errors = await watchErrors(page);
  await page.goto("/");
  await enterRoom(page);
  await page.getByRole("button", { name: /^WWII / }).click();
  await page.getByRole("button", { name: "Choose Country" }).click();
  await expect(page.locator(".country[data-p='usa']")).toBeVisible();
  await expect(page.locator(".country[data-p='ussr']")).toBeVisible();
  await expect(page.locator(".country[data-p='uk']")).toBeVisible();
  await expect(page.locator(".country[data-p='ger']")).toBeVisible();
  await expect(page.locator(".country[data-p='jpn']")).toBeVisible();
  await page.locator(".country[data-p='usa']").click();
  await page.getByRole("button", { name: "PLAY" }).click();
  await expect(page.getByText("YOU ARE United States")).toBeVisible();
  await page.locator(".deck .command").getByRole("button", { name: "DEAL", exact: true }).click();
  await expect(page.locator(".deck .command").getByRole("button", { name: "LEND LEASE" })).toBeVisible();
  await page.locator(".deck .command").getByRole("button", { name: "ATTACK" }).click();
  await expect(page.locator(".deck .command").getByRole("button", { name: "SEND TROOPS" })).toBeVisible();

  await page.getByRole("button", { name: "Leave", exact: true }).click();
  await enterRoom(page);
  await page.getByRole("button", { name: /Revolution \(1776\)/ }).click();
  await page.getByRole("button", { name: "Choose Country" }).click();
  await expect(page.locator(".country[data-p='patriots']")).toBeVisible();
  await expect(page.locator(".country[data-p='crown']")).toBeVisible();
  await page.locator(".country[data-p='patriots']").click();
  await page.getByRole("button", { name: "PLAY" }).click();
  await expect(page.getByText("YOU ARE Continental Patriots")).toBeVisible();
  await page.locator(".deck .command").getByRole("button", { name: "DEAL", exact: true }).click();
  await expect(page.locator(".deck .command").getByRole("button", { name: "MAKE DEAL" })).toBeVisible();
  await page.locator(".deck .command").getByRole("button", { name: "ATTACK" }).click();
  await expect(page.locator(".deck .command").getByRole("button", { name: "SEND NAVY" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("bad room links bounce back to title", async ({ page }) => {
  await page.goto("/?room=NOPE1");
  await enterRoom(page);
  await expect(page.getByRole("button", { name: /^WWIII/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^PLAY ONLINE/ })).toBeVisible();
});

test("1947 stays hidden until the secret R pad launches it", async ({ page }) => {
  const errors = await watchErrors(page);
  await page.goto("/");
  await enterRoom(page);
  await expect(page.getByRole("button", { name: /1947/ })).toHaveCount(0);
  await page.locator("[data-rgn-r]").click();
  await expect(page.locator("body")).toHaveClass(/ufo-armed/);
  await page.locator("#ufoPad").click();
  await expect(page.getByRole("heading", { name: "1947" })).toBeVisible();
  await expect(page.locator("#ashlineDiag")).toHaveText("ASHLINE");
  expect(errors).toEqual([]);
});

async function assertOnScreen(page: Page, locator: ReturnType<Page["locator"]>, height: number) {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  expect(box).toBeTruthy();
  expect(box!.y).toBeGreaterThanOrEqual(-1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(height + 1);
  expect(box!.x).toBeGreaterThanOrEqual(-1);
}

async function assertBoard(page: Page, mobile: boolean, size = mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 }) {
  const errors = await watchErrors(page);
  await page.setViewportSize(size);
  await startSp(page);
  await expect(page.getByText("YOUR TURN").first()).toBeVisible();
  const tv = page.locator("#tv");
  const box = await tv.boundingBox();
  expect(box).toBeTruthy();
  await expect(page.locator("#mapBox")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("WHY?");
  const scrollY = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  expect(scrollY).toBeLessThanOrEqual(2);
  if (mobile) {
    expect(box!.height).toBeGreaterThan(size.height - 8);
    const dock = page.locator("#phoneDock");
    await expect(dock).toBeVisible();
    await expect(page.getByRole("button", { name: "MUTE" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Leave", exact: true })).toBeVisible();
    await expect(page.locator(".action-pips").first()).toBeVisible();
    await pickCrisis(page);
    if (!(await dock.getByRole("button", { name: "ATTACK" }).isVisible().catch(() => false))) {
      await dock.getByRole("button", { name: "ACTIONS" }).click();
    }
    await assertOnScreen(page, dock.getByRole("button", { name: "ATTACK" }), size.height);
    await assertOnScreen(page, dock.getByRole("button", { name: "BUILD" }), size.height);
    await assertOnScreen(page, dock.getByRole("button", { name: "DEAL", exact: true }), size.height);
    await assertOnScreen(page, dock.getByRole("button", { name: "COVERT" }), size.height);
    await assertOnScreen(page, dock.getByRole("button", { name: "PASS TURN" }), size.height);
    await dock.getByRole("button", { name: "ATTACK" }).click();
    await expect(dock.getByRole("button", { name: "SEND TROOPS" })).toBeVisible();
    const darkCount = await dock.locator(".pad-actions button").count();
    expect(darkCount).toBeGreaterThanOrEqual(3);
    expect(darkCount).toBeLessThanOrEqual(5);
    await dock.getByRole("button", { name: "MARKET" }).click();
    await expect(dock).toBeVisible();
    await dock.getByRole("button", { name: "INTEL" }).click();
    await expect(dock).toBeVisible();
    await dock.getByRole("button", { name: "ACTIONS" }).click();
  } else {
    expect(box!.height).toBeGreaterThan(700);
    await expect(page.locator(".deck .command").getByRole("button", { name: "ATTACK" })).toBeVisible();
    await expect(page.locator(".deck .command").getByRole("button", { name: "BUILD" })).toBeVisible();
    await expect(page.locator(".deck .command").getByRole("button", { name: "DEAL", exact: true })).toBeVisible();
    await expect(page.locator(".deck .command").getByRole("button", { name: "COVERT" })).toBeVisible();
    await expect(page.getByRole("button", { name: "PASS TURN" })).toBeVisible();
    const crisisChoices = page.locator(".crisiscard [data-choice]:visible");
    const crisisCount = await crisisChoices.count();
    for (let i = 0; i < crisisCount; i++) {
      const box = await crisisChoices.nth(i).boundingBox();
      expect(box).toBeTruthy();
      expect(box!.y + box!.height).toBeLessThanOrEqual(720);
    }
    await page.locator(".deck .command").getByRole("button", { name: "ATTACK" }).click();
    const darkCount = await page.locator(".deck .command .pad-actions button").count();
    expect(darkCount).toBeGreaterThanOrEqual(3);
    expect(darkCount).toBeLessThanOrEqual(5);
    const endBox = await page.getByRole("button", { name: "PASS TURN" }).boundingBox();
    expect(endBox!.y + endBox!.height).toBeLessThanOrEqual(720);
  }
  const buttons = page.locator("button:visible");
  const n = await buttons.count();
  for (let i = 0; i < n; i++) {
    const b = await buttons.nth(i).boundingBox();
    if (!b) continue;
    expect(b.height).toBeGreaterThanOrEqual(44);
    expect(b.y + b.height).toBeLessThanOrEqual(size.height + 2);
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
}

test("desktop layout keeps map and command deck on one screen", async ({ page }) => {
  await assertBoard(page, false);
});

test("revenge turn shows strike headlines and a battle cutscene", async ({ page }) => {
  const errors = await watchErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await startSp(page);
  const crisis = page.locator(".crisiscard [data-choice]:visible").first();
  if (await crisis.count()) await crisis.click();
  await page.locator(".deck .command").getByRole("button", { name: "ATTACK" }).click();
  await confirmStrike(page);
  await page.getByRole("button", { name: "PASS TURN" }).click();
  const skip = page.locator("#skipAi");
  void skip.waitFor({ state: "visible", timeout: 8000 }).then(() => skip.click({ timeout: 2000 })).catch(() => { /* spectate already finished */ });
  await expect(page.locator(".battle")).toBeVisible({ timeout: 15000 });
  await expect(page.locator(".battle")).toContainText(/holds the field|CLASH|LINES COLLIDE|SKY GOES LOUD|SEA LANES/i);
  await waveBattleAway(page);
  await expect(page.getByText("YOUR TURN").first()).toBeVisible();
  await expect(page.locator("#mapBox")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("THE BOARD MOVES");
  const ticker = await page.locator(".ticker").innerText();
  expect(ticker).toMatch(/USA|PRC|STRIKE|OFFENSIVE|CLASH|BATTLE|TROOPS/i);
  expect(errors).toEqual([]);
});

test("mobile portrait keeps the map and dock on one iPhone 14 screen", async ({ page }) => {
  await assertBoard(page, true, { width: 390, height: 844 });
});

test("mobile portrait keeps every control reachable on iPhone SE", async ({ page }) => {
  await assertBoard(page, true, { width: 375, height: 667 });
});

test("single-player attract mode starts after idle and any key resets", async ({ page }) => {
  const errors = await watchErrors(page);
  await page.goto("/");
  await enterRoom(page);
  await page.getByRole("button", { name: /^WWIII/ }).click();
  await page.getByRole("button", { name: "Choose Country" }).click();
  await expect(page.getByRole("button", { name: "PLAY" })).toBeVisible();
  await expect(page.getByText("PRESS ANY KEY OR TAP TO PLAY")).toBeVisible({ timeout: 16000 });
  await expect(page.getByText(/YOU ARE United States/i)).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "PLAY" })).toBeVisible();
  await expect(page.getByText("TURN 1")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("first-time multiplayer loop needs no tutorial", async ({ browser }) => {
  const room = `F${Date.now().toString(36).slice(-4).toUpperCase()}`;
  const p1 = await browser.newContext();
  const p2 = await browser.newContext();
  const a = await p1.newPage();
  const b = await p2.newPage();
  const errA = await watchErrors(a);
  const errB = await watchErrors(b);
  await a.setViewportSize({ width: 1280, height: 720 });
  await a.goto("/");
  await enterRoom(a);
  await a.getByRole("button", { name: /^PLAY ONLINE/ }).click();
  await expect(a.getByText("RGN SECURED")).toBeVisible();
  await a.getByRole("button", { name: "Create Room" }).click();
  await a.locator("#roomName").fill(room);
  await a.locator(".country[data-p='usa']").click();
  await a.getByRole("button", { name: "PLAY" }).click();
  await expect(a.getByText(/YOU ARE United States/i)).toBeVisible();
  await b.goto(`/?room=${room}`);
  await b.locator(".country[data-p='prc']").click();
  await b.getByRole("button", { name: "PLAY" }).click();
  await expect(b.getByText(/YOU ARE People/i)).toBeVisible();
  await pickCrisis(a);
  await a.locator(".deck .command").getByRole("button", { name: "DEAL", exact: true }).click();
  await a.locator(".deck .command").getByRole("button", { name: "MAKE DEAL" }).click();
  await a.getByRole("button", { name: "PASS TURN" }).click();
  await expect(a.locator("#wait")).toContainText("Waiting");
  await pickCrisis(b);
  await b.locator(".deck .command").getByRole("button", { name: "DEAL", exact: true }).click();
  await b.locator(".deck .command").getByRole("button", { name: "MAKE DEAL" }).click();
  await b.getByRole("button", { name: "PASS TURN" }).click();
  await expect(a.getByText("BREAKING NEWS")).toBeVisible({ timeout: 8000 });
  await expect(a.locator(".headline")).toHaveCount(3);
  expect(errA).toEqual([]);
  expect(errB).toEqual([]);
  await p1.close();
  await p2.close();
});

async function dismissBlockingOverlays(page: Page) {
  const battle = page.locator(".battle");
  if (await battle.count()) await battle.click({ timeout: 1500 }).catch(() => { /* already gone */ });
  const contagion = page.locator("[data-contagion-dismiss]");
  if (await contagion.count()) await contagion.click({ timeout: 1500 }).catch(() => { /* already gone */ });
  await dismissWildcard(page);
}

async function dismissWildcard(page: Page) {
  const modal = page.locator(".wild-modal");
  try { await modal.waitFor({ state: "visible", timeout: 700 }); } catch { return; }
  const vote = page.locator("[data-wild='no']");
  if (await vote.count()) await vote.click();
  const close = page.locator("[data-wild-close]");
  try {
    await close.waitFor({ state: "visible", timeout: 2500 });
    await page.waitForTimeout(650);
    await close.click();
  } catch { /* vote sealed without a local reveal */ }
  try { await expect(modal).toHaveCount(0, { timeout: 2500 }); } catch { /* reveal can linger until the next poll */ }
}

async function playTurn(page: Page, mobile: boolean) {
  await dismissWildcard(page);
  await pickCrisis(page);
  if (mobile) {
    const dock = page.locator("#phoneDock");
    if (!(await dock.getByRole("button", { name: "DEAL", exact: true }).isVisible().catch(() => false))) {
      await dock.getByRole("button", { name: "ACTIONS" }).click();
    }
    await dock.getByRole("button", { name: "DEAL", exact: true }).click();
    await dock.getByRole("button", { name: "MAKE DEAL" }).click();
    await dock.getByRole("button", { name: "PASS TURN" }).click();
  } else {
    await page.locator(".deck .command").getByRole("button", { name: "DEAL", exact: true }).click();
    await page.locator(".deck .command").getByRole("button", { name: "MAKE DEAL" }).click();
    await page.getByRole("button", { name: "PASS TURN" }).click();
  }
  await skipSpectate(page);
  const battle = page.locator(".battle");
  try {
    await battle.waitFor({ state: "visible", timeout: 2500 });
    await waveBattleAway(page);
  } catch { /* deal turns skip the clash */ }
  const news = page.getByText("BREAKING NEWS");
  try {
    await news.waitFor({ state: "visible", timeout: 8000 });
    await dismissWildcard(page);
    await page.getByRole("button", { name: "NEXT TURN" }).click();
  } catch { /* clash turns return straight to the map */ }
  await dismissWildcard(page);
  await expect(page.getByText("YOUR TURN").first()).toBeVisible({ timeout: 8000 });
}

test("three snackable turns stay on screen on desktop and mobile", async ({ page }) => {
  const errors = await watchErrors(page);
  for (const mobile of [false, true]) {
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 });
    await startSp(page);
    const pass = page.getByRole("button", { name: "PASS TURN" });
    await expect(pass).toBeVisible();
    await expect(page.getByText(/UNDO/)).toHaveCount(0);
    const box = await pass.boundingBox();
    expect(box).toBeTruthy();
    expect(box!.y + box!.height).toBeLessThanOrEqual(mobile ? 844 : 720);
    for (let turn = 1; turn <= 3; turn++) await playTurn(page, mobile);
    await expect(page.locator(".hud").getByText("TURN 4", { exact: true })).toBeVisible();
    const scrollY = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(scrollY).toBeLessThanOrEqual(2);
  }
  expect(errors).toEqual([]);
});

test("last action auto-ends the turn and zooms the map back out", async ({ page }) => {
  const errors = await watchErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await startSp(page);
  await pickCrisis(page);
  await page.locator("#mapBox [data-n='can']").first().click();
  const zoomed = await page.locator("#mapBox svg.map").getAttribute("viewBox");
  expect(zoomed).toBeTruthy();
  expect(zoomed).not.toBe("0 0 1000 500");
  await page.locator(".deck .command").getByRole("button", { name: "DEAL", exact: true }).click();
  await page.locator(".deck .command").getByRole("button", { name: "MAKE DEAL" }).click();
  await expect(page.locator(".action-pips").first()).toContainText(/[0-2]\/3/);
  await page.locator(".deck .command").getByRole("button", { name: "DEAL", exact: true }).click();
  await page.locator(".deck .command").getByRole("button", { name: "SEND AID" }).click();
  if (await page.getByText("YOUR TURN").count()) {
    await page.locator(".deck .command").getByRole("button", { name: "DEAL", exact: true }).click();
    await page.locator(".deck .command").getByRole("button", { name: "OFFER PEACE" }).click();
  }
  await expect(page.locator("#skipAi")).toBeVisible({ timeout: 5000 });
  await skipSpectate(page);
  const news = page.getByText("BREAKING NEWS");
  try {
    await news.waitFor({ state: "visible", timeout: 8000 });
    await page.getByRole("button", { name: "NEXT TURN" }).click();
  } catch { /* battle turns may return to the map */ }
  await expect(page.getByText("YOUR TURN").first()).toBeVisible({ timeout: 8000 });
  const view = await page.locator("#mapBox svg.map").getAttribute("viewBox");
  expect(view).toMatch(/^0 0 /);
  expect(errors).toEqual([]);
});

test("AI powers spectate with a skip control after the player turn", async ({ page }) => {
  const errors = await watchErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await startSp(page);
  await pickCrisis(page);
  await page.locator(".deck .command").getByRole("button", { name: "DEAL", exact: true }).click();
  await page.locator(".deck .command").getByRole("button", { name: "MAKE DEAL" }).click();
  await page.getByRole("button", { name: "PASS TURN" }).click();
  await expect(page.locator("#stateBanner")).toHaveText("AI POWERS MOVING", { timeout: 5000 });
  await expect(page.locator("#spectateBanner")).toBeVisible();
  await expect(page.locator("#skipAi")).toBeVisible();
  await page.locator("#skipAi").click();
  const news = page.getByText("BREAKING NEWS");
  try {
    await news.waitFor({ state: "visible", timeout: 8000 });
  } catch {
    await expect(page.locator(".battle")).toBeVisible({ timeout: 4000 });
  }
  expect(errors).toEqual([]);
});

test("multiplayer never launches attract mode", async ({ page }) => {
  const errors = await watchErrors(page);
  await page.goto("/");
  await enterRoom(page);
  await page.getByRole("button", { name: /^PLAY ONLINE/ }).click();
  await page.getByRole("button", { name: "Create Room" }).click();
  await page.waitForTimeout(11000);
  await expect(page.getByText("PRESS ANY KEY OR TAP TO PLAY")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "PLAY" })).toBeVisible();
  expect(errors).toEqual([]);
});
