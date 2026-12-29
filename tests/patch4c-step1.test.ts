import { describe, expect, it } from "vitest";
import {
  allPackEvents,
  cardReachable,
  createMatch,
  eraFits,
  isOpposingThumbsCard,
  pickHeldCrisis,
  pickPackCrisis,
  reachablePackEvents,
  scaledMinTurn,
  submitOrders,
} from "../src/engine/index.ts";
import { THUMB_PAIRS, noteThumbPick } from "../src/engine/patch4b.ts";

const THUMB_IDS: string[] = THUMB_PAIRS.filter((pair) => pair.up.startsWith("EXT_")).flatMap((pair) => [pair.up, pair.down]);
const BLOCKED_ERAS = ["modern", "coldwar", "ww2", "revwar", "ufo1947"] as const;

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

describe("Patch 4C Step 1 QA bugfixes", () => {
  it("gates all 26 opposing-thumbs cards to Open World only", () => {
    const thumbs = allPackEvents().filter((event) => THUMB_IDS.includes(event.id));
    expect(thumbs.map((event) => event.id).sort()).toEqual([...THUMB_IDS].sort());
    expect(thumbs.every((event) => isOpposingThumbsCard(event))).toBe(true);
    for (const event of thumbs) {
      expect(eraFits(event, "openworld")).toBe(true);
      for (const era of BLOCKED_ERAS) expect(eraFits(event, era)).toBe(false);
    }
    for (const era of BLOCKED_ERAS) {
      const match = createMatch({
        mode: "sp",
        era,
        playerPower: era === "revwar" ? "patriots" : era === "ww2" ? "usa" : era === "ufo1947" ? "usa" : "usa",
        opponentPower: era === "revwar" ? "crown" : era === "ww2" ? "ger" : era === "coldwar" ? "ussr" : era === "ufo1947" ? "saucers" : "prc",
        seed: 17,
        vsAi: true,
        trackForce: era === "modern" ? "standard" : undefined,
      });
      match.turn = 4;
      const ids = reachablePackEvents(match).map((event) => event.id);
      expect(ids.some((id) => THUMB_IDS.includes(id as typeof THUMB_IDS[number]))).toBe(false);
    }
  });

  it("never deals opposing-thumbs cards in Modern solo matches", { timeout: 30000 }, () => {
    for (let seed = 1; seed <= 40; seed++) {
      const match = createMatch({
        mode: "sp",
        era: "modern",
        playerPower: "usa",
        opponentPower: "prc",
        seed: seed * 19,
        vsAi: true,
        trackForce: "standard",
      });
      expect(playUntil(match, 12).some((id) => THUMB_IDS.includes(id as typeof THUMB_IDS[number]))).toBe(false);
    }
  });

  it("excludes unopened thumbs cards when fewer than 2 turns remain after the shown turn", () => {
    const match = createMatch({
      mode: "sp",
      era: "openworld",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 8,
      vsAi: true,
    });
    match.maxTurns = 10;
    match.turn = 8;
    expect(reachablePackEvents(match, 8).some((event) => THUMB_IDS.includes(event.id as typeof THUMB_IDS[number]))).toBe(true);
    expect(reachablePackEvents(match, 9).some((event) => THUMB_IDS.includes(event.id as typeof THUMB_IDS[number]))).toBe(false);
    match.packSeen = reachablePackEvents(match, 9).map((event) => event.id).filter((id) => !THUMB_IDS.includes(id as typeof THUMB_IDS[number]));
    match.turn = 9;
    for (let i = 0; i < 12; i++) {
      const pick = pickPackCrisis(match, 9);
      if (!pick) break;
      expect(THUMB_IDS.includes(pick.id as typeof THUMB_IDS[number])).toBe(false);
    }
  });

  it("clamps twin due turns and stores openedTurn", () => {
    const match = createMatch({
      mode: "sp",
      era: "openworld",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 4,
      vsAi: true,
    });
    match.maxTurns = 10;
    const opener = allPackEvents().find((event) => event.id === "EXT_841")!;
    noteThumbPick(match, opener, 8);
    const row = match.patch4b?.thumbs?.[0];
    expect(row?.openedTurn).toBe(8);
    expect(row?.dueTurn).toBe(10);
    expect(row?.twinId).toBe("EXT_842");
  });

  it("deals a due twin ahead of optional mirror, wildcard, and term-limits draws", () => {
    const match = createMatch({
      mode: "sp",
      era: "openworld",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 21,
      vsAi: true,
      termLimitsNext: 1,
    });
    match.patch4b = {
      thumbs: [{ pair: "pair_accel", twinId: "EXT_842", dueTurn: 6, openedTurn: 3 }],
      thumbsClosed: ["pair_accel"],
    };
    const held = pickHeldCrisis(match, 6);
    expect(held?.id).toBe("EXT_842");
  });

  it("never leaves an opened thumbs twin missing or more than 3 turns late", { timeout: 60000 }, () => {
    let opened = 0;
    for (let seed = 1; seed <= 80; seed++) {
      const match = createMatch({
        mode: "sp",
        era: "openworld",
        playerPower: "usa",
        opponentPower: "prc",
        seed: seed * 23,
        vsAi: true,
      });
      const ids = playUntil(match, match.maxTurns);
      for (const pair of THUMB_PAIRS) {
        const first = ids.findIndex((id) => id === pair.up || id === pair.down);
        if (first < 0) continue;
        opened += 1;
        const twin = ids[first] === pair.up ? pair.down : pair.up;
        const second = ids.findIndex((id, idx) => idx > first && id === twin);
        expect(second, `${pair.tag} seed ${seed}`).toBeGreaterThan(first);
        expect(second - first).toBeGreaterThanOrEqual(2);
        expect(second - first).toBeLessThanOrEqual(3);
      }
    }
    expect(opened).toBeGreaterThan(0);
  });

  it("keeps EXT_479 in the reachable revwar deck for T=6, 10, and 12", () => {
    const event = allPackEvents().find((row) => row.id === "EXT_479");
    expect(event?.minTurn).toBe(10);
    for (const turns of [6, 10, 12]) {
      const match = createMatch({
        mode: "sp",
        era: "revwar",
        playerPower: "crown",
        opponentPower: "patriots",
        seed: 11,
        vsAi: true,
      });
      match.maxTurns = turns;
      const scaled = scaledMinTurn(event!.minTurn || 10, turns, 12);
      expect(cardReachable(scaled, turns)).toBe(true);
      const deck = reachablePackEvents(match);
      const row = deck.find((card) => card.id === "EXT_479");
      expect(row, `T=${turns}`).toBeTruthy();
      expect(row!.minTurn).toBe(scaled);
    }
  });
});
