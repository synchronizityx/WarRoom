import { CAMPAIGNS } from "../engine/campaigns.ts";
import { playAutonomousTurn } from "../engine/controller.ts";
import { eraPack, oppositePower } from "../engine/eras.ts";
import {
  createMatch,
  forceCard,
  publicView,
  resetMatch,
  scenarioPool,
  resolveDossier,
  submitOrders,
  tradeMarket,
} from "../engine/resolve.ts";
import { applyDebugPrefs } from "../engine/debugFlags.ts";
import { lockDuel } from "../engine/policyDuel.ts";
import type { Difficulty, EraId, MatchState, Mode, Order, PowerId } from "../engine/types.ts";
import { submitWildcardVote } from "../engine/wildcards.ts";

interface LocalRoom {
  code: string;
  state: MatchState;
  tokens: Record<string, string>;
}

const STORE = "warroom-offline-rooms";
const rooms = new Map<string, LocalRoom>();

function nid() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function code(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(5));
  let out = "";
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return rooms.has(out) ? code() : out;
}

function load() {
  if (rooms.size) return;
  try {
    const raw = localStorage.getItem(STORE);
    if (!raw) return;
    const dump = JSON.parse(raw) as LocalRoom[];
    for (const room of dump) rooms.set(room.code, room);
  } catch { /* fresh board */ }
}

function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify([...rooms.values()]));
  } catch { /* private mode */ }
}

function viewOf(room: LocalRoom, you?: PowerId) {
  return publicView(room.state, room.code, you, {
    rivalJoined: room.state.mode !== "mp" || !!room.tokens.p2,
  });
}

function seatFrom(room: LocalRoom, tok?: string | null) {
  if (!tok) return undefined;
  return Object.entries(room.tokens).find(([, t]) => t === tok)?.[0];
}

function fail(error: string, status = 400): never {
  const err = new Error(error) as Error & { status?: number };
  err.status = status;
  throw err;
}

