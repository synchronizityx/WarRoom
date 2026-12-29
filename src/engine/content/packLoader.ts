import type { CrisisCard, MatchState } from "../types.ts";
import { nextRng } from "../rng.ts";
import { PACKS, TICKER_BLURBS } from "./packs/index.ts";
export { TICKER_BLURBS, PACKS };
import { pickEvent, type Card } from "./pickEvent.ts";
import type { PackEvent } from "./types.ts";
import { nationAliasTags } from "./nationAliases.ts";
import { cardReachable, revwarMapStage, scaledMinTurn } from "../matchLength.ts";
import { MUST_REMAIN_MODERN_ANCHORS, isMuzeTrackCard, matchOnMuzeTrack, muzeTrackEvents } from "../muzeTrack.ts";

function isTermLimitsCard(event: { tags?: string[] }) {
  return (event.tags || []).some((tag) => String(tag).toLowerCase() === "term_limits");
}

function isPatch5RareCard(event: { tags?: string[] }) {
  return (event.tags || []).some((tag) => {
    const value = String(tag).toLowerCase();
    return value === "donroe" || value === "counterweight" || value === "open_hand";
  });
}

function isHeldLongMemoryCard(event: { id?: string; tags?: string[] }) {
  if (event.id === "CLD_LM_200") return true;
  return (event.tags || []).some((tag) => /^chapter_0[1-4]$/.test(String(tag).toLowerCase()));
}

function isSunrisePackCard(event: { id?: string; tags?: string[] }) {
  return (event.tags || []).some((tag) => String(tag).toLowerCase() === "sunrise") || String(event.id || "").startsWith("CLD_SR_");
}

export function isSystemOnlyCard(event: { tags?: string[] }) {
  return (event.tags || []).some((tag) => String(tag).toLowerCase() === "system_only");
}

const THUMB_IDS = new Set(Array.from({ length: 26 }, (_, i) => `EXT_${841 + i}`));

export function isOpposingThumbsCard(event: { id?: string; tags?: string[] }) {
  if (event.id && THUMB_IDS.has(event.id)) return true;
  return (event.tags || []).some((tag) => String(tag).toLowerCase().startsWith("pair_"));
}

const HELD_4B = /^(chain_cuba|chain_missiles|mirror_[a-z]|side_one|side_two|wildcard)$/;

export function isHeld4BCard(event: { tags?: string[] }) {
  return (event.tags || []).some((tag) => HELD_4B.test(String(tag).toLowerCase()));
}

function exclusiveGroups(event: { tags?: string[] }) {
  return (event.tags || [])
    .map((tag) => String(tag).toLowerCase())
    .filter((tag) => tag.startsWith("exclusive_group:"));
}

let EXCLUSIVE_INDEX: Map<string, string[]> | null = null;

function exclusiveIndex() {
  if (EXCLUSIVE_INDEX) return EXCLUSIVE_INDEX;
  const index = new Map<string, string[]>();
  for (const event of allPackEvents()) {
    for (const group of exclusiveGroups(event)) {
      const ids = index.get(group) || [];
      ids.push(event.id);
      index.set(group, ids);
    }
  }
  EXCLUSIVE_INDEX = index;
  return index;
}

export function rememberPackPick(state: MatchState, pick: PackEvent) {
  const seen = new Set(state.packSeen || []);
  seen.add(pick.id);
  const groups = exclusiveGroups(pick);
  if (groups.length) {
    const index = exclusiveIndex();
    for (const group of groups) {
      for (const id of index.get(group) || []) seen.add(id);
    }
  }
  state.packSeen = [...seen];
  if ((pick.tags || []).some((tag) => String(tag).toLowerCase() === "accountability")) {
    state.lastAccountabilityTurn = state.turn;
  }
}

const FIELD: Record<string, string> = {
  budget: "treasury",
  treasury: "treasury",
  gold: "gold",
  gdp: "gdp",
  stability: "legitimacy",
  legitimacy: "legitimacy",
  diplomacy: "trade",
  cohesion: "cohesion",
  army: "army",
  navy: "navy",
  air: "air",
  oil: "oil",
  grain: "grain",
  chips: "chips",
  intel: "intel",
  industry: "industry",
  unrest: "unrest",
  military: "readiness",
  heat: "heat",
};

export function normalizeEraTag(raw?: string): string {
  const tag = String(raw || "openworld").toLowerCase().replace(/_/g, "-");
  if (tag === "wwii" || tag === "ww2") return "ww2";
  if (tag === "wwiii" || tag === "modern") return "modern";
  if (tag === "open" || tag === "openworld") return "openworld";
  if (tag === "cold-war" || tag === "coldwar") return "coldwar";
  if (tag === "1776" || tag === "revwar") return "revwar";
  if (tag === "1947" || tag === "ufo1947") return "ufo1947";
  return tag;
}

let PACK_EVENT_CACHE: PackEvent[] | null = null;

