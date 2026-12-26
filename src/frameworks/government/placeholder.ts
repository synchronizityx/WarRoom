/** NOT WIRED to UI. Engine already exists in src/engine/government.ts. */
export const GOVERNMENT_HOOK = {
  engine: "src/engine/government.ts",
  allowed: {
    openworld: true,
    modernWwiii: "opt-in, default OFF",
    ww2: false,
    revwar: false,
    ufo1947: false,
  },
  uiFlow: ["GOVERNMENT", "CHANGE REGIME", "SELECT TYPE", "REVIEW RISKS", "CONFIRM"],
  notes: "No automatic doom for unconventional governments. Simulate institutional difficulty and spectacle headlines.",
} as const;
