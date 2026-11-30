// GOLDEN SAIL — render.js
// One job: draw the whole frame — the Banda Sea in the middle, a wall of
// cream instruments around it, and the weather always on the clock. The
// poster look comes from three habits: ink outlines on everything, gold
// for anything that matters, and type set heavy enough to read across a
// room. While drawing the buttons it also registers their hit boxes, so
// what the mouse can press is exactly what the eye can see.

import {
  PALETTE as C, PERKS, TIERS, WIND_NAMES, WIND_SHORT, COSTS, GOLD_START,
  STORM_START,
} from './config.js';
import { wrapAngle, compassOf, windIndex, inIrons } from './wind.js';
import { ISLANDS, REEFS, POSTS, HOME, WAYPOINTS, islandRadius } from './world.js';
import { loadFactor, knotsOf } from './sailing.js';
import { reloadSeconds } from './crew.js';
import { inArc } from './combat.js';
import { projectHorizon, HORIZON_RANGE } from './horizon.js';
import { tierOf, missionProgress, nearestEnemy, distanceNm } from './game.js';

export const VIEW_W = 1600;
export const VIEW_H = 900;
const SEA = { x: 330, y: 228, w: 890, h: 496 };
const SCALE = 0.6;

const DISPLAY = '"Arial Black", "Segoe UI", "Liberation Sans", sans-serif';
const BODY = '"Arial Narrow", "Liberation Sans Narrow", "Segoe UI", sans-serif';

function F(px, fam = BODY, weight = 700) {
  return `${weight} ${px}px ${fam}`;
}

function txt(g, s, x, y, font, color, align = 'left', baseline = 'alphabetic') {
  g.font = font;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = baseline;
  g.fillText(s, x, y);
}

// Poster type: a soft drop, a hard ink outline, then the colour.
function poster(g, s, x, y, px, fill, align = 'center') {
  g.font = F(px, DISPLAY, 900);
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillStyle = 'rgba(20,18,26,0.45)';
  g.fillText(s, x + px * 0.045, y + px * 0.05);
  g.lineWidth = Math.max(2, px / 8);
  g.strokeStyle = C.ink;
  g.lineJoin = 'round';
  g.strokeText(s, x, y);
  g.fillStyle = fill;
  g.fillText(s, x, y);
}

function panel(g, x, y, w, h, fill = C.cream) {
  g.fillStyle = 'rgba(20,18,26,0.35)';
  g.fillRect(x + 4, y + 5, w, h);
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  g.lineWidth = 3;
  g.strokeStyle = C.ink;
  g.strokeRect(x, y, w, h);
  // The little gold clip that pins every card to the chart table.
  g.fillStyle = C.gold;
  g.fillRect(x + w / 2 - 26, y - 6, 52, 12);
  g.strokeStyle = C.ink;
  g.lineWidth = 2;
  g.strokeRect(x + w / 2 - 26, y - 6, 52, 12);
}

function bar(g, x, y, w, h, frac, color) {
  g.fillStyle = '#d8cba6';
  g.fillRect(x, y, w, h);
  g.fillStyle = color;
  g.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  g.lineWidth = 1.5;
  g.strokeStyle = C.ink;
  g.strokeRect(x, y, w, h);
}

function box(g, game, x, y, w, h, action) {
  game.ui.boxes.push({ x, y, w, h, action });
}

function wrapText(g, s, x, y, maxW, font, color, lineH) {
  g.font = font;
  const words = s.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > maxW && line) {
      txt(g, line, x, yy, font, color);
      line = w;
      yy += lineH;
    } else line = test;
  }
  if (line) txt(g, line, x, yy, font, color);
  return yy;
}

function fmtClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function fmtTime(sec) {
  const s = Math.floor(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// --- the sea -----------------------------------------------------------

function camera(game) {
  const hw = SEA.w / 2 / SCALE, hh = SEA.h / 2 / SCALE;
  return {
    x: Math.max(hw, Math.min(3300 - hw, game.ship.x)),
    y: Math.max(hh, Math.min(1950 - hh, game.ship.y)),
  };
}

function w2s(cam, x, y) {
  return [
    SEA.x + SEA.w / 2 + (x - cam.x) * SCALE,
    SEA.y + SEA.h / 2 + (y - cam.y) * SCALE,
  ];
}

function hash2(ix, iy) {
  let h = (ix * 374761393 + iy * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function drawSea(g, game, cam) {
  const grad = g.createLinearGradient(0, SEA.y, 0, SEA.y + SEA.h);
  grad.addColorStop(0, '#35919b');
  grad.addColorStop(1, C.seaDeep);
  g.fillStyle = grad;
  g.fillRect(SEA.x, SEA.y, SEA.w, SEA.h);
  g.save();
  g.beginPath();
  g.rect(SEA.x, SEA.y, SEA.w, SEA.h);
  g.clip();

  // Wave marks on a world grid, jittered by a hash so they never move.
  const x0 = cam.x - SEA.w / 2 / SCALE, x1 = cam.x + SEA.w / 2 / SCALE;
  const y0 = cam.y - SEA.h / 2 / SCALE, y1 = cam.y + SEA.h / 2 / SCALE;
  g.strokeStyle = 'rgba(246,236,210,0.35)';
  g.lineWidth = 2;
  for (let ix = Math.floor(x0 / 115); ix <= Math.ceil(x1 / 115); ix++) {
    for (let iy = Math.floor(y0 / 115); iy <= Math.ceil(y1 / 115); iy++) {
      if (hash2(ix, iy) < 0.45) continue;
      const wx = ix * 115 + hash2(iy, ix) * 50;
      const wy = iy * 115 + hash2(ix * 3, iy * 7) * 50;
      const [sx, sy] = w2s(cam, wx, wy);
      g.beginPath();
      g.arc(sx - 8, sy, 8, Math.PI * 1.15, Math.PI * 1.85);
      g.stroke();
    }
  }

  // The dashed route the whole run is judged against.
  const route = [{ x: 430, y: 1560 }, POSTS[0], POSTS[1], HOME];
  g.strokeStyle = 'rgba(246,236,210,0.75)';
  g.lineWidth = 3;
  g.setLineDash([14, 12]);
  g.beginPath();
  route.forEach((p, i) => {
    const [sx, sy] = w2s(cam, p.x, p.y);
    if (i === 0) g.moveTo(sx, sy); else g.lineTo(sx, sy);
  });
  g.stroke();
  g.setLineDash([]);

  for (const reef of REEFS) drawReef(g, cam, reef);
  for (const isle of ISLANDS) drawIsland(g, cam, isle);
  for (const post of POSTS) drawPost(g, cam, post);
  drawHome(g, cam);

  drawArcs(g, game, cam);
  for (const e of game.enemies) drawEnemy(g, cam, e);
  for (const s of game.splashes) drawSplash(g, cam, s);
  for (const b of game.balls) {
    const [sx, sy] = w2s(cam, b.x, b.y);
    g.fillStyle = C.ink;
    g.beginPath(); g.arc(sx, sy, 3.4, 0, 7); g.fill();
  }
  drawShip(g, game, cam);
  for (const p of game.popups) {
    const [sx, sy] = w2s(cam, p.x, p.y);
    g.globalAlpha = Math.min(1, p.life / 0.7);
    poster(g, p.text, sx, sy, 25, p.color);
    g.globalAlpha = 1;
  }
  drawEdgeArrows(g, game, cam);
  g.restore();

  // Frame and chart coordinates.
  g.lineWidth = 3;
  g.strokeStyle = C.ink;
  g.strokeRect(SEA.x, SEA.y, SEA.w, SEA.h);
  txt(g, '4.60°S', SEA.x + 10, SEA.y + 24, F(15), 'rgba(246,236,210,0.8)');
  txt(g, '129.95°E', SEA.x + SEA.w - 10, SEA.y + SEA.h - 10, F(15), 'rgba(246,236,210,0.8)', 'right');
}

function drawIsland(g, cam, isle) {
  const pts = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = islandRadius(isle, a);
    pts.push(w2s(cam, isle.x + Math.cos(a) * r, isle.y + Math.sin(a) * r));
  }
  const trace = (scalePts) => {
    g.beginPath();
    scalePts.forEach(([sx, sy], i) => (i === 0 ? g.moveTo(sx, sy) : g.lineTo(sx, sy)));
    g.closePath();
  };
  trace(pts);
  g.fillStyle = C.sand;
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = C.ink;
  g.stroke();
  const inner = pts.map(([sx, sy]) => {
    const [cx, cy] = w2s(cam, isle.x, isle.y);
    return [cx + (sx - cx) * 0.7, cy + (sy - cy) * 0.7];
  });
  trace(inner);
  g.fillStyle = C.green;
  g.fill();
  const core = pts.map(([sx, sy]) => {
    const [cx, cy] = w2s(cam, isle.x, isle.y);
    return [cx + (sx - cx) * 0.42, cy + (sy - cy) * 0.42];
  });
  trace(core);
  g.fillStyle = C.greenDeep;
  g.fill();
  // Palm ticks on the green.
  const [cx, cy] = w2s(cam, isle.x, isle.y);
  g.strokeStyle = C.ink;
  g.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const px = cx + (hash2(isle.seed, i) - 0.5) * isle.r * SCALE;
    const py = cy + (hash2(i, isle.seed) - 0.5) * isle.r * SCALE;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + i;
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px + Math.cos(a) * 7, py + Math.sin(a) * 7 - 2);
      g.stroke();
    }
  }
  poster(g, isle.name, cx, cy + isle.r * SCALE + 26, 21, C.cream);
}

