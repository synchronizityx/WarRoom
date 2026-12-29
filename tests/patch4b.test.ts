import { describe, expect, it } from "vitest";
import {
  allPackEvents,
  createMatch,
  isHeld4BCard,
  pickCrisis,
  pickHeldCrisis,
  pickPackCrisis,
  publicView,
  submitOrders,
} from "../src/engine/index.ts";
import {
  CUBA_CHAIN_IDS,
  MAYHEM_IDS,
  MISSILE_CHAIN_IDS,
  MIRROR_PAIRS,
  TERM_LIMIT_IDS,
  THUMB_PAIRS,
} from "../src/engine/patch4b.ts";
import {
  MUST_REMAIN_MODERN_ANCHORS,
  MUZE_OVERLAP_EXCLUSIONS,
  MUZE_TRACK_CONFIG,
  muzeTrackEvents,
  resolveScenarioTrack,
} from "../src/engine/muzeTrack.ts";
import { migrateMatch } from "../src/engine/resolve.ts";

function tagsOf(event: { tags?: string[] }) {
  return (event.tags || []).map((tag) => tag.toLowerCase());
}

function passTurn(match: ReturnType<typeof createMatch>) {
  const crisis = match.crisis;
  const orders = crisis
    ? [{ type: "choice" as const, cardId: crisis.id, choiceId: crisis.choices[0].id, label: crisis.choices[0].label }]
    : [];
  const result = submitOrders(match, "p1", orders);
  expect(result.ok).toBe(true);
}

function playUntil(match: ReturnType<typeof createMatch>, turns: number) {
  const seen: string[] = [];
  for (let i = 0; i < turns; i++) {
    if (match.crisis?.id) seen.push(match.crisis.id);
    if (match.winner || match.phase === "over") break;
    passTurn(match);
  }
  return seen;
}

describe("Patch 4B held cards", () => {
  it("keeps all 74 held cards loaded and out of the normal random pool", { timeout: 30000 }, () => {
    const held = allPackEvents().filter((event) => isHeld4BCard(event));
    expect(held).toHaveLength(82);
    const heldIds = new Set(held.map((event) => event.id));
    for (const era of ["modern", "openworld", "coldwar"] as const) {
      const match = createMatch({
        mode: "sp",
        era,
        playerPower: "usa",
        opponentPower: era === "coldwar" ? "ussr" : "prc",
        seed: 91,
        vsAi: true,
        trackForce: "standard",
      });
      match.turn = 4;
      for (let i = 0; i < 20; i++) {
        const pick = pickPackCrisis(match);
        if (!pick) break;
        expect(heldIds.has(pick.id)).toBe(false);
        match.turn += 1;
      }
    }
  });
});

describe("Patch 4B Cuba and Missile chains", () => {
  it("never starts Cuba outside 16-18 turn campaigns and plays chapters in order", () => {
    const modern = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 12, vsAi: true, trackForce: "standard" });
    expect((CUBA_CHAIN_IDS as readonly string[]).includes(pickHeldCrisis(modern, 2)?.id || "")).toBe(false);
    const open = createMatch({ mode: "sp", era: "openworld", playerPower: "usa", opponentPower: "prc", seed: 12, vsAi: true });
    expect(open.maxTurns).toBe(14);
    expect((CUBA_CHAIN_IDS as readonly string[]).includes(pickHeldCrisis(open, 2)?.id || "")).toBe(false);

    const camp = createMatch({
      mode: "campaign",
      campaignId: "industrial-divorce",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 44,
      vsAi: true,
    });
    expect(camp.maxTurns).toBe(16);
    const ids = playUntil(camp, 16);
    const chapters = ids.filter((id) => (CUBA_CHAIN_IDS as readonly string[]).includes(id));
    expect(chapters).toEqual([...CUBA_CHAIN_IDS]);
  });

  it("starts the Missile chain only with 9 turns left and skips Thirteen Days of Coffee", () => {
    const early = createMatch({ mode: "sp", era: "coldwar", playerPower: "usa", opponentPower: "ussr", seed: 8, vsAi: true });
    expect(pickHeldCrisis(early, 3)).toBeNull();
    const late = createMatch({ mode: "sp", era: "coldwar", playerPower: "usa", opponentPower: "ussr", seed: 8, vsAi: true });
    late.maxTurns = 12;
    expect(pickHeldCrisis(late, 5)).toBeNull();

    let match = createMatch({ mode: "sp", era: "coldwar", playerPower: "usa", opponentPower: "ussr", seed: 21, vsAi: true });
    let ids = playUntil(match, 12);
    for (let seed = 1; seed <= 80 && !ids.includes("EXT_597"); seed++) {
      match = createMatch({ mode: "sp", era: "coldwar", playerPower: "usa", opponentPower: "ussr", seed, vsAi: true });
      ids = playUntil(match, 12);
    }
    const chapters = ids.filter((id) => (MISSILE_CHAIN_IDS as readonly string[]).includes(id));
    expect(chapters).toEqual([...MISSILE_CHAIN_IDS]);
    expect(ids.includes("EXT_358")).toBe(false);
    expect(match.packSeen).toContain("EXT_358");
  });
});

