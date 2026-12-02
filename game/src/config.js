// LUMENFALL — tuning constants and the palette. One place for every number the
// rest of the game reads, so the feel of the game can be tuned without hunting.

export const FIELD = { width: 960, height: 540 };

export const STEP = 1 / 120; // fixed simulation step, seconds

export const PLAYER = {
  radius: 13,
  speed: 342,
  fireDelay: 0.16,
  rapidDelay: 0.085,
  boltSpeed: 640,
  startLives: 3,
  respawnShield: 2.2,
};

export const COMBO = { window: 2.6, max: 9 };

export const COLORS = {
  ink: '#070812',
  starDim: '#8d97c9',
  starBright: '#e8ecff',
  ship: '#ffd166',
  shipCore: '#fff3d6',
  bolt: '#8ef6ff',
  mote: '#ffe66d',
  shard: '#ff5d8f',
  weaver: '#c77dff',
  bulwark: '#ff8c42',
  splitter: '#4cc9f0',
  ember: '#ff7847',
  shield: '#64dfdf',
  text: '#f4f6ff',
  textDim: '#aab3d6',
  accent: '#8ef6ff',
  danger: '#ff5d73',
  gold: '#ffd166',
};

// Wave recipe: how many of each shard kind a wave sends, and how fast they come.
export function waveRecipe(wave) {
  const boss = wave % 4 === 0;
  return {
    boss,
    shards: 6 + wave * 2,
    weavers: wave >= 2 ? 2 + wave : 0,
    splitters: wave >= 3 ? wave - 1 : 0,
    bulwarks: wave >= 3 ? Math.floor((wave - 1) / 2) : 0,
    spawnGap: Math.max(0.34, 0.92 - wave * 0.055),
    fallSpeed: 62 + wave * 9,
    emberRate: wave >= 4 ? Math.min(0.5, 0.14 + wave * 0.03) : 0,
  };
}

export const SCORE_VALUES = { shard: 100, weaver: 150, splitter: 120, bulwark: 400, boss: 5000, mote: 50 };
