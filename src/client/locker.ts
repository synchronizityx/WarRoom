import { bumpSlot, mergeLockers, type SaveLocker, type SaveSlot } from "../shared/saves.ts";
import { idbGet, idbSet } from "./identity.ts";

const LOCAL_KEY = "warroom-saves";
const PENDING_KEY = "warroom-pending-order";

export function emptyLocker(): SaveLocker {
  return { slots: {} };
}

export function readLocalLocker(): SaveLocker {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) || "null") || emptyLocker();
  } catch {
    return emptyLocker();
  }
}

export async function readMirroredLocker(): Promise<SaveLocker> {
  const local = readLocalLocker();
  const idb = (await idbGet<SaveLocker>(LOCAL_KEY)) || emptyLocker();
  return mergeLockers(local, idb);
}

export async function writeLocalLocker(locker: SaveLocker): Promise<void> {
  const raw = JSON.stringify(locker);
  try { localStorage.setItem(LOCAL_KEY, raw); } catch { /* private mode */ }
  await idbSet(LOCAL_KEY, locker);
}

export async function writeSlot(slot: string, payload: unknown): Promise<SaveSlot> {
  const locker = await readMirroredLocker();
  const next = bumpSlot(locker.slots[slot], slot, payload);
  locker.slots[slot] = next;
  await writeLocalLocker(locker);
  return next;
}

export function readPendingOrder<T>(): T | null {
  try { return JSON.parse(localStorage.getItem(PENDING_KEY) || "null"); } catch { return null; }
}

export async function writePendingOrder(value: unknown | null): Promise<void> {
  if (value == null) {
    try { localStorage.removeItem(PENDING_KEY); } catch { /* ignore */ }
    await idbSet(PENDING_KEY, null);
    return;
  }
  const raw = JSON.stringify(value);
  try { localStorage.setItem(PENDING_KEY, raw); } catch { /* ignore */ }
  await idbSet(PENDING_KEY, value);
}

export function beacon(url: string, body: unknown) {
  const blob = new Blob([JSON.stringify(body)], { type: "application/json" });
  try {
    if (navigator.sendBeacon?.(url, blob)) return true;
  } catch { /* fallback */ }
  try {
    void fetch(url, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" }, keepalive: true });
    return true;
  } catch {
    return false;
  }
}
