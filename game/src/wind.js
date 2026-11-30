// GOLDEN SAIL — wind.js
// One job: the weather. The wind has a quarter it blows FROM, a strength
// in knots, and a habit of veering without asking. A ship's speed lives
// and dies by the angle between her heading and that quarter.

import { range } from './random.js';

export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// How far the bow sits from pointing straight at the wind's eye, 0..PI.
// 0 is in irons; PI is running dead before it.
export function windAngle(heading, windFrom) {
  return Math.abs(wrapAngle(heading - windFrom));
}

// The polar curve of a laden brig, sampled and smoothed: hopeless in
// irons, honest on a reach, best just abaft the beam, good on the run.
const POLAR = [
  [0.0, 0.05], [0.6, 0.30], [1.2, 0.76], [1.75, 1.0],
  [2.4, 0.97], [Math.PI, 0.85],
];

export function pointOfSailFactor(heading, windFrom) {
  const a = windAngle(heading, windFrom);
  for (let i = 1; i < POLAR.length; i++) {
    if (a <= POLAR[i][0]) {
      const [x0, y0] = POLAR[i - 1];
      const [x1, y1] = POLAR[i];
      return y0 + (y1 - y0) * ((a - x0) / (x1 - x0));
    }
  }
  return POLAR[POLAR.length - 1][1];
}

export function inIrons(heading, windFrom) {
  return windAngle(heading, windFrom) < 0.61; // ~35 degrees of no-go
}

export function createWind(rand) {
  const from = -Math.PI / 2 + range(rand, -0.3, 0.3); // out of the north, give or take
  return {
    from,
    home: from, // the prevailing quarter of these trades
    knots: range(rand, 10.5, 13),
    timer: range(rand, 17, 26), // seconds until the next veer
    gust: 0,
  };
}

// Advance the weather. Returns true on the step the wind veers, so the
// caller can raise the banner and let Daeng Mappa complain.
export function updateWind(wind, dt, rand) {
  wind.timer -= dt;
  wind.gust = Math.max(0, wind.gust - dt * 0.4);
  if (wind.timer > 0) return false;
  wind.timer = range(rand, 17, 28);
  // She veers, but the trades hold their quarter: near the prevailing
  // northerly she shifts as she pleases, yet once she has wandered
  // far off it the next shift backs her toward home — so the wind
  // keeps working around the course all run long instead of
  // wandering off the chart and leaving a dead run behind it.
  const drift = wrapAngle(wind.home - wind.from);
  const veer = Math.abs(drift) > 0.75
    ? Math.sign(drift) * range(rand, 0.5, 0.9)
    : range(rand, 0.45, 1.05) * (rand() < 0.5 ? -1 : 1);
  wind.from = wrapAngle(wind.from + veer + drift * 0.25);
  wind.knots = Math.min(15.5, Math.max(8.5, wind.knots + range(rand, -2.2, 2.2)));
  wind.gust = 0.25;
  return true;
}

export function shiftWindNow(wind, rand) {
  wind.timer = 0.01;
  return updateWind(wind, 0.02, rand);
}

// Compass bearing of a heading, degrees clockwise from north.
export function compassOf(heading) {
  const deg = (90 - (heading * 180) / Math.PI) % 360;
  return (deg + 360) % 360;
}

export function windIndex(angleFrom) {
  // The quarter the wind comes from, as an index into the 8-wind rose.
  const compass = compassOf(angleFrom);
  return Math.round(compass / 45) % 8;
}
