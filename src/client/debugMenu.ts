import {
  DEBUG_STORE_KEY,
  debugSummaryLine,
  defaultDebugPrefs,
  normalizeDebugPrefs,
  type DebugPrefs,
} from "../engine/debugFlags.ts";

const SWITCHES: Array<{ key: keyof DebugPrefs; label: string }> = [
  { key: "arcs", label: "Story arcs" },
  { key: "diplomacy", label: "AI diplomacy" },
  { key: "events", label: "Event chains" },
  { key: "bonus", label: "Bonus decks" },
  { key: "ending", label: "Finale event" },
];

const DIALS: Array<{ key: keyof DebugPrefs; label: string; choices: string[] }> = [
  { key: "quiet_room", label: "The Quiet Room", choices: ["rare", "normal", "common"] },
  { key: "morning_coffee", label: "Morning Coffee", choices: ["rare", "normal", "common"] },
  { key: "front_porch", label: "The Front Porch", choices: ["rare", "normal", "common"] },
  { key: "potluck", label: "The Potluck", choices: ["rare", "normal", "common"] },
  { key: "pacing", label: "Story pacing", choices: ["off", "normal", "always-finish"] },
  { key: "drift", label: "AI diplomacy", choices: ["off", "gentle", "normal", "fierce"] },
  { key: "tempo", label: "Game tempo", choices: ["slow", "normal", "fast"] },
  { key: "balance", label: "Seat balance", choices: ["off", "light-assist"] },
];

let memoryPrefs = defaultDebugPrefs();
let panelOpen = false;

function readStore(): DebugPrefs {
  try {
    const raw = localStorage.getItem(DEBUG_STORE_KEY);
    if (!raw) return memoryPrefs;
    memoryPrefs = normalizeDebugPrefs(JSON.parse(raw));
  } catch {
    /* keep memory */
  }
  return memoryPrefs;
}

function writeStore(prefs: DebugPrefs) {
  memoryPrefs = prefs;
  try {
    localStorage.setItem(DEBUG_STORE_KEY, JSON.stringify(prefs));
  } catch {
    /* memory only */
  }
}

function paramsFromLocation() {
  const search = new URLSearchParams(location.search);
  const hash = location.hash.startsWith("#") ? location.hash.slice(1) : location.hash;
  const hashQuery = hash.includes("?") ? hash.slice(hash.indexOf("?") + 1) : hash;
  const hashed = new URLSearchParams(hashQuery);
  const merged = new URLSearchParams(search);
  hashed.forEach((value, key) => merged.set(key, value));
  return merged;
}

export function bootDebugPrefs() {
  const prefs = readStore();
  const params = paramsFromLocation();
  const overlay: Record<string, string> = {};
  for (const row of SWITCHES) {
    if (params.has(row.key)) overlay[row.key] = params.get(row.key) || "";
  }
  for (const row of DIALS) {
    if (params.has(row.key)) overlay[row.key] = params.get(row.key) || "";
  }
  if (Object.keys(overlay).length) writeStore(normalizeDebugPrefs({ ...prefs, ...overlay }));
  return currentDebugPrefs();
}

export function currentDebugPrefs() {
  return readStore();
}

export function debugMatchFlags() {
  const prefs = currentDebugPrefs();
  return {
    debugPrefs: prefs,
    climateFinaleEnabled: prefs.ending,
    forceClimateFinale: prefs.ending,
    enableDonroeDoctrine: prefs.bonus,
    enableCounterweight: prefs.bonus,
    enableOpenHand: prefs.bonus,
    enableSunrise: prefs.bonus,
    enableLongMemory: prefs.arcs,
    enablePowerShift: prefs.events,
  };
}

export function finishedDebugLine(prefs?: Partial<DebugPrefs> | null) {
  return debugSummaryLine(normalizeDebugPrefs(prefs || currentDebugPrefs()));
}

