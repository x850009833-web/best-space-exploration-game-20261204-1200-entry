// hud.js — DOM HUD: resource bars, survey log, minimap star chart, station shop,
// title / debrief overlays. The canvas draws the world; the DOM draws the interface.
import { fmtTime, clamp } from './random.js';
import { UPGRADES, maxFuel, buyUpgrade, refuelAtStation } from './ship.js';

let els = null;
let minimapCtx = null;
let lastShopState = '';

export function initHud(G) {
  els = {
    hud: document.getElementById('hud'),
    data: document.getElementById('hud-data'),
    fuelBar: document.getElementById('hud-fuel-bar'),
    fuelText: document.getElementById('hud-fuel-text'),
    hullBar: document.getElementById('hud-hull-bar'),
    hullText: document.getElementById('hud-hull-text'),
    ore: document.getElementById('hud-ore'),
    timer: document.getElementById('hud-timer'),
    charted: document.getElementById('hud-charted'),
    log: document.getElementById('log'),
    logList: document.getElementById('log-list'),
    minimap: document.getElementById('minimap'),
    hint: document.getElementById('hint'),
    shop: document.getElementById('shop'),
    shopList: document.getElementById('shop-list'),
    shopFuel: document.getElementById('shop-fuel'),
    title: document.getElementById('title-screen'),
    debrief: document.getElementById('debrief-screen'),
    debriefTitle: document.getElementById('debrief-title'),
    debriefSub: document.getElementById('debrief-sub'),
    debriefStats: document.getElementById('debrief-stats'),
    debriefLog: document.getElementById('debrief-log'),
    toast: document.getElementById('toast'),
  };
  minimapCtx = els.minimap.getContext('2d');
  els.shopFuel.addEventListener('click', () => {
    const gained = refuelAtStation(G);
    if (gained > 0) {
      showToast(G, `Refuelled +${Math.round(gained)} FUEL`);
      if (G.audio) G.audio.blip();
    } else if (G.audio) G.audio.deny();
    renderShop(G);
  });
  els.shopList.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-upgrade]');
    if (!btn) return;
    const ok = buyUpgrade(G, btn.dataset.upgrade);
    if (ok) {
      showToast(G, `${UPGRADES[btn.dataset.upgrade].name} installed!`);
      if (G.audio) G.audio.chime();
    } else if (G.audio) G.audio.deny();
    renderShop(G);
  });
}

export function updateHud(G) {
  if (!els) return;
  els.data.textContent = String(G.data);
  const mf = maxFuel(G);
  els.fuelBar.style.width = `${clamp((G.fuel / mf) * 100, 0, 100)}%`;
  els.fuelText.textContent = `${Math.round(G.fuel)} / ${mf}`;
  els.fuelBar.classList.toggle('low', G.fuel < 25);
  els.hullBar.style.width = `${clamp(G.hull, 0, 100)}%`;
  els.hullText.textContent = `${Math.round(G.hull)}%`;
  els.hullBar.classList.toggle('low', G.hull < 30);
  els.ore.textContent = String(G.ore);
  els.timer.textContent = fmtTime(G.timeLeft);
  els.timer.classList.toggle('low', G.timeLeft < 60);
  els.charted.textContent = `${G.charted} / 6`;
  renderLog(G);
  drawMinimap(G);
  updateHint(G);
  updateShopVisibility(G);
  // Screen visibility by mode.
  els.title.classList.toggle('hidden', G.mode !== 'title');
  els.debrief.classList.toggle('hidden', G.mode !== 'debrief' && G.mode !== 'gameover');
  els.hud.classList.toggle('hidden', G.mode === 'title');
  els.log.classList.toggle('hidden', G.mode === 'title');
  if (G.mode === 'debrief' || G.mode === 'gameover') renderDebrief(G);
}

