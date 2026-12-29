import { describe, expect, it } from "vitest";
import {
  allPackEvents,
  createMatch,
  isSystemOnlyCard,
  midtermsTurn,
  pickHeldCrisis,
  pickPackCrisis,
  pickPatch4DCrisis,
  publicView,
  resolveAccountabilitySystem,
  stampPatch4D,
  submitOrders,
} from "../src/engine/index.ts";

function passTurn(match: ReturnType<typeof createMatch>) {
  const crisis = match.crisis;
  const orders = crisis
    ? [{ type: "choice" as const, cardId: crisis.id, choiceId: crisis.choices[0].id, label: crisis.choices[0].label }]
    : [];
  const result = submitOrders(match, "p1", orders);
  expect(result.ok).toBe(true);
}

function playUntil(match: ReturnType<typeof createMatch>, turns: number) {
  const seen: string[] = [];
  for (let i = 0; i < turns; i++) {
    if (match.crisis?.id) seen.push(match.crisis.id);
    if (match.winner || match.phase === "over") break;
    passTurn(match);
  }
  return seen;
}

describe("Patch 4C Step 3 impeachment and midterms", () => {
  it("loads Claude and Copilot system_only cards and keeps them out of normal draws", () => {
    const claude = allPackEvents().filter((event) => event.id >= "EXT_654" && event.id <= "EXT_767");
    const copilot = allPackEvents().filter((event) => /^NS_IMP_/.test(event.id));
    expect(allPackEvents().filter((event) => event.id >= "EXT_654" && event.id <= "EXT_752")).toHaveLength(99);
    expect(allPackEvents().filter((event) => event.id >= "EXT_753" && event.id <= "EXT_767")).toHaveLength(15);
    expect(copilot).toHaveLength(99);
    expect([...claude, ...copilot].every((event) => isSystemOnlyCard(event))).toBe(true);
    for (const era of ["modern", "openworld"] as const) {
      const match = createMatch({ mode: "sp", era, playerPower: "usa", opponentPower: "prc", seed: 21, vsAi: true, trackForce: "standard" });
      match.turn = 6;
      for (let i = 0; i < 16; i++) {
        const pick = pickPackCrisis(match);
        if (!pick) break;
        expect(isSystemOnlyCard(allPackEvents().find((event) => event.id === pick.id) || {})).toBe(false);
        match.turn += 1;
      }
    }
  });

  it("alternates accountability systems from the seed and honors independent flags", () => {
    const even = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 2, vsAi: true, trackForce: "standard" });
    const odd = createMatch({ mode: "sp", era: "modern", playerPower: "usa", opponentPower: "prc", seed: 3, vsAi: true, trackForce: "standard" });
    expect(even.patch4d?.accountabilitySystem).toBe("claude");
    expect(odd.patch4d?.accountabilitySystem).toBe("copilot");
    expect(resolveAccountabilitySystem(even)).toBe(resolveAccountabilitySystem(even));
    const claudeOnly = createMatch({
      mode: "sp",
      era: "openworld",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 3,
      vsAi: true,
      impeachmentCopilotEnabled: false,
    });
    expect(claudeOnly.patch4d?.accountabilitySystem).toBe("claude");
    const off = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 2,
      vsAi: true,
      impeachmentMode: "off",
      trackForce: "standard",
    });
    expect(off.patch4d?.accountabilitySystem).toBe("off");
    const war = createMatch({ mode: "sp", era: "ww2", playerPower: "usa", opponentPower: "ger", seed: 2, vsAi: true });
    expect(war.patch4d?.accountabilitySystem).toBe("off");
  });

  it("never starts midterms or impeachment when T < 10 and never starts impeachment without ledger evidence", () => {
    const short = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 8,
      vsAi: true,
      impeachmentMode: "claude",
      trackForce: "standard",
    });
    short.maxTurns = 6;
    expect(playUntil(short, 6).some((id) => (id >= "EXT_654" && id <= "EXT_767") || id.startsWith("NS_IMP_"))).toBe(false);
    const empty = createMatch({
      mode: "sp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 8,
      vsAi: true,
      impeachmentMode: "claude",
      trackForce: "standard",
    });
    empty.maxTurns = 12;
    empty.patch4d = { ...empty.patch4d, ledger: { usa: [] }, accountabilitySystem: "claude" };
    expect(pickPatch4DCrisis(empty, 5)).toBeNull();
  });

  it("holds midterms at round(2T/3), only once, and survives save-style restamp", { timeout: 30000 }, () => {
    expect(midtermsTurn(12)).toBe(8);
    expect(midtermsTurn(10)).toBe(7);
    expect(midtermsTurn(6)).toBeNull();
    let seen = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const match = createMatch({
        mode: "sp",
        era: "modern",
        playerPower: "usa",
        opponentPower: "uk",
        seed: seed * 11,
        vsAi: true,
        impeachmentMode: "claude",
        trackForce: "standard",
      });
      match.maxTurns = 12;
      const ids = playUntil(match, 12);
      const midtermIds = ids.filter((id) => id >= "EXT_753" && id <= "EXT_767");
      if (match.patch4d?.midtermsHeld) {
        seen += 1;
        expect(midtermIds.length).toBeGreaterThan(0);
        stampPatch4D(match);
        expect(match.patch4d?.midtermsHeld).toBe(true);
      }
      expect(ids.filter((id) => id === "EXT_760" || id === "EXT_761").length).toBeLessThanOrEqual(1);
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("quotes evidence without raw braces and keeps alleged basis private to the owner", () => {
    const match = createMatch({
      mode: "mp",
      era: "modern",
      playerPower: "usa",
      opponentPower: "prc",
      seed: 4,
      vsAi: false,
      impeachmentMode: "claude",
      trackForce: "standard",
    });
    match.maxTurns = 12;
    match.turn = 6;
    match.patch4d = {
      ...match.patch4d,
      accountabilitySystem: "claude",
      ledger: {
        usa: [
          { cardId: "EXT_1", title: "Harbor Ledger", turn: 4, choiceLabel: "Bury it", effects: { legitimacy: -3 }, points: 2 },
          { cardId: "EXT_2", title: "Night Wire", turn: 5, choiceLabel: "Deny", effects: { heat: 3 }, points: 1 },
        ],
        prc: [
          { cardId: "EXT_3", title: "Secret Rival File", turn: 5, choiceLabel: "Hide", effects: { legitimacy: -2 }, points: 1 },
        ],
      },
      story: {
        stage: "rumble",
        attempts: 1,
        swing: 0,
        exhibit: { cardId: "EXT_1", title: "Harbor Ledger", turn: 4, choiceLabel: "Bury it", effects: { legitimacy: -3 }, points: 2 },
        alleged: [{ cardId: "EXT_1", title: "Harbor Ledger", turn: 4, choiceLabel: "Bury it", effects: { legitimacy: -3 }, points: 2 }],
        charge: "abuse of office",
      },
    };
    const card = pickPatch4DCrisis(match, 6);
    expect(card).toBeTruthy();
    const blob = `${card!.title} ${card!.body} ${card!.choices.map((choice) => choice.label).join(" ")}`;
    expect(blob.includes("{")).toBe(false);
    expect(blob.includes("}")).toBe(false);
    const usa = publicView(match, "ROOM", "usa");
    const prc = publicView(match, "ROOM", "prc");
    expect(usa.patch4d?.evidence?.some((row) => row.title === "Harbor Ledger")).toBe(true);
    expect(prc.patch4d?.evidence?.some((row) => row.title === "Harbor Ledger")).toBe(false);
    expect(usa.patch4d?.allegedBasis?.[0]?.title).toBe("Harbor Ledger");
    expect(prc.patch4d?.allegedBasis?.some((row) => row.title === "Harbor Ledger")).toBe(false);
    expect(JSON.stringify(usa).includes("\"heat\"")).toBe(false);
  });

  it("runs Claude and Copilot stories in headless matches at T=6,10,12,14,16", { timeout: 60000 }, () => {
    for (const mode of ["claude", "copilot"] as const) {
      for (const turns of [6, 10, 12, 14, 16]) {
        for (let seed = 1; seed <= 8; seed++) {
          const match = createMatch({
            mode: "sp",
            era: "modern",
            playerPower: "usa",
            opponentPower: "uk",
            seed: seed * 13 + turns,
            vsAi: true,
            impeachmentMode: mode,
            trackForce: "standard",
          });
          match.maxTurns = turns;
          const ids = playUntil(match, turns);
          const system = ids.filter((id) => id.startsWith("EXT_65") || id.startsWith("EXT_66") || id.startsWith("EXT_67") || id.startsWith("EXT_68") || id.startsWith("EXT_69") || id.startsWith("EXT_7") || id.startsWith("NS_IMP_"));
          if (turns < 10) expect(system).toHaveLength(0);
          const held = pickHeldCrisis(match, Math.min(turns, match.turn));
          if (held) expect(/[{}]/.test(`${held.title}${held.body}`)).toBe(false);
        }
      }
    }
  });
});
