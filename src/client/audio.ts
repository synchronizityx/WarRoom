let audioCtx: AudioContext | null = null;
let muted = false;
try { muted = localStorage.getItem("warroom-mute") === "1"; } catch { muted = false; }
let lastHover = 0;
let master: GainNode | null = null;
let sfxBus: GainNode | null = null;
let musicBus: GainNode | null = null;
let ambientOn = false;
let ambientTimer: number | null = null;
let delayNode: DelayNode | null = null;
export type ScoreTrack = "auto" | 1 | 2 | 3 | 4 | 5;
let scorePick: ScoreTrack = "auto";
let scoreEra = "modern";
let scoreHeat = 18;
let scoreShark = false;
let pageVisible = true;
let audioActive = false;

export function isMuted() {
  return muted;
}

export function setMuted(next: boolean) {
  muted = next;
  try { localStorage.setItem("warroom-mute", next ? "1" : "0"); } catch { /* node tests */ }
  if (muted) stopAmbient();
  else if (audioCtx && pageVisible) startAmbient();
}

function AudioCtor(): typeof AudioContext | null {
  const w = globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext };
  return w.AudioContext || w.webkitAudioContext || null;
}

function ensureGraph() {
  if (!audioCtx) return;
  if (master) return;
  master = audioCtx.createGain();
  master.gain.value = 0.72;
  master.connect(audioCtx.destination);
  sfxBus = audioCtx.createGain();
  sfxBus.gain.value = 1;
  sfxBus.connect(master);
  musicBus = audioCtx.createGain();
  musicBus.gain.value = 0.11;
  musicBus.connect(master);
  delayNode = audioCtx.createDelay(1.2);
  delayNode.delayTime.value = 0.27;
  const feedback = audioCtx.createGain();
  feedback.gain.value = 0.28;
  const wet = audioCtx.createGain();
  wet.gain.value = 0.22;
  const lp = audioCtx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 1400;
  delayNode.connect(feedback);
  feedback.connect(delayNode);
  delayNode.connect(lp);
  lp.connect(wet);
  wet.connect(musicBus);
}

export function unlockAudio() {
  try {
    const Ctor = AudioCtor();
    if (!Ctor) return;
    audioCtx ??= new Ctor();
    ensureGraph();
    if (audioCtx.state === "suspended") void audioCtx.resume();
    const buf = audioCtx.createBuffer(1, 1, 22050);
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    src.connect(audioCtx.destination);
    src.start(0);
    if (!muted) startAmbient();
    audioActive = true;
  } catch { /* silent */ }
}

export function pauseForBackground() {
  pageVisible = false;
  stopAmbient();
  try { if (audioCtx && audioCtx.state === "running") void audioCtx.suspend(); } catch { /* silent */ }
}

export function resumeFromBackground() {
  pageVisible = true;
  if (muted || !audioActive) return;
  try {
    if (audioCtx && audioCtx.state === "suspended") void audioCtx.resume();
    startAmbient();
  } catch { /* silent */ }
}

export function setPageVisible(visible: boolean) {
  if (visible) resumeFromBackground();
  else pauseForBackground();
}

export function ambientTimerActive() {
  return ambientTimer != null;
}

export function audioContextState() {
  return audioCtx?.state || "none";
}

function dest() {
  ensureGraph();
  return sfxBus || audioCtx?.destination || null;
}

function tone(freq: number, dur: number, type: OscillatorType = "square", gain = 0.04, slide = 0, delay = 0, bus?: AudioNode | null) {
  if (muted) return;
  try {
    unlockAudio();
    if (!audioCtx) return;
    const out = bus || dest();
    if (!out) return;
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
    amp.connect(out);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch { /* silent */ }
}

function noise(dur: number, gain = 0.03, delay = 0, freq = 900) {
  if (muted) return;
  try {
    unlockAudio();
    if (!audioCtx) return;
    const out = dest();
    if (!out) return;
    const t0 = audioCtx.currentTime + delay;
    const buffer = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * dur), audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = audioCtx.createBufferSource();
    const amp = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();
    src.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(freq, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.2), t0 + dur);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(out);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  } catch { /* silent */ }
}

export type Sfx =
  | "tap" | "hover" | "lock" | "dark" | "light" | "confirm" | "news" | "boom" | "launch"
  | "coin" | "ping" | "end" | "undo" | "card" | "shake" | "win" | "pip" | "crisis" | "yourturn" | "diplo" | "stealth" | "alert";

