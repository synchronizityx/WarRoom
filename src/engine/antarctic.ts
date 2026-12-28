export const STATIONS = [
  { id: "06", lon: 12, lat: -72, label: "STATION 06" },
  { id: "04", lon: -58, lat: -75, label: "STATION 04" },
] as const;

const SOLO = [
  "Facility abandoned. No operational significance.",
  "Maintenance expenditures have increased 400%.",
  "Personnel: 0. Electricity consumption: SIGNIFICANT.",
  "Core sample depth: redacted.",
];

export function stationPopover(stationId: string, playerId: string, mode: string) {
  const seed = [...`${stationId}:${playerId}:${mode}`].reduce((n, ch) => n + ch.charCodeAt(0), 0);
  const line = mode === "mp"
    ? (playerId === "p1" ? SOLO[0] : SOLO[1])
    : SOLO[seed % SOLO.length];
  return {
    title: "ACCESS RESTRICTED",
    body: `Personnel: 0 — Electricity consumption: SIGNIFICANT — ${line}`,
    request: "REQUEST INFORMATION",
    close: "CLOSE",
  };
}

export function ambientIncident(turn: number, seed: number) {
  if (turn < 3 || (turn + seed) % 7 !== 0) return null;
  return {
    id: `ambient-${turn}`,
    title: "UNCONFIRMED REPORT",
    body: "A southern ice-shelf ping arrived with no return address.",
    choices: [
      { id: "investigate", label: "INVESTIGATE" },
      { id: "file", label: "FILE IT" },
      { id: "waveoff", label: "WAVE OFF" },
    ],
  };
}
