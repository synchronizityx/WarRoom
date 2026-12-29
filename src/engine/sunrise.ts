import type { CrisisCard, MatchState } from "./types.ts";
import { allPackEvents, rememberPackPick, toPackCrisis } from "./content/packLoader.ts";
import type { PackEvent } from "./content/types.ts";
import { cardReachable } from "./matchLength.ts";
import { scriptedCrisisCampaign } from "./muzeTrack.ts";
import { CUBA_CHAIN_IDS } from "./patch4b.ts";

export const SUNRISE_OLD_CUBA_IDS = [
  "GPT_DD_001", "GPT_DD_004", "GPT_DD_010", "GPT_DD_016",
  "MUZ_DD_001", "MUZ_DD_002", "MUZ_DD_003", "MUZ_DD_004", "MUZ_DD_005", "MUZ_DD_006", "MUZ_DD_007", "MUZ_DD_008",
  "CPL_DD_001", "CPL_DD_002", "CPL_DD_003", "CPL_DD_004", "CPL_DD_005", "CPL_DD_006", "CPL_DD_007", "CPL_DD_008",
  "CLD_DD_001", "CLD_DD_002", "CLD_DD_003", "CLD_DD_004", "CLD_DD_005", "CLD_DD_006", "CLD_DD_007", "CLD_DD_008",
  "CLD_CW_043",
] as const;

export const SUNRISE_OLD_VEN_IDS = [
  "GPT_DD_002", "GPT_DD_011", "MUZ_DD_009", "MUZ_DD_010", "CPL_DD_011", "CLD_DD_013", "CLD_DD_014",
] as const;

const CUBA_CHAIN_SCENES = new Set(["CLD_SR_001", "CLD_SR_004", "CLD_SR_036", "CLD_SR_100"]);
const CONFLICT_CARDS = new Set(["CLD_SR_021", "CLD_SR_085"]);
const CUBA_CONFLICT_CARDS = new Set(["CLD_SR_036", "CLD_SR_087"]);
const MEX_COL_IDS = new Set([
  "CLD_SR_061", "CLD_SR_062", "CLD_SR_063", "CLD_SR_064", "CLD_SR_065", "CLD_SR_066", "CLD_SR_067", "CLD_SR_068",
  "CLD_SR_069", "CLD_SR_070", "CLD_SR_071", "CLD_SR_072", "CLD_SR_073", "CLD_SR_074", "CLD_SR_075", "CLD_SR_076",
  "CLD_SR_078", "CLD_SR_079", "CLD_SR_080", "CLD_SR_081",
]);

export interface SunriseState {
  enableSunrise?: boolean;
  cubaFree?: boolean;
  venFree?: boolean;
  cubaFreeTurn?: number;
  venFreeTurn?: number;
  cubaPending?: boolean;
  venPending?: boolean;
  conflict?: boolean;
  cubaConflict?: boolean;
  cubaPhase?: number;
  venPhase?: number;
  cubaPhasePending?: number;
  venPhasePending?: number;
  primary?: "cuba" | "venezuela";
  shown?: number;
  rng?: number;
  openedTurn?: number;
  ticker?: string[];
}

function tagsOf(event: { tags?: string[] }) {
  return (event.tags || []).map((tag) => String(tag).toLowerCase());
}

export function isSunriseCard(event: { tags?: string[]; id?: string }) {
  return tagsOf(event).includes("sunrise") || String(event.id || "").startsWith("CLD_SR_");
}

function bag(state: MatchState): SunriseState {
  if (!state.sunrise) state.sunrise = {};
  return state.sunrise;
}

function modernish(state: MatchState) {
  return state.era === "modern" || state.era === "openworld";
}

export function sunriseEnabled(state: MatchState) {
  return modernish(state) && bag(state).enableSunrise !== false && !scriptedCrisisCampaign(state.campaignId);
}

function nextSunriseRng(state: MatchState) {
  const held = bag(state);
  if (held.rng == null) held.rng = (state.seed ^ 0x51f15e5d) >>> 0;
  held.rng = (Math.imul(held.rng, 1664525) + 1013904223) >>> 0;
  return held.rng / 4294967296;
}

