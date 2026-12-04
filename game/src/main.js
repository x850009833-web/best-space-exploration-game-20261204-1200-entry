// main.js — boot, game loop, state machine (title / playing / debrief / gameover),
// timer, nav-marker clicks, mute/restart requests, and the window.__starfall probe handle.
import { buildSector } from './sector.js';
import { createShip, updateShip, maxFuel } from './ship.js';
import { updateScan, finishMission, updateEffects, addLog } from './scan.js';
import { render, createCamera, updateCamera, VIEW } from './render.js';
import { initHud, updateHud, updateTitleScreen, showToast } from './hud.js';
import { createInput, attachInput, consumeClick } from './input.js';
import { createAudio } from './audio.js';
import { applyShot } from './shots.js';

const MISSION_SECONDS = 360;

export function createGame(seed) {
  const G = {
    seed,
    mode: 'title',
    time: 0,
    timeLeft: MISSION_SECONDS,
    data: 0,
    fuel: 100,
    hull: 100,
    ore: 20,
    charted: 0,
    sector: buildSector(seed),
    ship: null,
    camera: createCamera(),
    scanTarget: null,
    scanProgress: 0,
    log: [],
    floats: [],
    particles: [],
    shake: 0,
    upgrades: { tank: 0, engine: 0, scan: 0 },
    nav: null,
    debrief: null,
    muted: false,
    frozen: false, // screenshot presets freeze the simulation so the frame is stable
    audio: null,
    input: null,
    requestStart: false,
    requestRestart: false,
    requestMute: false,
  };
  G.ship = createShip();
  G.audio = createAudio();
  return G;
}

export function resetGame(G) {
  const seed = G.seed;
  const keepInput = G.input;
  const keepAudio = G.audio;
  const fresh = createGame(seed);
  // Keep the same object identity so window.__starfall stays live.
  for (const k of Object.keys(fresh)) G[k] = fresh[k];
  // The input handler and audio context belong to the page, not the run — keep them.
  G.input = keepInput;
  G.audio = keepAudio;
  G.mode = 'playing';
  addLog(G, 'Kestrel away. Survey the Veridian Reach — chart all 6 worlds.', 'info');
  addLog(G, 'Fuel drains on thrust. Coast to save it; Haven Station refuels for ORE.', 'info');
  if (G.audio) { G.audio.ensure(); G.audio.blip(); }
}

function startGame(G) {
  resetGame(G);
}

function update(G, dt) {
  if (G.frozen) return; // screenshot preset: render the frozen frame, do not simulate
  G.time += dt;
  if (G.requestMute) {
    G.requestMute = false;
    G.muted = !G.muted;
    if (G.audio) G.audio.setMuted(G.muted);
    showToast(G, G.muted ? 'Sound muted (M)' : 'Sound on (M)');
  }
  if (G.mode === 'title') {
    if (G.requestStart) { G.requestStart = false; startGame(G); }
    updateCamera(G, dt);
    updateEffects(G, dt);
    return;
  }
  if (G.requestStart && (G.mode === 'debrief' || G.mode === 'gameover')) {
    G.requestStart = false;
    startGame(G);
    return;
  }
  if (G.requestRestart && G.mode !== 'title') {
    G.requestRestart = false;
    startGame(G);
    return;
  }
  if (G.mode !== 'playing') { updateEffects(G, dt); return; }

  // Mission clock.
  G.timeLeft -= dt;
  if (G.timeLeft <= 0) {
    G.timeLeft = 0;
    finishMission(G, false);
    return;
  }
  // Nav marker click.
  const click = consumeClick(G.input);
  if (click) {
    G.nav = { x: click.x, y: click.y, label: 'NAV MARKER' };
    if (G.audio) G.audio.blip();
  }
  updateShip(G, G.input, dt);
  updateScan(G, G.input.scan, dt);
  updateEffects(G, dt);
  // Asteroid drift.
  for (const a of G.sector.asteroids) {
    a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.vr * dt;
    if (a.x < 60) a.x = 3940; if (a.x > 3940) a.x = 60;
    if (a.y < 60) a.y = 2940; if (a.y > 2940) a.y = 60;
  }
  updateCamera(G, dt);
  if (G.audio) G.audio.setThrust(G.ship.thrusting && G.mode === 'playing');
}

function frame(G, ctx, last) {
  const now = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  update(G, dt);
  render(G, ctx);
  updateHud(G);
  requestAnimationFrame((t) => frame(G, ctx, now));
}

export function boot() {
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed') || 7) || 7;
  const G = createGame(seed);
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  G.input = createInput();
  attachInput(G, G.input, canvas);
  initHud(G);
  updateTitleScreen(G);
  // Title-screen backdrop: camera drifts over the sector.
  G.camera.x = 1400; G.camera.y = 1100;
  addLog(G, 'Kestrel away. Survey the Veridian Reach — chart all 6 worlds.', 'info');

  // Debug / probe handle for automated playtests.
  window.__starfall = {
    G,
    get mode() { return G.mode; },
    get state() { return G.mode; },
    get data() { return G.data; },
    get fuel() { return G.fuel; },
    get hull() { return G.hull; },
    get ore() { return G.ore; },
    get charted() { return G.charted; },
    get timeLeft() { return G.timeLeft; },
    get planets() { return G.sector.planets.map((p) => ({ name: p.name, charted: p.charted, x: p.x, y: p.y, r: p.r })); },
    get anomalies() { return G.sector.anomalies.map((a) => ({ name: a.name, revealed: a.revealed, charted: a.charted, x: a.x, y: a.y })); },
    get ship() { return { x: G.ship.x, y: G.ship.y, vx: G.ship.vx, vy: G.ship.vy }; },
    get log() { return G.log.slice(); },
    get scanTarget() { return G.scanTarget ? G.scanTarget.name : null; },
    get scanProgress() { return G.scanProgress; },
    get upgrades() { return { ...G.upgrades }; },
    get maxFuel() { return maxFuel(G); },
    nearStation() { return Math.hypot(G.ship.x - G.sector.station.x, G.ship.y - G.sector.station.y) < 190; },
    start() { startGame(G); },
    reset() { startGame(G); },
    teleport(x, y) { G.ship.x = x; G.ship.y = y; G.ship.vx = 0; G.ship.vy = 0; G.camera.x = Math.max(0, Math.min(2720, x - 640)); G.camera.y = Math.max(0, Math.min(2200, y - 400)); },
    holdScan(on) { if (on) G.input.keys.add(' '); else G.input.keys.delete(' '); G.input.scan = on; },
    thrust(on) { if (on) G.input.keys.add('w'); else G.input.keys.delete('w'); G.input.up = on; },
    setFuel(v) { G.fuel = v; },
    setHull(v) { G.hull = v; },
    setTimeLeft(v) { G.timeLeft = v; },
    setOre(v) { G.ore = v; },
  };

  // Screenshot presets (?shot=title|play|discover|debrief&seed=7).
  const shot = params.get('shot');
  if (shot) applyShot(G, shot);

  requestAnimationFrame((t) => frame(G, ctx, t));
  return G;
}

document.addEventListener('DOMContentLoaded', boot);
