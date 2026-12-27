export interface SaveSlot {
  slot: string;
  saveVersion: number;
  updatedAt: number;
  payload: unknown;
}

export interface SaveLocker {
  profileId?: string;
  slots: Record<string, SaveSlot>;
}

export const SAVE_SLOTS = ["wwiii", "ww2", "revwar", "openworld", "campaign", "ufo1947", "settings"] as const;

export function slotForMode(kind: string, era?: string): string {
  if (kind === "camp" || kind === "campaign") return "campaign";
  if (kind === "ww2" || era === "ww2") return "ww2";
  if (kind === "revwar" || era === "revwar") return "revwar";
  if (kind === "open" || era === "openworld") return "openworld";
  if (kind === "ufo" || era === "ufo1947") return "ufo1947";
  if (kind === "settings") return "settings";
  return "wwiii";
}

export function newerSlot(a?: SaveSlot | null, b?: SaveSlot | null): SaveSlot | null {
  if (!a) return b || null;
  if (!b) return a;
  if ((b.saveVersion || 0) !== (a.saveVersion || 0)) {
    return (b.saveVersion || 0) > (a.saveVersion || 0) ? b : a;
  }
  return (b.updatedAt || 0) >= (a.updatedAt || 0) ? b : a;
}

export function mergeLockers(local: SaveLocker, cloud: SaveLocker): SaveLocker {
  const slots: Record<string, SaveSlot> = { ...local.slots };
  for (const [key, slot] of Object.entries(cloud.slots || {})) {
    const winner = newerSlot(slots[key], slot);
    if (winner) slots[key] = winner;
  }
  return { profileId: cloud.profileId || local.profileId, slots };
}

export function bumpSlot(prev: SaveSlot | undefined, slot: string, payload: unknown, now = Date.now()): SaveSlot {
  return {
    slot,
    payload,
    saveVersion: (prev?.saveVersion || 0) + 1,
    updatedAt: now,
  };
}

export function inProgressSolo(locker: SaveLocker): SaveSlot | null {
  const ranked = Object.values(locker.slots || {})
    .filter((s) => s.slot !== "settings" && s.payload && typeof s.payload === "object")
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  return ranked[0] || null;
}
