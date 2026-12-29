// TODO(DELUXE-PASS-2): crypto seat tokens, sanitized room codes, spectator intel strip, host-or-both reset.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import type { Duplex } from "node:stream";
import { fileURLToPath } from "node:url";
import { acceptWebSocket, attachWs, isWebSocketUpgrade, sendWsText } from "./liveSocket.ts";
import {
  CAMPAIGNS,
  ERAS,
  createMatch,
  setClimateReconnecting,
  eraPack,
  forceCard,
  oppositePower,
  playAutonomousTurn,
  publicView,
  applyDebugPrefs,
  resetMatch,
  scenarioPool,
  resolveDossier,
  submitOrders,
  submitWildcardVote,
  tradeMarket,
  lockDuel,
  whyChain,
  type Difficulty,
  type EraId,
  type MatchState,
  type Mode,
  type Order,
  type PowerId,
} from "../engine/index.ts";
import { findAction, rememberAction, turnMismatch, type ActionRecord } from "../shared/dedup.ts";
import { newId, newRoomCode, newSeatToken, sanitizeRoomCode, sanitizeScreenName, sha256Hex } from "../shared/hash.ts";
import { canBindProfile, deviceOwnsProfile, pickIdentifyResult, rankMatches, seatsForDevice, type ProfileRecord } from "../shared/identity.ts";
import { assignVisitorHandle, persistScreenName, pickFallbackHandle } from "../shared/callsigns.ts";
import { mergeLockers, type SaveLocker } from "../shared/saves.ts";
import {
  cameoHonorific,
  clearLiveMoves,
  maybeCameoNote,
  pickCameoPower,
  publicLive,
  pushLiveMove,
  pushNote,
  sanitizeNote,
  type LiveMove,
  type RoomNote,
} from "../shared/roomLive.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const DIST = path.join(ROOT, "dist");
const DATA = path.join(ROOT, "data", "rooms");
const PORT = Number(process.env.PORT || 8787);

fs.mkdirSync(DATA, { recursive: true });

interface Room {
  code: string;
  state: MatchState;
  tokens: Record<string, string>;
  clients: Set<http.ServerResponse>;
  sockets: Set<Duplex>;
  stateVersion: number;
  actions: ActionRecord[];
  resetVotes: string[];
  liveMoves?: LiveMove[];
  notes?: RoomNote[];
  cameoFired?: boolean;
  waitStartedAt?: number;
  notesVersion?: number;
}

const rooms = new Map<string, Room>();

function loadRooms() {
  if (!fs.existsSync(DATA)) return;
  for (const file of fs.readdirSync(DATA)) {
    if (!file.endsWith(".json")) continue;
    try {
      const room = JSON.parse(fs.readFileSync(path.join(DATA, file), "utf8")) as Room;
      room.clients = new Set();
      room.sockets = new Set();
      room.stateVersion = room.stateVersion || 1;
      room.actions = room.actions || [];
      room.resetVotes = room.resetVotes || [];
      room.liveMoves = room.liveMoves || [];
      room.notes = room.notes || [];
      if (!room.state.history) room.state.history = [];
      if (!room.state.lastOrders) room.state.lastOrders = [];
      if (room.state.heat == null) room.state.heat = room.state.era === "ww2" || room.state.era === "revwar" ? 62 : 18;
      if (room.state.shark == null) room.state.shark = false;
      if (room.state.sharkJustOn == null) room.state.sharkJustOn = false;
      rooms.set(room.code, room);
    } catch {
      /* skip broken save */
    }
  }
}

function saveRoom(room: Room) {
  const dump = { code: room.code, state: room.state, tokens: room.tokens, stateVersion: room.stateVersion, actions: room.actions, resetVotes: room.resetVotes, liveMoves: room.liveMoves || [], notes: room.notes || [], cameoFired: !!room.cameoFired, waitStartedAt: room.waitStartedAt || 0, notesVersion: room.notesVersion || 0 };
  fs.writeFileSync(path.join(DATA, `${room.code}.json`), JSON.stringify(dump));
}

function code(): string {
  const out = newRoomCode();
  return rooms.has(out) ? code() : out;
}