export function sfx(kind: Sfx) {
  if (kind === "hover") {
    const now = performance.now();
    if (now - lastHover < 70) return;
    lastHover = now;
    tone(760, 0.028, "triangle", 0.012);
    return;
  }
  if (kind === "tap") { tone(540, 0.04, "square", 0.028); tone(920, 0.03, "triangle", 0.012); }
  if (kind === "lock" || kind === "pip") {
    tone(980, 0.06, "square", 0.032);
    tone(1480, 0.09, "sine", 0.02);
    tone(620, 0.05, "triangle", 0.018, 0, 0.04);
  }
  if (kind === "dark") { tone(78, 0.07, "square", 0.055); tone(150, 0.12, "sawtooth", 0.04, -50, 0.05); }
  if (kind === "light") { tone(420, 0.08, "triangle", 0.04); tone(680, 0.1, "sine", 0.028, 80, 0.05); }
  if (kind === "confirm") { tone(440, 0.07, "square", 0.04, 180); tone(880, 0.08, "triangle", 0.02, 0, 0.04); }
  if (kind === "coin") {
    tone(1860, 0.045, "square", 0.028);
    tone(2480, 0.07, "triangle", 0.022, 0, 0.03);
    tone(1320, 0.09, "sine", 0.018, 400, 0.06);
    tone(3100, 0.05, "sine", 0.012, -200, 0.09);
  }
  if (kind === "alert") {
    tone(880, 0.08, "square", 0.04);
    tone(440, 0.12, "sawtooth", 0.03, -80, 0.07);
    tone(220, 0.16, "triangle", 0.022, 0, 0.14);
  }
  if (kind === "diplo") {
    tone(392, 0.16, "sine", 0.034);
    tone(494, 0.18, "triangle", 0.026, 0, 0.04);
    tone(587, 0.22, "sine", 0.022, 0, 0.08);
  }
  if (kind === "stealth" || kind === "ping") {
    tone(180, 0.22, "sine", 0.03, 40);
    tone(540, 0.18, "sine", 0.02, -220, 0.08);
    tone(90, 0.28, "triangle", 0.018, 0, 0.02);
  }
  if (kind === "news") {
    tone(190, 0.035, "square", 0.028);
    tone(190, 0.035, "square", 0.028, 0, 0.07);
    tone(240, 0.05, "triangle", 0.02, 0, 0.14);
  }
  if (kind === "crisis") {
    tone(220, 0.08, "sawtooth", 0.04);
    tone(185, 0.12, "square", 0.03, -40, 0.08);
    tone(330, 0.16, "triangle", 0.022, 0, 0.16);
  }
  if (kind === "launch") { noise(0.22, 0.04); tone(180, 0.24, "sawtooth", 0.04, 520); }
  if (kind === "boom") {
    noise(0.32, 0.06, 0, 420);
    tone(48, 0.34, "sine", 0.07, -18);
    tone(72, 0.22, "sawtooth", 0.04, -28);
    tone(130, 0.12, "square", 0.025);
  }
  if (kind === "end" || kind === "yourturn") {
    tone(294, 0.12, "triangle", 0.04);
    tone(440, 0.16, "sine", 0.034, 0, 0.1);
    tone(587, 0.2, "triangle", 0.028, 0, 0.2);
  }
  if (kind === "win") { tone(392, 0.12, "triangle", 0.045); tone(494, 0.14, "triangle", 0.035, 0, 0.08); tone(587, 0.24, "sine", 0.04, 0, 0.16); }
  if (kind === "undo") tone(280, 0.07, "triangle", 0.03, -90);
  if (kind === "card") { tone(260, 0.08, "triangle", 0.03, 220); tone(520, 0.1, "sine", 0.02, 0, 0.05); }
  if (kind === "shake") tone(90, 0.08, "square", 0.03);
}

function padChord(freqs: number[], dur: number) {
  if (muted || !audioCtx || !musicBus || !delayNode) return;
  const t0 = audioCtx.currentTime;
  const filter = audioCtx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(680, t0);
  filter.Q.value = 0.7;
  const amp = audioCtx.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(0.045, t0 + 0.8);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  filter.connect(amp);
  amp.connect(musicBus);
  amp.connect(delayNode);
  for (const freq of freqs) {
    const osc = audioCtx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t0);
    const lfo = audioCtx.createOscillator();
    const lfoGain = audioCtx.createGain();
    lfo.frequency.value = 0.07 + freq / 8000;
    lfoGain.gain.value = 1.4;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    osc.connect(filter);
    osc.start(t0);
    lfo.start(t0);
    osc.stop(t0 + dur + 0.05);
    lfo.stop(t0 + dur + 0.05);
  }
}

