import { emit } from "./log.ts";
import { standingScore } from "./inertia.ts";
import { bump } from "./nations.ts";
import { clamp, nextRng } from "./rng.ts";
import type { CrisisCard, MatchState, Nation, PowerId } from "./types.ts";

export const OPEN_WORLD_DECK: CrisisCard[] = [
  {
    id: "ow-regional-boom",
    title: "A Neighbor Starts Looking Like A Power",
    body: "A mid-weight capital just posted factories, a louder army, and a diplomatic calendar that no longer asks permission. Court them, contain them, or pretend the old map still holds.",
    source: "crisis",
    choices: [
      { id: "court", label: "Court The New Weight", hint: "Alliance chance. Pride costs." },
      { id: "contain", label: "Quiet Containment", hint: "Slow their rise. They will notice." },
      { id: "ignore", label: "Keep The Old Map", hint: "No spend today. Less say tomorrow." },
    ],
  },
  {
    id: "ow-odd-pact",
    title: "An Unlikely Pact Gets Signed",
    body: "Two capitals that used to brief against each other just shared a communique. Trade desks cheer. Old patrons do the math twice.",
    source: "crisis",
    choices: [
      { id: "join", label: "Ask To Join The Table", hint: "Access. Less exclusive leverage." },
      { id: "split", label: "Peel One Partner Away", hint: "Spy craft and favors. Risk a leak." },
      { id: "watch", label: "Watch And Price It", hint: "No drama. The pact still moves markets." },
    ],
  },
  {
    id: "ow-domino",
    title: "One Shock Tips The Next Capital",
    body: "A port freeze, a food scare, or a border rumor just jumped a frontier. The second government is weaker than the first, and the street already knows it.",
    source: "crisis",
    choices: [
      { id: "aid", label: "Shore Up The Second Capital", hint: "Spend now. Stop the cascade." },
      { id: "exploit", label: "Move While They Wobble", hint: "Gain lean. Burn trust." },
      { id: "firebreak", label: "Build A Firebreak", hint: "Close your own exposure. Neighbors feel abandoned." },
    ],
  },
  {
    id: "ow-cartel",
    title: "A Pop-Up Cartel Names The Price",
    body: "Producers who never shared a letterhead just agreed a floor price on oil, grain, or chips. Importers call it a squeeze. Exporters call it Tuesday.",
    source: "crisis",
    choices: [
      { id: "pay", label: "Pay The New Floor", hint: "Supply holds. Treasury thins." },
      { id: "break", label: "Break The Cartel", hint: "Side deals and pressure. Unity cracks." },
      { id: "stock", label: "Dump Strategic Stocks", hint: "Short-term relief. Empty later." },
    ],
  },
  {
    id: "ow-breakaway",
    title: "A Province Stops Taking The Call",
    body: "A rich or angry region starts acting like a capital. Flags, ports, and tax offices all get a second opinion overnight.",
    source: "crisis",
    choices: [
      { id: "mediate", label: "Mediate The Split", hint: "Stability. Both sides want a favor." },
      { id: "back", label: "Back The Breakaway", hint: "A new friend. A lasting feud." },
      { id: "seal", label: "Seal Your Own Border", hint: "Contain the mess. Trade pays." },
    ],
  },
];

function riseScore(n: Nation) {
  return standingScore(n) + n.army * 0.25 + n.troops / 80 + n.readiness * 0.15;
}

export function maybeSpinOpenWorld(state: MatchState) {
  if (state.era !== "openworld" || state.turn < 4) return;

  const neutrals = Object.values(state.nations).filter((n) => n.kind === "neutral");
  const rising = [...neutrals].sort((a, b) => riseScore(b) - riseScore(a))[0];
  if (rising && rising.industry >= 66 && rising.army >= 58 && rising.legitimacy >= 58 && nextRng(state) < 0.42) {
    rising.kind = "power";
    rising.readiness = clamp(rising.readiness + 4);
    emit(state, {
      kind: "alert",
      title: `${rising.short} STARTS ACTING LIKE A POWER`,
      body: `${rising.name} has the factories, the army, and the nerve. The old seating chart just lost a chair.`,
      nationIds: [rising.id],
      causes: [],
      factors: [],
      visibility: "public",
      deltas: [],
    });
    state.headlines = [`${rising.short} STARTS ACTING LIKE A POWER.`, ...state.headlines].slice(0, 3);
  }

  if (neutrals.length >= 2 && nextRng(state) < 0.34) {
    const a = neutrals[Math.floor(nextRng(state) * neutrals.length)];
    const b = neutrals[Math.floor(nextRng(state) * neutrals.length)];
    if (a && b && a.id !== b.id && !a.allies.includes(b.id)) {
      a.allies = [...a.allies, b.id].slice(0, 6);
      b.allies = [...b.allies, a.id].slice(0, 6);
      a.lean[b.id] = clamp((a.lean[b.id] || 40) + 10);
      b.lean[a.id] = clamp((b.lean[a.id] || 40) + 10);
      emit(state, {
        kind: "neutral",
        title: `${a.short} AND ${b.short} SIGN AN UNLIKELY PACT`,
        body: "Two capitals that used to hedge now share a calendar. Patrons on both sides start recounting favors.",
        nationIds: [a.id, b.id],
        causes: [],
        factors: [],
        visibility: "public",
        deltas: [],
      });
    }
  }

  const shock = !!state.battle || state.tension >= 58 || state.globalTrade <= 48;
  if (shock && nextRng(state) < 0.4) {
    const victim = neutrals[Math.floor(nextRng(state) * Math.max(1, neutrals.length))];
    if (victim) {
      victim.unrest = clamp(victim.unrest + 5);
      victim.trade = clamp(victim.trade - 4);
      state.globalTrade = clamp(state.globalTrade - 2);
      state.tension = clamp(state.tension + 3);
      emit(state, {
        kind: "alert",
        title: `${victim.short} CATCHES THE DOMINO`,
        body: "Yesterday's shock crossed a border. The second capital is thinner than the first, and the street already knows.",
        nationIds: [victim.id],
        causes: [],
        factors: [],
        visibility: "public",
        deltas: [],
      });
    }
  }
}

