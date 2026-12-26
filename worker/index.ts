// TODO(DELUXE-PASS-2): shared rooms.ts, crypto seat tokens, 30-day TTL alarm, SSE heartbeat, spectator intel strip, host-only reset.
import {
  createMatch,
  eraPack,
  oppositePower,
  publicView,
  resetMatch,
  submitOrders,
  submitWildcardVote,
  type Difficulty,
  type EraId,
  type MatchState,
  type Mode,
  type Order,
  type PowerId,
} from "../src/engine/index.ts";

interface Env {
  ROOMS: DurableObjectNamespace;
  ASSETS: Fetcher;
}

interface RoomDump {
  code: string;
  state: MatchState;
  tokens: Record<string, string>;
}

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type,x-warroom-token",
  "access-control-allow-methods": "GET,POST,OPTIONS",
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...CORS },
  });
}

function token() {
  return crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "").slice(0, 8);
}

function roomCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  const bytes = crypto.getRandomValues(new Uint8Array(5));
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return out;
}

function seatFrom(room: RoomDump, tok?: string | null) {
  if (!tok) return undefined;
  return Object.entries(room.tokens).find(([, t]) => t === tok)?.[0];
}

function viewOf(room: RoomDump, you?: PowerId) {
  return publicView(room.state, room.code, you, {
    rivalJoined: room.state.mode !== "mp" || !!room.tokens.p2,
  });
}

export class WarRoomDO {
  ctx: DurableObjectState;
  sockets: Set<WebSocket>;

  constructor(ctx: DurableObjectState) {
    this.ctx = ctx;
    this.sockets = new Set();
  }

  async load(): Promise<RoomDump | null> {
    return ((await this.ctx.storage.get("room")) as RoomDump | undefined) || null;
  }

  async save(room: RoomDump) {
    await this.ctx.storage.put("room", room);
  }

  push(room: RoomDump) {
    const payload = JSON.stringify({ type: "update", turn: room.state.turn, phase: room.state.phase });
    for (const ws of this.sockets) {
      try { ws.send(payload); } catch { this.sockets.delete(ws); }
    }
  }

  async fetch(req: Request) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

    if (url.pathname === "/create" && req.method === "POST") {
      if (await this.load()) return json(409, { error: "Room code taken" });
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
        playerName: body.name || "Player 1",
      });
      const t = token();
      const room: RoomDump = { code: body.code, state, tokens: { p1: t } };
      if (vsAi) room.tokens.p2 = token();
      await this.save(room);
      return json(200, { code: room.code, token: t, playerId: "p1", match: viewOf(room, playerPower) });
    }

    const room = await this.load();
    if (!room) return json(404, { error: "Room not found" });

    if (url.pathname === "/join" && req.method === "POST") {
      if (room.state.mode !== "mp") return json(400, { error: "That room is not multiplayer" });
      if (room.tokens.p2) return json(409, { error: "Room full" });
      const body = await req.json() as Record<string, string>;
      const era = eraPack(room.state.era);
      const power = (body.power || room.state.players[1].power) as PowerId;
      room.state.players[1].power = power === room.state.players[0].power ? oppositePower(era, power) : power;
      room.state.players[1].name = body.name || "Player 2";
      const t = token();
      room.tokens.p2 = t;
      await this.save(room);
      this.push(room);
      return json(200, { code: room.code, token: t, playerId: "p2", match: viewOf(room, room.state.players[1].power) });
    }

    if (url.pathname === "/state" && req.method === "GET") {
      const tok = req.headers.get("x-warroom-token") || url.searchParams.get("token");
      const seat = seatFrom(room, tok);
      const you = seat === "p2" ? room.state.players[1].power : seat === "p1" ? room.state.players[0].power : undefined;
      return json(200, viewOf(room, you));
    }

    if (url.pathname === "/wildcard" && req.method === "POST") {
      const body = await req.json() as { token?: string; vote?: string };
      const tok = req.headers.get("x-warroom-token") || body.token;
      const seat = seatFrom(room, tok);
      if (!seat) return json(401, { error: "Bad token" });
      const result = submitWildcardVote(room.state, seat, body.vote === "yes" ? "yes" : "no");
      if (!result.ok) return json(400, result);
      await this.save(room);
      this.push(room);
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      return json(200, viewOf(room, you));
    }

    if (url.pathname === "/orders" && req.method === "POST") {
      const body = await req.json() as { token?: string; orders?: Order[] };
      const tok = req.headers.get("x-warroom-token") || body.token;
      const seat = seatFrom(room, tok);
      if (!seat) return json(401, { error: "Bad token" });
      const result = submitOrders(room.state, seat, (body.orders || []) as Order[]);
      if (!result.ok) return json(result.error === "Already submitted" ? 409 : 400, result);
      await this.save(room);
      this.push(room);
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      return json(200, viewOf(room, you));
    }

    if (url.pathname === "/reset" && req.method === "POST") {
      const tok = req.headers.get("x-warroom-token");
      const seat = seatFrom(room, tok);
      if (!seat) return json(401, { error: "Bad token" });
      room.state = resetMatch(room.state);
      await this.save(room);
      this.push(room);
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      return json(200, viewOf(room, you));
    }

    if (url.pathname === "/ws") {
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      server.accept();
      this.sockets.add(server);
      server.send(JSON.stringify({ type: "hello", turn: room.state.turn }));
      server.addEventListener("close", () => this.sockets.delete(server));
      server.addEventListener("error", () => this.sockets.delete(server));
      return new Response(null, { status: 101, webSocket: client });
    }

    if (url.pathname === "/stream") {
      const { readable, writable } = new TransformStream();
      const writer = writable.getWriter();
      const encoder = new TextEncoder();
      await writer.write(encoder.encode(`data: ${JSON.stringify({ type: "hello", turn: room.state.turn })}\n\n`));
      const wsPair = new WebSocketPair();
      const server = wsPair[1];
      server.accept();
      this.sockets.add(server);
      server.addEventListener("message", (ev) => {
        void writer.write(encoder.encode(`data: ${String(ev.data)}\n\n`));
      });
      return new Response(readable, {
        headers: { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive", ...CORS },
      });
    }

    return json(404, { error: "Unknown room route" });
  }
}

export default {
  async fetch(req: Request, env: Env) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (url.pathname === "/api/health") return json(200, { ok: true, name: "WarRoomMP" });
    if (url.pathname === "/api/campaigns") return json(200, []);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);

    if (url.pathname === "/api/rooms" && req.method === "POST") {
      const body = await req.json() as Record<string, string>;
      const code = String(body.code || roomCode()).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12) || roomCode();
      const id = env.ROOMS.idFromName(code);
      const stub = env.ROOMS.get(id);
      return stub.fetch(new Request(new URL("/create", url.origin), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...body, code }),
      }));
    }

    const match = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)(?:\/(join|orders|wildcard|reset|stream|ws))?$/i);
    if (!match) return json(404, { error: "Not found" });
    const code = match[1].toUpperCase();
    const action = match[2] || "state";
    const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
    const dest = new URL(`/${action === "state" ? "state" : action}`, url.origin);
    dest.search = url.search;
    return stub.fetch(new Request(dest, req));
  },
};
