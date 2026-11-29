// Ember Clash — deterministic screenshot scenes behind ?shot=cover|title|
// special|ko. Each scene plays the real rules forward from a fresh match
// with a seeded CPU driving both fighters, so the frame is what a real
// game looks like and the same seed always gives the same frame.
import { ROUND } from './config.js';
import { makeRng } from './random.js';
import { createFighter } from './fighters.js';
import { stepMatch } from './main.js';

// Re-exported here so shots.js can build a match without importing main's
// side effects twice: main.js imports stageShot from this file, so this
// file must not import main.js. The match builder lives here instead.
export function buildMatch(cpuMode) {
  return {
    cpuMode,
    fighters: [
      createFighter(0, 400, 1),
      createFighter(1, 880, -1),
    ],
    round: 1,
    phase: 'intro',
    phaseT: 0,
    timerFrames: ROUND.seconds * 60,
    winner: -1,
    matchWinner: -1,
    roundEndReason: '',
    hitstop: 0,
    shake: 0,
    sparks: [],
    numbers: [],
    projectiles: [],
    rng: makeRng(20261129),
    frame: 0,
    muted: true,
    screen: 'play',
    bestText: '',
  };
}

/**
 * Stage the named scene and return the match to render. The caller renders
 * one frame and freezes; the loop never runs in shot mode.
 * cover: mid-fight, both fighters close, a fresh hit spark in frame.
 * title: the title screen. special: a special projectile mid-flight.
 * ko: the round ended — K.O. banner and the loser slumped.
 */
export function stageShot(name, seed) {
  const rng = makeRng(seed * 7919 + 13);
  if (name === 'title') {
    const match = buildMatch(false);
    match.phase = 'title';
    match.screen = 'title';
    return { match };
  }

  if (name === 'ko') {
    const match = buildMatch(true);
    match.phase = 'fight';
    match.phaseT = 0;
    match.fighters[1].hp = 13; // one heavy kick from the fox ends it
    match.fighters[1].wins = 0;
    match.fighters[0].wins = 1; // fox already took round 1
    const idle = { dir: 0, jump: false, block: false, light: false, heavy: false, special: false };
    // Boulder walks into range and the fox lands the finishing heavy kick.
    for (let i = 0; i < 600 && match.phase === 'fight'; i += 1) {
      const dist = Math.abs(match.fighters[1].x - match.fighters[0].x);
      const p1 = dist > 105
        ? { ...idle, dir: match.fighters[1].x > match.fighters[0].x ? 1 : -1 }
        : { ...idle, heavy: i % 30 === 0 };
      const p2 = { ...idle, dir: match.fighters[0].x > match.fighters[1].x ? 1 : -1 };
      stepMatch(match, p1, p2);
    }
    // Hold the K.O. banner a few frames so it is fully on screen.
    for (let i = 0; i < 25 && match.phase === 'roundEnd'; i += 1) {
      stepMatch(match, idle, idle);
    }
    return { match };
  }

  if (name === 'special') {
    const match = buildMatch(true);
    match.phase = 'fight';
    match.phaseT = 0;
    match.fighters[0].meter = 100;
    match.fighters[1].x = 900;
    match.fighters[0].x = 420;
    const idle = { dir: 0, jump: false, block: false, light: false, heavy: false, special: false };
    // Fox fires the special, then both fighters close in for the frame.
    for (let i = 0; i < 120; i += 1) {
      const p1 = i === 2 ? { ...idle, special: true } : idle;
      const p2 = i < 40 ? { ...idle, dir: -1 } : idle;
      stepMatch(match, p1, p2);
      if (match.projectiles.length > 0 && match.projectiles[0].x > 640) break;
    }
    return { match };
  }

  // cover: a real fight, driven by the CPU on both sides, frozen the
  // moment a heavy hit lands so the spark and the damage number show.
  const match = buildMatch(true);
  match.phase = 'fight';
  match.phaseT = 0;
  const idle = { dir: 0, jump: false, block: false, light: false, heavy: false, special: false };
  let sparksSeen = 0;
  for (let i = 0; i < 1200; i += 1) {
    const before = match.sparks.length;
    const p1 = cpuDrive(match, 0, rng);
    const p2 = cpuDrive(match, 1, rng);
    stepMatch(match, p1, p2);
    if (match.sparks.length > before) {
      sparksSeen += 1;
      if (sparksSeen >= 3) break; // a few exchanges in, mid-fight
    }
    if (match.phase !== 'fight') break;
  }
  // Freeze mid-hitstop if we caught one, so the spark is at its brightest.
  if (match.hitstop > 0) match.hitstop = 2;
  return { match };
}

/**
 * A simple deterministic driver used only by the screenshot scenes: walk
 * into range, strike with a mix of light and heavy, block sometimes.
 * (The live CPU in main.js is the same idea with a live rng.)
 */
function cpuDrive(match, me, rng) {
  const foe = match.fighters[1 - me];
  const self = match.fighters[me];
  const idle = { dir: 0, jump: false, block: false, light: false, heavy: false, special: false };
  if (self.state === 'hit' || self.state === 'blockstun' || self.state === 'ko') return idle;
  const dist = Math.abs(foe.x - self.x);
  const dir = foe.x > self.x ? 1 : -1;
  if (foe.state === 'attack' && dist < 150 && rng() < 0.3) return { ...idle, block: true };
  if (dist > 105) return { ...idle, dir };
  const roll = rng();
  if (roll < 0.4) return { ...idle, light: true };
  if (roll < 0.6) return { ...idle, heavy: true };
  if (roll < 0.7 && self.meter >= 50) return { ...idle, special: true };
  if (roll < 0.8) return { ...idle, block: true };
  return { ...idle, dir: -dir };
}
