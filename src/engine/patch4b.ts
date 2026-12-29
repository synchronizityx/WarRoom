import type { CrisisCard, MatchState, PowerId } from "./types.ts";
import { nextRng } from "./rng.ts";
import { allPackEvents, rememberPackPick, toPackCrisis } from "./content/packLoader.ts";
import type { PackEvent } from "./content/types.ts";
import {
  cardReachable,
  cubaChainCanStart,
  missileChainCanStart,
  turnsRemaining,
} from "./matchLength.ts";
import { scriptedCrisisCampaign } from "./muzeTrack.ts";
import { pickPatch4DCrisis } from "./patch4d.ts";
import { pickPatch5Crisis } from "./patch5.ts";
import { pickLongMemoryCrisis } from "./longMemory.ts";

export const CUBA_CHAIN_IDS = [
  "EXT_560", "EXT_561", "EXT_562", "EXT_563", "EXT_564", "EXT_565", "EXT_566", "EXT_567",
  "EXT_568", "EXT_569", "EXT_570", "EXT_571", "EXT_572", "EXT_573", "EXT_574",
] as const;

export const MISSILE_CHAIN_IDS = [
  "EXT_597", "EXT_598", "EXT_599", "EXT_600", "EXT_601", "EXT_602", "EXT_603", "EXT_604", "EXT_605",
] as const;

export const MIRROR_PAIRS = [
  { tag: "mirror_a", sideOne: "EXT_629", sideTwo: "EXT_630", minTurn: 5, peaceful: ["Read her a story", "Let him finish"] },
  { tag: "mirror_b", sideOne: "EXT_631", sideTwo: "EXT_632", minTurn: 9, peaceful: ["Swap them back", "Propose a swap"] },
  { tag: "mirror_c", sideOne: "EXT_633", sideTwo: "EXT_634", minTurn: 4, peaceful: ["Tell the enemy", "Believe them"] },
  { tag: "mirror_d", sideOne: "EXT_635", sideTwo: "EXT_636", minTurn: 6, peaceful: ["Stand by it", "Meet the demand"] },
  { tag: "mirror_e", sideOne: "EXT_637", sideTwo: "EXT_638", minTurn: 8, peaceful: [] as string[] },
  { tag: "mirror_f", sideOne: "CPL_P5_031", sideTwo: "CPL_P5_032", minTurn: 5, peaceful: [] as string[] },
  { tag: "mirror_g", sideOne: "CPL_P5_033", sideTwo: "CPL_P5_034", minTurn: 6, peaceful: [] as string[] },
  { tag: "mirror_h", sideOne: "CPL_P5_035", sideTwo: "CPL_P5_036", minTurn: 7, peaceful: [] as string[] },
  { tag: "mirror_i", sideOne: "CPL_P5_037", sideTwo: "CPL_P5_038", minTurn: 8, peaceful: [] as string[] },
] as const;

export const FORBIDDEN_MIRRORS = [
  ["NS_MIR_01", "NS_MIR_02"],
  ["NS_MIR_03", "NS_MIR_04"],
  ["NS_MIR_05", "NS_MIR_06"],
  ["NS_MIR_07", "NS_MIR_08"],
  ["NS_MIR_09", "NS_MIR_10"],
] as const;

export const MAYHEM_IDS = Array.from({ length: 30 }, (_, i) => `NS_MAY_${String(i + 1).padStart(3, "0")}`);

export const TERM_LIMIT_IDS = [
  "EXT_819", "EXT_820", "EXT_821", "EXT_822", "EXT_823", "EXT_824", "EXT_825", "EXT_826",
] as const;

export const THUMB_PAIRS = [
  { tag: "pair_accel", up: "EXT_841", down: "EXT_842" },
  { tag: "pair_mindset", up: "EXT_843", down: "EXT_844" },
  { tag: "pair_abundance", up: "EXT_845", down: "EXT_846" },
  { tag: "pair_sovereign", up: "EXT_847", down: "EXT_848" },
  { tag: "pair_maga", up: "EXT_849", down: "EXT_850" },
  { tag: "pair_maha", up: "EXT_851", down: "EXT_852" },
  { tag: "pair_american_system", up: "EXT_853", down: "EXT_854" },
  { tag: "pair_megacorp", up: "EXT_855", down: "EXT_856" },
  { tag: "pair_marxist", up: "EXT_857", down: "EXT_858" },
  { tag: "pair_singularity", up: "EXT_859", down: "EXT_860" },
  { tag: "pair_finance", up: "EXT_861", down: "EXT_862" },
  { tag: "pair_globalist", up: "EXT_863", down: "EXT_864" },
  { tag: "pair_new_order", up: "EXT_865", down: "EXT_866" },
  { tag: "pair_cpl_drought", up: "CPL_P5_023", down: "CPL_P5_024" },
  { tag: "pair_cpl_freeport", up: "CPL_P5_025", down: "CPL_P5_026" },
  { tag: "pair_cpl_reservoir", up: "CPL_P5_027", down: "CPL_P5_028" },
  { tag: "pair_cpl_visas", up: "CPL_P5_029", down: "CPL_P5_030" },
] as const;

