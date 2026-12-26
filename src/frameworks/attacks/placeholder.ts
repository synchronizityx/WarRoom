/** NOT WIRED as a new subsystem. Live attack path is already in src/client/main.ts. */
export const ATTACKS_HOOK = {
  client: "src/client/main.ts",
  labels: ["SEND TROOPS", "SEND JETS", "SEND NAVY"],
  allyConfirm: ["YEAH", "NO"],
  queueCap: 3,
  emptyTurnMessage: "Queue at least one move. Empty turns are not a secret peace.",
  remainingChecks: [
    "Attack any country anytime, not only the rival.",
    "Ally strike asks YEAH/NO before queueing.",
    "Fourth order is refused with a board note.",
    "Empty END TURN does not submit a secret PEACE.",
    "Tension>=78 must not lock attacks.",
  ],
} as const;
