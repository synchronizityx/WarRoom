import { describe, expect, it } from "vitest";
import { allPackEvents, createMatch, migrateMatch, submitOrders } from "../src/engine/index.ts";
import { HAVANA_STRIKE_IDS, LEAFLET_FLIGHT_IDS } from "../src/engine/patch5.ts";
import { SUNRISE_OLD_CUBA_IDS, SUNRISE_OLD_VEN_IDS } from "../src/engine/sunrise.ts";
import p5SunrisePack from "../src/engine/content/packs/p5SunrisePack.json";

const SR = p5SunrisePack as Array<{ id: string; title: string; era?: string; minTurn?: number; tags?: string[] }>;
const MEX_COL = new Set([
  "CLD_SR_061", "CLD_SR_062", "CLD_SR_063", "CLD_SR_064", "CLD_SR_065", "CLD_SR_066", "CLD_SR_067", "CLD_SR_068",
  "CLD_SR_069", "CLD_SR_070", "CLD_SR_071", "CLD_SR_072", "CLD_SR_073", "CLD_SR_074", "CLD_SR_075", "CLD_SR_076",
  "CLD_SR_078", "CLD_SR_079", "CLD_SR_080", "CLD_SR_081",
]);

function tagsOf(card: { tags?: string[] }) {
  return (card.tags || []).map((tag) => String(tag).toLowerCase());
}

function play(match: ReturnType<typeof createMatch>, turns: number) {
  const seen: Array<{ id: string; turn: number; cubaFree?: boolean; venFree?: boolean; cubaPhase?: number; venPhase?: number }> = [];
  for (let i = 0; i < turns; i++) {
    if (match.crisis?.id) {
      seen.push({
        id: match.crisis.id,
        turn: match.turn,
        cubaFree: match.sunrise?.cubaFree,
        venFree: match.sunrise?.venFree,
        cubaPhase: match.sunrise?.cubaPhase,
        venPhase: match.sunrise?.venPhase,
      });
    }
    if (match.winner || match.phase === "over") break;
    const crisis = match.crisis;
    const orders = crisis
      ? [{ type: "choice" as const, cardId: crisis.id, choiceId: crisis.choices[0].id, label: crisis.choices[0].label }]
      : [];
    expect(submitOrders(match, "p1", orders).ok).toBe(true);
  }
  return seen;
}

