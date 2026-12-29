import type { CrisisCard, MatchState } from "./types.ts";
import { nextRng } from "./rng.ts";
import { eraPack } from "./eras.ts";
import { DOSSIERS } from "./dossiers.ts";
import { OPEN_WORLD_DECK } from "./openworld.ts";
import { allPackEvents, pickPackCrisis } from "./content/packLoader.ts";
import { noteThumbPick, pickHeldCrisis } from "./patch4b.ts";
import { beginSunriseTurn, pickSunriseCrisis } from "./sunrise.ts";

// TODO(DELUXE-PASS-2): add the Bible's 12 multipolar global crisis cards word for word. Keep this working deck until that pass.

export const CRISIS_DECK: CrisisCard[] = [
  {
    id: "refinery",
    title: "Refinery Bottleneck",
    body: "A neutral supplier holds a critical input and knows it. Bid high, invent a substitute, or share the scarce crate.",
    source: "crisis",
    choices: [
      { id: "bid", label: "Compete For Contract", hint: "Treasury -6, Industry +5, Trade -2" },
      { id: "sub", label: "Finance Substitutes", hint: "Treasury -4, Industry +2, Import dependence -3" },
      { id: "share", label: "Negotiate Shared Access", hint: "Trade +4, Legitimacy +2, Sovereignty -2" },
    ],
  },
  {
    id: "bond",
    title: "Bond Market Jolt",
    body: "Borrowing costs jump overnight. Cut spending, spend to look credible, or print a patch.",
    source: "crisis",
    choices: [
      { id: "cut", label: "Spending Restraint", hint: "Debt -5, Unrest +3, Treasury +2" },
      { id: "invest", label: "Credible Investment", hint: "Treasury -5, Currency +3, Industry +2" },
      { id: "liquid", label: "Emergency Liquidity", hint: "Currency +4, Debt +4, Legitimacy -2" },
    ],
  },
  {
    id: "port",
    title: "Port Workers' Ultimatum",
    body: "A shipping hub stops and containers become sculpture. Reroute, pay the workers, or wait out the sculpture.",
    source: "crisis",
    choices: [
      { id: "talk", label: "Negotiate", hint: "Legitimacy +3, Trade +2, Treasury -2" },
      { id: "reroute", label: "Reroute Trade", hint: "Trade -3, Treasury -3, Industry holds" },
      { id: "upgrade", label: "Fund Upgrades", hint: "Treasury -6, Trade +4, Industry +2" },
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
      { id: "rates", label: "Raise Rates", hint: "Currency +5, Industry -2" },
      { id: "trade", label: "Emergency Trade Deals", hint: "Trade +4, Currency +2" },
      { id: "retaliate", label: "Economic Restrictions", hint: "Sovereignty +3, Hostility +6" },
    ],
  },
  {
    id: "winter",
    title: "Energy Winter",
    body: "The cold arrives with a bill and the grid starts bargaining. Spend, ration, or dare the blackout.",
    source: "crisis",
    choices: [
      { id: "export", label: "Export Fuel", hint: "Treasury +5, Energy -4, Unrest +3" },
      { id: "save", label: "Keep Reserves Home", hint: "Energy +5, Trade -2" },
      { id: "eff", label: "Emergency Efficiency", hint: "Treasury -4, Energy +3" },
    ],
  },
  {
    id: "loophole",
    title: "Treaty Loophole",
    body: "A technology pact has a sentence nobody meant. Renegotiate the clause, comply, or suspend the pact.",
    source: "crisis",
    choices: [
      { id: "renego", label: "Renegotiate", hint: "Trade +2, Intel +2, Time spent" },
      { id: "comply", label: "Comply", hint: "Legitimacy +3, Compute -2" },
      { id: "suspend", label: "Suspend", hint: "Sovereignty +4, Trade -3" },
    ],
  },
  {
    id: "factory",
    title: "The Factory That Never Opened",
    body: "The ribbon is ready and the machines are not. Delay the ceremony, fake the output, or buy the missing line.",
    source: "crisis",
    choices: [
      { id: "rescue", label: "Rescue It", hint: "Treasury -6, Industry +5" },
      { id: "restruct", label: "Restructure", hint: "Industry +2, Legitimacy -1" },
      { id: "cancel", label: "Cancel", hint: "Legitimacy -4, Treasury +2" },
    ],
  },
  {
    id: "border",
    title: "Border Incident",
    body: "A border post reports incoming fire. Cameras disagree. Capitals do not. Calm the street, hunt the source, or let the rumor run.",
    source: "crisis",
    choices: [
      { id: "reinforce", label: "Reinforce", hint: "Readiness +4, Tension +5" },
      { id: "observe", label: "Seek Observers", hint: "Intel +3, Tension -3" },
      { id: "hotline", label: "Open A Hotline", hint: "Legitimacy +2, Tension -4" },
    ],
  },
  {
    id: "breakthrough",
    title: "Unexpected Breakthrough",
    body: "A lab changes the price of the future overnight. Fund it, race it, or share the patent.",
    source: "crisis",
    choices: [
      { id: "fund", label: "Fund It", hint: "Treasury -5, Compute +5" },
      { id: "steal", label: "Race It", hint: "Intel +3, Compute +3, Legitimacy -3" },
      { id: "share", label: "Share The Patent", hint: "Legitimacy +4, Trade +2" },
    ],
  },
];

