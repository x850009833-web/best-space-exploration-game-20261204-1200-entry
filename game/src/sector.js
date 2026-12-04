// sector.js — builds the Veridian Reach: one star, six planets, a refuel station,
// two hidden anomaly sites and drifting asteroid belts. Layout is fixed by design;
// the seeded RNG only jitters positions and asteroid drift so ?seed=N is reproducible.
import { makeRng } from './random.js';

export const WORLD = { w: 4000, h: 3000 };

export const PLANET_DEFS = [
  { id: 'aurelia', name: 'Aurelia', type: 'Terran World', color: '#4da96b', color2: '#2f6fb2',
    x: 900, y: 700, r: 92, data: 120, ore: 25,
    desc: 'A green terran world — rivers, forests and a breathable sky. Prime colony candidate.',
    signal: false },
  { id: 'brumax', name: 'Brumax', type: 'Gas Giant', color: '#d99a4e', color2: '#b06a2e',
    x: 3100, y: 620, r: 130, data: 100, ore: 40,
    desc: 'A banded gas giant. Its storms hide rich helium-3 pockets in the upper clouds.',
    signal: false },
  { id: 'glaciem', name: 'Glaciem', type: 'Ice World', color: '#bfe3f2', color2: '#6fa8c9',
    x: 3250, y: 2350, r: 84, data: 110, ore: 30,
    desc: 'A frozen world of blue ice plains. Subsurface oceans glow faintly through cracks.',
    signal: false },
  { id: 'pyra', name: 'Pyra', type: 'Volcanic World', color: '#e0522e', color2: '#5a1f14',
    x: 780, y: 2350, r: 88, data: 130, ore: 45,
    desc: 'A volcanic world of lava rivers. A repeating signal pulses from its dark side…',
    signal: true, signalTarget: 0 },
  { id: 'dune', name: 'Dune', type: 'Desert World', color: '#d9b06a', color2: '#a67c3d',
    x: 2000, y: 480, r: 96, data: 110, ore: 35,
    desc: 'An endless desert world. Ancient riverbeds — and a signal buried under the dunes…',
    signal: true, signalTarget: 1 },
  { id: 'thalassa', name: 'Thalassa', type: 'Ocean World', color: '#2f7fc9', color2: '#123f6e',
    x: 2050, y: 2620, r: 100, data: 120, ore: 20,
    desc: 'A world of one endless ocean. Bioluminescent blooms drift across its surface.',
    signal: false },
];

export const ANOMALY_DEFS = [
  { id: 'anomaly-1', name: 'The Hollow Signal', x: 3560, y: 1560, r: 46,
    data: 200, ore: 30,
    desc: 'A derelict probe, older than any known launch. Its black box still records.' },
  { id: 'anomaly-2', name: 'The Choir Stone', x: 470, y: 1520, r: 46,
    data: 200, ore: 30,
    desc: 'A monolith humming in harmony with the star. Nobody built this — did they?' },
];

export function buildSector(seed) {
  const rng = makeRng(seed);
  const star = { x: 2000, y: 1500, r: 150, name: 'Veridian', heatR: 420 };
  const planets = PLANET_DEFS.map((d) => ({
    ...d,
    x: d.x + rng.range(-40, 40),
    y: d.y + rng.range(-40, 40),
    charted: false,
    scanProgress: 0,
    angle: rng.range(0, Math.PI * 2),
  }));
  const station = { x: 1380, y: 1060, r: 54, name: 'Haven Station' };
  const anomalies = ANOMALY_DEFS.map((d) => ({
    ...d, revealed: false, charted: false, scanProgress: 0, pulse: rng.range(0, Math.PI * 2),
  }));
  // Asteroid belts: a ring around the star + a scattered field in the lower-left.
  const asteroids = [];
  for (let i = 0; i < 26; i++) {
    const a = rng.range(0, Math.PI * 2);
    const rr = rng.range(star.heatR + 90, star.heatR + 340);
    asteroids.push({
      x: star.x + Math.cos(a) * rr, y: star.y + Math.sin(a) * rr,
      r: rng.range(12, 30), vx: rng.range(-6, 6), vy: rng.range(-6, 6),
      rot: rng.range(0, Math.PI * 2), vr: rng.range(-0.4, 0.4), kind: rng.int(0, 2),
    });
  }
  for (let i = 0; i < 16; i++) {
    asteroids.push({
      x: rng.range(300, 1400), y: rng.range(1800, 2800),
      r: rng.range(10, 26), vx: rng.range(-8, 8), vy: rng.range(-8, 8),
      rot: rng.range(0, Math.PI * 2), vr: rng.range(-0.5, 0.5), kind: rng.int(0, 2),
    });
  }
  // Background stars + nebula blobs (parallax layers).
  const bgStars = [];
  for (let i = 0; i < 260; i++) {
    bgStars.push({ x: rng.range(0, WORLD.w), y: rng.range(0, WORLD.h), s: rng.range(0.6, 2.2), layer: rng.pick([0.2, 0.35, 0.55]), tw: rng.range(0, Math.PI * 2) });
  }
  const nebulae = [];
  const nebColors = ['rgba(90,60,160,0.16)', 'rgba(30,110,140,0.15)', 'rgba(160,60,90,0.13)', 'rgba(60,90,180,0.14)'];
  for (let i = 0; i < 7; i++) {
    nebulae.push({ x: rng.range(300, 3700), y: rng.range(300, 2700), r: rng.range(280, 520), color: nebColors[i % nebColors.length] });
  }
  return { star, planets, station, anomalies, asteroids, bgStars, nebulae };
}

// ---- sector queries shared by scan / render / HUD ----

// Everything that can be scanned: planets plus revealed anomalies.
export function scannableBodies(sector) {
  const list = sector.planets.slice();
  for (const a of sector.anomalies) if (a.revealed) list.push(a);
  return list;
}

// Nearest uncharted scannable body within range of (x, y), or null.
export function nearestScannable(sector, x, y, range) {
  let best = null;
  let bestD = Infinity;
  for (const b of scannableBodies(sector)) {
    if (b.charted) continue;
    const d = Math.hypot(b.x - x, b.y - y) - b.r;
    if (d < range && d < bestD) { best = b; bestD = d; }
  }
  return best;
}
