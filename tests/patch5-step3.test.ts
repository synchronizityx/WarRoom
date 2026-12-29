import { describe, expect, it } from "vitest";
import {
  allPackEvents,
  createMatch,
  forceCard,
  pickPatch5Crisis,
  reachablePackEvents,
  submitOrders,
} from "../src/engine/index.ts";
import { HAVANA_STRIKE_IDS, LEAFLET_FLIGHT_IDS } from "../src/engine/patch5.ts";
import p5DonroePack from "../src/engine/content/packs/p5DonroePack.json";
import p5CounterweightPack from "../src/engine/content/packs/p5CounterweightPack.json";
import p5OpenHandPack from "../src/engine/content/packs/p5OpenHandPack.json";

const DONROE = p5DonroePack as Array<{ id: string; title: string; tags?: string[]; minTurn?: number }>;
const COUNTER = p5CounterweightPack as Array<{ id: string; title: string; tags?: string[] }>;
const OPEN = p5OpenHandPack as Array<{ id: string; title: string; tags?: string[] }>;
const RARE_IDS = new Set([...DONROE, ...COUNTER, ...OPEN].map((card) => card.id));

function play(match: ReturnType<typeof createMatch>, turns: number) {
  const seen: string[] = [];
  for (let i = 0; i < turns; i++) {
    if (match.crisis?.id) seen.push(match.crisis.id);
    if (match.winner || match.phase === "over") break;
    const crisis = match.crisis;
    const orders = crisis
      ? [{ type: "choice" as const, cardId: crisis.id, choiceId: crisis.choices[0].id, label: crisis.choices[0].label }]
      : [];
    expect(submitOrders(match, "p1", orders).ok).toBe(true);
  }
  return seen;
}

describe("Patch 5 Cinderwake Step 3 rare bonus decks", () => {
  it("loads Donroe, Counterweight, and Open Hand with no ID collisions", () => {
    expect(DONROE).toHaveLength(100);
    expect(COUNTER).toHaveLength(25);
    expect(OPEN).toHaveLength(25);
    const ids = allPackEvents().map((event) => event.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of RARE_IDS) expect(ids).toContain(id);
  });

  it("never draws those decks outside Modern and Open World, and keeps Open Hand out of Standard Modern", () => {
    for (const era of ["ww2", "coldwar", "revwar"] as const) {
      const match = createMatch({
        mode: "sp",
        era,
        playerPower: era === "revwar" ? "patriots" : "usa",
        opponentPower: era === "revwar" ? "crown" : era === "ww2" ? "ger" : "ussr",
        seed: 12,
        vsAi: true,
      });
      const seen = play(match, match.maxTurns);
      expect(seen.some((id) => RARE_IDS.has(id))).toBe(false);
    }
    const standard = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 21,
      vsAi: true,
      trackForce: "standard",
    });
    expect(play(standard, 12).some((id) => OPEN.some((card) => card.id === id))).toBe(false);
    standard.turn = 6;
    expect(reachablePackEvents(standard).some((event) => RARE_IDS.has(event.id))).toBe(false);
  });

  it("honours per-match caps, exclusive groups, and arc setup", { timeout: 30000 }, () => {
    let sawDonroe = 0;
    for (let seed = 1; seed <= 80; seed++) {
      const match = createMatch({
        mode: "sp",
        era: "modern",
        playerPower: "usa",
        opponentPower: "prc",
        seed: seed * 9,
        vsAi: true,
        trackForce: "standard",
        maxTurns: 16,
      });
      const seen = play(match, 16);
      const donroe = seen.filter((id) => DONROE.some((card) => card.id === id));
      const counter = seen.filter((id) => COUNTER.some((card) => card.id === id));
      const open = seen.filter((id) => OPEN.some((card) => card.id === id));
      expect(donroe.length).toBeLessThanOrEqual(2);
      expect(counter.length).toBeLessThanOrEqual(2);
      expect(open.length).toBeLessThanOrEqual(2);
      expect(donroe.filter((id) => (HAVANA_STRIKE_IDS as readonly string[]).includes(id)).length).toBeLessThanOrEqual(1);
      expect(donroe.filter((id) => (LEAFLET_FLIGHT_IDS as readonly string[]).includes(id)).length).toBeLessThanOrEqual(1);
      if (donroe.includes("GPT_DD_010") || donroe.includes("GPT_DD_016")) expect(donroe.includes("GPT_DD_001")).toBe(true);
      if (donroe.length) sawDonroe += 1;
    }
    expect(sawDonroe).toBeGreaterThan(0);
  });

  it("schedules a Donroe reply 2-3 turns later and lets flags disable each system", () => {
    const match = createMatch({
      mode: "sp",
      era: "openworld",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 33,
      vsAi: true,
      maxTurns: 16,
      impeachmentMode: "off",
    });
    match.turn = 4;
    expect(forceCard(match, "GPT_DD_002")).toBe(true);
    submitOrders(match, "p1", [{ type: "choice", cardId: "GPT_DD_002", choiceId: match.crisis!.choices[0].id, label: match.crisis!.choices[0].label }]);
    const due = match.patch5?.replyDue || 0;
    expect(due - 4).toBeGreaterThanOrEqual(2);
    expect(due - 4).toBeLessThanOrEqual(3);
    match.turn = due;
    match.patch5!.replyDue = due;
    const reply = pickPatch5Crisis(match, due, "reply");
    expect(reply).toBeTruthy();
    const event = allPackEvents().find((row) => row.id === reply!.id);
    expect((event?.tags || []).some((tag) => String(tag).toLowerCase() === "answers_donroe")).toBe(true);

    const off = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 44,
      vsAi: true,
      trackForce: "muze_track",
      enableDonroeDoctrine: false,
      enableCounterweight: false,
      enableOpenHand: false,
    });
    expect(play(off, 12).some((id) => RARE_IDS.has(id))).toBe(false);
  });
});
