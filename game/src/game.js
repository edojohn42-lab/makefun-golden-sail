// GOLDEN SAIL — game.js
// One job: the run itself — three legs against a storm clock. This is
// the state machine every other module serves: it owns the score, the
// legs, the missions, the banners and barks, the voyage log, and the
// moment the run ends, one way or another. No DOM lives here, so the
// test harness can sail the whole run headlessly.

import {
  GOLD_START, STORM_START, TIERS, SCORES, PERKS, COSTS, BARKS, MISSIONS, NM,
} from './config.js';
import { mulberry32 } from './random.js';
import { createWind, updateWind, wrapAngle } from './wind.js';
import { createShip, stepShip, knotsOf } from './sailing.js';
import { createCrew, moveCrew, loseCrew } from './crew.js';
import {
  createEnemy, stepEnemy, stepBalls, fireBroadside, enemyBroadside,
  enemyMayFire, resetEnemyTimer, inArc,
} from './combat.js';
import { WAYPOINTS, HOME } from './world.js';

// Where each leg's trouble waits. Spawned as the leg begins, far enough
// ahead to be a sail on the horizon before it is a fight. Seven sails in
// all — two, two, then three on the last leg, where a second Lanun
// raider waits north of the run home — so the COMBAT order's five
// sinkings stay earnable even after a parley has bought one away.
const LEG_SPAWNS = [
  [{ kind: 'lanun', x: 1030, y: 1270 }, { kind: 'voc', x: 1520, y: 740 }],
  [{ kind: 'lanun', x: 1900, y: 990 }, { kind: 'voc', x: 2540, y: 420 }],
  [{ kind: 'lanun', x: 2640, y: 580 }, { kind: 'voc', x: 3060, y: 540 },
   { kind: 'lanun', x: 2560, y: 300 }],
];

export function tierOf(stormLeft) {
  for (const t of TIERS) if (stormLeft > t.minLeft) return t;
  return TIERS[TIERS.length - 1];
}

export function createGame(seed = 1667) {
  const game = {
    rand: mulberry32(seed),
    seed,
    mode: 'sail', // sail | dock | done
    frozen: false,
    wind: null, ship: null, crew: null,
    enemies: [], balls: [], splashes: [], popups: [],
    leg: 0, legScores: [0, 0, 0],
    score: 0, best: 0, newBest: false,
    stormLeft: STORM_START, time: 0,
    sinks: 0, tacks: 0, groundings: 0, docks: 0, bribes: 0,
    banner: null, bark: null, barkT: 0,
    log: [], markers: [], logTimer: 0,
    outcome: null, // { ok, kind: 'home'|'storm'|'sunk', ... } when done
    sfx: [],
    tackSide: 0, tackCooldown: 0, tackPeak: 0, tackSpeedPeak: 0,
    nearWarned: false,
    ui: { boxes: [] }, // render registers clickable regions here
  };
  newRun(game, seed);
  return game;
}

export function newRun(game, seed) {
  game.rand = mulberry32(seed === undefined
    ? 1667 + Math.floor(Math.random() * 90000)
    : seed);
  game.wind = createWind(game.rand);
  game.ship = createShip();
  game.crew = createCrew();
  game.enemies = [];
  game.balls = [];
  game.splashes = [];
  game.popups = [];
  game.leg = 0;
  game.legScores = [0, 0, 0];
  game.score = 0;
  game.newBest = false;
  game.stormLeft = STORM_START;
  game.time = 0;
  game.sinks = 0;
  game.tacks = 0;
  game.groundings = 0;
  game.docks = 0;
  game.bribes = 0;
  game.banner = null;
  game.log = [];
  game.markers = [];
  game.logTimer = 0;
  game.outcome = null;
  game.mode = 'sail';
  game.tackSide = Math.sign(Math.sin(game.ship.heading - game.wind.from)) || 1;
  game.tackPeak = 0;
  game.tackSpeedPeak = 0;
  game.tackCooldown = 0;
  game.nearWarned = false;
  spawnLeg(game, 0);
  setBark(game, BARKS.start);
  return game;
}

function spawnLeg(game, leg) {
  for (const s of LEG_SPAWNS[leg] || []) {
    game.enemies.push(createEnemy(s.kind, s.x, s.y, game.rand));
  }
}

export function addScore(game, pts) {
  game.score += pts;
  game.legScores[game.leg] += pts;
}

export function setBanner(game, text, dur = 2.6) {
  game.banner = { text, t: 0, dur };
}

export function setBark(game, text) {
  game.bark = text;
  game.barkT = 0;
}

