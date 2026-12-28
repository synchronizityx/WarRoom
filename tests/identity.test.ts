import { describe, expect, it } from "vitest";
import { pickIdentifyResult, rankMatches, type ProfileRecord } from "../src/shared/identity.ts";
import { findAction, rememberAction, turnMismatch } from "../src/shared/dedup.ts";
import { bumpSlot, mergeLockers, newerSlot } from "../src/shared/saves.ts";
import { newRoomCode, newSeatToken, sanitizeRoomCode } from "../src/shared/hash.ts";

const house1: ProfileRecord = {
  profileId: "p-house1",
  screenName: "HOUSE 1",
  deviceIds: ["dev-house1"],
  hardwareHashes: ["hw-house1"],
  networkHashes: ["net-home"],
  seats: [{ code: "ABCD2", seat: "p1", token: "tok-house1", playerId: "p1" }],
};
const house2: ProfileRecord = {
  profileId: "p-house2",
  screenName: "HOUSE 2",
  deviceIds: ["dev-house2"],
  hardwareHashes: ["hw-house2"],
  networkHashes: ["net-home"],
  seats: [{ code: "ABCD2", seat: "p2", token: "tok-house2", playerId: "p2" }],
};

describe("inference matching", () => {
  it("ranks a deviceId hit above hardware and network", () => {
    const ranked = rankMatches({ deviceId: "dev-house1", hardwareHash: "hw-house2", networkHash: "net-home" }, [house1, house2]);
    expect(ranked[0].profileId).toBe("p-house1");
    expect(ranked[0].confidence).toBe("high");
    expect(pickIdentifyResult(ranked).auto?.screenName).toBe("HOUSE 1");
  });

  it("asks for confirmation on a medium hardware or network match", () => {
    const ranked = rankMatches({ deviceId: "fresh", hardwareHash: "hw-house2", networkHash: "other" }, [house1, house2]);
    const picked = pickIdentifyResult(ranked);
    expect(picked.confidence).toBe("medium");
    expect(picked.auto).toBeNull();
    expect(picked.matches[0].screenName).toBe("HOUSE 2");
    expect(picked.matches[0].seats[0].token).toBeUndefined();
  });

  it("returns seat tokens only for a matching device session", () => {
    const ranked = rankMatches({ deviceId: "dev-house1", hardwareHash: "hw-house1", networkHash: "net-home" }, [house1, house2]);
    expect(ranked[0].seats[0].token).toBe("tok-house1");
    const wifi = rankMatches({ deviceId: "fresh", hardwareHash: "other", networkHash: "net-home" }, [house1, house2]);
    expect(wifi.every((m) => m.seats.every((s) => !s.token))).toBe(true);
  });
});

describe("idempotent clientActionId", () => {
  it("returns the stored result for a retried action and ignores a new turn mismatch only when expected", () => {
    let records = rememberAction([], { clientActionId: "act-1", seat: "p1", turn: 1, result: { turn: 1, ok: true } });
    expect(findAction(records, "act-1")?.result).toEqual({ turn: 1, ok: true });
    records = rememberAction(records, { clientActionId: "act-1", seat: "p1", turn: 1, result: { turn: 99 } });
    expect(findAction(records, "act-1")?.result).toEqual({ turn: 99 });
    expect(turnMismatch(1, 1)).toBe(false);
    expect(turnMismatch(1, 2)).toBe(true);
  });
});

describe("solo cloud-save sync", () => {
  it("keeps the newest saveVersion and never clobbers a newer local slot", () => {
    const local = { slots: { wwiii: bumpSlot(undefined, "wwiii", { turn: 2 }, 10) } };
    local.slots.wwiii.saveVersion = 3;
    const cloud = { slots: { wwiii: { slot: "wwiii", saveVersion: 2, updatedAt: 99, payload: { turn: 1 } } } };
    const merged = mergeLockers(local, cloud);
    expect(merged.slots.wwiii.saveVersion).toBe(3);
    expect((merged.slots.wwiii.payload as { turn: number }).turn).toBe(2);
    expect(newerSlot(cloud.slots.wwiii, local.slots.wwiii)?.saveVersion).toBe(3);
  });
});

describe("tokens and room codes", () => {
  it("uses unambiguous codes and crypto seat tokens", () => {
    const code = newRoomCode();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{5}$/);
    expect(sanitizeRoomCode("ab-12!")).toBe("AB12");
    expect(newSeatToken()).toHaveLength(48);
    expect(newSeatToken()).not.toBe(newSeatToken());
  });
});
