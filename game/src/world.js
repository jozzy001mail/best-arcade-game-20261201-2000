// NEON HARVEST — pure simulation. No DOM, no canvas, no AudioContext here:
// main.js renders this state and wires the sound sink. Deterministic for a
// fixed seed and fixed dt steps, so the screenshot driver and the Node tests
// can replay it exactly.
import {
  W, H, PLAYER, ENEMIES, BOSS, SHARD, POWERUPS, POINTS,
  waveBudget, waveMix,
} from './config.js';
import { makeRng, range, pick, chance, clamp, dist2, angleTo } from './random.js';

export const NO_SINK = {
  shoot() {}, explosion() {}, pickup() {}, powerup() {}, hit() {},
  waveClear() {}, boss() {}, gameOver() {}, click() {},
};

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    rng,
    seed,
    mode: 'title', // title | playing | gameover
    paused: false,
    time: 0,
    score: 0,
    best: 0,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    bestCombo: 0,
    lives: PLAYER.lives,
    wave: 0,
    kills: 0,
    shardsCollected: 0,
    enemiesToSpawn: 0,
    spawnTimer: 0,
    bossActive: false,
    banner: null, // { text, sub, timer, duration }
    shake: 0,
    player: null,
    bullets: [],
    enemyBullets: [],
    enemies: [],
    shards: [],
    powerups: [],
    particles: [],
    floaters: [],
    stars: [],
    decor: [],
  };
  // Parallax starfield, fixed by the seed.
  for (let i = 0; i < 130; i++) {
    world.stars.push({
      x: rng() * W, y: rng() * H,
      layer: 1 + Math.floor(rng() * 3),
      size: range(rng, 0.6, 2.2),
      tw: range(rng, 0, Math.PI * 2),
    });
  }
  // Title-screen drifters: decorative enemies that never collide.
  for (let i = 0; i < 7; i++) {
    world.decor.push({
      type: pick(rng, ['mote', 'weaver', 'bulwark']),
      x: range(rng, 80, W - 80), y: range(rng, 90, H - 160),
      phase: range(rng, 0, Math.PI * 2), speed: range(rng, 12, 30),
    });
  }
  resetPlayer(world);
  return world;
}

function resetPlayer(world) {
  world.player = {
    x: PLAYER.respawnX, y: PLAYER.respawnY,
    vx: 0, vy: 0, angle: -Math.PI / 2,
    alive: true, shield: false,
    fireTimer: 0, invulnUntil: 0,
    spreadUntil: 0, rapidUntil: 0,
  };
}

export function startGame(world, sink = NO_SINK) {
  world.mode = 'playing';
  world.paused = false;
  world.score = 0;
  world.combo = 0;
  world.comboTimer = 0;
  world.multiplier = 1;
  world.bestCombo = 0;
  world.lives = PLAYER.lives;
  world.wave = 0;
  world.kills = 0;
  world.shardsCollected = 0;
  world.bossActive = false;
  world.bullets = [];
  world.enemyBullets = [];
  world.enemies = [];
  world.shards = [];
  world.powerups = [];
  world.particles = [];
  world.floaters = [];
  world.shake = 0;
  resetPlayer(world);
  nextWave(world, sink);
}

function nextWave(world, sink) {
  world.wave += 1;
  const isBoss = world.wave % 5 === 0;
  world.enemiesToSpawn = isBoss ? 4 : waveBudget(world.wave);
  world.spawnTimer = 0.6;
  world.bossActive = isBoss;
  if (isBoss) {
    spawnEnemy(world, 'boss', W / 2, -90);
    world.banner = {
      text: 'WAVE ' + world.wave,
      sub: 'THE STAR MAW AWAKENS',
      timer: 2.6, duration: 2.6,
    };
    sink.boss();
  } else {
    world.banner = {
      text: 'WAVE ' + world.wave,
      sub: waveMix(world.wave).map((t) => t.toUpperCase()).join('  ·  '),
      timer: 2.2, duration: 2.2,
    };
  }
}

