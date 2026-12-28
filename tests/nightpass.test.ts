import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CONTAGIONS,
  COUNTERS,
  allPackEvents,
  applyMarketOrder,
  createMatch,
  eraFits,
  infectionActive,
  normalizeEraTag,
  publicView,
  stampMarkets,
  submitOrders,
} from "../src/engine/index.ts";
import { assignVisitorHandle, GEO_SALT, persistScreenName, PRIMARY_HANDLES, primarySlotFromGeo, SCIFI_HANDLES } from "../src/shared/callsigns.ts";
import { sha256Hex, sanitizeScreenName } from "../src/shared/hash.ts";
import { pickIdentifyResult, rankMatches, seatsForDevice, signalFingerprint, type ProfileRecord } from "../src/shared/identity.ts";

const MATCHING_COUNTER: Record<string, string> = {
  cyber: "firewall",
  bio: "vaccines",
  unrest: "border",
  inflation: "backstop",
};

function playMatch(seed: number) {
  const match = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed, vsAi: true });
  while (match.phase !== "over" && match.turn <= match.maxTurns) {
    const crisis = match.crisis?.choices[0]?.id;
    const orders = crisis ? [{ type: "choice" as const, choiceId: crisis }] : [{ type: "negotiate" as const }];
    if (!submitOrders(match, "p1", orders).ok) break;
  }
  return match;
}

function infectedIds(match: ReturnType<typeof createMatch>) {
  return Object.entries(match.market?.infection || {}).filter(([, bag]) => Object.values(bag).some((n) => (n || 0) > 0));
}

describe("Night Pass 2 contagion rebalance", () => {
  it("keeps spontaneous outbreaks rare across full simulated matches", { timeout: 60000 }, () => {
    let outbreaks = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const match = playMatch(seed);
      if (match.market?.spontaneousUsed) outbreaks += 1;
    }
    expect(outbreaks / 200).toBeLessThan(0.15);
  });

  it("starts localized, keeps outbreak headlines, and emits a global alert payload", () => {
    const match = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 42, vsAi: true });
    stampMarkets(match);
    match.market!.spontaneousRolled = true;
    match.market!.spontaneousArmed = true;
    while (match.turn < 3 && !match.market?.spontaneousUsed) {
      const crisis = match.crisis?.choices[0]?.id;
      submitOrders(match, "p1", crisis ? [{ type: "choice", choiceId: crisis }] : [{ type: "negotiate" }]);
    }
    expect(match.market?.spontaneousUsed).toBe(true);
    expect(infectedIds(match)).toHaveLength(1);
    expect(match.headlines.some((h) => /PULSE LIGHTS UP/.test(h))).toBe(true);
    const view = publicView(match, "TEST", "usa");
    expect(view.market?.alert?.kind).toBe("outbreak");
    expect(view.market?.alert?.headline).toMatch(/PULSE LIGHTS UP/);
    expect(view.market?.alert?.originName).toBeTruthy();
    const rival = publicView(match, "TEST", "prc");
    expect(rival.market?.alert?.headline).toBe(view.market?.alert?.headline);
  });

  it("lets matching counters contain outbreaks in the strong majority of cases", { timeout: 30000 }, () => {
    let contained = 0;
    const trials = 40;
    for (let i = 0; i < trials; i++) {
      const match = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 100 + i, vsAi: false });
      stampMarkets(match);
      match.market!.spontaneousRolled = true;
      match.market!.spontaneousArmed = true;
      while (match.turn < 4 && !match.market?.spontaneousUsed) {
        submitOrders(match, "p1", [{ type: "negotiate" }]);
        submitOrders(match, "p2", [{ type: "negotiate" }]);
      }
      expect(match.market?.spontaneousUsed).toBe(true);
      for (let step = 0; step < 4 && infectionActive(match); step++) {
        for (const [nationId, bag] of infectedIds(match)) {
          for (const contagion of CONTAGIONS) {
            if ((bag[contagion.id] || 0) <= 0) continue;
            applyMarketOrder(match, "usa", { type: "counter", choiceId: MATCHING_COUNTER[contagion.id], target: nationId });
          }
        }
        submitOrders(match, "p1", [{ type: "negotiate" }]);
        submitOrders(match, "p2", [{ type: "negotiate" }]);
      }
      if (!infectionActive(match)) contained += 1;
      expect(match.market?.spontaneousUsed).toBe(true);
    }
    expect(contained / trials).toBeGreaterThanOrEqual(0.8);
    expect(COUNTERS.some((c) => c.id === "firewall")).toBe(true);
  });

  it("does not respawn a spontaneous outbreak after containment", () => {
    const match = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 77, vsAi: false });
    stampMarkets(match);
    match.market!.spontaneousRolled = true;
    match.market!.spontaneousArmed = true;
    while (match.turn < 4 && !match.market?.spontaneousUsed) {
      submitOrders(match, "p1", [{ type: "negotiate" }]);
      submitOrders(match, "p2", [{ type: "negotiate" }]);
    }
    const origin = infectedIds(match)[0];
    const kind = CONTAGIONS.find((c) => (origin?.[1][c.id] || 0) > 0)?.id || "cyber";
    submitOrders(match, "p1", [
      { type: "negotiate" },
      { type: "counter", choiceId: MATCHING_COUNTER[kind], target: origin?.[0] || "usa" },
    ]);
    submitOrders(match, "p2", [{ type: "negotiate" }]);
    expect(infectionActive(match)).toBe(false);
    expect(match.headlines.some((h) => /CONTAINED|BURNED OUT/.test(h))).toBe(true);
    expect(match.market?.alert?.kind === "contained" || match.market?.alert?.kind === "burnout").toBe(true);
    match.market!.spontaneousArmed = true;
    for (let i = 0; i < 4 && match.phase !== "over"; i++) {
      submitOrders(match, "p1", [{ type: "negotiate" }]);
      submitOrders(match, "p2", [{ type: "negotiate" }]);
    }
    expect(match.market?.spontaneousUsed).toBe(true);
    expect(infectionActive(match)).toBe(false);
  });
});

