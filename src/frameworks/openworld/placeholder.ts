/** NOT WIRED as a new subsystem. Open World already exists as era openworld. */
export const OPENWORLD_HOOK = {
  era: "openworld",
  nations: "src/engine/roster.ts worldNations()",
  clientCountryGrid: "src/client/main.ts countryScreen()",
  notes: "Any-country pick uses the world grid. Government switching is allowed here.",
} as const;
