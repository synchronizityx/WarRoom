import { gunzipSync, strFromU8 } from "fflate";

function bytesFromBase64(b64: string) {
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function inflatePacked<T = unknown>(b64: string): T {
  return JSON.parse(strFromU8(gunzipSync(bytesFromBase64(b64)))) as T;
}
