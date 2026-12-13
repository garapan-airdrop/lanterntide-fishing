// Lanterntide scenery: the layered lake itself. A sky that slides from dusk
// through night to dawn, moon and stars, two mountain ridges, a pine shore,
// mist, and a cutaway lake — surface shimmer above, fish-haunted blue below,
// reeds, rocks and a sandy bed. Floating lanterns, fireflies, rain and the
// dock with its angler complete the frame. All procedural, no images.

export const W = 1280;
export const H = 720;
export const WATER_Y = 428;
export const ZONES = [
  { x0: 452, x1: 692 },
  { x0: 692, x1: 952 },
  { x0: 952, x1: 1252 },
];
export const DOCK = { x: 96, y: WATER_Y - 6, handX: 238, handY: WATER_Y - 92 };

function lerp(a, b, t) { return a + (b - a) * t; }
function mix(c1, c2, t) {
  return [0, 1, 2].map((i) => Math.round(lerp(c1[i], c2[i], t)));
}
function css(c, a = 1) { return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }

// Sky keyframes across the night: dusk -> deep night -> first light.
const SKY_KEYS = [
  { at: 0.0, top: [58, 62, 110], mid: [168, 92, 96], low: [244, 164, 92], water: [52, 74, 110], deep: [16, 34, 62], ridge: [74, 72, 104], shore: [38, 48, 66] },
  { at: 0.22, top: [16, 22, 58], mid: [52, 58, 104], low: [140, 96, 104], water: [26, 48, 84], deep: [8, 20, 44], ridge: [34, 40, 68], shore: [18, 28, 44] },
  { at: 0.55, top: [8, 12, 40], mid: [24, 34, 76], low: [52, 62, 104], water: [16, 38, 72], deep: [5, 14, 36], ridge: [22, 30, 54], shore: [12, 20, 34] },
  { at: 0.85, top: [22, 30, 66], mid: [76, 76, 116], low: [196, 128, 110], water: [30, 54, 88], deep: [10, 24, 50], ridge: [42, 46, 74], shore: [24, 34, 50] },
  { at: 1.0, top: [84, 110, 160], mid: [196, 150, 130], low: [250, 206, 140], water: [62, 92, 124], deep: [22, 44, 74], ridge: [96, 102, 128], shore: [52, 66, 80] },
];

/** Interpolated palette for a point in the night (0 dusk .. 1 dawn). */
export function paletteAt(phaseT) {
  let a = SKY_KEYS[0], b = SKY_KEYS[SKY_KEYS.length - 1];
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    if (phaseT >= SKY_KEYS[i].at && phaseT <= SKY_KEYS[i + 1].at) { a = SKY_KEYS[i]; b = SKY_KEYS[i + 1]; break; }
  }
  const t = b.at === a.at ? 0 : (phaseT - a.at) / (b.at - a.at);
  const out = {};
  for (const k of ['top', 'mid', 'low', 'water', 'deep', 'ridge', 'shore']) out[k] = mix(a[k], b[k], t);
  out.night = Math.sin(Math.min(1, Math.max(0, phaseT)) * Math.PI); // 0 at dusk/dawn, 1 mid-night
  return out;
}

export function phaseName(phaseT) {
  return phaseT < 0.16 ? 'dusk' : phaseT > 0.84 ? 'dawn' : 'night';
}

// Deterministic scatter so the shore never reshuffles between frames.
function scatter(n, seed) {
  const out = [];
  let s = seed;
  for (let i = 0; i < n; i++) {
    s = (s * 16807) % 2147483647;
    out.push(s / 2147483647);
  }
  return out;
}
const STARS = scatter(340, 1234567);
const PINES = scatter(240, 7654321);
const ROCKS = scatter(90, 2468135);
const REEDS = scatter(160, 1357924);
const FIREFLY_SEEDS = scatter(120, 987654);