function choiceLabel(value: string) {
  return value.replace(/-/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function debugMenuMarkup(readOnly = false) {
  const prefs = currentDebugPrefs();
  const disabled = readOnly ? "disabled" : "";
  return `<div id="debugMenu" class="debug-menu" role="dialog" aria-label="DEBUG MENU">
    <div class="debug-menu-card">
      <div class="debug-menu-head"><b>DEBUG MENU</b><button type="button" id="debugClose">Close</button></div>
      <p class="debug-version">Version: V1-Ashline:P5B_Cinderwake</p>
      ${SWITCHES.map((row) => `<label class="debug-row"><input type="checkbox" data-debug-switch="${row.key}" ${prefs[row.key] ? "checked" : ""} ${disabled}/> ${row.label}</label>`).join("")}
      <p class="debug-note">Tuning applies to the next match.</p>
      ${DIALS.map((row) => `<label class="debug-row">${row.label}
        <select data-debug-dial="${row.key}" ${disabled}>
          ${row.choices.map((choice) => `<option value="${choice}" ${prefs[row.key] === choice ? "selected" : ""}>${choiceLabel(choice)}</option>`).join("")}
        </select>
      </label>`).join("")}
      <button type="button" id="debugReset" ${disabled}>Reset to defaults</button>
    </div>
  </div>`;
}

export function mountDebugChrome(opts: {
  host?: boolean;
  inMatch?: boolean;
  onKillSwitch?: (prefs: DebugPrefs) => void;
}) {
  const host = opts.host !== false;
  let gear = document.getElementById("debugGear") as HTMLButtonElement | null;
  if (!gear) {
    gear = document.createElement("button");
    gear.id = "debugGear";
    gear.type = "button";
    gear.className = "debug-gear";
    gear.setAttribute("aria-label", "Debug menu");
    gear.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.03 7.03 0 0 0-1.63-.94l-.36-2.54A.5.5 0 0 0 13.9 2h-3.8a.5.5 0 0 0-.5.42l-.36 2.54c-.59.24-1.13.55-1.63.94l-2.39-.96a.5.5 0 0 0-.6.22L2.7 8.48a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94L2.82 14.58a.5.5 0 0 0-.12.64l1.92 3.32c.14.24.43.34.68.22l2.39-.96c.5.39 1.04.7 1.63.94l.36 2.54c.05.24.26.42.5.42h3.8c.24 0 .45-.18.5-.42l.36-2.54c.59-.24 1.13-.55 1.63-.94l2.39.96c.25.12.54.02.68-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/></svg>`;
    document.getElementById("tv")?.appendChild(gear);
  }
  gear.onclick = () => {
    panelOpen = !panelOpen;
    renderDebugPanel(opts);
  };
  if (panelOpen) renderDebugPanel(opts);
}

function renderDebugPanel(opts: { host?: boolean; inMatch?: boolean; onKillSwitch?: (prefs: DebugPrefs) => void }) {
  document.getElementById("debugMenu")?.remove();
  if (!panelOpen) return;
  const wrap = document.createElement("div");
  wrap.innerHTML = debugMenuMarkup(opts.host === false);
  document.getElementById("tv")?.appendChild(wrap.firstElementChild!);
  document.getElementById("debugClose")?.addEventListener("click", () => {
    panelOpen = false;
    document.getElementById("debugMenu")?.remove();
  });
  document.querySelectorAll("[data-debug-switch]").forEach((el) => {
    el.addEventListener("change", () => {
      const key = (el as HTMLInputElement).dataset.debugSwitch as keyof DebugPrefs;
      const prefs = currentDebugPrefs();
      (prefs as unknown as Record<string, unknown>)[key] = (el as HTMLInputElement).checked;
      writeStore(normalizeDebugPrefs(prefs));
      if (opts.inMatch) opts.onKillSwitch?.(currentDebugPrefs());
    });
  });
  document.querySelectorAll("[data-debug-dial]").forEach((el) => {
    el.addEventListener("change", () => {
      const key = (el as HTMLSelectElement).dataset.debugDial as keyof DebugPrefs;
      const prefs = currentDebugPrefs();
      (prefs as unknown as Record<string, unknown>)[key] = (el as HTMLSelectElement).value;
      writeStore(normalizeDebugPrefs(prefs));
    });
  });
  document.getElementById("debugReset")?.addEventListener("click", () => {
    const prefs = currentDebugPrefs();
    const defaults = defaultDebugPrefs();
    writeStore({
      ...prefs,
      quiet_room: defaults.quiet_room,
      morning_coffee: defaults.morning_coffee,
      front_porch: defaults.front_porch,
      potluck: defaults.potluck,
      pacing: defaults.pacing,
      drift: defaults.drift,
      tempo: defaults.tempo,
      balance: defaults.balance,
    });
    renderDebugPanel(opts);
  });
}
