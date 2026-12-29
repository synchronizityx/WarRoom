import { ISO_CATALOG } from "../isoCatalog.ts";

const ISO_TO_ENGINE: Record<string, string> = {
  USA: "usa",
  CHN: "prc",
  RUS: "rus",
  IND: "india",
  JPN: "jpn",
  ISR: "isr",
  CAN: "can",
  AUS: "aus",
  GBR: "gbr",
  FRA: "fra",
  DEU: "deu",
};

const KNOWN: Record<string, string[]> = {
  can: ["canada"],
  india: ["india", "ind"],
  prc: ["prc", "china"],
  gbr: ["gbr", "uk", "britain"],
  jpn: ["jpn", "japan"],
  deu: ["deu", "ger", "germany"],
  fra: ["fra", "france"],
  isl: ["isl", "ice", "iceland"],
  phl: ["phl", "philippines"],
  ven: ["ven", "venezuela"],
  col: ["col", "colombia"],
  bra: ["bra", "brazil"],
  per: ["per", "peru"],
  ecu: ["ecu", "ecuador"],
  chl: ["chl", "chile"],
  arg: ["arg", "argentina"],
  bol: ["bol", "bolivia"],
  pry: ["pry", "paraguay"],
  ury: ["ury", "uruguay"],
  guy: ["guy", "guyana"],
  sur: ["sur", "suriname"],
  patriots: ["patriots"],
  crown: ["crown"],
};

const CANONICAL_NATION_IDS: Record<string, string> = {
  usa: "usa",
  us: "usa",
  prc: "prc",
  chn: "prc",
  china: "prc",
  rus: "rus",
  russia: "rus",
  ind: "india",
  india: "india",
  jpn: "jpn",
  japan: "jpn",
  isr: "isr",
  israel: "isr",
  can: "can",
  canada: "can",
  aus: "aus",
  australia: "aus",
  uk: "gbr",
  gbr: "gbr",
  britain: "gbr",
  ger: "deu",
  deu: "deu",
  germany: "deu",
  fra: "fra",
  france: "fra",
  eu: "eu",
};

export function canonicalNationId(raw?: string, board?: Record<string, unknown>): string {
  const original = String(raw || "").trim();
  const key = original.toLowerCase();
  if (!key) return original;
  const mapped = CANONICAL_NATION_IDS[key] || ISO_TO_ENGINE[original.toUpperCase()] || key;
  if (board) {
    if (board[mapped]) return mapped;
    if (board[key]) return key;
    if (board[original]) return original;
  }
  return mapped;
}

function addNameForms(tags: Set<string>, name: string) {
  const lower = name.toLowerCase().trim();
  if (!lower) return;
  tags.add(lower);
  tags.add(lower.replace(/\s+/g, "-"));
  tags.add(lower.replace(/\s+/g, "_"));
  tags.add(lower.replace(/\s+/g, ""));
}

export function nationAliasTags(powerId: string): string[] {
  const id = String(powerId || "").toLowerCase();
  const tags = new Set<string>();
  if (id) tags.add(id);
  for (const extra of KNOWN[id] || []) tags.add(extra);
  const place = ISO_CATALOG.find((row) => (ISO_TO_ENGINE[row.iso] || row.iso.toLowerCase()) === id || row.iso.toLowerCase() === id);
  if (place) {
    tags.add(place.iso.toLowerCase());
    addNameForms(tags, place.name);
  }
  const out = [...tags];
  for (const tag of out) tags.add(`country:${tag}`);
  return [...tags];
}

export function cardMatchesNation(cardTags: string[] | undefined, aliases: Iterable<string>): boolean {
  const set = aliases instanceof Set ? aliases : new Set([...aliases].map((t) => t.toLowerCase()));
  for (const raw of cardTags || []) {
    const tag = String(raw || "").toLowerCase();
    if (set.has(tag)) return true;
    if (tag.startsWith("country:") && set.has(tag.slice(8))) return true;
  }
  return false;
}
