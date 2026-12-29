import { describe, expect, it } from "vitest";
import { createMatch, playMatchTurns, submitOrders } from "../src/engine/index.ts";

function playAi(opts: Parameters<typeof createMatch>[0]) {
  const match = createMatch(opts);
  for (let i = 0; i < match.maxTurns + 2; i++) {
    if (match.winner || match.phase === "over") break;
    playMatchTurns(match, 1, "high");
  }
  return match;
}

describe("Patch 5 Cinderwake Step 7 balance", () => {
  it("keeps swapped modern seats from locking to seat 1 and lets a regional power win sometimes", { timeout: 30000 }, () => {
    let usaPrcSeat1 = 0;
    let prcUsaSeat1 = 0;
    let canWins = 0;
    let euWins = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const a = playAi({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: seed * 11, vsAi: true, trackForce: "standard" });
      const b = playAi({ mode: "sp", era: "modern", playerPower: "prc", opponentPower: "usa", seed: seed * 11, vsAi: true, trackForce: "standard" });
      if (a.winner?.power === a.players[0].power) usaPrcSeat1 += 1;
      if (b.winner?.power === b.players[0].power) prcUsaSeat1 += 1;
      const can = playAi({ mode: "sp", era: "modern", playerPower: "can", opponentPower: "usa", seed: seed * 13, vsAi: true, trackForce: "standard" });
      const eu = playAi({ mode: "sp", era: "modern", playerPower: "eu", opponentPower: "usa", seed: seed * 13, vsAi: true, trackForce: "standard" });
      if (can.winner?.power === "can") canWins += 1;
      if (eu.winner?.power === "eu") euWins += 1;
    }
    const seatSwing = Math.abs((usaPrcSeat1 + prcUsaSeat1) / 40 - 0.5);
    expect(seatSwing).toBeLessThan(0.2);
    expect(canWins + euWins).toBeGreaterThan(0);
  });

  it("lets reckless modern play end some matches before the final turn", { timeout: 30000 }, () => {
    let early = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const match = createMatch({
        mode: "sp",
        era: "modern",
        playerPower: "usa",
        opponentPower: "prc",
        seed: seed * 17,
        vsAi: true,
        trackForce: "standard",
      });
      for (let i = 0; i < match.maxTurns + 1; i++) {
        if (match.winner || match.phase === "over") break;
        const orders = [
          ...(match.crisis ? [{ type: "choice" as const, cardId: match.crisis.id, choiceId: match.crisis.choices[0].id, label: match.crisis.choices[0].label }] : []),
          { type: "strike" as const, target: "prc" },
          { type: "mobilize" as const },
        ];
        expect(submitOrders(match, "p1", orders).ok).toBe(true);
      }
      if (match.winner && match.turn < match.maxTurns) early += 1;
    }
    expect(early / 24).toBeGreaterThanOrEqual(0.05);
    expect(early / 24).toBeLessThanOrEqual(0.3);
  });
});
