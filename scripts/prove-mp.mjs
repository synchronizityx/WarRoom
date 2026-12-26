const base = process.env.WARROOM_URL || "http://127.0.0.1:8787";

async function api(path, opts = {}) {
  const res = await fetch(base + path, opts);
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

const code = "P" + Date.now().toString(36).slice(-4).toUpperCase();
const created = await api("/api/rooms", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ mode: "mp", era: "modern", vsAi: false, power: "usa", code }),
});
if (!created.ok) throw new Error("create failed " + JSON.stringify(created.data));

const joined = await api("/api/rooms/" + created.data.code + "/join", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ power: "prc" }),
});
if (!joined.ok) throw new Error("join failed " + JSON.stringify(joined.data));

const p1Submit = await api("/api/rooms/" + created.data.code + "/orders", {
  method: "POST",
  headers: { "content-type": "application/json", "x-warroom-token": created.data.token },
  body: JSON.stringify({ orders: [{ type: "grain", target: "usa", label: "TRADE" }] }),
});
const p2Peek = await api("/api/rooms/" + created.data.code, {
  headers: { "x-warroom-token": joined.data.token },
});
const p1Peek = await api("/api/rooms/" + created.data.code, {
  headers: { "x-warroom-token": created.data.token },
});
const publicPeek = await api("/api/rooms/" + created.data.code);

function orderLeak(view) {
  const blob = JSON.stringify(view);
  return {
    hasPending: Object.prototype.hasOwnProperty.call(view, "pending"),
    hasSubmitted: Object.prototype.hasOwnProperty.call(view, "submitted"),
    hasTradeLabel: blob.includes("TRADE"),
    keys: Object.keys(view).sort(),
  };
}

const p2Submit = await api("/api/rooms/" + created.data.code + "/orders", {
  method: "POST",
  headers: { "content-type": "application/json", "x-warroom-token": joined.data.token },
  body: JSON.stringify({ orders: [{ type: "invest", target: "prc", label: "INVEST" }] }),
});
const p1After = await api("/api/rooms/" + created.data.code, {
  headers: { "x-warroom-token": created.data.token },
});
const p2After = await api("/api/rooms/" + created.data.code, {
  headers: { "x-warroom-token": joined.data.token },
});

const report = {
  code: created.data.code,
  p1StayedOnTurn1UntilRivalLocked: p1Submit.data.turn === 1,
  p2StillOnTurn1WhileWaiting: p2Peek.data.turn === 1,
  p2Leak: orderLeak(p2Peek.data),
  p1Leak: orderLeak(p1Peek.data),
  publicLeak: orderLeak(publicPeek.data),
  waitingOnAfterP1: p2Peek.data.waitingOn,
  bothAdvancedToTurn2: p1After.data.turn === 2 && p2After.data.turn === 2,
  headlines: p1After.data.headlines,
  bulletin: p1After.data.bulletin,
  logTitles: (p1After.data.log || []).slice(-6).map((e) => e.title),
  battle: p1After.data.battle,
  usaFillHint: p1After.data.nations?.find((n) => n.id === "usa")?.grain,
};
console.log(JSON.stringify(report, null, 2));
