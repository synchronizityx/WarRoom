export interface ActionRecord {
  clientActionId: string;
  seat: string;
  turn: number;
  result: unknown;
}

export function findAction(records: ActionRecord[], clientActionId?: string | null): ActionRecord | undefined {
  if (!clientActionId) return undefined;
  return records.find((r) => r.clientActionId === clientActionId);
}

export function rememberAction(records: ActionRecord[], next: ActionRecord, cap = 40): ActionRecord[] {
  const kept = records.filter((r) => r.clientActionId !== next.clientActionId);
  kept.push(next);
  return kept.slice(-cap);
}

export function turnMismatch(expectedTurn: unknown, actualTurn: number): boolean {
  if (expectedTurn == null || expectedTurn === "") return false;
  return Number(expectedTurn) !== actualTurn;
}