function cubaChainActive(state: MatchState) {
  if (state.patch4b?.cubaNext) return true;
  return CUBA_CHAIN_IDS.some((id) => (state.packSeen || []).includes(id));
}

function cubaBlocked(state: MatchState) {
  const held = bag(state);
  return !!held.cubaFree || !!held.cubaPending;
}

function venBlocked(state: MatchState) {
  const held = bag(state);
  return !!held.venFree || !!held.venPending;
}

export function sunriseBlocksCard(state: MatchState, event: { id?: string; tags?: string[] }) {
  if (!sunriseEnabled(state) || !event.id) return false;
  if ((SUNRISE_OLD_CUBA_IDS as readonly string[]).includes(event.id) && cubaBlocked(state)) return true;
  if ((SUNRISE_OLD_VEN_IDS as readonly string[]).includes(event.id) && venBlocked(state)) return true;
  if (event.id === "GPT_DD_025" && (cubaBlocked(state) || venBlocked(state))) return true;
  return false;
}

function phaseOf(event: PackEvent) {
  const tag = tagsOf(event).find((row) => /^phase_[123]$/.test(row));
  return tag ? Number(tag.slice(6)) : 0;
}

function countryPhase(state: MatchState, country: "cuba" | "venezuela") {
  const held = bag(state);
  return country === "cuba" ? held.cubaPhase || 0 : held.venPhase || 0;
}

function jointEligible(state: MatchState, phase: number) {
  const cuba = countryPhase(state, "cuba");
  const ven = countryPhase(state, "venezuela");
  if (!cuba || !ven) return false;
  if (cuba < phase - 1 || ven < phase - 1) return false;
  return cuba === phase || ven === phase;
}

function countryEligible(state: MatchState, country: "cuba" | "venezuela", phase: number) {
  const held = bag(state);
  const free = country === "cuba" ? held.cubaFree : held.venFree;
  if (!free) return false;
  if (!phase) return true;
  return countryPhase(state, country) === phase;
}

export function sunriseEligible(state: MatchState, event: PackEvent, shownTurn: number) {
  if (!sunriseEnabled(state) || !isSunriseCard(event)) return false;
  if ((state.packSeen || []).includes(event.id)) return false;
  if (shownTurn < (event.minTurn || 5) || shownTurn < 5) return false;
  if (!cardReachable(event.minTurn, state.maxTurns)) return false;
  const era = String(event.era || "").toLowerCase();
  if (state.era === "modern" && era !== "modern") return false;
  if (state.era === "openworld" && era !== "openworld") return false;
  const tags = tagsOf(event);
  const held = bag(state);
  if (tags.includes("needs_cuba_free") && !held.cubaFree) return false;
  if (tags.includes("needs_ven_free") && !held.venFree) return false;
  if (CONFLICT_CARDS.has(event.id) && !held.conflict) return false;
  if (CUBA_CONFLICT_CARDS.has(event.id) && !held.cubaConflict) return false;
  if (cubaChainActive(state) && CUBA_CHAIN_SCENES.has(event.id)) return false;
  if (MEX_COL_IDS.has(event.id)) return shownTurn >= 6;
  const phase = phaseOf(event);
  const needsCuba = tags.includes("needs_cuba_free");
  const needsVen = tags.includes("needs_ven_free");
  if (needsCuba && needsVen) return jointEligible(state, phase || 1);
  if (needsCuba) return countryEligible(state, "cuba", phase);
  if (needsVen) return countryEligible(state, "venezuela", phase);
  return true;
}

function queueTicker(state: MatchState, line: string) {
  const held = bag(state);
  held.ticker = [...(held.ticker || []), line];
}

