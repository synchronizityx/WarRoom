import { DurableObject } from "cloudflare:workers";
import {
  createMatch,
  eraPack,
  oppositePower,
  publicView,
  resetMatch,
  submitOrders,
  resolveDossier,
  submitWildcardVote,
  tradeMarket,
  lockDuel,
  type Difficulty,
  type EraId,
  type MatchState,
  type Mode,
  type Order,
  type PowerId,
} from "../src/engine/index.ts";
import { findAction, rememberAction, turnMismatch, type ActionRecord } from "../src/shared/dedup.ts";
import { newId, newRoomCode, newSeatToken, sanitizeRoomCode, sanitizeScreenName, sha256Hex } from "../src/shared/hash.ts";
import { canBindProfile, deviceOwnsProfile, pickIdentifyResult, rankMatches, seatsForDevice, type ProfileRecord } from "../src/shared/identity.ts";
import { mergeLockers, type SaveLocker, type SaveSlot } from "../src/shared/saves.ts";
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
} from "../src/shared/roomLive.ts";
import { notesShouldPersist } from "../src/shared/quota.ts";
import { GEO_SALT, PRIMARY_HANDLES, assignVisitorHandle, normalizeGeoKey, persistScreenName, pickFallbackHandle, primarySlotFromGeo } from "../src/shared/callsigns.ts";

interface Env {
  ROOMS: DurableObjectNamespace;
  PROFILES: DurableObjectNamespace;
  ASSETS: Fetcher;
  AUTO_HANDLE_GEO_HINTS?: string;
}

interface RoomDump {
  code: string;
  state: MatchState;
  tokens: Record<string, string>;
  profiles: Record<string, string>;
  stateVersion: number;
  resetVotes: string[];
  createdAt: number;
  updatedAt: number;
  liveMoves?: LiveMove[];
  notes?: RoomNote[];
  cameoFired?: boolean;
  waitStartedAt?: number;
  notesVersion?: number;
}

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type,x-warroom-token,x-warroom-profile,x-warroom-device",
  "access-control-allow-methods": "GET,POST,PUT,OPTIONS",
};

const ROOM_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const ROOM_CAP = 400;
const CREATE_WINDOW_MS = 10 * 60 * 1000;
const CREATE_LIMIT = 12;

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...CORS },
  });
}

function seatFrom(room: RoomDump, tok?: string | null) {
  if (!tok) return undefined;
  return Object.entries(room.tokens).find(([, t]) => t === tok)?.[0];
}

function spectatorView(room: RoomDump, you?: PowerId) {
  const view = publicView(room.state, room.code, you, {
    rivalJoined: room.state.mode !== "mp" || !!room.tokens.p2,
  }) as Record<string, unknown>;
  view.stateVersion = room.stateVersion;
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
    view.policyDuel = null;
    view.ambientIncident = null;
    view.harvest = undefined;
    view.crisis = room.state.crisis ? { id: "public", title: "Crisis in play", body: "", choices: [] } : null;
    view.rivalMoves = [];
    view.notes = [];
  }
  return view;
}

