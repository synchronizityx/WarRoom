import { playAutonomousTurn, playMatchTurns } from "./controller.ts";
import { ERAS, eraPack, oppositePower } from "./eras.ts";
import { createMatch, forceCard, publicView, scenarioPool, submitOrders } from "./resolve.ts";
import { WAR_ABILITIES } from "./wars.ts";
import type { EraId, MatchState, OrderType } from "./types.ts";

const BANNED = /poseidon|the firm|secret society|shadow government/i;
const PRESSURE: OrderType[] = [
  "strike", "blockade", "air", "amphibious", "drones", "cyberwar", "sanction", "earths", "grain", "ngo",
  "lawfare", "sof", "artillery", "space", "cultural", "reserves", "navy", "missiledef", "gold", "satrecon",
];

export interface QaFailure {
  label: string;
  reason: string;
  snapshot: Record<string, unknown>;
}

export interface QaReport {
  ok: boolean;
  batches: number;
  failures: QaFailure[];
  summary: string;
}

function snapshot(state: MatchState): Record<string, unknown> {
  return {
    era: state.era,
    turn: state.turn,
    phase: state.phase,
    tension: state.tension,
    trade: state.globalTrade,
    crisis: state.crisis?.id || null,
    headlines: state.headlines,
    rareFired: state.rareFired,
    hooksFired: state.hooksFired,
    delayed: state.delayed.length,
    winner: state.winner,
  };
}

export function inspectMatch(state: MatchState, label: string): QaFailure[] {
  const failures: QaFailure[] = [];
  const fail = (reason: string) => failures.push({ label, reason, snapshot: snapshot(state) });
  if (!Number.isFinite(state.tension) || !Number.isFinite(state.globalTrade) || !Number.isFinite(state.hostility) || !Number.isFinite(state.heat ?? 0)) fail("global NaN");
  if ((state.heat ?? 0) < 0 || (state.heat ?? 0) > 100) fail(`heat runaway ${state.heat}`);
  if (state.tension < 0 || state.tension > 100) fail(`tension runaway ${state.tension}`);
  if (state.globalTrade < 0 || state.globalTrade > 100) fail(`trade runaway ${state.globalTrade}`);
  if (state.delayed.length > 64) fail(`delayed runaway ${state.delayed.length}`);
  if (state.log.length > 2500) fail(`diagnostic log runaway ${state.log.length}`);
  if ((state.history || []).length > 48) fail(`history runaway ${(state.history || []).length}`);
  if (publicView(state, "QA").log.length > 24) fail("public history too fat for mobile sync");
  if (new Set(state.rareFired).size !== state.rareFired.length) fail("duplicate rare events");
  if (new Set(state.hooksFired).size !== state.hooksFired.length) fail("duplicate hook events");
  if (!state.winner && state.phase === "over") fail("over without winner");
  if (state.winner && state.phase !== "over") fail("winner without over");
  if (state.phase === "orders" && (state.submitted.p1 || state.submitted.p2 || state.pending.p1 || state.pending.p2)) fail("stuck submit/pending");
  if (state.lastRareTurn > state.turn) fail("rare cooldown ahead of turn");
  if (state.lastAnomalyTurn > state.turn) fail("anomaly cooldown ahead of turn");
  const view = publicView(state, "QA");
  const blob = JSON.stringify({
    headlines: state.headlines,
    logTitles: state.log.map((e) => e.title),
    bulletin: state.bulletin,
    crisis: state.crisis ? { id: state.crisis.id, title: state.crisis.title } : null,
    view: { ...view, crisis: view.crisis ? { id: view.crisis.id, title: view.crisis.title } : null, log: (view.log || []).map((e) => e.title) },
  });
  if (BANNED.test(blob)) fail("leaked shadow name");
  if (/"pending"|"submitted"|"underCurrent"|"quietMatch"|"debtEcho"|"heat"|"flashpoint"/.test(JSON.stringify(view))) fail("public view leak");
  for (const n of Object.values(state.nations)) {
    for (const [k, v] of Object.entries(n)) {
      if (typeof v === "number" && !Number.isFinite(v)) fail(`${n.id}.${k} NaN`);
      if (typeof v === "number" && Math.abs(v) > 20000) fail(`${n.id}.${k} runaway ${v}`);
    }
  }
  return failures;
}

