/** Unique full-color vector flags. Clip IDs never collide. Coalition seats never steal a member flag. */

let flagSeq = 0;

const NATION_ISO: Record<string, string> = {
  usa: "USA", patriots: "USA", prc: "CHN", rus: "RUS", india: "IND",
  eu: "EUU", uk: "GBR", crown: "GBR", gbr: "GBR", ussr: "SUN",
  ger: "DEU", deu: "DEU", france: "FRA", fra: "FRA", spain: "ESP",
  dutch: "NLD", nld: "NLD", native: "NAT", jpn: "JPN", japan: "JPN",
  can: "CAN", aus: "AUS", isr: "ISR", irn: "IRN", sau: "SAU", egy: "EGY",
  tur: "TUR", syr: "SYR", lbn: "LBN", jor: "JOR", irq: "IRQ", yem: "YEM",
  are: "ARE", qat: "QAT", kwt: "KWT", omn: "OMN", pse: "PSE",
};

export const MUST_HAVE_FLAGS = [
  "CAN", "AUS", "USA", "CHN", "RUS", "IND", "JPN", "ISR", "GBR", "FRA", "DEU",
  "IRN", "SAU", "EGY", "TUR", "SYR", "LBN", "JOR", "IRQ", "YEM", "ARE", "QAT",
  "KWT", "OMN", "PSE", "LBY", "TUN", "DZA", "MAR", "BHR",
] as const;

