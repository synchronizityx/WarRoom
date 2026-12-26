/** NOT WIRED as a new subsystem. Live layout is src/client/styles.css + src/client/main.ts. */
export const LAYOUT_HOOK = {
  css: "src/client/styles.css",
  client: "src/client/main.ts",
  homeLogo: "Title emblem #brand returns to title. In-game WARROOM brand currently does not.",
  viewports: ["1280x720", "390x844", "844x390"],
  notes: "Do not dilute the existing 16:9 look. Landscape max-height 520 already switches toward the 16:9 grid. Next build also needs Xbox controller support; see src/frameworks/controller/placeholder.ts.",
} as const;
