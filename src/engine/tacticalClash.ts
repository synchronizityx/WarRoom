export type ClashOrderId = "volley" | "hold" | "flank" | "disengage" | "broadside" | "passage" | "transports";

export const LAND_CLASH_ORDERS = [
  { id: "volley" as const, label: "PRESS VOLLEY", hint: "Hit the line. Morale spends fast." },
  { id: "hold" as const, label: "HOLD & DELAY", hint: "Keep formation. Supply holds." },
  { id: "flank" as const, label: "FLANK / AMBUSH", hint: "Home ground. Risk a gap." },
  { id: "disengage" as const, label: "DISENGAGE / PRESERVE", hint: "Save the army. Yield the field." },
];

export const NAVAL_CLASH_ORDERS = [
  { id: "broadside" as const, label: "ENGAGE BROADSIDE", hint: "Trade hull for the lane." },
  { id: "passage" as const, label: "HOLD PASSAGE", hint: "Keep the channel open." },
  { id: "transports" as const, label: "PROTECT TRANSPORTS", hint: "Cover the boats. Guns wait." },
  { id: "disengage" as const, label: "DISENGAGE", hint: "Break off. Save the ships." },
];

export function clashOrders(kind: string) {
  return kind === "blockade" || kind === "navy" ? NAVAL_CLASH_ORDERS : LAND_CLASH_ORDERS;
}

export function clashMeters(kind: string, strength: number, morale: number, supply: number) {
  if (kind === "blockade" || kind === "navy") {
    return [
      { id: "hull", label: "HULL", value: strength },
      { id: "sails", label: "SAILS / CREW", value: supply },
      { id: "morale", label: "MORALE", value: morale },
    ];
  }
  return [
    { id: "strength", label: "STRENGTH", value: strength },
    { id: "morale", label: "MORALE", value: morale },
    { id: "supply", label: "SUPPLY", value: supply },
  ];
}

export function applyClashOrder(order: string, meters: { strength: number; morale: number; supply: number }) {
  const next = { ...meters };
  if (order === "volley" || order === "broadside") {
    next.strength = Math.max(0, next.strength - 8);
    next.morale = Math.max(0, next.morale - 6);
    next.supply = Math.max(0, next.supply - 4);
  } else if (order === "hold" || order === "passage") {
    next.morale = Math.max(0, next.morale - 2);
    next.supply = Math.max(0, next.supply - 3);
  } else if (order === "flank" || order === "transports") {
    next.strength = Math.max(0, next.strength - 4);
    next.morale = Math.min(100, next.morale + 4);
    next.supply = Math.max(0, next.supply - 5);
  } else {
    next.morale = Math.min(100, next.morale + 6);
    next.supply = Math.min(100, next.supply + 2);
  }
  const broken = next.morale <= 18;
  return { meters: next, broken };
}
