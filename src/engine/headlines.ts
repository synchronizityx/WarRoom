import type { MatchState, NationId, Order, PowerId } from "./types.ts";
import { leaderHonorific } from "../client/leaders.ts";

// TODO(DELUXE-PASS-2): Appendix D headline fixes D-22 through D-28, including peaceful-move templates and no filler lines.

function tag(state: MatchState, id?: NationId) {
  if (!id) return "A RIVAL";
  return (state.nations[id]?.short || id).toUpperCase();
}

function liveActor(state: MatchState, id?: NationId) {
  if (!id) return "A RIVAL";
  if (state.era === "modern" || state.era === "openworld") {
    return leaderHonorific(id, state.era).toUpperCase();
  }
  return tag(state, id);
}

function orderLine(state: MatchState, power: PowerId, order: Order): string {
  const self = liveActor(state, power);
  const foe = tag(state, order.target || state.players.find((p) => p.power !== power)?.power);
  if (order.type === "choice") {
    const choice = state.crisis?.choices.find((c) => c.id === order.choiceId);
    const title = state.crisis?.title || "CRISIS";
    return `${self} ANSWERS ${title.toUpperCase()}: ${(choice?.label || order.label || "A HARD CHOICE").toUpperCase()}.`;
  }
  if (state.era === "ufo1947") {
    const ufo: Record<string, string> = {
      negotiate: `PENTAGON INSISTS 400-FOOT GLOWING DISC IS ORDINARY WEATHER BALLOON.`,
      cultural: `${self} BRIBES THE TABLOIDS. TOMORROW'S PAPER CALLS IT SWAMP GAS.`,
      research: `${self} OPENS THE SAUCER. THE WRENCH IS NOT FROM THIS PLANET.`,
      intel: `${self} OPENS HANGAR 18. THE NIGHT SHIFT ASKS FOR HAZARD PAY.`,
      defend: `${self} DEPLOYS TIN-FOIL JAMMERS. FASHION AND AIR DEFENSE, SOMEHOW.`,
      air: `${self} SENDS INTERCEPT JETS AFTER ${foe}. THE SKY FILES A COMPLAINT.`,
      meat: `${foe} REPORTS MISSING RANCHERS. THE SHERIFF CALLS IT WEATHER. THE COWS ARE GONE TOO.`,
      strike: `${self} RECOVERS THE WRECK. THE RANCHERS KEEP THE PHOTO.`,
      blockade: `${self} LOCKS THE COUNTY. RUMORS DO NOT NEED ROADS.`,
      space: `${self} LISTENS TO THE SKY. THE SKY LISTENS BACK.`,
    };
    if (ufo[order.type]) return ufo[order.type];
  }
  const lines: Record<string, string> = {
    grain: `${self} OPENS THE GRAIN LANES. ${foe} SILOS AND SHELVES FEEL THE SHORTAGE.`,
    invest: `${self} POURS CREDIT INTO FACTORIES. THE TREASURY TAKES THE HIT.`,
    intel: `${self} AUDITS THE BOARD. A HIDDEN LEVER MAY SURFACE.`,
    defend: `${self} THICKENS THE AIR SHIELD. THE OFFENSIVE WAITS.`,
    negotiate: `${self} OFFERS TALKS WITH ${foe}. TENSION HAS TO GIVE SOMEWHERE.`,
    aid: `${self} SHIPS AID TO ${foe}. GOLD LEAVES, LEAN FOLLOWS.`,
    meds: `${self} SHIPS MEDICINE. ${foe} CLINICS WATCH THE TRUCKS.`,
    raise: `${self} RUSHES NEW FORMATIONS ONTO THE LINE. THE YARD DOES NOT WAIT.`,
    strike: `${self} LAUNCHES A GROUND OFFENSIVE AGAINST ${foe}.`,
    air: `${self} STRIKES ${foe} FROM THE AIR. SHOPS AND RUNWAYS FLINCH.`,
    blockade: `${self} BLOCKADES ${foe}. CARGO STARTS TAKING THE LONG WAY.`,
    navy: `${self} SENDS THE FLEET TOWARD ${foe}. TRADE FEELS THE HULLS.`,
    sanction: `${self} FREEZES ${foe} SETTLEMENTS. THE CURRENCY STRAINS.`,
    cyberwar: `${self} BLACKS OUT ${foe} GRIDS. ATTRIBUTION STAYS MUDDY.`,
    drones: `${self} DRONES ${foe}. CHEAP PRESSURE, LOUD POLITICS.`,
    sof: `${self} RUNS A QUIET HIT ON ${foe}. DENIABILITY LEAKS.`,
    gold: `${self} MOVES GOLD AGAINST ${foe}. THE VAULT TALKS.`,
    reserves: `${self} CALLS UP RESERVES. STABILITY PAYS THE BILL.`,
    missiledef: `${self} RAISES A MISSILE UMBRELLA. THE BILL IS UGLY.`,
    satrecon: `${self} SWEEPS ${foe} FROM ORBIT. THE PICTURE SHARPENS.`,
  };
  if (order.type === "regime") return `${self} ATTEMPTS A GOVERNMENT TRANSITION${order.choiceId ? `: ${order.choiceId.replace(/_/g, " ").toUpperCase()}` : ""}.`;
  if (order.type === "wildcard") return `${self} VOTES ${(order.choiceId || "NO").toUpperCase()} ON THE WILDCARD.`;
  if (order.type === "raise") return `${self} RUSHES NEW FORMATIONS ONTO THE LINE.`;
  if (order.type === "invest") return `${self} POURS CREDIT INTO FACTORIES. THE TREASURY TAKES THE HIT.`;
  return lines[order.type] || `${self} MOVES ON ${foe}: ${(order.label || order.type).replace(/_/g, " ").toUpperCase()}.`;
}

