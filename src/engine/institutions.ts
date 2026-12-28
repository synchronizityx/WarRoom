import { emit } from "./log.ts";
import { bump } from "./nations.ts";
import { clamp } from "./rng.ts";
import type { MatchState, Nation, Order, PowerId } from "./types.ts";

export interface InstitutionalTraits {
  institutionalStability: number;
  economicResilience: number;
  militaryReadiness: number;
  politicalCohesion: number;
  publicTolerance: number;
  diplomaticRelationships: number;
  strategicAmbitions: number;
}

const BOLD = new Set([
  "strike", "air", "airstrike", "blockade", "amphibious", "drones", "cyberwar", "sof",
  "artillery", "missile", "navy", "sanction", "tariff", "space", "mobilize", "nofly",
  "raise", "nuke", "earths", "meat",
]);

function n100(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function defaultTraits(n: Nation): InstitutionalTraits {
  return {
    institutionalStability: n100((n.legitimacy + n.sovereignty + (100 - n.unrest)) / 3),
    economicResilience: n100((n.treasury + n.industry + n.currency + (100 - n.inflation)) / 4),
    militaryReadiness: n100(n.readiness),
    politicalCohesion: n100((n.cohesion + n.legitimacy) / 2),
    publicTolerance: n100((100 - n.unrest + n.prosperity) / 2),
    diplomaticRelationships: n100(n.trade),
    strategicAmbitions: n100((n.readiness + n.militarySpend + n.industry) / 3),
  };
}

export function stampTraits(nations: Record<string, Nation>) {
  for (const n of Object.values(nations || {})) {
    const next = defaultTraits(n);
    n.traits = {
      institutionalStability: n100(n.traits?.institutionalStability ?? next.institutionalStability),
      economicResilience: n100(n.traits?.economicResilience ?? next.economicResilience),
      militaryReadiness: n100(n.traits?.militaryReadiness ?? next.militaryReadiness),
      politicalCohesion: n100(n.traits?.politicalCohesion ?? next.politicalCohesion),
      publicTolerance: n100(n.traits?.publicTolerance ?? next.publicTolerance),
      diplomaticRelationships: n100(n.traits?.diplomaticRelationships ?? next.diplomaticRelationships),
      strategicAmbitions: n100(n.traits?.strategicAmbitions ?? next.strategicAmbitions),
    };
  }
}

function cadence(state: MatchState): "quiet" | "meaningful" | "standoff" {
  const roll = Math.abs((state.seed || 1) * 17 + state.turn * 31) % 100;
  if (roll < 75) return "quiet";
  if (roll < 95) return "meaningful";
  return "standoff";
}

export function applyDomesticPushback(state: MatchState, seats: { power: PowerId; orders: Order[] }[]) {
  stampTraits(state.nations);
  let summary: { title: string; body: string; nationIds: string[] } | null = null;
  for (const seat of seats) {
    const self = state.nations[seat.power];
    if (!self) continue;
    const bold = seat.orders.filter((o) => BOLD.has(o.type));
    if (!bold.length) continue;
    const traits = self.traits!;
    const strain = Math.max(2, Math.round((100 - traits.institutionalStability) / 18 + (100 - traits.politicalCohesion) / 22));
    for (const faction of self.factions) {
      const hawk = /army|staff|command|navy|raf|stavka|okw|arsenal|juno/i.test(`${faction.id} ${faction.name} ${faction.agenda}`);
      faction.support = clamp(faction.support + (hawk ? strain : -strain));
    }
    traits.politicalCohesion = n100(traits.politicalCohesion - Math.max(1, Math.round(strain / 2)));
    traits.publicTolerance = n100(traits.publicTolerance - 1);
    bump(self, "unrest", Math.max(1, Math.round(strain / 2)));
    if (!summary) {
      const pace = cadence(state);
      if (pace === "quiet") continue;
      const weak = traits.institutionalStability < 45 || traits.politicalCohesion < 45;
      if (pace === "standoff" || weak) {
        summary = {
          title: `${self.short} HITS A DOMESTIC STANDOFF`,
          body: "The legislature, courts, and street argue in public. The order still stands. The cost lands at home.",
          nationIds: [self.id],
        };
        bump(self, "legitimacy", -3);
      } else {
        const flavor = traits.economicResilience < 45
          ? "The central bank warns the treasury in writing."
          : traits.militaryReadiness < 45
            ? "The staff files a readiness caution."
            : "A budget fight opens in the chamber.";
        summary = {
          title: `${self.short} DRAWS DOMESTIC PUSHBACK`,
          body: flavor,
          nationIds: [self.id],
        };
      }
    }
  }
  if (!summary) return;
  state.headlines = [summary.title, summary.body, ...state.headlines].slice(0, 3);
  emit(state, {
    kind: "echo",
    title: summary.title,
    body: summary.body,
    nationIds: summary.nationIds,
    causes: ["domestic"],
    factors: [],
    visibility: "public",
    deltas: [],
  });
}
