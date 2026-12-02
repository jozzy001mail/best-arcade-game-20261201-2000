// Deterministic screenshot scenes. Each one builds a fixed game state from a
// seeded world, steps it in fixed 1/60s slices, and leaves the renderer with a
// frame worth judging. The browser signals readiness with window.__shotReady.
import { W, H } from './config.js';
import { startGame, spawnEnemy, update, NO_SINK } from './world.js';

function stubInput(mouseX, mouseY, firing) {
  return {
    moveX: () => 0,
    moveY: () => 0,
    mouseX, mouseY,
    firing: () => firing,
  };
}

function step(world, frames, input) {
  for (let i = 0; i < frames; i++) update(world, 1 / 60, input, NO_SINK);
}

export function applyShot(world, name) {
  const rng = world.rng;
  if (!['title', 'play', 'boss', 'gameover'].includes(name)) name = 'title';
  if (name === 'title') {
    // Title screen over the drifting field. A few frames of star motion.
    step(world, 30, stubInput(W / 2, H / 3, false));
    return;
  }

  startGame(world, NO_SINK);
  // startGame opened wave 1; the scenes below rebuild the exact state they show.
  world.enemies = [];
  world.bullets = [];
  world.enemyBullets = [];
  world.shards = [];
  world.powerups = [];
  world.particles = [];
  world.floaters = [];
  world.banner = null;
  world.enemiesToSpawn = 0;

  if (name === 'play') {
    world.wave = 3;
    world.score = 2450;
    world.combo = 12;
    world.comboTimer = 2.4;
    world.multiplier = 2;
    world.kills = 31;
    world.lives = 3;
    world.player.x = W / 2 - 60;
    world.player.y = H - 150;
    world.player.angle = -Math.PI / 2.4;
    spawnEnemy(world, 'mote', 320, 180);
    spawnEnemy(world, 'mote', 760, 120);
    spawnEnemy(world, 'weaver', 560, 220);
    spawnEnemy(world, 'bulwark', 980, 150);
    spawnEnemy(world, 'stinger', 180, 260);
    spawnEnemy(world, 'mote', 1080, 300);
    // A spray of shards mid-flight and a fresh explosion.
    for (let i = 0; i < 8; i++) {
      world.shards.push({
        x: 480 + i * 36, y: 300 + (i % 3) * 26,
        vx: rng() * 60 - 30, vy: rng() * 40 - 20,
        life: 8, t: rng() * Math.PI * 2,
      });
    }
    world.powerups.push({ type: 'spread', x: 880, y: 420, vy: 70, t: 0.5 });
    step(world, 45, stubInput(900, 260, true));
    world.banner = { text: 'WAVE 3', sub: 'MOTE  ·  WEAVER  ·  STINGER  ·  BULWARK', timer: 1.6, duration: 2.2 };
  } else if (name === 'boss') {
    world.wave = 5;
    world.score = 8125;
    world.combo = 20;
    world.comboTimer = 2.8;
    world.multiplier = 3;
    world.kills = 74;
    world.lives = 2;
    world.player.x = W / 2 + 40;
    world.player.y = H - 130;
    world.player.angle = -Math.PI / 2;
    world.bossActive = true;
    spawnEnemy(world, 'boss', W / 2, 120);
    const boss = world.enemies[0];
    boss.entering = false;
    boss.t = 1.4;
    boss.hp = Math.floor(boss.maxHp * 0.62);
    spawnEnemy(world, 'mote', 300, 240);
    spawnEnemy(world, 'mote', 980, 200);
    spawnEnemy(world, 'weaver', 700, 300);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      world.enemyBullets.push({
        x: W / 2 + Math.cos(a) * 80, y: 200 + Math.sin(a) * 80,
        vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, radius: 7, life: 5,
      });
    }
    step(world, 30, stubInput(W / 2, 120, true));
  } else if (name === 'gameover') {
    world.wave = 7;
    world.score = 12450;
    world.best = 12450;
    world.combo = 0;
    world.multiplier = 1;
    world.bestCombo = 24;
    world.kills = 86;
    world.shardsCollected = 214;
    world.lives = 0;
    world.mode = 'gameover';
    world.player.alive = false;
    world.player.x = W / 2;
    world.player.y = H - 160;
    for (let i = 0; i < 26; i++) {
      world.particles.push({
        x: W / 2 + (rng() - 0.5) * 160, y: H - 160 + (rng() - 0.5) * 120,
        vx: (rng() - 0.5) * 120, vy: (rng() - 0.5) * 120,
        life: 0.9, maxLife: 0.9, color: '#4dffa6', size: 3,
      });
    }
    spawnEnemy(world, 'mote', 240, 140);
    spawnEnemy(world, 'weaver', 1040, 180);
    step(world, 12, stubInput(W / 2, H / 3, false));
  }
}
