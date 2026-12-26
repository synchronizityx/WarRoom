import { chooseAiOrders } from "./ai.ts";
import { submitOrders } from "./resolve.ts";
import type { Difficulty, MatchState, Order } from "./types.ts";

export function decideOrders(state: MatchState, playerId: string, difficulty?: Difficulty): Order[] {
  const seat = state.players.find((p) => p.id === playerId);
  if (!seat) return [];
  return chooseAiOrders(state, seat.power, difficulty || state.difficulty || "medium");
}

export function playAutonomousTurn(state: MatchState, difficulty?: Difficulty): { ok: boolean; error?: string } {
  if (state.phase === "over" || state.winner) return { ok: false, error: "Match over" };
  const actor = state.players.find((p) => !p.isAi) || state.players[0];
  if (!actor) return { ok: false, error: "No seat" };
  if (state.submitted[actor.id]) return { ok: false, error: "Already submitted" };
  const orders = decideOrders(state, actor.id, difficulty || "high");
  if (!orders.length) return { ok: false, error: "AI produced no orders" };
  return submitOrders(state, actor.id, orders);
}

export function playMatchTurns(state: MatchState, turns: number, difficulty?: Difficulty): { ok: boolean; error?: string; played: number } {
  let played = 0;
  for (let i = 0; i < turns; i++) {
    if (state.winner || state.phase === "over") break;
    const before = state.turn;
    const result = playAutonomousTurn(state, difficulty);
    if (!result.ok) return { ...result, played };
    if (state.turn <= before) return { ok: false, error: "Softlock: turn did not advance", played };
    played += 1;
  }
  return { ok: true, played };
}
