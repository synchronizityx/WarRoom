import type { CrisisCard, MatchState, Nation, PowerId } from "./types.ts";
import { nextRng } from "./rng.ts";
import { allPackEvents, rememberPackPick, toPackCrisis } from "./content/packLoader.ts";
import type { PackEvent } from "./content/types.ts";
import { impeachmentCanStart, impeachmentEnabled, midtermsTurn, turnsRemaining } from "./matchLength.ts";
import { scriptedCrisisCampaign } from "./muzeTrack.ts";
import rulesJson from "./content/packs/claude4dRules.json";

const RULES = rulesJson as unknown as {
  evidence: {
    lookbackTurns: number;
    maxEntries: number;
    showUpTo: number;
    needsEntries: number;
    chargeByWorstEffect: Record<string, string>;
  };
  impeachment: {
    earliestTurn: number;
    needsPoints: number;
    triggerBase: number;
    triggerPerPoint: number;
    triggerCap: number;
    maxAttemptsPerGame: number;
    fizzle: { rumble: number; inquiry: number };
    fizzlePerSwing: number;
    house: { base: number; perSwing: number; min: number; max: number };
    trial: { base: number; perSwing: number; min: number; max: number };
  };
  stormyPreset: {
    triggerBase: number;
    triggerPerPoint: number;
    triggerCap: number;
    houseBase: number;
    trialBase: number;
    maxAttemptsPerGame: number;
  };
  midterms: {
    incumbentPenalty: number;
    approvalWeight: number;
    perCampaignPoint: number;
    luck: number;
    holdAt: number;
    splitAt: number;
    effectOnHouse: Record<string, number>;
    effectOnTrial: Record<string, number>;
  };
  overstay: {
    welcomeStart: number;
    welcomeMax: number;
    lossPerTurn: number;
    legitimacyPerTurn: number;
    minimumTurnsBeforeExit: number;
  };
  decks: Record<string, string[] | string>;
  variants: Record<string, string>;
  needsTokens: string[];
  modernOnly: string[];
  choiceRules: Record<string, Array<Record<string, number | string>>>;
};

export type AccountabilitySystem = "claude" | "copilot" | "off";
export type ImpeachmentMode = "alternate" | "claude" | "copilot" | "off";

export interface EvidenceEntry {
  cardId: string;
  title: string;
  turn: number;
  choiceLabel: string;
  effects: Record<string, number>;
  points: number;
}

export interface Patch4DState {
  impeachmentClaudeEnabled?: boolean;
  impeachmentCopilotEnabled?: boolean;
  impeachmentMode?: ImpeachmentMode;
  stormy?: boolean;
  accountabilitySystem?: AccountabilitySystem;
  ledger?: Record<string, EvidenceEntry[]>;
  midtermsHeld?: boolean;
  midtermsResult?: "hold" | "split" | "wave";
  campaignScore?: number;
  story?: {
    stage: string;
    attempts: number;
    swing: number;
    exhibit?: EvidenceEntry;
    alleged?: EvidenceEntry[];
    charge?: string;
    tally?: { for: number; against: number; abstaining: number; threshold: number; chamber: number };
    welcome?: number;
    overstayTurns?: number;
    caretakerUsed?: boolean;
    waitTurn?: number;
    exitStep?: number;
  };
}

const CLAUDE_IDS = new Set(
  Array.from({ length: 99 }, (_, i) => `EXT_${654 + i}`).concat(Array.from({ length: 15 }, (_, i) => `EXT_${753 + i}`)),
);
const COPILOT_IDS = new Set(Array.from({ length: 99 }, (_, i) => `NS_IMP_${String(i + 1).padStart(3, "0")}`));

function bag(state: MatchState): Patch4DState {
  if (!state.patch4d) state.patch4d = {};
  return state.patch4d;
}

function eventById(id: string) {
  return allPackEvents().find((event) => event.id === id);
}

function eligibleEra(state: MatchState) {
  if (scriptedCrisisCampaign(state.campaignId) || state.campaignId) return false;
  return state.era === "modern" || state.era === "openworld";
}