function drawReef(g, cam, reef) {
  const [sx, sy] = w2s(cam, reef.x, reef.y);
  g.strokeStyle = 'rgba(246,236,210,0.6)';
  g.lineWidth = 2;
  g.setLineDash([5, 6]);
  g.beginPath(); g.arc(sx, sy, reef.r * SCALE, 0, 7); g.stroke();
  g.setLineDash([]);
  g.fillStyle = '#8a6f4d';
  g.strokeStyle = C.ink;
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + reef.x;
    const rx = sx + Math.cos(a) * reef.r * SCALE * 0.45;
    const ry = sy + Math.sin(a) * reef.r * SCALE * 0.45;
    g.beginPath();
    g.moveTo(rx - 8, ry + 5);
    g.lineTo(rx, ry - 9);
    g.lineTo(rx + 8, ry + 5);
    g.closePath();
    g.fill(); g.stroke();
  }
}

function drawPost(g, cam, post) {
  const [sx, sy] = w2s(cam, post.x, post.y);
  g.strokeStyle = 'rgba(246,236,210,0.55)';
  g.lineWidth = 2;
  g.setLineDash([6, 7]);
  g.beginPath(); g.arc(sx, sy, post.r * SCALE, 0, 7); g.stroke();
  g.setLineDash([]);
  g.fillStyle = '#58a05a';
  g.beginPath(); g.arc(sx, sy, 13, 0, 7); g.fill();
  g.lineWidth = 2.5; g.strokeStyle = C.ink; g.stroke();
  g.fillStyle = C.ink;
  g.fillRect(sx - 1.5, sy - 26, 3, 16);
  g.fillStyle = C.gold;
  g.beginPath();
  g.moveTo(sx + 1, sy - 26); g.lineTo(sx + 15, sy - 21); g.lineTo(sx + 1, sy - 16);
  g.closePath(); g.fill();
  poster(g, 'TRADE POST', sx, sy + 34, 20, C.cream);
}

function drawHome(g, cam) {
  const [sx, sy] = w2s(cam, HOME.x, HOME.y);
  g.strokeStyle = C.gold;
  g.lineWidth = 3;
  g.setLineDash([8, 7]);
  g.beginPath(); g.arc(sx, sy, HOME.r * SCALE, 0, 7); g.stroke();
  g.setLineDash([]);
  g.fillStyle = C.ink;
  g.fillRect(sx - 2, sy - 34, 4, 30);
  g.fillStyle = C.red;
  g.beginPath();
  g.moveTo(sx + 2, sy - 34); g.lineTo(sx + 24, sy - 27); g.lineTo(sx + 2, sy - 20);
  g.closePath(); g.fill();
  g.lineWidth = 2; g.strokeStyle = C.ink; g.stroke();
  poster(g, 'BANDA NEIRA', sx, sy + 40, 23, C.gold);
}

function drawArcs(g, game, cam) {
  const ship = game.ship;
  const [sx, sy] = w2s(cam, ship.x, ship.y);
  for (const side of ['L', 'R']) {
    const reload = side === 'L' ? ship.reloadL : ship.reloadR;
    const centre = ship.heading + (side === 'L' ? -Math.PI / 2 : Math.PI / 2);
    const R = 275 * SCALE;
    g.beginPath();
    g.moveTo(sx, sy);
    g.arc(sx, sy, R, centre - 0.70, centre + 0.70);
    g.closePath();
    g.fillStyle = reload <= 0 ? C.arcFill : 'rgba(190,220,160,0.13)';
    g.fill();
    g.strokeStyle = C.arcEdge;
    g.lineWidth = 2;
    g.setLineDash([8, 7]);
    g.stroke();
    g.setLineDash([]);
    const lx = sx + Math.cos(centre) * R * 0.66;
    const ly = sy + Math.sin(centre) * R * 0.66;
    const label = side === 'L' ? 'PORT ARC' : 'STARBOARD ARC';
    poster(g, `${label} · ${reload <= 0 ? 'READY' : 'LOADING'}`, lx, ly, 16, C.cream);
  }
}

function drawShipShape(g, len, hull, sailA, sailB, heelDeg) {
  g.rotate((heelDeg * Math.PI) / 180 * 0.35);
  g.fillStyle = hull;
  g.strokeStyle = C.ink;
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(len * 0.5, 0);
  g.quadraticCurveTo(len * 0.28, -len * 0.16, -len * 0.42, -len * 0.13);
  g.lineTo(-len * 0.5, 0);
  g.lineTo(-len * 0.42, len * 0.13);
  g.quadraticCurveTo(len * 0.28, len * 0.16, len * 0.5, 0);
  g.fill(); g.stroke();
  g.fillStyle = '#a4713a';
  g.fillRect(-len * 0.3, -2, len * 0.55, 4);
  // Masts and canvas.
  g.strokeStyle = C.ink;
  g.lineWidth = 2;
  for (const mx of [len * 0.12, -len * 0.18]) {
    g.beginPath(); g.moveTo(mx, -3); g.lineTo(mx, 3); g.stroke();
  }
  g.fillStyle = C.cream;
  g.strokeStyle = C.ink;
  g.lineWidth = 1.8;
  const s1 = sailA, s2 = sailB;
  g.beginPath();
  g.moveTo(len * 0.12, -4);
  g.lineTo(len * 0.12 - 16 * s1, -4 - 15 * s1);
  g.lineTo(len * 0.12 + 13 * s1, -4 - 13 * s1);
  g.closePath(); g.fill(); g.stroke();
  g.beginPath();
  g.moveTo(-len * 0.18, 4);
  g.lineTo(-len * 0.18 - 13 * s2, 4 + 12 * s2);
  g.lineTo(-len * 0.18 + 15 * s2, 4 + 14 * s2);
  g.closePath(); g.fill(); g.stroke();
}

