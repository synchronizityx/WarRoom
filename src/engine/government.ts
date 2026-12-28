import { bump } from "./nations.ts";
import { emit, factor } from "./log.ts";
import { clamp } from "./rng.ts";
import type { EraId, MatchState, Nation, NationId, Order } from "./types.ts";

export type GovId =
  | "republic"
  | "democracy"
  | "constitutional_monarchy"
  | "monarchy"
  | "dictatorship"
  | "communist"
  | "fascist"
  | "theocracy"
  | "junta"
  | "anarchy";

export const GOV_TYPES: { id: GovId; label: string; blurb: string }[] = [
  { id: "republic", label: "REPUBLIC", blurb: "Elected offices, written limits, noisy legislatures." },
  { id: "democracy", label: "DEMOCRACY", blurb: "Ballots decide. Coalitions and courts do the rest." },
  { id: "constitutional_monarchy", label: "CONSTITUTIONAL MONARCHY", blurb: "A crown under a constitution. Ceremony with a budget." },
  { id: "monarchy", label: "MONARCHY", blurb: "One house claims the state. Succession becomes policy." },
  { id: "dictatorship", label: "DICTATORSHIP", blurb: "One office, fewer arguments, more secret police." },
  { id: "communist", label: "COMMUNIST STATE", blurb: "Party, plan, and a very large personnel file." },
  { id: "fascist", label: "FASCIST STATE", blurb: "Nation, myth, and the street as a weapon. Historically catastrophic." },
  { id: "theocracy", label: "THEOCRACY", blurb: "Law wears a pulpit. Dissent becomes heresy." },
  { id: "junta", label: "MILITARY JUNTA", blurb: "The barracks writes the constitution in pencil." },
  { id: "anarchy", label: "ANARCHY", blurb: "No center holds. Local power, global headaches." },
];

const BORN: Record<string, GovId> = {
  usa: "republic",
  prc: "communist",
  rus: "dictatorship",
  eu: "democracy",
  india: "democracy",
  jpn: "constitutional_monarchy",
  isr: "democracy",
  can: "constitutional_monarchy",
  aus: "constitutional_monarchy",
  gbr: "constitutional_monarchy",
  uk: "constitutional_monarchy",
  fra: "republic",
  deu: "democracy",
  ger: "fascist",
  ussr: "communist",
  ita: "fascist",
  china: "republic",
  irn: "theocracy",
  sau: "monarchy",
  egy: "dictatorship",
  tur: "republic",
  che: "democracy",
  nor: "constitutional_monarchy",
  swe: "constitutional_monarchy",
  irl: "republic",
  bra: "democracy",
  nga: "democracy",
  kor: "democracy",
  kaz: "dictatorship",
  patriots: "republic",
  crown: "monarchy",
  loyal: "monarchy",
};

export function bornGovFor(id: string): GovId {
  return BORN[id] || "republic";
}

export function govLabel(id?: string) {
  return GOV_TYPES.find((g) => g.id === id)?.label || (id || "REPUBLIC").replace(/_/g, " ").toUpperCase();
}

/** WWIII and Open World. WWII / 1776 / 1947 stay locked.
 *  TODO(DELUXE-PASS-2): collapse the 10 live types to the Bible's exact 8 and add the full review-risk drawer. */
export function govSwitchAllowed(era?: EraId | string, flag?: boolean) {
  if (era === "ww2" || era === "revwar" || era === "ufo1947") return false;
  if (era === "openworld") return true;
  if (era === "modern") return !!flag;
  return false;
}

export function stampGovernments(nations: Record<string, Nation>, era?: EraId | string) {
  for (const n of Object.values(nations)) {
    const born = era === "ww2" && n.id === "ger" ? "fascist"
      : era === "ww2" && n.id === "ussr" ? "communist"
      : era === "ww2" && n.id === "ita" ? "fascist"
      : era === "ww2" && (n.id === "uk" || n.id === "can" || n.id === "aus") ? "constitutional_monarchy"
      : era === "revwar" && n.id === "crown" ? "monarchy"
      : era === "revwar" && n.id === "patriots" ? "republic"
      : bornGovFor(n.id);
    const stampedRepublic = (!n.bornGov || n.bornGov === "republic") && (!n.gov || n.gov === "republic");
    if (!n.bornGov || (stampedRepublic && born !== "republic")) n.bornGov = born;
    if (!n.gov || (stampedRepublic && born !== "republic")) n.gov = born;
  }
}

