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
  const open = page.locator("#coldOpen");
  if (await open.count()) await open.click();
  await expect(page.locator("#coldOpen")).toHaveCount(0);
}

async function startSp(page: Page) {
  await page.goto("/");
  if (await page.getByRole("button", { name: "Leave" }).count()) {
    await page.getByRole("button", { name: "Leave" }).click();
  }
  await enterRoom(page);
  await page.getByRole("button", { name: /^WWIII/ }).click();
  await page.getByRole("button", { name: "Choose Country" }).click();
  await page.getByRole("button", { name: /USA/ }).click();
  await page.getByRole("button", { name: "PLAY" }).click();
  await expect(page.getByText(/YOU ARE United States/i)).toBeVisible();
}

async function pickCrisis(page: Page) {
  const choice = page.locator(".crisiscard [data-choice]:visible").first();
  if (await choice.count()) await choice.click();
}

async function confirmStrike(page: Page) {
  await page.locator(".command").getByRole("button", { name: "SEND TROOPS" }).click();
  await expect(page.getByText("BATTLE FORECAST")).toBeVisible();
  await expect(page.locator(".forecast-odds b")).toBeVisible();
  await page.getByRole("button", { name: /STANDARD STRIKE/ }).click();
}

async function waveBattleAway(page: Page) {
  const battle = page.locator(".battle");
  await expect(battle).toBeVisible({ timeout: 4000 });
  await battle.click();
  await expect(battle).toHaveCount(0);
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
  await page.locator(".command").getByRole("button", { name: "ATTACK" }).click();
  await confirmStrike(page);
  await expect(page.locator(".slots")).toContainText("SEND TROOPS");
  await page.getByRole("button", { name: "PASS TURN" }).click();
  await waveBattleAway(page);
  await expect(page.getByText("YOUR TURN — PICK YOUR MOVES")).toBeVisible();
  await expect(page.locator("#mapBox")).toBeVisible();
  expect(errors).toEqual([]);
});

test("single player asks country then shows turn guide", async ({ page }) => {
  const errors = await watchErrors(page);
  await startSp(page);
  await expect(page.getByText("YOUR TURN — PICK YOUR MOVES")).toBeVisible();
  await page.locator("#mapBox [data-n='can']").first().hover();
  await expect(page.locator("#hoverTip")).toContainText("Canada");
  await pickCrisis(page);
  await page.locator(".command").getByRole("button", { name: "DEAL", exact: true }).click();
  await page.locator(".command").getByRole("button", { name: "MAKE DEAL" }).click();
  await expect(page.locator(".slots")).toContainText("MAKE DEAL");
  await page.getByRole("button", { name: "PASS TURN" }).click();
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
  await a.getByRole("button", { name: /USA/ }).click();
  await a.getByRole("button", { name: "PLAY" }).click();
  await expect(a.locator(".hud").getByText(`ROOM ${room}`)).toBeVisible();

  await b.goto(`/?room=${room}`);
  await b.getByRole("button", { name: /China/ }).click();
  await b.getByRole("button", { name: "PLAY" }).click();
  await expect(b.getByText(/YOU ARE People/i)).toBeVisible();

  await pickCrisis(a);
  await a.locator(".command").getByRole("button", { name: "DEAL", exact: true }).click();
  await a.locator(".command").getByRole("button", { name: "MAKE DEAL" }).click();
  await a.getByRole("button", { name: "PASS TURN" }).click();
  await expect(a.locator("#wait")).toContainText("Waiting");
  await expect(a.getByText("AI TURN")).toHaveCount(0);
  await expect(a.getByRole("button", { name: "Copy Invite Link" })).toBeVisible();

  await b.reload();
  await expect(b.getByText(/YOU ARE People/i)).toBeVisible();
  await pickCrisis(b);
  await b.locator(".command").getByRole("button", { name: "DEAL", exact: true }).click();
  await b.locator(".command").getByRole("button", { name: "MAKE DEAL" }).click();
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
  await a.locator(".command").getByRole("button", { name: "DEAL", exact: true }).click();
  await a.locator(".command").getByRole("button", { name: "MAKE DEAL" }).click();
  await a.getByRole("button", { name: "PASS TURN" }).click();
  await pickCrisis(b);
  await b.locator(".command").getByRole("button", { name: "DEAL", exact: true }).click();
  await b.locator(".command").getByRole("button", { name: "MAKE DEAL" }).click();
  await b.getByRole("button", { name: "PASS TURN" }).click();
  await expect(a.getByText("BREAKING NEWS")).toBeVisible({ timeout: 8000 });
  await expect(b.getByText("BREAKING NEWS")).toBeVisible({ timeout: 8000 });
  expect(errA).toEqual([]);
  expect(errB).toEqual([]);

  await p1.close();
  await p2.close();
});

