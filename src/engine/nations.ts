import type { Faction, Nation, NationId, PowerId } from "./types.ts";
import { scaleFor } from "./military.ts";

// TODO(DELUXE-PASS-2): implement the Bible's 14 resource levers, 8 visible states, 12 hidden conditions, and unnamed shadow layer.

export function fac(id: string, name: string, support: number, agenda: string): Faction {
  return { id, name, support, agenda };
}

function n100(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function traitsFrom(n: Nation): NonNullable<Nation["traits"]> {
  return {
    institutionalStability: n100((n.legitimacy + n.sovereignty + (100 - n.unrest)) / 3),
    economicResilience: n100((n.treasury + n.industry + n.currency + (100 - n.inflation)) / 4),
    militaryReadiness: n100(n.readiness),
    politicalCohesion: n100((n.cohesion + n.legitimacy) / 2),
    publicTolerance: n100((100 - n.unrest + n.prosperity) / 2),
    diplomaticRelationships: n100(n.trade),
    strategicAmbitions: n100((n.readiness + n.militarySpend + n.industry) / 3),
  };
}

export function makeNation(partial: Partial<Nation> & Pick<Nation, "id" | "name" | "short" | "kind" | "lon" | "lat">): Nation {
  const nation = {
    treasury: 55,
    debt: 45,
    industry: 55,
    energy: 55,
    compute: 50,
    food: 60,
    currency: 55,
    inflation: 20,
    legitimacy: 60,
    readiness: 50,
    intel: 50,
    unrest: 25,
    trade: 55,
    sovereignty: 55,
    financeShare: 45,
    productive: 50,
    importDep: 45,
    cohesion: 60,
    integration: 40,
    reserveDom: 30,
    sanctionsHeat: 10,
    techDep: 40,
    naval: 40,
    militarySpend: 40,
    prosperity: 55,
    reform: 20,
    oil: 55,
    chips: 50,
    rareEarths: 48,
    gold: 52,
    gdp: 55,
    meat: 58,
    grain: 60,
    vaccines: 50,
    cures: 46,
    meds: 52,
    ai: 48,
    army: 50,
    navy: 40,
    air: 48,
    space: 36,
    troops: 80,
    reserves: 40,
    paramilitary: 0,
    drones: 18,
    missiles: 12,
    buildQueue: [],
    factions: [],
    sanctions: [],
    allies: [],
    tariffs: {},
    lean: {},
    hidden: [],
    liberated: false,
    gov: "",
    bornGov: "",
    traits: {
      institutionalStability: 60,
      economicResilience: 55,
      militaryReadiness: 50,
      politicalCohesion: 60,
      publicTolerance: 60,
      diplomaticRelationships: 55,
      strategicAmbitions: 50,
    },
    ...partial,
  };
  nation.factions = (partial.factions || []).map((f) => ({ ...f }));
  nation.sanctions = [...(partial.sanctions || [])];
  nation.allies = [...(partial.allies || [])];
  nation.tariffs = { ...(partial.tariffs || {}) };
  nation.lean = { ...(partial.lean || {}) };
  nation.hidden = [...(partial.hidden || [])];
  nation.buildQueue = [...(partial.buildQueue || [])];
  nation.unitSnap = partial.unitSnap ? { ...partial.unitSnap } : undefined;
  nation.traits = {
    institutionalStability: 60,
    economicResilience: 55,
    militaryReadiness: 50,
    politicalCohesion: 60,
    publicTolerance: 60,
    diplomaticRelationships: 55,
    strategicAmbitions: 50,
    ...(partial.traits || {}),
  };
  if (!partial.traits) nation.traits = traitsFrom(nation as Nation);
  return nation as Nation;
}

export function createNations(): Record<string, Nation> {
  const list: Nation[] = [
    makeNation({
      id: "usa",
      name: "United States",
      short: "USA",
      kind: "power",
      lon: -98,
      lat: 39,
      treasury: 62,
      debt: 72,
      industry: 58,
      energy: 64,
      compute: 78,
      currency: 88,
      reserveDom: 86,
      financeShare: 70,
      intel: 72,
      readiness: 68,
      naval: 80,
      navy: 82,
      army: 65,
      air: 88,
      space: 90,
      troops: 1340,
      reserves: 800,
      militarySpend: 62,
      legitimacy: 58,
      factions: [
        fac("industry", "Heartland Works", 48, "rebuild factories"),
        fac("finance", "Coastal Capital", 62, "protect markets"),
        fac("hawks", "Security Caucus", 44, "keep the edge"),
      ],
    }),
    makeNation({
      id: "prc",
      name: "People's Republic",
      short: "PRC",
      kind: "power",
      lon: 104,
      lat: 35,
      treasury: 70,
      debt: 48,
      industry: 86,
      energy: 58,
      compute: 70,
      trade: 82,
      importDep: 38,
      currency: 62,
      intel: 64,
      readiness: 66,
      naval: 62,
      navy: 70,
      army: 100,
      air: 74,
      space: 72,
      troops: 2035,
      reserves: 510,
      legitimacy: 64,
      factions: [
        fac("export", "Export Guilds", 70, "keep the ports moving"),
        fac("home", "Inland Demand", 40, "sell to ourselves"),
        fac("party", "Cadre Bench", 66, "hold the line"),
      ],
    }),
    makeNation({
      id: "eu",
      name: "European Union",
      short: "EU",
      kind: "power",
      lon: 12,
      lat: 50,
      treasury: 58,
      debt: 60,
      industry: 72,
      energy: 42,
      compute: 60,
      cohesion: 52,
      integration: 74,
      sovereignty: 48,
      legitimacy: 56,
      readiness: 46,
      naval: 50,
      navy: 58,
      army: 77,
      air: 62,
      space: 48,
      troops: 1564,
      reserves: 1248,
      factions: [
        fac("hawks", "Hawks", 40, "rearm together"),
        fac("books", "Accountants", 55, "watch the books"),
        fac("fish", "Harbor Bloc", 35, "protect the catch"),
      ],
    }),
    makeNation({
      id: "rus",
      name: "Russian Federation",
      short: "RUS",
      kind: "power",
      lon: 90,
      lat: 60,
      treasury: 48,
      debt: 40,
      industry: 50,
      energy: 88,
      compute: 42,
      currency: 46,
      readiness: 74,
      naval: 58,
      navy: 56,
      army: 65,
      air: 60,
      space: 58,
      troops: 1264,
      reserves: 2000,
      militarySpend: 70,
      legitimacy: 54,
      trade: 44,
      factions: [
        fac("energy", "Resource Board", 68, "sell the barrel"),
        fac("staff", "General Staff", 60, "keep the depth"),
        fac("reform", "Quiet Modernizers", 28, "build something else"),
      ],
    }),
    makeNation({
      id: "irl",
      name: "Ireland",
      short: "IRL",
      kind: "neutral",
      lon: -8,
      lat: 53,
      treasury: 74,
      financeShare: 80,
      lean: { usa: 48, prc: 40, eu: 62, rus: 44 },
      factions: [
        fac("bank", "Dublin Finance", 60, "price the mediation"),
        fac("harbor", "Harbor Guild", 50, "keep both fleets happy"),
        fac("fm", "Foreign Desk", 55, "Ireland first"),
      ],
    }),
    makeNation({
      id: "swe",
      name: "Sweden",
      short: "SWE",
      kind: "neutral",
      lon: 15,
      lat: 62,
      energy: 70,
      compute: 66,
      lean: { usa: 50, prc: 42, eu: 64, rus: 38 },
      factions: [
        fac("eng", "Grid Engineers", 62, "keep the north powered"),
        fac("army", "Home Guard", 40, "unplug with axes"),
      ],
    }),
    makeNation({
      id: "ukr",
      name: "Ukraine",
      short: "UKR",
      kind: "neutral",
      lon: 31,
      lat: 49,
      army: 72,
      readiness: 74,
      lean: { usa: 62, prc: 36, eu: 64, rus: 22 },
      factions: [
        fac("front", "Front Line", 70, "hold the east"),
        fac("grid", "Energy Desk", 52, "keep the lights"),
      ],
    }),
    makeNation({
      id: "kor",
      name: "South Korea",
      short: "KOR",
      kind: "neutral",
      lon: 128,
      lat: 36,
      industry: 78,
      chips: 82,
      lean: { usa: 64, prc: 42, eu: 50, rus: 30 },
      factions: [
        fac("chaebol", "Industry Houses", 58, "sell the next wafer"),
        fac("work", "Yard Unions", 52, "pensions and a ferry"),
      ],
    }),
    makeNation({
      id: "kaz",
      name: "Kazakhstan",
      short: "KAZ",
      kind: "neutral",
      lon: 68,
      lat: 48,
      energy: 72,
      compute: 52,
      lean: { usa: 40, prc: 48, eu: 42, rus: 52 },
      factions: [
        fac("sci", "Steppe Labs", 55, "sell the slides"),
        fac("oil", "Pipeline Board", 58, "whoever pays the gauge"),
      ],
    }),
    makeNation({
      id: "mys",
      name: "Malaysia",
      short: "MYS",
      kind: "neutral",
      lon: 102,
      lat: 4,
      financeShare: 70,
      trade: 72,
      lean: { usa: 54, prc: 56, eu: 50, rus: 36 },
      factions: [
        fac("port", "Port Houses", 56, "keep the strait open"),
        fac("fin", "Finance Tower", 50, "clear both currencies"),
      ],
    }),
    makeNation({
      id: "isl",
      name: "Iceland",
      short: "ISL",
      kind: "neutral",
      lon: -19,
      lat: 65,
      naval: 42,
      energy: 68,
      lean: { usa: 54, prc: 36, eu: 60, rus: 42 },
      factions: [
        fac("fish", "Fisheries", 58, "we saw something"),
        fac("min", "Reykjavik Desk", 50, "they saw weather"),
      ],
    }),
    makeNation({
      id: "mng",
      name: "Mongolia",
      short: "MNG",
      kind: "neutral",
      lon: 105,
      lat: 47,
      energy: 54,
      rareEarths: 62,
      lean: { usa: 34, prc: 56, eu: 38, rus: 58 },
      factions: [
        fac("herd", "Herders", 50, "keep the steppe quiet"),
        fac("rail", "Rail Board", 55, "whoever pays the gauge"),
      ],
    }),
    makeNation({
      id: "che",
      name: "Switzerland",
      short: "CHE",
      kind: "neutral",
      lon: 8,
      lat: 47,
      treasury: 92,
      financeShare: 88,
      lean: { usa: 50, prc: 50, eu: 55, rus: 45 },
      factions: [
        fac("bank", "Cantonal Banks", 70, "the invoice is due"),
        fac("alps", "Alpine Caucus", 40, "neutrality is the product"),
      ],
    }),
    makeNation({
      id: "nor",
      name: "Norway",
      short: "NOR",
      kind: "neutral",
      lon: 10,
      lat: 64,
      energy: 82,
      treasury: 78,
      lean: { usa: 52, prc: 40, eu: 66, rus: 40 },
      factions: [fac("grid", "Northern Grid", 64, "sell winter power")],
    }),
    makeNation({
      id: "nga",
      name: "Nigeria",
      short: "NGA",
      kind: "neutral",
      lon: 8,
      lat: 10,
      food: 48,
      oil: 74,
      industry: 46,
      lean: { usa: 44, prc: 56, eu: 50, rus: 42 },
      factions: [fac("dev", "Lagos Bloc", 55, "whoever builds the grid")],
    }),
    makeNation({
      id: "india",
      name: "India",
      short: "IND",
      kind: "power",
      lon: 78,
      lat: 22,
      army: 86,
      air: 70,
      navy: 58,
      troops: 1501,
      reserves: 1150,
      readiness: 72,
      industry: 68,
      legitimacy: 64,
      intel: 60,
      militarySpend: 58,
      lean: { usa: 54, prc: 38, eu: 50, rus: 48 },
      factions: [
        fac("mass", "Mass Army", 68, "hold the long borders"),
        fac("navy", "Indian Ocean Desk", 56, "own the lanes"),
        fac("tech", "Bangalore Stack", 54, "sell compute, buy fuel"),
      ],
    }),
    makeNation({
      id: "bra",
      name: "Brazil",
      short: "BRA",
      kind: "neutral",
      lon: -53,
      lat: -10,
      food: 74,
      energy: 64,
      industry: 58,
      lean: { usa: 48, prc: 52, eu: 50, rus: 36 },
      factions: [fac("agr", "Agri Belt", 60, "sell grain, keep the forest")],
    }),
  ];

  const map: Record<string, Nation> = {};
  for (const n of list) map[n.id] = n;
  for (const n of list) {
    const scale = scaleFor(n.id);
    if (!scale) continue;
    n.troops = scale.troops;
    n.reserves = scale.reserves;
  }
  map.usa.allies = ["eu"];
  map.eu.allies = ["usa"];
  map.prc.allies = [];
  map.rus.allies = [];
  return map;
}

export function cloneNations(src: Record<string, Nation>): Record<string, Nation> {
  return JSON.parse(JSON.stringify(src));
}

export function isPowerNation(nations: Record<string, Nation>, id: string): boolean {
  return nations[id]?.kind === "power";
}

export function nationList(nations: Record<string, Nation>): Nation[] {
  return Object.values(nations);
}

export function avgTariff(n: Nation): number {
  const vals = Object.values(n.tariffs);
  if (!vals.length) return 8;
  return vals.reduce<number>((sum, value) => sum + (value || 0), 0) / vals.length;
}

export function bump(n: Nation, field: keyof Nation, delta: number): { from: number; to: number } {
  const raw = Number(n[field]);
  const from = Number.isFinite(raw) ? raw : 0;
  const cap = field === "troops" || field === "reserves" || field === "paramilitary" ? 8000 : 100;
  const step = Number.isFinite(delta) ? delta : 0;
  const to = Math.max(0, Math.min(cap, from + step));
  (n[field] as number) = to;
  return { from, to };
}

export type { NationId };
