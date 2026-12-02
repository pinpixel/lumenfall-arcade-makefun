// LUMENFALL renderer: every frame is drawn from world state with plain canvas
// vector shapes — gradient nebulae, a three-layer starfield, glowing crystal
// shards, the boss, particles and a big readable HUD (score at the top, hull
// lives in the corner, the wave number, a combo meter and the boss gauge).

import { COLORS, FIELD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const NEBULAE = [
  { x: 190, y: 130, r: 260, c: 'rgba(88, 60, 180, 0.20)' },
  { x: 790, y: 300, r: 300, c: 'rgba(16, 110, 150, 0.16)' },
  { x: 480, y: 480, r: 240, c: 'rgba(190, 60, 120, 0.12)' },
  { x: 700, y: 70, r: 170, c: 'rgba(50, 90, 200, 0.14)' },
];

function crystal(ctx, x, y, r, points, rot, fill, stroke) {
  ctx.beginPath();
  for (let i = 0; i < points; i += 1) {
    const a = rot + (i / points) * Math.PI * 2;
    const rr = i % 2 === 0 ? r : r * 0.62;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawBackground(ctx, world) {
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, '#0a0a1e');
  grad.addColorStop(0.55, '#0d1030');
  grad.addColorStop(1, '#070812');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  for (const n of NEBULAE) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, n.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }
  for (const star of world.stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(world.time * 2.2 + star.tw);
    ctx.globalAlpha = (0.25 + star.layer * 0.3) * twinkle;
    ctx.fillStyle = star.layer === 2 ? COLORS.starBright : COLORS.starDim;
    const s = 1 + star.layer;
    ctx.fillRect(star.x, star.y, s, s);
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, world) {
  const p = world.player;
  if (p.dead) return;
  if (p.shieldT > 0 && Math.floor(world.time * 14) % 2 === 0 && p.respawnT <= 0) {
    // Respawn flicker: draw at half strength on alternate beats.
    ctx.globalAlpha = 0.45;
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.tilt);
  // Engine flame.
  const flame = 12 + Math.sin(world.time * 31) * 4;
  ctx.beginPath();
  ctx.moveTo(-6, 13);
  ctx.lineTo(0, 13 + flame);
  ctx.lineTo(6, 13);
  ctx.closePath();
  ctx.fillStyle = '#ff9f43';
  ctx.fill();
  // Wings and hull.
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(7, 2);
  ctx.lineTo(19, 12);
  ctx.lineTo(8, 10);
  ctx.lineTo(4, 14);
  ctx.lineTo(-4, 14);
  ctx.lineTo(-8, 10);
  ctx.lineTo(-19, 12);
  ctx.lineTo(-7, 2);
  ctx.closePath();
  const hull = ctx.createLinearGradient(0, -17, 0, 14);
  hull.addColorStop(0, '#ffe9b0');
  hull.addColorStop(0.5, COLORS.ship);
  hull.addColorStop(1, '#e08e2b');
  ctx.fillStyle = hull;
  ctx.shadowColor = COLORS.ship;
  ctx.shadowBlur = 14;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(0, -3, 4.6, 0, 6.283);
  ctx.fillStyle = COLORS.shipCore;
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
  if (p.shieldUp || p.shieldT > 0) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 25 + Math.sin(world.time * 5) * 2, 0, 6.283);
    ctx.strokeStyle = 'rgba(100, 223, 223, 0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawEnemies(ctx, world) {
  for (const e of world.enemies) {
    const flash = e.flash > 0;
    if (e.kind === 'boss') {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(Math.sin(e.age * 0.7) * 0.16);
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 26;
      crystal(ctx, 0, 0, 66, 8, e.age * 0.24, flash ? '#ffffff' : '#3d2c07', '#ffd166');
      crystal(ctx, 0, 0, 44, 6, -e.age * 0.4, flash ? '#ffffff' : '#6e5410', '#ffe9b0');
      ctx.beginPath();
      ctx.arc(0, 0, 15 + Math.sin(e.age * 3) * 2.4, 0, 6.283);
      ctx.fillStyle = '#ff5d73';
      ctx.fill();
      ctx.restore();
      continue;
    }
    const palette = {
      shard: ['#57182e', COLORS.shard],
      weaver: ['#33194f', COLORS.weaver],
      splitter: ['#0f3550', COLORS.splitter],
      mini: ['#0f3550', COLORS.splitter],
      bulwark: ['#4d2708', COLORS.bulwark],
    }[e.kind];
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.rot + e.age * 0.5);
    ctx.shadowColor = palette[1];
    ctx.shadowBlur = 10;
    const points = e.kind === 'bulwark' ? 8 : e.kind === 'weaver' ? 5 : 6;
    crystal(ctx, 0, 0, e.radius, points, 0, flash ? '#ffffff' : palette[0], palette[1]);
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.3, 0, 6.283);
    ctx.fillStyle = palette[1];
    ctx.fill();
    ctx.restore();
    if (e.kind === 'bulwark' && e.hp < e.maxHp) {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(e.x - 26, e.y - e.radius - 12, 52, 5);
      ctx.fillStyle = COLORS.bulwark;
      ctx.fillRect(e.x - 26, e.y - e.radius - 12, 52 * (e.hp / e.maxHp), 5);
    }
  }
}

