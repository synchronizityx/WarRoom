import { describe, expect, it } from "vitest";
import {
  cubaChainCanStart,
  cubaChainFits,
  impeachmentCanStart,
  impeachmentEnabled,
  midtermsTurn,
  missileChainCanStart,
  revwarMapStage,
  revwarStageTurn,
  scaledMinTurn,
  turnsRemaining,
} from "../src/engine/matchLength.ts";

describe("match-length scaling helpers", () => {
  const lengths = [6, 10, 12, 14, 16, 18];

  it("scales 1776 stage turns, map minTurn, Midterms, and Impeachment by T", () => {
    const expected: Record<number, { stage2: number; stage3: number; midterms: number | null; impeach: boolean }> = {
      6: { stage2: 3, stage3: 5, midterms: null, impeach: false },
      10: { stage2: 4, stage3: 8, midterms: 7, impeach: true },
      12: { stage2: 4, stage3: 9, midterms: 8, impeach: true },
      14: { stage2: 5, stage3: 11, midterms: 9, impeach: true },
      16: { stage2: 5, stage3: 12, midterms: 11, impeach: true },
      18: { stage2: 6, stage3: 13, midterms: 12, impeach: true },
    };
    for (const t of lengths) {
      expect(revwarStageTurn(2, t)).toBe(expected[t].stage2);
      expect(revwarStageTurn(3, t)).toBe(expected[t].stage3);
      expect(revwarMapStage(1, t)).toBe(1);
      expect(revwarMapStage(expected[t].stage2 - 1, t)).toBe(1);
      expect(revwarMapStage(expected[t].stage2, t)).toBe(2);
      expect(revwarMapStage(expected[t].stage3 - 1, t)).toBe(2);
      expect(revwarMapStage(expected[t].stage3, t)).toBe(3);
      expect(scaledMinTurn(6, t)).toBe(Math.max(1, Math.round(6 * t / 12)));
      expect(midtermsTurn(t)).toBe(expected[t].midterms);
      expect(impeachmentEnabled(t)).toBe(expected[t].impeach);
    }
  });

  it("keeps Cuba in 16-18 turn campaigns and missiles on a 9-turn remainder", () => {
    expect(cubaChainFits(12)).toBe(false);
    expect(cubaChainFits(14)).toBe(false);
    expect(cubaChainFits(16)).toBe(true);
    expect(cubaChainFits(18)).toBe(true);
    expect(cubaChainCanStart(2, 16)).toBe(true);
    expect(cubaChainCanStart(3, 16)).toBe(false);
    expect(cubaChainCanStart(4, 18)).toBe(true);
    expect(cubaChainCanStart(5, 18)).toBe(false);
    expect(missileChainCanStart(4, 12)).toBe(true);
    expect(missileChainCanStart(5, 12)).toBe(false);
    expect(turnsRemaining(4, 12)).toBe(9);
    expect(impeachmentCanStart(8, 12)).toBe(true);
    expect(impeachmentCanStart(10, 12)).toBe(false);
  });
});