describe("Patch 5 Cinderwake Step 6 Sunrise", () => {
  it("loads 100 Sunrise cards with no ID or title collisions", () => {
    expect(SR).toHaveLength(100);
    const ids = allPackEvents().map((event) => event.id);
    const titles = allPackEvents().map((event) => event.title);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(SR.map((card) => card.title)).size).toBe(SR.length);
    for (const card of SR) expect(ids).toContain(card.id);
    expect(titles.length).toBeGreaterThan(100);
  });

  it("never shows gated Sunrise cards before freedom, and keeps phases from skipping", { timeout: 30000 }, () => {
    for (const era of ["modern", "openworld"] as const) {
      for (let seed = 1; seed <= 16; seed++) {
        const match = createMatch({
          mode: "sp",
          era,
          playerPower: "usa",
          opponentPower: "prc",
          seed: seed * 19,
          vsAi: true,
          trackForce: era === "modern" ? "standard" : undefined,
          maxTurns: era === "openworld" ? 14 : 12,
          impeachmentMode: "off",
        });
        const seen = play(match, match.maxTurns);
        expect(seen.filter((row) => SR.some((card) => card.id === row.id)).length).toBeLessThanOrEqual(4);
        let lastCuba = 0;
        let lastVen = 0;
        for (const row of seen) {
          const card = SR.find((item) => item.id === row.id);
          if (!card) continue;
          expect(row.turn).toBeGreaterThanOrEqual(5);
          if (card.era) expect(card.era).toBe(era);
          const tags = tagsOf(card);
          if (tags.includes("needs_cuba_free")) expect(row.cubaFree).toBe(true);
          if (tags.includes("needs_ven_free")) expect(row.venFree).toBe(true);
          if (MEX_COL.has(card.id)) {
            expect(row.turn).toBeGreaterThanOrEqual(6);
            expect(tags.includes("needs_cuba_free") || tags.includes("needs_ven_free")).toBe(false);
          }
          const phaseTag = tags.find((tag) => /^phase_[123]$/.test(tag));
          const phase = phaseTag ? Number(phaseTag.slice(6)) : 0;
          if (phase && tags.includes("needs_cuba_free") && !tags.includes("needs_ven_free")) {
            expect(row.cubaPhase || 0).toBe(phase);
            expect(phase).toBeGreaterThanOrEqual(lastCuba);
            expect(phase - lastCuba).toBeLessThanOrEqual(1);
            lastCuba = Math.max(lastCuba, phase);
          }
          if (phase && tags.includes("needs_ven_free") && !tags.includes("needs_cuba_free")) {
            expect(row.venPhase || 0).toBe(phase);
            expect(phase).toBeGreaterThanOrEqual(lastVen);
            expect(phase - lastVen).toBeLessThanOrEqual(1);
            lastVen = Math.max(lastVen, phase);
          }
        }
      }
    }
  });

  it("stops old-regime cards after freedom and keeps exclusive groups", { timeout: 30000 }, () => {
    for (let seed = 1; seed <= 20; seed++) {
      const match = createMatch({
        mode: "sp",
        era: "modern",
        playerPower: "usa",
        opponentPower: "prc",
        seed: seed * 23,
        vsAi: true,
        trackForce: "standard",
        impeachmentMode: "off",
      });
      const seen = play(match, match.maxTurns);
      const ids = seen.map((row) => row.id);
      expect(ids.filter((id) => (HAVANA_STRIKE_IDS as readonly string[]).includes(id)).length).toBeLessThanOrEqual(1);
      expect(ids.filter((id) => (LEAFLET_FLIGHT_IDS as readonly string[]).includes(id)).length).toBeLessThanOrEqual(1);
      const cubaFreeAt = seen.find((row) => row.cubaFree)?.turn;
      const venFreeAt = seen.find((row) => row.venFree)?.turn;
      if (cubaFreeAt) {
        expect(seen.filter((row) => row.turn >= cubaFreeAt && (SUNRISE_OLD_CUBA_IDS as readonly string[]).includes(row.id))).toHaveLength(0);
      }
      if (venFreeAt) {
        expect(seen.filter((row) => row.turn >= venFreeAt && (SUNRISE_OLD_VEN_IDS as readonly string[]).includes(row.id))).toHaveLength(0);
      }
    }
  });

  it("preserves Sunrise state across save and reload, and stays quiet when disabled", () => {
    const match = createMatch({
      mode: "sp",
      era: "openworld",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 44,
      vsAi: true,
      maxTurns: 14,
      impeachmentMode: "off",
    });
    play(match, 8);
    const saved = migrateMatch(JSON.parse(JSON.stringify(match)));
    expect(saved.sunrise?.cubaFree).toBe(match.sunrise?.cubaFree);
    expect(saved.sunrise?.venFree).toBe(match.sunrise?.venFree);
    expect(saved.sunrise?.cubaPhase).toBe(match.sunrise?.cubaPhase);
    expect(saved.sunrise?.venPhase).toBe(match.sunrise?.venPhase);
    expect(saved.sunrise?.primary).toBe(match.sunrise?.primary);
    expect(saved.crisis?.id).toBe(match.crisis?.id);

    const off = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 44,
      vsAi: true,
      trackForce: "standard",
      enableSunrise: false,
      impeachmentMode: "off",
    });
    const seen = play(off, off.maxTurns);
    expect(seen.some((row) => SR.some((card) => card.id === row.id))).toBe(false);
    expect(off.sunrise?.cubaFree).toBe(false);
    expect(off.sunrise?.venFree).toBe(false);
  });
});
