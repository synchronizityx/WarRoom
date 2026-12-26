/** NOT WIRED as a new subsystem. Live WWII/story data is in src/engine/eras.ts and related decks. */
export const STORY_HOOK = {
  eras: "src/engine/eras.ts",
  campaigns: "src/engine/campaigns.ts",
  hooks: "src/engine/hooks.ts",
  headlines: "src/engine/headlines.ts",
  ww2Powers: ["usa", "uk", "can", "aus", "ussr", "china", "ger", "ita", "jpn"],
  notes: "Keep Third Reich / Axis, Soviet Union, and Canada as serious wartime actors. No contradictory gag cards.",
} as const;
