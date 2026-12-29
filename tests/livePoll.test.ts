import { afterEach, describe, expect, it, vi } from "vitest";
import { createLivePoller, LIVE_FALLBACK_MS, LIVE_IDLE_MS } from "../src/client/livePoll.ts";

function host(overrides: Partial<Parameters<typeof createLivePoller>[0]> = {}) {
  const state = {
    hidden: false,
    winner: false,
    session: true,
    socket: false,
    es: false,
    refreshes: 0,
    idle: 0,
  };
  const poller = createLivePoller({
    refresh: () => { state.refreshes += 1; },
    hidden: () => state.hidden,
    winner: () => state.winner,
    sessionLive: () => state.session,
    socketOpen: () => state.socket,
    eventSourceOpen: () => state.es,
    now: () => Date.now(),
    setTimeout: (fn, ms) => setTimeout(fn, ms) as unknown as number,
    clearTimeout: (id) => clearTimeout(id),
    onIdle: () => { state.idle += 1; },
    ...overrides,
  });
  return { state, poller };
}

describe("Cloudflare idle polling", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("makes 0 polling refreshes while the WebSocket is OPEN", () => {
    vi.useFakeTimers();
    const { state, poller } = host();
    state.socket = true;
    poller.start();
    poller.onSocketOpen();
    vi.advanceTimersByTime(60_000);
    expect(state.refreshes).toBe(0);
    expect(poller.polling()).toBe(false);
  });

  it("falls back to about 12s polling when the socket is closed, never 2s", () => {
    vi.useFakeTimers();
    const { state, poller } = host();
    poller.start();
    vi.advanceTimersByTime(2_000);
    expect(state.refreshes).toBe(0);
    vi.advanceTimersByTime(LIVE_FALLBACK_MS - 2_000);
    expect(state.refreshes).toBe(1);
    vi.advanceTimersByTime(LIVE_FALLBACK_MS);
    expect(state.refreshes).toBe(2);
  });

  it("does not poll or reconnect while the tab is hidden", () => {
    vi.useFakeTimers();
    const { state, poller } = host();
    poller.start();
    state.hidden = true;
    poller.hidden();
    vi.advanceTimersByTime(60_000);
    expect(state.refreshes).toBe(0);
    expect(poller.polling()).toBe(false);
  });

  it("stops live updates when the match has a winner", () => {
    vi.useFakeTimers();
    const { state, poller } = host();
    poller.start();
    state.winner = true;
    poller.stop();
    vi.advanceTimersByTime(60_000);
    expect(state.refreshes).toBe(0);
  });

  it("stops after 10 minutes of inactivity and resumes on input", () => {
    vi.useFakeTimers();
    const { state, poller } = host();
    poller.start();
    vi.advanceTimersByTime(LIVE_IDLE_MS);
    expect(state.idle).toBe(1);
    expect(poller.idleStopped()).toBe(true);
    const before = state.refreshes;
    vi.advanceTimersByTime(LIVE_FALLBACK_MS * 2);
    expect(state.refreshes).toBe(before);
    expect(poller.noteActivity()).toBe(true);
    vi.advanceTimersByTime(LIVE_FALLBACK_MS);
    expect(state.refreshes).toBeGreaterThan(before);
  });

  it("keeps idleStopped true when onIdle pauses transport without calling stop", () => {
    vi.useFakeTimers();
    let transportOpen = true;
    const { state, poller } = host({
      onIdle: () => {
        state.idle += 1;
        transportOpen = false;
      },
    });
    poller.start();
    vi.advanceTimersByTime(LIVE_IDLE_MS);
    expect(state.idle).toBe(1);
    expect(transportOpen).toBe(false);
    expect(poller.idleStopped()).toBe(true);
    expect(poller.polling()).toBe(false);
    const before = state.refreshes;
    vi.advanceTimersByTime(LIVE_FALLBACK_MS * 3);
    expect(state.refreshes).toBe(before);
    expect(poller.noteActivity()).toBe(true);
    expect(poller.idleStopped()).toBe(false);
    transportOpen = true;
    vi.advanceTimersByTime(LIVE_FALLBACK_MS);
    expect(state.refreshes).toBeGreaterThan(before);
    poller.stop();
    expect(poller.idleStopped()).toBe(false);
    expect(poller.noteActivity()).toBe(false);
  });
});