export function spawnEnemy(world, type, x, y) {
  const rng = world.rng;
  if (type === 'boss') {
    world.enemies.push({
      type, x, y, vx: 0, vy: 60,
      radius: BOSS.radius,
      hp: BOSS.baseHp + BOSS.hpPerWave * world.wave,
      maxHp: BOSS.baseHp + BOSS.hpPerWave * world.wave,
      score: BOSS.score, shards: 14,
      t: 0, phase: rng() * Math.PI * 2,
      fireTimer: 2.5, spawnTimer: 4,
      entering: true,
    });
    return;
  }
  const def = ENEMIES[type];
  world.enemies.push({
    type, x, y,
    vx: 0, vy: def.speed,
    radius: def.radius, hp: def.hp, maxHp: def.hp,
    score: def.score, shards: def.shards,
    t: 0, phase: range(rng, 0, Math.PI * 2),
    baseX: x, fireTimer: range(rng, 1.5, 3),
    spin: range(rng, -1.5, 1.5),
  });
}

function spawnShards(world, x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = world.rng() * Math.PI * 2;
    const sp = range(world.rng, 40, 170);
    world.shards.push({
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      life: SHARD.lifeSeconds, t: world.rng() * Math.PI * 2,
    });
  }
}

function burst(world, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = world.rng() * Math.PI * 2;
    const sp = range(world.rng, speed * 0.3, speed);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: range(world.rng, 0.3, 0.8), maxLife: 0.8,
      color, size: range(world.rng, 2, 5),
    });
  }
}

function floater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color: color || '#f4f6ff', life: 1.1 });
}

function maybeDropPowerup(world, x, y) {
  if (!chance(world.rng, POWERUPS.dropChance)) return;
  const roll = world.rng();
  const type = roll < POWERUPS.lifeChance ? 'life'
    : roll < 0.36 ? 'spread'
    : roll < 0.68 ? 'rapid' : 'shield';
  world.powerups.push({ type, x, y, vy: POWERUPS.fallSpeed, t: 0 });
}

function killEnemy(world, enemy, sink, awardScore) {
  const idx = world.enemies.indexOf(enemy);
  if (idx >= 0) world.enemies.splice(idx, 1);
  world.kills += 1;
  const color = enemy.type === 'boss' ? BOSS.color : ENEMIES[enemy.type].color;
  burst(world, enemy.x, enemy.y, color, enemy.type === 'boss' ? 60 : 22, enemy.type === 'boss' ? 320 : 220);
  spawnShards(world, enemy.x, enemy.y, enemy.shards);
  if (awardScore) {
    world.score += enemy.score;
    floater(world, enemy.x, enemy.y, '+' + enemy.score, color);
  }
  if (enemy.type === 'boss') {
    world.bossActive = false;
    world.shake = 14;
    sink.explosion(true);
  } else {
    sink.explosion(false);
    maybeDropPowerup(world, enemy.x, enemy.y);
  }
}

function damagePlayer(world, sink) {
  const p = world.player;
  if (!p.alive || world.time < p.invulnUntil) return;
  if (p.shield) {
    p.shield = false;
    p.invulnUntil = world.time + 1.5;
    burst(world, p.x, p.y, '#7df9ff', 26, 260);
    world.shake = 8;
    sink.hit();
    floater(world, p.x, p.y - 30, 'SHIELD DOWN', '#7df9ff');
    return;
  }
  world.lives -= 1;
  world.combo = 0;
  world.multiplier = 1;
  world.comboTimer = 0;
  burst(world, p.x, p.y, '#4dffa6', 46, 320);
  world.shake = 16;
  sink.hit();
  if (world.lives <= 0) {
    p.alive = false;
    world.mode = 'gameover';
    if (world.score > world.best) world.best = world.score;
    sink.gameOver();
  } else {
    p.x = PLAYER.respawnX;
    p.y = PLAYER.respawnY;
    p.vx = 0;
    p.vy = 0;
    p.invulnUntil = world.time + PLAYER.invulnSeconds;
  }
}

