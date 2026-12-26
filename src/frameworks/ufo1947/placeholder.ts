/** Live but unlisted. Unlock: click R in RGN SECURED, then the empty pad at the bottom of the title. */
export const UFO1947_HOOK = {
  era: "ufo1947",
  clientUnlock: "src/client/main.ts titleScreen rgnArmed + #ufoPad",
  engine: "src/engine/eras.ts ufo1947 pack",
  powers: ["usa", "ussr", "uk", "saucers"],
  turns: 6,
  notes: "Keep it invisible. No title button. No government switching. No wildcards.",
} as const;
