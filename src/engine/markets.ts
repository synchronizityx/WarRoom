import { bump } from "./nations.ts";
import { emit } from "./log.ts";
import { clamp, nextRng } from "./rng.ts";
import type { MatchState, Nation, NationId, PowerId } from "./types.ts";

export type CommodityId = "oil" | "earths" | "chips" | "grain" | "gold" | "meds";
export type ContagionId = "cyber" | "bio" | "unrest" | "inflation";
export type CounterId = "border" | "vaccines" | "firewall" | "media" | "backstop" | "quarantine" | "disinfo" | "surplus";

export const COMMODITIES: { id: CommodityId; label: string; field: keyof Nation }[] = [
  { id: "oil", label: "CRUDE OIL", field: "oil" },
  { id: "earths", label: "RARE EARTHS", field: "rareEarths" },
  { id: "chips", label: "MICROCHIPS", field: "chips" },
  { id: "grain", label: "GRAIN", field: "grain" },
  { id: "gold", label: "GOLD", field: "gold" },
  { id: "meds", label: "PHARMA", field: "meds" },
];

export const CONTAGIONS: { id: ContagionId; label: string; color: string }[] = [
  { id: "cyber", label: "CYBER-WORM", color: "#00E5FF" },
  { id: "bio", label: "BIO-OUTBREAK", color: "#7CFF6B" },
  { id: "unrest", label: "IDEOLOGICAL WAVE", color: "#FF3DF2" },
  { id: "inflation", label: "INFLATION PANIC", color: "#FFB020" },
];

export const COUNTERS: { id: CounterId; label: string; hits: ContagionId; weapon?: boolean }[] = [
  { id: "border", label: "BORDER LOCK", hits: "unrest" },
  { id: "vaccines", label: "DEPLOY VACCINES", hits: "bio" },
  { id: "firewall", label: "CYBER FIREWALL", hits: "cyber" },
  { id: "media", label: "MEDIA BLITZ", hits: "unrest" },
  { id: "backstop", label: "CENTRAL BANK BACKSTOP", hits: "inflation" },
  { id: "quarantine", label: "QUARANTINE PORT", hits: "bio" },
  { id: "disinfo", label: "SEED DISINFO", hits: "unrest", weapon: true },
  { id: "surplus", label: "EXPORT SURPLUS", hits: "inflation", weapon: true },
];

export interface MarketEvent {
  id: string;
  title: string;
  body: string;
  swings: Partial<Record<CommodityId, number>>;
}

export const MARKET_EVENTS: MarketEvent[] = [
  { id: "opec-squeeze", title: "CRUDE SQUEEZE", body: "Export quotas tighten. Barrels get expensive overnight.", swings: { oil: 14, gold: 3 } },
  { id: "bumper-harvest", title: "BUMPER HARVEST", body: "Silos fill. Grain desks cut the bid.", swings: { grain: -12, meds: -2 } },
  { id: "fab-fire", title: "FAB FIRE", body: "A clean room goes dark. Microchips spike.", swings: { chips: 16, earths: 4 } },
  { id: "patent-cliff", title: "PATENT CLIFF", body: "Key formulas go generic. Pharma prices slide.", swings: { meds: -11, gold: -2 } },
  { id: "bullion-freeze", title: "BULLION FREEZE", body: "Sanctions desks freeze vault transfers. Gold jumps.", swings: { gold: 13, oil: 2 } },
  { id: "earths-embargo", title: "RARE-EARTH EMBARGO", body: "A magnet supplier closes the gate. Ore prices leap.", swings: { earths: 15, chips: 6 } },
  { id: "tanker-pileup", title: "TANKER PILEUP", body: "A strait incident parks hulls. Crude and freight climb.", swings: { oil: 11, grain: 4 } },
  { id: "grain-export-ban", title: "GRAIN EXPORT BAN", body: "A breadbasket capital keeps the harvest home.", swings: { grain: 14, oil: 2 } },
  { id: "chip-subsidy", title: "CHIP SUBSIDY GLUT", body: "New fabs flood the catalog. Spot chips cheapen.", swings: { chips: -13, earths: -3 } },
  { id: "outbreak-scare", title: "OUTBREAK SCARE", body: "Clinic shelves empty. Meds and gold both bid up.", swings: { meds: 12, gold: 4 } },
  { id: "gold-rush", title: "VAULT RUMOR", body: "A reserve audit misses a pallet. Gold desks panic-buy.", swings: { gold: 10, oil: -2 } },
  { id: "mine-strike", title: "MINE STRIKE", body: "Pit crews walk out. Rare earths and chips both tighten.", swings: { earths: 12, chips: 5 } },
  { id: "sanctions-leak", title: "SANCTIONS DESK LEAK", body: "A draft list hits the wires. Strategic goods reprice.", swings: { oil: 6, chips: 7, gold: 5, meds: 3 } },
  { id: "reserve-dump", title: "RESERVE DUMP", body: "A capital sells emergency crude. Oil cools, grain follows.", swings: { oil: -12, grain: -3 } },
  { id: "generic-flood", title: "GENERIC FLOOD", body: "A licensed copy hits ports. Pharma margins shrink.", swings: { meds: -9, grain: -2 } },
  { id: "shadow-corridor", title: "SHADOW CORRIDOR", body: "A quiet lane opens. Official prices dip. Bust risk stays.", swings: { oil: -5, earths: -5, chips: -4, grain: -4, gold: -3, meds: -4 } },
];

