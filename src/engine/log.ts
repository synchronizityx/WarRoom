import type { Delta, Factor, GameEvent, MatchState, NationId, PowerId } from "./types.ts";

export function emit(
  state: MatchState,
  partial: Omit<GameEvent, "id" | "turn"> & { id?: string },
): GameEvent {
  state.seq += 1;
  const ev: GameEvent = {
    id: partial.id || `e${state.turn}-${state.seq}`,
    turn: state.turn,
    kind: partial.kind,
    title: partial.title,
    body: partial.body,
    nationIds: partial.nationIds,
    causes: partial.causes,
    factors: partial.factors,
    visibility: partial.visibility,
    deltas: partial.deltas,
  };
  state.log.push(ev);
  if (state.log.length > 600) state.log = state.log.slice(-400);
  if (!state.history) state.history = [];
  if (isMeaningful(ev)) {
    state.history.push(ev);
    if (state.history.length > 48) state.history = state.history.slice(-48);
  }
  return ev;
}

export function isMeaningful(ev: GameEvent): boolean {
  if (ev.kind !== "delta") return true;
  if (ev.causes.length) return true;
  return ev.deltas.some((d) => Math.abs(d.to - d.from) >= 3);
}

export function visibleLog(state: MatchState, power?: PowerId): GameEvent[] {
  return state.log.filter((e) => e.visibility === "public" || (power && e.visibility === power));
}

export function playerHistory(state: MatchState, power?: PowerId): GameEvent[] {
  return (state.history || []).filter((e) => e.visibility === "public" || (power && e.visibility === power)).slice(-24);
}

export function diagnosticLog(state: MatchState): GameEvent[] {
  return state.log;
}

export function whyChain(state: MatchState, nationId: NationId, field: string, power?: PowerId): GameEvent[] {
  const vis = visibleLog(state, power);
  const hits = vis.filter((e) => e.deltas.some((d) => d.nationId === nationId && d.field === field));
  const ids = new Set<string>();
  const out: GameEvent[] = [];
  const walk = (id: string) => {
    if (ids.has(id)) return;
    const ev = vis.find((e) => e.id === id);
    if (!ev) return;
    ids.add(id);
    for (const c of ev.causes) walk(c);
    out.push(ev);
  };
  for (const h of hits.slice(-8)) walk(h.id);
  return out;
}

export function delta(nationId: NationId, field: string, from: number, to: number): Delta {
  return { nationId, field, from, to };
}

export function factor(label: string, deltaValue: number, kind: Factor["kind"]): Factor {
  return { label, delta: deltaValue, kind };
}
