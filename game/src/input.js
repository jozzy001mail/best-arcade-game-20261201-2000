// Keyboard + mouse input, translated into game coordinates. The simulation
// reads this; it never touches the DOM itself.
import { W, H } from './config.js';

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: W / 2,
    mouseY: H / 3,
    mouseDown: false,
    // Edge-triggered actions, consumed by main.js each frame.
    pressed: new Set(),
  };

  function toGame(e) {
    const rect = canvas.getBoundingClientRect();
    const sx = W / rect.width;
    const sy = H / rect.height;
    return { x: (e.clientX - rect.left) * sx, y: (e.clientY - rect.top) * sy };
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    const k = e.key.toLowerCase();
    if (!e.repeat) input.pressed.add(k);
    input.keys.add(k);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.key.toLowerCase());
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouseDown = false;
  });

  canvas.addEventListener('mousemove', (e) => {
    const p = toGame(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return; // Primary button only; right-click never fires.
    const p = toGame(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseDown = true;
    input.pressed.add('click');
  });
  canvas.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  input.consume = (name) => {
    if (input.pressed.has(name)) {
      input.pressed.delete(name);
      return true;
    }
    return false;
  };
  input.endFrame = () => input.pressed.clear();
  input.moveX = () => {
    let x = 0;
    if (input.keys.has('a') || input.keys.has('arrowleft')) x -= 1;
    if (input.keys.has('d') || input.keys.has('arrowright')) x += 1;
    return x;
  };
  input.moveY = () => {
    let y = 0;
    if (input.keys.has('w') || input.keys.has('arrowup')) y -= 1;
    if (input.keys.has('s') || input.keys.has('arrowdown')) y += 1;
    return y;
  };
  input.firing = () => input.mouseDown || input.keys.has(' ');
  return input;
}
