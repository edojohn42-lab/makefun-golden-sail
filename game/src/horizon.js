// GOLDEN SAIL — horizon.js
// One job: the true bow view. Everything the strip at the top of the
// frame shows is a geometric projection of the chart from the ship's
// own position, looking along her heading — an island appears if and
// only if it lies inside the wedge ahead of the bow and inside sight
// range, at the bearing it truly bears, as wide and as tall as its
// real size subtends. No decorative land: if the chart ahead is open
// sea, the strip shows open sea.

import { NM } from './config.js';
import { ISLANDS, POSTS, HOME, islandRadius } from './world.js';
import { wrapAngle } from './wind.js';
import { mulberry32 } from './random.js';

// The wedge ahead of the bow the lookout can take in: ±75°.
export const HORIZON_FOV = (75 * Math.PI) / 180;
// How far a lookout sees on a clear Banda morning: 11 nautical miles.
export const HORIZON_RANGE = 11 * NM; // 2,860 world units

const RIDGE_POINTS = 9;

// An island's ridge line, drawn from its own seed so the face it
// shows the bow is always the same face: five control heights from
// the island's dice, cosine-blended across the silhouette and
// normalised to its summit. peakFactor is the summit's height as a
// fraction of the island's radius (0.50–0.85), drawn from the same
// dice, so a broad low atoll and a peaked isle keep their characters.
export function ridgeFor(seed) {
  const rand = mulberry32((seed * 1013 + 77) >>> 0);
  const ctrl = [];
  for (let i = 0; i < 5; i++) ctrl.push(0.3 + rand() * 0.7);
  const peaks = [];
  for (let k = 0; k < RIDGE_POINTS; k++) {
    const t = (k / (RIDGE_POINTS - 1)) * (ctrl.length - 1);
    const i = Math.min(ctrl.length - 2, Math.floor(t));
    const f = t - i;
    const s = (1 - Math.cos(f * Math.PI)) / 2;
    peaks.push(ctrl[i] + (ctrl[i + 1] - ctrl[i]) * s);
  }
  const max = Math.max(...peaks);
  return {
    peaks: peaks.map((p) => p / max),
    peakFactor: 0.5 + rand() * 0.35,
  };
}

// Banda Neira has no seed of its own in the chart data; its ridge is
// drawn from a hash of its name, so it too keeps one face.
function nameSeed(name) {
  let h = 7;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return h % 9973;
}

// Haze: full strength inside 900 units, thinning to a ghost at the
// edge of sight.
function alphaFor(dist) {
  if (dist <= 900) return 1;
  const t = (dist - 900) / (HORIZON_RANGE - 900);
  return Math.max(0.28, 1 - t * 0.72);
}

// Project the world ahead of the bow. `ship` needs only {x, y,
// heading}; `enemies` is the game's live enemy list. Returns the
// visible objects far-to-near (painter's order), each:
//   { kind, name, relBearingDeg, xFrac, widthFrac, heightFrac,
//     dist, distNm, alpha, ridge? }
// xFrac is the strip-relative centre (0.5 = dead ahead, 0/1 = the
// wedge's edges); widthFrac and heightFrac are angular sizes on the
// same scale, as fractions of the strip's width — multiply by the
// strip width for pixels. Land objects are range-tested by their
// shore (centre distance minus the radius that faces the ship), and
// an object the ship is already inside of is not drawn.
export function projectHorizon(ship, enemies = []) {
  const out = [];
  const consider = (kind, name, x, y, rEff, peakH, ridge) => {
    const dx = x - ship.x, dy = y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < rEff * 0.6) return; // we are on top of it; it is all around
    if (dist - rEff > HORIZON_RANGE) return;
    const rel = wrapAngle(Math.atan2(dy, dx) - ship.heading);
    if (Math.abs(rel) > HORIZON_FOV) return;
    const dAng = Math.max(dist, 40);
    const entry = {
      kind, name,
      relBearingDeg: (rel * 180) / Math.PI,
      xFrac: 0.5 + rel / (2 * HORIZON_FOV),
      widthFrac: Math.atan(rEff / dAng) / HORIZON_FOV,
      heightFrac: Math.atan(peakH / dAng) / (2 * HORIZON_FOV),
      dist, distNm: dist / NM,
      alpha: alphaFor(dist),
    };
    if (ridge) entry.ridge = ridge;
    out.push(entry);
  };

  for (const isle of ISLANDS) {
    // The coast that faces us sets the width: the island's own
    // wobbling radius, sampled toward the ship.
    const facing = Math.atan2(ship.y - isle.y, ship.x - isle.x);
    const ridge = ridgeFor(isle.seed);
    consider('island', isle.name, isle.x, isle.y,
      islandRadius(isle, facing), isle.r * ridge.peakFactor, ridge);
  }
  // The destination is land too — a low ridge with a flag on it.
  {
    const ridge = ridgeFor(nameSeed(HOME.name));
    consider('home', 'BANDA NEIRA', HOME.x, HOME.y,
      HOME.r, HOME.r * ridge.peakFactor, ridge);
  }
  // Trade posts are marks, not landmasses: a jetty's breadth and a
  // flagstaff's height.
  for (const post of POSTS) {
    consider('post', 'TRADE POST', post.x, post.y, 26, 36, null);
  }
  // Enemy sails: half a hull's length across, a masthead high.
  for (const e of enemies) {
    if (e.state === 'sunk' || e.state === 'gone') continue;
    consider('enemy', e.name, e.x, e.y, 30, 66, null);
  }

  out.sort((a, b) => b.dist - a.dist);
  return out;
}
