// TODO(DELUXE-PASS-2): crypto seat tokens, sanitized room codes, spectator intel strip, host-or-both reset.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CAMPAIGNS,
  ERAS,
  createMatch,
  eraPack,
  forceCard,
  oppositePower,
  playAutonomousTurn,
  publicView,
  resetMatch,
  scenarioPool,
  submitOrders,
  submitWildcardVote,
  whyChain,
  type Difficulty,
  type EraId,
  type MatchState,
  type Mode,
  type Order,
  type PowerId,
} from "../engine/index.ts";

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
}

const rooms = new Map<string, Room>();

function loadRooms() {
  if (!fs.existsSync(DATA)) return;
  for (const file of fs.readdirSync(DATA)) {
    if (!file.endsWith(".json")) continue;
    try {
      const room = JSON.parse(fs.readFileSync(path.join(DATA, file), "utf8")) as Room;
      room.clients = new Set();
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
  const dump = { code: room.code, state: room.state, tokens: room.tokens };
  fs.writeFileSync(path.join(DATA, `${room.code}.json`), JSON.stringify(dump));
}

function code(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 5; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return rooms.has(out) ? code() : out;
}

function token(): string {
  return Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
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

function broadcast(room: Room) {
  const payload = `data: ${JSON.stringify({ type: "update", turn: room.state.turn, phase: room.state.phase })}\n\n`;
  for (const client of room.clients) {
    try {
      client.write(payload);
    } catch {
      room.clients.delete(client);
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

function viewOf(room: Room, you?: PowerId) {
  return publicView(room.state, room.code, you, {
    rivalJoined: room.state.mode !== "mp" || !!room.tokens.p2,
  });
}

loadRooms();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "local"}`);
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "content-type,x-warroom-token",
      "access-control-allow-methods": "GET,POST,OPTIONS",
    });
    res.end();
    return;
  }

  try {
    if (url.pathname === "/api/health") {
      json(res, 200, { ok: true, name: "WarRoom" });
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
        playerName: body.name || "Player 1",
      });
      const roomCode = String(body.code || code()).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12) || code();
      if (rooms.has(roomCode)) return json(res, 409, { error: "Room code taken" });
      const t = token();
      const room: Room = { code: roomCode, state, tokens: { p1: t }, clients: new Set() };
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
      if (room.tokens.p2) return json(res, 409, { error: "Room full" });
      const body = await readBody(req);
      const era = eraPack(room.state.era);
      const power = (body.power || room.state.players[1].power) as PowerId;
      room.state.players[1].power = power === room.state.players[0].power ? oppositePower(era, power) : power;
      room.state.players[1].name = body.name || "Player 2";
      const t = token();
      room.tokens.p2 = t;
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
      json(res, 200, viewOf(room, you));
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
      const vote = body.vote === "yes" ? "yes" : "no";
      const result = submitWildcardVote(room.state, seat, vote);
      if (!result.ok) return json(res, 400, result);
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
      const result = submitOrders(room.state, seat, (body.orders || []) as Order[]);
      if (!result.ok) return json(res, result.error === "Already submitted" ? 409 : 400, result);
      saveRoom(room);
      broadcast(room);
      const you = seat === "p2" ? room.state.players[1].power : room.state.players[0].power;
      json(res, 200, viewOf(room, you));
      return;
    }
    const reset = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/reset$/i);
    if (reset && req.method === "POST") {
      const room = rooms.get(reset[1].toUpperCase());
      if (!room) return json(res, 404, { error: "Room not found" });
      const tok = (req.headers["x-warroom-token"] as string) || "";
      const seat = seatFrom(room, tok);
      if (!seat) return json(res, 401, { error: "Bad token" });
      room.state = resetMatch(room.state);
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
      if (!room.state.players[1].isAi) return json(res, 400, { error: "Attract cards are single-player only" });
      const body = await readBody(req);
      const tok = (req.headers["x-warroom-token"] as string) || body.token;
      const seat = seatFrom(room, tok);
      if (!seat) return json(res, 401, { error: "Bad token" });
      if (!forceCard(room.state, String(body.cardId || ""))) return json(res, 400, { error: "Unknown card" });
      saveRoom(room);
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
      res.write(`data: ${JSON.stringify({ type: "hello", turn: room.state.turn })}\n\n`);
      room.clients.add(res);
      req.on("close", () => room.clients.delete(res));
      return;
    }
    serveStatic(req, res);
  } catch (err) {
    json(res, 500, { error: String(err) });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`WarRoom listening on ${PORT}`);
});
