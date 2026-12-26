import { ISO_CATALOG } from "./isoCatalog.ts";
import { fac, makeNation } from "./nations.ts";
import type { Nation } from "./types.ts";

/** Real-world scaled extras. Coalition members keep their own flags and seats. */

const EXTRA: Array<Parameters<typeof makeNation>[0] & { allies?: string[] }> = [
  { id: "india", name: "India", short: "IND", kind: "power", lon: 78, lat: 22, troops: 1501, reserves: 1000, army: 78, readiness: 64, industry: 64, legitimacy: 62 },
  { id: "jpn", name: "Japan", short: "JPN", kind: "power", lon: 138, lat: 36, troops: 247, reserves: 56, navy: 72, air: 70, industry: 76, energy: 28, importDep: 72 },
  { id: "isr", name: "Israel", short: "ISR", kind: "power", lon: 35, lat: 31.5, troops: 170, reserves: 465, air: 78, intel: 80, readiness: 82, legitimacy: 58 },
  { id: "can", name: "Canada", short: "CAN", kind: "neutral", lon: -96, lat: 56, troops: 68, navy: 48, energy: 72, legitimacy: 70, lean: { usa: 72, eu: 64, prc: 38, rus: 36 } },
  { id: "aus", name: "Australia", short: "AUS", kind: "neutral", lon: 134, lat: -25, troops: 60, navy: 52, energy: 66, lean: { usa: 70, eu: 60, prc: 42, rus: 34 } },
  { id: "gbr", name: "United Kingdom", short: "GBR", kind: "neutral", lon: -2, lat: 54, troops: 194, navy: 70, intel: 74, lean: { usa: 68, eu: 66, prc: 40, rus: 36 } },
  { id: "fra", name: "France", short: "FRA", kind: "neutral", lon: 2, lat: 47, troops: 203, navy: 62, air: 64, lean: { usa: 58, eu: 72, prc: 42, rus: 38 } },
  { id: "deu", name: "Germany", short: "DEU", kind: "neutral", lon: 10, lat: 51, troops: 181, industry: 74, energy: 48, lean: { usa: 60, eu: 74, prc: 44, rus: 36 } },
  { id: "irn", name: "Iran", short: "IRN", kind: "neutral", lon: 53, lat: 33, troops: 610, oil: 78, readiness: 62, lean: { usa: 22, prc: 58, rus: 62, eu: 28, isr: 8 } },
  { id: "sau", name: "Saudi Arabia", short: "SAU", kind: "neutral", lon: 45, lat: 24, troops: 257, oil: 90, treasury: 78, lean: { usa: 62, eu: 54, prc: 48, rus: 40, isr: 28 } },
  { id: "egy", name: "Egypt", short: "EGY", kind: "neutral", lon: 31, lat: 27, troops: 438, army: 66, lean: { usa: 54, eu: 52, rus: 48, prc: 46, isr: 36 } },
  { id: "tur", name: "Turkey", short: "TUR", kind: "neutral", lon: 35, lat: 39, troops: 355, army: 70, lean: { usa: 50, eu: 48, rus: 46, prc: 44, isr: 40 } },
  { id: "syr", name: "Syria", short: "SYR", kind: "neutral", lon: 38, lat: 35, troops: 100, unrest: 62, lean: { rus: 64, irn: 60, usa: 22, isr: 10 } },
  { id: "lbn", name: "Lebanon", short: "LBN", kind: "neutral", lon: 35.8, lat: 33.8, troops: 60, unrest: 55, lean: { usa: 40, irn: 48, isr: 18, eu: 50 } },
  { id: "jor", name: "Jordan", short: "JOR", kind: "neutral", lon: 36.6, lat: 31.2, troops: 100, lean: { usa: 58, isr: 44, sau: 54, irn: 28 } },
  { id: "irq", name: "Iraq", short: "IRQ", kind: "neutral", lon: 44, lat: 33, troops: 193, oil: 72, unrest: 52, lean: { usa: 48, irn: 54, rus: 44, sau: 40 } },
  { id: "yem", name: "Yemen", short: "YEM", kind: "neutral", lon: 47, lat: 15.5, troops: 40, unrest: 70, lean: { sau: 48, irn: 50, usa: 32 } },
  { id: "are", name: "United Arab Emirates", short: "UAE", kind: "neutral", lon: 54, lat: 24, troops: 65, treasury: 80, oil: 70, lean: { usa: 64, sau: 66, irn: 34, isr: 46 } },
  { id: "qat", name: "Qatar", short: "QAT", kind: "neutral", lon: 51.2, lat: 25.3, troops: 16, energy: 84, lean: { usa: 56, irn: 48, sau: 44, eu: 52 } },
  { id: "kwt", name: "Kuwait", short: "KWT", kind: "neutral", lon: 47.7, lat: 29.3, troops: 17, oil: 80, lean: { usa: 62, sau: 60, irn: 36 } },
  { id: "omn", name: "Oman", short: "OMN", kind: "neutral", lon: 56.5, lat: 21.5, troops: 42, lean: { usa: 50, irn: 46, sau: 48, eu: 50 } },
  { id: "pse", name: "Palestine", short: "PSE", kind: "neutral", lon: 35.2, lat: 31.9, troops: 0, unrest: 64, lean: { irn: 52, egy: 54, isr: 8, usa: 30 } },
];

