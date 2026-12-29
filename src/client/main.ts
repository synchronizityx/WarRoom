import { anthem, isMuted, mailChime, pauseForBackground, resumeFromBackground, scorePickNow, setMuted, setScoreContext, setScorePick, sfx, sfxForMove, titleSting, ufoChirp, unlockAudio, voiceBlip, type ScoreTrack } from "./audio.ts";
import { flagSvg as rawFlag, hasRealFlag, isoToNation, landFill } from "./flags.ts";
import { leaderName, leaderSvg } from "./leaders.ts";
import { contagionBannerMarkup } from "./contagionBanner.ts";
import { pictoSvg, pictoWord, selfBadge, targetBadge } from "./pictos.ts";
import { LAND, MAP_H, MAP_W } from "./land.ts";
import { titleGlobeSvg } from "./globe.ts";
import { crisisIsMapLetter, revwarMapSvg } from "./revwarMap.ts";
import { revwarMapStage } from "../engine/matchLength.ts";
import { ISO_CATALOG } from "../engine/isoCatalog.ts";
import { MODERN_PLAYABLE } from "../engine/roster.ts";
import { battleKindFor, clashBoostFromTaps, forecastBattle, isBattleOrder } from "../engine/wars.ts";
import { clashMeters, clashOrders, applyClashOrder } from "../engine/tacticalClash.ts";
import { stationPopover } from "../engine/antarctic.ts";
import { nuclearCapable } from "../engine/nuclear.ts";
import { startGamepadLoop } from "./gamepad.ts";
import { DM_MODES } from "../engine/dmArchitect.ts";
import { chatterLine, chipsFor, victoryTracks } from "../engine/units.ts";
import { migrateMatch } from "../engine/resolve.ts";
import type { CommitSize } from "../engine/wars.ts";
import { localApi } from "./localApi.ts";
import { defaultSeatName, hardwareHash, healDeviceId, signalHash } from "./identity.ts";
import { adoptIdentifyName } from "../shared/identity.ts";
import { beacon, readMirroredLocker, readPendingOrder, writeLocalLocker, writePendingOrder, writeSlot } from "./locker.ts";
import { inProgressSolo, mergeLockers, slotForMode, type SaveLocker } from "../shared/saves.ts";
import { newId } from "../shared/hash.ts";
import { createLivePoller } from "./livePoll.ts";
import { bootDebugPrefs, debugMatchFlags, finishedDebugLine, mountDebugChrome } from "./debugMenu.ts";

const OFFLINE_ONLY = import.meta.env.VITE_OFFLINE_ONLY === "1";
const NEW_BUILD = import.meta.env.VITE_NEW_BUILD === "1";
const BUILD_SHA = String(import.meta.env.VITE_BUILD_SHA || "").replace(/[^0-9a-f]/gi, "").slice(0, 7);

type Power = { id: string; name: string; strength: string };

const MODERN: Power[] = MODERN_PLAYABLE;

function eraNow() {
  return match?.era || draft.era || "modern";
}
function flagSvg(id: string, w = 72, h = 48) {
  return rawFlag(id, w, h, eraNow());
}
function faceSvg(id: string, size = 36) {
  return leaderSvg(id, eraNow(), size);
}
function crisisTitleHtml(card: { title?: string; badge?: string }) {
  const badge = card?.badge ? ` <span class="deck-badge">${card.badge}</span>` : "";
  return `<h3>${card.title || ""}${badge}</h3>`;
}
function nationMarks(id: string, flagW = 56, flagH = 36, face = 36) {
  return `<span class="voiceface" data-voice="${id}" role="button" tabindex="0" aria-label="${leaderName(id, eraNow())}">${faceSvg(id, Math.max(face, 28))}</span>${flagSvg(id, flagW, flagH)}`;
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

interface Session { code: string; token: string; playerId: string; mode?: string }

const app = document.getElementById("app")!;
const tv = document.getElementById("tv")!;
const cursor = document.getElementById("cursor")!;
let session: Session | null = loadSession();
let match: any = null;
let selected: any[] = [];
let campaigns: any[] = [];
let debug = false;
let debugTaps = 0;
let es: EventSource | null = null;
let liveSock: WebSocket | null = null;
let liveRetry = 0;
let liveRetryTimer: number | null = null;
let liveOpened = false;
const livePoller = createLivePoller({
  refresh: () => refresh(),
  hidden: () => document.hidden,
  winner: () => !!match?.winner,
  sessionLive: () => !!session && !!match,
  socketOpen: () => !!liveSock && liveSock.readyState === 1,
  eventSourceOpen: () => !!es && es.readyState === 1,
  setTimeout: (fn, ms) => window.setTimeout(fn, ms),
  clearTimeout: (id) => window.clearTimeout(id),
  onIdle: () => pauseLiveForIdle(),
});
let stationPop: { title: string; body: string; request: string; close: string } | null = null;
let nukePrompt: { target: string; label: string } | null = null;
let showContagion = true;
let battleShown = "";
let recap = false;
let pickedCountry: string | null = null;
let openHeadline: number | null = null;
let screen: "title" | "mode" | "country" | "game" | "news" = "title";
let draft = { kind: "sp", era: "modern", difficulty: "medium", campaignId: "", room: "", joining: false, power: "usa", dmMode: "observer" };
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
let marketNote = "";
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
let battleForecast: { type: string; label: string; target: string } | null = null;
let battleWait: Promise<void> | null = null;
let rgnArmed = false;
let extras: { type: string; choiceId?: string; target?: string; label?: string }[] = [];
let verb: "attack" | "build" | "deal" | "covert" | null = null;
let hoverCountry: string | null = null;
let aiTurn = false;
let spectating = false;
let spectateSkip = false;
let confirmFlashUntil = 0;
let dockTab: "actions" | "market" | "intel" | null = "actions";
let intelTab: "dossiers" | "crisis" = "dossiers";
let dossiersOpen = false;
let deskTab: "market" | "intel" | null = null;
let openDossier: string | null = null;
let wildRevealDismissed = "";
let pendingWildVote: { vote: "yes" | "no"; clientActionId: string } | null = null;
let wildRetrying = false;
let mapView = { x: 0, y: 0, w: MAP_W, h: MAP_H };
let pulseNation: { id: string; tone: "good" | "trade" | "diplo" | "build" | "strike" } | null = null;
let mapPan: { x: number; y: number; vx: number; vy: number; moved: boolean } | null = null;
let suppressMapClick = false;
let zoomAnim = 0;
let pinchDist = 0;
let lastMapTap = 0;
let lastMapTapX = 0;
let lastMapTapY = 0;
let commitBusy = false;
let lastCommitAt = 0;
let lastCommitKey = "";
let wildRevealAt = 0;
let submittedPips = 3;
let snapTimer: number | null = null;
let notesOpen = false;
let notesSeenAt = 0;
let notesToast = "";
let seenRivalMoves = "";
let liveSpectateKey = "";
let endingTurn = false;
let onlineArmed = localStorage.getItem("warroom-online") === "1";
let deviceId = "";
let profileId = localStorage.getItem("warroom-profile") || "";
let hwHash = "";
let sigHash = "";
let contagionFlash = "";
let ownVisitorHandle = "";
let identifyConfidence: "high" | "medium" | "low" = "low";
let identifyMatches: { profileId: string; screenName: string; seats?: { code: string; token: string; playerId: string }[] }[] = [];
let syncLabel = "";
let liveQueued: any = null;
let resolvingTurn = false;
let retryTimer: number | null = null;
let lockerCache: SaveLocker = { slots: {} };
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
  if (window.innerWidth < 960 || window.innerHeight > window.innerWidth) return false;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const win = /Windows/i.test(navigator.userAgent);
  return fine && (win || window.innerWidth >= 960);
}
function isPhonePortrait() {
  return window.innerWidth < 960 && window.innerHeight >= window.innerWidth;
}
function applyLayout() {
  if (wantsPcMouse() && layout !== "direct") layout = "pc";
  else if (!wantsPcMouse() && layout === "pc") layout = "dual";
  document.body.classList.toggle("direct", layout === "direct" || wantsPcMouse());
  document.body.classList.toggle("pcmouse", wantsPcMouse());
  document.body.classList.toggle("phone", isPhonePortrait());
  localStorage.setItem("warroom-layout", layout);
}

