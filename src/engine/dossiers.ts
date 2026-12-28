import type { CrisisCard, MatchState, Nation, PowerId } from "./types.ts";
import { bump } from "./nations.ts";
import { emit } from "./log.ts";
import { clamp } from "./rng.ts";

function mark(n: Nation, tag: string) {
  if (!n.hidden.includes(tag)) n.hidden.push(tag);
}

function rivalOf(state: MatchState, power: PowerId): Nation | undefined {
  const id = state.players.find((p) => p.power !== power)?.power;
  return id ? state.nations[id] : undefined;
}

export const DOSSIERS: CrisisCard[] = [
  {
    id: "dossier-tenant",
    title: "THE TENANT FILE",
    body: "A foreign desk officer keeps late hours and a second set of keys. The file is thin, dated, and probably true.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Name Him In The Brief", hint: "Public hit. Source may burn. Their legitimacy drops." },
      { id: "blackmail", label: "Turn Him Quietly", hint: "He works for you now. If he is doubled, you inherit the leak." },
      { id: "bury", label: "Reshelve The File", hint: "No splash. The leverage sits. Someone else may find it." },
    ],
  },
  {
    id: "dossier-wire",
    title: "THE WIRE ON THE MINISTER",
    body: "Overnight intercept: a cabinet member talking too freely in a borrowed apartment.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Leak The Transcript", hint: "Their house panics. Your source on that floor is spent." },
      { id: "blackmail", label: "Offer Silence For Access", hint: "Blackmail, then a handler. Ugly. Effective until it isn't." },
      { id: "bury", label: "Call It Static", hint: "The tape stays in the safe. No blowback today." },
    ],
  },
  {
    id: "dossier-plant",
    title: "THE PLANTED BRIEF",
    body: "Counter-intel found a folder that is almost too convenient: names, dates, a confession in the wrong typeface.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Run The Names Anyway", hint: "If it is real, they bleed. If it is bait, you look foolish." },
      { id: "leverage", label: "Feed Them A Counterfile", hint: "Plant your own page in their plant. Slow. Safer." },
      { id: "bury", label: "Lock It In The Cage", hint: "No one gets the win. No one gets burned." },
    ],
  },
  {
    id: "dossier-double",
    title: "THE DOUBLE ON THE STAIR",
    body: "Your asset in their ministry also files reports the other way.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Burn The Channel", hint: "Clean house. You lose the window and they know you looked." },
      { id: "blackmail", label: "Turn The Double", hint: "A third loyalty. High yield. If it fails, you are INFILTRATED." },
      { id: "bury", label: "Keep Paying Both", hint: "Fog stays. Intel is cheaper than certainty." },
    ],
  },
  {
    id: "dossier-ledger",
    title: "THE ANNEX LEDGER",
    body: "Someone has been logging who visits the embassy annex after hours. The handwriting matches a clerk you already trust.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Open An Inquiry", hint: "House cleaning. Morale drops. A mole may bolt." },
      { id: "blackmail", label: "Make The Clerk A Handler", hint: "The ledger becomes yours. One more person who can talk." },
      { id: "bury", label: "Misplace The Page", hint: "The visits continue. You sleep. Maybe." },
    ],
  },
  {
    id: "dossier-photo",
    title: "THE SAFE PHOTO",
    body: "Compromising material on a rival cabinet member arrives in a plain envelope. No letterhead.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Send It To Their Press", hint: "Scandal. They look dirty. You look like the landlord." },
      { id: "blackmail", label: "Trade Silence For Votes", hint: "BLACKMAILED. Votes now. A knife later." },
      { id: "bury", label: "Shred It", hint: "+Legitimacy. You give up the lever on purpose." },
    ],
  },
  {
    id: "dossier-banker",
    title: "THE OFFSHORE TREASURER",
    body: "A rival treasury aide keeps a second ledger in a quiet bank. The numbers do not match the public books.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Publish The Second Ledger", hint: "Their currency wobbles. Allies ask who else is listed." },
      { id: "blackmail", label: "Invoice Their Silence", hint: "Gold now. A treasurer who knows you own the page." },
      { id: "leverage", label: "Steer Their Next Loan", hint: "Quiet pressure on rates. No headline. A thinner friendship." },
    ],
  },
  {
    id: "dossier-scientist",
    title: "THE DUAL-USE LAB",
    body: "A visiting chemist copied a process that feeds both clinics and warheads. The notebook is in your cage.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Brief The Clinics Publicly", hint: "Meds rise. Their labs lose cover. Tension ticks up." },
      { id: "blackmail", label: "Keep The Chemist On Retainer", hint: "Compute and intel. A person who can still walk." },
      { id: "bury", label: "Seal The Notebook", hint: "No race. No scandal. The process stays hypothetical." },
    ],
  },
  {
    id: "dossier-port",
    title: "THE NIGHT MANIFEST",
    body: "A harbor clerk logged crates that never hit customs. Some of the stamps match a rival flag.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Raid The Berth At Dawn", hint: "Trade shock. Their navy looks asleep. Your ports look loud." },
      { id: "leverage", label: "Tax The Quiet Lane", hint: "Gold and oil. The clerk now works two masters." },
      { id: "bury", label: "Lose The Manifest", hint: "Cargo keeps moving. You keep deniability." },
    ],
  },
  {
    id: "dossier-pastor",
    title: "THE SWING PROVINCE CHOIR",
    body: "A civic network can tilt a province with sermons, radio, and a list of favors owed.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Name The Foreign Purse", hint: "Their influence dips. Neutrals get nervous." },
      { id: "blackmail", label: "Buy The Next Sermon", hint: "Lean shifts your way. Legitimacy pays a quiet tax." },
      { id: "bury", label: "Leave The Choir Alone", hint: "No fingerprints. The province stays a coin toss." },
    ],
  },
  {
    id: "dossier-pilot",
    title: "THE DEFECTOR FLIGHT PLAN",
    body: "A rival pilot filed a civilian hop that ends on your runway if the weather holds.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Parade The Landing", hint: "Intel jump. Their air staff panics. Hostility climbs." },
      { id: "leverage", label: "Debrief, Then Hide Him", hint: "Quiet intel. A family that now lives on your dime." },
      { id: "bury", label: "Wave The Flight Off", hint: "No incident. The window closes." },
    ],
  },
  {
    id: "dossier-miner",
    title: "THE RARE-EARTH CONCESSION",
    body: "A mining minister signed a side letter that never reached parliament. Magnets, phones, and missiles all care.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Leak The Side Letter", hint: "Their industry stumbles. Neutrals freeze new deals." },
      { id: "blackmail", label: "Take A Cut Of The Ore", hint: "Rare earths rise. You now share the dirt." },
      { id: "leverage", label: "Delay Their Export License", hint: "Chips get tighter for them. Trade cools." },
    ],
  },
  {
    id: "dossier-medic",
    title: "THE DIVERTED VACCINE LOT",
    body: "Clinic crates were relabeled for a private buyer. The lot numbers still match a rival aid flight.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Show The Relabeled Crates", hint: "Their legitimacy drops. Clinics cheer, then ask who knew." },
      { id: "leverage", label: "Reroute The Next Lot Home", hint: "Your meds rise. Their aid story cracks quietly." },
      { id: "bury", label: "Return The Crates Unmarked", hint: "Mercy. No lever. A thinner scandal." },
    ],
  },
  {
    id: "dossier-cable",
    title: "THE CABLE TAP",
    body: "A repair ship sat too long over a rival undersea cable. The splice is real. So is the chance they already know.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Burn The Splice In Public", hint: "Their compute dips. Every navy starts counting repair ships." },
      { id: "blackmail", label: "Keep Listening", hint: "Intel climbs. If they find the tap, you are COMPROMISED." },
      { id: "bury", label: "Cut And Deny", hint: "The line goes quiet. No prize. No smoking hull." },
    ],
  },
  {
    id: "dossier-heir",
    title: "THE SUCCESSOR FILE",
    body: "A folder on the heir apparent mixes money, a lover, and a vote they cannot explain.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Drop It Before The Congress", hint: "Their cohesion cracks. You look like the architect." },
      { id: "blackmail", label: "Hold It Over The Heir", hint: "BLACKMAILED. Future votes lean. A dynasty remembers." },
      { id: "leverage", label: "Trade It For A Quiet Treaty", hint: "Tension dips. You spent the only copy." },
    ],
  },
];

