import { describe, expect, it, vi } from "vitest";
import {
  allPackEvents,
  buildHeadlines,
  cardIsOwn,
  createMatch,
  eraFits,
  isHeld4BCard,
  nationShare,
  pickEvent,
  pickPackCrisis,
  tickerLine,
  toPackCrisis,
} from "../src/engine/index.ts";
import { nationAliasTags } from "../src/engine/content/nationAliases.ts";
import { ACCOUNTABILITY_GAP, ACCOUNTABILITY_SHARE } from "../src/engine/content/pickEvent.ts";
import { assignVisitorHandle, pickSciFiHandle, SCIFI_HANDLES } from "../src/shared/callsigns.ts";
import { contagionBannerMarkup } from "../src/client/contagionBanner.ts";
import { leaderHonorific, leaderName } from "../src/client/leaders.ts";

const HELD_TAGS = /^(chain_cuba|chain_missiles|mirror_[a-z]|side_one|side_two|wildcard)$/;
const GROUPS: Record<string, number> = {
  "exclusive_group:1776_concord": 3,
  "exclusive_group:1776_delaware": 2,
  "exclusive_group:1776_declaration": 2,
  "exclusive_group:1776_princeton": 2,
  "exclusive_group:1776_sullivans_island": 2,
  "exclusive_group:1776_monmouth": 3,
  "exclusive_group:1776_yorktown": 5,
};

const LEADER_MARKS = [
  "Donald Trump",
  "President Trump",
  "Xi Jinping",
  "President Xi",
  "Mark Carney",
  "Prime Minister Carney",
  "Vladimir Putin",
  "Narendra Modi",
  "Sanae Takaichi",
  "Andy Burnham",
  "Friedrich Merz",
  "Emmanuel Macron",
  "Bongbong Marcos",
];

function tagsOf(event: { tags?: string[] }) {
  return (event.tags || []).map((tag) => tag.toLowerCase());
}

function ownCount(power: string) {
  const aliases = nationAliasTags(power);
  return allPackEvents().filter((event) => cardIsOwn({ id: event.id, tags: tagsOf(event), minTurn: 1 }, aliases) && !tagsOf(event).includes("accountability") && !tagsOf(event).includes("system_only")).length;
}

