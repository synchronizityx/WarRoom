import type { CrisisCard, MatchState, Nation, PowerId } from "./types.ts";
import { bump } from "./nations.ts";
import { emit } from "./log.ts";
import { clamp } from "./rng.ts";

/** Beholder-toned intelligence dossiers: gray, bureaucratic, blowback if the op burns.
 *  TOMORROW: keep using existing crisis cards. See src/frameworks/dossiers/placeholder.ts */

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
    body: "A foreign desk officer keeps late hours and a second set of keys. The file is thin, dated, and probably true. Expose him, quietly flip him, or put the folder back in the cabinet.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Name Him In The Brief", hint: "Public hit. Source may burn. Their legitimacy drops." },
      { id: "flip", label: "Turn Him Quietly", hint: "He works for you now. If he is doubled, you inherit the leak." },
      { id: "bury", label: "Reshelve The File", hint: "No splash. The leverage sits. Someone else may find it." },
    ],
  },
  {
    id: "dossier-wire",
    title: "THE WIRE ON THE MINISTER",
    body: "Overnight intercept: a cabinet member talking too freely in a borrowed apartment. You can publish, recruit, or pretend the tape was weather.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Leak The Transcript", hint: "Their house panics. Your source on that floor is spent." },
      { id: "flip", label: "Offer Silence For Access", hint: "Blackmail, then a handler. Ugly. Effective until it isn't." },
      { id: "bury", label: "Call It Static", hint: "The tape stays in the safe. No blowback today." },
    ],
  },
  {
    id: "dossier-plant",
    title: "THE PLANTED BRIEF",
    body: "Counter-intel found a folder that is almost too convenient: names, dates, a confession in the wrong typeface. Burn it, run it, or sit on a maybe-trap.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Run The Names Anyway", hint: "If it is real, they bleed. If it is bait, you look foolish." },
      { id: "flip", label: "Feed Them A Counterfile", hint: "Plant your own page in their plant. Slow. Safer." },
      { id: "bury", label: "Lock It In The Cage", hint: "No one gets the win. No one gets burned." },
    ],
  },
  {
    id: "dossier-double",
    title: "THE DOUBLE ON THE STAIR",
    body: "Your asset in their ministry also files reports the other way. You can cut the line, try a quiet turn, or keep paying both salaries and hope.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Burn The Channel", hint: "Clean house. You lose the window and they know you looked." },
      { id: "flip", label: "Turn The Double", hint: "A third loyalty. High yield. If it fails, you are INFILTRATED." },
      { id: "bury", label: "Keep Paying Both", hint: "Fog stays. Intel is cheaper than certainty." },
    ],
  },
  {
    id: "dossier-ledger",
    title: "THE ANNEX LEDGER",
    body: "Someone has been logging who visits the embassy annex after hours. The handwriting matches a clerk you already trust. Report, recruit, or lose the page.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Open An Inquiry", hint: "House cleaning. Morale drops. A mole may bolt." },
      { id: "flip", label: "Make The Clerk A Handler", hint: "The ledger becomes yours. One more person who can talk." },
      { id: "bury", label: "Misplace The Page", hint: "The visits continue. You sleep. Maybe." },
    ],
  },
  {
    id: "dossier-photo",
    title: "THE SAFE PHOTO",
    body: "Compromising material on a rival cabinet member arrives in a plain envelope. No letterhead. Use it, trade it, or put it through the shredder like a decent person.",
    source: "crisis",
    choices: [
      { id: "expose", label: "Send It To Their Press", hint: "Scandal. They look dirty. You look like the landlord." },
      { id: "flip", label: "Trade Silence For Votes", hint: "BLACKMAILED. Votes now. A knife later." },
      { id: "bury", label: "Shred It", hint: "+Legitimacy. You give up the lever on purpose." },
    ],
  },
];

export function isDossier(id: string) {
  return id.startsWith("dossier-");
}

export function applyDossierChoice(state: MatchState, power: PowerId, cardId: string, choiceId: string, cause: string) {
  if (!isDossier(cardId)) return;
  const self = state.nations[power];
  const rival = rivalOf(state, power);
  const burned = self.intel < 48;
  const title = (t: string) => `${self.short}: ${t}`;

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

  if (choiceId === "expose") {
    bump(self, "intel", burned ? -8 : -4);
    bump(self, "legitimacy", burned ? -6 : -2);
    if (rival) {
      bump(rival, "legitimacy", -8);
      bump(rival, "unrest", 6);
      mark(rival, "COMPROMISED");
    }
    if (burned) {
      mark(self, "COMPROMISED");
      bump(self, "unrest", 4);
      note(
        `${self.short} BURNS A SOURCE TO MAKE A NAME`,
        "The file is public. So is the handler. The stairwell will be quieter tomorrow.",
        rival ? [rival] : [],
      );
    } else {
      note(
        `${self.short} OPENS A DOSSIER IN PUBLIC`,
        "The name is in the papers. The apartment is empty by morning.",
        rival ? [rival] : [],
      );
    }
    state.hostility = clamp(state.hostility + 6);
    return;
  }

  if (choiceId === "flip") {
    bump(self, "intel", 6);
    bump(self, "legitimacy", -3);
    if (rival) {
      bump(rival, "intel", -5);
      bump(rival, "sovereignty", -4);
      mark(rival, "SUBVERTED");
      mark(rival, "BLACKMAILED");
    }
    if (burned) {
      mark(self, "INFILTRATED");
      bump(self, "intel", -4);
      note(
        `${self.short} TRIES A QUIET TURN AND THE LINE GOES BOTH WAYS`,
        "The asset smiled in the stairwell. Two reports left the building.",
        rival ? [rival] : [],
      );
    } else {
      note(
        `${self.short} BUYS SILENCE AND A SECOND SET OF KEYS`,
        "No headlines. A new signature on the annex ledger. Someone will want it back.",
        rival ? [rival] : [],
      );
    }
    return;
  }

  bump(self, "legitimacy", 3);
  bump(self, "intel", -2);
  if (rival && self.intel < 55) {
    mark(rival, "INFILTRATED");
    note(
      `${self.short} RESHELVES THE FILE`,
      "The cabinet closes. The visits continue. A rival clerk is still taking notes.",
      [rival],
    );
  } else {
    note(
      `${self.short} PUTS THE FOLDER BACK`,
      "No splash, no medal, no burned stairwell. The safe is heavier.",
    );
  }
}

