import { isMuted, setMuted, sfx, sfxForMove, unlockAudio } from "./audio.ts";
import { flagSvg as rawFlag, isoToNation, landFill } from "./flags.ts";
import { LAND, MAP_H, MAP_W } from "./land.ts";
import { ISO_CATALOG } from "../engine/isoCatalog.ts";
import { MODERN_PLAYABLE } from "../engine/roster.ts";

type Power = { id: string; name: string; strength: string };

const MODERN: Power[] = MODERN_PLAYABLE;

function eraNow() {
  return match?.era || draft.era || "modern";
}
function flagSvg(id: string, w = 72, h = 48) {
  return rawFlag(id, w, h, eraNow());
}

const ACTIONS = [
  { group: "ECONOMY", type: "tariff", icon: "📦", label: "IMPOSE TARIFFS", preview: ["+Industry", "-Trust"] },
  { group: "ECONOMY", type: "grain", icon: "🌾", label: "BOOST OIL & GRAIN", preview: ["+Food", "+Oil"] },
  { group: "ECONOMY", type: "chips", icon: "💾", label: "BUILD CHIPS & AI", preview: ["+Chips", "-Oil"] },
  { group: "ECONOMY", type: "meds", icon: "💊", label: "SHIP VACCINES & MEDS", preview: ["+Trust", "-Gold"] },
  { group: "MILITARY", type: "navy", icon: "⚓", label: "DEPLOY NAVY", preview: ["-Their trade", "+Tension"] },
  { group: "MILITARY", type: "air", icon: "✈️", label: "AIR FORCE STRIKE", preview: ["Clash", "+Tension"] },
  { group: "MILITARY", type: "space", icon: "🛰️", label: "SPACE FORCE RECON", preview: ["+Intel", "-Their intel"] },
  { group: "DIPLOMACY", type: "negotiate", icon: "🕊️", label: "OFFER PEACE DEAL", preview: ["-Tension", "+Trust"] },
];

interface Session { code: string; token: string; playerId: string }

const app = document.getElementById("app")!;
const tv = document.getElementById("tv")!;
const cursor = document.getElementById("cursor")!;
let session: Session | null = loadSession();
let match: any = null;
let selected: any[] = [];
let campaigns: any[] = [];
let debug = false;
let debugTaps = 0;
let pollTimer: number | null = null;
let es: EventSource | null = null;
let battleShown = "";
let recap = false;
let pickedCountry: string | null = null;
let openHeadline: number | null = null;
let screen: "title" | "mode" | "country" | "game" | "news" = "title";
let draft = { kind: "sp", era: "modern", difficulty: "medium", campaignId: "", room: "", joining: false, power: "usa" };
let cursorX = 80;
let cursorY = 80;
let layout: "dual" | "direct" | "pc" = (localStorage.getItem("warroom-layout") as "dual" | "direct" | "pc") || "dual";
let mapMood: "help" | "influence" | "pressure" = "help";
let pending: { type: string; label: string; cost: string } | null = null;
let previewMove: { type: string; label: string; cost: string } | null = null;
let showAllMoves = false;
let consequencePlayed = "";
const MOVE_ICONS: Record<string, string> = {
  grain: "🌾", aid: "✚", invest: "🏭", negotiate: "🕊️", meds: "💊", defend: "🛡️", humaid: "📦",
  intel: "🔎", ceasefire: "✋", strike: "⚔️", blockade: "⚓", air: "✈️", amphibious: "🚢",
  drones: "🎯", cyberwar: "💻", sanction: "📉", earths: "💾", ngo: "📣", lawfare: "⚖️",
  sof: "🕵️", artillery: "💥", space: "🛰️", cultural: "📺", reserves: "🪖", navy: "🚢",
  missiledef: "🛡️", gold: "🪙", satrecon: "📡", mobilize: "🪖",
};
let newsHeard = "";
let flash = "";
let lastStages: Record<string, string> = {};
let livePops: { id: string; text: string; good: boolean }[] = [];
let showStats = false;
let boardNote = "";
let crisisFlipKey = "";
let crisisFlip = "";
let attract = false;
let attractGen = 0;
let attractTimer: number | null = null;
let sharkBannerUntil = 0;
let attractLoop: number | null = null;
let attractCards: string[] = [];
let attractIndex = 0;
let allyPrompt: { type: string; label: string; target: string } | null = null;
let rgnArmed = false;
const HELP_MOVES = [
  { type: "grain", label: "TRADE", cost: "Spend attention so they may sell grain. Builds trade toward a peace finish." },
  { type: "aid", label: "AID", cost: "Gold leaves. Relations rise and neutrals lean your way." },
  { type: "invest", label: "INVEST", cost: "Treasury down now. Industry later — the economic victory path." },
  { type: "negotiate", label: "PEACE", cost: "Tension falls. Useful if you want a diplomatic close." },
  { type: "meds", label: "MEDS", cost: "Medicine ships. Trust up, gold down." },
  { type: "defend", label: "SAM SHIELD", cost: "Air defense thickens. Offense waits, homeland holds." },
  { type: "humaid", label: "RELIEF AIRLIFT", cost: "Civilians eat. Gold leaves. Unrest cools." },
  { type: "intel", label: "AUDIT", cost: "You may uncover a hidden condition before it bites." },
  { type: "ceasefire", label: "CEASEFIRE", cost: "Shooting pauses. Someone concedes a little pride." },
];
const INFLUENCE_MOVES = HELP_MOVES;
const PRESSURE_MOVES = [
  { type: "strike", label: "SEND TROOPS", cost: "Ground offensive. Attack anyone. Allies get a confirm." },
  { type: "blockade", label: "NAVAL BLOCKADE", cost: "Choke trade. Neutrals hate the wait. Starves rival shipping." },
  { type: "air", label: "SEND JETS", cost: "Air strike. Attack anyone. Allies get a confirm." },
  { type: "amphibious", label: "AMPHIBIOUS BLITZ", cost: "Hit a coast. Needs navy and nerve." },
  { type: "drones", label: "DRONE BARRAGE", cost: "Cheap pressure. Air defense earns its pay." },
  { type: "cyberwar", label: "GRID BLACKOUT", cost: "Grids stutter. Attribution stays muddy." },
  { type: "sanction", label: "SWIFT FREEZE", cost: "Their currency strains. Trade cools." },
  { type: "earths", label: "CHIP EMBARGO", cost: "Their fabs cough. Your GDP pays a little." },
  { type: "grain", label: "FOOD WEAPON", cost: "Their bakeries do the math." },
  { type: "ngo", label: "COLOR MOVEMENT", cost: "A neutral wobbles without a shot." },
  { type: "lawfare", label: "LAWFARE", cost: "Courts freeze cargo. You look sharp." },
  { type: "sof", label: "DEEP-COVER MOLE", cost: "Quiet hit. Intel spends, deniability leaks." },
  { type: "artillery", label: "PROXY UNREST", cost: "Their occupied ground bleeds." },
  { type: "space", label: "ANTI-SAT", cost: "Their picture glitches. Debris can splash back." },
  { type: "cultural", label: "MEME WAR", cost: "Their story shifts. Hostility ticks up." },
  { type: "reserves", label: "CONSCRIPT", cost: "Reserves become divisions. Stability pays." },
  { type: "navy", label: "SEND NAVY", cost: "Fleet out. Attack anyone. Allies get a confirm." },
  { type: "missiledef", label: "SAM UMBRELLA", cost: "The shield thickens. The bill is ugly." },
  { type: "gold", label: "GOLD SWAP", cost: "The vault talks. Their currency twitches." },
  { type: "satrecon", label: "COUNTER-INTEL", cost: "The picture sharpens. Space upkeep rises." },
];

function wantsPcMouse() {
  const q = new URLSearchParams(location.search);
  if (q.get("pc") === "1" || q.get("exe") === "1") return true;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const win = /Windows/i.test(navigator.userAgent);
  return fine && (win || window.innerWidth >= 960);
}
function applyLayout() {
  if (wantsPcMouse() && layout !== "direct") layout = "pc";
  document.body.classList.toggle("direct", layout === "direct" || layout === "pc");
  document.body.classList.toggle("pcmouse", layout === "pc" || wantsPcMouse());
  localStorage.setItem("warroom-layout", layout);
}

function loadSession(): Session | null {
  try { return JSON.parse(localStorage.getItem("warroom") || "null"); } catch { return null; }
}
function saveSession(s: Session | null) {
  session = s;
  if (s) localStorage.setItem("warroom", JSON.stringify(s));
  else localStorage.removeItem("warroom");
}
async function api(path: string, opts: RequestInit = {}) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (session?.token) headers["x-warroom-token"] = session.token;
  const res = await fetch(path, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}
