// NEON HARVEST — canvas rendering. Reads world state, draws everything. It
// never mutates the simulation (except the pre-rendered nebula it builds once).
import { W, H, PLAYER, ENEMIES, BOSS, COLORS, SHARD } from './config.js';

let nebula = null;

function buildNebula() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const blobs = [
    [240, 150, 420, 'rgba(124, 58, 237, 0.20)'],
    [1050, 120, 380, 'rgba(14, 165, 164, 0.16)'],
    [640, 620, 520, 'rgba(255, 61, 94, 0.12)'],
    [980, 560, 360, 'rgba(255, 179, 71, 0.10)'],
  ];
  for (const [x, y, r, color] of blobs) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  nebula = c;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawShip(ctx, x, y, angle, scale, color, glow) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + Math.PI / 2);
  ctx.scale(scale, scale);
  if (glow) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(12, 12);
  ctx.lineTo(5, 7);
  ctx.lineTo(0, 11);
  ctx.lineTo(-5, 7);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(10, 10, 26, 0.85)';
  ctx.beginPath();
  ctx.arc(0, -2, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEnemy(ctx, e, time) {
  const def = e.type === 'boss' ? BOSS : ENEMIES[e.type];
  const color = def.color;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  if (e.type === 'mote') {
    ctx.rotate(e.t * 1.2);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 === 0 ? e.radius + 5 : e.radius - 3;
      ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#2b0a1a';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.42, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'weaver') {
    ctx.rotate(e.t * 0.9);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -e.radius - 3);
    ctx.lineTo(e.radius + 3, 0);
    ctx.lineTo(0, e.radius + 3);
    ctx.lineTo(-e.radius - 3, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#241505';
    ctx.fillRect(-5, -5, 10, 10);
  } else if (e.type === 'stinger') {
    const a = Math.atan2(e.vy, e.vx);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -e.radius - 6);
    ctx.lineTo(e.radius, e.radius);
    ctx.lineTo(0, e.radius * 0.4);
    ctx.lineTo(-e.radius, e.radius);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#1d0a2e';
    ctx.beginPath();
    ctx.arc(0, -2, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'bulwark') {
    ctx.rotate(Math.sin(e.t * 0.5) * 0.2);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * e.radius, Math.sin(a) * e.radius);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#062a30';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.2, 0, Math.PI * 2);
    ctx.fill();
    // HP arc.
    if (e.hp < e.maxHp) {
      ctx.strokeStyle = 'rgba(244,246,255,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 8, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * e.hp) / e.maxHp);
      ctx.stroke();
    }
  } else if (e.type === 'boss') {
    const pulse = 1 + Math.sin(time * 3) * 0.05;
    ctx.scale(pulse, pulse);
    ctx.rotate(e.t * 0.35);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = i % 2 === 0 ? e.radius + 12 : e.radius - 6;
      ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.rotate(-e.t * 0.35);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#1c0410';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.3 + Math.sin(time * 5) * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c0410';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHud(ctx, world) {
  const t = world.time;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Score, top centre.
  ctx.fillStyle = COLORS.text;
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.shadowColor = '#7df9ff';
  ctx.shadowBlur = 12;
  ctx.fillText(String(world.score).padStart(6, '0'), W / 2, 30);
  ctx.shadowBlur = 0;

  // Combo under the score.
  if (world.combo > 1) {
    const frac = Math.max(0, world.comboTimer / 3);
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('COMBO x' + world.multiplier + '  ·  ' + world.combo + ' SHARDS', W / 2, 62);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
    ctx.fillRect(W / 2 - 60, 76, 120, 4);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(W / 2 - 60, 76, 120 * frac, 4);
  }

  // Wave, top left.
  ctx.textAlign = 'left';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText('WAVE ' + Math.max(1, world.wave), 24, 30);
  ctx.font = '500 14px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(world.kills + ' KILLS', 24, 56);

  // Lives, top right corner, as little ships.
  ctx.textAlign = 'right';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText('LIVES', W - 24, 22);
  for (let i = 0; i < Math.max(0, world.lives); i++) {
    drawShip(ctx, W - 34 - i * 30, 46, -Math.PI / 2, 0.62, COLORS.player, false);
  }

  // Boss HP bar, under the score.
  const boss = world.enemies.find((e) => e.type === 'boss');
  if (boss) {
    const w = 420;
    const frac = Math.max(0, boss.hp / boss.maxHp);
    ctx.textAlign = 'center';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillStyle = '#ff8ba0';
    ctx.fillText('★ STAR MAW ★', W / 2, 96);
    ctx.fillStyle = 'rgba(255, 61, 94, 0.25)';
    rr(ctx, W / 2 - w / 2, 108, w, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#ff3d5e';
    rr(ctx, W / 2 - w / 2, 108, w * frac, 10, 5);
    ctx.fill();
  }

  // Active power-up timers, bottom left.
  const p = world.player;
  const pills = [];
  if (world.time < p.spreadUntil) pills.push(['SPREAD', (p.spreadUntil - t) / 12]);
  if (world.time < p.rapidUntil) pills.push(['RAPID', (p.rapidUntil - t) / 10]);
  if (p.shield) pills.push(['SHIELD', 1]);
  ctx.textAlign = 'left';
  pills.forEach(([label, frac], i) => {
    const y = H - 26 - i * 26;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(125, 249, 255, 0.9)';
    ctx.fillText(label, 24, y);
    ctx.fillStyle = 'rgba(125, 249, 255, 0.25)';
    ctx.fillRect(100, y - 3, 80, 5);
    ctx.fillStyle = '#7df9ff';
    ctx.fillRect(100, y - 3, 80 * Math.max(0, Math.min(1, frac)), 5);
  });

  // Mute hint, bottom right.
  ctx.textAlign = 'right';
  ctx.font = '500 13px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('P PAUSE   ·   M SOUND   ·   R RESTART', W - 24, H - 20);
}

function drawBanner(ctx, world) {
  const b = world.banner;
  if (!b) return;
  const frac = b.timer / b.duration;
  const alpha = frac > 0.8 ? (1 - frac) / 0.2 : frac < 0.3 ? frac / 0.3 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  ctx.font = '800 58px system-ui, sans-serif';
  ctx.shadowColor = '#7c3aed';
  ctx.shadowBlur = 26;
  ctx.fillText(b.text, W / 2, H / 2 - 40);
  ctx.shadowBlur = 0;
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(b.sub, W / 2, H / 2 + 8);
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 4, 18, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#4dffa6';
  ctx.font = '800 84px system-ui, sans-serif';
  ctx.shadowColor = '#4dffa6';
  ctx.shadowBlur = 30;
  ctx.fillText('NEON', W / 2, 218);
  ctx.fillStyle = '#7df9ff';
  ctx.shadowColor = '#7df9ff';
  ctx.fillText('HARVEST', W / 2, 300);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.text;
  ctx.font = '500 21px system-ui, sans-serif';
  ctx.fillText('Blast the void-born. Harvest their shards. Chain the combo.', W / 2, 352);
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 24px system-ui, sans-serif';
  const blink = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('CLICK OR PRESS ENTER TO START', W / 2, 420);
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.dim;
  ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillText('WASD / ARROWS — fly      MOUSE — aim      HOLD CLICK / SPACE — fire', W / 2, 480);
  ctx.fillText('Grab shards to score — combos multiply them. Boss every 5 waves.', W / 2, 508);
  if (world.best > 0) {
    ctx.fillStyle = '#ffd166';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText('BEST  ' + String(world.best).padStart(6, '0'), W / 2, 556);
  }
  ctx.restore();
}

function drawGameOver(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 4, 18, 0.68)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff3d5e';
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.shadowColor = '#ff3d5e';
  ctx.shadowBlur = 24;
  ctx.fillText('GAME OVER', W / 2, 210);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.text;
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', W / 2, 280);
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 72px system-ui, sans-serif';
  ctx.fillText(String(world.score).padStart(6, '0'), W / 2, 348);
  ctx.fillStyle = world.score >= world.best && world.score > 0 ? '#4dffa6' : COLORS.dim;
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(
    world.score >= world.best && world.score > 0 ? '★ NEW BEST! ★' : 'BEST  ' + String(world.best).padStart(6, '0'),
    W / 2, 404,
  );
  ctx.fillStyle = COLORS.text;
  ctx.font = '500 19px system-ui, sans-serif';
  ctx.fillText(
    'WAVE ' + world.wave + '   ·   ' + world.kills + ' KILLS   ·   ' + world.shardsCollected + ' SHARDS   ·   BEST COMBO ' + world.bestCombo,
    W / 2, 452,
  );
  const blink = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#7df9ff';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('PRESS R TO PLAY AGAIN', W / 2, 516);
  ctx.restore();
}

export function render(ctx, world, input) {
  if (!nebula) buildNebula();
  const t = world.time;

  // Background.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, COLORS.bgTop);
  bg.addColorStop(1, COLORS.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(nebula, 0, 0);

  ctx.save();
  if (world.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }

  // Stars.
  for (const s of world.stars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = s.layer === 3 ? '#bfe9ff' : '#e8ecff';
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }
  ctx.globalAlpha = 1;

  // Title-screen drifters.
  if (world.mode === 'title') {
    for (const d of world.decor) {
      drawEnemy(ctx, { ...d, radius: ENEMIES[d.type].radius, hp: 1, maxHp: 1 }, t);
    }
  }

  // Shards.
  for (const s of world.shards) {
    const pulse = 0.8 + 0.2 * Math.sin(s.t * 6);
    const blink = s.life < 2 ? (Math.sin(t * 12) > 0 ? 1 : 0.25) : 1;
    ctx.save();
    ctx.globalAlpha = blink;
    ctx.translate(s.x, s.y);
    ctx.rotate(s.t * 2);
    ctx.shadowColor = '#7df9ff';
    ctx.shadowBlur = 10 * pulse;
    ctx.fillStyle = '#aef7ff';
    const r = 8 * pulse;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.7, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Power-ups.
  for (const u of world.powerups) {
    const bob = Math.sin(u.t * 4) * 3;
    ctx.save();
    ctx.translate(u.x, u.y + bob);
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 12;
    ctx.fillStyle = u.type === 'life' ? '#ff5d8f' : '#ffd166';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#241505';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText({ spread: 'S', rapid: 'R', shield: 'H', life: '+1' }[u.type], 0, 1);
    ctx.restore();
  }

  // Enemies.
  for (const e of world.enemies) drawEnemy(ctx, e, t);

  // Enemy bullets.
  for (const b of world.enemyBullets) {
    ctx.save();
    ctx.shadowColor = '#ff3d5e';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ff8ba0';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Player bullets.
  for (const b of world.bullets) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(Math.atan2(b.vy, b.vx));
    ctx.shadowColor = '#ffe66d';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ffe66d';
    rr(ctx, -9, -2.5, 18, 5, 2.5);
    ctx.fill();
    ctx.restore();
  }

  // Player.
  const p = world.player;
  if (p.alive && world.mode !== 'title') {
    const blink = world.time < p.invulnUntil && Math.floor(world.time * 14) % 2 === 0;
    if (!blink) {
      drawShip(ctx, p.x, p.y, p.angle, 1, COLORS.player, true);
      if (p.shield) {
        ctx.save();
        ctx.strokeStyle = 'rgba(125, 249, 255, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.shadowColor = '#7df9ff';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 30 + Math.sin(t * 4) * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    // Aim reticle at the mouse.
    if (input && world.mode === 'playing' && !world.paused) {
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 246, 255, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(input.mouseX, input.mouseY, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(input.mouseX - 16, input.mouseY);
      ctx.lineTo(input.mouseX - 7, input.mouseY);
      ctx.moveTo(input.mouseX + 7, input.mouseY);
      ctx.lineTo(input.mouseX + 16, input.mouseY);
      ctx.moveTo(input.mouseX, input.mouseY - 16);
      ctx.lineTo(input.mouseX, input.mouseY - 7);
      ctx.moveTo(input.mouseX, input.mouseY + 7);
      ctx.lineTo(input.mouseX, input.mouseY + 16);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Particles.
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  // Floating score text.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // HUD and overlays (never shaken).
  if (world.mode !== 'title') drawHud(ctx, world);
  drawBanner(ctx, world);
  if (world.mode === 'title') drawTitle(ctx, world);
  if (world.mode === 'gameover') drawGameOver(ctx, world);
  if (world.paused && world.mode === 'playing') {
    ctx.save();
    ctx.fillStyle = 'rgba(6, 4, 18, 0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.text;
    ctx.font = '800 54px system-ui, sans-serif';
    ctx.fillText('PAUSED', W / 2, H / 2 - 10);
    ctx.font = '500 19px system-ui, sans-serif';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('PRESS P TO RESUME', W / 2, H / 2 + 34);
    ctx.restore();
  }
}
