/** HTML5 Gamepad mapping used by src/client/gamepad.ts. */
export const CONTROLLER_HOOK = {
  requiredNextBuild: false,
  api: "Gamepad API",
  clientBoot: "src/client/main.ts boot()",
  keepMouse: true,
  mapping: {
    navigate: "Left Stick / D-Pad — country and menu navigation",
    confirm: "A",
    backUndo: "B — back / undo",
    mapToggle: "LB / RB — Light Map <-> Dark Map",
    endTurn: "Y / Start",
  },
  playPass: [
    "Title",
    "Country pick",
    "Queue 3 orders",
    "Ally YEAH/NO",
    "Crisis choice",
    "END TURN",
    "Breaking News",
    "NEXT TURN",
  ],
} as const;