export const WWIII_DECK: CrisisCard[] = [
  {
    id: "taiwan-strait",
    title: "Taiwan Strait Insurance Shock",
    body: "War-risk premiums jump after live-fire drills close a shipping lane. Carriers, chip fabs, and grain haulers all wait on the same water. Escort the lane, talk the drill down, or quietly reroute and eat the delay.",
    source: "crisis",
    choices: [
      { id: "escort", label: "Escort The Lane", hint: "Navy out. Tension up. Trade holds." },
      { id: "talk", label: "Press For A Pause", hint: "Hotline first. Allies watch your nerve." },
      { id: "reroute", label: "Reroute And Pay", hint: "Safer water. Slower cargo. Higher prices." },
    ],
  },
  {
    id: "black-sea-grain",
    title: "Black Sea Grain Corridor",
    body: "A corridor that feeds importers is mined, inspected, or politically frozen. Bakeries in three continents do the math before the communique lands. Reopen it, buy replacement cargo, or let the shortage become leverage.",
    source: "crisis",
    choices: [
      { id: "reopen", label: "Force The Corridor Open", hint: "Escorts and inspectors. Risk a clash." },
      { id: "buy", label: "Buy Replacement Cargo", hint: "Treasury down. Shelves steady." },
      { id: "leverage", label: "Hold The Shortage", hint: "Pressure the other capital. Hunger rises." },
    ],
  },
  {
    id: "arctic-cable",
    title: "Arctic Cable Cut",
    body: "A seabed cable goes silent. Banks, radar feeds, and embassy lines fail in the same hour. Repair ships need a quiet sea. Someone already has a suspect and a camera crew.",
    source: "crisis",
    choices: [
      { id: "repair", label: "Guard The Repair Ships", hint: "Restore the line. Spend hulls." },
      { id: "blame", label: "Name A Suspect Now", hint: "Public case. Thin proof. Tension jumps." },
      { id: "quiet", label: "Patch Around It Quietly", hint: "Slower restore. Less theater." },
    ],
  },
  {
    id: "gulf-tanker",
    title: "Gulf Tanker Seizure",
    body: "A loaded tanker is boarded in a choke point. Insurers freeze sailings. Oil desks reprice the week before any navy arrives. Escort, swap crews through a third flag, or answer with a seizure of your own.",
    source: "crisis",
    choices: [
      { id: "escort", label: "Flood The Strait With Escorts", hint: "Deterrence. Costly. Loud." },
      { id: "swap", label: "Broker A Quiet Release", hint: "Pay face. Keep the oil moving." },
      { id: "answer", label: "Seize A Hull In Return", hint: "Tit for tat. The lane gets meaner." },
    ],
  },
  {
    id: "korea-alert",
    title: "Peninsula High Alert",
    body: "Artillery units uncover, markets in Seoul and Tokyo gap down, and both alliances ask whether this is a drill with teeth. Reinforce, open a military hotline, or match the posture and dare the next shot.",
    source: "crisis",
    choices: [
      { id: "reinforce", label: "Reinforce The Line", hint: "Readiness up. The other side notices." },
      { id: "hotline", label: "Open The Military Hotline", hint: "Cool the hour. Look careful, not weak." },
      { id: "match", label: "Match The Posture", hint: "No climb-down. Accident risk rises." },
    ],
  },
  {
    id: "nato-consult",
    title: "Emergency Alliance Consultations",
    body: "An ally invokes emergency talks after a border incident and a cyber hit on a rail hub. Capitals want a joint line by morning. Lead the statement, stall for facts, or keep your powder dry and let someone else own the podium.",
    source: "crisis",
    choices: [
      { id: "lead", label: "Lead The Joint Line", hint: "Alliance cohesion. You own the risk." },
      { id: "facts", label: "Stall For Facts", hint: "Time. Partners get impatient." },
      { id: "dry", label: "Keep Powder Dry", hint: "Freedom of action. Trust slips." },
    ],
  },
  {
    id: "sahel-base",
    title: "Host Nation Base Demand",
    body: "A partner government orders foreign troops off a desert airfield after a coup rumor and a street vote. The runway still matters for drones, medevac, and watching a rival's contractors. Leave clean, renegotiate the lease, or stay and dare the eviction.",
    source: "crisis",
    choices: [
      { id: "leave", label: "Leave Clean", hint: "Legitimacy. Lose the field." },
      { id: "lease", label: "Renegotiate The Lease", hint: "Pay more. Keep a thinner footprint." },
      { id: "stay", label: "Stay And Dare Eviction", hint: "Hold the runway. Burn the partnership." },
    ],
  },
  {
    id: "pr-statehood",
    title: "Puerto Rico Votes For 51st Statehood",
    body: "San Juan votes yes. Congress has the bill, clinics have staff, and island factories already ship to the mainland. Admit the new state, fund a careful handoff, or seat the delegation and keep the transition orderly. Each path can raise output, care, and confidence on both sides.",
    source: "crisis",
    choices: [
      { id: "admit", label: "Admit The 51st State", hint: "GDP, morale, medicine, and factories rise for both." },
      { id: "handoff", label: "Fund A Careful Handoff", hint: "Treasury helps. Stability and output still rise." },
      { id: "parade", label: "Seat The Delegation", hint: "A public welcome. Trade and legitimacy climb." },
    ],
  },
  {
    id: "tool-embargo",
    title: "Chip Tool Embargo Tightens",
    body: "Export licenses for advanced lithography tools stall. Fabs that feed phones, cars, and missiles all share the same bottleneck. Comply and eat the lag, license a narrower set, or race a domestic substitute that is not ready.",
    source: "crisis",
    choices: [
      { id: "comply", label: "Comply And Absorb The Lag", hint: "Alliance discipline. Industry waits." },
      { id: "narrow", label: "License A Narrower Set", hint: "Keep some tools moving. Loophole risk." },
      { id: "race", label: "Race A Domestic Substitute", hint: "Spend now. Yield later." },
    ],
  },
];

