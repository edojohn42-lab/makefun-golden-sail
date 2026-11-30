// GOLDEN SAIL — config.js
// One job: hold every tuning number, colour and text string the rest of
// the game shares, so the systems below read like a manifest of the run:
// forty bars of gold, twenty-four crew, three legs, one storm.

export const WORLD = { w: 3300, h: 1950 };
export const GOLD_START = 40;
export const CREW_START = 24;
export const STORM_START = 360; // seconds on the clock when the run begins
export const NM = 260; // world units per nautical mile, for the readouts

export const SHIP = {
  maxSpeed: 88, // world units per second at a perfect point of sail
  accel: 26,
  turnRate: 0.92, // rad/s at full way with a full sail crew
  length: 64,
  cannonRange: 275,
  gunsStart: 3,
  gunsMax: 8,
  reloadBase: 6.4, // seconds for a bare-handed gun crew
  ballSpeed: 430,
  ballDamage: [9, 14],
};

export const COSTS = { jettison: 2, cannon: 5, bribe: 7, bribeRange: 350 };

// Storm tiers: the closer the storm, the richer every point scored.
export const TIERS = [
  { name: 'Calm', mult: 1, minLeft: 240 },
  { name: 'Fresh', mult: 2, minLeft: 150 },
  { name: 'Rolling', mult: 4, minLeft: 75 },
  { name: 'On the rail', mult: 8, minLeft: -1 },
];

export const SCORES = {
  tack: 300, // clean turn through the wind's eye, times the tier multiplier
  sinkRaider: 800,
  sinkGalley: 1500,
  legDone: 500,
  goldBar: 900, // per bar still aboard at Banda Neira
  mission: 400,
  stormSecond: 15, // per second of sky left when you arrive
  sailPerUnit: 0.055, // trickle while making way, times speed and multiplier
};

// The three trade-post refits. The price is never gold — it is seconds of
// storm clock, because every minute at the dock brings the weather closer.
export const PERKS = [
  {
    id: 'cannons', glyph: 'C', title: 'New Cannons', seconds: 8,
    desc: '+1 cannon per side. The ship rides heavier.',
  },
  {
    id: 'sail', glyph: 'S', title: 'Extra Sail', seconds: 11,
    desc: 'Speed +12% for the rest of the run.',
  },
  {
    id: 'patch', glyph: 'P', title: 'Patch & Pump', seconds: 10,
    desc: 'Hull +35%, bilge pumped dry.',
  },
];

// The six orders of the run, each a different kind of challenge: a
// voyage to finish, a cargo to guard, a fight to pick, a parley to
// buy, a sailing feat to repeat, a trade route to honour. The tag is
// drawn beside each in the panel; game.missionProgress pairs each with
// its live counter.
export const MISSIONS = [
  { id: 'arrive', tag: 'VOYAGE', text: 'Reach Banda Neira' },
  { id: 'gold', tag: 'CARGO', text: 'Deliver 30+ gold bars intact' },
  { id: 'sink', tag: 'COMBAT', text: 'Sink 5 enemy ships' },
  { id: 'bribe', tag: 'PARLEY', text: 'Bribe 1 enemy into retreat' },
  { id: 'tacks', tag: 'SAILING', text: 'Make 10 clean tacks' },
  { id: 'posts', tag: 'TRADE', text: 'Call at both trade posts' },
];

// Daeng Mappa's lines, keyed by the moment that calls for them.
export const BARKS = {
  start: 'Wind out of the north, Captain. Full sail — we run for Banda Neira!',
  wind: 'The wind is veering, Captain! Trim the sails again.',
  horizon: 'A strange sail on the horizon — stand ready, Captain.',
  near: 'She is closing fast! Wait until she crosses our arc.',
  reef: 'Aground! Pumps manned — stay calm, Captain.',
  flood: 'Water rising fast — more hands to the pumps!',
  heel: 'She heels too far! Ease the sail or shed some weight.',
  dock: 'We are alongside the trade post. Choose one refit, Captain.',
  legDone: 'Leg complete. One step closer to Banda Neira.',
  goldLow: 'The gold runs low — guard what is left of her, Captain.',
  home: 'Banda Neira ahead. The gold is safe, Captain!',
  lost: 'Her hull cannot hold... hold fast, all hands!',
};

export const PALETTE = {
  sea: '#2e7f86',
  seaDeep: '#256b74',
  seaLine: '#3b939c',
  sand: '#e3cf9e',
  sandEdge: '#c9ae72',
  green: '#5d9c59',
  greenDeep: '#3f7a44',
  cream: '#f6ecd2',
  creamDim: '#efe3c2',
  ink: '#20222b',
  inkSoft: '#3a3d4d',
  gold: '#f2a93b',
  goldDeep: '#d98a1f',
  red: '#d4452b',
  redDeep: '#b03320',
  teal: '#1f8a80',
  panelDark: '#23202e',
  arcFill: 'rgba(190, 220, 160, 0.30)',
  arcEdge: '#f6ecd2',
};

export const WIND_NAMES = [
  'North', 'North-East', 'East', 'South-East',
  'South', 'South-West', 'West', 'North-West',
];
export const WIND_SHORT = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
