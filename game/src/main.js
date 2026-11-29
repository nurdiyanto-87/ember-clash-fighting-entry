// Ember Clash — boot, the fixed-step game loop, and the match flow:
// title → round intro → fight → round end → next round or match end.
// The match object is the single source of truth the renderer reads.
import { ARENA, FIGHTER, ROUND, VIEW } from './config.js';
import { makeRng } from './random.js';
import {
  bindInput, endFrame, injectKey, readMenu, readPlayer, releaseKey,
  P1_KEYS, P2_KEYS,
} from './input.js';
import {
  createFighter, knockOut, resetForRound, separateBodies, stepFighter,
} from './fighters.js';
import {
  makeSpark, resolveStrike, spawnProjectile, stepProjectiles,
} from './combat.js';
import { ensureAudio, sfx, toggleMute } from './audio.js';
import {
  SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, banner, drawEffects, drawFighter,
  drawHud, drawMatchEnd, drawProjectiles, drawStage, drawTitle,
} from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const statusEl = document.getElementById('status');

const PHASE = {
  TITLE: 'title', INTRO: 'intro', FIGHT: 'fight', ROUND_END: 'roundEnd', MATCH_END: 'matchEnd',
};

/** Build a fresh match: two fighters, round 1, full timer. */
export function createMatch(cpuMode) {
  return {
    cpuMode,
    fighters: [
      createFighter(0, 400, 1),
      createFighter(1, 880, -1),
    ],
    round: 1,
    phase: PHASE.TITLE,
    phaseT: 0,
    timerFrames: ROUND.seconds * 60,
    winner: -1, // round winner index
    matchWinner: -1,
    roundEndReason: '',
    hitstop: 0,
    shake: 0,
    sparks: [],
    numbers: [],
    projectiles: [],
    rng: makeRng(20261129),
    frame: 0,
    muted: false,
    screen: SCREEN_TITLE,
    bestText: '',
  };
}

let match = createMatch(false);
let cpuTimer = 0; // CPU thinks every few frames

/** Start a match from the title screen. */
function startMatch(cpuMode) {
  match = createMatch(cpuMode);
  match.phase = PHASE.INTRO;
  match.phaseT = 0;
  match.screen = SCREEN_PLAY;
  sfx('round');
  announce('Round 1. Fight!');
}

/** Set the fighters up for a new round. */
function startRound(m) {
  resetForRound(m.fighters[0], 400, 1);
  resetForRound(m.fighters[1], 880, -1);
  m.timerFrames = ROUND.seconds * 60;
  m.phase = PHASE.INTRO;
  m.phaseT = 0;
  m.projectiles = [];
  m.sparks = [];
  m.numbers = [];
  sfx('round');
  announce(`Round ${m.round}. Fight!`);
}

/** End the current round: record the winner and move on or finish. */
function endRound(m, winnerIndex, reason) {
  const winner = m.fighters[winnerIndex];
  const loser = m.fighters[1 - winnerIndex];
  winner.wins += 1;
  m.winner = winnerIndex;
  m.roundEndReason = reason;
  m.phase = PHASE.ROUND_END;
  m.phaseT = 0;
  knockOut(loser);
  sfx('ko');
  announce(`${winner.def.name} takes round ${m.round} — ${reason}.`);
  if (winner.wins >= ROUND.winsToTake) {
    m.matchWinner = winnerIndex;
  }
}

/** Simple CPU brain: walk into range, strike, block sometimes, jump rarely. */
function cpuIntent(me, foe, rng) {
  const dist = Math.abs(foe.x - me.x);
  const dir = foe.x > me.x ? 1 : -1;
  const intent = { dir: 0, jump: false, block: false, light: false, heavy: false, special: false };
  // Block when the foe is mid-swing close by.
  if (foe.state === 'attack' && dist < 140 && rng() < 0.35) {
    intent.block = true;
    return intent;
  }
  if (dist > 110) {
    intent.dir = dir;
    if (rng() < 0.02) intent.jump = true;
  } else {
    const roll = rng();
    if (roll < 0.45) intent.light = true;
    else if (roll < 0.65) intent.heavy = true;
    else if (roll < 0.75 && me.meter >= FIGHTER.specialCost) intent.special = true;
    else if (roll < 0.85) intent.block = true;
    else intent.dir = -dir; // step back to bait
  }
  return intent;
}

