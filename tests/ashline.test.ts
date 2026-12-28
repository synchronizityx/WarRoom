import { describe, expect, it } from "vitest";
import {
  applyMarketOrder,
  applyShark,
  createMatch,
  DM_INVARIANTS,
  fogNationUnits,
  lockDuel,
  migrateMatch,
  plantGrudge,
  publicView,
  stationPopover,
  submitOrders,
  tradeMarket,
} from "../src/engine/index.ts";
describe("Ashline security and rules", () => {
  it("stamps true birth governments instead of defaulting every capital to republic", () => {
    const match = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 3, vsAi: true });
    expect(match.nations.prc.gov).toBe("communist");
    expect(match.nations.prc.bornGov).toBe("communist");
    expect(match.nations.can.gov).toBe("constitutional_monarchy");
    expect(match.nations.sau.gov).toBe("monarchy");
    expect(match.schema).toBe(2);
    expect(match.crisis).toBeNull();
  });

  it("migrates older saves that were stamped republic", () => {
    const match = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 4, vsAi: true });
    match.schema = 1;
    match.nations.prc.gov = "republic";
    match.nations.prc.bornGov = "republic";
    migrateMatch(match);
    expect(match.nations.prc.gov).toBe("communist");
    expect(match.schema).toBe(2);
  });

  it("warns the aggressor, not the victim, when a grudge file is open", () => {
    const match = createMatch({ mode: "mp", playerPower: "usa", opponentPower: "prc", seed: 5, vsAi: false });
    plantGrudge(match, "usa", match.nations.irl, "sanction");
    expect(String(publicView(match, "TEST", "usa").resentment || "")).toMatch(/delayed file/i);
    expect(publicView(match, "TEST", "prc").resentment).toBeNull();
    expect(match.nations.irl.resentment).toBeGreaterThan(0);
    expect(match.nations.irl.resentment).toBeLessThanOrEqual(100);
  });

  it("never sends raw rival unit counts, private votes, or market lots to a spectator", () => {
    const match = createMatch({ mode: "mp", playerPower: "usa", opponentPower: "prc", seed: 6, vsAi: false });
    match.nations.usa.intel = 90;
    match.wildcardVotes = { p1: "yes" };
    const rival = publicView(match, "TEST", "usa").nations.find((n) => n.id === "prc")!;
    expect(rival.intelFog).toBe(true);
    expect(rival.troops).not.toBe(match.nations.prc.troops);
    const fogged = fogNationUnits(match.nations.prc, 90, false);
    expect(fogged.troops).not.toBe(match.nations.prc.troops);
    const spec = publicView(match, "TEST");
    expect(spec.market).toBeNull();
    expect(spec.myWildcardVote).toBeNull();
    expect(spec.lastWildcardReveal).toBeUndefined();
    expect(JSON.stringify(spec)).not.toMatch(/"p1":"yes"/);
    expect(spec.nations.find((n) => n.id === "usa")?.intelFog).toBe(true);
  });

  it("triggers shark at heat 75 and exhales below 50", () => {
    const match = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 7, vsAi: true });
    match.heat = 74;
    applyShark(match, [{ orders: [] }]);
    expect(match.shark).toBe(false);
    match.heat = 75;
    applyShark(match, [{ orders: [] }]);
    expect(match.shark).toBe(true);
    match.heat = 49;
    applyShark(match, [{ orders: [] }]);
    expect(match.shark).toBe(false);
  });

  it("refuses SELL HIGH with no lots and caps shadow shipments at two per turn", () => {
    const match = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 8, vsAi: true });
    const sold = tradeMarket(match, "p1", "sell:oil");
    expect(sold.ok).toBe(false);
    expect(sold.error).toMatch(/hold no lots/i);
    expect(applyMarketOrder(match, "usa", { type: "arb", choiceId: "shadow:chips" }).ok).toBe(true);
    expect(applyMarketOrder(match, "usa", { type: "arb", choiceId: "shadow:grain" }).ok).toBe(true);
    const third = applyMarketOrder(match, "usa", { type: "arb", choiceId: "shadow:oil" });
    expect(third.ok).toBe(false);
    expect(third.error).toMatch(/tapped out/i);
  });

  it("keeps turn 1 free of a crisis card after a quiet opening order", () => {
    const match = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 9, vsAi: true });
    expect(match.turn).toBe(1);
    expect(match.crisis).toBeNull();
    expect(submitOrders(match, "p1", [{ type: "invest", target: "usa" }]).ok).toBe(true);
  });

  it("keeps director invariants sealed and serves contradictory Antarctic intel in multiplayer", () => {
    expect(DM_INVARIANTS.canAlterCommittedOrders).toBe(false);
    expect(DM_INVARIANTS.canOverrideVictoryRules).toBe(false);
    expect(DM_INVARIANTS.canRevealOpponentOrdersEarly).toBe(false);
    const a = stationPopover("06", "p1", "mp").body;
    const b = stationPopover("06", "p2", "mp").body;
    expect(a).not.toBe(b);
    const match = createMatch({ mode: "mp", playerPower: "usa", opponentPower: "prc", seed: 12, vsAi: false });
    match.policyDuel = { id: "duel-2", title: "SEALED POLICY DUEL", body: "Lock a move.", sealed: { p1: null, p2: null }, revealed: false };
    expect(lockDuel(match, "p1", "accept").ok).toBe(true);
    const view = publicView(match, "TEST", "prc");
    expect(view.policyDuel?.moves).toBeNull();
    expect(view.policyDuel?.myMove).toBeNull();
  });

  it("loads WWII with WWII powers only", () => {
    const match = createMatch({ mode: "sp", era: "ww2", playerPower: "usa", opponentPower: "ger", seed: 13, vsAi: true });
    expect(match.nations.ger).toBeTruthy();
    expect(match.nations.prc).toBeFalsy();
    expect(match.crisis).toBeNull();
  });
});
