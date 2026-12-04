// input.js — keyboard + mouse. WASD/arrows thrust, Space/E scans, M mutes, R restarts,
// Enter starts, click sets a nav marker (world coordinates through the camera).
import { VIEW } from './render.js';

export function createInput() {
  return {
    keys: new Set(),
    up: false, down: false, left: false, right: false,
    scan: false,
    click: null, // {x, y} world coords, consumed by main loop
  };
}

export function attachInput(G, input, canvas) {
  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    input.keys.add(e.key.toLowerCase());
    if (e.key === 'Enter' && (G.mode === 'title' || G.mode === 'debrief' || G.mode === 'gameover')) {
      G.requestStart = true;
    }
    if (e.key.toLowerCase() === 'r' && G.mode !== 'title') G.requestRestart = true;
    if (e.key.toLowerCase() === 'm') G.requestMute = true;
    if (e.key === 'Escape') { G.nav = null; }
    refresh(input);
  };
  const up = (e) => { input.keys.delete(e.key.toLowerCase()); refresh(input); };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => { input.keys.clear(); refresh(input); });
  canvas.addEventListener('mousedown', (e) => {
    if (G.audio) G.audio.ensure();
    if (G.mode !== 'playing') return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = VIEW.w / rect.width;
    const scaleY = VIEW.h / rect.height;
    const sx = (e.clientX - rect.left) * scaleX;
    const sy = (e.clientY - rect.top) * scaleY;
    input.click = { x: G.camera.x + sx, y: G.camera.y + sy };
  });
}

function refresh(input) {
  const k = input.keys;
  input.up = k.has('w') || k.has('arrowup');
  input.down = k.has('s') || k.has('arrowdown');
  input.left = k.has('a') || k.has('arrowleft');
  input.right = k.has('d') || k.has('arrowright');
  input.scan = k.has(' ') || k.has('e');
}

// Consume a pending click and return its world coordinates, or null.
export function consumeClick(input) {
  const c = input.click;
  input.click = null;
  return c;
}