function drawPickupsAndShots(ctx, world) {
  // Light motes.
  for (const mote of world.motes) {
    const pulse = 1 + Math.sin(world.time * 6 + mote.phase) * 0.18;
    ctx.save();
    ctx.shadowColor = COLORS.mote;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(mote.x, mote.y, 7 * pulse, 0, 6.283);
    ctx.fillStyle = COLORS.mote;
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(mote.x, mote.y, 2.6, 0, 6.283);
    ctx.fillStyle = '#fffbe8';
    ctx.fill();
  }
  // Power-up badges.
  const badges = { tri: ['T', COLORS.bolt], rapid: ['R', COLORS.weaver], shield: ['S', COLORS.shield], life: ['+', COLORS.gold] };
  for (const drop of world.drops) {
    const [letter, color] = badges[drop.kind];
    ctx.save();
    ctx.translate(drop.x, drop.y);
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, 6.283);
    ctx.fillStyle = 'rgba(10, 12, 30, 0.9)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 0, 1);
    ctx.restore();
  }
  // Player bolts.
  ctx.save();
  ctx.shadowColor = COLORS.bolt;
  ctx.shadowBlur = 9;
  ctx.fillStyle = COLORS.bolt;
  for (const bolt of world.bolts) {
    ctx.save();
    ctx.translate(bolt.x, bolt.y);
    ctx.rotate(Math.atan2(bolt.vy, bolt.vx) + Math.PI / 2);
    ctx.fillRect(-2.2, -9, 4.4, 18);
    ctx.restore();
  }
  ctx.restore();
  // Enemy embers.
  ctx.save();
  ctx.shadowColor = COLORS.ember;
  ctx.shadowBlur = 10;
  ctx.fillStyle = COLORS.ember;
  for (const em of world.embers) {
    ctx.beginPath();
    ctx.arc(em.x, em.y, 5.4, 0, 6.283);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticlesAndPopups(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const pop of world.popups) {
    ctx.globalAlpha = Math.min(1, pop.life * 1.6);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;
}

export function drawShipIcon(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(5, 3);
  ctx.lineTo(11, 7);
  ctx.lineTo(0, 4);
  ctx.lineTo(-11, 7);
  ctx.lineTo(-5, 3);
  ctx.closePath();
  ctx.fillStyle = COLORS.ship;
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, world, hiScore) {
  ctx.textBaseline = 'alphabetic';
  // Score at the top, centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText('SCORE', FIELD.width / 2, 22);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(String(world.score).padStart(6, '0'), FIELD.width / 2, 52);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText(`BEST ${Math.max(hiScore, world.score).toString().padStart(6, '0')}`, FIELD.width / 2, 70);
  // Lives counted in the top-left corner.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText('HULL', 18, 22);
  for (let i = 0; i < Math.min(world.lives, 8); i += 1) drawShipIcon(ctx, 30 + i * 26, 42, 1);
  if (world.lives > 8) {
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`×${world.lives}`, 34 + 8 * 26, 47);
  }
  // Wave number, top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText('WAVE', FIELD.width - 18, 22);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(String(world.wave), FIELD.width - 18, 52);
  // Combo meter under the score.
  if (world.combo > 1) {
    const mult = world.multiplier;
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`COMBO ×${mult}`, FIELD.width / 2, 92);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.3)';
    ctx.fillRect(FIELD.width / 2 - 52, 98, 104, 4);
    ctx.fillStyle = COLORS.gold;
    ctx.fillRect(FIELD.width / 2 - 52, 98, 104 * Math.max(0, world.comboTimer / 2.6), 4);
  }
  // Boss gauge.
  if (world.boss) {
    const b = world.boss;
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.danger;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('— THE HOLLOW STAR —', FIELD.width / 2, FIELD.height - 26);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(FIELD.width / 2 - 190, FIELD.height - 20, 380, 8);
    ctx.fillStyle = COLORS.danger;
    ctx.fillRect(FIELD.width / 2 - 190, FIELD.height - 20, 380 * Math.max(0, b.hp / b.maxHp), 8);
  }
  // Active weapon timers, bottom-left.
  ctx.textAlign = 'left';
  ctx.font = '600 12px system-ui, sans-serif';
  let y = FIELD.height - 14;
  if (world.player.triT > 0) { ctx.fillStyle = COLORS.bolt; ctx.fillText(`TRI-BLASTER ${world.player.triT.toFixed(0)}s`, 16, y); y -= 16; }
  if (world.player.rapidT > 0) { ctx.fillStyle = COLORS.weaver; ctx.fillText(`RAPID FIRE ${world.player.rapidT.toFixed(0)}s`, 16, y); }
}

