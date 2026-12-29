import type { CrisisCard, MatchState } from "./types.ts";
import { allPackEvents, rememberPackPick, toPackCrisis } from "./content/packLoader.ts";
import type { PackEvent } from "./content/types.ts";
import { cardReachable } from "./matchLength.ts";
import { matchOnMuzeTrack, scriptedCrisisCampaign } from "./muzeTrack.ts";
import { sunriseBlocksCard } from "./sunrise.ts";

export const HAVANA_STRIKE_IDS = ["GPT_DD_010", "MUZ_DD_005", "CLD_DD_006", "CPL_DD_004"] as const;
export const LEAFLET_FLIGHT_IDS = ["GPT_DD_001", "MUZ_DD_001", "MUZ_DD_002", "CLD_DD_003", "CPL_DD_001", "CPL_DD_002"] as const;

export interface Patch5State {
  enableDonroeDoctrine?: boolean;
  enableCounterweight?: boolean;
  enableOpenHand?: boolean;
  donroeShown?: number;
  counterShown?: number;
  openHandShown?: number;
  exclusive?: string[];
  arcsSeen?: string[];
  replyDue?: number;
  lastDonroeTurn?: number;
  rng?: number;
}

function bag(state: MatchState): Patch5State {
  if (!state.patch5) state.patch5 = {};
  return state.patch5;
}

function tagsOf(event: { tags?: string[] }) {
  return (event.tags || []).map((tag) => String(tag).toLowerCase());
}

function hasTag(event: { tags?: string[] }, tag: string) {
  return tagsOf(event).includes(tag);
}

export function isDonroeCard(event: { tags?: string[] }) {
  return hasTag(event, "donroe");
}

export function isCounterweightCard(event: { tags?: string[] }) {
  return hasTag(event, "counterweight");
}

export function isOpenHandCard(event: { tags?: string[] }) {
  return hasTag(event, "open_hand");
}

export function isPatch5RareCard(event: { tags?: string[] }) {
  return isDonroeCard(event) || isCounterweightCard(event) || isOpenHandCard(event);
}

function modernish(state: MatchState) {
  return state.era === "modern" || state.era === "openworld";
}

function eventById(id: string) {
  return allPackEvents().find((event) => event.id === id);
}

function deal(state: MatchState, event: PackEvent): CrisisCard {
  rememberPackPick(state, event);
  return toPackCrisis(event);
}

function eligibleTurn(state: MatchState, event: PackEvent, shownTurn: number) {
  if (shownTurn < (event.minTurn || 1)) return false;
  if (!cardReachable(event.minTurn, state.maxTurns)) return false;
  if ((state.packSeen || []).includes(event.id)) return false;
  const era = String(event.era || "").toLowerCase();
  if (state.era === "modern") return era === "modern" || tagsOf(event).includes("modern");
  if (state.era === "openworld") return era === "openworld" || era === "modern" || tagsOf(event).includes("openworld") || tagsOf(event).includes("modern");
  return false;
}

function exclusiveGroup(id: string) {
  if ((HAVANA_STRIKE_IDS as readonly string[]).includes(id)) return "havana_strike";
  if ((LEAFLET_FLIGHT_IDS as readonly string[]).includes(id)) return "leaflet_flight";
  return "";
}

function arcTags(event: PackEvent) {
  return tagsOf(event).filter((tag) => tag.startsWith("arc_"));
}

function arcReady(state: MatchState, event: PackEvent) {
  const arcs = arcTags(event);
  if (!arcs.length) return true;
  const seen = new Set(state.packSeen || []);
  for (const arc of arcs) {
    const siblings = allPackEvents().filter((row) => arcTags(row).includes(arc));
    const earlier = siblings.filter((row) => (row.minTurn || 1) < (event.minTurn || 1) || ((row.minTurn || 1) === (event.minTurn || 1) && row.id < event.id));
    if (earlier.length && !earlier.some((row) => seen.has(row.id))) return false;
  }
  return true;
}

function donroeEnabled(state: MatchState) {
  return modernish(state) && bag(state).enableDonroeDoctrine !== false;
}

function counterEnabled(state: MatchState) {
  return modernish(state) && bag(state).enableCounterweight !== false;
}

function openHandEnabled(state: MatchState) {
  if (!modernish(state) || bag(state).enableOpenHand === false) return false;
  if (state.era === "modern" && !matchOnMuzeTrack(state)) return false;
  return true;
}

function nextPatch5Rng(state: MatchState) {
  const held = bag(state);
  if (held.rng == null) held.rng = (state.seed ^ 0x9e3779b9) >>> 0;
  held.rng = (Math.imul(held.rng, 1664525) + 1013904223) >>> 0;
  return held.rng / 4294967296;
}

function rareRoll(state: MatchState, dial: "front_porch" | "quiet_room" | "potluck") {
  const level = state.debugPrefs?.[dial];
  const weight = level === "rare" ? 0.5 : level === "common" ? 2 : 1;
  return nextPatch5Rng(state) < 0.04 * weight;
}

function pickFrom(state: MatchState, pool: PackEvent[]) {
  if (!pool.length) return null;
  return pool[Math.floor(nextPatch5Rng(state) * pool.length)];
}

