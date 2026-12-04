// scan.js — scanning, discoveries, the survey log, signals and floating feedback text.
import { nearestScannable } from './sector.js';
import { scanRange, addFloat } from './ship.js';

export const SCAN_TIME = 2.2; // seconds of holding to chart a body

export function addLog(G, text, kind) {
  G.log.unshift({ text, t: G.time, kind: kind || 'info' });
  if (G.log.length > 9) G.log.length = 9;
}

// One scan step. `scanning` = player holds the scan key. dt in seconds.
export function updateScan(G, scanning, dt) {
  const range = scanRange(G);
  const target = nearestScannable(G.sector, G.ship.x, G.ship.y, range);
  G.scanTarget = target;
  if (!target) { G.scanProgress = 0; return; }
  const slow = Math.hypot(G.ship.vx, G.ship.vy) < 190;
  // Auto-scan when slow and in range; holding Space/E scans at full speed even moving.
  const rate = scanning ? 1 : (slow ? 0.55 : 0);
  if (rate > 0) {
    G.scanProgress += (dt / SCAN_TIME) * rate;
    if (Math.random() < dt * 6) {
      G.particles.push({
        x: G.ship.x + (Math.random() - 0.5) * 30,
        y: G.ship.y + (Math.random() - 0.5) * 30,
        vx: 0, vy: -30, life: 0.5, max: 0.5, size: 2, color: '#7fe0ff',
      });
    }
    if (G.scanProgress >= 1) completeScan(G, target);
  } else {
    G.scanProgress = Math.max(0, G.scanProgress - dt * 0.4);
  }
}

export function completeScan(G, body) {
  body.charted = true;
  body.scanProgress = 0;
  G.scanProgress = 0;
  const isPlanet = G.sector.planets.includes(body);
  if (isPlanet) G.charted++;
  G.data += body.data;
  G.ore += body.ore;
  addFloat(G, body.x, body.y - body.r - 18, `+${body.data} DATA`, '#ffd76a');
  addFloat(G, body.x, body.y - body.r + 4, `+${body.ore} ORE`, '#9be28a');
  addLog(G, `Charted ${body.name} — ${body.type || 'Anomaly Site'}. +${body.data} DATA, +${body.ore} ORE.`, 'discover');
  addLog(G, body.desc, 'flavor');
  if (G.audio) G.audio.chime();
  G.particles.push(...burst(G, body.x, body.y, body.r, '#ffd76a', 26));
  // A signal planet reveals its hidden anomaly site.
  if (body.signal && body.signalTarget !== undefined) {
    const an = G.sector.anomalies[body.signalTarget];
    if (an && !an.revealed) {
      an.revealed = true;
      addLog(G, `SIGNAL LOCK: ${body.name} points to a hidden site — ${an.name}. Follow the marker!`, 'signal');
      G.nav = { x: an.x, y: an.y, label: an.name };
      addFloat(G, G.ship.x, G.ship.y - 40, 'SIGNAL FOUND', '#ff9de2');
    }
  }
  if (isPlanet && G.charted >= 6) {
    // All six planets charted: mission complete (timer bonus keeps running).
    finishMission(G, true);
  }
}

export function finishMission(G, complete) {
  if (G.mode !== 'playing') return;
  const timeBonus = complete ? Math.round(G.timeLeft) * 2 : 0;
  G.data += timeBonus;
  G.mode = 'debrief';
  G.debrief = {
    title: complete ? 'SECTOR COMPLETE' : 'MISSION DEBRIEF',
    sub: complete
      ? `All six worlds charted. The Veridian Reach is mapped — time bonus +${timeBonus} DATA.`
      : 'Survey window closed. The Kestrel returns with what it found.',
    timeBonus,
  };
  if (G.audio) G.audio.fanfare();
}

export function burst(G, x, y, r, color, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 160;
    out.push({
      x: x + Math.cos(a) * r * 0.7, y: y + Math.sin(a) * r * 0.7,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.8, max: 0.8, size: 2 + Math.random() * 3, color,
    });
  }
  return out;
}

// Per-frame upkeep for floats + particles.
export function updateEffects(G, dt) {
  for (const f of G.floats) { f.y -= 34 * dt; f.life -= dt; }
  G.floats = G.floats.filter((f) => f.life > 0);
  for (const p of G.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= Math.exp(-1.2 * dt); p.vy *= Math.exp(-1.2 * dt);
    p.life -= dt;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  if (G.particles.length > 400) G.particles.length = 400;
  G.shake = Math.max(0, G.shake - dt * 26);
}