export function regimeDifficulty(nation: Nation, to: GovId) {
  const born = (nation.bornGov || bornGovFor(nation.id)) as GovId;
  const mismatch = born === to ? 8 : radicalShift(born, to) ? 34 : 18;
  const legitimacy = 70 - (nation.legitimacy || 50);
  const unrest = (nation.unrest || 20) * 0.35;
  const purse = (55 - (nation.treasury || 50)) * 0.15;
  const cohesion = (60 - (nation.cohesion || 60)) * 0.2;
  return clamp(Math.round(mismatch + legitimacy * 0.4 + unrest + purse + cohesion), 8, 92);
}

function radicalShift(from: GovId, to: GovId) {
  const aut = new Set<GovId>(["monarchy", "dictatorship", "communist", "fascist", "theocracy", "junta"]);
  const lib = new Set<GovId>(["republic", "democracy", "constitutional_monarchy"]);
  if (to === "anarchy") return true;
  if (from === "anarchy") return true;
  return (aut.has(from) && lib.has(to)) || (lib.has(from) && aut.has(to));
}

export function reviewRisks(nation: Nation, to: GovId) {
  const diff = regimeDifficulty(nation, to);
  const lines = [
    `Institutional fit vs ${govLabel(nation.bornGov || nation.gov)}: ${diff > 50 ? "hard" : diff > 28 ? "uneasy" : "plausible"}.`,
    `Public support and legitimacy: ${Math.round(nation.legitimacy || 50)}. Factions will split.`,
    `Markets and allies will reprice the experiment. Collapse is not automatic — nor is success.`,
  ];
  if (diff > 60) lines.push("High revolt, refugee, and secession risk if you cannot hold the center.");
  else if (to === "anarchy") lines.push("Local power fills the vacuum. Neighbors will not like the spillover.");
  else lines.push("Sustained legitimacy and reform can still make the new order stick.");
  return { difficulty: diff, lines };
}

export function applyRegimeOrder(state: MatchState, power: NationId, toRaw?: string) {
  if (!govSwitchAllowed(state.era, state.govSwitch)) {
    emit(state, {
      kind: "lock",
      title: "HISTORICAL GOVERNMENT LOCK",
      body: "This era keeps its authentic governments. You still fight, deal, and change alliances — not the regime type.",
      nationIds: [power],
      causes: [],
      factors: [factor("historical lock", 0, "background")],
      visibility: "public",
      deltas: [],
    });
    return;
  }
  const self = state.nations[power];
  const to = (GOV_TYPES.some((g) => g.id === toRaw) ? toRaw : "republic") as GovId;
  if (!self || self.gov === to) return;
  const from = (self.gov || self.bornGov || bornGovFor(self.id)) as GovId;
  const diff = regimeDifficulty(self, to);
  self.gov = to;
  const name = self.name.toUpperCase();
  const label = govLabel(to);
  const spectacle = to === "monarchy"
    ? `BREAKING: ${name} CROWNS FIRST EMPEROR!`
    : to === "anarchy"
      ? `BREAKING: ${name} DECLARES THERE IS NO CENTER.`
      : `BREAKING: ${name} BECOMES A ${label}.`;
  state.headlines = [spectacle, ...(state.headlines || [])].slice(0, 6);

  const legitHit = Math.round(6 + diff * 0.22);
  const marketHit = Math.round(4 + diff * 0.12);
  const unrestHit = Math.round(5 + diff * 0.18);
  bump(self, "legitimacy", -legitHit);
  bump(self, "currency", -marketHit);
  bump(self, "unrest", unrestHit);
  bump(self, "cohesion", -Math.round(4 + diff * 0.1));
  if (self.factions[0]) self.factions[0].support = clamp(self.factions[0].support - 12, 5, 95);
  if (self.factions[1]) self.factions[1].support = clamp(self.factions[1].support + 8, 5, 95);

  for (const other of Object.values(state.nations)) {
    if (other.id === self.id) continue;
    const lean = other.lean[power] || 40;
    const allied = self.allies.includes(other.id) || other.allies.includes(self.id);
    if (allied) {
      other.lean[power] = clamp(lean - Math.round(6 + diff * 0.08));
    } else if (other.kind === "neutral") {
      other.lean[power] = clamp(lean - Math.round(3 + diff * 0.05));
    }
  }

  const neighbor = Object.values(state.nations).find((n) => n.id !== self.id && (n.id === "can" || n.id === "eu" || n.id === "gbr" || n.kind === "neutral"));
  const follow = [
    `${Math.max(2, Math.round(diff / 18))} REGIONS REJECT THE NEW ${label}.`,
    neighbor ? `${neighbor.name.toUpperCase()} OFFERS TO MEDIATE THE ${self.short} CONSTITUTIONAL CRISIS.` : `${self.short} ALLIES ASK FOR CLARIFICATION, THEN FOR DISTANCE.`,
  ];
  state.headlines = [spectacle, ...follow].slice(0, 3);

  emit(state, {
    kind: "regime",
    title: spectacle,
    body: `${self.name} attempts a ${govLabel(from)} to ${label} transition. Difficulty ${diff}. Institutions, markets, and allies react — collapse is not scripted.`,
    nationIds: [self.id],
    causes: ["regime"],
    factors: [factor("transition difficulty", diff, "direct")],
    visibility: "public",
    deltas: [],
  });

  state.delayed.push({
    turn: state.turn + 1,
    eventId: `regime-${self.id}`,
    apply: "regime",
    nationId: self.id,
    field: "legitimacy",
    delta: -Math.round(diff * 0.08),
    title: `${self.short} TRANSITION WEEK`,
    body: "Factions test the new rules. The experiment is still live.",
  });
  state.delayed.push({
    turn: state.turn + 2,
    eventId: `regime2-${self.id}`,
    apply: "regime",
    nationId: self.id,
    field: "unrest",
    delta: 0,
    title: `${self.short} SECOND WEEK`,
    body: "Either the institutions hold, or they don't.",
  });
}

