import { describe, expect, it } from "vitest";
import { allPackEvents, createMatch, reachablePackEvents, submitOrders } from "../src/engine/index.ts";

import p5PowerShiftPack from "../src/engine/content/packs/p5PowerShiftPack.json";

const POW = p5PowerShiftPack as Array<{ id: string; title: string; tier?: string; minTurn?: number; tags?: string[]; era?: string }>;
const MAJORS = new Set(POW.filter((card) => card.tier === "major").map((card) => card.id));

function play(match: ReturnType<typeof createMatch>, turns: number) {
  const seen: Array<{ id: string; turn: number }> = [];
  for (let i = 0; i < turns; i++) {
    if (match.crisis?.id) seen.push({ id: match.crisis.id, turn: match.turn });
    if (match.winner || match.phase === "over") break;
    const crisis = match.crisis;
    const orders = crisis
      ? [{ type: "choice" as const, cardId: crisis.id, choiceId: crisis.choices[0].id, label: crisis.choices[0].label }]
      : [];
    expect(submitOrders(match, "p1", orders).ok).toBe(true);
  }
  return seen;
}

describe("Patch 5 Cinderwake Step 4 Power Shift", () => {
  it("loads all 50 Power Shift cards", () => {
    expect(POW).toHaveLength(50);
    const ids = allPackEvents().map((event) => event.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const card of POW) expect(ids).toContain(card.id);
  });

  it("never shows Power Shift before turn 6 or more than two majors", { timeout: 30000 }, () => {
    let saw = 0;
    for (const era of ["modern", "openworld"] as const) {
      for (let seed = 1; seed <= 30; seed++) {
        const match = createMatch({
          mode: "sp",
          era,
          playerPower: "usa",
          opponentPower: "prc",
          seed: seed * 15,
          vsAi: true,
          trackForce: era === "modern" ? "standard" : undefined,
          maxTurns: era === "openworld" ? 14 : 12,
        });
        const seen = play(match, match.maxTurns);
        const pow = seen.filter((row) => POW.some((card) => card.id === row.id));
        if (pow.length) saw += 1;
        expect(pow.every((row) => row.turn >= 6)).toBe(true);
        expect(pow.filter((row) => MAJORS.has(row.id)).length).toBeLessThanOrEqual(2);
      }
    }
    const modern = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 3,
      vsAi: true,
      trackForce: "standard",
    });
    modern.turn = 6;
    expect(reachablePackEvents(modern).some((event) => POW.some((card) => card.id === event.id))).toBe(true);
    expect(POW.every((card) => (card.minTurn || 0) >= 6)).toBe(true);
    const blocked = createMatch({
      mode: "sp",
      era: "ww2",
      playerPower: "usa",
      opponentPower: "ger",
      seed: 4,
      vsAi: true,
    });
    blocked.turn = 8;
    expect(reachablePackEvents(blocked).some((event) => POW.some((card) => card.id === event.id))).toBe(false);
  });
});
