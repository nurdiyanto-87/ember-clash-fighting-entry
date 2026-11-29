// Ember Clash — everything drawn: the dusk arena, the two fighters
// (a sleek ember fox and a bulky stone golem, drawn from code so their
// silhouettes never look alike), the HUD, the menus and the hit effects.
import { ARENA, FIGHTER, ROUND, STAGE, VIEW } from './config.js';
import { attackPhase } from './fighters.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The dusk arena: gradient sky, low sun, two mountain ridges, torches
 * with live flames, and a stone floor. The stage stays dark and flat so
 * the fighters always read against it. */
export function drawStage(ctx, frame) {
  const { width, height } = VIEW;
  const sky = ctx.createLinearGradient(0, 0, 0, ARENA.groundY);
  sky.addColorStop(0, STAGE.skyTop);
  sky.addColorStop(0.55, STAGE.skyMid);
  sky.addColorStop(1, STAGE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, ARENA.groundY);

  // Low sun with a soft halo.
  const sunX = 640;
  const sunY = 430;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255, 179, 71, 0.85)');
  halo.addColorStop(1, 'rgba(255, 179, 71, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = STAGE.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 58, 0, Math.PI * 2);
  ctx.fill();

  // Mountain ridges, far then near.
  ctx.fillStyle = STAGE.mountainFar;
  ctx.beginPath();
  ctx.moveTo(0, ARENA.groundY);
  ctx.lineTo(0, 470); ctx.lineTo(180, 380); ctx.lineTo(340, 460);
  ctx.lineTo(520, 360); ctx.lineTo(700, 470); ctx.lineTo(900, 390);
  ctx.lineTo(1080, 470); ctx.lineTo(1280, 400); ctx.lineTo(1280, ARENA.groundY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = STAGE.mountainNear;
  ctx.beginPath();
  ctx.moveTo(0, ARENA.groundY);
  ctx.lineTo(0, 520); ctx.lineTo(220, 470); ctx.lineTo(430, 540);
  ctx.lineTo(640, 480); ctx.lineTo(860, 545); ctx.lineTo(1060, 480);
  ctx.lineTo(1280, 535); ctx.lineTo(1280, ARENA.groundY);
  ctx.closePath();
  ctx.fill();

  // Stone floor with flagstones and cracks.
  const floor = ctx.createLinearGradient(0, ARENA.floorTop, 0, height);
  floor.addColorStop(0, STAGE.floorTop);
  floor.addColorStop(1, STAGE.floorBottom);
  ctx.fillStyle = floor;
  ctx.fillRect(0, ARENA.floorTop, width, height - ARENA.floorTop);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i += 1) {
    const x = 70 + i * 140;
    ctx.beginPath();
    ctx.moveTo(x, ARENA.floorTop + 6);
    ctx.lineTo(x - 18, height);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 660);
  ctx.lineTo(width, 652);
  ctx.stroke();

  // Torches at both ends; flames flicker with the frame counter.
  drawTorch(ctx, 96, frame);
  drawTorch(ctx, 1184, frame);
}

