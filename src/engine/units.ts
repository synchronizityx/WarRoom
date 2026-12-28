import type { EraId, Nation, NationId, Order, PowerId } from "./types.ts";
import type { CommitSize } from "./wars.ts";

export type { CommitSize };
export type UnitField = "troops" | "army" | "navy" | "air" | "drones" | "missiles";
export type BuildJob = { field: UnitField; delta: number; readyTurn: number; label: string };
export type UnitSnap = Partial<Record<UnitField, number>>;

export interface UnitChip {
  field: UnitField;
  key: string;
  label: string;
  value: number;
  display: string;
  delta?: number;
  queued?: number;
}

const COMMIT_FRAC: Record<CommitSize, number> = { small: 0.28, medium: 0.55, allin: 0.9 };
const COMMIT_SCALE: Record<CommitSize, number> = { small: 0.55, medium: 1, allin: 1.45 };

export function normalizeUnitCommit(commit?: string, stance?: string): CommitSize {
  if (commit === "small" || commit === "medium" || commit === "allin") return commit;
  if (stance === "allout") return "allin";
  return "medium";
}

export function commitFraction(commit: CommitSize): number {
  return COMMIT_FRAC[commit];
}

export function commitScale(commit: CommitSize): number {
  return COMMIT_SCALE[commit];
}

export function stanceForCommit(commit: CommitSize): "standard" | "allout" {
  return commit === "allin" ? "allout" : "standard";
}

export function eraAllows(era: EraId | string | undefined, field: UnitField): boolean {
  if (era === "revwar") return field === "troops" || field === "army" || field === "navy" || field === "drones";
  if (era === "ww2") return field !== "missiles";
  if (era === "ufo1947") return field === "troops" || field === "air";
  return true;
}

export function unitLabel(era: EraId | string | undefined, field: UnitField): string {
  if (era === "revwar") {
    if (field === "troops") return "REGIMENTS";
    if (field === "army") return "MILITIA";
    if (field === "navy") return "SHIPS";
    if (field === "drones") return "CAVALRY";
    return String(field).toUpperCase();
  }
  if (era === "ww2") {
    if (field === "troops") return "INFANTRY";
    if (field === "army") return "ARMOR";
    if (field === "air") return "PLANES";
    if (field === "navy") return "FLEETS";
    if (field === "drones") return "SUBS";
    return String(field).toUpperCase();
  }
  if (era === "ufo1947") {
    if (field === "troops") return "CREW";
    if (field === "air") return "JETS";
    return String(field).toUpperCase();
  }
  if (field === "troops") return "TROOPS";
  if (field === "army") return "ARMOR";
  if (field === "air") return "JETS";
  if (field === "navy") return "NAVY";
  if (field === "drones") return "DRONES";
  if (field === "missiles") return "MISSILES";
  return String(field).toUpperCase();
}

export function orderUnitField(type: string, kind: "clash" | "blockade" | "airstrike" | "showdown"): UnitField {
  if (type === "drones") return "drones";
  if (type === "missile") return "missiles";
  if (kind === "airstrike") return "air";
  if (kind === "blockade") return "navy";
  return "army";
}

export function stampUnitPools(nations: Record<string, Nation>, era: EraId | string) {
  for (const n of Object.values(nations)) {
    n.buildQueue = n.buildQueue || [];
    if (era === "revwar") {
      n.drones = Math.max(8, Math.round((n.army || 40) * 0.4));
      n.missiles = 0;
      n.air = 0;
    } else if (era === "ww2") {
      n.drones = Math.max(6, Math.round((n.navy || 40) * 0.35));
      n.missiles = 0;
    } else if (era === "ufo1947") {
      n.drones = 0;
      n.missiles = 0;
    } else {
      n.drones = n.drones || Math.max(8, Math.round((n.air || 48) * 0.45));
      n.missiles = n.missiles || Math.max(6, Math.round((n.army || 50) * 0.28));
    }
    n.unitSnap = snapshotUnits(n);
  }
}

