/** NOT WIRED. Tomorrow: keep real countries; never erase member flags into a fake bloc. */
export const COUNTRIES_HOOK = {
  modernBoard: "src/engine/nations.ts",
  roster: "src/engine/roster.ts",
  eras: "src/engine/eras.ts",
  euDisplayName: "European Union",
  playableModern: ["usa", "prc", "rus", "eu", "india", "jpn", "isr"],
  notes: "DESIGN.md still says EU/CANZAC in army-scale notes. Live nation name is European Union. Member flags stay theirs.",
} as const;