function collectShard(world, shard, sink) {
  world.shardsCollected += 1;
  world.combo += 1;
  world.comboTimer = SHARD.comboWindowSeconds;
  world.multiplier = Math.min(SHARD.maxMultiplier, 1 + Math.floor(world.combo / 8));
  if (world.combo > world.bestCombo) world.bestCombo = world.combo;
  const value = SHARD.value * world.multiplier;
  world.score += value;
  sink.pickup(world.combo);
  if (world.combo % 8 === 0) {
    floater(world, world.player.x, world.player.y - 34, 'COMBO x' + world.multiplier, '#ffd166');
  }
}

function applyPowerup(world, type, sink) {
  const p = world.player;
  if (type === 'spread') p.spreadUntil = world.time + POWERUPS.spreadSeconds;
  if (type === 'rapid') p.rapidUntil = world.time + POWERUPS.rapidSeconds;
  if (type === 'shield') p.shield = true;
  if (type === 'life') world.lives = Math.min(5, world.lives + 1);
  const label = { spread: 'SPREAD SHOT!', rapid: 'RAPID FIRE!', shield: 'SHIELD UP!', life: '+1 LIFE!' }[type];
  floater(world, p.x, p.y - 34, label, '#ffd166');
  sink.powerup();
}

function fireBullets(world, dt, sink) {
  const p = world.player;
  const rate = world.time < p.rapidUntil ? PLAYER.rapidFireRate : PLAYER.fireRate;
  p.fireTimer -= dt;
  if (p.fireTimer > 0) return;
  p.fireTimer = 1 / rate;
  const nx = p.x + Math.cos(p.angle) * (PLAYER.radius + 6);
  const ny = p.y + Math.sin(p.angle) * (PLAYER.radius + 6);
  const angles = [p.angle];
  if (world.time < p.spreadUntil) angles.push(p.angle - 0.18, p.angle + 0.18);
  for (const a of angles) {
    world.bullets.push({
      x: nx, y: ny,
      vx: Math.cos(a) * PLAYER.bulletSpeed,
      vy: Math.sin(a) * PLAYER.bulletSpeed,
      radius: PLAYER.bulletRadius, life: 1.4,
    });
  }
  sink.shoot();
}

function updateEnemy(world, e, dt, sink) {
  e.t += dt;
  const p = world.player;
  if (e.type === 'mote') {
    e.y += e.vy * dt;
    e.x += Math.sin(e.t * 1.6 + e.phase) * 26 * dt;
  } else if (e.type === 'weaver') {
    e.y += e.vy * 0.7 * dt;
    e.x = e.baseX + Math.sin(e.t * 2.1 + e.phase) * 110;
  } else if (e.type === 'stinger') {
    const a = angleTo(e.x, e.y, p.x, p.y);
    const sp = ENEMIES.stinger.speed;
    e.vx += Math.cos(a) * 320 * dt;
    e.vy += Math.sin(a) * 320 * dt;
    const mag = Math.hypot(e.vx, e.vy) || 1;
    const cap = Math.min(mag, sp);
    e.vx = (e.vx / mag) * cap;
    e.vy = (e.vy / mag) * cap;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
  } else if (e.type === 'bulwark') {
    if (e.y < 150) {
      e.y += e.vy * dt;
    } else {
      e.x = clamp(e.x + Math.sin(e.t * 0.7 + e.phase) * 40 * dt, 60, W - 60);
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && world.wave >= 4) {
        e.fireTimer = 2.6;
        const a = angleTo(e.x, e.y, p.x, p.y);
        world.enemyBullets.push({
          x: e.x, y: e.y + e.radius,
          vx: Math.cos(a) * 170, vy: Math.sin(a) * 170,
          radius: 7, life: 5,
        });
      }
    }
  } else if (e.type === 'boss') {
    if (e.entering) {
      e.y += e.vy * dt;
      if (e.y >= 120) { e.entering = false; e.y = 120; }
    } else {
      e.x = W / 2 + Math.sin(e.t * 0.55) * (W / 2 - 140);
      e.y = 120 + Math.sin(e.t * 1.1) * 26;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.fireTimer = 3.1;
        const n = 10;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + e.phase;
          world.enemyBullets.push({
            x: e.x + Math.cos(a) * e.radius,
            y: e.y + Math.sin(a) * e.radius,
            vx: Math.cos(a) * 150, vy: Math.sin(a) * 150,
            radius: 7, life: 6,
          });
        }
        sink.explosion(false);
      }
      e.spawnTimer -= dt;
      if (e.spawnTimer <= 0) {
        e.spawnTimer = 5;
        for (let i = 0; i < 3; i++) {
          spawnEnemy(world, 'mote', clamp(e.x + range(world.rng, -90, 90), 30, W - 30), e.y + 40);
        }
      }
    }
  }
  // Stragglers that drift off the bottom respawn at the top: the field never empties.
  if (e.y > H + 60 && e.type !== 'boss') {
    e.y = -40;
    e.x = range(world.rng, 40, W - 40);
    e.baseX = e.x;
  }
  if (e.x < -80) e.x = W + 60;
  if (e.x > W + 80) e.x = -60;
}

