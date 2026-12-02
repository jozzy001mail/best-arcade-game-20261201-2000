// Synthesised WebAudio sound effects — no audio files. Everything is guarded:
// no AudioContext exists until the player's first gesture, and every call is
// a no-op while muted or before that first gesture.
let ctx = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;

const BASSLINE = [55, 0, 55, 65.41, 55, 0, 49, 58.27]; // A1 A1 C2 A1 A1 G1 A#1

export function initAudio() {
  if (ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    startMusic();
  } catch {
    ctx = null;
  }
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (ctx) ctx.resume().catch(() => {});
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  try {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch {
    // Audio is decoration: never let it break the game.
  }
}

function noise(dur, vol, lowpass) {
  if (!ctx || muted) return;
  try {
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
  } catch {
    // Audio is decoration: never let it break the game.
  }
}

export function sfxShoot() {
  tone(880, 0.08, 'square', 0.05, 220);
}

export function sfxExplosion(big) {
  noise(big ? 0.5 : 0.25, big ? 0.35 : 0.2, big ? 900 : 1400);
  tone(big ? 120 : 160, 0.3, 'sawtooth', 0.12, 40);
}

export function sfxPickup(combo) {
  // Pickup blip climbs in pitch as the combo grows — the combo you can hear.
  const step = Math.min(combo, 24);
  tone(520 * Math.pow(1.0594631, step), 0.12, 'sine', 0.12);
}

export function sfxPowerup() {
  [523, 659, 784, 1047].forEach((f, i) => {
    setTimeout(() => tone(f, 0.14, 'triangle', 0.12), i * 70);
  });
}

export function sfxHit() {
  noise(0.35, 0.3, 700);
  tone(220, 0.35, 'sawtooth', 0.16, 50);
}

export function sfxWaveClear() {
  [392, 523, 659].forEach((f, i) => {
    setTimeout(() => tone(f, 0.18, 'triangle', 0.1), i * 90);
  });
}

export function sfxBoss() {
  tone(98, 0.6, 'sawtooth', 0.14, 49);
  tone(147, 0.6, 'sawtooth', 0.1, 73);
}

export function sfxGameOver() {
  [392, 330, 262, 196].forEach((f, i) => {
    setTimeout(() => tone(f, 0.3, 'triangle', 0.12), i * 160);
  });
}

export function sfxClick() {
  tone(660, 0.06, 'sine', 0.08);
}

export function sfxStart() {
  [262, 392, 523].forEach((f, i) => {
    setTimeout(() => tone(f, 0.16, 'triangle', 0.11), i * 80);
  });
}

function startMusic() {
  if (musicTimer || !ctx) return;
  musicTimer = setInterval(() => {
    if (muted || !ctx || ctx.state !== 'running') return;
    const note = BASSLINE[musicStep % BASSLINE.length];
    musicStep++;
    if (note) tone(note, 0.22, 'triangle', 0.05);
  }, 240);
}
