let audioCtx: AudioContext | null = null;
let muted = localStorage.getItem("warroom-mute") === "1";
let lastHover = 0;

export function isMuted() {
  return muted;
}

export function setMuted(next: boolean) {
  muted = next;
  localStorage.setItem("warroom-mute", next ? "1" : "0");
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
  | "coin" | "ping" | "end" | "undo" | "card" | "shake";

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
  if (kind === "end") { tone(70, 0.16, "square", 0.06); tone(110, 0.12, "triangle", 0.035, -20, 0.08); tone(48, 0.22, "sawtooth", 0.04, 0, 0.12); }
  if (kind === "undo") tone(280, 0.07, "triangle", 0.03, -90);
  if (kind === "card") { tone(260, 0.08, "triangle", 0.03, 220); tone(520, 0.1, "sine", 0.02, 0, 0.05); }
  if (kind === "shake") tone(90, 0.08, "square", 0.03);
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
