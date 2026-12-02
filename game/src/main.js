// NEON HARVEST — boot + game loop. Wires input, the simulation, the renderer
// and the sound sink together. The screenshot driver (?shot=...&seed=...) runs
// instead of the live loop: fixed steps, one frame, window.__shotReady.
import { W, H } from './config.js';
import { createWorld, startGame, update, NO_SINK } from './world.js';
import { render } from './render.js';
import { createInput } from './input.js';
import {
  initAudio, toggleMute,
  sfxShoot, sfxExplosion, sfxPickup, sfxPowerup, sfxHit,
  sfxWaveClear, sfxBoss, sfxGameOver, sfxClick, sfxStart,
} from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const SINK = {
  shoot: sfxShoot,
  explosion: sfxExplosion,
  pickup: sfxPickup,
  powerup: sfxPowerup,
  hit: sfxHit,
  waveClear: sfxWaveClear,
  boss: sfxBoss,
  gameOver: sfxGameOver,
  click: sfxClick,
};

const BEST_KEY = 'neon-harvest-best';

function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY) || 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Best score is a nicety; storage may be unavailable.
  }
}

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 1337) >>> 0;

const world = createWorld(shotName ? 1 : seed);
world.best = loadBest();

const input = createInput(canvas);
window.__game = { world };

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

if (shotName) {
  // Screenshot mode: deterministic scene, fixed steps, one rendered frame.
  applyShot(world, shotName);
  render(ctx, world, input);
  window.__shotReady = true;
} else {
  let last = performance.now();
  let wasGameOver = false;

  function frame(now) {
    const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
    last = now;

    // Title: click or Enter starts.
    if (world.mode === 'title') {
      if (input.consume('click') || input.consume('enter')) {
        initAudio();
        sfxStart();
        startGame(world, SINK);
        announce('Game started. Wave 1.');
      }
    } else if (world.mode === 'gameover') {
      if (input.consume('r') || input.consume('enter') || input.consume('click')) {
        initAudio();
        sfxStart();
        startGame(world, SINK);
        wasGameOver = false;
        announce('Game started. Wave 1.');
      }
    } else if (world.mode === 'playing') {
      if (input.consume('p') || input.consume('escape')) {
        world.paused = !world.paused;
        announce(world.paused ? 'Paused.' : 'Resumed.');
      }
      if (input.consume('r')) {
        startGame(world, SINK);
        announce('Game restarted. Wave 1.');
      }
      if (input.consume('click')) initAudio();
    }
    if (input.consume('m')) {
      const muted = toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }

    if (!world.paused) update(world, dt, input, SINK);
    if (world.mode === 'gameover' && !wasGameOver) {
      wasGameOver = true;
      if (world.score > 0) saveBest(world.best);
      announce('Game over. Final score ' + world.score + '.');
    }

    render(ctx, world, input);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