/** One fixed 60 fps step of the match, given both players' intents. */
export function stepMatch(m, p1, p2) {
  m.frame += 1;
  if (m.phase === PHASE.TITLE || m.phase === PHASE.MATCH_END) return;

  if (m.phase === PHASE.INTRO) {
    m.phaseT += 1;
    if (m.phaseT >= ROUND.introFrames) {
      m.phase = PHASE.FIGHT;
      m.phaseT = 0;
      sfx('count');
    }
    return;
  }

  if (m.phase === PHASE.ROUND_END) {
    m.phaseT += 1;
    decayEffects(m);
    if (m.phaseT >= ROUND.endFrames) {
      if (m.matchWinner >= 0) {
        m.phase = PHASE.MATCH_END;
        m.phaseT = 0;
        m.screen = SCREEN_OVER;
        sfx('win');
        announce(`${m.fighters[m.matchWinner].def.name} wins the match.`);
      } else {
        m.round += 1;
        startRound(m);
      }
    }
    return;
  }

  // PHASE.FIGHT — hit-stop freezes the world but the frame counter moves.
  if (m.hitstop > 0) {
    m.hitstop -= 1;
    return;
  }

  // Timer.
  m.timerFrames -= 1;
  if (m.timerFrames <= 0) {
    m.timerFrames = 0;
    const [a, b] = m.fighters;
    if (a.hp === b.hp) {
      // A drawn round: replay it, nobody scores.
      m.phase = PHASE.ROUND_END;
      m.phaseT = 0;
      m.roundEndReason = 'DRAW';
      sfx('ko');
      return;
    }
    endRound(m, a.hp > b.hp ? 0 : 1, 'TIME UP');
    return;
  }

  // Step both fighters.
  const events = [];
  events.push(...stepFighter(m.fighters[0], p1, m.fighters[1]));
  events.push(...stepFighter(m.fighters[1], p2, m.fighters[0]));
  separateBodies(m.fighters[0], m.fighters[1]);

  // Specials spawn a projectile at the end of their startup.
  for (let i = 0; i < 2; i += 1) {
    const f = m.fighters[i];
    if (f.state === 'attack' && f.attack && f.attack.kind === 'special'
      && f.stateT === 13 && !f.attack.projectileSpawned) {
      f.attack.projectileSpawned = true;
      m.projectiles.push(spawnProjectile(i, f));
      events.push('special');
    }
  }

  // Strikes connect.
  for (let i = 0; i < 2; i += 1) {
    const hit = resolveStrike(m.fighters[i], m.fighters[1 - i]);
    if (hit) applyHit(m, hit);
  }
  for (const hit of stepProjectiles(m.projectiles, m.fighters)) applyHit(m, hit);
  m.projectiles = m.projectiles.filter((p) => !p.dead);

  // Sounds for movement events.
  for (const e of events) {
    if (e === 'jump') sfx('jump');
    else if (e === 'land') sfx('land');
    else if (e === 'light' || e === 'heavy') sfx(e);
    else if (e === 'special') sfx('special');
  }

  // Health-bar ghost: displayHp chases hp so recent damage shows white.
  for (const f of m.fighters) {
    if (f.displayHp === undefined) f.displayHp = f.hp;
    f.displayHp += (f.hp - f.displayHp) * 0.06;
    if (Math.abs(f.displayHp - f.hp) < 0.5) f.displayHp = f.hp;
  }

  decayEffects(m);

  // Round end by KO.
  for (let i = 0; i < 2; i += 1) {
    if (m.fighters[i].hp <= 0 && m.phase === PHASE.FIGHT) {
      endRound(m, 1 - i, 'K.O.');
      return;
    }
  }
}

/** Apply a landed hit/block: spark, damage number, hit-stop, shake, sound. */
function applyHit(m, hit) {
  const move = hit.kind === 'special' ? { hitstop: 8 } : hit.kind === 'heavy' ? { hitstop: 6 } : { hitstop: 3 };
  m.sparks.push(makeSpark(hit.x, hit.y, hit.kind, hit.type === 'block'));
  m.numbers.push({
    text: hit.type === 'block' ? `-${hit.damage}` : `-${hit.damage}`,
    x: hit.x, y: hit.y - 30,
    life: 30, maxLife: 30, blocked: hit.type === 'block',
  });
  m.hitstop = hit.type === 'block' ? 2 : move.hitstop;
  if (hit.kind === 'heavy' || hit.kind === 'special') m.shake = hit.kind === 'special' ? 9 : 6;
  sfx(hit.type === 'block' ? 'block' : 'hit');
}