function project(lon: number, lat: number) {
  return { x: ((lon + 180) / 360) * MAP_W, y: ((90 - lat) / 180) * MAP_H };
}
function powersFor(era: string): Power[] {
  if (era === "openworld") {
    const alias: Record<string, string> = {
      USA: "usa", CHN: "prc", RUS: "rus", IND: "india", JPN: "jpn", ISR: "isr",
      CAN: "can", AUS: "aus", GBR: "gbr", FRA: "fra", DEU: "deu",
    };
    return ISO_CATALOG.filter((p) => p.iso !== "ATA").map((p) => ({
      id: alias[p.iso] || p.iso.toLowerCase(),
      name: p.name,
      strength: "Any flag. Real neighbors. Scaled start.",
    }));
  }
  if (era === "ww2") return [
    { id: "usa", name: "United States", strength: "Arsenal, industry, and a late but huge navy." },
    { id: "uk", name: "United Kingdom", strength: "Radar, sea lanes, and a long imperial line." },
    { id: "can", name: "Canada", strength: "Juno, Ortona, Atlantic escorts, the Netherlands. Certified Allied heavy-hitters." },
    { id: "aus", name: "Australia", strength: "Kokoda, the islands, and a navy that keeps the southern lanes." },
    { id: "ussr", name: "Soviet Union", strength: "Depth, factories, winter — and a security state with its own graves." },
    { id: "china", name: "China", strength: "At war with Japan since 1937. Occupied coast, unbroken interior, enormous cost." },
    { id: "ger", name: "Nazi Germany", strength: "Fast army. The camps are not a rumor. Weakness: oil and a two-front clock." },
    { id: "ita", name: "Italy", strength: "Mediterranean ambition. Weakness: industry, oil, and a brittle pact." },
    { id: "jpn", name: "Japan", strength: "Carriers and reach. Weakness: fuel and a China war that never ended." },
  ];
  if (era === "revwar") return [
    { id: "patriots", name: "Continental Army", strength: "Militia, cause, and thin money. France is watching." },
    { id: "crown", name: "British Empire", strength: "Royal Navy and treasury. Weakness: distance and pride." },
  ];
  if (era === "ufo1947") return [
    { id: "usa", name: "United States, 1947", strength: "Pentagon, Area 51, and a press office. Weakness: the truth." },
    { id: "ussr", name: "Soviet Union", strength: "Closed files and a long memory. Weakness: cows keep floating." },
    { id: "uk", name: "United Kingdom", strength: "Radar chain and dry wit. Weakness: the weather is not weather." },
    { id: "saucers", name: "The Visitors", strength: "They fly. They do not file flight plans." },
  ];
  return MODERN;
}
function displayName(id: string) {
  return match?.nations.find((n: any) => n.id === id)?.name
    || powersFor(match?.era || draft.era).find((p) => p.id === id)?.name
    || id.toUpperCase();
}
function armyLabel(n: any) {
  const t = n?.troops || 80;
  if ((match?.era === "revwar") || t < 400) return `ARMY ${Math.round(t)}K`;
  return `ARMY ${(t / 1000).toFixed(2)}M`;
}
function shake(hard = false) {
  document.body.classList.remove("shake", "shake-hard");
  void document.body.offsetWidth;
  document.body.classList.add(hard ? "shake-hard" : "shake");
  window.setTimeout(() => document.body.classList.remove("shake", "shake-hard"), 280);
}
function popPreview(type: string, target: string) {
  const table: Record<string, { text: string; good: boolean }[]> = {
    grain: [{ text: "+FOOD", good: true }, { text: "+TRADE", good: true }],
    aid: [{ text: "+LEAN", good: true }, { text: "-GOLD", good: false }],
    invest: [{ text: "+INDUSTRY", good: true }, { text: "-GOLD", good: false }],
    intel: [{ text: "+INTEL", good: true }],
    negotiate: [{ text: "-TENSION", good: true }],
    strike: [{ text: "CLASH", good: false }, { text: "+TENSION", good: false }],
    air: [{ text: "AIR HIT", good: false }, { text: "+TENSION", good: false }],
    navy: [{ text: "FLEET OUT", good: true }, { text: "-TRADE", good: false }],
    blockade: [{ text: "CHOKE", good: false }, { text: "-TRUST", good: false }],
    gold: [{ text: "+GOLD", good: true }],
  };
  livePops = (table[type] || [{ text: type.toUpperCase(), good: mapMood !== "pressure" }]).map((p) => ({ ...p, id: target }));
}
function paintPops() {
  const box = document.getElementById("mapBox");
  if (!box || !match) return;
  box.querySelectorAll(".pop").forEach((el) => el.remove());
  livePops.forEach((pop, i) => {
    const n = match.nations.find((x: any) => x.id === pop.id);
    if (!n) return;
    const { x, y } = project(n.lon, n.lat);
    const el = document.createElement("div");
    el.className = `pop ${pop.good ? "up" : "down"}`;
    el.textContent = pop.text;
    el.style.left = `${(x / MAP_W) * 100}%`;
    el.style.top = `${(y / MAP_H) * 100}%`;
    el.style.animationDelay = `${i * 80}ms`;
    box.appendChild(el);
  });
  livePops = [];
}
function drawArc(fromId: string, toId: string) {
  const svg = document.querySelector("#mapBox svg.map");
  const a = match?.nations.find((n: any) => n.id === fromId);
  const b = match?.nations.find((n: any) => n.id === toId);
  if (!svg || !a || !b) return;
  const p = project(a.lon, a.lat);
  const q = project(b.lon, b.lat);
  const mx = (p.x + q.x) / 2;
  const my = Math.min(p.y, q.y) - 28;
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", `M${p.x} ${p.y} Q${mx} ${my} ${q.x} ${q.y}`);
  path.setAttribute("class", "arc");
  svg.appendChild(path);
  window.setTimeout(() => path.remove(), 900);
}
function rememberStages() {
  if (!match?.nations) return;
  const next: Record<string, string> = {};
  for (const n of match.nations) next[n.id] = stageOf(n).id;
  const flipped = Object.keys(next).filter((id) => lastStages[id] && lastStages[id] !== next[id]);
  lastStages = next;
  return flipped;
}

const STAGES = [
  { id: "allied", label: "ALLIED", color: "#22c55e" },
  { id: "influenced", label: "INFLUENCED", color: "#facc15" },
  { id: "coerced", label: "COERCED", color: "#fb923c" },
  { id: "war", label: "AT WAR", color: "#ef4444" },
  { id: "neutral", label: "NEUTRAL", color: "#3b82f6" },
  { id: "contested", label: "CONTESTED", color: "#a855f7" },
  { id: "collapsed", label: "COLLAPSED", color: "#374151" },
  { id: "liberated", label: "LIBERATED", color: "#22d3ee" },
];

function stageOf(nation: any) {
  const me = youNation();
  const rival = rivalNation();
  if (!nation) return STAGES[4];
  if (nation.liberated) return STAGES[7];
  if ((nation.legitimacy ?? 60) < 25 || (nation.unrest ?? 0) > 80 || (nation.gdp ?? 55) < 22) return STAGES[6];
  const fighting = !!match.battle && (nation.id === match.battle.attacker || nation.id === match.battle.defender);
  const vsRival = rival && (nation.id === me.id || nation.id === rival.id) && ((match.tension || 0) >= 88 || !!match.battle);
  if (fighting || vsRival) return STAGES[3];
  const leanYou = nation.lean?.[me.id] ?? 40;
  const leanThem = rival ? (nation.lean?.[rival.id] ?? 40) : 40;
  if ((nation.sanctionsHeat ?? 0) > 45 || (nation.sovereignty ?? 55) < 38) return STAGES[2];
  if (leanYou >= 48 && leanThem >= 48) return STAGES[5];
  if (nation.id === me.id) return STAGES[0];
  if (leanYou >= 62 || nation.allies?.includes(me.id)) return STAGES[0];
  if (leanYou >= 50) return STAGES[1];
  if (leanThem >= 55 || nation.id === rival?.id) return STAGES[2];
  return STAGES[4];
}

function leverPills(hint: string) {
  const bits = hint.split(/[.;]/).map((s) => s.trim()).filter(Boolean).slice(0, 3);
  return bits.map((bit) => {
    const down = /drop|drain|risk|cost|leave|hit|collapse|weak|thin|scream|casualty|debt|trust|morale|starve|slow/i.test(bit) && !/^\+/.test(bit);
    const up = /^\+|boost|restore|hold|gain|fill|surge|flip|win/i.test(bit);
    return `<i class="lever ${down && !up ? "down" : "up"}">${bit}</i>`;
  }).join("");
}

function clashArt(kind: string) {
  const sea = kind === "blockade";
  const air = kind === "airstrike";
  return `<svg class="clash-art" viewBox="0 0 320 110" aria-hidden="true">
    <rect width="320" height="110" fill="${sea ? "#062033" : air ? "#101828" : "#1a120c"}"/>
    <path d="M0 86 H320" stroke="#d4b45a" stroke-width="2" opacity=".5"/>
    <g class="unit left"><rect x="28" y="58" width="46" height="16" rx="3" fill="#7dd3fc"/><rect x="40" y="46" width="18" height="14" fill="#e0f2fe"/><circle cx="40" cy="76" r="5" fill="#0f172a"/><circle cx="62" cy="76" r="5" fill="#0f172a"/></g>
    <g class="unit right"><rect x="246" y="58" width="46" height="16" rx="3" fill="#fb7185"/><rect x="262" y="46" width="18" height="14" fill="#fecdd3"/><circle cx="258" cy="76" r="5" fill="#0f172a"/><circle cx="280" cy="76" r="5" fill="#0f172a"/></g>
    <path class="tracer" d="${air ? "M70 40 Q160 8 250 40" : sea ? "M78 70 Q160 50 242 70" : "M78 62 H242"}" fill="none" stroke="#ffe08a" stroke-width="2"/>
    <circle class="spark" cx="160" cy="${air ? 18 : 58}" r="6" fill="#ff5a5a"/>
  </svg>`;
}

function conditionIcons(n: any) {
  const icons: string[] = [];
  if ((n.prosperity ?? 0) > 70) icons.push("💰");
  if ((n.currency ?? 55) < 35 || (n.debt ?? 0) > 75) icons.push("📉");
  if ((n.grain ?? 60) < 35) icons.push("🌾");
  if ((n.oil ?? 55) < 35) icons.push("⚡");
  if ((n.oil ?? 0) > 70 || (n.rareEarths ?? 0) > 70) icons.push("🛢️");
  if ((n.chips ?? 0) > 70 || (n.ai ?? 0) > 70) icons.push("🧠");
  return icons.slice(0, 2).join(" ");
}

