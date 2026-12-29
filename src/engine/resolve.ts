import { chooseAiOrders } from "./ai.ts";
import { campaignById } from "./campaigns.ts";
import { CRISIS_DECK, cloneCrisis, pickCrisis } from "./crises.ts";
import { isUsPolicy, maybeUsPolicy } from "./usPolicy.ts";
import { applyDossierChoice, DOSSIERS, isDossier, publicDossiers, resolveDossier, stampDossiers, unlockDossierFromCovert } from "./dossiers.ts";
import { applyEraOpening, eraPack, oppositePower } from "./eras.ts";
import { canonicalNationId } from "./content/nationAliases.ts";
import { MP_HOOKS, hookToCrisis } from "./hooks.ts";
import { delta, emit, factor, playerHistory } from "./log.ts";
import { bump, cloneNations } from "./nations.ts";
import { RARE_EVENTS, rareChance, toCrisis } from "./rare.ts";
import { clamp, nextRng } from "./rng.ts";
import { SCENARIOS, scenarioById, toScenarioCrisis } from "./scenarios.ts";
import { maybeUndercurrent } from "./undercurrent.ts";
import { WAR_TYPES, clampClashBoost, forecastBattle, type BattleStance } from "./wars.ts";
import {
  orderUnitField,
  buildupJobs,
  chatterLine,
  enqueueBuild,
  fogNationUnits,
  isBuildOrder,
  normalizeUnitCommit,
  snapshotUnits,
  stampUnitPools,
  tickBuildQueues,
  unitLabel,
  victoryTracks,
  type CommitSize,
  type UnitField,
} from "./units.ts";
import { applyBalanceFriction, applyInertia, applyShark, rareUnlocked, SHARK_BANNER, wildChance, worldMood } from "./inertia.ts";
import { fireGrudge, maybeDefuseFromOrders, noteBullyOrders } from "./grudge.ts";
import { applyDomesticPushback, stampTraits } from "./institutions.ts";
import { applyNuclearLaunch } from "./nuclear.ts";
import { applyRegimeOrder, GOV_TYPES, stampGovernments, tickRegime } from "./government.ts";
import { applyMarketOrder, publicMarket, stampMarkets, tickMarkets, tradeMarket } from "./markets.ts";
import { forceWildcard, maybeTimeoutWildcard, spawnWildcardAfterTurn, tickWildcard, wildcardWaiting } from "./wildcards.ts";
import { applyOpenWorldChoice, maybeSpinOpenWorld } from "./openworld.ts";
import { allPackEvents, mapPackField, packEffectsFor, tickerLine, toPackCrisis } from "./content/packLoader.ts";
import { muzeTrackEvents, resolveScenarioTrack } from "./muzeTrack.ts";
import { applyMirrorBonus, crisisForSeat, notePatch4BChoice, pickHeldCrisis, stampPatch4B } from "./patch4b.ts";
import { notePatch5Choice, stampPatch5 } from "./patch5.ts";
import { stampLongMemory } from "./longMemory.ts";
import { applyDebugPrefs, applySeatAssist, debugSummaryLine, defaultDebugPrefs, scaleTurnHeat } from "./debugFlags.ts";
import { beginSunriseTurn, noteSunriseChoice, stampSunrise, sunriseCardAllowed, takeSunriseTicker } from "./sunrise.ts";
import { captureChoiceSnapshot, publicPatch4D, recordResolvedChoice, stampPatch4D, tickPatch4DOverstay } from "./patch4d.ts";
import {
  climateFinalePending,
  finishClimateFinale,
  isClimateFinaleCard,
  maybeArmClimateFinale,
  noteClimateChoice,
  noteClimateClock,
  pickClimateFinaleCrisis,
  publicPatch4E,
  resolveClimateFinale,
  stampPatch4E,
} from "./patch4e.ts";
import { applyHarvestChoice, harvestCrisis, harvestEnding, stampHarvest } from "./southernHarvest.ts";
import { tradeCampaignCrisis, tradeTicker } from "./longNegotiation.ts";
import { ambientIncident } from "./antarctic.ts";
import { dmHeadline } from "./dmArchitect.ts";
import { maybeOpenDuel, publicDuel } from "./policyDuel.ts";
import { buildHeadlines } from "./headlines.ts";
import type {
  BattleReport,
  CrisisCard,
  Difficulty,
  EraId,
  MatchState,
  Mode,
  Nation,
  NationId,
  Order,
  PowerId,
  PublicMatch,
} from "./types.ts";

