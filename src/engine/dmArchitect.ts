export const DM_INVARIANTS = {
  canAlterCommittedOrders: false,
  canOverrideVictoryRules: false,
  canRevealOpponentOrdersEarly: false,
  canGenerateEvents: true,
  canAdjustPacing: true,
  canCreateHiddenObjectives: true,
} as const;

export type DmMode = "observer" | "scenario_director" | "hidden_architect";

export const DM_MODES: { id: DmMode; label: string; hint: string }[] = [
  { id: "observer", label: "OBSERVER", hint: "Grounded world events only." },
  { id: "scenario_director", label: "SCENARIO DIRECTOR", hint: "A public objective and a timed complication." },
  { id: "hidden_architect", label: "HIDDEN ARCHITECT", hint: "Asymmetric hidden objectives. Orders stay sealed." },
];

export const PROTOTYPE_MATCHES = [
  {
    id: "industrial-divorce",
    title: "The Great Industrial Divorce",
    hook: "Supply chains split. Resilience beats cheap dependence.",
    player: "usa",
    opponent: "prc",
  },
  {
    id: "dollar-question",
    title: "The Dollar Question",
    hook: "Reserve credibility, debt desks, and alternate payment rails.",
    player: "usa",
    opponent: "eu",
  },
  {
    id: "invisible-government",
    title: "The Invisible Government",
    hook: "Institutional friction and dual-meaning anomalies. Nothing is labeled.",
    player: "usa",
    opponent: "uk",
  },
] as const;

export function dmHeadline(mode: DmMode | undefined, turn: number) {
  if (!mode || mode === "observer") return "";
  if (mode === "scenario_director" && turn === 4) return "DIRECTOR: A SUPPLY SHOCK IS NOW ON THE TABLE.";
  if (mode === "hidden_architect" && turn === 3) return "A QUIET INSTITUTION MOVES WITHOUT A PRESS RELEASE.";
  return "";
}