function renderLog(G) {
  const html = G.log.map((e) => {
    const cls = e.kind === 'discover' ? 'log-discover' : e.kind === 'signal' ? 'log-signal' : e.kind === 'flavor' ? 'log-flavor' : '';
    return `<div class="log-entry ${cls}"><span class="log-time">${fmtTime(e.t)}</span>${escapeHtml(e.text)}</div>`;
  }).join('');
  if (els.logList.dataset.html !== html) {
    els.logList.innerHTML = html;
    els.logList.dataset.html = html;
  }
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function drawMinimap(G) {
  const c = minimapCtx;
  const W = 200, H = 150;
  c.clearRect(0, 0, W, H);
  c.fillStyle = 'rgba(6,12,26,0.85)';
  c.fillRect(0, 0, W, H);
  const sx = (x) => (x / 4000) * W;
  const sy = (y) => (y / 3000) * H;
  // Star.
  c.fillStyle = '#ffd76a';
  c.beginPath(); c.arc(sx(G.sector.star.x), sy(G.sector.star.y), 5, 0, Math.PI * 2); c.fill();
  // Planets.
  for (const p of G.sector.planets) {
    c.fillStyle = p.charted ? '#9be28a' : p.color;
    c.beginPath(); c.arc(sx(p.x), sy(p.y), p.charted ? 4 : 3.5, 0, Math.PI * 2); c.fill();
    if (!p.charted) {
      c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1;
      c.beginPath(); c.arc(sx(p.x), sy(p.y), 6, 0, Math.PI * 2); c.stroke();
    }
  }
  // Anomalies (only once revealed).
  for (const a of G.sector.anomalies) {
    if (!a.revealed) continue;
    c.fillStyle = '#ff9de2';
    c.beginPath(); c.arc(sx(a.x), sy(a.y), 4, 0, Math.PI * 2); c.fill();
  }
  // Station.
  c.fillStyle = '#ffd76a';
  c.fillRect(sx(G.sector.station.x) - 3, sy(G.sector.station.y) - 3, 6, 6);
  // Ship.
  c.fillStyle = '#ffffff';
  c.beginPath(); c.arc(sx(G.ship.x), sy(G.ship.y), 3, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.7)';
  c.beginPath(); c.arc(sx(G.ship.x), sy(G.ship.y), 6, 0, Math.PI * 2); c.stroke();
  // Nav marker.
  if (G.nav) {
    c.strokeStyle = '#ff9de2'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(sx(G.nav.x), sy(G.nav.y), 7, 0, Math.PI * 2); c.stroke();
  }
  // Viewport rectangle.
  c.strokeStyle = 'rgba(127,224,255,0.55)';
  c.strokeRect(sx(G.camera.x), sy(G.camera.y), (1280 / 4000) * W, (800 / 3000) * H);
}

function updateHint(G) {
  if (G.mode !== 'playing') { els.hint.textContent = ''; return; }
  if (G.scanTarget) {
    const slow = Math.hypot(G.ship.vx, G.ship.vy) < 190;
    els.hint.textContent = G.scanProgress > 0
      ? `Scanning ${G.scanTarget.name}… ${Math.floor(G.scanProgress * 100)}%`
      : slow
        ? `In range of ${G.scanTarget.name} — auto-scanning… or hold SPACE`
        : `Near ${G.scanTarget.name} — hold SPACE to scan (slow down to scan faster)`;
  } else if (nearStation(G)) {
    els.hint.textContent = 'Docked at Haven Station — refuel and buy upgrades below';
  } else if (G.ship.scoop) {
    els.hint.textContent = 'SOLAR SCOOP: free fuel — but the hull is burning!';
  } else if (G.fuel < 25) {
    els.hint.textContent = 'LOW FUEL — reach Haven Station or scoop at the star';
  } else {
    els.hint.textContent = 'WASD / arrows to fly · hold SPACE to scan · click to set a nav marker';
  }
}

export function nearStation(G) {
  return Math.hypot(G.ship.x - G.sector.station.x, G.ship.y - G.sector.station.y) < 190;
}

function updateShopVisibility(G) {
  const show = G.mode === 'playing' && nearStation(G);
  els.shop.classList.toggle('hidden', !show);
  if (show) renderShop(G);
}

function renderShop(G) {
  const key = [G.ore, G.upgrades.tank, G.upgrades.engine, G.upgrades.scan, Math.round(G.fuel)].join('|');
  if (key === lastShopState) return;
  lastShopState = key;
  els.shopFuel.textContent = `⛽ Refuel — 1 ORE = 6 FUEL (have ${G.ore} ORE)`;
  els.shopList.innerHTML = Object.entries(UPGRADES).map(([k, d]) => {
    const lvl = G.upgrades[k];
    const maxed = lvl >= d.max;
    const afford = G.ore >= d.cost;
    return `<button data-upgrade="${k}" ${maxed || !afford ? 'disabled' : ''} class="shop-btn">
      <span class="shop-name">${d.name} ${'●'.repeat(lvl)}${'○'.repeat(d.max - lvl)}</span>
      <span class="shop-desc">${maxed ? 'MAXED' : `${d.desc} — ${d.cost} ORE`}</span>
    </button>`;
  }).join('');
}

function renderDebrief(G) {
  const d = G.debrief || { title: 'MISSION DEBRIEF', sub: '' };
  els.debriefTitle.textContent = d.title;
  els.debriefSub.textContent = d.sub;
  const discovered = G.sector.planets.filter((p) => p.charted).map((p) => p.name)
    .concat(G.sector.anomalies.filter((a) => a.charted).map((a) => a.name));
  els.debriefStats.innerHTML = `
    <div class="stat"><span class="stat-num">${G.data}</span><span class="stat-label">DATA</span></div>
    <div class="stat"><span class="stat-num">${G.charted} / 6</span><span class="stat-label">PLANETS CHARTED</span></div>
    <div class="stat"><span class="stat-num">${G.sector.anomalies.filter((a) => a.charted).length} / 2</span><span class="stat-label">ANOMALIES</span></div>
    <div class="stat"><span class="stat-num">${G.ore}</span><span class="stat-label">ORE</span></div>
    <div class="stat"><span class="stat-num">${Math.round(G.hull)}%</span><span class="stat-label">HULL</span></div>`;
  els.debriefLog.innerHTML = discovered.length
    ? `<div class="debrief-discoveries">Discovered: ${discovered.map(escapeHtml).join(' · ')}</div>`
    : '<div class="debrief-discoveries">Nothing charted this run — fly closer and hold SPACE to scan.</div>';
}

let toastTimer = 0;
export function showToast(G, text) {
  els.toast.textContent = text;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 2200);
}

// Title-screen briefing line: shows the sector name and the mission clock.
export function updateTitleScreen(G) {
  if (!els) return;
  const brief = document.getElementById('title-brief');
  if (brief) {
    brief.textContent = `Chart all 6 worlds of the Veridian Reach before the 06:00 survey window closes. ` +
      `Fuel is precious — coast when you can, refuel at Haven Station, or risk the star's fire.`;
  }
}