function drawShip(g, game, cam) {
  const ship = game.ship;
  const [sx, sy] = w2s(cam, ship.x, ship.y);
  // Wake: a breathing trail of foam while she has way on.
  if (ship.speed > 12) {
    for (let i = 1; i <= 4; i++) {
      const bx = sx - Math.cos(ship.heading) * i * 15;
      const by = sy - Math.sin(ship.heading) * i * 15;
      g.fillStyle = `rgba(246,236,210,${0.30 - i * 0.06})`;
      g.beginPath();
      g.ellipse(bx, by, 5 + i * 3.4, 3 + i * 1.8, ship.heading, 0, 7);
      g.fill();
    }
  }
  g.save();
  g.translate(sx, sy);
  g.rotate(ship.heading);
  drawShipShape(g, 62, '#7a4a26', 0.35 + ship.sail * 0.65, 0.3 + ship.sail * 0.6, ship.heel);
  g.restore();
}

function drawEnemy(g, cam, e) {
  const [sx, sy] = w2s(cam, e.x, e.y);
  g.save();
  g.translate(sx, sy);
  if (e.state === 'sunk') {
    g.globalAlpha = Math.max(0, 1 - e.sinkT / 3.2);
    g.rotate(e.heading + e.sinkT * 0.35);
    g.translate(0, e.sinkT * 7);
  } else {
    g.rotate(e.heading);
  }
  drawShipShape(g, e.kind === 'voc' ? 58 : 42, e.kind === 'voc' ? '#3d4457' : '#8a3b2a', 0.9, 0.85, 0);
  g.restore();
  if (e.state !== 'sunk') {
    poster(g, e.name, sx, sy - 40, 17, C.cream);
    g.fillStyle = C.ink;
    g.fillRect(sx - 24, sy - 34, 48, 7);
    g.fillStyle = e.hp / e.hpMax > 0.45 ? '#58a05a' : C.red;
    g.fillRect(sx - 23, sy - 33, 46 * Math.max(0, e.hp / e.hpMax), 5);
  }
}

function drawSplash(g, cam, s) {
  const [sx, sy] = w2s(cam, s.x, s.y);
  const k = s.t / 0.8;
  g.strokeStyle = `rgba(246,236,210,${0.85 * (1 - k)})`;
  g.lineWidth = 2.5;
  g.beginPath();
  g.ellipse(sx, sy, 4 + k * 17, (4 + k * 17) * 0.55, 0, 0, 7);
  g.stroke();
  g.fillStyle = `rgba(246,236,210,${0.9 * (1 - k)})`;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.arc(sx + (hash2(i, s.x | 0) - 0.5) * 16, sy - k * 13 - hash2(s.y | 0, i) * 6, 2, 0, 7);
    g.fill();
  }
}