export function applyOpenWorldChoice(state: MatchState, power: PowerId, cardId: string, choiceId: string) {
  if (state.era !== "openworld" || !cardId.startsWith("ow-")) return;
  const self = state.nations[power];
  if (!self) return;
  const neutrals = Object.values(state.nations).filter((n) => n.id !== power && n.kind === "neutral");
  const rising = [...neutrals].sort((a, b) => riseScore(b) - riseScore(a))[0];
  const partner = neutrals[Math.floor(nextRng(state) * Math.max(1, neutrals.length))];

  if (cardId === "ow-regional-boom" && rising) {
    if (choiceId === "court") {
      if (!self.allies.includes(rising.id)) self.allies = [...self.allies, rising.id].slice(0, 6);
      if (!rising.allies.includes(power)) rising.allies = [...rising.allies, power].slice(0, 6);
      rising.lean[power] = clamp((rising.lean[power] || 40) + 12);
      bump(self, "legitimacy", -2);
    } else if (choiceId === "contain") {
      bump(rising, "industry", -4);
      bump(rising, "army", -3);
      rising.lean[power] = clamp((rising.lean[power] || 40) - 10);
    } else {
      bump(rising, "industry", 3);
      bump(rising, "army", 3);
    }
  }

  if (cardId === "ow-odd-pact" && partner) {
    const other = neutrals.find((n) => n.id !== partner.id) || rising;
    if (choiceId === "join" && other) {
      partner.lean[power] = clamp((partner.lean[power] || 40) + 8);
      other.lean[power] = clamp((other.lean[power] || 40) + 8);
      bump(self, "trade", 4);
    } else if (choiceId === "split" && other) {
      partner.allies = partner.allies.filter((id) => id !== other.id);
      other.allies = other.allies.filter((id) => id !== partner.id);
      partner.lean[power] = clamp((partner.lean[power] || 40) + 6);
      bump(self, "intel", 3);
    } else {
      bump(self, "trade", 2);
      state.globalTrade = clamp(state.globalTrade + 2);
    }
  }

  if (cardId === "ow-domino" && partner) {
    if (choiceId === "aid") {
      bump(self, "treasury", -5);
      bump(partner, "unrest", -6);
      bump(partner, "legitimacy", 4);
    } else if (choiceId === "exploit") {
      partner.lean[power] = clamp((partner.lean[power] || 40) + 10);
      bump(self, "legitimacy", -4);
      bump(partner, "unrest", 3);
    } else {
      bump(self, "sovereignty", 3);
      bump(self, "trade", -3);
      state.globalTrade = clamp(state.globalTrade - 2);
    }
  }

  if (cardId === "ow-cartel") {
    if (choiceId === "pay") {
      bump(self, "treasury", -6);
      bump(self, "oil", 4);
      bump(self, "food", 3);
    } else if (choiceId === "break") {
      bump(self, "intel", 3);
      state.globalTrade = clamp(state.globalTrade + 3);
      bump(self, "legitimacy", -2);
    } else {
      bump(self, "oil", 5);
      bump(self, "food", 4);
      bump(self, "industry", -2);
    }
  }

  if (cardId === "ow-breakaway" && partner) {
    if (choiceId === "mediate") {
      bump(partner, "unrest", -5);
      bump(self, "legitimacy", 3);
    } else if (choiceId === "back") {
      partner.lean[power] = clamp((partner.lean[power] || 40) + 12);
      bump(self, "legitimacy", -3);
      state.tension = clamp(state.tension + 4);
    } else {
      bump(self, "sovereignty", 4);
      bump(self, "trade", -4);
    }
  }
}
