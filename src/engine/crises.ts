import type { CrisisCard, MatchState } from "./types.ts";
import { nextRng } from "./rng.ts";
import { eraPack } from "./eras.ts";
import { DOSSIERS } from "./dossiers.ts";

export const CRISIS_DECK: CrisisCard[] = [
  {
    id: "refinery",
    title: "Refinery Bottleneck",
    body: "A neutral supplier holds a critical input and knows it. Bid high, invent a substitute, or share the scarce crate.",
    source: "crisis",
    choices: [
      { id: "bid", label: "Compete For Contract", hint: "-Treasury, +Industry" },
      { id: "sub", label: "Finance Substitutes", hint: "Slower, safer" },
      { id: "share", label: "Negotiate Shared Access", hint: "+Trust" },
    ],
  },
  {
    id: "bond",
    title: "Bond Market Jolt",
    body: "Borrowing costs jump overnight. Cut spending, spend to look credible, or print a patch.",
    source: "crisis",
    choices: [
      { id: "cut", label: "Spending Restraint", hint: "-Unrest risk later" },
      { id: "invest", label: "Credible Investment", hint: "Spend to signal" },
      { id: "liquid", label: "Emergency Liquidity", hint: "Currency patch" },
    ],
  },
  {
    id: "port",
    title: "Port Workers' Ultimatum",
    body: "A shipping hub stops and containers become sculpture. Reroute, pay the workers, or wait out the sculpture.",
    source: "crisis",
    choices: [
      { id: "talk", label: "Negotiate", hint: "+Legitimacy" },
      { id: "reroute", label: "Reroute Trade", hint: "-Efficiency" },
      { id: "upgrade", label: "Fund Upgrades", hint: "-Treasury" },
    ],
  },
  {
    id: "coalition",
    title: "Coalition Fracture",
    body: "A partner government is arguing with itself in public. Back a deal, stay out, or narrow the treaty.",
    source: "crisis",
    choices: [
      { id: "back", label: "Back An Agreement", hint: "+Cohesion" },
      { id: "neutral", label: "Stay Neutral", hint: "Wait" },
      { id: "narrow", label: "Narrow Treaty", hint: "Less ambition, more ink" },
    ],
  },
  {
    id: "chips",
    title: "Semiconductor Drought",
    body: "A tiny component is suddenly foreign policy. Allocate the scarce chips, or let the factories idle.",
    source: "crisis",
    choices: [
      { id: "alloc", label: "Allocate Scarce Output", hint: "Pick winners" },
      { id: "sub", label: "Invest In Substitutes", hint: "Time and cash" },
      { id: "share", label: "Share With A Rival", hint: "Strange peace" },
    ],
  },
  {
    id: "summit",
    title: "Unexpected Peace Summit",
    body: "Two rivals ask you to hold the coats. Mediate, stall, or sell both sides the gear.",
    source: "crisis",
    choices: [
      { id: "mediate", label: "Mediate", hint: "+Trust" },
      { id: "stall", label: "Stall", hint: "Keep options" },
      { id: "arm", label: "Sell Both Sides Gear", hint: "Ugly profit" },
    ],
  },
  {
    id: "currency",
    title: "Currency Confidence Spiral",
    body: "Investors fear tomorrow and speeches make it worse. Defend the money, buy partners, or ride the spiral.",
    source: "crisis",
    choices: [
      { id: "rates", label: "Raise Rates", hint: "Defend the money" },
      { id: "trade", label: "Emergency Trade Deals", hint: "Buy partners" },
      { id: "retaliate", label: "Economic Restrictions", hint: "Hit back" },
    ],
  },
  {
    id: "winter",
    title: "Energy Winter",
    body: "The cold arrives with a bill and the grid starts bargaining. Spend, ration, or dare the blackout.",
    source: "crisis",
    choices: [
      { id: "export", label: "Export Fuel", hint: "Cash, domestic anger" },
      { id: "save", label: "Keep Reserves Home", hint: "Warmth first" },
      { id: "eff", label: "Emergency Efficiency", hint: "Spend to waste less" },
    ],
  },
  {
    id: "loophole",
    title: "Treaty Loophole",
    body: "A technology pact has a sentence nobody meant. Renegotiate the clause, comply, or suspend the pact.",
    source: "crisis",
    choices: [
      { id: "renego", label: "Renegotiate", hint: "Time" },
      { id: "comply", label: "Comply", hint: "Trust" },
      { id: "suspend", label: "Suspend", hint: "Leverage" },
    ],
  },
  {
    id: "factory",
    title: "The Factory That Never Opened",
    body: "The ribbon is ready and the machines are not. Delay the ceremony, fake the output, or buy the missing line.",
    source: "crisis",
    choices: [
      { id: "rescue", label: "Rescue It", hint: "-Treasury" },
      { id: "restruct", label: "Restructure", hint: "Partial win" },
      { id: "cancel", label: "Cancel", hint: "Credibility hit" },
    ],
  },
  {
    id: "border",
    title: "Border Incident",
    body: "A border post reports incoming fire. Cameras disagree. Capitals do not. Calm the street, hunt the source, or let the rumor run.",
    source: "crisis",
    choices: [
      { id: "reinforce", label: "Reinforce", hint: "+Readiness, +Tension" },
      { id: "observe", label: "Seek Observers", hint: "Cool it" },
      { id: "hotline", label: "Open A Hotline", hint: "Talk" },
    ],
  },
  {
    id: "breakthrough",
    title: "Unexpected Breakthrough",
    body: "A lab changes the price of the future overnight. Fund it, race it, or share the patent.",
    source: "crisis",
    choices: [
      { id: "fund", label: "Fund It", hint: "Compute/energy path" },
      { id: "steal", label: "Race It", hint: "Rivalry" },
      { id: "share", label: "Share The Patent", hint: "Soft power" },
    ],
  },
];

