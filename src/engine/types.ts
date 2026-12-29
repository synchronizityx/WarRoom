export type PowerId = string;
export type NeutralId = string;
export type NationId = string;
export type Mode = "mp" | "sp" | "campaign";
export type EraId = "modern" | "ww2" | "revwar" | "openworld" | "ufo1947" | "coldwar";
export type Difficulty = "low" | "medium" | "high";
export type OrderType =
  | "tariff"
  | "sanction"
  | "invest"
  | "energy"
  | "compute"
  | "mobilize"
  | "strike"
  | "blockade"
  | "airstrike"
  | "negotiate"
  | "aid"
  | "intel"
  | "rates"
  | "stimulus"
  | "mediate"
  | "research"
  | "oil"
  | "chips"
  | "earths"
  | "gold"
  | "gdp"
  | "meat"
  | "grain"
  | "vaccines"
  | "cures"
  | "meds"
  | "ai"
  | "army"
  | "navy"
  | "air"
  | "space"
  | "cultural"
  | "lawfare"
  | "ngo"
  | "amphibious"
  | "missile"
  | "sof"
  | "cyberwar"
  | "ewar"
  | "drones"
  | "artillery"
  | "fortify"
  | "escort"
  | "sealanes"
  | "airlift"
  | "reserves"
  | "warprod"
  | "nofly"
  | "armistice"
  | "defend"
  | "navpatrol"
  | "airpatrol"
  | "fleet"
  | "borders"
  | "procure"
  | "exercises"
  | "peacekeep"
  | "humaid"
  | "satrecon"
  | "nuke"
  | "cyberdef"
  | "missiledef"
  | "navmod"
  | "airmod"
  | "spaceexp"
  | "ceasefire"
  | "raise"
  | "regime"
  | "wildcard"
  | "choice"
  | "arb"
  | "counter"
  | "dossier";

export type FactorKind = "direct" | "delayed" | "background" | "uncertain";

export interface Faction {
  id: string;
  name: string;
  support: number;
  agenda: string;
}

export interface Nation {
  id: NationId;
  name: string;
  short: string;
  kind: "power" | "neutral";
  lon: number;
  lat: number;
  treasury: number;
  debt: number;
  industry: number;
  energy: number;
  compute: number;
  food: number;
  currency: number;
  inflation: number;
  legitimacy: number;
  readiness: number;
  intel: number;
  unrest: number;
  trade: number;
  sovereignty: number;
  financeShare: number;
  productive: number;
  importDep: number;
  cohesion: number;
  integration: number;
  reserveDom: number;
  sanctionsHeat: number;
  techDep: number;
  naval: number;
  militarySpend: number;
  prosperity: number;
  reform: number;
  oil: number;
  chips: number;
  rareEarths: number;
  gold: number;
  gdp: number;
  meat: number;
  grain: number;
  vaccines: number;
  cures: number;
  meds: number;
  ai: number;
  army: number;
  navy: number;
  air: number;
  space: number;
  troops: number;
  reserves: number;
  paramilitary: number;
  drones: number;
  missiles: number;
  buildQueue?: { field: "troops" | "army" | "navy" | "air" | "drones" | "missiles"; delta: number; readyTurn: number; label: string }[];
  unitSnap?: Partial<Record<"troops" | "army" | "navy" | "air" | "drones" | "missiles", number>>;
  intelFog?: boolean;
  factions: Faction[];
  sanctions: NationId[];
  allies: NationId[];
  tariffs: Partial<Record<NationId, number>>;
  lean: Partial<Record<PowerId, number>>;
  hidden: string[];
  liberated: boolean;
  gov: string;
  bornGov: string;
  resentment?: number;
  traits?: {
    institutionalStability: number;
    economicResilience: number;
    militaryReadiness: number;
    politicalCohesion: number;
    publicTolerance: number;
    diplomaticRelationships: number;
    strategicAmbitions: number;
  };
}