describe("Night Pass 2 automagic identity", () => {
  it("ships 200 unique sci-fi handles and never assigns COMMANDER to a new visitor", () => {
    expect(SCIFI_HANDLES).toHaveLength(200);
    expect(new Set(SCIFI_HANDLES).size).toBe(200);
    expect(SCIFI_HANDLES.every((name) => sanitizeScreenName(name) === name)).toBe(true);
    const taken: string[] = [];
    for (let i = 0; i < 40; i++) {
      const handle = assignVisitorHandle({ requested: "", taken, seed: i * 17 + 3 });
      expect(handle).not.toBe("COMMANDER");
      expect(SCIFI_HANDLES).toContain(handle);
      taken.push(handle);
    }
    expect(assignVisitorHandle({ requested: "COMMANDER", taken: [], seed: 9 })).not.toBe("COMMANDER");
    expect(assignVisitorHandle({ requested: "HOUSE 1", taken: [], seed: 9 })).not.toBe("HOUSE 1");
  });

  it("keeps a chosen rename and ignores a generic overwrite", () => {
    const created = assignVisitorHandle({ requested: "", taken: [], seed: 4 });
    const renamed = persistScreenName("Night Watch", created);
    expect(renamed).toBe("Night Watch");
    expect(persistScreenName("HOUSE 1", renamed)).toBe("Night Watch");
    expect(persistScreenName("COMMANDER", renamed)).toBe("Night Watch");
  });

  it("auto-assigns JON and NATE from salted geo hashes without leaking seat tokens or storing plaintext places", async () => {
    const slotA = await sha256Hex(`${GEO_SALT}|aa:bb:cc`);
    const slotB = await sha256Hex(`${GEO_SALT}|dd:ee:ff`);
    const hints = `A:${slotA},B:${slotB}`;
    expect(primarySlotFromGeo(slotA, hints)).toBe("A");
    expect(primarySlotFromGeo(slotB, hints)).toBe("B");
    expect(assignVisitorHandle({ slot: "A" })).toBe(PRIMARY_HANDLES.A);
    expect(assignVisitorHandle({ slot: "B" })).toBe(PRIMARY_HANDLES.B);
    const jon: ProfileRecord = {
      profileId: "p-jon",
      screenName: "JON",
      deviceIds: ["dev-jon"],
      hardwareHashes: ["hw-jon"],
      networkHashes: ["net-jon"],
      signalHashes: ["sig-jon"],
      seats: [{ code: "ROOM1", seat: "p1", token: "tok-jon", playerId: "p1" }],
    };
    const ranked = rankMatches({ deviceId: "fresh-browser", hardwareHash: "other", networkHash: "net-jon", signalHash: "sig-jon" }, [jon]);
    expect(pickIdentifyResult(ranked).auto?.screenName).toBe("JON");
    expect(ranked[0].seats.every((s) => !s.token)).toBe(true);
    const stranger: ProfileRecord = { ...jon, profileId: "p-other", screenName: "Vaelen Korr", deviceIds: ["dev-other"], seats: [{ code: "ROOM1", seat: "p2", token: "tok-other", playerId: "p2" }] };
    const collide = rankMatches({ deviceId: "fresh-browser", hardwareHash: "other-hw", networkHash: "net-jon", signalHash: "sig-jon" }, [stranger]);
    expect(pickIdentifyResult(collide).auto).toBeNull();
    expect(seatsForDevice(jon, "fresh-browser").every((s) => !s.token)).toBe(true);
    expect(seatsForDevice(jon, "dev-jon")[0].token).toBe("tok-jon");
    const source = [
      readFileSync("src/shared/callsigns.ts", "utf8"),
      readFileSync("worker/index.ts", "utf8"),
      readFileSync("src/server/index.ts", "utf8"),
    ].join("\n");
    expect(source).not.toMatch(/AUTO_HANDLE_GEO_HINTS\s*[:=]\s*["'][^"']+:[^"']+:[^"']+/);
    expect(signalFingerprint({ width: 390, height: 844, platform: "ios", tz: "UTC", lang: "en", touch: true })).toContain("UTC");
  });
});

describe("Night Pass 2 Cold War filter", () => {
  it("keeps coldwar pack events in coldwar and out of modern unless tagged modern", () => {
    const cold = allPackEvents().filter((e) => normalizeEraTag(e.era) === "coldwar");
    expect(cold.length).toBeGreaterThanOrEqual(59);
    expect(cold.every((e) => eraFits(e, "coldwar"))).toBe(true);
    const leaked = cold.filter((e) => {
      const tags = (e.tags || []).map((t) => normalizeEraTag(t.replace(/^mode:/, "")));
      return eraFits(e, "modern") && !tags.includes("modern") && normalizeEraTag(e.era) !== "modern";
    });
    expect(leaked).toEqual([]);
  });
});