const WW2_LIGHT = [
  { type: "aid", label: "LEND-LEASE CONVOY", cost: "Crates cross. Allies stiffen. U-boats notice." },
  { type: "defend", label: "WINTER DIG-IN", cost: "The line holds. The offensive waits." },
  { type: "intel", label: "ENIGMA CODEBREAK", cost: "You hear tomorrow. They may change the cipher." },
  { type: "invest", label: "FACTORY SURGE", cost: "Steel now. Comfort later." },
  { type: "negotiate", label: "PARLEY", cost: "A channel stays open." },
];
const WW2_DARK = [
  { type: "strike", label: "BLITZKRIEG PINCER", cost: "Fast armor. Fuel and casualties follow." },
  { type: "blockade", label: "U-BOAT WOLFPACK", cost: "Convoys bleed. Neutrals hate the sinkings." },
  { type: "navy", label: "CARRIER MIDWAY STRIKE", cost: "A decisive naval clash." },
  { type: "artillery", label: "PARTISAN ARMING", cost: "Occupied ground starts biting back." },
  { type: "air", label: "STRATEGIC BOMBER RAID", cost: "Cities and factories go loud." },
];
const REV_LIGHT = [
  { type: "aid", label: "FRENCH FLEET", cost: "Court Paris. Sails and credit may follow." },
  { type: "cultural", label: "PAMPHLET PRESS", cost: "Taverns repeat your line." },
  { type: "defend", label: "VALLEY FORGE DRILL", cost: "A harder army. A colder winter." },
  { type: "intel", label: "CULPER SPY RING", cost: "Quiet letters. Loud consequences." },
  { type: "negotiate", label: "PARLEY", cost: "Talk before the next freeze." },
];
const UFO_LIGHT = [
  { type: "negotiate", label: "BLAME SWAMP GAS", cost: "Official story. The swamp is doing its best." },
  { type: "cultural", label: "BRIBE TABLOID PRESS", cost: "Tomorrow's headline is today's invoice." },
  { type: "research", label: "REVERSE-ENGINEER DRIVE", cost: "Hangar coffee and a very illegal wrench." },
  { type: "intel", label: "OPEN HANGAR 18", cost: "Something is on ice. The night shift knows." },
  { type: "defend", label: "TIN-FOIL JAMMER", cost: "Fashionable. Surprisingly effective. Do not ask." },
];
const UFO_DARK = [
  { type: "air", label: "INTERCEPT JETS", cost: "Chase the lights. Film nothing." },
  { type: "meat", label: "ABDUCT PRIZE CATTLE", cost: "Their steaks leave. Their stability follows." },
  { type: "strike", label: "RECOVER THE WRECK", cost: "Boots on the desert. Cameras in the ditch." },
  { type: "blockade", label: "LOCK THE COUNTY", cost: "Roads close. Rumors do not." },
  { type: "space", label: "LISTEN TO THE SKY", cost: "A dish, a hiss, a very strange hello." },
];
const REV_DARK = [
  { type: "navy", label: "PRIVATEER RAID", cost: "Commerce burns. Prize money talks." },
  { type: "blockade", label: "ROYAL NAVY BLOCKADE", cost: "Ports choke. Distance still hurts." },
  { type: "strike", label: "GUERRILLA AMBUSH", cost: "Forest war. Regulars hate it." },
  { type: "mobilize", label: "HESSIAN HIRE", cost: "Bought bayonets. Gold leaves." },
  { type: "grain", label: "FORAGE WAR", cost: "Their farms feed your camp." },
];

function movesForMood() {
  const era = match?.era || draft.era;
  const deck = era === "ww2" ? (mapMood === "pressure" ? WW2_DARK : WW2_LIGHT)
    : era === "revwar" ? (mapMood === "pressure" ? REV_DARK : REV_LIGHT)
    : era === "ufo1947" ? (mapMood === "pressure" ? UFO_DARK : UFO_LIGHT)
    : mapMood === "pressure" ? PRESSURE_MOVES : HELP_MOVES;
  if (!match) return deck.slice(0, 5);
  const me = youNation();
  const rival = rivalNation();
  const focus = match.nations.find((n: any) => n.id === pickedCountry) || (mapMood === "pressure" ? rival : me) || me;
  const pick = (types: string[]) => types.map((t) => deck.find((m) => m.type === t)).filter(Boolean).slice(0, 5) as typeof deck;
  if (era === "ww2" || era === "revwar" || era === "ufo1947") {
    if (focus.id === me.id) return deck.slice(0, 5);
    return deck.slice(0, 5);
  }
  if (mapMood !== "pressure") {
    if (focus.id === me.id) return pick(["grain", "invest", "intel", "defend", "negotiate"]);
    return pick(["intel", "negotiate", "aid", "grain", "meds"]);
  }
  if (focus.id === me.id) return pick(["raise", "air", "navy", "reserves", "missiledef"]);
  return pick(["strike", "air", "blockade", "navy", "drones"]);
}
function allMoves() {
  const era = match?.era || draft.era;
  if (era === "ww2") return mapMood === "pressure" ? WW2_DARK : WW2_LIGHT;
  if (era === "revwar") return mapMood === "pressure" ? REV_DARK : REV_LIGHT;
  if (era === "ufo1947") return mapMood === "pressure" ? UFO_DARK : UFO_LIGHT;
  return mapMood === "pressure" ? PRESSURE_MOVES : HELP_MOVES;
}
function trailing() {
  if (!match) return false;
  const me = youNation();
  const rival = rivalNation();
  if (!me || !rival) return false;
  const score = (n: any) => (n.prosperity || 0) + (n.legitimacy || 0) + (n.readiness || 0);
  return score(me) + 10 < score(rival);
}
function deckMoves() {
  const smart = movesForMood();
  if (showAllMoves) return allMoves();
  if (!trailing()) return smart;
  const extra = mapMood === "pressure"
    ? [
        { type: "sanction", label: "RESOURCE EMBARGO", cost: "Comeback pressure. Their industry coughs, your trade pays a little." },
        { type: "sof", label: "ASYMMETRIC STRIKE", cost: "Quiet hit while you are behind. High risk, high swing." },
      ]
    : [
        { type: "negotiate", label: "EMERGENCY COALITION", cost: "Ask friends to stand with you. Diplomatic comeback." },
        { type: "ceasefire", label: "BACKCHANNEL PEACE", cost: "Open a quiet off-ramp before the blowout hardens." },
      ];
  return [...extra, ...smart].filter((m, i, arr) => arr.findIndex((x) => x.label === m.label) === i).slice(0, 5);
}
function setMood(next: "help" | "pressure") {
  mapMood = next;
  document.body.classList.toggle("darkwar", next === "pressure");
  sfx(next === "pressure" ? "dark" : "light");
}

function pathPoint(d: string) {
  const m = d.match(/M([\d.]+),([\d.]+)/);
  return m ? { x: Number(m[1]), y: Number(m[2]) } : { x: 0, y: 0 };
}
function nearestNation(d: string) {
  const p = pathPoint(d);
  let best = match.nations[0];
  let bestD = Infinity;
  for (const n of match.nations) {
    const q = project(n.lon, n.lat);
    const dist = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
    if (dist < bestD) { bestD = dist; best = n; }
  }
  return best;
}
function stageFill(iso: string, era: string, d = "") {
  const nid = isoToNation(iso, era);
  if (nid && match?.nations) {
    const nation = match.nations.find((n: any) => n.id === nid);
    if (nation) return stageOf(nation).color;
  }
  return landFill(iso, era);
}

