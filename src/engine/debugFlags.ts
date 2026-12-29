import { allPackEvents, pickPackCrisis } from "./content/packLoader.ts";
import { isClimateFinaleCard } from "./patch4e.ts";
import { isLongMemoryCard } from "./longMemory.ts";
import { isCounterweightCard, isDonroeCard, isOpenHandCard } from "./patch5.ts";
import { isSunriseCard } from "./sunrise.ts";
import type { MatchState } from "./types.ts";

export type DeckDial = "rare" | "normal" | "common";
export type PacingDial = "off" | "normal" | "always-finish";
export type DriftDial = "off" | "gentle" | "normal" | "fierce";
export type TempoDial = "slow" | "normal" | "fast";
export type BalanceDial = "off" | "light-assist";

export interface DebugPrefs {
  arcs: boolean;
  diplomacy: boolean;
  events: boolean;
  bonus: boolean;
  ending: boolean;
  quiet_room: DeckDial;
  morning_coffee: DeckDial;
  front_porch: DeckDial;
  potluck: DeckDial;
  pacing: PacingDial;
  drift: DriftDial;
  tempo: TempoDial;
  balance: BalanceDial;
}

export const DEBUG_STORE_KEY = "warroom-debug";

export function defaultDebugPrefs(): DebugPrefs {
  return {
    arcs: true,
    diplomacy: false,
    events: true,
    bonus: true,
    ending: false,
    quiet_room: "normal",
    morning_coffee: "normal",
    front_porch: "normal",
    potluck: "normal",
    pacing: "normal",
    drift: "normal",
    tempo: "normal",
    balance: "off",
  };
}

export function deckWeight(dial: DeckDial | undefined) {
  if (dial === "rare") return 0.5;
  if (dial === "common") return 2;
  return 1;
}

export function tempoScale(dial: TempoDial | undefined) {
  if (dial === "slow") return 0.5;
  if (dial === "fast") return 1.5;
  return 1;
}

function asBool(raw: unknown, fallback: boolean) {
  if (raw === true || raw === "1" || raw === "true" || raw === "on") return true;
  if (raw === false || raw === "0" || raw === "false" || raw === "off") return false;
  return fallback;
}

