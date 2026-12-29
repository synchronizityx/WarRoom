/** Shared match-length helpers. T is maxTurns. */

export function turnsRemaining(turn: number, maxTurns: number) {
  return maxTurns - turn + 1;
}

export function cardReachable(minTurn: number | undefined, maxTurns: number) {
  return (minTurn || 1) <= maxTurns;
}

/** 1776 progressive map. Stage 2 unlocks at ceil(0.25*T)+1; Stage 3 at ceil(0.65*T)+1. */
export function revwarStageTurn(stage: 2 | 3, maxTurns: number) {
  const pct = stage === 2 ? 0.25 : 0.65;
  return Math.ceil(pct * maxTurns) + 1;
}

export function revwarMapStage(turn: number, maxTurns: number): 1 | 2 | 3 {
  if (turn >= revwarStageTurn(3, maxTurns)) return 3;
  if (turn >= revwarStageTurn(2, maxTurns)) return 2;
  return 1;
}

export function scaledMinTurn(minTurn: number, maxTurns: number, baseTurns = 12) {
  return Math.max(1, Math.round(minTurn * maxTurns / baseTurns));
}

export function cubaChainFits(maxTurns: number) {
  return maxTurns >= 16 && maxTurns <= 18;
}

export function cubaChainCanStart(turn: number, maxTurns: number) {
  return cubaChainFits(maxTurns) && turn >= 2 && turnsRemaining(turn, maxTurns) >= 15;
}

export function missileChainCanStart(turn: number, maxTurns: number) {
  return turn >= 4 && turnsRemaining(turn, maxTurns) >= 9;
}

/** Midterms prep for a later patch. */
export function midtermsTurn(maxTurns: number) {
  if (maxTurns < 10) return null;
  return Math.round((2 * maxTurns) / 3);
}

/** Impeachment prep for a later patch. */
export function impeachmentEnabled(maxTurns: number) {
  return maxTurns >= 10;
}

export function impeachmentCanStart(turn: number, maxTurns: number) {
  return impeachmentEnabled(maxTurns) && turnsRemaining(turn, maxTurns) >= 4;
}
