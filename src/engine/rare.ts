import type { CrisisCard, MatchState, Nation, PowerId } from "./types.ts";
import { avgTariff } from "./nations.ts";

export interface RareDef {
  id: string;
  title: string;
  rarity: "rare" | "very";
  body: string;
  choices: CrisisCard["choices"];
  eligible: (state: MatchState, power: PowerId) => boolean;
}

function me(state: MatchState, power: PowerId): Nation {
  return state.nations[power];
}

function neutrals(state: MatchState): Nation[] {
  return Object.values(state.nations).filter((n) => n.kind === "neutral");
}

function avg(nums: number[]): number {
  return nums.reduce((a, b) => a + b, 0) / Math.max(1, nums.length);
}

export const RARE_EVENTS: RareDef[] = [
  {
    id: "sovereignty-paradox",
    title: "The Sovereignty Paradox",
    rarity: "very",
    body: "A regional union wants more authority. Three governments threaten to leave.",
    choices: [
      { id: "autonomy", label: "Defend Autonomy", hint: "+Legitimacy, -Unity" },
      { id: "central", label: "Centralize Authority", hint: "+Coordination, -Trust" },
      { id: "except", label: "Negotiate Exceptions", hint: "+Stability, -Speed" },
    ],
    eligible: (s, p) => me(s, p).sovereignty >= 75 && me(s, p).integration >= 70 && me(s, p).cohesion <= 45,
  },
  {
    id: "tariff-ate-itself",
    title: "The Tariff That Ate Itself",
    rarity: "rare",
    body: "Factories came back. They still need the imports you taxed.",
    choices: [
      { id: "double", label: "Double Down", hint: "+Protected industry, -Purchasing power" },
      { id: "exempt", label: "Target Exemptions", hint: "+Input access, -Tariff revenue" },
      { id: "recip", label: "Negotiate Reciprocity", hint: "+Trade stability, -Leverage" },
    ],
    eligible: (s, p) => avgTariff(me(s, p)) >= 65 && me(s, p).importDep >= 60 && me(s, p).industry <= 50,
  },
  {
    id: "kingdom-paper",
    title: "The Kingdom Of Paper",
    rarity: "very",
    body: "Markets hit records. Industrial output falls for a sixth quarter.",
    choices: [
      { id: "credit", label: "Redirect Credit", hint: "+Industry, -Financial profits" },
      { id: "protect", label: "Protect Markets", hint: "+Confidence, +Debt risk" },
      { id: "correct", label: "Let Markets Correct", hint: "+Efficiency later, -Stability now" },
    ],
    eligible: (s, p) => me(s, p).financeShare >= 75 && me(s, p).productive <= 35 && me(s, p).debt >= 80,
  },
  {
    id: "alliance-invoice",
    title: "The Alliance Invoice",
    rarity: "rare",
    body: "Allies want more protection. The treasury asks who brought a wallet.",
    choices: [
      { id: "demand", label: "Demand Contributions", hint: "+Treasury, -Alliance trust" },
      { id: "keep", label: "Maintain Guarantees", hint: "+Deterrence, -Fiscal stability" },
      { id: "joint", label: "Build Joint Industry", hint: "+Future readiness, -Resources now" },
    ],
    eligible: (s, p) => {
      const allies = me(s, p).allies.map((id) => s.nations[id]).filter(Boolean);
      const allyReady = allies.length ? avg(allies.map((a) => a.readiness)) : 50;
      return me(s, p).militarySpend >= 80 && allyReady <= 40 && s.tension >= 65;
    },
  },
  {
    id: "offshore-mirage",
    title: "The Offshore Mirage",
    rarity: "very",
    body: "A foreign hub sits on the settlement routes. Nobody agrees if that is design or plumbing.",
    choices: [
      { id: "alt", label: "Build Alternatives", hint: "+Autonomy, -Efficiency" },
      { id: "access", label: "Negotiate Access", hint: "+Liquidity, -Independence" },
      { id: "keep", label: "Keep Existing Networks", hint: "+Trade speed, +Exposure" },
    ],
    eligible: (s, p) => me(s, p).currency <= 45 && me(s, p).reserveDom <= 45 && me(s, p).financeShare >= 70,
  },
  {
    id: "neutral-auction",
    title: "The Neutral Nation Auction",
    rarity: "rare",
    body: "A neutral republic says neither bid is enough.",
    choices: [
      { id: "infra", label: "Offer Infrastructure", hint: "+Influence later, -Treasury" },
      { id: "market", label: "Offer Market Access", hint: "+Trade, -Domestic protection" },
      { id: "respect", label: "Respect Neutrality", hint: "+Trust, -Immediate influence" },
    ],
    eligible: (s, p) => {
      const inf = avg(neutrals(s).map((n) => n.sovereignty));
      const need = avg(neutrals(s).map((n) => 100 - n.industry));
      return inf >= 70 && s.hostility >= 75 && need >= 60 && me(s, p).treasury > 20;
    },
  },
  {
    id: "digital-border",
    title: "The Great Digital Border",
    rarity: "rare",
    body: "A regulator threatens to exclude foreign platforms. The platforms threaten to leave.",
    choices: [
      { id: "juris", label: "Assert Jurisdiction", hint: "+Control, -Market access" },
      { id: "std", label: "Negotiate Standards", hint: "+Trade, -Autonomy" },
      { id: "local", label: "Build Local Alternatives", hint: "+Independence, -Productivity now" },
    ],
    eligible: (s, p) => me(s, p).techDep >= 70 && me(s, p).sovereignty >= 65 && me(s, p).compute >= 55,
  },
  {
    id: "reshuffle",
    title: "The Great Reshuffling",
    rarity: "very",
    body: "A long-standing ally is shopping a new economic partner. They call it diversification.",
    choices: [
      { id: "better", label: "Offer Better Terms", hint: "+Trust, -Leverage" },
      { id: "press", label: "Apply Pressure", hint: "+Leverage now, +Defection risk" },
      { id: "accept", label: "Accept Realignment", hint: "+Flexibility, -Exclusive influence" },
    ],
    eligible: (s, p) => me(s, p).trade >= 80 && me(s, p).legitimacy <= 40 && avg(neutrals(s).map((n) => n.trade)) >= 65,
  },
  {
    id: "reserve-rebellion",
    title: "The Reserve Currency Rebellion",
    rarity: "very",
    body: "Several nations announce a shared reserve. Their currencies disagree on value.",
    choices: [
      { id: "defend", label: "Defend Existing Currency", hint: "+Confidence, -Fiscal room" },
      { id: "access", label: "Negotiate Monetary Access", hint: "+Cooperation, -Exclusive leverage" },
      { id: "alt", label: "Accelerate Alternatives", hint: "+Diversification, -Liquidity" },
    ],
    eligible: (s, p) => me(s, p).reserveDom >= 80 && me(s, p).sanctionsHeat >= 75 && avg(neutrals(s).map((n) => n.currency)) >= 65,
  },
  {
    id: "compute-embargo",
    title: "The Compute Embargo",
    rarity: "rare",
    body: "A chip embargo hits the labs. The real rival is the electricity bill.",
    choices: [
      { id: "fabs", label: "Accelerate Domestic Fabs", hint: "+Capacity later, -Treasury" },
      { id: "access", label: "Negotiate Tech Access", hint: "+Compute now, -Autonomy" },
      { id: "grid", label: "Prioritize The Grid", hint: "+Resilience, -Research speed" },
    ],
    eligible: (s, p) => me(s, p).compute >= 75 && me(s, p).techDep >= 80 && me(s, p).energy <= 25,
  },
  {
    id: "treaty-no",
    title: "The Treaty That Couldn't Say No",
    rarity: "very",
    body: "A global body claims emergency powers. Several members refuse to notice.",
    choices: [
      { id: "enforce", label: "Enforce Common Rules", hint: "+Coordination, -Sovereign trust" },
      { id: "national", label: "Restore National Control", hint: "+Autonomy, -Enforcement" },
      { id: "limit", label: "Negotiate Limited Powers", hint: "+Legitimacy, -Speed" },
    ],
    eligible: (s, p) => me(s, p).integration >= 80 && me(s, p).cohesion <= 45 && s.tension >= 70,
  },
  {
    id: "strait",
    title: "The Strait Of Misunderstanding",
    rarity: "very",
    body: "Rival fleets enter a disputed corridor. Both say the other started it.",
    choices: [
      { id: "accord", label: "Seek Maritime Agreement", hint: "+Trade security, -Prestige" },
      { id: "presence", label: "Maintain Presence", hint: "+Deterrence, +Escalation" },
      { id: "reroute", label: "Reroute Commerce", hint: "+Safety now, -Efficiency" },
    ],
    eligible: (s, p) => me(s, p).naval >= 85 && me(s, p).importDep >= 70 && me(s, p).legitimacy <= 30,
  },
  {
    id: "peace-gambit",
    title: "The Peace Dividend Gambit",
    rarity: "rare",
    body: "Neutrals propose mutual cuts. Generals want guarantees. Finance wants a vacation.",
    choices: [
      { id: "cut", label: "Accept Disarmament", hint: "+Civilian spend, -Readiness" },
      { id: "verify", label: "Demand Verification", hint: "+Confidence, -Speed" },
      { id: "keep", label: "Maintain Deterrence", hint: "+Readiness, -Fiscal room" },
    ],
    eligible: (s, p) => me(s, p).militarySpend >= 80 && me(s, p).prosperity <= 45 && s.tension <= 35,
  },
  {
    id: "transition",
    title: "The Great Transition",
    rarity: "very",
    body: "The rebuild is loud. Nobody agrees if the noise is success or collapse.",
    choices: [
      { id: "fast", label: "Accelerate Reform", hint: "+Speed, -Stability" },
      { id: "phase", label: "Phase Implementation", hint: "+Confidence, -Momentum" },
      { id: "deal", label: "Institutional Compromise", hint: "+Legitimacy, -Freedom" },
    ],
    eligible: (s, p) => me(s, p).reform >= 80 && me(s, p).legitimacy <= 40 && me(s, p).unrest >= 70,
  },
  {
    id: "last-bargain",
    title: "The Last Great Bargain",
    rarity: "very",
    body: "Rival powers near economic catastrophe. A neutral offers one last conference.",
    choices: [
      { id: "accept", label: "Accept Grand Bargain", hint: "+Stability, -Autonomy" },
      { id: "guarantee", label: "Demand Guarantees", hint: "+Treaty security, -Speed" },
      { id: "solo", label: "Recover Alone", hint: "+Sovereignty, +Systemic risk" },
    ],
    eligible: (s, p) =>
      s.tension >= 85 &&
      s.hostility >= 75 &&
      me(s, p).importDep >= 80 &&
      avg(neutrals(s).map((n) => n.legitimacy)) >= 60,
  },
  {
    id: "corporate-city",
    title: "The Corporate City-State",
    rarity: "very",
    body: "An AI firm offers huge royalties to run an almost autonomous industrial city.",
    choices: [
      { id: "lease", label: "Grant The Charter", hint: "+Treasury, -Sovereignty" },
      { id: "limit", label: "Cap Their Authority", hint: "Less cash, more control" },
      { id: "refuse", label: "Refuse The City", hint: "+Legitimacy, -Compute race" },
    ],
    eligible: (s, p) => me(s, p).compute >= 70 && me(s, p).treasury <= 50 && me(s, p).sovereignty >= 40,
  },
  {
    id: "ocean-compute",
    title: "The Ocean Compute Gambit",
    rarity: "rare",
    body: "Offshore data centers promise cheap power and a fight over the sea.",
    choices: [
      { id: "build", label: "Build Offshore", hint: "+Compute, -Food/sea trust" },
      { id: "regulate", label: "Regulate The Water", hint: "+Control, slower build" },
      { id: "land", label: "Keep Compute Ashore", hint: "+Resilience, higher cost" },
    ],
    eligible: (s, p) => me(s, p).compute >= 60 && me(s, p).energy <= 50 && me(s, p).naval >= 40,
  },
  {
    id: "regulator-crown",
    title: "The Regulator's Crown",
    rarity: "rare",
    body: "A tech giant asks for international oversight. Safety, or a moat?",
    choices: [
      { id: "crown", label: "Crown The Regulator", hint: "+Standards, -Challengers" },
      { id: "compete", label: "Keep The Field Open", hint: "+Innovation, +Risk" },
      { id: "national", label: "Write National Rules", hint: "+Sovereignty, -Harmony" },
    ],
    eligible: (s, p) => me(s, p).compute >= 65 && me(s, p).techDep >= 50 && me(s, p).integration >= 40,
  },
  {
    id: "unplugged",
    title: "The Unplugged Republic",
    rarity: "very",
    body: "A government cuts critical systems off advanced networks. Efficiency dies. Panic slows.",
    choices: [
      { id: "unplug", label: "Unplug Critical Systems", hint: "+Resilience, -Productivity" },
      { id: "hybrid", label: "Air-Gap Only The Core", hint: "Middle path" },
      { id: "stay", label: "Stay Connected", hint: "+Efficiency, +Exposure" },
    ],
    eligible: (s, p) => me(s, p).techDep >= 65 && me(s, p).intel <= 45 && s.tension >= 50,
  },
  {
    id: "private-grid",
    title: "The Private Power Grid",
    rarity: "rare",
    body: "Megaprojects build their own power. The public grid starts looking optional.",
    choices: [
      { id: "allow", label: "Allow Private Grids", hint: "+Industry, -Public energy" },
      { id: "tax", label: "Tax Them Into The Commons", hint: "+Public grid, -Investment" },
      { id: "ban", label: "Ban Islanded Power", hint: "+Cohesion, -Megaprojects" },
    ],
    eligible: (s, p) => me(s, p).industry >= 70 && me(s, p).energy <= 50 && me(s, p).productive >= 45,
  },
  {
    id: "infinite-resource",
    title: "The Infinite Resource Problem",
    rarity: "very",
    body: "AI expansion starts eating land, power, water, and the factory floor.",
    choices: [
      { id: "cap", label: "Cap The Buildout", hint: "+Food/energy, -Compute race" },
      { id: "race", label: "Feed The Race", hint: "+Compute, -Prosperity" },
      { id: "share", label: "Pool Scarce Inputs", hint: "+Diplomacy, -Exclusive lead" },
    ],
    eligible: (s, p) => me(s, p).compute >= 75 && me(s, p).energy <= 45 && me(s, p).food <= 50,
  },
  {
    id: "safety-cartel",
    title: "The Safety Cartel",
    rarity: "rare",
    body: "Rival labs propose common limits. Safety, or a closed shop?",
    choices: [
      { id: "join", label: "Join The Pact", hint: "+Stability, -Speed" },
      { id: "audit", label: "Demand Open Audits", hint: "+Trust, slower ink" },
      { id: "break", label: "Refuse The Cartel", hint: "+Autonomy, +Race" },
    ],
    eligible: (s, p) => me(s, p).compute >= 70 && s.hostility >= 40 && me(s, p).intel >= 45,
  },
  {
    id: "permanent-transition",
    title: "The Permanent Transition",
    rarity: "very",
    body: "The rebuild promises tomorrow. Today the shops look thinner.",
    choices: [
      { id: "push", label: "Push Through", hint: "+Reform, -Living standards" },
      { id: "relief", label: "Fund Relief Now", hint: "+Prosperity, slower reform" },
      { id: "pause", label: "Pause The Transition", hint: "+Calm, lost momentum" },
    ],
    eligible: (s, p) => me(s, p).reform >= 60 && me(s, p).prosperity <= 45 && me(s, p).unrest >= 40,
  },
  {
    id: "sovereign-lease",
    title: "The Sovereign Lease",
    rarity: "rare",
    body: "A resource-rich neutral rents land to foreign tech firms, then feels the lock-in.",
    choices: [
      { id: "bid", label: "Outbid For The Lease", hint: "+Access, -Treasury" },
      { id: "help", label: "Help Them Unwind", hint: "+Trust, less exclusive gain" },
      { id: "wait", label: "Wait For Regret", hint: "Cheap, colder neutrals" },
    ],
    eligible: (s, p) => avg(neutrals(s).map((n) => n.techDep)) >= 45 && me(s, p).compute >= 55 && s.turn >= 2,
  },
];

export function rareChance(rarity: "rare" | "very"): number {
  return rarity === "very" ? 0.005 : 0.02;
}

export function toCrisis(def: RareDef): CrisisCard {
  return { id: def.id, title: def.title, body: def.body, source: "rare", choices: def.choices };
}