export function snapshotUnits(n: Nation): UnitSnap {
  return {
    troops: n.troops || 0,
    army: n.army || 0,
    navy: n.navy || 0,
    air: n.air || 0,
    drones: n.drones || 0,
    missiles: n.missiles || 0,
  };
}

export function queuedDelta(n: Nation, field: UnitField): number {
  return (n.buildQueue || []).filter((j) => j.field === field).reduce((a, j) => a + j.delta, 0);
}

export function enqueueBuild(n: Nation, jobs: BuildJob[]) {
  n.buildQueue = [...(n.buildQueue || []), ...jobs];
}

export function buildupJobs(type: string, era: EraId | string | undefined, turn: number): BuildJob[] | null {
  const ready1 = turn + 1;
  const ready2 = turn + 2;
  if (type === "raise" || type === "army") {
    if (era === "revwar") return [
      { field: "troops", delta: 18, readyTurn: ready1, label: "REGIMENTS" },
      { field: "army", delta: 10, readyTurn: ready1, label: "MILITIA" },
    ];
    return [
      { field: "troops", delta: 220, readyTurn: ready1, label: era === "ww2" ? "INFANTRY" : "TROOPS" },
      { field: "army", delta: 10, readyTurn: ready1, label: era === "ww2" ? "ARMOR" : "ARMOR" },
    ];
  }
  if (type === "air" && eraAllows(era, "air")) return [{ field: "air", delta: 8, readyTurn: ready1, label: unitLabel(era, "air") }];
  if (type === "navy") return [{ field: "navy", delta: 8, readyTurn: ready1, label: unitLabel(era, "navy") }];
  if (type === "drones" && eraAllows(era, "drones")) return [{ field: "drones", delta: 8, readyTurn: ready1, label: unitLabel(era, "drones") }];
  if (type === "missile" && eraAllows(era, "missiles")) return [{ field: "missiles", delta: 6, readyTurn: ready2, label: "MISSILES" }];
  return null;
}

export function isBuildOrder(type: string, target: string | undefined, selfId: string): boolean {
  if (target && target !== selfId) return false;
  return type === "raise" || type === "army" || type === "air" || type === "navy" || type === "drones" || type === "missile";
}

export function tickBuildQueues(
  nations: Record<string, Nation>,
  turn: number,
  apply: (n: Nation, field: UnitField, delta: number, label: string) => void,
) {
  for (const n of Object.values(nations)) {
    const due = (n.buildQueue || []).filter((j) => j.readyTurn <= turn);
    n.buildQueue = (n.buildQueue || []).filter((j) => j.readyTurn > turn);
    for (const job of due) apply(n, job.field, job.delta, job.label);
  }
}

export function committedCount(pool: number, commit: CommitSize): number {
  if (pool <= 0) return 0;
  return Math.max(1, Math.min(pool, Math.round(pool * commitFraction(commit))));
}

export function fogCount(value: number, intel: number): number {
  const band = intel >= 70 ? 4 : intel >= 45 ? 8 : 16;
  return Math.max(0, Math.round(value / band) * band);
}

export function fogRange(value: number, intel: number): string {
  const mid = fogCount(value, intel);
  const band = intel >= 70 ? 4 : intel >= 45 ? 8 : 16;
  return `${Math.max(0, mid - band)}-${mid + band}`;
}

export function fogNationUnits(n: Nation, intel: number, own: boolean): Nation {
  if (own) return n;
  return {
    ...n,
    troops: fogCount(n.troops || 0, intel),
    army: fogCount(n.army || 0, intel),
    navy: fogCount(n.navy || 0, intel),
    air: fogCount(n.air || 0, intel),
    drones: fogCount(n.drones || 0, intel),
    missiles: fogCount(n.missiles || 0, intel),
    reserves: fogCount(n.reserves || 0, intel),
    gold: fogCount(n.gold || 0, intel),
    hidden: [],
    buildQueue: [],
    intelFog: true,
  } as Nation;
}