const MP_BASE = String(import.meta.env.VITE_MP_URL || "").replace(/\/$/, "");
function roomPath(path: string) {
  if (MP_BASE && path.startsWith("/api/rooms")) return MP_BASE + path;
  return path;
}
function readTermLimitsNext() {
  try {
    const n = Number(localStorage.getItem("warroom-term-limits") || "1");
    return Number.isFinite(n) ? Math.max(1, Math.min(9, n)) : 1;
  } catch {
    return 1;
  }
}
function persistTermLimitsNext(value?: number) {
  if (!Number.isFinite(value)) return;
  try { localStorage.setItem("warroom-term-limits", String(Math.max(1, Math.min(9, Number(value))))); } catch { /* private */ }
}
function trackForceFromUrl() {
  try { return new URLSearchParams(location.search).get("track"); } catch { return null; }
}
function loadSession(): Session | null {
  try { return JSON.parse(sessionStorage.getItem("warroom") || localStorage.getItem("warroom") || "null"); } catch { return null; }
}
function saveSession(s: Session | null) {
  session = s;
  if (s) {
    sessionStorage.setItem("warroom", JSON.stringify(s));
    localStorage.setItem("warroom", JSON.stringify(s));
    if (s.mode === "mp") localStorage.setItem("warroom-last", JSON.stringify(s));
  } else {
    sessionStorage.removeItem("warroom");
    localStorage.removeItem("warroom");
  }
}
function lastRoom(): Session | null {
  try { return JSON.parse(localStorage.getItem("warroom-last") || "null"); } catch { return null; }
}
function appHref(query = "") {
  const url = new URL(location.href);
  url.search = query;
  url.hash = "";
  return url.pathname + url.search;
}
function keepRoomQuery(code: string) {
  if (location.protocol === "file:") return;
  history.replaceState({}, "", appHref(`?room=${encodeURIComponent(code)}`));
}
function clearRoomQuery() {
  if (location.protocol === "file:") return;
  history.replaceState({}, "", appHref());
}
function roomInviteUrl(code: string) {
  const url = new URL(location.href);
  url.search = `?room=${encodeURIComponent(code)}`;
  url.hash = "";
  return url.toString();
}
function screenName() {
  return (localStorage.getItem("warroom-screen") || "").trim().slice(0, 18);
}
function shownName(playerId?: string | null) {
  return screenName() || defaultSeatName(playerId);
}
function saveScreenName(name: string) {
  const clean = name.trim().slice(0, 18);
  if (clean) localStorage.setItem("warroom-screen", clean);
  void persistSettings();
  return clean;
}
function parseRoomCode(raw: string) {
  const text = (raw || "").trim();
  const fromLink = text.toUpperCase().match(/[?&]ROOM=([A-Z0-9]{4,12})/);
  if (fromLink) return fromLink[1];
  return text.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
}
function nameChipHtml() {
  const name = shownName(session?.playerId);
  return `<div class="namechip"><input id="screenName" maxlength="18" value="${name}" autocomplete="nickname" aria-label="Screen name" /><button type="button" class="ghost pencil" id="editName" aria-label="Edit screen name">✎</button><span id="screenLabel" class="hidden">${name}</span></div>`;
}
function bindNameChip() {
  const nameBox = document.getElementById("screenName") as HTMLInputElement | null;
  const save = () => {
    if (!nameBox) return;
    const next = saveScreenName(nameBox.value);
    if (next && profileId && deviceId) {
      void api("/api/bind", { method: "POST", body: JSON.stringify({ profileId, screenName: next, deviceId, hardwareHash: hwHash, signalHash: sigHash }) }).catch(() => { /* rename stays local if bind fails */ });
    }
  };
  nameBox?.addEventListener("change", save);
  nameBox?.addEventListener("blur", save);
  document.getElementById("editName")?.addEventListener("click", () => {
    nameBox?.classList.remove("hidden");
    document.getElementById("screenLabel")?.classList.add("hidden");
    document.getElementById("editName")?.classList.add("hidden");
    nameBox?.focus();
    nameBox?.select();
  });
  return nameBox;
}
function liveSocketUrl(path: string) {
  const abs = roomPath(path);
  if (/^https?:/i.test(abs)) return abs.replace(/^http/i, "ws");
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${location.host}${abs}`;
}
class ApiError extends Error {
  status: number;
  data: any;
  constructor(status: number, message: string, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}
async function pushDebugSwitches(prefs: ReturnType<typeof debugMatchFlags>["debugPrefs"]) {
  if (!session || !match) return;
  try {
    const data = await api(`/api/rooms/${session.code}/debug`, { method: "POST", body: JSON.stringify({ debugPrefs: prefs }) });
    match = data.match || data;
    if (screen === "game") gameScreen();
  } catch {
    /* keep the panel usable even if the live apply fails */
  }
}

async function api(path: string, opts: RequestInit = {}) {
  if (OFFLINE_ONLY) {
    try { return await localApi(path, opts, session?.token); }
    catch (err: any) { throw new ApiError(err.status || 400, err.message || "Request failed"); }
  }
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (session?.token) headers["x-warroom-token"] = session.token;
  if (profileId) headers["x-warroom-profile"] = profileId;
  if (deviceId) headers["x-warroom-device"] = deviceId;
  const res = await fetch(roomPath(path), { ...opts, headers, keepalive: true });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || res.statusText, data);
  return data;
}
function paintSync(label: string) {
  syncLabel = label;
  let el = document.getElementById("syncPill");
  if (!label) { el?.remove(); return; }
  if (!el) {
    el = document.createElement("div");
    el.id = "syncPill";
    el.className = "sync-pill";
  }
  if (!el.parentElement) document.body.appendChild(el);
  el.textContent = label;
}
async function persistSettings() {
  const payload = { screenName: screenName(), layout, muted: isMuted() };
  await writeSlot("settings", payload);
  void syncCloudSaves();
}
async function persistSolo() {
  if (!session || !match || match.mode === "mp") return;
  persistTermLimitsNext(match.termLimitsNext);
  const slot = slotForMode(draft.kind, match.era);
  await writeSlot(slot, { session, match, draft, savedAt: Date.now() });
  lockerCache = await readMirroredLocker();
  void syncCloudSaves();
}
function leaveMatch() {
  extras = [];
  const heldSession = session;
  const heldMatch = match;
  const heldDraft = { ...draft };
  saveSession(null);
  clearRoomQuery();
  titleScreen();
  if (heldSession && heldMatch && heldMatch.mode !== "mp") {
    void writeSlot(slotForMode(heldDraft.kind, heldMatch.era), { session: heldSession, match: heldMatch, draft: heldDraft, savedAt: Date.now() }).then(async () => {
      lockerCache = await readMirroredLocker();
      if (screen === "title") titleScreen();
    });
  }
}
async function syncCloudSaves() {
  if (OFFLINE_ONLY || !profileId) return;
  paintSync("SYNCING...");
  try {
    const local = await readMirroredLocker();
    const cloud = await api("/api/saves");
    const merged = mergeLockers(local, cloud);
    await writeLocalLocker(merged);
    lockerCache = await api("/api/saves", { method: "PUT", body: JSON.stringify(merged) });
    await writeLocalLocker(mergeLockers(merged, lockerCache));
    paintSync("SAVED");
    window.setTimeout(() => { if (syncLabel === "SAVED") paintSync(""); }, 1200);
  } catch {
    paintSync("SYNCING...");
    scheduleRetry();
  }
}
async function hydrateSaves() {
  lockerCache = await readMirroredLocker();
  if (OFFLINE_ONLY || !profileId) return lockerCache;
  try {
    const cloud = await api("/api/saves");
    lockerCache = mergeLockers(lockerCache, cloud);
    await writeLocalLocker(lockerCache);
  } catch { /* offline boot */ }
  const settings = lockerCache.slots.settings?.payload as { screenName?: string; layout?: "dual" | "direct" | "pc" } | undefined;
  if (settings?.screenName && !screenName()) saveScreenName(settings.screenName);
  if (settings?.layout) layout = settings.layout;
  return lockerCache;
}
function scheduleRetry() {
  if (retryTimer) return;
  retryTimer = window.setTimeout(() => {
    retryTimer = null;
    void flushPending();
  }, 800);
}
async function flushPending() {
  const pendingOrder = readPendingOrder<any>() || (await Promise.resolve(null));
  if (pendingOrder?.code && pendingOrder?.body) {
    try {
      paintSync("SYNCING...");
      const next = await api(`/api/rooms/${pendingOrder.code}/orders`, { method: "POST", body: JSON.stringify(pendingOrder.body) });
      await writePendingOrder(null);
      if (session?.code === pendingOrder.code) match = next;
      paintSync("SAVED");
    } catch {
      scheduleRetry();
    }
  }
  await syncCloudSaves();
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
    { id: "patriots", name: "Continental Patriots", strength: "Militia, cause, and thin money. France is watching." },
    { id: "crown", name: "British Empire", strength: "Royal Navy and treasury. Weakness: distance and pride." },
  ];
  if (era === "ufo1947") return [
    { id: "usa", name: "United States, 1947", strength: "Pentagon, Area 51, and a press office. Weakness: the truth." },
    { id: "ussr", name: "Soviet Union", strength: "Closed files and a long memory. Weakness: cows keep floating." },
    { id: "uk", name: "United Kingdom", strength: "Radar chain and dry wit. Weakness: the weather is not weather." },
    { id: "saucers", name: "Zeta Reticuli", strength: "GRAYS. They fly. They do not file flight plans." },
  ];
  if (era === "coldwar") return [
    { id: "usa", name: "United States", strength: "Alliances, bombers, and a loud Congress." },
    { id: "ussr", name: "Soviet Union", strength: "Depth, missiles, and a closed file." },
    { id: "uk", name: "United Kingdom", strength: "Radar, sea lanes, and a special relationship." },
    { id: "prc", name: "People's Republic of China", strength: "Mass, ideology, and a long border." },
  ];
  return MODERN;
}
function landPlace(id: string) {
  const era = match?.era || draft.era || "modern";
  return LAND.find((f) => isoToNation(f.iso, era) === id) || null;
}
function displayName(id: string) {
  if (id === "usa") return match?.era === "ufo1947" ? "United States, 1947" : "United States";
  const raw = match?.nations.find((n: any) => n.id === id)?.name
    || powersFor(match?.era || draft.era).find((p) => p.id === id)?.name
    || landPlace(id)?.name
    || id.toUpperCase();
  return raw === "United States of America" ? "United States" : raw;
}
function nationById(id: string | null | undefined) {
  if (!id || !match) return null;
  return match.nations.find((n: any) => n.id === id) || null;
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
    grain: [{ text: "TRADE PACT", good: true }, { text: "+GDP", good: true }],
    aid: [{ text: "AID", good: true }, { text: "+STABILITY", good: true }],
    invest: [{ text: "+GDP", good: true }, { text: "+INDUSTRY", good: true }],
    intel: [{ text: "+INTEL", good: true }],
    negotiate: [{ text: "ALLIED +", good: true }, { text: "-TENSION", good: true }],
    ceasefire: [{ text: "CEASEFIRE", good: true }, { text: "-TENSION", good: true }],
    meds: [{ text: "+STABILITY", good: true }],
    humaid: [{ text: "RELIEF", good: true }, { text: "+STABILITY", good: true }],
    defend: [{ text: "+SHIELD", good: true }],
    raise: [{ text: "+ARMY", good: true }],
    cultural: [{ text: "+INFLUENCE", good: true }],
    strike: [{ text: "CLASH", good: false }, { text: "+TENSION", good: false }],
    air: [{ text: "AIR HIT", good: false }, { text: "+TENSION", good: false }],
    navy: [{ text: "FLEET OUT", good: true }, { text: "-TRADE", good: false }],
    blockade: [{ text: "CHOKE", good: false }, { text: "-TRUST", good: false }],
    gold: [{ text: "+GOLD", good: true }],
  };
  livePops = (table[type] || [{ text: type.toUpperCase(), good: mapMood !== "pressure" }]).map((p) => ({ ...p, id: target }));
  const tone = ["grain"].includes(type) ? "trade"
    : ["negotiate", "ceasefire", "aid", "humaid", "meds"].includes(type) ? "diplo"
    : ["invest", "raise", "defend", "gold"].includes(type) ? "build"
    : ["strike", "air", "navy", "blockade", "missile", "drones"].includes(type) ? "strike"
    : "good";
  pulseNation = { id: target, tone };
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
    el.style.left = `${((x - mapView.x) / mapView.w) * 100}%`;
    el.style.top = `${((y - mapView.y) / mapView.h) * 100}%`;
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
  const vsRival = rival && (nation.id === me.id || nation.id === rival.id) && !!match.battle;
  if (fighting || vsRival) return STAGES[3];
  const leanYou = nation.lean?.[me.id] ?? 40;
  const leanThem = rival ? (nation.lean?.[rival.id] ?? 40) : 40;
  if (nation.id === me.id) return STAGES[0];
  if (nation.allies?.includes(me.id) || me.allies?.includes(nation.id)) return STAGES[0];
  if ((nation.sanctionsHeat ?? 0) > 45 || (nation.sovereignty ?? 55) < 38) return STAGES[2];
  if (leanYou >= 48 && leanThem >= 48) return STAGES[5];
  if (leanYou >= 62) return STAGES[0];
  if (leanYou >= 50) return STAGES[1];
  if (leanThem >= 55 || nation.id === rival?.id) return STAGES[2];
  return STAGES[4];
}

function periodMeter(label: string) {
  if ((match?.era || draft.era) !== "revwar") return label;
  const key = label.toLowerCase();
  const map: Record<string, string> = {
    budget: "COIN",
    treasury: "COIN",
    legitimacy: "STANDING",
    diplomacy: "EMBASSY",
    diplomatic: "EMBASSY",
    cohesion: "UNITY",
    intel: "WHISPERS",
    military: "ARMS",
    heat: "UNREST",
  };
  return map[key] || label;
}
function periodHint(hint: string) {
  if ((match?.era || draft.era) !== "revwar") return hint;
  return hint
    .replace(/\bbudget\b/gi, "coin")
    .replace(/\btreasury\b/gi, "coin")
    .replace(/\blegitimacy\b/gi, "standing")
    .replace(/\bdiplomacy\b/gi, "embassy")
    .replace(/\bcohesion\b/gi, "unity")
    .replace(/\bintel\b/gi, "whispers")
    .replace(/\bmilitary\b/gi, "arms")
    .replace(/\bheat\b/gi, "unrest");
}
let lastRevwarStage = 0;
function revwarBoardHtml() {
  const stage = revwarMapStage(match?.turn || 1, match?.maxTurns || 10);
  const unroll = lastRevwarStage > 0 && stage > lastRevwarStage;
  lastRevwarStage = stage;
  return revwarMapSvg({
    stage,
    letter: crisisIsMapLetter(match?.crisis),
    unroll,
  });
}
function mapBoardHtml(era: string, meId: string) {
  if (era === "revwar") return revwarBoardHtml();
  const land = landMarkup(era, meId);
  const pins = countryPins(era);
  return `<div class="radar" aria-hidden="true"></div><svg class="map" viewBox="${mapViewBox()}"><rect width="${MAP_W}" height="${MAP_H}" fill="#083454"></rect>${mapGrid()}${land}${antarcticMarks()}${pins}</svg><button type="button" class="world-reset" id="worldReset">WORLD</button>`;
}
function leverPills(hint: string) {
  const bits = periodHint(hint).split(/[.;]/).map((s) => s.trim()).filter(Boolean).slice(0, 3);
  return bits.map((bit) => {
    const down = /drop|drain|risk|cost|leave|hit|collapse|weak|thin|scream|casualty|debt|trust|morale|starve|slow/i.test(bit) && !/^\+/.test(bit);
    const up = /^\+|boost|restore|hold|gain|fill|surge|flip|win/i.test(bit);
    return `<i class="lever ${down && !up ? "down" : "up"}">${bit}</i>`;
  }).join("");
}

function clashArt(kind: string, era = "modern") {
  const sea = kind === "blockade";
  const air = kind === "airstrike" || kind === "air";
  const ufo = era === "ufo1947";
  const sky = sea ? "#062033" : air || ufo ? "#101828" : "#1a120c";
  const leftUnit = ufo
    ? `<g class="unit left"><ellipse cx="58" cy="58" rx="28" ry="10" fill="#9aa7b8"/><ellipse cx="58" cy="52" rx="12" ry="8" fill="#7dd3fc"/><path class="beam" d="M58 66 L42 96 L74 96 Z" fill="#7dffb3" opacity=".55"/></g>`
    : air
      ? `<g class="unit left"><polygon points="28,58 78,50 86,58 78,66" fill="#7dd3fc"/><polygon points="52,50 60,36 66,50" fill="#e0f2fe"/></g>`
    : sea
      ? (era === "revwar"
        ? `<g class="unit left"><path d="M18 74 Q50 58 92 74 L84 86 H26 Z" fill="#8b5a2b"/><path d="M48 40 L48 74" stroke="#f7f1df" stroke-width="2"/><path d="M48 42 L72 58 L48 62 Z" fill="#f7f1df"/><circle cx="34" cy="78" r="3" fill="#1a120c"/></g>`
        : `<g class="unit left"><path d="M24 70 h52 l-8 12 h-36z" fill="#7dd3fc"/><rect x="42" y="52" width="10" height="18" fill="#e0f2fe"/></g>`)
      : (era === "revwar"
        ? `<g class="unit left"><circle cx="46" cy="46" r="7" fill="#f1d2b0"/><rect x="38" y="54" width="16" height="22" fill="#1d4e89"/><rect x="34" y="74" width="8" height="14" fill="#1a120c"/><rect x="50" y="74" width="8" height="14" fill="#1a120c"/><rect x="54" y="58" width="22" height="3" fill="#d6d3d1"/></g>`
        : `<g class="unit left"><rect x="26" y="58" width="48" height="16" rx="3" fill="#7dd3fc"/><rect x="40" y="46" width="18" height="14" fill="#e0f2fe"/><circle cx="38" cy="76" r="5" fill="#0f172a"/><circle cx="62" cy="76" r="5" fill="#0f172a"/></g>`);
  const rightUnit = ufo
    ? `<g class="unit right"><polygon points="250,62 292,54 300,62 292,70" fill="#fb7185"/><rect x="268" y="48" width="8" height="10" fill="#fecdd3"/></g>`
    : air
      ? `<g class="unit right"><polygon points="292,58 242,50 234,58 242,66" fill="#fb7185"/><polygon points="268,50 260,36 254,50" fill="#fecdd3"/></g>`
      : sea
        ? (era === "revwar"
          ? `<g class="unit right"><path d="M228 74 Q268 56 304 74 L296 86 H236 Z" fill="#7f1d1d"/><path d="M268 38 L268 74" stroke="#f7f1df" stroke-width="2"/><path d="M268 40 L246 56 L268 60 Z" fill="#f8fafc"/><circle cx="286" cy="78" r="3" fill="#1a120c"/></g>`
          : `<g class="unit right"><path d="M244 70 h52 l-8 12 h-36z" fill="#fb7185"/><rect x="268" y="52" width="10" height="18" fill="#fecdd3"/></g>`)
        : (era === "revwar"
          ? `<g class="unit right"><circle cx="274" cy="46" r="7" fill="#f1d2b0"/><rect x="266" y="54" width="16" height="22" fill="#9f1239"/><rect x="262" y="74" width="8" height="14" fill="#1a120c"/><rect x="278" y="74" width="8" height="14" fill="#1a120c"/><rect x="244" y="58" width="22" height="3" fill="#d6d3d1"/></g>`
          : `<g class="unit right"><rect x="246" y="58" width="48" height="16" rx="3" fill="#fb7185"/><rect x="262" y="46" width="18" height="14" fill="#fecdd3"/><circle cx="258" cy="76" r="5" fill="#0f172a"/><circle cx="280" cy="76" r="5" fill="#0f172a"/></g>`);
  return `<svg class="clash-art" viewBox="0 0 320 120" aria-hidden="true">
    <rect width="320" height="120" fill="${sky}"/>
    <path d="M0 96 H320" stroke="#d4b45a" stroke-width="2" opacity=".5"/>
    ${leftUnit}${rightUnit}
    <path class="tracer" d="${air || ufo ? "M86 52 Q160 18 234 52" : sea ? "M78 74 Q160 54 242 74" : "M78 64 H242"}" fill="none" stroke="#ffe08a" stroke-width="2"/>
    <circle class="spark" cx="160" cy="${air || ufo ? 28 : 62}" r="7" fill="#ff5a5a"/>
    <g class="hit left-hit"><circle cx="70" cy="58" r="8" fill="#ff5a5a" opacity=".0"/></g>
    <g class="hit right-hit"><circle cx="250" cy="58" r="8" fill="#ff5a5a" opacity=".0"/></g>
  </svg>`;
}
function forceHtml(n: any) {
  if (!n) return "";
  const me = youNation();
  const own = !!(me && n.id === me.id);
  const chips = chipsFor(n, match?.era || "modern", { intel: n.intelFog ? (me?.intel || 0) : 100, own });
  return `<div class="forces">${chips.map((c) => {
    const arrow = own && c.delta ? ` ${c.delta > 0 ? "↑" : "↓"} ${Math.round(c.value - (c.delta || 0))} -> ${Math.round(c.value)}` : "";
    const q = c.queued ? ` +${c.queued}Q` : "";
    return `<span>${c.label} ${c.display}${arrow}${q}</span>`;
  }).join("")}</div>`;
}
function armyChipsHtml() {
  if (!match) return "";
  const me = youNation();
  const focusId = pickedCountry || hoverCountry;
  const focus = (focusId && match.nations.find((n: any) => n.id === focusId)) || me;
  const own = !!(me && focus?.id === me.id);
  const chips = chipsFor(focus, match.era || "modern", { intel: focus?.intelFog ? (me?.intel || 0) : 100, own });
  const pending = own ? selected.filter((o) => ["raise", "army", "air", "navy", "drones", "missile"].includes(o.type) && (!o.target || o.target === me?.id)) : [];
  return `<div class="army-chips" id="armyChips" aria-label="Army chips">${chips.map((c) => {
    const delta = own && c.delta ? ` ${Math.round(c.value - c.delta)} -> ${Math.round(c.value)}` : "";
    const pendingQ = pending.some((o) => (o.type === "raise" || o.type === "army") && (c.field === "army" || c.field === "troops") || o.type === c.field || (o.type === "air" && c.field === "air") || (o.type === "missile" && c.field === "missiles") || (o.type === "drones" && c.field === "drones") || (o.type === "navy" && c.field === "navy"));
    const q = c.queued ? ` +${c.queued}` : pendingQ ? " +Q" : "";
    return `<span class="chip ${c.delta ? (c.delta > 0 ? "up" : "down") : ""}">${c.label} ${c.display}${delta}${q}</span>`;
  }).join("")}</div>`;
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
  { type: "negotiate", label: "WEATHER BALLOON", cost: "Official story. Everyone knows you are lying." },
  { type: "cultural", label: "SWAMP GAS", cost: "Tomorrow's headline is today's invoice." },
  { type: "research", label: "GIFT ALIEN TECH", cost: "Hand a nation glowing saucer tech." },
  { type: "intel", label: "HANGAR 18", cost: "Something is on ice. The night shift knows." },
  { type: "defend", label: "TIN FOIL", cost: "Fashionable. Surprisingly effective." },
];
const UFO_DARK = [
  { type: "air", label: "ZAP", cost: "Saucer rays vs 1947 interceptors." },
  { type: "meat", label: "ABDUCT", cost: "Tractor beam. Population counter drops." },
  { type: "strike", label: "ATTACK", cost: "Boots, rays, and a very public panic." },
  { type: "cultural", label: "CROP CIRCLE", cost: "A field becomes a punchline and a panic." },
  { type: "space", label: "LISTEN", cost: "A dish, a hiss, a very strange hello." },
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
function pathBox(d: string) {
  const nums = [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    minX = Math.min(minX, nums[i]); maxX = Math.max(maxX, nums[i]);
    minY = Math.min(minY, nums[i + 1]); maxY = Math.max(maxY, nums[i + 1]);
  }
  if (!Number.isFinite(minX)) return { minX: 0, minY: 0, maxX: MAP_W, maxY: MAP_H };
  return { minX, minY, maxX, maxY };
}
function nationBox(id: string, era: string) {
  const boxes = LAND.filter((f) => isoToNation(f.iso, era) === id).map((f) => pathBox(f.d));
  if (!boxes.length) {
    const n = match?.nations.find((x: any) => x.id === id);
    const p = n ? project(n.lon, n.lat) : { x: MAP_W / 2, y: MAP_H / 2 };
    return { minX: p.x - 40, minY: p.y - 30, maxX: p.x + 40, maxY: p.y + 30 };
  }
  return boxes.reduce((a, b) => ({
    minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY),
    maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY),
  }));
}
let spectateFocus: { actor: string; target: string; headline: string } | null = null;
function nationView(id: string) {
  const box = nationBox(id, match?.era || "modern");
  const pad = 28;
  const w = Math.max(90, box.maxX - box.minX + pad * 2);
  const h = Math.max(60, box.maxY - box.minY + pad * 2);
  return {
    x: Math.max(0, box.minX - pad),
    y: Math.max(0, box.minY - pad),
    w: Math.min(MAP_W, w),
    h: Math.min(MAP_H, h),
  };
}
function clampView(view: { x: number; y: number; w: number; h: number }) {
  const w = Math.min(MAP_W, Math.max(80, view.w));
  const h = Math.min(MAP_H, Math.max(50, view.h));
  return {
    x: Math.max(0, Math.min(MAP_W - w, view.x)),
    y: Math.max(0, Math.min(MAP_H - h, view.y)),
    w,
    h,
  };
}
function animateView(end: { x: number; y: number; w: number; h: number }, dur = 280) {
  const start = { ...mapView };
  const token = ++zoomAnim;
  if (Math.abs(start.w - end.w) < 1 && Math.abs(start.x - end.x) < 1 && Math.abs(start.y - end.y) < 1) {
    mapView = { ...end };
    paintMapView();
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    const t0 = performance.now();
    const step = (now: number) => {
      if (token !== zoomAnim) { resolve(); return; }
      const t = Math.min(1, (now - t0) / dur);
      const e = 1 - (1 - t) ** 3;
      mapView = {
        x: start.x + (end.x - start.x) * e,
        y: start.y + (end.y - start.y) * e,
        w: start.w + (end.w - start.w) * e,
        h: start.h + (end.h - start.h) * e,
      };
      paintMapView();
      if (t < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}
function worldView() {
  return { x: 0, y: 0, w: MAP_W, h: MAP_H };
}
function isWorldView() {
  return mapView.w >= MAP_W * 0.92;
}
function zoomToNation(id: string | null) {
  if (!id || !match) {
    mapView = worldView();
    return;
  }
  mapView = nationView(id);
}
function resetWorldView() {
  pickedCountry = null;
  hoverCountry = null;
  pulseNation = null;
  void animateView(worldView(), 300).then(() => {
    if (screen === "game") gameScreen();
  });
}
function zoomFocusId() {
  return pickedCountry || hoverCountry || youNation()?.id || rivalNation()?.id || null;
}
function toggleZoomIn() {
  const id = zoomFocusId();
  if (!id) return;
  pickedCountry = pickedCountry || id;
  void animateView(nationView(id), 260).then(() => {
    if (screen === "game") gameScreen();
  });
}
function toggleZoomOut() {
  resetWorldView();
}
function snapBackAfterAction() {
  if (snapTimer) window.clearTimeout(snapTimer);
  const countryAtCommit = pickedCountry;
  snapTimer = window.setTimeout(() => {
    snapTimer = null;
    if (screen !== "game" || endingTurn) return;
    if (verb || pending) return;
    if (pickedCountry && pickedCountry !== countryAtCommit) return;
    closeActionMenus();
    pickedCountry = null;
    hoverCountry = null;
    verb = null;
    dockTab = isPhonePortrait() ? "actions" : null;
    void animateView(worldView(), 340).then(() => {
      if (screen === "game") gameScreen();
    });
  }, 800);
}
function mapViewBox() {
  return `${mapView.x} ${mapView.y} ${mapView.w} ${mapView.h}`;
}
function paintMapView() {
  document.querySelectorAll("svg.map").forEach((svg) => svg.setAttribute("viewBox", mapViewBox()));
}
function animateZoomOut() {
  pickedCountry = null;
  hoverCountry = null;
  return animateView({ x: 0, y: 0, w: MAP_W, h: MAP_H }, 320);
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
  return `<div class="rgn-stamp"><svg viewBox="0 0 28 32" width="16" height="18" aria-hidden="true"><path d="M14 1.2 25.4 6.1v8.6c0 7.4-5.2 12.8-11.4 15.1C7.8 27.5 2.6 22.1 2.6 14.7V6.1L14 1.2Z" fill="#2c3544" stroke="#b7a46a" stroke-width="1.3"/><path d="M8.2 15.4 12.2 19.3 20 11.2" fill="none" stroke="#d7c48a" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg><span><button type="button" class="rgn-r" data-rgn-r>R</button>GN <button type="button" class="rgn-s" data-rgn-s>S</button>ECURED</span></div>`;
}
function allegedBasisHtml() {
  const rows = match?.patch4d?.allegedBasis || [];
  const tally = match?.patch4d?.voteTally;
  if (!rows.length && !tally) return "";
  const basis = rows.length
    ? `<div class="alleged-basis"><p class="muted">ALLEGED BASIS</p>${rows.map((row: any) => `<p>${row.title} · turn ${row.turn} · ${row.choiceLabel}</p>`).join("")}</div>`
    : "";
  const vote = tally
    ? `<p class="vote-tally">VOTE TALLY: ${tally.for} for, ${tally.against} against, ${tally.abstaining} abstaining, threshold ${tally.threshold} of ${tally.chamber}.</p>`
    : "";
  return `${basis}${vote}`;
}
function barRow(label: string, value: number, tone: "gold" | "red" | "green" = "gold") {
  const n = Math.max(0, Math.min(100, Math.round(value || 0)));
  return `<div class="bar"><span>${label}</span><em><i class="${tone}" style="width:${n}%"></i></em><b>${n}</b></div>`;
}
function victoryHtml() {
  if (!match) return "";
  const me = youNation();
  const rival = rivalNation();
  const tracks = match.tracks || victoryTracks(me, rival, match.tension || 0);
  return `<div class="victory vtracks" id="victoryTracks">
    ${barRow(periodMeter("MILITARY"), tracks.military, "red")}
    ${barRow("ECONOMIC", tracks.economic, "green")}
    ${barRow(periodMeter("DIPLOMATIC"), tracks.diplomatic, "gold")}
    ${barRow("COLLAPSE", tracks.collapse, "red")}
  </div>`;
}
function standingHtml() {
  if (!match) return "";
  const me = youNation();
  const rival = rivalNation();
  return `<div class="standing">
    <div class="stand-id">${nationMarks(me.id, 22, 14, 22)}<b>${displayName(me.id)}</b><em>${stageOf(me).label}</em></div>
    <div class="stand-bars">${barRow("TENSION", match.tension, "red")}${barRow("TRADE", match.globalTrade, "green")}</div>
    <div class="stand-id rival">${rival ? `${nationMarks(rival.id, 22, 14, 22)}<b>${displayName(rival.id)}</b><em>${stageOf(rival).label}</em>` : "<b>WAITING</b>"}</div>
  </div>`;
}
function moveIcon(type: string) {
  return pictoSvg(type) || MOVE_ICONS[type] || "▸";
}
function moveButtons(moves: { type: string; label: string; cost: string }[]) {
  const self = verb === "build";
  return moves.map((m) => `<button data-pick="${m.type}" data-label="${m.label}" data-cost="${m.cost}" title="${m.cost}" aria-label="${m.label}"><span class="ico">${moveIcon(m.type)}</span><b>${pictoWord(m.type, m.label)}</b>${self ? selfBadge() : targetBadge()}</button>`).join("");
}
function focusBannerHtml() {
  if (!match) return "";
  const focusId = hoverCountry || pickedCountry;
  const focus = nationById(focusId) || (!focusId ? youNation() : null);
  const me = youNation();
  const selfAct = !!(focus && me && focus.id === me.id) || verb === "build";
  const who = selfAct ? selfBadge() : targetBadge();
  const preview = previewMove
    ? `${selfAct ? "YOUR ORDER" : "ON TARGET"} · ${previewMove.label}`
    : selfAct
      ? "YOUR HOMELAND. BUILD acts on you."
      : "TAPPED NATION is the target. BUILD still acts on you.";
  if (!focus) {
    const name = displayName(focusId || "");
    return `<div class="focus-banner" id="focusChip">${nationMarks(focusId || "", 56, 36, 44)}<div>${who}<b>${name}</b><small>${leaderName(focusId || "", eraNow())}</small><em>MAP</em><span data-preview>${preview}</span></div></div>`;
  }
  const stage = stageOf(focus);
  return `<div class="focus-banner" id="focusChip">${nationMarks(focus.id, 56, 36, 44)}<div>${who}<b>${displayName(focus.id)}</b><small>${leaderName(focus.id, eraNow())}</small><em>${stage.label}</em><span data-preview>${preview}</span>${forceHtml(focus)}</div></div>`;
}
function landMarkup(era: string, meId: string) {
  const watching = spectating || (match?.mode === "mp" && iHaveSubmitted());
  const locked = (ordersLocked() || spectating) && !watching;
  const crisisNeed = needsCrisis();
  return LAND.map((f) => {
    const nid = isoToNation(f.iso, era);
    const id = nid || "";
    const hot = id && id === pickedCountry ? "hot" : "";
    const home = id && id === meId ? "home" : "";
    const foreign = id && id !== meId ? "foreign" : "";
    const acting = id && spectateFocus?.actor === id ? "acting" : "";
    const targeted = id && spectateFocus?.target === id ? "targeted" : "";
    const pulsed = id && pulseNation?.id === id ? `pulse-${pulseNation.tone}` : "";
    const dim = id && (locked || crisisNeed) && id !== pickedCountry ? "dim" : "";
    const valid = id && !locked && !crisisNeed ? "valid" : "";
    const label = f.name || (id ? displayName(id) : (f.iso || ""));
    return `<path class="land ${hot} ${home} ${foreign} ${acting} ${targeted} ${pulsed} ${dim} ${valid}" data-iso="${f.iso}" data-n="${id}" d="${f.d}" fill="${stageFill(f.iso, era, f.d)}"><title>${label}</title></path>`;
  }).join("") + infectionMarkup();
}
function infectionMarkup() {
  if (!showContagion) return "";
  const bag = match?.market?.infection || {};
  const colors: Record<string, string> = { cyber: "#00E5FF", bio: "#7CFF6B", unrest: "#FF3DF2", inflation: "#FFB020" };
  const pulses = Object.entries(bag).flatMap(([id, levels]) => {
    const nation = match?.nations.find((n: any) => n.id === id);
    if (!nation) return [];
    const p = project(nation.lon, nation.lat);
    return Object.entries(levels || {}).filter(([, n]) => Number(n) > 0).map(([kind, n]) =>
      `<circle class="pulse" cx="${p.x}" cy="${p.y}" r="${8 + Number(n) * 4}" fill="none" stroke="${colors[kind] || "#fff"}" stroke-width="2"><animate attributeName="r" values="${10};${18 + Number(n) * 3};${10}" dur="1.6s" repeatCount="indefinite"/></circle>`
    );
  });
  const infected = Object.entries(bag).filter(([, levels]) => Object.values(levels || {}).some((n) => Number(n) > 0));
  const arcs: string[] = [];
  for (let i = 0; i < infected.length; i++) {
    for (let j = i + 1; j < infected.length; j++) {
      const a = match?.nations.find((n: any) => n.id === infected[i][0]);
      const b = match?.nations.find((n: any) => n.id === infected[j][0]);
      if (!a || !b) continue;
      if (Math.abs(a.lon - b.lon) > 50 || Math.abs(a.lat - b.lat) > 50) continue;
      const pa = project(a.lon, a.lat);
      const pb = project(b.lon, b.lat);
      arcs.push(`<path class="contagion-arc" d="M${pa.x},${pa.y} Q${(pa.x + pb.x) / 2},${(pa.y + pb.y) / 2 - 18} ${pb.x},${pb.y}" fill="none" stroke="#ffe08a" stroke-width="1.2" opacity="0.7"/>`);
    }
  }
  return `${arcs.join("")}${pulses.join("")}`;
}
function countryPins(era: string) {
  const id = hoverCountry || pickedCountry;
  if (!id || !match) return "";
  const nation = match.nations.find((n: any) => n.id === id);
  if (!nation) return "";
  const p = project(nation.lon, nation.lat);
  const zoomed = mapView.w < MAP_W * 0.92;
  const w = zoomed ? 54 : 36;
  const h = zoomed ? 36 : 24;
  return `<g class="pin focus-pin" data-n="${id}" transform="translate(${p.x},${p.y})"><circle class="ring" r="${zoomed ? 22 : 14}"></circle><foreignObject x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}">${flagSvg(id, w, h)}</foreignObject></g>`;
}
function antarcticMarks() {
  if (!match || (match.era !== "modern" && match.era !== "openworld" && match.era !== "coldwar")) return "";
  const a = project(12, -72);
  const b = project(-58, -75);
  return `<g class="station" data-station="06" transform="translate(${a.x},${a.y})"><circle r="5" fill="#dbeafe" stroke="#93c5fd"/><text y="-8" text-anchor="middle" fill="#dbeafe" font-size="8">STATION 06</text></g>
    <g class="station" data-station="04" transform="translate(${b.x},${b.y})"><circle r="5" fill="#dbeafe" stroke="#93c5fd"/><text y="-8" text-anchor="middle" fill="#dbeafe" font-size="8">STATION 04</text></g>`;
}
function verbMoves() {
  const era = eraNow();
  if (era === "ufo1947") {
    if (verb === "attack") return UFO_DARK.slice(0, 4);
    if (verb === "build") return [{ type: "research", label: "GIFT TECH", cost: "Glow a nation into a 1947 superpower." }, { type: "intel", label: "HANGAR 18", cost: "Open the hangar." }];
    if (verb === "deal") return UFO_LIGHT.slice(0, 3);
    if (verb === "covert") return [{ type: "cultural", label: "CROP CIRCLE", cost: "Panic with a field." }, { type: "defend", label: "TIN FOIL", cost: "Jam the sky." }];
    return [];
  }
  if (era === "ww2") {
    if (verb === "attack") return [{ type: "strike", label: "SEND TROOPS", cost: "Ground offensive." }, { type: "air", label: "SEND PLANES", cost: "Air raid." }, { type: "navy", label: "SEND NAVY", cost: "Fleet clash." }, { type: "blockade", label: "U-BOATS", cost: "Choke convoys." }];
    if (verb === "build") return [{ type: "raise", label: "BUILD ARMY", cost: "Infantry and armor arrive next turn." }, { type: "air", label: "BUILD PLANES", cost: "Wings arrive next turn." }, { type: "navy", label: "BUILD NAVY", cost: "Hulls arrive next turn." }, { type: "drones", label: "BUILD SUBS", cost: "Boats arrive next turn." }];
    if (verb === "deal") return [{ type: "aid", label: "LEND LEASE", cost: "Crates cross." }, { type: "negotiate", label: "MAKE DEAL", cost: "A channel stays open." }];
    if (verb === "covert") return [{ type: "intel", label: "CODEBREAK", cost: "Hear tomorrow." }, { type: "artillery", label: "PARTISANS", cost: "Occupied ground bites." }];
    return [];
  }
  if (era === "revwar") {
    if (verb === "attack") return [{ type: "strike", label: "SEND TROOPS", cost: "Field fight." }, { type: "navy", label: "SEND NAVY", cost: "Privateers." }, { type: "blockade", label: "BLOCKADE", cost: "Ports choke." }];
    if (verb === "build") return [{ type: "raise", label: "BUILD ARMY", cost: "Regiments and militia next turn." }, { type: "navy", label: "BUILD NAVY", cost: "Ships of the line next turn." }, { type: "drones", label: "BUILD CAVALRY", cost: "Horse arrives next turn." }];
    if (verb === "deal") return [{ type: "aid", label: "MAKE DEAL", cost: "Court Paris." }, { type: "negotiate", label: "OFFER PEACE", cost: "Talk first." }];
    if (verb === "covert") return [{ type: "intel", label: "SPY RING", cost: "Quiet letters." }, { type: "cultural", label: "PAMPHLETS", cost: "Taverns repeat you." }];
    return [];
  }
  if (verb === "attack") {
    const moves = [
      { type: "strike", label: "SEND TROOPS", cost: "Ground offensive." },
      { type: "air", label: "SEND JETS", cost: "Air strike." },
      { type: "navy", label: "SEND NAVY", cost: "Fleet out." },
      { type: "missile", label: "STRIKE", cost: "Long reach." },
    ];
    if (nuclearCapable(youNation())) moves.push({ type: "nuke", label: "NUCLEAR LAUNCH", cost: "Heat spikes. The world answers." });
    return moves;
  }
  if (verb === "build") return [
    { type: "raise", label: "BUILD ARMY", cost: "Troops and armor arrive next turn." },
    { type: "air", label: "BUILD JETS", cost: "Wings arrive next turn." },
    { type: "navy", label: "BUILD NAVY", cost: "Hulls arrive next turn." },
    { type: "drones", label: "BUILD DRONES", cost: "Wings arrive next turn." },
    { type: "missile", label: "BUILD MISSILES", cost: "Brigades arrive in two turns." },
  ];
  if (verb === "deal") return [
    { type: "grain", label: "MAKE DEAL", cost: "Trade lanes." },
    { type: "aid", label: "SEND AID", cost: "Gold for lean." },
    { type: "negotiate", label: "OFFER PEACE", cost: "Tension falls." },
  ];
  if (verb === "covert") return [
    { type: "drones", label: "SEND DRONES", cost: "Quiet pressure." },
    { type: "intel", label: "SPY", cost: "Audit the board." },
    { type: "sanction", label: "SANCTION", cost: "Freeze settlements." },
  ];
  return [];
}
function commandStripHtml(extra = "") {
  // TODO(DELUXE-PASS-2): replace ATTACK/BUILD/DEAL/COVERT with Bible LIGHT MAP / DARK MAP / MARKET / INTEL drawers.
  const moves = verbMoves();
  const locked = ordersLocked() ? "disabled" : "";
  return `<div class="command simple ${extra}">
    <div class="verbbar">
      <button type="button" data-verb="attack" class="darkbtn ${verb === "attack" ? "active" : ""}" ${locked}>ATTACK</button>
      <button type="button" data-verb="build" class="${verb === "build" ? "active" : ""}" ${locked}>BUILD</button>
      <button type="button" data-verb="deal" class="lightbtn ${verb === "deal" ? "active" : ""}" ${locked}>DEAL</button>
      <button type="button" data-verb="covert" class="${verb === "covert" ? "active" : ""}" ${locked}>COVERT</button>
    </div>
    ${moves.length ? `<div class="pad-actions picto-menu">${moveButtons(moves).replaceAll("<button ", locked ? "<button disabled " : "<button ")}</div>` : `<p class="muted">${verb === "build" ? "BUILD acts on YOUR homeland." : "Pick ATTACK, BUILD, DEAL, or COVERT."}</p>`}
  </div>`;
}
function buildYardHtml() { return ""; }
function attackBarHtml() { return commandStripHtml(); }
function allyPromptHtml() {
  if (!allyPrompt) return "";
  return `<div class="ally-prompt" role="dialog" aria-label="Ally confirm">
    <p>Are you sure? It's an Ally.</p>
    <b>${displayName(allyPrompt.target)}</b>
    <div class="ally-btns"><button type="button" data-yeah>YEAH</button><button type="button" data-nope>NO</button></div>
  </div>`;
}
function nukePromptHtml() {
  if (!nukePrompt) return "";
  return `<div class="ally-prompt nuke-prompt" role="dialog" aria-label="Nuclear confirm">
    <p>Confirm nuclear launch. This spikes world heat and cannot be walked back.</p>
    <b>${displayName(nukePrompt.target)}</b>
    <div class="ally-btns"><button type="button" data-nuke-yes>CONFIRM LAUNCH</button><button type="button" data-nuke-no>STAND DOWN</button></div>
  </div>`;
}
function stationModalHtml() {
  if (!stationPop) return "";
  return `<div class="station-modal" role="dialog" aria-label="Station file">
    <div class="station-card">
      <p class="muted">${stationPop.title}</p>
      <p>${stationPop.body}</p>
      <div class="ally-btns">
        <button type="button" data-station-request>${stationPop.request}</button>
        <button type="button" data-station-close>${stationPop.close}</button>
      </div>
    </div>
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
  return `<div class="globe-map" aria-hidden="true">${titleGlobeSvg()}</div>`;
}
function closeActionMenus() {
  verb = null;
  pending = null;
  previewMove = null;
  allyPrompt = null;
  dockTab = isPhonePortrait() ? "actions" : null;
  deskTab = null;
  lastCommitKey = "";
}
function coldOpenSeen() {
  try { return sessionStorage.getItem("warroom-open") === "1"; } catch { return false; }
}
function coldOpenHtml() {
  if (coldOpenSeen()) return "";
  return `<button type="button" class="cold-open" id="coldOpen" aria-label="Enter WarRoom">
    <span class="cold-kicker">A STRATEGY GAME FOR PEOPLE WHO STILL ARGUE AT DINNER</span>
    <span class="cold-line" data-beat="1">Everyone came to win the argument.</span>
    <span class="cold-line" data-beat="2">The planet kept score instead.</span>
    <span class="cold-line" data-beat="3">Three moves. Then the world answers.</span>
    <span class="cold-skip">TAP TO ENTER THE ROOM</span>
  </button>`;
}
function bindColdOpen() {
  const el = document.getElementById("coldOpen");
  if (!el) return;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    try { sessionStorage.setItem("warroom-open", "1"); } catch { /* private mode */ }
    try { unlockAudio(); titleSting(); } catch { /* audio must never trap the cold open */ }
    el.classList.add("done");
    window.setTimeout(() => el.remove(), 380);
  };
  el.addEventListener("click", finish);
  window.addEventListener("keydown", finish, { once: true });
  window.setTimeout(finish, 6800);
}

function setStage(kind: "menu" | "game") {
  document.body.classList.toggle("ingame", kind === "game");
  document.body.classList.toggle("menu", kind === "menu");
  document.body.classList.remove("era-modern", "era-ww2", "era-revwar", "era-openworld", "era-ufo1947", "era-coldwar");
  if (kind === "game" && match?.era) document.body.classList.add(`era-${match.era}`);
  setScoreContext(kind === "game" ? (match?.era || "modern") : "modern", match?.heat ?? 18, !!match?.shark);
  if (kind === "menu") {
    document.querySelectorAll(".battle, .forecast").forEach((el) => el.remove());
    document.body.classList.remove("ai-turn", "resolving");
    aiTurn = false;
  }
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
  // TODO(DELUXE-PASS-2): attract mode after about 20 seconds, Title only.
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
        termLimitsNext: readTermLimitsNext(),
        trackForce: trackForceFromUrl(),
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
  document.body.classList.remove("attract", "ufo-armed", "ufo-glitch", "ufo-flash");
  document.getElementById("attractBanner")?.remove();
  stopLive();
  match = null;
  recap = false;
  sharkBannerUntil = 0;
  screen = "title";
  setStage("menu");
  app.innerHTML = `
    <div class="title-stage">
      ${coldOpenHtml()}
      <div class="title-hero">
        <div class="logo-row">${warroomEmblem()}</div>
        <p class="kicker">BRING THE FRIEND WHO DISAGREES.</p>
        ${NEW_BUILD && BUILD_SHA ? `<p class="new-build">NEW BUILD · ${BUILD_SHA}</p>` : ""}
        ${titleMap()}
        <p class="tagline">You can be right. Or you can be first. The map does not care which.</p>
      </div>
      <div class="title-menu">
        ${OFFLINE_ONLY ? "" : nameChipHtml()}
        ${OFFLINE_ONLY ? "" : `<button class="primary play-online" data-mode="mp"><b>${["PLAY", "ONLINE"].join(" ")}</b><span>Create a room. Copy the invite. Let the other house answer.</span></button>`}
        ${!OFFLINE_ONLY && lastRoom() ? `<button class="rejoin" id="rejoin">REJOIN LAST ROOM</button>` : ""}
        <div class="modes">
          <button class="mode" data-mode="sp"><b>WWIII</b><span>Player vs AI. Fair strategy.</span></button>
          <button class="mode" data-mode="ww2"><b>WWII</b><span>Compressed theaters. Fast turns.</span></button>
          <button class="mode mode-coldwar" data-mode="coldwar"><b>Cold War</b><span>USA vs USSR. Red board.</span></button>
          <button class="mode" data-mode="revwar"><b>Revolution (1776)</b><span>Patriots vs Crown.</span></button>
          <button class="mode" data-mode="open"><b>Open World</b><span>Starts grounded. Then the map can wander.</span></button>
          <button class="mode" data-mode="camp"><b>Campaign</b><span>Harvest, trade talks, and director matches.</span></button>
        </div>
        ${session || inProgressSolo(lockerCache) ? `<button id="cont">CONTINUE</button>` : ""}
        ${identifyConfidence === "high" && identifyMatches[0] && !session ? `<button class="primary" id="welcomeBack">WELCOME BACK, ${identifyMatches[0].screenName || shownName()} — JUMP IN</button>` : ""}
        ${identifyConfidence === "medium" && identifyMatches[0] ? `<div class="card confirm-card"><p>IS THIS ${identifyMatches[0].screenName}? JUMP BACK IN</p><button class="primary" id="confirmMe">JUMP BACK IN</button><button id="notMe">NOT ME</button></div>` : ""}
        <button id="settings">Settings</button>
        ${flash ? `<p class="flash">${flash}</p>` : ""}
      </div>
      ${rgnStamp()}
      <button type="button" id="ufoPad" class="ufo-pad" aria-label=" "></button>
    </div>`;
  flash = "";
  bindColdOpen();
  document.getElementById("brand")!.onclick = () => {
    debugTaps += 1;
    if (debugTaps >= 7) debug = true;
    titleScreen();
  };
  const nameBox = bindNameChip();
  app.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => {
    if (nameBox) saveScreenName(nameBox.value);
    modeScreen((b as HTMLElement).dataset.mode!);
  }));
  document.getElementById("rejoin")?.addEventListener("click", () => {
    const last = lastRoom();
    if (!last) return;
    saveSession(last);
    void resumeMatch();
  });
  document.getElementById("cont")?.addEventListener("click", () => { void continueGame(); });
  document.getElementById("welcomeBack")?.addEventListener("click", () => { void jumpRecognized(identifyMatches[0]); });
  document.getElementById("confirmMe")?.addEventListener("click", () => { void confirmIdentity(identifyMatches[0]?.profileId); });
  document.getElementById("notMe")?.addEventListener("click", () => {
    identifyConfidence = "low";
    identifyMatches = [];
    if (ownVisitorHandle) saveScreenName(ownVisitorHandle);
    titleScreen();
  });
  document.getElementById("settings")?.addEventListener("click", settingsScreen);
  mountDebugChrome({ host: true, inMatch: false });
  app.querySelector("[data-rgn-r]")?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    rgnArmed = true;
    onlineArmed = false;
    document.body.classList.add("ufo-armed");
    sfx("ping");
  });
  app.querySelector("[data-rgn-s]")?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (OFFLINE_ONLY) return;
    onlineArmed = true;
    rgnArmed = false;
    localStorage.setItem("warroom-online", "1");
    sfx("ping");
  });
  document.getElementById("ufoPad")?.addEventListener("click", () => {
    if (!OFFLINE_ONLY && onlineArmed) {
      onlineArmed = true;
      modeScreen("mp");
      return;
    }
    if (!rgnArmed) return;
    rgnArmed = false;
    document.body.classList.remove("ufo-armed");
    sfx("ping");
    modeScreen("ufo");
    const signal = document.createElement("div");
    signal.className = "ufo-signal";
    signal.id = "ashlineDiag";
    signal.textContent = "ASHLINE";
    tv.appendChild(signal);
    window.setTimeout(() => { signal.remove(); }, 5000);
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
      <button data-layout="pc" class="${layout === "pc" ? "active" : ""}"><b>MOUSE / WINDOWS 16:9</b><span>Hover countries. Left-click to select. Click a move. Orders stay locked.</span></button>
      <button data-layout="dual" class="${layout === "dual" ? "active" : ""}"><b>DUAL-SCREEN MODE</b><span>Phone layout. Top 16:9 game. Bottom mini-map and controls.</span></button>
      <button data-layout="direct" class="${layout === "direct" ? "active" : ""}"><b>DIRECT-TOUCH MODE</b><span>Larger map. Tap countries with your finger.</span></button>
      <button id="mute" class="${isMuted() ? "active" : ""}"><b>${isMuted() ? "SOUND OFF" : "SOUND ON"}</b><span>Clicks, map flips, gold clinks, radar pings, launches, and news chimes.</span></button>
      <button id="music" ><b>MUSIC ${String(scorePickNow()).toUpperCase()}</b><span>AUTO follows the era and heat. 1–5 locks a tone-scape.</span></button>
    </div>`;
  document.getElementById("back")!.onclick = titleScreen;
  app.querySelectorAll("[data-layout]").forEach((b) => b.addEventListener("click", () => {
    layout = (b as HTMLElement).dataset.layout as "dual" | "direct" | "pc";
    applyLayout();
    void persistSettings();
    settingsScreen();
  }));
  document.getElementById("mute")!.onclick = () => {
    setMuted(!isMuted());
    if (!isMuted()) sfx("tap");
    void persistSettings();
    settingsScreen();
  };
  document.getElementById("music")!.onclick = () => {
    const order: ScoreTrack[] = ["auto", 1, 2, 3, 4, 5];
    const i = order.indexOf(scorePickNow());
    setScorePick(order[(i + 1) % order.length]);
    sfx("tap");
    settingsScreen();
  };
}