export function tickRegime(state: MatchState, fx: MatchState["delayed"][number]) {
  const n = state.nations[fx.nationId];
  if (!n) return;
  const to = (n.gov || "republic") as GovId;
  const diff = regimeDifficulty(n, to);
  const holding = (n.legitimacy || 50) >= 42 && (n.unrest || 0) < 72 && (n.cohesion || 50) > 28;
  if (fx.turn === state.turn && fx.title.includes("SECOND")) {
    if (holding) {
      bump(n, "legitimacy", 8);
      bump(n, "reform", 10);
      bump(n, "unrest", -8);
      n.bornGov = n.bornGov; // keep original born type — the scar remains
      const line = `${n.name.toUpperCase()} ${govLabel(to)} HOLDS AFTER A BRUISING TRANSITION.`;
      state.headlines = [line, ...(state.headlines || [])].slice(0, 3);
      emit(state, {
        kind: "regime",
        title: line,
        body: "Sustained legitimacy and reform made an unconventional government stick. It was never free.",
        nationIds: [n.id],
        causes: [fx.eventId],
        factors: [factor("institutional hold", 8, "delayed")],
        visibility: "public",
        deltas: [],
      });
    } else {
      const yacht = to === "monarchy" && n.id === "usa";
      const line = yacht
        ? "AMERICAN MONARCHY COLLAPSES AFTER CONGRESS REFUSES TO FUND ROYAL YACHT."
        : `${n.name.toUpperCase()} ${govLabel(to)} COLLAPSES. THE OLD FORMS CRAWL BACK, BATTERED.`;
      n.gov = n.bornGov || bornGovFor(n.id);
      bump(n, "legitimacy", -10);
      bump(n, "unrest", 12);
      bump(n, "treasury", -8);
      bump(n, "food", -6);
      spillRefugees(state, n);
      state.headlines = [line, ...(state.headlines || [])].slice(0, 3);
      emit(state, {
        kind: "regime",
        title: line,
        body: "The transition outran the institutions. Humanitarian and market costs land on neighbors too.",
        nationIds: [n.id],
        causes: [fx.eventId],
        factors: [factor("failed transition", diff, "delayed")],
        visibility: "public",
        deltas: [],
      });
    }
    return;
  }
  bump(n, "unrest", Math.round(3 + diff * 0.05));
  bump(n, "currency", -3);
  if ((n.unrest || 0) > 55) spillRefugees(state, n);
}

function spillRefugees(state: MatchState, source: Nation) {
  const neighbors = Object.values(state.nations)
    .filter((n) => n.id !== source.id)
    .sort((a, b) => Math.abs(a.lon - source.lon) + Math.abs(a.lat - source.lat) - (Math.abs(b.lon - source.lon) + Math.abs(b.lat - source.lat)))
    .slice(0, 3);
  for (const n of neighbors) {
    bump(n, "unrest", 4);
    bump(n, "food", -3);
    bump(n, "treasury", -2);
  }
}

export function stripIllegalRegimeOrders(state: MatchState, orders: Order[]) {
  if (govSwitchAllowed(state.era, state.govSwitch)) return orders;
  return orders.filter((o) => o.type !== "regime");
}
