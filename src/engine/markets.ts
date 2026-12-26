import { bump } from "./nations.ts";
import { emit } from "./log.ts";
import { clamp, nextRng } from "./rng.ts";
import type { MatchState, Nation, NationId, PowerId } from "./types.ts";

/** Lean Golden Cartridge slice.
 *  TODO(DELUXE-PASS-2): expand to Bible 6 commodities, 16 market events, 4 contagions, and 8 counter-levers. */

export type CommodityId = "oil" | "grain" | "chips" | "meds";
export type ContagionId = "cyber" | "bio" | "unrest";
export type CounterId = "border" | "vaccines" | "firewall" | "media";

export const COMMODITIES: { id: CommodityId; label: string; field: keyof Nation }[] = [
  { id: "oil", label: "OIL", field: "oil" },
  { id: "grain", label: "GRAIN", field: "grain" },
  { id: "chips", label: "CHIPS", field: "chips" },
  { id: "meds", label: "MEDS", field: "meds" },
];

export const CONTAGIONS: { id: ContagionId; label: string; color: string }[] = [
  { id: "cyber", label: "CYBER-WORM", color: "#00E5FF" },
  { id: "bio", label: "BIO-OUTBREAK", color: "#7CFF6B" },
  { id: "unrest", label: "UNREST", color: "#FF3DF2" },
];

export const COUNTERS: { id: CounterId; label: string; hits: ContagionId }[] = [
  { id: "border", label: "BORDER LOCK", hits: "unrest" },
  { id: "vaccines", label: "VACCINES", hits: "bio" },
  { id: "firewall", label: "FIREWALL", hits: "cyber" },
  { id: "media", label: "MEDIA BLITZ", hits: "unrest" },
];

export interface MarketState {
  prices: Record<string, number>;
  held: Record<string, Partial<Record<string, number>>>;
  infection: Record<string, Partial<Record<string, number>>>;
}

function emptyHeld(): Partial<Record<CommodityId, number>> {
  return { oil: 0, grain: 0, chips: 0, meds: 0 };
}

export function stampMarkets(state: MatchState) {
  if (!state.market) {
    state.market = {
      prices: { oil: 42, grain: 28, chips: 64, meds: 36 },
      held: {},
      infection: {},
    };
  }
  for (const p of state.players) {
    if (!state.market.held[p.power]) state.market.held[p.power] = emptyHeld();
  }
}

export function tickMarkets(state: MatchState) {
  stampMarkets(state);
  const market = state.market!;
  for (const c of COMMODITIES) {
    const shock = Math.round((nextRng(state) - 0.48) * 10);
    market.prices[c.id] = clamp(market.prices[c.id] + shock, 8, 96);
  }
  maybeSpawnContagion(state);
  spreadContagion(state);
  applyContagionBite(state);
}

export function applyMarketOrder(state: MatchState, power: PowerId, order: { type: string; choiceId?: string; target?: string }) {
  stampMarkets(state);
  const self = state.nations[power];
  if (!self) return;
  if (order.type === "arb") {
    const [kind, good] = String(order.choiceId || "").split(":") as [string, CommodityId];
    const spec = COMMODITIES.find((c) => c.id === good);
    if (!spec) return;
    const price = state.market!.prices[good];
    const held = state.market!.held[power] || emptyHeld();
    if (kind === "buy") {
      if (self.gold < price / 8) return;
      bump(self, "gold", -Math.max(2, Math.round(price / 10)));
      held[good] = (held[good] || 0) + 1;
      bump(self, spec.field, 4);
    } else if (kind === "sell") {
      if ((held[good] || 0) < 1 && (self[spec.field] as number) < 8) return;
      held[good] = Math.max(0, (held[good] || 0) - 1);
      bump(self, spec.field, -3);
      bump(self, "gold", Math.max(2, Math.round(price / 9)));
    } else if (kind === "shadow") {
      const bust = nextRng(state) < 0.28;
      if (bust) {
        bump(self, "legitimacy", -6);
        bump(self, "gold", -4);
        emit(state, {
          kind: "scandal",
          title: `${self.short} SHADOW SHIPMENT BUSTED`,
          body: "Customs opened the wrong crate. The discount is gone, and so is the deniability.",
          nationIds: [power],
          causes: ["shadow"],
          factors: [],
          visibility: "public",
          deltas: [],
        });
      } else {
        bump(self, spec.field, 6);
        bump(self, "gold", 5);
        emit(state, {
          kind: "covert",
          title: `${self.short} MOVES A QUIET CARGO`,
          body: `${spec.label} arrived off the books. The margin is real. The risk stays on the table.`,
          nationIds: [power],
          causes: ["shadow"],
          factors: [],
          visibility: self.intel >= 70 ? power : "hidden",
          deltas: [],
        });
      }
    }
    state.market!.held[power] = held;
    return;
  }
  if (order.type === "counter") {
    const counter = COUNTERS.find((c) => c.id === order.choiceId);
    if (!counter) return;
    const targetId = (order.target || power) as NationId;
    const bag = state.market!.infection[targetId] || {};
    bag[counter.hits] = Math.max(0, (bag[counter.hits] || 0) - 1);
    state.market!.infection[targetId] = bag;
    if (counter.id === "vaccines") bump(self, "vaccines", -3);
    if (counter.id === "firewall") bump(self, "ai", -2);
    if (counter.id === "media") bump(self, "gold", -2);
    if (counter.id === "border") bump(self, "trade", -2);
    emit(state, {
      kind: "build",
      title: `${self.short} ${counter.label}`,
      body: `${counter.label} hits ${counter.hits.toUpperCase()} on ${state.nations[targetId]?.short || targetId}.`,
      nationIds: [power, targetId],
      causes: [counter.id],
      factors: [],
      visibility: "public",
      deltas: [],
    });
  }
}