export function allPackEvents(): PackEvent[] {
  if (PACK_EVENT_CACHE) return PACK_EVENT_CACHE;
  const seen = new Set<string>();
  const out: PackEvent[] = [];
  for (const pack of PACKS) {
    for (const event of pack.events || []) {
      if (!event?.id || seen.has(event.id)) continue;
      if (!event.title || !Array.isArray(event.choices) || event.choices.length < 2) continue;
      seen.add(event.id);
      out.push(event);
    }
  }
  PACK_EVENT_CACHE = out;
  return out;
}

export function packEventCount() {
  return allPackEvents().length;
}

const PACK_EFFECTS = new Map<string, Record<string, number>>();

export function toPackCrisis(event: PackEvent): CrisisCard {
  const tags = (event.tags || []).map((tag) => String(tag).toLowerCase());
  const badge = tags.includes("sunrise") || tags.includes("what_if") ? "What if" : tags.includes("2026") ? "2026" : undefined;
  return {
    id: event.id,
    title: event.title,
    body: event.brief || event.body || "",
    source: "crisis",
    ...(badge ? { badge } : {}),
    tags: (event.tags || []).map((tag) => String(tag).toLowerCase()),
    choices: event.choices.slice(0, 3).map((choice, i) => {
      const id = choice.id || `c${i + 1}`;
      if (choice.effects) PACK_EFFECTS.set(`${event.id}:${id}`, choice.effects);
      return {
        id,
        label: choice.label,
        hint: choice.hint || choice.outcome || Object.entries(choice.effects || {}).map(([k, v]) => `${k} ${v > 0 ? "+" : ""}${v}`).join(", "),
        outcome: choice.outcome,
      };
    }),
  };
}

export function eraFits(event: PackEvent, era: string) {
  if (isOpposingThumbsCard(event) && era !== "openworld") return false;
  const tag = normalizeEraTag(event.era);
  const tags = (event.tags || []).map((t) => normalizeEraTag(t.replace(/^mode:/, "")));
  if (era === "ww2") return tag === "ww2" || tags.includes("ww2");
  if (era === "revwar") return tag === "revwar" || tags.includes("revwar");
  if (era === "ufo1947") return tag === "ufo1947";
  if (era === "coldwar") return tag === "coldwar" || tags.includes("coldwar");
  if (era === "modern" || era === "openworld") {
    if (tags.includes("modern") || tag === "modern" || tag === "openworld") return true;
    return tag !== "ww2" && tag !== "revwar" && tag !== "ufo1947" && tag !== "coldwar";
  }
  return true;
}

const ERA_DECKS = new Map<string, Array<PackEvent & Card>>();

function eraDeck(era: string) {
  const cached = ERA_DECKS.get(era);
  if (cached) return cached;
  const deck = allPackEvents()
    .filter((event) => eraFits(event, era) && !isHeld4BCard(event) && !isTermLimitsCard(event) && !isSystemOnlyCard(event) && !isPatch5RareCard(event) && !isHeldLongMemoryCard(event) && !isSunrisePackCard(event) && !(era !== "openworld" && isOpposingThumbsCard(event)) && !(era === "modern" && isMuzeTrackCard(event)))
    .map((event) => ({
      ...event,
      tags: (event.tags || []).map((t) => t.toLowerCase()),
      minTurn: event.minTurn || 2,
      requires: event.requires || null,
    }));
  ERA_DECKS.set(era, deck as Array<PackEvent & Card>);
  return ERA_DECKS.get(era)!;
}

function asDeck(events: PackEvent[]) {
  return events.map((event) => ({
    ...event,
    tags: (event.tags || []).map((t) => t.toLowerCase()),
    minTurn: event.minTurn || 2,
    requires: event.requires || null,
  })) as Array<PackEvent & Card>;
}

function drawFrom(state: MatchState, deck: Array<PackEvent & Card>, seen: Set<string>) {
  const nation = (state.players[state.turn % 2]?.power || state.players[0]?.power || "").toLowerCase();
  return pickEvent(
    deck,
    nationAliasTags(nation),
    state.turn,
    seen,
    () => nextRng(state),
    state.lastAccountabilityTurn ?? -10,
  );
}

function revwarStageFits(event: { tags?: string[] }, turn: number, maxTurns: number) {
  const tags = (event.tags || []).map((tag) => String(tag).toLowerCase());
  const stage = revwarMapStage(turn, maxTurns);
  if (tags.includes("map_full") && stage < 3) return false;
  if (tags.includes("map_colonies") && stage < 2) return false;
  return true;
}

function scaledDeck(state: MatchState, deck: Array<PackEvent & Card>) {
  if (state.era !== "revwar") return deck;
  return deck.map((event) => ({
    ...event,
    minTurn: scaledMinTurn(event.minTurn || 1, state.maxTurns, 12),
  }));
}