function rgnStamp() {
  return `<div class="rgn-stamp"><svg viewBox="0 0 28 32" width="16" height="18" aria-hidden="true"><path d="M14 1.2 25.4 6.1v8.6c0 7.4-5.2 12.8-11.4 15.1C7.8 27.5 2.6 22.1 2.6 14.7V6.1L14 1.2Z" fill="#2c3544" stroke="#b7a46a" stroke-width="1.3"/><path d="M8.2 15.4 12.2 19.3 20 11.2" fill="none" stroke="#d7c48a" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg><span><button type="button" class="rgn-r" data-rgn-r>R</button>GN SECURED</span></div>`;
}
function barRow(label: string, value: number, tone: "gold" | "red" | "green" = "gold") {
  const n = Math.max(0, Math.min(100, Math.round(value || 0)));
  return `<div class="bar"><span>${label}</span><em><i class="${tone}" style="width:${n}%"></i></em><b>${n}</b></div>`;
}
function victoryHtml() {
  if (!match) return "";
  const me = youNation();
  const rival = rivalNation();
  const mil = (n: any) => Math.round(((n?.readiness || 0) + (match.tension || 0)) / 2);
  const eco = (n: any) => Math.round(((n?.industry || 0) + (n?.prosperity || 0) + (100 - (match.tension || 0))) / 3);
  const dip = (n: any) => Math.round(((n?.legitimacy || 0) + (100 - (match.tension || 0))) / 2);
  return `<div class="victory">
    ${barRow("MILITARY", mil(me), "red")}
    ${barRow("ECONOMIC", eco(me), "green")}
    ${barRow("DIPLOMATIC", dip(me), "gold")}
    <span>RIVAL ${rival ? `${mil(rival)}/${eco(rival)}/${dip(rival)}` : "—"} · TURN ${match.turn}/${match.maxTurns}</span>
  </div>`;
}
function standingHtml() {
  if (!match) return "";
  const me = youNation();
  const rival = rivalNation();
  return `<div class="standing">
    <div class="stand-id">${flagSvg(me.id, 22, 14)}<b>${displayName(me.id)}</b><em>${stageOf(me).label}</em></div>
    <div class="stand-bars">${barRow("TENSION", match.tension, "red")}${barRow("TRADE", match.globalTrade, "green")}</div>
    <div class="stand-id rival">${rival ? `${flagSvg(rival.id, 22, 14)}<b>${displayName(rival.id)}</b><em>${stageOf(rival).label}</em>` : "<b>WAITING</b>"}</div>
  </div>${victoryHtml()}`;
}
function moveIcon(type: string) {
  return MOVE_ICONS[type] || "▸";
}
function moveButtons(moves: { type: string; label: string; cost: string }[]) {
  return moves.map((m) => `<button data-pick="${m.type}" data-label="${m.label}" data-cost="${m.cost}" title="${m.cost}"><span class="ico">${moveIcon(m.type)}</span>${m.label}</button>`).join("");
}
function focusBannerHtml() {
  if (!match) return "";
  const focus = match.nations.find((n: any) => n.id === pickedCountry) || youNation();
  const stage = stageOf(focus);
  const preview = previewMove
    ? `${previewMove.label}: ${previewMove.cost}`
    : match.turn === 1
      ? "Tap a rival. BUILD units, then DECLARE WAR & STRIKE — or TRADE if you want the long game."
      : document.body.classList.contains("pcmouse")
        ? "Hover a country. Click it, then click a move. Right-click undoes. Esc deselects."
        : "Tap a country, tap BUILD or STRIKE.";
  return `<div class="focus-banner" id="focusChip">${flagSvg(focus.id, 28, 18)}<div><b>${displayName(focus.id)}</b><em>${stage.label}</em><span data-preview>${preview}</span></div></div>`;
}
function landMarkup(era: string, meId: string) {
  return LAND.map((f) => {
    const nid = isoToNation(f.iso, era);
    const exists = !!(nid && match?.nations.some((n: any) => n.id === nid));
    const id = exists ? nid! : "";
    const hot = id && id === pickedCountry ? "hot" : "";
    const home = id && id === meId ? "home" : "";
    const label = id ? displayName(id) : (f.iso || "");
    return `<path class="land ${hot} ${home}" data-iso="${f.iso}" data-n="${id}" d="${f.d}" fill="${stageFill(f.iso, era, f.d)}"><title>${label}</title></path>`;
  }).join("");
}
function countryPins(era: string) {
  return LAND.filter((f) => f.iso && f.iso !== "ATA").map((f) => {
    const nid = isoToNation(f.iso, era);
    const n = match?.nations.find((x: any) => x.id === nid);
    const id = n?.id || nid || "";
    if (!id) return "";
    const p = pathPoint(f.d);
    const ring = pickedCountry === id ? `<circle class="ring" r="10"></circle>` : "";
    return `<g class="pin" data-n="${id}" transform="translate(${p.x},${p.y})">${ring}<foreignObject x="-9" y="-7" width="18" height="12">${flagSvg(f.iso, 18, 12)}</foreignObject></g>`;
  }).join("");
}
function buildYardHtml() {
  const era = eraNow();
  const rows = era === "ww2"
    ? [["raise", "RAISE DIVISIONS"], ["air", "BUILD PLANES"], ["navy", "LAY KEELS"], ["artillery", "GUNS"], ["mobilize", "MOBILIZE"]]
    : era === "revwar"
      ? [["raise", "RAISE MILITIA"], ["navy", "FRIGATES"], ["mobilize", "MINUTEMEN"]]
      : [["raise", "TROOPS"], ["army", "ARMOR"], ["air", "JETS"], ["navy", "NAVY"], ["drones", "DRONES"], ["space", "SPACE"]];
  return `<div class="yard"><b>BUILD</b>${rows.map(([t, l]) => `<button type="button" data-build="${t}" data-label="${l}">${l}</button>`).join("")}</div>`;
}
function attackBarHtml() {
  if (!match) return "";
  const me = youNation();
  const focus = match.nations.find((n: any) => n.id === pickedCountry) || rivalNation();
  if (!me) return "";
  if (!focus || focus.id === me.id) {
    return `<div class="attackbar home"><button type="button" data-mood="help" class="lightbtn">LIGHT MAP</button><button type="button" data-mood="pressure" class="darkbtn">FLIP TO DARK MAP</button></div>${buildYardHtml()}`;
  }
  const ally = isAllyOf(focus.id);
  return `<div class="attackbar">
    <button type="button" data-mood="help" class="lightbtn">LIGHT — AID / TRADE</button>
    <button type="button" data-mood="pressure" class="darkbtn">FLIP TO DARK MAP / ATTACK</button>
    <button type="button" data-war="strike" data-label="DECLARE WAR & STRIKE" class="warstrike">${ally ? "STRIKE (ALLY)" : "DECLARE WAR & STRIKE"}</button>
  </div>${buildYardHtml()}`;
}
function allyPromptHtml() {
  if (!allyPrompt) return "";
  return `<div class="ally-prompt" role="dialog" aria-label="Ally confirm">
    <p>Are you sure? It's an Ally.</p>
    <b>${displayName(allyPrompt.target)}</b>
    <div class="ally-btns"><button type="button" data-yeah>YEAH</button><button type="button" data-nope>NO</button></div>
  </div>`;
}
function warroomEmblem() {
  return `<div class="emblem" id="brand" aria-label="WarRoom">
    <svg class="crest" viewBox="0 0 72 72" width="64" height="64" aria-hidden="true">
      <defs><linearGradient id="wrGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="1" stop-color="#c9a227"/></linearGradient></defs>
      <path d="M36 4 L64 16 V36 C64 52 50 64 36 68 C22 64 8 52 8 36 V16 Z" fill="#152033" stroke="url(#wrGold)" stroke-width="2.4"/>
      <circle cx="36" cy="34" r="16" fill="#0b3a5b" stroke="#7dd3fc" stroke-width="1.4"/>
      <path d="M20 34 H52 M36 18 V50 M24 26 Q36 30 48 26 M24 42 Q36 38 48 42" fill="none" stroke="#7dd3fc" stroke-width="1.1"/>
      <path d="M22 46 L36 28 L50 46" fill="none" stroke="url(#wrGold)" stroke-width="2.2" stroke-linejoin="round"/>
    </svg>
    <h1 class="wordmark">WARROOM</h1>
  </div>`;
}
function titleMap() {
  const land = LAND.map((f) => `<path d="${f.d}" fill="${landFill(f.iso, "modern")}" stroke="#041018" stroke-width="0.35"></path>`).join("");
  return `<div class="globe-map" aria-hidden="true"><svg class="map" viewBox="0 0 ${MAP_W} ${MAP_H}"><rect width="${MAP_W}" height="${MAP_H}" fill="#083454"></rect>${land}</svg></div>`;
}

function setStage(kind: "menu" | "game") {
  document.body.classList.toggle("ingame", kind === "game");
  document.body.classList.toggle("menu", kind === "menu");
  document.body.classList.remove("era-modern", "era-ww2", "era-revwar", "era-openworld", "era-ufo1947");
  if (kind === "game" && match?.era) document.body.classList.add(`era-${match.era}`);
  tv.querySelectorAll(".battle").forEach((el) => el.remove());
  if (kind === "menu") {
    for (const id of ["padCrisis", "padActions", "padSlots", "padStand", "padWait", "padShare"]) {
      const el = document.getElementById(id);
      if (el) el.innerHTML = "";
    }
  }
}
function mapGrid() {
  const lines: string[] = [];
  for (let x = 0; x <= MAP_W; x += 60) lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${MAP_H}" />`);
  for (let y = 0; y <= MAP_H; y += 40) lines.push(`<line x1="0" y1="${y}" x2="${MAP_W}" y2="${y}" />`);
  return `<g class="grid" aria-hidden="true">${lines.join("")}</g>`;
}

function clearAttractTimers() {
  if (attractTimer) window.clearTimeout(attractTimer);
  if (attractLoop) window.clearTimeout(attractLoop);
  attractTimer = null;
  attractLoop = null;
}
function armAttract() {
  clearAttractTimers();
  if (draft.kind === "mp" || draft.joining) return;
  if (screen !== "country" && screen !== "title") return;
  attractTimer = window.setTimeout(() => { void startAttract(); }, 10000);
}
function bumpAttract() {
  if (!attract) armAttract();
}
async function startAttract() {
  if (draft.kind === "mp" || draft.joining) return;
  if (!attract && screen !== "country") return;
  const gen = ++attractGen;
  attract = true;
  document.body.classList.add("attract");
  try {
    if (!attractCards.length) attractCards = await api("/api/scenarios");
    if (gen !== attractGen) return;
    const data = await api("/api/rooms", {
      method: "POST",
      body: JSON.stringify({
        mode: "sp",
        era: draft.era || "modern",
        vsAi: true,
        power: draft.power || powersFor(draft.era || "modern")[0].id,
        difficulty: "high",
      }),
    });
    if (gen !== attractGen) return;
    session = { code: data.code, token: data.token, playerId: data.playerId };
    match = data.match;
    selected = [];
    recap = false;
    battleShown = "";
    newsHeard = "";
    pickedCountry = rivalNation()?.id || null;
    gameScreen();
    startLive();
    attractLoop = window.setTimeout(() => { void attractTurn(gen); }, 1200);
  } catch {
    if (gen === attractGen) stopAttract();
  }
}
async function attractTurn(gen: number) {
  if (!attract || gen !== attractGen || !session || !match) return;
  try {
    if (match.winner) {
      await startAttract();
      return;
    }
    if (screen === "news") {
      recap = false;
      const card = attractCards[attractIndex % Math.max(1, attractCards.length)];
      attractIndex += 1;
      if (card && !match.crisis) match = await api(`/api/rooms/${session.code}/force`, { method: "POST", body: JSON.stringify({ cardId: card }) });
      if (gen !== attractGen) return;
      gameScreen();
      attractLoop = window.setTimeout(() => { void attractTurn(gen); }, 1400);
      return;
    }
    match = await api(`/api/rooms/${session.code}/auto`, { method: "POST", body: "{}" });
    if (gen !== attractGen) return;
    recap = true;
    recapScreen();
    attractLoop = window.setTimeout(() => { void attractTurn(gen); }, match?.battle ? 2800 : 1800);
  } catch {
    if (gen === attractGen) stopAttract();
  }
}
function stopAttract() {
  attractGen += 1;
  const wasAttract = attract;
  attract = false;
  clearAttractTimers();
  document.body.classList.remove("attract");
  document.getElementById("attractBanner")?.remove();
  stopLive();
  saveSession(null);
  match = null;
  recap = false;
  selected = [];
  battleShown = "";
  newsHeard = "";
  if (wasAttract) countryScreen(false);
}
function paintAttractBanner() {
  document.getElementById("attractBanner")?.remove();
  if (!attract) return;
  const banner = document.createElement("div");
  banner.id = "attractBanner";
  banner.className = "attract-banner";
  banner.textContent = "PRESS ANY KEY OR TAP TO PLAY";
  document.body.appendChild(banner);
}