function eraFit(state: MatchState, card: CrisisCard): boolean {
  const t = state.turn;
  const seat = state.players[0]?.power || "";
  if (state.era === "ww2") {
    if (card.id === "fall-of-france" || card.id === "battle-of-britain") return t <= 4;
    if (card.id === "pearl-harbor") return t >= 2 && t <= 7;
    if (card.id === "barbarossa-winter") return t >= 2 && t <= 8;
    if (card.id === "stalingrad") return t >= 4;
    if (card.id === "d-day" || card.id === "juno-scheldt") return t >= 6;
    if (card.id === "manhattan") return t >= 5;
    if (card.id === "carrier-gambit") return t >= 3 && ["usa", "jpn", "aus", "uk"].includes(seat);
    if (card.id === "camps-file" || card.id === "katyn-file") return t >= 3;
    return true;
  }
  if (state.era === "revwar") {
    if (card.id === "delaware" || card.id === "franklin" || card.id === "press-war") return t <= 6;
    if (card.id === "arnold") return t >= 3;
    if (card.id === "yorktown") return t >= 6;
    return true;
  }
  if (state.era === "ufo1947") {
    if (card.id === "weather-balloon") return t <= 3;
    if (card.id === "first-contact") return t >= 3;
    return true;
  }
  return true;
}

