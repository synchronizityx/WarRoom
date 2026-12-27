import type { OrderType } from "./types.ts";

export interface WarAbility {
  type: OrderType;
  label: string;
  cost: string;
  mood: "help" | "influence" | "pressure";
}

export const WAR_ABILITIES: WarAbility[] = [
  { type: "reserves", label: "MOBILIZE RESERVES", cost: "Readiness up. Industry loses shifts. Tension rises.", mood: "pressure" },
  { type: "defend", label: "DEFENSIVE POSTURE", cost: "Defense thickens. Offensive flexibility drops.", mood: "pressure" },
  { type: "navpatrol", label: "NAVAL PATROL", cost: "Sea lanes safer. Fuel and treasury spend.", mood: "pressure" },
  { type: "airpatrol", label: "AIR PATROL", cost: "Airspace tighter. Operating costs rise.", mood: "pressure" },
  { type: "airlift", label: "STRATEGIC AIRLIFT", cost: "Logistics jump. Transport capacity burns.", mood: "help" },
  { type: "fleet", label: "FLEET DEPLOYMENT", cost: "Naval presence up. Hulls leave other theaters.", mood: "pressure" },
  { type: "borders", label: "REINFORCE BORDERS", cost: "Regional defense up. Neighbors get nervous.", mood: "pressure" },
  { type: "procure", label: "EMERGENCY PROCUREMENT", cost: "Gear arrives faster. Debt rises.", mood: "pressure" },
  { type: "warprod", label: "INDUSTRIAL MOBILIZATION", cost: "Military output up. Civilian goods thin out.", mood: "pressure" },
  { type: "exercises", label: "MILITARY EXERCISES", cost: "Readiness up. Diplomats write angry notes.", mood: "pressure" },
  { type: "peacekeep", label: "PEACEKEEPING MISSION", cost: "A hotspot cools. Troops stay committed.", mood: "help" },
  { type: "humaid", label: "HUMANITARIAN AIRLIFT", cost: "Civilians eat. Logistics and gold leave.", mood: "help" },
  { type: "intel", label: "INTELLIGENCE ASSESSMENT", cost: "Uncertainty drops. Intel staff is spent.", mood: "influence" },
  { type: "satrecon", label: "SATELLITE RECONNAISSANCE", cost: "Regional picture sharpens. Space upkeep rises.", mood: "influence" },
  { type: "cyberdef", label: "CYBER DEFENSE", cost: "Grids harden. Tech investment is diverted.", mood: "influence" },
  { type: "missiledef", label: "MISSILE DEFENSE", cost: "Deterrence improves. The bill is ugly.", mood: "pressure" },
  { type: "navmod", label: "NAVAL MODERNIZATION", cost: "Future fleet improves. Payoff is delayed.", mood: "pressure" },
  { type: "airmod", label: "AIR FORCE MODERNIZATION", cost: "Future air power improves. Payoff is delayed.", mood: "pressure" },
  { type: "spaceexp", label: "SPACE FORCE EXPANSION", cost: "Satellites tougher. Upkeep is expensive.", mood: "pressure" },
  { type: "ceasefire", label: "CEASEFIRE INITIATIVE", cost: "Escalation falls. Someone must concede.", mood: "help" },
];

export const WAR_TYPES = new Set([
  ...WAR_ABILITIES.map((w) => w.type),
  "amphibious",
  "drones",
  "cyberwar",
  "sof",
  "artillery",
]);

export function combatPower(n: { readiness: number; troops: number; reserves: number; army: number; navy: number; air: number; space: number; industry: number; compute: number; ai: number; treasury: number; energy: number; oil: number; allies: string[]; cohesion: number; id: string; drones?: number; missiles?: number }) {
  const heads = Math.min(16, n.troops / 150);
  const bench = Math.min(8, n.reserves / 280);
  const kit = (n.army + n.navy + n.air + n.space + (n.drones || 0) * 0.6 + (n.missiles || 0) * 0.8) / 12;
  const plant = n.industry * 0.1;
  const tech = (n.compute + n.ai) * 0.05;
  const sustain = (n.treasury + n.energy + n.oil) * 0.035;
  const friends = n.allies.length * 3;
  const coalition = n.id === "eu" ? Math.max(0.45, n.cohesion / 140) : 1;
  return Math.round((n.readiness * 0.22 + heads + bench + kit + plant + tech + sustain + friends) * coalition);
}

