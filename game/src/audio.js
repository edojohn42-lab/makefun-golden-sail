// GOLDEN SAIL — audio.js
// One job: small sounds from nothing — a cannon's thump, a splash, a
// chime for a clean tack — spun out of oscillators and noise so the
// game ships no audio files at all. Silent wherever audio is refused.

let ctx = null;

function ac() {
  if (ctx) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    ctx = null;
  }
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slide = 0) {
  const a = ac();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, a.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), a.currentTime + dur);
  g.gain.setValueAtTime(gain, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur);
  o.connect(g).connect(a.destination);
  o.start();
  o.stop(a.currentTime + dur);
}

function noise(dur, gain = 0.15, low = 400) {
  const a = ac();
  if (!a) return;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = low;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(a.destination);
  src.start();
}

export function playSfx(name) {
  try {
    if (name === 'fire') { noise(0.28, 0.22, 300); tone(70, 0.25, 'sine', 0.2, -30); }
    else if (name === 'hit') { noise(0.15, 0.18, 700); tone(140, 0.12, 'square', 0.06, -60); }
    else if (name === 'splash') { noise(0.3, 0.1, 900); }
    else if (name === 'sink') { tone(220, 0.7, 'sine', 0.12, -160); noise(0.6, 0.08, 500); }
    else if (name === 'ground') { noise(0.4, 0.25, 220); tone(55, 0.4, 'sine', 0.22, -15); }
    else if (name === 'tack') { tone(660, 0.12, 'triangle', 0.1); setTimeout(() => tone(880, 0.16, 'triangle', 0.1), 70); }
    else if (name === 'perk' || name === 'dock') { tone(520, 0.12, 'triangle', 0.1); setTimeout(() => tone(700, 0.14, 'triangle', 0.1), 80); }
    else if (name === 'wind') { noise(0.5, 0.05, 1200); }
    else if (name === 'win') { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.11), i * 110)); }
    else if (name === 'fail') { tone(300, 0.8, 'sawtooth', 0.07, -220); }
  } catch {
    // A quiet ship is better than a crashed one.
  }
}
