import { emit } from "./log.ts";
import { clamp, nextRng } from "./rng.ts";
import type { MatchState, Nation } from "./types.ts";

const ANOMALIES = [
  { id: "missing-signature", title: "A MAJOR AGREEMENT CARRIES AN UNREMEMBERED SIGNATURE", body: "Counsel calls the authorization ordinary. Two ministries disagree." },
  { id: "empty-office", title: "AN INFLUENTIAL OFFICIAL LEAVES PUBLIC LIFE BEFORE A POLICY REVERSAL", body: "The office is empty. The new line is already in the briefing books." },
  { id: "impossible-merger", title: "TWO RIVAL FIRMS COMBINE STRATEGIC ASSETS OVERNIGHT", body: "Advisors call it a routine consolidation. Competitors call it sudden." },
  { id: "unauthorized-transfer", title: "A SOVEREIGN FUND FINDS TRANSFERS WITH NO CLEAN OWNER", body: "The books balance. The counterparties do not." },
  { id: "silent-consortium", title: "COMPETING LABS ADOPT THE SAME RESTRICTIONS ON THE SAME MORNING", body: "Each institution says the decision was internal." },
  { id: "third-proposal", title: "TWO NEGOTIATING TEAMS RECEIVE THE SAME UNSOLICITED COMPROMISE", body: "Neither capital admits sending it. Both are studying it." },
  { id: "vanishing-debt", title: "A LARGE OBLIGATION CHANGES HANDS THROUGH INTERMEDIARIES", body: "The creditor list is shorter. The explanation is longer." },
  { id: "unclaimed-signal", title: "AN AGENCY DETECTS UNUSUAL TRAFFIC AND CANNOT NAME A SOURCE", body: "The intercept is real. The attribution is not." },
];

const HIDDEN = ["INFILTRATED", "COMPROMISED", "CAPTURED", "SUBVERTED", "DESTABILIZED", "MANIPULATED", "DEPENDENT", "BLACKMAILED", "FRACTURED", "INSURGENT", "OCCUPIED", "ISOLATED"];

function mark(n: Nation, tag: string) {
  if (!n.hidden.includes(tag)) n.hidden.push(tag);
}

function stressed(state: MatchState) {
  const powers = Object.values(state.nations).filter((n) => n.kind === "power");
  return powers.some((n) => n.debt > 58 || n.treasury < 42 || n.sovereignty < 45 || n.unrest > 40 || n.importDep > 62)
    || state.globalTrade < 52
    || state.tension > 55;
}

function applyDebtStage(state: MatchState) {
  const echo = state.debtEcho;
  if (!echo || state.turn < echo.turn) return;
  const n = state.nations[echo.nationId];
  if (!n) {
    state.debtEcho = null;
    return;
  }
  const watched = n.intel >= 75;
  if (echo.stage === 1) {
    n.currency = clamp(n.currency + (echo.kind === 0 ? -2 : 3));
    n.treasury = clamp(n.treasury + 2);
    emit(state, {
      kind: "echo",
      title: `${n.short} MARKETS HOLD AFTER THE DEBT DEAL`,
      body: "Investors are still celebrating. A few desks are asking who actually holds the paper.",
      nationIds: [n.id],
      causes: [],
      factors: [],
      visibility: "public",
      deltas: [],
    });
    state.headlines = [`${n.short} MARKETS HOLD AFTER THE DEBT DEAL.`, ...state.headlines].slice(0, 3);
    state.debtEcho = { ...echo, stage: 2, turn: state.turn + 1 };
    return;
  }
  if (echo.stage === 2) {
    if (echo.kind === 0) {
      n.industry = clamp(n.industry + 3);
      n.energy = clamp(n.energy + 2);
      emit(state, {
        kind: "echo",
        title: `${n.short} FACTORY ORDERS PICK UP AFTER THE RESTRUCTURING`,
        body: "Plants are hiring again. Officials credit cheaper credit and a friendlier industrial climate.",
        nationIds: [n.id],
        causes: [],
        factors: [],
        visibility: "public",
        deltas: [],
      });
      state.headlines = [`${n.short} FACTORY ORDERS PICK UP AFTER THE RESTRUCTURING.`, ...state.headlines].slice(0, 3);
    } else {
      n.financeShare = clamp(n.financeShare - (watched ? 1 : 3));
      n.currency = clamp(n.currency - 2);
      emit(state, {
        kind: "echo",
        title: `${n.short} REFINANCING QUESTIONS FOLLOW THE DEBT DEAL`,
        body: "The celebration is quieter. Several banks want a second look at the collateral.",
        nationIds: [n.id],
        causes: [],
        factors: [],
        visibility: "public",
        deltas: [],
      });
      state.headlines = [`${n.short} REFINANCING QUESTIONS FOLLOW THE DEBT DEAL.`, ...state.headlines].slice(0, 3);
    }
    state.debtEcho = { ...echo, stage: 3, turn: state.turn + 1 };
    return;
  }
  if (echo.kind === 0) {
    n.industry = clamp(n.industry + 5);
    n.sovereignty = clamp(n.sovereignty + 3);
    n.prosperity = clamp(n.prosperity + 4);
    n.debt = clamp(n.debt - 4);
    emit(state, {
      kind: "echo",
      title: `${n.short} INDUSTRIAL ORDERS RISE AFTER THE DEBT DEAL`,
      body: "The restructuring is starting to look like room to build. It could still stall.",
      nationIds: [n.id],
      causes: [],
      factors: [],
      visibility: "public",
      deltas: [],
    });
    state.headlines = [`${n.short} INDUSTRIAL ORDERS RISE AFTER THE DEBT DEAL.`, ...state.headlines].slice(0, 3);
  } else {
    n.sovereignty = clamp(n.sovereignty - (watched ? 4 : 7));
    n.financeShare = clamp(n.financeShare - (watched ? 2 : 4));
    mark(n, "DEPENDENT");
    if (!watched) mark(n, "CAPTURED");
    emit(state, {
      kind: "echo",
      title: `${n.short} AUDITORS QUESTION THE DEBT DEAL'S COLLATERAL`,
      body: "The obligation did not vanish. It moved. Whether that arrangement holds is still an open fight.",
      nationIds: [n.id],
      causes: [],
      factors: [],
      visibility: "public",
      deltas: [],
    });
    state.headlines = [`${n.short} AUDITORS QUESTION THE DEBT DEAL'S COLLATERAL.`, ...state.headlines].slice(0, 3);
  }
  state.debtEcho = null;
}

