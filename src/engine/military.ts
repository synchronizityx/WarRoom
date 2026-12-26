// TODO(DELUXE-PASS-2): match Appendix A real-world military scale, force asymmetry, and occupation INSURGENT bleed.
export interface MilitaryScale {
  id: string;
  troops: number;
  reserves: number;
}

/** Active and reserve headcount in thousands. Personnel is not combat power. */
export const MILITARY_SCALE: MilitaryScale[] = [
  { id: "prc", troops: 2035, reserves: 510 },
  { id: "india", troops: 1501, reserves: 1000 },
  { id: "usa", troops: 1340, reserves: 800 },
  { id: "rus", troops: 1264, reserves: 2000 },
  { id: "eu", troops: 1564, reserves: 1248 },
];

export function scaleFor(id: string): MilitaryScale | undefined {
  return MILITARY_SCALE.find((row) => row.id === id);
}