export interface Factor {
  label: string;
  delta: number;
  kind: FactorKind;
}

export interface Delta {
  nationId: NationId;
  field: string;
  from: number;
  to: number;
}

export interface GameEvent {
  id: string;
  turn: number;
  kind: string;
  title: string;
  body: string;
  nationIds: NationId[];
  causes: string[];
  factors: Factor[];
  visibility: "public" | PowerId | "hidden";
  deltas: Delta[];
}

export interface Order {
  type: OrderType;
  target?: NationId;
  amount?: number;
  choiceId?: string;
  cardId?: string;
  label?: string;
  stance?: "standard" | "allout";
  commit?: "small" | "medium" | "allin";
  boost?: number;
}

export interface CrisisChoice {
  id: string;
  label: string;
  hint: string;
  effects?: Record<string, number>;
  outcome?: string;
}

export interface CrisisCard {
  id: string;
  title: string;
  body: string;
  source: "crisis" | "rare" | "campaign" | "hook";
  choices: CrisisChoice[];
  badge?: string;
  tags?: string[];
}

export interface WildcardOffer {
  id: string;
  title: string;
  body: string;
}

export interface BattleReport {
  attacker: NationId;
  defender: NationId;
  kind: "clash" | "blockade" | "airstrike" | "showdown";
  attackerHp: number;
  defenderHp: number;
  attackerEnd: number;
  defenderEnd: number;
  verdict: string;
  callout: string;
  skin: string;
  attackerTroopsLost?: number;
  defenderTroopsLost?: number;
  attackerTroops?: number;
  defenderTroops?: number;
  attackerUnit?: number;
  defenderUnit?: number;
  attackerUnitEnd?: number;
  defenderUnitEnd?: number;
  unitField?: "army" | "air" | "navy" | "drones" | "missiles";
  odds?: "FAVORED" | "EVEN" | "RISKY";
  stance?: "standard" | "allout";
  commit?: "small" | "medium" | "allin";
  attackerCommit?: number;
  defenderCommit?: number;
  unitLabel?: string;
  boost?: number;
}

export interface PlayerSeat {
  id: string;
  name: string;
  power: PowerId;
  isAi?: boolean;
}

export interface DelayedFx {
  turn: number;
  eventId: string;
  apply: string;
  nationId: NationId;
  field: keyof Nation | string;
  delta: number;
  title: string;
  body: string;
}

