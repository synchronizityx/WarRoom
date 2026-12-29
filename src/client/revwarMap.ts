/** Progressive 1776 parchment map. Inline SVG only — no globe, no England landmass. */

export type RevwarMapStage = 1 | 2 | 3;

const PARCHMENT = "#e6d3a3";
const INK = "#3b2a18";
const SEA = "#c4b48a";

function grid() {
  const lines: string[] = [];
  for (let x = 40; x < 640; x += 40) lines.push(`<line x1="${x}" y1="20" x2="${x}" y2="380" />`);
  for (let y = 40; y < 380; y += 40) lines.push(`<line x1="20" y1="${y}" x2="620" y2="${y}" />`);
  return `<g class="parchment-grid" fill="none" stroke="rgba(70,48,24,.22)" stroke-width="0.7">${lines.join("")}</g>`;
}

function compass() {
  return `<g class="parchment-compass" transform="translate(78,78)" fill="none" stroke="${INK}" stroke-width="1.2">
    <circle r="22" fill="rgba(230,211,163,.55)"/>
    <path d="M0-18 L4 0 L0 18 L-4 0 Z" fill="${INK}"/>
    <path d="M-18 0 L0-4 L18 0 L0 4 Z" fill="#7a1f1f"/>
    <text y="-26" text-anchor="middle" fill="${INK}" font-size="9" font-family="Georgia, serif">N</text>
  </g>`;
}

function newEngland() {
  return `<g class="map-stage map-new-england" fill="#d7c08a" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round">
    <path data-n="patriots" class="land valid" d="M392 78 L418 72 L438 86 L446 112 L430 128 L404 124 L388 104 Z"/>
    <path d="M404 124 L430 128 L438 150 L418 168 L396 158 L390 138 Z"/>
    <path d="M418 168 L446 162 L458 184 L438 198 L414 188 Z"/>
    <path d="M396 158 L418 168 L414 188 L392 196 L378 176 Z"/>
    <circle cx="424" cy="108" r="2.2" fill="${INK}"/>
    <circle cx="430" cy="146" r="2.2" fill="${INK}"/>
    <circle cx="438" cy="180" r="2.2" fill="${INK}"/>
    <text x="452" y="112" fill="${INK}" font-size="11" font-family="Georgia, serif">Boston</text>
    <text x="456" y="152" fill="${INK}" font-size="10" font-family="Georgia, serif">Concord</text>
    <text x="462" y="186" fill="${INK}" font-size="10" font-family="Georgia, serif">Newport</text>
  </g>`;
}

function colonies() {
  return `<g class="map-stage map-colonies" fill="#d2b87c" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round">
    <path data-n="patriots" class="land valid" d="M378 176 L414 188 L438 198 L452 230 L448 268 L430 304 L404 332 L372 338 L348 312 L338 274 L346 236 L358 204 Z"/>
    <circle cx="418" cy="228" r="2.2" fill="${INK}"/>
    <circle cx="400" cy="286" r="2.2" fill="${INK}"/>
    <text x="456" y="236" fill="${INK}" font-size="11" font-family="Georgia, serif">New York</text>
    <text x="430" y="292" fill="${INK}" font-size="11" font-family="Georgia, serif">Philadelphia</text>
    <text x="392" y="336" fill="${INK}" font-size="11" font-family="Georgia, serif">Virginia</text>
  </g>`;
}

function fullColonies() {
  return `<g class="map-stage map-full" fill="#cbb06e" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round">
    <path data-n="patriots" class="land valid" d="M338 236 L348 312 L372 338 L404 332 L418 348 L392 372 L330 378 L268 360 L214 328 L188 286 L196 248 L230 222 L278 214 L318 222 Z"/>
    <path d="M214 328 L188 286 L160 300 L148 338 L176 362 L214 354 Z"/>
    <circle cx="292" cy="268" r="2.2" fill="${INK}"/>
    <circle cx="248" cy="318" r="2.2" fill="${INK}"/>
    <text x="300" y="262" fill="${INK}" font-size="11" font-family="Georgia, serif">Ohio</text>
    <text x="168" y="292" fill="${INK}" font-size="11" font-family="Georgia, serif">Mississippi</text>
  </g>`;
}

function crownFleet() {
  return `<g class="crown-fleet" data-n="crown">
    <path class="land valid" d="M512 214 q18 -10 36 0 q-8 16 -18 18 q-12 -2 -18 -18z" fill="#7a1f1f" stroke="${INK}" stroke-width="1.1"/>
    <path d="M530 196 L530 214" stroke="${INK}" stroke-width="1.2"/>
    <path d="M530 198 L546 208 L530 210 Z" fill="#f7f1df"/>
    <text x="548" y="232" fill="${INK}" font-size="10" font-family="Georgia, serif">Royal Navy</text>
  </g>`;
}

function letterOverlay() {
  return `<g class="sealed-letter" aria-label="Sealed letter by ship">
    <rect x="214" y="118" width="212" height="148" rx="6" fill="#f0e0b4" stroke="${INK}" stroke-width="1.6"/>
    <path d="M214 118 L320 196 L426 118" fill="none" stroke="${INK}" stroke-width="1.3"/>
    <circle cx="320" cy="196" r="16" fill="#9b1c1c" stroke="#5c1010" stroke-width="1.4"/>
    <circle cx="320" cy="196" r="7" fill="#c43c3c"/>
    <text x="320" y="250" text-anchor="middle" fill="${INK}" font-size="12" font-family="Georgia, serif">Dispatch by ship</text>
  </g>`;
}

export function revwarMapSvg(opts: { stage: RevwarMapStage; letter?: boolean; unroll?: boolean }) {
  const stage = opts.stage;
  return `<svg class="map revwar-map ${opts.unroll ? "unroll" : ""}" viewBox="0 0 640 400" role="img" aria-label="1776 parchment map">
    <rect width="640" height="400" fill="${PARCHMENT}"/>
    <rect x="10" y="10" width="620" height="380" fill="${SEA}" opacity=".28"/>
    ${grid()}
    ${compass()}
    ${stage >= 3 ? fullColonies() : ""}
    ${stage >= 2 ? colonies() : ""}
    ${newEngland()}
    ${crownFleet()}
    ${opts.letter ? letterOverlay() : ""}
  </svg>`;
}

export function crisisIsMapLetter(crisis: { id?: string; tags?: string[] } | null | undefined) {
  return (crisis?.tags || []).some((tag) => String(tag).toLowerCase() === "map_letter");
}
