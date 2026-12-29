import type { CrisisCard, MatchState, Nation, PowerId } from "./types.ts";
import { nextRng } from "./rng.ts";
import { allPackEvents, mapPackField, toPackCrisis } from "./content/packLoader.ts";
import { scriptedCrisisCampaign } from "./muzeTrack.ts";
import rulesJson from "./content/packs/climateFinaleRules.json";

const RULES = rulesJson as {
  enabledByDefault: boolean;
  trigger: {
    slowMatchMultiplier: number;
    tieMargin: number;
    earliestTurnFraction: number;
    neverWhenReconnecting: boolean;
  };
  timing: { readAndChooseSeconds: number };
  scoring: {
    finaleEffectMultiplier: number;
    jointBonusWhenAllAgree: { diplomacy: number; legitimacy: number };
    cannotReverseLeadLargerThan: number;
  };
  jointChoice: Record<string, string>;
  finaleDeck: string[];
  epilogue: string;
};

export interface Patch4EState {
  climateFinaleEnabled?: boolean;
  forceFinale?: boolean;
  stage?: "idle" | "warning" | "finale" | "epilogue" | "done";
  fired?: boolean;
  cardId?: string;
  choices?: Record<string, string>;
  reveal?: { power: PowerId; label: string }[];
  matchStartedAt?: number;
  pausedMs?: number;
  pauseStartedAt?: number;
  reconnecting?: boolean;
  playerClockMs?: Record<string, number>;
  turnOpenedAt?: number;
  preScores?: Record<string, number>;
  preLead?: number;
  preLeader?: PowerId;
}

function bag(state: MatchState): Patch4EState {
  if (!state.patch4e) state.patch4e = {};
  return state.patch4e;
}

function eligible(state: MatchState) {
  if (state.campaignId || scriptedCrisisCampaign(state.campaignId)) return false;
  return state.era === "modern" || state.era === "openworld";
}

export function stampPatch4E(state: MatchState) {
  const held = bag(state);
  if (held.climateFinaleEnabled == null) held.climateFinaleEnabled = !!RULES.enabledByDefault;
  if (!held.stage) held.stage = "idle";
  if (held.matchStartedAt == null) held.matchStartedAt = Date.now();
  if (held.pausedMs == null) held.pausedMs = 0;
  if (!held.playerClockMs) held.playerClockMs = {};
  if (held.turnOpenedAt == null) held.turnOpenedAt = Date.now();
}

export function isClimateFinaleCard(id: string) {
  return id >= "EXT_867" && id <= "EXT_878";
}

function eventCard(id: string): CrisisCard | null {
  const event = allPackEvents().find((row) => row.id === id);
  return event ? toPackCrisis(event) : null;
}

function scoreOf(nation: Nation | undefined, tension: number) {
  if (!nation) return 0;
  const peace = tension < 35 ? 12 : 0;
  return nation.prosperity + nation.legitimacy + nation.industry * 0.4 + nation.currency * 0.3 + peace - nation.unrest * 0.3;
}

function ranked(state: MatchState) {
  return state.players
    .map((player) => ({ power: player.power, score: scoreOf(state.nations[player.power], state.tension) }))
    .sort((a, b) => b.score - a.score);
}

function leadShare(state: MatchState) {
  const rows = ranked(state);
  if (rows.length < 2) return { leader: rows[0]?.power, lead: 1, scores: Object.fromEntries(rows.map((row) => [row.power, row.score])) };
  const top = rows[0];
  const second = rows[1];
  const denom = Math.max(Math.abs(top.score), 1);
  return {
    leader: top.power,
    lead: (top.score - second.score) / denom,
    scores: Object.fromEntries(rows.map((row) => [row.power, row.score])),
  };
}

function clockMs(state: MatchState) {
  const held = bag(state);
  const paused = (held.pausedMs || 0) + (held.pauseStartedAt ? Date.now() - held.pauseStartedAt : 0);
  return Math.max(0, Date.now() - (held.matchStartedAt || Date.now()) - paused);
}

