import { describe, expect, it } from "vitest";
import {
  allPackEvents,
  createMatch,
  eraFits,
  normalizeEraTag,
  reachablePackEvents,
  revwarMapStage,
  revwarStageTurn,
  scaledMinTurn,
  submitOrders,
} from "../src/engine/index.ts";
import { crisisIsMapLetter, revwarMapSvg } from "../src/client/revwarMap.ts";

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

describe("Patch 4C Step 2 1776 map and polish", () => {
  it("unlocks map stages on the locked formula turns", () => {
    expect(revwarStageTurn(2, 6)).toBe(3);
    expect(revwarStageTurn(3, 6)).toBe(5);
    expect(revwarStageTurn(2, 10)).toBe(4);
    expect(revwarStageTurn(3, 10)).toBe(8);
    expect(revwarStageTurn(2, 12)).toBe(4);
    expect(revwarStageTurn(3, 12)).toBe(9);
    expect(revwarMapStage(3, 10)).toBe(1);
    expect(revwarMapStage(4, 10)).toBe(2);
    expect(revwarMapStage(8, 10)).toBe(3);
  });

  it("rewrites all 153 Glory labels into unique period choices", () => {
    const glory = allPackEvents().filter((event) => /^NS_1776_GLORY_0(0[1-9]|[1-4][0-9]|5[01])$/.test(event.id));
    expect(glory).toHaveLength(51);
    const labels = glory.flatMap((event) => event.choices.map((choice) => choice.label));
    expect(labels).toHaveLength(153);
    expect(new Set(labels).size).toBe(153);
    expect(labels.includes("Commit veteran reserves")).toBe(false);
    expect(glory.find((event) => event.id === "NS_1776_GLORY_001")?.choices[0].label).toBe("Hold Lexington Green");
  });

  it("raises Crown-accessible 1776 cards to 90 without dropping Patriot tags", () => {
    const period = allPackEvents().filter((event) => normalizeEraTag(event.era) === "revwar" || tagsOf(event).includes("revwar") || tagsOf(event).includes("mode:1776"));
    const crown = period.filter((event) => tagsOf(event).includes("crown"));
    expect(crown.length).toBeGreaterThanOrEqual(90);
    expect(allPackEvents().find((event) => event.id === "EXT_206")?.tags).toEqual(expect.arrayContaining(["patriots", "crown"]));
  });

  it("gates map_colonies and map_full cards to the unlocked stage", () => {
    const match = createMatch({ mode: "sp", era: "revwar", playerPower: "patriots", opponentPower: "crown", seed: 9, vsAi: true });
    match.maxTurns = 10;
    const early = reachablePackEvents(match, 3);
    expect(early.some((event) => tagsOf(event).includes("map_colonies"))).toBe(false);
    expect(early.some((event) => tagsOf(event).includes("map_full"))).toBe(false);
    expect(early.some((event) => tagsOf(event).includes("map_new_england") || tagsOf(event).includes("map_letter"))).toBe(true);
    const mid = reachablePackEvents(match, 4);
    expect(mid.some((event) => tagsOf(event).includes("map_colonies"))).toBe(true);
    expect(mid.some((event) => tagsOf(event).includes("map_full"))).toBe(false);
    const late = reachablePackEvents(match, 8);
    expect(late.some((event) => tagsOf(event).includes("map_full"))).toBe(true);
  });

  it("keeps EXT_479 reachable after scaled minTurn for T=6, 10, and 12", () => {
    for (const turns of [6, 10, 12]) {
      const match = createMatch({ mode: "sp", era: "revwar", playerPower: "crown", opponentPower: "patriots", seed: 5, vsAi: true });
      match.maxTurns = turns;
      const row = reachablePackEvents(match, turns).find((event) => event.id === "EXT_479");
      expect(row, `T=${turns}`).toBeTruthy();
      expect(row!.minTurn).toBe(scaledMinTurn(10, turns, 12));
    }
  });

  it("unlocks every map stage on the formula turn across T=6, 10, and 12", { timeout: 30000 }, () => {
    for (const turns of [6, 10, 12]) {
      const stage2 = revwarStageTurn(2, turns);
      const stage3 = revwarStageTurn(3, turns);
      for (let seed = 1; seed <= 8; seed++) {
        const match = createMatch({ mode: "sp", era: "revwar", playerPower: "patriots", opponentPower: "crown", seed: seed * 29, vsAi: true });
        match.maxTurns = turns;
        const seenStages = new Set<number>();
        for (let i = 0; i < turns; i++) {
          const stage = revwarMapStage(match.turn, match.maxTurns);
          seenStages.add(stage);
          if (match.turn < stage2) expect(stage).toBe(1);
          else if (match.turn < stage3) expect(stage).toBe(2);
          else expect(stage).toBe(3);
          const event = allPackEvents().find((row) => row.id === match.crisis?.id);
          const tags = tagsOf(event || {});
          if (tags.includes("map_colonies")) expect(stage).toBeGreaterThanOrEqual(2);
          if (tags.includes("map_full")) expect(stage).toBe(3);
          if (match.winner || match.phase === "over") break;
          passTurn(match);
        }
        expect(seenStages.has(1)).toBe(true);
        if (!match.winner) {
          expect(seenStages.has(2)).toBe(true);
          expect(seenStages.has(3)).toBe(true);
        }
      }
    }
  });

  it("never leaks Modern or Open World pack cards into revwar draws", { timeout: 30000 }, () => {
    const leaks = allPackEvents().filter((event) => {
      const era = normalizeEraTag(event.era);
      return era === "modern" || era === "openworld";
    });
    const leakIds = new Set(leaks.map((event) => event.id));
    for (const turns of [6, 10, 12]) {
      for (let seed = 1; seed <= 12; seed++) {
        const match = createMatch({ mode: "sp", era: "revwar", playerPower: "patriots", opponentPower: "crown", seed: seed * 17, vsAi: true });
        match.maxTurns = turns;
        for (let i = 0; i < turns; i++) {
          if (match.crisis?.id) {
            expect(leakIds.has(match.crisis.id)).toBe(false);
            const event = allPackEvents().find((row) => row.id === match.crisis?.id);
            if (event) expect(eraFits(event, "revwar")).toBe(true);
          }
          if (match.winner || match.phase === "over") break;
          passTurn(match);
        }
      }
    }
  });

  it("renders parchment stages without a globe and treats map_letter as a sealed dispatch", () => {
    const stage1 = revwarMapSvg({ stage: 1 });
    const stage2 = revwarMapSvg({ stage: 2, unroll: true });
    const stage3 = revwarMapSvg({ stage: 3, letter: true });
    expect(stage1.includes("globe")).toBe(false);
    expect(stage1.includes("map-new-england")).toBe(true);
    expect(stage1.includes("map-colonies")).toBe(false);
    expect(stage2.includes("map-colonies")).toBe(true);
    expect(stage2.includes("unroll")).toBe(true);
    expect(stage3.includes("map-full")).toBe(true);
    expect(stage3.includes("sealed-letter")).toBe(true);
    expect(stage3.includes("England")).toBe(false);
    expect(crisisIsMapLetter({ id: "EXT_479", tags: ["map_letter"] })).toBe(true);
  });
});