function playerPower(state: MatchState) {
  return state.players[0]?.power || "usa";
}

function nationOf(state: MatchState, power = playerPower(state)) {
  return state.nations[power];
}

export function stampPatch4D(state: MatchState) {
  const held = bag(state);
  if (held.impeachmentClaudeEnabled == null) held.impeachmentClaudeEnabled = true;
  if (held.impeachmentCopilotEnabled == null) held.impeachmentCopilotEnabled = true;
  if (!held.impeachmentMode) held.impeachmentMode = "alternate";
  if (!held.ledger) held.ledger = {};
  if (!held.accountabilitySystem) held.accountabilitySystem = resolveAccountabilitySystem(state);
}

export function resolveAccountabilitySystem(state: MatchState): AccountabilitySystem {
  const held = bag(state);
  if (!eligibleEra(state)) return "off";
  const claude = held.impeachmentClaudeEnabled !== false;
  const copilot = held.impeachmentCopilotEnabled !== false;
  const mode = held.impeachmentMode || "alternate";
  if (mode === "off" || (!claude && !copilot)) return "off";
  if (mode === "claude") return claude ? "claude" : copilot ? "copilot" : "off";
  if (mode === "copilot") return copilot ? "copilot" : claude ? "claude" : "off";
  if (claude && copilot) return (state.seed >>> 0) % 2 === 0 ? "claude" : "copilot";
  return claude ? "claude" : "copilot";
}

function snapshotStats(nation: Nation | undefined, heat: number) {
  return {
    heat,
    legitimacy: nation?.legitimacy ?? 0,
    treasury: nation?.treasury ?? 0,
    trade: nation?.trade ?? 0,
    cohesion: nation?.cohesion ?? 0,
    intel: nation?.intel ?? 0,
    readiness: nation?.readiness ?? 0,
    industry: nation?.industry ?? 0,
    unrest: nation?.unrest ?? 0,
  };
}

export function captureChoiceSnapshot(state: MatchState, power: PowerId) {
  return snapshotStats(state.nations[power], state.heat ?? 18);
}

function scoreDelta(before: ReturnType<typeof snapshotStats>, after: ReturnType<typeof snapshotStats>) {
  const effects: Record<string, number> = {
    legitimacy: after.legitimacy - before.legitimacy,
    heat: after.heat - before.heat,
    budget: after.treasury - before.treasury,
    diplomacy: after.trade - before.trade,
    cohesion: after.cohesion - before.cohesion,
    intel: after.intel - before.intel,
    military: after.readiness - before.readiness,
  };
  let points = 0;
  if (effects.legitimacy <= -2) points += 1;
  if (effects.heat >= 2) points += 1;
  if (Object.values(effects).some((value) => value <= -3)) points += 1;
  return { effects, points };
}

export function recordResolvedChoice(
  state: MatchState,
  power: PowerId,
  card: CrisisCard,
  choiceId: string,
  before: ReturnType<typeof snapshotStats>,
) {
  stampPatch4D(state);
  const held = bag(state);
  const after = snapshotStats(state.nations[power], state.heat ?? 18);
  const scored = scoreDelta(before, after);
  if (scored.points > 0) {
    const choice = card.choices.find((row) => row.id === choiceId) || card.choices[0];
    const list = held.ledger![power] || [];
    list.push({
      cardId: card.id,
      title: card.title,
      turn: state.turn,
      choiceLabel: choice?.label || choiceId,
      effects: scored.effects,
      points: scored.points,
    });
    held.ledger![power] = list.slice(-RULES.evidence.maxEntries);
  }
  notePatch4DChoice(state, power, card, choiceId);
}

function recentEvidence(state: MatchState, power = playerPower(state)) {
  const held = bag(state);
  const lookback = RULES.evidence.lookbackTurns;
  return (held.ledger?.[power] || []).filter((row) => state.turn - row.turn < lookback);
}

function evidenceReady(state: MatchState) {
  const rows = recentEvidence(state);
  const points = rows.reduce((sum, row) => sum + row.points, 0);
  return rows.length >= RULES.evidence.needsEntries && points >= RULES.impeachment.needsPoints;
}