export function drawSky(ctx, pal, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  grad.addColorStop(0, css(pal.top));
  grad.addColorStop(0.55, css(pal.mid));
  grad.addColorStop(1, css(pal.low));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, WATER_Y + 2);

  // Stars fade in with the night.
  if (pal.night > 0.08) {
    for (let i = 0; i < 170; i++) {
      const x = STARS[i * 2] * W;
      const y = STARS[i * 2 + 1] * WATER_Y * 0.72;
      const tw = 0.5 + 0.5 * Math.sin(t * (1 + STARS[i] * 2) + i);
      ctx.fillStyle = `rgba(255,250,230,${(0.25 + tw * 0.65) * pal.night * (1 - y / (WATER_Y * 0.85))})`;
      const r = STARS[(i + 40) % 170] > 0.92 ? 1.9 : 1.1;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The moon rides an arc; at dusk/dawn it pales into the glow.
  const mx = 1072, my = 104 - pal.night * 22;
  const moonGlow = ctx.createRadialGradient(mx, my, 8, mx, my, 130);
  moonGlow.addColorStop(0, `rgba(255,244,205,${0.5 + pal.night * 0.3})`);
  moonGlow.addColorStop(1, 'rgba(255,244,205,0)');
  ctx.fillStyle = moonGlow;
  ctx.fillRect(mx - 140, my - 140, 280, 280);
  ctx.fillStyle = '#fdf6dc';
  ctx.beginPath();
  ctx.arc(mx, my, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(214,205,170,0.55)';
  for (const [cx, cy, cr] of [[-10, -6, 7], [12, 10, 5], [4, -16, 4], [-16, 12, 4]]) {
    ctx.beginPath();
    ctx.arc(mx + cx, my + cy, cr, 0, Math.PI * 2);
    ctx.fill();
  }
  // Setting sun glow at the left horizon early/late.
  const sunA = Math.max(0, 1 - pal.night * 1.7);
  if (sunA > 0.02) {
    const sg = ctx.createRadialGradient(300, WATER_Y - 8, 10, 300, WATER_Y - 8, 340);
    sg.addColorStop(0, `rgba(255,190,110,${0.75 * sunA})`);
    sg.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, WATER_Y - 350, 680, 352);
  }
}

function ridge(ctx, baseY, amp, seedOff, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  for (let x = 0; x <= W; x += 32) {
    const y = baseY
      - Math.abs(Math.sin(x * 0.004 + seedOff)) * amp
      - Math.sin(x * 0.011 + seedOff * 2) * amp * 0.32
      - Math.sin(x * 0.03 + seedOff) * 6;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, WATER_Y);
  ctx.closePath();
  ctx.fill();
}

function pine(ctx, x, baseY, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 1.6, baseY - h * 0.16, 3.2, h * 0.16);
  for (let i = 0; i < 3; i++) {
    const w = h * (0.34 - i * 0.085);
    const y = baseY - h * (0.12 + i * 0.27);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.lineTo(x, y - h * 0.42);
    ctx.lineTo(x + w / 2, y);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawShore(ctx, pal, t, weather) {
  ridge(ctx, WATER_Y - 96, 150, 1.7, css(mix(pal.ridge, pal.mid, 0.35), 0.85));
  ridge(ctx, WATER_Y - 52, 96, 4.2, css(pal.ridge));
  // Pine shore line.
  for (let i = 0; i < 80; i++) {
    const x = PINES[i * 3] * W;
    const h = 34 + PINES[i * 3 + 1] * 62;
    const sway = weather === 'breeze' ? Math.sin(t * 1.4 + x * 0.02) * 2.2 : Math.sin(t * 0.6 + x * 0.02) * 0.7;
    pine(ctx, x + sway, WATER_Y + 4, h, css(pal.shore));
  }
  // A far cabin with one lit window.
  const cx = 1128, cy = WATER_Y - 6;
  ctx.fillStyle = css(mix(pal.shore, [0, 0, 0], 0.25));
  ctx.fillRect(cx, cy - 30, 52, 30);
  ctx.beginPath();
  ctx.moveTo(cx - 6, cy - 30);
  ctx.lineTo(cx + 26, cy - 52);
  ctx.lineTo(cx + 58, cy - 30);
  ctx.closePath();
  ctx.fill();
  const flicker = 0.82 + 0.18 * Math.sin(t * 7.3) * Math.sin(t * 3.1);
  ctx.fillStyle = `rgba(255,205,110,${0.9 * flicker})`;
  ctx.fillRect(cx + 18, cy - 22, 12, 13);
  ctx.strokeStyle = 'rgba(40,26,14,0.8)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(cx + 18, cy - 22, 12, 13);
  ctx.beginPath();
  ctx.moveTo(cx + 24, cy - 22);
  ctx.lineTo(cx + 24, cy - 9);
  ctx.stroke();
}

/** The cutaway lake: surface, blue depth, bed, reeds, rocks, zone buoys. */
export function drawWater(ctx, pal, t, weather, legendaryGlow) {
  const grad = ctx.createLinearGradient(0, WATER_Y, 0, H);
  grad.addColorStop(0, css(pal.water, 0.96));
  grad.addColorStop(0.35, css(mix(pal.water, pal.deep, 0.55), 0.98));
  grad.addColorStop(1, css(pal.deep));
  ctx.fillStyle = grad;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  // Moonlight column shimmering down the deep.
  const col = ctx.createLinearGradient(880, 0, 1080, 0);
  col.addColorStop(0, 'rgba(255,244,205,0)');
  col.addColorStop(0.5, `rgba(255,244,205,${0.05 + pal.night * 0.1})`);
  col.addColorStop(1, 'rgba(255,244,205,0)');
  ctx.fillStyle = col;
  ctx.fillRect(880, WATER_Y, 200, H - WATER_Y);
  if (legendaryGlow > 0) {
    const lg = ctx.createRadialGradient(1100, 600, 20, 1100, 600, 320);
    lg.addColorStop(0, `rgba(255,220,140,${0.34 * legendaryGlow})`);
    lg.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(760, WATER_Y, 520, H - WATER_Y);
  }

  // Light shafts slanting through the blue.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const x = 520 + i * 160 + Math.sin(t * 0.22 + i * 2) * 22;
    const shaft = ctx.createLinearGradient(x, WATER_Y, x + 90, H);
    shaft.addColorStop(0, `rgba(190,225,255,${0.05 + pal.night * 0.03})`);
    shaft.addColorStop(1, 'rgba(190,225,255,0)');
    ctx.fillStyle = shaft;
    ctx.beginPath();
    ctx.moveTo(x, WATER_Y);
    ctx.lineTo(x + 46, WATER_Y);
    ctx.lineTo(x + 150, H);
    ctx.lineTo(x + 60, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Lake bed with rocks and weed.
  ctx.fillStyle = css(mix(pal.deep, [66, 58, 44], 0.4));
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 40) {
    ctx.lineTo(x, H - 26 - Math.sin(x * 0.008 + 2) * 14 - Math.sin(x * 0.021) * 6);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 26; i++) {
    const x = ROCKS[i * 3] * W;
    const y = H - 18 - ROCKS[i * 3 + 1] * 26;
    const r = 7 + ROCKS[i * 3 + 2] * 20;
    ctx.fillStyle = `rgba(28,38,56,${0.55 + ROCKS[i] * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Reedbed stalks rising through the middle zone.
  for (let i = 0; i < 46; i++) {
    const x = ZONES[1].x0 + 14 + REEDS[i * 3] * (ZONES[1].x1 - ZONES[1].x0 - 28);
    const topY = WATER_Y - 26 - REEDS[i * 3 + 1] * 52;
    const sway = Math.sin(t * 0.9 + x * 0.05) * (weather === 'breeze' ? 7 : 3);
    ctx.strokeStyle = `rgba(46,84,58,${0.75})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, H - 30);
    ctx.quadraticCurveTo(x + sway * 0.4, (topY + H) / 2, x + sway, topY);
    ctx.stroke();
    if (REEDS[i * 3 + 2] > 0.55) {
      ctx.fillStyle = '#5c4630';
      ctx.beginPath();
      ctx.ellipse(x + sway, topY - 8, 4, 13, sway * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Shallow weed tufts.
  ctx.strokeStyle = 'rgba(52,110,78,0.65)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 30; i++) {
    const x = 430 + REEDS[(i * 5 + 60) % 160] * 800;
    const sway = Math.sin(t * 1.3 + x * 0.06) * 6;
    ctx.beginPath();
    ctx.moveTo(x, H - 34);
    ctx.quadraticCurveTo(x + sway, H - 80, x + sway * 1.6, H - 104 - REEDS[i] * 30);
    ctx.stroke();
  }

  // Surface skin: bright line plus drifting ripple strokes.
  ctx.fillStyle = 'rgba(220,238,255,0.5)';
  ctx.fillRect(0, WATER_Y - 1, W, 2);
  ctx.strokeStyle = 'rgba(200,228,255,0.35)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 34; i++) {
    const speed = weather === 'breeze' ? 26 : 10;
    const x = ((STARS[i * 7 % 340] * W + t * speed * (0.5 + STARS[i])) % (W + 80)) - 40;
    const y = WATER_Y + 8 + STARS[(i * 11 + 5) % 340] * 46;
    const len = 16 + STARS[(i * 13) % 340] * 44;
    ctx.globalAlpha = 0.16 + 0.3 * Math.abs(Math.sin(t * 0.8 + i * 1.9));
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Zone boundary buoys with tiny lanterns and name tags. */
export function drawZoneBuoys(ctx, t, activeZone, zoneNames) {
  ZONES.forEach((zone, i) => {
    const cx = (zone.x0 + zone.x1) / 2;
    const bob = Math.sin(t * 1.6 + i * 2.1) * 2.4;
    const y = WATER_Y + bob;
    // Lantern buoy at each zone's heart.
    const glow = ctx.createRadialGradient(cx, y - 16, 2, cx, y - 16, 54);
    glow.addColorStop(0, `rgba(255,205,110,${i === activeZone ? 0.55 : 0.3})`);
    glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 56, y - 72, 112, 112);
    ctx.fillStyle = '#6b4a2e';
    ctx.beginPath();
    ctx.ellipse(cx, y + 2, 17, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3c2c1c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.lineTo(cx, y - 26);
    ctx.stroke();
    drawLantern(ctx, cx, y - 34, 0.62, t + i * 3);
    // Name tag.
    ctx.font = '600 13px Georgia, serif';
    ctx.textAlign = 'center';
    const label = zoneNames[i].toUpperCase();
    const w = ctx.measureText(label).width + 18;
    ctx.fillStyle = i === activeZone ? 'rgba(64,44,18,0.88)' : 'rgba(14,22,40,0.72)';
    roundRect(ctx, cx - w / 2, y + 12, w, 21, 10);
    ctx.fill();
    ctx.strokeStyle = i === activeZone ? 'rgba(255,205,110,0.9)' : 'rgba(180,205,235,0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = i === activeZone ? '#ffe3a8' : '#c8d8ec';
    ctx.fillText(label, cx, y + 27);
  });
  // Faint zone dividers under the surface.
  ctx.strokeStyle = 'rgba(180,215,250,0.14)';
  ctx.setLineDash([4, 9]);
  ctx.lineWidth = 1.4;
  for (const x of [ZONES[1].x0, ZONES[2].x0]) {
    ctx.beginPath();
    ctx.moveTo(x, WATER_Y + 6);
    ctx.lineTo(x, H - 44);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

/** One paper lantern with a warm core; scale 1 is about 26px tall. */
export function drawLantern(ctx, x, y, scale, t) {
  const flicker = 0.88 + 0.12 * Math.sin(t * 9 + x) * Math.sin(t * 5.3);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 46);
  glow.addColorStop(0, `rgba(255,214,130,${0.75 * flicker})`);
  glow.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-48, -48, 96, 96);
  ctx.fillStyle = '#f7e3b0';
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255,170,80,${0.85 * flicker})`;
  ctx.beginPath();
  ctx.ellipse(0, 1, 7.5, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,90,40,0.75)';
  ctx.lineWidth = 1.3;
  for (const ry of [-9, -3, 3, 9]) {
    ctx.beginPath();
    ctx.ellipse(0, ry, 12.4 - Math.abs(ry) * 0.55, 3.4, 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.fillStyle = '#7a4a24';
  ctx.fillRect(-6, -19, 12, 4);
  ctx.fillRect(-6, 15, 12, 4);
  ctx.restore();
}

/** Drifting festival lanterns on the water. */
export function drawFloatingLanterns(ctx, t, weather) {
  const spots = [[512, 0.4], [640, 1.7], [880, 3.1], [1030, 4.6], [1180, 5.9], [760, 2.4]];
  for (const [baseX, seed] of spots) {
    const drift = Math.sin(t * 0.07 + seed) * 26 + (weather === 'breeze' ? Math.sin(t * 0.3 + seed) * 8 : 0);
    const x = baseX + drift;
    const y = WATER_Y + 4 + Math.sin(t * 1.8 + seed * 3) * 2.2;
    // Reflection smear.
    const refl = ctx.createLinearGradient(0, y, 0, y + 64);
    refl.addColorStop(0, 'rgba(255,205,110,0.4)');
    refl.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = refl;
    ctx.fillRect(x - 9 + Math.sin(t * 2.2 + seed) * 2, y + 6, 18, 60);
    ctx.fillStyle = '#5c4028';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    drawLantern(ctx, x, y - 6, 0.8, t + seed * 5);
  }
}

export function drawFireflies(ctx, pal, t, count) {
  if (pal.night < 0.15) return;
  for (let i = 0; i < count; i++) {
    const bx = 60 + FIREFLY_SEEDS[i * 3] * 1160;
    const by = 240 + FIREFLY_SEEDS[i * 3 + 1] * 190;
    const x = bx + Math.sin(t * (0.4 + FIREFLY_SEEDS[i]) + i * 2.4) * 34;
    const y = by + Math.cos(t * 0.55 + i * 1.8) * 20;
    const pulse = Math.max(0, Math.sin(t * 1.7 + i * 2.9));
    if (pulse < 0.25) continue;
    const a = pulse * pal.night;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 13);
    glow.addColorStop(0, `rgba(255,240,160,${0.85 * a})`);
    glow.addColorStop(1, 'rgba(255,240,160,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 14, y - 14, 28, 28);
    ctx.fillStyle = `rgba(255,252,210,${a})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawWeather(ctx, weather, t) {
  if (weather === 'mist') {
    for (let i = 0; i < 6; i++) {
      const y = WATER_Y - 30 + i * 26;
      const x = ((t * (7 + i * 2.4) + i * 340) % (W + 560)) - 280;
      const mist = ctx.createRadialGradient(x, y, 10, x, y, 300);
      mist.addColorStop(0, 'rgba(214,226,242,0.16)');
      mist.addColorStop(1, 'rgba(214,226,242,0)');
      ctx.fillStyle = mist;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, 0.16);
      ctx.translate(-x, -y);
      ctx.fillRect(x - 320, y - 320, 640, 640);
      ctx.restore();
    }
  } else if (weather === 'rain') {
    ctx.strokeStyle = 'rgba(190,220,250,0.4)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = ((STARS[i * 2] * (W + 200) + t * 130) % (W + 200)) - 100;
      const y = ((STARS[i * 2 + 1] * H + t * 620) % H);
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 17);
    }
    ctx.stroke();
    // Rain rings on the surface.
    ctx.strokeStyle = 'rgba(200,230,255,0.35)';
    for (let i = 0; i < 22; i++) {
      const x = STARS[(i * 9 + 3) % 340] * W;
      const ph = (t * 1.4 + i * 0.37) % 1;
      ctx.globalAlpha = 0.4 * (1 - ph);
      ctx.beginPath();
      ctx.ellipse(x, WATER_Y + 6 + STARS[(i * 7) % 340] * 30, 3 + ph * 13, (3 + ph * 13) * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

/**
 * The dock, the angler and the rod. `rod` carries the aim/bend state:
 * { angle, bend, lanternLevel }. Returns the rod tip position.
 */
export function drawDockAndAngler(ctx, pal, t, rod) {
  const dy = DOCK.y;
  // Dock posts and planks.
  ctx.fillStyle = '#4a3826';
  for (const px of [120, 210, 300, 378]) ctx.fillRect(px, dy, 13, 74);
  ctx.fillStyle = '#6b4f33';
  ctx.fillRect(64, dy - 10, 352, 13);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let x = 76; x < 410; x += 34) ctx.fillRect(x, dy - 10, 2.4, 13);
  ctx.fillStyle = 'rgba(255,220,170,0.14)';
  ctx.fillRect(64, dy - 10, 352, 3);
  // Rope and a bucket of bait, a creel for the catch.
  ctx.strokeStyle = 'rgba(210,190,150,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(392, dy - 8);
  ctx.quadraticCurveTo(404, dy + 26, 392, dy + 52);
  ctx.stroke();
  ctx.fillStyle = '#54626e';
  ctx.beginPath();
  ctx.moveTo(150, dy - 10);
  ctx.lineTo(156, dy - 34);
  ctx.lineTo(186, dy - 34);
  ctx.lineTo(192, dy - 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a9aa6';
  ctx.fillRect(154, dy - 38, 34, 6);
  ctx.fillStyle = '#a87c4c';
  roundRect(ctx, 108, dy - 36, 40, 27, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,0.8)';
  ctx.lineWidth = 1.6;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(108, dy - 36 + i * 7);
    ctx.lineTo(148, dy - 36 + i * 7);
    ctx.stroke();
  }

  // The big dock lantern on its post — brighter with upgrades.
  const lx = 330, ly = dy - 96;
  ctx.fillStyle = '#3c2c1c';
  ctx.fillRect(lx - 3, ly + 16, 6, 84);
  ctx.fillRect(lx - 16, ly - 34, 34, 5);
  ctx.strokeStyle = '#3c2c1c';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(lx, ly - 30);
  ctx.lineTo(lx, ly - 18);
  ctx.stroke();
  const lampScale = 1.15 + rod.lanternLevel * 0.22;
  const halo = ctx.createRadialGradient(lx, ly, 6, lx, ly, 150 + rod.lanternLevel * 46);
  halo.addColorStop(0, `rgba(255,210,120,${0.34 + pal.night * 0.2})`);
  halo.addColorStop(1, 'rgba(255,210,120,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(lx - 260, ly - 260, 520, 520);
  drawLantern(ctx, lx, ly, lampScale, t);

  // Angler: a seated silhouette in a straw hat, scarf catching the light.
  const ax = 232, ay = dy - 12;
  const breathe = Math.sin(t * 1.5) * 1.4;
  ctx.fillStyle = '#1c2438';
  // Legs dangling over the dock edge.
  ctx.beginPath();
  ctx.moveTo(ax - 6, ay - 26);
  ctx.lineTo(ax + 30, ay - 22);
  ctx.lineTo(ax + 34, ay + 26 + Math.sin(t * 1.1) * 3);
  ctx.lineTo(ax + 22, ay + 28 + Math.sin(t * 1.1) * 3);
  ctx.lineTo(ax + 16, ay - 8);
  ctx.lineTo(ax - 2, ay - 8);
  ctx.closePath();
  ctx.fill();
  // Coat body leaning into the cast.
  const lean = rod.lean ?? 0;
  ctx.save();
  ctx.translate(ax, ay - 24);
  ctx.rotate(lean * 0.16);
  ctx.beginPath();
  ctx.moveTo(-17, 2);
  ctx.quadraticCurveTo(-21, -44 + breathe, -6, -58 + breathe);
  ctx.quadraticCurveTo(12, -64 + breathe, 17, -44 + breathe);
  ctx.quadraticCurveTo(20, -18, 14, 2);
  ctx.closePath();
  ctx.fillStyle = '#27334e';
  ctx.fill();
  // Scarf.
  ctx.fillStyle = '#c65b4a';
  ctx.beginPath();
  ctx.ellipse(2, -54 + breathe, 13, 6, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-8, -50 + breathe);
  ctx.quadraticCurveTo(-26 - Math.sin(t * 2.2) * 4, -34, -20, -16 + Math.sin(t * 2.2) * 3);
  ctx.lineTo(-11, -20);
  ctx.quadraticCurveTo(-14, -36, -2, -46 + breathe);
  ctx.closePath();
  ctx.fill();
  // Head and hat.
  ctx.fillStyle = '#e8b98f';
  ctx.beginPath();
  ctx.arc(4, -68 + breathe, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9b26a';
  ctx.beginPath();
  ctx.ellipse(4, -74 + breathe, 24, 6, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(3, -79 + breathe, 12.5, 8, -0.06, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8c5a3a';
  ctx.fillRect(-9, -76 + breathe, 25, 3.4);
  // Arms reaching to the rod grip.
  ctx.strokeStyle = '#27334e';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(10, -46 + breathe);
  ctx.quadraticCurveTo(26, -36, 34, -26);
  ctx.stroke();
  ctx.strokeStyle = '#1f2a42';
  ctx.beginPath();
  ctx.moveTo(6, -38 + breathe);
  ctx.quadraticCurveTo(18, -26, 24, -18);
  ctx.stroke();
  ctx.restore();

  // The rod: a bending quadratic from the hands to the tip.
  const handX = DOCK.handX + lean * 10;
  const handY = DOCK.handY + breathe * 0.4;
  const rodLen = 252;
  const tipX = handX + Math.cos(rod.angle) * rodLen;
  const tipY = handY + Math.sin(rod.angle) * rodLen + rod.bend * 58;
  const ctrlX = handX + Math.cos(rod.angle - 0.12) * rodLen * 0.55;
  const ctrlY = handY + Math.sin(rod.angle - 0.12) * rodLen * 0.55 + rod.bend * 10;
  ctx.strokeStyle = '#7a5a38';
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(handX - Math.cos(rod.angle) * 34, handY - Math.sin(rod.angle) * 34);
  ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,225,180,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(handX, handY - 2);
  ctx.quadraticCurveTo(ctrlX, ctrlY - 2, tipX, tipY - 1);
  ctx.stroke();
  // Reel drum at the grip.
  ctx.fillStyle = '#b08a4a';
  ctx.beginPath();
  ctx.arc(handX + 6, handY + 11, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6e5226';
  ctx.beginPath();
  ctx.arc(handX + 6, handY + 11, 3.4, 0, Math.PI * 2);
  ctx.fill();
  return { tipX, tipY, handX, handY };
}

export function roundRect(ctx, x, y, w, h, r) {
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

/** Splash droplets, ripple rings, sparkle bursts and rising bubbles. */
export class Particles {
  constructor() {
    this.items = [];
  }
  splash(x, y, power = 1) {
    const n = Math.round(16 * power);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.5;
      const v = (90 + Math.random() * 190) * power;
      this.items.push({ kind: 'drop', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, ttl: 0.55 + Math.random() * 0.4, r: 1.4 + Math.random() * 2.6 });
    }
    this.ripple(x, y, power);
  }
  ripple(x, y, power = 1) {
    this.items.push({ kind: 'ring', x, y, life: 0, ttl: 1.15, r: 6, vr: 62 * power });
    this.items.push({ kind: 'ring', x, y, life: -0.18, ttl: 1.15, r: 4, vr: 44 * power });
  }
  sparkle(x, y, color = '#ffd98a', n = 18) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 30 + Math.random() * 110;
      this.items.push({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0, ttl: 0.7 + Math.random() * 0.6, r: 1.6 + Math.random() * 2.4, color });
    }
  }
  bubbles(x, y, n = 6) {
    for (let i = 0; i < n; i++) {
      this.items.push({ kind: 'bubble', x: x + (Math.random() - 0.5) * 26, y: y + Math.random() * 14, vx: (Math.random() - 0.5) * 8, vy: -26 - Math.random() * 30, life: 0, ttl: 1.6, r: 1.6 + Math.random() * 3 });
    }
  }
  update(dt) {
    for (const p of this.items) {
      p.life += dt;
      if (p.life < 0) continue;
      if (p.kind === 'drop') { p.vy += 640 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      else if (p.kind === 'spark') { p.vy += 130 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      else if (p.kind === 'bubble') { p.x += (p.vx + Math.sin(p.life * 7 + p.y) * 9) * dt; p.y += p.vy * dt; }
      else if (p.kind === 'ring') { p.r += p.vr * dt; }
    }
    this.items = this.items.filter((p) => p.life < p.ttl && p.y < H + 20);
  }
  draw(ctx) {
    for (const p of this.items) {
      if (p.life < 0) continue;
      const fade = 1 - p.life / p.ttl;
      if (p.kind === 'drop') {
        ctx.fillStyle = `rgba(205,235,255,${0.85 * fade})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'ring') {
        ctx.strokeStyle = `rgba(205,235,255,${0.55 * fade})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.r, p.r * 0.3, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = fade;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * fade + 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (p.kind === 'bubble') {
        ctx.strokeStyle = `rgba(210,240,255,${0.6 * fade})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
}
