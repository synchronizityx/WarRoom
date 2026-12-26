/** TODO(DELUXE-PASS-2): trim GOV_TYPES to the Bible's 8 and add the full risk review. Switcher is live for WWIII and Open World. */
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