function tickCameo(room: RoomDump) {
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

async function networkSignature(req: Request): Promise<string> {
  const ip = req.headers.get("CF-Connecting-IP") || "";
  const cf = (req as Request & { cf?: { asn?: number; city?: string; region?: string } }).cf;
  const raw = `${ip}|${cf?.asn ?? ""}|${cf?.city ?? ""}|${cf?.region ?? ""}`;
  return sha256Hex(raw);
}

export class WarRoomDO extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS room_state (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          dump TEXT NOT NULL,
          state_version INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS actions (
          client_action_id TEXT PRIMARY KEY,
          seat TEXT NOT NULL,
          turn INTEGER NOT NULL,
          result TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
      `);
    });
  }

  load(): RoomDump | null {
    const row = this.ctx.storage.sql.exec<{ dump: string }>("SELECT dump FROM room_state WHERE id = 1").toArray()[0];
    if (!row) return null;
    return JSON.parse(row.dump) as RoomDump;
  }

  persist(room: RoomDump) {
    room.updatedAt = Date.now();
    this.ctx.storage.sql.exec(
      "INSERT INTO room_state (id, dump, state_version, updated_at) VALUES (1, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET dump = excluded.dump, state_version = excluded.state_version, updated_at = excluded.updated_at",
      JSON.stringify(room),
      room.stateVersion,
      room.updatedAt,
    );
  }

  actions(): ActionRecord[] {
    return this.ctx.storage.sql.exec<{ client_action_id: string; seat: string; turn: number; result: string }>(
      "SELECT client_action_id, seat, turn, result FROM actions ORDER BY created_at ASC",
    ).toArray().map((r) => ({
      clientActionId: r.client_action_id,
      seat: r.seat,
      turn: r.turn,
      result: JSON.parse(r.result),
    }));
  }

  remember(action: ActionRecord) {
    this.ctx.storage.sql.exec(
      "INSERT OR REPLACE INTO actions (client_action_id, seat, turn, result, created_at) VALUES (?, ?, ?, ?, ?)",
      action.clientActionId,
      action.seat,
      action.turn,
      JSON.stringify(action.result),
      Date.now(),
    );
    const extra = this.ctx.storage.sql.exec<{ client_action_id: string }>(
      "SELECT client_action_id FROM actions ORDER BY created_at DESC LIMIT -1 OFFSET 40",
    ).toArray();
    for (const row of extra) {
      this.ctx.storage.sql.exec("DELETE FROM actions WHERE client_action_id = ?", row.client_action_id);
    }
  }

  async touchAlarm() {
    await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }

  push(room: RoomDump) {
    const payload = JSON.stringify({ type: "update", turn: room.state.turn, phase: room.state.phase, stateVersion: room.stateVersion });
    for (const socket of this.ctx.getWebSockets()) {
      try { socket.send(payload); } catch { /* hibernated or closed */ }
    }
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    const text = typeof message === "string" ? message : new TextDecoder().decode(message);
    if (text === "ping") {
      try { ws.send(JSON.stringify({ type: "pong", at: Date.now() })); } catch { /* closed */ }
    }
  }

  async webSocketClose(_ws: WebSocket, _code: number, _reason: string, _wasClean: boolean) {
    /* hibernation API drops the socket; idle rooms sleep with no timers */
  }

  async webSocketError(_ws: WebSocket, _error: unknown) {
    /* closed sockets are omitted from getWebSockets() */
  }

  async fetch(req: Request) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

    if (url.pathname === "/create" && req.method === "POST") {
      if (this.load()) return json(409, { error: "Room code taken" });
      const body = await req.json() as Record<string, string>;
      const mode = (["mp", "sp", "campaign"].includes(body.mode) ? body.mode : "mp") as Mode;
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
        trackForce: body.trackForce,
      });
      const t = newSeatToken();
      const room: RoomDump = {
        code: body.code,
        state,
        tokens: { p1: t },
        profiles: body.profileId ? { p1: body.profileId } : {},
        stateVersion: 1,
        resetVotes: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      if (vsAi) room.tokens.p2 = newSeatToken();
      this.persist(room);
      await this.touchAlarm();
      return json(200, { code: room.code, token: t, playerId: "p1", match: spectatorView(room, playerPower) });
    }

    const room = this.load();
    if (!room) return json(404, { error: "Room not found" });

    if (url.pathname === "/join" && req.method === "POST") {
      const body = await req.json() as Record<string, string>;
      const existing = seatFrom(room, req.headers.get("x-warroom-token") || body.token);
      if (existing) {
        const you = existing === "p2" ? room.state.players[1].power : room.state.players[0].power;
        return json(200, { code: room.code, token: room.tokens[existing], playerId: existing, match: spectatorView(room, you) });
      }
      if (room.state.mode !== "mp") return json(400, { error: "That room is not multiplayer" });
      if (room.tokens.p2) return json(409, { error: "Room full" });
      const era = eraPack(room.state.era);
      const power = (body.power || room.state.players[1].power) as PowerId;
      room.state.players[1].power = power === room.state.players[0].power ? oppositePower(era, power) : power;
      room.state.players[1].name = sanitizeScreenName(body.name, "HOUSE 2");
      const t = newSeatToken();
      room.tokens.p2 = t;
      if (body.profileId) room.profiles.p2 = body.profileId;
      room.stateVersion += 1;
      this.persist(room);
      await this.touchAlarm();
      this.push(room);
      return json(200, { code: room.code, token: t, playerId: "p2", match: spectatorView(room, room.state.players[1].power) });
    }

    if (url.pathname === "/state" && req.method === "GET") {
      const tok = req.headers.get("x-warroom-token") || url.searchParams.get("token");
      const seat = seatFrom(room, tok);
      const you = seat === "p2" ? room.state.players[1].power : seat === "p1" ? room.state.players[0].power : undefined;
      const before = room.notesVersion || 0;
      tickCameo(room);
      if ((room.notesVersion || 0) !== before) {
        this.persist(room);
        this.push(room);
      }
      return json(200, spectatorView(room, you));
    }

    if (url.pathname === "/live" && req.method === "POST") {
      const body = await req.json() as { token?: string; type?: string; target?: string; label?: string; n?: number };
      const tok = req.headers.get("x-warroom-token") || body.token;
      const seat = seatFrom(room, tok);
      if (!seat) return json(401, { error: "Bad token" });
      if (room.state.submitted[seat]) return json(409, { error: "Already submitted" });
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
      room.stateVersion += 1;
      this.persist(room);
      this.push(room);
      return json(200, spectatorView(room, power));
    }

    if (url.pathname === "/notes" && req.method === "GET") {
      const tok = req.headers.get("x-warroom-token") || url.searchParams.get("token");
      const seat = seatFrom(room, tok);
      if (!seat) return json(401, { error: "Bad token" });
      const prevVersion = room.notesVersion;
      tickCameo(room);
      if (notesShouldPersist(prevVersion, room.notesVersion)) this.persist(room);
      return json(200, { notes: room.notes || [], notesVersion: room.notesVersion || 0 });
    }

    if (url.pathname === "/notes" && req.method === "POST") {
      const body = await req.json() as { token?: string; text?: string };
      const tok = req.headers.get("x-warroom-token") || body.token;
      const seat = seatFrom(room, tok);
      if (!seat) return json(401, { error: "Bad token" });
      const text = sanitizeNote(body.text || "");
      if (!text) return json(400, { error: "Empty note" });
      const power = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      const name = seat === "p2" ? room.state.players[1].name : room.state.players[0].name;
      pushNote(room, { id: newId(), from: seat, name: name || power, text, at: Date.now(), kind: "player" });
      room.stateVersion += 1;
      this.persist(room);
      this.push(room);
      return json(200, spectatorView(room, power));
    }

    if (url.pathname === "/wildcard" && req.method === "POST") {
      const body = await req.json() as { token?: string; vote?: string; clientActionId?: string };
      const tok = req.headers.get("x-warroom-token") || body.token;
      const seat = seatFrom(room, tok);
      if (!seat) return json(401, { error: "Bad token" });
      const dup = findAction(this.actions(), body.clientActionId);
      if (dup) return json(200, dup.result);
      const result = submitWildcardVote(room.state, seat, body.vote === "yes" ? "yes" : "no");
      if (!result.ok) return json(400, result);
      room.stateVersion += 1;
      this.persist(room);
      await this.touchAlarm();
      this.push(room);
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      const view = spectatorView(room, you);
      if (body.clientActionId) this.remember({ clientActionId: body.clientActionId, seat, turn: room.state.turn, result: view });
      return json(200, view);
    }

    if (url.pathname === "/market" && req.method === "POST") {
      const body = await req.json() as { token?: string; choiceId?: string; clientActionId?: string };
      const tok = req.headers.get("x-warroom-token") || body.token;
      const seat = seatFrom(room, tok);
      if (!seat) return json(401, { error: "Bad token" });
      const dup = findAction(this.actions(), body.clientActionId);
      if (dup) return json(200, dup.result);
      const result = tradeMarket(room.state, seat, String(body.choiceId || ""));
      if (!result.ok) return json(400, result);
      room.stateVersion += 1;
      this.persist(room);
      await this.touchAlarm();
      this.push(room);
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      const view = spectatorView(room, you);
      if (body.clientActionId) this.remember({ clientActionId: body.clientActionId, seat, turn: room.state.turn, result: view });
      return json(200, view);
    }

    if (url.pathname === "/dossier" && req.method === "POST") {
      const body = await req.json() as { token?: string; cardId?: string; choiceId?: string; clientActionId?: string };
      const tok = req.headers.get("x-warroom-token") || body.token;
      const seat = seatFrom(room, tok);
      if (!seat) return json(401, { error: "Bad token" });
      const dup = findAction(this.actions(), body.clientActionId);
      if (dup) return json(200, dup.result);
      const result = resolveDossier(room.state, seat, String(body.cardId || ""), String(body.choiceId || ""));
      if (!result.ok) return json(400, result);
      room.stateVersion += 1;
      this.persist(room);
      await this.touchAlarm();
      this.push(room);
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      const view = spectatorView(room, you);
      if (body.clientActionId) this.remember({ clientActionId: body.clientActionId, seat, turn: room.state.turn, result: view });
      return json(200, view);
    }

    if (url.pathname === "/duel" && req.method === "POST") {
      const body = await req.json() as { token?: string; move?: string };
      const tok = req.headers.get("x-warroom-token") || body.token;
      const seat = seatFrom(room, tok);
      if (!seat) return json(401, { error: "Bad token" });
      const result = lockDuel(room.state, seat, String(body.move || ""));
      if (!result.ok) return json(400, result);
      room.stateVersion += 1;
      this.persist(room);
      await this.touchAlarm();
      this.push(room);
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      return json(200, spectatorView(room, you));
    }

    if (url.pathname === "/orders" && req.method === "POST") {
      const body = await req.json() as { token?: string; orders?: Order[]; clientActionId?: string; expectedTurn?: number };
      const tok = req.headers.get("x-warroom-token") || body.token;
      const seat = seatFrom(room, tok);
      if (!seat) return json(401, { error: "Bad token" });
      const dup = findAction(this.actions(), body.clientActionId);
      if (dup) return json(200, dup.result);
      if (turnMismatch(body.expectedTurn, room.state.turn)) {
        return json(409, { error: "Turn already advanced", match: spectatorView(room, seat === "p2" ? room.state.players[1].power : room.state.players[0].power) });
      }
      const result = submitOrders(room.state, seat, (body.orders || []) as Order[]);
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      if (result.ok) {
        (body.orders || []).forEach((o, i) => {
          pushLiveMove(room, { seat, power: you, type: o.type, target: o.target, label: o.label, at: Date.now(), n: i + 1 });
        });
        if (!room.state.players.every((p) => room.state.submitted[p.id])) room.waitStartedAt = room.waitStartedAt || Date.now();
        else {
          clearLiveMoves(room);
          pushNote(room, { id: newId(), from: "server", name: "WAR ROOM", text: `Turn ${Math.max(1, room.state.turn - 1)} resolved.`, at: Date.now(), kind: "event" });
        }
      }
      if (!result.ok) {
        if (result.error === "Already submitted" && body.clientActionId) {
          const view = spectatorView(room, you);
          this.remember({ clientActionId: body.clientActionId, seat, turn: room.state.turn, result: view });
          return json(200, view);
        }
        return json(result.error === "Already submitted" ? 409 : 400, result);
      }
      room.stateVersion += 1;
      room.resetVotes = [];
      this.persist(room);
      const view = spectatorView(room, you);
      if (body.clientActionId) this.remember({ clientActionId: body.clientActionId, seat, turn: Number(body.expectedTurn || room.state.turn), result: view });
      await this.touchAlarm();
      this.push(room);
      // TODO(FEATURE-VAULT): fire a turn-ready webhook when the rival still needs to lock orders.
      return json(200, view);
    }

    if (url.pathname === "/reset" && req.method === "POST") {
      const tok = req.headers.get("x-warroom-token");
      const seat = seatFrom(room, tok);
      if (!seat) return json(401, { error: "Bad token" });
      if (room.state.mode === "mp" && room.tokens.p2 && seat !== "p1") {
        if (!room.resetVotes.includes(seat)) room.resetVotes.push(seat);
        if (!(room.resetVotes.includes("p1") && room.resetVotes.includes("p2"))) {
          this.persist(room);
          return json(202, { error: "Waiting for both seats to reset", pending: true });
        }
      }
      room.state = resetMatch(room.state);
      room.stateVersion += 1;
      room.resetVotes = [];
      clearLiveMoves(room);
      room.cameoFired = false;
      room.notes = [];
      room.notesVersion = 0;
      this.persist(room);
      await this.touchAlarm();
      this.push(room);
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      return json(200, spectatorView(room, you));
    }

    if (url.pathname === "/stream" || url.pathname === "/ws") {
      if (req.headers.get("Upgrade") !== "websocket") {
        return json(426, { error: "WebSocket required" });
      }
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      this.ctx.acceptWebSocket(server);
      try {
        server.send(JSON.stringify({ type: "hello", turn: room.state.turn, stateVersion: room.stateVersion }));
      } catch { /* client already gone */ }
      return new Response(null, { status: 101, webSocket: client });
    }

    return json(404, { error: "Unknown room route" });
  }
}

export class ProfileDO extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS profiles (
          profile_id TEXT PRIMARY KEY,
          screen_name TEXT NOT NULL,
          hardware_hashes TEXT NOT NULL,
          network_hashes TEXT NOT NULL,
          device_ids TEXT NOT NULL,
          seats TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS saves (
          slot TEXT PRIMARY KEY,
          payload TEXT NOT NULL,
          save_version INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS meta (
          k TEXT PRIMARY KEY,
          v TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS creates (
          network_hash TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS profile_devices (
          device_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS profile_hardware (
          hardware_hash TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          PRIMARY KEY (hardware_hash, profile_id)
        );
        CREATE TABLE IF NOT EXISTS profile_networks (
          network_hash TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          PRIMARY KEY (network_hash, profile_id)
        );
        CREATE TABLE IF NOT EXISTS profile_signals (
          signal_hash TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          PRIMARY KEY (signal_hash, profile_id)
        );
        CREATE INDEX IF NOT EXISTS idx_profile_hardware_hash ON profile_hardware(hardware_hash);
        CREATE INDEX IF NOT EXISTS idx_profile_networks_hash ON profile_networks(network_hash);
        CREATE INDEX IF NOT EXISTS idx_profile_signals_hash ON profile_signals(signal_hash);
      `);
      this.backfillProfileIndex();
    });
  }

  private isIndex() {
    return this.ctx.id.name === "index";
  }

  private rowToProfile(r: {
    profile_id: string; screen_name: string; hardware_hashes: string; network_hashes: string; device_ids: string; seats: string;
  }): ProfileRecord {
    return {
      profileId: r.profile_id,
      screenName: r.screen_name,
      hardwareHashes: JSON.parse(r.hardware_hashes),
      networkHashes: JSON.parse(r.network_hashes),
      deviceIds: JSON.parse(r.device_ids),
      signalHashes: [],
      seats: JSON.parse(r.seats),
    };
  }

  private readProfile(profileId: string): ProfileRecord | undefined {
    const row = this.ctx.storage.sql.exec<{
      profile_id: string; screen_name: string; hardware_hashes: string; network_hashes: string; device_ids: string; seats: string;
    }>("SELECT profile_id, screen_name, hardware_hashes, network_hashes, device_ids, seats FROM profiles WHERE profile_id = ?", profileId).toArray()[0];
    if (!row) return undefined;
    const profile = this.rowToProfile(row);
    profile.signalHashes = this.ctx.storage.sql.exec<{ signal_hash: string }>(
      "SELECT signal_hash FROM profile_signals WHERE profile_id = ?",
      profileId,
    ).toArray().map((r) => r.signal_hash);
    return profile;
  }

  private lookupProfiles(query: { deviceId?: string; hardwareHash?: string; networkHash?: string; signalHash?: string }): ProfileRecord[] {
    const ids = new Set<string>();
    if (query.deviceId) {
      const hit = this.ctx.storage.sql.exec<{ profile_id: string }>(
        "SELECT profile_id FROM profile_devices WHERE device_id = ?",
        query.deviceId,
      ).toArray()[0];
      if (hit) ids.add(hit.profile_id);
    }
    if (query.hardwareHash) {
      for (const row of this.ctx.storage.sql.exec<{ profile_id: string }>(
        "SELECT profile_id FROM profile_hardware WHERE hardware_hash = ?",
        query.hardwareHash,
      ).toArray()) ids.add(row.profile_id);
    }
    if (query.networkHash) {
      for (const row of this.ctx.storage.sql.exec<{ profile_id: string }>(
        "SELECT profile_id FROM profile_networks WHERE network_hash = ?",
        query.networkHash,
      ).toArray()) ids.add(row.profile_id);
    }
    if (query.signalHash) {
      for (const row of this.ctx.storage.sql.exec<{ profile_id: string }>(
        "SELECT profile_id FROM profile_signals WHERE signal_hash = ?",
        query.signalHash,
      ).toArray()) ids.add(row.profile_id);
    }
    return [...ids].map((id) => this.readProfile(id)).filter((p): p is ProfileRecord => !!p);
  }

  private takenNames() {
    return this.ctx.storage.sql.exec<{ screen_name: string }>("SELECT screen_name FROM profiles").toArray().map((r) => r.screen_name);
  }

  private metaGet(key: string) {
    return this.ctx.storage.sql.exec<{ v: string }>("SELECT v FROM meta WHERE k = ?", key).toArray()[0]?.v || "";
  }

  private metaSet(key: string, value: string) {
    this.ctx.storage.sql.exec("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", key, value);
  }

  private indexProfile(p: ProfileRecord) {
    this.ctx.storage.sql.exec("DELETE FROM profile_devices WHERE profile_id = ?", p.profileId);
    this.ctx.storage.sql.exec("DELETE FROM profile_hardware WHERE profile_id = ?", p.profileId);
    this.ctx.storage.sql.exec("DELETE FROM profile_networks WHERE profile_id = ?", p.profileId);
    this.ctx.storage.sql.exec("DELETE FROM profile_signals WHERE profile_id = ?", p.profileId);
    for (const id of p.deviceIds) {
      this.ctx.storage.sql.exec("INSERT OR REPLACE INTO profile_devices (device_id, profile_id) VALUES (?, ?)", id, p.profileId);
    }
    for (const hash of p.hardwareHashes) {
      this.ctx.storage.sql.exec("INSERT OR REPLACE INTO profile_hardware (hardware_hash, profile_id) VALUES (?, ?)", hash, p.profileId);
    }
    for (const hash of p.networkHashes) {
      this.ctx.storage.sql.exec("INSERT OR REPLACE INTO profile_networks (network_hash, profile_id) VALUES (?, ?)", hash, p.profileId);
    }
    for (const hash of p.signalHashes || []) {
      this.ctx.storage.sql.exec("INSERT OR REPLACE INTO profile_signals (signal_hash, profile_id) VALUES (?, ?)", hash, p.profileId);
    }
  }

  private backfillProfileIndex() {
    const indexed = this.ctx.storage.sql.exec<{ n: number }>("SELECT COUNT(*) as n FROM profile_devices").toArray()[0]?.n || 0;
    const profiles = this.ctx.storage.sql.exec<{ n: number }>("SELECT COUNT(*) as n FROM profiles").toArray()[0]?.n || 0;
    if (indexed || !profiles) return;
    for (const row of this.ctx.storage.sql.exec<{
      profile_id: string; screen_name: string; hardware_hashes: string; network_hashes: string; device_ids: string; seats: string;
    }>("SELECT profile_id, screen_name, hardware_hashes, network_hashes, device_ids, seats FROM profiles").toArray()) {
      this.indexProfile(this.rowToProfile(row));
    }
  }

  private writeProfile(p: ProfileRecord) {
    this.ctx.storage.sql.exec(
      `INSERT INTO profiles (profile_id, screen_name, hardware_hashes, network_hashes, device_ids, seats, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(profile_id) DO UPDATE SET screen_name = excluded.screen_name, hardware_hashes = excluded.hardware_hashes,
       network_hashes = excluded.network_hashes, device_ids = excluded.device_ids, seats = excluded.seats, updated_at = excluded.updated_at`,
      p.profileId,
      p.screenName,
      JSON.stringify(p.hardwareHashes),
      JSON.stringify(p.networkHashes),
      JSON.stringify(p.deviceIds),
      JSON.stringify(p.seats),
      Date.now(),
    );
    this.indexProfile(p);
  }

  private roomCount(): number {
    const row = this.ctx.storage.sql.exec<{ v: string }>("SELECT v FROM meta WHERE k = 'roomCount'").toArray()[0];
    return Number(row?.v || 0);
  }

  async fetch(req: Request) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

    if (this.isIndex() && url.pathname === "/identify" && req.method === "POST") {
      const body = await req.json() as { deviceId?: string; hardwareHash?: string; networkHash?: string; signalHash?: string; geoHash?: string; geoHints?: string; screenName?: string; confirmProfileId?: string };
      const attach = (hit: ProfileRecord, bindDevice = deviceOwnsProfile(hit, body.deviceId)) => {
        if (bindDevice && body.deviceId && !hit.deviceIds.includes(body.deviceId)) hit.deviceIds.push(body.deviceId);
        if (body.hardwareHash && !hit.hardwareHashes.includes(body.hardwareHash)) hit.hardwareHashes.push(body.hardwareHash);
        if (body.networkHash && !hit.networkHashes.includes(body.networkHash)) hit.networkHashes.push(body.networkHash);
        hit.signalHashes = hit.signalHashes || [];
        if (body.signalHash && !hit.signalHashes.includes(body.signalHash)) hit.signalHashes.push(body.signalHash);
      };
      if (body.confirmProfileId) {
        const hit = this.readProfile(body.confirmProfileId);
        if (!hit) return json(404, { error: "Unknown profile" });
        const ownsDevice = deviceOwnsProfile(hit, body.deviceId);
        if (ownsDevice) {
          attach(hit, true);
          if (body.screenName) hit.screenName = sanitizeScreenName(persistScreenName(body.screenName, hit.screenName), hit.screenName);
          this.writeProfile(hit);
        }
        return json(200, {
          confidence: ownsDevice ? "high" : "medium",
          profileId: ownsDevice ? hit.profileId : null,
          screenName: hit.screenName,
          seats: seatsForDevice(hit, body.deviceId),
          matches: [],
        });
      }
      const slot = primarySlotFromGeo(body.geoHash, body.geoHints);
      const profiles = this.lookupProfiles({ deviceId: body.deviceId, hardwareHash: body.hardwareHash, networkHash: body.networkHash, signalHash: body.signalHash });
      const ranked = rankMatches({ deviceId: body.deviceId, hardwareHash: body.hardwareHash, networkHash: body.networkHash, signalHash: body.signalHash }, profiles);
      const picked = pickIdentifyResult(ranked);
      if (slot) {
        const claimed = this.metaGet(`primary:${slot}`);
        const primary = claimed ? this.readProfile(claimed) : undefined;
        const signalOk = !!(primary && body.signalHash && (primary.signalHashes || []).includes(body.signalHash));
        const netOk = !!(primary && body.networkHash && primary.networkHashes.includes(body.networkHash));
        const deviceOk = !!(primary && deviceOwnsProfile(primary, body.deviceId));
        if (primary && (deviceOk || (signalOk && netOk))) {
          attach(primary, true);
          this.writeProfile(primary);
          return json(200, { confidence: "high", profileId: primary.profileId, screenName: primary.screenName, seats: seatsForDevice(primary, body.deviceId), matches: [] });
        }
        if (!primary) {
          const existing = picked.auto ? this.readProfile(picked.auto.profileId) : undefined;
          if (existing) {
            attach(existing, true);
            existing.screenName = PRIMARY_HANDLES[slot];
            this.writeProfile(existing);
            this.metaSet(`primary:${slot}`, existing.profileId);
            return json(200, { confidence: "high", profileId: existing.profileId, screenName: existing.screenName, seats: seatsForDevice(existing, body.deviceId), matches: [] });
          }
        }
      }
      const claimingPrimary = !!(slot && !this.metaGet(`primary:${slot}`));
      if (!claimingPrimary && picked.auto) {
        const hit = this.readProfile(picked.auto.profileId)!;
        const primaryRecover = hit.screenName === "JON" || hit.screenName === "NATE";
        attach(hit, deviceOwnsProfile(hit, body.deviceId) || primaryRecover);
        this.writeProfile(hit);
        return json(200, { confidence: "high", profileId: hit.profileId, screenName: hit.screenName, seats: seatsForDevice(hit, body.deviceId), matches: picked.matches });
      }
      const mediumPending = !claimingPrimary && (picked.confidence === "medium" || (picked.confidence === "high" && picked.matches.length > 1));
      const profileId = newId();
      const assigned = assignVisitorHandle({
        requested: body.screenName,
        taken: this.takenNames(),
        slot: slot && !this.metaGet(`primary:${slot}`) ? slot : null,
      });
      const created: ProfileRecord = {
        profileId,
        screenName: sanitizeScreenName(assigned, pickFallbackHandle(this.takenNames())),
        deviceIds: body.deviceId ? [body.deviceId] : [],
        hardwareHashes: body.hardwareHash ? [body.hardwareHash] : [],
        networkHashes: body.networkHash ? [body.networkHash] : [],
        signalHashes: body.signalHash ? [body.signalHash] : [],
        seats: [],
      };
      this.writeProfile(created);
      if (slot && created.screenName === PRIMARY_HANDLES[slot]) this.metaSet(`primary:${slot}`, profileId);
      if (mediumPending) {
        return json(200, {
          confidence: picked.confidence,
          profileId,
          screenName: created.screenName,
          seats: [],
          matches: picked.matches.map((m) => ({ profileId: m.profileId, screenName: m.screenName, seats: m.seats.map((s) => ({ code: s.code, seat: s.seat, playerId: s.playerId })), confidence: m.confidence })),
          fresh: true,
        });
      }
      return json(200, { confidence: created.screenName === "JON" || created.screenName === "NATE" ? "high" : "low", profileId, screenName: created.screenName, seats: [], matches: [], fresh: true });
    }

    if (this.isIndex() && url.pathname === "/bind" && req.method === "POST") {
      const body = await req.json() as { profileId?: string; screenName?: string; deviceId?: string; hardwareHash?: string; networkHash?: string; signalHash?: string; seat?: { code: string; seat: string; token: string; playerId: string } };
      let hit = body.profileId ? this.readProfile(body.profileId) : undefined;
      if (hit && !canBindProfile(hit, body.deviceId)) return json(403, { error: "Profile is bound to another device" });
      if (!hit) {
        hit = {
          profileId: body.profileId || newId(),
          screenName: sanitizeScreenName(assignVisitorHandle({ requested: body.screenName, taken: this.takenNames() }), pickFallbackHandle(this.takenNames())),
          deviceIds: [],
          hardwareHashes: [],
          networkHashes: [],
          signalHashes: [],
          seats: [],
        };
      }
      if (body.screenName) hit.screenName = sanitizeScreenName(persistScreenName(body.screenName, hit.screenName), hit.screenName);
      if (body.deviceId && !hit.deviceIds.includes(body.deviceId)) hit.deviceIds.push(body.deviceId);
      if (body.hardwareHash && !hit.hardwareHashes.includes(body.hardwareHash)) hit.hardwareHashes.push(body.hardwareHash);
      if (body.networkHash && !hit.networkHashes.includes(body.networkHash)) hit.networkHashes.push(body.networkHash);
      hit.signalHashes = hit.signalHashes || [];
      if (body.signalHash && !hit.signalHashes.includes(body.signalHash)) hit.signalHashes.push(body.signalHash);
      if (body.seat) {
        hit.seats = hit.seats.filter((s) => s.code !== body.seat!.code);
        hit.seats.unshift(body.seat);
        hit.seats = hit.seats.slice(0, 8);
      }
      this.writeProfile(hit);
      return json(200, { ok: true, profileId: hit.profileId, screenName: hit.screenName });
    }

    if (this.isIndex() && url.pathname === "/allow-create" && req.method === "POST") {
      const body = await req.json() as { networkHash?: string };
      const now = Date.now();
      this.ctx.storage.sql.exec("DELETE FROM creates WHERE created_at < ?", now - CREATE_WINDOW_MS);
      const recent = this.ctx.storage.sql.exec<{ n: number }>(
        "SELECT COUNT(*) as n FROM creates WHERE network_hash = ?",
        body.networkHash || "unknown",
      ).one().n;
      if (recent >= CREATE_LIMIT) return json(429, { error: "Too many rooms. Wait a few minutes." });
      if (this.roomCount() >= ROOM_CAP) return json(429, { error: "Room cap reached" });
      this.ctx.storage.sql.exec("INSERT INTO creates (network_hash, created_at) VALUES (?, ?)", body.networkHash || "unknown", now);
      const nextCount = this.roomCount() + 1;
      this.ctx.storage.sql.exec("INSERT INTO meta (k, v) VALUES ('roomCount', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", String(nextCount));
      return json(200, { ok: true });
    }

    if (!this.isIndex() && url.pathname === "/saves" && req.method === "GET") {
      const slots: Record<string, SaveSlot> = {};
      for (const row of this.ctx.storage.sql.exec<{ slot: string; payload: string; save_version: number; updated_at: number }>("SELECT * FROM saves").toArray()) {
        slots[row.slot] = { slot: row.slot, payload: JSON.parse(row.payload), saveVersion: row.save_version, updatedAt: row.updated_at };
      }
      return json(200, { slots });
    }

    if (!this.isIndex() && url.pathname === "/saves" && (req.method === "PUT" || req.method === "POST")) {
      const body = await req.json() as SaveLocker;
      const current: SaveLocker = { slots: {} };
      for (const row of this.ctx.storage.sql.exec<{ slot: string; payload: string; save_version: number; updated_at: number }>("SELECT * FROM saves").toArray()) {
        current.slots[row.slot] = { slot: row.slot, payload: JSON.parse(row.payload), saveVersion: row.save_version, updatedAt: row.updated_at };
      }
      const merged = mergeLockers(current, { slots: body.slots || {} });
      for (const slot of Object.values(merged.slots)) {
        this.ctx.storage.sql.exec(
          "INSERT INTO saves (slot, payload, save_version, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(slot) DO UPDATE SET payload = excluded.payload, save_version = excluded.save_version, updated_at = excluded.updated_at",
          slot.slot,
          JSON.stringify(slot.payload),
          slot.saveVersion,
          slot.updatedAt,
        );
      }
      return json(200, merged);
    }

    return json(404, { error: "Unknown profile route" });
  }
}

