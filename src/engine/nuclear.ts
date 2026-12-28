import { applyShark } from "./inertia.ts";
import { emit } from "./log.ts";
import { bump } from "./nations.ts";
import { clamp } from "./rng.ts";
import type { MatchState, Nation, PowerId } from "./types.ts";

const NUCLEAR_IDS = new Set(["usa", "rus", "ussr", "prc", "uk", "gbr", "fra", "france", "india", "isr", "prk"]);
const SUPERPOWERS = new Set(["usa", "rus", "ussr", "prc"]);

export function nuclearCapable(n: Nation | undefined): boolean {
  if (!n) return false;
  return NUCLEAR_IDS.has(n.id) || (n.missiles || 0) >= 16;
}

export function unrestrictedLaunch(n: Nation | undefined): boolean {
  if (!n) return false;
  const gov = (n.gov || n.bornGov || "").toLowerCase();
  return gov === "dictatorship" || gov === "junta";
}

export function applyNuclearLaunch(state: MatchState, power: PowerId, targetId: string) {
  const self = state.nations[power];
  const target = state.nations[targetId];
  if (!self || !nuclearCapable(self)) return false;
  state.heat = clamp((state.heat ?? 18) + 40);
  if ((state.heat ?? 0) < 75) state.heat = 75;
  state.tension = clamp(state.tension + 28);
  state.hostility = clamp(state.hostility + 30);
  bump(self, "legitimacy", -18);
  bump(self, "unrest", 16);
  bump(self, "trade", -14);
  bump(self, "missiles", -4);
  if (target) {
    bump(target, "army", -12);
    bump(target, "industry", -14);
    bump(target, "unrest", 18);
    bump(target, "legitimacy", -8);
    target.resentment = clamp((target.resentment || 0) + 22);
  }
  const superpower = SUPERPOWERS.has(self.id);
  for (const n of Object.values(state.nations)) {
    if (n.id === self.id) continue;
    n.lean[self.id] = clamp((n.lean[self.id] || 40) - (superpower ? 8 : 16));
    n.resentment = clamp((n.resentment || 0) + (superpower ? 10 : 6));
    if (!superpower && n.kind === "power") {
      if (!n.sanctions.includes(self.id)) n.sanctions.push(self.id);
    }
  }
  if (!superpower) {
    bump(self, "sovereignty", -12);
    bump(self, "treasury", -10);
    self.hidden = [...new Set([...(self.hidden || []), "ISOLATED", "COALITION TARGET"])];
  } else {
    bump(self, "prosperity", -8);
    self.hidden = [...new Set([...(self.hidden || []), "PARIAH SUPERPOWER"])];
  }
  const title = `${self.short} LAUNCHES A NUCLEAR STRIKE`;
  const body = superpower
    ? "Arrest is a fantasy. Isolation, retaliation, and a collapsing home front do the work instead."
    : "The UN, courts, and rival capitals move to isolate, sanction, and unseat the launcher.";
  state.headlines = [title, body, "JUMPING THE SHARK MODE ACTIVATED"].slice(0, 3);
  emit(state, {
    kind: "alert",
    title,
    body,
    nationIds: [self.id, target?.id].filter(Boolean) as string[],
    causes: ["nuke"],
    factors: [],
    visibility: "public",
    deltas: [],
  });
  applyShark(state, state.players.map((p) => ({ power: p.power, orders: [] })));
  return true;
}
