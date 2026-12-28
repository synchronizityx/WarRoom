import { sha256Hex, newId } from "../shared/hash.ts";
import { hardwareFingerprint, platformFamily, signalFingerprint } from "../shared/identity.ts";

const DEVICE_KEY = "warroom-device";
const COOKIE = "warroom_device";
const IDB_NAME = "warroom-locker";
const IDB_STORE = "kv";

function readCookie(name: string): string {
  const hit = document.cookie.split(";").map((p) => p.trim()).find((p) => p.startsWith(name + "="));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : "";
}

function writeCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; max-age=31536000; path=/; SameSite=Lax`;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbGet<T>(key: string): Promise<T | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function idbSet(key: string, value: unknown): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch { /* private mode */ }
}

export async function healDeviceId(): Promise<string> {
  const fromLocal = (localStorage.getItem(DEVICE_KEY) || "").trim();
  const fromCookie = readCookie(COOKIE).trim();
  const fromIdb = String((await idbGet<string>(DEVICE_KEY)) || "").trim();
  const id = fromLocal || fromCookie || fromIdb || newId();
  try { localStorage.setItem(DEVICE_KEY, id); } catch { /* private mode */ }
  writeCookie(COOKIE, id);
  await idbSet(DEVICE_KEY, id);
  return id;
}

function webglRenderer(): string {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) return "none";
    const info = (gl as WebGLRenderingContext).getExtension("WEBGL_debug_renderer_info");
    if (!info) return "webgl";
    return String((gl as WebGLRenderingContext).getParameter(info.UNMASKED_RENDERER_WEBGL) || "webgl").slice(0, 80);
  } catch {
    return "none";
  }
}

export async function signalHash(): Promise<string> {
  const raw = signalFingerprint({
    width: window.screen?.width || window.innerWidth,
    height: window.screen?.height || window.innerHeight,
    platform: platformFamily(navigator.userAgent, navigator.platform || ""),
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown",
    lang: navigator.language || "unknown",
    touch: (navigator.maxTouchPoints || 0) > 0,
  });
  return sha256Hex(raw);
}

export async function hardwareHash(): Promise<string> {
  const raw = hardwareFingerprint({
    width: window.screen?.width || window.innerWidth,
    height: window.screen?.height || window.innerHeight,
    dpr: window.devicePixelRatio || 1,
    platform: platformFamily(navigator.userAgent, navigator.platform || ""),
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown",
    lang: navigator.language || "unknown",
    touch: (navigator.maxTouchPoints || 0) > 0,
    webgl: webglRenderer(),
  });
  return sha256Hex(raw);
}

export function defaultSeatName(playerId?: string | null): string {
  return playerId === "p2" ? "HOUSE 2" : "HOUSE 1";
}
