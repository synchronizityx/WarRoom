export const LIVE_FALLBACK_MS = 12_000;
export const LIVE_IDLE_MS = 10 * 60 * 1000;

export type LivePollHost = {
  refresh: () => void | Promise<void>;
  hidden: () => boolean;
  winner: () => boolean;
  sessionLive: () => boolean;
  socketOpen: () => boolean;
  eventSourceOpen: () => boolean;
  now?: () => number;
  setTimeout: (fn: () => void, ms: number) => number;
  clearTimeout: (id: number) => void;
  onIdle?: () => void;
};

export function createLivePoller(host: LivePollHost) {
  let pollTimer: number | null = null;
  let idleTimer: number | null = null;
  let stopped = true;
  let idleStopped = false;
  const now = () => (host.now ? host.now() : Date.now());
  let lastActivity = now();

  function clearPoll() {
    if (pollTimer != null) host.clearTimeout(pollTimer);
    pollTimer = null;
  }

  function clearIdle() {
    if (idleTimer != null) host.clearTimeout(idleTimer);
    idleTimer = null;
  }

  function canRefresh() {
    return !stopped
      && !idleStopped
      && host.sessionLive()
      && !host.hidden()
      && !host.winner()
      && !host.socketOpen();
  }

  function scheduleLivePoll() {
    clearPoll();
    if (!canRefresh()) return;
    if (host.eventSourceOpen()) return;
    pollTimer = host.setTimeout(() => {
      pollTimer = null;
      livePollTick();
    }, LIVE_FALLBACK_MS);
  }

  function livePollTick() {
    if (!canRefresh()) {
      scheduleLivePoll();
      return;
    }
    void host.refresh();
    scheduleLivePoll();
  }

  function armIdle() {
    clearIdle();
    if (stopped) return;
    const wait = Math.max(0, LIVE_IDLE_MS - (now() - lastActivity));
    idleTimer = host.setTimeout(() => {
      idleTimer = null;
      if (now() - lastActivity >= LIVE_IDLE_MS) {
        idleStopped = true;
        clearPoll();
        host.onIdle?.();
        return;
      }
      armIdle();
    }, wait || LIVE_IDLE_MS);
  }

  return {
    start() {
      stopped = false;
      idleStopped = false;
      lastActivity = now();
      scheduleLivePoll();
      armIdle();
    },
    stop() {
      stopped = true;
      idleStopped = false;
      clearPoll();
      clearIdle();
    },
    onSocketOpen() {
      clearPoll();
    },
    onSocketClosed() {
      scheduleLivePoll();
    },
    noteActivity() {
      lastActivity = now();
      if (idleStopped) {
        idleStopped = false;
        scheduleLivePoll();
        armIdle();
        return true;
      }
      armIdle();
      return false;
    },
    hidden() {
      clearPoll();
    },
    visible() {
      if (stopped || idleStopped) return;
      scheduleLivePoll();
    },
    polling() {
      return pollTimer != null;
    },
    idleStopped() {
      return idleStopped;
    },
  };
}
