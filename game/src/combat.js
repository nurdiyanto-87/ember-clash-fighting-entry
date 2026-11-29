// Ember Clash — combat resolution: attack hitboxes, blocking, damage,
// knockback, hit-stop, meter, projectiles and the floating damage numbers.
// The match owns the hit-stop counter and the spark/number lists; this
// file only decides what a hit does.
import { ARENA, FIGHTER, MOVES } from './config.js';
import { attackIsActive, bodyRect, frontEdge, takeBlock, takeHit } from './fighters.js';

/** The attack hitbox while a fighter's strike is active, or null. */
export function attackBox(f) {
  if (!attackIsActive(f)) return null;
  const { move } = f.attack;
  const front = frontEdge(f);
  const reach = move.reach;
  return {
    x: f.facing === 1 ? front : front - reach,
    y: f.y - 132,
    w: reach,
    h: 112,
  };
}

/** Axis-aligned rectangle overlap test. */
export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Is the defender holding a block that faces the attacker? */
export function isBlocking(foe, attacker) {
  return (foe.state === 'block' || foe.state === 'blockstun')
    && foe.blocking
    && foe.facing === (attacker.x >= foe.x ? 1 : -1);
}

/**
 * Resolve one attacker's active strike against the defender.
 * Returns an event object ({ type: 'hit' | 'block', damage, kind, x, y })
 * or null when nothing connected. The match applies hit-stop and spawns
 * the spark from the returned position.
 */
export function resolveStrike(attacker, defender) {
  const box = attackBox(attacker);
  if (!box) return null;
  if (!rectsOverlap(box, bodyRect(defender))) return null;
  if (defender.state === 'ko') return null;
  attacker.attack.hitDone = true;
  const move = attacker.attack.move;
  const kind = attacker.attack.kind;
  const damage = Math.round(move.damage * attacker.def.damageScale);
  const hitX = attacker.facing === 1 ? box.x + box.w : box.x;
  const hitY = box.y + box.h * 0.45;

  if (isBlocking(defender, attacker)) {
    defender.hp = Math.max(0, defender.hp - move.chip);
    takeBlock(defender, move.blockstun, move.knockback * attacker.def.damageScale);
    defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + FIGHTER.meterOnBlock);
    return { type: 'block', damage: move.chip, kind, x: hitX, y: hitY };
  }

  defender.hp = Math.max(0, defender.hp - damage);
  const kb = move.knockback * defender.def.knockbackTaken * attacker.facing;
  takeHit(defender, move.hitstun, kb);
  attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + FIGHTER.meterOnHitDealt);
  defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + FIGHTER.meterOnHitTaken);
  attacker.damageDealt += damage;
  attacker.hitsLanded += 1;
  return { type: 'hit', damage, kind, x: hitX, y: hitY };
}

/** A special-move projectile: an ember bolt or a hurled rock. `ownerIndex`
 * is 0 or 1 — the fighter that fired it, so the projectile knows its
 * target (the other fighter) and who gains meter when it lands. */
export function spawnProjectile(ownerIndex, owner) {
  return {
    owner: ownerIndex,
    x: frontEdge(owner),
    y: owner.y - 96,
    vx: MOVES.special.projectileSpeed * owner.facing,
    size: MOVES.special.projectileSize,
    damage: Math.round(MOVES.special.damage * owner.def.damageScale),
    dead: false,
  };
}

/** Move projectiles and test them against their target. Returns hit events. */
export function stepProjectiles(projectiles, fighters) {
  const events = [];
  for (const p of projectiles) {
    if (p.dead) continue;
    p.x += p.vx;
    const target = fighters[1 - p.owner];
    const box = { x: p.x - p.size / 2, y: p.y - p.size / 2, w: p.size, h: p.size };
    if (target.state !== 'ko' && rectsOverlap(box, bodyRect(target))) {
      p.dead = true;
      const move = MOVES.special;
      if (isBlocking(target, fighters[p.owner])) {
        target.hp = Math.max(0, target.hp - move.chip);
        takeBlock(target, move.blockstun, move.knockback);
        target.meter = Math.min(FIGHTER.maxMeter, target.meter + FIGHTER.meterOnBlock);
        events.push({ type: 'block', damage: move.chip, kind: 'special', x: p.x, y: p.y });
      } else {
        target.hp = Math.max(0, target.hp - p.damage);
        takeHit(target, move.hitstun, move.knockback * target.def.knockbackTaken * Math.sign(p.vx));
        fighters[p.owner].meter = Math.min(FIGHTER.maxMeter, fighters[p.owner].meter + FIGHTER.meterOnHitDealt);
        target.meter = Math.min(FIGHTER.maxMeter, target.meter + FIGHTER.meterOnHitTaken);
        fighters[p.owner].damageDealt += p.damage;
        fighters[p.owner].hitsLanded += 1;
        events.push({ type: 'hit', damage: p.damage, kind: 'special', x: p.x, y: p.y });
      }
    }
    if (p.x < ARENA.left - 60 || p.x > ARENA.right + 60) p.dead = true;
  }
  return events;
}

/** A short-lived hit spark / damage-number particle. */
export function makeSpark(x, y, kind, blocked) {
  const count = kind === 'heavy' ? 14 : kind === 'special' ? 18 : 9;
  const parts = [];
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + (kind === 'special' ? 0.4 : 0);
    const speed = 2 + ((i * 37) % 10) / 3;
    parts.push({
      x, y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 1,
      life: 12 + ((i * 13) % 10),
      maxLife: 22,
    });
  }
  return {
    x, y, parts,
    life: 22,
    blocked,
    heavy: kind === 'heavy' || kind === 'special',
  };
}