function titleScreen() {
  attractGen += 1;
  attract = false;
  clearAttractTimers();
  document.body.classList.remove("attract");
  document.getElementById("attractBanner")?.remove();
  stopLive();
  match = null;
  recap = false;
  sharkBannerUntil = 0;
  screen = "title";
  setStage("menu");
  app.innerHTML = `
    <div class="title-stage">
      <div class="logo-row">${warroomEmblem()}<div class="tag">TWO FRIENDS. ONE PLANET.</div></div>
      ${titleMap()}
      <p class="tagline">Three moves. Thirty seconds. Then the world answers.</p>
      <div class="modes">
        <!-- TOMORROW: restore 2-PLAYER MULTIPLAYER here. See src/frameworks/multiplayer/placeholder.ts -->
        <button class="mode" data-mode="sp"><b>SINGLE-PLAYER VS AI</b><span>Modern WWIII rules. Low / Med / High.</span></button>
        <button class="mode" data-mode="camp"><b>CAMPAIGN</b><span>Story starts with a loaded world.</span></button>
        <button class="mode" data-mode="ww2"><b>WORLD WAR 2</b><span>Compressed theaters. Fast turns.</span></button>
        <button class="mode" data-mode="revwar"><b>REVOLUTIONARY WAR</b><span>Patriots vs Crown, 1776.</span></button>
        <button class="mode" data-mode="open"><b>OPEN WORLD</b><span>Any crisis can find you.</span></button>
      </div>
      ${session ? `<button id="cont">Continue Game</button>` : ""}
      <button id="settings">Settings</button>
      ${flash ? `<p class="flash">${flash}</p>` : ""}
      ${debug ? `<div id="debug" class="debug-panel"><p>Read-only diagnostics. No match controls.</p></div>` : ""}
      ${rgnStamp()}
      <button type="button" id="ufoPad" class="ufo-pad" aria-label=" "></button>
    </div>`;
  flash = "";
  document.getElementById("brand")!.onclick = () => {
    debugTaps += 1;
    if (debugTaps >= 7) debug = true;
    titleScreen();
  };
  app.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => modeScreen((b as HTMLElement).dataset.mode!)));
  document.getElementById("cont")?.addEventListener("click", resumeMatch);
  document.getElementById("settings")?.addEventListener("click", settingsScreen);
  app.querySelector("[data-rgn-r]")?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    rgnArmed = true;
    sfx("ping");
  });
  document.getElementById("ufoPad")?.addEventListener("click", () => {
    if (!rgnArmed) return;
    rgnArmed = false;
    document.body.classList.add("ufo-glitch");
    sfx("card");
    window.setTimeout(() => {
      document.body.classList.remove("ufo-glitch");
      modeScreen("ufo");
    }, 720);
  });
  armAttract();
}

function settingsScreen() {
  screen = "title";
  setStage("menu");
  app.innerHTML = `
    <div class="top"><div class="brand">WARROOM</div><button class="ghost" id="back">Back</button></div>
    <div class="screen">
      <div class="card"><h2>Settings</h2><p class="muted">Windows 11 uses mouse on a 16:9 board. Phones can keep Dual-Screen.</p></div>
      <button data-layout="pc" class="${layout === "pc" ? "active" : ""}"><b>MOUSE / WINDOWS 16:9</b><span>Hover countries. Left-click to select. Click a move. Right-click undoes.</span></button>
      <button data-layout="dual" class="${layout === "dual" ? "active" : ""}"><b>DUAL-SCREEN MODE</b><span>Phone layout. Top 16:9 game. Bottom mini-map and controls.</span></button>
      <button data-layout="direct" class="${layout === "direct" ? "active" : ""}"><b>DIRECT-TOUCH MODE</b><span>Larger map. Tap countries with your finger.</span></button>
      <button id="mute" class="${isMuted() ? "active" : ""}"><b>${isMuted() ? "SOUND OFF" : "SOUND ON"}</b><span>Clicks, map flips, gold clinks, radar pings, launches, and news chimes.</span></button>
    </div>`;
  document.getElementById("back")!.onclick = titleScreen;
  app.querySelectorAll("[data-layout]").forEach((b) => b.addEventListener("click", () => {
    layout = (b as HTMLElement).dataset.layout as "dual" | "direct" | "pc";
    applyLayout();
    settingsScreen();
  }));
  document.getElementById("mute")!.onclick = () => {
    setMuted(!isMuted());
    if (!isMuted()) sfx("tap");
    settingsScreen();
  };
}

function modeScreen(kind: string) {
  draft.kind = kind;
  draft.joining = false;
  draft.era = kind === "ww2" ? "ww2" : kind === "revwar" ? "revwar" : kind === "open" ? "openworld" : kind === "ufo" ? "ufo1947" : "modern";
  screen = "mode";
  setStage("menu");
  if (kind === "mp") {
    app.innerHTML = `
      <div class="top"><div class="brand">WARROOM</div><button class="ghost" id="back">Back</button></div>
      <div class="screen">
        <div class="card"><h2>2-Player Multiplayer</h2><p class="muted">Create a room or join with a code. Share the link in Discord.</p></div>
        <div class="card"><label>Room code</label><input id="roomName" maxlength="8" placeholder="OPTIONAL CODE" autocomplete="off" /></div>
        <button class="primary" id="create">Create Room</button>
        <button id="join">Join Room</button>
        ${rgnStamp()}
      </div>`;
    document.getElementById("back")!.onclick = titleScreen;
    document.getElementById("create")!.onclick = () => {
      draft.joining = false;
      draft.room = ((document.getElementById("roomName") as HTMLInputElement).value || "").trim().toUpperCase();
      countryScreen(false);
    };
    document.getElementById("join")!.onclick = () => {
      draft.joining = true;
      draft.room = ((document.getElementById("roomName") as HTMLInputElement).value || "").trim().toUpperCase();
      if (!draft.room) { flash = "Enter a room code to join."; modeScreen("mp"); return; }
      countryScreen(true);
    };
    return;
  }
  app.innerHTML = `
    <div class="top"><div class="brand">WARROOM</div><button class="ghost" id="back">Back</button></div>
    <div class="screen">
      <div class="card"><h2>${kind === "sp" ? "Single-Player vs AI" : kind === "camp" ? "Campaign" : kind === "ww2" ? "World War 2" : kind === "revwar" ? "Revolutionary War" : kind === "ufo" ? "1947" : "Open World"}</h2></div>
      <div class="card"><h3>AI difficulty</h3><div class="diff">
        <button data-d="low">Low</button><button data-d="medium" class="active">Med</button><button data-d="high">High</button>
      </div></div>
      ${kind === "camp" ? `<div class="card"><h3>Scenario</h3><select id="camp">${campaigns.map((c) => `<option value="${c.id}">${c.title}</option>`).join("")}</select></div>` : ""}
      <button class="primary" id="next">Choose Country</button>
    </div>`;
  document.getElementById("back")!.onclick = titleScreen;
  app.querySelectorAll("[data-d]").forEach((b) => b.addEventListener("click", () => {
    draft.difficulty = (b as HTMLElement).dataset.d!;
    app.querySelectorAll("[data-d]").forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
  }));
  document.getElementById("next")!.onclick = () => {
    if (kind === "camp") draft.campaignId = (document.getElementById("camp") as HTMLSelectElement).value;
    countryScreen(false);
  };
}

function countryScreen(joining = false) {
  draft.joining = joining;
  screen = "country";
  setStage("menu");
  const list = powersFor(draft.era);
  app.innerHTML = `
    <div class="top"><div class="brand">WARROOM</div><button class="ghost" id="back">Back</button></div>
    <div class="screen">
      <div class="card"><h2>Choose your country</h2><p class="muted">Tap a flag, then press Play.</p></div>
      ${draft.kind === "mp" && !joining ? `<div class="card"><label>Room code</label><input id="roomName" maxlength="8" value="${draft.room || ""}" placeholder="OPTIONAL CODE" /></div>` : ""}
      <div class="countries ${draft.era === "openworld" ? "world" : ""}">
        ${list.map((p) => `<button class="country" data-p="${p.id}">${flagSvg(p.id, draft.era === "openworld" ? 40 : 72, draft.era === "openworld" ? 26 : 48)}<b>${p.name}</b>${draft.era === "openworld" ? "" : `<span>${p.strength}</span>`}</button>`).join("")}
      </div>
      ${flash ? `<p class="flash">${flash}</p>` : ""}
      <button class="primary" id="play">PLAY</button>
    </div>`;
  flash = "";
  let power = list.some((p) => p.id === draft.power) ? draft.power : list[0].id;
  draft.power = power;
  app.querySelectorAll("[data-p]").forEach((b) => b.classList.toggle("active", (b as HTMLElement).dataset.p === power));
  document.getElementById("back")!.onclick = () => (joining ? titleScreen() : modeScreen(draft.kind));
  app.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => {
    power = (b as HTMLElement).dataset.p!;
    draft.power = power;
    app.querySelectorAll("[data-p]").forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
    bumpAttract();
  }));
  if (!joining && draft.kind !== "mp") armAttract();
  document.getElementById("play")!.onclick = async () => {
    clearAttractTimers();
    attract = false;
    document.body.classList.remove("attract");
    try {
      if (joining) {
        const data = await api(`/api/rooms/${draft.room}/join`, { method: "POST", body: JSON.stringify({ power }) });
        saveSession({ code: data.code, token: data.token, playerId: data.playerId });
        match = data.match;
        history.replaceState({}, "", `?room=${data.code}`);
      } else {
        const roomName = (document.getElementById("roomName") as HTMLInputElement | null)?.value.trim().toUpperCase();
        const data = await api("/api/rooms", {
          method: "POST",
          body: JSON.stringify({
            mode: draft.kind === "mp" ? "mp" : draft.kind === "camp" ? "campaign" : "sp",
            era: draft.era,
            vsAi: draft.kind !== "mp",
            power,
            difficulty: draft.difficulty,
            campaignId: draft.campaignId || undefined,
            code: roomName || undefined,
          }),
        });
        saveSession({ code: data.code, token: data.token, playerId: data.playerId });
        match = data.match;
        if (draft.kind === "mp") history.replaceState({}, "", `?room=${data.code}`);
      }
      selected = [];
      recap = false;
      pickedCountry = null;
      gameScreen();
      startLive();
    } catch (err: any) {
      flash = err.message || "Could not start the match.";
      countryScreen(joining);
    }
  };
}

async function resumeMatch() {
  try {
    match = await api(`/api/rooms/${session!.code}`);
    draft.era = match.era;
    draft.kind = match.mode === "mp" ? "mp" : "sp";
    if (match.mode === "mp") history.replaceState({}, "", `?room=${session!.code}`);
    gameScreen();
    startLive();
  } catch {
    saveSession(null);
    flash = "That match is gone. Start a new one.";
    titleScreen();
  }
}

function youNation() {
  const power = session?.playerId === "p2" ? match.players[1].power : match.players[0].power;
  return match.nations.find((n: any) => n.id === power) || match.nations[0];
}
function rivalNation() {
  const me = youNation();
  return match.nations.find((n: any) => n.id !== me.id && match.players.some((p: any) => p.power === n.id));
}
function iHaveSubmitted() {
  if (!match || match.mode !== "mp") return false;
  const me = youNation();
  return Array.isArray(match.waitingOn) && !match.waitingOn.includes(me.id);
}
function waitCopy() {
  if (!match) return "";
  if (match.winner) return match.winner.text;
  if (boardNote) return boardNote;
  if (match.mode !== "mp") return "";
  if (match.rivalJoined === false) return "Waiting for your rival to join. Copy the Discord link.";
  if (iHaveSubmitted()) return "Orders sealed. Waiting for the other player.";
  return "";
}
function needsCrisis() {
  return !!(match?.crisis && !selected.some((o) => o.type === "choice"));
}

