// render.js — the canvas painter: sky, weather, parallax shores for the six
// waters, animated water, boat and angler, line and bobber, particles,
// floating text. Pure drawing: main.js owns state and hands a view object.

import { clamp, lerp, TAU, mixHex, rgba } from './rng.js';
import { daylight, timeBand } from './sim.js';
import { seasonForDay } from './data-world.js';
import { drawFish } from './fishart.js';

export const W = 1280;
export const H = 720;
export const WATER_Y = 438;
export const BOAT_X = 252;
export const AIM_MIN_X = 430;
export const AIM_MAX_X = 1190;

// Depth band by cast distance fraction (0 near .. 1 far).
export function depthForFrac(frac) {
  if (frac < 0.38) return 'shallow';
  if (frac < 0.72) return 'mid';
  return 'deep';
}
export const fracForX = (x) => clamp((x - AIM_MIN_X) / (AIM_MAX_X - AIM_MIN_X), 0, 1);
export const xForFrac = (f) => AIM_MIN_X + f * (AIM_MAX_X - AIM_MIN_X);

// ---------- particles & floating text ----------
export class Particles {
  constructor() { this.list = []; this.floaters = []; this.enabled = true; }
  splash(x, y, n = 26, color = '#dff6ff', spread = 1) {
    if (!this.enabled) n = Math.min(n, 5);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.5 * spread;
      const sp = 90 + Math.random() * 260 * spread;
      this.list.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0, ttl: 0.5 + Math.random() * 0.55, r: 1.4 + Math.random() * 3.2, color, grav: 640,
      });
    }
  }
  ring(x, y, color = 'rgba(220,246,255,0.8)', maxR = 64) {
    this.list.push({ ring: true, x, y, r: 4, maxR, life: 0, ttl: 1.15, color, vx: 0, vy: 0, grav: 0 });
  }
  sparkle(x, y, n = 18, color = '#ffcf6e') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = 24 + Math.random() * 90;
      this.list.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 42,
        life: 0, ttl: 0.7 + Math.random() * 0.7, r: 1.6 + Math.random() * 2.6, color, grav: -30,
      });
    }
  }
  text(x, y, str, color = '#ffffff', size = 21) {
    this.floaters.push({ x, y, str, color, size, life: 0, ttl: 1.7 });
  }
  step(dt) {
    for (const p of this.list) {
      p.life += dt;
      if (p.ring) { p.r = lerp(4, p.maxR, p.life / p.ttl); continue; }
      p.vy += p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y > WATER_Y + 46 && p.grav > 0) p.life = Math.max(p.life, p.ttl - 0.12);
    }
    this.list = this.list.filter((p) => p.life < p.ttl);
    for (const f of this.floaters) { f.life += dt; f.y -= dt * 42; }
    this.floaters = this.floaters.filter((f) => f.life < f.ttl);
  }
  draw(ctx) {
    for (const p of this.list) {
      const a = 1 - p.life / p.ttl;
      if (p.ring) {
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = a * 0.75;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.r, p.r * 0.3, 0, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      const a = f.life < 0.15 ? f.life / 0.15 : 1 - Math.max(0, (f.life - f.ttl + 0.45) / 0.45);
      ctx.globalAlpha = clamp(a, 0, 1);
      ctx.font = `800 ${f.size}px "Segoe UI", system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(4,24,34,0.85)';
      ctx.strokeText(f.str, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.str, f.x, f.y);
      ctx.globalAlpha = 1;
    }
  }
}

// Deterministic pseudo-random from an integer seed (stable scenery).
function seeded(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export class ScenePainter {
  constructor(ctx) {
    this.ctx = ctx;
    this.lightning = 0;
    this.rainDrops = Array.from({ length: 170 }, (_, i) => ({
      x: seeded(i * 3 + 1) * W, y: seeded(i * 3 + 2) * H, v: 620 + seeded(i * 3 + 3) * 380,
    }));
    this.stars = Array.from({ length: 150 }, (_, i) => ({
      x: seeded(i * 5 + 11) * W, y: seeded(i * 5 + 12) * 380, r: 0.7 + seeded(i * 5 + 13) * 1.7,
      tw: seeded(i * 5 + 14) * TAU,
    }));
    this.clouds = Array.from({ length: 9 }, (_, i) => ({
      x: seeded(i * 7 + 21) * (W + 300) - 150, y: 34 + seeded(i * 7 + 22) * 150,
      s: 0.7 + seeded(i * 7 + 23) * 1.15, v: 4 + seeded(i * 7 + 24) * 9,
    }));
  }

  // view: {state, loc, t, phase, aimFrac, power, sweet, bobber, lineTo,
  //        rodBend, hooked:{sp,fish,x,y}, jumpers, particles, shake, titleMode}
  draw(view) {
    const ctx = this.ctx;
    const { state, loc, t } = view;
    const day = daylight(state.clockMin);
    const band = timeBand(state.clockMin);
    ctx.save();
    if (view.shake > 0) {
      ctx.translate((Math.random() - 0.5) * view.shake, (Math.random() - 0.5) * view.shake);
    }
    this.drawSky(view, day, band);
    this.drawCelestial(view, day, band);
    this.drawBirds(view, day);
    if (day < 0.3) this.drawShootingStars(view);
    if (state.weather === 'aurora' || (band === 'night' && loc.id === 'lagoon')) this.drawAurora(t, day);
    this.drawClouds(view, day);
    this.drawShore(view, day);
    this.drawShoreDetail(view, day);
    this.drawWater(view, day);
    this.drawFishShadows(view, day);
    this.drawJumpers(view);
    this.drawBoatAndAngler(view, day);
    this.drawLineAndBobber(view);
    if (view.hooked) this.drawHooked(view);
    view.particles.draw(ctx);
    this.drawWeatherFx(view, day);
    if (view.phase === 'aim' || view.phase === 'power') this.drawAimGuide(view);
    ctx.restore();
    this.drawVignette(day);
  }

  skyColors(view, day, band) {
    const { state, loc } = view;
    const season = seasonForDay(state.day);
    let top = mixHex('#0a1830', loc.sky[0], day);
    let horizon = mixHex('#1c2c4a', loc.sky[1], day);
    if (band === 'dawn' || band === 'dusk') {
      const glow = band === 'dawn' ? '#ffb08a' : '#ff9a7a';
      horizon = mixHex(horizon.startsWith('#') ? horizon : '#8a6a7a', glow, 0.55);
      top = mixHex('#1c2c52', '#5a7aa8', 0.4);
    }
    if (state.weather === 'storm') { top = mixHex('#232a38', top.startsWith('#') ? top : '#3a4a5e', 0.35); }
    if (state.weather === 'fog') { top = mixHex(top.startsWith('#') ? top : '#5a6e7a', '#aebfc2', 0.55); horizon = mixHex('#8a9ea2', '#c2d2d2', day * 0.5); }
    if (state.weather === 'rain') { top = mixHex(top.startsWith('#') ? top : '#3a4a5e', '#4a5e72', 0.5); }
    void season;
    return [top, horizon];
  }

  drawSky(view, day, band) {
    const ctx = this.ctx;
    const [top, horizon] = this.skyColors(view, day, band);
    const g = ctx.createLinearGradient(0, 0, 0, WATER_Y + 30);
    g.addColorStop(0, top);
    g.addColorStop(1, horizon);
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, W + 40, WATER_Y + 50);
    if (day < 0.55) {
      for (const s of this.stars) {
        const a = (0.55 - day) * (0.55 + 0.45 * Math.sin(view.t * 2 + s.tw));
        ctx.globalAlpha = clamp(a, 0, 0.9);
        ctx.fillStyle = '#eef6ff';
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  drawCelestial(view, day, band) {
    const ctx = this.ctx;
    const h = view.state.clockMin / 60;
    // Sun path 5.5h..20.5h, moon path the rest.
    const sunT = clamp((h - 5.5) / 15, 0, 1);
    if (h > 5 && h < 21) {
      const x = lerp(120, W - 120, sunT);
      const y = WATER_Y - 40 - Math.sin(sunT * Math.PI) * 300;
      const warm = band === 'dawn' || band === 'dusk';
      const glow = ctx.createRadialGradient(x, y, 4, x, y, warm ? 190 : 130);
      glow.addColorStop(0, warm ? 'rgba(255,176,102,0.85)' : 'rgba(255,240,190,0.8)');
      glow.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 200, y - 200, 400, 400);
      ctx.fillStyle = warm ? '#ffb066' : '#fff3c4';
      ctx.beginPath(); ctx.arc(x, y, warm ? 34 : 27, 0, TAU); ctx.fill();
    }
    if (day < 0.5) {
      const moonT = h >= 20 ? (h - 20) / 9 : (h + 4) / 9;
      const x = lerp(180, W - 220, clamp(moonT, 0, 1));
      const y = 96 + Math.sin(clamp(moonT, 0, 1) * Math.PI) * -34;
      const glow = ctx.createRadialGradient(x, y, 6, x, y, 110);
      glow.addColorStop(0, 'rgba(220,235,255,0.5)');
      glow.addColorStop(1, 'rgba(220,235,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 120, y - 120, 240, 240);
      ctx.fillStyle = '#eef4fb';
      ctx.beginPath(); ctx.arc(x, y, 24, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(160,180,200,0.55)';
      for (const [cx, cy, cr] of [[-7, -4, 5], [6, 6, 4], [9, -8, 3]]) {
        ctx.beginPath(); ctx.arc(x + cx, y + cy, cr, 0, TAU); ctx.fill();
      }
    }
  }

  drawAurora(t, day) {
    const ctx = this.ctx;
    const strength = clamp(1 - day * 1.4, 0.15, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let bandI = 0; bandI < 3; bandI++) {
      const baseY = 70 + bandI * 44;
      const hue = 140 + bandI * 42 + Math.sin(t * 0.24 + bandI) * 24;
      ctx.beginPath();
      for (let x = -20; x <= W + 20; x += 26) {
        const y = baseY + Math.sin(x * 0.0042 + t * 0.55 + bandI * 1.7) * 34
          + Math.sin(x * 0.011 - t * 0.34) * 13;
        if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let x = W + 20; x >= -20; x -= 26) {
        const y = baseY + 74 + bandI * 26 + Math.sin(x * 0.0042 + t * 0.55 + bandI * 1.7) * 34;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      const g = ctx.createLinearGradient(0, baseY - 30, 0, baseY + 130);
      g.addColorStop(0, `hsla(${hue}, 95%, 68%, ${0.19 * strength})`);
      g.addColorStop(1, `hsla(${hue + 60}, 95%, 60%, 0)`);
      ctx.fillStyle = g;
      ctx.fill();
    }
    ctx.restore();
  }

  // Distant birds by day, fireflies over the water at night.
  drawBirds(view, day) {
    const ctx = this.ctx;
    const { t, state } = view;
    if (day > 0.25 && state.weather !== 'storm') {
      ctx.strokeStyle = `rgba(24,44,56,${0.35 + day * 0.4})`;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const speed = 26 + seeded(i + 500) * 22;
        const x = ((seeded(i + 501) * (W + 300) + t * speed) % (W + 300)) - 150;
        const y = 92 + seeded(i + 502) * 150 + Math.sin(t * 1.4 + i * 2.1) * 9;
        const flap = Math.sin(t * 7 + i * 1.9) * 6;
        const s = 7 + seeded(i + 503) * 6;
        ctx.beginPath();
        ctx.moveTo(x - s, y + flap * 0.4);
        ctx.quadraticCurveTo(x - s * 0.35, y - 3 - flap, x, y);
        ctx.quadraticCurveTo(x + s * 0.35, y - 3 - flap, x + s, y + flap * 0.4);
        ctx.stroke();
      }
    }
    if (day < 0.42 && (state.locationId === 'lantern' || state.locationId === 'mangrove')) {
      // Fireflies drifting over the shore grass.
      for (let i = 0; i < 26; i++) {
        const baseX = seeded(i + 520) * W;
        const baseY = WATER_Y - 26 - seeded(i + 521) * 90;
        const x = baseX + Math.sin(t * 0.6 + i * 1.7) * 26;
        const y = baseY + Math.cos(t * 0.83 + i * 2.3) * 13;
        const glow = Math.max(0, Math.sin(t * 1.9 + i * 2.7));
        if (glow < 0.25) continue;
        const g = ctx.createRadialGradient(x, y, 0.5, x, y, 13);
        g.addColorStop(0, `rgba(255,240,170,${0.75 * glow})`);
        g.addColorStop(1, 'rgba(255,240,170,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 14, y - 14, 28, 28);
        ctx.fillStyle = `rgba(255,248,200,${glow})`;
        ctx.beginPath(); ctx.arc(x, y, 1.7, 0, TAU); ctx.fill();
      }
    }
  }

  drawShootingStars(view) {
    const ctx = this.ctx;
    const { t } = view;
    // One meteor every ~9 seconds, deterministic from the clock.
    const cycle = Math.floor(t / 9);
    const p = (t % 9) / 1.1;
    if (p > 1) return;
    const x0 = 200 + seeded(cycle + 600) * 760;
    const y0 = 50 + seeded(cycle + 601) * 130;
    const x = x0 + p * 230;
    const y = y0 + p * 96;
    const grad = ctx.createLinearGradient(x, y, x - 110, y - 46);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 110, y - 46);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, 2.4, 0, TAU); ctx.fill();
  }

  drawClouds(view, day) {
    const ctx = this.ctx;
    const { state, t } = view;
    const stormy = state.weather === 'storm' || state.weather === 'rain';
    const alpha = state.weather === 'fog' ? 0.18 : stormy ? 0.8 : 0.5;
    const shade = stormy ? '#3c4656' : mixHex('#2c3c56', '#ffffff', clamp(day + 0.15, 0, 1));
    ctx.fillStyle = shade;
    for (const c of this.clouds) {
      const x = ((c.x + t * c.v * (state.weather === 'wind' ? 3.2 : 1)) % (W + 420)) - 210;
      ctx.globalAlpha = alpha * (0.55 + c.s * 0.3);
      for (const [ox, oy, r] of [[0, 0, 44], [-42, 8, 32], [44, 9, 34], [-14, -16, 30], [20, -13, 27]]) {
        ctx.beginPath();
        ctx.ellipse(x + ox * c.s, c.y + oy * c.s, r * c.s, r * 0.52 * c.s, 0, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // Layered parallax shore, silhouettes per location kind.
  drawShore(view, day) {
    const ctx = this.ctx;
    const { loc, t } = view;
    const dim = 0.32 + day * 0.68;
    const layer = (color, baseY, amp, seedOff, jag) => {
      ctx.fillStyle = color;
      ctx.globalAlpha = dim;
      ctx.beginPath();
      ctx.moveTo(-20, WATER_Y + 6);
      for (let x = -20; x <= W + 20; x += 22) {
        const y = baseY
          - Math.abs(Math.sin(x * 0.0035 + seedOff)) * amp
          - seeded(Math.floor(x / 22) + seedOff * 10) * jag;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W + 20, WATER_Y + 6);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    };
    const kind = loc.kind;
    if (kind === 'tarn') {
      layer(loc.far, WATER_Y - 96, 210, 3, 46);           // high peaks
      // snow caps
      ctx.fillStyle = 'rgba(240,248,252,0.9)';
      ctx.globalAlpha = dim;
      for (let i = 0; i < 7; i++) {
        const x = 60 + i * 185 + seeded(i + 40) * 60;
        const y = WATER_Y - 250 - seeded(i + 41) * 60;
        ctx.beginPath();
        ctx.moveTo(x - 44, y + 58); ctx.lineTo(x, y); ctx.lineTo(x + 44, y + 58);
        ctx.lineTo(x + 16, y + 40); ctx.lineTo(x, y + 52); ctx.lineTo(x - 18, y + 38);
        ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
      layer(loc.mid, WATER_Y - 30, 96, 7, 26);
      this.pineRow(view, loc.near, WATER_Y - 8, 26, dim);
    } else if (kind === 'pier') {
      layer(loc.far, WATER_Y - 60, 70, 5, 18);            // harbour hills
      // distant lighthouse
      ctx.globalAlpha = dim;
      ctx.fillStyle = '#e8e2d4';
      ctx.fillRect(1126, WATER_Y - 168, 26, 118);
      ctx.fillStyle = '#c4503f';
      ctx.fillRect(1126, WATER_Y - 168, 26, 20);
      ctx.fillRect(1126, WATER_Y - 122, 26, 18);
      ctx.fillStyle = '#2c3a44';
      ctx.fillRect(1122, WATER_Y - 186, 34, 20);
      if (day < 0.6) {
        const beam = ctx.createLinearGradient(1139, WATER_Y - 176, 700, WATER_Y - 120);
        beam.addColorStop(0, 'rgba(255,240,190,0.4)');
        beam.addColorStop(1, 'rgba(255,240,190,0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(1139, WATER_Y - 182);
        ctx.lineTo(660 + Math.sin(t * 0.4) * 90, WATER_Y - 92);
        ctx.lineTo(660 + Math.sin(t * 0.4) * 90, WATER_Y - 40);
        ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
      layer(loc.mid, WATER_Y - 6, 26, 9, 8);
      this.pierPiles(view, loc.near, dim);
    } else if (kind === 'mangrove') {
      layer(loc.far, WATER_Y - 70, 90, 4, 30);
      layer(loc.mid, WATER_Y - 26, 70, 8, 34);
      this.mangroveRow(view, loc.near, dim);
    } else if (kind === 'lagoon') {
      layer(loc.far, WATER_Y - 44, 64, 6, 16);            // reef islets
      layer(loc.mid, WATER_Y - 14, 34, 10, 10);
      this.palmRow(view, loc.near, dim);
    } else if (kind === 'estuary') {
      layer(loc.far, WATER_Y - 66, 84, 2, 20);
      layer(loc.mid, WATER_Y - 22, 48, 11, 14);
      this.reedRow(view, loc.near, dim);
    } else { // lantern lake
      layer(loc.far, WATER_Y - 88, 150, 1, 34);
      layer(loc.mid, WATER_Y - 34, 82, 6, 24);
      this.pineRow(view, loc.near, WATER_Y - 6, 34, dim);
      // festival lanterns strung along the far shore
      for (let i = 0; i < 15; i++) {
        const x = 90 + i * 78 + Math.sin(t * 0.8 + i) * 3;
        const y = WATER_Y - 66 - Math.sin(i * 0.9) * 16 + Math.sin(t * 1.3 + i * 1.7) * 2.5;
        const lit = day < 0.75;
        if (lit) {
          const g = ctx.createRadialGradient(x, y, 2, x, y, 30);
          g.addColorStop(0, 'rgba(255,190,90,0.75)');
          g.addColorStop(1, 'rgba(255,190,90,0)');
          ctx.fillStyle = g;
          ctx.fillRect(x - 32, y - 32, 64, 64);
        }
        ctx.fillStyle = lit ? '#ffb84d' : '#c98a5a';
        ctx.beginPath(); ctx.ellipse(x, y, 7, 9, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(90,40,10,0.8)';
        ctx.fillRect(x - 4, y - 11, 8, 3);
      }
    }
  }

  pineRow(view, color, baseY, count, dim) {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.globalAlpha = dim;
    for (let i = 0; i < count; i++) {
      const x = (i / count) * (W + 60) - 30 + seeded(i + 60) * 26;
      const hgt = 46 + seeded(i + 61) * 58;
      ctx.fillRect(x - 2.5, baseY - hgt * 0.24, 5, hgt * 0.24);
      for (let tier = 0; tier < 3; tier++) {
        const wHalf = (hgt * 0.34) * (1 - tier * 0.24);
        const yBase = baseY - hgt * 0.2 - tier * hgt * 0.27;
        ctx.beginPath();
        ctx.moveTo(x - wHalf, yBase);
        ctx.lineTo(x, yBase - hgt * 0.42);
        ctx.lineTo(x + wHalf, yBase);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  pierPiles(view, color, dim) {
    const ctx = this.ctx;
    ctx.globalAlpha = dim;
    ctx.fillStyle = color;
    // deck silhouette right side
    ctx.fillRect(880, WATER_Y - 66, 420, 13);
    for (let i = 0; i < 7; i++) {
      const x = 896 + i * 62;
      ctx.fillRect(x, WATER_Y - 66, 13, 96);
      ctx.fillRect(x + 8, WATER_Y - 40, 26, 7);
    }
    // crates + barrels
    ctx.fillRect(980, WATER_Y - 98, 34, 32);
    ctx.fillRect(1022, WATER_Y - 90, 28, 24);
    ctx.beginPath(); ctx.ellipse(1090, WATER_Y - 82, 15, 17, 0, 0, TAU); ctx.fill();
    // gulls on posts
    ctx.fillStyle = dim > 0.6 ? '#f2f4f6' : '#9aa8b4';
    for (const gx of [902, 1086, 1210]) {
      const bob = Math.sin(view.t * 2.2 + gx) * 1.6;
      ctx.beginPath(); ctx.ellipse(gx, WATER_Y - 78 + bob, 11, 7, -0.2, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(gx + 10, WATER_Y - 84 + bob, 4.6, 0, TAU); ctx.fill();
      ctx.fillStyle = '#f0a03c';
      ctx.beginPath(); ctx.moveTo(gx + 14, WATER_Y - 84 + bob); ctx.lineTo(gx + 21, WATER_Y - 82 + bob); ctx.lineTo(gx + 14, WATER_Y - 80 + bob); ctx.fill();
      ctx.fillStyle = dim > 0.6 ? '#f2f4f6' : '#9aa8b4';
    }
    ctx.globalAlpha = 1;
  }

  mangroveRow(view, color, dim) {
    const ctx = this.ctx;
    ctx.globalAlpha = dim;
    for (let i = 0; i < 11; i++) {
      const x = 40 + i * 122 + seeded(i + 80) * 40;
      const sway = Math.sin(view.t * 0.7 + i * 1.3) * 3;
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      // arching roots
      for (const s of [-1, -0.45, 0.45, 1]) {
        ctx.beginPath();
        ctx.moveTo(x, WATER_Y - 44);
        ctx.quadraticCurveTo(x + s * 30, WATER_Y - 18, x + s * 46, WATER_Y + 12);
        ctx.stroke();
      }
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(x, WATER_Y - 40);
      ctx.quadraticCurveTo(x + sway, WATER_Y - 96, x + sway * 1.6, WATER_Y - 128);
      ctx.stroke();
      // canopy blobs
      ctx.fillStyle = color;
      for (const [ox, oy, r] of [[0, -142, 46], [-40, -118, 32], [42, -120, 34], [4, -166, 30]]) {
        ctx.beginPath();
        ctx.ellipse(x + ox + sway, WATER_Y + oy, r, r * 0.62, 0, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  palmRow(view, color, dim) {
    const ctx = this.ctx;
    ctx.globalAlpha = dim;
    for (const px of [70, 210, 1040, 1180]) {
      const lean = px < 600 ? 26 : -26;
      const sway = Math.sin(view.t * 0.9 + px) * 4;
      ctx.strokeStyle = color;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(px, WATER_Y + 4);
      ctx.quadraticCurveTo(px + lean * 0.4, WATER_Y - 80, px + lean + sway, WATER_Y - 138);
      ctx.stroke();
      ctx.lineWidth = 5;
      for (let f = 0; f < 7; f++) {
        const a = -Math.PI * 0.92 + f * 0.31;
        const fx = px + lean + sway, fy = WATER_Y - 138;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.quadraticCurveTo(
          fx + Math.cos(a) * 52, fy + Math.sin(a) * 40 - 12,
          fx + Math.cos(a) * 88, fy + Math.sin(a) * 52 + 26,
        );
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  reedRow(view, color, dim) {
    const ctx = this.ctx;
    ctx.globalAlpha = dim;
    ctx.strokeStyle = color;
    for (let i = 0; i < 90; i++) {
      const x = seeded(i + 120) * W;
      const hgt = 34 + seeded(i + 121) * 52;
      const sway = Math.sin(view.t * 1.4 + i * 0.7) * 5;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, WATER_Y + 8);
      ctx.quadraticCurveTo(x + sway * 0.4, WATER_Y - hgt * 0.6, x + sway, WATER_Y - hgt);
      ctx.stroke();
      if (i % 6 === 0) {
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.ellipse(x + sway, WATER_Y - hgt - 6, 4, 11, sway * 0.02, 0, TAU); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // Foreground shore dressing: rocks, grass tufts, mooring posts and a
  // distant second boat, so the waterline never reads as a flat edge.
  drawShoreDetail(view, day) {
    const ctx = this.ctx;
    const { loc, t } = view;
    const dim = 0.35 + day * 0.65;
    ctx.save();
    ctx.globalAlpha = dim;
    // rocks along the waterline
    for (let i = 0; i < 22; i++) {
      const x = seeded(i + 700) * W;
      const wHalf = 14 + seeded(i + 701) * 34;
      const hgt = 7 + seeded(i + 702) * 15;
      ctx.fillStyle = i % 3 ? loc.near : loc.mid;
      ctx.beginPath();
      ctx.moveTo(x - wHalf, WATER_Y + 5);
      ctx.quadraticCurveTo(x - wHalf * 0.4, WATER_Y - hgt, x + wHalf * 0.2, WATER_Y - hgt * 0.8);
      ctx.quadraticCurveTo(x + wHalf * 0.8, WATER_Y - hgt * 0.4, x + wHalf, WATER_Y + 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.ellipse(x - wHalf * 0.25, WATER_Y - hgt * 0.72, wHalf * 0.34, hgt * 0.22, -0.3, 0, TAU);
      ctx.fill();
    }
    // grass / reed tufts in the shallows
    ctx.strokeStyle = loc.near;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const x = seeded(i + 730) * W;
      if (x > 90 && x < 430) continue; // keep the boat's water clear
      const hgt = 16 + seeded(i + 731) * 30;
      const sway = Math.sin(t * 1.5 + i * 0.9) * 4;
      for (const off of [-5, 0, 5]) {
        ctx.beginPath();
        ctx.moveTo(x + off, WATER_Y + 9);
        ctx.quadraticCurveTo(x + off + sway * 0.4, WATER_Y - hgt * 0.55, x + off * 1.7 + sway, WATER_Y - hgt);
        ctx.stroke();
      }
    }
    // mooring posts with rope, left and right of the fishing water
    ctx.fillStyle = '#4a3620';
    for (const px of [56, 1216]) {
      ctx.fillRect(px - 5, WATER_Y - 34, 10, 46);
      ctx.beginPath(); ctx.ellipse(px, WATER_Y - 34, 7, 4, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(216,201,168,0.75)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(px, WATER_Y - 26);
      ctx.quadraticCurveTo(px + (px < 640 ? 34 : -34), WATER_Y - 8, px + (px < 640 ? 62 : -62), WATER_Y + 4);
      ctx.stroke();
    }
    // a distant fisher's boat silhouette, drifting slowly
    if (loc.kind !== 'pier') {
      const dx = 940 + Math.sin(t * 0.05) * 60;
      const dy = WATER_Y - 4 + Math.sin(t * 1.1 + 2) * 2;
      ctx.fillStyle = loc.near;
      ctx.beginPath();
      ctx.moveTo(dx - 34, dy);
      ctx.quadraticCurveTo(dx, dy + 13, dx + 36, dy - 2);
      ctx.lineTo(dx + 28, dy - 7);
      ctx.lineTo(dx - 26, dy - 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(dx - 3, dy - 26, 5, 20); // figure
      ctx.beginPath(); ctx.arc(dx, dy - 30, 4.6, 0, TAU); ctx.fill();
      ctx.strokeStyle = loc.near;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(dx + 2, dy - 20);
      ctx.lineTo(dx + 34, dy - 42);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawWater(view, day) {
    const ctx = this.ctx;
    const { loc, state, t } = view;
    const top = mixHex('#0c2438', loc.water[0], 0.25 + day * 0.75);
    const deep = mixHex('#05141f', loc.water[1], 0.3 + day * 0.7);
    const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
    g.addColorStop(0, top);
    g.addColorStop(1, deep);
    ctx.fillStyle = g;
    ctx.fillRect(-20, WATER_Y, W + 40, H - WATER_Y + 20);

    // Underwater hints per location: coral, roots, oyster beds, weed.
    ctx.save();
    ctx.globalAlpha = 0.34 + day * 0.3;
    if (loc.kind === 'lagoon') {
      const cols = ['#ff8fa3', '#ffb08a', '#c9a7ff', '#4fe0c0'];
      for (let i = 0; i < 30; i++) {
        const x = seeded(i + 200) * W, y = H - 14 - seeded(i + 201) * 54;
        ctx.fillStyle = cols[i % 4];
        ctx.beginPath(); ctx.ellipse(x, y, 10 + seeded(i + 202) * 17, 6 + seeded(i + 203) * 8, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(x + 12, y - 7, 7 + seeded(i + 204) * 9, 5 + seeded(i + 205) * 6, 0, 0, TAU); ctx.fill();
      }
    } else if (loc.kind === 'mangrove' || loc.kind === 'estuary') {
      ctx.strokeStyle = 'rgba(20,44,34,0.9)';
      ctx.lineWidth = 6;
      for (let i = 0; i < 16; i++) {
        const x = seeded(i + 210) * W;
        ctx.beginPath();
        ctx.moveTo(x, WATER_Y + 4);
        ctx.quadraticCurveTo(x + 18, WATER_Y + 70, x - 8, H - 30);
        ctx.stroke();
      }
    } else {
      // weed strands
      ctx.strokeStyle = 'rgba(46,120,96,0.85)';
      ctx.lineWidth = 4;
      for (let i = 0; i < 34; i++) {
        const x = seeded(i + 220) * W;
        const sway = Math.sin(t * 1.1 + i) * 9;
        ctx.beginPath();
        ctx.moveTo(x, H);
        ctx.quadraticCurveTo(x + sway, H - 60, x - sway, H - 96 - seeded(i + 221) * 60);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Surface shimmer: moving light dashes, density by weather.
    const chop = state.weather === 'storm' ? 1.8 : state.weather === 'wind' ? 1.35 : state.weather === 'fog' ? 0.4 : 1;
    ctx.lineWidth = 2;
    for (let i = 0; i < 64; i++) {
      const row = seeded(i + 300);
      const y = WATER_Y + 8 + row * (H - WATER_Y - 26);
      const speed = (14 + row * 30) * chop;
      const x = ((seeded(i + 301) * (W + 240) + t * speed) % (W + 240)) - 120;
      const len = (18 + seeded(i + 302) * 54) * (0.5 + row);
      const a = (0.05 + day * 0.16) * (1 - row * 0.55) * Math.min(1.4, chop);
      ctx.strokeStyle = `rgba(220,246,255,${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(x, y + Math.sin(t * 2 + i) * 1.6);
      ctx.lineTo(x + len, y + Math.sin(t * 2 + i) * 1.6);
      ctx.stroke();
    }
    // Sun/moon glitter path
    const band = timeBand(state.clockMin);
    if (band !== 'night' || day < 0.5) {
      const gx = band === 'night' ? W * 0.62 : lerp(120, W - 120, clamp((state.clockMin / 60 - 5.5) / 15, 0, 1));
      for (let i = 0; i < 30; i++) {
        const y = WATER_Y + 6 + seeded(i + 340) * 190;
        const spread = 26 + (y - WATER_Y) * 0.5;
        const x = gx + (seeded(i + 341) - 0.5) * spread * 2 + Math.sin(t * 3 + i * 2.2) * 7;
        ctx.strokeStyle = band === 'night' ? 'rgba(220,235,255,0.35)' : 'rgba(255,232,170,0.42)';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(x - 13, y); ctx.lineTo(x + 13, y); ctx.stroke();
      }
    }
    // Lantern reflections on the lake
    if (loc.id === 'lantern' && day < 0.8) {
      for (let i = 0; i < 15; i++) {
        const x = 90 + i * 78 + Math.sin(t * 2.2 + i * 1.4) * 4;
        ctx.strokeStyle = 'rgba(255,190,90,0.4)';
        ctx.lineWidth = 3;
        for (let r = 0; r < 4; r++) {
          const y = WATER_Y + 14 + r * 17 + Math.sin(t * 3 + i + r) * 2;
          ctx.beginPath(); ctx.moveTo(x - 9 + r * 2, y); ctx.lineTo(x + 9 - r * 2, y); ctx.stroke();
        }
      }
    }
    // Shore reflection: a soft dark mirror of the treeline under the
    // waterline, broken by the shimmer so it never reads as a solid band.
    ctx.save();
    const refl = ctx.createLinearGradient(0, WATER_Y, 0, WATER_Y + 92);
    refl.addColorStop(0, `rgba(8,34,44,${0.34 - day * 0.1})`);
    refl.addColorStop(1, 'rgba(8,34,44,0)');
    ctx.fillStyle = refl;
    for (let i = 0; i < 34; i++) {
      const x = (i / 34) * W + Math.sin(t * 1.7 + i * 1.3) * 6;
      const wSeg = W / 34 - 7 - seeded(i + 900) * 12;
      const hSeg = 34 + seeded(i + 901) * 54;
      ctx.fillRect(x, WATER_Y + 3, Math.max(6, wSeg), hSeg);
    }
    ctx.restore();
    // Accent sparkle in the location's signature colour.
    ctx.fillStyle = loc.accent;
    for (let i = 0; i < 18; i++) {
      const x = seeded(i + 920) * W;
      const y = WATER_Y + 16 + seeded(i + 921) * 150;
      const tw = Math.max(0, Math.sin(t * 2.6 + i * 2.2));
      ctx.globalAlpha = tw * (0.12 + (1 - day) * 0.3);
      ctx.beginPath();
      ctx.ellipse(x, y, 9 + tw * 8, 1.7, 0, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Waterline highlight
    ctx.fillStyle = 'rgba(235,250,255,0.5)';
    ctx.fillRect(-20, WATER_Y - 1.5, W + 40, 2.4);
  }

  // A slow school of fish shadows cruising under the surface, plus one
  // big solitary shadow in the deep that may or may not be a rumour.
  drawFishShadows(view, day) {
    const ctx = this.ctx;
    const { t, state } = view;
    const alpha = 0.1 + day * 0.16;
    ctx.save();
    for (let i = 0; i < 9; i++) {
      const speed = 16 + seeded(i + 800) * 20;
      const dir = i % 2 ? 1 : -1;
      const span = W + 260;
      let x = ((seeded(i + 801) * span + t * speed * dir) % span + span) % span - 130;
      const y = WATER_Y + 44 + seeded(i + 802) * 120 + Math.sin(t * 1.3 + i * 1.8) * 7;
      const len = 34 + seeded(i + 803) * 44;
      ctx.globalAlpha = alpha * (0.7 + seeded(i + 804) * 0.5);
      ctx.fillStyle = '#06222e';
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(dir, 1);
      ctx.beginPath();
      ctx.ellipse(0, 0, len / 2, len * 0.16, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-len / 2, 0);
      ctx.lineTo(-len / 2 - len * 0.3, -len * 0.2 + Math.sin(t * 5 + i) * 3);
      ctx.lineTo(-len / 2 - len * 0.3, len * 0.2 + Math.sin(t * 5 + i) * 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      void x;
    }
    // The big one. Deep, slow, unbothered.
    const bigX = 760 + Math.sin(t * 0.07) * 260;
    const bigY = WATER_Y + 196 + Math.sin(t * 0.4) * 9;
    ctx.globalAlpha = alpha * 0.85;
    ctx.fillStyle = '#041a24';
    ctx.beginPath();
    ctx.ellipse(bigX, bigY, 118, 21, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bigX - 112, bigY);
    ctx.lineTo(bigX - 152, bigY - 26 + Math.sin(t * 1.6) * 5);
    ctx.lineTo(bigX - 152, bigY + 26 + Math.sin(t * 1.6) * 5);
    ctx.closePath();
    ctx.fill();
    if (state.weather === 'aurora') {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#c9a7ff';
      ctx.beginPath(); ctx.arc(bigX + 92, bigY - 5, 3.2, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  drawJumpers(view) {
    const ctx = this.ctx;
    for (const j of view.jumpers) {
      const p = j.life / j.ttl;
      const x = lerp(j.x0, j.x1, p);
      const y = WATER_Y + 8 - Math.sin(p * Math.PI) * j.height;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((p - 0.5) * (j.x1 > j.x0 ? 1.5 : -1.5));
      ctx.translate(-x, -y);
      drawFish(ctx, x, y, j.len, j.sp, { t: view.t, flip: j.x1 < j.x0, alpha: 0.96 });
      ctx.restore();
    }
  }

  drawBoatAndAngler(view, day) {
    const ctx = this.ctx;
    const { t, state } = view;
    const bobY = Math.sin(t * 1.25) * 4 + (state.weather === 'storm' ? Math.sin(t * 3.1) * 5 : 0);
    const tilt = Math.sin(t * 0.9) * 0.016 + (state.weather === 'wind' || state.weather === 'storm' ? Math.sin(t * 2.3) * 0.02 : 0);
    const bx = BOAT_X, by = WATER_Y + 34 + bobY;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(tilt);
    // hull
    const hull = ctx.createLinearGradient(0, -16, 0, 44);
    hull.addColorStop(0, '#8a5a34');
    hull.addColorStop(1, '#54341c');
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(-128, -14);
    ctx.quadraticCurveTo(-96, 34, -34, 42);
    ctx.lineTo(84, 42);
    ctx.quadraticCurveTo(132, 30, 148, -20);
    ctx.quadraticCurveTo(60, -2, -40, -4);
    ctx.quadraticCurveTo(-96, -6, -128, -14);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,20,8,0.55)';
    ctx.lineWidth = 2;
    for (const py of [6, 20, 32]) {
      ctx.beginPath(); ctx.moveTo(-112 + py, py); ctx.quadraticCurveTo(10, py + 9, 128 - py * 0.6, py - 4); ctx.stroke();
    }
    ctx.fillStyle = '#a8743f';
    ctx.fillRect(-122, -20, 262, 10); // gunwale
    // bench + creel basket + lantern on the bow
    ctx.fillStyle = '#6e4525';
    ctx.fillRect(-58, -16, 74, 9);
    ctx.fillStyle = '#b8915a';
    ctx.beginPath(); ctx.ellipse(-92, -24, 24, 15, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,26,0.8)';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(-92 + i * 9, -37); ctx.lineTo(-92 + i * 10, -12); ctx.stroke();
    }
    const lampX = 128, lampY = -44;
    ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(118, -16); ctx.lineTo(lampX, lampY + 12); ctx.stroke();
    if (day < 0.8) {
      const g = ctx.createRadialGradient(lampX, lampY, 2, lampX, lampY, 58);
      g.addColorStop(0, 'rgba(255,196,96,0.85)');
      g.addColorStop(1, 'rgba(255,196,96,0)');
      ctx.fillStyle = g;
      ctx.fillRect(lampX - 60, lampY - 60, 120, 120);
    }
    ctx.fillStyle = day < 0.8 ? '#ffcf6e' : '#d8c9a8';
    ctx.beginPath(); ctx.ellipse(lampX, lampY, 9, 12, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3a2a18';
    ctx.fillRect(lampX - 6, lampY - 15, 12, 4);

    // ---- angler ----
    const ax = -6, ay = -16; // feet on bench line
    const lean = view.anglerLean || 0;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(lean);
    // legs
    ctx.strokeStyle = '#33454f';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(16, -26); ctx.lineTo(14, -2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-4, -52); ctx.lineTo(-20, -28); ctx.lineTo(-24, -2); ctx.stroke();
    // coat body
    const coat = ctx.createLinearGradient(0, -118, 0, -46);
    coat.addColorStop(0, '#1e6e62');
    coat.addColorStop(1, '#123f38');
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.moveTo(-17, -48);
    ctx.quadraticCurveTo(-21, -96, -9, -112);
    ctx.quadraticCurveTo(8, -120, 17, -108);
    ctx.quadraticCurveTo(22, -78, 16, -48);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffcf6e';
    ctx.fillRect(-15, -62, 32, 6); // belt
    // head + hat
    ctx.fillStyle = '#e8b48c';
    ctx.beginPath(); ctx.arc(4, -128, 15, 0, TAU); ctx.fill();
    ctx.fillStyle = '#54341c';
    ctx.beginPath(); ctx.ellipse(4, -140, 25, 7, -0.06, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(2, -148, 14, 10, 0, Math.PI, TAU); ctx.fill();
    ctx.fillStyle = '#ff8fa3';
    ctx.fillRect(-11, -146, 27, 5);
    // eye
    ctx.fillStyle = '#22303a';
    ctx.beginPath(); ctx.arc(13, -129, 2.2, 0, TAU); ctx.fill();
    // arms toward rod grip
    const grip = view.rodGrip || { x: 44, y: -86 };
    ctx.strokeStyle = '#18544a';
    ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(10, -104); ctx.quadraticCurveTo(30, -96, grip.x, grip.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -96); ctx.quadraticCurveTo(24, -84, grip.x - 8, grip.y + 7); ctx.stroke();
    ctx.fillStyle = '#e8b48c';
    ctx.beginPath(); ctx.arc(grip.x, grip.y, 6, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.restore();

    // Rod: quadratic curve, bend from fight tension / cast swing.
    const gripAbs = { x: bx + (view.rodGrip?.x ?? 44), y: by - 16 + (view.rodGrip?.y ?? -86) + 16 };
    const rodLen = 218;
    const rodAngle = view.rodAngle ?? -0.72;
    const bend = view.rodBend || 0;
    const tip = {
      x: gripAbs.x + Math.cos(rodAngle) * rodLen,
      y: gripAbs.y + Math.sin(rodAngle) * rodLen + bend * 66,
    };
    const mid = {
      x: gripAbs.x + Math.cos(rodAngle) * rodLen * 0.55,
      y: gripAbs.y + Math.sin(rodAngle) * rodLen * 0.55 + bend * 20,
    };
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gripAbs.x - Math.cos(rodAngle) * 26, gripAbs.y - Math.sin(rodAngle) * 26);
    ctx.quadraticCurveTo(mid.x, mid.y, tip.x, tip.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(232,220,190,0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(gripAbs.x, gripAbs.y);
    ctx.quadraticCurveTo(mid.x, mid.y - 3, tip.x, tip.y);
    ctx.stroke();
    // reel
    ctx.fillStyle = '#c8a24a';
    ctx.beginPath(); ctx.arc(gripAbs.x + 4, gripAbs.y + 12, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6e5216';
    ctx.beginPath(); ctx.arc(gripAbs.x + 4, gripAbs.y + 12, 4, 0, TAU); ctx.fill();
    view._rodTip = tip;
    // boat reflection
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#0a2c3a';
    ctx.beginPath(); ctx.ellipse(bx + 6, WATER_Y + 66 + bobY * 0.4, 150, 15, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }

  drawLineAndBobber(view) {
    const ctx = this.ctx;
    const tip = view._rodTip;
    if (!tip) return;
    const target = view.lineTo;
    if (target) {
      const sag = view.lineSag ?? 26;
      ctx.strokeStyle = view.lineHot ? 'rgba(255,150,120,0.95)' : 'rgba(240,248,255,0.88)';
      ctx.lineWidth = view.lineHot ? 2.2 : 1.6;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo((tip.x + target.x) / 2, Math.max(tip.y, target.y) + sag, target.x, target.y);
      ctx.stroke();
    }
    const b = view.bobber;
    if (b && b.visible) {
      const dip = b.dip || 0;
      const y = WATER_Y + 4 + Math.sin(view.t * 2.1) * 2.4 + dip;
      // ripple rings
      ctx.strokeStyle = 'rgba(230,248,255,0.55)';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 2; i++) {
        const r = 12 + ((view.t * 16 + i * 17) % 34);
        ctx.globalAlpha = 0.55 * (1 - r / 48);
        ctx.beginPath(); ctx.ellipse(b.x, WATER_Y + 7, r, r * 0.3, 0, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // bobber body
      ctx.fillStyle = '#f2f4f6';
      ctx.beginPath(); ctx.ellipse(b.x, y, 8, 10, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e84a3c';
      ctx.beginPath(); ctx.ellipse(b.x, y - 4, 8, 6.5, 0, Math.PI, TAU); ctx.fill();
      ctx.fillRect(b.x - 1.6, y - 24, 3.2, 15);
      ctx.fillStyle = '#ffcf6e';
      ctx.beginPath(); ctx.arc(b.x, y - 26, 4, 0, TAU); ctx.fill();
      if (b.plunge) {
        // flashing strike ring
        const pulse = 26 + Math.sin(view.t * 18) * 7;
        ctx.strokeStyle = '#ffcf6e';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(b.x, WATER_Y + 8, pulse, pulse * 0.36, 0, 0, TAU); ctx.stroke();
        ctx.font = '900 30px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(60,30,4,0.9)';
        ctx.strokeText('STRIKE!', b.x, WATER_Y - 58);
        ctx.fillStyle = '#ffcf6e';
        ctx.fillText('STRIKE!', b.x, WATER_Y - 58);
      }
    }
  }

  drawHooked(view) {
    const ctx = this.ctx;
    const { sp, fish, x, y } = view.hooked;
    const len = clamp(64 + Math.cbrt(fish.kg) * 30, 70, 210);
    // underwater shadow + body near surface
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#06222e';
    ctx.beginPath(); ctx.ellipse(x, WATER_Y + 40, len * 0.55, 13, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    drawFish(ctx, x, y, len, sp, { variant: fish.variant, t: view.t * 1.6, flip: true });
  }

  drawWeatherFx(view, day) {
    const ctx = this.ctx;
    const { state, t } = view;
    if (state.weather === 'rain' || state.weather === 'storm') {
      const heavy = state.weather === 'storm';
      ctx.strokeStyle = heavy ? 'rgba(190,220,240,0.5)' : 'rgba(190,220,240,0.38)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      const slant = heavy ? 190 : 70;
      for (const d of this.rainDrops) {
        const y = ((d.y + t * d.v) % (H + 40)) - 20;
        const x = ((d.x + t * slant) % (W + 60)) - 30;
        ctx.moveTo(x, y);
        ctx.lineTo(x - slant * 0.028, y + 17);
      }
      ctx.stroke();
      // rain rings on water
      ctx.strokeStyle = 'rgba(220,242,255,0.4)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 26; i++) {
        const x = seeded(i + 400 + Math.floor(t * 2)) * W;
        const y = WATER_Y + 12 + seeded(i + 401 + Math.floor(t * 2)) * 170;
        const r = 3 + ((t * 22 + i * 7) % 11);
        ctx.globalAlpha = 0.5 * (1 - r / 14);
        ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.32, 0, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (state.weather === 'storm') {
      // occasional lightning: view.lightning set by main when thunder rolls
      if (view.lightning > 0) {
        ctx.fillStyle = `rgba(235,242,255,${(view.lightning * 0.55).toFixed(3)})`;
        ctx.fillRect(-20, -20, W + 40, H + 40);
        ctx.strokeStyle = 'rgba(255,255,240,0.95)';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        let lx = view.lightningX || 900, ly = 0;
        ctx.moveTo(lx, ly);
        for (let i = 0; i < 7; i++) {
          lx += (seeded(i + Math.floor(t * 9)) - 0.5) * 66;
          ly += 52;
          ctx.lineTo(lx, ly);
        }
        ctx.stroke();
      }
    }
    if (state.weather === 'fog') {
      for (let i = 0; i < 6; i++) {
        const y = 150 + i * 74;
        const x = ((t * (9 + i * 3) + i * 340) % (W + 700)) - 350;
        const g = ctx.createRadialGradient(x, y, 10, x, y, 340);
        g.addColorStop(0, `rgba(214,228,230,${0.34 - i * 0.03})`);
        g.addColorStop(1, 'rgba(214,228,230,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 350, y - 130, 700, 260);
      }
      ctx.fillStyle = 'rgba(206,222,224,0.20)';
      ctx.fillRect(-20, WATER_Y - 130, W + 40, 150);
    }
    if (state.weather === 'wind') {
      ctx.strokeStyle = 'rgba(240,250,255,0.34)';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 7; i++) {
        const y = 90 + i * 52 + Math.sin(t * 2 + i) * 8;
        const x = ((t * 330 + i * 270) % (W + 360)) - 180;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 62, y - 13, x + 128, y);
        ctx.stroke();
      }
    }
    void day;
  }

  drawAimGuide(view) {
    const ctx = this.ctx;
    const { aimFrac, power, sweet, phase } = view;
    // depth zone bands on the water
    const zones = [
      { from: 0, to: 0.38, label: 'SHALLOWS', color: 'rgba(125,240,168,0.13)' },
      { from: 0.38, to: 0.72, label: 'MID-WATER', color: 'rgba(110,195,255,0.13)' },
      { from: 0.72, to: 1, label: 'THE DEEP', color: 'rgba(201,167,255,0.16)' },
    ];
    ctx.textAlign = 'center';
    for (const z of zones) {
      const x0 = xForFrac(z.from), x1 = xForFrac(z.to);
      ctx.fillStyle = z.color;
      ctx.fillRect(x0, WATER_Y + 3, x1 - x0, 128);
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(240,250,255,0.85)';
      ctx.fillText(z.label, (x0 + x1) / 2, WATER_Y + 148);
      ctx.strokeStyle = 'rgba(240,250,255,0.35)';
      ctx.setLineDash([5, 7]);
      ctx.beginPath(); ctx.moveTo(x0, WATER_Y + 3); ctx.lineTo(x0, WATER_Y + 131); ctx.stroke();
      ctx.setLineDash([]);
    }
    // aim marker + arc preview
    const tx = xForFrac(aimFrac);
    const tip = view._rodTip || { x: 430, y: 260 };
    ctx.strokeStyle = 'rgba(255,207,110,0.75)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 8]);
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + tx) / 2, Math.min(tip.y, WATER_Y) - 150 - aimFrac * 90, tx, WATER_Y + 6);
    ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 15 + Math.sin(view.t * 5) * 3.5;
    ctx.strokeStyle = '#ffcf6e';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(tx, WATER_Y + 8, pulse, pulse * 0.36, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffcf6e';
    ctx.beginPath(); ctx.arc(tx, WATER_Y + 8, 3.6, 0, TAU); ctx.fill();

    if (phase === 'power') {
      // vertical power meter beside the angler
      const mx = 372, my = 196, mh = 300, mw = 30;
      ctx.fillStyle = 'rgba(8,32,42,0.88)';
      ctx.strokeStyle = 'rgba(140,220,205,0.5)';
      ctx.lineWidth = 2;
      roundRect(ctx, mx - 8, my - 34, mw + 16, mh + 52, 12);
      ctx.fill(); ctx.stroke();
      ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#eaf6f4';
      ctx.fillText('POWER', mx + mw / 2, my - 14);
      // track with sweet spot
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      roundRect(ctx, mx, my, mw, mh, 8); ctx.fill();
      const sweetY = my + mh * (1 - (sweet.center + sweet.width / 2));
      const sweetH = mh * sweet.width;
      ctx.fillStyle = 'rgba(255,207,110,0.9)';
      roundRect(ctx, mx, sweetY, mw, sweetH, 6); ctx.fill();
      ctx.fillStyle = 'rgba(125,240,168,0.55)';
      roundRect(ctx, mx, sweetY + sweetH * 0.32, mw, sweetH * 0.36, 4); ctx.fill();
      const fillH = mh * clamp(power, 0, 1);
      const grad = ctx.createLinearGradient(0, my + mh, 0, my);
      grad.addColorStop(0, '#4fe0c0');
      grad.addColorStop(0.7, '#ffcf6e');
      grad.addColorStop(1, '#ff7a6e');
      ctx.fillStyle = grad;
      roundRect(ctx, mx + 3, my + mh - fillH, mw - 6, fillH, 6); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillRect(mx - 3, my + mh - fillH - 2, mw + 6, 4);
    }
  }

  drawVignette(day) {
    const ctx = this.ctx;
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.52, W / 2, H / 2, H * 0.98);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(2,12,18,${0.34 - day * 0.1})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