export function isDossier(id: string) {
  return id.startsWith("dossier-");
}

export function dossierById(id: string) {
  return DOSSIERS.find((d) => d.id === id);
}

export function stampDossiers(state: MatchState) {
  if (!state.dossierBoard) state.dossierBoard = { unlocked: [], resolved: [] };
  maybeUnlockDossiers(state);
}

export function maybeUnlockDossiers(state: MatchState, power?: PowerId) {
  if (state.era !== "modern" && state.era !== "openworld") return;
  if (!state.dossierBoard) state.dossierBoard = { unlocked: [], resolved: [] };
  const actor = power || state.players[0]?.power;
  const intel = actor ? state.nations[actor]?.intel ?? 50 : 50;
  const covertHeat = (state.heat ?? 18) >= 28;
  let want = 0;
  if (intel >= 42 || covertHeat) want = 4;
  if (intel >= 52) want = 8;
  if (intel >= 62) want = 12;
  if (intel >= 72) want = 15;
  const open = DOSSIERS.filter((d) => !state.dossierBoard!.unlocked.includes(d.id) && !state.dossierBoard!.resolved.includes(d.id));
  while (state.dossierBoard.unlocked.length < want && open.length) {
    const next = open.shift();
    if (next) state.dossierBoard.unlocked.push(next.id);
  }
}

