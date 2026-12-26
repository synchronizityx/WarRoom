/** HIDDEN ON PURPOSE. Do not put the title button back until create/join/reload/?room= all work. */
export const MULTIPLAYER_HOOK = {
  hidden: true,
  titleButtonRemovedFrom: "src/client/main.ts titleScreen()",
  bootIgnoresRoomQuery: true,
  serverStillHasRooms: "src/server/index.ts",
  restoreChecklist: [
    "Title button 2-PLAYER MULTIPLAYER",
    "Create Room / Join Room",
    "?room=CODE opens join-country",
    "Reload keeps seat via localStorage warroom session",
    "SSE + polling stay in sync",
    "Unskip Playwright MP tests",
  ],
} as const;