function lockExhibit(state: MatchState) {
  const rows = [...recentEvidence(state)].sort((a, b) => b.points - a.points || b.turn - a.turn);
  const exhibit = rows[0];
  const alleged = rows.slice(0, RULES.evidence.showUpTo);
  let worst = "fallback";
  let worstVal = 0;
  for (const row of alleged) {
    for (const [key, value] of Object.entries(row.effects)) {
      const harm = key === "heat" ? value : -value;
      if (harm > worstVal) {
        worstVal = harm;
        worst = key;
      }
    }
  }
  return {
    exhibit,
    alleged,
    charge: RULES.evidence.chargeByWorstEffect[worst] || RULES.evidence.chargeByWorstEffect.fallback,
  };
}

function fillTokens(text: string, state: MatchState) {
  const story = bag(state).story;
  return text
    .replaceAll("{evidence}", story?.exhibit?.title || "the recorded decision")
    .replaceAll("{turn}", String(story?.exhibit?.turn || state.turn))
    .replaceAll("{charge}", story?.charge || "conduct in high office");
}

function hasRawTokens(card: CrisisCard) {
  const blob = `${card.title} ${card.body} ${card.choices.map((c) => `${c.label} ${c.hint || ""} ${c.outcome || ""}`).join(" ")}`;
  return /[{}]/.test(blob);
}

function dealEvent(state: MatchState, event: PackEvent): CrisisCard {
  rememberPackPick(state, event);
  const card = toPackCrisis(event);
  card.title = fillTokens(card.title, state);
  card.body = fillTokens(card.body, state);
  card.choices = card.choices.map((choice) => ({
    ...choice,
    label: fillTokens(choice.label, state),
    hint: fillTokens(choice.hint || "", state),
    outcome: choice.outcome ? fillTokens(choice.outcome, state) : choice.outcome,
  }));
  const story = bag(state).story;
  if (story?.alleged?.length) {
    const basis = story.alleged.map((row) => `${row.title} (turn ${row.turn}): ${row.choiceLabel}`).join(" · ");
    card.body = `${card.body}\n\nALLEGED BASIS: ${basis}`;
  }
  if (story?.tally) {
    const t = story.tally;
    card.body = `${card.body}\n\nVOTE TALLY: ${t.for} for, ${t.against} against, ${t.abstaining} abstaining, threshold ${t.threshold} of ${t.chamber}.`;
  }
  if (story?.stage === "overstay") {
    const welcome = story.welcome ?? RULES.overstay.welcomeStart;
    const cue = welcome >= 4
      ? "The corridor lights are still bright, and the staff still meet your eye."
      : welcome === 3
        ? "The lights are a little dimmer. Fewer aides wait by the door."
        : welcome === 2
          ? "The rooms feel emptier. Invitations come back with polite regrets."
          : welcome === 1
            ? "The building is quiet. People speak softly, as if the office were already vacant."
            : "The lights are going out, one room at a time.";
    card.body = `${card.body}\n\n${cue}`;
  }
  if (hasRawTokens(card)) {
    card.title = card.title.replace(/[{}]/g, "");
    card.body = card.body.replace(/[{}]/g, "");
    card.choices = card.choices.map((choice) => ({
      ...choice,
      label: choice.label.replace(/[{}]/g, ""),
      hint: (choice.hint || "").replace(/[{}]/g, ""),
    }));
  }
  return card;
}

function pickFrom(state: MatchState, ids: string[], shownTurn: number) {
  const modernOnly = new Set(RULES.modernOnly);
  const pool = ids
    .map((id) => eventById(id))
    .filter((event): event is PackEvent => !!event)
    .filter((event) => !(state.era !== "modern" && modernOnly.has(event.id)))
    .filter((event) => shownTurn >= 1);
  if (!pool.length) return null;
  const tokenIds = new Set(RULES.needsTokens);
  const preferred = pool.filter((event) => {
    if (!tokenIds.has(event.id)) return true;
    return !!(bag(state).story?.exhibit && bag(state).story?.charge);
  });
  const use = preferred.length ? preferred : pool.filter((event) => !tokenIds.has(event.id));
  const pick = (use.length ? use : pool)[Math.floor(nextRng(state) * (use.length ? use.length : pool.length))];
  return dealEvent(state, pick);
}

