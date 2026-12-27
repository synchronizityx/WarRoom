import { spawn, type ChildProcess } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { describe, expect, it } from "vitest";

const PORT = 8799;
const base = `http://127.0.0.1:${PORT}`;

async function waitUp() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(base + "/api/health");
      if (res.ok) return;
    } catch { /* boot */ }
    await delay(150);
  }
  throw new Error("server did not start");
}

function startServer() {
  return spawn(process.platform === "win32" ? "npx.cmd" : "npx", ["tsx", "src/server/index.ts"], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(PORT) },
    stdio: "ignore",
    detached: process.platform !== "win32",
    shell: process.platform === "win32",
  });
}

async function stopServer(child: ChildProcess) {
  if (!child.pid) return;
  try {
    if (process.platform === "win32") {
      spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore", shell: true });
    } else {
      process.kill(-child.pid, "SIGTERM");
    }
  } catch { /* already gone */ }
  await delay(600);
}

describe("room persistence", () => {
  it("survives a full server restart with tokens and turn 2 intact", async () => {
    let server = startServer();
    await waitUp();
    const code = "R" + Date.now().toString(36).slice(-4).toUpperCase();
    const created = await fetch(base + "/api/rooms", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "mp", era: "modern", vsAi: false, power: "usa", code }),
    }).then((r) => r.json());
    const joined = await fetch(base + "/api/rooms/" + created.code + "/join", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ power: "prc" }),
    }).then((r) => r.json());
    await fetch(base + "/api/rooms/" + created.code + "/orders", {
      method: "POST",
      headers: { "content-type": "application/json", "x-warroom-token": created.token },
      body: JSON.stringify({ orders: [{ type: "grain", target: "prc", label: "TRADE" }] }),
    });
    const peek = await fetch(base + "/api/rooms/" + created.code, {
      headers: { "x-warroom-token": joined.token },
    }).then((r) => r.json());
    expect(JSON.stringify(peek)).not.toMatch(/"pending"|"submitted"/);
    expect(peek.rivalMoves?.[0]?.type).toBe("grain");
    await fetch(base + "/api/rooms/" + created.code + "/orders", {
      method: "POST",
      headers: { "content-type": "application/json", "x-warroom-token": joined.token },
      body: JSON.stringify({ orders: [{ type: "invest", target: "prc", label: "INVEST" }] }),
    });

    await stopServer(server);
    server = startServer();
    await waitUp();

    const p1 = await fetch(base + "/api/rooms/" + created.code, {
      headers: { "x-warroom-token": created.token },
    }).then((r) => r.json());
    const p2 = await fetch(base + "/api/rooms/" + created.code, {
      headers: { "x-warroom-token": joined.token },
    }).then((r) => r.json());
    expect(p1.turn).toBe(2);
    expect(p2.turn).toBe(2);
    expect(p1.you).toBe("usa");
    expect(p2.you).toBe("prc");
    expect(p1.code).toBe(created.code);
    expect(p1.headlines).toHaveLength(3);
    const stolen = await fetch(base + "/api/rooms/" + created.code + "/reset", { method: "POST" });
    expect(stolen.status).toBe(401);
    const peekWhy = await fetch(base + "/api/rooms/" + created.code + "/why?nation=usa&field=currency");
    expect(peekWhy.status).toBe(401);
    await stopServer(server);
  }, 30000);

  it("hammers simultaneous secret orders, repeats, reconnects, and delayed turns", async () => {
    let server = startServer();
    await waitUp();
    const code = "H" + Date.now().toString(36).slice(-4).toUpperCase();
    const created = await fetch(base + "/api/rooms", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "mp", era: "modern", vsAi: false, power: "usa", code }),
    }).then((r) => r.json());
    const joined = await fetch(base + "/api/rooms/" + created.code + "/join", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ power: "prc" }),
    }).then((r) => r.json());

    const post = (token: string, orders: unknown) => fetch(base + "/api/rooms/" + created.code + "/orders", {
      method: "POST",
      headers: { "content-type": "application/json", "x-warroom-token": token },
      body: JSON.stringify({ orders }),
    });
    const view = (token: string) => fetch(base + "/api/rooms/" + created.code, {
      headers: { "x-warroom-token": token },
    }).then((r) => r.json());

    const sealed = await post(created.token, [{ type: "strike", target: "prc", label: "GROUND OFFENSIVE" }]);
    expect(sealed.ok).toBe(true);
    const hidden = await view(joined.token);
    expect(hidden.turn).toBe(1);
    expect(JSON.stringify(hidden)).not.toMatch(/"pending"|"submitted"/);
    expect(hidden.rivalMoves?.[0]?.type).toBe("strike");
    const reply = await post(joined.token, [{ type: "negotiate", target: "usa", label: "PEACE" }]);
    expect(reply.ok).toBe(true);
    const afterStrike = await view(created.token);
    expect(afterStrike.turn).toBe(2);
    expect(afterStrike.headlines).toHaveLength(3);
    expect(JSON.stringify(afterStrike)).not.toMatch(/"pending"|"submitted"/);

    const repeat = await post(created.token, [{ type: "grain", target: "prc" }]);
    expect(repeat.ok).toBe(true);
    const waiting = await view(joined.token);
    expect(waiting.turn).toBe(2);
    expect(waiting.pending).toBeUndefined();
    expect(waiting.submitted).toBeUndefined();
    expect(waiting.waitingOn).toContain("prc");
    expect((waiting.headlines || []).join(" ")).not.toMatch(/GRAIN LANES|OPENS THE GRAIN/);
    const dup = await post(created.token, [{ type: "invest", target: "prc" }]);
    expect(dup.status).toBe(409);

    await post(joined.token, [{ type: "invest", target: "usa", label: "INVEST" }]);
    const turn3 = await view(created.token);
    expect(turn3.turn).toBe(3);

    await stopServer(server);
    server = startServer();
    await waitUp();
    const p1 = await view(created.token);
    const p2 = await view(joined.token);
    expect(p1.turn).toBe(3);
    expect(p2.turn).toBe(3);
    expect(p1.you).toBe("usa");
    expect(p2.you).toBe("prc");
    expect(JSON.stringify(p1)).not.toMatch(/"pending"|"submitted"/);

    await Promise.all([
      post(created.token, [{ type: "grain", target: "prc", label: "TRADE" }]),
      post(joined.token, [{ type: "intel", target: "usa", label: "AUDIT" }]),
    ]);
    const turn4 = await view(created.token);
    expect(turn4.turn).toBe(4);
    expect(turn4.headlines).toHaveLength(3);
    await stopServer(server);
  }, 40000);
});
