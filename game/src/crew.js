// GOLDEN SAIL — crew.js
// One job: the twenty-four souls aboard and where the captain stations
// them. Hands on the sheets make her handy, hands on the guns make her
// quick, hands on the pumps keep her afloat — never all three at once.

import { CREW_START, SHIP } from './config.js';

export function createCrew() {
  return {
    alive: CREW_START,
    sails: 10, // sail handlers
    guns: 8, // gun crews
    pumps: 6, // pump & patch gang
  };
}

// Move one hand between stations. Returns false when the move is not
// legal (source empty, or it would unman a station below zero).
export function moveCrew(crew, from, to) {
  if (from === to || crew[from] <= 0) return false;
  crew[from] -= 1;
  crew[to] += 1;
  return true;
}

export function crewTotal(crew) {
  return crew.sails + crew.guns + crew.pumps;
}

// A death aboard: the loss comes off the least-manned station's watch
// first — in practice, off whichever station can spare the hand.
export function loseCrew(crew) {
  if (crew.alive <= 1) return false;
  crew.alive -= 1;
  const stations = ['pumps', 'guns', 'sails'];
  stations.sort((a, b) => crew[a] - crew[b]);
  for (const s of stations) {
    if (crew[s] > 0 && crewTotal(crew) > crew.alive) { crew[s] -= 1; return true; }
  }
  return true;
}

// Sail handling: a full sail watch works the ship at her best; strip the
// station and she turns like a barge.
export function handlingFactor(crew) {
  return 0.45 + 0.55 * Math.min(1, crew.sails / 9);
}

// Seconds to run out, load and run in one broadside side again.
export function reloadSeconds(crew) {
  return SHIP.reloadBase * (10 / (4 + crew.guns));
}

// Water the pump gang shifts per second, and the hull they can nurse
// back per second while the bilge is nearly dry.
export function bailRate(crew) {
  return crew.pumps * 0.55;
}

export function patchRate(crew, water) {
  return water < 30 ? crew.pumps * 0.10 : 0;
}