function donroePool(state: MatchState, shownTurn: number) {
  const held = bag(state);
  const exclusive = new Set(held.exclusive || []);
  return allPackEvents().filter((event) => {
    if (!isDonroeCard(event) || !eligibleTurn(state, event, shownTurn) || !arcReady(state, event) || sunriseBlocksCard(state, event)) return false;
    const group = exclusiveGroup(event.id);
    if (group && exclusive.has(group)) return false;
    return true;
  });
}

function replyPool(state: MatchState, shownTurn: number) {
  const held = bag(state);
  const out: PackEvent[] = [];
  if (counterEnabled(state) && (held.counterShown || 0) < 2) {
    out.push(...allPackEvents().filter((event) => isCounterweightCard(event) && hasTag(event, "answers_donroe") && eligibleTurn(state, event, shownTurn) && !sunriseBlocksCard(state, event)));
  }
  if (openHandEnabled(state) && (held.openHandShown || 0) < 2) {
    out.push(...allPackEvents().filter((event) => isOpenHandCard(event) && hasTag(event, "answers_donroe") && eligibleTurn(state, event, shownTurn) && !sunriseBlocksCard(state, event)));
  }
  return out;
}

export function pickPatch5Crisis(state: MatchState, shownTurn: number, mode: "reply" | "rare" | "all" = "all"): CrisisCard | null {
  if (!modernish(state) || scriptedCrisisCampaign(state.campaignId)) return null;
  if (shownTurn < 2 || shownTurn > state.maxTurns) return null;
  stampPatch5(state);
  const held = bag(state);

  if (mode !== "rare" && held.replyDue && shownTurn >= held.replyDue) {
    const reply = pickFrom(state, replyPool(state, shownTurn));
    if (reply) {
      held.replyDue = undefined;
      if (isCounterweightCard(reply)) held.counterShown = (held.counterShown || 0) + 1;
      if (isOpenHandCard(reply)) held.openHandShown = (held.openHandShown || 0) + 1;
      return deal(state, reply);
    }
    if (shownTurn > (held.replyDue || 0) + 1) held.replyDue = undefined;
    else held.replyDue = shownTurn + 1;
  }
  if (mode === "reply") return null;

  if (donroeEnabled(state) && (held.donroeShown || 0) < 2 && rareRoll(state, "front_porch")) {
    const pick = pickFrom(state, donroePool(state, shownTurn));
    if (pick) {
      held.donroeShown = (held.donroeShown || 0) + 1;
      const group = exclusiveGroup(pick.id);
      if (group) held.exclusive = [...(held.exclusive || []), group];
      for (const arc of arcTags(pick)) held.arcsSeen = [...new Set([...(held.arcsSeen || []), arc])];
      return deal(state, pick);
    }
  }

  if (counterEnabled(state) && (held.counterShown || 0) < 2 && rareRoll(state, "quiet_room")) {
    const pool = allPackEvents().filter((event) => isCounterweightCard(event) && eligibleTurn(state, event, shownTurn) && !sunriseBlocksCard(state, event));
    const pick = pickFrom(state, pool);
    if (pick) {
      held.counterShown = (held.counterShown || 0) + 1;
      return deal(state, pick);
    }
  }

  if (openHandEnabled(state) && (held.openHandShown || 0) < 2 && rareRoll(state, "potluck")) {
    const pool = allPackEvents().filter((event) => isOpenHandCard(event) && eligibleTurn(state, event, shownTurn));
    const pick = pickFrom(state, pool);
    if (pick) {
      held.openHandShown = (held.openHandShown || 0) + 1;
      return deal(state, pick);
    }
  }

  return null;
}

export function notePatch5Choice(state: MatchState, card: CrisisCard) {
  const event = eventById(card.id);
  if (!event || !isDonroeCard(event)) return;
  stampPatch5(state);
  const held = bag(state);
  held.lastDonroeTurn = state.turn;
  if (!held.replyDue) {
    const gap = nextPatch5Rng(state) < 0.5 ? 2 : 3;
    held.replyDue = Math.min(state.maxTurns, state.turn + gap);
  }
}

export function stampPatch5(state: MatchState, opts?: {
  enableDonroeDoctrine?: boolean;
  enableCounterweight?: boolean;
  enableOpenHand?: boolean;
}) {
  const held = bag(state);
  if (held.enableDonroeDoctrine == null) held.enableDonroeDoctrine = opts?.enableDonroeDoctrine ?? true;
  if (held.enableCounterweight == null) held.enableCounterweight = opts?.enableCounterweight ?? true;
  if (held.enableOpenHand == null) held.enableOpenHand = opts?.enableOpenHand ?? true;
  if (held.rng == null) held.rng = (state.seed ^ 0x9e3779b9) >>> 0;
  if (opts?.enableDonroeDoctrine != null) held.enableDonroeDoctrine = opts.enableDonroeDoctrine;
  if (opts?.enableCounterweight != null) held.enableCounterweight = opts.enableCounterweight;
  if (opts?.enableOpenHand != null) held.enableOpenHand = opts.enableOpenHand;
}