function hashIso(iso: string) {
  let h = 2166136261;
  for (const ch of iso) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

function unionJack() {
  return `<rect width="60" height="40" fill="#012169"/>
    <path d="M0,0 L60,40 M60,0 L0,40" stroke="#fff" stroke-width="8"/>
    <path d="M0,0 L60,40 M60,0 L0,40" stroke="#c8102e" stroke-width="3"/>
    <path d="M30,0 V40 M0,20 H60" stroke="#fff" stroke-width="12"/>
    <path d="M30,0 V40 M0,20 H60" stroke="#c8102e" stroke-width="6"/>`;
}

function balkenkreuz() {
  return `<rect width="60" height="13.4" fill="#000"/><rect y="13.3" width="60" height="13.4" fill="#fff"/><rect y="26.6" width="60" height="13.4" fill="#d00"/>
    <path d="M22 12 h16 v4 h8 v8 h-8 v4 h-16 v-4 h-8 v-8 h8 z" fill="#fff"/>
    <path d="M24 14 h12 v4 h6 v4 h-6 v4 h-12 v-4 h-6 v-4 h6 z" fill="#1a1a1a"/>`;
}

function maple() {
  return `<path d="M30 7 l2.4 7.2 7.6.2-6 4.8 2.2 7.2L30 22.4 23.8 26.4 26 19.2 20 14.4l7.6-.2Z" fill="#d52b1e"/>`;
}

function star(cx: number, cy: number, r: number, fill = "#fff") {
  const pts = Array.from({ length: 5 }, (_, i) => {
    const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
    return `${cx + Math.cos(a) * r},${cy + Math.sin(a) * r}`;
  }).join(" ");
  return `<polygon points="${pts}" fill="${fill}"/>`;
}

/** Inner artwork only — no <defs>. Unique per ISO / nation. */
export function flagInner(id: string, era = "modern"): string {
  const raw = (id || "").trim();
  const iso = (NATION_ISO[raw] || (raw.length === 3 ? raw.toUpperCase() : raw.toUpperCase())).slice(0, 3);
  const key = raw === "patriots" || (era === "revwar" && iso === "USA") ? "BETSY"
    : raw === "loyal" ? "LOY"
    : iso === "DEU" && era === "ww2" ? "GERWW2"
    : iso === "CAN" && era === "ww2" ? "CANWW2"
    : iso === "SUN" || raw === "ussr" ? "SUN"
    : raw === "saucers" || iso === "UFO" ? "UFO"
    : iso;

  const HAND: Record<string, string> = {
    USA: `<rect width="60" height="40" fill="#b22234"/>${Array.from({ length: 13 }, (_, i) =>
      `<rect y="${(i * 40) / 13}" width="60" height="${40 / 13 + 0.15}" fill="${i % 2 ? "#fff" : "#b22234"}"/>`).join("")}<rect width="24" height="21.6" fill="#3c3b6e"/>${
      Array.from({ length: 9 }, (_, i) => `<circle cx="${4 + (i % 5) * 4}" cy="${3.2 + Math.floor(i / 5) * 4.6}" r="1.05" fill="#fff"/>`).join("")}`,
    BETSY: `<rect width="60" height="40" fill="#b22234"/>${Array.from({ length: 13 }, (_, i) =>
      `<rect y="${(i * 40) / 13}" width="60" height="${40 / 13 + 0.15}" fill="${i % 2 ? "#fff" : "#b22234"}"/>`).join("")}<rect width="24" height="21.6" fill="#0a3161"/>${
      Array.from({ length: 13 }, (_, i) => {
        const a = (i / 13) * Math.PI * 2 - Math.PI / 2;
        return `<circle cx="${12 + Math.cos(a) * 7}" cy="${10.8 + Math.sin(a) * 6.2}" r="1.05" fill="#fff"/>`;
      }).join("")}`,
    LOY: `<rect width="60" height="40" fill="#c8102e"/>${unionJack().replace(/width="60"/, 'width="30"').replace(/height="40"/, 'height="20"')}`,
    CAN: `<rect width="60" height="40" fill="#fff"/><rect width="15" height="40" fill="#d52b1e"/><rect x="45" width="15" height="40" fill="#d52b1e"/>${maple()}`,
    CANWW2: `${unionJack()}<rect x="24" y="0" width="36" height="40" fill="#af1e2d"/><rect x="26" y="8" width="32" height="24" fill="#f4e7c3"/><circle cx="42" cy="20" r="7" fill="none" stroke="#1d4aa0" stroke-width="1.4"/>${maple()}`,
    AUS: `${unionJack()}<rect x="30" width="30" height="40" fill="#012169"/><g fill="#fff">${star(48, 28, 4)}${star(42, 14, 2.2)}${star(52, 16, 2)}${star(54, 24, 1.8)}${star(40, 24, 1.8)}${star(12, 28, 2.4)}</g>`,
    NZL: `${unionJack()}<rect x="30" width="30" height="40" fill="#012169"/><g fill="#cc142b" stroke="#fff" stroke-width=".6">${star(46, 14, 3)}${star(52, 22, 2.4)}${star(44, 28, 2.6)}${star(38, 20, 2)}</g>`,
    GBR: unionJack(),
    CHN: `<rect width="60" height="40" fill="#de2910"/>${star(12, 12, 6, "#ffde00")}<g fill="#ffde00">${star(22, 6, 2)}${star(26, 11, 2)}${star(26, 17, 2)}${star(22, 22, 2)}</g>`,
    RUS: `<rect width="60" height="13.4" fill="#fff"/><rect y="13.3" width="60" height="13.4" fill="#0039a6"/><rect y="26.6" width="60" height="13.4" fill="#d52b1e"/>`,
    IND: `<rect width="60" height="13.4" fill="#ff9933"/><rect y="13.3" width="60" height="13.4" fill="#fff"/><rect y="26.6" width="60" height="13.4" fill="#138808"/><circle cx="30" cy="20" r="5.2" fill="none" stroke="#000080" stroke-width="1.3"/><circle cx="30" cy="20" r="1.1" fill="#000080"/>`,
    JPN: `<rect width="60" height="40" fill="#fff"/><circle cx="30" cy="20" r="12" fill="#bc002d"/>`,
    ISR: `<rect width="60" height="40" fill="#fff"/><rect y="6" width="60" height="5" fill="#0038b8"/><rect y="29" width="60" height="5" fill="#0038b8"/><polygon points="30,11 38,25 22,25" fill="none" stroke="#0038b8" stroke-width="1.6"/><polygon points="30,29 22,15 38,15" fill="none" stroke="#0038b8" stroke-width="1.6"/>`,
    FRA: `<rect width="20" height="40" fill="#002395"/><rect x="20" width="20" height="40" fill="#fff"/><rect x="40" width="20" height="40" fill="#ed2939"/>`,
    DEU: `<rect width="60" height="13.4" fill="#000"/><rect y="13.3" width="60" height="13.4" fill="#dd0000"/><rect y="26.6" width="60" height="13.4" fill="#ffce00"/>`,
    GERWW2: balkenkreuz(),
    SUN: `<rect width="60" height="40" fill="#cc0000"/><polygon points="14,8 16,13.4 22,13.4 17.2,16.6 19,22 14,18.6 9,22 10.8,16.6 6,13.4 12,13.4" fill="#ffd700"/><path d="M10 24 h12 v2 h-12z" fill="#ffd700"/><path d="M8 22 q10 10 20 2" fill="none" stroke="#ffd700" stroke-width="1.6"/>`,
    EUU: `<rect width="60" height="40" fill="#003399"/>${Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      return `<circle cx="${30 + Math.cos(a) * 11}" cy="${20 + Math.sin(a) * 11}" r="1.55" fill="#ffcc00"/>`;
    }).join("")}`,
    IRN: `<rect width="60" height="13.4" fill="#239f40"/><rect y="13.3" width="60" height="13.4" fill="#fff"/><rect y="26.6" width="60" height="13.4" fill="#da0000"/><circle cx="30" cy="20" r="4.2" fill="none" stroke="#da0000" stroke-width="1.4"/>`,
    SAU: `<rect width="60" height="40" fill="#006c35"/><path d="M10 16 h40 M18 16 v10 M42 16 v10" stroke="#fff" stroke-width="2.2" fill="none"/><rect x="18" y="28" width="24" height="3" rx="1" fill="#fff"/>`,
    EGY: `<rect width="60" height="13.4" fill="#ce1126"/><rect y="13.3" width="60" height="13.4" fill="#fff"/><rect y="26.6" width="60" height="13.4" fill="#000"/>${star(30, 20, 5, "#c09300")}`,
    TUR: `<rect width="60" height="40" fill="#e30a17"/><circle cx="24" cy="20" r="9" fill="#fff"/><circle cx="27" cy="20" r="7" fill="#e30a17"/>${star(36, 20, 5, "#fff")}`,
    SYR: `<rect width="60" height="13.4" fill="#ce1126"/><rect y="13.3" width="60" height="13.4" fill="#fff"/><rect y="26.6" width="60" height="13.4" fill="#000"/>${star(22, 20, 4, "#239f40")}${star(38, 20, 4, "#239f40")}`,
    LBN: `<rect width="60" height="12" fill="#ed1c24"/><rect y="12" width="60" height="16" fill="#fff"/><rect y="28" width="60" height="12" fill="#ed1c24"/><path d="M30 14 l6 10 h-4 v6 h-4 v-6 h-4z" fill="#00a651"/>`,
    JOR: `<rect width="60" height="13.4" fill="#000"/><rect y="13.3" width="60" height="13.4" fill="#fff"/><rect y="26.6" width="60" height="13.4" fill="#007a3d"/><path d="M0,0 L22,20 L0,40Z" fill="#ce1126"/>${star(8, 20, 3, "#fff")}`,
    IRQ: `<rect width="60" height="13.4" fill="#ce1126"/><rect y="13.3" width="60" height="13.4" fill="#fff"/><rect y="26.6" width="60" height="13.4" fill="#000"/><text x="30" y="23" text-anchor="middle" font-size="8" font-weight="700" fill="#007a3d">IRAQ</text>`,
    YEM: `<rect width="60" height="13.4" fill="#ce1126"/><rect y="13.3" width="60" height="13.4" fill="#fff"/><rect y="26.6" width="60" height="13.4" fill="#000"/>`,
    ARE: `<rect width="60" height="13.4" fill="#00732f"/><rect y="13.3" width="60" height="13.4" fill="#fff"/><rect y="26.6" width="60" height="13.4" fill="#000"/><rect width="16" height="40" fill="#ff0000"/>`,
    QAT: `<rect width="60" height="40" fill="#8a1538"/><path d="M18,0 V40 L10,36 L18,32 L10,28 L18,24 L10,20 L18,16 L10,12 L18,8 L10,4 L18,0Z" fill="#fff"/>`,
    KWT: `<rect width="60" height="13.4" fill="#007a3d"/><rect y="13.3" width="60" height="13.4" fill="#fff"/><rect y="26.6" width="60" height="13.4" fill="#ce1126"/><path d="M0,0 L16,13.4 V26.6 L0,40Z" fill="#000"/>`,
    OMN: `<rect width="60" height="13.4" fill="#fff"/><rect y="13.3" width="60" height="13.4" fill="#d81e05"/><rect y="26.6" width="60" height="13.4" fill="#00823b"/><rect width="16" height="40" fill="#d81e05"/>${star(8, 10, 3, "#fff")}`,
    PSE: `<rect width="60" height="13.4" fill="#000"/><rect y="13.3" width="60" height="13.4" fill="#fff"/><rect y="26.6" width="60" height="13.4" fill="#007a3d"/><path d="M0,0 L22,20 L0,40Z" fill="#ce1126"/>`,
    LBY: `<rect width="60" height="12" fill="#e70013"/><rect y="12" width="60" height="16" fill="#000"/><rect y="28" width="60" height="12" fill="#239e46"/><circle cx="28" cy="20" r="5" fill="#fff"/><circle cx="30" cy="20" r="4" fill="#000"/>${star(34, 20, 3, "#fff")}`,
    TUN: `<rect width="60" height="40" fill="#e70013"/><circle cx="30" cy="20" r="10" fill="#fff"/><circle cx="30" cy="20" r="7" fill="#e70013"/><circle cx="32" cy="20" r="5.2" fill="#fff"/>${star(33, 20, 4, "#e70013")}`,
    DZA: `<rect width="30" height="40" fill="#006233"/><rect x="30" width="30" height="40" fill="#fff"/><circle cx="30" cy="20" r="8" fill="#d21034"/><circle cx="33" cy="20" r="6.4" fill="#fff"/>${star(34, 20, 4, "#d21034")}`,
    MAR: `<rect width="60" height="40" fill="#c1272d"/>${star(30, 20, 9, "#006233")}`,
    ITA: `<rect width="20" height="40" fill="#009246"/><rect x="20" width="20" height="40" fill="#fff"/><rect x="40" width="20" height="40" fill="#ce2b37"/>`,
    ESP: `<rect width="60" height="40" fill="#c60b1e"/><rect y="10" width="60" height="20" fill="#ffc400"/><rect x="12" y="14" width="10" height="12" fill="#c60b1e"/>`,
    NLD: `<rect width="60" height="13.4" fill="#ae1c28"/><rect y="13.3" width="60" height="13.4" fill="#fff"/><rect y="26.6" width="60" height="13.4" fill="#21468b"/>`,
    BEL: `<rect width="20" height="40" fill="#000"/><rect x="20" width="20" height="40" fill="#fadc0a"/><rect x="40" width="20" height="40" fill="#ed2939"/>`,
    CHE: `<rect width="60" height="40" fill="#ff0000"/><rect x="25" y="8" width="10" height="24" fill="#fff"/><rect x="18" y="15" width="24" height="10" fill="#fff"/>`,
    POL: `<rect width="60" height="20" fill="#fff"/><rect y="20" width="60" height="20" fill="#dc143c"/>`,
    UKR: `<rect width="60" height="20" fill="#005bbb"/><rect y="20" width="60" height="20" fill="#ffd500"/>`,
    BLR: `<rect width="60" height="26" fill="#c8311e"/><rect y="26" width="60" height="14" fill="#4aa657"/><rect width="10" height="40" fill="#fff"/>`,
    SWE: `<rect width="60" height="40" fill="#006aa7"/><rect x="16" width="8" height="40" fill="#fecc00"/><rect y="16" width="60" height="8" fill="#fecc00"/>`,
    NOR: `<rect width="60" height="40" fill="#ba0c2f"/><rect x="16" width="8" height="40" fill="#fff"/><rect y="16" width="60" height="8" fill="#fff"/><rect x="18" width="4" height="40" fill="#00205b"/><rect y="18" width="60" height="4" fill="#00205b"/>`,
    FIN: `<rect width="60" height="40" fill="#fff"/><rect x="16" width="10" height="40" fill="#003580"/><rect y="15" width="60" height="10" fill="#003580"/>`,
    DNK: `<rect width="60" height="40" fill="#c60c30"/><rect x="18" width="6" height="40" fill="#fff"/><rect y="17" width="60" height="6" fill="#fff"/>`,
    IRL: `<rect width="20" height="40" fill="#169b62"/><rect x="20" width="20" height="40" fill="#fff"/><rect x="40" width="20" height="40" fill="#ff883e"/>`,
    PRT: `<rect width="24" height="40" fill="#006600"/><rect x="24" width="36" height="40" fill="#ff0000"/><circle cx="24" cy="20" r="7" fill="#f4e04d"/>`,
    GRC: `<rect width="60" height="40" fill="#0d5ead"/>${Array.from({ length: 9 }, (_, i) =>
      `<rect y="${i * (40 / 9)}" width="60" height="${40 / 9}" fill="${i % 2 ? "#fff" : "#0d5ead"}"/>`).join("")}<rect width="22" height="22.2" fill="#0d5ead"/><rect x="8" width="6" height="22.2" fill="#fff"/><rect y="8" width="22" height="6" fill="#fff"/>`,
    AUT: `<rect width="60" height="13.4" fill="#ed2939"/><rect y="13.3" width="60" height="13.4" fill="#fff"/><rect y="26.6" width="60" height="13.4" fill="#ed2939"/>`,
    HUN: `<rect width="60" height="13.4" fill="#c8102e"/><rect y="13.3" width="60" height="13.4" fill="#fff"/><rect y="26.6" width="60" height="13.4" fill="#00843d"/>`,
    CZE: `<rect width="60" height="20" fill="#fff"/><rect y="20" width="60" height="20" fill="#d7141a"/><path d="M0,0 L26,20 L0,40Z" fill="#11457e"/>`,
    SVK: `<rect width="60" height="13.4" fill="#fff"/><rect y="13.3" width="60" height="13.4" fill="#0b4ea2"/><rect y="26.6" width="60" height="13.4" fill="#ee1c25"/><path d="M12 10 h10 v20 h-10z" fill="#fff"/>`,
    ROU: `<rect width="20" height="40" fill="#002b7f"/><rect x="20" width="20" height="40" fill="#fcd116"/><rect x="40" width="20" height="40" fill="#ce1126"/>`,
    BGR: `<rect width="60" height="13.4" fill="#fff"/><rect y="13.3" width="60" height="13.4" fill="#00966e"/><rect y="26.6" width="60" height="13.4" fill="#d62612"/>`,
    POL2: "",
    MEX: `<rect width="20" height="40" fill="#006847"/><rect x="20" width="20" height="40" fill="#fff"/><rect x="40" width="20" height="40" fill="#ce1126"/><circle cx="30" cy="20" r="5" fill="#c09300"/>`,
    BRA: `<rect width="60" height="40" fill="#009c3b"/><polygon points="30,6 54,20 30,34 6,20" fill="#ffdf00"/><circle cx="30" cy="20" r="8" fill="#002776"/>`,
    ARG: `<rect width="60" height="13.4" fill="#74acdf"/><rect y="13.3" width="60" height="13.4" fill="#fff"/><rect y="26.6" width="60" height="13.4" fill="#74acdf"/><circle cx="30" cy="20" r="5" fill="#f6b40e"/>`,
    CHL: `<rect width="60" height="20" fill="#fff"/><rect y="20" width="60" height="20" fill="#d52b1e"/><rect width="20" height="20" fill="#0039a6"/>${star(10, 10, 5, "#fff")}`,
    COL: `<rect width="60" height="20" fill="#fcd116"/><rect y="20" width="60" height="10" fill="#003893"/><rect y="30" width="60" height="10" fill="#ce1126"/>`,
    PER: `<rect width="20" height="40" fill="#d91023"/><rect x="20" width="20" height="40" fill="#fff"/><rect x="40" width="20" height="40" fill="#d91023"/>`,
    VEN: `<rect width="60" height="13.4" fill="#fcd116"/><rect y="13.3" width="60" height="13.4" fill="#003893"/><rect y="26.6" width="60" height="13.4" fill="#ce1126"/>${star(22, 20, 2.4)}${star(30, 18, 2.4)}${star(38, 20, 2.4)}`,
    CUB: `<rect width="60" height="8" fill="#002a8f"/><rect y="8" width="60" height="8" fill="#fff"/><rect y="16" width="60" height="8" fill="#002a8f"/><rect y="24" width="60" height="8" fill="#fff"/><rect y="32" width="60" height="8" fill="#002a8f"/><path d="M0,0 L22,20 L0,40Z" fill="#cf142b"/>${star(8, 20, 4)}`,
    KOR: `<rect width="60" height="40" fill="#fff"/><circle cx="30" cy="20" r="10" fill="#cd2e3a"/><path d="M20 20 a10 10 0 0 0 20 0" fill="#0047a0"/>`,
    KAZ: `<rect width="60" height="40" fill="#00afca"/><circle cx="30" cy="14" r="6" fill="#fac50f"/><path d="M18 32 Q30 20 42 32" fill="none" stroke="#fac50f" stroke-width="2"/>`,
    MNG: `<rect width="20" height="40" fill="#c4272f"/><rect x="20" width="20" height="40" fill="#015197"/><rect x="40" width="20" height="40" fill="#c4272f"/><rect x="7" y="8" width="6" height="24" fill="#f9cf02"/>`,
    ISL: `<rect width="60" height="40" fill="#02529c"/><rect x="16" width="8" height="40" fill="#fff"/><rect y="16" width="60" height="8" fill="#fff"/><rect x="18" width="4" height="40" fill="#dc1e35"/><rect y="18" width="60" height="4" fill="#dc1e35"/>`,
    PRK: `<rect width="60" height="40" fill="#024fa2"/><rect y="8" width="60" height="24" fill="#fff"/><rect y="10" width="60" height="20" fill="#ed1c27"/>${star(18, 20, 6)}`,
    PAK: `<rect width="60" height="40" fill="#01411c"/><rect width="14" height="40" fill="#fff"/><circle cx="36" cy="20" r="9" fill="#fff"/><circle cx="40" cy="18" r="7.2" fill="#01411c"/>${star(44, 16, 3)}`,
    BGD: `<rect width="60" height="40" fill="#006a4e"/><circle cx="26" cy="20" r="11" fill="#f42a41"/>`,
    IDN: `<rect width="60" height="20" fill="#ce1126"/><rect y="20" width="60" height="20" fill="#fff"/>`,
    VNM: `<rect width="60" height="40" fill="#da251d"/>${star(30, 20, 12, "#ff0")}`,
    THA: `<rect width="60" height="6.6" fill="#a51931"/><rect y="6.6" width="60" height="6.6" fill="#fff"/><rect y="13.2" width="60" height="13.6" fill="#2d2a4a"/><rect y="26.8" width="60" height="6.6" fill="#fff"/><rect y="33.4" width="60" height="6.6" fill="#a51931"/>`,
    PHL: `<rect y="0" width="60" height="20" fill="#0038a8"/><rect y="20" width="60" height="20" fill="#ce1126"/><path d="M0,0 L22,20 L0,40Z" fill="#fff"/>${star(8, 20, 4, "#fcd116")}`,
    MYS: `<rect width="60" height="40" fill="#cc0000"/>${Array.from({ length: 14 }, (_, i) =>
      `<rect y="${i * (40 / 14)}" width="60" height="${40 / 14}" fill="${i % 2 ? "#fff" : "#cc0000"}"/>`).join("")}<rect width="28" height="20" fill="#010066"/><circle cx="14" cy="10" r="6" fill="#fc0"/>`,
    ZAF: `<rect width="60" height="40" fill="#002395"/><rect y="13.3" width="60" height="13.4" fill="#de3831"/><path d="M0,0 L22,20 L0,40Z" fill="#007a4d"/><path d="M0,6 L16,20 L0,34Z" fill="#000"/><path d="M0,10 L12,20 L0,30Z" fill="#ffb81c"/>`,
    NGA: `<rect width="20" height="40" fill="#008751"/><rect x="20" width="20" height="40" fill="#fff"/><rect x="40" width="20" height="40" fill="#008751"/>`,
    KEN: `<rect width="60" height="10" fill="#000"/><rect y="10" width="60" height="4" fill="#fff"/><rect y="14" width="60" height="12" fill="#b00"/><rect y="26" width="60" height="4" fill="#fff"/><rect y="30" width="60" height="10" fill="#060"/>`,
    ETH: `<rect width="60" height="13.4" fill="#078930"/><rect y="13.3" width="60" height="13.4" fill="#fcd116"/><rect y="26.6" width="60" height="13.4" fill="#da121a"/><circle cx="30" cy="20" r="7" fill="#0f47af"/>`,
    COD: `<rect width="60" height="40" fill="#007fff"/>${star(12, 10, 6, "#f7d618")}<path d="M0,40 L60,0" stroke="#ce1021" stroke-width="8"/>`,
    TWN: `<rect width="60" height="40" fill="#fe0000"/><rect width="30" height="20" fill="#000095"/>${star(15, 10, 7)}`,
    NAT: `<rect width="60" height="40" fill="#1f4d3a"/><circle cx="30" cy="20" r="10" fill="none" stroke="#d4b45a" stroke-width="2.2"/><circle cx="30" cy="20" r="3.2" fill="#d4b45a"/>`,
    ATA: `<rect width="60" height="40" fill="#e8f4ff"/><path d="M10 28 L30 8 L50 28 Z" fill="#5b8db8"/>`,
    UFO: `<rect width="60" height="40" fill="#071018"/><ellipse cx="30" cy="22" rx="20" ry="7" fill="#9aa7b8"/><ellipse cx="30" cy="18" rx="10" ry="6" fill="#7dd3fc"/><circle cx="22" cy="22" r="1.4" fill="#f0c14b"/><circle cx="30" cy="23" r="1.4" fill="#f0c14b"/><circle cx="38" cy="22" r="1.4" fill="#f0c14b"/>`,
  };

  if (HAND[key]) return HAND[key];

  const h = hashIso(iso || raw || "UNK");
  const palettes: [string, string, string][] = [
    ["#1d4ed8", "#f8fafc", "#e11d48"], ["#0f766e", "#facc15", "#111827"],
    ["#7c2d12", "#fef3c7", "#166534"], ["#4c1d95", "#e9d5ff", "#f59e0b"],
    ["#0e7490", "#fff", "#be123c"], ["#14532d", "#86efac", "#1e3a8a"],
    ["#9a3412", "#ffedd5", "#0f766e"], ["#1e3a8a", "#fde68a", "#9f1239"],
    ["#365314", "#ecfccb", "#b45309"], ["#3f3f46", "#e4e4e7", "#2563eb"],
    ["#831843", "#fce7f3", "#115e59"], ["#1e40af", "#bfdbfe", "#b45309"],
  ];
  const [a, b, c] = palettes[h % palettes.length];
  const pattern = h % 8;
  const mark = (iso || "XX").slice(0, 3);
  const letter = `<text x="30" y="24" text-anchor="middle" font-size="11" font-weight="800" font-family="Arial,sans-serif" fill="${pattern % 2 ? a : "#111"}">${mark}</text>`;
  if (pattern === 0) return `<rect width="60" height="40" fill="${a}"/><rect y="13" width="60" height="14" fill="${b}"/>${letter}`;
  if (pattern === 1) return `<rect width="20" height="40" fill="${a}"/><rect x="20" width="20" height="40" fill="${b}"/><rect x="40" width="20" height="40" fill="${c}"/>${letter}`;
  if (pattern === 2) return `<rect width="60" height="40" fill="${a}"/><circle cx="30" cy="20" r="11" fill="${b}"/>${letter}`;
  if (pattern === 3) return `<rect width="60" height="40" fill="${b}"/><path d="M0,0 L26,20 L0,40Z" fill="${a}"/><rect y="26" width="60" height="14" fill="${c}"/>${letter}`;
  if (pattern === 4) return `<rect width="60" height="40" fill="${a}"/><rect x="0" y="0" width="60" height="8" fill="${c}"/><rect y="32" width="60" height="8" fill="${c}"/><rect x="8" y="8" width="44" height="24" fill="${b}"/>${letter}`;
  if (pattern === 5) return `<rect width="60" height="40" fill="${c}"/><path d="M0 40 L30 0 L60 40Z" fill="${a}"/>${letter}`;
  if (pattern === 6) return `<rect width="60" height="13.4" fill="${a}"/><rect y="13.3" width="60" height="13.4" fill="${b}"/><rect y="26.6" width="60" height="13.4" fill="${c}"/>${letter}`;
  return `<rect width="60" height="40" fill="${a}"/><rect x="30" width="30" height="40" fill="${c}"/><circle cx="30" cy="20" r="8" fill="${b}"/>${letter}`;
}

