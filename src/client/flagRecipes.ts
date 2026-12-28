/** Compact geometric flags. One recipe per catalog country that lacks hand art. */

export type FlagRecipe = {
  layout: "h2" | "h3" | "v2" | "v3" | "cross" | "canton" | "diag" | "tri" | "saltire" | "nordic" | "custom";
  colors: string[];
  emblem?: "star" | "crescent" | "sun" | "cross" | "disc";
  emblemColor?: string;
  extra?: string;
};

const R: Record<string, FlagRecipe> = {
  FJI: { layout: "canton", colors: ["#68bfe5", "#012169", "#c8102e"], extra: "jack" },
  TZA: { layout: "diag", colors: ["#1eb53a", "#fcd116", "#000000", "#00a3dd"] },
  ESH: { layout: "h3", colors: ["#000000", "#ffffff", "#007a3d"], emblem: "crescent", emblemColor: "#c4111b", extra: "hoist-tri:#c4111b" },
  UZB: { layout: "h3", colors: ["#1eb4e6", "#ffffff", "#1eb53a"], emblem: "crescent", emblemColor: "#ffffff", extra: "fimbria:#ce1126" },
  PNG: { layout: "diag", colors: ["#000000", "#ce1126"], emblem: "star", emblemColor: "#ffffff" },
  SOM: { layout: "h2", colors: ["#4189dd", "#4189dd"], emblem: "star", emblemColor: "#ffffff" },
  SDN: { layout: "h3", colors: ["#d21034", "#ffffff", "#000000"], extra: "hoist-tri:#007229" },
  TCD: { layout: "v3", colors: ["#002664", "#fecb00", "#c60c30"] },
  HTI: { layout: "h2", colors: ["#00209f", "#d21034"], extra: "arms" },
  DOM: { layout: "cross", colors: ["#002d62", "#ffffff", "#ce1126"] },
  BHS: { layout: "h3", colors: ["#00abc9", "#fae042", "#00abc9"], extra: "hoist-tri:#000000" },
  FLK: { layout: "canton", colors: ["#012169", "#ffffff", "#c8102e"], extra: "jack" },
  GRL: { layout: "h2", colors: ["#ffffff", "#d00c33"], emblem: "disc", emblemColor: "#d00c33" },
  ATF: { layout: "v3", colors: ["#002395", "#ffffff", "#ed2939"], extra: "tf" },
  TLS: { layout: "tri", colors: ["#dc241f", "#ffc726", "#000000"], emblem: "star", emblemColor: "#ffffff" },
  LSO: { layout: "h3", colors: ["#00209f", "#ffffff", "#009543"], extra: "hat" },
  URY: { layout: "custom", colors: ["#ffffff", "#0038a8", "#fcd116"], extra: "uruguay" },
  BOL: { layout: "h3", colors: ["#d52b1e", "#f9e300", "#007934"] },
  PAN: { layout: "cross", colors: ["#ffffff", "#d21034", "#005293"], extra: "panama" },
  CRI: { layout: "custom", colors: ["#002b7f", "#ffffff", "#ce1126"], extra: "costa" },
  NIC: { layout: "h3", colors: ["#0067c6", "#ffffff", "#0067c6"], extra: "arms" },
  HND: { layout: "h3", colors: ["#00bce4", "#ffffff", "#00bce4"], emblem: "star", emblemColor: "#00bce4" },
  SLV: { layout: "h3", colors: ["#0f47af", "#ffffff", "#0f47af"], extra: "arms" },
  GTM: { layout: "v3", colors: ["#4997d0", "#ffffff", "#4997d0"], extra: "arms" },
  BLZ: { layout: "h3", colors: ["#ce1126", "#003f87", "#ce1126"], extra: "arms" },
  GUY: { layout: "tri", colors: ["#009e49", "#ffffff", "#fcd116"], extra: "guyana" },
  SUR: { layout: "custom", colors: ["#377e3f", "#ffffff", "#b40a2d", "#ecc81d"], extra: "suriname" },
  ECU: { layout: "h3", colors: ["#ffdd00", "#034ea2", "#ed1c24"], extra: "double-first" },
  PRI: { layout: "custom", colors: ["#ed0000", "#ffffff", "#0050f0"], extra: "pr" },
  JAM: { layout: "saltire", colors: ["#009b3a", "#000000", "#fed100"] },
  ZWE: { layout: "custom", colors: ["#319208", "#ffd200", "#de2010", "#000000", "#ffffff"], extra: "zimbabwe" },
  BWA: { layout: "custom", colors: ["#75aadb", "#ffffff", "#000000"], extra: "botswana" },
  NAM: { layout: "diag", colors: ["#003580", "#ffffff", "#d21034", "#009543"], emblem: "sun", emblemColor: "#ffce00" },
  SEN: { layout: "v3", colors: ["#00853f", "#fdef42", "#e31b23"], emblem: "star", emblemColor: "#00853f" },
  MLI: { layout: "v3", colors: ["#14b53a", "#fcd116", "#ce1126"] },
  MRT: { layout: "h2", colors: ["#00a95c", "#00a95c"], emblem: "crescent", emblemColor: "#ffd700" },
  BEN: { layout: "custom", colors: ["#008751", "#fcd116", "#e8112d"], extra: "benin" },
  NER: { layout: "h3", colors: ["#e05206", "#ffffff", "#0db02b"], emblem: "disc", emblemColor: "#e05206" },
  CMR: { layout: "v3", colors: ["#007a5e", "#ce1126", "#fcd116"], emblem: "star", emblemColor: "#fcd116" },
  TGO: { layout: "custom", colors: ["#006a4e", "#ffce00", "#d21034"], extra: "togo" },
  GHA: { layout: "h3", colors: ["#ce1126", "#fcd116", "#006b3f"], emblem: "star", emblemColor: "#000000" },
  CIV: { layout: "v3", colors: ["#f77f00", "#ffffff", "#009e60"] },
  GIN: { layout: "v3", colors: ["#ce1126", "#fcd116", "#009460"] },
  GNB: { layout: "custom", colors: ["#ce1126", "#fcd116", "#009e49"], emblem: "star", emblemColor: "#000000", extra: "bissau" },
  LBR: { layout: "custom", colors: ["#bf0a30", "#ffffff", "#002868"], extra: "liberia" },
  SLE: { layout: "h3", colors: ["#1eb53a", "#ffffff", "#0072c6"] },
  BFA: { layout: "h2", colors: ["#ef2b2d", "#009e49"], emblem: "star", emblemColor: "#fcd116" },
  CAF: { layout: "custom", colors: ["#003082", "#ffffff", "#289728", "#ffce00", "#d21034"], extra: "car" },
  COG: { layout: "diag", colors: ["#009543", "#fbde4a", "#dc241f"] },
  GAB: { layout: "h3", colors: ["#009e60", "#fcd116", "#3a75c4"] },
  GNQ: { layout: "h3", colors: ["#3e9a00", "#ffffff", "#e32118"], extra: "hoist-tri:#0073ce" },
  ZMB: { layout: "custom", colors: ["#198a00", "#ef7d00", "#000000", "#de2010"], extra: "zambia" },
  MWI: { layout: "h3", colors: ["#000000", "#ce1126", "#339e35"], emblem: "sun", emblemColor: "#ce1126" },
  MOZ: { layout: "h3", colors: ["#009639", "#000000", "#ffd100"], extra: "hoist-tri:#d21034" },
  SWZ: { layout: "custom", colors: ["#3e5eb9", "#ffd900", "#b10c0c"], extra: "eswatini" },
  AGO: { layout: "h2", colors: ["#c8102e", "#000000"], emblem: "star", emblemColor: "#ffcd00" },
  BDI: { layout: "saltire", colors: ["#ffffff", "#ce1126", "#1eb53a"], emblem: "star", emblemColor: "#ce1126" },
  MDG: { layout: "custom", colors: ["#ffffff", "#fc3d32", "#007e3a"], extra: "madagascar" },
  GMB: { layout: "custom", colors: ["#ce1126", "#ffffff", "#0c1c8c", "#3a7728"], extra: "gambia" },
  VUT: { layout: "h2", colors: ["#d21034", "#009543"], extra: "vanuatu" },
  KHM: { layout: "h3", colors: ["#032ea1", "#e00025", "#032ea1"], extra: "angkor" },
  LAO: { layout: "h3", colors: ["#ce1126", "#002868", "#ce1126"], emblem: "disc", emblemColor: "#ffffff" },
  MMR: { layout: "h3", colors: ["#fecb00", "#34b233", "#ea2839"], emblem: "star", emblemColor: "#ffffff" },
  BTN: { layout: "diag", colors: ["#ffcc33", "#ff4e12"], extra: "dragon" },
  NPL: { layout: "custom", colors: ["#dc143c", "#003893", "#ffffff"], extra: "nepal" },
  AFG: { layout: "v3", colors: ["#000000", "#d32011", "#007a36"], extra: "arms" },
  TJK: { layout: "h3", colors: ["#cc0000", "#ffffff", "#006600"], extra: "crown" },
  KGZ: { layout: "h2", colors: ["#e8112d", "#e8112d"], emblem: "sun", emblemColor: "#ffef00" },
  TKM: { layout: "custom", colors: ["#00843d", "#ffffff", "#d22630"], extra: "turkmen" },
  ARM: { layout: "h3", colors: ["#d90012", "#0033a0", "#f2a800"] },
  MDA: { layout: "v3", colors: ["#003da5", "#ffd200", "#cc092f"], extra: "arms" },
  LTU: { layout: "h3", colors: ["#fdb913", "#006a44", "#c1272d"] },
  LVA: { layout: "custom", colors: ["#9e3039", "#ffffff"], extra: "latvia" },
  EST: { layout: "h3", colors: ["#0072ce", "#000000", "#ffffff"] },
  ALB: { layout: "h2", colors: ["#e41e20", "#e41e20"], extra: "eagle" },
  HRV: { layout: "h3", colors: ["#ff0000", "#ffffff", "#171796"], extra: "checker" },
  LUX: { layout: "h3", colors: ["#ed2939", "#ffffff", "#00a1de"] },
  NCL: { layout: "h3", colors: ["#009543", "#ed4135", "#0035ad"], emblem: "disc", emblemColor: "#fae600" },
  SLB: { layout: "diag", colors: ["#0051ba", "#fcd116", "#215b33"], emblem: "star", emblemColor: "#ffffff" },
  LKA: { layout: "custom", colors: ["#ffb700", "#8d153a", "#00534e", "#eb7400"], extra: "lanka" },
  AZE: { layout: "h3", colors: ["#00b5e2", "#ef3340", "#509e2f"], emblem: "crescent", emblemColor: "#ffffff" },
  GEO: { layout: "cross", colors: ["#ffffff", "#ff0000"], extra: "georgia" },
  BRN: { layout: "custom", colors: ["#f7e017", "#ffffff", "#000000"], extra: "brunei" },
  SVN: { layout: "h3", colors: ["#ffffff", "#0000ff", "#ff0000"], extra: "arms" },
  ERI: { layout: "tri", colors: ["#4189dd", "#ea0437", "#12ad2b"], extra: "eritrea" },
  PRY: { layout: "h3", colors: ["#d52b1e", "#ffffff", "#0038a8"], extra: "arms" },
  CYN: { layout: "h2", colors: ["#ffffff", "#ffffff"], emblem: "crescent", emblemColor: "#e30a17" },
  CYP: { layout: "h2", colors: ["#ffffff", "#ffffff"], extra: "cyprus" },
  DJI: { layout: "h2", colors: ["#6ab2e7", "#12ad2b"], extra: "hoist-tri:#ffffff", emblem: "star", emblemColor: "#d7141a" },
  SOL: { layout: "h3", colors: ["#4ba848", "#ffffff", "#d7141a"], emblem: "star", emblemColor: "#000000" },
  UGA: { layout: "custom", colors: ["#000000", "#fcdc04", "#d90000"], extra: "uganda" },
  RWA: { layout: "custom", colors: ["#00a1de", "#fad201", "#20603d"], extra: "rwanda" },
  BIH: { layout: "tri", colors: ["#002395", "#fecb00", "#ffffff"], extra: "bosnia" },
  MKD: { layout: "h2", colors: ["#d20000", "#d20000"], emblem: "sun", emblemColor: "#ffe600" },
  SRB: { layout: "h3", colors: ["#c6363c", "#0c4076", "#ffffff"], extra: "arms" },
  MNE: { layout: "h2", colors: ["#c40308", "#c40308"], extra: "arms" },
  KOS: { layout: "h2", colors: ["#244aa5", "#244aa5"], extra: "kosovo" },
  TTO: { layout: "diag", colors: ["#da1a35", "#ffffff", "#000000"] },
  SSD: { layout: "h3", colors: ["#000000", "#da121a", "#078930"], extra: "hoist-tri:#0f47af", emblem: "star", emblemColor: "#fcdd09" },
  BHR: { layout: "v2", colors: ["#ffffff", "#ce1126"], extra: "bahrain" },
};