describe("Patch 4B mirrors and wildcards", () => {
  it("deals both mirror sides on the same turn in 2P online and only one side in solo", () => {
    let online: ReturnType<typeof createMatch> | null = null;
    for (let seed = 1; seed < 400; seed++) {
      const match = createMatch({
        mode: "mp",
        era: "modern",
        playerPower: "usa",
        opponentPower: "prc",
        seed,
        vsAi: false,
        trackForce: "standard",
      });
      const card = pickHeldCrisis(match, 5);
      if (card && MIRROR_PAIRS.some((pair) => pair.sideOne === card.id || pair.sideTwo === card.id)) {
        online = match;
        break;
      }
    }
    expect(online).toBeTruthy();
    const pair = MIRROR_PAIRS.find((row) => row.tag === online!.patch4b?.mirrorTag)!;
    const usa = publicView(online!, "ROOM", "usa").crisis?.id;
    const prc = publicView(online!, "ROOM", "prc").crisis?.id;
    expect(new Set([usa, prc])).toEqual(new Set([pair.sideOne, pair.sideTwo]));

    let soloSides = 0;
    const solo = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 77, vsAi: true, trackForce: "standard" });
    const seen = playUntil(solo, 12);
    const mirrorIds = new Set<string>(MIRROR_PAIRS.flatMap((pair) => [pair.sideOne, pair.sideTwo]));
    const shown = seen.filter((id) => mirrorIds.has(id));
    soloSides = shown.length;
    expect(soloSides).toBeLessThanOrEqual(1);
    const pairsHit = MIRROR_PAIRS.filter((pair) => shown.includes(pair.sideOne) || shown.includes(pair.sideTwo));
    expect(pairsHit.length).toBeLessThanOrEqual(1);
  });

  it("keeps wildcards rare, capped at one event, with forbidden twins after their opener", { timeout: 30000 }, () => {
    let withWild = 0;
    let twinOk = 0;
    let twinSeen = 0;
    const wildIds = new Set([...MAYHEM_IDS, "NS_MIR_01", "NS_MIR_02", "NS_MIR_03", "NS_MIR_04", "NS_MIR_05", "NS_MIR_06", "NS_MIR_07", "NS_MIR_08", "NS_MIR_09", "NS_MIR_10"]);
    for (let seed = 1; seed <= 80; seed++) {
      const match = createMatch({
        mode: "sp",
        era: "openworld",
        playerPower: "usa",
        opponentPower: "prc",
        seed: seed * 13,
        vsAi: true,
      });
      const ids = playUntil(match, 14);
      const hits = ids.filter((id) => wildIds.has(id));
      const openers = hits.filter((id) => /^NS_MIR_0[13579]$/.test(id) || MAYHEM_IDS.includes(id));
      expect(openers.length).toBeLessThanOrEqual(1);
      if (hits.length) withWild += 1;
      for (let i = 0; i < ids.length; i++) {
        if (/^NS_MIR_0[13579]$/.test(ids[i])) {
          twinSeen += 1;
          const even = ids[i].replace(/(\d+)$/, (d) => String(Number(d) + 1).padStart(d.length, "0"));
          if (ids.slice(i + 1).includes(even)) twinOk += 1;
        }
      }
    }
    expect(withWild / 80).toBeLessThan(0.55);
    if (twinSeen) expect(twinOk).toBe(twinSeen);
  });
});

