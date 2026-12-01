// GILTWAKE — audio.mjs
// One job: noise made in code, no audio files. A cannon's thump, a
// splash, coin on wood, the ship's bell — small WebAudio syntheses,
// silent where no audio device or gesture allows them.

let ctx = null;
let muted = false;
function ac() {
  if (muted) return null;
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noiseBurst(dur, freq, gain, type = 'lowpass') {
  const c = ac(); if (!c) return;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const filter = c.createBiquadFilter(); filter.type = type; filter.frequency.value = freq;
  const g = c.createGain(); g.gain.value = gain;
  src.connect(filter); filter.connect(g); g.connect(c.destination);
  src.start();
}

function tone(freq, dur, gain, type = 'sine', slide = 0) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), c.currentTime + dur);
  g.gain.setValueAtTime(gain, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  o.connect(g); g.connect(c.destination);
  o.start(); o.stop(c.currentTime + dur);
}

// A shot striking home: a filtered noise burst that sweeps down from
// a crack to a rumble, over a sine thump that drops through the floor.
// Volume falls with the distance to the camera, so a hit on the far
// side of the fight is a thud and one alongside is a chest-punch.
function explosionSound(dist) {
  const c = ac(); if (!c) return;
  try {
    const vol = Math.min(0.95, Math.max(0.1, 1.15 - dist / 850));
    const t0 = c.currentTime;
    const len = Math.floor(c.sampleRate * 0.55);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const filter = c.createBiquadFilter(); filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, t0);
    filter.frequency.exponentialRampToValueAtTime(120, t0 + 0.5);
    const g = c.createGain();
    g.gain.setValueAtTime(0.9 * vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.55);
    src.connect(filter); filter.connect(g); g.connect(c.destination);
    src.start(t0);
    const o = c.createOscillator(), og = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(110, t0);
    o.frequency.exponentialRampToValueAtTime(38, t0 + 0.45);
    og.gain.setValueAtTime(0.85 * vol, t0);
    og.gain.exponentialRampToValueAtTime(0.001, t0 + 0.5);
    o.connect(og); og.connect(c.destination);
    o.start(t0); o.stop(t0 + 0.5);
  } catch { /* audio is garnish: never let it break the frame */ }
}

export const sfx = {
  // Called on the first pointer or key gesture so the context is born
  // inside a user activation and the browser lets it make noise.
  unlock() { ac(); },
  toggleMute() { muted = !muted; return muted; },
  explosion(dist = 0) { explosionSound(dist); },
  boom() { noiseBurst(0.5, 220, 0.5); tone(64, 0.4, 0.4, 'sine', -30); },
  splash() { noiseBurst(0.3, 900, 0.16, 'bandpass'); },
  hit() { noiseBurst(0.18, 500, 0.3); },
  coin() { tone(1320, 0.09, 0.12, 'square'); setTimeout(() => tone(1760, 0.12, 0.1, 'square'), 60); },
  bell() { tone(880, 0.7, 0.14, 'sine'); tone(1318, 0.5, 0.06, 'sine'); },
  board() { noiseBurst(0.25, 1400, 0.2, 'highpass'); tone(196, 0.3, 0.2, 'sawtooth', -60); },
  dig() { noiseBurst(0.2, 700, 0.2); setTimeout(() => sfx.coin(), 150); },
};
