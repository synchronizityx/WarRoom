import type { EraId, MatchState, Mode } from "./types.ts";
import type { PackEvent } from "./content/types.ts";
import muzeTrackPack from "./content/packs/muzeTrackPack.json";
import p5UniversalPack from "./content/packs/p5UniversalPack.json";

export type ScenarioTrack = "standard" | "muze_track";

export const MUZE_TRACK_CONFIG: {
  enabled: boolean;
  chance: number;
  force: ScenarioTrack | null;
} = {
  enabled: true,
  chance: 0.25,
  force: null,
};

export const MUZE_TRACK_PACKS: readonly PackEvent[][] = [
  muzeTrackPack as unknown as PackEvent[],
  p5UniversalPack as unknown as PackEvent[],
];

export const MUST_REMAIN_MODERN_ANCHORS = [
  "EXT_314", "EXT_480", "EXT_484", "EXT_485", "EXT_490", "EXT_491", "EXT_493", "EXT_497", "EXT_498",
  "EXT_513", "EXT_515", "EXT_517", "EXT_526", "EXT_527", "NS_LATE_01", "NS_LATE_02", "NS_LATE_05",
  "NS_LATE_06", "EXT_311", "EXT_312", "EXT_316", "EXT_481", "EXT_482", "EXT_483", "EXT_486", "EXT_487",
  "EXT_488", "EXT_489", "EXT_492", "EXT_518", "EXT_519", "EXT_520", "EXT_521", "EXT_522", "EXT_523",
  "EXT_531", "EXT_532", "EXT_536", "EXT_538", "EXT_545", "EXT_547", "EXT_552", "EXT_555", "NS_USA_03",
  "NS_USA_07", "NS_PRC_02", "NS_PRC_13", "NS_RUS_02", "NS_RUS_13", "NS_EU_02", "NS_EU_08", "NS_JPN_02",
  "NS_JPN_03", "NS_IND_02", "NS_IND_08", "NS_ISR_02", "NS_ISR_13", "EXT_494", "EXT_496", "EXT_499",
  "EXT_502", "EXT_510", "EXT_511", "EXT_524", "EXT_525", "NS_PRC_12", "NS_IND_13", "NS_EU_01",
  "NS_RUS_01", "NS_JPN_01", "NS_USA_01",
] as const;

export const MUZE_OVERLAP_EXCLUSIONS = ["EXT_310", "NS_PRC_07", "NS_IND_06"] as const;

let MUZE_CACHE: PackEvent[] | null = null;

export function muzeTrackEvents(): PackEvent[] {
  if (MUZE_CACHE) return MUZE_CACHE;
  const seen = new Set<string>();
  const out: PackEvent[] = [];
  for (const pack of MUZE_TRACK_PACKS) {
    for (const event of pack || []) {
      if (!event?.id || seen.has(event.id)) continue;
      if (!(event.tags || []).some((tag) => String(tag).toLowerCase() === "muze_track")) continue;
      seen.add(event.id);
      out.push(event);
    }
  }
  MUZE_CACHE = out;
  return out;
}

export function isMuzeTrackCard(event: { tags?: string[] }) {
  return (event.tags || []).some((tag) => String(tag).toLowerCase() === "muze_track");
}

function hashUnit(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

export function scriptedCrisisCampaign(campaignId?: string) {
  return campaignId === "southern-harvest" || !!campaignId?.startsWith("CA-TRADE-");
}

export function trackAllowed(era: EraId | string, campaignId?: string) {
  return era === "modern" && !scriptedCrisisCampaign(campaignId);
}

export function normalizeTrackForce(raw?: string | null): ScenarioTrack | null {
  const value = String(raw || "").trim().toLowerCase();
  if (value === "muze" || value === "muze_track") return "muze_track";
  if (value === "standard") return "standard";
  return null;
}

export function resolveScenarioTrack(opts: {
  seed: number;
  era: EraId | string;
  campaignId?: string;
  mode?: Mode;
  force?: string | null;
}): ScenarioTrack {
  if (!MUZE_TRACK_CONFIG.enabled) return "standard";
  if (!trackAllowed(opts.era, opts.campaignId)) return "standard";
  const forced = normalizeTrackForce(opts.force) || MUZE_TRACK_CONFIG.force;
  if (forced) return forced;
  return hashUnit(`${opts.seed}:scenarioTrack`) < MUZE_TRACK_CONFIG.chance ? "muze_track" : "standard";
}

export function matchOnMuzeTrack(state: MatchState) {
  return state.scenarioTrack === "muze_track" && state.era === "modern";
}
