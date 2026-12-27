/** Compact inline SVG war-room globe. Continents are simplified vectors, not rasters. */
export function titleGlobeSvg(): string {
  const meridians = [-60, -30, 0, 30, 60]
    .map((lon) => {
      const x = 100 + lon * 0.92;
      const rx = Math.max(8, 78 * Math.cos((lon * Math.PI) / 180));
      return `<ellipse cx="${x}" cy="100" rx="${rx}" ry="78" />`;
    })
    .join("");
  const parallels = [-50, -25, 0, 25, 50]
    .map((lat) => {
      const y = 100 - lat * 0.92;
      const rx = 78 * Math.cos((lat * Math.PI) / 180);
      return `<ellipse cx="100" cy="${y}" rx="${rx}" ry="${Math.max(4, rx * 0.18)}" />`;
    })
    .join("");
  return `<svg class="globe-svg" viewBox="0 0 200 200" role="img" aria-label="Tactical globe">
    <defs>
      <radialGradient id="globeSea" cx="38%" cy="32%" r="70%">
        <stop offset="0" stop-color="#1a6ea3"/>
        <stop offset="0.55" stop-color="#0a3a5c"/>
        <stop offset="1" stop-color="#041824"/>
      </radialGradient>
      <radialGradient id="globeShade" cx="32%" cy="28%" r="72%">
        <stop offset="0" stop-color="#ffffff" stop-opacity=".18"/>
        <stop offset="0.45" stop-color="#ffffff" stop-opacity="0"/>
        <stop offset="1" stop-color="#000814" stop-opacity=".45"/>
      </radialGradient>
      <clipPath id="globeClip"><circle cx="100" cy="100" r="78"/></clipPath>
      <linearGradient id="sweepGrad" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#7dd3fc" stop-opacity="0"/>
        <stop offset="1" stop-color="#7dd3fc" stop-opacity=".38"/>
      </linearGradient>
    </defs>
    <circle cx="100" cy="100" r="86" fill="none" stroke="#f0c14b" stroke-width="2.4"/>
    <circle cx="100" cy="100" r="82" fill="none" stroke="rgba(240,193,75,.28)" stroke-width="6"/>
    <g clip-path="url(#globeClip)">
      <circle cx="100" cy="100" r="78" fill="url(#globeSea)"/>
      <g class="globe-land" fill="#d7c07a" stroke="#8a7030" stroke-width="0.55" stroke-linejoin="round" opacity=".94">
        <path d="M39 51l7-5 9 1 6 5 2 6-4 4 3 5-2 6-6 3-3 6-5-1-4-6-5-2-2-7 2-8z"/>
        <path d="M48 84l6-2 6 4 2 8-2 12-4 12-6 6-5-4-2-12 1-12 4-12z"/>
        <path d="M68 40l7-2 5 3-1 6-6 2-6-3z"/>
        <path d="M86 49l8-4 12 1 6 5-2 5-8 3-10-1-7-4z"/>
        <path d="M90 62l9-2 10 4 4 10-1 14-5 12-8 6-8-5-4-12 1-14 2-13z"/>
        <path d="M112 47l14-5 18 1 14 6 6 8-3 8-10 5-14 2-14-3-10-7-3-8z"/>
        <path d="M128 78l8 1 6 6-1 8-7 4-8-3-2-8z"/>
        <path d="M146 108l10-2 8 5-1 8-8 5-10-2-3-7z"/>
        <path d="M78 118l5 1 2 5-3 4-5-1-2-5z"/>
      </g>
      <g class="globe-grid" fill="none" stroke="rgba(186,230,253,.28)" stroke-width="0.7">
        <circle cx="100" cy="100" r="78"/>
        ${meridians}${parallels}
      </g>
      <g class="globe-sweep">
        <path d="M100 100 L100 22 A78 78 0 0 1 168 78 Z" fill="url(#sweepGrad)"/>
      </g>
      <circle cx="100" cy="100" r="78" fill="url(#globeShade)"/>
    </g>
    <circle cx="100" cy="100" r="78" fill="none" stroke="#f8e7b0" stroke-width="1.4"/>
    <circle cx="100" cy="100" r="3.2" fill="#f0c14b"/>
  </svg>`;
}