function maybeSpawnContagion(state: MatchState) {
  const market = state.market!;
  const active = Object.values(market.infection).some((bag) => Object.values(bag).some((n) => (n || 0) > 0));
  if (active) return;
  if (state.era !== "modern" && state.era !== "openworld") return;
  if (nextRng(state) > 0.18) return;
  const kind = CONTAGIONS[Math.floor(nextRng(state) * CONTAGIONS.length)].id;
  const seed = state.players[Math.floor(nextRng(state) * state.players.length)].power;
  market.infection[seed] = { ...(market.infection[seed] || {}), [kind]: 1 };
  state.headlines = [`${CONTAGIONS.find((c) => c.id === kind)?.label} PULSE LIGHTS UP ${state.nations[seed]?.short || seed}.`, ...state.headlines].slice(0, 3);
}

function spreadContagion(state: MatchState) {
  const market = state.market!;
  const infected = Object.entries(market.infection).filter(([, bag]) => Object.values(bag).some((n) => (n || 0) > 0));
  if (!infected.length) return;
  const next: MarketState["infection"] = {};
  for (const [id, bag] of infected) next[id] = { ...bag };
  const nations = Object.values(state.nations);
  for (const [id, bag] of infected) {
    const src = state.nations[id];
    if (!src) continue;
    for (const c of CONTAGIONS) {
      const stage = bag[c.id] || 0;
      if (stage <= 0) continue;
      for (const other of nations) {
        if (other.id === id) continue;
        if (Math.abs(other.lon - src.lon) > 38 || Math.abs(other.lat - src.lat) > 38) continue;
        if (nextRng(state) > 0.22 + stage * 0.08) continue;
        next[other.id] = { ...(next[other.id] || market.infection[other.id] || {}) };
        next[other.id][c.id] = Math.min(3, (next[other.id][c.id] || 0) + 1);
      }
    }
  }
  market.infection = next;
}

function applyContagionBite(state: MatchState) {
  const market = state.market!;
  for (const [id, bag] of Object.entries(market.infection)) {
    const n = state.nations[id];
    if (!n) continue;
    if ((bag.cyber || 0) > 0) bump(n, "ai", -2 * (bag.cyber || 0));
    if ((bag.bio || 0) > 0) bump(n, "food", -2 * (bag.bio || 0));
    if ((bag.unrest || 0) > 0) bump(n, "unrest", 2 * (bag.unrest || 0));
  }
}

export function publicMarket(state: MatchState, you?: PowerId) {
  stampMarkets(state);
  const market = state.market!;
  return {
    prices: market.prices,
    held: you ? market.held[you] || emptyHeld() : emptyHeld(),
    infection: market.infection,
    commodities: COMMODITIES.map((c) => ({ id: c.id, label: c.label, price: market.prices[c.id] })),
    contagions: CONTAGIONS,
    counters: COUNTERS,
  };
}
