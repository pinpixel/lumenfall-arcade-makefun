// LUMENFALL world simulation: the ship, the shard swarms, the Hollow Star boss,
// power-ups, motes, particles and scoring. Pure fixed-step logic with a seeded
// random source — the renderer only reads this state, and a screenshot scene is
// just this simulation stepped forward under an autopilot.

import { COMBO, FIELD, PLAYER, SCORE_VALUES, waveRecipe } from './config.js';
import { makeRandom, range } from './random.js';

export const EV_SHOOT = 'shoot';
export const EV_BOOM = 'boom';
export const EV_BIGBOOM = 'bigboom';
export const EV_HURT = 'hurt';
export const EV_PICKUP = 'pickup';
export const EV_MOTE = 'mote';
export const EV_WAVE = 'wave';
export const EV_OVER = 'over';

const ENEMY_STYLE = {
  shard: { radius: 17, hp: 1 },
  weaver: { radius: 16, hp: 2 },
  splitter: { radius: 19, hp: 2 },
  mini: { radius: 10, hp: 1 },
  bulwark: { radius: 30, hp: 7 },
  boss: { radius: 64, hp: 70 },
};

export class World {
  constructor(seed = 1) {
    this.next = makeRandom(seed);
    this.reset();
  }

  reset() {
    this.time = 0;
    this.score = 0;
    this.lives = PLAYER.startLives;
    this.wave = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.shake = 0;
    this.banner = 0;
    this.over = false;
    this.won = false;
    this.fx = [];
    this.enemies = [];
    this.bolts = [];
    this.embers = [];
    this.motes = [];
    this.drops = [];
    this.particles = [];
    this.popups = [];
    this.player = {
      x: FIELD.width / 2, y: FIELD.height - 84, cooldown: 0,
      shieldT: 0, shieldUp: false, triT: 0, rapidT: 0, dead: false, respawnT: 0, tilt: 0,
    };
    this.stars = [];
    for (let layer = 0; layer < 3; layer += 1) {
      const count = [70, 46, 26][layer];
      for (let i = 0; i < count; i += 1) {
        this.stars.push({ x: this.next() * FIELD.width, y: this.next() * FIELD.height, layer, tw: this.next() * 6.28 });
      }
    }
    this.startWave(1);
  }

  get multiplier() {
    return Math.min(COMBO.max, 1 + Math.floor(this.combo / 4));
  }