function nid(): string {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

export function createMatch(opts: {
  mode: Mode;
  era?: EraId | string;
  vsAi?: boolean;
  campaignId?: string;
  difficulty?: Difficulty;
  playerPower: PowerId;
  opponentPower: PowerId;
  playerName?: string;
  seed?: number;
  maxTurns?: number;
  govSwitch?: boolean;
  scenarioTrack?: "standard" | "muze_track";
  trackForce?: string | null;
  termLimitsNext?: number;
  impeachmentClaudeEnabled?: boolean;
  impeachmentCopilotEnabled?: boolean;
  impeachmentMode?: "alternate" | "claude" | "copilot" | "off";
  stormy?: boolean;
  climateFinaleEnabled?: boolean;
  forceClimateFinale?: boolean;
  enableDonroeDoctrine?: boolean;
  enableCounterweight?: boolean;
  enableOpenHand?: boolean;
  enableSunrise?: boolean;
  enableLongMemory?: boolean;
  enablePowerShift?: boolean;
  debugPrefs?: MatchState["debugPrefs"];
}): MatchState {
  const era = eraPack(opts.era || (opts.campaignId ? "openworld" : "modern"));
  const boardPreview = era.nations();
  const requestedPlayer = canonicalNationId(opts.playerPower, boardPreview);
  const playerPower = boardPreview[requestedPlayer] ? requestedPlayer : era.defaultPlayer;
  let opponentPower = canonicalNationId(opts.opponentPower, boardPreview);
  if (!boardPreview[opponentPower] || opponentPower === playerPower) {
    opponentPower = oppositePower(era, playerPower);
    if (!boardPreview[opponentPower] || opponentPower === playerPower) {
      opponentPower = Object.keys(boardPreview).find((id) => id !== playerPower) || era.defaultOpponent;
    }
  }
  const vsAi = opts.vsAi ?? opts.mode !== "mp";
  const seed = opts.seed ?? (Date.now() % 1_000_000_000);
  const state: MatchState = {
    id: nid(),
    seed,
    rng: seed >>> 0,
    turn: 1,
    maxTurns: era.maxTurns,
    mode: opts.mode,
    era: era.id,
    campaignId: opts.campaignId,
    difficulty: opts.difficulty,
    players: [
      { id: "p1", name: opts.playerName || "Player 1", power: playerPower },
      {
        id: "p2",
        name: vsAi ? "Rival AI" : "Player 2",
        power: opponentPower,
        isAi: vsAi,
      },
    ],
    nations: (() => {
      const board = era.nations();
      stampGovernments(board, era.id);
      stampUnitPools(board, era.id);
      stampTraits(board);
      if (board[playerPower]) board[playerPower].kind = "power";
      if (board[opponentPower]) board[opponentPower].kind = "power";
      if (era.id === "modern" || era.id === "openworld") {
        for (const id of [playerPower, opponentPower]) {
          const nation = board[id];
          if (!nation || id === "usa" || id === "prc" || id === "rus") continue;
          if (id !== "can" && id !== "eu") continue;
          const boost = id === "can"
            ? { industry: 8, legitimacy: 6, prosperity: 6, currency: 14, treasury: 6 }
            : { industry: 4, legitimacy: 5, prosperity: 5, currency: 10, treasury: 5 };
          nation.industry = Math.min(100, nation.industry + boost.industry);
          nation.legitimacy = Math.min(100, nation.legitimacy + boost.legitimacy);
          nation.prosperity = Math.min(100, nation.prosperity + boost.prosperity);
          nation.currency = Math.min(100, nation.currency + boost.currency);
          nation.treasury = Math.min(100, nation.treasury + boost.treasury);
        }
      }
      return board;
    })(),
    log: [],
    history: [],
    pending: { p1: null, p2: null },
    submitted: { p1: false, p2: false },
    lastOrders: [],
    crisis: null,
    wildcard: null,
    headlines: [era.opening],
    bulletin: [],
    battle: null,
    winner: null,
    tension: 35,
    globalTrade: 60,
    hostility: 30,
    heat: era.id === "ww2" || era.id === "revwar" ? 62 : 18,
    shark: false,
    sharkJustOn: false,
    flashpoint: false,
    rareFired: [],
    hooksFired: [],
    lastRareTurn: -9,
    delayed: [],
    seq: 0,
    phase: "orders",
    underCurrent: (seed & 1) as 0 | 1,
    quietMatch: seed % 5 === 0,
    lastAnomalyTurn: -9,
    lastAccountabilityTurn: -10,
    packSeen: [],
    scenarioTrack: opts.scenarioTrack || resolveScenarioTrack({
      seed,
      era: era.id,
      campaignId: opts.campaignId,
      mode: opts.mode,
      force: opts.trackForce,
    }),
    termLimitsNext: Math.max(1, Math.min(9, opts.termLimitsNext || 1)),
    patch4b: {},
    patch4d: {
      impeachmentClaudeEnabled: opts.impeachmentClaudeEnabled ?? true,
      impeachmentCopilotEnabled: opts.impeachmentCopilotEnabled ?? true,
      impeachmentMode: opts.impeachmentMode || "alternate",
      stormy: !!opts.stormy,
    },
    patch4e: {
      climateFinaleEnabled: !!opts.climateFinaleEnabled,
      forceFinale: !!opts.forceClimateFinale,
    },
    patch5: {
      enableDonroeDoctrine: opts.enableDonroeDoctrine ?? true,
      enableCounterweight: opts.enableCounterweight ?? true,
      enableOpenHand: opts.enableOpenHand ?? true,
    },
    sunrise: {
      enableSunrise: opts.enableSunrise ?? true,
    },
    debtEcho: null,
    govSwitch: era.id === "openworld" || era.id === "modern" ? true : !!opts.govSwitch,
    wildcardVotes: {},
    wildcardFired: [],
    lastWildcardTurn: -99,
    usWildcardFired: 0,
    lastUsWildcardTurn: -99,
    dossierBoard: { unlocked: [], resolved: [] },
    schema: MATCH_SCHEMA,
    heatHighTurns: 0,
    leadTurns: 0,
  };
  applyEraOpening(state, era);
  if (opts.maxTurns != null && Number.isFinite(Number(opts.maxTurns))) {
    state.maxTurns = Math.max(6, Math.min(24, Math.round(Number(opts.maxTurns))));
  }
  stampMarkets(state);
  stampDossiers(state);
  stampPatch4D(state);
  stampPatch4E(state);
  stampPatch5(state, {
    enableDonroeDoctrine: opts.enableDonroeDoctrine,
    enableCounterweight: opts.enableCounterweight,
    enableOpenHand: opts.enableOpenHand,
  });
  stampLongMemory(state);
  stampSunrise(state, { enableSunrise: opts.enableSunrise });
  if (opts.debugPrefs) applyDebugPrefs(state, opts.debugPrefs);
  else {
    state.debugPrefs = {
      ...defaultDebugPrefs(),
      arcs: opts.enableLongMemory ?? true,
      events: opts.enablePowerShift ?? true,
      ending: !!opts.climateFinaleEnabled,
    };
    if (state.longMemory) state.longMemory.enabled = state.debugPrefs.arcs;
  }
  if (opts.campaignId) {
    const camp = campaignById(opts.campaignId);
    camp?.apply(state);
  }
  if (!opts.scenarioTrack) {
    state.scenarioTrack = resolveScenarioTrack({
      seed,
      era: state.era,
      campaignId: state.campaignId,
      mode: state.mode,
      force: opts.trackForce,
    });
  }
  const openingCrisis = cloneCrisis(pickCrisis(state));
  state.crisis = state.turn <= 1 ? null : openingCrisis;
  if (opts.campaignId === "southern-harvest") {
    state.maxTurns = 18;
    stampHarvest(state);
    state.crisis = harvestCrisis(1);
  }
  if (opts.campaignId?.startsWith("CA-TRADE-")) {
    state.maxTurns = 18;
    state.crisis = tradeCampaignCrisis(opts.campaignId, 1);
  }
  emit(state, {
    kind: "open",
    title: "Match Open",
    body: "The board is live.",
    nationIds: era.powers.map((p) => p.id),
    causes: [],
    factors: [factor("opening tension", state.tension, "background")],
    visibility: "public",
    deltas: [],
  });
  return state;
}

function applyDelta(state: MatchState, nation: Nation, field: keyof Nation, d: number, cause: string, title: string, body: string, vis: GameEventVis = "public") {
  const { from, to } = bump(nation, field, d);
  if (from === to) return;
  emit(state, {
    kind: "delta",
    title,
    body,
    nationIds: [nation.id],
    causes: cause ? [cause] : [],
    factors: [factor(String(field), to - from, "direct")],
    visibility: vis,
    deltas: [delta(nation.id, String(field), from, to)],
  });
}

type GameEventVis = MatchState["log"][0]["visibility"];

function applyOrder(state: MatchState, power: PowerId, order: Order, cause: string) {
  const self = state.nations[power];
  const fallback = state.players.find((p) => p.power !== power)?.power || Object.keys(state.nations)[0];
  const targetId = (order.target || fallback) as NationId;
  const target = state.nations[targetId] || state.nations[fallback];
  const titleFor = (t: string) => `${self.short}: ${t}`;

  if (order.type === "choice" && order.choiceId) {
    const card = crisisForSeat(state, power);
    if (card) {
      if (isClimateFinaleCard(card.id)) {
        noteClimateChoice(state, power, card, order.choiceId);
        return;
      }
      const before = captureChoiceSnapshot(state, power);
      applyChoice(state, power, card, order.choiceId, cause);
      recordResolvedChoice(state, power, card, order.choiceId, before);
      notePatch5Choice(state, card);
      noteSunriseChoice(state, card, order.choiceId);
      return;
    }
  }
  if (order.type === "regime") {
    applyRegimeOrder(state, power, order.choiceId);
    return;
  }
  if (order.type === "wildcard") {
    return;
  }
  if (order.type === "arb" || order.type === "counter") {
    applyMarketOrder(state, power, order);
    return;
  }
  if (order.type === "dossier" && order.cardId && order.choiceId) {
    resolveDossier(state, state.players.find((p) => p.power === power)?.id || "p1", order.cardId, order.choiceId);
    return;
  }
  if (order.type === "nuke") {
    applyNuclearLaunch(state, power, targetId);
    return;
  }
  if (order.type === "tariff") {
    const cur = self.tariffs[target.id] || 8;
    self.tariffs[target.id] = clamp(cur + 12);
    applyDelta(state, self, "industry", 3, cause, titleFor("Tariff wall"), "Protected shops cheer. Importers do not.");
    applyDelta(state, self, "inflation", 4, cause, titleFor("Price creep"), "Tariffs leak into shelf prices.");
    applyDelta(state, target, "trade", -5, cause, `${target.short} trade hit`, "A market just got more expensive.");
    state.hostility = clamp(state.hostility + 4);
  } else if (order.type === "sanction") {
    if (!self.sanctions.includes(target.id)) self.sanctions.push(target.id);
    applyDelta(state, self, "sanctionsHeat", 8, cause, titleFor("Sanctions ink"), "The financial pipes narrow.");
    applyDelta(state, target, "currency", -6, cause, `${target.short} currency stress`, "Settlement just got political.");
    applyDelta(state, target, "trade", -6, cause, `${target.short} trade freeze`, "Cargo waits on lawyers.");
    state.hostility = clamp(state.hostility + 6);
  } else if (order.type === "invest") {
    applyDelta(state, self, "treasury", -8, cause, titleFor("Industrial credit"), "Cash leaves. Cranes arrive later.");
    applyDelta(state, self, "industry", 6, cause, titleFor("Capacity up"), "A line that might actually open.");
    applyDelta(state, self, "productive", 5, cause, titleFor("Productive spend"), "Less paper, more plant.");
    applyDelta(state, self, "reform", 6, cause, titleFor("Reform pulse"), "The rebuild gets louder.");
  } else if (order.type === "energy") {
    applyDelta(state, self, "treasury", -7, cause, titleFor("Grid spend"), "Kilowatts are a policy.");
    applyDelta(state, self, "energy", 8, cause, titleFor("Energy up"), "The lights look less optional.");
  } else if (order.type === "compute") {
    applyDelta(state, self, "treasury", -7, cause, titleFor("Compute buy"), "Chips, halls, and a power bill.");
    applyDelta(state, self, "compute", 7, cause, titleFor("Compute up"), "The labs get louder.");
    applyDelta(state, self, "energy", -3, cause, titleFor("Grid draw"), "Intelligence is hungry.");
  } else if (order.type === "mobilize") {
    applyDelta(state, self, "readiness", 8, cause, titleFor("Mobilize"), "Trains move. Markets notice.");
    applyDelta(state, self, "militarySpend", 6, cause, titleFor("War budget"), "Peace gets more expensive.");
    state.tension = clamp(state.tension + 7);
  } else if (order.type === "negotiate") {
    applyDelta(state, self, "legitimacy", 3, cause, titleFor("Talks"), "A channel stays open.");
    state.tension = clamp(state.tension - 8);
    state.hostility = clamp(state.hostility - 6);
    if (state.era === "ufo1947") {
      applyDelta(state, self, "legitimacy", 6, cause, titleFor("WEATHER BALLOON"), "The official story holds. For now.");
      applyDelta(state, self, "intel", 2, cause, titleFor("COVER STORY"), "The real photo stays in a drawer.");
    }
  } else if (order.type === "aid") {
    applyDelta(state, self, "treasury", -6, cause, titleFor("Aid package"), "Influence with a receipt.");
    if (target.kind === "neutral") {
      target.lean[power] = clamp((target.lean[power] || 40) + 10);
      applyDelta(state, target, "prosperity", 4, cause, `${target.short} takes aid`, "A neutral counts the crates.");
    }
    if (state.era === "ww2") {
      applyDelta(state, self, "navy", 3, cause, titleFor("LEND-LEASE CONVOY"), "Crates cross the Atlantic.");
      if (target.kind === "power") applyDelta(state, target, "readiness", 3, cause, `${target.short} LEND-LEASE`, "Allied shelves fill.");
    }
    if (state.era === "revwar" && state.nations.france) {
      state.nations.france.lean[power] = clamp((state.nations.france.lean[power] || 40) + 8);
      applyDelta(state, self, "navy", 3, cause, titleFor("FRENCH FLEET"), "A European sail joins the argument.");
    }
  } else if (order.type === "intel") {
    applyDelta(state, self, "intel", 8, cause, titleFor("Intel push"), "More ears. Not perfect ears.", power);
    if (state.era === "ww2") applyDelta(state, target, "readiness", -3, cause, `${target.short} CIPHER READ`, "Someone heard tomorrow's order.");
    if (state.era === "revwar") applyDelta(state, target, "intel", -3, cause, `${target.short} CULPER LEAK`, "A quiet ring just got louder.");
    if (state.era === "ufo1947") applyDelta(state, self, "compute", 4, cause, titleFor("HANGAR 18"), "The night shift saw something. They will not say what.");
    unlockDossierFromCovert(state, power);
  } else if (order.type === "rates") {
    applyDelta(state, self, "currency", 6, cause, titleFor("Rate hike"), "Money defends itself.");
    applyDelta(state, self, "inflation", -5, cause, titleFor("Inflation cools"), "Credit gets prouder.");
    applyDelta(state, self, "prosperity", -3, cause, titleFor("Growth pinch"), "Loans cost more.");
  } else if (order.type === "stimulus") {
    applyDelta(state, self, "treasury", -8, cause, titleFor("Stimulus"), "Cash hits the street.");
    applyDelta(state, self, "prosperity", 5, cause, titleFor("Demand up"), "Shops notice.");
    applyDelta(state, self, "debt", 5, cause, titleFor("Debt up"), "Tomorrow gets a bill.");
    applyDelta(state, self, "inflation", 3, cause, titleFor("Heat"), "Prices follow the spending.");
  } else if (order.type === "research") {
    applyDelta(state, self, "compute", 4, cause, titleFor("Research"), "A lab stays late.");
    applyDelta(state, self, "techDep", -3, cause, titleFor("Less dependence"), "A local substitute appears.");
    if (state.era === "ufo1947") {
      const gifted = target.id !== self.id ? target : self;
      applyDelta(state, gifted, "compute", 8, cause, `${gifted.short} GIFT TECH`, "A crate of glowing parts arrives with no return address.");
      applyDelta(state, gifted, "space", 10, cause, `${gifted.short} SAUCER AGE`, "1947 just skipped a decade.");
      applyDelta(state, gifted, "air", 6, cause, `${gifted.short} NEW WINGS`, "The interceptors look suddenly old.");
    }
  } else if (order.type === "mediate") {
    state.tension = clamp(state.tension - 6);
    applyDelta(state, self, "legitimacy", 2, cause, titleFor("Mediation"), "Someone has to hold the coats.");
  } else if (order.type === "strike" || order.type === "blockade" || order.type === "airstrike") {
    resolveBattle(state, power, target.id, order.type === "blockade" ? "blockade" : order.type === "airstrike" ? "airstrike" : "clash", cause, order.stance, order.boost, order.commit, order.type);
  } else if (order.type === "missile") {
    if (isBuildOrder("missile", target.id, self.id) || target.id === self.id) {
      queueSelfBuild(state, self, "missile", cause);
      return;
    }
    resolveBattle(state, power, target.id, "airstrike", cause, order.stance, order.boost, order.commit, "missile");
  } else if (order.type === "fortify") {
    applyWarAbility(state, power, target.id, "defend", cause);
  } else if (order.type === "oil") {
    applyDelta(state, self, "oil", 8, cause, titleFor("OIL"), "Tankers, fields, and a louder engine.");
    applyDelta(state, self, "energy", 6, cause, titleFor("Grid fed"), "Power follows the barrel.");
    applyDelta(state, target, "oil", -5, cause, `${target.short} OIL PINCH`, "Your rival feels the barrel this round.");
    applyDelta(state, target, "gdp", -3, cause, `${target.short} GDP HIT`, "Factories price the fuel.");
  } else if (order.type === "chips") {
    applyDelta(state, self, "chips", 8, cause, titleFor("MICROCHIPS"), "Fabs wake up.");
    applyDelta(state, self, "compute", 5, cause, titleFor("Compute"), "The labs get silicon.");
    applyDelta(state, target, "chips", -4, cause, `${target.short} CHIP SQUEEZE`, "Their next gadget just got political.");
  } else if (order.type === "earths") {
    applyDelta(state, self, "rareEarths", 7, cause, titleFor("RARE EARTHS"), "Magnets, motors, missiles.");
    applyDelta(state, target, "rareEarths", -8, cause, `${target.short} EARTHS CHOKED`, "Their chips, jets, and cars all cough.");
    applyDelta(state, target, "chips", -6, cause, `${target.short} CHIPS STARVE`, "No rare earths, no clean wafers.");
    applyDelta(state, target, "air", -4, cause, `${target.short} AIR FORCE GROUNDED`, "Spare parts stop being boring.");
    applyDelta(state, target, "industry", -4, cause, `${target.short} LINES SLOW`, "The floor waits on a mineral.");
  } else if (order.type === "gold") {
    applyDelta(state, self, "gold", 7, cause, titleFor("GOLD"), "The vault looks serious.");
    applyDelta(state, self, "currency", 4, cause, titleFor("Money firms"), "Gold still talks.");
    applyDelta(state, target, "currency", -3, cause, `${target.short} CURRENCY TWITCH`, "A rival vault just got louder.");
  } else if (order.type === "gdp") {
    applyDelta(state, self, "gdp", 7, cause, titleFor("GDP PUSH"), "Shops, wages, and a louder number.");
    applyDelta(state, self, "prosperity", 4, cause, titleFor("Street heat"), "People feel the spend.");
    applyDelta(state, self, "debt", 4, cause, titleFor("Bill later"), "Growth borrowed a chair.");
    applyDelta(state, target, "trade", -2, cause, `${target.short} MARKET SHARE`, "Your boom ate their export lunch.");
  } else if (order.type === "grain") {
    applyDelta(state, self, "grain", 8, cause, titleFor("GRAIN"), "Silos fill.");
    applyDelta(state, self, "oil", 4, cause, titleFor("OIL"), "The same convoys carry fuel.");
    applyDelta(state, self, "food", 5, cause, titleFor("Bread"), "The shelf looks calmer.");
    applyDelta(state, target, "grain", -7, cause, `${target.short} GRAIN SHOCK`, "Their bakeries do the math.");
    applyDelta(state, target, "unrest", 5, cause, `${target.short} STREET HEAT`, "Empty flour is a protest.");
  } else if (order.type === "meat") {
    applyDelta(state, self, "meat", 7, cause, titleFor("MEAT"), "Cold storage hums.");
    applyDelta(state, target, "meat", -6, cause, `${target.short} MEAT SQUEEZE`, "Dinner just became foreign policy.");
    applyDelta(state, target, "legitimacy", -3, cause, `${target.short} KITCHEN VOTE`, "The public notices the plate.");
    if (state.era === "ufo1947") {
      applyDelta(state, target, "meat", -10, cause, `${target.short} CATTLE GONE`, "The prize herd is now a beam of light.");
      applyDelta(state, target, "troops", -90, cause, `${target.short} MISSING PERSONS`, "The population counter drops. The sheriff calls it weather.");
      applyDelta(state, target, "unrest", 8, cause, `${target.short} FLOATING COWS`, "Farmers do not find this funny.");
      applyDelta(state, target, "legitimacy", -6, cause, `${target.short} COVER STORY CRACKS`, "Too many empty porches for a balloon.");
    }
  } else if (order.type === "vaccines") {
    applyDelta(state, self, "vaccines", 8, cause, titleFor("VACCINES"), "Cold chain, then calm.");
    applyDelta(state, self, "legitimacy", 4, cause, titleFor("Public calm"), "Needles beat speeches.");
    applyDelta(state, target, "vaccines", -3, cause, `${target.short} DOSE GAP`, "Their clinics watch your trucks.");
  } else if (order.type === "cures") {
    applyDelta(state, self, "cures", 8, cause, titleFor("CURES"), "A lab finishes something that matters.");
    applyDelta(state, self, "prosperity", 3, cause, titleFor("Hope"), "Hospitals exhale.");
    applyDelta(state, target, "legitimacy", -3, cause, `${target.short} CURE ENVY`, "Their voters ask why not here.");
  } else if (order.type === "meds") {
    applyDelta(state, self, "meds", 8, cause, titleFor("MEDS"), "Pharmacies stop rationing.");
    applyDelta(state, target, "meds", -5, cause, `${target.short} MEDS SHORT`, "A patent, a port, a panic.");
    applyDelta(state, target, "unrest", 3, cause, `${target.short} CLINIC LINE`, "The queue becomes politics.");
  } else if (order.type === "ai") {
    applyDelta(state, self, "ai", 8, cause, titleFor("AI"), "The model wakes hungry.");
    applyDelta(state, self, "compute", 4, cause, titleFor("Compute draw"), "Intelligence wants a warehouse.");
    applyDelta(state, self, "oil", -3, cause, titleFor("Power bill"), "AI eats electricity.");
    applyDelta(state, target, "ai", -3, cause, `${target.short} AI GAP`, "Their labs read your press release.");
  } else if (order.type === "army" || order.type === "raise") {
    queueSelfBuild(state, self, "raise", cause);
    applyDelta(state, self, "readiness", 7, cause, titleFor("HOT READY"), "The yard is loud. The kits arrive next turn.");
    applyDelta(state, self, "treasury", -5, cause, titleFor("RUSH BUILD"), "Speed costs gold.");
    if (target.id !== self.id) applyDelta(state, target, "army", -2, cause, `${target.short} BORDER MATH`, "They count your divisions.");
    state.tension = clamp(state.tension + 5);
  } else if (order.type === "navy") {
    if (target.id === self.id) {
      queueSelfBuild(state, self, "navy", cause);
      applyDelta(state, self, "naval", 6, cause, titleFor("Sea power"), "Lanes get opinionated.");
    } else {
      applyDelta(state, target, "trade", -6, cause, `${target.short} SEA LANES`, "Their cargo starts taking the long way.");
      applyDelta(state, target, "oil", -3, cause, `${target.short} TANKER RISK`, "Insurance writes the headline.");
      resolveBattle(state, power, target.id, "blockade", cause, order.stance, order.boost, order.commit, "navy");
    }
  } else if (order.type === "air") {
    if (target.id === self.id) {
      queueSelfBuild(state, self, "air", cause);
    } else {
      applyDelta(state, target, "air", -4, cause, `${target.short} SKY PRESSURE`, "Their runways go on alert.");
      applyDelta(state, target, "gdp", -3, cause, `${target.short} MARKET FLINCH`, "Air raid sirens are bad for shops.");
      resolveBattle(state, power, target.id, "airstrike", cause, order.stance, order.boost, order.commit, "air");
    }
  } else if (WAR_TYPES.has(order.type) && !["mobilize", "strike", "blockade", "airstrike", "air"].includes(order.type)) {
    applyWarAbility(state, power, target.id, order.type, cause, order.stance, order.boost, order.commit);
    if (state.era === "ufo1947" && order.type === "defend") {
      applyDelta(state, self, "intel", 4, cause, titleFor("TIN-FOIL JAMMER"), "The saucers hate the fashion. It works.");
    }
  } else if (order.type === "space") {
    applyDelta(state, self, "space", 8, cause, titleFor("SPACE FORCE"), "Eyes upstairs.");
    applyDelta(state, self, "intel", 5, cause, titleFor("Orbital watch"), "Fewer surprises, louder rivals.");
    applyDelta(state, target, "intel", -4, cause, `${target.short} BLIND SPOT`, "Their picture of you just glitched.");
    applyDelta(state, target, "space", -3, cause, `${target.short} ORBIT DENIED`, "A satellite files a complaint.");
  } else if (order.type === "cultural") {
    applyDelta(state, self, "legitimacy", 3, cause, titleFor("CULTURE PUSH"), "Films, students, and a louder story.");
    applyDelta(state, target, "legitimacy", -4, cause, `${target.short} NARRATIVE HIT`, "Their public starts repeating your line.");
    if (target.kind === "neutral") target.lean[power] = clamp((target.lean[power] || 40) + 6);
    state.hostility = clamp(state.hostility + 3);
    if (state.era === "ufo1947") {
      applyDelta(state, self, "treasury", -4, cause, titleFor("TABLOID BRIBE"), "Tomorrow's paper is today's invoice.");
      applyDelta(state, self, "legitimacy", 5, cause, titleFor("PRESS OFFICE"), "The public gets swamp gas. For now.");
    }
  } else if (order.type === "lawfare") {
    applyDelta(state, target, "trade", -5, cause, `${target.short} LAWFARE`, "Courts, filings, and frozen cargo.");
    applyDelta(state, target, "currency", -3, cause, `${target.short} LEGAL RISK`, "Lawyers just became a weapon.");
    applyDelta(state, self, "legitimacy", -1, cause, titleFor("Lawfare cost"), "Even a winning case looks sharp.");
    state.hostility = clamp(state.hostility + 5);
  } else if (order.type === "ngo") {
    applyDelta(state, self, "treasury", -4, cause, titleFor("NGO LANE"), "Soft power with a budget line.");
    applyDelta(state, target, "prosperity", 3, cause, `${target.short} CIVIL AID`, "Clinics and classrooms notice.");
    if (target.kind === "neutral") target.lean[power] = clamp((target.lean[power] || 40) + 8);
    applyDelta(state, self, "legitimacy", 2, cause, titleFor("Good press"), "The cameras like a convoy.");
  }
}

function applyPuertoRicoStatehood(state: MatchState, power: PowerId, choiceId: string, cause: string) {
  const usa = state.nations.usa;
  const pri = state.nations.pri;
  if (!usa || !pri) return;
  const bumpBoth = (field: keyof Nation, d: number, title: string, body: string) => {
    applyDelta(state, usa, field, d, cause, title, body);
    applyDelta(state, pri, field, d, cause, title, body);
  };
  pri.allies = Array.from(new Set([...(pri.allies || []), "usa"]));
  usa.allies = Array.from(new Set([...(usa.allies || []), "pri"]));
  pri.lean.usa = 88;
  pri.name = "Puerto Rico";
  bumpBoth("gdp", choiceId === "admit" ? 8 : 6, "PUERTO RICO VOTES FOR STATEHOOD", "The vote lands clean. Both economies get a lift.");
  bumpBoth("legitimacy", 7, "THE NEW STATE IS SEATED", "San Juan and the mainland treat the handoff as workable.");
  bumpBoth("industry", 6, "FACTORIES ADD SHIFTS", "Medical and manufacturing lines keep running.");
  bumpBoth("meds", 7, "CLINICS SHARE THE NEW BUDGET", "Hospitals on the island and the mainland share supply.");
  bumpBoth("unrest", -8, "THE TRANSITION STAYS ORDERLY", "The vote does not spill into a street fight.");
  bumpBoth("prosperity", 6, "PAYCHECKS MOVE WITH THE UNION", "Wages and contracts follow the new state.");
  if (choiceId === "handoff") applyDelta(state, usa, "treasury", -4, cause, "CAREFUL HANDOFF", "Washington pays the transition bill.");
  state.globalTrade = clamp(state.globalTrade + 4);
  emit(state, {
    kind: "choice",
    title: "PUERTO RICO JOINS AS THE 51ST STATE",
    body: "The handoff goes well for the island, the mainland, and nearby trade. GDP, clinics, factories, and confidence all rise.",
    nationIds: ["usa", "pri", power],
    causes: cause ? [cause] : [],
    factors: [factor("statehood", 1, "direct")],
    visibility: "public",
    deltas: [],
  });
}

function applyUsPolicy(state: MatchState, power: PowerId, cardId: string, choiceId: string, cause: string) {
  const usa = state.nations.usa;
  if (!usa) return;
  const bumpUsa = (field: keyof Nation, d: number, title: string, body: string) => applyDelta(state, usa, field, d, cause, title, body);
  const cool = (id: string, n: number) => {
    const nation = state.nations[id];
    if (!nation) return;
    nation.lean.usa = clamp((nation.lean.usa || 44) - n);
  };
  const warm = (id: string, n: number) => {
    const nation = state.nations[id];
    if (!nation) return;
    nation.lean.usa = clamp((nation.lean.usa || 44) + n);
  };

  if (cardId === "us-tariffs") {
    if (choiceId === "pursue") {
      bumpUsa("industry", 6, "TARIFF ROUND LIFTS HOME PLANTS", "Protected lines add shifts.");
      bumpUsa("inflation", 5, "SHELF PRICES FOLLOW THE TARIFF", "Importers pass the new cost along.");
      bumpUsa("trade", -4, "PARTNERS REPRICE THE ROUND", "Some cargo waits on the new schedule.");
      cool("can", 6); cool("eu", 5); cool("mex", 5); cool("jpn", 4);
      state.globalTrade = clamp(state.globalTrade - 3);
    } else if (choiceId === "narrow") {
      bumpUsa("industry", 3, "KEY SECTORS GET A TARIFF FLOOR", "A shorter list still helps a few plants.");
      bumpUsa("inflation", 2, "A NARROWER PRICE BUMP", "Most shelves barely move.");
      cool("can", 2); cool("eu", 2);
    } else {
      bumpUsa("trade", 4, "TALKS KEEP THE OLD RATES", "Cargo keeps moving while negotiators work.");
      bumpUsa("legitimacy", 2, "PARTNERS STAY AT THE TABLE", "Allied capitals call the pause workable.");
      warm("can", 3); warm("eu", 3); warm("mex", 2);
    }
  }

  if (cardId === "us-nato") {
    const eu = state.nations.eu;
    if (choiceId === "press") {
      bumpUsa("readiness", 4, "ALLIES MOVE MONEY TO DEFENSE", "The deadline pulls more kits onto the line.");
      if (eu) applyDelta(state, eu, "militarySpend", 6, cause, "EUROPE RAISES THE DEFENSE LINE", "Budgets shift toward the pledge.");
      if (eu) applyDelta(state, eu, "cohesion", -4, cause, "CAPITALS ARGUE THE CLOCK", "Some allies call the timeline too short.");
      cool("eu", 5); cool("gbr", 3); cool("fra", 4); cool("deu", 4);
      state.tension = clamp(state.tension + 3);
    } else if (choiceId === "phase") {
      bumpUsa("readiness", 2, "A PHASED SPENDING TARGET", "The buildup is slower and easier to fund.");
      if (eu) applyDelta(state, eu, "militarySpend", 3, cause, "A LONGER ALLIANCE CLOCK", "More capitals can meet the target.");
      warm("eu", 2);
    } else {
      bumpUsa("legitimacy", 3, "THE CURRENT PLEDGE STANDS", "Allies keep their existing plans.");
      if (eu) applyDelta(state, eu, "cohesion", 3, cause, "NO NEW DEADLINE", "The alliance avoids a budget fight.");
      warm("eu", 3); warm("gbr", 2);
    }
  }

  if (cardId === "us-arctic") {
    if (choiceId === "bid") {
      bumpUsa("rareEarths", 6, "ARCTIC MINERAL ACCESS OPENS", "New offtake talks cover radar metals.");
      bumpUsa("energy", 4, "NORTHERN SITES JOIN THE MAP", "Ports and fuel stores get a second look.");
      cool("dnk", 7); cool("grl", 6); cool("eu", 4); cool("can", 3);
      state.tension = clamp(state.tension + 2);
    } else if (choiceId === "joint") {
      bumpUsa("rareEarths", 3, "A SHARED ARCTIC VENTURE", "Minerals move under a joint contract.");
      bumpUsa("energy", 2, "JOINT NORTHERN SITES", "Radar and ports stay a shared project.");
      warm("dnk", 2); warm("grl", 2);
    } else {
      bumpUsa("legitimacy", 2, "CURRENT ARCTIC TALKS CONTINUE", "No new bid lands on the table.");
      warm("dnk", 3); warm("grl", 3); warm("can", 2);
    }
  }

  if (cardId === "us-panama") {
    const pan = state.nations.pan;
    if (choiceId === "terms") {
      bumpUsa("trade", 5, "CANAL TERMS FAVOR FASTER TRANSIT", "Cargo desks like the shorter wait.");
      bumpUsa("navy", 3, "FLEETS GET A CLEARER LANE", "Transit rules tilt toward allied hulls.");
      if (pan) applyDelta(state, pan, "sovereignty", -4, cause, "PANAMA GUARDS THE CANAL CHARTER", "The canal authority defends local control.");
      cool("pan", 7); cool("prc", 3);
      state.globalTrade = clamp(state.globalTrade + 2);
    } else if (choiceId === "package") {
      bumpUsa("trade", 3, "A COMMERCIAL CANAL PACKAGE", "Fees buy smoother passage.");
      bumpUsa("treasury", -4, "THE PACKAGE HAS A PRICE", "Washington pays for the new terms.");
      if (pan) applyDelta(state, pan, "treasury", 4, cause, "PANAMA BANKS THE PACKAGE", "The canal keeps local operators in the deal.");
      warm("pan", 2);
    } else {
      bumpUsa("legitimacy", 2, "CURRENT TRANSIT RULES STAND", "No new canal fight this week.");
      warm("pan", 3);
    }
  }

  if (cardId === "us-energy") {
    if (choiceId === "expand") {
      bumpUsa("energy", 7, "NEW LEASES LIFT OUTPUT", "More barrels and gas reach the market.");
      bumpUsa("industry", 3, "CHEAPER FUEL FEEDS THE PLANTS", "Factories feel the lower input cost.");
      bumpUsa("oil", 5, "EXPORT TERMINALS FILL", "More cargo leaves the Gulf.");
      cool("sau", 4); cool("can", 3); cool("rus", 2);
    } else if (choiceId === "local") {
      bumpUsa("energy", 4, "OUTPUT RISES WITH LOCAL DEALS", "Towns and buyers stay in the contracts.");
      bumpUsa("legitimacy", 2, "THE PACE STAYS NEGOTIATED", "The expansion has a local signature.");
      bumpUsa("oil", 2, "A STEADIER BARREL", "Supply rises without a shock.");
    } else {
      bumpUsa("trade", 2, "CURRENT OUTPUT HOLDS", "Buyers keep the contracts they already have.");
      warm("sau", 2); warm("can", 2);
    }
  }

  if (!state.rareFired.includes(cardId)) state.rareFired.push(cardId);
  state.lastRareTurn = state.turn;
  emit(state, {
    kind: "choice",
    title: cardId === "us-tariffs" ? "TARIFF ROUND SETTLED FOR NOW"
      : cardId === "us-nato" ? "ALLIANCE SPENDING TALK CLOSES"
      : cardId === "us-arctic" ? "ARCTIC BID GETS AN ANSWER"
      : cardId === "us-panama" ? "CANAL TERMS GET AN ANSWER"
      : "ENERGY EXPANSION GETS AN ANSWER",
    body: "Money, access, or goodwill moved. The next strike is still on the table.",
    nationIds: ["usa", power],
    causes: cause ? [cause] : [],
    factors: [factor(choiceId, 0, "direct")],
    visibility: "public",
    deltas: [],
  });
}

function applyLegacyCrisis(state: MatchState, power: PowerId, cardId: string, choiceId: string, cause: string) {
  const self = state.nations[power];
  if (!self) return;
  const bumpSelf = (field: keyof Nation, d: number, title: string) => applyDelta(state, self, field, d, cause, title, choiceId);
  if (cardId === "refinery") {
    if (choiceId === "bid") { bumpSelf("treasury", -6, "REFINERY BID"); bumpSelf("industry", 5, "FEEDSTOCK LANDS"); bumpSelf("trade", -2, "PRICE OF ACCESS"); }
    if (choiceId === "sub") { bumpSelf("treasury", -4, "SUBSTITUTE LINE"); bumpSelf("industry", 2, "SLOWER YIELD"); bumpSelf("importDep", -3, "LESS IMPORTED FEED"); }
    if (choiceId === "share") { bumpSelf("trade", 4, "SHARED CRATE"); bumpSelf("legitimacy", 2, "ACCESS DEAL"); bumpSelf("sovereignty", -2, "SHARED LEVER"); }
  }
  if (cardId === "bond") {
    if (choiceId === "cut") { bumpSelf("debt", -5, "SPENDING RESTRAINT"); bumpSelf("unrest", 3, "CUTS BITE"); bumpSelf("treasury", 2, "CASH KEPT"); }
    if (choiceId === "invest") { bumpSelf("treasury", -5, "CREDIBLE SPEND"); bumpSelf("currency", 3, "DESKS NOTICE"); bumpSelf("industry", 2, "SIGNAL PROJECT"); }
    if (choiceId === "liquid") { bumpSelf("currency", 4, "LIQUIDITY PATCH"); bumpSelf("debt", 4, "NEW PAPER"); bumpSelf("legitimacy", -2, "CONFIDENCE WOBBLE"); }
  }
  if (cardId === "port") {
    if (choiceId === "talk") { bumpSelf("legitimacy", 3, "DOCK TALKS"); bumpSelf("trade", 2, "CRANES MOVE"); bumpSelf("treasury", -2, "WAGE BILL"); }
    if (choiceId === "reroute") { bumpSelf("trade", -3, "LONGER LANES"); bumpSelf("treasury", -3, "FREIGHT BILL"); }
    if (choiceId === "upgrade") { bumpSelf("treasury", -6, "PORT WORKS"); bumpSelf("trade", 4, "THROUGHPUT"); bumpSelf("industry", 2, "YARD JOBS"); }
  }
  if (cardId === "coalition") {
    if (choiceId === "back") { bumpSelf("cohesion", 4, "BACKED DEAL"); bumpSelf("trade", 2, "ALLIED LANES"); }
    if (choiceId === "neutral") { bumpSelf("sovereignty", 3, "STAYED OUT"); bumpSelf("legitimacy", -1, "QUIET SEAT"); }
    if (choiceId === "narrow") { bumpSelf("sovereignty", 2, "NARROW TREATY"); bumpSelf("trade", -2, "LESS AMBITION"); }
  }
  if (cardId === "chips") {
    if (choiceId === "alloc") { bumpSelf("chips", 5, "ALLOCATED WAFERS"); bumpSelf("industry", 2, "PICKED WINNERS"); bumpSelf("legitimacy", -2, "LOSING FIRMS"); }
    if (choiceId === "sub") { bumpSelf("treasury", -5, "SUBSTITUTE FABS"); bumpSelf("compute", 3, "HOME TOOLS"); }
    if (choiceId === "share") { bumpSelf("chips", 2, "SHARED LOT"); bumpSelf("trade", 3, "STRANGE PEACE"); state.tension = clamp(state.tension - 4); }
  }
  if (cardId === "summit") {
    if (choiceId === "mediate") { bumpSelf("legitimacy", 4, "HELD THE COATS"); state.tension = clamp(state.tension - 6); }
    if (choiceId === "stall") { bumpSelf("intel", 3, "KEPT OPTIONS"); bumpSelf("trade", 1, "WAITED"); }
    if (choiceId === "arm") { bumpSelf("gold", 6, "SOLD BOTH SIDES"); bumpSelf("legitimacy", -4, "UGLY PROFIT"); state.tension = clamp(state.tension + 5); }
  }
  if (cardId === "currency") {
    if (choiceId === "rates") { bumpSelf("currency", 5, "RATES DEFEND"); bumpSelf("industry", -2, "CREDIT TIGHTENS"); }
    if (choiceId === "trade") { bumpSelf("trade", 4, "PARTNER DEALS"); bumpSelf("currency", 2, "INFLOWS"); }
    if (choiceId === "retaliate") { bumpSelf("sovereignty", 3, "HIT BACK"); state.hostility = clamp(state.hostility + 6); }
  }
  if (cardId === "winter") {
    if (choiceId === "export") { bumpSelf("treasury", 5, "FUEL SALES"); bumpSelf("energy", -4, "HOME COLD"); bumpSelf("unrest", 3, "DOMESTIC ANGER"); }
    if (choiceId === "save") { bumpSelf("energy", 5, "RESERVES HOME"); bumpSelf("trade", -2, "EXPORTS WAIT"); }
    if (choiceId === "eff") { bumpSelf("treasury", -4, "EFFICIENCY DRIVE"); bumpSelf("energy", 3, "WASTE CUT"); }
  }
  if (cardId === "loophole") {
    if (choiceId === "renego") { bumpSelf("trade", 2, "CLAUSE REOPENED"); bumpSelf("intel", 2, "LAWYERS WORK"); }
    if (choiceId === "comply") { bumpSelf("legitimacy", 3, "PACT HELD"); bumpSelf("compute", -2, "TOOLS WAIT"); }
    if (choiceId === "suspend") { bumpSelf("sovereignty", 4, "PACT SUSPENDED"); bumpSelf("trade", -3, "PARTNERS COOL"); }
  }
  if (cardId === "factory") {
    if (choiceId === "rescue") { bumpSelf("treasury", -6, "FACTORY RESCUE"); bumpSelf("industry", 5, "LINE OPENS"); }
    if (choiceId === "restruct") { bumpSelf("industry", 2, "PARTIAL WIN"); bumpSelf("legitimacy", -1, "HALF A RIBBON"); }
    if (choiceId === "cancel") { bumpSelf("legitimacy", -4, "CEREMONY CANCELLED"); bumpSelf("treasury", 2, "CASH KEPT"); }
  }
  if (cardId === "border") {
    if (choiceId === "reinforce") { bumpSelf("readiness", 4, "POST REINFORCED"); state.tension = clamp(state.tension + 5); }
    if (choiceId === "observe") { bumpSelf("intel", 3, "OBSERVERS IN"); state.tension = clamp(state.tension - 3); }
    if (choiceId === "hotline") { bumpSelf("legitimacy", 2, "HOTLINE OPEN"); state.tension = clamp(state.tension - 4); }
  }
  if (cardId === "breakthrough") {
    if (choiceId === "fund") { bumpSelf("treasury", -5, "LAB FUNDED"); bumpSelf("compute", 5, "BREAKTHROUGH PATH"); }
    if (choiceId === "steal") { bumpSelf("intel", 3, "RACED IT"); bumpSelf("compute", 3, "FAST COPY"); bumpSelf("legitimacy", -3, "PARTNER DISTRUST"); }
    if (choiceId === "share") { bumpSelf("legitimacy", 4, "PATENT SHARED"); bumpSelf("trade", 2, "SOFT POWER"); }
  }
  if (cardId === "taiwan-strait") {
    if (choiceId === "escort") { bumpSelf("navy", -3, "ESCORTS OUT"); bumpSelf("trade", 3, "LANE HOLDS"); state.tension = clamp(state.tension + 5); }
    if (choiceId === "talk") { bumpSelf("legitimacy", 3, "PAUSE PRESSED"); bumpSelf("intel", 2, "HOTLINE USED"); state.tension = clamp(state.tension - 3); }
    if (choiceId === "reroute") { bumpSelf("trade", -3, "LONGER WATER"); bumpSelf("treasury", -3, "DELAY BILL"); bumpSelf("chips", -2, "FAB LAG"); }
  }
  if (cardId === "black-sea-grain") {
    if (choiceId === "reopen") { bumpSelf("navy", -2, "CORRIDOR ESCORT"); bumpSelf("food", 4, "CARGO MOVES"); state.tension = clamp(state.tension + 4); }
    if (choiceId === "buy") { bumpSelf("treasury", -5, "REPLACEMENT CARGO"); bumpSelf("food", 3, "SHELVES STEADY"); }
    if (choiceId === "leverage") { bumpSelf("food", -3, "SHORTAGE HELD"); bumpSelf("sovereignty", 3, "PRESSURE KEPT"); bumpSelf("legitimacy", -3, "HUNGER HEADLINE"); }
  }
  if (cardId === "arctic-cable") {
    if (choiceId === "repair") { bumpSelf("navy", -2, "REPAIR GUARD"); bumpSelf("compute", 3, "LINE RESTORED"); bumpSelf("intel", 2, "FEEDS BACK"); }
    if (choiceId === "blame") { bumpSelf("intel", 2, "PUBLIC CASE"); bumpSelf("legitimacy", -2, "THIN PROOF"); state.tension = clamp(state.tension + 6); }
    if (choiceId === "quiet") { bumpSelf("compute", 1, "SLOW PATCH"); bumpSelf("intel", 1, "QUIET WORK"); bumpSelf("trade", -1, "BANK LAG"); }
  }
  if (cardId === "gulf-tanker") {
    if (choiceId === "escort") { bumpSelf("navy", -3, "STRAIT ESCORTS"); bumpSelf("oil", 3, "SAILINGS RESUME"); state.tension = clamp(state.tension + 4); }
    if (choiceId === "swap") { bumpSelf("treasury", -3, "FACE PAID"); bumpSelf("oil", 2, "CARGO RELEASED"); bumpSelf("legitimacy", 2, "QUIET DEAL"); }
    if (choiceId === "answer") { bumpSelf("oil", -2, "LANE MEANER"); bumpSelf("sovereignty", 3, "TIT FOR TAT"); state.hostility = clamp(state.hostility + 6); }
  }
  if (cardId === "korea-alert") {
    if (choiceId === "reinforce") { bumpSelf("readiness", 4, "LINE REINFORCED"); bumpSelf("army", 2, "POSTURE UP"); state.tension = clamp(state.tension + 4); }
    if (choiceId === "hotline") { bumpSelf("legitimacy", 2, "HOTLINE OPEN"); bumpSelf("intel", 2, "HOUR COOLED"); state.tension = clamp(state.tension - 4); }
    if (choiceId === "match") { bumpSelf("readiness", 3, "POSTURE MATCHED"); state.tension = clamp(state.tension + 6); bumpSelf("unrest", 2, "ACCIDENT RISK"); }
  }
  if (cardId === "nato-consult") {
    if (choiceId === "lead") { bumpSelf("cohesion", 4, "JOINT LINE LED"); bumpSelf("legitimacy", 2, "PODIUM TAKEN"); state.tension = clamp(state.tension + 2); }
    if (choiceId === "facts") { bumpSelf("intel", 3, "FACTS FIRST"); bumpSelf("cohesion", -2, "PARTNERS WAIT"); }
    if (choiceId === "dry") { bumpSelf("sovereignty", 3, "POWDER KEPT"); bumpSelf("cohesion", -3, "TRUST SLIPS"); }
  }
  if (cardId === "sahel-base") {
    if (choiceId === "leave") { bumpSelf("legitimacy", 4, "LEFT CLEAN"); bumpSelf("air", -3, "RUNWAY LOST"); bumpSelf("intel", -2, "WATCH THINNED"); }
    if (choiceId === "lease") { bumpSelf("treasury", -4, "LEASE PAID"); bumpSelf("air", 1, "THIN FOOTPRINT"); bumpSelf("intel", 1, "FIELD KEPT"); }
    if (choiceId === "stay") { bumpSelf("air", 2, "RUNWAY HELD"); bumpSelf("legitimacy", -4, "EVICTION DARED"); bumpSelf("unrest", 2, "STREET HEAT"); }
  }
  if (cardId === "tool-embargo") {
    if (choiceId === "comply") { bumpSelf("chips", -3, "LAG ABSORBED"); bumpSelf("cohesion", 3, "ALLIANCE DISCIPLINE"); bumpSelf("industry", -2, "FAB WAIT"); }
    if (choiceId === "narrow") { bumpSelf("chips", 1, "NARROW LICENSE"); bumpSelf("techDep", 2, "LOOPHOLE RISK"); bumpSelf("trade", 1, "SOME TOOLS MOVE"); }
    if (choiceId === "race") { bumpSelf("treasury", -6, "SUBSTITUTE RACE"); bumpSelf("compute", 3, "HOME TOOLS"); bumpSelf("chips", -1, "YIELD LATER"); }
  }
}

function applyChoice(state: MatchState, power: PowerId, card: CrisisCard, choiceId: string, cause: string) {
  const self = state.nations[power];
  const choice = card.choices.find((c) => c.id === choiceId) || card.choices[0];
  if (card.id === "pr-statehood") {
    applyPuertoRicoStatehood(state, power, choiceId, cause);
    return;
  }
  if (isUsPolicy(card.id)) {
    applyUsPolicy(state, power, card.id, choiceId, cause);
    return;
  }
  if (isDossier(card.id)) {
    applyDossierChoice(state, power, card.id, choiceId, cause);
    if (card.source === "rare" && !state.rareFired.includes(card.id)) {
      state.rareFired.push(card.id);
      state.lastRareTurn = state.turn;
    }
    emit(state, {
      kind: "choice",
      title: card.title,
      body: `${self.short} chose: ${choice.label}`,
      nationIds: [power],
      causes: cause ? [cause] : [],
      factors: [factor(choice.hint, 0, "direct")],
      visibility: "public",
      deltas: [],
    });
    return;
  }
  if (card.id.startsWith("harvest-")) {
    applyHarvestChoice(state, choiceId);
    return;
  }
  if (card.id.startsWith("ambient-")) {
    if (choiceId !== "waveoff") {
      applyDelta(state, self, "intel", 1, cause, card.title, choice.label);
    }
    state.ambientIncident = null;
    return;
  }
  notePatch4BChoice(state, power, card, choiceId);
  const packFx = packEffectsFor(choiceId, card);
  if (packFx) {
    for (const [key, value] of Object.entries(packFx)) {
      if (key === "heat") {
        state.heat = clamp((state.heat ?? 18) + value);
        continue;
      }
      const field = mapPackField(key) as keyof Nation;
      if (typeof self[field] === "number") applyDelta(state, self, field, value, cause, card.title, choice.outcome || choice.label);
    }
    emit(state, {
      kind: "choice",
      title: card.title,
      body: choice.outcome || `${self.short} chose: ${choice.label}`,
      nationIds: [power],
      causes: cause ? [cause] : [],
      factors: [factor(choice.hint, 0, "direct")],
      visibility: "public",
      deltas: [],
    });
    return;
  }
  const good = choiceId === card.choices[0].id;
  const mid = choiceId === card.choices[1]?.id;
  if (good) {
    applyDelta(state, self, "legitimacy", 4, cause, card.title, choice.label);
    applyDelta(state, self, "prosperity", 2, cause, card.title, "The first path pays a little.");
  } else if (mid) {
    applyDelta(state, self, "treasury", -4, cause, card.title, choice.label);
    applyDelta(state, self, "trade", 3, cause, card.title, "A compromise with a receipt.");
  } else {
    applyDelta(state, self, "sovereignty", 4, cause, card.title, choice.label);
    applyDelta(state, self, "unrest", 3, cause, card.title, "Independence has a mood.");
  }
  if (card.id === "currency" || card.id === "bond" || card.id === "hook-bond") {
    if (choiceId === "rates" || choiceId === "hike") applyDelta(state, self, "currency", 5, cause, "Rates answer the spiral", choice.hint);
    if (choiceId === "retaliate" || choiceId === "blame") state.hostility = clamp(state.hostility + 8);
  }
  applyLegacyCrisis(state, power, card.id, choiceId, cause);
  applyEraChoice(state, power, card.id, choiceId, cause);
  applyScenarioChoice(state, power, card.id, choiceId, cause);
  applyOpenWorldChoice(state, power, card.id, choiceId);
  if (card.source === "rare" && !state.rareFired.includes(card.id)) {
    state.rareFired.push(card.id);
    state.lastRareTurn = state.turn;
  }
  if (card.source === "hook" && !state.hooksFired.includes(card.id)) state.hooksFired.push(card.id);
  emit(state, {
    kind: "choice",
    title: card.title,
    body: `${self.short} chose: ${choice.label}`,
    nationIds: [power],
    causes: cause ? [cause] : [],
    factors: [factor(choice.hint, 0, "direct")],
    visibility: "public",
    deltas: [],
  });
}

function applyEraChoice(state: MatchState, power: PowerId, cardId: string, choiceId: string, cause: string) {
  const self = state.nations[power];
  const rivalId = state.players.find((p) => p.power !== power)?.power;
  const rival = rivalId ? state.nations[rivalId] : null;
  const bumpSelf = (field: keyof Nation, d: number, title: string) => applyDelta(state, self, field, d, cause, title, choiceId);
  const bumpRival = (field: keyof Nation, d: number, title: string) => { if (rival) applyDelta(state, rival, field, d, cause, title, choiceId); };
  const neutrals = Object.values(state.nations).filter((n) => n.kind === "neutral");

  if (state.era === "ufo1947") {
    if (choiceId === "print" || choiceId === "balloon" || choiceId === "weather") { bumpSelf("legitimacy", 6, "COVER STORY"); bumpSelf("intel", 2, "FILE CLOSED"); }
    if (choiceId === "bury" || choiceId === "move") { bumpSelf("intel", 6, "HANGAR QUIET"); bumpSelf("legitimacy", -4, "SOMEONE SAW THE TRUCK"); }
    if (choiceId === "talk" || choiceId === "invite" || choiceId === "open") { bumpSelf("unrest", 6, "THE TOWN TALKS"); state.tension = clamp(state.tension + 6); }
    if (choiceId === "scramble" || choiceId === "shoot") { bumpSelf("air", 4, "SCRAMBLE"); state.tension = clamp(state.tension + 8); }
    if (choiceId === "pay") { bumpSelf("treasury", -6, "RANCHER CHECK"); if (state.nations.roswell) state.nations.roswell.lean[power] = clamp((state.nations.roswell.lean[power] || 40) + 10); }
    if (choiceId === "study") { bumpSelf("compute", 6, "CROP CIRCLE MATH"); }
    if (choiceId === "gift") { bumpSelf("legitimacy", 3, "OFFICIAL BALLOON"); state.tension = clamp(state.tension - 4); }
    return;
  }

  if (cardId === "enigma-leak") {
    if (choiceId === "ambush") { bumpSelf("intel", 8, "ENIGMA AMBUSH"); bumpSelf("readiness", 6, "Caught them moving"); bumpRival("readiness", -5, "Cipher burned"); }
    if (choiceId === "trap") { bumpSelf("intel", 5, "BREAK HELD"); later(state, power, "readiness", 8, "DECISIVE TRAP", "The saved break finally springs."); }
    if (choiceId === "fake") { bumpSelf("intel", 3, "PLANTED STORY"); for (const n of neutrals) n.lean[power] = clamp((n.lean[power] || 40) + 8); }
  }
  if (cardId === "lend-lease") {
    if (choiceId === "escort") { bumpSelf("navy", 6, "CONVOY ESCORT"); bumpSelf("gdp", 4, "LANES HOLD"); bumpSelf("legitimacy", 3, "ALLIED MORALE"); }
    if (choiceId === "factories") { bumpSelf("army", 5, "FACTORY SURGE"); bumpSelf("air", 5, "WINGS FIRST"); bumpSelf("industry", 4, "HOME PLANTS"); }
    if (choiceId === "bases") { bumpSelf("gold", 8, "BASES FOR GOLD"); bumpSelf("legitimacy", -4, "ALLY TRUST DROPS"); }
  }
  if (cardId === "barbarossa-winter") {
    if (choiceId === "capital") { bumpSelf("army", -6, "WINTER BILL"); bumpSelf("readiness", 4, "CAPITAL DRIVE"); bumpRival("legitimacy", -4, "CAPITAL SHOCK"); state.tension = clamp(state.tension + 8); }
    if (choiceId === "dig") { bumpSelf("readiness", 8, "WINTER DIG-IN"); bumpSelf("army", 2, "LINE HOLDS"); }
    if (choiceId === "oil") { bumpSelf("oil", 8, "SOUTHERN OIL"); bumpSelf("energy", 5, "FUEL FOR ARMOR"); }
  }
  if (cardId === "carrier-gambit") {
    if (choiceId === "strike" && rival) resolveBattle(state, power, rival.id, "blockade", cause);
    if (choiceId === "tankers") { bumpRival("oil", -8, "TANKERS HIT"); bumpRival("navy", -5, "FLEET STARVED"); }
    if (choiceId === "airfields") { bumpSelf("air", 6, "ISLAND FIELDS"); bumpSelf("readiness", 4, "RING HELD"); }
  }
  if (cardId === "manhattan") {
    if (choiceId === "finish") { bumpSelf("gdp", -8, "BOMB BUDGET"); bumpSelf("gold", -6, "LAB GOLD"); bumpSelf("compute", 8, "RACE LEAD"); later(state, power, "readiness", 10, "SUPERWEAPON EDGE", "The race tilts."); }
    if (choiceId === "raidlabs") { bumpRival("compute", -6, "HEAVY WATER HIT"); bumpSelf("intel", -3, "RAID COST"); }
    if (choiceId === "peace") { state.tension = clamp(state.tension - 10); bumpSelf("legitimacy", -2, "EARLY PEACE TALK"); }
  }
  if (cardId === "camps-file") {
    if (choiceId === "expose") { bumpRival("legitimacy", -14, "THE CAMPS NAMED"); bumpSelf("intel", -4, "SOURCE RISK"); state.hostility = clamp(state.hostility + 8); }
    if (choiceId === "bury") { bumpSelf("readiness", 4, "STAFF STAYS ON THE FRONT"); bumpSelf("legitimacy", -6, "THE FILE WAITS"); }
    if (choiceId === "flip") { state.tension = clamp(state.tension - 6); bumpSelf("legitimacy", -4, "UGLY LEVERAGE"); }
  }
  if (cardId === "katyn-file") {
    if (choiceId === "expose") { bumpRival("legitimacy", -8, "KATYN NAMED"); bumpSelf("legitimacy", 3, "RECORD KEPT"); if (state.nations.ussr) state.nations.ussr.lean[power] = clamp((state.nations.ussr.lean[power] || 40) - 12); }
    if (choiceId === "bury") { bumpSelf("readiness", 3, "ALLIANCE HOLDS"); bumpSelf("intel", 2, "FILE IN THE ARCHIVE"); }
    if (choiceId === "flip") { bumpSelf("intel", 4, "FOG AS POLICY"); bumpSelf("legitimacy", -3, "NOBODY LOOKS CLEAN"); }
  }
  if (cardId === "juno-scheldt") {
    const can = state.nations.can;
    if (choiceId === "expose") { bumpSelf("readiness", 6, "JUNO COMMIT"); bumpSelf("army", 4, "1ST CANADIAN ARMY"); if (can) { applyDelta(state, can, "readiness", 8, cause, "CANADA ON THE BEACH", "Juno, then the polder."); applyDelta(state, can, "legitimacy", 5, cause, "HEAVY HITTERS", "The Scheldt is a Canadian problem with an Allied answer."); } }
    if (choiceId === "flip") { bumpSelf("navy", 6, "ATLANTIC ESCORTS"); if (can) applyDelta(state, can, "naval", 6, cause, "RCN RUN", "The convoys live."); }
    if (choiceId === "bury") { bumpSelf("army", 3, "BORROWED RESERVE"); bumpSelf("legitimacy", -2, "SOMEONE ELSE'S HEADLINE"); }
  }
  if (cardId === "delaware") {
    if (choiceId === "raid") { bumpSelf("legitimacy", 8, "DELAWARE LEGEND"); bumpSelf("army", 5, "WINTER STRIKE"); bumpSelf("readiness", 4, "MORALE SURGES"); }
    if (choiceId === "powder") { bumpSelf("food", 5, "POWDER SAVED"); bumpSelf("grain", 4, "SPRING STORES"); bumpSelf("legitimacy", -4, "CAMP GRUMBLES"); }
    if (choiceId === "depots") { bumpSelf("gold", 6, "DEPOT RAID"); bumpSelf("food", 4, "COATS AND STORES"); }
  }
  if (cardId === "franklin") {
    const france = state.nations.france;
    if (choiceId === "france" && france) { france.lean.patriots = clamp((france.lean.patriots || 40) + 16); bumpSelf("navy", 5, "FRENCH SAILS"); bumpSelf("gold", 5, "FRENCH CREDIT"); bumpSelf("debt", 4, "FOREIGN DEBT"); }
    if (choiceId === "iberia") { bumpSelf("readiness", 4, "GUNPOWDER LOANS"); if (state.nations.spain) state.nations.spain.lean.patriots = clamp((state.nations.spain.lean.patriots || 40) + 8); if (state.nations.dutch) state.nations.dutch.lean.patriots = clamp((state.nations.dutch.lean.patriots || 40) + 8); }
    if (choiceId === "alone") { bumpSelf("legitimacy", 6, "SELF RELIANT"); bumpSelf("debt", -3, "NO NEW LOANS"); }
  }
  if (cardId === "press-war") {
    if (choiceId === "broadside") { bumpSelf("legitimacy", 5, "BROADSIDES"); for (const n of neutrals) n.lean[power] = clamp((n.lean[power] || 40) + 6); state.tension = clamp(state.tension + 5); }
    if (choiceId === "amnesty") { bumpSelf("unrest", -6, "AMNESTY"); bumpSelf("gold", 4, "TAX RELIEF HOLDS"); }
    if (choiceId === "spies") { bumpSelf("intel", 7, "SPY RINGS"); bumpSelf("legitimacy", -2, "THIN TRUST"); }
  }
  if (cardId === "arnold") {
    if (choiceId === "trap") { bumpSelf("intel", 6, "FAKE PLANS"); bumpSelf("readiness", 5, "TRAP SET"); }
    if (choiceId === "purge") { bumpSelf("intel", 4, "LOYALTY PURGE"); bumpSelf("legitimacy", -5, "MORALE HIT"); }
    if (choiceId === "bribe") { bumpSelf("gold", -6, "OFFICER BRIBES"); bumpRival("intel", -4, "STAFF WOBBLES"); }
  }
  if (cardId === "yorktown") {
    if (choiceId === "trap" && rival) resolveBattle(state, power, rival.id, "blockade", cause);
    if (choiceId === "breakout") { bumpSelf("army", -5, "BREAKOUT BILL"); bumpSelf("readiness", 3, "SIEGE CRACKS"); }
    if (choiceId === "terms") { state.tension = clamp(state.tension - 12); bumpSelf("legitimacy", 3, "GENEROUS TERMS"); }
  }
}

function later(state: MatchState, nationId: string, field: keyof Nation, delta: number, title: string, body: string) {
  state.delayed.push({ turn: state.turn + 2, eventId: "scenario", apply: "delta", nationId, field, delta, title, body });
}

function applyScenarioChoice(state: MatchState, power: PowerId, cardId: string, choiceId: string, cause: string) {
  const def = scenarioById(cardId);
  if (!def) return;
  const self = state.nations[power];
  const rivalId = state.players.find((p) => p.power !== power)?.power;
  const rival = rivalId ? state.nations[rivalId] : null;
  const bumpSelf = (field: keyof Nation, d: number, title: string) => applyDelta(state, self, field, d, cause, title, choiceId);
  const bumpRival = (field: keyof Nation, d: number, title: string) => { if (rival) applyDelta(state, rival, field, d, cause, title, choiceId); };
  const neutrals = Object.values(state.nations).filter((n) => n.kind === "neutral");
  const luck = nextRng(state);

  if (cardId === "meat-panic") {
    if (choiceId === "imports") { bumpSelf("meat", 8, "Emergency meat"); bumpSelf("currency", -6, "Reserve drain"); bumpRival("meat", -3, "Shared herds"); }
    if (choiceId === "recover") { bumpSelf("treasury", -7, "Herd recovery"); later(state, power, "meat", 8, "HERDS RETURN", "The expensive recovery starts paying."); }
    if (choiceId === "alts") { bumpSelf("food", 5, "Alt protein"); bumpSelf("unrest", 4, "Consumer backlash"); later(state, power, "grain", 3, "NEW FOOD TECH", "Labs feed the gap."); }
    if (self.meat < 30) later(state, power, "grain", -5, "MEAT SHOCK HITS GRAIN", "Bakeries feel the protein panic.");
  }
  if (cardId === "oil-mirage") {
    if (choiceId === "invest") {
      bumpSelf("treasury", -8, "Oil bet");
      if (luck > 0.45) { bumpSelf("oil", 10, "Real barrels"); if (power === "prc") bumpSelf("industry", 4, "Factory fuel"); if (power === "usa") bumpSelf("prosperity", 3, "Cheaper fill-ups"); if (power === "eu") bumpSelf("energy", 4, "Coalition heat"); if (power === "rus") bumpSelf("currency", -3, "Export squeeze"); }
      else { bumpSelf("currency", -5, "Lake, not oil"); bumpSelf("legitimacy", -3, "Who approved the map"); }
    }
    if (choiceId === "verify") { bumpSelf("intel", 4, "Survey check"); bumpRival("oil", 3, "Rival grabbed a lease"); }
    if (choiceId === "alts") { bumpSelf("energy", 5, "Alt power"); bumpSelf("treasury", -5, "Slow independence"); later(state, power, "importDep", -4, "LESS IMPORTED FUEL", "The long bet starts working."); }
  }
  if (cardId === "traffic-jam") {
    if (choiceId === "routes") { bumpSelf("trade", 7, "Emergency routes"); bumpSelf("treasury", -5, "Freight bill"); }
    if (choiceId === "access") { bumpSelf("trade", 5, "Corridor deal"); bumpSelf("sovereignty", -3, "Concessions"); bumpSelf("legitimacy", 2, "Talks worked"); }
    if (choiceId === "domestic") { bumpSelf("importDep", -4, "Home supply"); bumpSelf("trade", -3, "Shelves wait"); later(state, power, "industry", 5, "DOMESTIC LINES", "Replacement industry arrives late."); }
    if (self.trade < 35) { bumpSelf("meds", -4, "Clinic cargo stuck"); bumpSelf("grain", -4, "Grain stuck"); }
    for (const n of neutrals) n.lean[power] = clamp((n.lean[power] || 40) + (choiceId === "access" ? 3 : 1));
  }
  if (cardId === "billion-cure") {
    if (choiceId === "buy") { bumpSelf("cures", 8, "Bought rights"); bumpSelf("treasury", -9, "Patent bill"); bumpRival("cures", -3, "Locked out"); }
    if (choiceId === "share") { bumpSelf("cures", 5, "Shared plant"); bumpSelf("legitimacy", 4, "Broad access"); bumpRival("cures", 3, "Shared science"); }
    if (choiceId === "compete") { bumpSelf("compute", 4, "Rival lab"); later(state, power, "cures", luck > 0.4 ? 7 : -2, "COMPETING CURE", luck > 0.4 ? "The backup lab delivers." : "The backup lab stalls."); }
    if (choiceId !== "share" && luck < 0.35) later(state, power, "meds", -4, "PATENT DELAY", "Lawyers hold the doses.");
  }
  if (cardId === "moon-business") {
    if (choiceId === "finance") { bumpSelf("treasury", -8, "Lunar bet"); bumpSelf("space", 4, "Moon shot"); later(state, power, "rareEarths", luck > 0.5 ? 8 : -3, "LUNAR ORE", luck > 0.5 ? "The first shipment lands." : "The moon company folds."); }
    if (choiceId === "treaty") { bumpSelf("rareEarths", 4, "Shared rocks"); bumpSelf("legitimacy", 3, "Space treaty"); bumpRival("rareEarths", 2, "Treaty share"); }
    if (choiceId === "earth") { bumpSelf("rareEarths", 6, "Earth mines"); bumpSelf("energy", -2, "Mine power"); }
  }
  if (cardId === "debt-forgiveness") {
    if (choiceId === "embrace") { bumpSelf("debt", -10, "Breathing room"); bumpSelf("currency", -4, "Credibility risk"); later(state, power, state.underCurrent === 0 ? "industry" : "debt", state.underCurrent === 0 ? 6 : 8, "DEBT AFTERMATH", state.underCurrent === 0 ? "Productive room appears." : "The vanished paper returns as a new bill."); }
    if (choiceId === "audit") { bumpSelf("intel", 5, "Audit"); bumpSelf("currency", -3, "Market wait"); later(state, power, "financeShare", 3, "AUDIT LANDS", "The books get a second look."); }
    if (choiceId === "contracts") { bumpSelf("financeShare", 4, "Contracts held"); bumpSelf("debt", 3, "Old burden"); bumpSelf("legitimacy", -2, "No relief"); }
  }
  if (cardId === "world-authority") {
    if (choiceId === "join") { bumpSelf("trade", 5, "Authority access"); bumpSelf("sovereignty", -6, "Shared rule"); if (power === "eu") bumpSelf("cohesion", -3, "Members split"); bumpRival("legitimacy", 2, "Counter-club"); }
    if (choiceId === "reject") { bumpSelf("sovereignty", 6, "Kept the flag"); bumpSelf("trade", -4, "Outside the club"); }
    if (choiceId === "limited") { bumpSelf("legitimacy", 3, "Limited treaty"); bumpSelf("trade", 2, "Slow coordination"); }
  }
  if (cardId === "ai-control") {
    if (choiceId === "oversee") { bumpSelf("ai", -3, "Compliance drag"); bumpSelf("legitimacy", 4, "Safeguards"); bumpSelf("compute", -2, "Lab paperwork"); }
    if (choiceId === "open") { bumpSelf("ai", 6, "Open race"); bumpSelf("unrest", 4, "Public worry"); bumpRival("ai", 2, "Rival copies the pace"); }
    if (choiceId === "verify") { bumpSelf("intel", 4, "Shared tests"); later(state, power, "ai", 3, "STANDARDS LAND", "Verification finally ships."); }
  }
  if (cardId === "alliance-ultimatum") {
    if (choiceId === "rearm") { bumpSelf("readiness", 6, "Allied rearm"); bumpSelf("militarySpend", 6, "Defense bill"); state.tension = clamp(state.tension + 6); }
    if (choiceId === "guarantee") { bumpSelf("treasury", -6, "Guarantee cost"); bumpSelf("legitimacy", 3, "Alliance holds"); if (power === "usa") bumpSelf("debt", 3, "Burden stays"); }
    if (choiceId === "renego") { bumpSelf("sovereignty", 3, "Flexible deal"); bumpSelf("readiness", -3, "Fuzzy deterrence"); bumpRival("readiness", 2, "Rival courts the unhappy"); }
  }
  if (cardId === "economic-divorce") {
    if (choiceId === "rebuild") { bumpSelf("industry", 5, "Home industry"); bumpSelf("prosperity", -4, "Transition pain"); bumpSelf("importDep", -5, "Less dependence"); later(state, power, "chips", 4, "HOME FABS", "Replacement plants start."); }
    if (choiceId === "trade") { bumpSelf("trade", 6, "Open lanes"); bumpSelf("importDep", 3, "Still dependent"); bumpRival("trade", 2, "Rival uses the lanes"); }
    if (choiceId === "partners") { bumpSelf("trade", 3, "Trusted partners"); for (const n of neutrals) n.lean[power] = clamp((n.lean[power] || 40) + 4); bumpSelf("treasury", -3, "Diplomacy bill"); }
    if (power === "prc") bumpSelf("industry", choiceId === "rebuild" ? 2 : -2, "Export machine");
    if (power === "rus") bumpSelf("energy", choiceId === "partners" ? 2 : -2, "Resource buyer");
  }

  const good = choiceId === def.choices[0].id || luck > 0.55;
  state.headlines = [good ? def.headlines[1] : def.headlines[0], def.title, good ? def.best : def.disaster].slice(0, 3);
}

function queueSelfBuild(state: MatchState, self: Nation, type: string, cause: string) {
  const jobs = buildupJobs(type, state.era, state.turn);
  if (!jobs) return;
  enqueueBuild(self, jobs);
  emit(state, {
    kind: "build",
    title: `${self.short}: BUILD QUEUE`,
    body: `${jobs.map((j) => j.label).join(" · ")} arrive in ${jobs[0].readyTurn - state.turn} turn${jobs[0].readyTurn - state.turn === 1 ? "" : "s"}.`,
    nationIds: [self.id],
    causes: cause ? [cause] : [],
    factors: [],
    visibility: "public",
    deltas: [],
  });
}

function applyWarAbility(state: MatchState, power: PowerId, targetId: NationId, type: Order["type"], cause: string, stance?: BattleStance, boost?: number, commit?: CommitSize) {
  const self = state.nations[power];
  const target = state.nations[targetId] || self;
  const titleFor = (t: string) => `${self.short}: ${t}`;
  if (type === "reserves") {
    applyDelta(state, self, "reserves", -80, cause, titleFor("CALL-UP"), "The bench empties.");
    applyDelta(state, self, "readiness", 8, cause, titleFor("MOBILIZE RESERVES"), "More ready units.");
    applyDelta(state, self, "industry", -3, cause, titleFor("EMPTY SHIFTS"), "Factories lose hands.");
    applyDelta(state, self, "treasury", -4, cause, titleFor("CALL-UP BILL"), "Peace gets expensive.");
    state.tension = clamp(state.tension + 5);
  } else if (type === "defend") {
    applyDelta(state, self, "readiness", 5, cause, titleFor("DEFENSIVE POSTURE"), "The line thickens.");
    applyDelta(state, self, "army", -2, cause, titleFor("LESS FLEX"), "Offense waits.");
  } else if (type === "navpatrol") {
    applyDelta(state, self, "navy", 4, cause, titleFor("NAVAL PATROL"), "Hulls watch the lanes.");
    applyDelta(state, self, "trade", 3, cause, titleFor("SEA SECURITY"), "Cargo breathes.");
    applyDelta(state, self, "oil", -3, cause, titleFor("PATROL FUEL"), "The sea drinks diesel.");
    applyDelta(state, self, "treasury", -3, cause, titleFor("PATROL COST"), "Presence has a bill.");
  } else if (type === "airpatrol") {
    applyDelta(state, self, "air", 4, cause, titleFor("AIR PATROL"), "The sky stays busy.");
    applyDelta(state, self, "oil", -3, cause, titleFor("SORTIE FUEL"), "Jets are thirsty.");
    applyDelta(state, self, "treasury", -3, cause, titleFor("AIR COST"), "Hours add up.");
  } else if (type === "airlift") {
    applyDelta(state, self, "food", 4, cause, titleFor("STRATEGIC AIRLIFT"), "Crates beat speeches.");
    applyDelta(state, self, "readiness", 3, cause, titleFor("AIR BRIDGE"), "A brigade arrives tired.");
    applyDelta(state, self, "oil", -3, cause, titleFor("AIRLIFT FUEL"), "Transport capacity burns.");
  } else if (type === "fleet") {
    applyDelta(state, self, "navy", 6, cause, titleFor("FLEET DEPLOYMENT"), "A task force leaves harbor.");
    applyDelta(state, self, "naval", 4, cause, titleFor("SEA PRESENCE"), "The map notices.");
    applyDelta(state, target, "trade", -3, cause, `${target.short} WATCHED LANES`, "Their insurers twitch.");
    applyDelta(state, self, "treasury", -4, cause, titleFor("FLEET COST"), "Hulls elsewhere go quiet.");
  } else if (type === "borders") {
    applyDelta(state, self, "army", 4, cause, titleFor("REINFORCE BORDERS"), "The frontier grows teeth.");
    applyDelta(state, self, "readiness", 3, cause, titleFor("BORDER WATCH"), "Local defense thickens.");
    state.tension = clamp(state.tension + 4);
  } else if (type === "procure") {
    applyDelta(state, self, "army", 3, cause, titleFor("EMERGENCY GEAR"), "Warehouses empty into units.");
    applyDelta(state, self, "readiness", 4, cause, titleFor("PROCUREMENT"), "Equipment arrives faster.");
    applyDelta(state, self, "debt", 5, cause, titleFor("PROCUREMENT DEBT"), "Tomorrow pays.");
  } else if (type === "warprod") {
    applyDelta(state, self, "army", 4, cause, titleFor("INDUSTRIAL MOBILIZATION"), "The line learns a new part.");
    applyDelta(state, self, "industry", 4, cause, titleFor("HOT FACTORIES"), "Night shifts.");
    applyDelta(state, self, "prosperity", -4, cause, titleFor("CIVILIAN SQUEEZE"), "Shops wait on steel.");
  } else if (type === "exercises") {
    applyDelta(state, self, "readiness", 6, cause, titleFor("MILITARY EXERCISES"), "The drill is loud on purpose.");
    applyDelta(state, self, "treasury", -3, cause, titleFor("EXERCISE COST"), "Fuel and overtime.");
    state.hostility = clamp(state.hostility + 4);
    state.tension = clamp(state.tension + 3);
  } else if (type === "peacekeep") {
    applyDelta(state, self, "readiness", -3, cause, titleFor("PEACEKEEPING"), "Troops stay committed.");
    applyDelta(state, target, "unrest", -5, cause, `${target.short} COOLS`, "A hotspot gets quieter.");
    applyDelta(state, self, "legitimacy", 3, cause, titleFor("BLUE HELMETS"), "The cameras like restraint.");
    state.tension = clamp(state.tension - 4);
  } else if (type === "humaid") {
    applyDelta(state, self, "food", -3, cause, titleFor("HUMANITARIAN STORES"), "The crates leave home.");
    applyDelta(state, target, "food", 6, cause, `${target.short} RELIEF`, "Civilians eat.");
    applyDelta(state, self, "gold", -3, cause, titleFor("RELIEF BILL"), "Mercy has a receipt.");
    applyDelta(state, self, "legitimacy", 3, cause, titleFor("RELIEF"), "The public sees the trucks.");
  } else if (type === "satrecon") {
    applyDelta(state, self, "intel", 5, cause, titleFor("SATELLITE RECON"), "The picture sharpens.");
    applyDelta(state, self, "space", 2, cause, titleFor("ORBIT TASKING"), "A bird changes job.");
    applyDelta(state, self, "treasury", -3, cause, titleFor("SPACE UPKEEP"), "Eyes upstairs are not free.");
  } else if (type === "cyberdef") {
    applyDelta(state, self, "compute", 3, cause, titleFor("CYBER DEFENSE"), "Grids harden.");
    applyDelta(state, self, "energy", 2, cause, titleFor("HARDENED GRID"), "The switch stays local.");
    applyDelta(state, self, "ai", -2, cause, titleFor("DIVERTED LABS"), "Tech spend leaves the frontier.");
  } else if (type === "missiledef") {
    applyDelta(state, self, "readiness", 4, cause, titleFor("MISSILE DEFENSE"), "Deterrence looks thicker.");
    applyDelta(state, self, "treasury", -6, cause, titleFor("SHIELD BILL"), "The interceptors are expensive.");
    applyDelta(state, self, "debt", 3, cause, titleFor("SHIELD DEBT"), "The shield is financed.");
  } else if (type === "navmod") {
    applyDelta(state, self, "treasury", -5, cause, titleFor("NAVAL YARD"), "Keels cost money.");
    later(state, power, "navy", 7, "NEW HULLS", "The modernization finally floats.");
  } else if (type === "airmod") {
    applyDelta(state, self, "treasury", -5, cause, titleFor("AIR YARD"), "Airframes cost money.");
    later(state, power, "air", 7, "NEW WINGS", "The modernization finally flies.");
  } else if (type === "spaceexp") {
    applyDelta(state, self, "space", 6, cause, titleFor("SPACE FORCE EXPANSION"), "More birds, more bills.");
    applyDelta(state, self, "treasury", -5, cause, titleFor("ORBIT UPKEEP"), "Satellites are a subscription.");
    applyDelta(state, self, "intel", 2, cause, titleFor("WIDER WATCH"), "The map gets louder.");
  } else if (type === "ceasefire") {
    state.tension = clamp(state.tension - 8);
    state.hostility = clamp(state.hostility - 5);
    applyDelta(state, self, "legitimacy", 2, cause, titleFor("CEASEFIRE"), "The shooting pauses.");
    applyDelta(state, self, "sovereignty", -2, cause, titleFor("CONCESSION"), "Someone had to give.");
  } else if (type === "amphibious") {
    applyDelta(state, self, "navy", -3, cause, titleFor("LANDING FLEET"), "The beach takes a toll.");
    applyDelta(state, self, "oil", -4, cause, titleFor("LANDING FUEL"), "The boats drink diesel.");
    resolveBattle(state, power, target.id, "clash", cause, stance, boost, commit, "amphibious");
  } else if (type === "drones") {
    if (target.id === self.id) {
      queueSelfBuild(state, self, "drones", cause);
      applyDelta(state, self, "chips", -3, cause, titleFor("DRONE BILL"), "The swarm ate silicon.");
      return;
    }
    applyDelta(state, target, "army", -4, cause, `${target.short} DRONE PRESSURE`, "The cheap sky is crowded.");
    applyDelta(state, self, "chips", -3, cause, titleFor("DRONE BILL"), "The swarm ate silicon.");
    resolveBattle(state, power, target.id, "airstrike", cause, stance, boost, commit, "drones");
  } else if (type === "cyberwar") {
    applyDelta(state, target, "energy", -6, cause, `${target.short} GRID BLACKOUT`, "The lights take a vote.");
    applyDelta(state, target, "gdp", -4, cause, `${target.short} GDP DIP`, "Factories blink.");
    applyDelta(state, self, "chips", -3, cause, titleFor("ZERO DAY"), "The exploit is spent.");
    resolveBattle(state, power, target.id, "airstrike", cause, stance, boost, commit, "cyberwar");
  } else if (type === "sof") {
    unlockDossierFromCovert(state, power);
    applyDelta(state, self, "intel", -2, cause, titleFor("MOLE"), "Quiet teams are not free.");
    applyDelta(state, target, "intel", -4, cause, `${target.short} BLIND SPOT`, "Someone in the building is listening.");
    if (!target.hidden.includes("INFILTRATED")) target.hidden.push("INFILTRATED");
    resolveBattle(state, power, target.id, "clash", cause, stance, boost, commit, "sof");
  } else if (type === "artillery") {
    applyDelta(state, target, "unrest", 6, cause, `${target.short} PROXY UNREST`, "The streets get a new sponsor.");
    applyDelta(state, self, "gold", -3, cause, titleFor("PROXY BILL"), "Deniability has a receipt.");
    if (!target.hidden.includes("INSURGENT")) target.hidden.push("INSURGENT");
    resolveBattle(state, power, target.id, "clash", cause, stance, boost, commit, "artillery");
  }
}

function resolveBattle(state: MatchState, attacker: PowerId, defenderId: NationId, kind: BattleReport["kind"], cause: string, stance: BattleStance = "standard", boost = 1, commit?: CommitSize | string, orderType = "strike") {
  const a = state.nations[attacker];
  const d = state.nations[defenderId] || state.nations[state.players.find((p) => p.power !== attacker)?.power || defenderId];
  const size = normalizeUnitCommit(commit, stance);
  const forecast = forecastBattle(a, d, kind, size === "allin" ? "allout" : "standard", size);
  const clashBoost = clampClashBoost(state.era, boost);
  const aHp = clamp(forecast.attackerHp * clashBoost);
  const dHp = forecast.defenderHp;
  const swing = (nextRng(state) - 0.45) * 16;
  const push = forecast.stance === "allout" ? 8 : 0;
  const aEnd = clamp(aHp - 6 - Math.max(0, dHp - aHp) * 0.2 + swing + push);
  const dEnd = clamp(dHp - 8 - Math.max(0, aHp + push - dHp) * 0.25 - swing);
  a.readiness = aEnd;
  d.readiness = dEnd;
  const atkTroops = a.troops;
  const defTroops = d.troops;
  const unitField = orderUnitField(orderType, kind) as UnitField;
  const atkUnit = Number(a[unitField] || 0);
  const defUnit = Number(d[unitField] || 0);
  const atkLoss = Math.round(forecast.attackerTroopsLost / clashBoost);
  const defLoss = Math.round(forecast.defenderTroopsLost * clashBoost);
  applyDelta(state, a, "troops", -atkLoss, cause, `${a.short} TROOPS SPENT`, "The order costs bodies, not just readiness.");
  applyDelta(state, d, "troops", -defLoss, cause, `${d.short} TROOPS HIT`, "The line pays for the clash.");
  applyDelta(state, a, unitField, -forecast.attackerUnitLost, cause, `${a.short} ${unitLabel(state.era, unitField)} SPENT`, "The committed kits do not come home clean.");
  applyDelta(state, d, unitField, -forecast.defenderUnitLost, cause, `${d.short} ${unitLabel(state.era, unitField)} HIT`, "The line pays in real units.");
  state.tension = clamp(state.tension + 12);
  state.hostility = clamp(state.hostility + 10);
  const friendly = a.allies.includes(d.id) || d.allies.includes(a.id);
  if (friendly) {
    a.allies = a.allies.filter((id) => id !== d.id);
    d.allies = d.allies.filter((id) => id !== a.id);
    applyDelta(state, a, "legitimacy", -10, cause, `${a.short} BETRAYS AN ALLY`, "The treaty is ash. Capitals start counting knives.");
    applyDelta(state, d, "unrest", 8, cause, `${d.short} ALLIANCE SHOCK`, "Yesterday's friend is on the wire.");
    state.heat = clamp((state.heat ?? 18) + 24);
    state.hostility = clamp(state.hostility + 14);
  }
  const verdict = aEnd >= dEnd ? `${a.short} holds the field` : `${d.short} holds the field`;
  const callout = friendly
    ? "FRIENDLY FIRE"
    : kind === "blockade" ? "SEA LANES CHOKE" : kind === "airstrike" ? "SKY GOES LOUD" : "LINES COLLIDE";
  state.battle = {
    attacker,
    defender: d.id,
    kind,
    attackerHp: aHp,
    defenderHp: dHp,
    attackerEnd: aEnd,
    defenderEnd: dEnd,
    verdict,
    callout,
    skin: eraPack(state.era).battleSkin,
    attackerTroopsLost: atkLoss,
    defenderTroopsLost: defLoss,
    attackerTroops: atkTroops,
    defenderTroops: defTroops,
    attackerUnit: atkUnit,
    defenderUnit: defUnit,
    attackerUnitEnd: Number(a[unitField] || 0),
    defenderUnitEnd: Number(d[unitField] || 0),
    unitField: unitField === "troops" ? "army" : unitField,
    odds: forecast.odds,
    stance: forecast.stance,
    commit: size,
    attackerCommit: forecast.attackerCommit,
    defenderCommit: forecast.defenderCommit,
    unitLabel: unitLabel(state.era, unitField),
    boost: clashBoost,
  };
  emit(state, {
    kind: "battle",
    title: callout,
    body: verdict,
    nationIds: [attacker, d.id],
    causes: cause ? [cause] : [],
    factors: [factor("readiness clash", aEnd - aHp, "direct")],
    visibility: "public",
    deltas: [delta(attacker, "readiness", aHp, aEnd), delta(d.id, "readiness", dHp, dEnd)],
  });
}

function economyTick(state: MatchState) {
  const watched = new Set(state.players.map((p) => p.power));
  for (const n of Object.values(state.nations)) {
    const loud = n.kind === "power" || watched.has(n.id);
    const tick = (field: keyof Nation, d: number, title: string, body: string) => {
      if (loud) applyDelta(state, n, field, d, "", title, body);
      else bump(n, field, d);
    };
    const tradeDrag = n.sanctions.length * 2 + Object.values(n.tariffs).reduce<number>((sum, value) => sum + (value || 0), 0) * 0.02;
    const energyNeed = n.compute * 0.08 + n.industry * 0.05 + n.ai * 0.04;
    if (n.oil < 35 || n.energy < energyNeed) tick("industry", -3, `${n.short} OIL/GRID BROWNOUT`, "Industry waits on fuel and the grid.");
    if (n.rareEarths < 30) tick("chips", -3, `${n.short} EARTHS SHORT`, "Fabs stall without magnets and metals.");
    if (n.chips < 30) tick("ai", -2, `${n.short} CHIP DROUGHT`, "The model waits on silicon.");
    if (n.grain < 35 || n.meat < 35) tick("unrest", 2, `${n.short} EMPTY PLATE`, "Kitchens vote before parliaments.");
    if (n.meds < 30 || n.vaccines < 30) tick("legitimacy", -2, `${n.short} CLINIC PANIC`, "Medicine is a legitimacy technology.");
    tick("gdp", n.industry * 0.02 + n.trade * 0.01 - n.inflation * 0.02, `${n.short} GDP`, "The number the cameras love.");
    tick("inflation", (n.debt > 70 ? 1.5 : 0) + tradeDrag * 0.2 - 0.4, `${n.short} prices`, "Background inflation drift.");
    tick("currency", n.inflation > 40 ? -2 : 0.4, `${n.short} currency`, "Confidence follows prices.");
    tick("prosperity", n.industry * 0.02 + n.food * 0.01 + n.grain * 0.01 - n.inflation * 0.03, `${n.short} prosperity`, "Kitchens keep score.");
    tick("legitimacy", n.prosperity > 55 ? 0.6 : -0.8, `${n.short} mood`, "The public reads the shelves.");
    tick("unrest", n.legitimacy < 40 ? 1.5 : -0.4, `${n.short} unrest`, "Patience is a resource.");
    if (n.kind === "neutral") {
      const powers = state.players.map((pl) => ({ p: pl.power, v: n.lean[pl.power] || 40 }));
      for (const pid of Object.keys(n.lean).sort()) {
        if (!powers.some((x) => x.p === pid)) powers.push({ p: pid, v: n.lean[pid] || 40 });
      }
      powers.sort((a, b) => b.v - a.v || a.p.localeCompare(b.p));
      if (powers.length > 1 && powers[0].v - powers[1].v < 6 && nextRng(state) > 0.7) {
        n.lean[powers[1].p] = clamp((n.lean[powers[1].p] || 40) + 3);
        if (loud) {
          emit(state, {
            kind: "neutral",
            title: `${n.short} bargains`,
            body: `${n.name} plays both rooms.`,
            nationIds: [n.id],
            causes: [],
            factors: [factor("neutral agency", 3, "uncertain")],
            visibility: "public",
            deltas: [],
          });
        }
      }
    }
  }
  state.globalTrade = clamp(state.globalTrade + (state.tension > 60 ? -2 : 1) - state.hostility * 0.02);
}

function applyDelayed(state: MatchState) {
  const due = state.delayed.filter((d) => d.turn <= state.turn);
  state.delayed = state.delayed.filter((d) => d.turn > state.turn);
  for (const fx of due) {
    if (fx.apply === "grudge") {
      fireGrudge(state, fx);
      continue;
    }
    if (fx.apply === "regime") {
      tickRegime(state, fx);
      continue;
    }
    if (fx.apply === "wildcard") {
      tickWildcard(state, fx);
      continue;
    }
    const n = state.nations[fx.nationId];
    if (!n) continue;
    applyDelta(state, n, fx.field as keyof Nation, fx.delta, fx.eventId, fx.title, fx.body);
  }
}

function maybeRareOrHook(state: MatchState, power: PowerId): CrisisCard | null {
  if (state.era === "ww2" || state.era === "revwar" || state.era === "ufo1947") {
    const deck = eraPack(state.era).crises;
    if (deck.length) return pickCrisis(state, state.turn + 1, true);
    return null;
  }
  const open = state.era === "openworld" || state.shark;
  if (state.turn - state.lastRareTurn >= (open || state.shark ? 1 : 3)) {
    for (const rare of RARE_EVENTS) {
      if (state.rareFired.includes(rare.id)) continue;
      const modernPower = power === "usa" || power === "prc" || power === "eu" || power === "rus";
      const eligible = modernPower ? rare.eligible(state, power as any) : false;
      const chance = wildChance(state, open ? (eligible ? 0.22 : 0.06) : rareChance(rare.rarity) * (state.mode === "campaign" ? 3 : 1.5));
      const roll = nextRng(state);
      if (!rareUnlocked(state)) continue;
      if (!open && !eligible) continue;
      if (roll <= chance) return toCrisis(rare);
    }
    for (const scenario of SCENARIOS) {
      if (state.rareFired.includes(scenario.id)) continue;
      const fits = scenario.eligible(state, power);
      const roll = nextRng(state);
      if (!fits) continue;
      if (!rareUnlocked(state) && !open) continue;
      if (roll < wildChance(state, open ? 0.28 : 0.16)) return toScenarioCrisis(scenario);
    }
  }
  for (const hook of MP_HOOKS) {
    if (state.hooksFired.includes(hook.id)) continue;
    const modernReady = ["usa", "prc", "eu", "rus"].every((id) => state.nations[id]);
    if (!modernReady) continue;
    const fits = hook.when(state);
    const roll = nextRng(state);
    if (!fits && !open) continue;
    if (!rareUnlocked(state) && !fits) continue;
    if (roll < wildChance(state, open ? (fits ? 0.28 : 0.08) : 0.18)) return hookToCrisis(hook);
  }
  return null;
}

function checkWinner(state: MatchState) {
  tickPatch4DOverstay(state);
  if (state.winner) {
    state.phase = "over";
    return;
  }
  if (climateFinalePending(state)) return;
  const collapse = Object.values(state.nations).some((n) => {
    if (n.kind !== "power") return false;
    if (n.legitimacy <= 12 || n.prosperity <= 12) return true;
    if (state.tension < 100) return false;
    const warEra = state.era === "ww2" || state.era === "coldwar";
    return n.unrest >= (warEra ? 94 : 50);
  });
  const onlineKeepsPlaying = state.mode === "mp" && !!state.patch4d?.story && state.patch4d.story.stage !== "idle" && state.patch4d.story.stage !== "resolved";
  if (state.turn < state.maxTurns && (!collapse || onlineKeepsPlaying)) {
    return;
  }
  if (state.era === "ufo1947") {
    const usa = state.nations.usa;
    const ufo = state.nations.saucers;
    const you = state.players[0].power;
    let kind = "influence";
    let text = "THE DESERT KEEPS ITS SECRET. THE BALLOON KEEPS ITS WINDOWS.";
    if (state.tension < 32 && (usa?.legitimacy || 0) > 50) {
      kind = "peace";
      text = "COSMIC PEACE TREATY. HUMANITY UNITES OVERNIGHT — PURELY BECAUSE THE ALIENS ASKED FOR A SUMMIT.";
    } else if ((ufo?.readiness || 0) > 78 && state.tension > 55) {
      kind = "military";
      text = "SAUCER DOMINATION. THE VISITORS ANNEX THE PLANET AND MAKE EARTH A TOURIST REST STOP.";
    } else if ((state.nations[you]?.compute || 0) > 62 && (state.nations[you]?.space || 0) > 50) {
      kind = "economic";
      text = "GALACTIC TRADE HEGEMONY. EARTH TRADES COFFEE AND GOLD FOR FASTER-THAN-LIGHT DRIVES.";
    } else if ((usa?.intel || 0) > 62 && (usa?.legitimacy || 0) > 55) {
      kind = "influence";
      text = "TOTAL COVER-UP VICTORY. THE PLANET BELIEVES NOTHING HAPPENED. THE HANGAR DISAGREES.";
    }
    state.winner = { power: you, kind, text };
    state.phase = "over";
    return;
  }
  const scores = state.players.map((p) => {
    const n = state.nations[p.power];
    const peace = state.tension < 35 ? 12 : 0;
    const seatTwo = state.players[1] && p.id === state.players[1].id ? 1.5 : 0;
    const score = n.prosperity + n.legitimacy + n.industry * 0.4 + n.currency * 0.3 + peace - n.unrest * 0.3 + seatTwo;
    return { p, score, n };
  });
  scores.sort((a, b) => b.score - a.score || a.p.power.localeCompare(b.p.power));
  const top = scores[0];
  const military = top.n.readiness + state.tension * 0.26;
  const economic = top.n.currency * 0.82 + top.n.industry * 0.22;
  const influence = top.n.legitimacy * 0.84 + top.n.cohesion * 0.22;
  const kind =
    state.tension < 30
      ? "peace"
      : military >= economic && military >= influence && state.tension > 42
        ? "military"
        : economic >= influence
          ? "economic"
          : "influence";
  state.winner = {
    power: top.p.power,
    kind,
    text:
      kind === "peace"
        ? "A tense peace holds. Nobody gets a parade they can afford."
        : `${top.n.short} finishes ahead on ${kind} terms.`,
  };
  state.phase = "over";
}

export function submitOrders(state: MatchState, playerId: string, orders: Order[]): { ok: boolean; error?: string } {
  if (state.phase === "over") return { ok: false, error: "Match over" };
  if (!state.players.some((p) => p.id === playerId)) return { ok: false, error: "Unknown player" };
  if (state.submitted[playerId]) return { ok: false, error: "Already submitted" };
  const play = orders.filter((o) => !["wildcard", "regime", "arb", "counter", "dossier"].includes(o.type));
  const extras = orders.filter((o) => ["wildcard", "regime", "arb", "counter", "dossier"].includes(o.type));
  if (play.length > 3) return { ok: false, error: "Need 0-3 orders" };
  if (extras.filter((o) => o.type === "regime").length && (state.era === "ww2" || state.era === "revwar" || state.era === "ufo1947")) {
    return { ok: false, error: "Historical governments stay locked." };
  }
  noteClimateClock(state, playerId);
  state.pending[playerId] = orders;
  state.submitted[playerId] = true;

  const ai = state.players.find((p) => p.isAi);
  if (ai && !state.submitted[ai.id]) {
    const aiOrders = chooseAiOrders(state, ai.power, state.difficulty || "medium");
    state.pending[ai.id] = aiOrders;
    state.submitted[ai.id] = true;
  }

  const allIn = state.players.every((p) => state.submitted[p.id]);
  if (allIn) resolveTurn(state);
  return { ok: true };
}

export function resolveTurn(state: MatchState) {
  const heatBefore = state.heat ?? 18;
  state.battle = null;
  for (const n of Object.values(state.nations)) n.unitSnap = snapshotUnits(n);
  tickBuildQueues(state.nations, state.turn, (n, field, delta, label) => {
    applyDelta(state, n, field, delta, "", `${n.short} ${label} ARRIVE`, "The yard delivers what last turn paid for.");
  });
  const cause = state.log[state.log.length - 1]?.id || "";
  const seats = state.players.map((p) => ({
    power: p.power,
    orders: [...(state.pending[p.id] || [])].map((o) => ({
      ...o,
      label: o.label || (o.type === "choice" ? crisisForSeat(state, p.power)?.choices.find((c) => c.id === o.choiceId)?.label : undefined) || o.type.toUpperCase(),
    })),
  }));
  state.lastOrders = seats;
  const acting = state.turn % 2 === 1 ? state.players : [...state.players].reverse();
  for (const p of acting) {
    const orders = state.pending[p.id] || [];
    for (const o of orders) applyOrder(state, p.power, o, cause);
  }
  applyMirrorBonus(state);
  for (const seat of seats) {
    noteBullyOrders(state, seat.power, seat.orders);
    maybeDefuseFromOrders(state, seat.power, seat.orders);
  }
  applyDelayed(state);
  economyTick(state);
  applyInertia(state, seats);
  applyBalanceFriction(state);
  applyShark(state, seats);
  applyDomesticPushback(state, seats);
  tickMarkets(state);

  const liveAlert = state.market?.alert && (state.market.alertTurn == null || state.market.alertTurn === state.turn)
    ? state.market.alert.headline
    : "";
  const contagionHeads = [
    liveAlert,
    ...state.headlines.filter((h) => liveAlert && /PULSE LIGHTS UP|CONTAINED|BURNED OUT/i.test(h)),
  ].filter((h): h is string => !!h);
  const scenarioHeads = state.headlines.filter((h) => SCENARIOS.some((s) => s.headlines.includes(h) || s.title === h || s.best === h || s.disaster === h));
  state.headlines = [...contagionHeads, ...scenarioHeads, ...buildHeadlines(state, seats)].filter((h, i, arr) => arr.indexOf(h) === i).slice(0, 3);
  if (state.sharkJustOn) {
    state.headlines = [SHARK_BANNER, ...state.headlines.filter((h) => h !== SHARK_BANNER)].slice(0, 3);
  }
  if (liveAlert) {
    state.headlines = [liveAlert, ...state.headlines.filter((h) => h !== liveAlert)].slice(0, 3);
  }
  maybeUndercurrent(state);
  maybeSpinOpenWorld(state);
  const sunriseNotes = takeSunriseTicker(state);
  if (sunriseNotes.length) state.headlines = [...sunriseNotes, ...state.headlines].slice(0, 3);
  state.bulletin = [
    ...state.headlines,
    (state.battle as { verdict?: string } | null)?.verdict || "No open clash this turn.",
    `Turn ${state.turn} closed. Tension ${Math.round(state.tension)}.`,
  ];

  if (state.patch4e?.stage === "finale") resolveClimateFinale(state);
  else if (state.patch4e?.stage === "epilogue") finishClimateFinale(state);
  maybeArmClimateFinale(state);
  const actor = state.players[0].power;
  const shownTurn = state.turn + 1;
  beginSunriseTurn(state, shownTurn);
  const finale = pickClimateFinaleCrisis(state);
  const held = finale ? null : pickHeldCrisis(state, shownTurn);
  state.crisis = finale
    ? cloneCrisis(finale)
    : held
      ? cloneCrisis(held)
      : cloneCrisis(maybeUsPolicy(state) || maybeRareOrHook(state, actor) || pickCrisis(state, shownTurn, true));
  if (state.crisis && !sunriseCardAllowed(state, state.crisis, shownTurn)) {
    state.crisis = cloneCrisis(pickCrisis(state, shownTurn, true));
  }
  if (!held) state.seatCrises = undefined;
  if (state.winner) state.crisis = state.patch4e?.stage === "epilogue" ? state.crisis : null;
  state.turn += 1;
  if (state.campaignId === "southern-harvest") {
    if (state.turn === 7 && (state.harvest?.infrastructure || 0) >= 48) {
      state.harvest!.exports = Math.max(0, Math.min(100, state.harvest!.exports + 3));
      state.harvest!.treasury = Math.max(0, Math.min(100, state.harvest!.treasury + 2));
    }
    state.crisis = state.turn <= 18 ? harvestCrisis(state.turn) : null;
    const tick = harvestCrisis(Math.min(18, state.turn))?.body;
    if (tick) state.headlines = [tick, ...state.headlines].slice(0, 3);
    if (state.turn > 18) {
      const ending = harvestEnding(state);
      state.winner = { power: state.players[0].power, kind: "harvest", text: ending };
    }
  }
  if (state.campaignId?.startsWith("CA-TRADE-")) {
    state.crisis = state.turn <= 18 ? tradeCampaignCrisis(state.campaignId, state.turn) : null;
    const tick = tradeTicker(state.campaignId, state.turn);
    if (tick) state.headlines = [tick, ...state.headlines].slice(0, 3);
  }
  maybeOpenDuel(state);
  state.ambientIncident = ambientIncident(state.turn, state.seed);
  const directed = dmHeadline(state.dmMode, state.turn);
  if (directed) state.headlines = [directed, ...state.headlines].slice(0, 3);
  maybeTimeoutWildcard(state);
  spawnWildcardAfterTurn(state);
  if (liveAlert) {
    state.headlines = [liveAlert, ...state.headlines.filter((h) => h !== liveAlert)].slice(0, 3);
  }
  state.pending = { p1: null, p2: null };
  state.submitted = { p1: false, p2: false };
  state.phase = "bulletin";
  if (!state.history) state.history = [];
  if (state.history.length > 48) state.history = state.history.slice(-48);
  checkWinner(state);
  applySeatAssist(state);
  scaleTurnHeat(state, heatBefore);
  if (!state.winner) state.phase = "orders";
  if (state.patch4e) state.patch4e.turnOpenedAt = Date.now();
}

export function publicView(state: MatchState, code: string, you?: PowerId, extra?: { rivalJoined?: boolean }): PublicMatch {
  migrateMatch(state);
  const waitingOn = state.players.filter((p) => !state.submitted[p.id]).map((p) => p.power);
  return {
    id: state.id,
    code,
    turn: state.turn,
    maxTurns: state.maxTurns,
    mode: state.mode,
    era: state.era,
    campaignId: state.campaignId,
    difficulty: state.difficulty,
    scenarioTrack: state.scenarioTrack || "standard",
    termLimitsNext: state.termLimitsNext || 1,
    players: state.players,
    you,
    battleSkin: eraPack(state.era).battleSkin,
    orderLabels: eraPack(state.era).orderLabels,
    powerChoices: eraPack(state.era).powers.map((p) => ({ id: p.id, name: p.name })),
    nations: Object.values(state.nations).map((n) => {
      const intel = you ? state.nations[you]?.intel || 0 : 0;
      const own = !!you && n.id === you;
      const copy = { ...n, hidden: own && intel >= 75 ? n.hidden : [], buildQueue: own ? [...(n.buildQueue || [])] : [] };
      return fogNationUnits(copy, intel, own);
    }),
    headlines: state.headlines,
    bulletin: state.bulletin,
    crisis: (() => {
      const card = crisisForSeat(state, you);
      return card ? { ...card, choices: card.choices.map((c) => ({ id: c.id, label: c.label, hint: c.hint })) } : null;
    })(),
    battle: state.battle,
    winner: state.winner,
    phase: state.phase,
    waitingOn,
    rivalJoined: extra?.rivalJoined ?? (state.mode !== "mp" || !!state.players[1]?.isAi),
    lastOrders: (state.lastOrders || []).map((seat) => ({
      power: seat.power,
      labels: seat.orders.map((o) => o.label || o.type.toUpperCase()),
      orders: seat.orders.map((o) => ({ type: o.type, target: o.target, label: o.label || o.type.toUpperCase() })),
    })),
    tension: state.tension,
    globalTrade: state.globalTrade,
    worldMood: worldMood(state.heat ?? 18, state.shark),
    shark: !!state.shark,
    sharkJustOn: !!state.sharkJustOn,
    log: playerHistory(state, you),
    govSwitch: !!state.govSwitch,
    wildcard: state.wildcard ? { id: state.wildcard.id, title: state.wildcard.title, body: state.wildcard.body } : null,
    myWildcardVote: you ? state.wildcardVotes?.[state.players.find((p) => p.power === you)?.id || ""] || null : null,
    wildcardWaiting: wildcardWaiting(state, you ? state.players.find((p) => p.power === you)?.id : undefined),
    lastWildcardReveal: you ? state.lastWildcardReveal : undefined,
    dossiers: publicDossiers(state, you),
    lastDossierDelta: you && state.lastDossierActor === you ? state.lastDossierDelta : undefined,
    patch4d: publicPatch4D(state, you),
    patch4e: publicPatch4E(state),
    debugPrefs: state.debugPrefs,
    debugLine: state.debugPrefs ? debugSummaryLine(state.debugPrefs) : "",
    market: you ? publicMarket(state, you) : null,
    govTypes: state.govSwitch ? GOV_TYPES.map((g) => ({ id: g.id, label: g.label })) : [],
    resentment: resentmentLine(state, you),
    chatter: tickerLine(state, state.tickerChannel || "mixed") || chatterLine({ tension: state.tension, mood: worldMood(state.heat ?? 18, state.shark), turn: state.turn, shark: !!state.shark }),
    tracks: you && state.nations[you]
      ? victoryTracks(state.nations[you], state.nations[state.players.find((p) => p.power !== you)?.power || ""] || null, state.tension)
      : undefined,
    harvest: state.harvest,
    policyDuel: publicDuel(state, you),
    ambientIncident: you ? state.ambientIncident : null,
    dmMode: state.dmMode,
  };
}

function resentmentLine(state: MatchState, you?: PowerId) {
  if (!you) return null;
  const hit = state.delayed.find((d) => {
    if (d.apply !== "grudge" && !d.eventId.startsWith("grudge:")) return false;
    const parts = d.eventId.split(":");
    return parts[0] === "grudge" && parts[2] === you;
  });
  if (!hit) return null;
  const victim = state.nations[hit.nationId];
  const heat = Math.max(0, Math.min(100, Math.round(victim?.resentment || 0)));
  const band = heat >= 67 ? "boiling" : heat >= 34 ? "hardening" : "simmering";
  return `A delayed file is already open. ${victim?.short || "A capital"} is ${band} after your pressure.`;
}

export const MATCH_SCHEMA = 2;

export function migrateMatch(state: MatchState): MatchState {
  if (!state) return state;
  stampGovernments(state.nations, state.era);
  stampTraits(state.nations);
  for (const n of Object.values(state.nations || {})) {
    if (n.resentment == null || !Number.isFinite(n.resentment)) n.resentment = 0;
    n.resentment = Math.max(0, Math.min(100, n.resentment));
  }
  if (state.heatHighTurns == null) state.heatHighTurns = 0;
  if (state.leadTurns == null) state.leadTurns = 0;
  if (state.packSeen == null) state.packSeen = [];
  if (state.lastAccountabilityTurn == null) state.lastAccountabilityTurn = -10;
  stampPatch4B(state);
  stampPatch4D(state);
  stampPatch4E(state);
  stampPatch5(state);
  stampLongMemory(state);
  stampSunrise(state);
  if (!state.debugPrefs) state.debugPrefs = defaultDebugPrefs();
  if (!state.scenarioTrack) {
    state.scenarioTrack = resolveScenarioTrack({
      seed: state.seed,
      era: state.era,
      campaignId: state.campaignId,
      mode: state.mode,
    });
  }
  state.schema = MATCH_SCHEMA;
  return state;
}

export function forceCard(state: MatchState, id: string): boolean {
  const scenario = scenarioById(id);
  if (scenario) {
    state.crisis = cloneCrisis(toScenarioCrisis(scenario));
    return true;
  }
  if (id.startsWith("wild:") || id === "pr-51" || id.startsWith("us-wild-")) return forceWildcard(state, id.replace(/^wild:/, ""));
  const crisis = CRISIS_DECK.find((c) => c.id === id) || DOSSIERS.find((c) => c.id === id);
  if (crisis) {
    state.crisis = cloneCrisis(crisis);
    if (isDossier(crisis.id)) {
      stampDossiers(state);
      if (!state.dossierBoard!.unlocked.includes(crisis.id) && !state.dossierBoard!.resolved.includes(crisis.id)) {
        state.dossierBoard!.unlocked.push(crisis.id);
      }
    }
    return true;
  }
  const rare = RARE_EVENTS.find((c) => c.id === id);
  if (rare) {
    state.crisis = cloneCrisis(toCrisis(rare));
    return true;
  }
  const hook = MP_HOOKS.find((c) => c.id === id);
  if (hook) {
    state.crisis = cloneCrisis(hookToCrisis(hook));
    return true;
  }
  const era = [...eraPack("ww2").crises, ...eraPack("revwar").crises, ...eraPack("ufo1947").crises].find((c) => c.id === id);
  if (era) {
    state.crisis = cloneCrisis(era);
    return true;
  }
  const packed = allPackEvents().find((row) => row.id === id) || muzeTrackEvents().find((row) => row.id === id);
  if (packed) {
    state.crisis = cloneCrisis(toPackCrisis(packed));
    return true;
  }
  return false;
}

export function scenarioPool(): string[] {
  return [
    ...SCENARIOS.map((s) => s.id),
    ...CRISIS_DECK.map((s) => s.id),
    ...DOSSIERS.map((s) => s.id),
    ...RARE_EVENTS.map((s) => s.id),
    ...MP_HOOKS.map((s) => s.id),
    ...eraPack("ww2").crises.map((s) => s.id),
    ...eraPack("revwar").crises.map((s) => s.id),
  ];
}

export { resolveDossier, tradeMarket, forceWildcard };

export function resetMatch(state: MatchState): MatchState {
  return createMatch({
    mode: state.mode,
    era: state.era,
    vsAi: !!state.players[1].isAi,
    campaignId: state.campaignId,
    difficulty: state.difficulty,
    playerPower: state.players[0].power,
    opponentPower: state.players[1].power,
    playerName: state.players[0].name,
    seed: (state.seed + 17) >>> 0,
    termLimitsNext: state.termLimitsNext,
  });
}

export { cloneNations };
