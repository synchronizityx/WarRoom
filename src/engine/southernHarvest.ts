import type { CrisisCard, MatchState } from "./types.ts";
import harvestTurns from "./content/packs/southernHarvestTurns.json";
import harvestConfig from "./content/packs/southernHarvest.json";

type HarvestTurn = {
  turn: number;
  title: string;
  brief: string;
  choices: { label: string; hint: string }[];
  ticker: string;
};

const TURNS = harvestTurns as HarvestTurn[];

function clamp100(n: number) {
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function stampHarvest(state: MatchState) {
  if (state.harvest) return;
  const start = (harvestConfig as { startingResources: MatchState["harvest"] }).startingResources!;
  state.harvest = { ...start };
}

export function harvestCrisis(turn: number): CrisisCard | null {
  const row = TURNS.find((t) => t.turn === turn);
  if (!row) return null;
  return {
    id: `harvest-${turn}`,
    title: row.title,
    body: `${row.brief} · ${row.ticker}`,
    source: "campaign",
    choices: row.choices.map((c, i) => ({ id: `h${i + 1}`, label: c.label, hint: c.hint })),
  };
}

function applyHint(state: MatchState, hint: string) {
  stampHarvest(state);
  const bag = state.harvest!;
  const map: Record<string, keyof NonNullable<MatchState["harvest"]>> = {
    treasury: "treasury",
    stability: "stability",
    confidence: "publicConfidence",
    industry: "industry",
    agriculture: "agriculture",
    exports: "exports",
    infrastructure: "infrastructure",
    trade: "tradeAccess",
    debt: "debtPressure",
  };
  for (const part of hint.split(",")) {
    const m = part.trim().match(/^([A-Za-z]+)\s*([+-]\d+)/);
    if (!m) continue;
    const field = map[m[1].toLowerCase()];
    if (!field) continue;
    bag[field] = clamp100(bag[field] + Number(m[2]));
  }
  bag.treasury = Math.max(0, bag.treasury);
}

export function applyHarvestChoice(state: MatchState, choiceId: string) {
  const card = harvestCrisis(state.turn);
  const choice = card?.choices.find((c) => c.id === choiceId) || card?.choices[0];
  if (!choice) return;
  const cost = choice.hint.match(/Treasury\s*-(\d+)/i);
  stampHarvest(state);
  if (cost && state.harvest!.treasury < Number(cost[1])) {
    state.headlines = ["Okay, let's see what happens. The treasury is thin, so the cheaper path lands.", ...state.headlines].slice(0, 3);
    applyHint(state, card!.choices[card!.choices.length - 1].hint);
    return;
  }
  applyHint(state, choice.hint);
  const nation = state.nations[state.players[0].power];
  if (nation && state.harvest) {
    nation.treasury = state.harvest.treasury;
    nation.industry = state.harvest.industry;
    nation.grain = state.harvest.agriculture;
    nation.trade = state.harvest.exports;
    nation.debt = state.harvest.debtPressure;
    nation.legitimacy = state.harvest.stability;
  }
  state.headlines = [card?.body || choice.label, choice.label, ...state.headlines].slice(0, 3);
}

export function harvestEnding(state: MatchState) {
  stampHarvest(state);
  const h = state.harvest!;
  if (h.agriculture >= 78 && h.exports >= 65 && h.industry >= 55 && h.stability >= 65 && h.debtPressure <= 65) return "Southern Renaissance";
  if (h.exports >= 65 && h.tradeAccess >= 65 && h.stability >= 55) return "Export Powerhouse";
  if (h.agriculture >= 75 && h.stability >= 55) return "Stable Harvest";
  return "Missed Opportunity";
}

export function simulateHarvest(path: number[]) {
  const state = {
    harvest: undefined,
    turn: 1,
    players: [{ power: "arg" }],
    nations: { arg: { treasury: 55, industry: 45, grain: 75, trade: 48, debt: 65, legitimacy: 60 } },
    headlines: [] as string[],
  } as unknown as MatchState;
  stampHarvest(state);
  for (let turn = 1; turn <= 18; turn++) {
    state.turn = turn;
    if (turn === 7 && state.harvest!.infrastructure >= 48) {
      state.harvest!.exports = clamp100(state.harvest!.exports + 3);
      state.harvest!.treasury = clamp100(state.harvest!.treasury + 2);
    }
    applyHarvestChoice(state, `h${(path[turn - 1] || 0) + 1}`);
  }
  return { resources: state.harvest, ending: harvestEnding(state) };
}
