import { emit } from "./log.ts";
import { bump } from "./nations.ts";
import { clamp } from "./rng.ts";
import type { MatchState, Nation, Order, PowerId } from "./types.ts";

/** Live delayed-grudge engine. Revenge waits at least two turns, then branches by resentment. */

export const BULLY_ORDERS = new Set([
  "strike", "blockade", "air", "airstrike", "sanction", "tariff", "drones",
  "cyberwar", "sof", "artillery", "missile", "amphibious", "navy", "earths", "nuke",
]);

export const DEFUSE_ORDERS = new Set([
  "intel", "negotiate", "aid", "ceasefire", "mediate", "humaid", "peacekeep", "sof",
]);

const TAG = "RESENTFUL";

function mark(n: Nation, tag: string) {
  if (!n.hidden.includes(tag)) n.hidden.push(tag);
}

function unmark(n: Nation, tag: string) {
  n.hidden = n.hidden.filter((t) => t !== tag);
}

function weaker(bully: Nation, victim: Nation) {
  const score = (n: Nation) => n.readiness + n.troops / 40 + n.army + n.navy * 0.6;
  return score(victim) + 18 < score(bully) || victim.kind === "neutral";
}

export function plantGrudge(state: MatchState, bullyId: PowerId, victim: Nation, cause: string) {
  const bully = state.nations[bullyId];
  if (!bully || victim.id === bullyId) return;
  if (!weaker(bully, victim)) return;
  mark(victim, TAG);
  mark(victim, "COMPROMISED");
  victim.resentment = clamp((victim.resentment || 0) + 18);
  victim.lean[bullyId] = clamp((victim.lean[bullyId] || 40) - 6);
  bump(victim, "unrest", 4);
  const already = state.delayed.some((d) => d.eventId === `grudge:${victim.id}:${bullyId}`);
  if (already) return;
  const wait = state.shark ? 1 : 2;
  state.delayed.push({
    turn: state.turn + wait,
    eventId: `grudge:${victim.id}:${bullyId}`,
    apply: "grudge",
    nationId: victim.id,
    field: "readiness",
    delta: -8,
    title: `${victim.short} SMILES`,
    body: `${victim.name} complies in public. The file on ${bully.short} goes in a different drawer.`,
  });
  emit(state, {
    kind: "echo",
    title: `${victim.short} COMPLIES — FOR NOW`,
    body: "The concession is real. So is the look they hide when the cameras leave.",
    nationIds: [victim.id, bullyId],
    causes: cause ? [cause] : [],
    factors: [],
    visibility: bully.intel >= 72 ? bullyId : "hidden",
    deltas: [],
  });
}

export function defuseGrudge(state: MatchState, actor: PowerId, targetId: string, how: "intel" | "appease" | "lock") {
  const victim = state.nations[targetId];
  const self = state.nations[actor];
  if (!victim || !self) return false;
  if (!victim.hidden.includes(TAG) && !state.delayed.some((d) => d.eventId.startsWith(`grudge:${targetId}:`))) return false;
  unmark(victim, TAG);
  state.delayed = state.delayed.filter((d) => !d.eventId.startsWith(`grudge:${targetId}:`));
  if (how === "intel") {
    bump(self, "intel", -3);
    emit(state, {
      kind: "intel",
      title: `${self.short} CATCHES THE REVENGE FILE`,
      body: `${victim.short} was compiling a delayed hit. The stairwell is empty tonight.`,
      nationIds: [self.id, victim.id],
      causes: ["outsmart"],
      factors: [],
      visibility: actor,
      deltas: [],
    });
  } else if (how === "appease") {
    bump(victim, "unrest", -6);
    victim.lean[actor] = clamp((victim.lean[actor] || 40) + 8);
    emit(state, {
      kind: "echo",
      title: `${self.short} BUYS BACK THE GRUDGE`,
      body: "Gold, grain, or a quiet apology. The knife goes back in the drawer — this time.",
      nationIds: [self.id, victim.id],
      causes: ["appease"],
      factors: [],
      visibility: "public",
      deltas: [],
    });
  } else {
    mark(victim, "SUBVERTED");
    bump(victim, "sovereignty", -5);
    emit(state, {
      kind: "echo",
      title: `${self.short} LOCKS THE LEVERAGE`,
      body: `${victim.short} cannot move the revenge without asking permission they no longer have.`,
      nationIds: [self.id, victim.id],
      causes: ["lock"],
      factors: [],
      visibility: actor,
      deltas: [],
    });
  }
  return true;
}

