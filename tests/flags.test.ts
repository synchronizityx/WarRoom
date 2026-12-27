import { describe, expect, it } from "vitest";
import { ISO_CATALOG } from "../src/engine/isoCatalog.ts";
import { MUST_HAVE_FLAGS, flagFingerprint, flagInner, flagSvg, nationIdForIso } from "../src/client/flags.ts";
import { ERAS } from "../src/engine/eras.ts";
import { createMatch } from "../src/engine/resolve.ts";

const ERAS_LIST = ["modern", "openworld", "ww2", "revwar"] as const;

describe("unique vector flags", () => {
  it("never repeats clipPath ids across two renders", () => {
    const a = flagSvg("CAN", 20, 14);
    const b = flagSvg("AUS", 20, 14);
    const idA = a.match(/clipPath id="([^"]+)"/)?.[1];
    const idB = b.match(/clipPath id="([^"]+)"/)?.[1];
    expect(idA).toBeTruthy();
    expect(idB).toBeTruthy();
    expect(idA).not.toBe(idB);
  });

  it("gives Canada, Australia, and every named must-have its own art", () => {
    const prints = MUST_HAVE_FLAGS.map((iso) => [iso, flagFingerprint(iso, "modern")] as const);
    const set = new Set(prints.map(([, p]) => p));
    expect(set.size).toBe(prints.length);
    expect(flagFingerprint("CAN")).toContain("#d52b1e");
    expect(flagFingerprint("AUS")).toContain("#012169");
    expect(flagFingerprint("USA")).toContain("#3c3b6e");
    expect(flagFingerprint("ISR")).toContain("#0038b8");
    expect(flagFingerprint("SAU")).toContain("#006c35");
    expect(flagFingerprint("SAU")).toContain("M11 26.2");
    expect(flagFingerprint("SAU")).not.toContain("M10 16 h40");
    expect(flagFingerprint("IRQ")).not.toContain("IRAQ");
    expect(flagFingerprint("EGY")).toContain("#c09300");
    expect(flagFingerprint("DEU", "ww2")).not.toBe(flagFingerprint("DEU", "modern"));
  });

  it("resolves every catalog country in every era to a unique valid flag", () => {
    for (const era of ERAS_LIST) {
      const seen = new Map<string, string>();
      for (const place of ISO_CATALOG) {
        if (place.iso === "ATA") continue;
        const id = nationIdForIso(place.iso, era) || place.iso;
        const art = flagInner(place.iso, era);
        expect(art.length).toBeGreaterThan(20);
        expect(art).toContain("<rect");
        const prev = seen.get(art);
        expect(prev, `${place.iso} collided with ${prev} in ${era}`).toBeUndefined();
        seen.set(art, place.iso);
        expect(id).toBeTruthy();
      }
    }
  });

  it("fails if any nation in any era uses the generic green-and-gold fallback", () => {
    for (const era of ERAS_LIST) {
      const board = ERAS[era].nations();
      for (const n of Object.values(board)) {
        const art = flagInner(n.id, era);
        const generic = (art.includes("#245c3a") && art.includes("#d4b45a")) || (art.includes("#111827") && art.includes("y=\"18\""));
        expect(generic, `${n.id} in ${era} rendered the generic fallback flag`).toBe(false);
      }
      for (const place of ISO_CATALOG) {
        if (place.iso === "ATA") continue;
        const art = flagInner(place.iso, era);
        const generic = (art.includes("#245c3a") && art.includes("#d4b45a")) || (art.includes("#111827") && art.includes("y=\"18\""));
        expect(generic, `${place.iso} in ${era} rendered the generic fallback flag`).toBe(false);
      }
    }
    expect(flagFingerprint("patriots", "revwar")).toContain("#0a3161");
    expect(flagFingerprint("loyal", "revwar")).toContain("#c8102e");
    expect(flagFingerprint("CAN", "ww2")).toContain("#af1e2d");
    expect(flagFingerprint("DEU", "ww2")).toContain("#1a1a1a");
  });

  it("does not paint Canada or Australia as the EU flag", () => {
    const eu = flagFingerprint("eu");
    expect(flagFingerprint("CAN")).not.toBe(eu);
    expect(flagFingerprint("AUS")).not.toBe(eu);
    expect(flagFingerprint("FRA")).not.toBe(eu);
    expect(flagFingerprint("DEU")).not.toBe(eu);
    expect(nationIdForIso("CAN", "modern")).toBe("can");
    expect(nationIdForIso("AUS", "modern")).toBe("aus");
  });

  it("keeps member flags when the Western bloc is united", () => {
    const board = ERAS.modern.nations();
    expect(board.can).toBeTruthy();
    expect(board.aus).toBeTruthy();
    expect(board.fra).toBeTruthy();
    expect(board.deu).toBeTruthy();
    expect(flagFingerprint("can")).not.toBe(flagFingerprint("eu"));
    expect(board.can.allies).toContain("usa");
  });
});

describe("rosters", () => {
  it("lets Open World pick any catalog country", () => {
    const s = createMatch({ mode: "sp", era: "openworld", vsAi: true, playerPower: "bra", opponentPower: "arg", seed: 9 });
    expect(s.players[0].power).toBe("bra");
    expect(s.nations.bra).toBeTruthy();
    expect(s.nations.isr).toBeTruthy();
    expect(s.nations.irn).toBeTruthy();
  });

  it("fields India, Japan, Israel and the Middle East in modern WWIII", () => {
    const s = createMatch({ mode: "sp", era: "modern", vsAi: true, playerPower: "isr", opponentPower: "irn", seed: 11 });
    expect(s.players[0].power).toBe("isr");
    for (const id of ["india", "jpn", "isr", "irn", "sau", "egy", "tur", "syr", "lbn", "jor", "irq", "yem", "are", "qat"]) {
      expect(s.nations[id], id).toBeTruthy();
    }
  });

  it("puts catalog map countries on the WWIII board so hover is not stuck on the USA", () => {
    const s = createMatch({ mode: "sp", era: "modern", vsAi: true, playerPower: "usa", opponentPower: "prc", seed: 3 });
    for (const id of ["mex", "arg", "zaf", "bra", "can"]) {
      expect(s.nations[id], id).toBeTruthy();
      expect(s.nations[id].name).not.toBe("United States");
    }
  });
});