export const SHADOW_BUST_CHANCE = 0.28;

export interface ContagionAlert {
  kind: "outbreak" | "contained" | "burnout";
  contagion: ContagionId;
  origin: string;
  originName: string;
  headline: string;
}

export interface MarketState {
  prices: Record<string, number>;
  held: Record<string, Partial<Record<string, number>>>;
  infection: Record<string, Partial<Record<string, number>>>;
  lastEvent?: MarketEvent | { id: string; title: string; body: string; swings: Record<string, number> } | null;
  eventFired?: string[];
  shadowUsed?: Record<string, { turn: number; count: number }>;
  spontaneousRolled?: boolean;
  spontaneousArmed?: boolean;
  spontaneousUsed?: boolean;
  outbreakTurn?: number;
  alert?: ContagionAlert | null;
  alertTurn?: number;
}

export const SPONTANEOUS_OUTBREAK_CHANCE = 0.065;

function emptyHeld(): Partial<Record<CommodityId, number>> {
  return { oil: 0, earths: 0, chips: 0, grain: 0, gold: 0, meds: 0 };
}

export function buyCost(price: number) {
  return Math.max(2, Math.round(price / 10));
}

export function sellGain(price: number) {
  return Math.max(2, Math.round(price / 9));
}

export function stampMarkets(state: MatchState) {
  if (!state.market) {
    state.market = {
      prices: { oil: 42, earths: 50, chips: 64, grain: 28, gold: 48, meds: 36 },
      held: {},
      infection: {},
      lastEvent: null,
      eventFired: [],
    };
  }
  for (const c of COMMODITIES) {
    if (state.market.prices[c.id] == null) {
      state.market.prices[c.id] = c.id === "earths" ? 50 : c.id === "gold" ? 48 : 40;
    }
  }
  if (!state.market.eventFired) state.market.eventFired = [];
  for (const p of state.players) {
    if (!state.market.held[p.power]) state.market.held[p.power] = emptyHeld();
    for (const c of COMMODITIES) {
      if (state.market.held[p.power][c.id] == null) state.market.held[p.power][c.id] = 0;
    }
  }
}

export function applyMarketEvent(state: MatchState, event: MarketEvent) {
  stampMarkets(state);
  const market = state.market!;
  for (const [id, swing] of Object.entries(event.swings)) {
    market.prices[id] = clamp((market.prices[id] || 40) + (swing || 0), 8, 96);
  }
  market.lastEvent = { id: event.id, title: event.title, body: event.body, swings: { ...event.swings } as Record<string, number> };
  if (!market.eventFired) market.eventFired = [];
  if (!market.eventFired.includes(event.id)) market.eventFired.push(event.id);
  state.headlines = [event.title, event.body, ...state.headlines].slice(0, 3);
  emit(state, {
    kind: "market",
    title: event.title,
    body: event.body,
    nationIds: state.players.map((p) => p.power),
    causes: [event.id],
    factors: [],
    visibility: "public",
    deltas: [],
  });
}

export function maybeMarketEvent(state: MatchState) {
  stampMarkets(state);
  if (state.era !== "modern" && state.era !== "openworld" && state.era !== "coldwar") return null;
  if (state.turn < 2) return null;
  if (nextRng(state) > 0.34) return null;
  const fired = new Set(state.market!.eventFired || []);
  const pool = MARKET_EVENTS.filter((e) => !fired.has(e.id));
  const pick = (pool.length ? pool : MARKET_EVENTS)[Math.floor(nextRng(state) * (pool.length ? pool.length : MARKET_EVENTS.length))];
  applyMarketEvent(state, pick);
  return pick;
}

export function tickMarkets(state: MatchState) {
  stampMarkets(state);
  const market = state.market!;
  for (const c of COMMODITIES) {
    const shock = Math.round((nextRng(state) - 0.48) * 10);
    market.prices[c.id] = clamp((market.prices[c.id] || 40) + shock, 8, 96);
  }
  maybeMarketEvent(state);
  clearStaleContagionAlert(state);
  maybeSpawnContagion(state);
  spreadContagion(state);
  burnOutContagion(state);
  applyContagionBite(state);
}

