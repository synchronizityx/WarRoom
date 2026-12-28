import { describe, expect, it } from "vitest";
import {
  createMatch,
  infectionActive,
  publicView,
  stampMarkets,
  submitOrders,
} from "../src/engine/index.ts";
import { SCIFI_HANDLES } from "../src/shared/callsigns.ts";
import { adoptIdentifyName, canBindProfile, type ProfileRecord } from "../src/shared/identity.ts";

describe("Patch 3 identity and bind ownership", () => {
  it("never copies a medium-confidence candidate name into a fresh visitor handle", () => {
    const own = SCIFI_HANDLES[3];
    expect(adoptIdentifyName({
      confidence: "medium",
      fresh: true,
      current: "",
      incoming: own,
      candidate: "HOUSE 1",
    })).toBe(own);
    expect(adoptIdentifyName({
      confidence: "medium",
      fresh: false,
      current: "",
      incoming: "Sera Vance",
      candidate: "Sera Vance",
    })).toBe("");
    expect(adoptIdentifyName({
      confidence: "medium",
      current: own,
      incoming: "Sera Vance",
      candidate: "Sera Vance",
    })).toBe(own);
  });

  it("blocks an unrelated device from renaming another profile", () => {
    const victim: ProfileRecord = {
      profileId: "p-victim",
      screenName: "Vaelen Korr",
      deviceIds: ["dev-owner"],
      hardwareHashes: ["hw-owner"],
      networkHashes: ["net-shared"],
      seats: [],
    };
    expect(canBindProfile(victim, "dev-owner")).toBe(true);
    expect(canBindProfile(victim, "dev-stranger")).toBe(false);
    expect(canBindProfile(victim, undefined)).toBe(false);
    expect(canBindProfile(undefined, "dev-new")).toBe(true);
  });
});

describe("Patch 3 contagion alert lifetime", () => {
  it("shows the outbreak alert on that turn and clears it on the next turn", () => {
    const match = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 42, vsAi: false });
    stampMarkets(match);
    match.market!.spontaneousRolled = true;
    match.market!.spontaneousArmed = true;
    while (match.turn < 4 && !match.market?.spontaneousUsed) {
      submitOrders(match, "p1", [{ type: "negotiate" }]);
      submitOrders(match, "p2", [{ type: "negotiate" }]);
    }
    expect(match.market?.spontaneousUsed).toBe(true);
    expect(infectionActive(match)).toBe(true);
    expect(match.headlines.some((h) => /PULSE LIGHTS UP/.test(h))).toBe(true);
    expect(publicView(match, "TEST", "usa").market?.alert?.kind).toBe("outbreak");
    expect(publicView(match, "TEST", "usa").market?.alertTurn).toBe(match.market?.alertTurn);
    const outbreakHeadline = match.market!.alert!.headline;
    submitOrders(match, "p1", [{ type: "negotiate" }]);
    submitOrders(match, "p2", [{ type: "negotiate" }]);
    expect(match.market?.alert?.kind).not.toBe("outbreak");
    expect(match.headlines.includes(outbreakHeadline)).toBe(false);
    if (infectionActive(match)) {
      expect(match.market?.alert).toBeFalsy();
      expect(publicView(match, "TEST", "usa").market?.alert).toBeFalsy();
    }
  });
});