const AMBIENT_CHORDS = [
  [110, 164.8, 196, 246.9],
  [98, 146.8, 196, 233.1],
  [123.5, 155.6, 185, 246.9],
  [87.3, 130.8, 174.6, 220],
];
let ambientStep = 0;

export function setScorePick(next: ScoreTrack) {
  scorePick = next;
}

export function scorePickNow() {
  return scorePick;
}

export function setScoreContext(era: string, heat = 18, shark = false) {
  scoreEra = era || "modern";
  scoreHeat = heat;
  scoreShark = !!shark;
}

function activeTrack(): 1 | 2 | 3 | 4 | 5 {
  if (scorePick !== "auto") return scorePick;
  if (scoreShark || scoreHeat >= 75) return 5;
  if (scoreEra === "revwar") return 2;
  if (scoreEra === "ww2") return 3;
  if (scoreEra === "ufo1947") return 5;
  if (scoreHeat >= 38) return 4;
  return 1;
}

function playScoreTick(track: 1 | 2 | 3 | 4 | 5) {
  if (track === 1) {
    tone(55, 4.8, "sine", 0.018, 0, 0, musicBus);
    tone(82, 0.18, "triangle", 0.012, 0, 1.6, musicBus);
    tone(110, 0.12, "sine", 0.01, 0, 3.2, musicBus);
    return;
  }
  if (track === 2) {
    tone(392, 0.22, "sine", 0.016, 0, 0, musicBus);
    tone(494, 0.18, "triangle", 0.012, 0, 0.28, musicBus);
    tone(330, 0.2, "sine", 0.012, 0, 0.56, musicBus);
    noise(0.08, 0.012, 0.9, 180);
    return;
  }
  if (track === 3) {
    tone(73, 0.42, "sawtooth", 0.014, 0, 0, musicBus);
    tone(98, 0.38, "square", 0.01, 0, 0.46, musicBus);
    tone(65, 0.5, "triangle", 0.016, 0, 0.92, musicBus);
    return;
  }
  if (track === 4) {
    tone(196, 1.6, "sine", 0.014, 0, 0, musicBus);
    tone(233, 1.4, "triangle", 0.01, 0, 0.2, musicBus);
    tone(147, 1.8, "sine", 0.012, 0, 0.4, musicBus);
    tone(880, 0.04, "square", 0.006, 0, 2.1, musicBus);
    return;
  }
  tone(110, 0.16, "sawtooth", 0.016, 40, 0, musicBus);
  tone(165, 0.16, "sawtooth", 0.014, 40, 0.18, musicBus);
  tone(220, 0.16, "sawtooth", 0.012, 40, 0.36, musicBus);
  tone(55, 1.8, "sine", 0.02, 0, 0.1, musicBus);
  if (scoreEra === "ufo1947") tone(640, 0.7, "sine", 0.01, 180, 0.8, musicBus);
}

export function startAmbient() {
  if (muted || ambientOn || !pageVisible) return;
  try {
    if (!audioCtx) return;
    ensureGraph();
    ambientOn = true;
    const tick = () => {
      if (!ambientOn || muted) return;
      playScoreTick(activeTrack());
      ambientStep += 1;
      ambientTimer = globalThis.setTimeout(tick, 4200) as unknown as number;
    };
    tick();
  } catch { ambientOn = false; }
}

export function stopAmbient() {
  ambientOn = false;
  if (ambientTimer) globalThis.clearTimeout(ambientTimer);
  ambientTimer = null;
}

type VoiceSpec = { base: number; contour: number[]; grit: number; warble: number; syllables: number; vowel: number };

