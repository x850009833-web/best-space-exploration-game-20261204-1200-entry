// shots.js — deterministic ?shot= presets for the 4 screenshots (seed 7).
// Each preset puts the game into a readable, representative state and freezes the
// mission clock so the render is stable.
import { addLog } from './scan.js';
import { maxFuel } from './ship.js';

export function applyShot(G, shot) {
  // Every preset freezes the simulation: the screenshot shows exactly this state.
  G.frozen = true;
  if (shot === 'title') {
    // Title over the sector map: camera centred on the star + planets.
    G.mode = 'title';
    G.camera.x = 1360; G.camera.y = 1100;
    G.ship.x = 2000; G.ship.y = 1150; G.ship.vx = 0; G.ship.vy = 0;
    G.time = 12;
    return;
  }
  // All other presets play from a started game.
  G.mode = 'playing';
  G.time = 96;
  G.timeLeft = 264;
  G.log.length = 0;

  if (shot === 'play') {
    // Mid-flight: Kestrel thrusting toward Aurelia, scan ring active, fuel mid-tank.
    const p = G.sector.planets[0]; // Aurelia
    G.ship.x = p.x - 150; G.ship.y = p.y + 120;
    G.ship.vx = 60; G.ship.vy = -40;
    G.ship.angle = -0.6;
    G.ship.thrusting = true; G.ship.flame = 1;
    G.fuel = 62; G.hull = 88; G.data = 120; G.ore = 45;
    G.charted = 1;
    G.sector.planets[0].charted = true;
    // Place ship inside scan range of Dune so the ring + progress show.
    const dune = G.sector.planets[4];
    G.ship.x = dune.x - 130; G.ship.y = dune.y + 90;
    G.scanTarget = dune;
    G.scanProgress = 0.62;
    G.camera.x = Math.max(0, Math.min(2720, G.ship.x - 640));
    G.camera.y = Math.max(0, Math.min(2200, G.ship.y - 400));
    addLog(G, 'Charted Aurelia — Terran World. +120 DATA, +25 ORE.', 'discover');
    addLog(G, 'A green terran world — rivers, forests and a breathable sky.', 'flavor');
    addLog(G, 'Kestrel away. Survey the Veridian Reach — chart all 6 worlds.', 'info');
    // A few thrust particles so the flame reads.
    for (let i = 0; i < 10; i++) {
      G.particles.push({ x: G.ship.x - 20 + i * 3, y: G.ship.y + 24 + i, vx: -40, vy: 60, life: 0.4, max: 0.4, size: 3, color: '#ffb347' });
    }
    return;
  }

  if (shot === 'discover') {
    // Log full of discoveries, several planets charted, an anomaly revealed.
    const chartedNames = ['Aurelia', 'Brumax', 'Pyra', 'Dune'];
    for (const p of G.sector.planets) {
      if (chartedNames.includes(p.name)) p.charted = true;
    }
    G.charted = 4;
    G.data = 640; G.ore = 120; G.fuel = 74; G.hull = 92;
    G.sector.anomalies[0].revealed = true;
    G.nav = { x: G.sector.anomalies[0].x, y: G.sector.anomalies[0].y, label: 'THE HOLLOW SIGNAL' };
    const pyra = G.sector.planets[3];
    G.ship.x = pyra.x - 220; G.ship.y = pyra.y - 140;
    G.ship.angle = 0.8;
    G.camera.x = Math.max(0, Math.min(2720, G.ship.x - 640));
    G.camera.y = Math.max(0, Math.min(2200, G.ship.y - 400));
    addLog(G, 'SIGNAL LOCK: Pyra points to a hidden site — The Hollow Signal. Follow the marker!', 'signal');
    addLog(G, 'Charted Dune — Desert World. +110 DATA, +35 ORE.', 'discover');
    addLog(G, 'An endless desert world. Ancient riverbeds — and a signal buried under the dunes…', 'flavor');
    addLog(G, 'Charted Pyra — Volcanic World. +130 DATA, +45 ORE.', 'discover');
    addLog(G, 'A volcanic world of lava rivers. A repeating signal pulses from its dark side…', 'flavor');
    addLog(G, 'Charted Brumax — Gas Giant. +100 DATA, +40 ORE.', 'discover');
    addLog(G, 'Charted Aurelia — Terran World. +120 DATA, +25 ORE.', 'discover');
    return;
  }

  if (shot === 'debrief') {
    // Sector-complete debrief screen over a charted sector.
    for (const p of G.sector.planets) p.charted = true;
    G.sector.anomalies[0].revealed = true;
    G.sector.anomalies[0].charted = true;
    G.charted = 6;
    G.data = 1240; G.ore = 145; G.fuel = 41; G.hull = 76;
    G.timeLeft = 98;
    // Camera off-centre so the star sits top-left, clear of the debrief panel.
    G.ship.x = 2500; G.ship.y = 1800; G.ship.angle = -Math.PI / 2;
    G.camera.x = 1700; G.camera.y = 1300;
    G.mode = 'debrief';
    G.debrief = {
      title: 'SECTOR COMPLETE',
      sub: 'All six worlds charted. The Veridian Reach is mapped — time bonus +196 DATA.',
      timeBonus: 196,
    };
    addLog(G, 'Charted Thalassa — Ocean World. +120 DATA, +20 ORE.', 'discover');
    addLog(G, 'Charted Glaciem — Ice World. +110 DATA, +30 ORE.', 'discover');
    addLog(G, 'Charted The Hollow Signal — Anomaly Site. +200 DATA, +30 ORE.', 'discover');
    return;
  }
}
