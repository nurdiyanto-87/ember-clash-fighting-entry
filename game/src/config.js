// Ember Clash — shared constants: arena size, physics, and the move table.
// Every number the combat and the renderer agree on lives here, so tuning
// a move means editing one table, not hunting through the code.
export const VIEW = { width: 1280, height: 720 };
export const ARENA = {
  left: 60, // fighters may not walk past these walls
  right: 1220,
  groundY: 600, // the fighters' feet rest on this line
  floorTop: 600,
};

export const PHYSICS = {
  gravity: 0.9, // px per frame^2 while airborne
  jumpSpeed: -17, // initial vertical speed of a jump
  walkSpeed: 4.6, // ember-fox base walk (the golem's is scaled in fighters.js)
  friction: 0.8, // horizontal decay on the ground when no key is held
  pushback: 1.6, // how hard two touching bodies shove each other apart
};

export const ROUND = {
  seconds: 60, // round timer
  winsToTake: 2, // best of 3
  introFrames: 75, // "ROUND 1 — FIGHT!" banner time
  endFrames: 110, // "K.O.!" banner time before the next round
  matchEndFrames: 240, // winner screen hold before returning to title
};

export const FIGHTER = {
  width: 64, // body width used for collision and pushing
  height: 150, // standing body height
  crouchHeight: 104, // body height while blocking
  maxHp: 100,
  maxMeter: 100,
  specialCost: 50,
  meterOnHitDealt: 9, // meter gained by landing a hit
  meterOnHitTaken: 6, // meter gained by taking a hit
  meterOnBlock: 4,
};

// One entry per move. startup/active/recovery are frames; reach is the
// attack's range in pixels from the attacker's front edge; damage, knockback
// (px/frame shove), hitstun (frames the victim cannot act) and hitstop
// (frames the whole world freezes) give each move its own feel.
export const MOVES = {
  light: {
    startup: 4, active: 3, recovery: 8, damage: 6, reach: 82,
    knockback: 3.5, hitstun: 12, blockstun: 7, hitstop: 3, chip: 1,
  },
  heavy: {
    startup: 11, active: 4, recovery: 19, damage: 13, reach: 104,
    knockback: 9, hitstun: 21, blockstun: 12, hitstop: 6, chip: 2,
  },
  special: {
    startup: 13, active: 1, recovery: 21, damage: 15, reach: 0,
    knockback: 7, hitstun: 24, blockstun: 14, hitstop: 8, chip: 3,
    projectileSpeed: 9.5, projectileSize: 26,
  },
};

// Per-fighter flavour on top of the shared move table: the fox is quicker
// and lighter, the golem slower, harder-hitting and harder to shove.
export const FIGHTER_DEFS = [
  {
    id: 'ember',
    name: 'EMBER',
    title: 'the Ember Fox',
    color: '#ff7a2f', // main fur
    colorDark: '#c94a12',
    colorLight: '#ffc46b',
    accent: '#ffd23f', // flame / spark colour
    walkSpeed: 5.2,
    jumpSpeed: -17.5,
    damageScale: 1.0,
    knockbackTaken: 1.15, // light body: shoved further
    hp: 100,
  },
  {
    id: 'boulder',
    name: 'BOULDER',
    title: 'the Stone Golem',
    color: '#7d8aa0',
    colorDark: '#4c586e',
    colorLight: '#aab6c8',
    accent: '#7ef0c1', // glowing core colour
    walkSpeed: 3.6,
    jumpSpeed: -15.5,
    damageScale: 1.15,
    knockbackTaken: 0.7, // heavy body: barely moves
    hp: 100,
  },
];

// Colours for the dusk arena stage.
export const STAGE = {
  skyTop: '#2b1d4e',
  skyMid: '#7a2e5d',
  skyLow: '#e2603c',
  sun: '#ffb347',
  mountainFar: '#4a2b5e',
  mountainNear: '#33204a',
  floorTop: '#5a3a28',
  floorBottom: '#2e1c12',
  torchFlame: '#ff9d2e',
};
