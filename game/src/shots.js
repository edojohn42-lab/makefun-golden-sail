// GOLDEN SAIL — shots.js
// One job: stage the four entry screenshots. Each is a real render of
// the live game with a fixed, frozen scene — mid-sea action for the
// cover, the trade-post choice, a grounding under fire, and the results
// board with its voyage log. The game code draws every pixel.

import { BARKS } from './config.js';
import { mulberry32 } from './random.js';

export function stageShot(game, name) {
  const ship = game.ship;
  game.enemies = [];
  game.balls = [];
  game.splashes = [];
  game.popups = [];

  if (name === 'cover') {
    // Leg 2, running north-east with a Lanun raider inside the
    // starboard arc, a clean tack just paid out, the wind just veered.
    // The clock stands full at 6:00 — the six-minute storm is the
    // first thing the portrait promises.
    game.leg = 1;
    game.docks = 1;
    game.mode = 'sail';
    ship.x = 1900; ship.y = 900; ship.heading = -0.6;
    ship.sail = 0.8; ship.speed = 108; ship.heel = 24;
    ship.gold = 27; ship.hull = 100;
    game.crew.sails = 8; game.crew.guns = 8; game.crew.pumps = 7;
    game.crew.alive = 23;
    game.wind.from = -2.35; game.wind.knots = 13;
    game.stormLeft = 360;
    game.score = 8208;
    game.best = 0;
    game.tacks = 6;
    game.bribes = 1;
    const foe = addEnemy(game, 'lanun', 2027, 1086, 2.4, 30);
    foe.seen = true;
    game.balls.push(
      { x: 1965, y: 975, vx: 200, vy: 320, life: 0.4, friendly: true, dead: false },
      { x: 1982, y: 992, vx: 200, vy: 320, life: 0.4, friendly: true, dead: false },
    );
    game.splashes.push({ x: 2005, y: 1060, t: 0.3 });
    game.popups.push({ x: ship.x - 30, y: ship.y - 84, text: 'CLEAN TACK +2400', color: '#f2a93b', life: 1.9, max: 1.9 });
    game.banner = { text: 'The wind veers!', t: 0.5, dur: 99 };
    game.bark = BARKS.wind;
  } else if (name === 'pos') {
    // Alongside at the first trade post: the refit choice, priced in
    // seconds of storm, with a hull that has seen weather.
    game.mode = 'dock';
    game.leg = 0;
    ship.x = 1270; ship.y = 1090; ship.heading = -0.7;
    ship.sail = 0.8; ship.speed = 0; ship.heel = 18;
    ship.gold = 27; ship.hull = 70;
    game.crew.sails = 8; game.crew.guns = 8; game.crew.pumps = 7;
    game.crew.alive = 23;
    game.wind.from = -2.8; game.wind.knots = 14;
    game.stormLeft = 248;
    game.score = 3096;
    game.groundings = 1;
    game.bark = BARKS.dock;
  } else if (name === 'battle') {
    // Aground once already, water in the bilge, and a VOC galley
    // closing through the port arc off Nutmeg Isle.
    game.mode = 'sail';
    game.leg = 0;
    ship.x = 980; ship.y = 1180; ship.heading = -0.35;
    ship.sail = 0.8; ship.speed = 34; ship.heel = 17;
    ship.gold = 40; ship.hull = 62; ship.water = 30;
    game.wind.from = -1.35; game.wind.knots = 12;
    game.stormLeft = 310;
    game.score = 596;
    game.groundings = 1;
    const foe = addEnemy(game, 'voc', 865, 1035, 2.7, 40);
    foe.seen = true;
    game.balls.push(
      { x: 940, y: 1110, vx: -120, vy: -330, life: 0.4, friendly: true, dead: false },
      { x: 925, y: 1085, vx: -120, vy: -330, life: 0.4, friendly: true, dead: false },
      { x: 950, y: 1130, vx: 60, vy: 300, life: 0.4, friendly: false, dead: false },
    );
    game.splashes.push({ x: 1005, y: 1150, t: 0.25 }, { x: 890, y: 1050, t: 0.5 });
    game.banner = { text: 'Aground on the reef!', t: 0.5, dur: 99 };
    game.bark = BARKS.reef;
  } else if (name === 'results') {
    // Home at Banda Neira: 27 bars of 40, both posts visited, one
    // grounding on the record, and a log worth framing.
    game.mode = 'done';
    game.leg = 2;
    game.docks = 2;
    ship.x = 2945; ship.y = 335; ship.heading = -0.6;
    ship.sail = 0.8; ship.speed = 56; ship.heel = 17;
    ship.gold = 27; ship.hull = 100;
    game.crew.sails = 8; game.crew.guns = 8; game.crew.pumps = 7;
    game.crew.alive = 23;
    game.wind.from = -2.5; game.wind.knots = 11;
    game.stormLeft = 187;
    game.sinks = 0;
    game.tacks = 21;
    game.groundings = 1;
    game.legScores = [3800, 21400, 9100];
    game.score = 46180;
    game.best = 46180;
    game.newBest = true;
    game.outcome = { ok: true, kind: 'home', grade: 'C', missionsDone: 3, time: 187 };
    game.bark = BARKS.home;
    const rand = mulberry32(99);
    game.log = [];
    for (let t = 0; t <= 187; t += 0.75) {
      const kn = Math.max(0.4, 3.4 + Math.sin(t * 0.055) * 1.9 + Math.sin(t * 0.013 + 2) * 1.4 + (rand() - 0.5) * 0.9);
      const heel = Math.max(3, 15 + Math.sin(t * 0.045 + 1) * 8 + (rand() - 0.5) * 5);
      game.log.push({ t, kn, heel });
    }
    game.markers = [
      { t: 30, type: 'wind' }, { t: 62, type: 'dock' },
      { t: 88, type: 'reef' }, { t: 120, type: 'wind' },
      { t: 141, type: 'dock' }, { t: 168, type: 'wind' },
    ];
  }
  game.frozen = true;
  return game;
}

function addEnemy(game, kind, x, y, heading, hp) {
  const e = {
    id: 90 + game.enemies.length, kind,
    name: kind === 'voc' ? 'VOC Galley' : 'Lanun Raider',
    x, y, heading, speed: 40,
    hp, hpMax: kind === 'voc' ? 66 : 30,
    fireTimer: 4, state: 'hunt', seen: false, sinkT: 0,
  };
  game.enemies.push(e);
  return e;
}
