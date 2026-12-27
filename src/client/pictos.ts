/** Compact inline SVG pictographs for second-layer menus. Zero image files. */

const S = (inner: string) =>
  `<svg class="picto" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">${inner}</svg>`;

const PICTOS: Record<string, string> = {
  strike: S(`<path d="M6 24 L16 6 L26 24" fill="none" stroke="#ffe08a" stroke-width="2.2"/><rect x="13" y="18" width="6" height="8" fill="#c9a227"/><path d="M10 26 h12" stroke="#f0c14b" stroke-width="2"/>`),
  raise: S(`<rect x="7" y="14" width="18" height="10" rx="1" fill="#8aa0b8"/><rect x="10" y="10" width="12" height="5" fill="#c9d4e5"/><circle cx="11" cy="25" r="2.2" fill="#f0c14b"/><circle cx="21" cy="25" r="2.2" fill="#f0c14b"/>`),
  air: S(`<path d="M4 18 L16 8 L28 18 L16 15 Z" fill="#7dd3fc"/><path d="M16 15 v10" stroke="#e7eef8" stroke-width="2"/><path d="M10 24 h12" stroke="#f0c14b" stroke-width="1.6"/>`),
  navy: S(`<path d="M5 20 h22 l-3 6 H8 Z" fill="#7dd3fc"/><path d="M16 6 v14" stroke="#ffe08a" stroke-width="2"/><path d="M16 8 h8 l-3 4 h-5" fill="#f0c14b"/>`),
  missile: S(`<path d="M16 4 l4 8 v10 l-4 4 -4-4 V12 Z" fill="#e7eef8"/><path d="M12 22 l-3 6 h4 M20 22 l3 6 h-4" fill="#ff8a8a"/><circle cx="16" cy="12" r="1.6" fill="#0b1320"/>`),
  drones: S(`<circle cx="16" cy="16" r="3" fill="#7dd3fc"/><path d="M6 10 h6 M20 10 h6 M6 22 h6 M20 22 h6" stroke="#f0c14b" stroke-width="2"/><circle cx="7" cy="10" r="2" fill="#c9d4e5"/><circle cx="25" cy="10" r="2" fill="#c9d4e5"/><circle cx="7" cy="22" r="2" fill="#c9d4e5"/><circle cx="25" cy="22" r="2" fill="#c9d4e5"/>`),
  blockade: S(`<circle cx="16" cy="16" r="10" fill="none" stroke="#7dd3fc" stroke-width="2"/><path d="M8 16 h16" stroke="#ff8a8a" stroke-width="2.4"/><path d="M16 8 v16" stroke="#f0c14b" stroke-width="1.4"/>`),
  grain: S(`<path d="M16 26 V10" stroke="#f0c14b" stroke-width="2"/><path d="M16 12 q-7 2 -8 8 M16 12 q7 2 8 8 M16 16 q-6 2 -6 7 M16 16 q6 2 6 7" fill="none" stroke="#ffe08a" stroke-width="1.6"/>`),
  aid: S(`<rect x="8" y="8" width="16" height="16" rx="2" fill="#1f8a4c"/><path d="M16 11 v10 M11 16 h10" stroke="#fff" stroke-width="2.4"/>`),
  negotiate: S(`<path d="M6 20 q6-10 10-4 q4-8 10 2" fill="none" stroke="#7dd3fc" stroke-width="2"/><circle cx="10" cy="22" r="2" fill="#f0c14b"/><circle cx="22" cy="22" r="2" fill="#f0c14b"/>`),
  intel: S(`<circle cx="14" cy="14" r="7" fill="none" stroke="#7dd3fc" stroke-width="2"/><path d="M19 19 l7 7" stroke="#f0c14b" stroke-width="2.4"/>`),
  sanction: S(`<rect x="7" y="8" width="18" height="16" rx="2" fill="none" stroke="#f0c14b" stroke-width="2"/><path d="M10 20 L22 12" stroke="#ff8a8a" stroke-width="2.2"/>`),
  defend: S(`<path d="M16 4 L26 8 v8 c0 7-5 11-10 13 C11 27 6 23 6 16 V8 Z" fill="#1a3a5c" stroke="#7dd3fc" stroke-width="1.6"/><path d="M11 16 l4 4 7-8" fill="none" stroke="#ffe08a" stroke-width="2"/>`),
  invest: S(`<rect x="6" y="18" width="5" height="8" fill="#7dd3fc"/><rect x="13.5" y="12" width="5" height="14" fill="#f0c14b"/><rect x="21" y="8" width="5" height="18" fill="#86efac"/>`),
  cyberwar: S(`<rect x="6" y="8" width="20" height="14" rx="2" fill="none" stroke="#7dd3fc" stroke-width="2"/><path d="M10 22 h12" stroke="#f0c14b" stroke-width="2"/><path d="M12 14 h8" stroke="#86efac" stroke-width="1.6"/>`),
  cultural: S(`<rect x="6" y="8" width="20" height="14" rx="2" fill="#162235" stroke="#f0c14b" stroke-width="1.6"/><path d="M10 18 l4-6 4 4 4-5" fill="none" stroke="#7dd3fc" stroke-width="1.6"/>`),
  artillery: S(`<circle cx="16" cy="18" r="8" fill="none" stroke="#ff8a8a" stroke-width="2"/><path d="M16 6 v8" stroke="#f0c14b" stroke-width="2"/><circle cx="16" cy="18" r="2" fill="#ffe08a"/>`),
  research: S(`<circle cx="16" cy="16" r="8" fill="none" stroke="#7dffb3" stroke-width="2"/><path d="M16 10 v12 M10 16 h12" stroke="#7dffb3" stroke-width="1.6"/>`),
  self: S(`<circle cx="16" cy="12" r="5" fill="#7dd3fc"/><path d="M7 26 q9-10 18 0" fill="#1a3a5c" stroke="#7dd3fc" stroke-width="1.4"/>`),
  target: S(`<circle cx="16" cy="16" r="10" fill="none" stroke="#f0c14b" stroke-width="1.8"/><circle cx="16" cy="16" r="5" fill="none" stroke="#ff8a8a" stroke-width="1.8"/><circle cx="16" cy="16" r="1.8" fill="#ffe08a"/>`),
};

const SHORT: Record<string, string> = {
  strike: "TANKS",
  raise: "ARMY",
  air: "JETS",
  navy: "NAVY",
  missile: "NUKES",
  drones: "DRONES",
  blockade: "BLOCK",
  grain: "TRADE",
  aid: "AID",
  negotiate: "PEACE",
  intel: "SPY",
  sanction: "SANCTION",
  defend: "FORTIFY",
  invest: "BUILD",
  cyberwar: "CYBER",
  cultural: "INFO",
  artillery: "GUNS",
  research: "TECH",
};

export function pictoSvg(type: string) {
  return PICTOS[type] || PICTOS.target;
}

export function pictoWord(type: string, fallback = "") {
  return SHORT[type] || (fallback.split(/\s+/).slice(-1)[0] || type).toUpperCase();
}

export function selfBadge() {
  return `<span class="who-badge self">${PICTOS.self}<b>YOU</b></span>`;
}

export function targetBadge() {
  return `<span class="who-badge target">${PICTOS.target}<b>TARGET</b></span>`;
}