const MAYHEM_CHANCE = 0.04;
const FORBIDDEN_CHANCE = 0.015;
const TERM_CHANCE = 0.34;
const SKIP_TAGS = new Set(["ext", "multiplayer", "weird", "water", "side_one", "side_two", "mirror_a", "mirror_b", "mirror_c", "mirror_d", "mirror_e"]);

export interface Patch4BState {
  cubaNext?: number;
  missileNext?: number;
  missileStarted?: boolean;
  mirrorTag?: string;
  mirrorChoices?: Record<string, string>;
  mirrorBonus?: boolean;
  wildcardOpener?: string;
  wildcardTwin?: string;
  wildcardTwinTurn?: number;
  wildcardDone?: boolean;
  termShown?: number;
  thumbs?: { pair: string; twinId: string; dueTurn: number; openedTurn?: number }[];
  thumbsClosed?: string[];
}

function bag(state: MatchState): Patch4BState {
  if (!state.patch4b) state.patch4b = {};
  return state.patch4b;
}

function eventById(id: string) {
  return allPackEvents().find((event) => event.id === id);
}

function tagsOf(event: { tags?: string[] }) {
  return (event.tags || []).map((tag) => String(tag).toLowerCase());
}

function twoHumanOnline(state: MatchState) {
  return state.mode === "mp" && state.players.filter((seat) => !seat.isAi).length >= 2;
}

function modernish(state: MatchState) {
  return state.era === "modern" || state.era === "openworld";
}

function deal(state: MatchState, event: PackEvent): CrisisCard {
  rememberPackPick(state, event);
  return toPackCrisis(event);
}

function reachable(event: PackEvent | undefined, maxTurns: number) {
  return !!event && cardReachable(event.minTurn, maxTurns);
}

function markSeen(state: MatchState, ids: string[]) {
  const seen = new Set(state.packSeen || []);
  for (const id of ids) seen.add(id);
  state.packSeen = [...seen];
}

function clearSeatCrises(state: MatchState) {
  state.seatCrises = undefined;
}

function nationViewpoint(event: PackEvent) {
  return tagsOf(event).find((tag) => !SKIP_TAGS.has(tag) && !tag.startsWith("country:")) || "";
}

function pickMirrorSeats(state: MatchState, sideOne: PackEvent) {
  const first = nationViewpoint(sideOne);
  const p1 = state.players[0]?.power;
  const p2 = state.players[1]?.power;
  if (first && p1 === first) return { one: p1, two: p2 };
  if (first && p2 === first) return { one: p2, two: p1 };
  if (nextRng(state) < 0.5) return { one: p1, two: p2 };
  return { one: p2, two: p1 };
}

function eraFitsWildcard(event: PackEvent, era: string) {
  const tag = String(event.era || "").toLowerCase();
  if (era === "openworld") return tag === "openworld" || tag === "open" || tag === "modern";
  if (era === "modern") return tag === "modern";
  return false;
}

function thumbPairFor(id: string) {
  return THUMB_PAIRS.find((pair) => pair.up === id || pair.down === id);
}

export function isTermLimitsCard(event: { tags?: string[]; id?: string }) {
  return tagsOf(event).includes("term_limits") || TERM_LIMIT_IDS.includes((event.id || "") as typeof TERM_LIMIT_IDS[number]);
}

export function noteThumbPick(state: MatchState, pick: PackEvent, shownTurn: number) {
  if (state.era !== "openworld" || scriptedCrisisCampaign(state.campaignId)) return;
  const pair = thumbPairFor(pick.id);
  if (!pair) return;
  const held = bag(state);
  held.thumbsClosed = held.thumbsClosed || [];
  if (held.thumbsClosed.includes(pair.tag)) return;
  const twinId = pick.id === pair.up ? pair.down : pair.up;
  let gap = nextRng(state) < 0.5 ? 2 : 3;
  if (shownTurn + gap > state.maxTurns) gap = 2;
  const dueTurn = Math.min(state.maxTurns, shownTurn + gap);
  held.thumbs = held.thumbs || [];
  held.thumbs.push({ pair: pair.tag, twinId, dueTurn, openedTurn: shownTurn });
  held.thumbsClosed.push(pair.tag);
  markSeen(state, [pair.up, pair.down]);
}

