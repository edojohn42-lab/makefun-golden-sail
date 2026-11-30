// GOLDEN SAIL — combat.js
// One job: the other sails on the water — Lanun raiders and a VOC
// galley that want the gold — their approach, their broadsides, the
// arcs ours can answer through, and the price of making them go away.

import { SHIP } from './config.js';
import { wrapAngle } from './wind.js';
import { range } from './random.js';
import { hazardAt } from './world.js';

export const ENEMY_TYPES = {
  lanun: { name: 'Lanun Raider', hp: 30, speed: 86, guns: 2, reload: 7.5, score: 800 },
  voc: { name: 'VOC Galley', hp: 66, speed: 74, guns: 4, reload: 8.5, score: 1500 },
};

let enemySeq = 0;
export function createEnemy(kind, x, y, rand = Math.random) {
  const t = ENEMY_TYPES[kind];
  enemySeq += 1;
  return {
    id: enemySeq, kind, name: t.name,
    x, y, heading: 0, speed: 0,
    hp: t.hp, hpMax: t.hp,
    fireTimer: range(rand, 2.5, 5),
    state: 'hunt', // hunt -> flee (bribed) -> gone; sunk when hp <= 0
    seen: false, // has the lookout called her out yet?
    sinkT: 0,
  };
}

// Is a point inside one broadside arc? The arcs sit square on the beam,
// half-angle 40 degrees, out to cannon range.
export function inArc(ship, side, x, y) {
  const dx = x - ship.x, dy = y - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist > SHIP.cannonRange || dist < 12) return false;
  const bearing = Math.atan2(dy, dx);
  const centre = ship.heading + (side === 'L' ? -Math.PI / 2 : Math.PI / 2);
  return Math.abs(wrapAngle(bearing - centre)) < 0.70;
}

export function arcReady(ship, side) {
  return side === 'L' ? ship.reloadL <= 0 : ship.reloadR <= 0;
}

// Loose one side's guns at whatever the arc holds. Balls are honest
// projectiles: they fly, they fall, they splash. Returns the balls made.
export function fireBroadside(ship, side, crew, rand) {
  if (!arcReady(ship, side)) return [];
  const balls = [];
  const centre = ship.heading + (side === 'L' ? -Math.PI / 2 : Math.PI / 2);
  for (let i = 0; i < ship.gunsPerSide; i++) {
    const spread = range(rand, -0.16, 0.16);
    const reach = SHIP.cannonRange * range(rand, 0.72, 1.0);
    const ang = centre + spread;
    balls.push({
      x: ship.x + Math.cos(centre) * 20, y: ship.y + Math.sin(centre) * 20,
      vx: Math.cos(ang) * SHIP.ballSpeed, vy: Math.sin(ang) * SHIP.ballSpeed,
      life: reach / SHIP.ballSpeed, friendly: true, dead: false,
    });
  }
  const secs = 6.4 * (10 / (4 + crew.guns));
  if (side === 'L') ship.reloadL = secs; else ship.reloadR = secs;
  return balls;
}

// An enemy fires back: fewer, slower balls aimed at our waterline.
export function enemyBroadside(enemy, ship, rand) {
  const balls = [];
  const t = ENEMY_TYPES[enemy.kind];
  const base = Math.atan2(ship.y - enemy.y, ship.x - enemy.x);
  for (let i = 0; i < t.guns; i++) {
    const ang = base + range(rand, -0.19, 0.19);
    const dist = Math.hypot(ship.x - enemy.x, ship.y - enemy.y);
    balls.push({
      x: enemy.x, y: enemy.y,
      vx: Math.cos(ang) * SHIP.ballSpeed, vy: Math.sin(ang) * SHIP.ballSpeed,
      life: (dist + 60) / SHIP.ballSpeed, friendly: false, dead: false,
    });
  }
  return balls;
}

// Step all balls; resolve hits. Returns a list of hit reports:
// { target: 'enemy'|'player', enemy?, x, y } for splashes and damage.
export function stepBalls(balls, ship, enemies, dt, rand) {
  const hits = [];
  for (const b of balls) {
    if (b.dead) continue;
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.life <= 0) { b.dead = true; hits.push({ target: 'splash', x: b.x, y: b.y }); continue; }
    if (b.friendly) {
      for (const e of enemies) {
        if (e.state === 'sunk' || e.state === 'gone') continue;
        if (Math.hypot(e.x - b.x, e.y - b.y) < 26) {
          b.dead = true;
          e.hp -= range(rand, SHIP.ballDamage[0], SHIP.ballDamage[1]);
          hits.push({ target: 'enemy', enemy: e, x: b.x, y: b.y });
          break;
        }
      }
    } else if (Math.hypot(ship.x - b.x, ship.y - b.y) < 24) {
      b.dead = true;
      hits.push({ target: 'player', x: b.x, y: b.y });
    }
  }
  return hits;
}

// Work one enemy's helm: close the gold ship, keep a firing berth, and
// shoot when the range is honest. A bribed ship bears away and leaves.
export function stepEnemy(e, ship, dt, rand) {
  const t = ENEMY_TYPES[e.kind];
  if (e.state === 'sunk') { e.sinkT += dt; return; }
  const dx = ship.x - e.x, dy = ship.y - e.y;
  const dist = Math.hypot(dx, dy);
  let desired;
  if (e.state === 'flee') {
    desired = Math.atan2(-dy, -dx);
    e.speed += (t.speed * 1.05 - e.speed) * dt;
    if (dist > 620) e.state = 'gone';
  } else {
    // Aim for a berth off the player's quarter, not a head-on ram.
    const berth = Math.atan2(dy, dx);
    const offset = Math.sin(e.id * 2.3) > 0 ? 0.8 : -0.8;
    desired = dist > 210 ? berth : wrapAngle(ship.heading + offset * 0.4);
    const want = dist > 300 ? t.speed : t.speed * 0.82;
    e.speed += (want - e.speed) * Math.min(1, dt * 0.8);
  }
  const turn = Math.max(-1.1 * dt, Math.min(1.1 * dt, wrapAngle(desired - e.heading)));
  e.heading = wrapAngle(e.heading + turn);
  const nx = e.x + Math.cos(e.heading) * e.speed * dt;
  const ny = e.y + Math.sin(e.heading) * e.speed * dt;
  if (!hazardAt(nx, ny)) { e.x = nx; e.y = ny; } else { e.heading = wrapAngle(e.heading + 1.4 * dt); }
  e.fireTimer -= dt;
}

// May this enemy fire now? Close enough, still hunting, guns loaded.
export function enemyMayFire(e, ship) {
  const dist = Math.hypot(ship.x - e.x, ship.y - e.y);
  return e.state === 'hunt' && e.fireTimer <= 0 && dist < SHIP.cannonRange + 30;
}

export function resetEnemyTimer(e, rand) {
  e.fireTimer = ENEMY_TYPES[e.kind].reload * range(rand, 0.85, 1.2);
}