export type BattleStance = "standard" | "allout";
export type BattleOdds = "FAVORED" | "EVEN" | "RISKY";
export type BattleKind = "clash" | "blockade" | "airstrike" | "showdown";

export function battleKindFor(type: string): BattleKind {
  if (type === "blockade" || type === "navy") return "blockade";
  if (type === "airstrike" || type === "missile" || type === "air" || type === "drones" || type === "cyberwar") return "airstrike";
  return "clash";
}

export function battleUnitField(kind: BattleKind): "army" | "air" | "navy" {
  if (kind === "airstrike") return "air";
  if (kind === "blockade") return "navy";
  return "army";
}

export type CommitSize = "small" | "medium" | "allin";

export function normalizeCommit(commit?: string, stance?: string): CommitSize {
  if (commit === "small" || commit === "medium" || commit === "allin") return commit;
  if (stance === "allout") return "allin";
  return "medium";
}

export function commitScale(commit: CommitSize): number {
  if (commit === "small") return 0.55;
  if (commit === "allin") return 1.45;
  return 1;
}

export function isBattleOrder(type: string, target?: string, selfId?: string): boolean {
  if (selfId && target === selfId) return false;
  return ["strike", "blockade", "airstrike", "missile", "air", "navy", "amphibious", "drones", "cyberwar", "sof", "artillery"].includes(type);
}

export function forecastBattle(
  attacker: Parameters<typeof combatPower>[0],
  defender: Parameters<typeof combatPower>[0],
  kind: BattleKind,
  stance: BattleStance = "standard",
  commit?: CommitSize | string,
) {
  const size = normalizeCommit(commit, stance);
  const usedStance: BattleStance = size === "allin" ? "allout" : stance === "allout" ? "allout" : "standard";
  const scale = commitScale(size);
  const attackerHp = Math.max(0, Math.min(100, combatPower(attacker)));
  const defenderHp = Math.max(0, Math.min(100, combatPower(defender)));
  const push = usedStance === "allout" ? 8 : size === "small" ? -2 : 0;
  const edge = attackerHp + push - defenderHp;
  const odds: BattleOdds = edge >= 8 ? "FAVORED" : edge <= -8 ? "RISKY" : "EVEN";
  const baseHit = kind === "airstrike" ? 55 : kind === "blockade" ? 28 : 95;
  const troopHit = Math.round(baseHit * scale);
  const attackerTroopsLost = Math.round(troopHit * (usedStance === "allout" ? 0.55 : 0.45));
  const defenderTroopsLost = troopHit;
  const unitHit = kind === "airstrike" ? 5 : kind === "blockade" ? 4 : 6;
  const attackerUnitLost = kind === "airstrike" ? 3 : kind === "blockade" ? 2 : 4;
  const frac = size === "small" ? 0.28 : size === "allin" ? 0.9 : 0.55;
  const field = battleUnitField(kind);
  const atkPool = Number((attacker as unknown as Record<string, number>)[field] || 0);
  const defPool = Number((defender as unknown as Record<string, number>)[field] || 0);
  return {
    kind,
    stance: usedStance,
    commit: size,
    odds,
    edge,
    attackerHp,
    defenderHp,
    attackerTroopsLost,
    defenderTroopsLost,
    attackerUnitLost: Math.max(1, Math.round((usedStance === "allout" ? attackerUnitLost + 2 : attackerUnitLost) * scale)),
    defenderUnitLost: Math.max(1, Math.round((usedStance === "allout" ? unitHit + 2 : unitHit) * scale)),
    attackerCommit: Math.max(atkPool > 0 ? 1 : 0, Math.round(atkPool * frac)),
    defenderCommit: Math.max(defPool > 0 ? 1 : 0, Math.round(defPool * Math.min(0.7, frac + 0.1))),
    unitField: field,
  };
}

export function clashBoostFromTaps(taps: number): number {
  if (taps <= 0) return 1;
  if (taps < 3) return 1.1;
  if (taps < 6) return 1.2;
  return 1.3;
}

export function clampClashBoost(era: string | undefined, boost?: number): number {
  if (era !== "openworld") return 1;
  const n = Number(boost);
  if (!Number.isFinite(n) || n <= 1) return 1;
  return Math.min(1.3, Math.round(n * 10) / 10);
}