describe("Patch 4B term limits and thumbs", () => {
  it("advances term-limits attempts in order, at most two per match, and stops after attempt 08", { timeout: 30000 }, () => {
    let next = 1;
    const shown: string[] = [];
    for (let game = 0; game < 16 && next <= 8; game++) {
      const match = createMatch({
        mode: "sp",
        era: "openworld",
        playerPower: "usa",
        opponentPower: "prc",
        seed: 100 + game * 9,
        vsAi: true,
        termLimitsNext: next,
      });
      const start = next;
      const ids = playUntil(match, 14);
      let terms = ids.filter((id) => (TERM_LIMIT_IDS as readonly string[]).includes(id));
      if (match.phase === "over" && terms.length) {
        const last = terms[terms.length - 1];
        const attempt = (TERM_LIMIT_IDS as readonly string[]).indexOf(last) + 1;
        if ((match.termLimitsNext || 1) === attempt) terms = terms.slice(0, -1);
      }
      expect(terms.length).toBeLessThanOrEqual(2);
      terms.forEach((id, i) => {
        expect(id).toBe(TERM_LIMIT_IDS[start - 1 + i]);
        shown.push(id);
      });
      next = match.termLimitsNext || next;
      if (match.maxTurns < 11) expect(ids.includes("EXT_826")).toBe(false);
    }
    expect(shown).toEqual([...TERM_LIMIT_IDS].slice(0, shown.length));
    const done = createMatch({
      mode: "sp",
      era: "openworld",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 5,
      vsAi: true,
      termLimitsNext: 9,
    });
    expect(playUntil(done, 14).some((id) => (TERM_LIMIT_IDS as readonly string[]).includes(id))).toBe(false);
    const modern = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 5, vsAi: true, trackForce: "standard", termLimitsNext: 1 });
    expect(playUntil(modern, 12).some((id) => (TERM_LIMIT_IDS as readonly string[]).includes(id))).toBe(false);
    const short = createMatch({ mode: "sp", era: "ww2", playerPower: "usa", opponentPower: "ger", seed: 5, vsAi: true, termLimitsNext: 8 });
    short.maxTurns = 10;
    expect(playUntil(short, 10).includes("EXT_826")).toBe(false);
  });

  it("schedules opposing-thumbs twins 2-3 turns later and never repeats a pair", { timeout: 30000 }, () => {
    let found = 0;
    for (let seed = 1; seed <= 60 && found < 3; seed++) {
      const match = createMatch({
        mode: "sp",
        era: "openworld",
        playerPower: "usa",
        opponentPower: "prc",
        seed: seed * 11,
        vsAi: true,
      });
      const ids: string[] = [];
      for (let i = 0; i < 14; i++) {
        if (match.crisis?.id) ids.push(match.crisis.id);
        if (match.winner || match.phase === "over") break;
        passTurn(match);
      }
      for (const pair of THUMB_PAIRS) {
        const first = ids.findIndex((id) => id === pair.up || id === pair.down);
        if (first < 0) continue;
        const twin = ids[first] === pair.up ? pair.down : pair.up;
        const second = ids.findIndex((id, idx) => idx > first && id === twin);
        expect(second).toBeGreaterThan(first);
        const gap = second - first;
        expect(gap).toBeGreaterThanOrEqual(2);
        expect(gap).toBeLessThanOrEqual(3);
        expect(ids.filter((id) => id === pair.up || id === pair.down)).toHaveLength(2);
        found += 1;
      }
    }
    expect(found).toBeGreaterThan(0);
    const cold = createMatch({ mode: "sp", era: "coldwar", playerPower: "usa", opponentPower: "ussr", seed: 3, vsAi: true });
    expect(playUntil(cold, 12).some((id) => THUMB_PAIRS.some((pair) => pair.up === id || pair.down === id))).toBe(false);
  });
});