function modeScreen(kind: string) {
  draft.kind = kind;
  draft.joining = false;
  draft.era = kind === "ww2" ? "ww2" : kind === "revwar" ? "revwar" : kind === "open" || kind === "camp" ? "openworld" : kind === "ufo" ? "ufo1947" : kind === "coldwar" ? "coldwar" : "modern";
  screen = "mode";
  setStage("menu");
  if (kind === "mp") {
    if (OFFLINE_ONLY) {
      titleScreen();
      return;
    }
    app.innerHTML = `
      <div class="top"><div class="brand">WARROOM</div><button class="ghost" id="back">Back</button></div>
      <div class="screen">
        <div class="card"><h2>Online</h2><p class="muted">Create a room, or paste a code or invite link to join.</p></div>
        ${nameChipHtml()}
        <div class="card"><label for="roomName">Room name or invite link</label><input id="roomName" maxlength="80" placeholder="Optional. Blank makes a short code." autocomplete="off" /></div>
        <button class="primary" id="create">Create Room</button>
        <button id="join">Join Room</button>
        ${rgnStamp()}
      </div>`;
    document.getElementById("back")!.onclick = titleScreen;
    const mpName = bindNameChip();
    document.getElementById("create")!.onclick = () => {
      if (mpName) saveScreenName(mpName.value);
      draft.joining = false;
      draft.room = parseRoomCode((document.getElementById("roomName") as HTMLInputElement).value || "");
      countryScreen(false);
    };
    document.getElementById("join")!.onclick = () => {
      if (mpName) saveScreenName(mpName.value);
      draft.joining = true;
      draft.room = parseRoomCode((document.getElementById("roomName") as HTMLInputElement).value || "");
      if (!draft.room) { flash = "Paste a room code or invite link."; modeScreen("mp"); return; }
      void openJoin(draft.room);
    };
    return;
  }
  app.innerHTML = `
    <div class="top"><div class="brand">WARROOM</div><button class="ghost" id="back">Back</button></div>
    <div class="screen">
      <div class="card"><h2>${kind === "sp" ? "WWIII Mode" : kind === "camp" ? "Campaign" : kind === "ww2" ? "WWII" : kind === "coldwar" ? "Cold War" : kind === "revwar" ? "Revolution (1776)" : kind === "ufo" ? "1947" : "Open World"}</h2><p class="muted">${kind === "sp" ? "Serious flagship. Player vs AI. No tap-boost." : kind === "coldwar" ? "USA vs USSR. Period tension. Pack files from the long freeze." : kind === "open" ? "Starts grounded for your flag. Then the map can wander. Clash taps can nudge power up to 1.3x." : ""}</p></div>
      <div class="card"><h3>AI difficulty</h3><div class="diff">
        <button data-d="low">Low</button><button data-d="medium" class="active">Med</button><button data-d="high">High</button>
      </div></div>
      ${kind === "camp" ? `<div class="card"><h3>Scenario</h3><select id="camp">${campaigns.map((c) => `<option value="${c.id}">${c.title}</option>`).join("")}</select></div>
      <div class="card"><h3>Director</h3><div class="diff">${DM_MODES.map((m) => `<button type="button" data-dm="${m.id}" class="${m.id === "observer" ? "active" : ""}">${m.label}</button>`).join("")}</div></div>` : ""}
      <button class="primary" id="next">Choose Country</button>
    </div>`;
  document.getElementById("back")!.onclick = titleScreen;
  app.querySelectorAll("[data-dm]").forEach((b) => b.addEventListener("click", () => {
    draft.dmMode = (b as HTMLElement).dataset.dm || "observer";
    app.querySelectorAll("[data-dm]").forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
  }));
  app.querySelectorAll("[data-d]").forEach((b) => b.addEventListener("click", () => {
    draft.difficulty = (b as HTMLElement).dataset.d!;
    app.querySelectorAll("[data-d]").forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
  }));
  document.getElementById("next")!.onclick = () => {
    if (kind === "camp") {
      draft.campaignId = (document.getElementById("camp") as HTMLSelectElement).value;
      const camp = campaigns.find((c) => c.id === draft.campaignId);
      if (camp?.player && camp.player !== "any") draft.power = camp.player;
    }
    countryScreen(false);
  };
}