export function applyMarketOrder(state: MatchState, power: PowerId, order: { type: string; choiceId?: string; target?: string }) {
  stampMarkets(state);
  const self = state.nations[power];
  if (!self) return { ok: false as const, bust: false, error: "Unknown desk." };
  if (order.type === "arb") {
    const [kind, good] = String(order.choiceId || "").split(":") as [string, CommodityId];
    const spec = COMMODITIES.find((c) => c.id === good);
    if (!spec) return { ok: false as const, bust: false, error: "Unknown lot." };
    const price = state.market!.prices[good];
    const held = state.market!.held[power] || emptyHeld();
    if (kind === "buy") {
      const cost = buyCost(price);
      if (self.gold < cost) return { ok: false as const, bust: false, error: "Not enough gold for that lot." };
      bump(self, "gold", -cost);
      held[good] = (held[good] || 0) + 1;
      bump(self, spec.field, spec.field === "gold" ? 2 : 4);
    } else if (kind === "sell") {
      if ((held[good] || 0) < 1) return { ok: false as const, bust: false, error: `You hold no lots of ${spec.label} to sell.` };
      held[good] = Math.max(0, (held[good] || 0) - 1);
      bump(self, spec.field, spec.field === "gold" ? -1 : -3);
      bump(self, "gold", sellGain(price));
    } else if (kind === "shadow") {
      const used = state.market!.shadowUsed?.[power];
      const count = used && used.turn === state.turn ? used.count : 0;
      if (count >= 2) return { ok: false as const, bust: false, error: "Shadow routes are tapped out this turn." };
      state.market!.shadowUsed = { ...(state.market!.shadowUsed || {}), [power]: { turn: state.turn, count: count + 1 } };
      const bust = nextRng(state) < SHADOW_BUST_CHANCE;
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
        state.market!.held[power] = held;
        return { ok: true as const, bust: true };
      }
      bump(self, spec.field, spec.field === "gold" ? 4 : 6);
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
    } else {
      return { ok: false as const, bust: false, error: "The desk refused that lot." };
    }
    state.market!.held[power] = held;
    return { ok: true as const, bust: false };
  }
  if (order.type === "counter") {
    const counter = COUNTERS.find((c) => c.id === order.choiceId);
    if (!counter) return { ok: false as const, bust: false, error: "Unknown counter." };
    const targetId = (order.target || power) as NationId;
    const bag = state.market!.infection[targetId] || {};
    if (counter.weapon) bag[counter.hits] = Math.min(3, (bag[counter.hits] || 0) + 1);
    else bag[counter.hits] = Math.max(0, (bag[counter.hits] || 0) - 2);
    state.market!.infection[targetId] = bag;
    if (!counter.weapon) noteContainment(state, counter.hits, targetId);
    if (counter.id === "vaccines") bump(self, "vaccines", -3);
    if (counter.id === "firewall") bump(self, "ai", -2);
    if (counter.id === "media") bump(self, "gold", -2);
    if (counter.id === "border") bump(self, "trade", -2);
    if (counter.id === "backstop") bump(self, "treasury", -3);
    if (counter.id === "quarantine") bump(self, "trade", -2);
    if (counter.id === "disinfo") bump(self, "intel", -2);
    if (counter.id === "surplus") bump(self, "grain", -2);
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
    return { ok: true as const, bust: false };
  }
  return { ok: false as const, bust: false, error: "The desk refused that lot." };
}

export function tradeMarket(state: MatchState, playerId: string, choiceId: string): { ok: boolean; error?: string; bust?: boolean } {
  if (state.era !== "modern" && state.era !== "openworld" && state.era !== "coldwar") return { ok: false, error: "The desk is closed in this era." };
  const seat = state.players.find((p) => p.id === playerId);
  if (!seat) return { ok: false, error: "Unknown player" };
  const result = applyMarketOrder(state, seat.power, { type: "arb", choiceId });
  if (!result.ok) return { ok: false, error: result.error || "The desk refused that lot." };
  return { ok: true, bust: result.bust };
}

export function infectionActive(state: MatchState) {
  return Object.values(state.market?.infection || {}).some((bag) => Object.values(bag).some((n) => (n || 0) > 0));
}

function contagionLabel(kind: ContagionId) {
  return CONTAGIONS.find((c) => c.id === kind)?.label || kind.toUpperCase();
}

function clearStaleContagionAlert(state: MatchState) {
  const market = state.market!;
  if (!market.alert) return;
  if (market.alertTurn != null && market.alertTurn < state.turn) {
    market.alert = null;
    market.alertTurn = undefined;
  }
}

function setContagionAlert(state: MatchState, alert: ContagionAlert) {
  const market = state.market!;
  market.alert = alert;
  market.alertTurn = state.turn;
  state.headlines = [alert.headline, ...state.headlines.filter((h) => h !== alert.headline)].slice(0, 3);
}