function gameScreen() {
  if (!match) return titleScreen();
  if (recap) return recapScreen();
  screen = "game";
  setStage("game");
  const me = youNation();
  const rival = rivalNation();
  const focus = match.nations.find((n: any) => n.id === pickedCountry) || me;
  const era = match.era || "modern";
  const land = landMarkup(era, me.id);
  const pins = countryPins(era);
  const stage = stageOf(focus);
  const crisisKey = match.crisis ? `${match.turn}:${match.crisis.id}` : "";
  crisisFlip = crisisKey && crisisKey !== crisisFlipKey ? "flipin" : "";
  crisisFlipKey = crisisKey;
  const relation = focus.id === me.id ? "This is your country." : `${focus.name} is ${stage.label.toLowerCase()} right now.`;
  const headline = (match.headlines && match.headlines[0]) || "THE BOARD IS LISTENING.";
  app.innerHTML = `
    <div class="gameboard">
    <div class="top">
      <div>
        <div class="brand">WARROOM</div>
        <div class="you">${flagSvg(me.id, 28, 18)} YOU ARE ${displayName(me.id)} · VS ${displayName(rival?.id || "")}</div>
      </div>
      <button class="ghost" id="leave">Leave</button>
    </div>
    <div class="ticker"><span>WORLD NEWS · ${headline} · TURN ${match.turn} · ${rival ? stageOf(rival).label + " WITH " + displayName(rival.id) : "WAITING"}</span></div>
    <div class="hud">
      <b>${match.winner ? "MATCH OVER" : iHaveSubmitted() ? "ORDERS SEALED — WAITING" : "YOUR TURN — PICK YOUR MOVES"}</b>
      <b>TURN ${match.turn}</b>
      <b>${selected.length}/3 ORDERS</b>
      <b>${match.shark ? "🦈 SHARK MODE" : match.worldMood || "BUSINESS AS USUAL"}</b>
      ${match.mode === "mp" ? `<b>ROOM ${match.code}</b>` : ""}
    </div>
    ${sharkBannerHtml()}
    ${standingHtml()}
    ${focusBannerHtml()}
    ${attackBarHtml()}
    ${allyPromptHtml()}
    <div class="legend">${STAGES.map((s) => `<span><i style="background:${s.color}"></i>${s.label}</span>`).join("")}</div>
    <div class="map-wrap" id="mapBox"><div class="radar" aria-hidden="true"></div><svg class="map" viewBox="0 0 ${MAP_W} ${MAP_H}"><rect width="${MAP_W}" height="${MAP_H}" fill="#083454"></rect>${mapGrid()}${land}${pins}</svg></div>
    <div class="deck">
    ${commandHtml(era, land, pins)}
    <div class="endrow"><button id="statsToggle">${showStats ? "HIDE NATION" : "NATION"} · ${focus.short || focus.name} · ${stage.label}</button></div>
    ${showStats ? `<div class="card focuscard" style="margin:0 12px">
      <h3>${flagSvg(focus.id, 36, 24)} ${focus.name}</h3>
      <p class="stage" style="color:${stage.color}">${stage.label}</p>
      <p class="icons">${conditionIcons(focus)}</p>
      <p class="muted">${armyLabel(focus)} active · ${relation}</p>
      ${barRow("LEGITIMACY", focus.legitimacy ?? 50, "gold")}
      ${barRow("INDUSTRY", focus.industry ?? 50, "green")}
      ${barRow("TREASURY", focus.treasury ?? 50, "gold")}
      <p class="muted">${focus.hidden?.length ? "Hidden: " + focus.hidden.join(", ") : "No hidden condition is confirmed. Audit if something feels off."}</p>
    </div>` : ""}
    ${counterHtml()}
    ${match.crisis ? `<div class="card crisiscard ${crisisFlip}" style="margin:8px 12px"><p class="muted">CRISIS CARD</p><h3>${match.crisis.title}</h3><p class="dilemma">${match.crisis.body}</p><div class="actions">${match.crisis.choices.map((c: any) => `<button class="action" data-choice="${c.id}"><b>${c.label}</b><span class="levers">${leverPills(c.hint)}</span></button>`).join("")}</div></div>` : ""}
    <div class="slots">${[0, 1, 2].map((i) => `<button class="slot ${selected[i] ? "filled" : ""}" data-undo="${i}">${selected[i] ? labelOf(selected[i]) + " · UNDO" : "Order " + (i + 1)}</button>`).join("")}</div>
    <div class="endrow">${match.winner ? `<button class="primary" id="rematch">PLAY AGAIN</button>` : `<button class="primary" id="end" ${iHaveSubmitted() ? "disabled" : ""}>${iHaveSubmitted() ? "WAITING" : "END TURN"}</button>`}</div>
    <p class="muted" id="wait" style="margin:0 12px 12px">${waitCopy()}</p>
    ${match.mode === "mp" ? `<div class="card share" style="margin:0 12px 12px"><h3>Discord invite</h3><p>Room code: <b>${match.code}</b></p><p class="muted" id="invite">${location.origin}/?room=${match.code}</p><button id="copy">Copy Discord link</button><button class="primary" id="copyTurn">COPY TURN LINK</button></div>` : ""}
    </div>
    </div>`;
  document.getElementById("leave")!.onclick = () => { saveSession(null); history.replaceState({}, "", "/"); titleScreen(); };
  document.getElementById("statsToggle")?.addEventListener("click", () => { showStats = !showStats; sfx("tap"); gameScreen(); });
  document.getElementById("end")?.addEventListener("click", endTurn);
  document.getElementById("rematch")?.addEventListener("click", rematch);
  document.getElementById("copy")?.addEventListener("click", () => copyInvite());
  document.getElementById("copyTurn")?.addEventListener("click", () => copyTurnLink());
  bindMapPicks(app);
  bindCommand(app);
  bindStrikeYard(app);
  renderPad();
  paintPops();
  rememberStages();
  app.querySelectorAll("[data-undo]").forEach((b) => b.addEventListener("click", () => undoOrder(Number((b as HTMLElement).dataset.undo))));
  app.querySelectorAll("[data-ord], [data-quick]").forEach((b) => b.addEventListener("click", () => addOrder((b as HTMLElement).dataset.ord || (b as HTMLElement).dataset.quick!)));
  app.querySelectorAll("[data-choice]").forEach((b) => b.addEventListener("click", () => {
    const choice = { type: "choice", choiceId: (b as HTMLElement).dataset.choice, cardId: match.crisis.id, label: (b as HTMLElement).querySelector("b")?.textContent || "Crisis choice" };
    selected = [choice, ...selected.filter((o) => o.type !== "choice")].slice(0, 3);
    boardNote = "";
    sfx("card");
    gameScreen();
  }));
  maybeBattle();
  paintAttractBanner();
}