function drawEdgeArrows(g, game, cam) {
  for (const e of game.enemies) {
    if (e.state === 'sunk' || e.state === 'gone') continue;
    const [sx, sy] = w2s(cam, e.x, e.y);
    if (sx > SEA.x && sx < SEA.x + SEA.w && sy > SEA.y && sy < SEA.y + SEA.h) continue;
    const cx = SEA.x + SEA.w / 2, cy = SEA.y + SEA.h / 2;
    const ang = Math.atan2(sy - cy, sx - cx);
    const ex = Math.max(SEA.x + 22, Math.min(SEA.x + SEA.w - 22, cx + Math.cos(ang) * 900));
    const ey = Math.max(SEA.y + 22, Math.min(SEA.y + SEA.h - 22, cy + Math.sin(ang) * 900));
    g.save();
    g.translate(ex, ey);
    g.rotate(ang);
    g.fillStyle = C.gold;
    g.strokeStyle = C.ink;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(13, 0); g.lineTo(-9, -9); g.lineTo(-9, 9);
    g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
}

// --- the horizon strip ---------------------------------------------------

function drawHorizon(g, game) {
  const X = 330, Y = 112, W = 890, H = 106;
  g.save();
  g.beginPath(); g.rect(X, Y, W, H); g.clip();
  const grad = g.createLinearGradient(0, Y, 0, Y + H);
  grad.addColorStop(0, '#38304e');
  grad.addColorStop(0.42, '#b95f78');
  grad.addColorStop(0.62, '#f2a93b');
  grad.addColorStop(0.74, '#2e7f86');
  grad.addColorStop(1, '#256b74');
  g.fillStyle = grad;
  g.fillRect(X, Y, W, H);
  const ship = game.ship;
  const heading = ship.heading;
  const compass = compassOf(heading);
  // The bow's true horizon: every island, post, home and enemy sail
  // inside the ±75° wedge, projected from the chart (horizon.js) and
  // drawn far-to-near. Distant objects stand on the horizon line;
  // near ones ride lower, on the foreground water.
  const horizonY = Y + 62;
  const nearBase = Y + H - 18;
  // Open-sea weather: a haze smudge along the horizon line — air,
  // not land. When nothing is ahead, this is all the strip shows.
  g.fillStyle = 'rgba(246,236,210,0.10)';
  g.fillRect(X, horizonY - 3, W, 5);
  stripLabels = [];
  for (const it of projectHorizon(ship, game.enemies)) {
    const sx = X + it.xFrac * W;
    const t = Math.min(1, it.dist / HORIZON_RANGE);
    const baseY = horizonY + Math.pow(1 - t, 1.4) * (nearBase - horizonY);
    g.globalAlpha = it.alpha;
    if (it.kind === 'island' || it.kind === 'home') drawHorizonLand(g, it, sx, baseY, W, H);
    else if (it.kind === 'post') drawHorizonPost(g, it, sx, baseY, W);
    else drawHorizonShip(g, it, sx, baseY, W);
    g.globalAlpha = 1;
  }
  // Bearing ticks along the top — the same ±75° scale the projection
  // plots on, so a silhouette reads against its own bearing.
  g.fillStyle = 'rgba(246,236,210,0.75)';
  for (let d = -75; d <= 75; d += 15) {
    const bx = X + (0.5 + d / 150) * W;
    g.fillRect(bx, Y + 4, 2, d % 45 === 0 ? 10 : 6);
    if (d % 45 === 0) {
      txt(g, `${Math.round((compass + d + 360) % 360)}`, bx, Y + 26, F(11), 'rgba(246,236,210,0.8)', 'center');
    }
  }
  flushStripLabels(g);
  txt(g, 'HORIZON · THE BOW', X + 10, Y + H - 6, F(12.5), C.gold);
  g.restore();
  g.lineWidth = 3; g.strokeStyle = C.ink;
  g.strokeRect(X, Y, W, H);
  // The bearing badge rides the top middle, clear of the storm panel.
  g.fillStyle = C.panelDark;
  g.fillRect(X + W / 2 - 62, Y + 6, 124, 34);
  g.lineWidth = 2.5; g.strokeStyle = C.gold;
  g.strokeRect(X + W / 2 - 62, Y + 6, 124, 34);
  txt(g, `${Math.round(compass)}° ${WIND_SHORT[Math.round(compass / 45) % 8]}`,
    X + W / 2, Y + 31, F(21, DISPLAY, 900), C.cream, 'center');
}

// Strip labels are gathered while the silhouettes draw and laid out
// at the end: each dodges the bearing badge that rides the top
// middle, then any label that would land on a neighbour's line is
// stepped down a line, so a crowded bearing stays readable.
let stripLabels = [];
function labelOnStrip(g, s, sx, y, baseY, alpha) {
  let ly = y;
  if (sx > 690 && sx < 860 && ly < 160) ly = baseY + 18;
  stripLabels.push({ s, sx, y: ly, alpha });
}
function flushStripLabels(g) {
  // The strip's label band: below the tick numbers, above its floor.
  const TOP = 134, BOT = 214;
  stripLabels.sort((a, b) => a.sx - b.sx);
  const placed = [];
  for (const L of stripLabels) {
    // The badge is painted over the strip after the labels, so a
    // label centred under it must sit below its lower edge (152)
    // with a line's clearance, or the badge eats its middle.
    const fits = (yy) => yy >= TOP && yy <= BOT
      && (L.sx < 640 || L.sx > 910 || yy >= 166)
      && placed.every((P) => Math.abs(L.sx - P.sx) >= 104 || Math.abs(yy - P.y) >= 15);
    if (!fits(L.y)) {
      for (const off of [16, -16, 32, -32, 48, -48]) {
        if (fits(L.y + off)) { L.y += off; break; }
      }
    }
    L.y = Math.max(TOP, Math.min(BOT, L.y));
    placed.push(L);
    g.globalAlpha = L.alpha;
    txt(g, L.s, L.sx, L.y, F(13.5), C.cream, 'center');
  }
  g.globalAlpha = 1;
  stripLabels = [];
}

// One island's face on the horizon: its own seeded ridge across its
// angular width, standing on the waterline, named above the summit
// when it is wide enough to read. Banda Neira wears a red flag tall
// enough to steer by, and is named at any size.
function drawHorizonLand(g, it, sx, baseY, W, H) {
  const wPx = it.widthFrac * W;
  const hPx = Math.min(it.heightFrac * W, H - 12);
  const peaks = it.ridge.peaks;
  g.fillStyle = '#39584a';
  g.beginPath();
  g.moveTo(sx - wPx / 2, baseY);
  peaks.forEach((p, k) => {
    g.lineTo(sx - wPx / 2 + (k / (peaks.length - 1)) * wPx, baseY - p * hPx);
  });
  g.lineTo(sx + wPx / 2, baseY);
  g.closePath();
  g.fill();
  // The shore catching the light.
  g.fillStyle = 'rgba(227,207,158,0.55)';
  g.fillRect(sx - wPx / 2, baseY - 2, wPx, 2);
  const topY = baseY - hPx;
  if (it.kind === 'home') {
    g.strokeStyle = C.ink;
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(sx, topY + 4); g.lineTo(sx, topY - 14); g.stroke();
    g.fillStyle = C.red;
    g.beginPath();
    g.moveTo(sx, topY - 14); g.lineTo(sx + 13, topY - 9); g.lineTo(sx, topY - 4);
    g.closePath(); g.fill();
    labelOnStrip(g, `${it.name} · ${it.distNm.toFixed(1)} NM`, sx, topY - 20, baseY, it.alpha);
  } else if (wPx >= 64) {
    labelOnStrip(g, it.name, sx, topY - 6, baseY, it.alpha);
  }
}

// A trade post on the horizon: a flagstaff over a jetty foot, green
// pennant, named with its distance.
function drawHorizonPost(g, it, sx, baseY, W) {
  const h = Math.max(12, Math.min(34, it.heightFrac * W));
  g.strokeStyle = C.ink;
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(sx, baseY); g.lineTo(sx, baseY - h); g.stroke();
  g.fillStyle = '#58a05a';
  g.beginPath();
  g.moveTo(sx, baseY - h);
  g.lineTo(sx + h * 0.62, baseY - h * 0.62);
  g.lineTo(sx, baseY - h * 0.3);
  g.closePath(); g.fill();
  g.fillStyle = C.ink;
  g.fillRect(sx - 7, baseY - 2, 14, 2);
  labelOnStrip(g, `${it.name} · ${it.distNm.toFixed(1)} NM`, sx, baseY - h - 6, baseY, it.alpha);
}

// An enemy sail on the horizon: hull and canvas at her true bearing,
// sized by her true distance, named with it.
function drawHorizonShip(g, it, sx, baseY, W) {
  const h = Math.max(13, Math.min(52, it.heightFrac * W));
  g.fillStyle = C.ink;
  g.beginPath();
  g.moveTo(sx - h * 0.55, baseY);
  g.lineTo(sx + h * 0.55, baseY);
  g.lineTo(sx + h * 0.34, baseY - h * 0.22);
  g.lineTo(sx - h * 0.34, baseY - h * 0.22);
  g.closePath(); g.fill();
  g.fillStyle = C.cream;
  g.beginPath();
  g.moveTo(sx, baseY - h * 0.2);
  g.lineTo(sx, baseY - h);
  g.lineTo(sx + h * 0.52, baseY - h * 0.24);
  g.closePath(); g.fill();
  g.beginPath();
  g.moveTo(sx, baseY - h * 0.2);
  g.lineTo(sx, baseY - h * 0.8);
  g.lineTo(sx - h * 0.44, baseY - h * 0.24);
  g.closePath(); g.fill();
  labelOnStrip(g, `${it.name} · ${it.distNm.toFixed(1)} NM`, sx, baseY - h - 6, baseY, it.alpha);
}

// --- left column ---------------------------------------------------------

function drawLogo(g) {
  poster(g, 'GOLDEN SAIL', 14, 54, 44, C.gold, 'left');
  txt(g, 'BANDA 1667', 16, 78, F(14.5), C.cream);
}

// The six orders, each wearing its kind: a coloured tag names the
// challenge (voyage, cargo, combat, parley, sailing, trade), the text
// states it, and the counter at the right edge counts it live. Only
// the cargo can be lost mid-run — bars overboard cannot be fished
// back — so only it ever wears the red cross before the end.
const TAG_COLORS = {
  VOYAGE: '#2b6ea8', CARGO: '#b07d1e', COMBAT: '#b03320',
  PARLEY: '#7a4a9e', SAILING: '#1f8a80', TRADE: '#3f7a44',
};

function drawMissions(g, game) {
  panel(g, 12, 92, 300, 240);
  txt(g, "Ship's orders", 28, 122, F(22, DISPLAY, 900), C.ink);
  const rows = missionProgress(game);
  rows.forEach((m, i) => {
    const top = 134 + i * 32;
    // The checkbox rides both lines of the row.
    g.lineWidth = 2.2;
    g.strokeStyle = C.ink;
    g.strokeRect(28, top + 7, 16, 16);
    const lost = m.id === 'gold' && !m.done && game.ship.gold < 30
      && game.mode === 'sail';
    if (m.done) {
      g.fillStyle = '#3f7a44';
      g.fillRect(28, top + 7, 16, 16);
      g.strokeStyle = C.cream;
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(31.5, top + 15);
      g.lineTo(35.5, top + 19);
      g.lineTo(42.5, top + 9.5);
      g.stroke();
    } else if (lost) {
      g.strokeStyle = C.red;
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(31, top + 10); g.lineTo(41, top + 20);
      g.moveTo(41, top + 10); g.lineTo(31, top + 20);
      g.stroke();
    }
    // Top line: the tag in its challenge colour, the counter at right.
    txt(g, m.tag, 52, top + 11, F(10, DISPLAY, 900), TAG_COLORS[m.tag] || C.inkSoft);
    txt(g, m.counter, 298, top + 11, F(11.5, DISPLAY, 900),
      m.done ? '#3f7a44' : C.inkSoft, 'right');
    // Bottom line: the order itself, struck through once it is met.
    txt(g, m.text, 52, top + 28, F(15), m.done ? '#8a8266' : C.inkSoft);
    if (m.done) {
      g.fillStyle = '#8a8266';
      g.fillRect(52, top + 23.5, g.measureText(m.text).width, 2);
    }
  });
}

function drawPeta(g, game) {
  panel(g, 12, 342, 300, 340);
  txt(g, 'Sea chart', 28, 374, F(22, DISPLAY, 900), C.ink);
  const cx = 162, cy = 512, r = 118, s = 0.066;
  g.fillStyle = '#1d5f6b';
  g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  g.lineWidth = 3; g.strokeStyle = C.ink; g.stroke();
  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip();
  g.strokeStyle = 'rgba(246,236,210,0.25)';
  g.lineWidth = 1.5;
  for (const rr of [0.38, 0.68, 0.95]) {
    g.beginPath(); g.arc(cx, cy, r * rr, 0, 7); g.stroke();
  }
  const mx = (x) => cx + (x - 1650) * s;
  const my = (y) => cy + (y - 975) * s;
  g.strokeStyle = 'rgba(246,236,210,0.6)';
  g.setLineDash([5, 5]);
  g.beginPath();
  [{ x: 430, y: 1560 }, POSTS[0], POSTS[1], HOME].forEach((p, i) => {
    if (i === 0) g.moveTo(mx(p.x), my(p.y)); else g.lineTo(mx(p.x), my(p.y));
  });
  g.stroke();
  g.setLineDash([]);
  for (const isle of ISLANDS) {
    g.fillStyle = '#58a05a';
    g.beginPath(); g.arc(mx(isle.x), my(isle.y), Math.max(3, isle.r * s), 0, 7); g.fill();
  }
  for (const post of POSTS) {
    g.fillStyle = C.gold;
    g.beginPath(); g.arc(mx(post.x), my(post.y), 4.5, 0, 7); g.fill();
  }
  g.fillStyle = C.red;
  g.beginPath();
  g.moveTo(mx(HOME.x), my(HOME.y) - 7);
  g.lineTo(mx(HOME.x) + 6, my(HOME.y) + 3);
  g.lineTo(mx(HOME.x) - 6, my(HOME.y) + 3);
  g.closePath(); g.fill();
  for (const e of game.enemies) {
    if (e.state === 'sunk' || e.state === 'gone') continue;
    g.fillStyle = '#e56b4e';
    g.beginPath(); g.arc(mx(e.x), my(e.y), 3.4, 0, 7); g.fill();
  }
  const ship = game.ship;
  g.save();
  g.translate(mx(ship.x), my(ship.y));
  g.rotate(ship.heading);
  g.fillStyle = C.cream;
  g.beginPath();
  g.moveTo(9, 0); g.lineTo(-6, -5); g.lineTo(-6, 5);
  g.closePath(); g.fill();
  g.restore();
  g.restore();
  const wp = [POSTS[0], POSTS[1], HOME][game.leg] || HOME;
  const nm = distanceNm(ship.x, ship.y, wp.x, wp.y).toFixed(1);
  txt(g, `${wp === HOME ? 'BANDA NEIRA' : 'TRADE POST'} · ${nm} NM`, cx, 654, F(14), C.inkSoft, 'center');
  txt(g, `WIND FROM THE ${WIND_NAMES[windIndex(game.wind.from)].toUpperCase()}`, cx, 673, F(13), '#8a8266', 'center');
}

function drawDaeng(g, game) {
  panel(g, 12, 692, 300, 140);
  // The helmsman's portrait: cap, grin, and opinions.
  g.fillStyle = C.gold;
  g.fillRect(26, 712, 62, 62);
  g.lineWidth = 2.5; g.strokeStyle = C.ink;
  g.strokeRect(26, 712, 62, 62);
  g.fillStyle = '#c98a54';
  g.beginPath(); g.arc(57, 748, 17, 0, 7); g.fill();
  g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
  g.fillStyle = C.red;
  g.beginPath(); g.arc(57, 740, 18, Math.PI * 1.05, Math.PI * 1.95); g.fill();
  g.fillRect(38, 738, 38, 5);
  g.fillStyle = C.ink;
  g.beginPath(); g.arc(51, 747, 2.1, 0, 7); g.fill();
  g.beginPath(); g.arc(63, 747, 2.1, 0, 7); g.fill();
  g.beginPath(); g.arc(57, 754, 7, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
  txt(g, 'DAENG MAPPA · HELMSMAN', 100, 724, F(13.5), C.inkSoft);
  wrapText(g, game.bark || '', 100, 748, 196, F(15.5), C.ink, 19);
  // A small rose for the empty corner.
  txt(g, 'BANDA SEA · 4.60°S — 129.90°E', 162, 856, F(13), 'rgba(246,236,210,0.75)', 'center');
}

// --- top centre and right column ------------------------------------------

function drawStorm(g, game) {
  const X = 592, Y = 8, W = 416, H = 100;
  g.fillStyle = 'rgba(20,18,26,0.4)';
  g.fillRect(X + 4, Y + 5, W, H);
  g.fillStyle = C.panelDark;
  g.fillRect(X, Y, W, H);
  g.lineWidth = 3; g.strokeStyle = C.gold;
  g.strokeRect(X, Y, W, H);
  txt(g, 'STORM IN', X + 18, Y + 30, F(15), C.gold);
  txt(g, `LEG ${game.leg + 1}/3`, X + 18, Y + 54, F(15), C.cream);
  txt(g, fmtClock(game.stormLeft), X + W - 18, Y + 56, F(46, DISPLAY, 900),
    game.stormLeft < 75 ? '#e56b4e' : C.gold, 'right');
  bar(g, X + 18, Y + 64, W - 36, 7, 1 - game.stormLeft / STORM_START, C.gold);
  const active = tierOf(game.stormLeft).mult;
  TIERS.forEach((t, i) => {
    const tx = X + 14 + i * 99;
    const label = `${t.name} ×${t.mult}`;
    if (t.mult === active) {
      g.fillStyle = C.gold;
      g.fillRect(tx, Y + 76, 92, 18);
      txt(g, label, tx + 46, Y + 90, F(12.5), C.ink, 'center');
    } else {
      txt(g, label, tx + 46, Y + 90, F(12.5), '#8f8a9e', 'center');
    }
  });
}

function counter(g, x, label, value) {
  g.fillStyle = C.panelDark;
  g.fillRect(x, 10, 110, 74);
  g.lineWidth = 3; g.strokeStyle = C.gold;
  g.strokeRect(x, 10, 110, 74);
  txt(g, label, x + 55, 34, F(13.5), C.cream, 'center');
  txt(g, value, x + 55, 72, F(33, DISPLAY, 900), C.gold, 'center');
}

function drawRight(g, game) {
  const ship = game.ship, crew = game.crew;
  counter(g, 1240, 'GOLD', `${ship.gold}`);
  counter(g, 1358, 'SCORE', `${Math.floor(game.score)}`);
  counter(g, 1476, 'BEST', `${game.best}`);

  panel(g, 1240, 94, 348, 126);
  txt(g, 'Gold cargo', 1256, 124, F(21, DISPLAY, 900), C.ink);
  for (let i = 0; i < GOLD_START; i++) {
    const cx = 1256 + (i % 20) * 16.4;
    const cy = 136 + Math.floor(i / 20) * 19;
    if (i < ship.gold) {
      g.fillStyle = C.gold;
      g.fillRect(cx, cy, 13, 15);
      g.lineWidth = 1.4; g.strokeStyle = C.ink;
      g.strokeRect(cx, cy, 13, 15);
    } else {
      g.lineWidth = 1.2; g.strokeStyle = '#b8aa8c';
      g.strokeRect(cx, cy, 13, 15);
    }
  }
  txt(g, 'Bars intact', 1256, 196, F(15.5), C.inkSoft);
  txt(g, `${ship.gold}`, 1572, 196, F(17), C.ink, 'right');
  txt(g, "Ship's load", 1256, 216, F(15.5), C.inkSoft);
  bar(g, 1360, 204, 212, 11, (loadFactor(ship) - 0.72) / 0.75 + 0.35, C.goldDeep);

  panel(g, 1240, 230, 348, 116);
  txt(g, 'Hull & bilge', 1256, 260, F(21, DISPLAY, 900), C.ink);
  const rows = [
    ['Hull', ship.hull / 100, '#58a05a'],
    ['Bilge water', ship.water / 100, '#3a8fd0'],
    ['Heel', Math.abs(ship.heel) / 45, C.red],
  ];
  rows.forEach(([label, frac, col], i) => {
    const y = 282 + i * 24;
    txt(g, label, 1256, y + 4, F(15.5), C.inkSoft);
    bar(g, 1360, y - 8, 212, 12, frac, col);
  });

  drawCrew(g, game);
  drawEnemyPanel(g, game);
  drawDecisions(g, game);
}

function drawCrew(g, game) {
  const crew = game.crew, ship = game.ship;
  panel(g, 1240, 356, 348, 224);
  txt(g, `Crew · ${crew.alive} HANDS`, 1256, 386, F(21, DISPLAY, 900), C.ink);
  const stations = [
    ['sails', 'Sails'], ['guns', 'Guns'], ['pumps', 'Pumps & patch'],
  ];
  stations.forEach(([key, label], i) => {
    const y = 420 + i * 36;
    txt(g, label, 1256, y + 6, F(16.5), C.inkSoft);
    const next = stations[(i + 1) % 3][0];
    g.fillStyle = C.panelDark;
    g.fillRect(1402, y - 14, 30, 30);
    g.fillRect(1510, y - 14, 30, 30);
    txt(g, '−', 1417, y + 8, F(21), C.cream, 'center');
    txt(g, '+', 1525, y + 8, F(21), C.cream, 'center');
    txt(g, `${crew[key]}`, 1471, y + 8, F(21, DISPLAY, 900), C.ink, 'center');
    box(g, game, 1402, y - 14, 30, 30, { crewMove: { from: key, to: next } });
    box(g, game, 1510, y - 14, 30, 30, { crewMove: { from: next, to: key } });
  });
  const secs = reloadSeconds(crew);
  txt(g, 'Port guns', 1256, 534, F(15.5), C.inkSoft);
  bar(g, 1360, 523, 212, 11, 1 - ship.reloadL / secs, C.goldDeep);
  txt(g, 'Starboard guns', 1256, 556, F(15.5), C.inkSoft);
  bar(g, 1360, 545, 212, 11, 1 - ship.reloadR / secs, C.goldDeep);
  txt(g, `${ship.gunsPerSide} GUNS A SIDE · THE GUN CREW SPEEDS THE RELOAD`,
    1256, 574, F(11), '#8a8266');
}

function drawEnemyPanel(g, game) {
  const near = nearestEnemy(game);
  panel(g, 1240, 590, 348, 100);
  if (near && near.dist < 330) {
    txt(g, 'ENEMY CLOSE', 1256, 622, F(22, DISPLAY, 900), C.red);
    txt(g, 'Q / E  Fire when she crosses your arc', 1256, 648, F(15.5), C.inkSoft);
    txt(g, `B  Bribe: −${COSTS.bribe} gold, and she bears away`, 1256, 672, F(15.5), C.inkSoft);
  } else {
    txt(g, 'The horizon', 1256, 622, F(21, DISPLAY, 900), C.ink);
    txt(g, near ? `${near.enemy.name} · ${distanceNm(game.ship.x, game.ship.y, near.enemy.x, near.enemy.y).toFixed(1)} NM`
      : 'No strange sail in sight.', 1256, 648, F(15.5), C.inkSoft);
    txt(g, `Wind from the ${WIND_NAMES[windIndex(game.wind.from)]} · ${game.wind.knots.toFixed(0)} kn`,
      1256, 672, F(15.5), C.inkSoft);
  }
}

function drawDecisions(g, game) {
  const ship = game.ship;
  panel(g, 1240, 700, 348, 190);
  txt(g, 'Decisions', 1256, 732, F(22, DISPLAY, 900), C.ink);
  const near = nearestEnemy(game);
  const rows = [
    { label: `JETTISON ${COSTS.jettison} GOLD`, key: 'G', act: 'jettison', ok: ship.gold > 0 },
    {
      label: ship.gunsPerSide >= 8 ? 'CANNONS FULL' : `BUY CANNON −${COSTS.cannon} GOLD`,
      key: 'C', act: 'cannon', ok: ship.gold >= COSTS.cannon && ship.gunsPerSide < 8,
    },
    { label: `BRIBE ENEMY −${COSTS.bribe} GOLD`, key: 'B', act: 'bribe', ok: ship.gold >= COSTS.bribe && !!near },
  ];
  rows.forEach((r, i) => {
    const y = 746 + i * 48;
    g.fillStyle = C.panelDark;
    g.fillRect(1256, y, 316, 40);
    g.lineWidth = 2.2;
    g.strokeStyle = r.ok ? C.gold : '#5a566e';
    g.strokeRect(1256, y, 316, 40);
    txt(g, r.label, 1270, y + 27, F(16.5), r.ok ? C.cream : '#8f8a9e');
    g.fillStyle = r.ok ? C.cream : '#5a566e';
    g.fillRect(1528, y + 7, 30, 26);
    txt(g, r.key, 1543, y + 26, F(16), C.ink, 'center');
    box(g, game, 1256, y, 316, 40, { decision: r.act });
  });
}

// --- instruments -----------------------------------------------------------

function gaugeFace(g, cx, cy, r) {
  g.fillStyle = '#1b1926';
  g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  g.lineWidth = 3.5; g.strokeStyle = C.gold; g.stroke();
  g.strokeStyle = '#6b6780';
  g.lineWidth = 2;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * (r - 5), cy + Math.sin(a) * (r - 5));
    g.lineTo(cx + Math.cos(a) * (r - 11), cy + Math.sin(a) * (r - 11));
    g.stroke();
  }
}