function freeCountry(state: MatchState, country: "cuba" | "venezuela", turn: number) {
  const held = bag(state);
  if (country === "cuba") {
    if (held.cubaFree) return;
    held.cubaFree = true;
    held.cubaPending = false;
    held.cubaFreeTurn = turn;
    held.cubaPhase = 1;
    queueTicker(state, "Cuba begins its new chapter");
    return;
  }
  if (held.venFree) return;
  held.venFree = true;
  held.venPending = false;
  held.venFreeTurn = turn;
  held.venPhase = 1;
  queueTicker(state, "Venezuela begins its new chapter");
}

function openPendingPhase(state: MatchState, country: "cuba" | "venezuela") {
  const held = bag(state);
  if (country === "cuba" && held.cubaPhasePending) {
    held.cubaPhase = Math.max(held.cubaPhase || 1, held.cubaPhasePending);
    held.cubaPhasePending = undefined;
  }
  if (country === "venezuela" && held.venPhasePending) {
    held.venPhase = Math.max(held.venPhase || 1, held.venPhasePending);
    held.venPhasePending = undefined;
  }
}

export function beginSunriseTurn(state: MatchState, shownTurn: number) {
  stampSunrise(state);
  if (!sunriseEnabled(state)) return;
  const held = bag(state);
  if (held.openedTurn === shownTurn) return;
  held.openedTurn = shownTurn;
  if (held.cubaPending) freeCountry(state, "cuba", shownTurn);
  if (held.venPending) freeCountry(state, "venezuela", shownTurn);
  openPendingPhase(state, "cuba");
  openPendingPhase(state, "venezuela");
  const primary = held.primary || "cuba";
  const cubaTurn = primary === "cuba" ? 5 : 7;
  const venTurn = primary === "venezuela" ? 6 : 8;
  if (!held.cubaFree && !held.cubaPending && shownTurn >= cubaTurn && !cubaChainActive(state)) {
    freeCountry(state, "cuba", shownTurn);
  }
  if (!held.venFree && !held.venPending && shownTurn >= venTurn) {
    freeCountry(state, "venezuela", shownTurn);
  }
}

export function takeSunriseTicker(state: MatchState) {
  const held = bag(state);
  const lines = held.ticker || [];
  held.ticker = [];
  return lines;
}

function sunrisePool(state: MatchState, shownTurn: number) {
  return allPackEvents().filter((event) => sunriseEligible(state, event, shownTurn));
}

export function pickSunriseCrisis(state: MatchState, shownTurn: number): CrisisCard | null {
  beginSunriseTurn(state, shownTurn);
  if (!sunriseEnabled(state) || shownTurn < 5 || shownTurn > state.maxTurns) return null;
  const held = bag(state);
  if ((held.shown || 0) >= 4) return null;
  const coffee = state.debugPrefs?.morning_coffee;
  const chance = 0.3 * (coffee === "rare" ? 0.5 : coffee === "common" ? 2 : 1);
  if (nextSunriseRng(state) >= Math.min(0.95, chance)) return null;
  const pool = sunrisePool(state, shownTurn);
  if (!pool.length) return null;
  const pick = pool[Math.floor(nextSunriseRng(state) * pool.length)];
  held.shown = (held.shown || 0) + 1;
  rememberPackPick(state, pick);
  const card = toPackCrisis(pick);
  card.badge = "What if";
  return card;
}

function choiceNumber(card: CrisisCard, choiceId: string) {
  const idx = card.choices.findIndex((choice) => choice.id === choiceId);
  return idx >= 0 ? idx + 1 : 0;
}

function scheduleFree(state: MatchState, country: "cuba" | "venezuela") {
  const held = bag(state);
  if (country === "cuba") {
    if (!held.cubaFree) held.cubaPending = true;
    return;
  }
  if (!held.venFree) held.venPending = true;
}

function markConflict(state: MatchState, cuba: boolean) {
  const held = bag(state);
  held.conflict = true;
  if (cuba) held.cubaConflict = true;
}

function schedulePhase(state: MatchState, country: "cuba" | "venezuela", next: number) {
  const held = bag(state);
  if (country === "cuba") {
    if ((held.cubaPhase || 0) < next) held.cubaPhasePending = Math.max(held.cubaPhasePending || 0, next);
    return;
  }
  if ((held.venPhase || 0) < next) held.venPhasePending = Math.max(held.venPhasePending || 0, next);
}