export function chipsFor(n: Nation, era: EraId | string | undefined, opts?: { intel?: number; own?: boolean }): UnitChip[] {
  const fields: UnitField[] = ["troops", "army", "navy", "air", "drones", "missiles"];
  const intel = opts?.intel ?? 100;
  const own = !!opts?.own;
  return fields.filter((field) => eraAllows(era, field)).map((field) => {
    const raw = Number(n[field] || 0);
    const snap = n.unitSnap?.[field];
    const delta = own && snap != null ? Math.round(raw - snap) : undefined;
    const queued = own ? queuedDelta(n, field) : 0;
    const display = own ? String(Math.round(raw)) : fogRange(raw, intel);
    return { field, key: field, label: unitLabel(era, field), value: raw, display, delta, queued };
  });
}

export function victoryTracks(me: Nation, rival: Nation | null, tension: number) {
  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  const kit = (n: Nation) => (n.army || 0) + (n.navy || 0) + (n.air || 0) + (n.drones || 0) + (n.missiles || 0) + Math.min(40, (n.troops || 0) / 40);
  const military = clamp(((me.readiness || 0) + kit(me) / 3 + tension * 0.25) / 1.7);
  const economic = clamp(((me.industry || 0) + (me.prosperity || 0) + (me.gdp || 0) + (me.compute || 0) + (100 - tension)) / 5);
  const diplomatic = clamp(((me.legitimacy || 0) + (me.allies?.length || 0) * 12 + (100 - tension)) / 2.3);
  const collapse = rival
    ? clamp((100 - (rival.legitimacy || 0)) * 0.45 + (100 - (rival.prosperity || 0)) * 0.25 + (rival.unrest || 0) * 0.3)
    : 0;
  return { military, economic, diplomatic, collapse };
}

export function isAllyPair(a?: Nation | null, b?: Nation | null): boolean {
  if (!a || !b || a.id === b.id) return false;
  return !!(a.allies?.includes(b.id) || b.allies?.includes(a.id));
}

const STREET_CALM = [
  "Barista: Have you seen the cost of eggs lately?",
  "Spouse: Why is this app on my phone suddenly in Chinese?",
  "Cab driver: The night shift pays better when the ports stay open.",
  "Teacher: Half the class asked if the lights will stay on.",
];
const STREET_HOT = [
  "Neighbor: Sirens again. Nobody is saying whose they are.",
  "Clerk: Shelves emptied before the noon news.",
  "Spouse: Why is this app on my phone suddenly in Chinese?",
  "Dockhand: The cranes stopped. Nobody signed for the last crate.",
];
const INTEL_CALM = [
  "NSA: Cybersecurity firms privately seeking emergency correspondence",
  "Quiet cable: Allied desks asking for a longer pause",
  "Treasury note: Swap lines stay warm, not loud",
];
const INTEL_HOT = [
  "FBI BRIEF: Chain of custody broken on ballots #30149-414547",
  "3 armed militants neutralized at Cairo airport",
  "NSA: Cybersecurity firms privately seeking emergency correspondence",
  "Watch desk: Unmarked hulls lingering outside the strait",
];

export function chatterLine(opts: { tension: number; mood?: string; turn: number; shark?: boolean }): string {
  const hot = opts.shark || opts.tension >= 55 || /war|crisis|pressure|dark/i.test(opts.mood || "");
  const street = hot ? STREET_HOT : STREET_CALM;
  const intel = hot ? INTEL_HOT : INTEL_CALM;
  const bag = opts.turn % 2 === 0 ? intel : street;
  return bag[Math.abs(opts.turn + Math.round(opts.tension)) % bag.length];
}

export function attackLabel(era: EraId | string | undefined, type: string): string {
  if (era === "revwar") {
    if (type === "strike") return "SEND TROOPS";
    if (type === "navy") return "SEND NAVY";
    if (type === "blockade") return "BLOCKADE";
  }
  if (era === "ww2") {
    if (type === "strike") return "SEND TROOPS";
    if (type === "air") return "SEND PLANES";
    if (type === "navy") return "SEND NAVY";
    if (type === "blockade") return "U-BOATS";
  }
  if (type === "strike") return "SEND TROOPS";
  if (type === "air") return "SEND JETS";
  if (type === "navy") return "SEND NAVY";
  if (type === "missile") return "STRIKE";
  return type.toUpperCase();
}

export type { NationId, Order, PowerId };