function star(cx: number, cy: number, r: number, fill: string) {
  const pts = Array.from({ length: 5 }, (_, i) => {
    const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
    return `${cx + Math.cos(a) * r},${cy + Math.sin(a) * r}`;
  }).join(" ");
  return `<polygon points="${pts}" fill="${fill}"/>`;
}

function emblem(kind: FlagRecipe["emblem"], color: string, x = 30, y = 20) {
  if (!kind) return "";
  if (kind === "star") return star(x, y, 6, color);
  if (kind === "disc") return `<circle cx="${x}" cy="${y}" r="7" fill="${color}"/>`;
  if (kind === "sun") return `<circle cx="${x}" cy="${y}" r="6" fill="${color}"/>${star(x, y, 10, color)}`;
  if (kind === "cross") return `<rect x="${x - 2}" y="${y - 8}" width="4" height="16" fill="${color}"/><rect x="${x - 8}" y="${y - 2}" width="16" height="4" fill="${color}"/>`;
  return `<circle cx="${x}" cy="${y}" r="7" fill="${color}"/><circle cx="${x + 2.4}" cy="${y}" r="5.6" fill="none"/><circle cx="${x + 2.6}" cy="${y}" r="5.4" fill="${color === "#ffffff" ? "#00000000" : "#ffffff"}" opacity="0"/><circle cx="${x + 2.8}" cy="${y - 0.2}" r="5.5" fill="${color}" opacity=".0"/><path d="M${x + 1} ${y - 7} a7 7 0 1 0 0 14 a5.4 5.4 0 1 1 0-14" fill="${color}"/>`;
}

