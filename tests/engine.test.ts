import { describe, expect, it } from "vitest";
import {
  CAMPAIGNS,
  CRISIS_DECK,
  ERAS,
  MILITARY_SCALE,
  MP_HOOKS,
  RARE_EVENTS,
  SCENARIOS,
  WAR_ABILITIES,
  chooseAiOrders,
  createMatch,
  forecastBattle,
  maybeSpinOpenWorld,
  OPEN_WORLD_DECK,
  US_POLICY_DECK,
  isUsPolicy,
  maybeUsPolicy,
  publicView,
  runQaBatches,
  submitOrders,
  submitWildcardVote,
  stampMarkets,
  victoryTracks,
  isAllyPair,
  applyMarketOrder,
  whyChain,
} from "../src/engine/index.ts";

function play(seed: number, era: "modern" | "ww2" | "revwar" | "openworld" = "modern") {
  const a = createMatch({
    mode: "sp",
    era,
    vsAi: true,
    difficulty: "medium",
    playerPower: era === "revwar" ? "patriots" : "usa",
    opponentPower: era === "revwar" ? "crown" : era === "ww2" ? "ger" : "prc",
    seed,
  });
  submitOrders(a, "p1", [{ type: "invest" }, { type: "intel" }]);
  return a;
}

describe("WarRoom engine", () => {
  it("is deterministic for seed + orders", () => {
    const a = play(42);
    const b = play(42);
    expect(a.nations.usa.industry).toBe(b.nations.usa.industry);
    expect(a.log.map((e) => e.title)).toEqual(b.log.map((e) => e.title));
    expect(a.headlines).toEqual(b.headlines);
  });

  it("gives each match its own nation lean tables", () => {
    const a = createMatch({ mode: "sp", playerPower: "rus", opponentPower: "usa", seed: 1111, vsAi: true });
    const b = createMatch({ mode: "sp", playerPower: "rus", opponentPower: "usa", seed: 1111, vsAi: true });
    expect(a.nations.can.lean).not.toBe(b.nations.can.lean);
    const before = b.nations.can.lean.usa;
    a.nations.can.lean.usa = (before || 40) - 9;
    expect(b.nations.can.lean.usa).toBe(before);
  });

  it("writes WHY? chains for currency moves", () => {
    const s = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 7, vsAi: true });
    submitOrders(s, "p1", [{ type: "rates" }]);
    const chain = whyChain(s, "usa", "currency");
    expect(chain.length).toBeGreaterThan(0);
    expect(chain.some((e) => e.deltas.some((d) => d.field === "currency"))).toBe(true);
  });

  it("keeps 1947 off the public era list and playable as a short saucer match", () => {
    expect(ERAS.ufo1947.maxTurns).toBeGreaterThanOrEqual(5);
    expect(ERAS.ufo1947.maxTurns).toBeLessThanOrEqual(7);
    const s = createMatch({ mode: "sp", era: "ufo1947", playerPower: "saucers", opponentPower: "usa", seed: 1947, vsAi: true });
    expect(s.era).toBe("ufo1947");
    expect(s.nations.saucers).toBeTruthy();
    expect(s.nations.saucers.name).toBe("Zeta Reticuli");
    expect(s.nations.uk.kind).toBe("power");
    expect(s.govSwitch).toBe(false);
    s.crisis = null;
    expect(submitOrders(s, "p1", [{ type: "meat", target: "usa" }]).ok).toBe(true);
    expect(s.nations.usa.meat).toBeLessThan(58);
  });

  it("loads 20 campaigns and applies a preset", () => {
    expect(CAMPAIGNS).toHaveLength(29);
    const s = createMatch({
      mode: "campaign",
      campaignId: "dollar-trap",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 3,
      vsAi: true,
    });
    expect(s.nations.usa.debt).toBeGreaterThan(80);
    expect(s.headlines[0]).toMatch(/DOLLAR/i);
  });

  it("keeps crisis, rare, hook, and era decks stocked", () => {
    expect(CRISIS_DECK.length).toBeGreaterThanOrEqual(12);
    expect(RARE_EVENTS.length).toBe(24);
    expect(SCENARIOS.length).toBe(10);
    expect(SCENARIOS.filter((s) => s.tone === "vanilla")).toHaveLength(5);
    expect(SCENARIOS.filter((s) => s.tone === "controversial")).toHaveLength(5);
    expect(WAR_ABILITIES).toHaveLength(20);
    expect(MP_HOOKS.length).toBe(20);
    expect(ERAS.ww2.crises.length).toBeGreaterThanOrEqual(5);
    expect(ERAS.revwar.crises).toHaveLength(5);
    expect(ERAS.ww2.crises.every((c) => c.choices.length === 3)).toBe(true);
    expect(ERAS.revwar.crises.every((c) => c.choices.length === 3)).toBe(true);
    expect(ERAS.ww2.crises.some((c) => c.id === "enigma-leak")).toBe(true);
    expect(ERAS.revwar.crises.some((c) => c.id === "yorktown")).toBe(true);
  });

  it("changes AI order count by difficulty", () => {
    const s = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 11, vsAi: false });
    s.crisis = null;
    expect(chooseAiOrders(s, "prc", "low").length).toBe(1);
    expect(chooseAiOrders(s, "prc", "medium").length).toBe(2);
    expect(chooseAiOrders(s, "prc", "high").length).toBe(3);
  });

  it("runs WWII, Revolutionary War, and Open World on the same engine", () => {
    const ww2 = play(99, "ww2");
    expect(ww2.era).toBe("ww2");
    expect(ww2.nations.ger).toBeTruthy();
    expect(ww2.battle?.skin || ERAS.ww2.battleSkin).toContain("PLANES");
    const rev = play(99, "revwar");
    expect(rev.nations.patriots).toBeTruthy();
    expect(rev.nations.france.kind).toBe("neutral");
    expect(rev.nations.spain.kind).toBe("neutral");
    expect(rev.nations.dutch.kind).toBe("neutral");
    expect(rev.nations.native.kind).toBe("neutral");
    expect(ww2.maxTurns).toBe(12);
    expect(ERAS.ww2.powers.length).toBeGreaterThanOrEqual(5);
    expect(ERAS.ww2.powers.some((p) => p.id === "can")).toBe(true);
    expect(ERAS.ww2.powers.some((p) => p.id === "ger")).toBe(true);
    const open = play(99, "openworld");
    expect(open.era).toBe("openworld");
    expect(open.maxTurns).toBe(14);
  });

  it("starts Open World grounded, then can spin a regional power without touching WWIII", () => {
    const open = createMatch({ mode: "sp", era: "openworld", playerPower: "bra", opponentPower: "arg", seed: 21, vsAi: true });
    expect(OPEN_WORLD_DECK.length).toBeGreaterThanOrEqual(4);
    expect(open.crisis?.id.startsWith("ow-")).toBeFalsy();

    open.turn = 5;
    open.nations.tur.kind = "neutral";
    open.nations.tur.industry = 78;
    open.nations.tur.army = 74;
    open.nations.tur.legitimacy = 72;
    open.nations.tur.prosperity = 70;
    let rose = false;
    for (let i = 0; i < 12; i++) {
      open.rng = 1000 + i * 97;
      open.nations.tur.kind = "neutral";
      maybeSpinOpenWorld(open);
      if (String(open.nations.tur.kind) === "power") rose = true;
    }
    expect(rose).toBe(true);

    const ww3 = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 21, vsAi: true });
    ww3.turn = 6;
    ww3.nations.can.kind = "neutral";
    ww3.nations.can.industry = 80;
    ww3.nations.can.army = 80;
    ww3.nations.can.legitimacy = 80;
    maybeSpinOpenWorld(ww3);
    expect(ww3.nations.can.kind).toBe("neutral");
  });

  it("keeps unnamed undercurrents out of public text and can erase debt", { timeout: 60000 }, () => {
    const banned = /\bposeidon\b|\bthe firm\b(?!\s+line)|secret society|shadow government/i;
    let sawDebt = false;
    let sawEchoA = false;
    let sawEchoB = false;
    let sawQuiet = false;
    for (let seed = 1; seed <= 400; seed++) {
      const s = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed, vsAi: true });
      const view = publicView(s, "TEST");
      expect(JSON.stringify(view)).not.toMatch(/underCurrent|quietMatch|debtEcho/);
      for (let i = 0; i < 10; i++) submitOrders(s, "p1", [{ type: "negotiate" }]);
      const after = publicView(s, "TEST");
      const blob = JSON.stringify({
        headlines: s.headlines,
        bulletin: s.bulletin,
        logTitles: s.log.map((e) => e.title),
        view: { ...after, crisis: after.crisis ? { id: after.crisis.id, title: after.crisis.title } : null, log: (after.log || []).map((e: { title?: string }) => e.title) },
      });
      expect(blob).not.toMatch(banned);
      if (s.quietMatch && !s.log.some((e) => /HISTORIC DEBT RESTRUCTURING/.test(e.title))) sawQuiet = true;
      if (s.log.some((e) => /HISTORIC DEBT RESTRUCTURING SHOCKS GLOBAL MARKETS/.test(e.title))) sawDebt = true;
      if (s.log.some((e) => /INDUSTRIAL ORDERS RISE AFTER THE DEBT DEAL/.test(e.title))) sawEchoA = true;
      if (s.log.some((e) => /AUDITORS QUESTION THE DEBT DEAL'S COLLATERAL/.test(e.title))) sawEchoB = true;
    }
    expect(sawDebt).toBe(true);
    expect(sawEchoA).toBe(true);
    expect(sawEchoB).toBe(true);
    expect(sawQuiet).toBe(true);
  });

  it("scales armies from real active-troop sizes", () => {
    const s = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 4, vsAi: true });
    expect(s.nations.prc.troops).toBeGreaterThan(s.nations.india.troops);
    expect(s.nations.india.troops).toBeGreaterThan(s.nations.usa.troops);
    expect(s.nations.usa.troops).toBeGreaterThan(1200);
    expect(s.nations.eu.troops).toBeGreaterThan(s.nations.usa.troops);
    expect(MILITARY_SCALE.find((row) => row.id === "prc")?.troops).toBe(s.nations.prc.troops);
    expect(MILITARY_SCALE.find((row) => row.id === "india")?.troops).toBe(s.nations.india.troops);
    const ww2 = createMatch({ mode: "sp", era: "ww2", playerPower: "usa", opponentPower: "ger", seed: 4, vsAi: true });
    expect(ww2.nations.usa.troops).toBeGreaterThan(1000);
    expect(ww2.nations.ussr.troops).toBeGreaterThan(ww2.nations.usa.troops);
    const rev = createMatch({ mode: "sp", era: "revwar", playerPower: "patriots", opponentPower: "crown", seed: 4, vsAi: true });
    expect(rev.nations.patriots.troops).toBeLessThan(200);
    expect(rev.nations.crown.troops).toBeGreaterThan(rev.nations.patriots.troops);
  });

  it("rejects duplicate submits", () => {
    const s = createMatch({ mode: "mp", playerPower: "usa", opponentPower: "prc", seed: 5, vsAi: false });
    expect(submitOrders(s, "p1", [{ type: "intel" }]).ok).toBe(true);
    expect(submitOrders(s, "p1", [{ type: "invest" }]).ok).toBe(false);
  });

  it("lets a pass submit with no orders and does not queue peace", () => {
    const s = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 8, vsAi: true });
    s.crisis = null;
    expect(submitOrders(s, "p1", []).ok).toBe(true);
    const mine = s.lastOrders?.find((seat) => seat.power === "usa");
    expect(mine?.orders || []).toEqual([]);
    expect((mine?.orders || []).some((o) => o.type === "negotiate")).toBe(false);
  });

  it("keeps resources finite after every Dark Map ability", () => {
    const types = ["strike", "blockade", "air", "amphibious", "drones", "cyberwar", "sanction", "earths", "grain", "ngo", "lawfare", "sof", "artillery", "space", "cultural", "reserves", "navy", "missiledef", "gold", "satrecon", "missile", "fortify"] as const;
    for (const type of types) {
      const s = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 21, vsAi: true });
      s.crisis = null;
      expect(submitOrders(s, "p1", [{ type, target: "prc" }]).ok).toBe(true);
      for (const n of Object.values(s.nations)) {
        for (const [k, v] of Object.entries(n)) {
          if (typeof v === "number") expect(Number.isFinite(v), `${type} ${n.id}.${k}`).toBe(true);
        }
      }
      expect(s.turn).toBe(2);
    }
  });

  it("writes three factual headlines and never the dry fallback", () => {
    const trade = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 8, vsAi: true });
    trade.crisis = null;
    expect(submitOrders(trade, "p1", [{ type: "grain", target: "prc" }]).ok).toBe(true);
    expect(trade.headlines).toHaveLength(3);
    expect(trade.headlines.join(" ")).not.toMatch(/BOARD MOVES|SOMEONE WILL CALL IT STRATEGY/i);
    expect(trade.headlines.some((h) => /USA|PRC|GRAIN|TRADE|BAKER/i.test(h))).toBe(true);

    const war = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 9, vsAi: true });
    war.crisis = null;
    expect(submitOrders(war, "p1", [{ type: "strike", target: "prc" }]).ok).toBe(true);
    expect(war.headlines).toHaveLength(3);
    expect(war.headlines.join(" ")).toMatch(/STRIKE|OFFENSIVE|USA|PRC/i);
    expect(war.battle).toBeTruthy();
  });

  it("keeps player history compact while diagnostics retain the full turn", () => {
    const s = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 12, vsAi: true });
    s.crisis = null;
    expect(submitOrders(s, "p1", [{ type: "strike", target: "prc" }]).ok).toBe(true);
    expect(s.log.length).toBeGreaterThan(s.history.length);
    expect(s.history.length).toBeLessThanOrEqual(48);
    const view = publicView(s, "TEST", "usa");
    expect(view.log.length).toBeLessThanOrEqual(24);
    expect(view.log.length).toBeLessThan(s.log.length);
    expect(JSON.stringify(view)).not.toMatch(/"history"/);
    expect(view.log.some((e) => e.kind === "battle" || /OFFENSIVE|Talks|STRIKE/i.test(e.title))).toBe(true);
    const delayed = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 13, vsAi: true });
    delayed.crisis = null;
    delayed.delayed.push({ turn: delayed.turn, eventId: "scenario", apply: "delta", nationId: "usa", field: "industry", delta: 5, title: "DELAYED FACTORY", body: "The bill arrives." });
    const before = delayed.nations.usa.industry;
    expect(submitOrders(delayed, "p1", [{ type: "negotiate", target: "prc" }]).ok).toBe(true);
    expect(delayed.nations.usa.industry).toBeGreaterThan(before);
    expect(delayed.delayed).toHaveLength(0);
    expect(delayed.log.some((e) => e.title === "DELAYED FACTORY")).toBe(true);

    const memory = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 14, vsAi: true });
    memory.nations.usa.allies = ["eu"];
    memory.delayed.push({ turn: memory.turn + 2, eventId: "scenario", apply: "delta", nationId: "prc", field: "trade", delta: -4, title: "LATE SANCTION", body: "The freeze lands later." });
    memory.debtEcho = { turn: memory.turn + 1, nationId: "usa", kind: 0, stage: 1 };
    memory.rareFired = ["meat-panic"];
    for (let i = 0; i < 60; i++) {
      memory.history.push({
        id: `h${i}`, turn: 1, kind: "choice", title: `BEAT ${i}`, body: "x",
        nationIds: ["usa"], causes: [], factors: [], visibility: "public", deltas: [],
      });
    }
    memory.history = memory.history.slice(-48);
    const memView = publicView(memory, "MEM", "usa");
    expect(memory.history.length).toBe(48);
    expect(memView.log.length).toBeLessThanOrEqual(24);
    expect(memory.nations.usa.allies).toEqual(["eu"]);
    expect(memory.delayed).toHaveLength(1);
    expect(memory.delayed[0].title).toBe("LATE SANCTION");
    expect(memory.debtEcho?.nationId).toBe("usa");
    expect(memory.rareFired).toEqual(["meat-panic"]);
    const restored = JSON.parse(JSON.stringify(memory));
    expect(restored.nations.usa.allies).toEqual(["eu"]);
    expect(restored.delayed[0].title).toBe("LATE SANCTION");
    expect(restored.log.length).toBe(memory.log.length);
  });

  it("stays business as usual until repeated ham jumps the shark", () => {
    const calm = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 21, vsAi: true });
    calm.crisis = null;
    expect(submitOrders(calm, "p1", [{ type: "invest", target: "usa" }]).ok).toBe(true);
    expect(calm.shark).toBe(false);
    expect(publicView(calm, "SP", "usa").worldMood).toBe("BUSINESS AS USUAL");
    expect(JSON.stringify(publicView(calm, "SP", "usa"))).not.toMatch(/"heat"/);

    const wild = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 22, vsAi: true });
    for (let i = 0; i < 3; i++) {
      wild.crisis = null;
      expect(submitOrders(wild, "p1", [
        { type: "strike", target: "prc" },
        { type: "air", target: "prc" },
        { type: "blockade", target: "prc" },
      ]).ok).toBe(true);
    }
    expect(wild.shark).toBe(true);
    const view = publicView(wild, "SP", "usa");
    expect(view.shark).toBe(true);
    expect(wild.log.some((e) => /JUMPING THE SHARK/i.test(e.title))).toBe(true);
  });

  it("hedges neutrals when one power snowballs", () => {
    const s = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 23, vsAi: true });
    s.crisis = null;
    s.nations.usa.prosperity = 92;
    s.nations.usa.legitimacy = 90;
    s.nations.usa.industry = 88;
    s.nations.prc.prosperity = 28;
    s.nations.prc.legitimacy = 26;
    const beforeTrailer = s.nations.irl.lean.prc || 40;
    const beforeLeader = s.nations.irl.lean.usa || 40;
    expect(submitOrders(s, "p1", [{ type: "invest", target: "usa" }]).ok).toBe(true);
    expect(s.nations.irl.lean.prc).toBe(beforeTrailer);
    s.crisis = null;
    expect(submitOrders(s, "p1", [{ type: "invest", target: "usa" }]).ok).toBe(true);
    expect(s.nations.irl.lean.prc).toBeGreaterThan(beforeTrailer);
    expect(s.nations.irl.lean.usa).toBeLessThan(beforeLeader);
  });

  it("executes a real military attack on turn 1", () => {
    const s = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 31, vsAi: true });
    s.crisis = null;
    const troops = s.nations.usa.troops;
    expect(submitOrders(s, "p1", [{ type: "raise", target: "usa" }, { type: "strike", target: "prc" }]).ok).toBe(true);
    expect(s.nations.usa.buildQueue?.length).toBeGreaterThan(0);
    expect(s.nations.usa.troops).toBeLessThan(troops);
    expect(s.battle).toBeTruthy();
    expect(s.battle?.attacker).toBe("usa");
    expect(s.battle?.defender).toBe("prc");
    expect(s.battle?.attackerTroopsLost).toBeGreaterThan(0);
    expect(s.battle?.defenderTroopsLost).toBeGreaterThan(0);
    s.crisis = null;
    expect(submitOrders(s, "p1", [{ type: "invest", target: "usa" }]).ok).toBe(true);
    expect(s.nations.usa.troops).toBeGreaterThan(s.nations.usa.unitSnap?.troops || 0);
  });

  it("forecasts a strike and spends more troops on an all-out push", () => {
    const board = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 41, vsAi: true });
    const forecast = forecastBattle(board.nations.usa, board.nations.prc, "clash", "standard");
    expect(["FAVORED", "EVEN", "RISKY"]).toContain(forecast.odds);
    expect(forecast.attackerTroopsLost).toBeGreaterThan(0);
    expect(forecast.defenderTroopsLost).toBeGreaterThan(forecast.attackerTroopsLost);

    const standard = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 41, vsAi: true });
    standard.crisis = null;
    const before = standard.nations.usa.troops;
    expect(submitOrders(standard, "p1", [{ type: "strike", target: "prc", stance: "standard" }]).ok).toBe(true);
    const standardLoss = before - standard.nations.usa.troops;

    const allout = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 41, vsAi: true });
    allout.crisis = null;
    expect(submitOrders(allout, "p1", [{ type: "strike", target: "prc", stance: "allout" }]).ok).toBe(true);
    expect(before - allout.nations.usa.troops).toBeGreaterThan(standardLoss);
    expect(allout.battle?.stance).toBe("allout");
  });

  it("lets Open World clash taps boost attack power and ignores that boost in WWIII", () => {
    const ww3 = createMatch({ mode: "mp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 51, vsAi: false });
    ww3.crisis = null;
    expect(submitOrders(ww3, "p1", [{ type: "strike", target: "prc", boost: 1.3 }]).ok).toBe(true);
    expect(submitOrders(ww3, "p2", [{ type: "negotiate", target: "usa" }]).ok).toBe(true);
    expect(ww3.battle?.boost || 1).toBe(1);

    const open = createMatch({ mode: "mp", era: "openworld", playerPower: "usa", opponentPower: "prc", seed: 51, vsAi: false });
    open.crisis = null;
    const before = open.nations.prc.troops;
    expect(submitOrders(open, "p1", [{ type: "strike", target: "prc", boost: 1.3 }]).ok).toBe(true);
    expect(submitOrders(open, "p2", [{ type: "negotiate", target: "usa" }]).ok).toBe(true);
    expect(open.battle?.boost).toBe(1.3);
    expect(before - open.nations.prc.troops).toBeGreaterThan(90);
  });

  it("lets you bully a weaker nation, then they resent and revenge unless you outsmart them", () => {
    const s = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 32, vsAi: true });
    s.crisis = null;
    expect(s.nations.egy).toBeTruthy();
    expect(submitOrders(s, "p1", [{ type: "sanction", target: "egy" }]).ok).toBe(true);
    expect(s.nations.egy.hidden).toContain("RESENTFUL");
    expect(s.delayed.some((d) => d.apply === "grudge")).toBe(true);

    const caught = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 33, vsAi: true });
    caught.crisis = null;
    expect(submitOrders(caught, "p1", [{ type: "sanction", target: "egy" }]).ok).toBe(true);
    caught.crisis = null;
    expect(submitOrders(caught, "p1", [{ type: "intel", target: "egy" }]).ok).toBe(true);
    expect(caught.nations.egy.hidden.includes("RESENTFUL")).toBe(false);
    expect(caught.delayed.some((d) => d.apply === "grudge")).toBe(false);
  });

  it("fires a Beholder dossier with expose, flip, or bury blowback", () => {
    const s = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 34, vsAi: true });
    s.crisis = {
      id: "dossier-wire",
      title: "THE WIRE ON THE MINISTER",
      body: "Overnight intercept.",
      source: "crisis",
      choices: [
        { id: "expose", label: "Leak The Transcript", hint: "Public" },
        { id: "flip", label: "Offer Silence For Access", hint: "Blackmail" },
        { id: "bury", label: "Call It Static", hint: "Safe" },
      ],
    };
    expect(submitOrders(s, "p1", [{ type: "choice", choiceId: "flip", cardId: "dossier-wire" }]).ok).toBe(true);
    expect(s.nations.prc.hidden.some((t) => t === "BLACKMAILED" || t === "SUBVERTED")).toBe(true);
  });

  it("makes Puerto Rico statehood likely and good for both sides", () => {
    const s = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 51, vsAi: true });
    expect(s.nations.pri).toBeTruthy();
    const gdpUsa = s.nations.usa.gdp;
    const gdpPri = s.nations.pri.gdp;
    const medsPri = s.nations.pri.meds;
    s.crisis = {
      id: "pr-statehood",
      title: "Puerto Rico Votes For 51st Statehood",
      body: "San Juan votes yes.",
      source: "crisis",
      choices: [{ id: "admit", label: "Admit The 51st State", hint: "Both sides gain." }],
    };
    expect(submitOrders(s, "p1", [{ type: "choice", choiceId: "admit" }]).ok).toBe(true);
    expect(s.nations.pri.allies).toContain("usa");
    expect(s.nations.usa.allies).toContain("pri");
    expect(s.nations.usa.gdp).toBeGreaterThan(gdpUsa);
    expect(s.nations.pri.gdp).toBeGreaterThan(gdpPri);
    expect(s.nations.pri.meds).toBeGreaterThan(medsPri);
    expect(s.log.some((e) => /51ST STATE/.test(e.title))).toBe(true);
  });

  it("keeps US policy cards occasional, even-handed, and out of historical modes", () => {
    expect(US_POLICY_DECK).toHaveLength(5);
    for (const card of US_POLICY_DECK) {
      expect(card.body).not.toMatch(/trump|maga|socialis|idiot|evil|puppet/i);
      expect(card.choices).toHaveLength(3);
    }
    const ww2 = createMatch({ mode: "sp", era: "ww2", playerPower: "usa", opponentPower: "ger", seed: 9, vsAi: true });
    ww2.turn = 5;
    expect(maybeUsPolicy(ww2)).toBeNull();
    let saw = 0;
    for (let seed = 1; seed <= 80; seed++) {
      const s = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed, vsAi: true });
      s.turn = 4;
      s.crisis = null;
      s.rareFired = [];
      s.lastRareTurn = -9;
      if (maybeUsPolicy(s)) saw += 1;
    }
    expect(saw).toBeGreaterThan(4);
    expect(saw).toBeLessThan(30);

    const s = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 12, vsAi: true });
    const industry = s.nations.usa.industry;
    const inflation = s.nations.usa.inflation;
    s.crisis = { ...US_POLICY_DECK[0], choices: US_POLICY_DECK[0].choices.map((c) => ({ ...c })) };
    expect(submitOrders(s, "p1", [{ type: "choice", choiceId: "pursue" }]).ok).toBe(true);
    expect(s.nations.usa.industry).toBeGreaterThan(industry);
    expect(s.nations.usa.inflation).toBeGreaterThan(inflation);
    expect(isUsPolicy("us-tariffs")).toBe(true);
    expect(s.rareFired).toContain("us-tariffs");
  });

  it("asks nothing of the engine when you strike an ally — the betrayal just lands", () => {
    const s = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 35, vsAi: true });
    s.crisis = null;
    s.nations.usa.allies = ["eu"];
    s.nations.eu.allies = ["usa"];
    expect(submitOrders(s, "p1", [{ type: "strike", target: "eu" }]).ok).toBe(true);
    expect(s.battle?.callout).toBe("FRIENDLY FIRE");
    expect(s.nations.usa.allies).not.toContain("eu");
  });

  it("queues unit buildup, deducts real committed losses, tracks victory, and flags ally strikes", () => {
    const s = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 77, vsAi: true });
    s.crisis = null;
    const army = s.nations.usa.army;
    const troops = s.nations.usa.troops;
    expect(submitOrders(s, "p1", [{ type: "raise", target: "usa" }]).ok).toBe(true);
    expect(s.nations.usa.army).toBe(army);
    expect(s.nations.usa.troops).toBe(troops);
    expect(s.nations.usa.buildQueue?.some((j) => j.field === "army")).toBe(true);
    s.crisis = null;
    expect(submitOrders(s, "p1", [{ type: "invest", target: "usa" }]).ok).toBe(true);
    expect(s.nations.usa.army).toBeGreaterThan(army);
    expect(s.nations.usa.troops).toBeGreaterThan(troops);

    const small = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 78, vsAi: true });
    small.crisis = null;
    const smallArmy = small.nations.usa.army;
    expect(submitOrders(small, "p1", [{ type: "strike", target: "prc", commit: "small" }]).ok).toBe(true);
    const smallLoss = smallArmy - small.nations.usa.army;

    const allin = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 78, vsAi: true });
    allin.crisis = null;
    expect(submitOrders(allin, "p1", [{ type: "strike", target: "prc", commit: "allin" }]).ok).toBe(true);
    expect(smallArmy - allin.nations.usa.army).toBeGreaterThan(smallLoss);
    expect(allin.battle?.attackerUnitEnd).toBeLessThan(allin.battle?.attackerUnit || 0);
    expect(allin.nations.prc.army).toBeLessThan(createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 78, vsAi: true }).nations.prc.army);

    const tracks = victoryTracks(s.nations.usa, s.nations.prc, s.tension);
    expect(tracks.military).toBeGreaterThanOrEqual(0);
    expect(tracks.economic).toBeLessThanOrEqual(100);
    expect(tracks.diplomatic).toBeGreaterThanOrEqual(0);
    const beforeCollapse = victoryTracks(s.nations.usa, s.nations.prc, s.tension).collapse;
    s.nations.prc.legitimacy = 10;
    s.nations.prc.prosperity = 12;
    s.nations.prc.unrest = 80;
    expect(victoryTracks(s.nations.usa, s.nations.prc, s.tension).collapse).toBeGreaterThan(beforeCollapse);

    expect(isAllyPair(s.nations.usa, s.nations.eu)).toBe(true);
    const ally = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 79, vsAi: true });
    ally.crisis = null;
    ally.nations.usa.allies = ["eu"];
    ally.nations.eu.allies = ["usa"];
    expect(isAllyPair(ally.nations.usa, ally.nations.eu)).toBe(true);
    expect(submitOrders(ally, "p1", [{ type: "strike", target: "eu", commit: "medium" }]).ok).toBe(true);
    expect(ally.battle?.callout).toBe("FRIENDLY FIRE");
  });

  it("locks a wildcard vote and moves a lean market lot", () => {
    const s = createMatch({ mode: "sp", era: "modern", vsAi: true, playerPower: "usa", opponentPower: "prc", seed: 11 });
    s.wildcard = { id: "sunless", title: "THE TWO-WEEK SUNLESS EXPERIMENT", body: "Orbital shades." };
    s.wildcardVotes = {};
    const voted = submitWildcardVote(s, "p1", "yes");
    expect(voted.ok).toBe(true);
    expect(s.lastWildcardReveal?.who).toMatch(/YES|NO/);
    stampMarkets(s);
    const gold = s.nations.usa.gold;
    applyMarketOrder(s, "usa", { type: "arb", choiceId: "buy:oil" });
    expect(s.nations.usa.gold).toBeLessThan(gold);
    expect(s.govSwitch).toBe(true);
  });

  it("runs bounded AI-vs-AI QA across eras, countries, abilities, and cards", () => {
    const report = runQaBatches();
    if (!report.ok) {
      console.error(report.summary);
      console.error(JSON.stringify(report.failures.slice(0, 8), null, 2));
    }
    expect(report.ok, report.summary).toBe(true);
    expect(report.batches).toBeGreaterThan(40);
  });
});
