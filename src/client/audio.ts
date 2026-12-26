let audioCtx: AudioContext | null = null;
let muted = false;
try { muted = localStorage.getItem("warroom-mute") === "1"; } catch { muted = false; }
let lastHover = 0;

export function isMuted() {
  return muted;
}

export function setMuted(next: boolean) {
  muted = next;
  try { localStorage.setItem("warroom-mute", next ? "1" : "0"); } catch { /* node tests */ }
}

export function unlockAudio() {
  try {
    audioCtx ??= new AudioContext();
    if (audioCtx.state === "suspended") void audioCtx.resume();
  } catch { /* silent */ }
}

function tone(freq: number, dur: number, type: OscillatorType = "square", gain = 0.04, slide = 0, delay = 0) {
  if (muted) return;
  try {
    unlockAudio();
    if (!audioCtx) return;
    const t0 = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const amp = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(amp);
    amp.connect(audioCtx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch { /* silent */ }
}

function noise(dur: number, gain = 0.03, delay = 0) {
  if (muted) return;
  try {
    unlockAudio();
    if (!audioCtx) return;
    const t0 = audioCtx.currentTime + delay;
    const buffer = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * dur), audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = audioCtx.createBufferSource();
    const amp = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();
    src.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(900, t0);
    filter.frequency.exponentialRampToValueAtTime(180, t0 + dur);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(audioCtx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  } catch { /* silent */ }
}

export type Sfx =
  | "tap" | "hover" | "lock" | "dark" | "light" | "confirm" | "news" | "boom" | "launch"
  | "coin" | "ping" | "end" | "undo" | "card" | "shake" | "win";

export function sfx(kind: Sfx) {
  if (kind === "hover") {
    const now = performance.now();
    if (now - lastHover < 70) return;
    lastHover = now;
    tone(760, 0.028, "triangle", 0.012);
    return;
  }
  if (kind === "tap") { tone(540, 0.04, "square", 0.028); tone(920, 0.03, "triangle", 0.012); }
  if (kind === "lock") { tone(980, 0.06, "square", 0.032); tone(1480, 0.09, "sine", 0.02); }
  if (kind === "dark") { tone(78, 0.07, "square", 0.055); tone(150, 0.12, "sawtooth", 0.04, -50, 0.05); }
  if (kind === "light") { tone(420, 0.08, "triangle", 0.04); tone(680, 0.1, "sine", 0.028, 80, 0.05); }
  if (kind === "confirm") { tone(440, 0.07, "square", 0.04, 180); tone(880, 0.08, "triangle", 0.02, 0, 0.04); }
  if (kind === "coin") { tone(1180, 0.05, "square", 0.03); tone(1620, 0.09, "triangle", 0.024, 0, 0.045); }
  if (kind === "ping") { tone(920, 0.14, "sine", 0.04, -280); tone(1380, 0.2, "sine", 0.018, -200, 0.04); }
  if (kind === "news") {
    tone(190, 0.035, "square", 0.028);
    tone(190, 0.035, "square", 0.028, 0, 0.07);
    tone(240, 0.05, "triangle", 0.02, 0, 0.14);
  }
  if (kind === "launch") { noise(0.22, 0.04); tone(180, 0.24, "sawtooth", 0.04, 520); }
  if (kind === "boom") { noise(0.28, 0.05); tone(62, 0.3, "sawtooth", 0.06, -28); tone(130, 0.16, "square", 0.03); }
  if (kind === "end") { tone(262, 0.12, "triangle", 0.04); tone(330, 0.14, "triangle", 0.035, 0, 0.05); tone(392, 0.18, "sine", 0.03, 0, 0.1); }
  if (kind === "win") { tone(392, 0.12, "triangle", 0.045); tone(494, 0.14, "triangle", 0.035, 0, 0.08); tone(587, 0.24, "sine", 0.04, 0, 0.16); }
  if (kind === "undo") tone(280, 0.07, "triangle", 0.03, -90);
  if (kind === "card") { tone(260, 0.08, "triangle", 0.03, 220); tone(520, 0.1, "sine", 0.02, 0, 0.05); }
  if (kind === "shake") tone(90, 0.08, "square", 0.03);
}

// TODO(DELUXE-PASS-2): replace these motifs with the Bible's exact period [Hz, ms] anthem tables.
type Motif = [number, number][];
const N = { C4: 262, D4: 294, E4: 330, F4: 349, Fs4: 370, G4: 392, A4: 440, Bb4: 466, B4: 494, C5: 523, D5: 587, E5: 659, G3: 196, A3: 220, Bb3: 233 };
const MOTIFS: Record<string, Motif> = {
  ssb: [[N.G4, 0.12], [N.E4, 0.12], [N.C4, 0.16], [N.E4, 0.12], [N.G4, 0.12], [N.C5, 0.2]],
  ocanada: [[N.C4, 0.12], [N.F4, 0.12], [N.F4, 0.12], [N.F4, 0.16], [N.G4, 0.14]],
  gstk: [[N.G4, 0.14], [N.G4, 0.14], [N.A4, 0.14], [N.Fs4, 0.2]],
  marseillaise: [[N.G4, 0.1], [N.C4, 0.12], [N.C4, 0.12], [N.D4, 0.12], [N.E4, 0.18]],
  soviet: [[N.C4, 0.14], [N.C4, 0.1], [N.G4, 0.16], [N.E4, 0.12], [N.F4, 0.16]],
  internationale: [[N.C4, 0.12], [N.F4, 0.12], [N.F4, 0.12], [N.G4, 0.12], [N.A4, 0.18]],
  volunteers: [[N.G4, 0.1], [N.G4, 0.1], [N.G4, 0.1], [N.E4, 0.12], [N.C5, 0.2]],
  roc: [[N.G4, 0.12], [N.A4, 0.12], [N.C5, 0.14], [N.A4, 0.12], [N.G4, 0.18]],
  kimigayo: [[N.D4, 0.16], [N.E4, 0.14], [N.G4, 0.16], [N.A4, 0.2]],
  deutschland: [[N.G4, 0.12], [N.G4, 0.12], [N.A4, 0.12], [N.A4, 0.12], [N.B4, 0.18]],
  jana: [[N.D4, 0.1], [N.E4, 0.1], [N.Fs4, 0.1], [N.G4, 0.12], [N.A4, 0.18]],
  hatikvah: [[N.D4, 0.14], [N.D4, 0.1], [N.F4, 0.14], [N.A4, 0.22]],
  yankee: [[N.C4, 0.1], [N.C4, 0.1], [N.D4, 0.1], [N.E4, 0.1], [N.C4, 0.16]],
  britannia: [[N.G4, 0.12], [N.A4, 0.12], [N.B4, 0.12], [N.C5, 0.18]],
  maple: [[N.C4, 0.12], [N.E4, 0.12], [N.G4, 0.14], [N.E4, 0.12], [N.C4, 0.16]],
  axisbrass: [[N.G3, 0.12], [N.C4, 0.12], [N.E4, 0.12], [N.G4, 0.18]],
  henri: [[N.G4, 0.12], [N.C5, 0.12], [N.B4, 0.12], [N.C5, 0.18]],
  wilhelmus: [[N.C4, 0.12], [N.F4, 0.12], [N.F4, 0.12], [N.G4, 0.12], [N.A4, 0.16]],
  marcha: [[N.C4, 0.1], [N.E4, 0.1], [N.G4, 0.12], [N.C5, 0.18]],
  giovinezza: [[N.C4, 0.1], [N.E4, 0.1], [N.G4, 0.12], [N.E4, 0.1], [N.C5, 0.16]],
  inno: [[N.E4, 0.1], [N.G4, 0.1], [N.C5, 0.14], [N.B4, 0.1], [N.A4, 0.16]],
  advance: [[N.C4, 0.12], [N.E4, 0.12], [N.G4, 0.12], [N.C5, 0.18]],
  istiklal: [[N.A4, 0.12], [N.G4, 0.12], [N.F4, 0.12], [N.E4, 0.16]],
  cara: [[N.E4, 0.1], [N.G4, 0.1], [N.C5, 0.12], [N.B4, 0.16]],
  grays: [[N.A4, 0.16], [N.E5, 0.18], [N.Bb4, 0.2]],
};

const ERA_MOTIF: Record<string, Record<string, string>> = {
  modern: { usa: "ssb", can: "ocanada", gbr: "gstk", uk: "gstk", fra: "marseillaise", france: "marseillaise", rus: "soviet", ussr: "soviet", prc: "volunteers", china: "volunteers", jpn: "kimigayo", deu: "deutschland", ger: "deutschland", india: "jana", isr: "hatikvah", aus: "advance", ita: "inno", tur: "istiklal", turkey: "istiklal", eu: "marseillaise" },
  openworld: { usa: "ssb", can: "ocanada", gbr: "gstk", uk: "gstk", fra: "marseillaise", rus: "soviet", prc: "volunteers", jpn: "kimigayo", deu: "deutschland", india: "jana", isr: "hatikvah", aus: "advance", ita: "inno", tur: "istiklal", mex: "ssb", bra: "advance" },
  ww2: { usa: "ssb", uk: "gstk", can: "maple", aus: "gstk", ussr: "soviet", ger: "axisbrass", ita: "axisbrass", jpn: "kimigayo", china: "roc", france: "marseillaise", fra: "marseillaise", spain: "cara", turkey: "istiklal" },
  revwar: { patriots: "yankee", crown: "britannia", loyal: "gstk", france: "henri", spain: "marcha", dutch: "wilhelmus", rus: "gstk", chn: "kimigayo", tur: "istiklal" },
  ufo1947: { usa: "ssb", ussr: "soviet", uk: "gstk", can: "gstk", china: "roc", chn: "roc", saucers: "grays" },
};

export function motifKey(id: string, era = "modern") {
  const pack = ERA_MOTIF[era] || ERA_MOTIF.modern;
  return pack[(id || "").toLowerCase()] || "";
}

export function anthem(id: string, era = "modern") {
  if (muted) return;
  const key = motifKey(id, era);
  const notes = MOTIFS[key];
  if (!notes) { sfx("lock"); return; }
  if (key === "grays") {
    tone(440, 0.18, "sine", 0.03, 220);
    tone(660, 0.2, "sine", 0.025, -180, 0.16);
    tone(520, 0.22, "triangle", 0.02, 90, 0.34);
    return;
  }
  const wave: OscillatorType = era === "revwar" ? "sine" : era === "ww2" ? "square" : "triangle";
  let t = 0;
  for (const [freq, dur] of notes) {
    tone(freq, dur, wave, era === "ww2" ? 0.028 : 0.034, 0, t);
    t += dur * 0.92;
  }
}

export function ufoChirp() {
  if (muted) return;
  tone(420, 0.16, "sine", 0.03, 260);
  tone(680, 0.18, "sine", 0.028, -220, 0.12);
  tone(510, 0.22, "triangle", 0.022, 140, 0.26);
}

export function titleSting() {
  if (muted) return;
  tone(98, 0.42, "sine", 0.03);
  tone(196, 0.28, "triangle", 0.022, 0, 0.08);
  tone(294, 0.22, "sine", 0.018, 0, 0.18);
  tone(392, 0.34, "triangle", 0.02, 0, 0.32);
}

export function sfxForMove(type: string, pressure: boolean) {
  if (["grain", "aid", "invest", "gold", "tariff", "meds", "humaid"].includes(type)) return sfx("coin");
  if (["intel", "sof", "satrecon", "space"].includes(type)) return sfx("ping");
  if (pressure || ["strike", "air", "navy", "blockade", "amphibious", "drones", "artillery", "missile"].includes(type)) {
    sfx("launch");
    return;
  }
  sfx("confirm");
}
