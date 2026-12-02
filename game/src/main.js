// LUMENFALL bootstrap: canvas setup, the screen state machine (title, play,
// paused, game over), the fixed-step loop, sound dispatch, and the ?shot=
// screenshot mode the maker uses to capture the entry's screenshots.

import { FIELD, STEP } from './config.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { World, EV_BIGBOOM, EV_BOOM, EV_HURT, EV_MOTE, EV_OVER, EV_PICKUP, EV_SHOOT, EV_WAVE } from './world.js';
import { drawOver, drawPaused, drawPlay, drawTitle, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
canvas.width = FIELD.width;
canvas.height = FIELD.height;

const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed') || 0);

function loadBest() {
  try { return Number(localStorage.getItem('lumenfall-best') || 0) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { localStorage.setItem('lumenfall-best', String(value)); } catch { /* offline file: best is session-only */ }
}

const sound = new Sound();
let best = loadBest();

// ---- Screenshot mode: stage one deterministic frame and hold it. ----
if (params.has('shot')) {
  const world = new World(seedParam || 7);
  const { screen } = stageShot(params.get('shot'), world);
  if (screen === SCREEN_TITLE) drawTitle(ctx, world, best);
  else if (screen === SCREEN_OVER) drawOver(ctx, world, best);
  else drawPlay(ctx, world, best);
  status.textContent = `LUMENFALL screenshot scene ${params.get('shot')}: score ${world.score}, wave ${world.wave}, lives ${world.lives}.`;
  window.__shotDone = true;
} else {
  playGame();
}

function playGame() {
  const input = new Input(canvas, FIELD);
  let world = new World((Math.random() * 1e9) >>> 0);
  let screen = SCREEN_TITLE;
  let paused = false;
  let last = performance.now();
  let acc = 0;

  const announce = (text) => { status.textContent = text; };

  function startRun() {
    world = new World((Math.random() * 1e9) >>> 0);
    screen = SCREEN_PLAY;
    paused = false;
    sound.unlock();
    announce('LUMENFALL started. Wave 1.');
  }

  function drainFx() {
    for (const fx of world.fx) {
      if (fx === EV_SHOOT) sound.shoot();
      else if (fx === EV_BOOM) sound.boom();
      else if (fx === EV_BIGBOOM) sound.bigBoom();
      else if (fx === EV_HURT) sound.hurt();
      else if (fx === EV_PICKUP) sound.pickup();
      else if (fx === EV_MOTE) sound.mote();
      else if (fx === EV_WAVE) { sound.waveClear(); announce(`Wave ${world.wave}.`); }
      else if (fx === EV_OVER) {
        sound.gameOver();
        if (world.score > best) { best = world.score; saveBest(best); }
        screen = SCREEN_OVER;
        announce(`Game over. Final score ${world.score}, reached wave ${world.wave}. Press Enter to fly again.`);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    acc += dt;

    const pressed = input.pressed;
    if (screen === SCREEN_TITLE && (pressed.has('Enter') || input.pointerDown)) startRun();
    else if (screen === SCREEN_OVER && pressed.has('Enter')) startRun();
    else if (screen === SCREEN_PLAY) {
      if (pressed.has('KeyP') || pressed.has('Escape')) paused = !paused;
      if (pressed.has('KeyM')) sound.toggleMute();
    }
    if (pressed.has('KeyM') && screen === SCREEN_TITLE) sound.toggleMute();

    while (acc >= STEP) {
      acc -= STEP;
      if (screen === SCREEN_PLAY && !paused) {
        world.step(STEP, input.read());
        drainFx();
        if (world.over) screen = SCREEN_OVER;
      } else {
        // Title and game-over worlds idle: stars drift, particles settle.
        world.time += STEP;
        for (const star of world.stars) {
          star.y += STEP * (14 + star.layer * 22);
          if (star.y > FIELD.height) { star.y = -2; star.x = Math.random() * FIELD.width; }
        }
        for (const pt of world.particles) { pt.x += pt.vx * STEP; pt.y += pt.vy * STEP; pt.life -= STEP; }
        world.particles = world.particles.filter((pt) => pt.life > 0);
      }
    }
    input.endFrame();

    if (screen === SCREEN_TITLE) drawTitle(ctx, world, best);
    else if (screen === SCREEN_OVER) drawOver(ctx, world, best);
    else if (paused) drawPaused(ctx, world, best);
    else drawPlay(ctx, world, best);
  }
  requestAnimationFrame(frame);
}
