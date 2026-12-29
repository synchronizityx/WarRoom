import type { CrisisCard, MatchState } from "./types.ts";
import { allPackEvents, rememberPackPick, toPackCrisis } from "./content/packLoader.ts";
import type { PackEvent } from "./content/types.ts";
import { scaledMinTurn } from "./matchLength.ts";
import { scriptedCrisisCampaign } from "./muzeTrack.ts";

const TURN_WORDS: Record<number, string> = {
  6: "six",
  7: "seven",
  8: "eight",
  9: "nine",
  10: "ten",
  11: "eleven",
  12: "twelve",
  13: "thirteen",
  14: "fourteen",
  15: "fifteen",
  16: "sixteen",
  17: "seventeen",
  18: "eighteen",
  19: "nineteen",
  20: "twenty",
  21: "twenty-one",
  22: "twenty-two",
  23: "twenty-three",
  24: "twenty-four",
};

export interface LongMemoryState {
  stories?: string[];
  seenChapters?: string[];
  enabled?: boolean;
  pacing?: "off" | "normal" | "always-finish";
}

function tagsOf(event: { tags?: string[] }) {
  return (event.tags || []).map((tag) => String(tag).toLowerCase());
}

export function isLongMemoryCard(event: { tags?: string[] }) {
  return tagsOf(event).includes("long_memory");
}

export function isLongMemoryChapter(event: { tags?: string[] }) {
  return tagsOf(event).some((tag) => /^chapter_0[1-4]$/.test(tag));
}

export function isLongMemoryEpilogue(event: { id?: string }) {
  return event.id === "CLD_LM_200";
}

function bag(state: MatchState): LongMemoryState {
  if (!state.longMemory) state.longMemory = {};
  return state.longMemory;
}

function chapterNumber(event: PackEvent) {
  const tag = tagsOf(event).find((row) => row.startsWith("chapter_"));
  return tag ? Number(tag.slice(8)) : 0;
}

function storyArc(event: PackEvent) {
  return tagsOf(event).find((tag) => tag.startsWith("arc_cld_")) || "";
}

function eraFitsCard(event: PackEvent, era: string) {
  const tag = String(event.era || "").toLowerCase();
  return tag === era || tagsOf(event).includes(era);
}

function minTurnOf(state: MatchState, event: PackEvent) {
  const raw = event.minTurn || 1;
  return state.era === "revwar" ? scaledMinTurn(raw, state.maxTurns, 12) : raw;
}

function storyCards(arc: string) {
  return allPackEvents()
    .filter((event) => storyArc(event) === arc && isLongMemoryChapter(event))
    .sort((a, b) => chapterNumber(a) - chapterNumber(b));
}

function storyLimit(state: MatchState) {
  return state.maxTurns >= 16 && state.maxTurns <= 18 ? 2 : 1;
}

function storyCanFinish(state: MatchState, arc: string) {
  const last = storyCards(arc).find((event) => chapterNumber(event) === 4);
  if (!last) return false;
  return minTurnOf(state, last) <= state.maxTurns - 1;
}

function nextChapter(state: MatchState, arc: string) {
  const seen = new Set(state.packSeen || []);
  return storyCards(arc).find((event) => !seen.has(event.id));
}

function renderEpilogue(state: MatchState, event: PackEvent): PackEvent {
  const word = TURN_WORDS[state.maxTurns] || String(state.maxTurns);
  const brief = String(event.brief || event.body || "").replace(/fourteen turns/gi, `${word} turns`);
  return { ...event, brief };
}

function deal(state: MatchState, event: PackEvent): CrisisCard {
  rememberPackPick(state, event);
  const held = bag(state);
  if (isLongMemoryChapter(event)) {
    held.seenChapters = [...new Set([...(held.seenChapters || []), event.id])];
    const arc = storyArc(event);
    if (arc && !(held.stories || []).includes(arc)) held.stories = [...(held.stories || []), arc];
  }
  return toPackCrisis(isLongMemoryEpilogue(event) ? renderEpilogue(state, event) : event);
}

export function pickLongMemoryCrisis(state: MatchState, shownTurn: number): CrisisCard | null {
  if (scriptedCrisisCampaign(state.campaignId)) return null;
  if (state.longMemory?.enabled === false) return null;
  if (shownTurn < 2 || shownTurn > state.maxTurns) return null;
  const held = bag(state);
  const pacing = held.pacing || "normal";

  if (state.era === "openworld" && shownTurn === state.maxTurns && !state.patch4b?.cubaNext) {
    const finale = allPackEvents().find((event) => event.id === "CLD_LM_200");
    if (finale && !(state.packSeen || []).includes(finale.id)) return deal(state, finale);
  }

  const active = held.stories || [];
  if (pacing !== "off") {
    for (const arc of active) {
      const next = nextChapter(state, arc);
      if (!next) continue;
      const remaining = state.maxTurns - shownTurn;
      const left = storyCards(arc).filter((event) => !(state.packSeen || []).includes(event.id)).length;
      const forceFinish = pacing === "always-finish" && remaining <= left;
      if (!forceFinish && shownTurn < minTurnOf(state, next)) continue;
      const prev = storyCards(arc).find((event) => chapterNumber(event) === chapterNumber(next) - 1);
      if (prev && !(state.packSeen || []).includes(prev.id)) continue;
      return deal(state, next);
    }
  }

  if (pacing === "off") return null;
  if (active.length >= storyLimit(state)) return null;
  if (state.turn < 2 || shownTurn < 4 || shownTurn > 6) return null;
  if (((state.seed + shownTurn * 13) >>> 0) % 6 !== 0) return null;
  const starters = allPackEvents().filter((event) => {
    if (!isLongMemoryChapter(event) || chapterNumber(event) !== 1) return false;
    if (!eraFitsCard(event, state.era)) return false;
    if ((state.packSeen || []).includes(event.id)) return false;
    if (shownTurn < minTurnOf(state, event)) return false;
    const arc = storyArc(event);
    if (!arc || active.includes(arc)) return false;
    return storyCanFinish(state, arc);
  });
  if (!starters.length) return null;
  const pick = starters[Math.abs(state.seed + shownTurn) % starters.length];
  return deal(state, pick);
}

export function stampLongMemory(state: MatchState) {
  bag(state);
}