function token(): string {
  return newSeatToken();
}

const profiles = new Map<string, ProfileRecord>();
const saves = new Map<string, SaveLocker>();

function viewOf(room: Room, you?: PowerId) {
  const view = publicView(room.state, room.code, you, {
    rivalJoined: room.state.mode !== "mp" || !!room.tokens.p2,
  }) as unknown as Record<string, unknown>;
  view.stateVersion = room.stateVersion || 1;
  const seat = you === room.state.players[1]?.power ? "p2" : you === room.state.players[0]?.power ? "p1" : undefined;
  Object.assign(view, publicLive(room, seat));
  if (!you) {
    view.lastOrders = [];
    view.log = [];
    view.market = null;
    view.resentment = null;
    view.myWildcardVote = null;
    view.lastWildcardReveal = undefined;
    view.lastDossierDelta = undefined;
    view.dossiers = { unlocked: [], locked: 0 };
    view.crisis = room.state.crisis ? { id: "public", title: "Crisis in play", body: "", choices: [] } : null;
    view.rivalMoves = [];
    view.notes = [];
  }
  return view;
}

function tickCameo(room: Room) {
  const waiting = room.state.players.filter((p) => !room.state.submitted[p.id]);
  const honorific = cameoHonorific(pickCameoPower(room.state.players, waiting[0]?.power), room.state.era);
  maybeCameoNote({
    bag: room,
    tension: room.state.tension,
    shark: !!room.state.shark,
    waitingOnCount: waiting.length,
    honorific,
  });
}

function json(res: http.ServerResponse, status: number, body: unknown) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": "*",
  });
  res.end(data);
}