function needle(g, cx, cy, r, frac) {
  const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
  g.strokeStyle = C.cream;
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx + Math.cos(a) * (r - 13), cy + Math.sin(a) * (r - 13));
  g.stroke();
  g.fillStyle = C.red;
  g.beginPath(); g.arc(cx, cy, 4.5, 0, 7); g.fill();
}

function gauge(g, cx, cy, r, frac, color, big, bigPx, label) {
  gaugeFace(g, cx, cy, r);
  g.strokeStyle = color;
  g.lineWidth = 5;
  g.beginPath();
  g.arc(cx, cy, r - 8, Math.PI * 0.75, Math.PI * 0.75 + Math.max(0.01, Math.min(1, frac)) * Math.PI * 1.5);
  g.stroke();
  needle(g, cx, cy, r, frac);
  txt(g, big, cx, cy + r * 0.52, F(bigPx, DISPLAY, 900), C.cream, 'center');
  txt(g, label, cx, cy + r * 0.52 + 15, F(10.5), '#b8b2c8', 'center');
}

function drawInstruments(g, game) {
  const ship = game.ship;
  g.fillStyle = 'rgba(20,18,26,0.4)';
  g.fillRect(334, 739, 890, 116);
  g.fillStyle = C.panelDark;
  g.fillRect(330, 734, 890, 116);
  g.lineWidth = 3; g.strokeStyle = C.gold;
  g.strokeRect(330, 734, 890, 116);

  const near = nearestEnemy(game);
  const chips = [
    { t: 'HEELING', on: Math.abs(ship.heel) > 26, col: '#b03320' },
    { t: 'BILGE RISING', on: ship.water > 8, col: '#2b6ea8' },
    { t: 'IN IRONS', on: inIrons(ship.heading, game.wind.from), col: '#5a566e' },
    { t: 'PORT GUNS', on: ship.reloadL <= 0, col: '#3f7a44' },
    { t: 'STBD GUNS', on: ship.reloadR <= 0, col: '#3f7a44' },
    { t: 'ENEMY CLOSE', on: !!(near && near.dist < 330), col: '#b03320' },
    { t: `SAIL ${Math.round(ship.sail * 100)}%`, on: true, col: '#5a566e' },
  ];
  chips.forEach((c, i) => {
    const x = 342 + i * 124;
    g.fillStyle = c.on ? c.col : '#33313f';
    g.fillRect(x, 742, 116, 24);
    txt(g, c.t, x + 58, 759, F(13.5), c.on ? C.cream : '#8f8a9e', 'center');
  });

  const cy = 806, r = 37;
  gauge(g, 415, cy, r, knotsOf(ship) / 8, '#58a05a', `${knotsOf(ship).toFixed(1)} kn`, 16, 'SPEED');
  gauge(g, 555, cy, r, Math.abs(ship.heel) / 45, C.red, `${Math.round(Math.abs(ship.heel))}°`, 19, 'HEEL');
  const bal = Math.abs(ship.heel) <= 18 ? 'TRIMMED' : 'HEELING';
  gauge(g, 695, cy, r, 0.5 + ship.heel / 100, C.teal, bal, 12.5, 'TRIM');
  gauge(g, 835, cy, r, ship.hull / 100, C.goldDeep, `${Math.round(ship.hull)}%`, 18, 'HULL');

  // The wind dial: where the weather lives, and the red wedge of no-go.
  const wx = 975;
  gaugeFace(g, wx, cy, r);
  const dial = (bearing) => ((bearing - 90) * Math.PI) / 180;
  const fromB = compassOf(game.wind.from);
  g.fillStyle = 'rgba(212,69,43,0.55)';
  g.beginPath();
  g.moveTo(wx, cy);
  g.arc(wx, cy, r - 6, dial(fromB - 35), dial(fromB + 35));
  g.closePath(); g.fill();
  g.strokeStyle = '#7ec3e8';
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(wx + Math.cos(dial(fromB)) * (r - 8), cy + Math.sin(dial(fromB)) * (r - 8));
  g.lineTo(wx + Math.cos(dial(fromB)) * 8, cy + Math.sin(dial(fromB)) * 8);
  g.stroke();
  const headB = compassOf(ship.heading);
  g.fillStyle = C.gold;
  g.save();
  g.translate(wx + Math.cos(dial(headB)) * (r - 3), cy + Math.sin(dial(headB)) * (r - 3));
  g.rotate(dial(headB));
  g.beginPath();
  g.moveTo(6, 0); g.lineTo(-4, -4.5); g.lineTo(-4, 4.5);
  g.closePath(); g.fill();
  g.restore();
  txt(g, 'WIND', wx, cy - r * 0.42, F(10.5), C.gold, 'center');
  txt(g, `${game.wind.knots.toFixed(0)} kn`, wx, cy + r * 0.52 + 12, F(13, DISPLAY, 900), C.cream, 'center');

  // The sail slider (the SAIL chip above already names it).
  g.fillStyle = '#33313f';
  g.fillRect(1167, 772, 10, 62);
  const knobY = 772 + (1 - ship.sail) * 62;
  g.fillStyle = C.cream;
  g.fillRect(1158, knobY - 6, 28, 12);
  g.lineWidth = 2; g.strokeStyle = C.ink;
  g.strokeRect(1158, knobY - 6, 28, 12);
  box(g, game, 1148, 766, 48, 76, { slider: true });
}