function profileIndex(env: Env) {
  return env.PROFILES.get(env.PROFILES.idFromName("index"));
}

function profileStore(env: Env, profileId: string) {
  return env.PROFILES.get(env.PROFILES.idFromName(profileId));
}

export default {
  async fetch(req: Request, env: Env) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (url.pathname === "/api/health") return json(200, { ok: true, name: "WarRoom" });
    if (url.pathname === "/api/campaigns") return json(200, []);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);

    const net = await networkSignature(req);

    if (url.pathname === "/api/identify" && req.method === "POST") {
      const body = await req.json() as Record<string, string>;
      const cf = (req as Request & { cf?: { city?: string; region?: string; regionCode?: string; country?: string } }).cf;
      const geoHash = await sha256Hex(`${GEO_SALT}|${normalizeGeoKey({ country: cf?.country, region: cf?.regionCode || cf?.region, city: cf?.city })}`);
      return profileIndex(env).fetch(new Request(new URL("/identify", url.origin), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...body, networkHash: net, geoHash, geoHints: env.AUTO_HANDLE_GEO_HINTS || "" }),
      }));
    }

    if (url.pathname === "/api/bind" && req.method === "POST") {
      const body = await req.json() as Record<string, unknown>;
      return profileIndex(env).fetch(new Request(new URL("/bind", url.origin), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...body, networkHash: net }),
      }));
    }

    if (url.pathname === "/api/saves" && req.method === "GET") {
      const profileId = req.headers.get("x-warroom-profile") || url.searchParams.get("profileId") || "";
      if (!profileId) return json(401, { error: "No profile" });
      return profileStore(env, profileId).fetch(new Request(new URL("/saves", url.origin), { method: "GET" }));
    }

    if (url.pathname === "/api/saves" && (req.method === "PUT" || req.method === "POST")) {
      const profileId = req.headers.get("x-warroom-profile") || url.searchParams.get("profileId") || "";
      if (!profileId) return json(401, { error: "No profile" });
      return profileStore(env, profileId).fetch(new Request(new URL("/saves", url.origin), {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: await req.text(),
      }));
    }

    if (url.pathname === "/api/rooms" && req.method === "POST") {
      const allow = await profileIndex(env).fetch(new Request(new URL("/allow-create", url.origin), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ networkHash: net }),
      }));
      if (!allow.ok) return allow;
      const body = await req.json() as Record<string, string>;
      const requested = sanitizeRoomCode(body.code || "");
      const code = requested || newRoomCode();
      const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
      return stub.fetch(new Request(new URL("/create", url.origin), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...body, code, name: sanitizeScreenName(body.name, "HOUSE 1") }),
      }));
    }

    const match = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)(?:\/(join|orders|wildcard|market|dossier|reset|stream|ws|live|notes))?$/i);
    if (!match) return json(404, { error: "Not found" });
    const code = sanitizeRoomCode(match[1]);
    const action = match[2] || "state";
    const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
    const dest = new URL(`/${action === "state" ? "state" : action}`, url.origin);
    dest.search = url.search;
    return stub.fetch(new Request(dest, req));
  },
};
