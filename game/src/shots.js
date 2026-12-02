// Screenshot scenes behind ?shot=action|boss|title|over. Each scene steps the
// real simulation forward from a fresh world under an autopilot, so a frame is
// exactly what a short game looks like, and a given seed always gives the same
// frame. The autopilot aims under the lowest shard, keeps out of ember lanes,
// and dives for motes when the sky is clear.

import { FIELD, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** How dangerous standing at x is over the next half second: embers and shards
 * projected forward, the closer the pass the worse the score. */
function dangerAt(world, x) {
  const p = world.player;
  let danger = 0;
  for (const em of world.embers) {
    for (const t of [0.15, 0.3, 0.45]) {
      const ex = em.x + em.vx * t;
      const ey = em.y + em.vy * t;
      const d = Math.hypot(ex - x, ey - p.y);
      if (d < 64) danger += (64 - d) * 2;
    }
  }
  for (const e of world.enemies) {
    for (const t of [0.35, 0.75]) {
      const ey = e.y + e.vy * t;
      const d = Math.hypot(e.x - x, ey - p.y);
      const reach = e.radius + 56;
      if (d < reach) danger += (reach - d) * 1.6;
    }
  }
  return danger;
}

export function autopilot(world, reckless = false) {
  const p = world.player;
  // Aim: sit under the boss, else under the lowest shard so bolts land.
  let aim = null;
  for (const e of world.enemies) {
    if (e.kind === 'boss') { aim = e; break; }
    if (!aim || e.y > aim.y) aim = e;
  }
  let want = aim ? aim.x : FIELD.width / 2;
  if (!reckless) {
    // Motes are worth a detour when the lane is clear.
    if (dangerAt(world, p.x) < 4) {
      for (const mote of world.motes) {
        if (mote.y > 60 && mote.y < p.y - 20) { want = mote.x; break; }
      }
    }
    // Of the reachable lanes, keep the aim but refuse a dangerous one.
    let bestX = want;
    let bestScore = Infinity;
    for (const candidate of [want, p.x - 170, p.x - 85, p.x, p.x + 85, p.x + 170]) {
      const x = Math.max(30, Math.min(FIELD.width - 30, candidate));
      const score = dangerAt(world, x) * 3 + Math.abs(x - want) * 0.06 + Math.abs(x - p.x) * 0.012;
      if (score < bestScore) { bestScore = score; bestX = x; }
    }
    want = bestX;
  }
  return { moveX: 0, moveY: 0, firing: true, pointer: { x: want, y: FIELD.height - 96 } };
}

function run(world, seconds, pilot) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, pilot(world));
    if (world.over) break;
  }
}

/**
 * Set `world` to the named scene and return which screen to draw over it.
 * Scenes: action (wave 3, mid-fight), boss (the Hollow Star, wave 4),
 * title, and over (a reckless pilot flies the hull into the storm).
 */
export function stageShot(name, world) {
  if (name === 'boss') {
    world.startWave(4);
    // Trim the escort so the Hollow Star takes the stage while the ship is
    // still fresh, then fight it for a few seconds so the frame lands
    // mid-barrage with the boss gauge up.
    world.queue.length = Math.min(world.queue.length, 6);
    let guard = 0;
    while (!world.boss && guard < 30 && !world.over) { run(world, 1, (w) => autopilot(w)); guard += 1; }
    run(world, 6.5, (w) => autopilot(w));
    return { screen: SCREEN_PLAY };
  }
  if (name === 'over') {
    world.startWave(5);
    run(world, 300, (w) => autopilot(w, true));
    run(world, 0.4, () => ({ moveX: 0, moveY: 0, firing: false, pointer: null }));
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY };
  }
  if (name === 'title') {
    // Idle the world without playing it: stars drift, nothing spawns.
    for (let i = 0; i < 1.5 / STEP; i += 1) {
      world.time += STEP;
      for (const star of world.stars) {
        star.y += STEP * (14 + star.layer * 22);
        if (star.y > FIELD.height) star.y = -2;
      }
    }
    return { screen: SCREEN_TITLE };
  }
  // action: the cover — wave 3 at its densest, combo running. Play in short
  // slices and hold the first crowded frame, so the cover shows a real fight.
  world.startWave(3);
  run(world, 11, (w) => autopilot(w));
  for (let slice = 0; slice < 60 && !world.over; slice += 1) {
    if (world.enemies.length >= 9 && world.combo >= 4) break;
    run(world, 0.25, (w) => autopilot(w));
  }
  return { screen: SCREEN_PLAY };
}
