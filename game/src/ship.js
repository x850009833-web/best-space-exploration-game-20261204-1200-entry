// ship.js — the survey ship Kestrel: inertia physics, thrust, fuel, hull, upgrades,
// refuel at the station and solar-scooping near the star.
import { clamp, dist } from './random.js';

// Floating "+DATA" style text, shared by ship + scan effects.
export function addFloat(G, x, y, text, color) {
  G.floats.push({ x, y, text, color: color || '#8fe3ff', life: 1.4, max: 1.4 });
}

export const UPGRADES = {
  tank: { name: 'Extended Tank', desc: '+40 max fuel', cost: 25, max: 2 },
  engine: { name: 'Ion Engine Mk II', desc: '+35% thrust', cost: 30, max: 2 },
  scan: { name: 'Long-Range Array', desc: '+70 scan range', cost: 25, max: 2 },
};

export function maxFuel(G) { return 100 + 40 * G.upgrades.tank; }
export function thrustPower(G) { return 260 * (1 + 0.35 * G.upgrades.engine); }
export function scanRange(G) { return 190 + 70 * G.upgrades.scan; }

export function createShip() {
  return {
    x: 1380, y: 1240, vx: 0, vy: 0, angle: -Math.PI / 2,
    thrusting: false, invuln: 0, scoop: false, flame: 0,
  };
}

// One physics step. `input` = {up,down,left,right} thrust flags. dt in seconds.
export function updateShip(G, input, dt) {
  const s = G.ship;
  const p = thrustPower(G);
  let ax = 0, ay = 0;
  if (input.up) { ax += Math.sin(s.angle) * p; ay += -Math.cos(s.angle) * p; }
  if (input.down) { ax -= Math.sin(s.angle) * p * 0.55; ay += Math.cos(s.angle) * p * 0.55; }
  if (input.left) s.angle -= 2.6 * dt;
  if (input.right) s.angle += 2.6 * dt;
  const thrusting = input.up || input.down;
  if (thrusting && G.fuel > 0) {
    s.vx += ax * dt; s.vy += ay * dt;
    G.fuel = Math.max(0, G.fuel - (input.up ? 7.5 : 4.5) * dt);
    s.flame = 1;
    if (Math.random() < 0.6) spawnThrustParticle(G);
  } else {
    s.flame = Math.max(0, s.flame - dt * 6);
  }
  s.thrusting = thrusting && G.fuel > 0;
  // Gentle drag so the ship drifts but stays controllable.
  const drag = Math.exp(-0.22 * dt);
  s.vx *= drag; s.vy *= drag;
  const speed = Math.hypot(s.vx, s.vy);
  const maxSpeed = 340;
  if (speed > maxSpeed) { s.vx *= maxSpeed / speed; s.vy *= maxSpeed / speed; }
  s.x += s.vx * dt; s.y += s.vy * dt;
  // World bounds: soft bounce.
  if (s.x < 40) { s.x = 40; s.vx = Math.abs(s.vx) * 0.5; }
  if (s.x > 3960) { s.x = 3960; s.vx = -Math.abs(s.vx) * 0.5; }
  if (s.y < 40) { s.y = 40; s.vy = Math.abs(s.vy) * 0.5; }
  if (s.y > 2960) { s.y = 2960; s.vy = -Math.abs(s.vy) * 0.5; }
  if (s.invuln > 0) s.invuln -= dt;
  // Star heat zone: free fuel from the solar scoop, but hull burns.
  const star = G.sector.star;
  const dStar = dist(s.x, s.y, star.x, star.y);
  s.scoop = dStar < star.heatR + 60 && dStar > star.r + 30;
  if (s.scoop) {
    G.fuel = Math.min(maxFuel(G), G.fuel + 16 * dt);
    damageHull(G, 5 * dt, false);
  }
  if (dStar < star.r + 24) {
    // Bounced off the star itself — hard.
    const a = Math.atan2(s.y - star.y, s.x - star.x);
    s.x = star.x + Math.cos(a) * (star.r + 26);
    s.y = star.y + Math.sin(a) * (star.r + 26);
    s.vx = Math.cos(a) * 220; s.vy = Math.sin(a) * 220;
    damageHull(G, 12, true);
  }
  // Planet gravity-light collision: bounce off, small damage.
  for (const pl of G.sector.planets) {
    const d = dist(s.x, s.y, pl.x, pl.y);
    if (d < pl.r + 16) {
      const a = Math.atan2(s.y - pl.y, s.x - pl.x);
      s.x = pl.x + Math.cos(a) * (pl.r + 18);
      s.y = pl.y + Math.sin(a) * (pl.r + 18);
      const push = 160;
      s.vx = Math.cos(a) * push; s.vy = Math.sin(a) * push;
      damageHull(G, 6, true);
    }
  }
  // Asteroid collisions.
  for (const ast of G.sector.asteroids) {
    const d = dist(s.x, s.y, ast.x, ast.y);
    if (d < ast.r + 14 && s.invuln <= 0) {
      const a = Math.atan2(s.y - ast.y, s.x - ast.x);
      s.vx = Math.cos(a) * 240; s.vy = Math.sin(a) * 240;
      damageHull(G, 10, true);
      G.shake = Math.min(18, G.shake + 10);
      addFloat(G, s.x, s.y - 30, '-10 HULL', '#ff6b5e');
      s.invuln = 1.0;
    }
  }
}

export function damageHull(G, amount, shakeIt) {
  if (G.mode !== 'playing') return;
  G.hull = Math.max(0, G.hull - amount);
  if (shakeIt) G.shake = Math.min(16, G.shake + 6);
  if (G.hull <= 0) {
    G.mode = 'gameover';
    G.debrief = { title: 'SHIP LOST', sub: 'The Kestrel did not come home.' };
    if (G.audio) G.audio.thud();
  }
}

// Refuel at the station: 1 ore = 6 fuel, up to the tank. Returns fuel gained.
export function refuelAtStation(G) {
  if (G.ore <= 0) return 0;
  const need = maxFuel(G) - G.fuel;
  if (need <= 0.5) return 0;
  const oreUse = Math.min(G.ore, Math.ceil(need / 6));
  const gained = Math.min(need, oreUse * 6);
  G.ore -= oreUse;
  G.fuel += gained;
  return gained;
}

export function buyUpgrade(G, key) {
  const def = UPGRADES[key];
  if (!def) return false;
  if (G.upgrades[key] >= def.max) return false;
  if (G.ore < def.cost) return false;
  G.ore -= def.cost;
  G.upgrades[key]++;
  return true;
}

export function spawnThrustParticle(G) {
  const s = G.ship;
  const bx = s.x - Math.sin(s.angle) * 16;
  const by = s.y + Math.cos(s.angle) * 16;
  G.particles.push({
    x: bx, y: by,
    vx: -Math.sin(s.angle) * 90 + (Math.random() - 0.5) * 50 - s.vx * 0.3,
    vy: Math.cos(s.angle) * 90 + (Math.random() - 0.5) * 50 - s.vy * 0.3,
    life: 0.45, max: 0.45, size: 3 + Math.random() * 3,
    color: Math.random() < 0.5 ? '#ffb347' : '#7fd4ff',
  });
}
