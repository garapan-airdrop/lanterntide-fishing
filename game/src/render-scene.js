// render-scene.js — paints the living water: sky by the hour, parallax hills,
// each location's landmarks, animated water, weather, the angler, rod, line
// and bobber. Everything is canvas paths; there are no image assets at all.

import { LOCATION_BY_ID } from "./data-world.js";
import { clamp, lerp, TAU } from "./fishing-logic.js";
import { drawFish, drawAmbientFish, drawSparkle } from "./render-fish.js";

export const W = 1280;
export const H = 720;
export const WATER_Y = 438;
export const ANGLER = { x: 228, y: WATER_Y + 6 };

export function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return `rgb(${ca.map((v, i) => Math.round(lerp(v, cb[i], t))).join(",")})`;
}

// Sky keyframes across the day; the clock interpolates between them.
const SKY_KEYS = [
  { h: 0, top: "#0a1830", mid: "#16294d", low: "#2a3d63", glow: "#8fb6e8" },
  { h: 5, top: "#14264a", mid: "#2c4470", low: "#6b5a7d", glow: "#ffb98a" },
  { h: 6.5, top: "#3d6b9e", mid: "#e8a06b", low: "#ffd9a0", glow: "#fff0c0" },
  { h: 9, top: "#4a90c9", mid: "#8fc6e8", low: "#d8f0f8", glow: "#ffffff" },
  { h: 15, top: "#3d84c2", mid: "#7fb8de", low: "#cfeaf5", glow: "#fff6da" },
  { h: 17.8, top: "#3a5a8f", mid: "#e07856", low: "#ffc95e", glow: "#ffe9a8" },
  { h: 19.6, top: "#1d2c56", mid: "#7d4a72", low: "#e88a5a", glow: "#ffc98a" },
  { h: 21, top: "#0d1c38", mid: "#1d3358", low: "#33497a", glow: "#a8c8f0" },
  { h: 24, top: "#0a1830", mid: "#16294d", low: "#2a3d63", glow: "#8fb6e8" },
];

export function skyAt(clock) {
  const h = ((clock % 24) + 24) % 24;
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    const a = SKY_KEYS[i];
    const b = SKY_KEYS[i + 1];
    if (h >= a.h && h <= b.h) {
      const t = (h - a.h) / Math.max(0.001, b.h - a.h);
      return {
        top: mix(a.top, b.top, t), mid: mix(a.mid, b.mid, t),
        low: mix(a.low, b.low, t), glow: mix(a.glow, b.glow, t),
      };
    }
  }
  return SKY_KEYS[0];
}

export function darknessAt(clock) {
  const h = ((clock % 24) + 24) % 24;
  if (h > 20.5 || h < 4.8) return 1;
  if (h > 17.5) return (h - 17.5) / 3;
  if (h < 7.5) return 1 - (h - 4.8) / 2.7;
  return 0;
}

