import type { Difficulty, MatchState, Order, PowerId } from "./types.ts";
import { nextRng } from "./rng.ts";

const ACTIONS: Order["type"][] = [
  "tariff",
  "sanction",
  "invest",
  "energy",
  "compute",
  "mobilize",
  "negotiate",
  "aid",
  "intel",
  "rates",
  "stimulus",
  "research",
];

function rivalOf(state: MatchState, me: PowerId): PowerId {
  const other = state.players.find((p) => p.power !== me);
  return other?.power || Object.keys(state.nations).find((id) => id !== me) || me;
}

function score(state: MatchState, me: PowerId, order: Order, difficulty: Difficulty): number {
  const self = state.nations[me];
  const foe = state.nations[rivalOf(state, me)];
  let s = 0;
  if (order.type === "invest" && self.industry < 55) s += 8;
  if (order.type === "energy" && self.energy < 50) s += 9;
  if (order.type === "compute" && self.compute < foe.compute) s += 7;
  if (order.type === "rates" && self.currency < 50) s += 8;
  if (order.type === "stimulus" && self.prosperity < 45) s += 6;
  if (order.type === "tariff" && foe.industry > self.industry) s += 6;
  if (order.type === "sanction" && state.hostility > 40) s += 5;
  if (order.type === "mobilize" && state.tension > 50) s += 7;
  if (order.type === "negotiate" && state.tension > 70) s += 8;
  if (order.type === "aid") s += 3;
  if (order.type === "intel" && self.intel < foe.intel) s += 5;
  if (order.type === "research") s += 4;
  if (difficulty === "low") s += nextRng(state) * 10;
  if (difficulty === "medium") s += nextRng(state) * 4;
  if (difficulty === "high") {
    if (foe.currency < 50 && order.type === "sanction") s += 6;
    if (foe.readiness > self.readiness && order.type === "mobilize") s += 6;
    if (self.debt > 70 && order.type === "stimulus") s -= 4;
    if (state.tension > 80 && order.type === "strike") s += 5;
  }
  return s;
}

export function chooseAiOrders(state: MatchState, me: PowerId, difficulty: Difficulty): Order[] {
  const rival = rivalOf(state, me);
  const neutrals = Object.values(state.nations).filter((n) => n.kind === "neutral");
  const targetNeutral = neutrals[Math.floor(nextRng(state) * neutrals.length)]?.id;
  const candidates: Order[] = ACTIONS.map((type) => ({
    type,
    target: type === "aid" || type === "mediate" ? targetNeutral : rival,
    amount: 10,
  }));
  if (difficulty !== "low" && state.tension > 60 && ((state.heat ?? 18) >= 42 || state.shark)) {
    candidates.push({ type: "strike", target: rival });
    candidates.push({ type: "blockade", target: rival });
    candidates.push({ type: "drones", target: rival });
    candidates.push({ type: "air", target: rival });
  }
  if (difficulty === "high" && state.tension > 45) {
    candidates.push({ type: "cyberwar", target: rival });
    candidates.push({ type: "defend", target: me });
  }
  const crisis = state.seatCrises?.[me] || state.crisis;
  if (crisis) {
    const pick =
      difficulty === "high"
        ? crisis.choices[0]
        : crisis.choices[Math.floor(nextRng(state) * crisis.choices.length)];
    return [{ type: "choice", cardId: crisis.id, choiceId: pick.id, label: pick.label }];
  }
  const ranked = candidates
    .map((o) => ({ o, s: score(state, me, o, difficulty) }))
    .sort((a, b) => b.s - a.s || a.o.type.localeCompare(b.o.type));
  const n = difficulty === "low" ? 1 : difficulty === "medium" ? 2 : 3;
  const picked: Order[] = [];
  for (const row of ranked) {
    if (picked.length >= n) break;
    if (!picked.some((p) => p.type === row.o.type)) picked.push(row.o);
  }
  return picked;
}