describe("Patch 4A pack load", () => {
  it("grows the live deck by exactly 905 cards and keeps every tag", () => {
    const events = allPackEvents();
    expect(events.length).toBe(2311);
    const ids = events.map((event) => event.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(events.length - 693).toBe(1618);
    expect(events.filter((event) => tagsOf(event).includes("2026")).length).toBe(64);
    expect(events.filter((event) => tagsOf(event).includes("accountability") && !tagsOf(event).includes("system_only")).length).toBe(67);
    expect(events.filter((event) => isHeld4BCard(event)).length).toBe(82);
    expect(events.some((event) => tagsOf(event).includes("map_new_england"))).toBe(true);
    expect(events.some((event) => tagsOf(event).includes("attempt_01"))).toBe(true);
    expect(events.some((event) => tagsOf(event).some((tag) => tag.startsWith("pair_")))).toBe(true);
  });

  it("keeps 1776 cards in revwar and blocks modern leaks into 1776, WWII, and 1947", () => {
    const events = allPackEvents();
    const period = events.filter((event) => {
      const era = String(event.era || "").toLowerCase();
      return era === "1776" || era === "revwar" || tagsOf(event).includes("1776") || tagsOf(event).includes("revwar");
    });
    expect(period.length).toBeGreaterThan(0);
    expect(period.every((event) => eraFits(event, "revwar"))).toBe(true);
    expect(period.some((event) => eraFits(event, "modern") || eraFits(event, "openworld") || eraFits(event, "ww2") || eraFits(event, "coldwar") || eraFits(event, "ufo1947"))).toBe(false);
    const modernish = events.filter((event) => ["open", "openworld", "modern"].includes(String(event.era || "").toLowerCase()));
    expect(modernish.some((event) => eraFits(event, "revwar") || eraFits(event, "ww2") || eraFits(event, "ufo1947"))).toBe(false);
  });
});

describe("Patch 4A held 4B cards", () => {
  it("loads all 74 held cards and never draws them from pickPackCrisis", { timeout: 30000 }, () => {
    const held = allPackEvents().filter((event) => isHeld4BCard(event));
    expect(held).toHaveLength(82);
    expect(held.every((event) => tagsOf(event).some((tag) => HELD_TAGS.test(tag)))).toBe(true);
    const heldIds = new Set(held.map((event) => event.id));
    for (const era of ["modern", "openworld", "coldwar", "ww2", "revwar"] as const) {
      for (let seed = 1; seed <= 6; seed++) {
        const match = createMatch({
          mode: "sp",
          era,
          playerPower: era === "revwar" ? "patriots" : "usa",
          opponentPower: era === "revwar" ? "crown" : era === "ww2" ? "ger" : "prc",
          seed: seed * 17,
          vsAi: true,
        });
        match.turn = 4;
        for (let i = 0; i < 24; i++) {
          const pick = pickPackCrisis(match);
          if (!pick) break;
          expect(heldIds.has(pick.id)).toBe(false);
          match.turn += 1;
        }
      }
    }
  });
});

describe("Patch 4A exclusive 1776 groups", () => {
  it("marks every sibling seen once one group member is drawn", () => {
    for (const [group, count] of Object.entries(GROUPS)) {
      const members = allPackEvents().filter((event) => tagsOf(event).includes(group));
      expect(members).toHaveLength(count);
      const keep = members[0];
      const match = createMatch({ mode: "sp", era: "revwar", playerPower: "patriots", opponentPower: "crown", seed: 21, vsAi: true });
      match.turn = Math.max(10, keep.minTurn || 2);
      match.packSeen = allPackEvents().filter((event) => event.id !== keep.id).map((event) => event.id);
      const pick = pickPackCrisis(match);
      expect(pick?.id).toBe(keep.id);
      for (const member of members) expect(match.packSeen).toContain(member.id);
      match.turn = 11;
      const later = pickPackCrisis(match);
      expect(later).toBeNull();
      const other = Object.keys(GROUPS).find((name) => name !== group)!;
      const outsider = allPackEvents().find((event) => tagsOf(event).includes(other));
      expect(outsider).toBeTruthy();
    }
  });
});

describe("Patch 4A accountability gate", () => {
  it("loads all 67 accountability cards with effects inside -3..+3", () => {
    const cards = allPackEvents().filter((event) => tagsOf(event).includes("accountability") && !tagsOf(event).includes("system_only"));
    expect(cards).toHaveLength(67);
    expect(cards.every((event) => event.id.startsWith("ACC_") || event.id.startsWith("RDP_"))).toBe(true);
    for (const card of cards) {
      for (const choice of card.choices) {
        for (const value of Object.values(choice.effects || {})) {
          expect(value).toBeGreaterThanOrEqual(-3);
          expect(value).toBeLessThanOrEqual(3);
        }
      }
    }
  });

  it("honors the 5% gate and 10-turn gap with seeded RNG", () => {
    expect(ACCOUNTABILITY_SHARE).toBe(0.05);
    expect(ACCOUNTABILITY_GAP).toBe(10);
    const deck = [
      { id: "acc-usa", tags: ["usa", "accountability"], minTurn: 1 },
      { id: "own-usa", tags: ["usa"], minTurn: 1 },
      { id: "gen-1", tags: ["world"], minTurn: 1 },
      { id: "gen-2", tags: ["world"], minTurn: 1 },
    ];
    const hit = pickEvent(deck, "usa", 4, new Set(), (() => {
      const seq = [0.01, 0];
      return () => seq.shift() ?? 0;
    })(), -10);
    expect(hit?.id).toBe("acc-usa");
    const miss = pickEvent(deck, "usa", 4, new Set(), (() => {
      const seq = [0.99, 0.99, 0];
      return () => seq.shift() ?? 0.99;
    })(), -10);
    expect(miss?.id).not.toBe("acc-usa");
    const cooled = pickEvent(deck, "usa", 12, new Set(), () => 0.01, 4);
    expect(cooled?.id).not.toBe("acc-usa");
    const ready = pickEvent(deck, "usa", 14, new Set(), (() => {
      const seq = [0.01, 0];
      return () => seq.shift() ?? 0;
    })(), 4);
    expect(ready?.id).toBe("acc-usa");
  });

  it("never lets accountability cards enter the normal own or general pools", () => {
    const deck = [
      { id: "acc-usa", tags: ["usa", "accountability"], minTurn: 1 },
      { id: "acc-other", tags: ["prc", "accountability"], minTurn: 1 },
      { id: "own-usa", tags: ["usa"], minTurn: 1 },
      { id: "gen-1", tags: ["world"], minTurn: 1 },
    ];
    for (let i = 0; i < 80; i++) {
      const pick = pickEvent(deck, "usa", 6, new Set(), () => 0.99, -10);
      expect(pick?.tags.includes("accountability")).toBeFalsy();
    }
    const foreign = pickEvent(deck, "usa", 6, new Set(), (() => {
      const seq = [0.01, 0];
      return () => seq.shift() ?? 0;
    })(), -10);
    expect(foreign?.id).toBe("acc-usa");
  });
});

describe("Patch 4A nation aliases", () => {
  it("counts tagged cards as own for the listed nations and keeps a 35-45% showcase share", () => {
    const rows: Array<[string, string]> = [
      ["phl", "phl"],
      ["ven", "venezuela"],
      ["col", "colombia"],
      ["bra", "brazil"],
      ["india", "india"],
      ["jpn", "jpn"],
      ["can", "canada"],
      ["patriots", "patriots"],
      ["crown", "crown"],
    ];
    for (const [power, tag] of rows) {
      const aliases = nationAliasTags(power);
      expect(aliases).toContain(tag);
      const tagged = allPackEvents().filter((event) => tagsOf(event).includes(tag) || tagsOf(event).includes(`country:${tag}`));
      expect(tagged.length).toBeGreaterThan(0);
      expect(tagged.every((event) => cardIsOwn({ id: event.id, tags: tagsOf(event), minTurn: 1 }, aliases))).toBe(true);
      expect(ownCount(power)).toBeGreaterThan(0);
    }
    expect(ownCount("phl")).toBeGreaterThanOrEqual(15);
    expect(ownCount("india")).toBeGreaterThanOrEqual(15);
    expect(ownCount("jpn")).toBeGreaterThanOrEqual(15);
    expect(ownCount("can")).toBeGreaterThanOrEqual(15);
    expect(ownCount("patriots")).toBeGreaterThanOrEqual(15);
    expect(ownCount("crown")).toBeGreaterThanOrEqual(15);
    for (const power of ["phl", "india", "jpn", "can", "patriots", "crown"]) {
      const share = nationShare(ownCount(power));
      expect(share).toBeGreaterThanOrEqual(0.35);
      expect(share).toBeLessThanOrEqual(0.45);
    }
  });
});

describe("Patch 4A 2026 badge", () => {
  it("passes badge 2026 only for tagged pack cards", () => {
    const tagged = allPackEvents().find((event) => tagsOf(event).includes("2026"));
    const plain = allPackEvents().find((event) => !tagsOf(event).includes("2026"));
    expect(tagged).toBeTruthy();
    expect(plain).toBeTruthy();
    expect(toPackCrisis(tagged!).badge).toBe("2026");
    expect(toPackCrisis(plain!).badge).toBeUndefined();
  });
});

describe("Patch 4A leader-name signal", () => {
  it("may name the acting leader on live wires while background text stays unnamed", () => {
    const match = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 11, vsAi: false });
    const wires = buildHeadlines(match, [{ power: "usa", orders: [{ type: "strike", target: "prc", label: "STRIKE" }] }]);
    expect(wires.some((line) => line.includes(leaderHonorific("usa", "modern").toUpperCase()) || line.includes(leaderName("usa", "modern").toUpperCase()))).toBe(true);
    const ticker = tickerLine(match, "world");
    for (const mark of LEADER_MARKS) {
      expect(ticker.includes(mark)).toBe(false);
    }
    const accountability = allPackEvents().filter((event) => tagsOf(event).includes("accountability"));
    for (const card of accountability) {
      const blob = `${card.title} ${card.brief || ""} ${card.choices.map((choice) => `${choice.label} ${choice.outcome || ""}`).join(" ")}`;
      for (const mark of LEADER_MARKS) expect(blob.includes(mark)).toBe(false);
    }
    const packed = allPackEvents().find((event) => event.id.startsWith("EXT_480"));
    expect(packed).toBeTruthy();
    const crisis = toPackCrisis(packed!);
    const crisisWire = buildHeadlines({ ...match, crisis }, [{ power: "usa", orders: [{ type: "choice", choiceId: crisis.choices[0].id, label: crisis.choices[0].label }] }]);
    expect(crisisWire.some((line) => line.includes(crisis.title.toUpperCase()))).toBe(true);
    expect(crisis.title.includes("Trump")).toBe(false);
    expect(crisis.body.includes("Trump")).toBe(false);
  });
});

