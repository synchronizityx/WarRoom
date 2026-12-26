/** NOT WIRED as a new subsystem. Live dossiers are crisis cards in src/engine/dossiers.ts. */
export const DOSSIERS_HOOK = {
  engine: "src/engine/dossiers.ts",
  choices: ["expose", "flip", "bury"],
  notes: "Reuse the existing crisis card UI. Do not add a second spy minigame.",
} as const;