function drawFooter(g) {
  g.fillStyle = C.panelDark;
  g.fillRect(330, 858, 890, 32);
  g.lineWidth = 2.5; g.strokeStyle = C.gold;
  g.strokeRect(330, 858, 890, 32);
  const parts = [
    ['A/D', ' helm · '], ['W/S', ' sail · '], ['Q/E', ' fire port/stbd · '],
    ['G', ' jettison · '], ['C', ' cannon · '], ['B', ' bribe · '], ['R', ' again'],
  ];
  g.font = F(15.5);
  let total = 0;
  for (const [k, rest] of parts) {
    g.font = F(15.5, DISPLAY, 900);
    total += g.measureText(k).width;
    g.font = F(15.5);
    total += g.measureText(rest).width;
  }
  let x = 775 - total / 2;
  for (const [k, rest] of parts) {
    txt(g, k, x, 880, F(15.5, DISPLAY, 900), C.gold);
    g.font = F(15.5, DISPLAY, 900);
    x += g.measureText(k).width;
    txt(g, rest, x, 880, F(15.5), C.cream);
    g.font = F(15.5);
    x += g.measureText(rest).width;
  }
}

function drawBanner(g, game) {
  const b = game.banner;
  const k = Math.min(1, b.t / 0.18);
  g.save();
  g.translate(775, 330);
  g.scale(0.7 + 0.3 * k, 0.7 + 0.3 * k);
  g.globalAlpha = Math.min(1, (b.dur - b.t) / 0.5, 1);
  poster(g, b.text, 0, 0, 54, C.cream);
  g.restore();
}

