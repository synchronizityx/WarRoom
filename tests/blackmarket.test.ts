import { describe, expect, it } from "vitest";
import {
  COMMODITIES,
  DOSSIERS,
  MARKET_EVENTS,
  SHADOW_BUST_CHANCE,
  applyMarketEvent,
  applyMarketOrder,
  buyCost,
  createMatch,
  forceWildcard,
  publicView,
  pickWildcard,
  resolveDossier,
  sellGain,
  stampDossiers,
  stampMarkets,
  submitWildcardVote,
  tradeMarket,
} from "../src/engine/index.ts";

function table(seed = 21) {
  return createMatch({
    mode: "mp",
    era: "modern",
    vsAi: false,
    playerPower: "usa",
    opponentPower: "prc",
    seed,
  });
}

describe("Wildcard Showdown", () => {
  it("keeps votes sealed until both seats lock, then reveals together", () => {
    const s = table(51);
    expect(forceWildcard(s, "pr-51")).toBe(true);
    const first = submitWildcardVote(s, "p1", "yes");
    expect(first.ok).toBe(true);
    expect(first.resolved).toBe(false);
    expect(s.wildcard?.id).toBe("pr-51");
    expect(s.wildcardVotes?.p1).toBe("yes");
    expect(s.wildcardVotes?.p2).toBeUndefined();
    const view1 = publicView(s, "TEST", "usa");
    const view2 = publicView(s, "TEST", "prc");
    expect(view1.myWildcardVote).toBe("yes");
    expect(view1.wildcardWaiting).toBe(true);
    expect(view2.myWildcardVote).toBeNull();
    expect(JSON.stringify(view2)).not.toMatch(/"p1":"yes"/);

    const again = submitWildcardVote(s, "p1", "yes");
    expect(again.ok).toBe(true);
    expect(again.duplicate).toBe(true);

    const second = submitWildcardVote(s, "p2", "no");
    expect(second.ok).toBe(true);
    expect(second.resolved).toBe(true);
    expect(s.wildcard).toBeNull();
    expect(s.lastWildcardReveal?.who).toMatch(/YES/);
    expect(s.lastWildcardReveal?.who).toMatch(/NO/);
    expect(s.lastWildcardReveal?.result).toBe("POLICY REJECTED");
    expect(s.headlines[0]).toMatch(/WILDCARD RESULTS/);
  });

  it("makes Puerto Rico 51st statehood a high-likelihood card that lifts both sides", () => {
    const s = table(77);
    const gdpUsa = s.nations.usa.gdp;
    const gdpPri = s.nations.pri.gdp;
    const medsPri = s.nations.pri.meds;
    forceWildcard(s, "pr-51");
    expect(submitWildcardVote(s, "p1", "yes").ok).toBe(true);
    expect(submitWildcardVote(s, "p2", "yes").resolved).toBe(true);
    expect(s.lastWildcardReveal?.passed).toBe(true);
    expect(s.nations.pri.allies).toContain("usa");
    expect(s.nations.usa.allies).toContain("pri");
    expect(s.nations.usa.gdp).toBeGreaterThan(gdpUsa);
    expect(s.nations.pri.gdp).toBeGreaterThan(gdpPri);
    expect(s.nations.pri.meds).toBeGreaterThan(medsPri);

    let prHits = 0;
    let usHits = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const m = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed, vsAi: true });
      m.turn = 4;
      m.phase = "orders";
      m.wildcard = null;
      m.lastWildcardTurn = -99;
      m.shark = true;
      const offer = pickWildcard(m);
      if (offer?.id === "pr-51") prHits += 1;
      if (offer?.id?.startsWith("us-wild-")) usHits += 1;
    }
    expect(prHits).toBeGreaterThan(2);
    expect(usHits).toBeLessThan(40);
  });
});

describe("Spy dossiers", () => {
  it("ships 15 morally gray dossiers with 2-3 sharp choices", () => {
    expect(DOSSIERS).toHaveLength(15);
    const ids = new Set(DOSSIERS.map((d) => d.id));
    expect(ids.size).toBe(15);
    for (const card of DOSSIERS) {
      expect(card.choices.length).toBeGreaterThanOrEqual(2);
      expect(card.choices.length).toBeLessThanOrEqual(3);
      expect(card.body.length).toBeGreaterThan(20);
    }
  });

  it("resolves every dossier through expose, blackmail, bury, or leverage", () => {
    for (const card of DOSSIERS) {
      const s = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 90, vsAi: true });
      stampDossiers(s);
      s.nations.usa.intel = 80;
      stampDossiers(s);
      if (!s.dossierBoard!.unlocked.includes(card.id)) s.dossierBoard!.unlocked.push(card.id);
      const choice = card.choices[0].id;
      const before = s.nations.prc.legitimacy;
      const result = resolveDossier(s, "p1", card.id, choice);
      expect(result.ok, card.id).toBe(true);
      expect(s.dossierBoard!.resolved).toContain(card.id);
      expect(s.lastDossierDelta?.length).toBeGreaterThan(0);
      if (choice === "expose") expect(s.nations.prc.legitimacy).toBeLessThan(before);
    }
  });
});

describe("Black-market arbitrage", () => {
  it("tracks 6 commodities and 16 spike cards", () => {
    expect(COMMODITIES.map((c) => c.id)).toEqual(["oil", "earths", "chips", "grain", "gold", "meds"]);
    expect(MARKET_EVENTS).toHaveLength(16);
    const s = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 12, vsAi: true });
    stampMarkets(s);
    const oil = s.market!.prices.oil;
    applyMarketEvent(s, MARKET_EVENTS[0]);
    expect(s.market!.prices.oil).toBeGreaterThan(oil);
    expect(s.market!.lastEvent?.id).toBe("opec-squeeze");
  });

  it("prices buy/sell lots and rolls shadow bust risk", () => {
    expect(buyCost(42)).toBe(4);
    expect(sellGain(42)).toBe(5);
    expect(SHADOW_BUST_CHANCE).toBeGreaterThan(0.2);
    expect(SHADOW_BUST_CHANCE).toBeLessThan(0.4);

    const s = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 12, vsAi: true });
    stampMarkets(s);
    s.market!.prices.oil = 42;
    const gold = s.nations.usa.gold;
    expect(tradeMarket(s, "p1", "buy:oil").ok).toBe(true);
    expect(s.nations.usa.gold).toBe(gold - buyCost(42));
    expect(s.market!.held.usa.oil).toBe(1);
    const afterBuy = s.nations.usa.gold;
    expect(tradeMarket(s, "p1", "sell:oil").ok).toBe(true);
    expect(s.nations.usa.gold).toBe(afterBuy + sellGain(42));

    let busts = 0;
    let clears = 0;
    for (let seed = 1; seed <= 80; seed++) {
      const m = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed, vsAi: true });
      stampMarkets(m);
      const legit = m.nations.usa.legitimacy;
      const result = applyMarketOrder(m, "usa", { type: "arb", choiceId: "shadow:chips" });
      expect(result.ok).toBe(true);
      if (result.bust) {
        busts += 1;
        expect(m.nations.usa.legitimacy).toBeLessThan(legit);
      } else {
        clears += 1;
      }
    }
    expect(busts).toBeGreaterThan(8);
    expect(clears).toBeGreaterThan(20);
  });
});
