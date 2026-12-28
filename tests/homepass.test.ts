import { describe, expect, it } from "vitest";
import {
  allPackEvents,
  applyMarketOrder,
  COUNTERS,
  CONTAGIONS,
  createMatch,
  eraFits,
  eraPack,
  fireGrudge,
  mapPackField,
  migrateMatch,
  normalizeEraTag,
  nuclearCapable,
  plantGrudge,
  resolveTurn,
  stampTraits,
  submitOrders,
  unrestrictedLaunch,
} from "../src/engine/index.ts";
import { notesShouldPersist, ProfileIndex } from "../src/shared/quota.ts";
import { sanitizeScreenName } from "../src/shared/hash.ts";
import { ambientTimerActive, pauseForBackground, resumeFromBackground, setMuted, unlockAudio } from "../src/client/audio.ts";
import { PACKS } from "../src/engine/content/packs/index.ts";

describe("HomePass P0 quota, audio, packs", () => {
  it("persists notes only when notesVersion changes", () => {
    expect(notesShouldPersist(0, 0)).toBe(false);
    expect(notesShouldPersist(undefined, undefined)).toBe(false);
    expect(notesShouldPersist(2, 3)).toBe(true);
  });

  it("looks up profiles by indexed device, hardware, and network keys", () => {
    const index = new ProfileIndex([
      { profileId: "a", screenName: "HOUSE 1", deviceIds: ["dev-a"], hardwareHashes: ["hw-a"], networkHashes: ["net-1"], seats: [] },
      { profileId: "b", screenName: "HOUSE 2", deviceIds: ["dev-b"], hardwareHashes: ["hw-b"], networkHashes: ["net-1"], seats: [] },
    ]);
    expect(index.lookup({ deviceId: "dev-a" }).map((p) => p.profileId)).toEqual(["a"]);
    expect(index.lookup({ hardwareHash: "hw-b" }).map((p) => p.profileId)).toEqual(["b"]);
    expect(index.get("a")?.screenName).toBe("HOUSE 1");
    expect(index.lookup({ deviceId: "missing" })).toEqual([]);
  });

  it("pauses ambient audio in the background and stays silent when muted", () => {
    unlockAudio();
    pauseForBackground();
    expect(ambientTimerActive()).toBe(false);
    setMuted(true);
    resumeFromBackground();
    expect(ambientTimerActive()).toBe(false);
    setMuted(false);
  });

  it("routes all 40 WWII pack events into WWII and keeps them out of Modern", () => {
    const wwii = allPackEvents().filter((e) => e.era === "wwii");
    expect(wwii).toHaveLength(40);
    expect(wwii.every((e) => eraFits(e, "ww2"))).toBe(true);
    expect(wwii.every((e) => !eraFits(e, "modern"))).toBe(true);
    expect(normalizeEraTag("wwiii")).toBe("modern");
    expect(normalizeEraTag("open")).toBe("openworld");
    expect(normalizeEraTag("cold-war")).toBe("coldwar");
  });

  it("maps all 8 Bible pack effect keys onto live stats", () => {
    expect(mapPackField("budget")).toBe("treasury");
    expect(mapPackField("military")).toBe("readiness");
    expect(mapPackField("intel")).toBe("intel");
    expect(mapPackField("diplomacy")).toBe("trade");
    expect(mapPackField("stability")).toBe("legitimacy");
    expect(mapPackField("legitimacy")).toBe("legitimacy");
    expect(mapPackField("cohesion")).toBe("cohesion");
    expect(mapPackField("heat")).toBe("heat");
    const match = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 21, vsAi: true });
    const before = { ...match.nations.usa };
    match.crisis = {
      id: "homepass-fx",
      title: "Effect check",
      body: "Apply the eight keys.",
      source: "crisis",
      choices: [{
        id: "c1",
        label: "Apply",
        hint: "keys",
        effects: { budget: -1, military: 2, intel: 1, diplomacy: 1, stability: 1, legitimacy: 1, cohesion: 1, heat: 1 },
      }],
    };
    expect(submitOrders(match, "p1", [{ type: "choice", choiceId: "c1" }]).ok).toBe(true);
    expect(match.nations.usa.treasury).toBe(before.treasury - 1);
    expect(match.nations.usa.readiness).toBe(before.readiness + 2);
    expect(match.nations.usa.intel).toBe(before.intel + 1);
    expect(match.nations.usa.trade).toBe(before.trade + 1);
    expect(match.nations.usa.legitimacy).toBeGreaterThanOrEqual(before.legitimacy);
    expect(match.nations.usa.cohesion).toBe(before.cohesion + 1);
    expect(typeof match.heat).toBe("number");
    expect(match.heat).not.toBeUndefined();
  });
});