function asDial<T extends string>(raw: unknown, allowed: readonly T[], fallback: T): T {
  const value = String(raw || "").toLowerCase().replace(/_/g, "-");
  return (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function normalizeDebugPrefs(raw?: Partial<DebugPrefs> | Record<string, unknown> | null): DebugPrefs {
  const base = defaultDebugPrefs();
  if (!raw) return base;
  return {
    arcs: asBool(raw.arcs, base.arcs),
    diplomacy: asBool(raw.diplomacy, base.diplomacy),
    events: asBool(raw.events, base.events),
    bonus: asBool(raw.bonus, base.bonus),
    ending: asBool(raw.ending, base.ending),
    quiet_room: asDial(raw.quiet_room, ["rare", "normal", "common"], base.quiet_room),
    morning_coffee: asDial(raw.morning_coffee, ["rare", "normal", "common"], base.morning_coffee),
    front_porch: asDial(raw.front_porch, ["rare", "normal", "common"], base.front_porch),
    potluck: asDial(raw.potluck, ["rare", "normal", "common"], base.potluck),
    pacing: asDial(raw.pacing, ["off", "normal", "always-finish"], base.pacing),
    drift: asDial(raw.drift, ["off", "gentle", "normal", "fierce"], base.drift),
    tempo: asDial(raw.tempo, ["slow", "normal", "fast"], base.tempo),
    balance: asDial(raw.balance, ["off", "light-assist"], base.balance),
  };
}

export function matchDebugPrefs(state: MatchState): DebugPrefs {
  return normalizeDebugPrefs(state.debugPrefs || defaultDebugPrefs());
}

function tagsOf(event: { tags?: string[] }) {
  return (event.tags || []).map((tag) => String(tag).toLowerCase());
}

export function cardBlockedByDebug(state: MatchState, card: { id?: string; tags?: string[] } | null | undefined) {
  if (!card?.id) return false;
  const prefs = matchDebugPrefs(state);
  const event = allPackEvents().find((row) => row.id === card.id) || card;
  if (!prefs.arcs && isLongMemoryCard(event)) return true;
  if (!prefs.events && tagsOf(event).includes("power_shift")) return true;
  if (!prefs.bonus && (isDonroeCard(event) || isCounterweightCard(event) || isOpenHandCard(event) || isSunriseCard(event))) return true;
  if (!prefs.ending && isClimateFinaleCard(card.id)) return true;
  return false;
}

export function applyDebugPrefs(state: MatchState, raw?: Partial<DebugPrefs> | Record<string, unknown> | null, opts?: { snapshotTuning?: boolean }) {
  const incoming = normalizeDebugPrefs(raw);
  const current = state.debugPrefs ? normalizeDebugPrefs(state.debugPrefs) : defaultDebugPrefs();
  const next: DebugPrefs = opts?.snapshotTuning === false
    ? { ...incoming, quiet_room: current.quiet_room, morning_coffee: current.morning_coffee, front_porch: current.front_porch, potluck: current.potluck, pacing: current.pacing, drift: current.drift, tempo: current.tempo, balance: current.balance }
    : incoming;
  state.debugPrefs = next;
  if (!state.patch5) state.patch5 = {};
  state.patch5.enableDonroeDoctrine = next.bonus;
  state.patch5.enableCounterweight = next.bonus;
  state.patch5.enableOpenHand = next.bonus;
  if (!state.sunrise) state.sunrise = {};
  state.sunrise.enableSunrise = next.bonus;
  if (!state.longMemory) state.longMemory = {};
  state.longMemory.enabled = next.arcs;
  state.longMemory.pacing = next.pacing;
  if (!state.patch4e) state.patch4e = {};
  state.patch4e.climateFinaleEnabled = next.ending;
  state.patch4e.forceFinale = next.ending;
  if (state.crisis && cardBlockedByDebug(state, state.crisis)) {
    const replacement = pickPackCrisis(state, state.turn);
    state.crisis = replacement && !cardBlockedByDebug(state, replacement) ? replacement : null;
  }
  return next;
}

export function applySeatAssist(state: MatchState) {
  const prefs = matchDebugPrefs(state);
  if (prefs.balance !== "light-assist" || state.mode !== "mp" || state.debugSeatAssist) return;
  const halfway = Math.ceil(state.maxTurns / 2);
  if (state.turn !== halfway) return;
  const first = state.players[0];
  const second = state.players[1];
  if (!first || !second) return;
  const standing = (power: string) => {
    const n = state.nations[power];
    if (!n) return 0;
    return n.prosperity + n.legitimacy + n.industry * 0.4 + n.currency * 0.3 - n.unrest * 0.3;
  };
  if (standing(second.power) >= standing(first.power)) return;
  const seat = state.nations[second.power];
  if (!seat) return;
  seat.treasury = Math.min(100, (seat.treasury || 0) + 1);
  seat.trade = Math.min(100, (seat.trade || 0) + 1);
  state.debugSeatAssist = true;
  state.headlines = ["The second chair gets a little room to catch up.", ...state.headlines].slice(0, 3);
}

export function scaleTurnHeat(state: MatchState, before: number) {
  const scale = tempoScale(matchDebugPrefs(state).tempo);
  if (scale === 1) return;
  const after = state.heat ?? before;
  const raw = before + (after - before) * scale + (state.debugTempoCarry || 0);
  const rounded = Math.round(raw);
  state.debugTempoCarry = raw - rounded;
  state.heat = Math.max(0, Math.min(100, rounded));
}

export function debugSummaryLine(prefs: DebugPrefs) {
  const defaults = defaultDebugPrefs();
  const bits: string[] = [];
  if (prefs.arcs !== defaults.arcs) bits.push(`Story arcs ${prefs.arcs ? "On" : "Off"}`);
  if (prefs.diplomacy !== defaults.diplomacy) bits.push(`AI diplomacy ${prefs.diplomacy ? "On" : "Off"}`);
  if (prefs.events !== defaults.events) bits.push(`Event chains ${prefs.events ? "On" : "Off"}`);
  if (prefs.bonus !== defaults.bonus) bits.push(`Bonus decks ${prefs.bonus ? "On" : "Off"}`);
  if (prefs.ending !== defaults.ending) bits.push(`Finale event ${prefs.ending ? "On" : "Off"}`);
  const dial = (label: string, value: string, fallback: string) => {
    if (value !== fallback) bits.push(`${label} ${value.replace(/-/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase())}`);
  };
  dial("The Quiet Room", prefs.quiet_room, defaults.quiet_room);
  dial("Morning Coffee", prefs.morning_coffee, defaults.morning_coffee);
  dial("The Front Porch", prefs.front_porch, defaults.front_porch);
  dial("The Potluck", prefs.potluck, defaults.potluck);
  dial("Story pacing", prefs.pacing, defaults.pacing);
  dial("AI diplomacy", prefs.drift, defaults.drift);
  dial("Game tempo", prefs.tempo, defaults.tempo);
  dial("Seat balance", prefs.balance, defaults.balance);
  return bits.length ? `Debug: ${bits.join(" · ")}` : "";
}
