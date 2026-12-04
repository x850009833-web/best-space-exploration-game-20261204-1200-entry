// render.js — canvas rendering: parallax starfield, nebulae, the star, distinct planets,
// station, asteroids, anomalies, the Kestrel with engine flame, particles, scan ring,
// floating text, nav marker and the heat zone.
import { clamp, lerp } from './random.js';

export const VIEW = { w: 1280, h: 800 };

export function createCamera() { return { x: 0, y: 0 }; }

export function updateCamera(G, dt) {
  const cam = G.camera;
  const tx = clamp(G.ship.x - VIEW.w / 2, 0, 4000 - VIEW.w);
  const ty = clamp(G.ship.y - VIEW.h / 2, 0, 3000 - VIEW.h);
  const k = 1 - Math.exp(-5 * dt);
  cam.x = lerp(cam.x, tx, k);
  cam.y = lerp(cam.y, ty, k);
}

export function render(G, ctx) {
  const cam = G.camera;
  const shakeX = G.shake > 0 ? (Math.random() - 0.5) * G.shake : 0;
  const shakeY = G.shake > 0 ? (Math.random() - 0.5) * G.shake : 0;
  ctx.save();
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  // Deep space background.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  bg.addColorStop(0, '#050914'); bg.addColorStop(0.55, '#0a1024'); bg.addColorStop(1, '#120a24');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawNebulae(G, ctx, cam);
  drawBgStars(G, ctx, cam);
  ctx.translate(-cam.x + shakeX, -cam.y + shakeY);
  drawHeatZone(G, ctx);
  drawStar(G, ctx);
  drawStation(G, ctx);
  drawPlanets(G, ctx);
  drawAnomalies(G, ctx);
  drawAsteroids(G, ctx);
  drawNavMarker(G, ctx);
  drawParticles(G, ctx);
  drawShip(G, ctx);
  drawScanRing(G, ctx);
  drawFloats(G, ctx);
  ctx.restore();
  drawVignette(ctx);
}