function drawTorch(ctx, x, frame) {
  const flick = Math.sin(frame * 0.23 + x) * 3;
  ctx.fillStyle = '#3a2415';
  ctx.fillRect(x - 5, ARENA.groundY - 96, 10, 96);
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(x - 11, ARENA.groundY - 104, 22, 12);
  const flame = ctx.createRadialGradient(x, ARENA.groundY - 122 + flick, 2, x, ARENA.groundY - 122 + flick, 26);
  flame.addColorStop(0, '#fff3b0');
  flame.addColorStop(0.5, STAGE.torchFlame);
  flame.addColorStop(1, 'rgba(255, 90, 20, 0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.ellipse(x, ARENA.groundY - 122 + flick, 14, 22 + flick, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Draw one fighter. Pose comes from its state: walk bob, crouch, jump
 * tuck, attack reach, hit recoil, block guard, KO slump. */
export function drawFighter(ctx, f, frame) {
  const d = f.def;
  const dir = f.facing;
  const ground = f.y;
  const crouch = f.state === 'block' || f.state === 'blockstun';
  const ko = f.state === 'ko';
  const hit = f.state === 'hit';
  const bob = f.state === 'walk' ? Math.sin(frame * 0.35) * 3 : 0;
  const lean = hit ? -dir * 10 : f.state === 'attack' ? dir * 6 : 0;
  const squash = crouch ? 0.72 : f.state === 'jump' ? 1.06 : 1;
  const bodyH = (crouch ? FIGHTER.crouchHeight : FIGHTER.height) * squash;
  const topY = ground - bodyH + bob * 0.3;
  const cx = f.x + lean;

  ctx.save();
  // Flash white for a few frames after taking a clean hit.
  if (hit && f.stateT < 5) ctx.globalAlpha = 0.85;

  if (ko) {
    drawKoBody(ctx, cx, ground, d, dir);
    ctx.restore();
    return;
  }

  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, ARENA.groundY + 8, 44, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (d.id === 'ember') drawEmber(ctx, cx, topY, bodyH, ground, dir, f, frame);
  else drawBoulder(ctx, cx, topY, bodyH, ground, dir, f, frame);

  ctx.restore();
}

function drawEmber(ctx, cx, topY, bodyH, ground, dir, f, frame) {
  const d = f.def;
  const legSwing = f.state === 'walk' ? Math.sin(frame * 0.35) * 10 : 0;
  const phase = attackPhase(f);

  // Tail: a sweeping flame-tipped tail behind the fox.
  ctx.strokeStyle = d.colorDark;
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - dir * 14, ground - 62);
  ctx.quadraticCurveTo(cx - dir * 58, ground - 84, cx - dir * 52, ground - 118 + Math.sin(frame * 0.12) * 4);
  ctx.stroke();
  ctx.fillStyle = d.accent;
  ctx.beginPath();
  ctx.arc(cx - dir * 52, ground - 118 + Math.sin(frame * 0.12) * 4, 9, 0, Math.PI * 2);
  ctx.fill();

  // Legs.
  ctx.strokeStyle = d.colorDark;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(cx - 10, ground - 52); ctx.lineTo(cx - 12 + legSwing, ground - 2);
  ctx.moveTo(cx + 10, ground - 52); ctx.lineTo(cx + 12 - legSwing, ground - 2);
  ctx.stroke();

  // Body: sleek torso.
  ctx.fillStyle = d.color;
  roundRect(ctx, cx - 20, topY + 34, 40, bodyH - 86, 16);
  ctx.fill();
  // Cream belly.
  ctx.fillStyle = d.colorLight;
  roundRect(ctx, cx - 12 + dir * 4, topY + 44, 22, bodyH - 96, 10);
  ctx.fill();

  // Back arm (guard) and front arm; the front arm extends on attacks.
  const reach = phase === 'active' ? 46 : phase === 'startup' ? 18 : 0;
  const punchY = topY + 62;
  ctx.strokeStyle = d.colorDark;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(cx - dir * 12, topY + 56); ctx.lineTo(cx - dir * 30, punchY + 6);
  ctx.stroke();
  ctx.strokeStyle = d.color;
  ctx.beginPath();
  ctx.moveTo(cx + dir * 10, topY + 56);
  ctx.lineTo(cx + dir * (30 + reach), punchY);
  ctx.stroke();
  // Fist: a small ember paw, glowing on heavy/special.
  ctx.fillStyle = f.attack && f.attack.kind !== 'light' ? d.accent : d.colorLight;
  ctx.beginPath();
  ctx.arc(cx + dir * (34 + reach), punchY, 9, 0, Math.PI * 2);
  ctx.fill();

  // Head with pointed ears.
  const headY = topY + 16;
  ctx.fillStyle = d.color;
  ctx.beginPath();
  ctx.moveTo(cx - 18, headY + 6); ctx.lineTo(cx - 22, headY - 26); ctx.lineTo(cx - 4, headY - 8);
  ctx.moveTo(cx + 18, headY + 6); ctx.lineTo(cx + 22, headY - 26); ctx.lineTo(cx + 4, headY - 8);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, headY + 8, 21, 0, Math.PI * 2);
  ctx.fill();
  // Muzzle + nose, eye.
  ctx.fillStyle = d.colorLight;
  ctx.beginPath();
  ctx.ellipse(cx + dir * 12, headY + 16, 10, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c0f08';
  ctx.beginPath();
  ctx.arc(cx + dir * 20, headY + 14, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c0f08';
  ctx.beginPath();
  ctx.arc(cx + dir * 7, headY + 4, 3, 0, Math.PI * 2);
  ctx.fill();

  // Block guard: a translucent ember shield in front.
  if (f.state === 'block' || f.state === 'blockstun') drawGuard(ctx, cx + dir * 30, ground - 90, d.accent);
}

function drawBoulder(ctx, cx, topY, bodyH, ground, dir, f, frame) {
  const d = f.def;
  const legSwing = f.state === 'walk' ? Math.sin(frame * 0.3) * 6 : 0;
  const phase = attackPhase(f);

  // Legs: short stone pillars.
  ctx.fillStyle = d.colorDark;
  ctx.fillRect(cx - 20, ground - 46, 16, 46);
  ctx.fillRect(cx + 4, ground - 46, 16, 46);
  if (legSwing) {
    ctx.fillStyle = d.color;
    ctx.fillRect(cx - 20 + legSwing, ground - 46, 16, 46);
  }

  // Torso: a wide slab of rock with cracks.
  ctx.fillStyle = d.color;
  roundRect(ctx, cx - 30, topY + 38, 60, bodyH - 84, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 14, topY + 60); ctx.lineTo(cx - 4, topY + 78); ctx.lineTo(cx - 16, topY + 92);
  ctx.moveTo(cx + 18, topY + 66); ctx.lineTo(cx + 8, topY + 84);
  ctx.stroke();
  // Glowing core in the chest.
  const pulse = 0.7 + Math.sin(frame * 0.08) * 0.3;
  ctx.fillStyle = d.accent;
  ctx.globalAlpha = pulse;
  ctx.beginPath();
  ctx.arc(cx, topY + 78, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Shoulders: heavy rock pads.
  ctx.fillStyle = d.colorDark;
  ctx.beginPath();
  ctx.arc(cx - 26, topY + 48, 15, 0, Math.PI * 2);
  ctx.arc(cx + 26, topY + 48, 15, 0, Math.PI * 2);
  ctx.fill();

  // Arms: the front arm is a huge fist that swings far on attacks.
  const reach = phase === 'active' ? 52 : phase === 'startup' ? 20 : 0;
  const punchY = topY + 66;
  ctx.strokeStyle = d.colorDark;
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - dir * 22, topY + 52); ctx.lineTo(cx - dir * 40, punchY + 10);
  ctx.stroke();
  ctx.strokeStyle = d.color;
  ctx.beginPath();
  ctx.moveTo(cx + dir * 20, topY + 52);
  ctx.lineTo(cx + dir * (36 + reach), punchY);
  ctx.stroke();
  ctx.fillStyle = d.colorLight;
  ctx.beginPath();
  ctx.arc(cx + dir * (42 + reach), punchY, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = d.colorDark;
  ctx.beginPath();
  ctx.arc(cx + dir * (42 + reach), punchY, 8, 0, Math.PI * 2);
  ctx.fill();

  // Head: a small flat-topped rock with glowing eyes.
  ctx.fillStyle = d.color;
  roundRect(ctx, cx - 17, topY - 2, 34, 34, 6);
  ctx.fill();
  ctx.fillStyle = d.colorDark;
  ctx.fillRect(cx - 17, topY - 6, 34, 8);
  ctx.fillStyle = d.accent;
  ctx.beginPath();
  ctx.arc(cx - dir * 2 - 7, topY + 14, 3.5, 0, Math.PI * 2);
  ctx.arc(cx - dir * 2 + 7, topY + 14, 3.5, 0, Math.PI * 2);
  ctx.fill();

  if (f.state === 'block' || f.state === 'blockstun') drawGuard(ctx, cx + dir * 34, ground - 90, d.accent);
}

function drawGuard(ctx, x, y, color) {
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(x, y, 12, 46, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.15;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, 12, 46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawKoBody(ctx, cx, ground, d, dir) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, ARENA.groundY + 8, 52, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(cx, ground - 18);
  ctx.rotate(dir * 0.12);
  ctx.fillStyle = d.colorDark;
  roundRect(ctx, -58, -16, 116, 32, 14);
  ctx.fill();
  ctx.fillStyle = d.color;
  ctx.beginPath();
  ctx.arc(58, -6, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Projectiles: Ember's fireball, Boulder's hurled rock. */
export function drawProjectiles(ctx, projectiles) {
  for (const p of projectiles) {
    if (p.dead) continue;
    if (p.owner === 0) {
      const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.size);
      g.addColorStop(0, '#fff3b0');
      g.addColorStop(0.5, '#ff7a2f');
      g.addColorStop(1, 'rgba(255, 60, 10, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#7d8aa0';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4c586e';
      ctx.beginPath();
      ctx.arc(p.x - 5, p.y - 4, p.size * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7ef0c1';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Hit sparks and floating damage numbers. */
export function drawEffects(ctx, sparks, numbers) {
  for (const s of sparks) {
    for (const p of s.parts) {
      const life = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = life;
      ctx.fillStyle = s.blocked ? '#8fd8ff' : s.heavy ? '#ffd23f' : '#ffb347';
      ctx.beginPath();
      ctx.arc(p.x, p.y, s.heavy ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = 'center';
  for (const n of numbers) {
    const life = Math.max(0, n.life / n.maxLife);
    ctx.globalAlpha = life;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = n.blocked ? '#8fd8ff' : '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 4;
    ctx.strokeText(String(n.text), n.x, n.y);
    ctx.fillText(String(n.text), n.x, n.y);
  }
  ctx.globalAlpha = 1;
}

/** Health bars, names, round pips, timer and meter bars. */
export function drawHud(ctx, match) {
  const { fighters, round, timerFrames, phase } = match;
  const barW = 460;
  const barH = 24;
  const y = 26;

  // Player 1 bar (left, drains right-to-left visually from the right edge).
  drawHealthBar(ctx, 40, y, barW, barH, fighters[0], false);
  // Player 2 bar (right).
  drawHealthBar(ctx, VIEW.width - 40 - barW, y, barW, barH, fighters[1], true);

  // Names + round pips.
  ctx.textAlign = 'left';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(fighters[0].def.name, 44, y + barH + 28);
  ctx.fillStyle = fighters[0].def.accent;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(fighters[0].def.title, 44, y + barH + 48);
  drawPips(ctx, 44, y + barH + 62, fighters[0].wins, ROUND.winsToTake, fighters[0].def.accent);

  ctx.textAlign = 'right';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(fighters[1].def.name, VIEW.width - 44, y + barH + 28);
  ctx.fillStyle = fighters[1].def.accent;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(fighters[1].def.title, VIEW.width - 44, y + barH + 48);
  drawPips(ctx, VIEW.width - 44, y + barH + 62, fighters[1].wins, ROUND.winsToTake, fighters[1].def.accent);

  // Timer in the middle.
  const seconds = Math.max(0, Math.ceil(timerFrames / 60));
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillStyle = seconds <= 10 && phase === 'fight' ? '#ff5a4e' : '#ffffff';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 6;
  ctx.strokeText(String(seconds), VIEW.width / 2, 62);
  ctx.fillText(String(seconds), VIEW.width / 2, 62);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#e8dcc8';
  ctx.fillText(`ROUND ${round}`, VIEW.width / 2, 84);

  // Meter bars at the bottom corners.
  drawMeter(ctx, 40, VIEW.height - 34, barW * 0.7, fighters[0], false);
  drawMeter(ctx, VIEW.width - 40 - barW * 0.7, VIEW.height - 34, barW * 0.7, fighters[1], true);
}

function drawHealthBar(ctx, x, y, w, h, f, flip) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 8);
  ctx.fill();
  const frac = Math.max(0, f.hp / f.def.hp);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  if (frac > 0.5) { grad.addColorStop(0, '#7ee081'); grad.addColorStop(1, '#2f9e44'); }
  else if (frac > 0.25) { grad.addColorStop(0, '#ffd23f'); grad.addColorStop(1, '#e08a00'); }
  else { grad.addColorStop(0, '#ff7a5c'); grad.addColorStop(1, '#c92a1e'); }
  ctx.fillStyle = grad;
  if (flip) {
    roundRect(ctx, x + w * (1 - frac), y, w * frac, h, 6);
  } else {
    roundRect(ctx, x, y, w * frac, h, 6);
  }
  ctx.fill();
  // Ghost of recent damage (white chunk that shrinks after the bar).
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  const ghost = Math.max(0, (f.displayHp ?? f.hp) - f.hp);
  if (ghost > 0.5) {
    const gw = (ghost / f.def.hp) * w;
    if (flip) roundRect(ctx, x + w * (1 - frac) - gw, y, gw, h, 6);
    else roundRect(ctx, x + w * frac, y, gw, h, 6);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 6);
  ctx.stroke();
}

function drawPips(ctx, x, y, wins, needed, color) {
  for (let i = 0; i < needed; i += 1) {
    ctx.beginPath();
    ctx.arc(x + i * 22, y, 8, 0, Math.PI * 2);
    if (i < wins) {
      ctx.fillStyle = color;
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function drawMeter(ctx, x, y, w, f, flip) {
  const h = 12;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 6);
  ctx.fill();
  const frac = f.meter / 100;
  ctx.fillStyle = frac >= 0.5 ? f.def.accent : '#8a7f74';
  if (flip) roundRect(ctx, x + w * (1 - frac), y, w * frac, h, 5);
  else roundRect(ctx, x, y, w * frac, h, 5);
  ctx.fill();
  ctx.textAlign = flip ? 'right' : 'left';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = frac >= 0.5 ? f.def.accent : '#cfc4b8';
  ctx.fillText(frac >= 0.5 ? 'SPECIAL READY' : 'METER', flip ? x + w : x, y - 6);
}

/** Big centre banner text with a dark outline. */
export function banner(ctx, text, sub, color) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.lineWidth = 10;
  ctx.strokeText(text, VIEW.width / 2, 300);
  ctx.fillStyle = color || '#ffffff';
  ctx.fillText(text, VIEW.width / 2, 300);
  if (sub) {
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.strokeText(sub, VIEW.width / 2, 348);
    ctx.fillStyle = '#ffe9c9';
    ctx.fillText(sub, VIEW.width / 2, 348);
  }
}

/** Title screen: game name, fighters, controls, CPU toggle. */
export function drawTitle(ctx, cpuMode, bestText) {
  ctx.fillStyle = 'rgba(20, 10, 30, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.font = 'bold 96px system-ui, sans-serif';
  const grad = ctx.createLinearGradient(0, 130, 0, 230);
  grad.addColorStop(0, '#ffd23f');
  grad.addColorStop(1, '#ff5a2a');
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 12;
  ctx.strokeText('EMBER CLASH', VIEW.width / 2, 210);
  ctx.fillStyle = grad;
  ctx.fillText('EMBER CLASH', VIEW.width / 2, 210);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9c9';
  ctx.fillText('A two-player fighting game — the Ember Fox vs the Stone Golem', VIEW.width / 2, 252);

  // The two fighters facing off under the title.
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffc46b';
  ctx.fillText('EMBER — the Ember Fox', 380, 300);
  ctx.fillStyle = '#aab6c8';
  ctx.fillText('BOULDER — the Stone Golem', 900, 300);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('VS', VIEW.width / 2, 300);

  // Controls, two columns.
  ctx.textAlign = 'left';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PLAYER 1 — EMBER', 300, 380);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#e8dcc8';
  ctx.fillText('A / D — move      W — jump      S — block', 300, 408);
  ctx.fillText('F — light punch      G — heavy kick', 300, 434);
  ctx.fillText('H — special (needs half a meter)', 300, 460);

  ctx.textAlign = 'right';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PLAYER 2 — BOULDER', 980, 380);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#e8dcc8';
  ctx.fillText('← / → — move      ↑ — jump      ↓ — block', 980, 408);
  ctx.fillText('K — light punch      L — heavy kick', 980, 434);
  ctx.fillText('; — special (needs half a meter)', 980, 460);

  ctx.textAlign = 'center';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = cpuMode ? '#7ef0c1' : '#ffd23f';
  ctx.fillText(cpuMode ? '▶  Press ENTER — fight the CPU as Ember' : '▶  Press ENTER — two players, one keyboard', VIEW.width / 2, 530);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cfc4b8';
  ctx.fillText('C — toggle CPU opponent      M — mute      Best of 3 rounds, 60 seconds each', VIEW.width / 2, 566);
  if (bestText) {
    ctx.fillStyle = '#ffe9c9';
    ctx.fillText(bestText, VIEW.width / 2, 596);
  }
}

/** Match-end screen: the winner's name, the score, and how to play again. */
export function drawMatchEnd(ctx, match) {
  const winner = match.fighters[match.winner];
  const loser = match.fighters[1 - match.winner];
  ctx.fillStyle = 'rgba(20, 10, 30, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = winner.def.accent;
  ctx.fillText(`${winner.def.name} WINS THE MATCH`, VIEW.width / 2, 250);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${winner.wins} — ${loser.wins} rounds · ${winner.hitsLanded} hits landed · ${winner.damageDealt} damage dealt`, VIEW.width / 2, 296);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#e8dcc8';
  ctx.fillText('Press R for a rematch, or ENTER to return to the title screen.', VIEW.width / 2, 340);
  ctx.fillStyle = '#cfc4b8';
  ctx.fillText('Ember Clash — a two-player fighting game. No characters, art or music were borrowed from any other game.', VIEW.width / 2, 380);
}