async function openJoin(code: string) {
  draft.kind = "mp";
  draft.room = code;
  draft.joining = true;
  const held = session?.code === code ? session : lastRoom()?.code === code ? lastRoom() : null;
  if (held?.token) {
    saveSession(held);
    try {
      await resumeMatch();
      return;
    } catch { /* fall through to join */ }
  }
  try {
    const peek = await api(`/api/rooms/${code}`);
    if (peek.mode !== "mp") throw new Error("That room is not multiplayer.");
    if (peek.rivalJoined && !(held?.token)) throw new Error("Room full.");
    draft.era = peek.era || "modern";
    const host = peek.players?.[0]?.power;
    if (host) draft.power = host === "usa" ? "prc" : host === "prc" ? "usa" : (peek.players?.[1]?.power || "prc");
    countryScreen(true);
  } catch (err: any) {
    flash = err.message || "Room not found.";
    titleScreen();
  }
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
      ${draft.kind === "mp" && !joining ? `<div class="card"><label>Room name</label><input id="roomName" maxlength="12" value="${draft.room || ""}" placeholder="OPTIONAL" /></div>` : ""}
      <div class="countries ${draft.era === "openworld" ? "world" : ""}">
        ${list.map((p) => `<button class="country" data-p="${p.id}">${nationMarks(p.id, draft.era === "openworld" ? 40 : 72, draft.era === "openworld" ? 26 : 48, draft.era === "openworld" ? 28 : 44)}<b>${p.name}</b><small>${leaderName(p.id, draft.era)}</small>${draft.era === "openworld" ? "" : `<span>${p.strength}</span>`}</button>`).join("")}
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
    anthem(power, draft.era);
    bumpAttract();
  }));
  if (!joining && draft.kind !== "mp") armAttract();
  document.getElementById("play")!.onclick = async () => {
    clearAttractTimers();
    attract = false;
    document.body.classList.remove("attract");
    try {
      if (joining) {
        const data = await api(`/api/rooms/${draft.room}/join`, { method: "POST", body: JSON.stringify({ power, name: shownName("p2"), profileId }) });
        saveSession({ code: data.code, token: data.token, playerId: data.playerId, mode: "mp" });
        match = data.match;
        keepRoomQuery(data.code);
        void bindSeat(data);
      } else {
        const roomName = (document.getElementById("roomName") as HTMLInputElement | null)?.value.trim().toUpperCase();
        const data = await api("/api/rooms", {
          method: "POST",
          body: JSON.stringify({
            mode: draft.kind === "mp" ? "mp" : draft.kind === "camp" ? "campaign" : "sp",
            era: draft.era,
            vsAi: draft.kind !== "mp",
            power,
            name: shownName("p1"),
            profileId,
            difficulty: draft.difficulty,
            campaignId: draft.campaignId || undefined,
            code: roomName || undefined,
            termLimitsNext: readTermLimitsNext(),
            trackForce: trackForceFromUrl(),
            ...debugMatchFlags(),
          }),
        });
        saveSession({ code: data.code, token: data.token, playerId: data.playerId, mode: draft.kind === "mp" ? "mp" : "sp" });
        match = data.match;
        if (draft.kind === "mp") keepRoomQuery(data.code);
        else void persistSolo();
        void bindSeat(data);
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

async function bindSeat(data: { code: string; token: string; playerId: string }) {
  if (OFFLINE_ONLY || !profileId) return;
  try {
    await api("/api/bind", { method: "POST", body: JSON.stringify({ profileId, screenName: screenName() || undefined, deviceId, hardwareHash: hwHash, signalHash: sigHash, seat: { code: data.code, token: data.token, playerId: data.playerId, seat: data.playerId } }) });
  } catch { /* bind is best-effort */ }
}
async function continueGame() {
  if (session) return resumeMatch();
  const slot = inProgressSolo(lockerCache);
  const payload = slot?.payload as { session?: Session; match?: any; draft?: typeof draft } | undefined;
  if (payload?.session && payload.match) {
    saveSession(payload.session);
    match = migrateMatch(payload.match);
    if (payload.draft) draft = { ...draft, ...payload.draft };
    gameScreen();
    startLive();
    return;
  }
  titleScreen();
}
async function jumpRecognized(hit?: { seats?: { code: string; token?: string; playerId: string }[] }) {
  const seat = hit?.seats?.[0];
  if (!seat?.token) { titleScreen(); return; }
  saveSession({ code: seat.code, token: seat.token, playerId: seat.playerId, mode: "mp" });
  await resumeMatch();
}
async function confirmIdentity(id?: string) {
  if (!id) return;
  try {
    const data = await api("/api/identify", { method: "POST", body: JSON.stringify({ deviceId, hardwareHash: hwHash, signalHash: sigHash, confirmProfileId: id, screenName: screenName() || undefined }) });
    profileId = data.profileId;
    localStorage.setItem("warroom-profile", profileId);
    identifyConfidence = "high";
    identifyMatches = [{ profileId, screenName: data.screenName, seats: data.seats }];
    if (data.screenName) {
      ownVisitorHandle = data.screenName;
      saveScreenName(data.screenName);
    }
    if (data.seats?.[0]?.token) return jumpRecognized({ seats: data.seats });
    if (session) return resumeMatch();
    const slot = inProgressSolo(lockerCache);
    if (slot) return continueGame();
    titleScreen();
  } catch {
    titleScreen();
  }
}
async function resumeMatch() {
  try {
    match = await api(`/api/rooms/${session!.code}`);
    draft.era = match.era;
    draft.kind = match.mode === "mp" ? "mp" : "sp";
    if (match.mode === "mp") keepRoomQuery(session!.code);
    gameScreen();
    startLive();
    maybeNotesAlert(0);
    if (notesToast) gameScreen();
  } catch (err: any) {
    if (err?.status === 401 || err?.status === 404) {
      saveSession(null);
      localStorage.removeItem("warroom-last");
      flash = "That match is gone. Start a new one.";
      titleScreen();
      return;
    }
    flash = OFFLINE_ONLY ? "That match could not be loaded." : "Reconnecting…";
    if (match) { gameScreen(); startLive(); }
    else titleScreen();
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
function ordersLocked() {
  if (!match || match.winner) return !!match?.winner;
  if (iHaveSubmitted()) return true;
  if (spectating) return true;
  if (match.mode === "mp") return false;
  return !!aiTurn;
}
function actionCount() {
  return selected.filter((o) => o.type !== "choice").length;
}
function pipCount() {
  return Math.max(0, 3 - actionCount());
}
function unreadNotes() {
  const notes = match?.notes || [];
  return notes.filter((n: any) => (n.at || 0) > notesSeenAt && n.from !== session?.playerId).length;
}
function markNotesRead() {
  notesSeenAt = Date.now();
  notesToast = "";
  try { if (session?.code) localStorage.setItem(`warroom-notes-${session.code}`, String(notesSeenAt)); } catch { /* private */ }
}
function notesDrawerHtml() {
  if (!match || match.mode !== "mp") return "";
  const notes = match.notes || [];
  return `<aside class="notes-drawer ${notesOpen ? "open" : ""}" id="notesDrawer" aria-label="War Room notes">
    <div class="notes-head"><b>NOTES</b><button type="button" class="ghost" id="notesClose">CLOSE</button></div>
    <div class="notes-list">${notes.length ? notes.map((n: any) => `<p class="note ${n.kind || "player"}"><em>${n.name || "ROOM"}</em>${n.text}</p>`).join("") : `<p class="muted">No notes yet. Leave a short line for the other seat.</p>`}</div>
    <div class="notes-compose"><input id="notesInput" maxlength="140" placeholder="Short note" /><button type="button" id="notesSend">SEND</button></div>
  </aside>`;
}
async function sendNote() {
  const input = document.getElementById("notesInput") as HTMLInputElement | null;
  const text = (input?.value || "").trim();
  if (!text || !session) return;
  try {
    match = await api(`/api/rooms/${session.code}/notes`, { method: "POST", body: JSON.stringify({ text, token: session.token }) });
    if (input) input.value = "";
    markNotesRead();
    gameScreen();
  } catch { /* keep drawer */ }
}
function maybeNotesAlert(prevVersion = 0) {
  if (OFFLINE_ONLY) return;
  if (!match || match.mode !== "mp") return;
  try { notesSeenAt = Number(localStorage.getItem(`warroom-notes-${session?.code}`) || notesSeenAt || 0); } catch { /* ignore */ }
  const unread = unreadNotes();
  if (unread && (match.notesVersion || 0) > prevVersion) {
    notesToast = unread === 1 ? "YOU'VE GOT MAIL — 1 NOTE" : `YOU'VE GOT MAIL — ${unread} NOTES`;
    mailChime();
  }
}
async function broadcastLive(order: { type: string; target?: string; label?: string }) {
  if (!session || match?.mode !== "mp" || OFFLINE_ONLY) return;
  try {
    await api(`/api/rooms/${session.code}/live`, { method: "POST", body: JSON.stringify({ ...order, n: actionCount(), token: session.token }) });
  } catch { /* live cue is best-effort */ }
}
function applyRivalMoves() {
  if (!match || match.mode !== "mp") return;
  const moves = match.rivalMoves || [];
  const key = JSON.stringify(moves.map((m: any) => `${m.n}:${m.type}:${m.target}`));
  if (!moves.length || key === seenRivalMoves) return;
  seenRivalMoves = key;
  const last = moves[moves.length - 1];
  const actor = last.power || rivalNation()?.id || "";
  spectateFocus = { actor, target: last.target || "", headline: spectateHeadline(actor, last) };
  liveSpectateKey = key;
  if (last.target) {
    popPreview(last.type, last.target);
    drawArc(actor, last.target);
  }
}
function pipsHtml() {
  const left = match?.mode === "mp" && iHaveSubmitted() ? submittedPips : pipCount();
  return `<span class="pips action-pips" aria-label="Actions ${left}/3">${[0, 1, 2].map((i) => `<i class="${i < left ? "on" : "off"}"></i>`).join("")}<b>${left}/3</b></span>`;
}
function spectateBannerHtml() {
  const watching = spectating || (match?.mode === "mp" && iHaveSubmitted());
  if (!watching) return "";
  const actor = spectateFocus?.actor || rivalNation()?.id || "";
  return `<div class="spectate" id="spectateBanner">${actor ? nationMarks(actor, 36, 24, 36) : ""}<div><b>${actor ? displayName(actor) : "OPPONENT"}</b><span>${spectateFocus?.headline || "Opponent is moving"}</span></div></div>
    ${spectating ? `<button type="button" class="skip-ai" id="skipAi">SKIP >></button>` : ""}`;
}
function harvestHtml() {
  if (!match?.harvest) return "";
  const short: Record<string, string> = { treasury: "CASH", stability: "STAB", publicConfidence: "TRUST", industry: "IND", agriculture: "FARM", exports: "EXPORT", infrastructure: "INFRA", tradeAccess: "TRADE", debtPressure: "DEBT" };
  return `<div class="harvest-meters">${Object.entries(match.harvest).map(([k, v]) => `<span>${short[k] || k} ${v}</span>`).join("")}</div>`;
}
function phoneDockHtml(locked: boolean) {
  const moves = verbMoves();
  const answered = selected.find((o) => o.type === "choice");
  const crisis = match?.crisis
    ? `<div class="card crisiscard ${crisisFlip}"><p class="muted">${String(match.crisis.id || "").startsWith("dossier-") ? "SPY DOSSIER" : "CRISIS CARD"}</p>${crisisTitleHtml(match.crisis)}<p class="dilemma">${match.crisis.body}</p>${answered ? `<p class="answered">ANSWERED: ${answered.label}</p>` : ""}<div class="actions">${match.crisis.choices.map((c: any) => `<button class="action" data-choice="${c.id}" ${locked || answered ? "disabled" : ""}><b>${c.label}</b><span class="levers">${leverPills(c.hint)}</span></button>`).join("")}</div></div>`
    : "";
  const drawer = dockTab === "market"
    ? `${marketHtml() || `<p class="muted">Market opens in modern and Open World.</p>`}`
    : dockTab === "intel"
      ? `${harvestHtml()}${crisis}${needsCrisis() ? "" : `${intelHtml()}${resentmentHtml()}`}`
      : `${harvestHtml()}${commandStripHtml("dock-command")}`;
  const open = dockTab ? "open" : "";
  return `<div class="dock ${open}" id="phoneDock">
    <div class="dock-tabs">
      <button type="button" data-dock="actions" class="${dockTab === "actions" ? "active" : ""}">ACTIONS</button>
      <button type="button" data-dock="market" class="${dockTab === "market" ? "active" : ""}">MARKET</button>
      <button type="button" data-dock="intel" class="${dockTab === "intel" || needsCrisis() ? "active" : ""}">${periodMeter("INTEL")}</button>
      ${match?.winner ? "" : `<button type="button" class="pass-turn" id="dockPass" ${locked ? "disabled" : ""}>${locked ? "WAITING" : "PASS TURN"}</button>`}
    </div>
    <div class="dock-drawer">${drawer}</div>
  </div>`;
}
function stateCue() {
  if (!match || match.winner) return { cls: "", text: match?.winner ? "MATCH OVER" : "" };
  if (spectating || aiTurn) return { cls: "ai", text: "AI POWERS MOVING" };
  if (match.mode === "mp" && match.rivalJoined === false) return { cls: "wait", text: "WAITING FOR OPPONENT..." };
  if (match.mode === "mp" && iHaveSubmitted()) {
    const watchingLive = Array.isArray(match.rivalMoves) && match.rivalMoves.length > 0;
    return { cls: "wait", text: watchingLive ? "WATCHING OPPONENT TURN" : "WAITING FOR OPPONENT" };
  }
  if (Date.now() < confirmFlashUntil) return { cls: "confirm", text: "ACTION CONFIRMED" };
  if (needsCrisis()) return { cls: "crisis", text: "CRISIS CHOICE REQUIRED" };
  const used = actionCount();
  if (used > 0 && used < 3) return { cls: "next", text: `ORDER ${used + 1} OF 3 SAVED · PICK A COUNTRY OR PASS TURN · ${3 - used} ACTION${3 - used === 1 ? "" : "S"} LEFT — TAP A NATION` };
  return { cls: "", text: "YOUR TURN" };
}
function waitBanner() {
  if (!match || match.winner) return "";
  if (match.mode === "mp" && match.rivalJoined === false) return "WAITING FOR RIVAL TO JOIN";
  if (match.mode === "mp" && iHaveSubmitted()) return spectateFocus?.headline || "WATCHING OPPONENT TURN";
  if (spectating || aiTurn) return spectateFocus?.headline || "AI RESOLVING...";
  if (ordersLocked()) return "AI RESOLVING...";
  return "";
}
function waitCopy() {
  if (!match) return "";
  if (match.winner) return match.winner.text;
  if (boardNote) return boardNote;
  if (match.mode !== "mp") return "";
  if (match.rivalJoined === false) return "Waiting for your rival to join. Copy the invite link.";
  if (iHaveSubmitted()) return spectateFocus?.headline ? `Waiting. ${spectateFocus.headline}` : "Orders sealed. Waiting for the other player.";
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
  const stage = stageOf(focus);
  const crisisKey = match.crisis ? `${match.turn}:${match.crisis.id}` : "";
  crisisFlip = crisisKey && crisisKey !== crisisFlipKey ? "flipin" : "";
  crisisFlipKey = crisisKey;
  if (crisisFlip) sfx("crisis");
  if (needsCrisis() && isPhonePortrait() && dockTab !== "market" && dockTab !== "intel") dockTab = "intel";
  if (!pendingWildVote) {
    try {
      const raw = JSON.parse(localStorage.getItem("warroom-wild") || "null");
      if (raw?.code === session?.code && (raw.vote === "yes" || raw.vote === "no")) pendingWildVote = raw;
    } catch { pendingWildVote = null; }
  }
  if (pendingWildVote && match.wildcard && !match.myWildcardVote && !wildRetrying) {
    wildRetrying = true;
    void voteWildcard(pendingWildVote.vote).finally(() => { wildRetrying = false; });
  }
  const relation = focus.id === me.id ? "This is your country." : `${focus.name} is ${stage.label.toLowerCase()} right now.`;
  const headline = visibleHeadlines()[0] || "THE BOARD IS LISTENING.";
  const locked = ordersLocked();
  const cue = stateCue();
  applyRivalMoves();
  const watching = spectating || (match.mode === "mp" && iHaveSubmitted());
  document.body.classList.toggle("ai-turn", (locked && !match.winner && !watching) || spectating);
  document.body.classList.toggle("spectating", watching);
  document.body.classList.toggle("watching", watching);
  document.body.classList.toggle("turn-ready", !locked && !match.winner);
  document.body.classList.toggle("crisis-need", needsCrisis() && !locked);
  document.body.classList.toggle("action-confirm", Date.now() < confirmFlashUntil);
  app.innerHTML = `
    <div class="gameboard">
    <div class="top">
      <div>
        <button type="button" class="brand homebrand" id="homeLogo">WARROOM</button>
        <div class="you">${nationMarks(me.id, 28, 18, 28)} YOU ARE ${displayName(me.id)} · ${leaderName(me.id, eraNow())} · VS ${displayName(rival?.id || "")}</div>
      </div>
      <div class="top-actions chrome-zone">
        ${pipsHtml()}
        ${!OFFLINE_ONLY && match.mode === "mp" ? `<button type="button" class="ghost notes-toggle" id="notesToggle" aria-label="Room log">NOTES${unreadNotes() ? `<i class="unread">${unreadNotes()}</i>` : ""}</button>` : ""}
        <button type="button" class="ghost" id="sfxToggle">${isMuted() ? "MUTED" : "MUTE"}</button>
        ${match.winner ? `<button class="primary" id="quickRematch">QUICK REMATCH</button>` : `<button class="ghost" id="quickRematch">QUICK REMATCH</button>`}
        <button class="ghost" id="leave" aria-label="Leave">MATCHES</button>
      </div>
    </div>
    <div class="state-banner ${cue.cls}" id="stateBanner">${cue.text}</div>
    ${waitBanner() ? `<div class="ai-banner" id="aiBanner">${waitBanner()}</div>` : ""}
    <div class="ticker"><span>${headline} · TURN ${match.turn} · ${rival ? stageOf(rival).label + " WITH " + displayName(rival.id) : "WAITING"}</span></div>
    <div class="ticker-pills"><button type="button" data-ticker="mixed">MIXED</button><button type="button" data-ticker="world">WORLD NEWS</button><button type="button" data-ticker="sports">SPORTS &amp; CULTURE</button><button type="button" data-ticker="unconfirmed">UNCONFIRMED</button></div>
    <div class="chatter-lane"><div class="chatter" id="chatterTicker">${match.chatter || chatterLine({ tension: match.tension || 0, mood: match.worldMood, turn: match.turn || 1, shark: !!match.shark })}</div></div>
    <div class="hud">
      <b>${match.winner ? "MATCH OVER" : (!locked && !spectating && !aiTurn ? "YOUR TURN" : cue.text)}</b>
      <b>TURN ${match.turn}</b>
      ${pipsHtml()}
      <b>${match.shark ? "🦈 SHARK MODE" : match.worldMood || "BUSINESS AS USUAL"}</b>
      ${match.mode === "mp" ? `<b>ROOM ${match.code}</b>` : ""}
      ${match.winner ? "" : `<button type="button" class="pass-turn" id="passTurn" ${locked ? "disabled" : ""}>${locked ? "WAITING" : "PASS TURN"}</button>`}
    </div>
    ${victoryHtml()}
    ${match.winner && (match.debugLine || finishedDebugLine(match.debugPrefs)) ? `<p class="debug-endline">${match.debugLine || finishedDebugLine(match.debugPrefs)}</p>` : ""}
    ${armyChipsHtml()}
    ${sharkBannerHtml()}
    ${contagionBannerHtml()}
    ${focusBannerHtml()}
    ${allyPromptHtml()}
    ${nukePromptHtml()}
    ${stationModalHtml()}
    <div class="map-wrap" id="mapBox">${mapBoardHtml(era, me.id)}${spectateBannerHtml()}</div>
    ${phoneDockHtml(locked)}
    <div class="deck">
    ${resentmentHtml()}
    ${govHtml()}
    <div class="desk-tabs">
      <button type="button" data-desk="market" class="${deskTab === "market" ? "active" : ""}">MARKET</button>
      <button type="button" data-desk="intel" class="${deskTab === "intel" ? "active" : ""}">${periodMeter("INTEL")}</button>
    </div>
    ${deskTab === "market" ? marketHtml() : ""}
    ${deskTab === "intel" ? intelHtml() : ""}
    ${commandStripHtml()}
    <div class="endrow"><button id="statsToggle">${showStats ? "HIDE STATS" : "STATS"}</button></div>
    ${showStats ? `<div class="card focuscard" style="margin:0 12px">
      <h3>${nationMarks(focus.id, 36, 24, 32)} ${focus.name} · ${leaderName(focus.id, eraNow())}</h3>
      <p class="stage" style="color:${stage.color}">${stage.label}</p>
      <p class="icons">${conditionIcons(focus)}</p>
      <p class="muted">${armyLabel(focus)} active · ${relation}</p>
      ${barRow(periodMeter("LEGITIMACY"), focus.legitimacy ?? 50, "gold")}
      ${barRow("INDUSTRY", focus.industry ?? 50, "green")}
      ${barRow(periodMeter("TREASURY"), focus.treasury ?? 50, "gold")}
      <p class="muted">${focus.hidden?.length ? "Hidden: " + focus.hidden.join(", ") : "No hidden condition is confirmed. Audit if something feels off."}</p>
    </div>` : ""}
    ${counterHtml()}
    ${harvestHtml()}
    ${duelHtml()}
    ${ambientHtml()}
    ${match.patch4e?.warning ? `<p class="flash">${match.patch4e.warning}</p>` : ""}
    ${match.patch4e?.reveal?.length ? `<div class="alleged-basis"><p class="muted">FINALE CHOICES</p>${match.patch4e.reveal.map((row: any) => `<p>${row.power}: ${row.label}</p>`).join("")}</div>` : ""}
    ${match.crisis ? `<div class="card crisiscard ${crisisFlip}" style="margin:8px 12px"><p class="muted">${String(match.crisis.id || "").startsWith("dossier-") ? "SPY DOSSIER" : "CRISIS CARD"}</p>${crisisTitleHtml(match.crisis)}<p class="dilemma">${match.crisis.body}</p>${allegedBasisHtml()}${selected.find((o) => o.type === "choice") ? `<p class="answered">ANSWERED: ${selected.find((o) => o.type === "choice")?.label}</p>` : ""}<div class="actions">${match.crisis.choices.map((c: any) => `<button class="action" data-choice="${c.id}" ${locked || selected.some((o) => o.type === "choice") ? "disabled" : ""}><b>${c.label}</b><span class="levers">${leverPills(c.hint)}</span></button>`).join("")}</div></div>` : ""}
    <div class="slots">${[0, 1, 2].map((i) => `<div class="slot ${selected[i] ? "filled" : ""}">${selected[i] ? labelOf(selected[i]) : "Order " + (i + 1)}</div>`).join("")}</div>
    ${match.winner ? `<div class="endrow"><button class="primary" id="rematch">PLAY AGAIN</button><button class="primary" id="quickRematchDeck">QUICK REMATCH</button></div>` : ""}
    <p class="muted" id="wait" style="margin:0 12px 12px">${waitCopy()}</p>
    ${match.mode === "mp" ? `<div class="card share" style="margin:0 12px 12px"><p>Room <b>${match.code}</b></p><button class="primary" id="copy">Copy Invite Link</button><button class="ghost" id="copyTurn">Copy turn link</button></div>` : ""}
    </div>
    ${wildcardModalHtml()}
    ${OFFLINE_ONLY ? "" : notesDrawerHtml()}
    ${!OFFLINE_ONLY && notesToast ? `<div class="mail-toast" id="mailToast">${notesToast}</div>` : ""}
    </div>`;
  document.getElementById("leave")!.onclick = () => { leaveMatch(); };
  document.getElementById("notesToggle")?.addEventListener("click", () => {
    notesOpen = !notesOpen;
    if (notesOpen) markNotesRead();
    sfx("tap");
    gameScreen();
  });
  document.getElementById("notesClose")?.addEventListener("click", () => { notesOpen = false; gameScreen(); });
  document.getElementById("notesSend")?.addEventListener("click", () => { void sendNote(); });
  document.getElementById("mailToast")?.addEventListener("click", () => { notesToast = ""; notesOpen = true; markNotesRead(); gameScreen(); });
  document.getElementById("sfxToggle")?.addEventListener("click", () => {
    unlockAudio();
    setMuted(!isMuted());
    if (!isMuted()) sfx("tap");
    gameScreen();
  });
  document.getElementById("homeLogo")?.addEventListener("click", () => { clearRoomQuery(); titleScreen(); });
  mountDebugChrome({
    host: !(match.mode === "mp" && session?.playerId === "p2"),
    inMatch: true,
    onKillSwitch: (prefs) => { void pushDebugSwitches(prefs); },
  });
  document.getElementById("statsToggle")?.addEventListener("click", () => { showStats = !showStats; sfx("tap"); gameScreen(); });
  document.getElementById("passTurn")?.addEventListener("click", () => { void passTurn(); });
  document.getElementById("dockPass")?.addEventListener("click", () => { void passTurn(); });
  document.querySelectorAll("[data-dock]").forEach((b) => b.addEventListener("click", () => {
    const next = ((b as HTMLElement).dataset.dock as typeof dockTab) || "actions";
    dockTab = dockTab === next ? null : next;
    sfx("tap");
    gameScreen();
  }));
  document.getElementById("skipAi")?.addEventListener("click", () => { spectateSkip = true; });
  document.querySelectorAll("[data-ticker]").forEach((b) => b.addEventListener("click", () => {
    if (!match) return;
    match.tickerChannel = (b as HTMLElement).dataset.ticker;
    gameScreen();
  }));
  bindVoices(app);
  document.getElementById("rematch")?.addEventListener("click", rematch);
  document.getElementById("quickRematch")?.addEventListener("click", rematch);
  document.getElementById("quickRematchDeck")?.addEventListener("click", rematch);
  document.getElementById("copy")?.addEventListener("click", () => copyInvite());
  document.getElementById("copyTurn")?.addEventListener("click", () => copyTurnLink());
  bindMapPicks(app);
  bindCommand(app);
  bindStrikeYard(app);
  renderPad();
  bindDeluxe();
  bindAshlineUi();
  bindMapCamera();
  document.getElementById("worldReset")?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    resetWorldView();
  });
  paintPops();
  if (pulseNation) {
    const stamp = pulseNation;
    window.setTimeout(() => { if (pulseNation === stamp) pulseNation = null; }, 900);
  }
  rememberStages();
  app.querySelectorAll("[data-ord], [data-quick]").forEach((b) => b.addEventListener("click", () => addOrder((b as HTMLElement).dataset.ord || (b as HTMLElement).dataset.quick!)));
  app.querySelectorAll("[data-choice]").forEach((b) => b.addEventListener("click", () => {
    if (ordersLocked() || selected.some((o) => o.type === "choice")) return;
    const choice = { type: "choice", choiceId: (b as HTMLElement).dataset.choice, cardId: match.crisis.id, label: (b as HTMLElement).querySelector("b")?.textContent || "Crisis choice" };
    selected = [...selected.filter((o) => o.type !== "choice"), choice];
    boardNote = "";
    confirmFlashUntil = Date.now() + 800;
    sfx("crisis");
    closeActionMenus();
    gameScreen();
    snapBackAfterAction();
    maybeAutoEnd();
  }));
  if (!spectating) maybeBattle();
  paintAttractBanner();
}

function commandHtml(_era: string, _land: string, _pins: string) {
  return commandStripHtml();
}
function paintFocusChip() {
  const chip = document.getElementById("focusChip");
  if (chip) chip.outerHTML = focusBannerHtml();
}
function paintHoverTip(ev?: PointerEvent) {
  // TODO(DELUXE-PASS-2): hover chip also shows leader portrait, actor/bloc, and state label.
  let tip = document.getElementById("hoverTip");
  if (!hoverCountry || !match) {
    tip?.remove();
    return;
  }
  if (!tip) {
    tip = document.createElement("div");
    tip.id = "hoverTip";
    tip.className = "hover-tip";
    document.getElementById("mapBox")?.appendChild(tip);
  }
  const hoverNation = match.nations.find((n: any) => n.id === hoverCountry);
  const badge = hoverNation ? stageOf(hoverNation).label : "MAP";
  const flag = hasRealFlag(hoverCountry, eraNow()) ? flagSvg(hoverCountry, 42, 28) : "";
  tip.innerHTML = `${flag}${faceSvg(hoverCountry, 36)}<div><b>${displayName(hoverCountry)}</b><small>${leaderName(hoverCountry, eraNow())}</small><em class="rel-badge">${badge}</em></div>`;
  const box = document.getElementById("mapBox")?.getBoundingClientRect();
  if (box && ev) {
    tip.style.left = `${Math.min(box.width - 220, Math.max(8, ev.clientX - box.left + 14))}px`;
    tip.style.top = `${Math.min(box.height - 72, Math.max(8, ev.clientY - box.top + 14))}px`;
  }
}
function bindVoices(root: ParentNode) {
  root.querySelectorAll("[data-voice]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      unlockAudio();
      voiceBlip((el as HTMLElement).dataset.voice || "");
    });
  });
}
function bindMapPicks(root: ParentNode) {
  root.querySelectorAll("[data-n]").forEach((el) => {
    el.addEventListener("pointerenter", (ev) => {
      sfx("hover");
      const id = (el as HTMLElement).dataset.n;
      if (!id || !match) return;
      hoverCountry = id;
      paintFocusChip();
      paintHoverTip(ev as PointerEvent);
    });
    el.addEventListener("pointermove", (ev) => {
      if (!hoverCountry) return;
      paintHoverTip(ev as PointerEvent);
    });
    el.addEventListener("pointerleave", () => {
      hoverCountry = null;
      paintFocusChip();
      paintHoverTip();
    });
    el.addEventListener("click", (ev) => {
      if (suppressMapClick) { suppressMapClick = false; return; }
      const now = Date.now();
      const pe = ev as MouseEvent;
      if (now - lastMapTap < 300 && Math.hypot(pe.clientX - lastMapTapX, pe.clientY - lastMapTapY) < 28 && !isWorldView()) {
        lastMapTap = 0;
        resetWorldView();
        return;
      }
      lastMapTap = now;
      lastMapTapX = pe.clientX;
      lastMapTapY = pe.clientY;
      const id = (el as HTMLElement).dataset.n;
      if (ordersLocked()) return;
      if (id && nationById(id)) {
        pickedCountry = id;
        hoverCountry = id;
        pending = null;
        previewMove = null;
        zoomToNation(id);
        anthem(id, eraNow());
        gameScreen();
      }
    });
  });
}
function bindMapCamera() {
  const box = document.getElementById("mapBox");
  const dock = document.getElementById("phoneDock");
  dock?.addEventListener("pointerdown", (e) => e.stopPropagation());
  dock?.addEventListener("touchstart", (e) => e.stopPropagation(), { passive: true });
  if (!box) return;
  box.addEventListener("pointerdown", (e) => {
    if ((e.target as HTMLElement | null)?.closest("button, .dock, #phoneDock")) return;
    if (mapView.w >= MAP_W * 0.98) return;
    mapPan = { x: e.clientX, y: e.clientY, vx: mapView.x, vy: mapView.y, moved: false };
    try { box.setPointerCapture(e.pointerId); } catch { /* capture is optional */ }
  });
  box.addEventListener("pointermove", (e) => {
    if (!mapPan) return;
    const dx = e.clientX - mapPan.x;
    const dy = e.clientY - mapPan.y;
    if (!mapPan.moved && Math.hypot(dx, dy) < 8) return;
    mapPan.moved = true;
    suppressMapClick = true;
    const rect = box.getBoundingClientRect();
    mapView = clampView({
      x: mapPan.vx - (dx / Math.max(1, rect.width)) * mapView.w,
      y: mapPan.vy - (dy / Math.max(1, rect.height)) * mapView.h,
      w: mapView.w,
      h: mapView.h,
    });
    paintMapView();
  });
  const endPan = () => { mapPan = null; };
  box.addEventListener("pointerup", endPan);
  box.addEventListener("pointercancel", endPan);
  box.addEventListener("wheel", (e) => {
    e.preventDefault();
    if (e.deltaY < 0) {
      if (isWorldView()) toggleZoomIn();
    } else if (!isWorldView()) {
      toggleZoomOut();
    }
  }, { passive: false });
  const dist = (touches: TouchList) => Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
  box.addEventListener("touchstart", (e) => {
    if (e.touches.length === 2) pinchDist = dist(e.touches);
  }, { passive: true });
  box.addEventListener("touchmove", (e) => {
    if (e.touches.length !== 2 || !pinchDist) return;
    e.preventDefault();
    const next = dist(e.touches);
    if (next > pinchDist * 1.16) {
      pinchDist = next;
      if (isWorldView()) toggleZoomIn();
    } else if (next < pinchDist * 0.86) {
      pinchDist = next;
      if (!isWorldView()) toggleZoomOut();
    }
  }, { passive: false });
  box.addEventListener("touchend", () => { pinchDist = 0; }, { passive: true });
}
function bindCommand(root: ParentNode) {
  root.querySelectorAll("[data-verb]").forEach((b) => b.addEventListener("click", () => {
    if (ordersLocked()) return;
    verb = ((b as HTMLElement).dataset.verb as typeof verb) || null;
    setMood(verb === "attack" || verb === "covert" ? "pressure" : "help");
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
      if (ordersLocked() || commitBusy || (lastCommitKey === type && Date.now() - lastCommitAt < 350)) return;
      lastCommitAt = Date.now();
      lastCommitKey = type;
      const label = (b as HTMLElement).dataset.label!;
      sfxForMove(type, mapMood === "pressure");
      if (verb === "build") addOrder(type, label, youNation()?.id);
      else queueOrder(type, label);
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
    if (isBattleOrder(type, target, youNation()?.id)) openForecast(type, label, target);
    else addOrder(type, label, target);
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
  if (!wrap || !actions || !match || screen !== "game") {
    if (wrap) wrap.innerHTML = "";
    if (actions) actions.innerHTML = "";
    const padDeluxe = document.getElementById("padDeluxe");
    if (padDeluxe) padDeluxe.innerHTML = "";
    return;
  }
  const era = match.era || "modern";
  const land = landMarkup(era, youNation().id);
  const pins = countryPins(era);
  wrap.classList.toggle("dark", mapMood === "pressure");
  wrap.innerHTML = era === "revwar" ? revwarBoardHtml() : `<svg class="map" viewBox="0 0 ${MAP_W} ${MAP_H}"><rect width="${MAP_W}" height="${MAP_H}" fill="${mapMood === "help" ? "#0b3a5b" : "#1a0608"}"></rect>${mapGrid()}${land}${pins}</svg>`;
  const padStand = document.getElementById("padStand");
  if (padStand) padStand.innerHTML = `${standingHtml()}${focusBannerHtml()}`;
  const moves = verbMoves();
  actions.innerHTML = moves.length ? moveButtons(moves).replaceAll("<button ", ordersLocked() ? "<button disabled " : "<button ") : `<p class="muted">Pick ATTACK, BUILD, DEAL, or COVERT.</p>`;
  document.getElementById("padMore")?.remove();
  const padDeluxe = document.getElementById("padDeluxe");
  if (padDeluxe) {
    padDeluxe.innerHTML = `${resentmentHtml()}${govHtml()}${intelHtml()}${marketHtml()}`;
  }
  const crisisBox = document.getElementById("padCrisis");
  if (crisisBox) {
    const answeredPad = selected.find((o) => o.type === "choice");
    crisisBox.innerHTML = match.crisis
      ? `<div class="card crisiscard ${crisisFlip}"><p class="muted">${String(match.crisis.id || "").startsWith("dossier-") ? "SPY DOSSIER" : "CRISIS CARD"}</p>${crisisTitleHtml(match.crisis)}<p class="dilemma">${match.crisis.body}</p>${answeredPad ? `<p class="answered">ANSWERED: ${answeredPad.label}</p>` : ""}<div class="actions">${match.crisis.choices.map((c: any) => `<button class="action" data-choice="${c.id}" ${answeredPad ? "disabled" : ""}><b>${c.label}</b><span class="levers">${leverPills(c.hint)}</span></button>`).join("")}</div></div>`
      : "";
    crisisBox.querySelectorAll("[data-choice]").forEach((b) => b.addEventListener("click", () => {
      if (ordersLocked() || selected.some((o) => o.type === "choice")) return;
      const choice = { type: "choice", choiceId: (b as HTMLElement).dataset.choice, cardId: match.crisis.id, label: (b as HTMLElement).querySelector("b")?.textContent || "Crisis choice" };
      selected = [...selected.filter((o) => o.type !== "choice"), choice];
      boardNote = "";
      confirmFlashUntil = Date.now() + 800;
      sfx("crisis");
      closeActionMenus();
      gameScreen();
      snapBackAfterAction();
      maybeAutoEnd();
    }));
  }
  const slots = document.getElementById("padSlots");
  if (slots) {
    slots.innerHTML = [0, 1, 2].map((i) => `<div class="slot ${selected[i] ? "filled" : ""}">${selected[i] ? labelOf(selected[i]) : "Order " + (i + 1)}</div>`).join("");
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
    keyEnd.textContent = iHaveSubmitted() ? "WAITING" : "PASS TURN";
  }
  document.querySelectorAll("#pad [data-verb]").forEach((b) => b.classList.toggle("active", (b as HTMLElement).dataset.verb === verb));
  bindMapPicks(wrap);
  bindCommand(document.getElementById("pad")!);
  bindStrikeYard(document.getElementById("pad")!);
  bindVoices(document.getElementById("phoneDock") || document);
}
function isAllyOf(id: string) {
  const me = youNation();
  const them = match?.nations.find((n: any) => n.id === id);
  if (!me || !them || me.id === them.id) return false;
  return !!(me.allies?.includes(them.id) || them.allies?.includes(me.id));
}
const KINETIC = new Set(["strike", "air", "blockade", "amphibious", "drones", "missile", "navy", "airstrike", "sof", "cyberwar", "artillery"]);
function unitWord(kind: string, era = match?.era || "modern") {
  if (era === "ufo1947") return kind === "airstrike" ? "JETS" : kind === "blockade" ? "SAUCERS" : "CREW";
  if (era === "revwar") return kind === "blockade" ? "SHIPS" : kind === "drones" ? "CAVALRY" : "REGIMENTS";
  if (kind === "airstrike") return era === "ww2" ? "PLANES" : "JETS";
  if (kind === "blockade") return era === "ww2" ? "FLEETS" : "NAVY";
  if (kind === "drones") return era === "ww2" ? "SUBS" : "DRONES";
  if (kind === "missile") return "MISSILES";
  return era === "ww2" ? "ARMOR" : "ARMOR";
}
function forecastUnitsHtml(n: any, kind: string, commitCount?: number) {
  if (!n) return "";
  const troops = Math.round(n.troops || 0);
  const field = kind === "airstrike" || kind === "air" ? "air" : kind === "blockade" || kind === "navy" ? "navy" : kind === "drones" ? "drones" : kind === "missile" ? "missiles" : "army";
  const kit = Math.round(n[field] || 0);
  const committed = commitCount != null ? ` · COMMIT ${commitCount}` : "";
  return `<div class="forces"><span>TROOPS ${troops}</span><span>${unitWord(kind)} ${kit}${committed}</span></div>`;
}
function clearForecast() {
  battleForecast = null;
  document.querySelectorAll(".forecast").forEach((el) => el.remove());
}
function openForecast(type: string, label: string, target: string) {
  battleForecast = { type, label, target };
  allyPrompt = null;
  paintForecast();
}
function paintForecast() {
  document.querySelectorAll(".forecast").forEach((el) => el.remove());
  if (!battleForecast || !match) return;
  const me = youNation();
  const foe = match.nations.find((n: any) => n.id === battleForecast!.target);
  if (!me || !foe) return;
  const kind = battleKindFor(battleForecast.type);
  const small = forecastBattle(me, foe, kind, "standard", "small");
  const medium = forecastBattle(me, foe, kind, "standard", "medium");
  const allin = forecastBattle(me, foe, kind, "allout", "allin");
  const overlay = document.createElement("div");
  overlay.className = "forecast";
  overlay.innerHTML = `<div class="forecast-card" role="dialog" aria-label="Battle forecast">
    <p class="muted">BATTLE FORECAST · ${battleForecast.label}</p>
    <div class="forecast-split">
      <div class="battle-side">${nationMarks(me.id, 64, 42, 56)}<h3>${displayName(me.id)}</h3><p class="leader-name">${leaderName(me.id, eraNow())}</p>${forecastUnitsHtml(me, battleForecast.type === "drones" || battleForecast.type === "missile" ? battleForecast.type : kind, medium.attackerCommit)}<div class="ubar"><i style="width:${medium.attackerHp}%"></i></div></div>
      <div class="forecast-odds ${medium.odds.toLowerCase()}"><b>${medium.odds}</b><span>YOU ${medium.attackerHp} · THEM ${medium.defenderHp}</span></div>
      <div class="battle-side foe">${nationMarks(foe.id, 64, 42, 56)}<h3>${displayName(foe.id)}</h3><p class="leader-name">${leaderName(foe.id, eraNow())}</p>${forecastUnitsHtml(foe, battleForecast.type === "drones" || battleForecast.type === "missile" ? battleForecast.type : kind, medium.defenderCommit)}<div class="ubar foe"><i style="width:${medium.defenderHp}%"></i></div></div>
    </div>
    <p class="forecast-loss">EXPECTED LOSSES · YOU -${medium.attackerTroopsLost} / ${medium.attackerUnitLost} ${unitWord(kind)} · THEM -${medium.defenderTroopsLost}</p>
    <div class="forecast-btns">
      ${eraNow() === "revwar"
        ? clashOrders(kind).map((o) => `<button type="button" data-clash="${o.id}">${o.label}<span>${o.hint}</span></button>`).join("")
        : `<button type="button" data-commit="small">SMALL<span>${small.odds} · commit ${small.attackerCommit} · lose about ${small.attackerTroopsLost}.</span></button>
      <button type="button" data-commit="medium">MEDIUM<span>${medium.odds} · commit ${medium.attackerCommit} · lose about ${medium.attackerTroopsLost}.</span></button>
      <button type="button" data-commit="allin" class="warstrike">ALL-IN<span>${allin.odds} · commit ${allin.attackerCommit} · lose about ${allin.attackerTroopsLost}.</span></button>`}
      <button type="button" data-waveoff>WAVE OFF / DELEGATE</button>
      <button type="button" data-cancel>CANCEL</button>
    </div>
  </div>`;
  document.getElementById("shell")!.appendChild(overlay);
  overlay.querySelector("[data-cancel]")?.addEventListener("click", (e) => {
    e.stopPropagation();
    clearForecast();
    sfx("undo");
  });
  overlay.querySelector("[data-waveoff]")?.addEventListener("click", (e) => {
    e.stopPropagation();
    const pick = battleForecast;
    clearForecast();
    if (pick) addOrder(pick.type, pick.label, pick.target, "standard", "medium");
  });
  overlay.querySelectorAll("[data-clash]").forEach((b) => b.addEventListener("click", (e) => {
    e.stopPropagation();
    const order = (b as HTMLElement).dataset.clash || "hold";
    const pick = battleForecast;
    clearForecast();
    if (pick) void playTacticalClash(order, pick);
  }));
  overlay.querySelectorAll("[data-commit]").forEach((b) => b.addEventListener("click", (e) => {
    e.stopPropagation();
    const commit = (((b as HTMLElement).dataset.commit || "medium") as CommitSize);
    const stance = commit === "allin" ? "allout" : "standard";
    const pick = battleForecast;
    clearForecast();
    if (pick) {
      anthem(youNation()?.id || "", eraNow());
      addOrder(pick.type, pick.label, pick.target, stance, commit);
    }
  }));
}
function queueOrder(type: string, label?: string, targetOverride?: string) {
  const me = youNation();
  const target = targetOverride || pickedCountry || rivalNation()?.id;
  if (type === "nuke" && target) {
    nukePrompt = { target, label: label || "NUCLEAR LAUNCH" };
    gameScreen();
    return;
  }
  if (isBattleOrder(type, target, me?.id) && target && me && isAllyOf(target)) {
    allyPrompt = { type, label: label || type, target };
    gameScreen();
    return;
  }
  if (isBattleOrder(type, target, me?.id) && target && me) {
    openForecast(type, label || type, target);
    return;
  }
  addOrder(type, label, target);
}
function addOrder(type: string, label?: string, targetOverride?: string, stance?: "standard" | "allout", commit?: CommitSize) {
  // TODO(FEATURE-VAULT): 3-selection then undo streak — queue up to 3 planned orders, allow undo before commit, then lock the streak. Saved for a future tactical mode. Current rule: every action commits immediately (set in stone).
  if (ordersLocked()) return;
  allyPrompt = null;
  const target = targetOverride || pickedCountry || rivalNation()?.id;
  if (actionCount() >= 3) {
    boardNote = "THREE ORDERS MAX";
    closeActionMenus();
    gameScreen();
    return;
  }
  boardNote = "";
  selected.push({ type, target, label, stance, commit });
  pending = null;
  previewMove = null;
  confirmFlashUntil = Date.now() + 800;
  sfx("pip");
  if (target) popPreview(type, target);
  closeActionMenus();
  gameScreen();
  document.querySelectorAll(".action-pips i.on").forEach((el, i, all) => {
    if (i === all.length - 1) el.classList.add("drop");
  });
  if (target && youNation()) drawArc(youNation().id, target);
  if (mapMood === "pressure" || KINETIC.has(type)) shake(true);
  void broadcastLive({ type, target, label });
  snapBackAfterAction();
  maybeAutoEnd();
}
function maybeAutoEnd() {
  if (actionCount() >= 3 && !needsCrisis() && !ordersLocked() && !endingTurn) {
    window.setTimeout(() => {
      if (actionCount() >= 3 && !needsCrisis() && !ordersLocked() && !endingTurn) void endTurn();
    }, 1180);
  }
}
async function passTurn() {
  await endTurn(true);
}
function labelOf(order: any) {
  if (order.label) return order.label;
  if (order.type === "choice") return match.crisis?.choices.find((c: any) => c.id === order.choiceId)?.label || "Crisis choice";
  return [...HELP_MOVES, ...INFLUENCE_MOVES, ...PRESSURE_MOVES, ...WW2_LIGHT, ...WW2_DARK, ...REV_LIGHT, ...REV_DARK, ...ACTIONS].find((a: any) => a.type === order.type)?.label || order.type;
}
function turnShareText() {
  return `WarRoom turn ready. Room ${match.code}\n${roomInviteUrl(match.code)}\nYour move.`;
}
async function copyInvite() {
  await navigator.clipboard.writeText(roomInviteUrl(match.code));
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
  aiTurn = false;
  document.body.classList.remove("ai-turn", "resolving");
  battleShown = "";
  newsHeard = "";
  pending = null;
  gameScreen();
}

function majorPowerIds() {
  const me = youNation()?.id;
  const fromChoices = (match?.powerChoices || []).map((p: { id: string }) => p.id);
  const ids = (fromChoices.length ? fromChoices : ["usa", "prc", "rus", "eu", "india", "jpn", "isr"]).filter((id: string) => id && id !== me);
  const rival = rivalNation()?.id;
  if (rival && !ids.includes(rival)) ids.unshift(rival);
  return ids.slice(0, 6);
}
function spectateHeadline(power: string, order?: { type?: string; target?: string; label?: string }) {
  const who = (match?.nations.find((n: any) => n.id === power)?.short || power).toUpperCase();
  const type = order?.type || "";
  const foe = order?.target ? displayName(order.target) : displayName(rivalNation()?.id || "");
  const lines: Record<string, string> = {
    blockade: "Blockaded Trade Route",
    navy: "Deployed Carrier Group",
    strike: "Launched Ground Offensive",
    air: "Opened Air Corridor Strike",
    sanction: "Froze Rival Settlements",
    invest: "Poured Credit Into Factories",
    aid: "Shipped Emergency Aid",
    grain: "Opened Grain Lanes",
    intel: "Audited The Board",
    negotiate: "Offered Talks",
    drones: "Launched Drone Pressure",
    cyberwar: "Hit Rival Grids",
    choice: "Answered The Crisis",
  };
  return `${who} — ${lines[type] || order?.label || `Moved on ${foe}`}`;
}
function flavorOrder(power: string, turn: number) {
  const types = ["invest", "aid", "navy", "intel", "negotiate", "grain"];
  const type = types[(turn + power.length) % types.length];
  const target = power === rivalNation()?.id ? youNation()?.id : rivalNation()?.id;
  return { type, target, label: type.toUpperCase() };
}
async function playAiSpectate() {
  if (!match || match.mode === "mp" || attract) return;
  spectating = true;
  spectateSkip = false;
  aiTurn = true;
  zoomToNation(null);
  pickedCountry = null;
  recap = false;
  gameScreen();
  const majors = majorPowerIds();
  for (const power of majors) {
    if (spectateSkip) break;
    const seat = match.lastOrders?.find((s: any) => s.power === power);
    const order = seat?.orders?.[0] || flavorOrder(power, match.turn || 1);
    spectateFocus = { actor: power, target: order.target || "", headline: spectateHeadline(power, order) };
    gameScreen();
    sfxForMove(order.type || "invest", ["strike", "air", "navy", "blockade", "drones"].includes(order.type || ""));
    if (order.target) drawArc(power, order.target);
    await new Promise((r) => window.setTimeout(r, 650));
  }
  spectateFocus = null;
  spectating = false;
}
async function showTurnResult() {
  resolvingTurn = true;
  const key = `${match.turn}-${(match.headlines || [])[0] || ""}`;
  if (consequencePlayed !== key) {
    consequencePlayed = key;
    recap = false;
    await playAiSpectate();
    gameScreen();
    document.body.classList.add("resolving");
    const me = youNation();
    const rival = rivalNation();
    if (me && rival) drawArc(me.id, rival.id);
    if (match.battle) { shake(true); await maybeBattle(); }
    else shake(false);
    await new Promise((r) => window.setTimeout(r, match.battle ? 120 : 400));
    document.body.classList.remove("resolving");
  }
  if (match.battle) {
    recap = false;
    aiTurn = false;
    spectating = false;
    document.body.classList.remove("ai-turn", "resolving", "spectating");
    gameScreen();
    paintUnitDeltas();
    sfx("yourturn");
    return;
  }
  recap = true;
  recapScreen();
}
function paintUnitDeltas() {
  const me = youNation();
  if (!me?.unitSnap) return;
  const chips = chipsFor(me, match?.era || "modern", { own: true, intel: 100 });
  livePops = chips.filter((c) => c.delta).map((c) => ({
    id: me.id,
    text: `${c.delta! > 0 ? "+" : ""}${c.delta} ${c.label}`,
    good: (c.delta || 0) > 0,
  }));
  paintPops();
  if (chips.some((c) => c.delta)) sfx(chips.some((c) => (c.delta || 0) < 0) ? "boom" : "confirm");
}
function resentmentHtml() {
  if (!match?.resentment) return "";
  return `<div class="resent" role="status"><b>SECRET RESENTMENT</b><span>${match.resentment}</span></div>`;
}
function govHtml() {
  if (!match?.govSwitch || !match.govTypes?.length) return "";
  const open = extras.some((o) => o.type === "regime");
  return `<div class="govbox"><button type="button" data-gov-toggle>GOV</button>${open ? `<div class="govlist">${match.govTypes.map((g: { id: string; label: string }) => `<button type="button" data-gov="${g.id}">${g.label}</button>`).join("")}</div>` : ""}</div>`;
}
function wildcardHtml() {
  return wildcardModalHtml();
}
function wildcardModalHtml() {
  if (!match) return "";
  const reveal = match.lastWildcardReveal;
  const card = match.wildcard;
  const revealKey = reveal ? `${reveal.title}|${reveal.who}|${reveal.result}` : "";
  const showReveal = reveal && wildRevealDismissed !== revealKey;
  if (!card && !showReveal) return "";
  if (showReveal && !card) {
    if (!wildRevealAt) wildRevealAt = Date.now();
    return `<div class="wild-modal" role="dialog" aria-label="Wildcard table reveal">
      <div class="wild-card reveal">
        <p class="muted">TABLE REVEAL</p>
        <h3>${reveal.title}</h3>
        <p class="wild-who">${reveal.who}</p>
        <p><b>${reveal.result}</b></p>
        <p>${reveal.flavor || ""}</p>
        <button type="button" class="primary" data-wild-close>BACK TO THE TABLE</button>
      </div>
    </div>`;
  }
  if (!card) return "";
  const voted = match.myWildcardVote;
  const waiting = match.wildcardWaiting || (voted && match.mode === "mp");
  return `<div class="wild-modal" role="dialog" aria-label="Wildcard showdown">
    <div class="wild-card wildcard">
      <p class="muted">WILDCARD SHOWDOWN</p>
      <h3>${card.title}</h3>
      <p>${card.body}</p>
      ${voted
        ? `<b>${waiting ? "SEALED — WAITING FOR THE TABLE" : `YOUR VOTE: ${String(voted).toUpperCase()}`}</b>`
        : `<div class="ally-btns"><button type="button" data-wild="yes">YES</button><button type="button" data-wild="no">NO</button></div>`}
    </div>
  </div>`;
}
function intelHtml() {
  if (!match || (match.era !== "modern" && match.era !== "openworld" && match.era !== "coldwar")) {
    return `<div class="intelbox"><b>INTEL</b><p class="muted">Dossiers open in modern, Cold War, and Open World.</p></div>`;
  }
  const pack = match.dossiers || { unlocked: [], locked: 15 };
  const open = (pack.unlocked || []).filter((d: any) => !d.resolved);
  const active = open.find((d: any) => d.id === openDossier) || null;
  const phone = isPhonePortrait();
  const showFiles = !phone || dossiersOpen || !!active;
  const visible = phone ? open.slice(0, 4) : open;
  const more = phone && open.length > 4 ? `<p class="more-files">MORE FILES BELOW ▾</p>` : "";
  const list = visible.map((d: any) => `<button type="button" class="dossier-row" data-dossier="${d.id}"><b>${d.title}</b></button>`).join("") + more;
  const detail = active
    ? `<div class="dossier-card"><p class="muted">SPY DOSSIER</p><h3>${active.title}</h3><p>${active.body}</p><div class="actions">${active.choices.map((c: any) => `<button type="button" class="action" data-dossier-choice="${c.id}" data-dossier-id="${active.id}"><b>${c.label}</b><span class="levers">${c.hint}</span></button>`).join("")}</div></div>`
    : `<p class="muted">${open.length ? "Pick a file." : "No open files. Run SPY or raise intel to unlock more."} ${pack.locked ? `${pack.locked} still sealed.` : ""}</p>`;
  return `<div class="intelbox">
    <div class="intel-tabs"><button type="button" data-intel-tab="dossiers" class="${intelTab === "dossiers" ? "active" : ""}">DOSSIERS</button>${govHtml()}</div>
    ${showFiles ? `<div class="dossier-list">${list}</div>${detail}` : `<p class="muted">${open.length} files ready. ${pack.locked ? `${pack.locked} still sealed.` : ""}</p>`}
    <button type="button" class="ghost contagion-toggle" data-contagion>${showContagion ? "HIDE CONTAGION MAP" : "SHOW CONTAGION MAP"}</button>
  </div>`;
}
function marketHtml() {
  const market = match?.market;
  if (!market || (match.era !== "modern" && match.era !== "openworld" && match.era !== "coldwar")) return "";
  const event = market.lastEvent
    ? `<div class="market-event"><b>${market.lastEvent.title}</b><span>${market.lastEvent.body}</span></div>`
    : `<div class="market-event"><b>DESK OPEN</b><span>Six strategic lots. Prices swing with sanctions and shocks.</span></div>`;
  const rows = (market.commodities || []).map((c: { id: string; label: string; price: number; held?: number }) =>
    `<div class="lot"><b>${c.label}</b><span>${c.price}</span><i>HELD ${c.held || 0}</i><button type="button" data-arb="buy:${c.id}">BUY LOW</button><button type="button" data-arb="sell:${c.id}">SELL HIGH</button><button type="button" data-arb="shadow:${c.id}">SHADOW SHIPMENT</button></div>`
  ).join("");
  const refuse = marketNote ? `<div class="market-event refuse"><b>DESK REFUSED</b><span>${marketNote}</span></div>` : "";
  const counters = (market.counters || []).map((c: { id: string; label: string }) => `<button type="button" data-counter="${c.id}">${c.label}</button>`).join("");
  return `<div class="market"><b>ARBITRAGE DESK</b>${event}${refuse}<div class="market-lots">${rows}</div><div class="contagion-desk"><button type="button" class="ghost contagion-toggle" data-contagion>${showContagion ? "HIDE CONTAGION MAP" : "SHOW CONTAGION MAP"}</button>${counters}</div></div>`;
}
function bindDeluxe() {
  document.querySelectorAll("[data-gov-toggle]").forEach((b) => b.addEventListener("click", () => {
    if (extras.some((o) => o.type === "regime")) extras = extras.filter((o) => o.type !== "regime");
    else extras = [...extras.filter((o) => o.type !== "regime"), { type: "regime", label: "GOV" }];
    gameScreen();
  }));
  document.querySelectorAll("[data-gov]").forEach((b) => b.addEventListener("click", () => {
    const id = (b as HTMLElement).dataset.gov || "";
    extras = [...extras.filter((o) => o.type !== "regime"), { type: "regime", choiceId: id, label: `GOV ${(b as HTMLElement).textContent}` }];
    sfx("card");
    gameScreen();
  }));
  document.querySelectorAll("[data-wild]").forEach((b) => b.addEventListener("click", () => {
    void voteWildcard((b as HTMLElement).dataset.wild === "yes" ? "yes" : "no");
  }));
  document.querySelectorAll("[data-wild-close]").forEach((b) => b.addEventListener("click", () => {
    if (Date.now() - wildRevealAt < 600) return;
    const reveal = match?.lastWildcardReveal;
    wildRevealDismissed = reveal ? `${reveal.title}|${reveal.who}|${reveal.result}` : "x";
    wildRevealAt = 0;
    sfx("tap");
    gameScreen();
  }));
  document.querySelectorAll("[data-desk]").forEach((b) => b.addEventListener("click", () => {
    const next = ((b as HTMLElement).dataset.desk as typeof deskTab) || null;
    deskTab = deskTab === next ? null : next;
    sfx("tap");
    gameScreen();
  }));
  document.querySelectorAll("[data-intel-tab]").forEach((b) => b.addEventListener("click", () => {
    intelTab = "dossiers";
    dossiersOpen = true;
    sfx("tap");
    gameScreen();
  }));
  document.querySelectorAll("[data-dossier]").forEach((b) => b.addEventListener("click", () => {
    openDossier = (b as HTMLElement).dataset.dossier || null;
    sfx("card");
    gameScreen();
  }));
  document.querySelectorAll("[data-dossier-choice]").forEach((b) => b.addEventListener("click", () => {
    const cardId = (b as HTMLElement).dataset.dossierId || "";
    const choiceKey = `dossier:${cardId}:${(b as HTMLElement).dataset.dossierChoice || ""}`;
    if (commitBusy || (lastCommitKey === choiceKey && Date.now() - lastCommitAt < 350)) return;
    lastCommitAt = Date.now();
    lastCommitKey = choiceKey;
    const choiceId = (b as HTMLElement).dataset.dossierChoice || "";
    void playDossier(cardId, choiceId);
  }));
  document.querySelectorAll("[data-arb]").forEach((b) => b.addEventListener("click", () => {
    const choiceId = (b as HTMLElement).dataset.arb || "";
    void tradeDesk(choiceId);
  }));
  document.querySelectorAll("[data-counter]").forEach((b) => b.addEventListener("click", () => {
    const choiceId = (b as HTMLElement).dataset.counter || "";
    extras = [...extras.filter((o) => o.type !== "counter"), { type: "counter", choiceId, target: youNation()?.id, label: (b as HTMLElement).textContent || "COUNTER" }];
    sfx("lock");
    gameScreen();
  }));
  document.querySelectorAll("[data-contagion]").forEach((b) => b.addEventListener("click", () => {
    showContagion = !showContagion;
    sfx("tap");
    gameScreen();
  }));
  document.querySelector("[data-contagion-dismiss]")?.addEventListener("click", () => {
    const alert = match?.market?.alert;
    if (alert?.headline) contagionFlash = `${alert.kind}:${alert.headline}`;
    gameScreen();
  });
  document.querySelector("[data-contagion-open]")?.addEventListener("click", () => {
    const alert = match?.market?.alert;
    if (alert?.headline) contagionFlash = `${alert.kind}:${alert.headline}`;
    deskTab = "market";
    dockTab = "market";
    showContagion = true;
    gameScreen();
  });
}
function staleContagionAlert() {
  const stamped = match?.market?.alertTurn;
  return !recap && stamped != null && match?.turn != null && stamped < match.turn;
}
function liveContagionAlert() {
  if (staleContagionAlert()) return null;
  return match?.market?.alert || null;
}
function visibleHeadlines() {
  const heads = [...(match?.headlines || [])];
  if (!staleContagionAlert()) return heads;
  return heads.filter((h: string) => !/PULSE LIGHTS UP|CONTAINED\.|BURNED OUT/i.test(h));
}
function contagionBannerHtml() {
  return contagionBannerMarkup(liveContagionAlert(), contagionFlash);
}

function flashDeltas(rows?: { nationId: string; text: string; good: boolean }[]) {
  if (!rows?.length) return;
  livePops = rows.map((r) => ({ id: r.nationId, text: r.text, good: r.good }));
}
async function voteWildcard(vote: "yes" | "no") {
  if (!session) return;
  const clientActionId = pendingWildVote?.clientActionId || newId();
  pendingWildVote = { vote, clientActionId };
  try { localStorage.setItem("warroom-wild", JSON.stringify({ code: session.code, vote, clientActionId })); } catch { /* ignore */ }
  try {
    match = await api(`/api/rooms/${session.code}/wildcard`, { method: "POST", body: JSON.stringify({ vote, clientActionId, token: session.token }) });
    pendingWildVote = null;
    try { localStorage.removeItem("warroom-wild"); } catch { /* ignore */ }
    sfx("card");
    gameScreen();
  } catch (err: any) { boardNote = err.message; gameScreen(); }
}
let tradeBusy = false;
async function tradeDesk(choiceId: string) {
  if (!session || tradeBusy) return;
  tradeBusy = true;
  try {
    const before = youNation()?.gold;
    match = await api(`/api/rooms/${session.code}/market`, { method: "POST", body: JSON.stringify({ choiceId, clientActionId: newId(), token: session.token }) });
    const after = youNation()?.gold;
    const bust = (match.log || []).slice(-1)[0]?.kind === "scandal" || /BUSTED/.test((match.headlines || [])[0] || "");
    sfx(bust ? "alert" : "coin");
    if (typeof before === "number" && typeof after === "number" && before !== after) {
      flashDeltas([{ nationId: youNation()?.id, text: `GOLD ${after - before > 0 ? "+" : ""}${Math.round(after - before)}`, good: after >= before }]);
    }
    gameScreen();
  } catch (err: any) { boardNote = err.message; marketNote = err.message; sfx("alert"); gameScreen(); }
  finally { tradeBusy = false; }
}
async function playDossier(cardId: string, choiceId: string) {
  if (!session) return;
  try {
    match = await api(`/api/rooms/${session.code}/dossier`, { method: "POST", body: JSON.stringify({ cardId, choiceId, clientActionId: newId(), token: session.token }) });
    openDossier = null;
    flashDeltas(match.lastDossierDelta);
    sfx("stealth");
    gameScreen();
  } catch (err: any) { boardNote = err.message; gameScreen(); }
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
function duelHtml() {
  const duel = match?.policyDuel;
  if (!duel || duel.revealed) return duel?.revealed ? `<div class="duel-card"><b>DUEL REVEALED</b><span>${duel.body}</span></div>` : "";
  if (duel.myMove) return `<div class="duel-card"><b>SEALED</b><span>WAITING FOR THE OTHER SEAL</span></div>`;
  return `<div class="duel-card"><b>${duel.title}</b><p>${duel.body}</p><div class="ally-btns">${["accept", "reject", "counter", "waveoff"].map((id) => `<button type="button" data-duel="${id}">${id === "waveoff" ? "WAVE OFF" : id.toUpperCase()}</button>`).join("")}</div></div>`;
}
function ambientHtml() {
  const card = match?.ambientIncident;
  if (!card) return "";
  return `<div class="ambient-card"><b>${card.title}</b><p>${card.body}</p><div class="ally-btns">${card.choices.map((c: any) => `<button type="button" data-ambient="${c.id}">${c.label}</button>`).join("")}</div></div>`;
}
async function lockPolicyDuel(move: string) {
  if (!session) return;
  try {
    match = await api(`/api/rooms/${session.code}/duel`, { method: "POST", body: JSON.stringify({ move, token: session.token }) });
    sfx("lock");
    gameScreen();
  } catch (err: any) { boardNote = err.message; gameScreen(); }
}
function playTacticalClash(order: string, pick: { type: string; label: string; target: string }) {
  return new Promise<void>((resolve) => {
    const overlay = document.createElement("div");
    overlay.className = "battle tactical";
    const me = youNation();
    const foe = match.nations.find((n: any) => n.id === pick.target);
    let meters = { strength: Math.max(20, Math.round(me?.readiness || 60)), morale: Math.max(20, Math.round(me?.legitimacy || 55)), supply: Math.max(20, Math.round(me?.food || me?.grain || 50)) };
    const kind = battleKindFor(pick.type);
    const paint = () => {
      overlay.innerHTML = `<button type="button" class="skipbattle">WAVE OFF / DELEGATE</button>
        <div class="battle-split">
          <div class="battle-side">${nationMarks(me.id, 72, 48, 56)}<h3>${displayName(me.id)}</h3>${clashArt(kind, "revwar")}</div>
          <div class="battle-mid"><div class="boom">CLASH</div><h3>${order.toUpperCase()}</h3>
            ${clashMeters(kind, meters.strength, meters.morale, meters.supply).map((m) => `<div class="ubar"><i style="width:${m.value}%"></i></div><p>${m.label} ${m.value}</p>`).join("")}
          </div>
          <div class="battle-side foe">${nationMarks(foe?.id || "", 72, 48, 56)}<h3>${displayName(foe?.id || "")}</h3>${clashArt(kind, "revwar")}</div>
        </div>`;
      overlay.querySelector(".skipbattle")?.addEventListener("click", finish);
    };
    let closed = false;
    const finish = () => {
      if (closed) return;
      closed = true;
      overlay.remove();
      addOrder(pick.type, pick.label, pick.target, "standard", "medium");
      resolve();
    };
    document.getElementById("shell")!.appendChild(overlay);
    paint();
    window.setTimeout(() => {
      const next = applyClashOrder(order, meters);
      meters = next.meters;
      paint();
      sfx("boom");
    }, 4000);
    window.setTimeout(finish, 12000);
  });
}
function bindAshlineUi() {
  document.querySelectorAll("[data-duel]").forEach((b) => b.addEventListener("click", () => { void lockPolicyDuel((b as HTMLElement).dataset.duel || "waveoff"); }));
  document.querySelectorAll("[data-ambient]").forEach((b) => b.addEventListener("click", () => {
    const id = (b as HTMLElement).dataset.ambient || "waveoff";
    match.ambientIncident = null;
    if (id !== "waveoff" && youNation()) youNation().intel = Math.min(100, (youNation().intel || 0) + 1);
    gameScreen();
  }));
  document.querySelectorAll("[data-station]").forEach((el) => el.addEventListener("click", (e) => {
    e.stopPropagation();
    stationPop = stationPopover((el as HTMLElement).dataset.station || "06", session?.playerId || "p1", match?.mode || "sp");
    gameScreen();
  }));
  document.querySelectorAll("[data-station-close]").forEach((b) => b.addEventListener("click", () => { stationPop = null; gameScreen(); }));
  document.querySelectorAll("[data-station-request]").forEach((b) => b.addEventListener("click", () => {
    if (!stationPop) return;
    boardNote = `${stationPop.title} — ${stationPop.body}`;
    if (youNation()) youNation().intel = Math.min(100, (youNation().intel || 0) + 1);
    stationPop = { ...stationPop, body: `${stationPop.body} File opened. Intel desk logged the request.` };
    gameScreen();
  }));
  document.querySelector(".station-modal")?.addEventListener("click", (e) => {
    if (e.target === e.currentTarget) { stationPop = null; gameScreen(); }
  });
  document.querySelector("[data-nuke-yes]")?.addEventListener("click", () => {
    if (!nukePrompt) return;
    const next = nukePrompt;
    nukePrompt = null;
    addOrder("nuke", next.label, next.target);
  });
  document.querySelector("[data-nuke-no]")?.addEventListener("click", () => { nukePrompt = null; gameScreen(); });
  paintScrollHints();
}
function paintScrollHints() {
  document.querySelectorAll(".scroll-host").forEach((el) => el.classList.remove("scroll-host"));
  const hosts = [document.getElementById("app"), document.getElementById("phoneDock"), document.querySelector(".dock-drawer"), document.querySelector(".notes-list"), document.querySelector(".countries")];
  for (const host of hosts) {
    if (!(host instanceof HTMLElement)) continue;
    host.classList.add("scroll-host");
    const down = host.scrollHeight - host.clientHeight - host.scrollTop > 8;
    const up = host.scrollTop > 8;
    host.querySelectorAll(".scroll-hint").forEach((n) => n.remove());
    if (down) host.insertAdjacentHTML("beforeend", `<i class="scroll-hint down" aria-hidden="true"><svg viewBox="0 0 16 16" width="12" height="12"><path d="M3 6 l5 5 5-5" fill="none" stroke="#ffe08a" stroke-width="2"/></svg></i>`);
    if (up) host.insertAdjacentHTML("afterbegin", `<i class="scroll-hint up" aria-hidden="true"><svg viewBox="0 0 16 16" width="12" height="12"><path d="M3 10 l5-5 5 5" fill="none" stroke="#ffe08a" stroke-width="2"/></svg></i>`);
    host.onscroll = () => paintScrollHints();
  }
}

function recapScreen() {
  screen = "news";
  setStage("game");
  const headlines = [...new Set((match.headlines && match.headlines.length ? match.headlines : ["THE BOARD MOVES"]).map((h: string) => h.trim()))].slice(0, 3);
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
    ${contagionBannerHtml()}
    ${wildcardModalHtml()}
    <div class="top"><div class="brand">WARROOM</div><div class="you">${nationMarks(youNation().id, 28, 18, 28)} YOU ARE ${displayName(youNation().id)} · ${leaderName(youNation().id, eraNow())}</div>
      <div class="top-actions chrome-zone">
        <button type="button" class="ghost" id="sfxToggle">${isMuted() ? "MUTED" : "MUTE"}</button>
        <button class="ghost" id="leave" aria-label="Leave">MATCHES</button>
      </div>
    </div>
    <div class="screen">
      <div class="card">
        <p class="muted">BREAKING NEWS</p>
        <p class="recap-line"><b>YOUR ORDERS</b> ${(mine?.labels || ["No public orders"]).join(" · ")}</p>
        <p class="recap-line"><b>RIVAL MOVES</b> ${(theirs?.labels || ["Sealed until the turn closed"]).join(" · ")}</p>
        <p class="newshead">${headlines[0]}</p>
        ${headlines.map((h: unknown, i: number) => `<button class="headline" data-h="${i}">${String(h)}</button>`).join("")}
        ${detail}
        <div class="pills">${pills.join("")}</div>
        ${match.mode === "mp" ? `<button class="primary" id="copyTurn" style="margin-top:14px">COPY TURN LINK</button>` : ""}
        <button class="primary slam" id="nextTurn" style="margin-top:14px">NEXT TURN</button>
      </div>
      ${match.winner ? `<div class="card"><h3>Match over</h3><p>${match.winner.text}</p><button class="primary" id="rematch">PLAY AGAIN</button><button class="primary" id="quickRematch">QUICK REMATCH</button></div>` : ""}
    </div>
    </div>`;
  const newsKey = `${match.turn}-${headlines[0]}`;
  if (newsHeard !== newsKey) { newsHeard = newsKey; sfx(match.winner ? "win" : "news"); }
  app.querySelectorAll("[data-h]").forEach((b) => b.addEventListener("click", () => {
    openHeadline = Number((b as HTMLElement).dataset.h);
    recapScreen();
  }));
  document.getElementById("copyTurn")?.addEventListener("click", () => copyTurnLink());
  document.getElementById("sfxToggle")?.addEventListener("click", () => {
    unlockAudio();
    setMuted(!isMuted());
    recapScreen();
  });
  document.getElementById("leave")?.addEventListener("click", () => { leaveMatch(); });
  document.querySelector("[data-contagion-dismiss]")?.addEventListener("click", () => {
    const alert = match?.market?.alert;
    if (alert?.headline) contagionFlash = `${alert.kind}:${alert.headline}`;
    recapScreen();
  });
  document.querySelector("[data-contagion-open]")?.addEventListener("click", () => {
    const alert = match?.market?.alert;
    if (alert?.headline) contagionFlash = `${alert.kind}:${alert.headline}`;
    recap = false;
    deskTab = "market";
    dockTab = "market";
    showContagion = true;
    gameScreen();
  });
  document.getElementById("nextTurn")!.onclick = () => { recap = false; openHeadline = null; aiTurn = false; spectating = false; document.body.classList.remove("ai-turn", "spectating"); gameScreen(); sfx("yourturn"); };
  paintAttractBanner();
  document.getElementById("rematch")?.addEventListener("click", rematch);
  document.getElementById("quickRematch")?.addEventListener("click", rematch);
  bindDeluxe();
  maybeBattle();
}

async function endTurn(pass = false) {
  if (!session || match?.winner) return;
  if (!attract && screen !== "game") return;
  if (endingTurn || iHaveSubmitted()) return;
  endingTurn = true;
  if (!pass && needsCrisis()) {
    boardNote = "Pick a crisis choice first.";
    endingTurn = false;
    gameScreen();
    return;
  }
  if (!pass && actionCount() < 3) {
    boardNote = "Finish three orders, or press PASS TURN.";
    endingTurn = false;
    gameScreen();
    return;
  }
  boardNote = "";
  closeActionMenus();
  aiTurn = match.mode !== "mp";
  sfx("confirm");
  sfx("lock");
  await animateZoomOut();
  gameScreen();
  let orders = [...extras, ...selected];
  const selectedPressure = orders.some((o) => PRESSURE_MOVES.some((m) => m.type === o.type));
  try {
    if (match.era === "openworld" && orders.some((o) => isBattleOrder(o.type, o.target, youNation()?.id))) {
      const boost = await mashClash();
      orders = orders.map((o) => isBattleOrder(o.type, o.target, youNation()?.id) ? { ...o, boost } : o);
    }
    submittedPips = pipCount();
    const prevTurn = match.turn;
    const clientActionId = newId();
    const body = { orders, clientActionId, expectedTurn: prevTurn, token: session.token };
    await writePendingOrder({ code: session.code, body });
    paintSync("SYNCING...");
    match = await api(`/api/rooms/${session.code}/orders`, { method: "POST", body: JSON.stringify(body) });
    await writePendingOrder(null);
    paintSync("SAVED");
    selected = [];
    extras = [];
    recap = match.mode !== "mp" || match.turn !== prevTurn;
    sfx("end");
    if (selectedPressure) { sfx("launch"); shake(true); }
    resolvingTurn = !!recap;
    if (recap) await showTurnResult();
    else { aiTurn = false; document.body.classList.remove("ai-turn"); gameScreen(); }
    resolvingTurn = false;
    if (liveQueued) { match = liveQueued; liveQueued = null; gameScreen(); }
    void persistSolo();
  } catch (err: any) {
    aiTurn = false;
    document.body.classList.remove("ai-turn");
    paintSync("SYNCING...");
    scheduleRetry();
    boardNote = err.message;
    gameScreen();
  }
  endingTurn = false;
}

function mashClash(): Promise<number> {
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.className = "battle mash";
    const me = youNation();
    const foe = rivalNation();
    overlay.innerHTML = `<button type="button" class="skipbattle">SKIP</button>
      <div class="battle-split">
        <div class="battle-side">${nationMarks(me.id, 72, 48, 56)}<h3>${displayName(me.id)}</h3><p class="leader-name">${leaderName(me.id, eraNow())}</p>${clashArt("clash", "openworld")}</div>
        <div class="battle-mid"><div class="boom">CLASH</div><h3>TAP TO SYNC</h3><p class="mashboost">1.0x</p><p class="muted">Open World only. Cap 1.3x.</p></div>
        <div class="battle-side foe">${nationMarks(foe?.id || "", 72, 48, 56)}<h3>${displayName(foe?.id || "")}</h3><p class="leader-name">${leaderName(foe?.id || "", eraNow())}</p>${forceHtml(foe)}</div>
      </div>`;
    document.getElementById("shell")!.appendChild(overlay);
    let taps = 0;
    let closed = false;
    const paint = () => {
      const boost = clashBoostFromTaps(taps);
      const label = overlay.querySelector(".mashboost");
      if (label) label.textContent = `${boost.toFixed(1)}x`;
      overlay.classList.add("hit");
      window.setTimeout(() => overlay.classList.remove("hit"), 120);
      sfx("tap");
    };
    const finish = () => {
      if (closed) return;
      closed = true;
      overlay.remove();
      resolve(clashBoostFromTaps(taps));
    };
    overlay.addEventListener("pointerup", (e) => {
      if ((e.target as HTMLElement | null)?.closest(".skipbattle")) return;
      taps += 1;
      paint();
    });
    overlay.querySelector(".skipbattle")?.addEventListener("click", (e) => {
      e.stopPropagation();
      finish();
    });
    window.setTimeout(finish, 2000);
  });
}

function maybeBattle(): Promise<void> {
  if (!match?.battle) return Promise.resolve();
  const key = `${match.turn}-${match.battle.callout}`;
  if (battleShown === key) return battleWait || Promise.resolve();
  battleShown = key;
  battleWait = new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.className = "battle";
    const me = youNation();
    const foe = rivalNation() || match.nations.find((n: any) => n.id !== me.id);
    const atk = match.nations.find((n: any) => n.id === match.battle.attacker) || me;
    const def = match.nations.find((n: any) => n.id === match.battle.defender) || foe;
    const atkLoss = Math.max(0, Math.round(match.battle.attackerTroopsLost || 0));
    const defLoss = Math.max(0, Math.round(match.battle.defenderTroopsLost || 0));
    const atkStart = Math.max(1, Math.round(match.battle.attackerTroops || atk.troops || 1));
    const defStart = Math.max(1, Math.round(match.battle.defenderTroops || def?.troops || 1));
    const atkEnd = Math.max(0, atkStart - atkLoss);
    const defEnd = Math.max(0, defStart - defLoss);
    const unit = match.battle.unitField || "army";
    const atkUnit = Math.round(match.battle.attackerUnit ?? atk[unit] ?? 0);
    const defUnit = Math.round(match.battle.defenderUnit ?? def?.[unit] ?? 0);
    const atkUnitEnd = Math.round(match.battle.attackerUnitEnd ?? atk[unit] ?? 0);
    const defUnitEnd = Math.round(match.battle.defenderUnitEnd ?? def?.[unit] ?? 0);
    const unitName = match.battle.unitLabel || unitWord(match.battle.kind);
    overlay.innerHTML = `<button type="button" class="skipbattle">SKIP</button><div class="battle-split">
      <div class="battle-side">${nationMarks(atk.id, 72, 48, 56)}<h3>${displayName(atk.id)}</h3><p class="leader-name">${leaderName(atk.id, eraNow())}</p>${clashArt(match.battle.kind, match.era || "modern")}<p class="casualty-float">${atk.short} ${unitName} ${atkUnit} -> ${atkUnitEnd}</p><div class="ubar"><i data-bar="atk" style="width:${Math.max(8, (atkStart / Math.max(atkStart, defStart)) * 100)}%"></i></div><p class="dmg">-${atkLoss}</p></div>
      <div class="battle-mid"><div class="boom">CLASH</div><h3>${match.battle.callout}</h3><p>${match.battle.skin || ""}</p><p class="muted">COMMIT ${match.battle.attackerCommit || "—"} VS ${match.battle.defenderCommit || "—"}</p><p class="dmg verdict">${match.battle.verdict}</p><p class="muted wavehint">TAP ANYWHERE TO SKIP</p></div>
      <div class="battle-side foe">${nationMarks(def?.id || "", 72, 48, 56)}<h3>${displayName(def?.id || "")}</h3><p class="leader-name">${leaderName(def?.id || "", eraNow())}</p>${clashArt(match.battle.kind, match.era || "modern")}<p class="casualty-float">${(def?.short || "")} ${unitName} ${defUnit} -> ${defUnitEnd}</p><div class="ubar foe"><i data-bar="def" style="width:${Math.max(8, (defStart / Math.max(atkStart, defStart)) * 100)}%"></i></div><p class="dmg">-${defLoss}</p></div>
    </div>`;
    document.getElementById("shell")!.appendChild(overlay);
    sfx("launch");
    shake(true);
    window.setTimeout(() => overlay.classList.add("hit"), 180);
    window.setTimeout(() => sfx("boom"), 160);
    window.setTimeout(() => {
      const atkBar = overlay.querySelector("[data-bar=atk]") as HTMLElement | null;
      const defBar = overlay.querySelector("[data-bar=def]") as HTMLElement | null;
      if (atkBar) atkBar.style.width = `${Math.max(6, (atkEnd / Math.max(atkStart, defStart)) * 100)}%`;
      if (defBar) defBar.style.width = `${Math.max(6, (defEnd / Math.max(atkStart, defStart)) * 100)}%`;
      overlay.classList.add("result");
    }, 700);
    let startX = 0;
    let startY = 0;
    let closed = false;
    const finish = () => {
      if (closed) return;
      closed = true;
      overlay.remove();
      battleWait = null;
      resolve();
    };
    overlay.addEventListener("pointerdown", (e) => {
      startX = e.clientX;
      startY = e.clientY;
    });
    overlay.addEventListener("pointerup", (e) => {
      const swipe = Math.hypot(e.clientX - startX, e.clientY - startY) > 18;
      if (swipe || overlay.classList.contains("result") || e.detail >= 0) finish();
    });
    overlay.addEventListener("click", finish);
    overlay.querySelector(".skipbattle")?.addEventListener("click", (e) => {
      e.stopPropagation();
      finish();
    });
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) overlay.classList.add("result", "hit");
    window.setTimeout(finish, reduce ? 350 : 2000);
  });
  return battleWait;
}

async function refresh() {
  if (!session || !match) return;
  try {
    const next = await api(`/api/rooms/${session.code}`);
    if (resolvingTurn || document.body.classList.contains("resolving") || document.querySelector(".battle") || document.querySelector(".forecast")) {
      if ((next.stateVersion || 0) > (match.stateVersion || 0) || next.turn !== match.turn) liveQueued = next;
      return;
    }
    if ((next.stateVersion || 0) < (match.stateVersion || 0) && next.turn === match.turn) return;
    if (next.turn !== match.turn) { match = next; recap = true; await showTurnResult(); return; }
    const changed =
      JSON.stringify(next.waitingOn || []) !== JSON.stringify(match.waitingOn || []) ||
      JSON.stringify(next.players || []) !== JSON.stringify(match.players || []) ||
      next.rivalJoined !== match.rivalJoined ||
      next.crisis?.id !== match.crisis?.id ||
      !!next.winner !== !!match.winner ||
      next.wildcard?.id !== match.wildcard?.id ||
      next.myWildcardVote !== match.myWildcardVote ||
      !!next.wildcardWaiting !== !!match.wildcardWaiting ||
      JSON.stringify(next.lastWildcardReveal || null) !== JSON.stringify(match.lastWildcardReveal || null) ||
      JSON.stringify(next.market?.prices || null) !== JSON.stringify(match.market?.prices || null) ||
      JSON.stringify(next.dossiers || null) !== JSON.stringify(match.dossiers || null) ||
      (next.stateVersion || 0) > (match.stateVersion || 0) ||
      JSON.stringify(next.rivalMoves || []) !== JSON.stringify(match.rivalMoves || []) ||
      (next.notesVersion || 0) !== (match.notesVersion || 0);
    const prevNotes = match.notesVersion || 0;
    match = next;
    persistTermLimitsNext(next.termLimitsNext);
    applyRivalMoves();
    maybeNotesAlert(prevNotes);
    if (next.winner) stopLive();
    else if (screen === "game" && changed && !verb && !pending) gameScreen();
  } catch (err: any) {
    if (err?.status === 404 || err?.status === 401) {
      stopLive();
      saveSession(null);
      titleScreen();
    }
  }
}
function liveWsUrl(code: string) {
  const path = roomPath(`/api/rooms/${code}/ws`);
  const abs = path.startsWith("http") ? path : `${location.origin}${path.startsWith("/") ? path : `/${path}`}`;
  const token = session?.token ? `?token=${encodeURIComponent(session.token)}` : "";
  return `${abs.replace(/^http/, "ws")}${token}`;
}
function startEventSource() {
  if (!session || OFFLINE_ONLY) return;
  try {
    const stream = new EventSource(roomPath(`/api/rooms/${session.code}/stream`));
    stream.onmessage = () => refresh();
    stream.onerror = () => { stream.close(); es = null; livePoller.onSocketClosed(); };
    es = stream;
  } catch { /* poll remains */ }
}
function startLive() {
  stopLive();
  if (!session || OFFLINE_ONLY) return;
  liveOpened = false;
  const connect = () => {
    if (!session || document.hidden || match?.winner) return;
    try {
      const sock = new WebSocket(liveWsUrl(session.code));
      liveSock = sock;
      sock.onopen = () => { liveOpened = true; liveRetry = 0; livePoller.onSocketOpen(); };
      sock.onmessage = () => refresh();
      sock.onerror = () => { try { sock.close(); } catch { /* already closed */ } };
      sock.onclose = () => {
        if (liveSock !== sock) return;
        liveSock = null;
        livePoller.onSocketClosed();
        if (document.hidden || match?.winner) return;
        if (!liveOpened) {
          startEventSource();
          return;
        }
        const wait = Math.min(8000, 500 * 2 ** liveRetry);
        liveRetry += 1;
        liveRetryTimer = window.setTimeout(connect, wait);
      };
    } catch {
      startEventSource();
    }
  };
  connect();
  livePoller.start();
}
function closeLiveTransport() {
  if (liveRetryTimer) window.clearTimeout(liveRetryTimer);
  liveRetryTimer = null;
  es?.close();
  es = null;
  if (liveSock) {
    const sock = liveSock;
    liveSock = null;
    try { sock.close(); } catch { /* already closed */ }
  }
}
function pauseLiveForIdle() {
  closeLiveTransport();
}
function stopLive() {
  livePoller.stop();
  closeLiveTransport();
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
  if (screen === "game") { saveSession(null); clearRoomQuery(); titleScreen(); return; }
  if (screen === "country") { draft.joining ? titleScreen() : modeScreen(draft.kind); return; }
  if (screen === "mode") titleScreen();
}

function bindPad() {
  document.getElementById("keyEnd")!.onclick = () => { if (screen === "game") void passTurn(); else if (screen === "news") { recap = false; gameScreen(); } };
}

async function wakeRecover() {
  stopLive();
  await flushPending();
  if (session) {
    try {
      const next = await api(`/api/rooms/${session.code}`);
      if (!match || (next.stateVersion || 0) >= (match.stateVersion || 0)) match = next;
      if (screen === "game" || screen === "news") {
        if (match.turn && recap === false) gameScreen();
      }
      startLive();
    } catch (err: any) {
      if (err?.status === 401 || err?.status === 404) {
        saveSession(null);
        titleScreen();
      } else if (session) startLive();
    }
  }
}
async function recognize() {
  if (OFFLINE_ONLY) return;
  deviceId = await healDeviceId();
  hwHash = await hardwareHash();
  sigHash = await signalHash();
  try {
    const data = await api("/api/identify", { method: "POST", body: JSON.stringify({ deviceId, hardwareHash: hwHash, signalHash: sigHash, screenName: screenName() }) });
    identifyConfidence = data.confidence || "low";
    identifyMatches = data.matches?.length ? data.matches : (data.profileId ? [{ profileId: data.profileId, screenName: data.screenName, seats: data.seats }] : []);
    if (data.profileId) {
      profileId = data.profileId;
      localStorage.setItem("warroom-profile", profileId);
    }
    const adopted = adoptIdentifyName({
      confidence: data.confidence,
      fresh: data.fresh,
      current: screenName(),
      incoming: data.screenName,
      candidate: identifyMatches[0]?.screenName,
    });
    if (adopted) {
      ownVisitorHandle = adopted;
      saveScreenName(adopted);
    }
  } catch { /* first visit */ }
  await hydrateSaves();
}
async function boot() {
  startGamepadLoop();
  const roomQ = (new URLSearchParams(location.search).get("room") || "").trim().toUpperCase();
  applyLayout();
  const unlock = () => unlockAudio();
  document.addEventListener("pointerdown", unlock);
  document.addEventListener("touchstart", unlock, { passive: true });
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
      if (battleForecast) { clearForecast(); return; }
      if (document.querySelector(".battle")) { document.querySelector(".battle")?.dispatchEvent(new Event("click")); return; }
      if (allyPrompt) { allyPrompt = null; gameScreen(); return; }
      if (nukePrompt) { nukePrompt = null; gameScreen(); return; }
      if (stationPop) { stationPop = null; gameScreen(); return; }
      if (document.getElementById("contagionAlert")) {
        const alert = liveContagionAlert();
        if (alert?.headline) contagionFlash = `${alert.kind}:${alert.headline}`;
        gameScreen();
        return;
      }
      if (screen === "game" && (pickedCountry || mapView.w < MAP_W)) { resetWorldView(); return; }
      goBack();
      return;
    }
    if ((e.key === "Enter" || e.key === " ") && screen === "game" && !e.repeat) {
      e.preventDefault();
      void passTurn();
    }
  });
  bindPad();
  window.addEventListener("contextmenu", (e) => {
    if (!document.body.classList.contains("pcmouse") || screen !== "game") return;
    e.preventDefault();
  });
  window.addEventListener("resize", () => applyLayout());
  const noteLiveActivity = () => {
    const resumed = livePoller.noteActivity();
    if (resumed && session && match && !match.winner && !OFFLINE_ONLY) {
      void refresh();
      startLive();
    }
  };
  document.addEventListener("pointerdown", noteLiveActivity);
  document.addEventListener("keydown", noteLiveActivity);
  document.addEventListener("touchstart", noteLiveActivity, { passive: true });
  window.setInterval(() => {
    const pads = navigator.getGamepads?.() || [];
    if ([...pads].some((pad) => pad && (pad.buttons.some((b) => b.pressed) || pad.axes.some((axis) => Math.abs(axis) > 0.4)))) {
      noteLiveActivity();
    }
  }, 1000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      livePoller.hidden();
      if (liveRetryTimer) {
        window.clearTimeout(liveRetryTimer);
        liveRetryTimer = null;
      }
      pauseForBackground();
      const pendingOrder = readPendingOrder<any>();
      if (pendingOrder?.code) beacon(roomPath(`/api/rooms/${pendingOrder.code}/orders`), pendingOrder.body);
      if (!OFFLINE_ONLY && profileId) beacon(`/api/saves?profileId=${encodeURIComponent(profileId)}`, lockerCache);
      void persistSolo();
    } else {
      resumeFromBackground();
      void wakeRecover();
    }
  });
  window.addEventListener("pagehide", () => {
    pauseForBackground();
    const pendingOrder = readPendingOrder<any>();
    if (pendingOrder?.code) beacon(roomPath(`/api/rooms/${pendingOrder.code}/orders`), pendingOrder.body);
    if (!OFFLINE_ONLY && profileId) beacon(`/api/saves?profileId=${encodeURIComponent(profileId)}`, lockerCache);
    void persistSolo();
  });
  window.addEventListener("pageshow", (ev) => {
    resumeFromBackground();
    if ((ev as PageTransitionEvent).persisted) void wakeRecover();
  });
  window.addEventListener("online", () => { void wakeRecover(); });
  await recognize();
  try { campaigns = await api("/api/campaigns"); } catch { campaigns = []; }
  if (roomQ && session && session.code !== roomQ) {
    const last = lastRoom();
    if (last?.code === roomQ) saveSession(last);
  }
  if (roomQ && !OFFLINE_ONLY) {
    const recognized = identifyMatches[0]?.seats?.find((s) => s.code === roomQ);
    if (recognized?.token) {
      saveSession({ code: recognized.code, token: recognized.token, playerId: recognized.playerId, mode: "mp" });
      await resumeMatch();
      return;
    }
    if (session?.code === roomQ && session.token) {
      await resumeMatch();
      return;
    }
    const last = lastRoom();
    if (last?.code === roomQ && last.token) {
      saveSession(last);
      await resumeMatch();
      return;
    }
    await openJoin(roomQ);
    return;
  }
  if (session) {
    await resumeMatch();
    return;
  }
  if (identifyConfidence === "high" && identifyMatches[0]?.seats?.[0]?.token && !roomQ) {
    const seat = identifyMatches[0].seats[0];
    saveSession({ code: seat.code, token: seat.token, playerId: seat.playerId, mode: "mp" });
    try {
      const preview = await api(`/api/rooms/${seat.code}`);
      if (preview?.mode === "mp") {
        await resumeMatch();
        return;
      }
    } catch { /* seat is gone */ }
    saveSession(null);
    match = null;
  }
  titleScreen();
}
bootDebugPrefs();
boot();
