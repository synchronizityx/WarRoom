import { describe, expect, it } from "vitest";
import { maybeCameoNote, publicLive, pushLiveMove, pushNote, sanitizeNote, type RoomLiveBag } from "../src/shared/roomLive.ts";

describe("room live bag", () => {
  it("keeps rival moves visible without leaking pending internals", () => {
    const bag: RoomLiveBag = {};
    pushLiveMove(bag, { seat: "p1", power: "usa", type: "aid", target: "can", label: "AID", at: 1, n: 1 });
    const view = publicLive(bag, "p2");
    expect(view.rivalMoves).toHaveLength(1);
    expect(view.rivalMoves[0].type).toBe("aid");
    expect(JSON.stringify(view)).not.toMatch(/"pending"|"submitted"/);
  });

  it("caps notes and sanitizes player text", () => {
    expect(sanitizeNote("  hello   room  ")).toBe("hello room");
    const bag: RoomLiveBag = {};
    pushNote(bag, { id: "1", from: "p1", name: "HOUSE 1", text: "hold the line", at: 2, kind: "player" });
    expect(bag.notes).toHaveLength(1);
  });

  it("fires a cameo only after a long wait in a hot match", () => {
    const bag = { waitStartedAt: 1 };
    expect(maybeCameoNote({ bag, tension: 20, waitingOnCount: 1, honorific: "President Xi", now: 1000 })).toBeNull();
    const note = maybeCameoNote({ bag, tension: 70, waitingOnCount: 1, honorific: "President Xi", now: 50000 });
    expect(note?.text).toContain("President Xi");
    expect(maybeCameoNote({ bag, tension: 70, waitingOnCount: 1, honorific: "President Xi", now: 90000 })).toBeNull();
  });
});
