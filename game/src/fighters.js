// Ember Clash — the fighters: their definitions, their per-frame state
// machine, and the moves they can start. Combat resolution (hits, blocks,
// damage) lives in combat.js; this file only decides what a fighter IS
// doing on a given frame.
import { ARENA, FIGHTER, FIGHTER_DEFS, MOVES, PHYSICS } from './config.js';

// Fighter states. 'attack' covers light/heavy/special; the move in
// progress is stored in fighter.attack. 'hit' and 'blockstun' are the
// victim's reactions; 'ko' is the round-losing slump.
export const STATE = {
  IDLE: 'idle', WALK: 'walk', JUMP: 'jump', BLOCK: 'block',
  ATTACK: 'attack', HIT: 'hit', BLOCKSTUN: 'blockstun', KO: 'ko',
};

/** Build a fresh fighter from a definition index (0 = Ember, 1 = Boulder). */
export function createFighter(defIndex, x, facing) {
  const def = FIGHTER_DEFS[defIndex];
  return {
    defIndex,
    def,
    x,
    y: ARENA.groundY, // y is the feet position
    vx: 0,
    vy: 0,
    facing, // 1 = facing right, -1 = facing left
    hp: def.hp,
    meter: 0,
    wins: 0,
    state: STATE.IDLE,
    stateT: 0, // frames spent in the current state
    attack: null, // { kind, move, hitDone, id } while attacking
    attackSeq: 0, // counts attacks, so each gets a unique id
    onGround: true,
    blocking: false,
    airborneAttacks: 0,
    damageDealt: 0,
    hitsLanded: 0,
  };
}

/** The fighter's body rectangle, used for collision and pushing. */
export function bodyRect(f) {
  const h = f.state === STATE.BLOCK ? FIGHTER.crouchHeight : FIGHTER.height;
  return {
    x: f.x - FIGHTER.width / 2,
    y: f.y - h,
    w: FIGHTER.width,
    h,
  };
}

/** Front edge x of the fighter, in the direction it faces. */
export function frontEdge(f) {
  return f.x + (f.facing * FIGHTER.width) / 2;
}

/** Can the fighter start a new action right now? */
export function canAct(f) {
  return f.state === STATE.IDLE || f.state === STATE.WALK || f.state === STATE.BLOCK;
}

/** Start an attack. Returns false when the fighter cannot attack. */
export function startAttack(f, kind) {
  if (!canAct(f) && f.state !== STATE.JUMP) return false;
  if (f.state === STATE.JUMP) return false; // no air attacks in this build
  if (kind === 'special' && f.meter < FIGHTER.specialCost) return false;
  const move = MOVES[kind];
  if (!move) return false;
  if (kind === 'special') f.meter -= FIGHTER.specialCost;
  f.attackSeq += 1;
  f.attack = { kind, move, hitDone: false, id: f.attackSeq };
  f.state = STATE.ATTACK;
  f.stateT = 0;
  f.vx = 0;
  return true;
}

/** Which phase of its attack is the fighter in? */
export function attackPhase(f) {
  if (!f.attack) return null;
  const { move } = f.attack;
  if (f.stateT < move.startup) return 'startup';
  if (f.stateT < move.startup + move.active) return 'active';
  return 'recovery';
}

/** Is the fighter's attack currently able to hit? */
export function attackIsActive(f) {
  return f.state === STATE.ATTACK && attackPhase(f) === 'active' && !f.attack.hitDone;
}

/** Put the fighter into hitstun (took a clean hit). */
export function takeHit(f, frames, knockback) {
  f.state = STATE.HIT;
  f.stateT = 0;
  f.attack = null;
  f.hitstun = frames;
  f.vx = knockback;
  f.blocking = false;
}

/** Put the fighter into blockstun (blocked a hit). */
export function takeBlock(f, frames, knockback) {
  f.state = STATE.BLOCKSTUN;
  f.stateT = 0;
  f.attack = null;
  f.blockstun = frames;
  f.vx = knockback * 0.4;
}

/** Knock the fighter out: the round-losing slump. */
export function knockOut(f) {
  f.state = STATE.KO;
  f.stateT = 0;
  f.attack = null;
  f.hp = 0;
  f.vx = 0;
}

/** Reset a fighter for a new round, keeping its match wins. */
export function resetForRound(f, x, facing) {
  f.x = x;
  f.y = ARENA.groundY;
  f.vx = 0;
  f.vy = 0;
  f.facing = facing;
  f.hp = f.def.hp;
  f.meter = 0;
  f.state = STATE.IDLE;
  f.stateT = 0;
  f.attack = null;
  f.onGround = true;
  f.blocking = false;
}

