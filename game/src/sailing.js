// GOLDEN SAIL — sailing.js
// One job: the gold ship herself — how fast the wind can push her, how
// deep she heels under press of sail and weight of gold, how the sea
// gets in when she strikes, and what a grounding costs.

import { GOLD_START, SHIP } from './config.js';
import { pointOfSailFactor, wrapAngle } from './wind.js';
import { handlingFactor, bailRate, patchRate } from './crew.js';
import { hazardAt, clampToWorld, START } from './world.js';

export function createShip() {
  return {
    x: START.x, y: START.y, heading: START.heading,
    speed: 0, sail: 0.8, // sail set, 0..1
    heel: 0, // degrees, signed: + heels to starboard
    hull: 100, water: 0,
    gold: GOLD_START,
    gunsPerSide: SHIP.gunsStart,
    speedTrim: 1, // Extra Sail refits multiply this
    reloadL: 0, reloadR: 0, // seconds until each side can fire
    stuck: 0, // seconds aground after a strike
    heelRisk: 0, // time spent heeled past the cargo-danger line
  };
}

// Everything the ship carries that is not hull and canvas, 0..~1.4.
// Gold is the worst of it; extra iron guns are not free either.
export function loadFactor(ship) {
  return 0.72 + (ship.gold / GOLD_START) * 0.5
    + Math.max(0, ship.gunsPerSide - SHIP.gunsStart) * 0.045;
}

// The speed the wind offers right now, before the sea and the bilge
// take their share.
export function offeredSpeed(ship, wind, crew) {
  const polar = pointOfSailFactor(ship.heading, wind.from);
  const windPower = 0.55 + (wind.knots / 15.5) * 0.6 + wind.gust;
  const press = ship.sail * (0.35 + 0.65 * Math.min(1, crew.sails / 8 + 0.35));
  let v = SHIP.maxSpeed * polar * windPower * press * ship.speedTrim;
  v /= 1 + (loadFactor(ship) - 0.72) * 0.55; // a laden ship is a slow ship
  v *= 1 - ship.water / 260; // a flooded ship is slower still
  if (Math.abs(ship.heel) > 30) v *= 0.8; // over-pressed, spilling wind
  if (ship.stuck > 0) v = 0;
  return Math.max(0, v);
}

// Where the heel settles: press of sail and strength of wind push her
// over, weight of cargo decides how far she can go.
export function targetHeel(ship, wind) {
  const polar = pointOfSailFactor(ship.heading, wind.from);
  const side = Math.sign(Math.sin(wind.from - ship.heading)) || 1;
  const press = ship.sail * wind.knots * (0.35 + polar * 0.75);
  return side * press * 1.28 * (0.8 + (loadFactor(ship) - 0.72) * 0.8);
}

// Advance the ship one step. Mutates ship; reports what happened so the
// game can raise banners: { grounded } when she strikes this step.
export function stepShip(ship, wind, crew, input, dt) {
  const events = { grounded: null };

  // Helm: the rudder bites in proportion to the way on her, and a full
  // sail watch works her around faster.
  const way = Math.min(1, ship.speed / 34 + 0.18);
  const turn = SHIP.turnRate * way * handlingFactor(crew);
  if (input.port) ship.heading = wrapAngle(ship.heading - turn * dt);
  if (input.starboard) ship.heading = wrapAngle(ship.heading + turn * dt);

  // Sail trim walks toward the ordered setting; hands make it quick.
  const trimRate = 0.55 * handlingFactor(crew) + 0.25;
  if (input.sailUp) ship.sail = Math.min(1, ship.sail + trimRate * dt);
  if (input.sailDown) ship.sail = Math.max(0, ship.sail - trimRate * dt);

  // Speed eases toward what the wind offers; heel leans toward its mark.
  const target = offeredSpeed(ship, wind, crew);
  const dv = target - ship.speed;
  ship.speed += Math.sign(dv) * Math.min(Math.abs(dv), SHIP.accel * dt * (dv > 0 ? 1 : 1.7));
  const heelT = targetHeel(ship, wind);
  ship.heel += (heelT - ship.heel) * Math.min(1, dt * 1.6);

  // Cargo danger: heeled past the line, bars start shifting and going.
  if (Math.abs(ship.heel) > 36 && ship.gold > 0) {
    ship.heelRisk += dt;
  } else {
    ship.heelRisk = Math.max(0, ship.heelRisk - dt * 2);
  }

  // Move, then ask the chart whether the keel found something.
  const nx = ship.x + Math.cos(ship.heading) * ship.speed * dt;
  const ny = ship.y + Math.sin(ship.heading) * ship.speed * dt;
  const hit = hazardAt(nx, ny);
  if (hit && ship.speed > 4) {
    events.grounded = hit;
    ship.hull = Math.max(0, ship.hull - 15);
    ship.water = Math.min(100, ship.water + 24);
    ship.speed = 0;
    ship.stuck = 1.4;
    // Back her off the way she came in, clear of the edge she struck.
    ship.x -= Math.cos(ship.heading) * 22;
    ship.y -= Math.sin(ship.heading) * 22;
  } else if (!hit) {
    ship.x = nx; ship.y = ny;
  } else {
    ship.speed = 0; // nosing a shore at creep speed: held, no harm
    ship.stuck = Math.max(ship.stuck, 0.3);
  }
  clampToWorld(ship);
  if (ship.stuck > 0) ship.stuck -= dt;

  // The sea gets in through every wound; the pump gang fights it.
  const inflow = ship.hull < 85 ? (85 - ship.hull) * 0.016 : 0;
  ship.water = Math.min(100, Math.max(0,
    ship.water + inflow * dt - bailRate(crew) * dt));
  ship.hull = Math.min(100, ship.hull + patchRate(crew, ship.water) * dt);

  // Broadsides cool toward readiness.
  ship.reloadL = Math.max(0, ship.reloadL - dt);
  ship.reloadR = Math.max(0, ship.reloadR - dt);
  return events;
}

export function knotsOf(ship) {
  return ship.speed / 16.5;
}
