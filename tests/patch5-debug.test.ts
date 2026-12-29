import { describe, expect, it } from "vitest";
import { allPackEvents, applyDebugPrefs, createMatch, defaultDebugPrefs, pickPackCrisis, submitOrders } from "../src/engine/index.ts";
import { debugMenuMarkup } from "../src/client/debugMenu.ts";

function pass(match: ReturnType<typeof createMatch>) {
  const crisis = match.crisis;
  const choice = crisis?.choices[0];
  const orders = crisis && choice ? [{ type: "choice" as const, cardId: crisis.id, choiceId: choice.id, label: choice.label }] : [];
  expect(submitOrders(match, "p1", orders).ok || match.phase === "over").toBe(true);
}

describe("Cinderwake debug switches", () => {
  it("keeps default matches unchanged and can hide optional decks", () => {
    const plain = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 21, vsAi: true, trackForce: "standard" });
    const flagged = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 21,
      vsAi: true,
      trackForce: "standard",
      debugPrefs: defaultDebugPrefs(),
    });
    expect(flagged.crisis?.id).toBe(plain.crisis?.id);
    expect(flagged.debugPrefs?.bonus).toBe(true);

    const quiet = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 21,
      vsAi: true,
      trackForce: "standard",
      debugPrefs: { ...defaultDebugPrefs(), arcs: false, events: false, bonus: false },
    });
    const seen: string[] = [];
    for (let i = 0; i < 10 && !quiet.winner; i++) {
      if (quiet.crisis?.id) seen.push(quiet.crisis.id);
      pass(quiet);
    }
    const blocked = new Set(
      allPackEvents()
        .filter((event) => (event.tags || []).some((tag) => ["long_memory", "sunrise", "donroe", "counterweight", "open_hand", "power_shift"].includes(String(tag).toLowerCase())))
        .map((event) => event.id),
    );
    expect(seen.some((id) => blocked.has(id))).toBe(false);
    quiet.turn = 8;
    const pick = pickPackCrisis(quiet, 8);
    expect(!pick || !blocked.has(pick.id)).toBe(true);
  });

  it("replaces a blocked card when a kill switch turns off mid-match", () => {
    const match = createMatch({
      mode: "sp",
      era: "openworld",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 44,
      vsAi: true,
      debugPrefs: defaultDebugPrefs(),
    });
    match.crisis = { id: "CLD_LM_200", title: "Held", body: "Held", source: "crisis", choices: [{ id: "a", label: "A", hint: "" }, { id: "b", label: "B", hint: "" }] };
    applyDebugPrefs(match, { ...defaultDebugPrefs(), arcs: false }, { snapshotTuning: false });
    expect(match.crisis?.id).not.toBe("CLD_LM_200");
    expect(match.longMemory?.enabled).toBe(false);
  });

  it("renders only neutral debug labels and the version line", () => {
    const html = debugMenuMarkup();
    expect(html).toContain("DEBUG MENU");
    expect(html).toContain("Version: V1-Ashline:P5B_Cinderwake");
    expect(html).toContain("Old Friends");
    expect(html).toContain("Second Helpings");
    expect(html).toContain("Bedtime Stories");
    expect(html).toContain("The Kettle");
    expect(html).toContain("Pecking Order");
    expect(html).toContain("The Quiet Room");
    expect(html).not.toMatch(/Story arcs|Bonus decks|Story pacing|Game tempo|Seat balance|Event chains|Finale event/);
    expect(html).not.toMatch(/Donroe|Counterweight|Open Hand|Sunrise|Long Memory|New Terms/i);
  });
});
