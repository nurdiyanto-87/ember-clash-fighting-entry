// Ember Clash — all sound is synthesized live with WebAudio: no audio
// files, no network. Short blips for hits and UI, and a quiet two-bar
// bass-and-lead loop that starts on the first user gesture.
let ctx = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;

const NOTE = {
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0,
  A3: 220.0, B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63,
  F4: 349.23, G4: 392.0, A4: 440.0, C5: 523.25, E5: 659.25, G5: 783.99,
};

// A driving dusk-arena loop: bass roots with a sparse pentatonic lead.
const BASS = ['A2', 'F2', 'C3', 'G2', 'A2', 'F2', 'C3', 'E3'];
const BASS_FREQ = { A2: 110, F2: 87.31, C3: 130.81, G2: 98, E3: 164.81 };
const LEAD = ['A4', null, 'C5', null, 'E5', null, 'D4', null,
  'A4', null, 'G4', null, 'E4', 'G4', 'A4', null];

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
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
  return muted;
}

/** One oscillator blip with an exponential decay envelope. */
function blip(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  try {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch {
    // Audio is decoration; never let it break the game.
  }
}

/** One filtered noise burst (hits, blocks, whooshes). */
function noiseBurst(dur, vol, freq) {
  if (!ctx || muted) return;
  try {
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t);
  } catch {
    // Audio is decoration; never let it break the game.
  }
}

/** Play a named game sound. Unknown names are ignored. */
export function sfx(name) {
  if (!ctx || muted) return;
  switch (name) {
    case 'light': noiseBurst(0.07, 0.25, 3200); blip(320, 0.06, 'square', 0.12, 180); break;
    case 'heavy': noiseBurst(0.14, 0.4, 1800); blip(140, 0.16, 'sawtooth', 0.22, 60); break;
    case 'special': blip(220, 0.3, 'sawtooth', 0.18, 880); noiseBurst(0.25, 0.2, 5000); break;
    case 'block': blip(520, 0.08, 'triangle', 0.2, 380); noiseBurst(0.05, 0.15, 5000); break;
    case 'hit': noiseBurst(0.1, 0.35, 2400); blip(200, 0.1, 'square', 0.16, 90); break;
    case 'jump': blip(280, 0.12, 'sine', 0.12, 520); break;
    case 'land': noiseBurst(0.05, 0.12, 900); break;
    case 'ko': blip(90, 0.6, 'sawtooth', 0.3, 40); noiseBurst(0.5, 0.35, 1200); break;
    case 'round': blip(440, 0.12, 'square', 0.14); setTimeout(() => blip(660, 0.18, 'square', 0.14), 120); break;
    case 'win': [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.22, 'triangle', 0.18), i * 130)); break;
    case 'select': blip(660, 0.07, 'triangle', 0.15, 880); break;
    case 'count': blip(440, 0.09, 'square', 0.12); break;
    default: break;
  }
}

/** Start the quiet music loop (one step every 190 ms). */
function startMusic() {
  if (musicTimer || !ctx) return;
  musicTimer = setInterval(() => {
    if (muted || !ctx) return;
    const step = musicStep % 16;
    musicStep += 1;
    const bass = BASS[Math.floor(step / 2) % BASS.length];
    if (step % 2 === 0) blip(BASS_FREQ[bass], 0.32, 'triangle', 0.07);
    const lead = LEAD[step];
    if (lead) blip(NOTE[lead], 0.22, 'square', 0.035);
    if (step % 8 === 4) noiseBurst(0.03, 0.05, 8000);
  }, 190);
}