export async function localApi(path: string, opts: RequestInit = {}, token?: string) {
  load();
  const url = new URL(path, "http://warroom.local");
  const method = (opts.method || "GET").toUpperCase();
  const body = opts.body ? JSON.parse(String(opts.body)) : {};

  if (url.pathname === "/api/health") return { ok: true, name: "WarRoom" };
  if (url.pathname === "/api/identify") return { confidence: "low", profileId: null, seats: [], matches: [] };
  if (url.pathname === "/api/saves") return { slots: {} };
  if (url.pathname === "/api/bind") return { ok: true };
  if (url.pathname === "/api/scenarios") return scenarioPool();
  if (url.pathname === "/api/campaigns") {
    return CAMPAIGNS.map((c) => ({ id: c.id, title: c.title, hook: c.hook, player: c.player, opponent: c.opponent }));
  }
  if (url.pathname === "/api/eras") {
    return [];
  }

  if (url.pathname === "/api/rooms" && method === "POST") {
    const mode = (["mp", "sp", "campaign"].includes(body.mode) ? body.mode : "sp") as Mode;
    if (mode === "mp") fail("Online rooms need a live server.");
    const era = eraPack(body.era || "modern");
    const playerPower = (body.power || era.defaultPlayer) as PowerId;
    let opponentPower = (body.opponent || oppositePower(era, playerPower)) as PowerId;
    if (opponentPower === playerPower) opponentPower = oppositePower(era, playerPower) as PowerId;
    const state = createMatch({
      mode,
      era: era.id as EraId,
      vsAi: true,
      campaignId: body.campaignId,
      difficulty: (body.difficulty || "medium") as Difficulty,
      playerPower,
      opponentPower,
      playerName: body.name || "Player 1",
      termLimitsNext: Number(body.termLimitsNext) || 1,
      trackForce: body.trackForce,
      climateFinaleEnabled: !!body.climateFinaleEnabled,
      forceClimateFinale: !!body.forceClimateFinale,
      enableDonroeDoctrine: body.enableDonroeDoctrine,
      enableCounterweight: body.enableCounterweight,
      enableOpenHand: body.enableOpenHand,
      enableSunrise: body.enableSunrise,
      enableLongMemory: body.enableLongMemory,
      enablePowerShift: body.enablePowerShift,
      debugPrefs: body.debugPrefs,
    });
    const roomCode = String(body.code || code()).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12) || code();
    if (rooms.has(roomCode)) fail("Room code taken", 409);
    const t = nid();
    const room: LocalRoom = { code: roomCode, state, tokens: { p1: t, p2: nid() } };
    rooms.set(roomCode, room);
    save();
    return { code: roomCode, token: t, playerId: "p1", match: viewOf(room, playerPower) };
  }

  const join = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/join$/i);
  if (join && method === "POST") fail("Online rooms need a live server.");

  const getRoom = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)$/i);
  if (getRoom && method === "GET") {
    const room = rooms.get(getRoom[1].toUpperCase());
    if (!room) fail("Room not found", 404);
    const seat = seatFrom(room, token);
    const you = seat === "p2" ? room.state.players[1].power : seat === "p1" ? room.state.players[0].power : undefined;
    return viewOf(room, you);
  }

  const wildcard = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/wildcard$/i);
  if (wildcard && method === "POST") {
    const room = rooms.get(wildcard[1].toUpperCase());
    if (!room) fail("Room not found", 404);
    const seat = seatFrom(room, token);
    if (!seat) fail("Bad token", 401);
    const vote = body.vote === "yes" ? "yes" : "no";
    const result = submitWildcardVote(room.state, seat, vote);
    if (!result.ok) fail(result.error || "Vote failed");
    save();
    const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
    return viewOf(room, you);
  }

  const market = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/market$/i);
  if (market && method === "POST") {
    const room = rooms.get(market[1].toUpperCase());
    if (!room) fail("Room not found", 404);
    const seat = seatFrom(room, token);
    if (!seat) fail("Bad token", 401);
    const result = tradeMarket(room.state, seat, String(body.choiceId || ""));
    if (!result.ok) fail(result.error || "Trade failed");
    save();
    const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
    return viewOf(room, you);
  }

  const dossier = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/dossier$/i);
  if (dossier && method === "POST") {
    const room = rooms.get(dossier[1].toUpperCase());
    if (!room) fail("Room not found", 404);
    const seat = seatFrom(room, token);
    if (!seat) fail("Bad token", 401);
    const result = resolveDossier(room.state, seat, String(body.cardId || ""), String(body.choiceId || ""));
    if (!result.ok) fail(result.error || "Dossier failed");
    save();
    const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
    return viewOf(room, you);
  }

  const duel = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/duel$/i);
  if (duel && method === "POST") {
    const room = rooms.get(duel[1].toUpperCase());
    if (!room) fail("Room not found", 404);
    const seat = seatFrom(room, token);
    if (!seat) fail("Bad token", 401);
    const result = lockDuel(room.state, seat, String(body.move || ""));
    if (!result.ok) fail(result.error || "Duel failed");
    save();
    const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
    return viewOf(room, you);
  }

  const orders = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/orders$/i);
  if (orders && method === "POST") {
    const room = rooms.get(orders[1].toUpperCase());
    if (!room) fail("Room not found", 404);
    const seat = seatFrom(room, token);
    if (!seat) fail("Bad token", 401);
    const result = submitOrders(room.state, seat, (body.orders || []) as Order[]);
    if (!result.ok) fail(result.error || "Orders failed", result.error === "Already submitted" ? 409 : 400);
    save();
    const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
    return viewOf(room, you);
  }

  const debug = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/debug$/i);
  if (debug && method === "POST") {
    const room = rooms.get(debug[1].toUpperCase());
    if (!room) fail("Room not found", 404);
    const seat = seatFrom(room, token);
    if (!seat) fail("Bad token", 401);
    applyDebugPrefs(room.state, body.debugPrefs || body, { snapshotTuning: false });
    save();
    const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
    return viewOf(room, you);
  }

  const live = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/live$/i);
  if (live && method === "POST") {
    const room = rooms.get(live[1].toUpperCase());
    if (!room) fail("Room not found", 404);
    const seat = seatFrom(room, token);
    const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
    return viewOf(room, you);
  }

  const notes = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/notes$/i);
  if (notes && method === "GET") return { notes: [], notesVersion: 0 };
  if (notes && method === "POST") {
    const room = rooms.get(notes[1].toUpperCase());
    if (!room) fail("Room not found", 404);
    const seat = seatFrom(room, token);
    const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
    return viewOf(room, you);
  }

  const reset = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/reset$/i);
  if (reset && method === "POST") {
    const room = rooms.get(reset[1].toUpperCase());
    if (!room) fail("Room not found", 404);
    const seat = seatFrom(room, token);
    if (!seat) fail("Bad token", 401);
    room.state = resetMatch(room.state);
    save();
    const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
    return viewOf(room, you);
  }

  const auto = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/auto$/i);
  if (auto && method === "POST") {
    const room = rooms.get(auto[1].toUpperCase());
    if (!room) fail("Room not found", 404);
    if (!room.state.players[1].isAi) fail("Attract AI is single-player only");
    const seat = seatFrom(room, token);
    if (!seat) fail("Bad token", 401);
    const result = playAutonomousTurn(room.state, "high");
    if (!result.ok) fail(result.error || "Attract failed");
    save();
    const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
    return viewOf(room, you);
  }

  const force = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/force$/i);
  if (force && method === "POST") {
    const room = rooms.get(force[1].toUpperCase());
    if (!room) fail("Room not found", 404);
    const cardId = String(body.cardId || "");
    const deskCard = cardId.startsWith("dossier-") || cardId === "pr-51" || cardId.startsWith("us-wild-") || cardId.startsWith("wild:");
    if (!room.state.players[1].isAi && !deskCard) fail("Attract cards are single-player only");
    const seat = seatFrom(room, token);
    if (!seat) fail("Bad token", 401);
    if (!forceCard(room.state, cardId)) fail("Unknown card");
    save();
    const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
    return viewOf(room, you);
  }

  fail("Not found", 404);
}