const VOICES: Record<string, VoiceSpec> = {
  usa: { base: 118, contour: [0, 18, -8, 12, -4], grit: 0.55, warble: 2, syllables: 5, vowel: 620 },
  prc: { base: 132, contour: [0, 6, 4, -2, 8], grit: 0.18, warble: 1, syllables: 4, vowel: 740 },
  rus: { base: 96, contour: [0, -6, 4, -10, 2], grit: 0.62, warble: 1.2, syllables: 4, vowel: 540 },
  eu: { base: 188, contour: [0, 10, 6, 12, 4], grit: 0.12, warble: 1.4, syllables: 5, vowel: 820 },
  india: { base: 124, contour: [0, 14, 8, -4, 10], grit: 0.22, warble: 3, syllables: 5, vowel: 700 },
  jpn: { base: 176, contour: [0, 8, -4, 10, 2], grit: 0.1, warble: 1.1, syllables: 4, vowel: 860 },
  isr: { base: 128, contour: [0, -4, 10, 2, -6], grit: 0.28, warble: 1.6, syllables: 4, vowel: 680 },
  gbr: { base: 140, contour: [0, 4, 8, -2, 6], grit: 0.16, warble: 1, syllables: 4, vowel: 760 },
  uk: { base: 140, contour: [0, 4, 8, -2, 6], grit: 0.16, warble: 1, syllables: 4, vowel: 760 },
  fra: { base: 148, contour: [0, 12, 4, 14, 0], grit: 0.14, warble: 2.2, syllables: 5, vowel: 800 },
  deu: { base: 112, contour: [0, -2, 6, -8, 4], grit: 0.34, warble: 0.8, syllables: 4, vowel: 600 },
  ger: { base: 108, contour: [0, -8, 2, -12, 0], grit: 0.48, warble: 0.7, syllables: 4, vowel: 560 },
  ussr: { base: 94, contour: [0, -4, 2, -8, 0], grit: 0.58, warble: 1, syllables: 4, vowel: 520 },
  saucers: { base: 420, contour: [0, 80, -40, 120, -60], grit: 0.05, warble: 14, syllables: 6, vowel: 1400 },
  patriots: { base: 136, contour: [0, 10, -6, 8, 2], grit: 0.3, warble: 1.5, syllables: 4, vowel: 700 },
  crown: { base: 126, contour: [0, 2, 6, -4, 4], grit: 0.2, warble: 1, syllables: 4, vowel: 740 },
};

function voiceFor(id: string): VoiceSpec {
  const key = (id || "").toLowerCase();
  if (VOICES[key]) return VOICES[key];
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 33 + key.charCodeAt(i)) >>> 0;
  return {
    base: 108 + (hash % 70),
    contour: [0, (hash % 16) - 6, ((hash >> 3) % 14) - 4, ((hash >> 5) % 12) - 8, 2],
    grit: 0.12 + (hash % 40) / 100,
    warble: 1 + (hash % 5),
    syllables: 4 + (hash % 2),
    vowel: 580 + (hash % 280),
  };
}

export function voiceBlip(id: string) {
  if (muted) return;
  try {
    unlockAudio();
    if (!audioCtx) return;
    const out = dest();
    if (!out) return;
    const spec = voiceFor(id);
    const t0 = audioCtx.currentTime;
    const n = spec.syllables;
    for (let i = 0; i < n; i++) {
      const start = t0 + i * 0.09;
      const dur = 0.08;
      const freq = spec.base + (spec.contour[i % spec.contour.length] || 0);
      const osc = audioCtx.createOscillator();
      osc.type = spec.grit > 0.4 ? "sawtooth" : spec.warble > 8 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.linearRampToValueAtTime(freq + (spec.contour[(i + 1) % spec.contour.length] || 0) * 0.4, start + dur);
      const vib = audioCtx.createOscillator();
      const vibGain = audioCtx.createGain();
      vib.frequency.value = spec.warble;
      vibGain.gain.value = spec.warble > 8 ? 18 : 3.2;
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);
      const formant = audioCtx.createBiquadFilter();
      formant.type = "bandpass";
      formant.frequency.value = spec.vowel + (i % 2) * 180;
      formant.Q.value = 4.5;
      const amp = audioCtx.createGain();
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.exponentialRampToValueAtTime(0.055, start + 0.012);
      amp.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(formant);
      formant.connect(amp);
      amp.connect(out);
      osc.start(start);
      vib.start(start);
      osc.stop(start + dur + 0.02);
      vib.stop(start + dur + 0.02);
      if (spec.grit > 0.35) noise(0.04, 0.012 * spec.grit, i * 0.09, 280);
    }
  } catch { /* silent */ }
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

export function mailChime() {
  if (muted) return;
  tone(659, 0.16, "triangle", 0.034);
  tone(784, 0.16, "triangle", 0.032, 0, 0.14);
  tone(988, 0.28, "sine", 0.03, 0, 0.28);
  tone(1318, 0.22, "triangle", 0.016, 0, 0.3);
}

export function sfxForMove(type: string, pressure: boolean) {
  if (["grain", "aid", "invest", "gold", "tariff", "meds", "humaid", "raise"].includes(type)) return sfx("coin");
  if (["negotiate", "ceasefire", "cultural"].includes(type)) return sfx("diplo");
  if (["intel", "sof", "satrecon", "space", "cyberwar"].includes(type)) return sfx("stealth");
  if (pressure || ["strike", "air", "navy", "blockade", "amphibious", "drones", "artillery", "missile"].includes(type)) {
    sfx(type === "strike" || type === "air" || type === "missile" ? "boom" : "launch");
    return;
  }
  sfx("confirm");
}