function commandHtml(era: string, land: string, pins: string) {
  const moves = deckMoves();
  const sea = mapMood === "pressure" ? "#1a0608" : mapMood === "influence" ? "#1a1030" : "#0b3a5b";
  return `
    <div class="command ${mapMood === "pressure" ? "dark" : ""}">
      <div class="moods">
        <button data-mood="help" class="lightbtn ${mapMood !== "pressure" ? "active" : ""}">LIGHT MAP</button>
        <button data-mood="pressure" class="darkbtn ${mapMood === "pressure" ? "active" : ""}">DARK MAP</button>
      </div>
      <p class="muted">${mapMood === "pressure" ? "Dark Map: pressure, raids, and open clashes." : "Light Map: aid, intel, defend, and talks."} ${document.body.classList.contains("pcmouse") ? "Click a country, then click a move. Right-click undoes." : "Tap a country, tap a move. Tap an order to undo."}</p>
      <div class="mini-wrap ${mapMood === "pressure" ? "dark" : ""}"><svg class="map" viewBox="0 0 ${MAP_W} ${MAP_H}"><rect width="${MAP_W}" height="${MAP_H}" fill="${sea}"></rect>${land}${pins}</svg></div>
      <div class="pad-actions">${moveButtons(moves)}</div>
      <button type="button" class="more-moves" data-more>${showAllMoves ? "SMART 5" : "ALL MOVES"}</button>
    </div>`;
}
function bindMapPicks(root: ParentNode) {
  root.querySelectorAll("[data-n]").forEach((el) => {
    el.addEventListener("pointerenter", () => {
      sfx("hover");
      const id = (el as HTMLElement).dataset.n;
      if (!id || !match) return;
      const nation = match.nations.find((n: any) => n.id === id);
      const chip = document.querySelector("#focusChip [data-preview]");
      const name = document.querySelector("#focusChip b");
      const stage = document.querySelector("#focusChip em");
      if (nation && name && stage) {
        name.textContent = displayName(nation.id);
        stage.textContent = stageOf(nation).label;
      }
      if (chip && nation && !previewMove) chip.textContent = `Click to target ${displayName(nation.id)}. Then click a move.`;
    });
    el.addEventListener("click", () => {
      const id = (el as HTMLElement).dataset.n;
      if (id) { pickedCountry = id; pending = null; previewMove = null; sfx("lock"); gameScreen(); }
    });
  });
}
function bindCommand(root: ParentNode) {
  root.querySelectorAll("[data-more]").forEach((b) => b.addEventListener("click", () => {
    showAllMoves = !showAllMoves;
    gameScreen();
  }));
  root.querySelectorAll("[data-mood]").forEach((b) => b.addEventListener("click", () => {
    setMood(((b as HTMLElement).dataset.mood === "pressure" ? "pressure" : "help"));
    pending = null;
    gameScreen();
  }));
  root.querySelectorAll("[data-pick]").forEach((b) => {
    const showPreview = () => {
      previewMove = {
        type: (b as HTMLElement).dataset.pick!,
        label: (b as HTMLElement).dataset.label!,
        cost: (b as HTMLElement).dataset.cost || "",
      };
      document.querySelectorAll("[data-preview]").forEach((el) => {
        el.textContent = `${previewMove!.label}: ${previewMove!.cost}`;
      });
      sfx("hover");
    };
    b.addEventListener("pointerenter", showPreview);
    b.addEventListener("focus", showPreview);
    b.addEventListener("click", () => {
      const type = (b as HTMLElement).dataset.pick!;
      const label = (b as HTMLElement).dataset.label!;
      sfxForMove(type, mapMood === "pressure");
      queueOrder(type, label);
    });
  });
}
function bindStrikeYard(root: ParentNode) {
  root.querySelectorAll("[data-war]").forEach((b) => b.addEventListener("click", () => {
    setMood("pressure");
    const type = (b as HTMLElement).dataset.war!;
    const label = (b as HTMLElement).dataset.label || "DECLARE WAR & STRIKE";
    sfxForMove(type, true);
    queueOrder(type, label, pickedCountry || rivalNation()?.id);
  }));
  root.querySelectorAll("[data-build]").forEach((b) => b.addEventListener("click", () => {
    const me = youNation();
    if (!me) return;
    const type = (b as HTMLElement).dataset.build!;
    const label = (b as HTMLElement).dataset.label || type;
    sfxForMove(type, false);
    addOrder(type, label, me.id);
  }));
  root.querySelector("[data-yeah]")?.addEventListener("click", () => {
    if (!allyPrompt) return;
    const { type, label, target } = allyPrompt;
    addOrder(type, label, target);
  });
  root.querySelector("[data-nope]")?.addEventListener("click", () => {
    allyPrompt = null;
    sfx("undo");
    gameScreen();
  });
}
function renderPad() {
  const wrap = document.getElementById("miniWrap");
  const actions = document.getElementById("padActions");
  const help = document.getElementById("mapHelp");
  const pressure = document.getElementById("mapPressure");
  if (!wrap || !actions || !match || screen !== "game") {
    if (wrap) wrap.innerHTML = "";
    if (actions) actions.innerHTML = "";
    return;
  }
  const era = match.era || "modern";
  const land = landMarkup(era, youNation().id);
  const pins = countryPins(era);
  wrap.classList.toggle("dark", mapMood === "pressure");
  wrap.innerHTML = `<svg class="map" viewBox="0 0 ${MAP_W} ${MAP_H}"><rect width="${MAP_W}" height="${MAP_H}" fill="${mapMood === "help" ? "#0b3a5b" : "#1a0608"}"></rect>${mapGrid()}${land}${pins}</svg>`;
  const padStand = document.getElementById("padStand");
  if (padStand) padStand.innerHTML = `${standingHtml()}${focusBannerHtml()}`;
  const moves = deckMoves();
  const focus = match.nations.find((n: any) => n.id === pickedCountry);
  const war = focus && focus.id !== youNation().id
    ? `<button type="button" class="warstrike" data-war="strike" data-label="DECLARE WAR & STRIKE">DECLARE WAR & STRIKE</button>`
    : "";
  actions.innerHTML = `${war}${buildYardHtml()}${moveButtons(moves)}`;
  let more = document.getElementById("padMore");
  if (!more) {
    more = document.createElement("button");
    more.id = "padMore";
    more.type = "button";
    more.className = "more-moves";
    actions.after(more);
  }
  more.textContent = showAllMoves ? "SMART 5" : "ALL MOVES";
  more.onclick = () => { showAllMoves = !showAllMoves; gameScreen(); };
  const crisisBox = document.getElementById("padCrisis");
  if (crisisBox) {
    crisisBox.innerHTML = match.crisis
      ? `<div class="card crisiscard ${crisisFlip}"><p class="muted">CRISIS CARD</p><h3>${match.crisis.title}</h3><p class="dilemma">${match.crisis.body}</p><div class="actions">${match.crisis.choices.map((c: any) => `<button class="action" data-choice="${c.id}"><b>${c.label}</b><span class="levers">${leverPills(c.hint)}</span></button>`).join("")}</div></div>`
      : "";
    crisisBox.querySelectorAll("[data-choice]").forEach((b) => b.addEventListener("click", () => {
      const choice = { type: "choice", choiceId: (b as HTMLElement).dataset.choice, cardId: match.crisis.id, label: (b as HTMLElement).querySelector("b")?.textContent || "Crisis choice" };
      selected = [choice, ...selected.filter((o) => o.type !== "choice")].slice(0, 3);
      boardNote = "";
      sfx("card");
      gameScreen();
    }));
  }
  const slots = document.getElementById("padSlots");
  if (slots) {
    slots.innerHTML = [0, 1, 2].map((i) => `<button class="slot ${selected[i] ? "filled" : ""}" data-undo="${i}">${selected[i] ? labelOf(selected[i]) + " · UNDO" : "Order " + (i + 1)}</button>`).join("");
    slots.querySelectorAll("[data-undo]").forEach((b) => b.addEventListener("click", () => undoOrder(Number((b as HTMLElement).dataset.undo))));
  }
  const padWait = document.getElementById("padWait");
  if (padWait) padWait.textContent = waitCopy();
  const padShare = document.getElementById("padShare");
  if (padShare) {
    padShare.innerHTML = match.mode === "mp"
      ? `<b>ROOM ${match.code}</b><button type="button" id="padCopy">COPY LINK</button><button type="button" id="padCopyTurn">COPY TURN</button>`
      : "";
    document.getElementById("padCopy")?.addEventListener("click", () => copyInvite());
    document.getElementById("padCopyTurn")?.addEventListener("click", () => copyTurnLink());
  }
  const keyEnd = document.getElementById("keyEnd") as HTMLButtonElement | null;
  if (keyEnd) {
    keyEnd.disabled = iHaveSubmitted();
    keyEnd.textContent = iHaveSubmitted() ? "WAITING" : "END TURN";
  }
  help?.classList.toggle("active", mapMood !== "pressure");
  pressure?.classList.toggle("active", mapMood === "pressure");
  bindMapPicks(wrap);
  bindCommand(document.getElementById("pad")!);
  bindStrikeYard(document.getElementById("pad")!);
}
function isAllyOf(id: string) {
  const me = youNation();
  const them = match?.nations.find((n: any) => n.id === id);
  if (!me || !them || me.id === them.id) return false;
  return !!(me.allies?.includes(them.id) || them.allies?.includes(me.id));
}
const KINETIC = new Set(["strike", "air", "blockade", "amphibious", "drones", "missile", "navy", "airstrike"]);
function queueOrder(type: string, label?: string, targetOverride?: string) {
  const me = youNation();
  const target = targetOverride || pickedCountry || rivalNation()?.id;
  if (KINETIC.has(type) && target && me && target !== me.id && isAllyOf(target)) {
    allyPrompt = { type, label: label || type, target };
    gameScreen();
    return;
  }
  addOrder(type, label, target);
}
function addOrder(type: string, label?: string, targetOverride?: string) {
  if (iHaveSubmitted()) return;
  allyPrompt = null;
  const target = targetOverride || pickedCountry || rivalNation()?.id;
  if (selected.length >= 3) {
    boardNote = "Three orders max this turn. Undo one, then queue the new move.";
    gameScreen();
    return;
  }
  boardNote = "";
  selected.push({ type, target, label });
  pending = null;
  previewMove = null;
  if (target) popPreview(type, target);
  gameScreen();
  if (target && youNation()) drawArc(youNation().id, target);
  if (mapMood === "pressure" || KINETIC.has(type)) shake(true);
}
function undoOrder(index: number) {
  if (iHaveSubmitted() || !selected[index]) return;
  selected.splice(index, 1);
  sfx("undo");
  gameScreen();
}
function labelOf(order: any) {
  if (order.label) return order.label;
  if (order.type === "choice") return match.crisis?.choices.find((c: any) => c.id === order.choiceId)?.label || "Crisis choice";
  return [...HELP_MOVES, ...INFLUENCE_MOVES, ...PRESSURE_MOVES, ...WW2_LIGHT, ...WW2_DARK, ...REV_LIGHT, ...REV_DARK, ...ACTIONS].find((a: any) => a.type === order.type)?.label || order.type;
}
function turnShareText() {
  return `WarRoom turn ready. Room ${match.code}\n${location.origin}/?room=${match.code}\nYour move.`;
}
async function copyInvite() {
  await navigator.clipboard.writeText(`${location.origin}/?room=${match.code}`);
  sfx("confirm");
}
async function copyTurnLink() {
  await navigator.clipboard.writeText(turnShareText());
  sfx("confirm");
}

async function rematch() {
  if (!session) return;
  match = await api(`/api/rooms/${session.code}/reset`, { method: "POST", body: "{}" });
  selected = [];
  recap = false;
  battleShown = "";
  newsHeard = "";
  pending = null;
  gameScreen();
}