/**
 * Advance one fighter one frame from its intent.
 * intent: { dir, jump, block, light, heavy, special } — for the CPU this
 * comes from the autopilot, for humans from input.js.
 * Returns a list of event names for sound/effects ('jump', 'light', ...).
 */
export function stepFighter(f, intent, foe) {
  const events = [];
  f.stateT += 1;

  // Face the foe whenever free to act (never mid-attack or mid-hit).
  if (canAct(f) || f.state === STATE.JUMP) {
    f.facing = foe.x >= f.x ? 1 : -1;
  }

  switch (f.state) {
    case STATE.IDLE:
    case STATE.WALK: {
      if (intent.light && startAttack(f, 'light')) events.push('light');
      else if (intent.heavy && startAttack(f, 'heavy')) events.push('heavy');
      else if (intent.special && startAttack(f, 'special')) events.push('special');
      else if (intent.jump && f.onGround) {
        f.vy = f.def.jumpSpeed;
        f.onGround = false;
        f.state = STATE.JUMP;
        f.stateT = 0;
        events.push('jump');
      } else if (intent.block && f.onGround) {
        f.state = STATE.BLOCK;
        f.stateT = 0;
        f.blocking = true;
        f.vx = 0;
      } else if (intent.dir !== 0) {
        f.state = STATE.WALK;
        f.vx = intent.dir * f.def.walkSpeed;
      } else {
        f.state = STATE.IDLE;
        f.vx *= PHYSICS.friction;
        if (Math.abs(f.vx) < 0.1) f.vx = 0;
      }
      break;
    }
    case STATE.BLOCK: {
      f.blocking = true;
      f.vx = 0;
      if (intent.light && startAttack(f, 'light')) { events.push('light'); f.blocking = false; }
      else if (intent.heavy && startAttack(f, 'heavy')) { events.push('heavy'); f.blocking = false; }
      else if (intent.special && startAttack(f, 'special')) { events.push('special'); f.blocking = false; }
      else if (!intent.block) {
        f.state = STATE.IDLE;
        f.stateT = 0;
        f.blocking = false;
      }
      break;
    }
    case STATE.JUMP: {
      // Air control is weaker than ground control; no air attacks.
      f.vx += intent.dir * 0.35;
      f.vx = Math.max(-f.def.walkSpeed, Math.min(f.def.walkSpeed, f.vx));
      break;
    }
    case STATE.ATTACK: {
      const { move } = f.attack;
      if (f.stateT >= move.startup + move.active + move.recovery) {
        f.attack = null;
        f.state = STATE.IDLE;
        f.stateT = 0;
      }
      break;
    }
    case STATE.HIT: {
      if (f.stateT >= (f.hitstun ?? 12)) {
        f.state = STATE.IDLE;
        f.stateT = 0;
      }
      break;
    }
    case STATE.BLOCKSTUN: {
      if (f.stateT >= (f.blockstun ?? 8)) {
        f.state = STATE.IDLE;
        f.stateT = 0;
      }
      break;
    }
    case STATE.KO: {
      f.vx *= 0.8;
      break;
    }
    default:
      break;
  }

  // Gravity and ground.
  if (!f.onGround || f.state === STATE.JUMP) {
    f.vy += PHYSICS.gravity;
    f.y += f.vy;
    if (f.y >= ARENA.groundY) {
      f.y = ARENA.groundY;
      f.vy = 0;
      f.onGround = true;
      if (f.state === STATE.JUMP) {
        f.state = STATE.IDLE;
        f.stateT = 0;
        events.push('land');
      }
    }
  }

  // Horizontal movement, clamped to the arena walls.
  f.x += f.vx;
  if (f.x < ARENA.left + FIGHTER.width / 2) f.x = ARENA.left + FIGHTER.width / 2;
  if (f.x > ARENA.right - FIGHTER.width / 2) f.x = ARENA.right - FIGHTER.width / 2;
  return events;
}

/** Push two overlapping fighters apart so they cannot stand inside each other. */
export function separateBodies(a, b) {
  const ra = bodyRect(a);
  const rb = bodyRect(b);
  const overlapX = Math.min(ra.x + ra.w, rb.x + rb.w) - Math.max(ra.x, rb.x);
  if (overlapX <= 0) return;
  const overlapY = Math.min(ra.y + ra.h, rb.y + rb.h) - Math.max(ra.y, rb.y);
  if (overlapY <= 0) return;
  const push = (overlapX / 2 + PHYSICS.pushback) * (a.x <= b.x ? -1 : 1);
  a.x += push;
  b.x -= push;
  a.x = Math.max(ARENA.left + FIGHTER.width / 2, Math.min(ARENA.right - FIGHTER.width / 2, a.x));
  b.x = Math.max(ARENA.left + FIGHTER.width / 2, Math.min(ARENA.right - FIGHTER.width / 2, b.x));
}
