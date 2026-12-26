/** NOT WIRED. Tomorrow: unique accurate SVG flags for every catalog country. */
export const FLAGS_HOOK = {
  liveArt: "src/client/flags.ts",
  tests: "tests/flags.test.ts",
  catalog: "src/engine/isoCatalog.ts",
  mustHave: ["CAN", "AUS", "GBR", "IND", "JPN", "ISR", "IRN", "SAU", "EGY", "TUR"],
  failIfGeneric: ["#245c3a", "#d4b45a"],
  notes: "Canada and Australia must never collapse into the EU flag. WWII Germany uses Balkenkreuz art. 1776 USA uses Betsy Ross.",
} as const;