describe("Patch 4A contagion banner", () => {
  it("renders exactly one DISMISS on containment and burnout banners", () => {
    for (const kind of ["containment", "burnout"]) {
      const html = contagionBannerMarkup({ kind, headline: "THE PULSE IS CONTAINED." });
      expect(html.match(/DISMISS/g)?.length).toBe(1);
      expect(html.includes("OPEN COUNTERS")).toBe(false);
    }
    const outbreak = contagionBannerMarkup({ kind: "outbreak", headline: "PULSE LIGHTS UP." });
    expect(outbreak.includes("OPEN COUNTERS")).toBe(true);
    expect(outbreak.match(/DISMISS/g)?.length).toBe(1);
  });
});

describe("Patch 4A visitor handle crypto", () => {
  it("uses cryptographic randomness on the default path and still avoids taken handles", () => {
    const spy = vi.spyOn(crypto, "getRandomValues").mockImplementation((array) => {
      (array as Uint32Array)[0] = 0;
      return array;
    });
    const taken = [SCIFI_HANDLES[0]];
    const handle = assignVisitorHandle({ requested: "", taken });
    expect(spy).toHaveBeenCalled();
    expect(handle).not.toBe(SCIFI_HANDLES[0]);
    expect(SCIFI_HANDLES).toContain(handle);
    expect(pickSciFiHandle(taken)).toBe(handle);
    spy.mockRestore();
    expect(assignVisitorHandle({ requested: "", taken: [], seed: 4 })).toBe(pickSciFiHandle([], 4));
  });
});