export function notePatch4BChoice(state: MatchState, power: PowerId, card: CrisisCard, choiceId: string) {
  const event = eventById(card.id);
  if (!event) return;
  const held = bag(state);
  if (isTermLimitsCard(event)) {
    const attempt = TERM_LIMIT_IDS.indexOf(event.id as typeof TERM_LIMIT_IDS[number]) + 1;
    if (attempt > 0 && (state.termLimitsNext || 1) === attempt) {
      state.termLimitsNext = attempt + 1;
    }
  }
  if (held.mirrorTag && state.seatCrises) {
    held.mirrorChoices = held.mirrorChoices || {};
    held.mirrorChoices[power] = choiceId;
  }
}

export function applyMirrorBonus(state: MatchState) {
  const held = bag(state);
  if (!held.mirrorTag || held.mirrorBonus || !state.seatCrises) return;
  const pair = MIRROR_PAIRS.find((row) => row.tag === held.mirrorTag);
  if (!pair || !pair.peaceful.length) return;
  const seats = state.players.filter((seat) => !seat.isAi);
  if (seats.length < 2) return;
  const choices = held.mirrorChoices || {};
  const peaceful = seats.every((seat) => {
    const card = state.seatCrises?.[seat.power];
    const choice = card?.choices.find((row) => row.id === choices[seat.power]);
    return !!choice && (pair.peaceful as readonly string[]).includes(choice.label);
  });
  if (!peaceful) return;
  held.mirrorBonus = true;
  for (const seat of seats) {
    const nation = state.nations[seat.power];
    if (nation) nation.trade = Math.max(0, Math.min(100, (nation.trade || 0) + 1));
  }
}

function chainCard(state: MatchState, shownTurn: number): CrisisCard | null {
  const held = bag(state);
  if (held.cubaNext && held.cubaNext >= 1 && held.cubaNext <= CUBA_CHAIN_IDS.length) {
    const event = eventById(CUBA_CHAIN_IDS[held.cubaNext - 1]);
    if (!event || shownTurn > state.maxTurns) return null;
    held.cubaNext += 1;
    clearSeatCrises(state);
    return deal(state, event);
  }
  if (held.missileNext && held.missileNext >= 1 && held.missileNext <= MISSILE_CHAIN_IDS.length) {
    const event = eventById(MISSILE_CHAIN_IDS[held.missileNext - 1]);
    if (!event || shownTurn > state.maxTurns) return null;
    held.missileNext += 1;
    clearSeatCrises(state);
    return deal(state, event);
  }
  return null;
}

function maybeStartCuba(state: MatchState, shownTurn: number): CrisisCard | null {
  const held = bag(state);
  if (held.cubaNext || held.missileNext) return null;
  if (!state.campaignId || scriptedCrisisCampaign(state.campaignId)) return null;
  if (!cubaChainCanStart(shownTurn, state.maxTurns)) return null;
  const event = eventById(CUBA_CHAIN_IDS[0]);
  if (!reachable(event, state.maxTurns)) return null;
  held.cubaNext = 2;
  clearSeatCrises(state);
  return deal(state, event!);
}

function maybeStartMissiles(state: MatchState, shownTurn: number): CrisisCard | null {
  const held = bag(state);
  if (held.cubaNext || held.missileNext) return null;
  if (state.era !== "coldwar") return null;
  if (!missileChainCanStart(shownTurn, state.maxTurns)) return null;
  if (nextRng(state) >= 0.42) return null;
  const event = eventById(MISSILE_CHAIN_IDS[0]);
  if (!reachable(event, state.maxTurns)) return null;
  held.missileNext = 2;
  held.missileStarted = true;
  markSeen(state, ["EXT_358"]);
  clearSeatCrises(state);
  return deal(state, event!);
}