export function popup(game, x, y, text, color = '#f2a93b') {
  game.popups.push({ x, y, text, color, life: 1.9, max: 1.9 });
}

function mark(game, type) {
  game.markers.push({ t: game.time, type });
}

// The trade-post choice: apply a refit, pay its seconds, sail the next
// leg. Only legal while docked.
export function applyPerk(game, perkId) {
  if (game.mode !== 'dock') return false;
  const perk = PERKS.find((p) => p.id === perkId);
  if (!perk) return false;
  const ship = game.ship;
  if (perk.id === 'cannons') ship.gunsPerSide = Math.min(8, ship.gunsPerSide + 1);
  if (perk.id === 'sail') ship.speedTrim *= 1.12;
  if (perk.id === 'patch') {
    ship.hull = Math.min(100, ship.hull + 35);
    ship.water = 0;
  }
  game.stormLeft = Math.max(1, game.stormLeft - perk.seconds);
  game.docks += 1;
  mark(game, 'dock');
  game.leg += 1;
  game.mode = 'sail';
  spawnLeg(game, game.leg);
  setBark(game, BARKS.legDone);
  setBanner(game, `Leg ${game.leg} done — sail on!`, 2.2);
  game.sfx.push('perk');
  return true;
}

// The six orders, judged. The cargo is only "delivered" on the quay:
// gold still aboard mid-run is a promise, not a delivery.
export function missionStates(game) {
  const s = game.ship;
  const arrived = game.outcome?.kind === 'home';
  return {
    arrive: arrived,
    gold: arrived && s.gold >= 30,
    sink: game.sinks >= 5,
    bribe: game.bribes >= 1,
    tacks: game.tacks >= 10,
    posts: game.docks >= 2,
  };
}

// The panel's single source of truth: each mission with its tag, its
// judged state and the live counter the player watches climb. The
// renderer draws from this and the test harness asserts on it, so the
// two can never drift apart.
export function missionProgress(game) {
  const s = game.ship;
  const states = missionStates(game);
  const counters = {
    arrive: states.arrive ? 'HOME' : `${distanceNm(s.x, s.y, HOME.x, HOME.y).toFixed(1)} NM`,
    gold: `${s.gold}/30`,
    sink: `${Math.min(game.sinks, 5)}/5`,
    bribe: `${Math.min(game.bribes, 1)}/1`,
    tacks: `${Math.min(game.tacks, 10)}/10`,
    posts: `${Math.min(game.docks, 2)}/2`,
  };
  return MISSIONS.map((m) => ({
    id: m.id, tag: m.tag, text: m.text,
    done: states[m.id], counter: counters[m.id],
  }));
}

function finish(game, kind) {
  game.mode = 'done';
  game.outcome = {
    ok: kind === 'home', kind, grade: '—', missionsDone: 0, time: game.time,
  };
  if (kind === 'home') {
    // The manifest is counted on the quay: gold, missions, sky left.
    addScore(game, game.ship.gold * SCORES.goldBar);
    const done = Object.values(missionStates(game)).filter(Boolean).length;
    game.score += done * SCORES.mission;
    game.score += Math.max(0, Math.floor(game.stormLeft)) * SCORES.stormSecond;
    const grades = ['E', 'E', 'D', 'C', 'B', 'A', 'S'];
    game.outcome.grade = grades[done];
    game.outcome.missionsDone = done;
    setBark(game, BARKS.home);
    game.sfx.push('win');
  } else {
    game.sfx.push('fail');
    if (kind === 'sunk') setBark(game, BARKS.lost);
  }
  if (game.score > game.best) {
    game.best = Math.floor(game.score);
    game.newBest = true;
  }
  game.score = Math.floor(game.score);
}

