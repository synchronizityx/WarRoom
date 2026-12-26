/** TODO(DELUXE-PASS-2): wire HTML5 Gamepad API from this mapping. Not part of the Golden Cartridge. */
export const CONTROLLER_HOOK = {
  requiredNextBuild: true,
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