function maybeMirror(state: MatchState, shownTurn: number): CrisisCard | null {
  const held = bag(state);
  if (held.mirrorTag || !modernish(state) || scriptedCrisisCampaign(state.campaignId)) return null;
  const open = MIRROR_PAIRS.filter((pair) => shownTurn >= pair.minTurn && cardReachable(pair.minTurn, state.maxTurns));
  if (!open.length) return null;
  if (nextRng(state) >= 0.18) return null;
  const pair = open[Math.floor(nextRng(state) * open.length)];
  const one = eventById(pair.sideOne);
  const two = eventById(pair.sideTwo);
  if (!one || !two) return null;
  held.mirrorTag = pair.tag;
  markSeen(state, [pair.sideOne, pair.sideTwo]);
  if (twoHumanOnline(state)) {
    const seats = pickMirrorSeats(state, one);
    const oneCard = toPackCrisis(one);
    const twoCard = toPackCrisis(two);
    state.seatCrises = {
      [seats.one!]: oneCard,
      [seats.two!]: twoCard,
    };
    rememberPackPick(state, one);
    rememberPackPick(state, two);
    return state.seatCrises[state.players[0].power] || oneCard;
  }
  const showOne = nextRng(state) < 0.5;
  clearSeatCrises(state);
  return deal(state, showOne ? one : two);
}

function maybeWildcard(state: MatchState, shownTurn: number): CrisisCard | null {
  const held = bag(state);
  if (held.wildcardDone || !modernish(state) || scriptedCrisisCampaign(state.campaignId)) return null;
  if (held.wildcardTwin && (held.wildcardTwinTurn || 0) <= shownTurn) {
    const twin = eventById(held.wildcardTwin);
    held.wildcardDone = true;
    held.wildcardTwin = undefined;
    if (!twin || shownTurn > state.maxTurns) return null;
    clearSeatCrises(state);
    return deal(state, twin);
  }
  if (held.wildcardOpener) return null;
  const forbidden = nextRng(state) < FORBIDDEN_CHANCE;
  const mayhem = !forbidden && nextRng(state) < MAYHEM_CHANCE;
  if (!forbidden && !mayhem) return null;
  if (forbidden) {
    if (shownTurn + 1 > state.maxTurns) return null;
    const openers = FORBIDDEN_MIRRORS
      .map(([opener]) => eventById(opener))
      .filter((event): event is PackEvent => !!event && eraFitsWildcard(event, state.era) && shownTurn >= (event.minTurn || 1) && reachable(event, state.maxTurns));
    if (!openers.length) return null;
    const opener = openers[Math.floor(nextRng(state) * openers.length)];
    const twinId = FORBIDDEN_MIRRORS.find((pair) => pair[0] === opener.id)?.[1];
    if (!twinId || shownTurn + 1 > state.maxTurns) return null;
    held.wildcardOpener = opener.id;
    held.wildcardTwin = twinId;
    held.wildcardTwinTurn = shownTurn + 1;
    markSeen(state, twinId ? [opener.id, twinId] : [opener.id]);
    clearSeatCrises(state);
    return deal(state, opener);
  }
  const pool = MAYHEM_IDS
    .map((id) => eventById(id))
    .filter((event): event is PackEvent => !!event && eraFitsWildcard(event, state.era) && shownTurn >= (event.minTurn || 1) && reachable(event, state.maxTurns));
  if (!pool.length) return null;
  const pick = pool[Math.floor(nextRng(state) * pool.length)];
  held.wildcardOpener = pick.id;
  held.wildcardDone = true;
  clearSeatCrises(state);
  return deal(state, pick);
}

function maybeTermLimits(state: MatchState, shownTurn: number): CrisisCard | null {
  if (state.era !== "openworld" || scriptedCrisisCampaign(state.campaignId)) return null;
  const held = bag(state);
  const next = state.termLimitsNext || 1;
  if (next > TERM_LIMIT_IDS.length) return null;
  if ((held.termShown || 0) >= 2) return null;
  const event = eventById(TERM_LIMIT_IDS[next - 1]);
  if (!event || shownTurn < (event.minTurn || 1) || !reachable(event, state.maxTurns)) return null;
  if (nextRng(state) >= TERM_CHANCE) return null;
  held.termShown = (held.termShown || 0) + 1;
  clearSeatCrises(state);
  return deal(state, event);
}

function maybeThumbTwin(state: MatchState, shownTurn: number): CrisisCard | null {
  if (state.era !== "openworld") return null;
  const held = bag(state);
  const due = (held.thumbs || []).find((row) => row.dueTurn <= shownTurn);
  if (!due) return null;
  if (shownTurn > state.maxTurns) {
    held.thumbs = (held.thumbs || []).filter((row) => row !== due);
    return null;
  }
  const event = eventById(due.twinId);
  held.thumbs = (held.thumbs || []).filter((row) => row !== due);
  if (!event) return null;
  due.dueTurn = shownTurn;
  clearSeatCrises(state);
  return deal(state, event);
}

export function crisisForSeat(state: MatchState, you?: PowerId): CrisisCard | null {
  if (you && state.seatCrises?.[you]) return state.seatCrises[you];
  return state.crisis;
}