export function maybeDefuseFromOrders(state: MatchState, power: PowerId, orders: Order[]) {
  for (const order of orders) {
    if (!DEFUSE_ORDERS.has(order.type)) continue;
    const targetId = order.target || state.players.find((p) => p.power !== power)?.power;
    if (!targetId) continue;
    if (order.type === "intel" || order.type === "sof") defuseGrudge(state, power, targetId, "intel");
    else if (order.type === "aid" || order.type === "humaid" || order.type === "negotiate" || order.type === "ceasefire") {
      defuseGrudge(state, power, targetId, "appease");
    } else defuseGrudge(state, power, targetId, "lock");
  }
}

export function fireGrudge(state: MatchState, fx: { nationId: string; eventId: string; title: string; body: string }) {
  const victim = state.nations[fx.nationId];
  if (!victim) return;
  const bullyId = fx.eventId.split(":")[2] as PowerId;
  const bully = state.nations[bullyId];
  if (!bully) return;
  if (!victim.hidden.includes(TAG)) return;
  unmark(victim, TAG);
  mark(victim, "SUBVERTED");
  const heat = victim.resentment || 0;
  let title = `${victim.short} DRAGS ITS FEET`;
  let body = "The file is still warm. Trade cools and a rival desk gets a copy.";
  if (heat >= 80) {
    for (const n of Object.values(state.nations)) {
      if (n.id === victim.id || n.id === bully.id) continue;
      n.lean[bullyId] = clamp((n.lean[bullyId] || 40) - 12);
      n.lean[victim.id] = clamp((n.lean[victim.id] || 40) + 8);
    }
    bump(bully, "readiness", -12);
    bump(bully, "unrest", 10);
    bump(bully, "army", -6);
    mark(bully, "INFILTRATED");
    state.hostility = clamp(state.hostility + 14);
    title = `${victim.short} ERUPTS`;
    body = "A surprise counter-coalition, a former-ally backstab, and a proxy fire in the same week.";
  } else if (heat >= 60) {
    bump(bully, "trade", -10);
    bump(bully, "readiness", -8);
    bump(bully, "intel", -6);
    mark(bully, "COMPROMISED");
    if (!victim.sanctions.includes(bullyId)) victim.sanctions.push(bullyId);
    title = `${victim.short} STRIKES BACK`;
    body = "Embargo, covert sabotage, and a diplomatic vote against the bully land together.";
  } else {
    bump(bully, "trade", -6);
    const rival = Object.values(state.nations).find((n) => n.id !== victim.id && n.id !== bully.id && n.kind === "power");
    if (rival) bump(rival, "intel", 4);
    title = `${victim.short} RESISTS IN SILENCE`;
    body = "Trade with the bully drops. Intel leaks to the bully's rivals.";
  }
  state.headlines = [title, body, `${victim.short} HAD BEEN COUNTING.`].slice(0, 3);
  emit(state, {
    kind: "battle",
    title,
    body,
    nationIds: [victim.id, bully.id],
    causes: ["resentment"],
    factors: [],
    visibility: "public",
    deltas: [],
  });
}

export function noteBullyOrders(state: MatchState, power: PowerId, orders: Order[]) {
  const self = state.nations[power];
  if (!self) return;
  for (const order of orders) {
    if (!BULLY_ORDERS.has(order.type)) continue;
    const targetId = order.target || state.players.find((p) => p.power !== power)?.power;
    const victim = targetId ? state.nations[targetId] : undefined;
    if (!victim || victim.id === power) continue;
    plantGrudge(state, power, victim, order.type);
  }
}
