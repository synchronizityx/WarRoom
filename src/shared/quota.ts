import type { ProfileRecord } from "./identity.ts";

export function notesShouldPersist(prevVersion?: number, nextVersion?: number): boolean {
  return (nextVersion || 0) !== (prevVersion || 0);
}

export class ProfileIndex {
  private byId = new Map<string, ProfileRecord>();
  private byDevice = new Map<string, string>();
  private byHardware = new Map<string, Set<string>>();
  private byNetwork = new Map<string, Set<string>>();

  constructor(rows: ProfileRecord[] = []) {
    for (const row of rows) this.upsert(row);
  }

  upsert(profile: ProfileRecord) {
    const prev = this.byId.get(profile.profileId);
    if (prev) this.dropKeys(prev);
    const copy: ProfileRecord = {
      ...profile,
      deviceIds: [...profile.deviceIds],
      hardwareHashes: [...profile.hardwareHashes],
      networkHashes: [...profile.networkHashes],
      seats: profile.seats.map((s) => ({ ...s })),
    };
    this.byId.set(copy.profileId, copy);
    for (const id of copy.deviceIds) this.byDevice.set(id, copy.profileId);
    for (const hash of copy.hardwareHashes) this.add(this.byHardware, hash, copy.profileId);
    for (const hash of copy.networkHashes) this.add(this.byNetwork, hash, copy.profileId);
  }

  get(profileId: string): ProfileRecord | undefined {
    const hit = this.byId.get(profileId);
    return hit ? { ...hit, deviceIds: [...hit.deviceIds], hardwareHashes: [...hit.hardwareHashes], networkHashes: [...hit.networkHashes], seats: hit.seats.map((s) => ({ ...s })) } : undefined;
  }

  lookup(query: { deviceId?: string; hardwareHash?: string; networkHash?: string }): ProfileRecord[] {
    const ids = new Set<string>();
    if (query.deviceId) {
      const hit = this.byDevice.get(query.deviceId);
      if (hit) ids.add(hit);
    }
    if (query.hardwareHash) for (const id of this.byHardware.get(query.hardwareHash) || []) ids.add(id);
    if (query.networkHash) for (const id of this.byNetwork.get(query.networkHash) || []) ids.add(id);
    return [...ids].map((id) => this.get(id)!).filter(Boolean);
  }

  private add(map: Map<string, Set<string>>, key: string, id: string) {
    const bag = map.get(key) || new Set<string>();
    bag.add(id);
    map.set(key, bag);
  }

  private dropKeys(profile: ProfileRecord) {
    for (const id of profile.deviceIds) {
      if (this.byDevice.get(id) === profile.profileId) this.byDevice.delete(id);
    }
    for (const hash of profile.hardwareHashes) this.byHardware.get(hash)?.delete(profile.profileId);
    for (const hash of profile.networkHashes) this.byNetwork.get(hash)?.delete(profile.profileId);
  }
}