function advanceAfterCard(state: MatchState, event: PackEvent) {
  const tags = tagsOf(event);
  const phase = phaseOf(event);
  if (!phase) return;
  const needsCuba = tags.includes("needs_cuba_free");
  const needsVen = tags.includes("needs_ven_free");
  if (needsCuba && needsVen) {
    for (const country of ["cuba", "venezuela"] as const) {
      const current = countryPhase(state, country);
      if (current === phase && phase < 3) schedulePhase(state, country, phase + 1);
      else if (current === phase - 1) {
        if (country === "cuba") bag(state).cubaPhase = phase;
        else bag(state).venPhase = phase;
        if (phase < 3) schedulePhase(state, country, phase + 1);
      }
    }
    return;
  }
  if (needsCuba && countryPhase(state, "cuba") === phase && phase < 3) schedulePhase(state, "cuba", phase + 1);
  if (needsVen && countryPhase(state, "venezuela") === phase && phase < 3) schedulePhase(state, "venezuela", phase + 1);
}

export function noteSunriseChoice(state: MatchState, card: CrisisCard, choiceId: string) {
  stampSunrise(state);
  if (!sunriseEnabled(state)) return;
  const n = choiceNumber(card, choiceId);
  if (card.id === "EXT_572" && (n === 1 || n === 2)) scheduleFree(state, "cuba");
  if (card.id === "GPT_DD_016" && (n === 1 || n === 2)) scheduleFree(state, "cuba");
  if (card.id === "MUZ_DD_006" && (n === 1 || n === 2)) scheduleFree(state, "cuba");
  if (card.id === "CLD_DD_008" && (n === 1 || n === 2 || n === 3)) scheduleFree(state, "cuba");
  if (card.id === "MUZ_DD_010" && (n === 1 || n === 2)) scheduleFree(state, "venezuela");
  if (card.id === "CLD_DD_014" && n === 1) scheduleFree(state, "venezuela");

  if (card.id === "EXT_566" || card.id === "GPT_DD_010" || card.id === "CPL_DD_004") markConflict(state, true);
  if (card.id === "MUZ_DD_005" && (n === 1 || n === 2)) markConflict(state, true);
  if (card.id === "CLD_DD_006" && n === 1) markConflict(state, true);
  if (card.id === "MUZ_DD_009" && (n === 1 || n === 2)) markConflict(state, false);
  if (card.id === "CLD_DD_013" && n === 1) markConflict(state, false);

  const event = allPackEvents().find((row) => row.id === card.id);
  if (event && isSunriseCard(event)) advanceAfterCard(state, event);
}

export function stampSunrise(state: MatchState, opts?: { enableSunrise?: boolean }) {
  const held = bag(state);
  if (held.enableSunrise == null) held.enableSunrise = opts?.enableSunrise ?? true;
  if (opts?.enableSunrise != null) held.enableSunrise = opts.enableSunrise;
  if (held.cubaFree == null) held.cubaFree = false;
  if (held.venFree == null) held.venFree = false;
  if (held.conflict == null) held.conflict = false;
  if (held.cubaConflict == null) held.cubaConflict = false;
  if (held.shown == null) held.shown = 0;
  if (held.rng == null) held.rng = (state.seed ^ 0x51f15e5d) >>> 0;
  if (!held.primary) held.primary = nextSunriseRng(state) < 0.5 ? "cuba" : "venezuela";
}

export function sunriseCardAllowed(state: MatchState, card: { id?: string; tags?: string[] }, shownTurn: number) {
  if (!card.id) return true;
  const event = allPackEvents().find((row) => row.id === card.id);
  if (!event) return true;
  if (sunriseBlocksCard(state, event)) return false;
  if (!isSunriseCard(event)) return true;
  if (!sunriseEnabled(state)) return false;
  const seen = (state.packSeen || []).filter((id) => id !== event.id);
  return sunriseEligible({ ...state, packSeen: seen }, event, shownTurn);
}
