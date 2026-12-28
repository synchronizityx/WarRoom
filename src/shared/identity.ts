export type Confidence = "high" | "medium" | "low";

export interface IdentifyInput {
  deviceId?: string;
  hardwareHash?: string;
  networkHash?: string;
  signalHash?: string;
}

export interface ProfileRecord {
  profileId: string;
  screenName: string;
  deviceIds: string[];
  hardwareHashes: string[];
  networkHashes: string[];
  signalHashes?: string[];
  seats: { code: string; seat: string; token: string; playerId: string }[];
}

export interface IdentifySeat {
  code: string;
  seat: string;
  playerId: string;
  token?: string;
}

export interface IdentifyMatch {
  profileId: string;
  screenName: string;
  confidence: Confidence;
  score: number;
  reason: "device" | "hardware" | "network" | "hardware+network" | "signal" | "signal+network";
  seats: IdentifySeat[];
}

export function scoreProfile(input: IdentifyInput, profile: ProfileRecord): IdentifyMatch | null {
  const deviceHit = !!(input.deviceId && profile.deviceIds.includes(input.deviceId));
  const hardwareHit = !!(input.hardwareHash && profile.hardwareHashes.includes(input.hardwareHash));
  const networkHit = !!(input.networkHash && profile.networkHashes.includes(input.networkHash));
  const signalHit = !!(input.signalHash && (profile.signalHashes || []).includes(input.signalHash));
  if (deviceHit) {
    return {
      profileId: profile.profileId,
      screenName: profile.screenName,
      confidence: "high",
      score: 100 + (hardwareHit ? 8 : 0) + (networkHit ? 4 : 0),
      reason: "device",
      seats: seatsForDevice(profile, input.deviceId),
    };
  }
  const primary = profile.screenName === "JON" || profile.screenName === "NATE";
  if (primary && signalHit && networkHit) {
    return {
      profileId: profile.profileId,
      screenName: profile.screenName,
      confidence: "high",
      score: 88 + (hardwareHit ? 4 : 0),
      reason: "signal+network",
      seats: seatsForDevice(profile, input.deviceId),
    };
  }
  if (primary && signalHit) {
    return {
      profileId: profile.profileId,
      screenName: profile.screenName,
      confidence: "medium",
      score: 54,
      reason: "signal",
      seats: seatsForDevice(profile, input.deviceId),
    };
  }
  if (hardwareHit && networkHit) {
    return {
      profileId: profile.profileId,
      screenName: profile.screenName,
      confidence: "medium",
      score: 62,
      reason: "hardware+network",
      seats: seatsForDevice(profile, input.deviceId),
    };
  }
  if (hardwareHit) {
    return {
      profileId: profile.profileId,
      screenName: profile.screenName,
      confidence: "medium",
      score: 48,
      reason: "hardware",
      seats: seatsForDevice(profile, input.deviceId),
    };
  }
  if (networkHit) {
    return {
      profileId: profile.profileId,
      screenName: profile.screenName,
      confidence: "medium",
      score: 36,
      reason: "network",
      seats: seatsForDevice(profile, input.deviceId),
    };
  }
  return null;
}

export function rankMatches(input: IdentifyInput, profiles: ProfileRecord[]): IdentifyMatch[] {
  return profiles
    .map((p) => scoreProfile(input, p))
    .filter((m): m is IdentifyMatch => !!m)
    .sort((a, b) => b.score - a.score);
}

export function seatsForDevice(profile: ProfileRecord, deviceId?: string): IdentifySeat[] {
  const ownsDevice = !!(deviceId && profile.deviceIds.includes(deviceId));
  if (!ownsDevice) {
    return profile.seats.map((s) => ({ code: s.code, seat: s.seat, playerId: s.playerId }));
  }
  return profile.seats.map((s) => ({ ...s }));
}

export function deviceOwnsProfile(profile: ProfileRecord, deviceId?: string) {
  return !!(deviceId && profile.deviceIds.includes(deviceId));
}

export function canBindProfile(profile: ProfileRecord | undefined, deviceId?: string) {
  if (!profile) return true;
  if (!profile.deviceIds.length) return !!deviceId;
  return deviceOwnsProfile(profile, deviceId);
}

export function adoptIdentifyName(opts: {
  confidence?: string;
  fresh?: boolean;
  current?: string;
  incoming?: string;
  candidate?: string;
}) {
  const incoming = String(opts.incoming || "").trim();
  const current = String(opts.current || "").trim();
  const candidate = String(opts.candidate || "").trim();
  if (!incoming) return current;
  if (opts.confidence === "medium") {
    if (candidate && incoming === candidate) return current;
    if (opts.fresh && (!current || current === candidate)) return incoming;
    return current || incoming;
  }
  if (!current || opts.fresh || opts.confidence === "high") return incoming;
  return current;
}

export function pickIdentifyResult(matches: IdentifyMatch[]) {
  if (!matches.length) {
    return { confidence: "low" as Confidence, matches: [] as IdentifyMatch[], auto: null as IdentifyMatch | null };
  }
  const top = matches[0];
  const tied = matches.filter((m) => m.score === top.score);
  if (top.confidence === "high" && tied.length === 1) {
    return { confidence: "high" as Confidence, matches, auto: top };
  }
  if (top.confidence === "high") {
    return { confidence: "high" as Confidence, matches: tied, auto: null };
  }
  return { confidence: "medium" as Confidence, matches: matches.filter((m) => m.confidence === "medium").slice(0, 3), auto: null };
}

export function hardwareFingerprint(parts: {
  width: number;
  height: number;
  dpr: number;
  platform: string;
  tz: string;
  lang: string;
  touch: boolean;
  webgl: string;
}): string {
  return [
    Math.round(parts.width),
    Math.round(parts.height),
    Number(parts.dpr || 1).toFixed(2),
    parts.platform || "unknown",
    parts.tz || "unknown",
    parts.lang || "unknown",
    parts.touch ? "touch" : "mouse",
    parts.webgl || "none",
  ].join("|");
}

export function signalFingerprint(parts: {
  width: number;
  height: number;
  platform: string;
  tz: string;
  lang: string;
  touch: boolean;
}): string {
  const bucket = (n: number) => Math.round((n || 0) / 40) * 40;
  return [
    parts.tz || "unknown",
    bucket(parts.width),
    bucket(parts.height),
    parts.platform || "unknown",
    parts.touch ? "touch" : "mouse",
    parts.lang || "unknown",
  ].join("|");
}

export function platformFamily(ua: string, platform: string): string {
  const text = `${ua} ${platform}`.toLowerCase();
  if (/iphone|ipad|ipod/.test(text)) return "ios";
  if (/android/.test(text)) return "android";
  if (/mac/.test(text)) return "mac";
  if (/win/.test(text)) return "windows";
  if (/linux/.test(text)) return "linux";
  return "other";
}