function panel(ctx, w, h) {
  const x = (FIELD.width - w) / 2;
  const y = (FIELD.height - h) / 2;
  ctx.fillStyle = 'rgba(7, 8, 22, 0.78)';
  ctx.strokeStyle = 'rgba(142, 246, 255, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
  return { x, y };
}

export function drawTitle(ctx, world, hiScore) {
  drawBackground(ctx, world);
  drawParticlesAndPopups(ctx, world);
  ctx.textAlign = 'center';
  ctx.save();
  ctx.shadowColor = COLORS.bolt;
  ctx.shadowBlur = 30;
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 74px system-ui, sans-serif';
  ctx.fillText('LUMENFALL', FIELD.width / 2, 178);
  ctx.restore();
  ctx.fillStyle = COLORS.gold;
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('Hold the last light. Shatter the shardstorm.', FIELD.width / 2, 216);
  // A hero shard and the ship face off under the title.
  crystal(ctx, FIELD.width / 2 - 120, 300, 34, 6, world.time * 0.6, '#57182e', COLORS.shard);
  crystal(ctx, FIELD.width / 2 + 120, 300, 26, 5, -world.time * 0.8, '#33194f', COLORS.weaver);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Move: WASD / arrows / mouse · Fire: hold SPACE or mouse', FIELD.width / 2, 372);
  ctx.fillText('Catch golden motes, chain combos, grab T / R / S power-ups', FIELD.width / 2, 398);
  ctx.fillText('Every 4th wave, the Hollow Star falls. Break it.', FIELD.width / 2, 424);
  if (Math.floor(world.time * 1.6) % 2 === 0) {
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', FIELD.width / 2, 472);
  }
  if (hiScore > 0) {
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(`BEST ${hiScore.toString().padStart(6, '0')}`, FIELD.width / 2, 506);
  }
}

export function drawPlay(ctx, world, hiScore) {
  drawBackground(ctx, world);
  drawPickupsAndShots(ctx, world);
  drawEnemies(ctx, world);
  drawShip(ctx, world);
  drawParticlesAndPopups(ctx, world);
  drawHud(ctx, world, hiScore);
  if (world.banner > 0 && !world.over) {
    ctx.globalAlpha = Math.min(1, world.banner);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(world.bossPending || world.wave % 4 === 0 ? `WAVE ${world.wave} — THE HOLLOW STAR` : `WAVE ${world.wave}`, FIELD.width / 2, 150);
    ctx.globalAlpha = 1;
  }
}

export function drawOver(ctx, world, hiScore) {
  drawPlay(ctx, world, hiScore);
  ctx.fillStyle = 'rgba(4, 4, 12, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const { y } = panel(ctx, 430, 252);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.danger;
  ctx.font = 'bold 42px system-ui, sans-serif';
  ctx.fillText('GAME OVER', FIELD.width / 2, y + 62);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', FIELD.width / 2, y + 102);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(String(world.score).padStart(6, '0'), FIELD.width / 2, y + 146);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Reached wave ${world.wave} · Best ${Math.max(hiScore, world.score).toString().padStart(6, '0')}`, FIELD.width / 2, y + 182);
  if (Math.floor(world.time * 1.6) % 2 === 0) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER TO FLY AGAIN', FIELD.width / 2, y + 220);
  }
}

export function drawPaused(ctx, world, hiScore) {
  drawPlay(ctx, world, hiScore);
  ctx.fillStyle = 'rgba(4, 4, 12, 0.5)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 38px system-ui, sans-serif';
  ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('P to resume · M to mute', FIELD.width / 2, FIELD.height / 2 + 34);
}