function noteContainment(state: MatchState, kind: ContagionId, origin: string) {
  if (infectionActive(state)) return;
  const originName = state.nations[origin]?.short || origin;
  setContagionAlert(state, {
    kind: "contained",
    contagion: kind,
    origin,
    originName,
    headline: `${contagionLabel(kind)} CONTAINED. ${originName} HOLDS THE LINE.`,
  });
}

function maybeSpawnContagion(state: MatchState) {
  const market = state.market!;
  if (market.spontaneousUsed) return;
  if (infectionActive(state)) return;
  if (state.era !== "modern" && state.era !== "openworld" && state.era !== "coldwar") return;
  if (state.turn < 2) return;
  if (!market.spontaneousRolled) {
    market.spontaneousRolled = true;
    market.spontaneousArmed = nextRng(state) < SPONTANEOUS_OUTBREAK_CHANCE;
  }
  if (!market.spontaneousArmed) return;
  const kind = CONTAGIONS[Math.floor(nextRng(state) * CONTAGIONS.length)].id;
  const seed = state.players[Math.floor(nextRng(state) * state.players.length)].power;
  market.infection[seed] = { ...(market.infection[seed] || {}), [kind]: 1 };
  market.spontaneousUsed = true;
  market.spontaneousArmed = false;
  market.outbreakTurn = state.turn;
  const originName = state.nations[seed]?.short || seed;
  setContagionAlert(state, {
    kind: "outbreak",
    contagion: kind,
    origin: seed,
    originName,
    headline: `${contagionLabel(kind)} PULSE LIGHTS UP ${originName}.`,
  });
}

function spreadContagion(state: MatchState) {
  const market = state.market!;
  if (market.outbreakTurn === state.turn) return;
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
        const dLon = Math.abs(other.lon - src.lon);
        const dLat = Math.abs(other.lat - src.lat);
        const near = dLon <= 22 && dLat <= 22;
        const corridor = dLon <= 46 && dLat <= 46;
        if (!corridor) continue;
        const chance = near ? 0.09 + stage * 0.03 : 0.025;
        if (nextRng(state) > chance) continue;
        next[other.id] = { ...(next[other.id] || market.infection[other.id] || {}) };
        next[other.id][c.id] = Math.min(3, (next[other.id][c.id] || 0) + 1);
      }
    }
  }
  market.infection = next;
}

function burnOutContagion(state: MatchState) {
  const market = state.market!;
  if (!infectionActive(state)) return;
  if (market.outbreakTurn === state.turn) return;
  let burned: { kind: ContagionId; origin: string } | null = null;
  for (const [id, bag] of Object.entries(market.infection)) {
    for (const c of CONTAGIONS) {
      const stage = bag[c.id] || 0;
      if (stage <= 0) continue;
      const fade = stage <= 1 ? 0.34 : 0.16;
      if (nextRng(state) < fade) {
        bag[c.id] = Math.max(0, stage - 1);
        if ((bag[c.id] || 0) <= 0) burned = { kind: c.id, origin: id };
      }
    }
    market.infection[id] = bag;
  }
  if (!infectionActive(state) && burned) {
    const originName = state.nations[burned.origin]?.short || burned.origin;
    setContagionAlert(state, {
      kind: "burnout",
      contagion: burned.kind,
      origin: burned.origin,
      originName,
      headline: `${contagionLabel(burned.kind)} BURNED OUT IN ${originName}.`,
    });
  }
}

function applyContagionBite(state: MatchState) {
  const market = state.market!;
  for (const [id, bag] of Object.entries(market.infection)) {
    const n = state.nations[id];
    if (!n) continue;
    if ((bag.cyber || 0) > 0) bump(n, "ai", -2 * (bag.cyber || 0));
    if ((bag.bio || 0) > 0) bump(n, "food", -2 * (bag.bio || 0));
    if ((bag.unrest || 0) > 0) bump(n, "unrest", 2 * (bag.unrest || 0));
    if ((bag.inflation || 0) > 0) bump(n, "inflation", 2 * (bag.inflation || 0));
  }
}

export function publicMarket(state: MatchState, you?: PowerId) {
  stampMarkets(state);
  const market = state.market!;
  const held = you ? market.held[you] || emptyHeld() : emptyHeld();
  return {
    prices: market.prices,
    held,
    infection: market.infection,
    commodities: COMMODITIES.map((c) => ({ id: c.id, label: c.label, price: market.prices[c.id], held: held[c.id] || 0 })),
    contagions: CONTAGIONS,
    counters: COUNTERS,
    lastEvent: market.lastEvent || null,
    gold: you ? state.nations[you]?.gold : undefined,
    alert: market.alert || null,
    alertTurn: market.alertTurn,
  };
}