  startWave(wave) {
    this.wave = wave;
    const recipe = waveRecipe(wave);
    this.queue = [];
    const add = (kind, n) => { for (let i = 0; i < n; i += 1) this.queue.push(kind); };
    if (recipe.boss) {
      add('shard', recipe.shards);
      add('weaver', recipe.weavers);
      this.bossPending = true;
    } else {
      add('shard', recipe.shards);
      add('weaver', recipe.weavers);
      add('splitter', recipe.splitters);
      add('bulwark', recipe.bulwarks);
      this.bossPending = false;
    }
    // Shuffle the spawn order so kinds interleave.
    for (let i = this.queue.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.next() * (i + 1));
      [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]];
    }
    this.spawnTimer = 0.4;
    this.spawnGap = recipe.spawnGap;
    this.fallSpeed = recipe.fallSpeed;
    this.emberRate = recipe.emberRate;
    this.banner = 2.2;
    this.boss = null;
  }

  spawnEnemy(kind) {
    const style = ENEMY_STYLE[kind];
    const enemy = {
      kind,
      x: range(this.next, 50, FIELD.width - 50),
      y: -40,
      vx: 0,
      vy: range(this.next, 0.85, 1.2) * this.fallSpeed * (kind === 'bulwark' ? 0.42 : 1),
      radius: style.radius,
      hp: style.hp + (kind === 'boss' ? this.wave * 6 : 0),
      maxHp: style.hp + (kind === 'boss' ? this.wave * 6 : 0),
      seedPhase: this.next() * 6.28,
      age: 0,
      fireTimer: range(this.next, 1.2, 2.4),
      rot: range(this.next, -0.6, 0.6),
    };
    if (kind === 'boss') { enemy.y = -90; enemy.vy = 46; this.boss = enemy; }
    this.enemies.push(enemy);
  }

  explode(x, y, color, count, speed = 190) {
    for (let i = 0; i < count; i += 1) {
      const a = this.next() * 6.283;
      const s = range(this.next, 30, speed);
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: range(this.next, 0.3, 0.8), maxLife: 0.8, color, size: range(this.next, 1.5, 3.6) });
    }
  }

  popup(x, y, text, color = '#ffe66d') {
    this.popups.push({ x, y, text, color, life: 0.9 });
  }

  addScore(kind, x, y) {
    const gained = SCORE_VALUES[kind] * this.multiplier;
    this.score += gained;
    this.popup(x, y, `+${gained}`, kind === 'boss' ? '#ffd166' : '#e8ecff');
  }

  killEnemy(enemy) {
    const colors = { shard: '#ff5d8f', weaver: '#c77dff', splitter: '#4cc9f0', mini: '#4cc9f0', bulwark: '#ff8c42', boss: '#ffd166' };
    this.explode(enemy.x, enemy.y, colors[enemy.kind], enemy.kind === 'boss' ? 90 : enemy.kind === 'bulwark' ? 34 : 16, enemy.kind === 'boss' ? 320 : 200);
    this.fx.push(enemy.kind === 'boss' || enemy.kind === 'bulwark' ? EV_BIGBOOM : EV_BOOM);
    if (enemy.kind === 'boss') {
      this.shake = Math.max(this.shake, 14);
      this.addScore('boss', enemy.x, enemy.y);
      this.boss = null;
    } else {
      this.addScore(enemy.kind === 'mini' ? 'splitter' : enemy.kind, enemy.x, enemy.y);
    }
    this.combo += 1;
    this.comboTimer = COMBO.window;
    if (enemy.kind === 'splitter') {
      for (const dx of [-16, 16]) {
        const mini = { kind: 'mini', x: enemy.x + dx, y: enemy.y, vx: dx * 3.4, vy: enemy.vy * 1.5, radius: 10, hp: 1, maxHp: 1, seedPhase: this.next() * 6.28, age: 0, fireTimer: 9, rot: 0 };
        this.enemies.push(mini);
      }
    }
    // Power-up drops: roughly one kill in eight, weighted away from extra lives.
    if (enemy.kind !== 'mini' && this.next() < 0.12) {
      const roll = this.next();
      const kind = roll < 0.34 ? 'tri' : roll < 0.62 ? 'rapid' : roll < 0.9 ? 'shield' : 'life';
      this.drops.push({ kind, x: enemy.x, y: enemy.y, vy: 92, age: 0 });
    }
    enemy.hp = 0;
  }

  hitPlayer() {
    const p = this.player;
    if (p.dead || p.shieldT > 0) return;
    if (p.shieldUp) {
      p.shieldUp = false;
      p.shieldT = 1.2;
      this.explode(p.x, p.y, '#64dfdf', 18, 170);
      this.fx.push(EV_BOOM);
      return;
    }
    this.lives -= 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.shake = Math.max(this.shake, 11);
    this.explode(p.x, p.y, '#ffd166', 42, 260);
    this.fx.push(EV_HURT);
    if (this.lives <= 0) {
      p.dead = true;
      this.over = true;
      this.fx.push(EV_OVER);
    } else {
      p.dead = true;
      p.respawnT = 1.1;
    }
  }

  step(dt, intent) {
    this.time += dt;
    this.fx.length = 0;
    const p = this.player;
    if (this.banner > 0) this.banner -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 26);

    for (const star of this.stars) {
      star.y += dt * (14 + star.layer * 22);
      if (star.y > FIELD.height) { star.y = -2; star.x = this.next() * FIELD.width; }
    }

    if (p.dead && !this.over) {
      p.respawnT -= dt;
      if (p.respawnT <= 0) {
        p.dead = false;
        p.x = FIELD.width / 2; p.y = FIELD.height - 84;
        p.shieldT = PLAYER.respawnShield;
      }
    }

    if (!p.dead && !this.over) {
      // Movement: keys set a direction; a pointer steers toward itself.
      let mx = intent.moveX || 0;
      let my = intent.moveY || 0;
      if (intent.pointer) {
        const dx = intent.pointer.x - p.x;
        const dy = intent.pointer.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 6) { mx = dx / dist; my = dy / dist; }
      }
      const len = Math.hypot(mx, my) || 1;
      p.x += (mx / len) * PLAYER.speed * dt * (Math.abs(mx) > 0 || Math.abs(my) > 0 ? 1 : 0);
      p.y += (my / len) * PLAYER.speed * dt * (Math.abs(mx) > 0 || Math.abs(my) > 0 ? 1 : 0);
      p.x = Math.min(FIELD.width - 20, Math.max(20, p.x));
      p.y = Math.min(FIELD.height - 18, Math.max(150, p.y));
      p.tilt = Math.max(-0.4, Math.min(0.4, (intent.moveX || 0) * 0.3 + (intent.pointer ? (intent.pointer.x - p.x) * 0.001 : 0)));

      if (p.shieldT > 0) p.shieldT -= dt;
      if (p.triT > 0) p.triT -= dt;
      if (p.rapidT > 0) p.rapidT -= dt;
      p.cooldown -= dt;
      if (intent.firing && p.cooldown <= 0) {
        p.cooldown = p.rapidT > 0 ? PLAYER.rapidDelay : PLAYER.fireDelay;
        const angles = p.triT > 0 ? [-0.17, 0, 0.17] : [0];
        for (const a of angles) {
          this.bolts.push({ x: p.x + Math.sin(a) * 10, y: p.y - 14, vx: Math.sin(a) * PLAYER.boltSpeed, vy: -Math.cos(a) * PLAYER.boltSpeed });
        }
        this.fx.push(EV_SHOOT);
      }
      // Engine sparks.
      if (this.next() < 0.55) {
        this.particles.push({ x: p.x + range(this.next, -4, 4), y: p.y + 16, vx: range(this.next, -12, 12), vy: range(this.next, 60, 120), life: 0.3, maxLife: 0.3, color: '#ffb347', size: 2 });
      }
    }

    // Spawning.
    if (this.queue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = this.spawnGap * range(this.next, 0.7, 1.3);
        this.spawnEnemy(this.queue.pop());
      }
    } else if (!this.bossPending && !this.boss && this.enemies.length === 0 && !this.over) {
      this.fx.push(EV_WAVE);
      this.startWave(this.wave + 1);
    }
    if (this.bossPending && this.queue.length === 0 && !this.boss) {
      this.spawnEnemy('boss');
      this.bossPending = false;
    }
    // Motes drift down on their own schedule: catch them for bonus light.
    if (this.next() < dt * 0.55) {
      this.motes.push({ x: range(this.next, 30, FIELD.width - 30), y: -16, vy: range(this.next, 52, 84), phase: this.next() * 6.28 });
    }

    this.stepBolts(dt);
    this.stepEnemies(dt);
    this.stepEmbers(dt);
    this.stepPickups(dt);

    // Combo decay.
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    // Particles and popups.
    for (const pt of this.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    for (const pop of this.popups) { pop.y -= dt * 44; pop.life -= dt; }
    this.popups = this.popups.filter((pop) => pop.life > 0);
  }

  stepBolts(dt) {
    for (const bolt of this.bolts) { bolt.x += bolt.vx * dt; bolt.y += bolt.vy * dt; }
    this.bolts = this.bolts.filter((b) => b.y > -24 && b.x > -24 && b.x < FIELD.width + 24);
    for (const bolt of this.bolts) {
      for (const enemy of this.enemies) {
        if (enemy.hp <= 0) continue;
        const dx = bolt.x - enemy.x;
        const dy = bolt.y - enemy.y;
        if (dx * dx + dy * dy < (enemy.radius + 5) * (enemy.radius + 5)) {
          const hitX = bolt.x;
          const hitY = bolt.y;
          bolt.y = -999;
          enemy.hp -= 1;
          enemy.flash = 0.08;
          this.explode(hitX, hitY, '#8ef6ff', 3, 90);
          if (enemy.hp <= 0) this.killEnemy(enemy);
          break;
        }
      }
    }
    this.bolts = this.bolts.filter((b) => b.y > -24);
    this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  stepEnemies(dt) {
    const p = this.player;
    for (const e of this.enemies) {
      e.age += dt;
      if (e.flash > 0) e.flash -= dt;
      if (e.kind === 'boss') {
        if (e.y < 118) { e.y += e.vy * dt; }
        else {
          e.x = FIELD.width / 2 + Math.sin(e.age * 0.55 + e.seedPhase) * 250;
          e.fireTimer -= dt;
          if (e.fireTimer <= 0) {
            e.fireTimer = Math.max(0.62, 1.15 - this.wave * 0.03);
            const burst = 10 + Math.floor(this.wave / 2);
            for (let i = 0; i < burst; i += 1) {
              const a = (i / burst) * 6.283 + e.age;
              this.embers.push({ x: e.x + Math.cos(a) * 40, y: e.y + Math.sin(a) * 40, vx: Math.cos(a) * 128, vy: Math.sin(a) * 128 + 42 });
            }
            // One aimed shot at the ship keeps the player moving.
            const dx = p.x - e.x; const dy = p.y - e.y; const d = Math.hypot(dx, dy) || 1;
            this.embers.push({ x: e.x, y: e.y + 30, vx: (dx / d) * 210, vy: (dy / d) * 210 });
          }
        }
        continue;
      }
      e.y += e.vy * dt;
      if (e.kind === 'weaver') e.x += Math.sin(e.age * 3.4 + e.seedPhase) * 130 * dt;
      if (e.kind === 'shard') e.x += Math.sin(e.age * 1.7 + e.seedPhase) * 26 * dt;
      if (e.kind === 'mini') e.x += e.vx * dt;
      e.x = Math.min(FIELD.width - 16, Math.max(16, e.x));
      if (e.kind === 'bulwark') {
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && this.emberRate > 0) {
          e.fireTimer = range(this.next, 1.6, 2.6);
          const dx = p.x - e.x; const dy = p.y - e.y; const d = Math.hypot(dx, dy) || 1;
          this.embers.push({ x: e.x, y: e.y + 20, vx: (dx / d) * 168, vy: (dy / d) * 168 });
        }
      }
      if (e.y > FIELD.height + 44) { e.hp = 0; continue; }
      // Collision with the ship: a raised respawn shield shatters what it
      // touches; anything else costs the ship (hitPlayer reads the shields).
      if (!p.dead && !this.over) {
        const dx = e.x - p.x; const dy = e.y - p.y;
        const reach = e.radius + PLAYER.radius + (p.shieldT > 0 ? 6 : -3);
        if (dx * dx + dy * dy < reach * reach) {
          e.hp = 0;
          if (p.shieldT > 0) this.killEnemySilent(e);
          else {
            this.explode(e.x, e.y, '#ff5d8f', 14, 180);
            this.hitPlayer();
          }
        }
      }
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  killEnemySilent(e) {
    this.explode(e.x, e.y, '#64dfdf', 12, 160);
    this.addScore(e.kind === 'mini' ? 'splitter' : e.kind, e.x, e.y);
    if (this.boss === e) this.boss = null;
  }

  stepEmbers(dt) {
    const p = this.player;
    for (const em of this.embers) { em.x += em.vx * dt; em.y += em.vy * dt; }
    this.embers = this.embers.filter((em) => em.y < FIELD.height + 20 && em.y > -30 && em.x > -30 && em.x < FIELD.width + 30);
    if (p.dead || this.over) return;
    for (const em of this.embers) {
      const dx = em.x - p.x; const dy = em.y - p.y;
      if (dx * dx + dy * dy < (PLAYER.radius + 6) * (PLAYER.radius + 6)) {
        em.y = 9999;
        this.hitPlayer();
        if (this.over) break;
      }
    }
    this.embers = this.embers.filter((em) => em.y < 9000);
  }

  stepPickups(dt) {
    const p = this.player;
    for (const mote of this.motes) { mote.y += mote.vy * dt; mote.x += Math.sin(this.time * 2 + mote.phase) * 14 * dt; }
    this.motes = this.motes.filter((m) => m.y < FIELD.height + 20);
    for (const drop of this.drops) { drop.y += drop.vy * dt; drop.age += dt; }
    this.drops = this.drops.filter((d) => d.y < FIELD.height + 24);
    if (p.dead || this.over) return;
    for (const mote of this.motes) {
      const dx = mote.x - p.x; const dy = mote.y - p.y;
      if (dx * dx + dy * dy < (PLAYER.radius + 13) * (PLAYER.radius + 13)) {
        mote.y = 9999;
        this.score += SCORE_VALUES.mote * this.multiplier;
        this.combo += 1;
        this.comboTimer = COMBO.window;
        this.popup(mote.x, mote.y, `+${SCORE_VALUES.mote * this.multiplier}`, '#ffe66d');
        this.fx.push(EV_MOTE);
      }
    }
    this.motes = this.motes.filter((m) => m.y < 9000);
    for (const drop of this.drops) {
      const dx = drop.x - p.x; const dy = drop.y - p.y;
      if (dx * dx + dy * dy < (PLAYER.radius + 15) * (PLAYER.radius + 15)) {
        drop.y = 9999;
        if (drop.kind === 'tri') { p.triT = 12; this.popup(drop.x, drop.y, 'TRI-BLASTER', '#8ef6ff'); }
        if (drop.kind === 'rapid') { p.rapidT = 10; this.popup(drop.x, drop.y, 'RAPID FIRE', '#c77dff'); }
        if (drop.kind === 'shield') { p.shieldUp = true; this.popup(drop.x, drop.y, 'AEGIS SHIELD', '#64dfdf'); }
        if (drop.kind === 'life') { this.lives += 1; this.popup(drop.x, drop.y, '+1 HULL', '#ffd166'); }
        this.fx.push(EV_PICKUP);
      }
    }
    this.drops = this.drops.filter((d) => d.y < 9000);
  }
}