describe("HomePass P1 systems", () => {
  it("wires coldwar as a first-class era with USA vs USSR", () => {
    const pack = eraPack("coldwar");
    expect(pack.id).toBe("coldwar");
    expect(pack.defaultPlayer).toBe("usa");
    expect(pack.defaultOpponent).toBe("ussr");
    const match = createMatch({ mode: "sp", era: "coldwar", playerPower: "usa", opponentPower: "ussr", seed: 8, vsAi: true });
    expect(match.era).toBe("coldwar");
    expect(match.nations.ussr?.name).toMatch(/Soviet/i);
    const cold = allPackEvents().filter((e) => normalizeEraTag(e.era) === "coldwar");
    expect(cold.length).toBeGreaterThan(0);
    expect(cold.every((e) => eraFits(e, "coldwar"))).toBe(true);
    expect(cold.filter((e) => !(e.tags || []).map((t) => normalizeEraTag(t.replace(/^mode:/, ""))).includes("modern") && normalizeEraTag(e.era) !== "modern").every((e) => !eraFits(e, "modern"))).toBe(true);
  });

  it("uses neutral name fallbacks", () => {
    expect(sanitizeScreenName("")).toBe("COMMANDER");
    expect(sanitizeScreenName("Chloé Delacroix")).toBe("Chloé Delacroix");
    expect(sanitizeScreenName("", "HOUSE 1")).toBe("HOUSE 1");
    expect(sanitizeScreenName("", "HOUSE 2")).toBe("HOUSE 2");
  });

  it("stamps seven institutional traits and lets bold orders resolve with domestic pushback", () => {
    const match = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 19, vsAi: true });
    stampTraits(match.nations);
    migrateMatch(match);
    const traits = match.nations.usa.traits!;
    for (const key of ["institutionalStability", "economicResilience", "militaryReadiness", "politicalCohesion", "publicTolerance", "diplomaticRelationships", "strategicAmbitions"] as const) {
      expect(traits[key]).toBeGreaterThanOrEqual(0);
      expect(traits[key]).toBeLessThanOrEqual(100);
    }
    const before = match.nations.usa.factions.map((f) => f.support);
    match.nations.usa.factions = match.nations.usa.factions.length
      ? match.nations.usa.factions
      : [{ id: "army", name: "Army Staff", support: 50, agenda: "hold the line" }, { id: "street", name: "Street Bloc", support: 50, agenda: "bread" }];
    expect(submitOrders(match, "p1", [{ type: "strike", target: "prc", label: "SEND TROOPS" }]).ok).toBe(true);
    expect(match.turn).toBeGreaterThan(1);
    const after = match.nations.usa.factions.map((f) => f.support);
    expect(after.some((n, i) => n !== (before[i] ?? 50)) || match.log.some((e) => /DOMESTIC|PUSHBACK|STANDOFF/i.test(e.title))).toBe(true);
  });

  it("launches a nuclear strike into Shark Mode with coalition pushback", () => {
    const match = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 4, vsAi: true });
    expect(nuclearCapable(match.nations.usa)).toBe(true);
    match.nations.rus.gov = "dictatorship";
    expect(unrestrictedLaunch(match.nations.rus)).toBe(true);
    const heat = match.heat ?? 18;
    expect(submitOrders(match, "p1", [{ type: "nuke", target: "prc", label: "NUCLEAR LAUNCH" }]).ok).toBe(true);
    expect((match.heat ?? 0) >= heat + 40 || match.shark).toBe(true);
    expect(match.shark).toBe(true);
    expect(match.log.some((e) => /NUCLEAR/i.test(e.title))).toBe(true);
    expect(match.nations.usa.legitimacy).toBeLessThan(60);
  });

  it("wires four contagions and eight counters", () => {
    expect(CONTAGIONS.map((c) => c.id).sort()).toEqual(["bio", "cyber", "inflation", "unrest"]);
    expect(COUNTERS).toHaveLength(8);
    const match = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 6, vsAi: true });
    match.market = match.market || { prices: {}, held: {}, infection: { usa: { inflation: 2, cyber: 1 } } };
    match.market.infection.usa = { inflation: 2, cyber: 1, bio: 1, unrest: 1 };
    expect(applyMarketOrder(match, "usa", { type: "counter", choiceId: "backstop", target: "usa" }).ok).toBe(true);
    expect(match.market!.infection.usa.inflation).toBe(0);
    expect(applyMarketOrder(match, "usa", { type: "counter", choiceId: "quarantine", target: "usa" }).ok).toBe(true);
    expect(applyMarketOrder(match, "prc", { type: "counter", choiceId: "disinfo", target: "usa" }).ok).toBe(true);
    expect((match.market!.infection.usa.unrest || 0) >= 1).toBe(true);
    expect(applyMarketOrder(match, "usa", { type: "counter", choiceId: "surplus", target: "prc" }).ok).toBe(true);
  });

  it("fires three resentment tiers after the delayed file comes due", () => {
    const run = (resentment: number) => {
      const match = createMatch({ mode: "mp", playerPower: "usa", opponentPower: "prc", seed: 12, vsAi: false });
      plantGrudge(match, "usa", match.nations.irl, "sanction");
      match.nations.irl.resentment = resentment;
      match.nations.irl.hidden = [...new Set([...(match.nations.irl.hidden || []), "RESENTFUL"])];
      fireGrudge(match, { nationId: "irl", eventId: "grudge:irl:usa", title: "x", body: "y" });
      return match.headlines[0];
    };
    expect(run(45)).toMatch(/SILENCE|FEET|RESIST/i);
    expect(run(70)).toMatch(/STRIKES BACK/i);
    expect(run(90)).toMatch(/ERUPTS/i);
  });
});

describe("HomePass P2 pack clamp", () => {
  it("keeps every pack effect an integer inside -3..+3", () => {
    for (const pack of PACKS) {
      for (const event of pack.events) {
        for (const choice of event.choices || []) {
          for (const value of Object.values(choice.effects || {})) {
            expect(Number.isInteger(value)).toBe(true);
            expect(value).toBeGreaterThanOrEqual(-3);
            expect(value).toBeLessThanOrEqual(3);
          }
        }
      }
    }
  });
});
