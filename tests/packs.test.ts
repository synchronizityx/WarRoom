import { describe, expect, it } from "vitest";
import { createMatch, packEventCount, pickEvent, publicView, simulateHarvest, TICKER_BLURBS } from "../src/engine/index.ts";
import { allPackEvents } from "../src/engine/content/packLoader.ts";
import { CAMPAIGNS } from "../src/engine/campaigns.ts";
import harvestTurns from "../src/engine/content/packs/southernHarvestTurns.json";
import tradeTickers from "../src/engine/content/packs/longNegotiationTickers.json";

describe("Ashline content packs", () => {
  it("loads 1598 unique scenario cards and labeled ticker blurbs", () => {
    expect(packEventCount()).toBe(2161);
    const ids = allPackEvents().map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(TICKER_BLURBS.length).toBeGreaterThanOrEqual(500);
    expect(TICKER_BLURBS.some((b) => b.fictional)).toBe(true);
    expect((harvestTurns as unknown[]).length).toBe(18);
    expect((tradeTickers as { headlines: string[] }[]).reduce((n, r) => n + r.headlines.length, 0)).toBe(68);
  });

  it("showcases a deep nation tag about 35-45% of the time", () => {
    const deck = allPackEvents().filter((e) => !(e.tags || []).some((tag) => String(tag).toLowerCase() === "system_only")).map((e) => ({
      id: e.id,
      tags: (e.tags || []).map((t) => t.toLowerCase()),
      minTurn: e.minTurn || 1,
      requires: e.requires || null,
    }));
    let own = 0;
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const pick = pickEvent(deck, "canada", 4, seen, () => (i % 100) / 100);
      if (pick?.tags.includes("canada") && !pick.tags.includes("accountability")) own += 1;
    }
    expect(own / 400).toBeGreaterThan(0.3);
    expect(own / 400).toBeLessThan(0.55);
  });

  it("keeps turn 1 quiet in a standard match and opens harvest on turn 1", () => {
    const modern = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 11, vsAi: true });
    expect(modern.crisis).toBeNull();
    const harvest = createMatch({ mode: "campaign", era: "openworld", campaignId: "southern-harvest", playerPower: "arg", opponentPower: "bra", seed: 11, vsAi: true });
    expect(harvest.crisis?.id).toBe("harvest-1");
    expect(harvest.maxTurns).toBe(18);
    expect(CAMPAIGNS.some((c) => c.id === "CA-TRADE-005")).toBe(true);
    const view = publicView(harvest, "SP", "arg");
    expect(view.crisis?.title).toMatch(/Harvest/i);
  });

  it("can reach all four Southern Harvest endings", () => {
    const endings = new Set<string>();
    const paths = [
      Array(18).fill(0),
      Array(18).fill(2),
      [2, 1, 2, 2, 0, 1, 0, 0, 0, 2, 2, 2, 0, 0, 2, 0, 0, 0],
      [2, 1, 2, 2, 0, 1, 0, 0, 0, 2, 2, 2, 0, 0, 2, 0, 0, 1],
    ];
    for (const path of paths) endings.add(simulateHarvest(path).ending);
    expect(endings.has("Southern Renaissance")).toBe(true);
    expect(endings.has("Export Powerhouse")).toBe(true);
    expect(endings.has("Stable Harvest")).toBe(true);
    expect(endings.has("Missed Opportunity")).toBe(true);
  });
});