// --- overlays --------------------------------------------------------------

function dim(g) {
  g.fillStyle = 'rgba(16,14,24,0.58)';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
}

function wrapCentered(g, s, cx, y, maxW, font, color, lineH) {
  g.font = font;
  const words = s.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > maxW && line) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => txt(g, l, cx, y + i * lineH, font, color, 'center'));
  return lines.length;
}

function drawDock(g, game) {
  dim(g);
  poster(g, 'Trade Post', 775, 316, 86, C.gold);
  g.fillStyle = C.red;
  g.fillRect(330, 336, 890, 38);
  txt(g, `Choose 1 of 3 · leg ${game.leg + 1} done · every minute at the dock brings the storm closer`,
    775, 362, F(19.5, DISPLAY, 900), C.cream, 'center');
  PERKS.forEach((p, i) => {
    const x = 369 + i * 280, y = 420, w = 252, h = 246;
    panel(g, x, y, w, h);
    txt(g, `${i + 1}`, x + w - 16, y + 30, F(17, DISPLAY, 900), '#8a8266', 'right');
    g.fillStyle = C.panelDark;
    g.beginPath(); g.arc(x + w / 2, y + 52, 21, 0, 7); g.fill();
    txt(g, p.glyph, x + w / 2, y + 61, F(22, DISPLAY, 900), C.gold, 'center');
    txt(g, p.title, x + w / 2, y + 108, F(25, DISPLAY, 900), C.ink, 'center');
    wrapCentered(g, p.desc, x + w / 2, y + 140, w - 36, F(16.5), C.inkSoft, 21);
    g.fillStyle = C.panelDark;
    g.fillRect(x, y + h - 44, w, 44);
    txt(g, `−${p.seconds} SEC`, x + w / 2, y + h - 14, F(21, DISPLAY, 900), C.cream, 'center');
    box(g, game, x, y, w, h, { perk: p.id });
  });
}

