/** TODO(DELUXE-PASS-2): expand src/engine/dossiers.ts from 6 cards to Bible SD-01..SD-15. */
export const DOSSIERS_HOOK = {
  engine: "src/engine/dossiers.ts",
  choices: ["expose", "flip", "bury"],
  notes: "Reuse the existing crisis card UI. Do not add a second spy minigame.",
} as const;