/** Age sparks, damage numbers and screen shake by one frame. */
function decayEffects(m) {
  for (const s of m.sparks) {
    s.life -= 1;
    for (const p of s.parts) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.25;
      p.life -= 1;
    }
  }
  m.sparks = m.sparks.filter((s) => s.life > 0);
  for (const n of m.numbers) {
    n.y -= 1.2;
    n.life -= 1;
  }
  m.numbers = m.numbers.filter((n) => n.life > 0);
  if (m.shake > 0) m.shake -= 1;
}

/** Draw the whole frame for the current phase. */
function render() {
  ctx.save();
  if (match.shake > 0) {
    ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
  }
  drawStage(ctx, match.frame);
  if (match.phase === PHASE.TITLE) {
    drawTitle(ctx, match.cpuMode, match.bestText);
  } else {
    drawProjectiles(ctx, match.projectiles);
    // Draw the fighter further back first so they overlap correctly.
    const order = match.fighters[0].y <= match.fighters[1].y
      ? [match.fighters[0], match.fighters[1]]
      : [match.fighters[1], match.fighters[0]];
    for (const f of order) drawFighter(ctx, f, match.frame);
    drawEffects(ctx, match.sparks, match.numbers);
    drawHud(ctx, match);
    if (match.phase === PHASE.INTRO) {
      banner(ctx, `ROUND ${match.round}`, match.phaseT < 40 ? 'Get ready…' : 'FIGHT!', '#ffd23f');
    } else if (match.phase === PHASE.ROUND_END) {
      if (match.roundEndReason === 'DRAW') banner(ctx, 'DRAW', 'Round replayed', '#ffffff');
      else banner(ctx, match.roundEndReason, `${match.fighters[match.winner].def.name} takes the round`, '#ff5a4e');
    } else if (match.phase === PHASE.MATCH_END) {
      drawMatchEnd(ctx, match);
    }
  }
  ctx.restore();
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

/** One frame of the live loop: read input, step, render, clear the queue. */
function frame() {
  const menu = readMenu();
  if (menu.mute) {
    match.muted = toggleMute();
    announce(match.muted ? 'Sound muted.' : 'Sound on.');
  }
  if (match.phase === PHASE.TITLE) {
    if (menu.cpuToggle) {
      match.cpuMode = !match.cpuMode;
      sfx('select');
    }
    if (menu.start) {
      ensureAudio();
      startMatch(match.cpuMode);
    }
  } else if (match.phase === PHASE.MATCH_END) {
    if (menu.restart) {
      startMatch(match.cpuMode);
    } else if (menu.start || menu.back) {
      match = createMatch(match.cpuMode);
      match.bestText = match.bestText || '';
      sfx('select');
    }
  }

  let p1 = { dir: 0, jump: false, block: false, light: false, heavy: false, special: false };
  let p2 = { dir: 0, jump: false, block: false, light: false, heavy: false, special: false };
  if (match.phase === PHASE.FIGHT || match.phase === PHASE.INTRO) {
    p1 = readPlayer(P1_KEYS);
    if (match.cpuMode) {
      cpuTimer += 1;
      if (cpuTimer % 4 === 0) {
        match.cpuIntent = cpuIntent(match.fighters[1], match.fighters[0], match.rng);
      }
      p2 = match.cpuIntent ?? { dir: 0, jump: false, block: false, light: false, heavy: false, special: false };
    } else {
      p2 = readPlayer(P2_KEYS);
    }
  }
  try {
    stepMatch(match, p1, p2);
  } catch (err) {
    // A bug in one frame must never freeze the game: log it and keep going.
    console.error('Ember Clash: frame step failed', err);
  }
  render();
  endFrame();
  requestAnimationFrame(frame);
}

// ---- boot ----
bindInput();
canvas.addEventListener('pointerdown', () => {
  ensureAudio();
  if (match.phase === PHASE.TITLE) startMatch(match.cpuMode);
});

// Deterministic screenshot scenes: ?shot=cover|title|special|ko (+&seed=N).
// A shot scene plays the real rules forward from a seeded state and then
// freezes the render loop, so the screenshot is one exact frame.
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) {
  const seed = Number(params.get('seed') ?? 7);
  const staged = stageShot(shotName, seed);
  match = staged.match;
  render();
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}

// Test hooks for the headless play-test (not part of the game itself).
window.__ember = {
  get match() { return match; },
  startMatch,
  stepMatch,
  createMatch,
  injectKey,
  releaseKey,
  setCpuMode(on) { match.cpuMode = on; },
  cpuIntent,
  get screen() { return match.screen; },
};
window.__ready = true;