function slowLimitMs(state: MatchState) {
  const players = Math.max(1, state.players.length);
  const turnSeconds = RULES.timing.readAndChooseSeconds || 30;
  return RULES.trigger.slowMatchMultiplier * state.maxTurns * turnSeconds * players * 1000;
}

export function noteClimateClock(state: MatchState, playerId: string) {
  stampPatch4E(state);
  const held = bag(state);
  const opened = held.turnOpenedAt || Date.now();
  held.playerClockMs![playerId] = (held.playerClockMs![playerId] || 0) + Math.max(0, Date.now() - opened);
}

export function setClimateReconnecting(state: MatchState, reconnecting: boolean) {
  stampPatch4E(state);
  const held = bag(state);
  if (reconnecting && !held.reconnecting) {
    held.reconnecting = true;
    held.pauseStartedAt = Date.now();
  } else if (!reconnecting && held.reconnecting) {
    held.pausedMs = (held.pausedMs || 0) + (held.pauseStartedAt ? Date.now() - held.pauseStartedAt : 0);
    held.pauseStartedAt = undefined;
    held.reconnecting = false;
  }
}

function armWarning(state: MatchState) {
  const held = bag(state);
  held.stage = "warning";
  held.fired = true;
  state.headlines = ["THE NEXT TURN IS THE LAST.", ...state.headlines.filter((line) => line !== "THE NEXT TURN IS THE LAST.")].slice(0, 3);
}

export function maybeArmClimateFinale(state: MatchState) {
  stampPatch4E(state);
  const held = bag(state);
  if (!held.climateFinaleEnabled || held.fired || !eligible(state) || state.winner) return;
  if (held.forceFinale) {
    armWarning(state);
    held.forceFinale = false;
    return;
  }
  if (RULES.trigger.neverWhenReconnecting && held.reconnecting) return;
  const earliest = Math.ceil(RULES.trigger.earliestTurnFraction * state.maxTurns);
  if (state.turn >= earliest && clockMs(state) > slowLimitMs(state)) {
    armWarning(state);
    return;
  }
  if (state.turn + 1 === state.maxTurns || state.turn === state.maxTurns) {
    const { lead } = leadShare(state);
    if (lead <= RULES.trigger.tieMargin) armWarning(state);
  }
}

export function pickClimateFinaleCrisis(state: MatchState): CrisisCard | null {
  stampPatch4E(state);
  const held = bag(state);
  if (held.stage === "warning") {
    const idx = Math.floor(nextRng(state) * RULES.finaleDeck.length);
    const id = RULES.finaleDeck[idx] || RULES.finaleDeck[0];
    held.cardId = id;
    held.stage = "finale";
    held.choices = {};
    const snap = leadShare(state);
    held.preScores = snap.scores;
    held.preLead = snap.lead;
    held.preLeader = snap.leader;
    const card = eventCard(id);
    if (card) {
      card.body = `${card.body}\n\nTHE NEXT TURN IS THE LAST.`;
    }
    return card;
  }
  if (held.stage === "epilogue") return eventCard(RULES.epilogue);
  return null;
}

export function noteClimateChoice(state: MatchState, power: PowerId, card: CrisisCard, choiceId: string) {
  if (!isClimateFinaleCard(card.id)) return;
  stampPatch4E(state);
  const held = bag(state);
  const choice = card.choices.find((row) => row.id === choiceId);
  held.choices = held.choices || {};
  held.choices[power] = choice?.label || choiceId;
}

function applyScaled(state: MatchState, power: PowerId, effects: Record<string, number> | undefined, multiplier: number) {
  const self = state.nations[power];
  if (!self || !effects) return;
  for (const [key, value] of Object.entries(effects)) {
    const scaled = value * multiplier;
    if (key === "heat") {
      state.heat = Math.max(0, Math.min(100, (state.heat ?? 18) + scaled));
      continue;
    }
    const field = mapPackField(key) as keyof Nation;
    if (typeof self[field] === "number") {
      (self[field] as number) = Math.max(0, Math.min(100, (self[field] as number) + scaled));
    }
  }
}