// Deterministic pseudo-random from an integer, for stars/trees that must not
// shimmer between frames.
export function seeded(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function drawStars(ctx, dark, t) {
  if (dark < 0.25) return;
  ctx.save();
  for (let i = 0; i < 130; i++) {
    const x = seeded(i * 3 + 1) * W;
    const y = seeded(i * 3 + 2) * 330;
    const tw = 0.55 + 0.45 * Math.sin(t * (1 + seeded(i) * 2) + i);
    ctx.globalAlpha = dark * tw * (0.35 + seeded(i * 7) * 0.65);
    ctx.fillStyle = "#eaf2ff";
    const r = seeded(i * 5) < 0.12 ? 2 : 1.2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawSunMoon(ctx, clock, weather) {
  const h = ((clock % 24) + 24) % 24;
  const isDay = h > 5.6 && h < 19.8;
  const frac = isDay ? (h - 5.6) / 14.2 : ((h + 24 - 19.8) % 24) / 9.8;
  const x = lerp(120, W - 140, clamp(frac, 0, 1));
  const y = 350 - Math.sin(clamp(frac, 0, 1) * Math.PI) * 255;
  ctx.save();
  if (weather === "storm" || weather === "rain") ctx.globalAlpha = 0.35;
  const halo = ctx.createRadialGradient(x, y, 4, x, y, isDay ? 130 : 90);
  halo.addColorStop(0, isDay ? "rgba(255,236,170,0.85)" : "rgba(210,228,255,0.55)");
  halo.addColorStop(1, "rgba(255,236,170,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, isDay ? 130 : 90, 0, TAU);
  ctx.fill();
  ctx.fillStyle = isDay ? "#fff3c4" : "#eef4ff";
  ctx.beginPath();
  ctx.arc(x, y, isDay ? 34 : 27, 0, TAU);
  ctx.fill();
  if (!isDay) {
    ctx.fillStyle = "rgba(170,190,220,0.5)";
    for (const [dx, dy, r] of [[-8, -4, 6], [7, 6, 4.5], [10, -10, 3.5]]) {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, r, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
  return { x, y, isDay };
}

function drawClouds(ctx, t, weather, dark) {
  const speed = weather === "wind" || weather === "storm" ? 26 : 7;
  ctx.save();
  const count = weather === "clear" ? 6 : 11;
  for (let i = 0; i < count; i++) {
    const baseX = seeded(i * 11 + 4) * (W + 360) - 180;
    const x = ((baseX + t * speed * (0.6 + seeded(i) * 0.7)) % (W + 360)) - 180;
    const y = 34 + seeded(i * 13) * 118;
    const s = 0.45 + seeded(i * 17) * 0.62;
    const shade = weather === "storm" ? "rgba(52,64,86,0.72)"
      : weather === "rain" ? "rgba(96,112,134,0.62)"
      : dark > 0.5 ? "rgba(40,56,88,0.45)" : "rgba(255,244,230,0.38)";
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.ellipse(x, y, 74 * s, 24 * s, 0, 0, TAU);
    ctx.ellipse(x - 44 * s, y + 8 * s, 48 * s, 18 * s, 0, 0, TAU);
    ctx.ellipse(x + 48 * s, y + 7 * s, 52 * s, 19 * s, 0, 0, TAU);
    ctx.ellipse(x + 4 * s, y - 15 * s, 46 * s, 21 * s, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function hillPath(ctx, baseY, amp, seed, t, drift) {
  ctx.beginPath();
  ctx.moveTo(-20, WATER_Y + 4);
  for (let x = -20; x <= W + 20; x += 40) {
    const y = baseY
      - Math.sin(x * 0.004 + seed) * amp
      - Math.sin(x * 0.011 + seed * 2.7) * amp * 0.38
      - Math.sin(x * 0.0021 + seed * 5 + drift) * amp * 0.5;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W + 20, WATER_Y + 4);
  ctx.closePath();
}

function drawPine(ctx, x, y, s, color) {
  ctx.fillStyle = "#3a2c1e";
  ctx.fillRect(x - 2.5 * s, y - 16 * s, 5 * s, 16 * s);
  ctx.fillStyle = color;
  for (let i = 0; i < 3; i++) {
    const w = (30 - i * 7) * s;
    const top = y - (34 + i * 22) * s;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, top + 26 * s);
    ctx.lineTo(x, top);
    ctx.lineTo(x + w / 2, top + 26 * s);
    ctx.closePath();
    ctx.fill();
  }
}

function drawWillow(ctx, x, y, s, t, color) {
  // Gnarled trunk splitting into two limbs under a rounded canopy.
  ctx.strokeStyle = "#2e2418";
  ctx.lineCap = "round";
  ctx.lineWidth = 11 * s;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 6 * s, y - 44 * s, x - 2 * s, y - 78 * s);
  ctx.stroke();
  ctx.lineWidth = 6 * s;
  ctx.beginPath();
  ctx.moveTo(x - 2 * s, y - 72 * s);
  ctx.quadraticCurveTo(x - 34 * s, y - 96 * s, x - 52 * s, y - 104 * s);
  ctx.moveTo(x - 2 * s, y - 72 * s);
  ctx.quadraticCurveTo(x + 30 * s, y - 98 * s, x + 50 * s, y - 106 * s);
  ctx.stroke();
  // Canopy mass.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y - 112 * s, 74 * s, 34 * s, 0, 0, TAU);
  ctx.ellipse(x - 44 * s, y - 96 * s, 40 * s, 24 * s, 0, 0, TAU);
  ctx.ellipse(x + 46 * s, y - 98 * s, 42 * s, 25 * s, 0, 0, TAU);
  ctx.fill();
  // Hanging strands, ending well above the water.
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2 * s;
  for (let i = 0; i < 30; i++) {
    const fx = x - 72 * s + (i / 29) * 144 * s;
    const topY = y - 104 * s + Math.abs(fx - x) * 0.22;
    const sway = Math.sin(t * 0.9 + i * 0.7) * 4 * s;
    ctx.beginPath();
    ctx.moveTo(fx, topY);
    ctx.quadraticCurveTo(fx + sway, topY + 30 * s,
      fx + sway * 1.5, topY + 52 * s + seeded(i * 3) * 20 * s);
    ctx.stroke();
  }
}

function drawLanternPost(ctx, x, y, s, lit, t, seed) {
  ctx.strokeStyle = "#241a10";
  ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 74 * s);
  ctx.quadraticCurveTo(x, y - 86 * s, x + 20 * s, y - 84 * s);
  ctx.stroke();
  const lx = x + 22 * s;
  const ly = y - 70 * s + Math.sin(t * 1.6 + seed) * 1.6 * s;
  if (lit > 0.05) {
    const halo = ctx.createRadialGradient(lx, ly, 2, lx, ly, 52 * s);
    halo.addColorStop(0, `rgba(255,201,94,${0.75 * lit})`);
    halo.addColorStop(1, "rgba(255,201,94,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(lx, ly, 52 * s, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = lit > 0.3 ? "#ffd98a" : "#e8ddc2";
  roundRectPath(ctx, lx - 9 * s, ly - 12 * s, 18 * s, 24 * s, 7 * s);
  ctx.fill();
  ctx.strokeStyle = "#8a5a28";
  ctx.lineWidth = 1.6 * s;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(lx - 9 * s, ly - 4 * s);
  ctx.lineTo(lx + 9 * s, ly - 4 * s);
  ctx.moveTo(lx - 9 * s, ly + 4 * s);
  ctx.lineTo(lx + 9 * s, ly + 4 * s);
  ctx.stroke();
}

function drawLighthouse(ctx, x, y, t, dark) {
  ctx.save();
  ctx.translate(x, y);
  // Beam sweeping the deep when it is dark enough to matter.
  if (dark > 0.25) {
    const ang = Math.sin(t * 0.32) * 0.5 + 2.75;
    const grad = ctx.createLinearGradient(0, -168, Math.cos(ang) * 520, -168 + Math.sin(ang) * 520);
    grad.addColorStop(0, `rgba(255,240,190,${0.4 * dark})`);
    grad.addColorStop(1, "rgba(255,240,190,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -168);
    ctx.lineTo(Math.cos(ang - 0.07) * 540, -168 + Math.sin(ang - 0.07) * 540);
    ctx.lineTo(Math.cos(ang + 0.07) * 540, -168 + Math.sin(ang + 0.07) * 540);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? "#c94f42" : "#f2ead8";
    const wBot = 54 - i * 5;
    const wTop = 49 - i * 5;
    const yBot = -i * 30;
    ctx.beginPath();
    ctx.moveTo(-wBot / 2, yBot);
    ctx.lineTo(wBot / 2, yBot);
    ctx.lineTo(wTop / 2, yBot - 30);
    ctx.lineTo(-wTop / 2, yBot - 30);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#24344a";
  ctx.fillRect(-20, -182, 40, 32);
  ctx.fillStyle = dark > 0.25 ? "#ffe9a8" : "#bcd4e8";
  ctx.fillRect(-13, -176, 26, 20);
  ctx.fillStyle = "#182638";
  ctx.beginPath();
  ctx.moveTo(-26, -182);
  ctx.lineTo(0, -206);
  ctx.lineTo(26, -182);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHeron(ctx, x, y, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = "#31465c";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-3, -34);
  ctx.moveTo(8, 0);
  ctx.lineTo(6, -34);
  ctx.stroke();
  ctx.fillStyle = "#8fa9bd";
  ctx.beginPath();
  ctx.ellipse(2, -46, 30, 15, -0.18, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#8fa9bd";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(24, -52);
  ctx.quadraticCurveTo(38, -72 + Math.sin(t * 0.7) * 3, 30, -88);
  ctx.stroke();
  ctx.fillStyle = "#a9c2d4";
  ctx.beginPath();
  ctx.ellipse(30, -90, 11, 7, 0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#e8a83c";
  ctx.beginPath();
  ctx.moveTo(39, -92);
  ctx.lineTo(66, -86);
  ctx.lineTo(39, -85);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawReeds(ctx, x, y, count, t, color, wind) {
  ctx.strokeStyle = color;
  for (let i = 0; i < count; i++) {
    const rx = x + seeded(i * 7 + x) * 130;
    const h = 52 + seeded(i * 11 + x) * 66;
    const sway = Math.sin(t * 1.3 + i * 1.1) * (3 + wind * 9);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(rx, y + 8);
    ctx.quadraticCurveTo(rx + sway * 0.4, y - h * 0.6, rx + sway, y - h);
    ctx.stroke();
    if (seeded(i * 13 + x) > 0.55) {
      ctx.fillStyle = "#6b4a2a";
      ctx.beginPath();
      ctx.ellipse(rx + sway, y - h - 7, 3.4, 10, sway * 0.02, 0, TAU);
      ctx.fill();
    }
  }
}

function drawLandmarks(ctx, state, t, dark) {
  const loc = state.loc;
  const pal = LOCATION_BY_ID[loc].palette;
  const wind = state.weather === "wind" || state.weather === "storm" ? 1 : 0.25;
  if (loc === "lantern") {
    drawWillow(ctx, 108, WATER_Y + 2, 1.25, t, pal.tree);
    drawWillow(ctx, 1185, WATER_Y + 2, 0.95, t + 2, pal.tree);
    drawLanternPost(ctx, 330, WATER_Y + 2, 1, clamp(dark + 0.25, 0, 1), t, 1);
    drawLanternPost(ctx, 905, WATER_Y + 2, 0.9, clamp(dark + 0.25, 0, 1), t, 4);
    drawLanternPost(ctx, 1115, WATER_Y + 2, 1.05, clamp(dark + 0.25, 0, 1), t, 7);
    // Floating lanterns drifting on the lake.
    for (let i = 0; i < 7; i++) {
      const fx = 420 + i * 118 + Math.sin(t * 0.24 + i * 1.8) * 16;
      const fy = WATER_Y + 26 + seeded(i * 19) * 60 + Math.sin(t * 1.4 + i) * 2;
      const lit = clamp(dark + 0.35, 0, 1);
      const halo = ctx.createRadialGradient(fx, fy, 1, fx, fy, 34);
      halo.addColorStop(0, `rgba(255,201,94,${0.55 * lit})`);
      halo.addColorStop(1, "rgba(255,201,94,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(fx, fy, 34, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#ffdf9a";
      roundRectPath(ctx, fx - 8, fy - 7, 16, 13, 5);
      ctx.fill();
      ctx.strokeStyle = "rgba(138,90,40,0.8)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  } else if (loc === "reedmouth") {
    drawReeds(ctx, 40, WATER_Y + 4, 26, t, "#3d6b45", wind);
    drawReeds(ctx, 1010, WATER_Y + 4, 30, t + 3, "#355f3d", wind);
    drawReeds(ctx, 640, WATER_Y + 2, 14, t + 6, "#466f4a", wind);
    drawHeron(ctx, 1085, WATER_Y + 10, t);
    // Channel markers.
    for (const mx of [520, 760, 990]) {
      ctx.strokeStyle = "#4a3826";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(mx, WATER_Y + 22);
      ctx.lineTo(mx, WATER_Y - 34);
      ctx.stroke();
      ctx.fillStyle = "#e07840";
      ctx.beginPath();
      ctx.moveTo(mx, WATER_Y - 34);
      ctx.lineTo(mx + 24 + Math.sin(t * 3 + mx) * 3, WATER_Y - 27);
      ctx.lineTo(mx, WATER_Y - 20);
      ctx.closePath();
      ctx.fill();
    }
  } else if (loc === "cloudpine") {
    for (let i = 0; i < 9; i++) {
      drawPine(ctx, 60 + i * 52 + seeded(i * 3) * 22, WATER_Y + 4, 0.9 + seeded(i * 7) * 0.8, pal.tree);
    }
    for (let i = 0; i < 8; i++) {
      drawPine(ctx, 900 + i * 50 + seeded(i * 5 + 40) * 20, WATER_Y + 4, 0.8 + seeded(i * 9) * 0.9, pal.tree);
    }
    // Snow caps on the far ridge.
    ctx.fillStyle = "rgba(240,248,255,0.92)";
    for (const [px, py, pw] of [[300, 196, 130], [640, 168, 170], [980, 205, 120]]) {
      ctx.beginPath();
      ctx.moveTo(px - pw / 2, py + 44);
      ctx.lineTo(px, py);
      ctx.lineTo(px + pw / 2, py + 44);
      ctx.lineTo(px + pw * 0.22, py + 30);
      ctx.lineTo(px, py + 42);
      ctx.lineTo(px - pw * 0.24, py + 28);
      ctx.closePath();
      ctx.fill();
    }
    // Rocks in the shallows.
    for (const [rx, ry, rs] of [[470, WATER_Y + 30, 34], [840, WATER_Y + 52, 44], [1080, WATER_Y + 26, 28]]) {
      ctx.fillStyle = "#5a6a72";
      ctx.beginPath();
      ctx.ellipse(rx, ry, rs, rs * 0.42, 0, Math.PI, TAU);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.beginPath();
      ctx.ellipse(rx - rs * 0.2, ry - rs * 0.3, rs * 0.5, rs * 0.16, -0.2, 0, TAU);
      ctx.fill();
    }
  } else if (loc === "saltpier") {
    drawLighthouse(ctx, 1152, WATER_Y + 4, t, dark);
    // Pier piles marching into the deep.
    for (let i = 0; i < 6; i++) {
      const px = 430 + i * 118;
      ctx.fillStyle = "#4a3826";
      ctx.fillRect(px, WATER_Y - 16, 13, 66);
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fillRect(px, WATER_Y - 16, 4, 66);
    }
    ctx.fillStyle = "#5d4830";
    ctx.fillRect(410, WATER_Y - 26, 640, 12);
    // Gulls.
    ctx.strokeStyle = dark > 0.6 ? "rgba(200,218,240,0.7)" : "rgba(40,64,88,0.75)";
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 6; i++) {
      const gx = ((seeded(i * 23) * 1400 + t * (16 + i * 3)) % 1450) - 80;
      const gy = 110 + seeded(i * 29) * 130 + Math.sin(t * 1.7 + i * 2) * 9;
      const flap = Math.sin(t * 6 + i * 2.2) * 6;
      ctx.beginPath();
      ctx.moveTo(gx - 13, gy + flap);
      ctx.quadraticCurveTo(gx - 4, gy - 5, gx, gy);
      ctx.quadraticCurveTo(gx + 4, gy - 5, gx + 13, gy + flap);
      ctx.stroke();
    }
  }
}

function drawWater(ctx, state, t, dark, sun) {
  const pal = LOCATION_BY_ID[state.loc].palette;
  const grad = ctx.createLinearGradient(0, WATER_Y, 0, H);
  grad.addColorStop(0, pal.waterTop);
  grad.addColorStop(0.35, mix(pal.waterTop, pal.waterDeep, 0.55));
  grad.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  // Sun/moon glitter path.
  ctx.save();
  ctx.globalAlpha = 0.34;
  for (let i = 0; i < 46; i++) {
    const y = WATER_Y + 8 + i * 6;
    const spread = 26 + i * 4.4;
    const x = sun.x + Math.sin(t * 1.8 + i * 1.7) * spread * 0.5 + (seeded(i * 31) - 0.5) * spread;
    ctx.fillStyle = sun.isDay ? "#ffeec0" : "#cfe2ff";
    ctx.beginPath();
    ctx.ellipse(x, y, 16 + seeded(i * 37) * 30, 1.8, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // Animated wavelets, denser near the surface.
  const rough = state.weather === "storm" ? 2.2 : state.weather === "wind" ? 1.6 : 1;
  ctx.save();
  for (let row = 0; row < 9; row++) {
    const y = WATER_Y + 14 + row * 30;
    ctx.strokeStyle = `rgba(220,242,255,${0.16 - row * 0.012})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = -10; x <= W + 10; x += 26) {
      const yy = y + Math.sin(x * 0.02 + t * (1.6 + row * 0.14) + row * 2) * 2.6 * rough;
      if (x === -10) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // Foam caps when the sea is up.
  if (state.loc === "saltpier" || state.weather === "storm") {
    ctx.fillStyle = "rgba(240,250,255,0.5)";
    for (let i = 0; i < 26; i++) {
      const x = (seeded(i * 41) * W + t * 34 * rough) % (W + 60) - 30;
      const y = WATER_Y + 20 + seeded(i * 43) * 190;
      ctx.beginPath();
      ctx.ellipse(x, y, 14 + seeded(i) * 22, 3, 0, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();

  // Underwater depth shading + god-ray hints at the deep shelf.
  ctx.save();
  const shelf = ctx.createLinearGradient(760, 0, W, 0);
  shelf.addColorStop(0, "rgba(4,20,38,0)");
  shelf.addColorStop(1, "rgba(4,20,38,0.42)");
  ctx.fillStyle = shelf;
  ctx.fillRect(760, WATER_Y, W - 760, H - WATER_Y);
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = "600 13px Georgia, serif";
  ctx.textAlign = "center";
  ctx.globalAlpha = 0.55;
  ctx.fillText("shallow", 470, H - 66);
  ctx.fillText("mid water", 760, H - 66);
  ctx.fillText("the deep shelf →", 1085, H - 66);
  ctx.restore();
}

function drawDockAndAngler(ctx, state, t) {
  // Dock planks.
  ctx.save();
  ctx.fillStyle = "#5d4830";
  ctx.fillRect(52, WATER_Y - 4, 330, 15);
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  for (let i = 0; i < 8; i++) ctx.fillRect(66 + i * 42, WATER_Y - 4, 3, 15);
  ctx.fillStyle = "#42311e";
  ctx.fillRect(84, WATER_Y + 8, 14, 58);
  ctx.fillRect(320, WATER_Y + 8, 14, 58);
  // Creel bucket beside the angler, fuller as the day goes well.
  const bx = 128;
  const by = WATER_Y - 4;
  ctx.fillStyle = "#8a6a44";
  ctx.beginPath();
  ctx.moveTo(bx - 24, by - 34);
  ctx.lineTo(bx + 24, by - 34);
  ctx.lineTo(bx + 18, by);
  ctx.lineTo(bx - 18, by);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#5d4830";
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(bx, by - 34, 23, Math.PI, TAU);
  ctx.stroke();
  if (state.creel.length > 0) {
    const top = state.creel[state.creel.length - 1];
    drawFish(ctx, bx, by - 40, 34, top.species, {
      flip: true, wiggle: Math.sin(t * 6) * 0.5, t, shiny: top.shiny,
    });
  }
  ctx.restore();
  drawAngler(ctx, state, t);
}

export function rodTip(state, t) {
  const bend = state.phase === "fight" && state.fight
    ? clamp(state.fight.tension, 0, 1) * 46
    : state.phase === "charge" ? state.power * 26 : 0;
  const ang = state.aimAngle;
  const len = 168;
  const hand = { x: ANGLER.x + 26, y: ANGLER.y - 78 };
  return {
    hand,
    tip: {
      x: hand.x + Math.cos(ang) * len - bend * 0.35,
      y: hand.y + Math.sin(ang) * len + bend,
    },
    bend,
  };
}

function drawAngler(ctx, state, t) {
  const { x, y } = ANGLER;
  const bob = Math.sin(t * 1.8) * 1.6;
  const fighting = state.phase === "fight";
  const lean = fighting ? 7 : state.phase === "charge" ? -state.power * 6 : 0;
  ctx.save();
  ctx.translate(x + lean, y + bob * 0.3);
  // Legs and boots.
  ctx.strokeStyle = "#2c3e57";
  ctx.lineWidth = 11;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-4, -52);
  ctx.lineTo(-10, -4);
  ctx.moveTo(8, -52);
  ctx.lineTo(16, -4);
  ctx.stroke();
  ctx.fillStyle = "#3a2c1e";
  ctx.fillRect(-20, -8, 20, 8);
  ctx.fillRect(8, -8, 21, 8);
  // Coat — teal with a lantern-gold scarf.
  ctx.fillStyle = "#1f6b6b";
  ctx.beginPath();
  ctx.moveTo(-17, -52);
  ctx.quadraticCurveTo(-21, -104, -8, -118);
  ctx.lineTo(14, -118);
  ctx.quadraticCurveTo(23, -96, 18, -52);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#175454";
  ctx.fillRect(-17, -66, 36, 7);
  ctx.fillStyle = "#ffc95e";
  ctx.beginPath();
  ctx.moveTo(-9, -118);
  ctx.lineTo(13, -118);
  ctx.lineTo(20, -96 + Math.sin(t * 2.4) * 2.5);
  ctx.lineTo(4, -102);
  ctx.closePath();
  ctx.fill();
  // Head and wide hat.
  ctx.fillStyle = "#f0c49a";
  ctx.beginPath();
  ctx.arc(3, -132, 14, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#274435";
  ctx.beginPath();
  ctx.ellipse(3, -142, 27, 7, -0.06, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(3, -150, 15, 10, 0, Math.PI, TAU);
  ctx.fill();
  ctx.fillStyle = "#ffc95e";
  ctx.fillRect(-12, -146, 30, 4);
  // Eye, determined.
  ctx.fillStyle = "#182638";
  ctx.beginPath();
  ctx.arc(11, -132, 2.1, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Arms + rod, drawn in world space so the tip math matches the line.
  const { hand, tip, bend } = rodTip(state, t);
  ctx.save();
  ctx.strokeStyle = "#1f6b6b";
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x + 10 + lean, y - 104 + bob * 0.3);
  ctx.quadraticCurveTo(x + 26, y - 92, hand.x, hand.y);
  ctx.stroke();
  ctx.fillStyle = "#f0c49a";
  ctx.beginPath();
  ctx.arc(hand.x, hand.y, 6.5, 0, TAU);
  ctx.fill();
  // Rod with a bend that tells the tension story.
  ctx.strokeStyle = "#4a3320";
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(hand.x - 22, hand.y + 14);
  const midX = (hand.x + tip.x) / 2;
  const midY = (hand.y + tip.y) / 2 - 12 + bend * 0.4;
  ctx.quadraticCurveTo(midX, midY, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,220,160,0.65)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(hand.x - 22, hand.y + 13);
  ctx.quadraticCurveTo(midX, midY - 1.5, tip.x, tip.y - 1);
  ctx.stroke();
  // Reel.
  ctx.fillStyle = "#c9a24a";
  ctx.beginPath();
  ctx.arc(hand.x - 6, hand.y + 10, 8, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#8a6a28";
  ctx.beginPath();
  ctx.arc(hand.x - 6, hand.y + 10, 3.4, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawLineAndBobber(ctx, state, t) {
  const { tip } = rodTip(state, t);
  const phase = state.phase;
  ctx.save();
  if (phase === "aim" || phase === "charge") {
    // Aim guide: dotted arc showing where the cast will land.
    if (phase === "charge" || state.showAim) {
      const power = phase === "charge" ? state.power : 0.45;
      const land = state.castLanding(power);
      ctx.strokeStyle = "rgba(255,240,200,0.75)";
      ctx.setLineDash([3, 9]);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo((tip.x + land.x) / 2, Math.min(tip.y, land.y) - 90 - power * 130, land.x, land.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = "rgba(255,201,94,0.95)";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(land.x, land.y + 3, 20 + Math.sin(t * 5) * 3, 6, 0, 0, TAU);
      ctx.stroke();
    }
    // Lure dangling from the tip.
    const sway = Math.sin(t * 2.2) * 7;
    ctx.strokeStyle = "rgba(240,248,255,0.85)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(tip.x + sway, tip.y + 44);
    ctx.stroke();
    drawBobber(ctx, tip.x + sway, tip.y + 50, 0.8);
  } else if (phase === "fly" && state.fly) {
    ctx.strokeStyle = "rgba(240,248,255,0.9)";
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + state.fly.x) / 2, Math.min(tip.y, state.fly.y) - 46, state.fly.x, state.fly.y);
    ctx.stroke();
    drawBobber(ctx, state.fly.x, state.fly.y, 1);
  } else if (["wait", "bite", "fight", "landed"].includes(phase) && state.bobber) {
    const b = state.bobber;
    const tension = phase === "fight" && state.fight ? state.fight.tension : 0;
    const sag = lerp(56, 4, clamp(tension, 0, 1));
    ctx.strokeStyle = tension > 0.85 ? "rgba(255,120,100,0.95)" : "rgba(240,248,255,0.92)";
    ctx.lineWidth = tension > 0.6 ? 2.4 : 1.7;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + b.x) / 2, Math.max(tip.y, b.y) + sag * 0.4, b.x, b.y);
    ctx.stroke();
    if (phase !== "fight") {
      drawBobber(ctx, b.x, b.y, 1.15);
      // Ripple rings breathing out from the bobber.
      for (let i = 0; i < 3; i++) {
        const frac = ((t * 0.55 + i / 3) % 1);
        ctx.strokeStyle = `rgba(230,246,255,${0.4 * (1 - frac)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(b.x, WATER_Y + 8 + (b.y - WATER_Y) * 0.4, 14 + frac * 52, 4 + frac * 13, 0, 0, TAU);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

export function drawBobber(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = "#f4f6f8";
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = "#e04a3a";
  ctx.beginPath();
  ctx.arc(0, 0, 9, Math.PI, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(10,24,40,0.45)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = "#24344a";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(0, -19);
  ctx.stroke();
  ctx.fillStyle = "#ffc95e";
  ctx.beginPath();
  ctx.arc(0, -21, 3.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawHookedFish(ctx, state, t) {
  if (state.phase !== "fight" || !state.fight || !state.bobber) return;
  const f = state.fight;
  const b = state.bobber;
  const leap = f.phase === "surge" ? Math.max(0, Math.sin(t * 5.2)) : 0;
  const fy = b.y + 34 - leap * 58 + Math.sin(t * 3.1) * 5;
  const size = clamp(52 + f.kg * 7, 56, 150);
  if (leap > 0.25) {
    ctx.save();
    ctx.strokeStyle = "rgba(235,248,255,0.75)";
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(b.x, WATER_Y + 12, 26 + i * 17 + leap * 22, 6 + i * 4, 0, 0, TAU);
      ctx.globalAlpha = 0.5 - i * 0.08;
      ctx.stroke();
    }
    ctx.restore();
  }
  drawFish(ctx, b.x - 8, fy, size, f.species, {
    flip: true,
    wiggle: Math.sin(t * 9) * 0.9,
    angle: Math.sin(t * 4.4) * 0.16 - leap * 0.3,
    mouthOpen: true,
    shiny: f.shiny,
    t,
    alpha: fy > WATER_Y + 26 ? 0.88 : 1,
  });
}

function drawAmbientLife(ctx, state, t, dark) {
  // Fireflies over Lantern Lake at dusk and night.
  if (state.loc === "lantern" && dark > 0.3) {
    ctx.save();
    for (let i = 0; i < 34; i++) {
      const x = 120 + seeded(i * 3 + 90) * 1060 + Math.sin(t * 0.7 + i * 2.1) * 26;
      const y = 300 + seeded(i * 5 + 91) * 150 + Math.cos(t * 0.9 + i * 1.7) * 17;
      const glow = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2 + i * 2.7));
      ctx.globalAlpha = dark * glow;
      ctx.fillStyle = "#ffe9a8";
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  // Fish shadows cruising under the surface, plus the odd hopeful jump.
  for (const a of state.ambient || []) {
    if (a.jump > 0) {
      const frac = 1 - a.jump;
      const jy = WATER_Y + 6 - Math.sin(frac * Math.PI) * 44;
      ctx.save();
      ctx.translate(a.x, jy);
      ctx.rotate((a.dir > 0 ? -0.5 : 0.5) * Math.cos(frac * Math.PI));
      drawAmbientFish(ctx, 0, 0, a.size, a.dir < 0, 0.92);
      ctx.restore();
    } else {
      drawAmbientFish(ctx, a.x, a.y, a.size, a.dir < 0, 0.34);
    }
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles || []) {
    ctx.save();
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    if (p.kind === "spark") {
      drawSparkle(ctx, p.x, p.y, p.size);
    } else if (p.kind === "ring") {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size, p.size * 0.3, 0, 0, TAU);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  for (const f of state.floaters || []) {
    ctx.save();
    ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
    ctx.font = `700 ${f.size || 22}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(6,18,32,0.8)";
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color || "#ffe9a8";
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}

function drawWeatherOverlay(ctx, state, t) {
  const weather = state.weather;
  ctx.save();
  if (weather === "rain" || weather === "storm") {
    const slant = weather === "storm" ? 13 : 6;
    ctx.strokeStyle = "rgba(190,220,245,0.5)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const drops = weather === "storm" ? 190 : 120;
    for (let i = 0; i < drops; i++) {
      const x = ((seeded(i * 3 + 7) * (W + 200) + t * slant * 26) % (W + 200)) - 100;
      const y = (seeded(i * 5 + 8) * H + t * (weather === "storm" ? 780 : 560)) % H;
      ctx.moveTo(x, y);
      ctx.lineTo(x - slant, y + 17);
    }
    ctx.stroke();
    // Rain rings on the water.
    ctx.strokeStyle = "rgba(220,242,255,0.4)";
    for (let i = 0; i < 26; i++) {
      const frac = (t * 1.4 + seeded(i * 9)) % 1;
      const x = seeded(i * 11 + 3) * W;
      const y = WATER_Y + 16 + seeded(i * 13) * 210;
      ctx.globalAlpha = 0.4 * (1 - frac);
      ctx.beginPath();
      ctx.ellipse(x, y, 4 + frac * 17, 1.5 + frac * 5, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (weather === "fog") {
    for (let band = 0; band < 5; band++) {
      const y = 250 + band * 74;
      const drift = Math.sin(t * 0.12 + band * 1.7) * 90;
      const grad = ctx.createLinearGradient(0, y - 42, 0, y + 42);
      grad.addColorStop(0, "rgba(226,238,248,0)");
      grad.addColorStop(0.5, `rgba(226,238,248,${0.3 - band * 0.03})`);
      grad.addColorStop(1, "rgba(226,238,248,0)");
      ctx.fillStyle = grad;
      ctx.save();
      ctx.translate(drift, 0);
      ctx.fillRect(-140, y - 42, W + 280, 84);
      ctx.restore();
    }
  }
  if (weather === "wind" || weather === "storm") {
    ctx.strokeStyle = "rgba(240,250,255,0.34)";
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 9; i++) {
      const y = 130 + seeded(i * 17) * 300;
      const x = ((seeded(i * 19) * (W + 500) + t * 330) % (W + 500)) - 250;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 70, y - 9, x + 150, y);
      ctx.stroke();
    }
  }
  if (state.lightning > 0) {
    ctx.fillStyle = `rgba(235,242,255,${clamp(state.lightning, 0, 1) * 0.55})`;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

// The whole scene, back to front. Panels and HUD live in render-panels.js.
export function drawScene(ctx, state, t) {
  const sky = skyAt(state.clock);
  const dark = darknessAt(state.clock);
  const pal = LOCATION_BY_ID[state.loc].palette;
  const grad = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.55, sky.mid);
  grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, WATER_Y + 2);

  drawStars(ctx, dark, t);
  const sun = drawSunMoon(ctx, state.clock, state.weather);
  drawClouds(ctx, t, state.weather, dark);

  // Parallax ridges; the far one drifts a breath slower than the near one.
  ctx.fillStyle = mix(pal.hillFar, sky.low, 0.34);
  hillPath(ctx, 330, 58, 1.7, t, Math.sin(t * 0.01) * 0.4);
  ctx.fill();
  ctx.fillStyle = mix(pal.hillNear, sky.mid, 0.16);
  hillPath(ctx, 392, 40, 4.2, t, 0);
  ctx.fill();
  // Shore line.
  ctx.fillStyle = pal.shore;
  ctx.fillRect(0, WATER_Y - 7, W, 12);
  ctx.fillStyle = "rgba(255,246,220,0.28)";
  ctx.fillRect(0, WATER_Y - 7, W, 2.5);

  drawLandmarks(ctx, state, t, dark);
  drawWater(ctx, state, t, dark, sun);
  drawAmbientLife(ctx, state, t, dark);
  drawDockAndAngler(ctx, state, t);
  drawHookedFish(ctx, state, t);
  drawLineAndBobber(ctx, state, t);
  drawParticles(ctx, state);
  drawWeatherOverlay(ctx, state, t);

  // Night vignette so lantern light feels earned.
  if (dark > 0.15) {
    const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
    vig.addColorStop(0, "rgba(4,10,24,0)");
    vig.addColorStop(1, `rgba(4,10,24,${0.42 * dark})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }
}
