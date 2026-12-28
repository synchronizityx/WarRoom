import { emit } from "./log.ts";
import { clamp } from "./rng.ts";
import type { MatchState, Nation, Order, PowerId } from "./types.ts";

const HAM = new Set([
  "strike", "air", "airstrike", "blockade", "amphibious", "drones", "cyberwar", "sof",
  "artillery", "missile", "navy", "sanction", "space", "mobilize", "nofly", "raise", "nuke",
]);

const RIDICULOUS = new Set([
  "strike", "air", "airstrike", "amphibious", "cyberwar", "sof", "nofly",
  "missile", "drones", "artillery", "meat", "earths", "space", "blockade", "raise", "nuke",
]);

const CALM = new Set(["negotiate", "aid", "ceasefire", "mediate", "humaid", "peacekeep", "grain", "meds"]);

/** Live heat and shark banner. TODO(DELUXE-PASS-2): match the Bible's exact JUMPING THE SHARK and balance-of-power thresholds. */
const SHARK_LINE = "🦈 JUMPING THE SHARK MODE ACTIVATED";

export function worldMood(heat: number, shark = false): "BUSINESS AS USUAL" | "HEATING UP" | "OFF THE RAILS" {
  if (shark || heat >= 75) return "OFF THE RAILS";
  if (heat >= 38) return "HEATING UP";
  return "BUSINESS AS USUAL";
}

export function hamCount(orders: Order[]): number {
  return orders.filter((o) => HAM.has(o.type)).length;
}

export function ridiculousCount(orders: Order[]): number {
  return orders.filter((o) => RIDICULOUS.has(o.type)).length;
}

export function standingScore(n: Nation): number {
  return n.prosperity + n.legitimacy + n.industry * 0.4 + n.currency * 0.3 - n.unrest * 0.3;
}

export function applyInertia(state: MatchState, seats: { orders: Order[] }[]) {
  if (state.heat == null || !Number.isFinite(state.heat)) state.heat = state.era === "ww2" || state.era === "revwar" ? 62 : 18;
  const orders = seats.flatMap((s) => s.orders);
  const ham = hamCount(orders);
  const calm = orders.filter((o) => CALM.has(o.type)).length;

  if (state.shark) {
    if (ham >= 1) state.heat = clamp(state.heat + ham * 4);
    else state.heat = clamp(state.heat - 2);
    return;
  }

  if (ham === 0) {
    state.heat = clamp(state.heat - 7 - calm);
    state.tension = clamp(state.tension + (35 - state.tension) * 0.18);
    state.hostility = clamp(state.hostility + (28 - state.hostility) * 0.12);
  } else if (ham === 1 && state.heat < 42) {
    state.heat = clamp(state.heat + 5);
    state.tension = clamp(state.tension - 5);
    state.hostility = clamp(state.hostility - 2);
  } else {
    state.heat = clamp(state.heat + ham * 11 + (ham >= 3 ? 8 : 0));
  }
}

export function applyShark(state: MatchState, seats: { orders: Order[] }[]) {
  state.sharkJustOn = false;
  const heat = state.heat ?? 18;
  if (heat >= 65) state.heatHighTurns = (state.heatHighTurns || 0) + 1;
  else state.heatHighTurns = 0;
  if (state.shark) {
    if (heat < 50) {
      state.shark = false;
      emit(state, {
        kind: "alert",
        title: "THE ROOM EXHALES",
        body: "Heat dropped under 50. The wild brakes come back on.",
        nationIds: seats.map((s) => (s as { power?: PowerId }).power).filter(Boolean) as string[],
        causes: [],
        factors: [],
        visibility: "public",
        deltas: [],
      });
    }
    return;
  }
  if (heat < 75 && !((heat >= 65) && (state.heatHighTurns || 0) >= 3)) return;
  state.shark = true;
  state.sharkJustOn = true;
  emit(state, {
    kind: "alert",
    title: SHARK_LINE,
    body: "The world's business-as-usual brakes are off. Unlikely scenarios now land easily and often.",
    nationIds: seats.map((s) => (s as { power?: PowerId }).power).filter(Boolean) as string[],
    causes: [],
    factors: [],
    visibility: "public",
    deltas: [],
  });
  state.headlines = [SHARK_LINE, ...state.headlines.filter((h) => h !== SHARK_LINE)].slice(0, 3);
}

export function applyBalanceFriction(state: MatchState) {
  const seated = state.players.map((p) => state.nations[p.power]).filter(Boolean);
  if (seated.length < 2) return;
  const ranked = seated
    .map((n) => ({ n, score: standingScore(n) }))
    .sort((a, b) => b.score - a.score);
  const leader = ranked[0];
  const trailer = ranked[1];
  const gap = leader.score - trailer.score;
  if (gap < 15) {
    state.leadTurns = 0;
    state.flashpoint = false;
    return;
  }
  state.leadTurns = (state.leadTurns || 0) + 1;
  if ((state.leadTurns || 0) < 2) {
    state.flashpoint = false;
    return;
  }

  const swing = gap >= 28 ? 7 : 4;
  const extra = state.shark ? 3 : 0;
  for (const n of Object.values(state.nations)) {
    if (n.kind !== "neutral") continue;
    n.lean[leader.n.id] = clamp((n.lean[leader.n.id] || 40) - swing - extra);
    n.lean[trailer.n.id] = clamp((n.lean[trailer.n.id] || 40) + swing + 2 + extra);
  }

  for (const n of Object.values(state.nations)) {
    if (n.kind !== "power" || n.id === leader.n.id || n.id === trailer.n.id) continue;
    if (!n.allies.includes(trailer.n.id) && gap >= 24) n.allies = [...n.allies, trailer.n.id].slice(0, 6);
    n.lean[trailer.n.id] = clamp((n.lean[trailer.n.id] || 40) + 3 + extra);
    n.lean[leader.n.id] = clamp((n.lean[leader.n.id] || 40) - 3);
  }

  leader.n.trade = clamp(leader.n.trade - (gap >= 28 ? 3 : 2));
  leader.n.unrest = clamp(leader.n.unrest + (gap >= 28 ? 2 : 1));
  state.globalTrade = clamp(state.globalTrade - 2);
  state.hostility = clamp(state.hostility + 3);
  state.tension = clamp(state.tension + (gap >= 24 ? 4 : 2));
  state.flashpoint = gap >= 22;

  if (state.turn % 2 === 1) {
    emit(state, {
      kind: "neutral",
      title: gap >= 24 ? `${trailer.n.short} DRAWS A COUNTER-COALITION` : `${leader.n.short} MEETS HEDGING CAPITALS`,
      body: "Neutrals bargain both rooms. Trade lanes tighten. A regional flashpoint starts looking cheap.",
      nationIds: [leader.n.id, trailer.n.id],
      causes: [],
      factors: [],
      visibility: "public",
      deltas: [],
    });
  }
}

export function wildChance(state: MatchState, base: number): number {
  const heat = state.heat ?? 18;
  if (state.shark) return Math.min(0.92, base * 3.4);
  if (state.era === "openworld") return base * (heat < 36 ? 0.45 : heat < 62 ? 0.8 : 1.15);
  if (heat < 38) return base * 0.12;
  if (heat < 62) return base * 0.5;
  return base;
}

export function rareUnlocked(state: MatchState): boolean {
  if (state.shark) return true;
  if (state.era === "ww2" || state.era === "revwar") return (state.heat ?? 62) >= 50;
  if (state.era === "openworld") return (state.heat ?? 18) >= 32;
  return (state.heat ?? 18) >= 44;
}

export const SHARK_BANNER = SHARK_LINE;
