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

export function createLivePoller(_host: LivePollHost) {
  return {
    start() {},
    stop() {},
    onSocketOpen() {},
    onSocketClosed() {},
    noteActivity() {
      return false;
    },
    hidden() {},
    visible() {},
    polling() {
      return false;
    },
    idleStopped() {
      return false;
    },
  };
}