export function nearestEnemy(game, huntingOnly = true) {
  let best = null, bestD = Infinity;
  for (const e of game.enemies) {
    if (e.state === 'sunk' || e.state === 'gone') continue;
    if (huntingOnly && e.state !== 'hunt') continue;
    const d = Math.hypot(e.x - game.ship.x, e.y - game.ship.y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best ? { enemy: best, dist: bestD } : null;
}

// One step of the whole run. input carries held keys as booleans and
// edge actions as one-shot fields (fireL, fireR, jettison, buyCannon,
// bribe, perk, crewMove, restart).
export function update(game, input, dt) {
  if (game.frozen) return;
  if (input.restart) { newRun(game); return; }
  if (game.mode === 'done') return;

  const ship = game.ship;
  const rand = game.rand;
  game.time += dt;
  game.stormLeft -= dt;
  game.barkT += dt;
  if (game.banner) {
    game.banner.t += dt;
    if (game.banner.t > game.banner.dur) game.banner = null;
  }
  if (game.stormLeft <= 0) { finish(game, 'storm'); return; }

  // Weather.
  if (updateWind(game.wind, dt, rand)) {
    setBanner(game, 'The wind veers!');
    setBark(game, BARKS.wind);
    mark(game, 'wind');
    game.sfx.push('wind');
  }

  // Crew orders and captain's decisions work in any sailing mode.
  if (input.crewMove) moveCrew(game.crew, input.crewMove.from, input.crewMove.to);
  if (game.mode === 'sail') {
    if (input.jettison && ship.gold > 0) {
      const n = Math.min(COSTS.jettison, ship.gold);
      ship.gold -= n;
      popup(game, ship.x, ship.y - 44, `JETTISONED ${n} BARS`, '#f6ecd2');
      game.sfx.push('splash');
      if (ship.gold < 12) setBark(game, BARKS.goldLow);
    }
    if (input.buyCannon && ship.gold >= COSTS.cannon && ship.gunsPerSide < 8) {
      ship.gold -= COSTS.cannon;
      ship.gunsPerSide += 1;
      popup(game, ship.x, ship.y - 44, `NEW CANNON −${COSTS.cannon} GOLD`, '#f6ecd2');
      game.sfx.push('perk');
    }
    if (input.bribe && ship.gold >= COSTS.bribe) {
      const near = nearestEnemy(game);
      if (near && near.dist < COSTS.bribeRange) {
        ship.gold -= COSTS.bribe;
        near.enemy.state = 'flee';
        game.bribes += 1;
        popup(game, near.enemy.x, near.enemy.y - 30, `BRIBE ACCEPTED −${COSTS.bribe} GOLD`, '#f6ecd2');
        game.sfx.push('perk');
      }
    }
    if (input.fireL) looseSide(game, 'L');
    if (input.fireR) looseSide(game, 'R');
  }

  // Docked at a trade post: the world waits, the storm does not.
  if (game.mode === 'dock') {
    if (input.perk) applyPerk(game, input.perk);
    stepFx(game, dt);
    return;
  }

  // A ship already awash or broken founders before the pumps can
  // argue — the sea's verdict is read before the step, not after.
  if (ship.hull <= 0 || ship.water >= 100) { finish(game, 'sunk'); return; }

  // Sailing physics and its accidents.
  const ev = stepShip(ship, game.wind, game.crew, input, dt);
  if (ev.grounded) {
    game.groundings += 1;
    mark(game, 'reef');
    setBanner(game, 'Aground on the reef!');
    setBark(game, BARKS.reef);
    popup(game, ship.x, ship.y - 46, 'HULL −15 · TAKING WATER', '#d4452b');
    game.sfx.push('ground');
  }
  if (ship.heelRisk > 2 && ship.gold > 0) {
    ship.gold -= 1;
    ship.heelRisk = 0;
    popup(game, ship.x, ship.y - 46, 'GOLD LOST! −1 BAR', '#d4452b');
    setBark(game, BARKS.heel);
  }
  if (ship.water > 62 && game.barkT > 4) setBark(game, BARKS.flood);

  // The sailing trickle: making way earns, faster under a nearer storm.
  const mult = tierOf(game.stormLeft).mult;
  if (ship.speed > 6) addScore(game, ship.speed * dt * SCORES.sailPerUnit * mult);

  detectTack(game, dt);

  // Enemies: approach, fire, sink.
  for (const e of game.enemies) {
    stepEnemy(e, ship, dt, rand);
    if (!e.seen && Math.hypot(e.x - ship.x, e.y - ship.y) < 780) {
      e.seen = true;
      setBanner(game, 'Enemy sail on the horizon!');
      setBark(game, BARKS.horizon);
    }
    if (enemyMayFire(e, ship)) {
      game.balls.push(...enemyBroadside(e, ship, rand));
      resetEnemyTimer(e, rand);
      game.sfx.push('fire');
    }
  }
  const hits = stepBalls(game.balls, ship, game.enemies, dt, rand);
  game.balls = game.balls.filter((b) => !b.dead);
  for (const h of hits) {
    if (h.target === 'splash') {
      game.splashes.push({ x: h.x, y: h.y, t: 0 });
    } else if (h.target === 'enemy') {
      game.splashes.push({ x: h.x, y: h.y, t: 0 });
      if (h.enemy.hp <= 0 && h.enemy.state !== 'sunk') sinkEnemy(game, h.enemy, mult);
    } else if (h.target === 'player') {
      ship.hull = Math.max(0, ship.hull - 3);
      game.splashes.push({ x: h.x, y: h.y, t: 0 });
      game.sfx.push('hit');
      if (rand() < 0.3 && loseCrew(game.crew)) {
        popup(game, ship.x, ship.y - 46, 'A HAND LOST!', '#d4452b');
      }
    }
  }
  game.enemies = game.enemies.filter((e) => e.state !== 'gone' && !(e.state === 'sunk' && e.sinkT > 3.5));

  // The near-enemy warning latch.
  const near = nearestEnemy(game);
  const isNear = near && near.dist < 330;
  if (isNear && !game.nearWarned) { setBark(game, BARKS.near); game.nearWarned = true; }
  if (!isNear) game.nearWarned = false;

  // Legs end at roadsteads; the run ends at Banda Neira.
  const wp = WAYPOINTS[game.leg];
  const dWp = Math.hypot(wp.x - ship.x, wp.y - ship.y);
  if (wp.kind === 'pos' && dWp < wp.r && ship.speed < 30) {
    game.mode = 'dock';
    ship.speed = 0;
    setBark(game, BARKS.dock);
    game.sfx.push('dock');
  } else if (wp.kind === 'home' && dWp < wp.r) {
    addScore(game, SCORES.legDone * mult);
    finish(game, 'home');
    return;
  }

  // Sinking is the other ending.
  if (ship.hull <= 0 || ship.water >= 100) { finish(game, 'sunk'); return; }

  // Voyage log: a sample every quarter second, forever the memory of
  // the run — speed and heel, with the day's events pinned to it.
  game.logTimer -= dt;
  if (game.logTimer <= 0) {
    game.logTimer = 0.25;
    game.log.push({ t: game.time, kn: knotsOf(ship), heel: Math.abs(ship.heel) });
  }
  stepFx(game, dt);
}

function looseSide(game, side) {
  const ship = game.ship;
  const ready = side === 'L' ? ship.reloadL <= 0 : ship.reloadR <= 0;
  if (!ready) return;
  const balls = fireBroadside(ship, side, game.crew, game.rand);
  if (balls.length) {
    game.balls.push(...balls);
    game.sfx.push('fire');
  }
}

function sinkEnemy(game, enemy, mult) {
  enemy.state = 'sunk';
  enemy.sinkT = 0;
  game.sinks += 1;
  const pts = (enemy.kind === 'voc' ? SCORES.sinkGalley : SCORES.sinkRaider) * mult;
  addScore(game, pts);
  popup(game, enemy.x, enemy.y - 30, `SHIP SUNK +${pts}`, '#f2a93b');
  mark(game, 'sink');
  game.sfx.push('sink');
}

function detectTack(game, dt) {
  const ship = game.ship;
  game.tackCooldown = Math.max(0, game.tackCooldown - dt);
  const rel = wrapAngle(ship.heading - game.wind.from);
  const side = Math.sign(Math.sin(rel)) || game.tackSide;
  // How far off the wind's eye she has genuinely sailed on this board,
  // and the best way she carried while sailing it. A tack is a
  // crossing, not a wiggle: the board must have been sailed (excursion
  // past ~32 degrees) with way on her (a proper sailing speed at her
  // best on that board — mid-turn she dips into irons, as any ship
  // does, and the dip is not held against her).
  if (Math.abs(rel) < 2.4) {
    game.tackPeak = Math.max(game.tackPeak, Math.abs(rel));
  }
  game.tackSpeedPeak = Math.max(game.tackSpeedPeak, ship.speed);
  if (side !== game.tackSide) {
    // The bow crossed an extremity of the wind circle: near 0 it was a
    // tack through the eye; near PI it was a gybe, which earns nothing.
    // A drift across the eye in irons — no board sailed, no way on —
    // is not the captain's clean turn.
    if (Math.abs(rel) < 1.15 && game.tackPeak > 0.55 && game.tackSpeedPeak > 30 && game.tackCooldown <= 0) {
      game.tacks += 1;
      game.tackCooldown = 3;
      const pts = SCORES.tack * tierOf(game.stormLeft).mult;
      addScore(game, pts);
      popup(game, ship.x, ship.y - 52, `CLEAN TACK +${pts}`, '#f2a93b');
      game.sfx.push('tack');
    }
    game.tackSide = side;
    game.tackPeak = 0;
    game.tackSpeedPeak = 0;
  }
}

function stepFx(game, dt) {
  for (const p of game.popups) { p.life -= dt; p.y -= 16 * dt; }
  game.popups = game.popups.filter((p) => p.life > 0);
  for (const s of game.splashes) s.t += dt;
  game.splashes = game.splashes.filter((s) => s.t < 0.8);
}

export function distanceNm(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1) / NM;
}

export { inArc };