export function unlockDossierFromCovert(state: MatchState, power: PowerId) {
  if (state.era !== "modern" && state.era !== "openworld") return;
  stampDossiers(state);
  const board = state.dossierBoard!;
  const next = DOSSIERS.find((d) => !board.unlocked.includes(d.id) && !board.resolved.includes(d.id));
  if (next) board.unlocked.push(next.id);
  maybeUnlockDossiers(state, power);
}

export function publicDossiers(state: MatchState, you?: PowerId) {
  stampDossiers(state);
  if (!you || (state.era !== "modern" && state.era !== "openworld")) return { unlocked: [], locked: DOSSIERS.length };
  const board = state.dossierBoard!;
  const unlocked = board.unlocked
    .map((id) => dossierById(id))
    .filter(Boolean)
    .map((card) => ({
      id: card!.id,
      title: card!.title,
      body: card!.body,
      choices: card!.choices.map((c) => ({ ...c })),
      resolved: board.resolved.includes(card!.id),
    }));
  const resolved = board.resolved.length;
  return { unlocked, locked: Math.max(0, DOSSIERS.length - board.unlocked.length - resolved) };
}

function normalizeChoice(choiceId: string) {
  if (choiceId === "flip") return "blackmail";
  return choiceId;
}

export function applyDossierChoice(state: MatchState, power: PowerId, cardId: string, choiceId: string, cause: string) {
  if (!isDossier(cardId)) return;
  stampDossiers(state);
  const self = state.nations[power];
  const rival = rivalOf(state, power);
  const burned = self.intel < 48;
  const pick = normalizeChoice(choiceId);
  const card = dossierById(cardId);
  const deltas: { nationId: string; text: string; good: boolean }[] = [];
  const pop = (nationId: string, text: string, good: boolean) => deltas.push({ nationId, text, good });

  const note = (headline: string, body: string, extra: Nation[] = []) => {
    emit(state, {
      kind: "choice",
      title: headline,
      body,
      nationIds: [self.id, ...extra.map((n) => n.id)],
      causes: cause ? [cause] : [],
      factors: [],
      visibility: "public",
      deltas: [],
    });
    state.headlines = [headline, ...state.headlines].slice(0, 3);
  };

  if (pick === "expose") {
    bump(self, "intel", burned ? -8 : -4);
    bump(self, "legitimacy", burned ? -6 : -2);
    pop(self.id, burned ? "INTEL -8" : "INTEL -4", false);
    if (rival) {
      bump(rival, "legitimacy", -8);
      bump(rival, "unrest", 6);
      mark(rival, "COMPROMISED");
      pop(rival.id, "LEGIT -8", false);
    }
    if (cardId === "dossier-banker" && rival) bump(rival, "currency", -6);
    if (cardId === "dossier-scientist") bump(self, "meds", 5);
    if (cardId === "dossier-port" && rival) bump(rival, "trade", -6);
    if (cardId === "dossier-cable" && rival) bump(rival, "compute", -6);
    if (cardId === "dossier-heir" && rival) bump(rival, "cohesion", -7);
    if (cardId === "dossier-pilot") bump(self, "intel", 6);
    if (burned) {
      mark(self, "COMPROMISED");
      bump(self, "unrest", 4);
      note(`${self.short} BURNS A SOURCE TO MAKE A NAME`, "The file is public. So is the handler. The stairwell will be quieter tomorrow.", rival ? [rival] : []);
    } else {
      note(`${self.short} OPENS ${card?.title || "A DOSSIER"} IN PUBLIC`, "The name is in the papers. The apartment is empty by morning.", rival ? [rival] : []);
    }
    state.hostility = clamp(state.hostility + 6);
  } else if (pick === "blackmail") {
    bump(self, "intel", 6);
    bump(self, "legitimacy", -3);
    pop(self.id, "INTEL +6", true);
    if (rival) {
      bump(rival, "intel", -5);
      bump(rival, "sovereignty", -4);
      mark(rival, "SUBVERTED");
      mark(rival, "BLACKMAILED");
      pop(rival.id, "BLACKMAILED", false);
    }
    if (cardId === "dossier-banker") bump(self, "gold", 6);
    if (cardId === "dossier-scientist") bump(self, "compute", 5);
    if (cardId === "dossier-miner") bump(self, "rareEarths", 6);
    if (cardId === "dossier-pastor" && rival) {
      rival.lean[power] = clamp((rival.lean[power] || 40) + 8);
    }
    if (cardId === "dossier-cable") bump(self, "intel", 4);
    if (cardId === "dossier-heir" && rival) bump(rival, "legitimacy", -4);
    if (burned) {
      mark(self, "INFILTRATED");
      bump(self, "intel", -4);
      note(`${self.short} TRIES A QUIET TURN AND THE LINE GOES BOTH WAYS`, "The asset smiled in the stairwell. Two reports left the building.", rival ? [rival] : []);
    } else {
      note(`${self.short} BUYS SILENCE AND A SECOND SET OF KEYS`, "No headlines. A new signature on the annex ledger. Someone will want it back.", rival ? [rival] : []);
    }
  } else if (pick === "leverage") {
    bump(self, "intel", 3);
    bump(self, "trade", 2);
    pop(self.id, "INTEL +3", true);
    if (rival) {
      bump(rival, "trade", -3);
      mark(rival, "DEPENDENT");
      pop(rival.id, "TRADE -3", false);
    }
    if (cardId === "dossier-port") {
      bump(self, "gold", 4);
      bump(self, "oil", 4);
    }
    if (cardId === "dossier-pilot") bump(self, "intel", 5);
    if (cardId === "dossier-miner" && rival) bump(rival, "chips", -5);
    if (cardId === "dossier-medic") bump(self, "meds", 6);
    if (cardId === "dossier-heir") state.tension = clamp(state.tension - 6);
    if (cardId === "dossier-banker" && rival) bump(rival, "currency", -3);
    note(`${self.short} QUIETLY LEVERAGES ${card?.title || "A FILE"}`, "No parade. A contract moved. Someone will notice the missing page.", rival ? [rival] : []);
  } else {
    bump(self, "legitimacy", 3);
    bump(self, "intel", -2);
    pop(self.id, "LEGIT +3", true);
    if (cardId === "dossier-medic") bump(self, "legitimacy", 2);
    if (rival && self.intel < 55) {
      mark(rival, "INFILTRATED");
      note(`${self.short} RESHELVES THE FILE`, "The cabinet closes. The visits continue. A rival clerk is still taking notes.", [rival]);
    } else {
      note(`${self.short} PUTS THE FOLDER BACK`, "No splash, no medal, no burned stairwell. The safe is heavier.");
    }
  }

  if (!state.dossierBoard!.resolved.includes(cardId)) state.dossierBoard!.resolved.push(cardId);
  state.dossierBoard!.unlocked = state.dossierBoard!.unlocked.filter((id) => id !== cardId);
  state.lastDossierDelta = deltas;
  state.lastDossierActor = power;
}

export function resolveDossier(state: MatchState, playerId: string, cardId: string, choiceId: string): { ok: boolean; error?: string } {
  if (state.era !== "modern" && state.era !== "openworld") return { ok: false, error: "Dossiers stay locked in this era." };
  const seat = state.players.find((p) => p.id === playerId);
  if (!seat) return { ok: false, error: "Unknown player" };
  stampDossiers(state);
  const board = state.dossierBoard!;
  if (board.resolved.includes(cardId)) return { ok: true };
  if (!board.unlocked.includes(cardId) && state.crisis?.id !== cardId) return { ok: false, error: "That dossier is still locked." };
  const card = dossierById(cardId);
  if (!card) return { ok: false, error: "Unknown dossier" };
  const allowed = new Set(card.choices.map((c) => c.id).concat(["flip"]));
  if (!allowed.has(choiceId)) return { ok: false, error: "Unknown choice" };
  applyDossierChoice(state, seat.power, cardId, choiceId, cardId);
  if (state.crisis?.id === cardId) state.crisis = null;
  return { ok: true };
}
