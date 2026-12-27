export interface LiveMove {
  seat: string;
  power: string;
  type: string;
  target?: string;
  label?: string;
  at: number;
  n: number;
}

export interface RoomNote {
  id: string;
  from: string;
  name: string;
  text: string;
  at: number;
  kind: "player" | "event" | "cameo";
}

export interface RoomLiveBag {
  liveMoves?: LiveMove[];
  notes?: RoomNote[];
  cameoFired?: boolean;
  waitStartedAt?: number;
  notesVersion?: number;
}

const NOTE_CAP = 40;
const MOVE_CAP = 12;

export function sanitizeNote(text: string) {
  return String(text || "").replace(/\s+/g, " ").trim().slice(0, 140);
}

export function pushLiveMove(bag: RoomLiveBag, move: LiveMove) {
  const list = [...(bag.liveMoves || [])].filter((m) => !(m.seat === move.seat && m.n === move.n && m.type === move.type));
  list.push(move);
  bag.liveMoves = list.slice(-MOVE_CAP);
}

export function clearLiveMoves(bag: RoomLiveBag) {
  bag.liveMoves = [];
  bag.waitStartedAt = 0;
}

export function pushNote(bag: RoomLiveBag, note: RoomNote) {
  bag.notes = [...(bag.notes || []), note].slice(-NOTE_CAP);
  bag.notesVersion = (bag.notesVersion || 0) + 1;
}

export function publicLive(bag: RoomLiveBag, youSeat?: string) {
  const moves = bag.liveMoves || [];
  return {
    rivalMoves: youSeat ? moves.filter((m) => m.seat !== youSeat) : [],
    myMoves: youSeat ? moves.filter((m) => m.seat === youSeat) : [],
    notes: bag.notes || [],
    notesVersion: bag.notesVersion || 0,
    waitStartedAt: bag.waitStartedAt || 0,
  };
}

const CAMEO_TITLES: Record<string, string> = {
  usa: "President Trump",
  prc: "President Xi",
  rus: "President Putin",
  can: "Prime Minister Carney",
  gbr: "Prime Minister Burnham",
  fra: "President Macron",
  deu: "Chancellor Merz",
  india: "Prime Minister Modi",
  jpn: "Prime Minister Takaichi",
  isr: "Prime Minister Eisenkot",
  sau: "Crown Prince bin Salman",
  irn: "Supreme Leader Khamenei",
  uk: "Prime Minister",
  ger: "the Chancellor",
  patriots: "General Washington",
  crown: "King George",
};

export function cameoHonorific(power: string, era = "modern") {
  if (era === "ww2") {
    if (power === "usa") return "President Roosevelt";
    if (power === "uk") return "Prime Minister Churchill";
    if (power === "ussr") return "Premier Stalin";
    if (power === "ger") return "the Chancellor";
  }
  return CAMEO_TITLES[power] || "A foreign ministry";
}

export function pickCameoPower(players: { power: string }[], waitingPower?: string) {
  const ids = players.map((p) => p.power).filter(Boolean);
  const outsider = ["can", "gbr", "fra", "deu", "india", "jpn", "sau"].find((id) => !ids.includes(id));
  if (outsider) return outsider;
  return ids.find((id) => id !== waitingPower) || ids[0] || "usa";
}

export function maybeCameoNote(opts: {
  bag: RoomLiveBag;
  tension: number;
  shark?: boolean;
  waitingOnCount: number;
  honorific: string;
  now?: number;
}): RoomNote | null {
  if (opts.bag.cameoFired) return null;
  if (opts.waitingOnCount !== 1) return null;
  const started = opts.bag.waitStartedAt || 0;
  const now = opts.now || Date.now();
  if (!started || now - started < 42000) return null;
  if ((opts.tension || 0) < 52 && !opts.shark) return null;
  const lines = [
    `${opts.honorific}: The room is waiting. History is not.`,
    `${opts.honorific}: A pause this long becomes a policy.`,
    `${opts.honorific}: Someone should move. Preferably before the cameras invent a reason.`,
  ];
  const note: RoomNote = {
    id: `cameo-${now}`,
    from: "server",
    name: "WAR ROOM",
    text: lines[Math.floor((opts.tension || 0) % lines.length)],
    at: now,
    kind: "cameo",
  };
  opts.bag.cameoFired = true;
  pushNote(opts.bag, note);
  return note;
}