export interface MatchState {
  schema?: number;
  heatHighTurns?: number;
  leadTurns?: number;
  packSeen?: string[];
  lastAccountabilityTurn?: number;
  scenarioTrack?: "standard" | "muze_track";
  termLimitsNext?: number;
  seatCrises?: Record<string, CrisisCard>;
  patch4b?: {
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
  };
  longMemory?: {
    stories?: string[];
    seenChapters?: string[];
    enabled?: boolean;
    pacing?: "off" | "normal" | "always-finish";
  };
  debugPrefs?: {
    arcs: boolean;
    diplomacy: boolean;
    events: boolean;
    bonus: boolean;
    ending: boolean;
    quiet_room: "rare" | "normal" | "common";
    morning_coffee: "rare" | "normal" | "common";
    front_porch: "rare" | "normal" | "common";
    potluck: "rare" | "normal" | "common";
    pacing: "off" | "normal" | "always-finish";
    drift: "off" | "gentle" | "normal" | "fierce";
    tempo: "slow" | "normal" | "fast";
    balance: "off" | "light-assist";
  };
  debugSeatAssist?: boolean;
  debugTempoCarry?: number;
  sunrise?: {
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
  };
  patch5?: {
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
  };
  patch4e?: {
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
  };
  patch4d?: {
    impeachmentClaudeEnabled?: boolean;
    impeachmentCopilotEnabled?: boolean;
    impeachmentMode?: "alternate" | "claude" | "copilot" | "off";
    stormy?: boolean;
    accountabilitySystem?: "claude" | "copilot" | "off";
    ledger?: Record<string, { cardId: string; title: string; turn: number; choiceLabel: string; effects: Record<string, number>; points: number }[]>;
    midtermsHeld?: boolean;
    midtermsResult?: "hold" | "split" | "wave";
    campaignScore?: number;
    story?: {
      stage: string;
      attempts: number;
      swing: number;
      exhibit?: { cardId: string; title: string; turn: number; choiceLabel: string; effects: Record<string, number>; points: number };
      alleged?: { cardId: string; title: string; turn: number; choiceLabel: string; effects: Record<string, number>; points: number }[];
      charge?: string;
      tally?: { for: number; against: number; abstaining: number; threshold: number; chamber: number };
      welcome?: number;
      overstayTurns?: number;
      caretakerUsed?: boolean;
      waitTurn?: number;
    };
  };
  harvest?: {
    treasury: number;
    stability: number;
    publicConfidence: number;
    industry: number;
    agriculture: number;
    exports: number;
    infrastructure: number;
    tradeAccess: number;
    debtPressure: number;
  };
  tickerChannel?: "mixed" | "world" | "sports" | "unconfirmed";
  dmMode?: "observer" | "scenario_director" | "hidden_architect";
  policyDuel?: {
    id: string;
    title: string;
    body: string;
    sealed: Record<string, string | null>;
    revealed?: boolean;
  } | null;
  ambientIncident?: {
    id: string;
    title: string;
    body: string;
    choices: { id: string; label: string }[];
  } | null;
  id: string;
  seed: number;
  rng: number;
  turn: number;
  maxTurns: number;
  mode: Mode;
  era: EraId;
  campaignId?: string;
  difficulty?: Difficulty;
  players: PlayerSeat[];
  nations: Record<string, Nation>;
  log: GameEvent[];
  history: GameEvent[];
  pending: Record<string, Order[] | null>;
  submitted: Record<string, boolean>;
  lastOrders?: { power: PowerId; orders: Order[] }[];
  crisis: CrisisCard | null;
  wildcard: WildcardOffer | null;
  headlines: string[];
  bulletin: string[];
  battle: BattleReport | null;
  winner: { power?: PowerId; kind: string; text: string } | null;
  tension: number;
  globalTrade: number;
  hostility: number;
  heat: number;
  shark: boolean;
  sharkJustOn: boolean;
  flashpoint?: boolean;
  rareFired: string[];
  hooksFired: string[];
  lastRareTurn: number;
  delayed: DelayedFx[];
  seq: number;
  phase: "orders" | "bulletin" | "over";
  underCurrent: 0 | 1;
  quietMatch: boolean;
  lastAnomalyTurn: number;
  debtEcho: { turn: number; nationId: string; kind: 0 | 1; stage: number } | null;
  /** WWIII opt-in. Open World forces true. WWII / 1776 always false. */
  govSwitch: boolean;
  wildcardVotes?: Record<string, "yes" | "no">;
  wildcardFired?: string[];
  wildcardTurn?: number;
  lastWildcardTurn?: number;
  lastWildcardReveal?: { title: string; who: string; result: string; flavor: string; passed: boolean };
  usWildcardFired?: number;
  lastUsWildcardTurn?: number;
  dossierBoard?: {
    unlocked: string[];
    resolved: string[];
  };
  lastDossierDelta?: { nationId: string; text: string; good: boolean }[];
  /** Lean Golden Cartridge market. TODO(DELUXE-PASS-2): expand to Bible 6 commodities, 16 events, 4 contagions, 8 counters. */
  market?: {
    prices: Record<string, number>;
    held: Record<string, Partial<Record<string, number>>>;
    infection: Record<string, Partial<Record<string, number>>>;
    lastEvent?: { id: string; title: string; body: string; swings: Record<string, number> } | null;
    eventFired?: string[];
    shadowUsed?: Record<string, { turn: number; count: number }>;
    spontaneousRolled?: boolean;
    spontaneousArmed?: boolean;
    spontaneousUsed?: boolean;
    outbreakTurn?: number;
    alert?: { kind: "outbreak" | "contained" | "burnout"; contagion: string; origin: string; originName: string; headline: string } | null;
    alertTurn?: number;
  };
  lastDossierActor?: PowerId;
}