export function flagSvg(id: string, w = 72, h = 48, era = "modern"): string {
  const uid = `fc${++flagSeq}`;
  const inner = flagInner(id, era);
  return `<svg class="flag" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40" width="${w}" height="${h}" aria-hidden="true"><defs><clipPath id="${uid}"><rect width="60" height="40" rx="2"/></clipPath></defs><g clip-path="url(#${uid})">${inner}</g></svg>`;
}

export function flagFingerprint(id: string, era = "modern"): string {
  return flagInner(id, era).replace(/\s+/g, " ").trim();
}

export function nationIdForIso(iso: string, era = "modern"): string | null {
  const code = (iso || "").toUpperCase();
  if (!code || code === "ATA") return null;
  if (era === "ufo1947") {
    if (code === "USA") return "usa";
    if (code === "GBR") return "uk";
    if (code === "RUS") return "ussr";
    return code.toLowerCase();
  }
  if (era === "ww2") {
    if (code === "USA") return "usa";
    if (code === "GBR") return "uk";
    if (code === "CAN") return "can";
    if (code === "RUS") return "ussr";
    if (code === "DEU") return "ger";
    if (code === "JPN") return "jpn";
    if (code === "FRA") return "france";
    if (code === "CHN") return "china";
    if (code === "ITA") return "ita";
    if (code === "ESP") return "spain";
    if (code === "TUR") return "turkey";
    if (code === "SWE") return "sweden";
    if (code === "CHE") return "swiss";
    return code.toLowerCase();
  }
  if (era === "revwar") {
    if (code === "USA") return "patriots";
    if (code === "GBR") return "crown";
    if (code === "FRA") return "france";
    if (code === "ESP") return "spain";
    if (code === "NLD") return "dutch";
    return code.toLowerCase();
  }
  if (code === "USA") return "usa";
  if (code === "CHN") return "prc";
  if (code === "RUS") return "rus";
  if (code === "IND") return "india";
  if (code === "JPN") return "jpn";
  if (code === "ISR") return "isr";
  if (code === "CAN") return "can";
  if (code === "AUS") return "aus";
  if (code === "GBR") return "gbr";
  if (code === "FRA") return "fra";
  if (code === "DEU") return "deu";
  if (code === "EUU") return "eu";
  return code.toLowerCase();
}