function isPowerShiftMajor(event: { tags?: string[]; tier?: string }) {
  const tags = (event.tags || []).map((tag) => String(tag).toLowerCase());
  return tags.includes("power_shift") && String(event.tier || "").toLowerCase() === "major";
}

function reachableDeck(state: MatchState, deck: Array<PackEvent & Card>, shownTurn = state.turn) {
  const scaled = scaledDeck(state, deck);
  const majorsSeen = (state.packSeen || []).filter((id) => {
    const event = deck.find((row) => row.id === id) || allPackEvents().find((row) => row.id === id);
    return !!event && isPowerShiftMajor(event);
  }).length;
  return scaled.filter((event) => {
    if (!cardReachable(event.minTurn, state.maxTurns)) return false;
    if (state.era === "openworld" && isOpposingThumbsCard(event) && !(state.packSeen || []).includes(event.id) && shownTurn + 2 > state.maxTurns) {
      return false;
    }
    if (state.era === "revwar" && !revwarStageFits(event, shownTurn, state.maxTurns)) return false;
    if (majorsSeen >= 2 && isPowerShiftMajor(event) && !(state.packSeen || []).includes(event.id)) return false;
    const tags = (event.tags || []).map((tag) => String(tag).toLowerCase());
    if (state.debugPrefs?.events === false && tags.includes("power_shift")) return false;
    if (state.longMemory?.enabled === false && tags.includes("long_memory")) return false;
    return true;
  });
}

export function reachablePackEvents(state: MatchState, shownTurn = state.turn) {
  return reachableDeck(state, eraDeck(state.era), shownTurn);
}

export function pickPackCrisis(state: MatchState, shownTurn = state.turn): CrisisCard | null {
  if (state.turn < 2) return null;
  const seen = new Set(state.packSeen || []);
  const standard = reachableDeck(state, eraDeck(state.era), shownTurn);
  let pick: (PackEvent & Card) | undefined;
  if (matchOnMuzeTrack(state)) {
    const muze = reachableDeck(state, asDeck(muzeTrackEvents().filter((event) => !isSystemOnlyCard(event))), shownTurn);
    const anchors = reachableDeck(
      state,
      asDeck(allPackEvents().filter((event) => (MUST_REMAIN_MODERN_ANCHORS as readonly string[]).includes(event.id))),
      shownTurn,
    );
    const wantMuze = nextRng(state) < 0.7;
    const first = wantMuze ? muze : anchors;
    const second = wantMuze ? anchors : muze;
    pick = drawFrom(state, first, seen) || drawFrom(state, second, seen) || drawFrom(state, standard, seen);
  } else {
    pick = drawFrom(state, standard, seen);
  }
  if (!pick) return null;
  rememberPackPick(state, pick);
  return toPackCrisis(pick);
}

export function packEffectsFor(choiceId: string, card: CrisisCard) {
  const cached = PACK_EFFECTS.get(`${card.id}:${choiceId}`);
  if (cached) return cached;
  const event = allPackEvents().find((row) => row.id === card.id) || muzeTrackEvents().find((row) => row.id === card.id);
  if (!event) return card.choices.find((c) => c.id === choiceId)?.effects;
  const idx = card.choices.findIndex((c) => c.id === choiceId);
  const choice = event.choices[idx] || event.choices.find((c) => (c.id || "") === choiceId);
  if (choice?.effects) PACK_EFFECTS.set(`${card.id}:${choiceId}`, choice.effects);
  return choice?.effects;
}

export function mapPackField(key: string) {
  return FIELD[key.toLowerCase()] || key;
}

export function tickerLine(state: MatchState, channel: "mixed" | "world" | "sports" | "unconfirmed" = "mixed") {
  const turn = state.turn || 1;
  const nation = (state.players[0]?.power || "").toLowerCase();
  const canadaNews = TICKER_BLURBS.filter((b) => b.fictional);
  const sports = TICKER_BLURBS.filter((b) => b.id.startsWith("SP"));
  const chatter = TICKER_BLURBS.filter((b) => b.id.startsWith("CH") || b.id.startsWith("MKT") || b.id.startsWith("OM"));
  let pool = TICKER_BLURBS;
  if (channel === "sports") pool = sports;
  else if (channel === "unconfirmed") pool = TICKER_BLURBS.filter((b) => b.id.startsWith("SL") || /ANT|station/i.test(b.text));
  else if (channel === "world") pool = chatter;
  if (nation === "can" && canadaNews.length && nextRng(state) < 0.4) pool = canadaNews;
  if (!pool.length) pool = TICKER_BLURBS;
  const row = pool[Math.abs(turn * 17 + (state.seed || 1)) % pool.length];
  const label = row?.fictional ? "IN-GAME NEWS" : channel === "sports" ? "SPORTS & CULTURE" : "WORLD NEWS";
  return `${label} · ${row?.text || row?.id || "MARKETS OPEN"}`;
}