const MARKER_COLORS = { sink: '#20222b', dock: '#7a4a9e', reef: '#d98a1f', wind: '#7a4a9e' };

function drawResults(g, game) {
  dim(g);
  const o = game.outcome;
  const ship = game.ship;
  const headline = o.kind === 'home' ? 'The gold is safe'
    : o.kind === 'storm' ? 'The storm caught her' : 'The ship is lost';
  poster(g, headline, 775, 226, 88, C.gold);
  g.fillStyle = C.red;
  g.fillRect(345, 246, 860, 40);
  const sub = o.kind === 'home'
    ? `Into Banda Neira with ${ship.gold} of 40 gold bars`
    : o.kind === 'storm'
      ? 'The storm arrived before the ship reached Banda Neira'
      : 'Hull stove in — the gold went down with her';
  txt(g, sub, 775, 274, F(20.5, DISPLAY, 900), C.cream, 'center');

  // Left: the voyage log.
  panel(g, 130, 330, 660, 386);
  txt(g, 'VOYAGE LOG · THE FINAL ACCOUNT', 150, 360, F(13.5), C.inkSoft);
  poster(g, 'WHAT HAPPENED', 150, 400, 37, C.red, 'left');
  const cx0 = 152, cy0 = 416, cw = 616, ch = 236;
  g.strokeStyle = '#cbbd97';
  g.lineWidth = 1;
  for (let i = 0; i <= 5; i++) {
    g.beginPath(); g.moveTo(cx0, cy0 + (ch / 5) * i); g.lineTo(cx0 + cw, cy0 + (ch / 5) * i); g.stroke();
  }
  for (let i = 0; i <= 8; i++) {
    g.beginPath(); g.moveTo(cx0 + (cw / 8) * i, cy0); g.lineTo(cx0 + (cw / 8) * i, cy0 + ch); g.stroke();
  }
  g.lineWidth = 2; g.strokeStyle = C.ink;
  g.strokeRect(cx0, cy0, cw, ch);
  const log = game.log;
  if (log.length > 1) {
    const tMax = Math.max(30, log[log.length - 1].t);
    const line = (get, max, color) => {
      g.strokeStyle = color;
      g.lineWidth = 2.4;
      g.beginPath();
      log.forEach((s, i) => {
        const x = cx0 + (s.t / tMax) * cw;
        const y = cy0 + ch - (get(s) / max) * ch * 0.92 - 4;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      });
      g.stroke();
    };
    line((s) => s.kn, 8, '#d4452b');
    line((s) => s.heel, 45, '#1f8a80');
    for (const m of game.markers) {
      const x = cx0 + (m.t / tMax) * cw;
      g.strokeStyle = MARKER_COLORS[m.type] || C.ink;
      g.lineWidth = 1.4;
      g.setLineDash([4, 4]);
      g.beginPath(); g.moveTo(x, cy0); g.lineTo(x, cy0 + ch); g.stroke();
      g.setLineDash([]);
      g.fillStyle = MARKER_COLORS[m.type] || C.ink;
      g.beginPath(); g.arc(x, cy0 + 8, 5, 0, 7); g.fill();
    }
  }
  txt(g, '— SPEED', cx0, cy0 + ch + 26, F(13.5), '#d4452b');
  txt(g, '— HEEL', cx0 + 118, cy0 + ch + 26, F(13.5), '#1f8a80');
  txt(g, '·  EVENTS: SUNK, TRADE POST, REEF, WIND',
    cx0 + 196, cy0 + ch + 26, F(12), C.inkSoft);

  // Right: grade, score, the manifest in tiles, and the legs.
  panel(g, 810, 330, 660, 386);
  g.save();
  g.translate(880, 402);
  g.rotate(-0.1);
  g.fillStyle = C.cream;
  g.fillRect(-52, -52, 104, 104);
  g.lineWidth = 5; g.strokeStyle = C.red;
  g.strokeRect(-52, -52, 104, 104);
  poster(g, o.grade, 0, 32, 82, C.red);
  g.restore();
  txt(g, 'FINAL SCORE', 958, 372, F(14.5), C.inkSoft);
  txt(g, `${game.score}`, 958, 428, F(56, DISPLAY, 900), C.ink);
  if (game.newBest) {
    g.save();
    g.translate(1300, 388);
    g.rotate(-0.13);
    g.lineWidth = 4; g.strokeStyle = C.red;
    g.strokeRect(-108, -26, 216, 52);
    txt(g, 'NEW BEST!', 0, 10, F(25, DISPLAY, 900), C.red, 'center');
    g.restore();
  }
  const tiles = [
    ['Gold intact', `${ship.gold}/40`],
    ['Ships sunk', `${game.sinks}`],
    ['Clean tacks', `${game.tacks}`],
    ['Groundings', `${game.groundings}`],
    ['Trade posts', `${game.docks}/2`],
    ['Hull', `${Math.round(ship.hull)}%`],
    ['Crew', `${game.crew.alive}/24`],
    ['Time', fmtTime(o.time)],
  ];
  tiles.forEach(([label, value], i) => {
    const x = 828 + (i % 4) * 160;
    const y = 466 + Math.floor(i / 4) * 84;
    g.fillStyle = C.panelDark;
    g.fillRect(x, y, 150, 74);
    g.lineWidth = 2; g.strokeStyle = C.goldDeep;
    g.strokeRect(x, y, 150, 74);
    txt(g, label, x + 10, y + 24, F(13.5), '#b8b2c8');
    txt(g, value, x + 10, y + 58, F(27, DISPLAY, 900), C.gold);
  });
  txt(g, 'SCORE PER LEG', 828, 660, F(13.5), C.inkSoft);
  const maxLeg = Math.max(1, ...game.legScores);
  game.legScores.forEach((s, i) => {
    const x = 850 + i * 170;
    const h = Math.max(3, (s / maxLeg) * 38);
    g.fillStyle = i === 2 && o.kind !== 'home' ? C.red : C.gold;
    g.fillRect(x, 700 - h, 120, h);
    txt(g, `Leg ${i + 1}`, x, 716, F(13.5), C.inkSoft);
  });

  // Sail again.
  g.fillStyle = C.panelDark;
  g.fillRect(648, 736, 254, 44);
  g.lineWidth = 2.5; g.strokeStyle = C.gold;
  g.strokeRect(648, 736, 254, 44);
  txt(g, 'SAIL AGAIN', 762, 765, F(17, DISPLAY, 900), C.cream, 'center');
  g.fillStyle = C.cream;
  g.fillRect(856, 745, 28, 26);
  txt(g, 'R', 870, 765, F(16), C.ink, 'center');
  box(g, game, 648, 736, 254, 44, { restart: true });
}

// --- the frame ---------------------------------------------------------------

export function render(g, game) {
  game.ui.boxes.length = 0;
  const grad = g.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#35919b');
  grad.addColorStop(1, '#1f5f6b');
  g.fillStyle = grad;
  g.fillRect(0, 0, VIEW_W, VIEW_H);

  const cam = camera(game);
  drawSea(g, game, cam);
  drawHorizon(g, game);
  drawLogo(g);
  drawMissions(g, game);
  drawPeta(g, game);
  drawDaeng(g, game);
  drawStorm(g, game);
  drawRight(g, game);
  drawInstruments(g, game);
  drawFooter(g);
  if (game.mode === 'sail' && game.banner) drawBanner(g, game);
  if (game.mode === 'dock') drawDock(g, game);
  if (game.mode === 'done') drawResults(g, game);
}