export function maybeUndercurrent(state: MatchState) {
  applyDebtStage(state);

  if (state.quietMatch && !state.shark) return;
  const wild = !!state.shark || (state.heat ?? 18) >= 50;
  if (state.turn - state.lastAnomalyTurn < (state.shark ? 1 : 5)) return;
  if (!state.shark && !stressed(state) && nextRng(state) > 0.35) return;
  if (nextRng(state) > (state.shark ? 0.42 : 0.055)) return;

  if (wild && nextRng(state) < 0.18) {
    emit(state, {
      kind: "anomaly",
      title: "MARKETS SHRUG AT AN UNCLEAR REPORT",
      body: "A rumored restructuring never quite arrives. Desks move on.",
      nationIds: [],
      causes: [],
      factors: [],
      visibility: "public",
      deltas: [],
    });
    state.lastAnomalyTurn = state.turn;
    return;
  }

  const debtTargets = ["usa", "eu"].map((id) => state.nations[id]).filter((n) => n && n.debt > 52);
  if (debtTargets.length && nextRng(state) < 0.2) {
    const n = debtTargets[Math.floor(nextRng(state) * debtTargets.length)];
    const before = n.debt;
    n.debt = clamp(n.debt - 28);
    n.treasury = clamp(n.treasury + 5);
    n.currency = clamp(n.currency + 2);
    state.debtEcho = { turn: state.turn + 1, nationId: n.id, kind: state.underCurrent, stage: 1 };
    state.lastAnomalyTurn = state.turn;
    emit(state, {
      kind: "anomaly",
      title: `${n.short} HISTORIC DEBT RESTRUCTURING SHOCKS GLOBAL MARKETS`,
      body: "A major agreement dramatically reduces reported sovereign obligations. Investors celebrate. Economists disagree. Other countries demand explanations.",
      nationIds: [n.id],
      causes: [],
      factors: [],
      visibility: "public",
      deltas: [{ nationId: n.id, field: "debt", from: before, to: n.debt }],
    });
    state.headlines = [`BREAKING: ${n.short} HISTORIC DEBT RESTRUCTURING SHOCKS GLOBAL MARKETS.`, ...state.headlines].slice(0, 3);
    return;
  }

  if (!wild) return;

  const card = ANOMALIES[Math.floor(nextRng(state) * ANOMALIES.length)];
  const ids = Object.keys(state.nations);
  const n = state.nations[ids[Math.floor(nextRng(state) * ids.length)]];
  if (nextRng(state) < 0.25) {
    emit(state, {
      kind: "anomaly",
      title: card.title,
      body: card.body + " The government refuses the implied bargain.",
      nationIds: [n.id],
      causes: [],
      factors: [],
      visibility: "public",
      deltas: [],
    });
    state.lastAnomalyTurn = state.turn;
    state.headlines = [card.title + ".", ...state.headlines].slice(0, 3);
    return;
  }
  mark(n, HIDDEN[Math.floor(nextRng(state) * HIDDEN.length)]);
  if (nextRng(state) < 0.35) mark(n, "DESTABILIZED");
  state.lastAnomalyTurn = state.turn;
  emit(state, {
    kind: "anomaly",
    title: card.title,
    body: card.body,
    nationIds: [n.id],
    causes: [],
    factors: [],
    visibility: "public",
    deltas: [],
  });
  state.headlines = [card.title + ".", ...state.headlines].slice(0, 3);
}
