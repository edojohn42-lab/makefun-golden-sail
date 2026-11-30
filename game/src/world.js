// GOLDEN SAIL — world.js
// One job: the chart of the Banda Sea — the run's three legs, the islands
// and reef teeth a keel can find, the two trade-post roadsteads and the
// flag at Banda Neira. Everything here is a place, not a behaviour. The
// island names are this chart's own inventions; only the destination
// carries its true name.

import { WORLD } from './config.js';

// The run, south-west to north-east: start, two trading posts, home.
export const START = { x: 430, y: 1560, heading: -0.72 };
export const POSTS = [
  { id: 'ai', name: 'Nutmeg Isle Post', x: 1270, y: 1090, r: 96 },
  { id: 'hatta', name: 'Clove Rock Post', x: 2170, y: 705, r: 96 },
];
export const HOME = { name: 'Banda Neira', x: 2945, y: 335, r: 110 };

// Waypoints a leg steers by: leg 1 ends at the first post, and so on.
export const WAYPOINTS = [
  { ...POSTS[0], kind: 'pos' },
  { ...POSTS[1], kind: 'pos' },
  { ...HOME, kind: 'home' },
];

// Islands are polygon blobs: centre, radius and a wobble seed so every
// coast is its own shape. Reefs are bare rock teeth, all hazard.
export const ISLANDS = [
  { name: 'Nutmeg Isle', x: 1180, y: 880, r: 150, seed: 3 },
  { name: 'Clove Rock', x: 2330, y: 905, r: 128, seed: 7 },
  { name: 'Mace Atoll', x: 700, y: 700, r: 118, seed: 5 },
  { name: 'Cinnamon Isle', x: 1760, y: 1330, r: 132, seed: 11 },
  { name: 'Banana Cay', x: 2620, y: 1290, r: 105, seed: 13 },
  { name: 'Coral Head', x: 1560, y: 420, r: 96, seed: 17 },
  { name: 'Kraken Rock', x: 2860, y: 760, r: 88, seed: 19 },
  { name: 'Ghost Isle', x: 480, y: 330, r: 92, seed: 23 },
];

export const REEFS = [
  { x: 900, y: 1230, r: 46 }, { x: 1560, y: 900, r: 40 },
  { x: 1980, y: 862, r: 44 }, { x: 2500, y: 470, r: 38 },
  { x: 1080, y: 560, r: 36 }, { x: 2240, y: 1180, r: 42 },
  { x: 640, y: 1030, r: 34 }, { x: 2720, y: 1010, r: 36 },
];

export function islandRadius(isle, angle) {
  // A hand-drawn coast: the radius breathes with two slow harmonics.
  const w = Math.sin(angle * 3 + isle.seed) * 0.16
    + Math.sin(angle * 5 + isle.seed * 2.7) * 0.09;
  return isle.r * (1 + w);
}

export function islandAt(x, y) {
  for (const isle of ISLANDS) {
    const d = Math.hypot(x - isle.x, y - isle.y);
    if (d > isle.r * 1.3) continue;
    const ang = Math.atan2(y - isle.y, x - isle.x);
    if (d < islandRadius(isle, ang)) return isle;
  }
  return null;
}

export function reefAt(x, y) {
  for (const reef of REEFS) {
    if (Math.hypot(x - reef.x, y - reef.y) < reef.r) return reef;
  }
  return null;
}

// True when a keel at (x, y) is aground on island shore or reef rock.
export function hazardAt(x, y) {
  return islandAt(x, y) || reefAt(x, y);
}

export function clampToWorld(p, margin = 30) {
  p.x = Math.max(margin, Math.min(WORLD.w - margin, p.x));
  p.y = Math.max(margin, Math.min(WORLD.h - margin, p.y));
}
