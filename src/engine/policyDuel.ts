import type { MatchState, PowerId } from "./types.ts";

export const DUEL_MOVES = [
  { id: "accept", label: "ACCEPT" },
  { id: "reject", label: "REJECT" },
  { id: "counter", label: "COUNTEROFFER" },
  { id: "waveoff", label: "WAVE OFF" },
] as const;

export type DuelMove = (typeof DUEL_MOVES)[number]["id"];

export function maybeOpenDuel(state: MatchState) {
  if (state.era !== "modern" && state.era !== "openworld") return;
  if (state.policyDuel && !state.policyDuel.revealed) return;
  const hot = (state.lastOrders || []).some((seat) => seat.orders.some((o) => o.type === "tariff" || o.type === "sanction" || o.type === "negotiate"));
  if (!hot || state.turn < 2) return;
  const a = state.players[0]?.power;
  const b = state.players[1]?.power;
  if (!a || !b) return;
  state.policyDuel = {
    id: `duel-${state.turn}`,
    title: "SEALED POLICY DUEL",
    body: `${state.nations[a]?.short || a} and ${state.nations[b]?.short || b} lock a trade move. Nothing opens until both seals break.`,
    sealed: { p1: null, p2: null },
    revealed: false,
  };
}

export function lockDuel(state: MatchState, playerId: string, move: string) {
  const duel = state.policyDuel;
  if (!duel || duel.revealed) return { ok: false as const, error: "No open duel." };
  if (move !== "accept" && move !== "reject" && move !== "counter" && move !== "waveoff") {
    return { ok: false as const, error: "Unknown duel move." };
  }
  duel.sealed[playerId] = move;
  const other = playerId === "p1" ? "p2" : "p1";
  if (state.players.find((p) => p.id === other)?.isAi && !duel.sealed[other]) {
    duel.sealed[other] = move === "waveoff" ? "waveoff" : "counter";
  }
  if (duel.sealed.p1 && duel.sealed.p2) revealDuel(state);
  return { ok: true as const };
}

export function revealDuel(state: MatchState) {
  const duel = state.policyDuel;
  if (!duel || duel.revealed) return;
  duel.revealed = true;
  const left = duel.sealed.p1;
  const right = duel.sealed.p2;
  const a = state.nations[state.players[0].power];
  const b = state.nations[state.players[1].power];
  if (left === "waveoff" || right === "waveoff") {
    state.headlines = ["POLICY DUEL WAVED OFF. THE TURN KEEPS MOVING.", ...state.headlines].slice(0, 3);
    return;
  }
  if (left === "accept" && right === "accept") {
    if (a) a.trade = Math.min(100, (a.trade || 50) + 4);
    if (b) b.trade = Math.min(100, (b.trade || 50) + 4);
    state.headlines = ["BOTH CAPITALS ACCEPT THE CORRIDOR TERMS.", ...state.headlines].slice(0, 3);
    return;
  }
  if (a) a.legitimacy = Math.max(0, (a.legitimacy || 50) - 2);
  if (b) b.unrest = Math.min(100, (b.unrest || 20) + 2);
  state.headlines = ["THE SEALED DUEL LANDS WITHOUT A SHARED TEXT.", ...state.headlines].slice(0, 3);
}

export function publicDuel(state: MatchState, you?: PowerId) {
  const duel = state.policyDuel;
  if (!duel) return null;
  const seat = state.players.find((p) => p.power === you)?.id;
  return {
    id: duel.id,
    title: duel.title,
    body: duel.body,
    revealed: !!duel.revealed,
    myMove: seat ? duel.sealed[seat] : null,
    moves: duel.revealed ? { ...duel.sealed } : null,
  };
}
