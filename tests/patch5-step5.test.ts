import { describe, expect, it } from "vitest";
import { allPackEvents, createMatch, pickHeldCrisis, pickLongMemoryCrisis, submitOrders } from "../src/engine/index.ts";
import p5LongMemoryPack from "../src/engine/content/packs/p5LongMemoryPack.json";

const LM = p5LongMemoryPack as Array<{ id: string; title: string; era?: string; tags?: string[]; minTurn?: number; brief?: string }>;

function chapterOf(card: { tags?: string[] }) {
  return (card.tags || []).find((tag) => String(tag).startsWith("chapter_")) || "";
}
function arcOf(card: { tags?: string[] }) {
  return (card.tags || []).find((tag) => String(tag).startsWith("arc_cld_")) || "";
}

function play(match: ReturnType<typeof createMatch>, turns: number) {
  const seen: Array<{ id: string; turn: number; body?: string }> = [];
  for (let i = 0; i < turns; i++) {
    if (match.crisis?.id) seen.push({ id: match.crisis.id, turn: match.turn, body: match.crisis.body });
    if (match.winner || match.phase === "over") break;
    const crisis = match.crisis;
    const orders = crisis
      ? [{ type: "choice" as const, cardId: crisis.id, choiceId: crisis.choices[0].id, label: crisis.choices[0].label }]
      : [];
    expect(submitOrders(match, "p1", orders).ok).toBe(true);
  }
  return seen;
}

describe("Patch 5 Cinderwake Step 5 Long Memory", () => {
  it("loads 200 Long Memory cards and one-offs in every public era", () => {
    expect(LM).toHaveLength(200);
    const ids = allPackEvents().map((event) => event.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const era of ["revwar", "ww2", "coldwar", "modern", "openworld"] as const) {
      let hit = false;
      for (let seed = 1; seed <= 40 && !hit; seed++) {
        const match = createMatch({
          mode: "sp",
          era,
          playerPower: era === "revwar" ? "patriots" : "usa",
          opponentPower: era === "revwar" ? "crown" : era === "ww2" ? "ger" : era === "coldwar" ? "ussr" : "prc",
          seed: seed * 18,
          vsAi: true,
          trackForce: era === "modern" ? "standard" : undefined,
        });
        const seen = play(match, match.maxTurns).map((row) => row.id);
        hit = seen.some((id) => LM.some((card) => card.id === id && card.era === era && !chapterOf(card) && card.id !== "CLD_LM_200"));
      }
      expect(hit).toBe(true);
    }
  });

  it("never shows a later chapter before the one before it, and caps stories", { timeout: 30000 }, () => {
    for (const turns of [12, 16]) {
      for (let seed = 1; seed <= 20; seed++) {
        const match = createMatch({
          mode: "sp",
          era: "modern",
          playerPower: "usa",
          opponentPower: "prc",
          seed: seed * 21,
          vsAi: true,
          trackForce: "standard",
          maxTurns: turns,
          impeachmentMode: "off",
        });
        const seen = play(match, turns);
        const chapters = seen.filter((row) => LM.some((card) => card.id === row.id && chapterOf(card)));
        const stories = new Set(chapters.map((row) => arcOf(LM.find((card) => card.id === row.id)!)));
        expect(stories.size).toBeLessThanOrEqual(turns >= 16 ? 2 : 1);
        for (const row of chapters) {
          const card = LM.find((item) => item.id === row.id)!;
          const n = Number(chapterOf(card).slice(8));
          if (n <= 1) continue;
          const prev = LM.find((item) => arcOf(item) === arcOf(card) && chapterOf(item) === `chapter_0${n - 1}`);
          const prevAt = seen.findIndex((item) => item.id === prev?.id);
          const at = seen.findIndex((item) => item.id === row.id);
          expect(prevAt).toBeGreaterThanOrEqual(0);
          expect(prevAt).toBeLessThan(at);
        }
      }
    }
  });

  it("skips stories that cannot finish and reserves the Open World epilogue", () => {
    const short = createMatch({
      mode: "sp",
      era: "openworld",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 7,
      vsAi: true,
      maxTurns: 12,
      impeachmentMode: "off",
    });
    const shortSeen = play(short, 12).map((row) => row.id);
    expect(shortSeen.includes("CLD_LM_173")).toBe(false);

    const open = createMatch({
      mode: "sp",
      era: "openworld",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 9,
      vsAi: true,
      maxTurns: 16,
      impeachmentMode: "off",
    });
    const seen = play(open, 16);
    const finale = seen.find((row) => row.id === "CLD_LM_200");
    expect(finale?.turn).toBe(16);
    expect(finale?.body || "").toMatch(/sixteen turns/i);
    expect(seen.filter((row) => row.id === "CLD_LM_200")).toHaveLength(1);

    const modern = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 9,
      vsAi: true,
      maxTurns: 12,
    });
    modern.turn = 12;
    expect(pickLongMemoryCrisis(modern, 12)?.id === "CLD_LM_200").toBe(false);
  });

  it("gives a due chapter the next free held draw", () => {
    const match = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 4,
      vsAi: true,
      trackForce: "standard",
      impeachmentMode: "off",
    });
    match.packSeen = [...(match.packSeen || []), "CLD_LM_121"];
    match.longMemory = { stories: ["arc_cld_cable"], seenChapters: ["CLD_LM_121"] };
    const next = LM.find((card) => card.id !== "CLD_LM_121" && arcOf(card) === "arc_cld_cable" && chapterOf(card) === "chapter_02");
    expect(next).toBeTruthy();
    const dueTurn = Math.max(2, next?.minTurn || 2);
    expect(pickHeldCrisis(match, dueTurn)?.id).toBe(next?.id);
  });
});
