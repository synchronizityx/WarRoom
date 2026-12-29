import { describe, expect, it } from "vitest";
import {
  allPackEvents,
  canonicalNationId,
  createMatch,
  eraFits,
  isOpposingThumbsCard,
  playMatchTurns,
  reachablePackEvents,
} from "../src/engine/index.ts";

const THUMB_IDS = Array.from({ length: 26 }, (_, i) => `EXT_${841 + i}`);

function snapshot(match: ReturnType<typeof createMatch>) {
  const copy = JSON.parse(JSON.stringify(match));
  if (copy.patch4e) {
    delete copy.patch4e.matchStartedAt;
    delete copy.patch4e.turnOpenedAt;
    delete copy.patch4e.pausedMs;
    delete copy.patch4e.playerClockMs;
    delete copy.patch4e.pauseStartedAt;
  }
  delete copy.id;
  return copy;
}

describe("Patch 5 Cinderwake Step 1 QA bugfixes", () => {
  it("normalizes era key 1776 to revwar instead of Modern", () => {
    const named = createMatch({
      mode: "sp",
      era: "1776",
      playerPower: "patriots",
      opponentPower: "crown",
      seed: 21,
      vsAi: true,
    });
    const canonical = createMatch({
      mode: "sp",
      era: "revwar",
      playerPower: "patriots",
      opponentPower: "crown",
      seed: 21,
      vsAi: true,
    });
    expect(named.era).toBe("revwar");
    expect(named.maxTurns).toBe(10);
    expect(named.era).toBe(canonical.era);
    expect(named.maxTurns).toBe(canonical.maxTurns);
    expect(named.players[0].power).toBe("patriots");
  });

  it("honours an explicit maxTurns and clamps it to 6-24", () => {
    const custom = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 8,
      vsAi: true,
      maxTurns: 16,
    });
    expect(custom.maxTurns).toBe(16);
    const low = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 8,
      vsAi: true,
      maxTurns: 2,
    });
    expect(low.maxTurns).toBe(6);
    const high = createMatch({
      mode: "sp",
      era: "openworld",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 8,
      vsAi: true,
      maxTurns: 40,
    });
    expect(high.maxTurns).toBe(24);
    const fallback = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 8,
      vsAi: true,
    });
    expect(fallback.maxTurns).toBe(12);
  });

  it("maps power alias ind to the same India seat as india", () => {
    expect(canonicalNationId("ind")).toBe("india");
    expect(canonicalNationId("IND")).toBe("india");
    expect(canonicalNationId("uk")).toBe("gbr");
    expect(canonicalNationId("ger")).toBe("deu");
    const aliased = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "prc",
      opponentPower: "ind",
      seed: 44,
      vsAi: true,
    });
    const named = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "prc",
      opponentPower: "india",
      seed: 44,
      vsAi: true,
    });
    expect(aliased.players[1].power).toBe("india");
    expect(aliased.players[1].power).toBe(named.players[1].power);
    const ww2 = createMatch({
      mode: "sp",
      era: "ww2",
      playerPower: "usa",
      opponentPower: "ger",
      seed: 9,
      vsAi: true,
    });
    expect(ww2.players[1].power).toBe("ger");
  });

  it("keeps EXT_841-866 out of every era except Open World and still loads era decks", () => {
    const thumbs = allPackEvents().filter((event) => THUMB_IDS.includes(event.id));
    expect(thumbs).toHaveLength(26);
    for (const event of thumbs) {
      expect(isOpposingThumbsCard(event)).toBe(true);
      expect(eraFits(event, "openworld")).toBe(true);
      expect(eraFits(event, "modern")).toBe(false);
      expect(eraFits(event, "revwar")).toBe(false);
    }
    for (const era of ["modern", "openworld", "revwar"] as const) {
      const match = createMatch({
        mode: "sp",
        era,
        playerPower: era === "revwar" ? "patriots" : "usa",
        opponentPower: era === "revwar" ? "crown" : "prc",
        seed: 17,
        vsAi: true,
        trackForce: era === "modern" ? "standard" : undefined,
      });
      match.turn = 4;
      const ids = reachablePackEvents(match).map((event) => event.id);
      expect(ids.length).toBeGreaterThan(20);
      if (era !== "openworld") {
        expect(ids.some((id) => THUMB_IDS.includes(id))).toBe(false);
      }
    }
  });

  it("replays the same seed to the same gameplay state", () => {
    const opts = {
      mode: "sp" as const,
      era: "modern" as const,
      playerPower: "usa",
      opponentPower: "prc",
      seed: 101,
      vsAi: true,
      trackForce: "standard",
    };
    const a = createMatch(opts);
    const b = createMatch(opts);
    expect(playMatchTurns(a, 6, "high").ok).toBe(true);
    expect(playMatchTurns(b, 6, "high").ok).toBe(true);
    expect(snapshot(a)).toEqual(snapshot(b));
  });
});