function jack() {
  return `<rect width="30" height="20" fill="#012169"/><path d="M0,0 L30,20 M30,0 L0,20" stroke="#fff" stroke-width="4"/><path d="M15,0 V20 M0,10 H30" stroke="#fff" stroke-width="6"/><path d="M15,0 V20 M0,10 H30" stroke="#c8102e" stroke-width="3"/>`;
}

function hoistTri(color: string) {
  return `<path d="M0,0 L22,20 L0,40Z" fill="${color}"/>`;
}

export function recipeFlag(iso: string): string | null {
  const rec = R[iso];
  if (!rec) return null;
  const c = rec.colors;
  const e = rec.emblemColor || "#ffffff";
  let art = "";
  if (rec.layout === "h2") art = `<rect width="60" height="20" fill="${c[0]}"/><rect y="20" width="60" height="20" fill="${c[1] || c[0]}"/>`;
  else if (rec.layout === "h3") art = `<rect width="60" height="13.4" fill="${c[0]}"/><rect y="13.3" width="60" height="13.4" fill="${c[1]}"/><rect y="26.6" width="60" height="13.4" fill="${c[2]}"/>`;
  else if (rec.layout === "v2") art = `<rect width="30" height="40" fill="${c[0]}"/><rect x="30" width="30" height="40" fill="${c[1]}"/>`;
  else if (rec.layout === "v3") art = `<rect width="20" height="40" fill="${c[0]}"/><rect x="20" width="20" height="40" fill="${c[1]}"/><rect x="40" width="20" height="40" fill="${c[2]}"/>`;
  else if (rec.layout === "cross") art = `<rect width="60" height="40" fill="${c[0]}"/><rect x="22" width="10" height="40" fill="${c[1]}"/><rect y="15" width="60" height="10" fill="${c[1]}"/>${c[2] ? `<rect width="22" height="15" fill="${c[0]}"/><rect x="32" width="28" height="15" fill="${c[2]}"/><rect y="25" width="22" height="15" fill="${c[2]}"/><rect x="32" y="25" width="28" height="15" fill="${c[0]}"/>` : ""}`;
  else if (rec.layout === "canton") art = `<rect width="60" height="40" fill="${c[0]}"/>${rec.extra === "jack" ? jack() : ""}`;
  else if (rec.layout === "diag") art = `<rect width="60" height="40" fill="${c[0]}"/><path d="M0,40 L60,0 L60,40Z" fill="${c[c.length - 1]}"/>${c[1] ? `<path d="M0,34 L60,0" stroke="${c[1]}" stroke-width="5"/>` : ""}${c[2] && c.length > 3 ? `<path d="M0,40 L60,6" stroke="${c[2]}" stroke-width="4"/>` : ""}`;
  else if (rec.layout === "tri") art = `<rect width="60" height="40" fill="${c[0]}"/><path d="M0,0 L28,20 L0,40Z" fill="${c[1]}"/>${c[2] ? `<path d="M0,0 L16,20 L0,40Z" fill="${c[2]}"/>` : ""}`;
  else if (rec.layout === "saltire") art = `<rect width="60" height="40" fill="${c[1]}"/><path d="M0,0 L60,40 M60,0 L0,40" stroke="${c[0]}" stroke-width="8"/><path d="M0,20 L30,0 L60,20 L30,40Z" fill="${c[2] || c[1]}" opacity=".0"/><polygon points="0,0 30,20 0,40" fill="${c[2] || c[1]}"/><polygon points="60,0 30,20 60,40" fill="${c[2] || c[1]}"/>`;
  else art = `<rect width="60" height="40" fill="${c[0]}"/>`;

  if (rec.extra === "double-first") art = `<rect width="60" height="20" fill="${c[0]}"/><rect y="20" width="60" height="10" fill="${c[1]}"/><rect y="30" width="60" height="10" fill="${c[2]}"/>`;
  if (rec.extra === "fimbria:#ce1126") art = `<rect width="60" height="12" fill="${c[0]}"/><rect y="12" width="60" height="2" fill="#ce1126"/><rect y="14" width="60" height="12" fill="${c[1]}"/><rect y="26" width="60" height="2" fill="#ce1126"/><rect y="28" width="60" height="12" fill="${c[2]}"/>`;
  if (rec.extra?.startsWith("hoist-tri:")) art += hoistTri(rec.extra.slice(10));
  if (rec.extra === "uruguay") art = `${Array.from({ length: 9 }, (_, i) => `<rect y="${i * (40 / 9)}" width="60" height="${40 / 9}" fill="${i % 2 ? "#0038a8" : "#fff"}"/>`).join("")}<rect width="22" height="22" fill="#fff"/>${star(11, 11, 6, "#fcd116")}`;
  if (rec.extra === "panama") art = `<rect width="30" height="20" fill="#fff"/><rect x="30" width="30" height="20" fill="#d21034"/><rect y="20" width="30" height="20" fill="#005293"/><rect x="30" y="20" width="30" height="20" fill="#fff"/>${star(15, 10, 5, "#005293")}${star(45, 30, 5, "#d21034")}`;
  if (rec.extra === "costa") art = `<rect width="60" height="6" fill="#002b7f"/><rect y="6" width="60" height="6" fill="#fff"/><rect y="12" width="60" height="16" fill="#ce1126"/><rect y="28" width="60" height="6" fill="#fff"/><rect y="34" width="60" height="6" fill="#002b7f"/>`;
  if (rec.extra === "guyana") art = `<rect width="60" height="40" fill="#009e49"/><path d="M0,0 L60,20 L0,40Z" fill="#fff"/><path d="M0,3 L54,20 L0,37Z" fill="#fcd116"/><path d="M0,0 L26,20 L0,40Z" fill="#000"/><path d="M0,3 L22,20 L0,37Z" fill="#ce1126"/>`;
  if (rec.extra === "suriname") art = `<rect width="60" height="8" fill="#377e3f"/><rect y="8" width="60" height="4" fill="#fff"/><rect y="12" width="60" height="16" fill="#b40a2d"/><rect y="28" width="60" height="4" fill="#fff"/><rect y="32" width="60" height="8" fill="#377e3f"/>${star(30, 20, 6, "#ecc81d")}`;
  if (rec.extra === "pr") art = `${Array.from({ length: 5 }, (_, i) => `<rect y="${i * 8}" width="60" height="8" fill="${i % 2 ? "#fff" : "#ed0000"}"/>`).join("")}<path d="M0,0 L24,20 L0,40Z" fill="#0050f0"/>${star(8, 20, 5, "#fff")}`;
  if (rec.extra === "zimbabwe") art = `${["#319208", "#ffd200", "#de2010", "#000000", "#de2010", "#ffd200", "#319208"].map((col, i) => `<rect y="${i * (40 / 7)}" width="60" height="${40 / 7 + 0.2}" fill="${col}"/>`).join("")}<path d="M0,0 L24,20 L0,40Z" fill="#fff"/>${star(8, 20, 5, "#de2010")}`;
  if (rec.extra === "botswana") art = `<rect width="60" height="16" fill="#75aadb"/><rect y="16" width="60" height="2" fill="#fff"/><rect y="18" width="60" height="4" fill="#000"/><rect y="22" width="60" height="2" fill="#fff"/><rect y="24" width="60" height="16" fill="#75aadb"/>`;
  if (rec.extra === "benin") art = `<rect width="24" height="40" fill="#008751"/><rect x="24" width="36" height="20" fill="#fcd116"/><rect x="24" y="20" width="36" height="20" fill="#e8112d"/>`;
  if (rec.extra === "togo") art = `${[0, 1, 2, 3, 4].map((i) => `<rect y="${i * 8}" width="60" height="8" fill="${i % 2 ? "#ffce00" : "#006a4e"}"/>`).join("")}<rect width="24" height="24" fill="#d21034"/>${star(12, 12, 6, "#fff")}`;
  if (rec.extra === "bissau") art = `<rect width="22" height="40" fill="#ce1126"/><rect x="22" width="38" height="20" fill="#fcd116"/><rect x="22" y="20" width="38" height="20" fill="#009e49"/>${star(11, 20, 6, "#000")}`;
  if (rec.extra === "liberia") art = `${Array.from({ length: 11 }, (_, i) => `<rect y="${i * (40 / 11)}" width="60" height="${40 / 11 + 0.1}" fill="${i % 2 ? "#fff" : "#bf0a30"}"/>`).join("")}<rect width="18" height="18" fill="#002868"/>${star(9, 9, 5, "#fff")}`;
  if (rec.extra === "car") art = `<rect width="60" height="10" fill="#003082"/><rect y="10" width="60" height="10" fill="#fff"/><rect y="20" width="60" height="10" fill="#289728"/><rect y="30" width="60" height="10" fill="#ffce00"/><rect x="26" width="8" height="40" fill="#d21034"/>${star(10, 6, 4, "#ffce00")}`;
  if (rec.extra === "zambia") art = `<rect width="60" height="40" fill="#198a00"/><rect x="42" y="18" width="6" height="22" fill="#ef7d00"/><rect x="48" y="18" width="6" height="22" fill="#000"/><rect x="54" y="18" width="6" height="22" fill="#de2010"/>`;
  if (rec.extra === "eswatini") art = `<rect width="60" height="8" fill="#3e5eb9"/><rect y="8" width="60" height="3" fill="#ffd900"/><rect y="11" width="60" height="18" fill="#b10c0c"/><rect y="29" width="60" height="3" fill="#ffd900"/><rect y="32" width="60" height="8" fill="#3e5eb9"/>`;
  if (rec.extra === "madagascar") art = `<rect width="20" height="40" fill="#fff"/><rect x="20" width="40" height="20" fill="#fc3d32"/><rect x="20" y="20" width="40" height="20" fill="#007e3a"/>`;
  if (rec.extra === "gambia") art = `<rect width="60" height="12" fill="#ce1126"/><rect y="12" width="60" height="3" fill="#fff"/><rect y="15" width="60" height="10" fill="#0c1c8c"/><rect y="25" width="60" height="3" fill="#fff"/><rect y="28" width="60" height="12" fill="#3a7728"/>`;
  if (rec.extra === "vanuatu") art = `<rect width="60" height="20" fill="#d21034"/><rect y="20" width="60" height="20" fill="#009543"/><path d="M0,0 L24,20 L0,40Z" fill="#000"/><path d="M0,16 H60 M0,24 H60" stroke="#fdce12" stroke-width="3"/>`;
  if (rec.extra === "latvia") art = `<rect width="60" height="16" fill="#9e3039"/><rect y="16" width="60" height="8" fill="#fff"/><rect y="24" width="60" height="16" fill="#9e3039"/>`;
  if (rec.extra === "uganda") art = `${["#000", "#fcdc04", "#d90000", "#000", "#fcdc04", "#d90000"].map((col, i) => `<rect y="${i * (40 / 6)}" width="60" height="${40 / 6 + 0.2}" fill="${col}"/>`).join("")}<circle cx="30" cy="20" r="7" fill="#fff"/>`;
  if (rec.extra === "rwanda") art = `<rect width="60" height="20" fill="#00a1de"/><rect y="20" width="60" height="10" fill="#fad201"/><rect y="30" width="60" height="10" fill="#20603d"/>${star(46, 10, 5, "#e5be01")}`;
  if (rec.extra === "bosnia") art = `<rect width="60" height="40" fill="#002395"/><path d="M18,0 L48,40 L18,40Z" fill="#fecb00"/>${star(22, 6, 2.2, "#fff")}${star(26, 12, 2.2, "#fff")}${star(30, 18, 2.2, "#fff")}${star(34, 24, 2.2, "#fff")}${star(38, 30, 2.2, "#fff")}${star(42, 36, 2.2, "#fff")}`;
  if (rec.extra === "kosovo") art = `<rect width="60" height="40" fill="#244aa5"/><path d="M22 28 l4-12 6 2 4-6 6 8 4 10z" fill="#d0a650"/>${star(18, 10, 2, "#fff")}${star(24, 8, 2, "#fff")}${star(30, 7, 2, "#fff")}${star(36, 8, 2, "#fff")}${star(42, 10, 2, "#fff")}`;
  if (rec.extra === "cyprus") art = `<rect width="60" height="40" fill="#fff"/><path d="M18 22 q12-10 24 0 q-6 8-12 8 q-8 0-12-8" fill="#d57800"/><path d="M22 30 q8 6 16 0" fill="none" stroke="#4e7030" stroke-width="1.6"/>`;
  if (rec.extra === "nepal") art = `<rect width="60" height="40" fill="#ffffff"/><path d="M8,4 L34,18 L16,18 L36,36 L8,36 Z" fill="#003893"/><path d="M10,6 L30,18 L16,18 L32,34 L10,34 Z" fill="#dc143c"/>${star(16, 14, 3, "#ffffff")}${star(16, 26, 3.4, "#ffffff")}`;
  if (rec.extra === "turkmen") art = `<rect width="60" height="40" fill="#00843d"/><rect x="8" width="8" height="40" fill="#d22630"/>${emblem("crescent", "#fff", 36, 16)}${star(42, 12, 2.4, "#fff")}`;
  if (rec.extra === "brunei") art = `<rect width="60" height="40" fill="#f7e017"/><path d="M0,8 L60,28" stroke="#fff" stroke-width="8"/><path d="M0,14 L60,34" stroke="#000" stroke-width="8"/>`;
  if (rec.extra === "lanka") art = `<rect width="60" height="40" fill="#ffb700"/><rect x="4" y="4" width="8" height="32" fill="#00534e"/><rect x="12" y="4" width="8" height="32" fill="#eb7400"/><rect x="22" y="4" width="34" height="32" fill="#8d153a"/>`;
  if (rec.extra === "georgia") art = `<rect width="60" height="40" fill="#fff"/><rect x="26" width="8" height="40" fill="#ff0000"/><rect y="16" width="60" height="8" fill="#ff0000"/><rect x="10" y="6" width="3" height="8" fill="#ff0000"/><rect x="7.5" y="8.5" width="8" height="3" fill="#ff0000"/><rect x="47" y="6" width="3" height="8" fill="#ff0000"/><rect x="44.5" y="8.5" width="8" height="3" fill="#ff0000"/><rect x="10" y="26" width="3" height="8" fill="#ff0000"/><rect x="7.5" y="28.5" width="8" height="3" fill="#ff0000"/><rect x="47" y="26" width="3" height="8" fill="#ff0000"/><rect x="44.5" y="28.5" width="8" height="3" fill="#ff0000"/>`;
  if (rec.extra === "bahrain") art = `<rect width="18" height="40" fill="#fff"/><path d="M18,0 V40 L10,36 L18,32 L10,28 L18,24 L10,20 L18,16 L10,12 L18,8 L10,4 L18,0Z" fill="#fff"/><rect x="18" width="42" height="40" fill="#ce1126"/>`;
  if (rec.extra === "eritrea") art = `<rect width="60" height="40" fill="#12ad2b"/><path d="M0,0 L60,20 L0,40Z" fill="#ea0437"/><path d="M0,0 L60,0 L60,20Z" fill="#4189dd"/>`;
  if (rec.extra === "tf") art += `<circle cx="42" cy="20" r="6" fill="#ffffff"/><path d="M38 20 h8 M42 16 v8" stroke="#002395" stroke-width="1.4"/>`;
  if (rec.extra === "arms" || rec.extra === "hat" || rec.extra === "eagle" || rec.extra === "checker" || rec.extra === "angkor" || rec.extra === "dragon" || rec.extra === "crown") {
    art += `<circle cx="30" cy="20" r="5" fill="${e === "#ffffff" ? "#f4e7c3" : e}" opacity=".9"/>`;
  }
  if (rec.emblem) art += emblem(rec.emblem, e, rec.layout === "v3" || rec.extra === "bissau" ? 30 : 30, 20);
  if (iso === "HND") art += `${star(22, 16, 2, "#00bce4")}${star(30, 14, 2, "#00bce4")}${star(38, 16, 2, "#00bce4")}${star(26, 24, 2, "#00bce4")}${star(34, 24, 2, "#00bce4")}`;
  return art;
}

export const RECIPE_ISOS = Object.keys(R);