function deltaLine(state: MatchState, nationId: NationId, field: string, from: number, to: number) {
  const diff = Math.round(to - from);
  const dir = diff >= 0 ? "RISES" : "DROPS";
  return `${tag(state, nationId)} ${field.toUpperCase()} ${dir} ${Math.abs(diff)}.`;
}

export function buildHeadlines(state: MatchState, seats: { power: PowerId; orders: Order[] }[]): string[] {
  const lines: string[] = [];
  const used = new Set<string>();
  const push = (line: string) => {
    const clean = line.replace(/\s+/g, " ").trim();
    if (!clean || used.has(clean) || /BOARD MOVES|SOMEONE WILL CALL IT STRATEGY|TURN \d+ CLOSES|GLOBAL TRADE READS/i.test(clean)) return;
    used.add(clean);
    lines.push(clean);
  };

  if (state.battle) {
    const lost = state.battle.defenderTroopsLost ? ` ${tag(state, state.battle.defender)} LOSES ${state.battle.defenderTroopsLost}K TROOPS.` : "";
    push(`${liveActor(state, state.battle.attacker)} STRIKES ${tag(state, state.battle.defender)}. ${state.battle.verdict.toUpperCase()}.${lost}`);
  } else if (state.crisis) {
    push(`${state.crisis.title.toUpperCase()} HITS THE BOARD AFTER THIS TURN'S MOVES.`);
  }
  const actor = state.players[0] ? state.nations[state.players[0].power] : null;
  if (actor && actor.oil < 35) push(`${tag(state, actor.id)} OIL SITS AT ${Math.round(actor.oil)}. FACTORIES AND FLEETS FEEL THE BARREL.`);
  if (actor && actor.food < 35) push(`${tag(state, actor.id)} FOOD SITS AT ${Math.round(actor.food)}. SHELVES AND STREETS NOTICE FIRST.`);

  const ranked = state.log
    .filter((e) => e.turn === state.turn && e.visibility === "public" && e.deltas[0])
    .map((e) => ({ e, mag: Math.abs(e.deltas[0].to - e.deltas[0].from) }))
    .sort((a, b) => b.mag - a.mag);
  if (ranked[0]) {
    const d = ranked[0].e.deltas[0];
    push(deltaLine(state, d.nationId, d.field, d.from, d.to));
  }

  const first = seats[0]?.orders.find((o) => o.type !== "choice") || seats[0]?.orders[0];
  if (first && seats[0]) push(orderLine(state, seats[0].power, first));
  const second = seats[1]?.orders.find((o) => o.type !== "choice") || seats[1]?.orders[0];
  if (second && seats[1]) push(orderLine(state, seats[1].power, second));

  for (const seat of seats) {
    for (const order of seat.orders) push(orderLine(state, seat.power, order));
  }
  for (const { e } of ranked.slice(1)) {
    const d = e.deltas[0];
    push(deltaLine(state, d.nationId, d.field, d.from, d.to));
    if (lines.length >= 3) break;
  }
  if (lines.length < 3) {
    const trade = Math.round(state.globalTrade);
    const heat = Math.round(state.tension);
    if (state.wildcard) push(`A WILDCARD POLICY IS STILL ON THE TABLE. VOTES ARE SECRET.`);
    else if (state.battle) push(`${tag(state, state.battle.attacker)} AND ${tag(state, state.battle.defender)} ARE STILL COUNTING THE DAMAGE.`);
    else if (heat >= 70) push(`TENSION SITS AT ${heat}. TRADE READS ${trade}. NOBODY CALLS IT CALM.`);
    else push(`WORLD TRADE NOW READS ${trade}. THE BOARD IS STILL MOVING.`);
  }
  return lines.slice(0, 3);
}