describe("Patch 4B Alternate M-Track", () => {
  it("picks the same track for the same seed and stays near 25% on Modern", () => {
    let muze = 0;
    for (let seed = 1; seed <= 2000; seed++) {
      const a = resolveScenarioTrack({ seed, era: "modern" });
      const b = resolveScenarioTrack({ seed, era: "modern" });
      expect(a).toBe(b);
      if (a === "muze_track") muze += 1;
      expect(resolveScenarioTrack({ seed, era: "coldwar" })).toBe("standard");
      expect(resolveScenarioTrack({ seed, era: "openworld" })).toBe("standard");
    }
    expect(muze / 2000).toBeGreaterThan(0.2);
    expect(muze / 2000).toBeLessThan(0.3);
  });

  it("honors force, URL-style overrides, and the disable toggle", () => {
    expect(resolveScenarioTrack({ seed: 1, era: "modern", force: "muze" })).toBe("muze_track");
    expect(resolveScenarioTrack({ seed: 1, era: "modern", force: "standard" })).toBe("standard");
    const prev = MUZE_TRACK_CONFIG.enabled;
    MUZE_TRACK_CONFIG.enabled = false;
    expect(resolveScenarioTrack({ seed: 1, era: "modern", force: "muze" })).toBe("standard");
    MUZE_TRACK_CONFIG.enabled = prev;
    const forced = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 3, vsAi: true, trackForce: "muze" });
    expect(forced.scenarioTrack).toBe("muze_track");
  });

  it("keeps Standard Modern draws free of muze_track cards and mixes about 70/30 on the M-Track", { timeout: 30000 }, () => {
    const muzeIds = new Set(muzeTrackEvents().map((event) => event.id));
    expect(muzeIds.size).toBe(347);
    expect(allPackEvents().filter((event) => muzeIds.has(event.id)).every((event) => (event.tags || []).some((tag) => String(tag).toLowerCase() === "muze_track"))).toBe(true);
    for (let seed = 1; seed <= 12; seed++) {
      const match = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed, vsAi: true, trackForce: "standard" });
      match.turn = 2;
      for (let i = 0; i < 10; i++) {
        const pick = pickPackCrisis(match);
        if (pick) expect(muzeIds.has(pick.id)).toBe(false);
        match.turn += 1;
      }
    }
    let muzeDraws = 0;
    let anchorDraws = 0;
    const anchors = new Set<string>(MUST_REMAIN_MODERN_ANCHORS);
    for (let seed = 1; seed <= 40; seed++) {
      const match = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: seed * 7, vsAi: true, trackForce: "muze" });
      match.scenarioTrack = "muze_track";
      match.turn = 2;
      for (let i = 0; i < 10; i++) {
        const pick = pickPackCrisis(match);
        if (!pick) break;
        expect(MUZE_OVERLAP_EXCLUSIONS.includes(pick.id as typeof MUZE_OVERLAP_EXCLUSIONS[number])).toBe(false);
        if (muzeIds.has(pick.id)) muzeDraws += 1;
        else {
          expect(anchors.has(pick.id)).toBe(true);
          anchorDraws += 1;
        }
        match.turn += 1;
      }
    }
    const total = muzeDraws + anchorDraws;
    expect(muzeDraws / total).toBeGreaterThan(0.65);
    expect(muzeDraws / total).toBeLessThan(0.75);
    expect(anchorDraws / total).toBeGreaterThan(0.25);
    expect(anchorDraws / total).toBeLessThan(0.35);
  });

  it("serializes scenarioTrack for save/load and both online seats", () => {
    const match = createMatch({
      mode: "mp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 19,
      vsAi: false,
      trackForce: "muze",
    });
    const saved = migrateMatch(JSON.parse(JSON.stringify(match)));
    expect(saved.scenarioTrack).toBe("muze_track");
    expect(publicView(match, "ROOM", "usa").scenarioTrack).toBe("muze_track");
    expect(publicView(match, "ROOM", "prc").scenarioTrack).toBe("muze_track");
  });

  it("defines every MUST-REMAIN anchor as a live modern card outside the held and overlap sets", () => {
    expect(MUST_REMAIN_MODERN_ANCHORS).toHaveLength(71);
    for (const id of MUST_REMAIN_MODERN_ANCHORS) {
      const event = allPackEvents().find((row) => row.id === id);
      expect(event, id).toBeTruthy();
      expect(String(event!.era).toLowerCase()).toBe("modern");
      expect(isHeld4BCard(event!)).toBe(false);
      expect(MUZE_OVERLAP_EXCLUSIONS.includes(id as typeof MUZE_OVERLAP_EXCLUSIONS[number])).toBe(false);
    }
  });
});
