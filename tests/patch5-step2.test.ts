import { describe, expect, it } from "vitest";
import {
  allPackEvents,
  createMatch,
  eraFits,
  isMuzeTrackCard,
  muzeTrackEvents,
  pickHeldCrisis,
  reachablePackEvents,
  submitOrders,
} from "../src/engine/index.ts";
import { MIRROR_PAIRS, THUMB_PAIRS, noteThumbPick } from "../src/engine/patch4b.ts";
import p5UniversalPack from "../src/engine/content/packs/p5UniversalPack.json";

const UNIVERSAL = p5UniversalPack as Array<{ id: string; title: string; tags?: string[]; era?: string }>;
const NEW_THUMBS = THUMB_PAIRS.filter((pair) => pair.tag.startsWith("pair_cpl_"));
const NEW_MIRRORS = MIRROR_PAIRS.filter((pair) => ["mirror_f", "mirror_g", "mirror_h", "mirror_i"].includes(pair.tag));

describe("Patch 5 Cinderwake Step 2 universal cards", () => {
  it("loads all 338 universal cards with no ID or title collisions", () => {
    expect(UNIVERSAL).toHaveLength(338);
    const events = allPackEvents();
    const ids = events.map((event) => event.id);
    expect(new Set(ids).size).toBe(ids.length);
    const existing = events.filter((event) => !UNIVERSAL.some((card) => card.id === event.id));
    const existingIds = new Set(existing.map((event) => event.id));
    const existingTitles = new Set(existing.map((event) => event.title));
    const newTitles = new Set<string>();
    for (const card of UNIVERSAL) {
      expect(existingIds.has(card.id)).toBe(false);
      expect(events.some((event) => event.id === card.id)).toBe(true);
      expect(existingTitles.has(card.title)).toBe(false);
      expect(newTitles.has(card.title)).toBe(false);
      newTitles.add(card.title);
    }
  });

  it("keeps muze-track universal cards out of Standard Modern", () => {
    const muzeIds = new Set(UNIVERSAL.filter((card) => (card.tags || []).includes("muze_track")).map((card) => card.id));
    expect(muzeIds.size).toBe(147);
    const match = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 19,
      vsAi: true,
      trackForce: "standard",
    });
    match.turn = 4;
    const ids = reachablePackEvents(match).map((event) => event.id);
    expect(ids.some((id) => muzeIds.has(id))).toBe(false);
    const muzePool = new Set(muzeTrackEvents().map((event) => event.id));
    for (const id of muzeIds) expect(muzePool.has(id)).toBe(true);
    expect(muzeTrackEvents().every((event) => isMuzeTrackCard(event))).toBe(true);
  });

  it("schedules new opposing-thumbs twins at +2 or +3 in Open World only", () => {
    expect(NEW_THUMBS).toHaveLength(4);
    for (const pair of NEW_THUMBS) {
      const up = allPackEvents().find((event) => event.id === pair.up)!;
      expect(eraFits(up, "openworld")).toBe(true);
      expect(eraFits(up, "modern")).toBe(false);
    }
    const modern = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 5,
      vsAi: true,
      trackForce: "standard",
    });
    modern.turn = 4;
    expect(reachablePackEvents(modern).some((event) => NEW_THUMBS.some((pair) => pair.up === event.id || pair.down === event.id))).toBe(false);

    const open = createMatch({
      mode: "sp",
      era: "openworld",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 5,
      vsAi: true,
    });
    const opener = allPackEvents().find((event) => event.id === "CPL_P5_023")!;
    open.turn = 3;
    noteThumbPick(open, opener, 3);
    const due = open.patch4b?.thumbs?.[0];
    expect(due?.twinId).toBe("CPL_P5_024");
    expect((due?.dueTurn || 0) - 3).toBeGreaterThanOrEqual(2);
    expect((due?.dueTurn || 0) - 3).toBeLessThanOrEqual(3);
    open.turn = due!.dueTurn;
    const held = pickHeldCrisis(open, due!.dueTurn);
    expect(held?.id).toBe("CPL_P5_024");
  });

  it("lets new Cold War cards appear in some matches", { timeout: 30000 }, () => {
    const p5 = new Set(UNIVERSAL.filter((card) => card.era === "coldwar").map((card) => card.id));
    expect(p5.size).toBe(20);
    let hits = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const match = createMatch({
        mode: "sp",
        era: "coldwar",
        playerPower: "usa",
        opponentPower: "ussr",
        seed: seed * 13,
        vsAi: true,
      });
      const seen: string[] = [];
      for (let i = 0; i < 12; i++) {
        if (match.crisis?.id) seen.push(match.crisis.id);
        if (match.winner || match.phase === "over") break;
        const crisis = match.crisis;
        const orders = crisis
          ? [{ type: "choice" as const, cardId: crisis.id, choiceId: crisis.choices[0].id, label: crisis.choices[0].label }]
          : [];
        submitOrders(match, "p1", orders);
      }
      if (seen.some((id) => p5.has(id))) hits += 1;
    }
    expect(hits).toBeGreaterThan(0);
  });

  it("pairs new mirror cards in multiplayer", () => {
    expect(NEW_MIRRORS).toHaveLength(4);
    let paired = 0;
    for (let seed = 1; seed <= 80; seed++) {
      const match = createMatch({
        mode: "mp",
        era: "modern",
        playerPower: "usa",
        opponentPower: "can",
        seed: seed * 11,
        vsAi: false,
      });
      match.turn = 5;
      const held = pickHeldCrisis(match, 5);
      if (!held || !match.patch4b?.mirrorTag) continue;
      const pair = NEW_MIRRORS.find((row) => row.tag === match.patch4b?.mirrorTag);
      if (!pair) continue;
      paired += 1;
      const seats = Object.values(match.seatCrises || {}).map((card) => card.id).sort();
      expect(seats).toEqual([pair.sideOne, pair.sideTwo].sort());
    }
    expect(paired).toBeGreaterThan(0);
  });
});