function restoreIfLeadBroken(state: MatchState, snapshot: Record<string, Nation>) {
  const held = bag(state);
  if ((held.preLead || 0) <= RULES.scoring.cannotReverseLeadLargerThan) return;
  const now = leadShare(state);
  if (held.preLeader && now.leader && now.leader !== held.preLeader) {
    for (const [id, nation] of Object.entries(snapshot)) state.nations[id] = nation;
  }
}

export function resolveClimateFinale(state: MatchState) {
  stampPatch4E(state);
  const held = bag(state);
  if (held.stage !== "finale" || !held.cardId) return;
  const event = allPackEvents().find((row) => row.id === held.cardId);
  if (!event) return;
  const snapshot = JSON.parse(JSON.stringify(state.nations)) as Record<string, Nation>;
  const labels: string[] = [];
  const reveal: { power: PowerId; label: string }[] = [];
  for (const player of state.players) {
    const label = held.choices?.[player.power];
    if (!label) continue;
    labels.push(label);
    reveal.push({ power: player.power, label });
    const idx = event.choices.findIndex((choice) => choice.label === label);
    const choice = event.choices[idx] || event.choices[0];
    applyScaled(state, player.power, choice.effects, RULES.scoring.finaleEffectMultiplier);
  }
  held.reveal = reveal;
  const joint = RULES.jointChoice[held.cardId];
  const allAnswered = state.players.every((player) => !!held.choices?.[player.power]);
  const allJoint = allAnswered && labels.length === state.players.length && labels.every((label) => label === joint);
  if (allJoint) {
    for (const player of state.players) {
      const nation = state.nations[player.power];
      if (!nation) continue;
      nation.trade = Math.max(0, Math.min(100, nation.trade + RULES.scoring.jointBonusWhenAllAgree.diplomacy));
      nation.legitimacy = Math.max(0, Math.min(100, nation.legitimacy + RULES.scoring.jointBonusWhenAllAgree.legitimacy));
    }
  }
  restoreIfLeadBroken(state, snapshot);
  const clockEntries = Object.entries(held.playerClockMs || {});
  clockEntries.sort((a, b) => b[1] - a[1]);
  if (clockEntries[0]) {
    const seat = state.players.find((player) => player.id === clockEntries[0][0]);
    state.log.push({
      id: `climate-clock-${state.turn}`,
      turn: state.turn,
      kind: "system",
      title: "MATCH CLOCK",
      body: `${seat?.name || clockEntries[0][0]} used the most clock time.`,
      nationIds: seat ? [seat.power] : [],
      causes: [],
      factors: [],
      visibility: "public",
      deltas: [],
    });
  }
  if (allJoint) {
    held.stage = "epilogue";
    return;
  }
  finishClimateFinale(state);
}

export function finishClimateFinale(state: MatchState) {
  const held = bag(state);
  held.stage = "done";
  const rows = ranked(state);
  const top = rows[0];
  state.winner = {
    power: top?.power,
    kind: "influence",
    text: "THE CLIMATE FINALE CLOSES THE MATCH. THE BOARD IS SCORED AS IT STANDS.",
  };
  state.phase = "over";
}

export function climateFinalePending(state: MatchState) {
  const stage = bag(state).stage;
  return stage === "warning" || stage === "finale" || stage === "epilogue";
}

export function publicPatch4E(state: MatchState) {
  stampPatch4E(state);
  const held = bag(state);
  return {
    climateFinaleEnabled: !!held.climateFinaleEnabled,
    stage: held.stage || "idle",
    warning: held.stage === "warning" || held.stage === "finale" ? "THE NEXT TURN IS THE LAST." : null,
    reveal: held.stage === "epilogue" || held.stage === "done" ? held.reveal || [] : [],
  };
}

export function forceClimateFinale(state: MatchState) {
  stampPatch4E(state);
  bag(state).climateFinaleEnabled = true;
  bag(state).forceFinale = true;
}