export interface PublicMatch {
  id: string;
  code: string;
  turn: number;
  maxTurns: number;
  mode: Mode;
  era: EraId;
  campaignId?: string;
  difficulty?: Difficulty;
  scenarioTrack?: "standard" | "muze_track";
  termLimitsNext?: number;
  players: PlayerSeat[];
  you?: PowerId;
  battleSkin?: string;
  orderLabels?: [string, string][];
  powerChoices?: { id: string; name: string }[];
  nations: Nation[];
  headlines: string[];
  bulletin: string[];
  crisis: CrisisCard | null;
  wildcard?: WildcardOffer | null;
  battle: BattleReport | null;
  winner: MatchState["winner"];
  phase: MatchState["phase"];
  waitingOn: PowerId[];
  rivalJoined?: boolean;
  lastOrders?: { power: PowerId; labels: string[]; orders?: { type: string; target?: string; label?: string }[] }[];
  tension: number;
  globalTrade: number;
  worldMood?: string;
  shark?: boolean;
  sharkJustOn?: boolean;
  log: GameEvent[];
  govSwitch?: boolean;
  myWildcardVote?: "yes" | "no" | null;
  wildcardWaiting?: boolean;
  lastWildcardReveal?: MatchState["lastWildcardReveal"];
  dossiers?: {
    unlocked: { id: string; title: string; body: string; choices: { id: string; label: string; hint: string }[]; resolved: boolean }[];
    locked: number;
  };
  lastDossierDelta?: { nationId: string; text: string; good: boolean }[];
  market?: {
    prices: Record<string, number>;
    held: Partial<Record<string, number>>;
    infection: Record<string, Partial<Record<string, number>>>;
    commodities: { id: string; label: string; price: number; held: number }[];
    contagions: { id: string; label: string; color: string }[];
    counters: { id: string; label: string; hits: string }[];
    lastEvent?: { id: string; title: string; body: string; swings: Record<string, number> } | null;
    gold?: number;
    alert?: { kind: "outbreak" | "contained" | "burnout"; contagion: string; origin: string; originName: string; headline: string } | null;
    alertTurn?: number;
  } | null;
  govTypes?: { id: string; label: string }[];
  resentment?: string | null;
  chatter?: string;
  tracks?: { military: number; economic: number; diplomatic: number; collapse: number };
  harvest?: MatchState["harvest"];
  policyDuel?: {
    id: string;
    title: string;
    body: string;
    revealed: boolean;
    myMove: string | null;
    moves: Record<string, string | null> | null;
  } | null;
  ambientIncident?: MatchState["ambientIncident"];
  dmMode?: MatchState["dmMode"];
  patch4d?: {
    accountabilitySystem?: "claude" | "copilot" | "off";
    allegedBasis?: { cardId: string; title: string; turn: number; choiceLabel: string; points: number }[];
    voteTally?: { for: number; against: number; abstaining: number; threshold: number; chamber: number } | null;
    evidence?: { cardId: string; title: string; turn: number; choiceLabel: string; points: number }[];
    midtermsHeld?: boolean;
  };
  patch4e?: {
    climateFinaleEnabled?: boolean;
    stage?: "idle" | "warning" | "finale" | "epilogue" | "done";
    warning?: string | null;
    reveal?: { power: PowerId; label: string }[];
  };
  debugPrefs?: MatchState["debugPrefs"];
  debugLine?: string;
}

export const POWERS: PowerId[] = ["usa", "prc", "eu", "rus"];
export const POWER_NAMES: Record<PowerId, string> = {
  usa: "United States",
  prc: "People's Republic",
  eu: "European Union",
  rus: "Russian Federation",
};
