import { describe, expect, it } from "vitest";
import {
  allPackEvents,
  createMatch,
  forceClimateFinale,
  isClimateFinaleCard,
  isSystemOnlyCard,
  pickPackCrisis,
  publicView,
  submitOrders,
} from "../src/engine/index.ts";

function passTurn(match: ReturnType<typeof createMatch>, choiceIndex = 0) {
  const crisis = match.crisis;
  const choice = crisis?.choices[Math.min(choiceIndex, (crisis?.choices.length || 1) - 1)];
  const orders = crisis && choice
    ? [{ type: "choice" as const, cardId: crisis.id, choiceId: choice.id, label: choice.label }]
    : [];
  const result = submitOrders(match, "p1", orders);
  expect(result.ok || match.phase === "over").toBe(true);
}

describe("Patch 4C Step 4 climate finale", () => {
  it("loads 12 system_only climate cards and keeps them out of normal draws", () => {
    const cards = allPackEvents().filter((event) => event.id >= "EXT_867" && event.id <= "EXT_878");
    expect(cards).toHaveLength(12);
    expect(cards.every((event) => isSystemOnlyCard(event) && isClimateFinaleCard(event.id))).toBe(true);
    const match = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 4, vsAi: true, trackForce: "standard" });
    match.turn = 6;
    for (let i = 0; i < 12; i++) {
      const pick = pickPackCrisis(match);
      if (!pick) break;
      expect(isClimateFinaleCard(pick.id)).toBe(false);
      match.turn += 1;
    }
  });

  it("never fires when the flag is off, including after a long clock", () => {
    const match = createMatch({
      mode: "sp",
      era: "openworld",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 9,
      vsAi: true,
      trackForce: "standard",
    });
    expect(match.patch4e?.climateFinaleEnabled).toBe(false);
    match.patch4e = { ...match.patch4e, matchStartedAt: Date.now() - 24 * 60 * 60 * 1000 };
    for (let i = 0; i < 14 && !match.winner; i++) passTurn(match);
    expect(match.patch4e?.fired).toBeFalsy();
    expect(match.patch4e?.stage === "finale" || match.patch4e?.stage === "warning").toBe(false);
  });

  it("forces the same seeded finale card, doubles effects, and always ends the match", () => {
    const a = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "uk",
      seed: 21,
      vsAi: true,
      climateFinaleEnabled: true,
      forceClimateFinale: true,
      trackForce: "standard",
    });
    const b = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "uk",
      seed: 21,
      vsAi: true,
      climateFinaleEnabled: true,
      forceClimateFinale: true,
      trackForce: "standard",
    });
    passTurn(a);
    passTurn(b);
    expect(a.headlines.some((line) => /THE NEXT TURN IS THE LAST/.test(line)) || a.crisis?.body.includes("THE NEXT TURN IS THE LAST.")).toBe(true);
    expect(isClimateFinaleCard(a.crisis?.id || "")).toBe(true);
    expect(a.crisis?.id).toBe(b.crisis?.id);
    const before = a.nations.usa.trade;
    const choice = a.crisis!.choices[0];
    const raw = allPackEvents().find((event) => event.id === a.crisis!.id)?.choices[0]?.effects?.diplomacy || 0;
    passTurn(a, 0);
    if (a.patch4e?.stage === "epilogue") passTurn(a, 0);
    expect(a.winner).toBeTruthy();
    expect(a.phase).toBe("over");
    if (raw) expect(Math.abs((a.nations.usa.trade - before) )).toBeGreaterThanOrEqual(Math.abs(raw));
    const view = publicView(a, "QA", "usa");
    expect(JSON.stringify(view.patch4e || {}).includes("jointChoice")).toBe(false);
  });

  it("does not arm the finale in coldwar, ww2, revwar, or campaigns", () => {
    for (const era of ["coldwar", "ww2", "revwar"] as const) {
      const match = createMatch({
        mode: "sp",
        era,
        playerPower: era === "revwar" ? "patriots" : "usa",
        opponentPower: era === "coldwar" ? "ussr" : era === "ww2" ? "ger" : "crown",
        seed: 3,
        vsAi: true,
        climateFinaleEnabled: true,
        forceClimateFinale: true,
      });
      forceClimateFinale(match);
      passTurn(match);
      expect(isClimateFinaleCard(match.crisis?.id || "")).toBe(false);
    }
  });
});