function readBody(req: http.IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function livePayload(room: Room) {
  return JSON.stringify({ type: "update", turn: room.state.turn, phase: room.state.phase, stateVersion: room.stateVersion || 1 });
}

function broadcast(room: Room) {
  const body = livePayload(room);
  const payload = `data: ${body}\n\n`;
  for (const client of room.clients) {
    try {
      client.write(payload);
    } catch {
      room.clients.delete(client);
    }
  }
  for (const socket of room.sockets) {
    try {
      sendWsText(socket, body);
    } catch {
      room.sockets.delete(socket);
    }
  }
}

function mime(file: string): string {
  if (file.endsWith(".html")) return "text/html; charset=utf-8";
  if (file.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (file.endsWith(".css")) return "text/css; charset=utf-8";
  if (file.endsWith(".svg")) return "image/svg+xml";
  if (file.endsWith(".json")) return "application/json";
  return "application/octet-stream";
}

function serveStatic(req: http.IncomingMessage, res: http.ServerResponse) {
  const url = new URL(req.url || "/", "http://local");
  let rel = url.pathname === "/" ? "/index.html" : url.pathname;
  const file = path.join(DIST, rel.replace(/\//g, path.sep));
  if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    const index = path.join(DIST, "index.html");
    if (fs.existsSync(index)) {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      res.end(fs.readFileSync(index));
      return;
    }
    res.writeHead(503, { "content-type": "text/plain" });
    res.end("WarRoom client is not built yet.");
    return;
  }
  res.writeHead(200, { "content-type": mime(file), "cache-control": "no-store" });
  res.end(fs.readFileSync(file));
}

function seatFrom(room: Room, tok?: string | null) {
  if (!tok) return undefined;
  return Object.entries(room.tokens).find(([, t]) => t === tok)?.[0];
}


loadRooms();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "local"}`);
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "content-type,x-warroom-token,x-warroom-profile,x-warroom-device",
      "access-control-allow-methods": "GET,POST,PUT,OPTIONS",
    });
    res.end();
    return;
  }

  try {
    if (url.pathname === "/api/health") {
      json(res, 200, { ok: true, name: "WarRoom" });
      return;
    }
    if (url.pathname === "/api/identify" && req.method === "POST") {
      const body = await readBody(req);
      const networkHash = await sha256Hex(`${req.socket.remoteAddress || ""}|local`);
      const attach = (hit: ProfileRecord, bindDevice = deviceOwnsProfile(hit, body.deviceId)) => {
        if (bindDevice && body.deviceId && !hit.deviceIds.includes(body.deviceId)) hit.deviceIds.push(body.deviceId);
        if (body.hardwareHash && !hit.hardwareHashes.includes(body.hardwareHash)) hit.hardwareHashes.push(body.hardwareHash);
        if (!hit.networkHashes.includes(networkHash)) hit.networkHashes.push(networkHash);
        hit.signalHashes = hit.signalHashes || [];
        if (body.signalHash && !hit.signalHashes.includes(body.signalHash)) hit.signalHashes.push(body.signalHash);
      };
      if (body.confirmProfileId) {
        const hit = profiles.get(body.confirmProfileId);
        if (!hit) return json(res, 404, { error: "Unknown profile" });
        const ownsDevice = deviceOwnsProfile(hit, body.deviceId);
        if (ownsDevice) attach(hit, true);
        json(res, 200, {
          confidence: ownsDevice ? "high" : "medium",
          profileId: ownsDevice ? hit.profileId : null,
          screenName: hit.screenName,
          seats: seatsForDevice(hit, body.deviceId),
          matches: [],
        });
        return;
      }
      const ranked = rankMatches({ deviceId: body.deviceId, hardwareHash: body.hardwareHash, networkHash, signalHash: body.signalHash }, [...profiles.values()]);
      const picked = pickIdentifyResult(ranked);
      if (picked.auto) {
        const hit = profiles.get(picked.auto.profileId)!;
        const primaryRecover = hit.screenName === "JON" || hit.screenName === "NATE";
        attach(hit, deviceOwnsProfile(hit, body.deviceId) || primaryRecover);
        json(res, 200, { confidence: "high", profileId: hit.profileId, screenName: hit.screenName, seats: seatsForDevice(hit, body.deviceId), matches: picked.matches });
        return;
      }
      const profileId = newId();
      const taken = [...profiles.values()].map((p) => p.screenName);
      const created: ProfileRecord = {
        profileId,
        screenName: sanitizeScreenName(assignVisitorHandle({ requested: body.screenName, taken }), pickFallbackHandle(taken)),
        deviceIds: body.deviceId ? [body.deviceId] : [],
        hardwareHashes: body.hardwareHash ? [body.hardwareHash] : [],
        networkHashes: [networkHash],
        signalHashes: body.signalHash ? [body.signalHash] : [],
        seats: [],
      };
      profiles.set(profileId, created);
      if (picked.confidence !== "low") {
        json(res, 200, {
          confidence: picked.confidence,
          profileId,
          screenName: created.screenName,
          seats: [],
          matches: picked.matches.map((m) => ({
            profileId: m.profileId,
            screenName: m.screenName,
            seats: m.seats.map((s) => ({ code: s.code, seat: s.seat, playerId: s.playerId })),
            confidence: m.confidence,
          })),
          fresh: true,
        });
        return;
      }
      json(res, 200, { confidence: "low", profileId, screenName: created.screenName, seats: [], matches: [], fresh: true });
      return;
    }
    if (url.pathname === "/api/bind" && req.method === "POST") {
      const body = await readBody(req);
      const networkHash = await sha256Hex(`${req.socket.remoteAddress || ""}|local`);
      let hit = profiles.get(body.profileId);
      if (hit && !canBindProfile(hit, body.deviceId)) return json(res, 403, { error: "Profile is bound to another device" });
      if (!hit) {
        const taken = [...profiles.values()].map((p) => p.screenName);
        hit = { profileId: body.profileId || newId(), screenName: sanitizeScreenName(assignVisitorHandle({ requested: body.screenName, taken }), pickFallbackHandle(taken)), deviceIds: [], hardwareHashes: [], networkHashes: [], signalHashes: [], seats: [] };
        profiles.set(hit.profileId, hit);
      }
      if (body.screenName) hit.screenName = sanitizeScreenName(persistScreenName(body.screenName, hit.screenName), hit.screenName);
      if (body.deviceId && !hit.deviceIds.includes(body.deviceId)) hit.deviceIds.push(body.deviceId);
      if (body.hardwareHash && !hit.hardwareHashes.includes(body.hardwareHash)) hit.hardwareHashes.push(body.hardwareHash);
      if (!hit.networkHashes.includes(networkHash)) hit.networkHashes.push(networkHash);
      hit.signalHashes = hit.signalHashes || [];
      if (body.signalHash && !hit.signalHashes.includes(body.signalHash)) hit.signalHashes.push(body.signalHash);
      if (body.seat) {
        hit.seats = hit.seats.filter((s) => s.code !== body.seat.code);
        hit.seats.unshift(body.seat);
      }
      json(res, 200, { ok: true, profileId: hit.profileId, screenName: hit.screenName });
      return;
    }
    if (url.pathname === "/api/saves" && req.method === "GET") {
      const profileId = String(req.headers["x-warroom-profile"] || url.searchParams.get("profileId") || "");
      if (!profileId) return json(res, 401, { error: "No profile" });
      json(res, 200, saves.get(profileId) || { slots: {} });
      return;
    }
    if (url.pathname === "/api/saves" && (req.method === "PUT" || req.method === "POST")) {
      const profileId = String(req.headers["x-warroom-profile"] || url.searchParams.get("profileId") || "");
      if (!profileId) return json(res, 401, { error: "No profile" });
      const body = await readBody(req) as SaveLocker;
      const merged = mergeLockers(saves.get(profileId) || { slots: {} }, { slots: body.slots || {} });
      saves.set(profileId, merged);
      json(res, 200, merged);
      return;
    }
    if (url.pathname === "/api/eras") {
      json(
        res,
        200,
        Object.values(ERAS).map((e) => ({ id: e.id, title: e.title, powers: e.powers, battleSkin: e.battleSkin })),
      );
      return;
    }
    if (url.pathname === "/api/scenarios") {
      json(res, 200, scenarioPool());
      return;
    }
    if (url.pathname === "/api/campaigns") {
      json(
        res,
        200,
        CAMPAIGNS.map((c) => ({ id: c.id, title: c.title, hook: c.hook, player: c.player, opponent: c.opponent })),
      );
      return;
    }
    if (url.pathname === "/api/rooms" && req.method === "POST") {
      const body = await readBody(req);
      const mode = (["mp", "sp", "campaign"].includes(body.mode) ? body.mode : "sp") as Mode;
      const era = eraPack(body.era || "modern");
      const playerPower = (body.power || era.defaultPlayer) as PowerId;
      let opponentPower = (body.opponent || oppositePower(era, playerPower)) as PowerId;
      if (opponentPower === playerPower) opponentPower = oppositePower(era, playerPower);
      const vsAi = mode !== "mp";
      const state = createMatch({
        mode,
        era: era.id as EraId,
        vsAi,
        campaignId: body.campaignId,
        difficulty: (body.difficulty || "medium") as Difficulty,
        playerPower,
        opponentPower,
        playerName: sanitizeScreenName(body.name, "HOUSE 1"),
        termLimitsNext: Number(body.termLimitsNext) || 1,
        trackForce: body.trackForce || url.searchParams.get("track"),
        climateFinaleEnabled: !!body.climateFinaleEnabled || !!body.debugPrefs?.ending || url.searchParams.get("ending") === "1",
        forceClimateFinale: !!body.forceClimateFinale || !!body.debugPrefs?.ending || url.searchParams.get("ending") === "1",
        enableDonroeDoctrine: body.enableDonroeDoctrine,
        enableCounterweight: body.enableCounterweight,
        enableOpenHand: body.enableOpenHand,
        enableSunrise: body.enableSunrise,
        enableLongMemory: body.enableLongMemory,
        enablePowerShift: body.enablePowerShift,
        debugPrefs: body.debugPrefs,
      });
      const roomCode = sanitizeRoomCode(body.code || "") || code();
      if (rooms.has(roomCode)) return json(res, 409, { error: "Room code taken" });
      const t = token();
      const room: Room = { code: roomCode, state, tokens: { p1: t }, clients: new Set(), sockets: new Set(), stateVersion: 1, actions: [], resetVotes: [], liveMoves: [], notes: [] };
      if (vsAi) room.tokens.p2 = token();
      rooms.set(roomCode, room);
      saveRoom(room);
      json(res, 200, { code: roomCode, token: t, playerId: "p1", match: viewOf(room, playerPower) });
      return;
    }
    const join = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/join$/i);
    if (join && req.method === "POST") {
      const room = rooms.get(join[1].toUpperCase());
      if (!room) return json(res, 404, { error: "Room not found" });
      if (room.state.mode !== "mp") return json(res, 400, { error: "That room is not multiplayer" });
      const body = await readBody(req);
      const existing = seatFrom(room, (req.headers["x-warroom-token"] as string) || body.token);
      if (existing) {
        const you = existing === "p2" ? room.state.players[1].power : room.state.players[0].power;
        return json(res, 200, { code: room.code, token: room.tokens[existing], playerId: existing, match: viewOf(room, you) });
      }
      if (room.tokens.p2) return json(res, 409, { error: "Room full" });
      const era = eraPack(room.state.era);
      const power = (body.power || room.state.players[1].power) as PowerId;
      room.state.players[1].power = power === room.state.players[0].power ? oppositePower(era, power) : power;
      room.state.players[1].name = sanitizeScreenName(body.name, "HOUSE 2");
      const t = token();
      room.tokens.p2 = t;
      room.stateVersion = (room.stateVersion || 1) + 1;
      saveRoom(room);
      broadcast(room);
      json(res, 200, { code: room.code, token: t, playerId: "p2", match: viewOf(room, room.state.players[1].power) });
      return;
    }
    const getRoom = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)$/i);
    if (getRoom && req.method === "GET") {
      const room = rooms.get(getRoom[1].toUpperCase());
      if (!room) return json(res, 404, { error: "Room not found" });
      const tok = (req.headers["x-warroom-token"] as string) || url.searchParams.get("token");
      const seat = seatFrom(room, tok);
      const you = seat === "p2" ? room.state.players[1].power : seat === "p1" ? room.state.players[0].power : undefined;
      const before = room.notesVersion || 0;
      tickCameo(room);
      if ((room.notesVersion || 0) !== before) {
        saveRoom(room);
        broadcast(room);
      }
      json(res, 200, viewOf(room, you));
      return;
    }
    const debug = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/debug$/i);
    if (debug && req.method === "POST") {
      const room = rooms.get(debug[1].toUpperCase());
      if (!room) return json(res, 404, { error: "Room not found" });
      const body = await readBody(req);
      const tok = (req.headers["x-warroom-token"] as string) || body.token;
      const seat = seatFrom(room, tok);
      if (!seat) return json(res, 401, { error: "Bad token" });
      if (room.state.mode === "mp" && seat !== "p1") return json(res, 403, { error: "Host only" });
      applyDebugPrefs(room.state, body.debugPrefs || body, { snapshotTuning: false });
      saveRoom(room);
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      json(res, 200, viewOf(room, you));
      return;
    }
    const live = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/live$/i);
    if (live && req.method === "POST") {
      const room = rooms.get(live[1].toUpperCase());
      if (!room) return json(res, 404, { error: "Room not found" });
      const body = await readBody(req);
      const tok = (req.headers["x-warroom-token"] as string) || body.token;
      const seat = seatFrom(room, tok);
      if (!seat) return json(res, 401, { error: "Bad token" });
      if (room.state.submitted[seat]) return json(res, 409, { error: "Already submitted" });
      const power = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      pushLiveMove(room, {
        seat,
        power,
        type: String(body.type || "grain"),
        target: body.target,
        label: body.label,
        at: Date.now(),
        n: Number(body.n || (room.liveMoves || []).filter((m) => m.seat === seat).length + 1),
      });
      room.stateVersion = (room.stateVersion || 1) + 1;
      saveRoom(room);
      broadcast(room);
      json(res, 200, viewOf(room, power));
      return;
    }
    const notes = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/notes$/i);
    if (notes && req.method === "GET") {
      const room = rooms.get(notes[1].toUpperCase());
      if (!room) return json(res, 404, { error: "Room not found" });
      const tok = (req.headers["x-warroom-token"] as string) || url.searchParams.get("token");
      const seat = seatFrom(room, tok);
      if (!seat) return json(res, 401, { error: "Bad token" });
      tickCameo(room);
      saveRoom(room);
      json(res, 200, { notes: room.notes || [], notesVersion: room.notesVersion || 0 });
      return;
    }
    if (notes && req.method === "POST") {
      const room = rooms.get(notes[1].toUpperCase());
      if (!room) return json(res, 404, { error: "Room not found" });
      const body = await readBody(req);
      const tok = (req.headers["x-warroom-token"] as string) || body.token;
      const seat = seatFrom(room, tok);
      if (!seat) return json(res, 401, { error: "Bad token" });
      const text = sanitizeNote(body.text || "");
      if (!text) return json(res, 400, { error: "Empty note" });
      const power = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      const name = seat === "p2" ? room.state.players[1].name : room.state.players[0].name;
      pushNote(room, { id: newId(), from: seat, name: name || power, text, at: Date.now(), kind: "player" });
      room.stateVersion = (room.stateVersion || 1) + 1;
      saveRoom(room);
      broadcast(room);
      json(res, 200, viewOf(room, power));
      return;
    }
    const wildcard = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/wildcard$/i);
    if (wildcard && req.method === "POST") {
      const room = rooms.get(wildcard[1].toUpperCase());
      if (!room) return json(res, 404, { error: "Room not found" });
      const body = await readBody(req);
      const tok = (req.headers["x-warroom-token"] as string) || body.token;
      const seat = seatFrom(room, tok);
      if (!seat) return json(res, 401, { error: "Bad token" });
      const dup = findAction(room.actions || [], body.clientActionId);
      if (dup) return json(res, 200, dup.result);
      const vote = body.vote === "yes" ? "yes" : "no";
      const result = submitWildcardVote(room.state, seat, vote);
      if (!result.ok) return json(res, 400, result);
      room.stateVersion = (room.stateVersion || 1) + 1;
      saveRoom(room);
      broadcast(room);
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      const view = viewOf(room, you);
      if (body.clientActionId) room.actions = rememberAction(room.actions || [], { clientActionId: body.clientActionId, seat, turn: room.state.turn, result: view });
      json(res, 200, view);
      return;
    }
    const market = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/market$/i);
    if (market && req.method === "POST") {
      const room = rooms.get(market[1].toUpperCase());
      if (!room) return json(res, 404, { error: "Room not found" });
      const body = await readBody(req);
      const tok = (req.headers["x-warroom-token"] as string) || body.token;
      const seat = seatFrom(room, tok);
      if (!seat) return json(res, 401, { error: "Bad token" });
      const dup = findAction(room.actions || [], body.clientActionId);
      if (dup) return json(res, 200, dup.result);
      const result = tradeMarket(room.state, seat, String(body.choiceId || ""));
      if (!result.ok) return json(res, 400, result);
      room.stateVersion = (room.stateVersion || 1) + 1;
      saveRoom(room);
      broadcast(room);
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      const view = viewOf(room, you);
      if (body.clientActionId) room.actions = rememberAction(room.actions || [], { clientActionId: body.clientActionId, seat, turn: room.state.turn, result: view });
      json(res, 200, view);
      return;
    }
    const dossier = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/dossier$/i);
    if (dossier && req.method === "POST") {
      const room = rooms.get(dossier[1].toUpperCase());
      if (!room) return json(res, 404, { error: "Room not found" });
      const body = await readBody(req);
      const tok = (req.headers["x-warroom-token"] as string) || body.token;
      const seat = seatFrom(room, tok);
      if (!seat) return json(res, 401, { error: "Bad token" });
      const dup = findAction(room.actions || [], body.clientActionId);
      if (dup) return json(res, 200, dup.result);
      const result = resolveDossier(room.state, seat, String(body.cardId || ""), String(body.choiceId || ""));
      if (!result.ok) return json(res, 400, result);
      room.stateVersion = (room.stateVersion || 1) + 1;
      saveRoom(room);
      broadcast(room);
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      const view = viewOf(room, you);
      if (body.clientActionId) room.actions = rememberAction(room.actions || [], { clientActionId: body.clientActionId, seat, turn: room.state.turn, result: view });
      json(res, 200, view);
      return;
    }
    const duel = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/duel$/i);
    if (duel && req.method === "POST") {
      const room = rooms.get(duel[1].toUpperCase());
      if (!room) return json(res, 404, { error: "Room not found" });
      const body = await readBody(req);
      const tok = (req.headers["x-warroom-token"] as string) || body.token;
      const seat = seatFrom(room, tok);
      if (!seat) return json(res, 401, { error: "Bad token" });
      const result = lockDuel(room.state, seat, String(body.move || ""));
      if (!result.ok) return json(res, 400, result);
      room.stateVersion = (room.stateVersion || 1) + 1;
      saveRoom(room);
      broadcast(room);
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      json(res, 200, viewOf(room, you));
      return;
    }
    const orders = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/orders$/i);
    if (orders && req.method === "POST") {
      const room = rooms.get(orders[1].toUpperCase());
      if (!room) return json(res, 404, { error: "Room not found" });
      const body = await readBody(req);
      const tok = (req.headers["x-warroom-token"] as string) || body.token;
      const seat = seatFrom(room, tok);
      if (!seat) return json(res, 401, { error: "Bad token" });
      const dup = findAction(room.actions || [], body.clientActionId);
      if (dup) return json(res, 200, dup.result);
      if (turnMismatch(body.expectedTurn, room.state.turn)) {
        return json(res, 409, { error: "Turn already advanced", match: viewOf(room, seat === "p2" ? room.state.players[1].power : room.state.players[0].power) });
      }
      const result = submitOrders(room.state, seat, (body.orders || []) as Order[]);
      if (!result.ok) return json(res, result.error === "Already submitted" ? 409 : 400, result);
      const power = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      (body.orders || []).forEach((o: Order, i: number) => {
        pushLiveMove(room, { seat, power, type: o.type, target: o.target, label: o.label, at: Date.now(), n: i + 1 });
      });
      if (!room.state.players.every((p) => room.state.submitted[p.id])) room.waitStartedAt = room.waitStartedAt || Date.now();
      else {
        clearLiveMoves(room);
        pushNote(room, { id: newId(), from: "server", name: "WAR ROOM", text: `Turn ${Math.max(1, room.state.turn - 1)} resolved.`, at: Date.now(), kind: "event" });
      }
      room.stateVersion = (room.stateVersion || 1) + 1;
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      const view = viewOf(room, you);
      if (body.clientActionId) room.actions = rememberAction(room.actions || [], { clientActionId: body.clientActionId, seat, turn: room.state.turn, result: view });
      saveRoom(room);
      broadcast(room);
      json(res, 200, view);
      return;
    }
    const reset = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/reset$/i);
    if (reset && req.method === "POST") {
      const room = rooms.get(reset[1].toUpperCase());
      if (!room) return json(res, 404, { error: "Room not found" });
      const tok = (req.headers["x-warroom-token"] as string) || "";
      const seat = seatFrom(room, tok);
      if (!seat) return json(res, 401, { error: "Bad token" });
      if (room.state.mode === "mp" && room.tokens.p2 && seat !== "p1") {
        room.resetVotes = room.resetVotes || [];
        if (!room.resetVotes.includes(seat)) room.resetVotes.push(seat);
        if (!(room.resetVotes.includes("p1") && room.resetVotes.includes("p2"))) {
          saveRoom(room);
          return json(res, 202, { error: "Waiting for both seats to reset", pending: true });
        }
      }
      room.state = resetMatch(room.state);
      room.stateVersion = (room.stateVersion || 1) + 1;
      room.resetVotes = [];
      clearLiveMoves(room);
      room.cameoFired = false;
      room.notes = [];
      room.notesVersion = 0;
      saveRoom(room);
      broadcast(room);
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      json(res, 200, viewOf(room, you));
      return;
    }
    const auto = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/auto$/i);
    if (auto && req.method === "POST") {
      const room = rooms.get(auto[1].toUpperCase());
      if (!room) return json(res, 404, { error: "Room not found" });
      if (!room.state.players[1].isAi) return json(res, 400, { error: "Attract AI is single-player only" });
      const tok = (req.headers["x-warroom-token"] as string) || "";
      const seat = seatFrom(room, tok);
      if (!seat) return json(res, 401, { error: "Bad token" });
      const result = playAutonomousTurn(room.state, "high");
      if (!result.ok) return json(res, 400, result);
      saveRoom(room);
      broadcast(room);
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      json(res, 200, viewOf(room, you));
      return;
    }
    const force = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/force$/i);
    if (force && req.method === "POST") {
      const room = rooms.get(force[1].toUpperCase());
      if (!room) return json(res, 404, { error: "Room not found" });
      const body = await readBody(req);
      const cardId = String(body.cardId || "");
      const deskCard = cardId.startsWith("dossier-") || cardId === "pr-51" || cardId.startsWith("us-wild-") || cardId.startsWith("wild:");
      if (!room.state.players[1].isAi && !deskCard) return json(res, 400, { error: "Attract cards are single-player only" });
      const tok = (req.headers["x-warroom-token"] as string) || body.token;
      const seat = seatFrom(room, tok);
      if (!seat) return json(res, 401, { error: "Bad token" });
      if (!forceCard(room.state, cardId)) return json(res, 400, { error: "Unknown card" });
      room.stateVersion = (room.stateVersion || 1) + 1;
      saveRoom(room);
      broadcast(room);
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      json(res, 200, viewOf(room, you));
      return;
    }
    const why = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/why$/i);
    if (why && req.method === "GET") {
      const room = rooms.get(why[1].toUpperCase());
      if (!room) return json(res, 404, { error: "Room not found" });
      const nationId = url.searchParams.get("nation") || "usa";
      const field = url.searchParams.get("field") || "currency";
      const tok = (req.headers["x-warroom-token"] as string) || url.searchParams.get("token");
      const seat = seatFrom(room, tok);
      if (!seat) return json(res, 401, { error: "Bad token" });
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      json(res, 200, { chain: whyChain(room.state, nationId as any, field, you) });
      return;
    }
    const wsGate = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/ws$/i);
    if (wsGate && req.method === "GET") {
      json(res, 426, { error: "WebSocket required" });
      return;
    }
    const stream = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/stream$/i);
    if (stream && req.method === "GET") {
      const room = rooms.get(stream[1].toUpperCase());
      if (!room) return json(res, 404, { error: "Room not found" });
      res.writeHead(200, {
        "content-type": "text/event-stream",
        "cache-control": "no-store",
        connection: "keep-alive",
        "access-control-allow-origin": "*",
      });
      res.write(`data: ${JSON.stringify({ type: "hello", turn: room.state.turn, stateVersion: room.stateVersion || 1 })}\n\n`);
      room.clients.add(res);
      const beat = setInterval(() => {
        try { res.write(`: ping ${Date.now()}\n\n`); } catch { clearInterval(beat); }
      }, 25000);
      req.on("close", () => { clearInterval(beat); room.clients.delete(res); });
      return;
    }
    serveStatic(req, res);
  } catch (err) {
    json(res, 500, { error: String(err) });
  }
});

server.on("upgrade", (req, socket, head) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "local"}`);
  const live = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/(ws|stream)$/i);
  if (!live || !isWebSocketUpgrade(req)) {
    socket.destroy();
    return;
  }
  const room = rooms.get(live[1].toUpperCase());
  const tok = url.searchParams.get("token") || (req.headers["x-warroom-token"] as string | undefined);
  if (!room || !seatFrom(room, tok)) {
    socket.destroy();
    return;
  }
  if (head.length) socket.unshift(head);
  acceptWebSocket(req, socket);
  room.sockets.add(socket);
  setClimateReconnecting(room.state, false);
  try {
    sendWsText(socket, JSON.stringify({ type: "hello", turn: room.state.turn, stateVersion: room.stateVersion || 1 }));
  } catch { /* client already gone */ }
  attachWs(
    socket,
    (text) => {
      if (text === "ping") {
        try { sendWsText(socket, JSON.stringify({ type: "pong", at: Date.now() })); } catch { /* closed */ }
      }
    },
    () => {
      room.sockets.delete(socket);
      if (room.state.mode === "mp" && room.sockets.size < 2) setClimateReconnecting(room.state, true);
    },
  );
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`WarRoom listening on ${PORT}`);
});
