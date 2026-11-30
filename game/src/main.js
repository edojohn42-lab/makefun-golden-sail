// GOLDEN SAIL — main.js
// One job: be the ship's boatswain — wire the canvas, the keyboard and
// the mouse to the run, keep the bell of the animation frame ringing,
// and let the staged scenes pose for their portraits when ?shot= asks.

import { createGame, update, newRun } from './game.js';
import { render, VIEW_W, VIEW_H } from './render.js';
import { stageShot } from './shots.js';
import { playSfx } from './audio.js';
import { PERKS } from './config.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const status = document.getElementById('status');

const game = createGame(1667);
try {
  const saved = Number(localStorage.getItem('golden-sail-best'));
  if (saved > 0) game.best = saved;
} catch { /* a fresh chart every time is fine too */ }

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
if (shotName) stageShot(game, shotName);

function fit() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', fit);
fit();

const held = new Set();
const edges = {};
const EDGE_KEYS = {
  KeyQ: 'fireL', KeyE: 'fireR', KeyG: 'jettison',
  KeyC: 'buyCannon', KeyB: 'bribe', KeyR: 'restart',
};
window.addEventListener('keydown', (ev) => {
  if (ev.repeat) return;
  held.add(ev.code);
  if (EDGE_KEYS[ev.code]) edges[EDGE_KEYS[ev.code]] = true;
  if (game.mode === 'dock') {
    const idx = ['Digit1', 'Digit2', 'Digit3'].indexOf(ev.code);
    if (idx >= 0) edges.perk = PERKS[idx].id;
  }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(ev.code)) {
    ev.preventDefault();
  }
});
window.addEventListener('keyup', (ev) => held.delete(ev.code));

// The mouse works the same furniture the eye can see: render registers
// hit boxes each frame, and a click spends the one it lands in.
let sliderDrag = false;
function toLogical(ev) {
  const rect = canvas.getBoundingClientRect();
  return [
    (ev.clientX - rect.left) * (VIEW_W / rect.width),
    (ev.clientY - rect.top) * (VIEW_H / rect.height),
  ];
}
function sailFromY(ly) {
  game.ship.sail = Math.max(0, Math.min(1, 1 - (ly - 772) / 62));
}
canvas.addEventListener('pointerdown', (ev) => {
  const [lx, ly] = toLogical(ev);
  for (const b of game.ui.boxes) {
    if (lx < b.x || lx > b.x + b.w || ly < b.y || ly > b.y + b.h) continue;
    const a = b.action;
    if (a.crewMove) edges.crewMove = a.crewMove;
    else if (a.decision === 'jettison') edges.jettison = true;
    else if (a.decision === 'cannon') edges.buyCannon = true;
    else if (a.decision === 'bribe') edges.bribe = true;
    else if (a.perk) edges.perk = a.perk;
    else if (a.restart) edges.restart = true;
    else if (a.slider) { sliderDrag = true; sailFromY(ly); }
    break;
  }
});
window.addEventListener('pointermove', (ev) => {
  if (!sliderDrag) return;
  const [, ly] = toLogical(ev);
  sailFromY(ly);
});
window.addEventListener('pointerup', () => { sliderDrag = false; });

let last = performance.now();
let announced = '';
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const input = {
    port: held.has('KeyA') || held.has('ArrowLeft'),
    starboard: held.has('KeyD') || held.has('ArrowRight'),
    sailUp: held.has('KeyW') || held.has('ArrowUp'),
    sailDown: held.has('KeyS') || held.has('ArrowDown'),
    fireL: !!edges.fireL, fireR: !!edges.fireR,
    jettison: !!edges.jettison, buyCannon: !!edges.buyCannon,
    bribe: !!edges.bribe, restart: !!edges.restart,
    perk: edges.perk || null, crewMove: edges.crewMove || null,
  };
  for (const k of Object.keys(edges)) delete edges[k];
  update(game, input, dt);
  while (game.sfx.length) playSfx(game.sfx.shift());
  if (game.mode === 'done' && game.newBest) {
    try { localStorage.setItem('golden-sail-best', String(game.best)); } catch { /* sail on */ }
  }
  const scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#1f5f6b';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.translate((canvas.width - VIEW_W * scale) / 2, (canvas.height - VIEW_H * scale) / 2);
  g.scale(scale, scale);
  render(g, game);
  const line = game.mode === 'done'
    ? `The run is over. Score ${game.score}.`
    : `Leg ${game.leg + 1} of 3. Gold ${game.ship.gold}. The storm arrives in ${Math.max(0, Math.ceil(game.stormLeft))} seconds.`;
  if (line !== announced) { announced = line; status.textContent = line; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A fresh run for anyone driving the page from the console or a test.
window.__goldensail = { game, newRun: () => newRun(game) };