function thumbDeadline(row: { openedTurn?: number; dueTurn: number }) {
  return (row.openedTurn || row.dueTurn) + 3;
}

function delayDueThumbs(state: MatchState, shownTurn: number) {
  if (state.era !== "openworld") return;
  const held = bag(state);
  for (const row of held.thumbs || []) {
    if (row.dueTurn <= shownTurn) {
      const next = Math.min(state.maxTurns, shownTurn + 1, thumbDeadline(row));
      row.dueTurn = next;
    }
  }
  held.thumbs = (held.thumbs || []).filter((row) => row.dueTurn <= state.maxTurns);
}

function delayWildcardTwin(state: MatchState, shownTurn: number) {
  const held = bag(state);
  if (held.wildcardTwin && (held.wildcardTwinTurn || 0) <= shownTurn) {
    held.wildcardTwinTurn = Math.min(state.maxTurns, shownTurn + 1);
  }
}

function dueThumbAtDeadline(state: MatchState, shownTurn: number) {
  return (bag(state).thumbs || []).some((row) => row.dueTurn <= shownTurn && shownTurn >= thumbDeadline(row));
}

export function pickHeldCrisis(state: MatchState, shownTurn: number): CrisisCard | null {
  if (shownTurn < 2 || shownTurn > state.maxTurns) return null;
  if (scriptedCrisisCampaign(state.campaignId)) return null;
  if (dueThumbAtDeadline(state, shownTurn) || (shownTurn >= state.maxTurns && (bag(state).thumbs || []).some((row) => row.dueTurn <= shownTurn))) {
    const deadlineTwin = maybeThumbTwin(state, shownTurn);
    if (deadlineTwin) return deadlineTwin;
  }
  const running = chainCard(state, shownTurn);
  if (running) {
    delayDueThumbs(state, shownTurn);
    delayWildcardTwin(state, shownTurn);
    return running;
  }
  const cuba = maybeStartCuba(state, shownTurn);
  if (cuba) {
    delayDueThumbs(state, shownTurn);
    delayWildcardTwin(state, shownTurn);
    return cuba;
  }
  const missiles = maybeStartMissiles(state, shownTurn);
  if (missiles) {
    delayDueThumbs(state, shownTurn);
    delayWildcardTwin(state, shownTurn);
    return missiles;
  }
  if (shownTurn >= state.maxTurns && bag(state).wildcardTwin && (bag(state).wildcardTwinTurn || 0) <= shownTurn) {
    const lastTwin = maybeWildcard(state, shownTurn);
    if (lastTwin) return lastTwin;
  }
  const systemStory = pickPatch4DCrisis(state, shownTurn);
  if (systemStory) {
    delayDueThumbs(state, shownTurn);
    delayWildcardTwin(state, shownTurn);
    return systemStory;
  }
  const twin = maybeThumbTwin(state, shownTurn);
  if (twin) return twin;
  const mirror = maybeMirror(state, shownTurn);
  if (mirror) {
    delayDueThumbs(state, shownTurn);
    return mirror;
  }
  const reply = pickPatch5Crisis(state, shownTurn, "reply");
  if (reply) {
    delayDueThumbs(state, shownTurn);
    return reply;
  }
  if (bag(state).wildcardTwin && (bag(state).wildcardTwinTurn || 0) <= shownTurn) {
    const dueTwin = maybeWildcard(state, shownTurn);
    if (dueTwin) return dueTwin;
  }
  if (state.era === "openworld" && shownTurn === state.maxTurns && !bag(state).cubaNext) {
    const finale = pickLongMemoryCrisis(state, shownTurn);
    if (finale?.id === "CLD_LM_200") return finale;
  }
  const memory = pickLongMemoryCrisis(state, shownTurn);
  if (memory) {
    delayDueThumbs(state, shownTurn);
    delayWildcardTwin(state, shownTurn);
    return memory;
  }
  const wildcard = maybeWildcard(state, shownTurn);
  if (wildcard) {
    delayDueThumbs(state, shownTurn);
    return wildcard;
  }
  const terms = maybeTermLimits(state, shownTurn);
  if (terms) {
    delayDueThumbs(state, shownTurn);
    return terms;
  }
  const patch5 = pickPatch5Crisis(state, shownTurn, "rare");
  if (patch5) {
    delayDueThumbs(state, shownTurn);
    return patch5;
  }
  return null;
}

export function stampPatch4B(state: MatchState) {
  if (!state.patch4b) state.patch4b = {};
  if (state.termLimitsNext == null) state.termLimitsNext = 1;
  if (state.scenarioTrack !== "muze_track") state.scenarioTrack = state.scenarioTrack || "standard";
}
