import { CONTROLLER_HOOK } from "../frameworks/controller/placeholder.ts";

let connected = false;
let raf = 0;
let prevButtons: boolean[] = [];
let axisLatch = 0;

function glyphs(on: boolean) {
  document.body.classList.toggle("gamepad-on", on);
}

function focused(): HTMLElement | null {
  return (document.activeElement as HTMLElement | null) || document.querySelector("button");
}

function moveFocus(dx: number, dy: number) {
  const buttons = [...document.querySelectorAll<HTMLElement>("button:not([disabled]), [href], input, select")].filter((el) => el.offsetParent !== null);
  if (!buttons.length) return;
  const current = focused();
  const i = Math.max(0, buttons.indexOf(current as HTMLElement));
  const next = buttons[(i + (dx + dy) + buttons.length) % buttons.length];
  next?.focus();
}

function press(el: HTMLElement | null) {
  el?.click();
}

function tick() {
  const pads = navigator.getGamepads?.() || [];
  const pad = [...pads].find((p) => p && p.connected);
  if (!pad) {
    if (connected) {
      connected = false;
      glyphs(false);
    }
    raf = requestAnimationFrame(tick);
    return;
  }
  if (!connected) {
    connected = true;
    glyphs(true);
  }
  const buttons = pad.buttons.map((b) => !!b.pressed);
  const edge = (i: number) => buttons[i] && !prevButtons[i];
  const ax = pad.axes[0] || 0;
  const ay = pad.axes[1] || 0;
  const now = Date.now();
  if (now - axisLatch > 180) {
    if (ax < -0.55 || buttons[14]) { moveFocus(-1, 0); axisLatch = now; }
    else if (ax > 0.55 || buttons[15]) { moveFocus(1, 0); axisLatch = now; }
    else if (ay < -0.55 || buttons[12]) { moveFocus(0, -1); axisLatch = now; }
    else if (ay > 0.55 || buttons[13]) { moveFocus(0, 1); axisLatch = now; }
  }
  if (edge(0)) press(focused());
  if (edge(1)) {
    const close = document.querySelector<HTMLElement>("[data-station-close], [data-wild-close], #back, .ghost");
    if (close) close.click();
    else document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  }
  if (edge(2) || edge(4)) document.querySelector<HTMLElement>("[data-mood], .moods button, [data-desk='market']")?.click();
  if (edge(3) || edge(9)) document.querySelector<HTMLElement>("#passTurn, #dockPass, #keyEnd")?.click();
  if (edge(5)) document.querySelector<HTMLElement>("[data-desk='intel'], [data-dock='intel']")?.click();
  prevButtons = buttons;
  raf = requestAnimationFrame(tick);
}

export function startGamepadLoop() {
  void CONTROLLER_HOOK;
  window.addEventListener("gamepadconnected", () => { connected = true; glyphs(true); });
  window.addEventListener("gamepaddisconnected", () => {
    const still = [...(navigator.getGamepads?.() || [])].some((p) => p && p.connected);
    connected = still;
    glyphs(still);
  });
  if (!raf) raf = requestAnimationFrame(tick);
}