export function isoToNation(iso: string, era: string): string | null {
  return nationIdForIso(iso, era);
}

export function landFill(iso: string, era: string): string {
  const code = (iso || "").toUpperCase();
  if (era === "ww2") {
    if (code === "USA" || code === "CAN") return "#3c5aa6";
    if (code === "GBR") return "#c8102e";
    if (code === "RUS") return "#cc0000";
    if (code === "DEU") return "#2a2a2a";
    if (code === "JPN") return "#f4f0e6";
    if (code === "ITA") return "#2e8b57";
    if (code === "FRA") return "#1d4ed8";
    if (code === "CHN") return "#de2910";
  }
  const fills: Record<string, string> = {
    USA: "#3c5aa6", CHN: "#de2910", RUS: "#c43c3c", CAN: "#d52b1e", AUS: "#012169",
    IND: "#ff9933", BRA: "#009c3b", MEX: "#006847", SAU: "#006c35", ZAF: "#007a4d",
    JPN: "#f3efe6", KOR: "#ffffff", TUR: "#e30a17", IRN: "#239f40", EGY: "#c09300",
    NGA: "#008751", IDN: "#ce1126", ARG: "#74acdf", UKR: "#ffd700", ISR: "#0038b8",
    FRA: "#002395", DEU: "#dd0000", GBR: "#012169", ITA: "#009246", ATA: "#dbeafe", GRL: "#e5e7eb",
  };
  if (fills[code]) return fills[code];
  const h = hashIso(code);
  return `hsl(${h % 360} 46% 40%)`;
}

export { NATION_ISO };