test("WWII and 1776 load from the mode picker with period flags", async ({ page }) => {
  const errors = await watchErrors(page);
  await page.goto("/");
  await enterRoom(page);
  await page.getByRole("button", { name: /^WWII / }).click();
  await page.getByRole("button", { name: "Choose Country" }).click();
  await expect(page.getByRole("button", { name: /United States/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Soviet Union/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /United Kingdom/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Germany/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Japan/ })).toBeVisible();
  await page.getByRole("button", { name: /United States/ }).click();
  await page.getByRole("button", { name: "PLAY" }).click();
  await expect(page.getByText("YOU ARE United States")).toBeVisible();
  await page.locator(".command").getByRole("button", { name: "DEAL", exact: true }).click();
  await expect(page.locator(".command").getByRole("button", { name: "LEND LEASE" })).toBeVisible();
  await page.locator(".command").getByRole("button", { name: "ATTACK" }).click();
  await expect(page.locator(".command").getByRole("button", { name: "SEND TROOPS" })).toBeVisible();

  await page.getByRole("button", { name: "Leave" }).click();
  await enterRoom(page);
  await page.getByRole("button", { name: /Revolution \(1776\)/ }).click();
  await page.getByRole("button", { name: "Choose Country" }).click();
  await expect(page.getByRole("button", { name: /Continental Patriots/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /British Empire/ })).toBeVisible();
  await page.getByRole("button", { name: /Continental Patriots/ }).click();
  await page.getByRole("button", { name: "PLAY" }).click();
  await expect(page.getByText("YOU ARE Continental Patriots")).toBeVisible();
  await page.locator(".command").getByRole("button", { name: "DEAL", exact: true }).click();
  await expect(page.locator(".command").getByRole("button", { name: "MAKE DEAL" })).toBeVisible();
  await page.locator(".command").getByRole("button", { name: "ATTACK" }).click();
  await expect(page.locator(".command").getByRole("button", { name: "SEND NAVY" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("bad room links bounce back to title", async ({ page }) => {
  await page.goto("/?room=NOPE1");
  await enterRoom(page);
  await expect(page.getByRole("button", { name: /^WWIII/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^PLAY ONLINE/ })).toBeVisible();
});

test("1947 stays hidden until R then the pad, then it flashes", async ({ page }) => {
  await page.goto("/");
  await enterRoom(page);
  await expect(page.getByRole("button", { name: /1947/ })).toHaveCount(0);
  await page.locator("[data-rgn-r]").click();
  await expect(page.locator("body")).toHaveClass(/ufo-armed/);
  await page.locator("#ufoPad").click();
  await expect(page.locator("body")).toHaveClass(/ufo-flash/);
  await expect(page.getByRole("heading", { name: "1947" })).toBeVisible({ timeout: 2000 });
});

async function assertBoard(page: Page, mobile: boolean) {
  const errors = await watchErrors(page);
  await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 });
  await startSp(page);
  await expect(page.getByText("YOUR TURN — PICK YOUR MOVES")).toBeVisible();
  const tv = page.locator("#tv");
  const box = await tv.boundingBox();
  expect(box).toBeTruthy();
  await expect(page.locator("#mapBox")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("WHY?");
  const scrollY = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  expect(scrollY).toBeLessThanOrEqual(2);
  if (mobile) {
    const ratio = box!.width / box!.height;
    expect(ratio).toBeGreaterThan(1.7);
    expect(ratio).toBeLessThan(1.85);
    const pad = page.locator("#pad");
    await expect(pad).toBeVisible();
    await expect(pad.getByRole("button", { name: "ATTACK" })).toBeVisible();
    await expect(pad.getByRole("button", { name: "BUILD" })).toBeVisible();
    await expect(pad.getByRole("button", { name: "DEAL", exact: true })).toBeVisible();
    await expect(pad.getByRole("button", { name: "COVERT" })).toBeVisible();
    await expect(page.locator("#miniWrap")).toBeVisible();
    await expect(pad.locator("#padSlots")).toBeVisible();
    await expect(pad.getByRole("button", { name: "PASS TURN" })).toBeVisible();
    const padCrisis = pad.locator("#padCrisis [data-choice]");
    const padCrisisCount = await padCrisis.count();
    for (let i = 0; i < padCrisisCount; i++) {
      await expect(padCrisis.nth(i)).toBeVisible();
      const box = await padCrisis.nth(i).boundingBox();
      expect(box!.y + box!.height).toBeLessThanOrEqual(844);
    }
    const padBox = await pad.boundingBox();
    expect(padBox!.y).toBeGreaterThanOrEqual(box!.y + box!.height - 2);
    await pad.getByRole("button", { name: "ATTACK" }).click();
    await expect(pad.getByRole("button", { name: "SEND TROOPS" })).toBeVisible();
    const darkCount = await pad.locator("#padActions button").count();
    expect(darkCount).toBeGreaterThanOrEqual(3);
    expect(darkCount).toBeLessThanOrEqual(5);
    const endBox = await pad.locator("#keyEnd").boundingBox();
    expect(endBox!.y + endBox!.height).toBeLessThanOrEqual(844);
  } else {
    expect(box!.height).toBeGreaterThan(700);
    await expect(page.locator(".command").getByRole("button", { name: "ATTACK" })).toBeVisible();
    await expect(page.locator(".command").getByRole("button", { name: "BUILD" })).toBeVisible();
    await expect(page.locator(".command").getByRole("button", { name: "DEAL", exact: true })).toBeVisible();
    await expect(page.locator(".command").getByRole("button", { name: "COVERT" })).toBeVisible();
    await expect(page.getByRole("button", { name: "PASS TURN" })).toBeVisible();
    const crisisChoices = page.locator(".crisiscard [data-choice]:visible");
    const crisisCount = await crisisChoices.count();
    for (let i = 0; i < crisisCount; i++) {
      const box = await crisisChoices.nth(i).boundingBox();
      expect(box).toBeTruthy();
      expect(box!.y + box!.height).toBeLessThanOrEqual(720);
    }
    await page.locator(".command").getByRole("button", { name: "ATTACK" }).click();
    const darkCount = await page.locator(".command .pad-actions button").count();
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
  await page.locator(".command").getByRole("button", { name: "ATTACK" }).click();
  await confirmStrike(page);
  await page.getByRole("button", { name: "PASS TURN" }).click();
  await expect(page.locator(".battle")).toBeVisible({ timeout: 4000 });
  await expect(page.locator(".battle")).toContainText(/holds the field|CLASH|LINES COLLIDE|SKY GOES LOUD|SEA LANES/i);
  await waveBattleAway(page);
  await expect(page.getByText("YOUR TURN — PICK YOUR MOVES")).toBeVisible();
  await expect(page.locator("#mapBox")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("THE BOARD MOVES");
  const ticker = await page.locator(".ticker").innerText();
  expect(ticker).toMatch(/USA|PRC|STRIKE|OFFENSIVE|CLASH|BATTLE|TROOPS/i);
  expect(errors).toEqual([]);
});

test("mobile portrait keeps the 16:9 map above the command pad", async ({ page }) => {
  await assertBoard(page, true);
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

test.skip("first-time multiplayer loop needs no tutorial", async ({ browser }) => {
  // Covered by the shorter two-player persist test.
  const room = `F${Date.now().toString(36).slice(-4).toUpperCase()}`;
  const p1 = await browser.newContext();
  const p2 = await browser.newContext();
  const a = await p1.newPage();
  const b = await p2.newPage();
  const errA = await watchErrors(a);
  const errB = await watchErrors(b);
  await a.setViewportSize({ width: 1280, height: 720 });
  await a.goto("/");
  await a.getByRole("button", { name: /2-PLAYER MULTIPLAYER/ }).click();
  await expect(a.getByText("RGN SECURED")).toBeVisible();
  await a.getByRole("button", { name: "Create Room" }).click();
  await a.locator("#roomName").fill(room);
  await a.getByRole("button", { name: /USA/ }).click();
  await a.getByRole("button", { name: "PLAY" }).click();
  await expect(a.getByText("YOU ARE USA")).toBeVisible();
  await b.goto(`/?room=${room}`);
  await b.getByRole("button", { name: /PRC/ }).click();
  await b.getByRole("button", { name: "PLAY" }).click();
  await expect(b.getByText("YOU ARE PRC")).toBeVisible();
  await a.locator("#mapBox [data-n='prc']").first().click();
  await expect(a.locator("#focusChip")).toContainText("PRC");
  await expect(a.locator(".command").getByRole("button", { name: /TRADE/ })).toBeVisible();
  await a.locator(".command").getByRole("button", { name: /TRADE/ }).click();
  await expect(a.getByRole("button", { name: /TRADE · UNDO/ })).toBeVisible();
  await a.getByRole("button", { name: /TRADE · UNDO/ }).click();
  await expect(a.getByRole("button", { name: "Order 1" })).toBeVisible();
  await pickCrisis(a);
  await a.locator(".command").getByRole("button", { name: /TRADE/ }).click();
  await a.getByRole("button", { name: "PASS TURN" }).click();
  await expect(a.locator("#wait")).toContainText("Waiting");
  await pickCrisis(b);
  await b.locator(".command").getByRole("button", { name: /INVEST/ }).click();
  await b.getByRole("button", { name: "PASS TURN" }).click();
  await expect(a.getByText("BREAKING NEWS")).toBeVisible({ timeout: 8000 });
  await expect(a.locator(".headline")).toHaveCount(3);
  expect(errA).toEqual([]);
  expect(errB).toEqual([]);
  await p1.close();
  await p2.close();
});

async function playTurn(page: Page, mobile: boolean) {
  await pickCrisis(page);
  if (mobile) {
    await page.locator("#pad").getByRole("button", { name: "DEAL", exact: true }).click();
    await page.locator("#pad").getByRole("button", { name: "MAKE DEAL" }).click();
    await page.locator("#pad").getByRole("button", { name: "PASS TURN" }).click();
  } else {
    await page.locator(".command").getByRole("button", { name: "DEAL", exact: true }).click();
    await page.locator(".command").getByRole("button", { name: "MAKE DEAL" }).click();
    await page.getByRole("button", { name: "PASS TURN" }).click();
  }
  const battle = page.locator(".battle");
  try {
    await battle.waitFor({ state: "visible", timeout: 1500 });
    await waveBattleAway(page);
  } catch { /* deal turns skip the clash */ }
  const news = page.getByText("BREAKING NEWS");
  try {
    await news.waitFor({ state: "visible", timeout: 5000 });
    await page.getByRole("button", { name: "NEXT TURN" }).click();
  } catch { /* clash turns return straight to the map */ }
  await expect(page.getByText("YOUR TURN — PICK YOUR MOVES")).toBeVisible({ timeout: 8000 });
}

test("three snackable turns stay on screen on desktop and mobile", async ({ page }) => {
  const errors = await watchErrors(page);
  for (const mobile of [false, true]) {
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 });
    await startSp(page);
    await expect(page.locator("#passTurn")).toBeVisible();
    await expect(page.getByText(/UNDO/)).toHaveCount(0);
    const pass = page.locator("#passTurn");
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