function chamberTally(state: MatchState, odds: number, passed: boolean) {
  const chamber = 435;
  const threshold = 218;
  const abstaining = 7 + Math.floor(nextRng(state) * 8);
  let votesFor = Math.round(odds * (chamber - abstaining));
  if (passed) votesFor = Math.max(threshold, votesFor);
  else votesFor = Math.min(threshold - 1, votesFor);
  votesFor = Math.max(0, Math.min(chamber - abstaining, votesFor));
  const against = chamber - votesFor - abstaining;
  return { for: votesFor, against, abstaining, threshold, chamber };
}

function clampOdds(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function midtermsEligible(state: MatchState) {
  if (!eligibleEra(state) || bag(state).accountabilitySystem === "off") return false;
  if (!midtermsTurn(state.maxTurns)) return false;
  if (playerPower(state) === "prc") return false;
  if ((bag(state).story?.overstayTurns || 0) > 0) return false;
  return true;
}

function pickClaudeMidterms(state: MatchState, shownTurn: number): CrisisCard | null {
  const held = bag(state);
  const turn = midtermsTurn(state.maxTurns);
  if (!turn || !midtermsEligible(state)) return null;
  if ((shownTurn === turn - 2 || shownTurn === turn - 1) && !held.midtermsHeld) {
    return pickFrom(state, RULES.decks.campaign as string[], shownTurn);
  }
  if (shownTurn === turn) {
    if (!held.midtermsHeld) held.midtermsHeld = true;
    if (!held.midtermsResult) {
      const nation = nationOf(state);
      const approval = nation?.legitimacy ?? 50;
      const luck = (nextRng(state) * 2 - 1) * RULES.midterms.luck;
      const score = (approval - 50) * RULES.midterms.approvalWeight + RULES.midterms.incumbentPenalty + (held.campaignScore || 0) * RULES.midterms.perCampaignPoint + luck;
      held.midtermsResult = score >= RULES.midterms.holdAt ? "hold" : score >= RULES.midterms.splitAt ? "split" : "wave";
    }
    const night = pickFrom(state, RULES.decks.electionNight as string[], shownTurn);
    const resultId = held.midtermsResult === "hold"
      ? (RULES.decks.resultHold as string[])[0]
      : held.midtermsResult === "wave"
        ? (RULES.decks.resultWave as string[])[0]
        : (RULES.decks.resultSplit as string[])[0];
    const resultCard = resultId ? eventById(resultId) : null;
    if (night) {
      night.body = `${night.body}\n\nRESULT: ${(held.midtermsResult || "split").toUpperCase()}`;
      if (resultCard) night.body = `${night.body}\n\n${resultCard.title}. ${resultCard.brief}`;
    }
    return night;
  }
  if (shownTurn === turn + 1 && turn + 1 <= state.maxTurns) {
    const result = held.midtermsResult || "split";
    if (result === "wave") return pickFrom(state, ["EXT_766"], shownTurn) || pickFrom(state, RULES.decks.afterMidterms as string[], shownTurn);
    return pickFrom(state, (RULES.decks.afterMidterms as string[]).filter((id) => id !== "EXT_766"), shownTurn);
  }
  return null;
}

function maybeStartClaudeStory(state: MatchState, shownTurn: number) {
  const held = bag(state);
  if (held.story && held.story.stage !== "idle" && held.story.stage !== "resolved") return;
  if (!impeachmentEnabled(state.maxTurns) || !impeachmentCanStart(shownTurn, state.maxTurns)) return;
  if (shownTurn < RULES.impeachment.earliestTurn) return;
  const maxAttempts = held.stormy ? RULES.stormyPreset.maxAttemptsPerGame : RULES.impeachment.maxAttemptsPerGame;
  if ((held.story?.attempts || 0) >= maxAttempts) return;
  if (!evidenceReady(state)) return;
  const rows = recentEvidence(state);
  const points = rows.reduce((sum, row) => sum + row.points, 0);
  const base = held.stormy ? RULES.stormyPreset.triggerBase : RULES.impeachment.triggerBase;
  const per = held.stormy ? RULES.stormyPreset.triggerPerPoint : RULES.impeachment.triggerPerPoint;
  const cap = held.stormy ? RULES.stormyPreset.triggerCap : RULES.impeachment.triggerCap;
  const chance = Math.min(cap, base + per * points);
  if (nextRng(state) >= chance) return;
  const locked = lockExhibit(state);
  held.story = {
    stage: "rumble",
    attempts: (held.story?.attempts || 0) + 1,
    swing: 0,
    exhibit: locked.exhibit,
    alleged: locked.alleged,
    charge: locked.charge,
  };
}

function nationVariant(state: MatchState) {
  const power = playerPower(state);
  if (power === "usa") return null;
  return RULES.variants[power] || RULES.variants[power === "can" ? "canada" : power] || null;
}

function pickClaudeStory(state: MatchState, shownTurn: number): CrisisCard | null {
  const held = bag(state);
  maybeStartClaudeStory(state, shownTurn);
  const story = held.story;
  if (!story || story.stage === "idle" || story.stage === "resolved") return null;
  if (story.waitTurn && shownTurn < story.waitTurn) return null;
  if (story.stage === "rumble") {
    if (held.stormy && story.attempts > 1) return pickFrom(state, ["EXT_699"], shownTurn);
    return pickFrom(state, RULES.decks.rumble as string[], shownTurn);
  }
  if (story.stage === "inquiry") return pickFrom(state, RULES.decks.inquiry as string[], shownTurn);
  if (story.stage === "house") {
    const variant = nationVariant(state);
    if (variant) return pickFrom(state, [variant], shownTurn);
    return pickFrom(state, RULES.decks.vote as string[], shownTurn);
  }
  if (story.stage === "survived") return pickFrom(state, RULES.decks.survived as string[], shownTurn);
  if (story.stage === "impeached") return pickFrom(state, [RULES.decks.impeachedCard as string], shownTurn);
  if (story.stage === "trial") return pickFrom(state, RULES.decks.trial as string[], shownTurn);
  if (story.stage === "verdict") return pickFrom(state, RULES.decks.convicted as string[], shownTurn);
  if (story.stage === "overstay") {
    const welcome = story.welcome ?? RULES.overstay.welcomeStart;
    if (welcome <= 0 && (story.overstayTurns || 0) >= RULES.overstay.minimumTurnsBeforeExit) {
      const exitIds = (RULES.decks.overstay as string[]).filter((id) => (eventById(id)?.tags || []).some((tag) => String(tag).toLowerCase() === "welcome_0"));
      const step = story.exitStep || 0;
      return pickFrom(state, [exitIds[Math.min(step, exitIds.length - 1)] || "EXT_741"], shownTurn);
    }
    const band = welcome >= 3 ? "welcome_3" : welcome === 2 ? "welcome_2" : welcome === 1 ? "welcome_1" : "welcome_0";
    const pool = (RULES.decks.overstay as string[]).filter((id) => (eventById(id)?.tags || []).some((tag) => String(tag).toLowerCase() === band));
    return pickFrom(state, pool.length ? pool : ["EXT_731"], shownTurn);
  }
  return null;
}

function copilotPool(ids: string[], tag: string) {
  return ids.filter((id) => (eventById(id)?.tags || []).some((row) => String(row).toLowerCase() === tag));
}

function pickCopilotMidterms(state: MatchState, shownTurn: number): CrisisCard | null {
  const turn = midtermsTurn(state.maxTurns);
  if (!turn || !midtermsEligible(state) || shownTurn !== turn) return null;
  const held = bag(state);
  if (!held.midtermsHeld) held.midtermsHeld = true;
  if (!held.midtermsResult) {
    const nation = nationOf(state);
    held.midtermsResult = (nation?.legitimacy ?? 50) >= 50 ? "hold" : (nation?.legitimacy ?? 50) >= 40 ? "split" : "wave";
  }
  return pickFrom(state, Array.from({ length: 11 }, (_, i) => `NS_IMP_${String(78 + i).padStart(3, "0")}`), shownTurn);
}

function maybeStartCopilotStory(state: MatchState, shownTurn: number) {
  const held = bag(state);
  if (held.story && held.story.stage !== "idle" && held.story.stage !== "resolved") return;
  if (!impeachmentEnabled(state.maxTurns) || !impeachmentCanStart(shownTurn, state.maxTurns)) return;
  if ((held.story?.attempts || 0) >= 1) return;
  if (!evidenceReady(state)) return;
  if (nextRng(state) >= 0.18) return;
  const locked = lockExhibit(state);
  held.story = {
    stage: "inquiry",
    attempts: 1,
    swing: 0,
    exhibit: locked.exhibit,
    alleged: locked.alleged,
    charge: locked.charge,
  };
}

function strongestCategory(state: MatchState) {
  const exhibit = bag(state).story?.exhibit;
  const effects = exhibit?.effects || {};
  if ((effects.budget || 0) <= -2) return "procurement";
  if ((effects.intel || 0) <= -2) return "security";
  if ((effects.diplomacy || 0) <= -2) return "diplomacy";
  return "finance";
}

function pickCopilotStory(state: MatchState, shownTurn: number): CrisisCard | null {
  const held = bag(state);
  maybeStartCopilotStory(state, shownTurn);
  const story = held.story;
  if (!story || story.stage === "idle" || story.stage === "resolved") return null;
  if (story.waitTurn && shownTurn < story.waitTurn) return null;
  if (story.stage === "inquiry") {
    const cat = strongestCategory(state);
    const pool = copilotPool(Array.from({ length: 44 }, (_, i) => `NS_IMP_${String(i + 1).padStart(3, "0")}`), cat);
    return pickFrom(state, pool.length ? pool : ["NS_IMP_001"], shownTurn);
  }
  if (story.stage === "committee") {
    return pickFrom(state, Array.from({ length: 33 }, (_, i) => `NS_IMP_${String(45 + i).padStart(3, "0")}`), shownTurn);
  }
  if (story.stage === "floor_vote" || story.stage === "impeached" || story.stage === "overstay") {
    return pickFrom(state, Array.from({ length: 11 }, (_, i) => `NS_IMP_${String(89 + i).padStart(3, "0")}`), shownTurn);
  }
  if (story.stage === "acquitted" || story.stage === "resolved") return null;
  return null;
}

export function pickPatch4DCrisis(state: MatchState, shownTurn: number): CrisisCard | null {
  stampPatch4D(state);
  if (!eligibleEra(state) || shownTurn < 2 || shownTurn > state.maxTurns) return null;
  const system = bag(state).accountabilitySystem || "off";
  if (system === "off") return null;
  const midterms = system === "claude" ? pickClaudeMidterms(state, shownTurn) : pickCopilotMidterms(state, shownTurn);
  if (midterms) {
    if (bag(state).story && bag(state).story!.stage !== "idle" && bag(state).story!.stage !== "resolved") {
      bag(state).story!.waitTurn = shownTurn + 1;
    }
    return midterms;
  }
  return system === "claude" ? pickClaudeStory(state, shownTurn) : pickCopilotStory(state, shownTurn);
}

function choiceIndex(card: CrisisCard, choiceId: string) {
  const idx = card.choices.findIndex((choice) => choice.id === choiceId);
  return idx < 0 ? 0 : idx;
}

function advanceClaude(state: MatchState, card: CrisisCard, choiceId: string) {
  const held = bag(state);
  const story = held.story;
  if (!story) return;
  const rule = RULES.choiceRules[card.id]?.[choiceIndex(card, choiceId)] || {};
  if (typeof rule.campaign === "number") held.campaignScore = (held.campaignScore || 0) + Number(rule.campaign);
  if (typeof rule.swing === "number") story.swing += Number(rule.swing);
  if (rule.result === "stand_down") {
    story.stage = "resolved";
    const nation = nationOf(state);
    if (nation) nation.legitimacy = Math.max(0, Math.min(100, (nation.legitimacy || 0) + 1));
    return;
  }
  if (rule.result === "caretaker") {
    story.stage = "overstay";
    story.welcome = Math.min(RULES.overstay.welcomeMax, (story.welcome ?? RULES.overstay.welcomeStart) + (story.caretakerUsed ? 0 : 1));
    story.caretakerUsed = true;
    story.overstayTurns = story.overstayTurns || 0;
    const nation = nationOf(state);
    if (nation) nation.legitimacy = Math.max(0, (nation.legitimacy || 0) - 1);
    return;
  }
  if (rule.result === "overstay") {
    story.stage = "overstay";
    story.welcome = story.welcome ?? RULES.overstay.welcomeStart;
    story.overstayTurns = story.overstayTurns || 0;
    return;
  }
  if (typeof rule.welcome === "number") {
    story.welcome = Math.max(0, Math.min(RULES.overstay.welcomeMax, (story.welcome ?? RULES.overstay.welcomeStart) + Number(rule.welcome)));
  }
  if (story.stage === "rumble") {
    const fizzle = clampOdds(RULES.impeachment.fizzle.rumble + story.swing * RULES.impeachment.fizzlePerSwing, 0.05, 0.9);
    story.stage = nextRng(state) < fizzle ? "survived" : "inquiry";
    return;
  }
  if (story.stage === "inquiry") {
    const fizzle = clampOdds(RULES.impeachment.fizzle.inquiry + story.swing * RULES.impeachment.fizzlePerSwing, 0.05, 0.9);
    story.stage = nextRng(state) < fizzle ? "survived" : "house";
    return;
  }
  if (story.stage === "house") {
    if (nationVariant(state)) {
      const odds = clampOdds(RULES.impeachment.house.base * RULES.impeachment.trial.base * 4 + story.swing * 0.04, 0.05, 0.8);
      const passed = nextRng(state) < odds;
      story.tally = chamberTally(state, odds, passed);
      story.stage = passed ? "verdict" : "survived";
      return;
    }
    const mid = held.midtermsResult ? RULES.midterms.effectOnHouse[held.midtermsResult] || 0 : 0;
    const base = held.stormy ? RULES.stormyPreset.houseBase : RULES.impeachment.house.base;
    const odds = clampOdds(base + story.swing * RULES.impeachment.house.perSwing + mid, RULES.impeachment.house.min, RULES.impeachment.house.max);
    const passed = nextRng(state) < odds;
    story.tally = chamberTally(state, odds, passed);
    story.stage = passed ? "impeached" : "survived";
    return;
  }
  if (story.stage === "survived" || story.stage === "impeached") {
    story.stage = story.stage === "impeached" ? "trial" : "resolved";
    return;
  }
  if (story.stage === "trial") {
    const mid = held.midtermsResult ? RULES.midterms.effectOnTrial[held.midtermsResult] || 0 : 0;
    const base = held.stormy ? RULES.stormyPreset.trialBase : RULES.impeachment.trial.base;
    const odds = clampOdds(base + story.swing * RULES.impeachment.trial.perSwing + mid, RULES.impeachment.trial.min, RULES.impeachment.trial.max);
    const passed = nextRng(state) < odds;
    story.tally = chamberTally(state, odds, passed);
    story.stage = passed ? "verdict" : "survived";
    return;
  }
  if (story.stage === "verdict") {
    story.stage = "overstay";
    story.welcome = RULES.overstay.welcomeStart;
    story.overstayTurns = 0;
    return;
  }
  if (story.stage === "overstay") {
    story.overstayTurns = (story.overstayTurns || 0) + 1;
    story.welcome = Math.max(0, (story.welcome ?? RULES.overstay.welcomeStart) - RULES.overstay.lossPerTurn);
    const nation = nationOf(state);
    if (nation) nation.legitimacy = Math.max(0, (nation.legitimacy || 0) + RULES.overstay.legitimacyPerTurn);
    if ((story.welcome || 0) <= 0 && (story.overstayTurns || 0) >= RULES.overstay.minimumTurnsBeforeExit) {
      story.exitStep = (story.exitStep || 0) + 1;
      if ((story.exitStep || 0) >= 2) story.stage = "resolved";
    }
  }
}

function advanceCopilot(state: MatchState, card: CrisisCard, choiceId: string) {
  const held = bag(state);
  const story = held.story;
  if (!story) return;
  const idx = choiceIndex(card, choiceId);
  if (story.stage === "inquiry") {
    story.stage = idx === 1 ? "resolved" : "committee";
    return;
  }
  if (story.stage === "committee") {
    story.stage = idx === 2 ? "resolved" : "floor_vote";
    return;
  }
  if (story.stage === "floor_vote") {
    const odds = 0.35 + (held.midtermsResult === "wave" ? 0.2 : held.midtermsResult === "hold" ? -0.1 : 0.05);
    const passed = nextRng(state) < odds;
    story.tally = chamberTally(state, odds, passed);
    story.stage = passed ? "impeached" : "acquitted";
    return;
  }
  if (story.stage === "acquitted") {
    story.stage = "resolved";
    return;
  }
  if (story.stage === "impeached") {
    if (idx === 0) {
      story.stage = "resolved";
      return;
    }
    story.stage = "overstay";
    story.overstayTurns = 0;
    story.welcome = RULES.overstay.welcomeStart;
    return;
  }
  if (story.stage === "overstay") {
    story.overstayTurns = (story.overstayTurns || 0) + 1;
    const nation = nationOf(state);
    if (nation) {
      nation.legitimacy = Math.max(0, (nation.legitimacy || 0) - 1);
      nation.cohesion = Math.max(0, (nation.cohesion || 0) - 1);
    }
    if ((story.overstayTurns || 0) >= RULES.overstay.minimumTurnsBeforeExit) story.stage = "resolved";
  }
}

export function notePatch4DChoice(state: MatchState, power: PowerId, card: CrisisCard, choiceId: string) {
  if (power !== playerPower(state)) return;
  if (!CLAUDE_IDS.has(card.id) && !COPILOT_IDS.has(card.id)) return;
  stampPatch4D(state);
  if (bag(state).accountabilitySystem === "claude") advanceClaude(state, card, choiceId);
  else if (bag(state).accountabilitySystem === "copilot") advanceCopilot(state, card, choiceId);
}

export function tickPatch4DOverstay(state: MatchState) {
  const story = bag(state).story;
  if (!story || story.stage === "idle" || story.stage === "resolved" || story.stage === "survived" || story.stage === "acquitted") return;
  if (state.turn >= state.maxTurns) {
    state.winner = {
      power: playerPower(state),
      kind: "influence",
      text: "CONSTITUTIONAL CRISIS UNRESOLVED. Nobody knows who is supposed to be running the country.",
    };
    state.phase = "over";
  }
}

function publicEvidence(rows: EvidenceEntry[] | undefined) {
  return (rows || []).map((row) => ({
    cardId: row.cardId,
    title: row.title,
    turn: row.turn,
    choiceLabel: row.choiceLabel,
    points: row.points,
  }));
}

export function publicPatch4D(state: MatchState, you?: PowerId) {
  stampPatch4D(state);
  const held = bag(state);
  const owner = you || playerPower(state);
  const storyOwner = playerPower(state);
  const mine = !you || you === storyOwner;
  return {
    accountabilitySystem: held.accountabilitySystem || "off",
    allegedBasis: mine ? publicEvidence(held.story?.alleged) : [],
    voteTally: held.story?.tally || null,
    evidence: publicEvidence(held.ledger?.[owner]),
    midtermsHeld: !!held.midtermsHeld,
  };
}

export function isPatch4DCard(id: string) {
  return CLAUDE_IDS.has(id) || COPILOT_IDS.has(id);
}

export { turnsRemaining };