export function update(world, dt, input, sink = NO_SINK) {
  world.time += dt;
  for (const s of world.stars) {
    s.tw += dt;
    s.y += s.layer * 6 * dt;
    if (s.y > H) { s.y = -2; s.x = world.rng() * W; }
  }
  for (const d of world.decor) {
    d.y += d.speed * dt;
    d.x += Math.sin(world.time * 0.8 + d.phase) * 12 * dt;
    if (d.y > H + 40) d.y = -40;
  }
  if (world.banner) {
    world.banner.timer -= dt;
    if (world.banner.timer <= 0) world.banner = null;
  }
  world.shake = Math.max(0, world.shake - dt * 26);

  if (world.mode !== 'playing' || world.paused) {
    updateParticles(world, dt);
    return;
  }

  const p = world.player;

  // Combo decay.
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) {
      world.combo = 0;
      world.multiplier = 1;
    }
  }

  // Spawning.
  if (world.enemiesToSpawn > 0) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      world.spawnTimer = Math.max(0.25, 1.15 - world.wave * 0.06);
      world.enemiesToSpawn -= 1;
      const type = pick(world.rng, waveMix(world.wave));
      const x = range(world.rng, 50, W - 50);
      spawnEnemy(world, type, x, -30);
    }
  } else if (world.enemiesToSpawn === 0 && world.enemies.length === 0 && !world.bossActive) {
    // Wave cleared.
    const bonus = POINTS.waveClearBonusPerWave * world.wave;
    world.score += bonus;
    floater(world, W / 2, H / 2 - 60, 'WAVE BONUS +' + bonus, '#ffd166');
    sink.waveClear();
    world.banner = {
      text: 'WAVE ' + world.wave + ' CLEAR',
      sub: 'BONUS +' + bonus,
      timer: 2.4, duration: 2.4,
    };
    // Brief breather, then the next wave. Mark the wave as transitioning so
    // this branch does not fire again until the next wave starts.
    world.enemiesToSpawn = -1;
    world.spawnTimer = POINTS.waveClearBreatherSeconds;
  }
  if (world.enemiesToSpawn === -1) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      world.enemiesToSpawn = 0;
      nextWave(world, sink);
    }
  }

  // Player movement.
  if (p.alive && input) {
    const mx = input.moveX();
    const my = input.moveY();
    const mag = Math.hypot(mx, my) || 1;
    p.vx += (mx / mag) * PLAYER.accel * dt * (mx || my ? 1 : 0);
    p.vy += (my / mag) * PLAYER.accel * dt * (mx || my ? 1 : 0);
    const damp = Math.exp(-PLAYER.drag * dt);
    p.vx *= damp;
    p.vy *= damp;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > PLAYER.maxSpeed) {
      p.vx = (p.vx / sp) * PLAYER.maxSpeed;
      p.vy = (p.vy / sp) * PLAYER.maxSpeed;
    }
    p.x = clamp(p.x + p.vx * dt, 24, W - 24);
    p.y = clamp(p.y + p.vy * dt, 70, H - 24);
    p.angle = angleTo(p.x, p.y, input.mouseX, input.mouseY);
    // Engine trail.
    if (sp > 60 && world.rng() < 0.5) {
      world.particles.push({
        x: p.x - Math.cos(p.angle) * 14 + range(world.rng, -4, 4),
        y: p.y - Math.sin(p.angle) * 14 + range(world.rng, -4, 4),
        vx: -p.vx * 0.2, vy: -p.vy * 0.2,
        life: 0.35, maxLife: 0.35, color: '#4dffa6', size: 2.5,
      });
    }
    if (input.firing()) fireBullets(world, dt, sink);
  }

  // Enemies.
  for (const e of [...world.enemies]) updateEnemy(world, e, dt, sink);

  // Bullets.
  for (const b of [...world.bullets]) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) {
      world.bullets.splice(world.bullets.indexOf(b), 1);
      continue;
    }
    for (const e of [...world.enemies]) {
      if (dist2(b.x, b.y, e.x, e.y) < (b.radius + e.radius) * (b.radius + e.radius)) {
        world.bullets.splice(world.bullets.indexOf(b), 1);
        e.hp -= 1;
        burst(world, b.x, b.y, '#ffe66d', 4, 120);
        if (e.hp <= 0) killEnemy(world, e, sink, true);
        break;
      }
    }
  }

  // Enemy bullets.
  for (const b of [...world.enemyBullets]) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) {
      world.enemyBullets.splice(world.enemyBullets.indexOf(b), 1);
      continue;
    }
    if (p.alive && dist2(b.x, b.y, p.x, p.y) < (b.radius + PLAYER.radius) * (b.radius + PLAYER.radius)) {
      world.enemyBullets.splice(world.enemyBullets.indexOf(b), 1);
      damagePlayer(world, sink);
    }
  }

  // Enemy rams.
  if (p.alive) {
    for (const e of [...world.enemies]) {
      if (dist2(e.x, e.y, p.x, p.y) < (e.radius + PLAYER.radius - 2) * (e.radius + PLAYER.radius - 2)) {
        killEnemy(world, e, sink, true);
        damagePlayer(world, sink);
        break;
      }
    }
  }

  // Shards.
  for (const s of [...world.shards]) {
    s.t += dt;
    s.life -= dt;
    const d2 = dist2(s.x, s.y, p.x, p.y);
    if (p.alive && d2 < SHARD.magnetRadius * SHARD.magnetRadius) {
      const a = angleTo(s.x, s.y, p.x, p.y);
      s.vx += Math.cos(a) * 900 * dt;
      s.vy += Math.sin(a) * 900 * dt;
    }
    s.vx *= Math.exp(-1.2 * dt);
    s.vy *= Math.exp(-1.2 * dt);
    s.x += s.vx * dt;
    s.y += s.vy * dt + Math.sin(s.t * 3) * 12 * dt;
    if (s.life <= 0) {
      world.shards.splice(world.shards.indexOf(s), 1);
      continue;
    }
    if (p.alive && d2 < (SHARD.radius + PLAYER.radius + 6) * (SHARD.radius + PLAYER.radius + 6)) {
      world.shards.splice(world.shards.indexOf(s), 1);
      collectShard(world, s, sink);
    }
  }

  // Power-ups.
  for (const u of [...world.powerups]) {
    u.t += dt;
    u.y += u.vy * dt;
    if (u.y > H + 30) {
      world.powerups.splice(world.powerups.indexOf(u), 1);
      continue;
    }
    if (p.alive && dist2(u.x, u.y, p.x, p.y) < (POWERUPS.radius + PLAYER.radius) * (POWERUPS.radius + PLAYER.radius)) {
      world.powerups.splice(world.powerups.indexOf(u), 1);
      applyPowerup(world, u.type, sink);
    }
  }

  updateParticles(world, dt);
}

function updateParticles(world, dt) {
  for (const pt of [...world.particles]) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.life <= 0) world.particles.splice(world.particles.indexOf(pt), 1);
  }
  for (const f of [...world.floaters]) {
    f.life -= dt;
    f.y -= 34 * dt;
    if (f.life <= 0) world.floaters.splice(world.floaters.indexOf(f), 1);
  }
}