async function showTurnResult() {
  const key = `${match.turn}-${(match.headlines || [])[0] || ""}`;
  if (consequencePlayed !== key) {
    consequencePlayed = key;
    recap = false;
    gameScreen();
    document.body.classList.add("resolving");
    const me = youNation();
    const rival = rivalNation();
    if (me && rival) drawArc(me.id, rival.id);
    if (match.battle) { shake(true); maybeBattle(); }
    else shake(false);
    await new Promise((r) => window.setTimeout(r, 900));
    document.body.classList.remove("resolving");
  }
  recap = true;
  recapScreen();
}
function counterHtml() {
  if (!match?.lastOrders) return "";
  const rival = rivalNation();
  const theirs = match.lastOrders.find((s: any) => s.power === rival?.id);
  const hurt = (theirs?.labels || []).join(" ");
  if (!/STRIKE|OFFENSIVE|SANCTION|BLOCKADE|FREEZE|EMBARGO|AIR|BLACKOUT/i.test(hurt)) return "";
  return `<div class="counter"><b>THEY HIT YOU — TAP A COUNTER</b>
    <button data-pick="negotiate" data-label="NEGOTIATE ACCESS" data-cost="Talk first. Tension can fall if they take the off-ramp.">NEGOTIATE ACCESS</button>
    <button data-pick="invest" data-label="BUILD ALTERNATIVES" data-cost="Spend now. Industry later. Break the choke.">BUILD ALTERNATIVES</button>
    <button data-pick="sanction" data-label="COUNTERPRESSURE" data-cost="Hit back economically. Trade cools, tension rises.">COUNTERPRESSURE</button>
  </div>`;
}
function sharkBannerHtml() {
  if (!match) return "";
  if (match.sharkJustOn && sharkBannerUntil < Date.now()) {
    sharkBannerUntil = Date.now() + 2800;
    sfx("boom");
  }
  if (!match.sharkJustOn && Date.now() >= sharkBannerUntil) return "";
  return `<div class="shark-alert" role="status">🦈 JUMPING THE SHARK MODE ACTIVATED</div>`;
}
function recapScreen() {
  screen = "news";
  setStage("game");
  const headlines = (match.headlines && match.headlines.length ? match.headlines : ["THE BOARD MOVES"]).slice(0, 3);
  const me = youNation();
  const rival = rivalNation();
  const mine = match.lastOrders?.find((s: any) => s.power === me.id);
  const theirs = match.lastOrders?.find((s: any) => s.power === rival?.id);
  const lines = (match.log || []).slice(-4);
  const pills = lines.flatMap((e: any) => (e.deltas || []).slice(0, 1).map((d: any) => {
    const diff = Math.round(d.to - d.from);
    return `<span class="pill ${diff >= 0 ? "up" : "down"}">${d.field.toUpperCase()} ${diff >= 0 ? "+" : ""}${diff}</span>`;
  }));
  const detail = openHeadline == null ? "" : `
    <div class="detail">
      <p><b>WHAT HAPPENED</b><br>${lines[openHeadline]?.body || headlines[openHeadline]}</p>
      <p><b>WHAT CHANGED</b><br>${lines[openHeadline]?.title || "The board shifted."}</p>
      <p><b>NEXT</b><br>Tap NEXT TURN and hit back.</p>
    </div>`;
  app.innerHTML = `
    <div class="newsflash">
    ${sharkBannerHtml()}
    <div class="top"><div class="brand">WARROOM</div><div class="you">${flagSvg(youNation().id, 28, 18)} YOU ARE ${displayName(youNation().id)}</div></div>
    <div class="screen">
      <div class="card">
        <p class="muted">BREAKING NEWS</p>
        <p class="recap-line"><b>YOUR ORDERS</b> ${(mine?.labels || ["No public orders"]).join(" · ")}</p>
        <p class="recap-line"><b>RIVAL MOVES</b> ${(theirs?.labels || ["Sealed until the turn closed"]).join(" · ")}</p>
        <p class="newshead">${headlines[0]}</p>
        ${headlines.map((h: string, i: number) => `<button class="headline" data-h="${i}">${h}</button>`).join("")}
        ${detail}
        <div class="pills">${pills.join("")}</div>
        ${match.mode === "mp" ? `<button class="primary" id="copyTurn" style="margin-top:14px">COPY TURN LINK</button>` : ""}
        <button class="primary slam" id="nextTurn" style="margin-top:14px">NEXT TURN</button>
      </div>
      ${match.winner ? `<div class="card"><h3>Match over</h3><p>${match.winner.text}</p><button class="primary" id="rematch">PLAY AGAIN</button></div>` : ""}
    </div>
    </div>`;
  const newsKey = `${match.turn}-${headlines[0]}`;
  if (newsHeard !== newsKey) { newsHeard = newsKey; sfx("news"); }
  app.querySelectorAll("[data-h]").forEach((b) => b.addEventListener("click", () => {
    openHeadline = Number((b as HTMLElement).dataset.h);
    recapScreen();
  }));
  document.getElementById("copyTurn")?.addEventListener("click", () => copyTurnLink());
  document.getElementById("nextTurn")!.onclick = () => { recap = false; openHeadline = null; gameScreen(); };
  paintAttractBanner();
  document.getElementById("rematch")?.addEventListener("click", rematch);
  maybeBattle();
}

async function endTurn() {
  if (!session || match?.winner) return;
  if (!attract && screen !== "game") return;
  if (iHaveSubmitted()) return;
  if (needsCrisis()) {
    boardNote = "Pick a crisis choice first.";
    gameScreen();
    return;
  }
  if (!selected.length) {
    boardNote = "Queue at least one move. Empty turns are not a secret peace.";
    gameScreen();
    return;
  }
  boardNote = "";
  const orders = selected;
  const selectedPressure = orders.some((o) => PRESSURE_MOVES.some((m) => m.type === o.type));
  try {
    const prevTurn = match.turn;
    match = await api(`/api/rooms/${session.code}/orders`, { method: "POST", body: JSON.stringify({ orders }) });
    selected = [];
    recap = match.mode !== "mp" || match.turn !== prevTurn;
    sfx("end");
    if (selectedPressure) { sfx("launch"); shake(true); }
    if (recap) await showTurnResult();
    else gameScreen();
  } catch (err: any) { alert(err.message); }
}

function maybeBattle() {
  if (!match?.battle) return;
  const key = `${match.turn}-${match.battle.callout}`;
  if (battleShown === key) return;
  battleShown = key;
  const overlay = document.createElement("div");
  overlay.className = "battle";
  const me = youNation();
  const foe = rivalNation() || match.nations.find((n: any) => n.id !== me.id);
  const atk = match.nations.find((n: any) => n.id === match.battle.attacker) || me;
  const def = match.nations.find((n: any) => n.id === match.battle.defender) || foe;
  const atkLoss = Math.max(0, Math.round((match.battle.attackerHp || 0) - (match.battle.attackerEnd || 0)));
  const defLoss = Math.max(0, Math.round((match.battle.defenderHp || 0) - (match.battle.defenderEnd || 0)));
  overlay.innerHTML = `<div class="battle-split">
    <div class="battle-side">${flagSvg(atk.id, 72, 48)}<h3>${displayName(atk.id)}</h3><p class="dmg">-${atkLoss}</p><p class="muted">${armyLabel(atk)}</p></div>
    <div class="battle-mid">${clashArt(match.battle.kind)}<div class="boom">CLASH</div><h3>${match.battle.callout}</h3><p>${match.battle.skin || ""}</p><p class="dmg">${match.battle.verdict}</p><button id="closeBattle">Back to the map</button></div>
    <div class="battle-side">${flagSvg(def?.id || "", 72, 48)}<h3>${displayName(def?.id || "")}</h3><p class="dmg">-${defLoss}</p><p class="muted">${armyLabel(def)}</p></div>
  </div>`;
  tv.appendChild(overlay);
  sfx("launch");
  shake(true);
  setTimeout(() => sfx("boom"), 180);
  overlay.querySelector("#closeBattle")!.addEventListener("click", () => overlay.remove());
  window.setTimeout(() => overlay.remove(), 2800);
}

async function refresh() {
  if (!session || !match) return;
  try {
    const next = await api(`/api/rooms/${session.code}`);
    if (next.turn !== match.turn) { match = next; recap = true; await showTurnResult(); return; }
    const changed =
      JSON.stringify(next.waitingOn || []) !== JSON.stringify(match.waitingOn || []) ||
      JSON.stringify(next.players || []) !== JSON.stringify(match.players || []) ||
      next.rivalJoined !== match.rivalJoined ||
      next.crisis?.id !== match.crisis?.id ||
      !!next.winner !== !!match.winner;
    match = next;
    if (screen === "game" && changed) gameScreen();
  } catch { /* gone */ }
}
function startLive() {
  stopLive();
  if (!session) return;
  try { es = new EventSource(`/api/rooms/${session.code}/stream`); es.onmessage = () => refresh(); } catch { /* poll */ }
  pollTimer = window.setInterval(refresh, 2000);
}
function stopLive() {
  if (pollTimer) window.clearInterval(pollTimer);
  pollTimer = null; es?.close(); es = null;
}

function placeCursor() {
  cursor.style.left = `${cursorX}px`;
  cursor.style.top = `${cursorY}px`;
}
function clickAtCursor(detail = false) {
  const rect = tv.getBoundingClientRect();
  const el = document.elementFromPoint(rect.left + cursorX, rect.top + cursorY) as HTMLElement | null;
  if (!el) return;
  el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }));
  if (detail) el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true, view: window }));
}
function goBack() {
  if (screen === "news") { recap = false; gameScreen(); return; }
  if (screen === "game") { saveSession(null); history.replaceState({}, "", "/"); titleScreen(); return; }
  if (screen === "country") { draft.joining ? titleScreen() : modeScreen(draft.kind); return; }
  if (screen === "mode") titleScreen();
}

function bindPad() {
  document.getElementById("mapHelp")!.onclick = () => { setMood("help"); pending = null; if (screen === "game") gameScreen(); };
  document.getElementById("mapPressure")!.onclick = () => { setMood("pressure"); pending = null; if (screen === "game") gameScreen(); };
  document.getElementById("keyEnd")!.onclick = () => { if (screen === "game") endTurn(); else if (screen === "news") { recap = false; gameScreen(); } };
}

async function boot() {
  // TOMORROW: Xbox controller support via Gamepad API. See src/frameworks/controller/placeholder.ts
  applyLayout();
  document.addEventListener("pointerdown", unlockAudio, { once: true });
  document.addEventListener("pointerover", (e) => {
    const t = (e.target as HTMLElement | null)?.closest("button");
    if (t) sfx("hover");
  });
  document.addEventListener("pointerdown", (e) => {
    const t = (e.target as HTMLElement | null)?.closest("button");
    if (t) sfx("tap");
    if (attract) stopAttract();
    else bumpAttract();
  });
  window.addEventListener("keydown", (e) => {
    if (attract) stopAttract();
    else bumpAttract();
    if (e.key === "Escape") {
      if (allyPrompt) { allyPrompt = null; gameScreen(); return; }
      if (screen === "game" && pickedCountry) { pickedCountry = null; gameScreen(); return; }
      goBack();
      return;
    }
    if ((e.key === "Enter" || e.key === " ") && screen === "game" && !e.repeat) {
      e.preventDefault();
      void endTurn();
    }
  });
  bindPad();
  window.addEventListener("contextmenu", (e) => {
    if (!document.body.classList.contains("pcmouse") || screen !== "game") return;
    e.preventDefault();
    if (selected.length) undoOrder(selected.length - 1);
  });
  window.addEventListener("resize", () => applyLayout());
  try { campaigns = await api("/api/campaigns"); } catch { campaigns = []; }
  if (session) {
    await resumeMatch();
    return;
  }
  titleScreen();
}
boot();
