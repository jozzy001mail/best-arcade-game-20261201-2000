// NEON HARVEST — configuration. All tuning lives here so the balance can be
// read (and tweaked) in one place. No imports: every other module reads this.
export const W = 1280;
export const H = 720;

export const PLAYER = {
  radius: 16,
  accel: 2400,
  maxSpeed: 420,
  drag: 3.2, // per-second velocity damping
  fireRate: 8, // shots per second
  rapidFireRate: 14,
  bulletSpeed: 640,
  bulletRadius: 5,
  lives: 3,
  invulnSeconds: 2.2,
  respawnX: W / 2,
  respawnY: H - 110,
};

export const ENEMIES = {
  mote: { radius: 14, hp: 1, speed: 95, score: 50, shards: 2, color: '#ff5d8f' },
  weaver: { radius: 16, hp: 2, speed: 120, score: 100, shards: 3, color: '#ffb347' },
  stinger: { radius: 12, hp: 1, speed: 185, score: 150, shards: 3, color: '#c86bff' },
  bulwark: { radius: 30, hp: 6, speed: 38, score: 300, shards: 6, color: '#5df2ff' },
};

export const BOSS = {
  radius: 62,
  baseHp: 110,
  hpPerWave: 22,
  speed: 70,
  score: 5000,
  color: '#ff3d5e',
};

// Wave n fields this many enemies (plus the boss on every 5th wave).
export function waveBudget(n) {
  return 6 + 3 * n;
}

// Which enemy types may appear on wave n.
export function waveMix(n) {
  const mix = ['mote'];
  if (n >= 2) mix.push('weaver');
  if (n >= 3) mix.push('stinger');
  if (n >= 4) mix.push('bulwark');
  return mix;
}

export const SHARD = {
  value: 25,
  radius: 8,
  magnetRadius: 110,
  magnetSpeed: 340,
  lifeSeconds: 9,
  comboWindowSeconds: 3,
  maxMultiplier: 8,
};

export const POWERUPS = {
  spreadSeconds: 12,
  rapidSeconds: 10,
  dropChance: 0.12,
  lifeChance: 0.02, // of drops
  fallSpeed: 70,
  radius: 15,
};

export const COLORS = {
  bgTop: '#0a0618',
  bgBottom: '#160a2e',
  player: '#4dffa6',
  bullet: '#ffe66d',
  shard: '#7df9ff',
  text: '#f4f6ff',
  dim: '#9aa3c7',
  danger: '#ff3d5e',
  gold: '#ffd166',
};

export const POINTS = {
  waveClearBonusPerWave: 500,
  // Breather between a wave clear and the next wave's banner.
  waveClearBreatherSeconds: 2.4,
};