export const MODERN_PLAYABLE = [
  { id: "usa", name: "USA", strength: "Money and navy. Weakness: debt and a loud public." },
  { id: "prc", name: "China", strength: "Factories and ports. Weakness: export dependence." },
  { id: "rus", name: "Russia", strength: "Oil and depth. Weakness: thin industry beyond resources." },
  { id: "eu", name: "EU / Western Bloc", strength: "Rich coalition. Member flags stay theirs." },
  { id: "india", name: "India", strength: "Mass army and a long border. Weakness: energy imports." },
  { id: "jpn", name: "Japan", strength: "Navy, industry, treaties. Weakness: fuel and distance." },
  { id: "isr", name: "Israel", strength: "Air, intel, and a crowded neighborhood." },
];

export function attachRoster(map: Record<string, Nation>) {
  for (const row of EXTRA) {
    if (map[row.id]) {
      if (row.kind === "power") map[row.id].kind = "power";
      continue;
    }
    const n = makeNation({
      ...row,
      factions: row.factions || [fac("desk", `${row.short} Desk`, 55, "hold the neighborhood")],
    });
    map[n.id] = n;
  }
  const west = ["can", "aus", "gbr", "fra", "deu"];
  if (map.eu) map.eu.allies = Array.from(new Set([...(map.eu.allies || []), "usa", ...west.filter((id) => map[id])]));
  if (map.usa) map.usa.allies = Array.from(new Set([...(map.usa.allies || []), "eu", "can", "aus", "gbr", "jpn"]));
  if (map.can) map.can.allies = ["usa", "eu", "aus", "gbr"];
  if (map.aus) map.aus.allies = ["usa", "eu", "can", "gbr"];
  if (map.jpn) map.jpn.allies = ["usa", "aus"];
  if (map.isr) map.isr.allies = ["usa"];
  return map;
}

export function worldNations(base: Record<string, Nation>): Record<string, Nation> {
  const map = attachRoster({ ...base });
  const skip = new Set(Object.keys(map));
  const alias: Record<string, string> = { USA: "usa", CHN: "prc", RUS: "rus", IND: "india", JPN: "jpn", ISR: "isr", CAN: "can", AUS: "aus", GBR: "gbr", FRA: "fra", DEU: "deu" };
  for (const place of ISO_CATALOG) {
    if (place.iso === "ATA") continue;
    const id = alias[place.iso] || place.iso.toLowerCase();
    if (skip.has(id) || map[id]) continue;
    map[id] = makeNation({
      id,
      name: place.name,
      short: place.iso.slice(0, 3),
      kind: "neutral",
      lon: place.lon,
      lat: place.lat,
      troops: 20 + (place.iso.charCodeAt(0) % 40),
      lean: { usa: 44, prc: 44, eu: 46, rus: 42 },
      factions: [fac("gov", `${place.iso} Cabinet`, 52, "keep options")],
    });
  }
  return map;
}

export function playableWorld(nations: Record<string, Nation>) {
  return Object.values(nations)
    .filter((n) => n.id !== "eu" || true)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((n) => ({
      id: n.id,
      name: n.name,
      strength: n.kind === "power" ? "Regional weight and a live neighborhood." : "Real flag. Real neighbors. Scaled start.",
    }));
}