function crisisScore(state: MatchState, card: CrisisCard): number {
  const actor = state.players[0] ? state.nations[state.players[0].power] : null;
  let score = 1;
  if (!actor) return score;
  if (card.id === "winter" && (actor.energy < 45 || actor.oil < 40)) score += 8;
  if (card.id === "chips" && actor.chips < 45) score += 8;
  if (card.id === "bond" && actor.debt > 70) score += 7;
  if (card.id === "currency" && actor.currency < 45) score += 7;
  if (card.id === "port" && actor.trade < 45) score += 6;
  if (card.id === "factory" && actor.industry < 45) score += 6;
  if (card.id === "refinery" && actor.importDep > 60) score += 5;
  if (card.id === "border" && state.tension >= 62) score += 8;
  if (card.id === "summit" && state.tension >= 48 && state.tension < 78) score += 5;
  if (card.id === "breakthrough" && actor.compute > 60) score += 5;
  if (card.id === "loophole" && actor.techDep > 55) score += 4;
  if (card.id === "coalition" && (state.nations.eu?.cohesion ?? 50) < 45) score += 6;
  if (card.id.startsWith("dossier-") && (actor.intel >= 50 || actor.hidden.length > 0)) score += 4;
  if (card.id === "taiwan-strait" && (state.tension >= 42 || actor.chips < 50 || actor.trade < 50)) score += 7;
  if (card.id === "black-sea-grain" && (actor.food < 50 || actor.grain < 45 || state.globalTrade < 55)) score += 7;
  if (card.id === "arctic-cable" && (actor.intel < 50 || actor.compute > 55)) score += 6;
  if (card.id === "gulf-tanker" && (actor.oil < 50 || state.tension >= 40)) score += 7;
  if (card.id === "korea-alert" && state.tension >= 48) score += 7;
  if (card.id === "nato-consult" && (state.nations.eu?.cohesion ?? 50) < 55) score += 6;
  if (card.id === "sahel-base" && (actor.intel >= 45 || actor.air >= 50)) score += 5;
  if (card.id === "tool-embargo" && (actor.chips < 50 || actor.techDep > 50)) score += 7;
  if (state.era === "modern" && WWIII_DECK.some((c) => c.id === card.id)) score += 3;
  if ((state.era === "modern" || state.era === "openworld") && card.id === "pr-statehood" && state.nations.pri && !state.nations.pri.allies?.includes("usa")) score += 12;
  if (state.era === "openworld") {
    if (card.id === "port" && actor.trade < 52) score += 4;
    if (card.id === "winter" && actor.energy < 50) score += 4;
    if (card.id === "factory" && actor.industry < 52) score += 4;
    if (card.id === "refinery" && actor.oil < 50) score += 4;
    if (OPEN_WORLD_DECK.some((c) => c.id === card.id) && state.turn >= 4) score += 3;
    if (card.id === "ow-regional-boom" && Object.values(state.nations).some((n) => n.kind === "neutral" && n.industry >= 64)) score += 5;
    if (card.id === "ow-domino" && (state.tension >= 55 || !!state.battle)) score += 5;
    if (card.id === "ow-cartel" && (actor.oil < 50 || actor.food < 50 || actor.chips < 50)) score += 4;
  }
  const lean = state.campaignId || "";
  if ((lean.includes("dollar") || lean.includes("banker") || lean.includes("money")) && ["bond", "currency", "factory"].includes(card.id)) score += 6;
  if ((lean.includes("blackout") || lean.includes("barrel") || lean.includes("silicon")) && ["winter", "chips", "refinery"].includes(card.id)) score += 6;
  if ((lean.includes("war") || lean.includes("dead") || lean.includes("summit")) && ["border", "summit", "loophole"].includes(card.id)) score += 6;
  if (state.lastOrders?.some((seat) => seat.orders.some((o) => ["strike", "air", "navy", "blockade", "missile"].includes(o.type))) && ["border", "summit"].includes(card.id)) score += 5;
  if (state.lastOrders?.some((seat) => seat.orders.some((o) => o.type === "sanction" || o.type === "tariff")) && ["currency", "port", "bond"].includes(card.id)) score += 5;
  return score;
}