function drawNebulae(G, ctx, cam) {
  for (const n of G.sector.nebulae) {
    const x = n.x - cam.x * 0.25, y = n.y - cam.y * 0.25;
    const g = ctx.createRadialGradient(x, y, 0, x, y, n.r);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, n.r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBgStars(G, ctx, cam) {
  const t = G.time;
  for (const s of G.sector.bgStars) {
    const x = ((s.x - cam.x * s.layer) % 4000 + 4000) % 4000;
    const y = ((s.y - cam.y * s.layer) % 3000 + 3000) % 3000;
    const a = 0.45 + 0.4 * Math.sin(t * 1.5 + s.tw);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#dfe9ff';
    ctx.fillRect(x, y, s.s, s.s);
  }
  ctx.globalAlpha = 1;
}

function drawHeatZone(G, ctx) {
  const star = G.sector.star;
  const g = ctx.createRadialGradient(star.x, star.y, star.r, star.x, star.y, star.heatR + 60);
  g.addColorStop(0, 'rgba(255,120,40,0.20)');
  g.addColorStop(0.7, 'rgba(255,90,30,0.07)');
  g.addColorStop(1, 'rgba(255,90,30,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(star.x, star.y, star.heatR + 60, 0, Math.PI * 2); ctx.fill();
  // Dotted heat boundary.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,140,60,0.45)';
  ctx.setLineDash([6, 14]);
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(star.x, star.y, star.heatR + 60, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawStar(G, ctx) {
  const s = G.sector.star;
  const pulse = 1 + 0.03 * Math.sin(G.time * 2);
  const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 2.4);
  g.addColorStop(0, 'rgba(255,240,180,0.95)');
  g.addColorStop(0.25, 'rgba(255,190,90,0.55)');
  g.addColorStop(0.6, 'rgba(255,120,40,0.16)');
  g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 2.4, 0, Math.PI * 2); ctx.fill();
  const core = ctx.createRadialGradient(s.x - 20, s.y - 20, 0, s.x, s.y, s.r * pulse);
  core.addColorStop(0, '#fff7d6'); core.addColorStop(0.55, '#ffd76a'); core.addColorStop(1, '#ff8c2e');
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(s.x, s.y, s.r * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VERIDIAN', s.x, s.y + s.r + 26);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,200,120,0.8)';
  ctx.fillText('scoop fuel here — hull burns', s.x, s.y + s.r + 44);
}

function drawStation(G, ctx) {
  const st = G.sector.station;
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(Math.sin(G.time * 0.4) * 0.05);
  // Docking arms.
  ctx.strokeStyle = '#8fa8c9'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-58, 0); ctx.lineTo(58, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -58); ctx.lineTo(0, 58); ctx.stroke();
  // Ring.
  ctx.strokeStyle = '#c9d6ea'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#1d2c44';
  ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#123';
  ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('H', 0, 5);
  // Blinking beacon.
  const blink = 0.5 + 0.5 * Math.sin(G.time * 4);
  ctx.fillStyle = `rgba(255,80,80,${0.4 + 0.6 * blink})`;
  ctx.beginPath(); ctx.arc(0, -40, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(220,235,255,0.95)';
  ctx.font = '600 14px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('HAVEN STATION', st.x, st.y + 82);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(160,200,255,0.8)';
  ctx.fillText('refuel + upgrades', st.x, st.y + 100);
}

function drawPlanets(G, ctx) {
  for (const p of G.sector.planets) {
    ctx.save();
    // Atmosphere glow.
    const glow = ctx.createRadialGradient(p.x, p.y, p.r * 0.7, p.x, p.y, p.r * 1.5);
    glow.addColorStop(0, p.color + '55');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.5, 0, Math.PI * 2); ctx.fill();
    // Body.
    const g = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.1, p.x, p.y, p.r);
    g.addColorStop(0, p.color2);
    g.addColorStop(0.6, p.color);
    g.addColorStop(1, '#0c1220');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    // Type-specific surface detail.
    ctx.save();
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.clip();
    if (p.id === 'brumax') {
      for (let i = -3; i <= 3; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(255,220,160,0.35)' : 'rgba(120,60,20,0.3)';
        ctx.fillRect(p.x - p.r, p.y + i * p.r * 0.28 - 8, p.r * 2, 16);
      }
      ctx.fillStyle = 'rgba(220,90,40,0.55)';
      ctx.beginPath(); ctx.ellipse(p.x + p.r * 0.3, p.y + p.r * 0.25, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
    } else if (p.id === 'pyra') {
      ctx.strokeStyle = 'rgba(255,190,60,0.85)'; ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = p.angle + i * 1.7;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * p.r * 0.3, p.y + Math.sin(a) * p.r * 0.3);
        ctx.lineTo(p.x + Math.cos(a + 0.5) * p.r * 0.8, p.y + Math.sin(a + 0.5) * p.r * 0.8);
        ctx.stroke();
      }
    } else if (p.id === 'glaciem') {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const a = p.angle + i * 1.3;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * p.r * 0.2, p.y + Math.sin(a) * p.r * 0.2);
        ctx.lineTo(p.x + Math.cos(a) * p.r * 0.95, p.y + Math.sin(a) * p.r * 0.95);
        ctx.stroke();
      }
    } else if (p.id === 'aurelia') {
      ctx.fillStyle = 'rgba(40,120,60,0.6)';
      ctx.beginPath(); ctx.ellipse(p.x - p.r * 0.3, p.y - p.r * 0.2, 30, 18, 0.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(p.x + p.r * 0.35, p.y + p.r * 0.3, 26, 15, -0.4, 0, Math.PI * 2); ctx.fill();
    } else if (p.id === 'dune') {
      ctx.strokeStyle = 'rgba(140,95,40,0.5)'; ctx.lineWidth = 4;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.arc(p.x, p.y + i * p.r * 0.3, p.r * 0.9, 0.3, Math.PI - 0.3);
        ctx.stroke();
      }
    } else if (p.id === 'thalassa') {
      ctx.fillStyle = 'rgba(180,240,255,0.5)';
      ctx.beginPath(); ctx.ellipse(p.x - p.r * 0.2, p.y + p.r * 0.1, 34, 8, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(p.x + p.r * 0.3, p.y - p.r * 0.3, 24, 6, -0.3, 0, Math.PI * 2); ctx.fill();
    }
    // Night side shading.
    ctx.fillStyle = 'rgba(4,8,18,0.35)';
    ctx.beginPath(); ctx.arc(p.x + p.r * 0.3, p.y + p.r * 0.3, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Charted badge.
    if (p.charted) {
      ctx.fillStyle = '#9be28a';
      ctx.beginPath(); ctx.arc(p.x + p.r * 0.72, p.y - p.r * 0.72, 15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#12351a'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x + p.r * 0.72 - 7, p.y - p.r * 0.72);
      ctx.lineTo(p.x + p.r * 0.72 - 1, p.y - p.r * 0.72 + 6);
      ctx.lineTo(p.x + p.r * 0.72 + 8, p.y - p.r * 0.72 - 6);
      ctx.stroke();
    }
    // Scan progress ring.
    if (G.scanTarget === p && G.scanProgress > 0) {
      ctx.strokeStyle = 'rgba(127,224,255,0.9)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 14, -Math.PI / 2, -Math.PI / 2 + G.scanProgress * Math.PI * 2); ctx.stroke();
    }
    // Label.
    ctx.fillStyle = 'rgba(225,238,255,0.95)';
    ctx.font = '600 14px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(p.name.toUpperCase(), p.x, p.y + p.r + 24);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = p.charted ? 'rgba(155,226,138,0.9)' : 'rgba(160,200,255,0.75)';
    ctx.fillText(p.charted ? '✓ CHARTED' : p.type, p.x, p.y + p.r + 42);
    ctx.restore();
  }
}

function drawAnomalies(G, ctx) {
  for (const a of G.sector.anomalies) {
    if (!a.revealed) continue;
    const pulse = 1 + 0.15 * Math.sin(G.time * 3 + a.pulse);
    const g = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, a.r * 2);
    g.addColorStop(0, 'rgba(255,157,226,0.5)');
    g.addColorStop(1, 'rgba(255,157,226,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(a.x, a.y, a.r * 2, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(a.x, a.y); ctx.rotate(Math.sin(G.time * 0.8 + a.pulse) * 0.2);
    ctx.fillStyle = '#2a1b33';
    ctx.strokeStyle = '#ff9de2'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -a.r * pulse); ctx.lineTo(a.r * 0.55, 0);
    ctx.lineTo(0, a.r * pulse); ctx.lineTo(-a.r * 0.55, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#ff9de2';
    ctx.beginPath(); ctx.arc(a.x, a.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,245,0.95)';
    ctx.font = '600 14px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(a.name.toUpperCase(), a.x, a.y + a.r + 24);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = a.charted ? 'rgba(155,226,138,0.9)' : 'rgba(255,157,226,0.8)';
    ctx.fillText(a.charted ? '✓ CHARTED' : 'ANOMALY — scan it', a.x, a.y + a.r + 42);
    if (G.scanTarget === a && G.scanProgress > 0) {
      ctx.strokeStyle = 'rgba(255,157,226,0.9)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(a.x, a.y, a.r + 14, -Math.PI / 2, -Math.PI / 2 + G.scanProgress * Math.PI * 2); ctx.stroke();
    }
  }
}

function drawAsteroids(G, ctx) {
  for (const a of G.sector.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y); ctx.rotate(a.rot);
    ctx.fillStyle = '#6b5f52';
    ctx.strokeStyle = '#3d362e'; ctx.lineWidth = 2;
    ctx.beginPath();
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const ang = (i / n) * Math.PI * 2;
      const rr = a.r * (0.78 + 0.22 * Math.sin(ang * 2.7 + a.kind * 3));
      const px = Math.cos(ang) * rr, py = Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(200,180,150,0.35)';
    ctx.beginPath(); ctx.arc(-a.r * 0.25, -a.r * 0.2, a.r * 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawNavMarker(G, ctx) {
  if (!G.nav) return;
  const { x, y, label } = G.nav;
  const bob = Math.sin(G.time * 3) * 6;
  ctx.save();
  ctx.strokeStyle = '#ff9de2'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y - 60 + bob, 12, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - 48 + bob); ctx.lineTo(x, y - 26 + bob); ctx.stroke();
  ctx.fillStyle = '#ff9de2';
  ctx.beginPath(); ctx.moveTo(x - 6, y - 26 + bob); ctx.lineTo(x + 6, y - 26 + bob); ctx.lineTo(x, y - 14 + bob); ctx.closePath(); ctx.fill();
  ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,220,245,0.95)';
  ctx.fillText(label, x, y - 78 + bob);
  ctx.restore();
}

function drawParticles(G, ctx) {
  for (const p of G.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (p.life / p.max), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShip(G, ctx) {
  const s = G.ship;
  if (s.invuln > 0 && Math.floor(G.time * 14) % 2 === 0) return; // blink while invulnerable
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  // Engine flame.
  if (s.flame > 0) {
    const len = 26 + Math.random() * 14;
    const g = ctx.createLinearGradient(0, 12, 0, 12 + len);
    g.addColorStop(0, 'rgba(255,220,120,0.95)');
    g.addColorStop(0.5, 'rgba(255,140,50,0.7)');
    g.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-7, 12); ctx.lineTo(0, 12 + len); ctx.lineTo(7, 12); ctx.closePath(); ctx.fill();
  }
  // Hull: a sleek survey dart.
  ctx.fillStyle = '#dfe8f5';
  ctx.strokeStyle = '#5a6b85'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -20); ctx.lineTo(13, 12); ctx.lineTo(6, 8); ctx.lineTo(0, 12); ctx.lineTo(-6, 8); ctx.lineTo(-13, 12);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Canopy + stripe.
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath(); ctx.ellipse(0, -8, 4.5, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff9d2e';
  ctx.fillRect(-2, 2, 4, 8);
  ctx.restore();
  // Scoop glow.
  if (s.scoop) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,180,60,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(s.x, s.y, 30 + Math.sin(G.time * 6) * 3, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,200,90,0.95)';
    ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('SOLAR SCOOP +FUEL', s.x, s.y - 34);
    ctx.restore();
  }
}

function drawScanRing(G, ctx) {
  const t = G.scanTarget;
  if (!t || G.scanProgress <= 0) return;
  const s = G.ship;
  ctx.save();
  ctx.strokeStyle = 'rgba(127,224,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 8]);
  ctx.beginPath(); ctx.arc(s.x, s.y, 46 + Math.sin(G.time * 5) * 3, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#7fe0ff';
  ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(t.x, t.y); ctx.stroke();
  ctx.fillStyle = '#bfefff';
  ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  const pct = Math.floor(G.scanProgress * 100);
  ctx.fillText(`SCANNING ${t.name.toUpperCase()} ${pct}%`, (s.x + t.x) / 2, (s.y + t.y) / 2 - 14);
  ctx.restore();
}

function drawFloats(G, ctx) {
  ctx.save();
  ctx.font = '700 16px system-ui, sans-serif'; ctx.textAlign = 'center';
  for (const f of G.floats) {
    ctx.globalAlpha = clamp(f.life / f.max, 0, 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawVignette(ctx) {
  const g = ctx.createRadialGradient(640, 400, 380, 640, 400, 760);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(2,4,12,0.5)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}
