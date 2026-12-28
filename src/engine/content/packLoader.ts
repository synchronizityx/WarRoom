import type { CrisisCard, MatchState } from "../types.ts";
import { nextRng } from "../rng.ts";
import { PACKS, TICKER_BLURBS } from "./packs/index.ts";
export { TICKER_BLURBS, PACKS };
import { pickEvent, type Card } from "./pickEvent.ts";
import type { PackEvent } from "./types.ts";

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
};

export function allPackEvents(): PackEvent[] {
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
  return out;
}

export function packEventCount() {
  return allPackEvents().length;
}

const PACK_EFFECTS = new Map<string, Record<string, number>>();

export function toPackCrisis(event: PackEvent): CrisisCard {
  return {
    id: event.id,
    title: event.title,
    body: event.brief || event.body || "",
    source: "crisis",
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

function eraFits(event: PackEvent, era: string) {
  const tag = (event.era || "openworld").toLowerCase();
  if (era === "ww2") return tag === "ww2" || (event.tags || []).includes("ww2");
  if (era === "revwar") return tag === "revwar" || tag === "1776" || (event.tags || []).includes("1776");
  if (era === "ufo1947") return tag === "ufo1947" || tag === "1947";
  if (era === "modern") return tag !== "ww2" && tag !== "revwar" && tag !== "1776" && tag !== "1947";
  return true;
}

export function pickPackCrisis(state: MatchState): CrisisCard | null {
  if (state.turn < 2) return null;
  const nation = (state.players[0]?.power || "").toLowerCase();
  const seen = new Set(state.packSeen || []);
  const deck = allPackEvents()
    .filter((event) => eraFits(event, state.era))
    .map((event) => ({
      ...event,
      tags: (event.tags || []).map((t) => t.toLowerCase()),
      minTurn: event.minTurn || 2,
      requires: event.requires || null,
    }));
  const pick = pickEvent(deck as Array<PackEvent & Card>, nation === "can" ? "canada" : nation === "arg" ? "argentina" : nation, state.turn, seen, () => nextRng(state));
  if (!pick) return null;
  state.packSeen = [...seen, pick.id];
  return toPackCrisis(pick);
}

export function packEffectsFor(choiceId: string, card: CrisisCard) {
  const cached = PACK_EFFECTS.get(`${card.id}:${choiceId}`);
  if (cached) return cached;
  const event = allPackEvents().find((row) => row.id === card.id);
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