export function pickCrisis(state: MatchState, shownTurn = state.turn, skipHeld = false): CrisisCard {
  beginSunriseTurn(state, shownTurn);
  if (!skipHeld) {
    const held = pickHeldCrisis(state, shownTurn);
    if (held) return cloneCrisis(held);
  }
  const sunrise = pickSunriseCrisis(state, shownTurn);
  if (sunrise) return cloneCrisis(sunrise);
  if (state.era === "ww2" || state.era === "revwar" || state.era === "ufo1947") {
    const packed = pickPackCrisis(state, shownTurn);
    if (packed && nextRng(state) < 0.45) {
      const event = allPackEvents().find((row) => row.id === packed.id);
      if (event) noteThumbPick(state, event, shownTurn);
      return cloneCrisis(packed);
    }
    const deck = eraPack(state.era).crises;
    const fit = deck.filter((c) => eraFit(state, c));
    const pool = fit.length ? fit : deck;
    if (pool.length) return cloneCrisis(pool[Math.floor(nextRng(state) * pool.length)]);
  }
  const packed = pickPackCrisis(state, shownTurn);
  if (packed && nextRng(state) < 0.62) {
    const event = allPackEvents().find((row) => row.id === packed.id);
    if (event) noteThumbPick(state, event, shownTurn);
    return cloneCrisis(packed);
  }
  let pool = [...CRISIS_DECK];
  if (state.era === "modern") pool = pool.concat(WWIII_DECK);
  if (state.era === "openworld") {
    pool = pool.concat(WWIII_DECK);
    if (state.turn >= 4) pool = pool.concat(OPEN_WORLD_DECK);
  }
  const actor = state.players[0]?.power;
  const intel = actor ? state.nations[actor]?.intel ?? 50 : 50;
  const hiddenHeat = Object.values(state.nations).some((n) => n.hidden.length > 0);
  if (intel >= 42 || hiddenHeat || (state.heat ?? 18) >= 36) pool = pool.concat(DOSSIERS);
  const flash = !!state.flashpoint;
  const openSpin = state.era === "openworld" && state.turn >= 4;
  if (state.shark || flash) {
    const wild = pool.filter((c) => ["border", "breakthrough", "summit", "coalition", "loophole", "taiwan-strait", "korea-alert", "gulf-tanker"].includes(c.id) || c.id.startsWith("dossier-") || (openSpin && c.id.startsWith("ow-")));
    if (wild.length) pool = wild;
    state.flashpoint = false;
  } else if ((state.heat ?? 18) < 40) {
    const calm = pool.filter((c) => ["bond", "port", "chips", "currency", "winter", "factory", "loophole", "tool-embargo", "black-sea-grain", "pr-statehood"].includes(c.id) || c.id.startsWith("dossier-") || (openSpin && c.id.startsWith("ow-")));
    if (calm.length) pool = calm;
  }
  const ranked = pool.map((card) => ({ card, score: crisisScore(state, card) })).sort((a, b) => b.score - a.score);
  const top = ranked[0]?.score ?? 1;
  const band = state.era === "openworld" && state.turn >= 4 ? 4 : 2;
  const fit = ranked.filter((row) => row.score >= Math.max(1, top - band)).map((row) => row.card);
  const pick = (fit.length ? fit : pool)[Math.floor(nextRng(state) * (fit.length ? fit.length : pool.length))];
  return cloneCrisis(pick);
}

export function cloneCrisis(card: CrisisCard): CrisisCard {
  return { ...card, choices: card.choices.map((c) => ({ ...c })) };
}