export function pickCrisis(state: MatchState): CrisisCard {
  if (state.era === "ww2" || state.era === "revwar" || state.era === "ufo1947") {
    const deck = eraPack(state.era).crises;
    if (deck.length) return deck[Math.floor(nextRng(state) * deck.length)];
  }
  const lean = state.campaignId || "";
  let pool = CRISIS_DECK;
  if (lean.includes("dollar") || lean.includes("banker") || lean.includes("money")) {
    pool = CRISIS_DECK.filter((c) => ["bond", "currency", "factory"].includes(c.id)).concat(CRISIS_DECK);
  } else if (lean.includes("blackout") || lean.includes("barrel") || lean.includes("silicon")) {
    pool = CRISIS_DECK.filter((c) => ["winter", "chips", "refinery"].includes(c.id)).concat(CRISIS_DECK);
  } else if (lean.includes("war") || lean.includes("dead") || lean.includes("summit")) {
    pool = CRISIS_DECK.filter((c) => ["border", "summit", "loophole"].includes(c.id)).concat(CRISIS_DECK);
  }
  const actor = state.players[0]?.power;
  const intel = actor ? state.nations[actor]?.intel ?? 50 : 50;
  const hiddenHeat = Object.values(state.nations).some((n) => n.hidden.length > 0);
  if (intel >= 42 || hiddenHeat || (state.heat ?? 18) >= 36) {
    pool = pool.concat(DOSSIERS);
  }
  if (state.shark || state.flashpoint) {
    const wild = pool.filter((c) => ["border", "breakthrough", "summit", "coalition", "loophole"].includes(c.id) || c.id.startsWith("dossier-"));
    if (wild.length) pool = wild.concat(state.shark ? pool : wild);
    state.flashpoint = false;
  } else if ((state.heat ?? 18) < 40) {
    const calm = pool.filter((c) => ["bond", "port", "chips", "currency", "winter", "factory", "loophole"].includes(c.id) || c.id.startsWith("dossier-"));
    if (calm.length) pool = calm.concat(DOSSIERS);
  }
  const i = Math.floor(nextRng(state) * pool.length);
  return pool[i];
}