function fingerprint(state: MatchState): string {
  return JSON.stringify({
    turn: state.turn,
    rng: state.rng,
    tension: state.tension,
    trade: state.globalTrade,
    headlines: state.headlines,
    crisis: state.crisis?.id || null,
    nations: Object.fromEntries(Object.entries(state.nations).map(([id, n]) => [id, {
      treasury: n.treasury, industry: n.industry, troops: n.troops, currency: n.currency, unrest: n.unrest,
    }])),
  });
}

function twin(era: EraId, player: string, seed: number) {
  const foe = oppositePower(eraPack(era), player);
  return createMatch({ mode: "sp", era, vsAi: true, difficulty: "high", playerPower: player, opponentPower: foe, seed });
}

export function runQaBatches(): QaReport {
  const failures: QaFailure[] = [];
  let batches = 0;

  for (const era of Object.keys(ERAS) as EraId[]) {
    for (const power of eraPack(era).powers) {
      batches += 1;
      const seed = 1000 + era.length * 17 + power.id.length * 3;
      const a = twin(era, power.id, seed);
      const b = twin(era, power.id, seed);
      const ra = playMatchTurns(a, 6, "high");
      const rb = playMatchTurns(b, 6, "high");
      if (!ra.ok) failures.push({ label: `${era}/${power.id}`, reason: ra.error || "AI turn failed", snapshot: snapshot(a) });
      if (!rb.ok) failures.push({ label: `${era}/${power.id}/twin`, reason: rb.error || "AI turn failed", snapshot: snapshot(b) });
      if (fingerprint(a) !== fingerprint(b)) failures.push({ label: `${era}/${power.id}`, reason: "seed mismatch", snapshot: snapshot(a) });
      failures.push(...inspectMatch(a, `${era}/${power.id}`));
    }
  }

  const abilities = [...new Set([...WAR_ABILITIES.map((w) => w.type), ...PRESSURE])];
  for (const type of abilities) {
    batches += 1;
    const board = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 46, vsAi: true });
    board.crisis = null;
    const submitted = submitOrders(board, "p1", [{ type, target: "prc" }]);
    if (!submitted.ok) failures.push({ label: type, reason: submitted.error || "ability rejected", snapshot: snapshot(board) });
    if (board.turn <= 1) failures.push({ label: type, reason: "ability softlock", snapshot: snapshot(board) });
    failures.push(...inspectMatch(board, type));
  }

  for (const id of scenarioPool()) {
    batches += 1;
    const s = createMatch({ mode: "sp", playerPower: "usa", opponentPower: "prc", seed: 47, vsAi: true, difficulty: "high" });
    if (!forceCard(s, id)) {
      failures.push({ label: id, reason: "unknown card", snapshot: snapshot(s) });
      continue;
    }
    const played = playAutonomousTurn(s, "high");
    if (!played.ok) failures.push({ label: id, reason: played.error || "card turn failed", snapshot: snapshot(s) });
    failures.push(...inspectMatch(s, id));
  }

  batches += 1;
  const open = createMatch({ mode: "sp", era: "openworld", playerPower: "eu", opponentPower: "rus", seed: 88, vsAi: true, difficulty: "high" });
  const openPlay = playMatchTurns(open, 10, "high");
  if (!openPlay.ok) failures.push({ label: "openworld-soak", reason: openPlay.error || "open soak failed", snapshot: snapshot(open) });
  failures.push(...inspectMatch(open, "openworld-soak"));

  const ok = failures.length === 0;
  const summary = ok
    ? `QA PASS · ${batches} batches · eras/countries/abilities/cards/anomalies clean`
    : `QA FAIL · ${failures.length} issue(s) across ${batches} batches`;
  return { ok, batches, failures, summary };
}
