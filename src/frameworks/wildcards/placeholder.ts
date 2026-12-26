/** TODO(DELUXE-PASS-2): swap the live 58-card deck for Bible cards #1-#80. UI votes the existing deck. */
export const WILDCARD_HOOK = {
  engine: "src/engine/wildcards.ts",
  spawn: "spawnWildcardAfterTurn() from resolveTurn",
  voteApi: "submitWildcardVote() exists; no client/server route yet",
  rules: {
    eras: ["modern", "openworld"],
    never: ["ww2", "revwar", "ufo1947"],
    afterTurn: 3,
    chance: "8% normal, 22% shark",
    gapTurns: 5,
    bothMustYes: true,
    separateFromThreeOrders: true,
  },
  leftoverPacks: [
    "content/wildcards/pack-11-60.placeholder.json",
    "content/wildcards/philosophical.placeholder.json",
  ],
} as const;
