// Lanterntide: One Quiet Cast — a dusk fishing game on a lantern-lit lake.
// Cast with a power meter, watch the bobber, strike on the bite, then keep
// the tension in the green while the fish fights. Sell the day's catch in
// coins, upgrade rod/reel/bait/lantern, and reach 500 coins before midnight.
// Everything is procedural canvas art and synthesized WebAudio: no assets.
import { SPECIES, RARITY_COLOR, UPGRADES } from './species.js';
import { Sound } from './audio.js';

const W = 1280, H = 720, WATER_Y = 302;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const sound = new Sound();

// Seeded RNG so ?seed= and the screenshot scenes are deterministic.
let seed = (parseInt(params.get('seed') || '7', 10) >>> 0) || 7;
function rng() { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rr = (a, b) => a + rng() * (b - a);
function mix(c1, c2, t) { return [0, 1, 2].map(i => Math.round(lerp(c1[i], c2[i], t))); }
const css = c => `rgb(${c[0]},${c[1]},${c[2]})`;

// Precomputed scenery (stars, sparkles, kelp, plankton) from the seed.
const STARS = Array.from({ length: 150 }, () => ({ x: rng() * W, y: rng() * 250, r: rr(0.6, 1.9), p: rng() * 6.28 }));
const SPARKS = Array.from({ length: 130 }, () => ({ x: rng() * W, y: WATER_Y + 4 + rng() * 46, w: rr(8, 42), p: rng() * 6.28 }));
const PLANKTON = Array.from({ length: 110 }, () => ({ x: rng() * W, y: WATER_Y + 20 + rng() * 380, r: rr(0.8, 2.4), p: rng() * 6.28 }));
const KELP = Array.from({ length: 26 }, (_, i) => ({ x: 30 + i * 50 + rr(-16, 16), h: rr(70, 190), p: rng() * 6.28, fg: i % 3 === 0 }));
const ROCKS = Array.from({ length: 16 }, () => ({ x: rng() * W, w: rr(40, 130), h: rr(14, 42) }));
const PINES = Array.from({ length: 34 }, (_, i) => ({ x: i * 39 + rr(-8, 8), h: rr(34, 78) }));

const S = {
  state: 'title', t: 0, paused: false, frozen: false,
  coins: 0, dayValue: 0, catches: 0, target: 500,
  clockMin: 18 * 60, dayLengthSec: 360, weather: 'Clear', weatherT: 50,
  upgrades: { rod: 0, reel: 0, bait: 0, lantern: 0 },
  log: {}, fish: [], particles: [], ripples: [], buttons: [],
  power: 0, powerDir: 1, holding: false,
  cast: null, bait: null, biteIn: 0, biteWindow: 0, candidate: null,
  hooked: null, lastCatch: null, toast: '', toastT: 0, msg: '',
  reelClickT: 0, dayOver: false,
};
const ROD_BASE = { x: 248, y: 228 };
function rodTip(bend = 0) { return { x: 392 - bend * 26, y: 148 + bend * 34 }; }
function nightF() { return clamp((S.clockMin / 60 - 18) / 4.6, 0, 1); }
function clockStr() { const m = Math.floor(S.clockMin); return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
function toast(msg, dur = 2.6) { S.toast = msg; S.toastT = dur; }

function pickSpecies(depthF) {
  const nf = nightF();
  let total = 0; const weights = SPECIES.map(sp => {
    const mid = (sp.depth[0] + sp.depth[1]) / 2;
    let w = Math.max(0.04, 1 - Math.abs(mid - depthF) * 1.7);
    const rareBoost = 1 + S.upgrades.bait * 0.85 + (S.weather === 'Drizzle' ? 0.35 : 0);
    if (sp.rarity === 'Rare') w *= 0.34 * rareBoost;
    if (sp.rarity === 'Epic') w *= 0.13 * rareBoost * (0.5 + nf);
    if (sp.rarity === 'Legendary') w *= 0.045 * rareBoost * (0.35 + nf * 1.3) * (1 + S.upgrades.lantern * 0.7);
    if (sp.rarity === 'Uncommon') w *= 0.62;
    if (sp.rarity === 'Junk') w *= 0.16;
    if (sp.id === 'glass' || sp.id === 'lantern') w *= 0.4 + nf + S.upgrades.lantern * 0.45;
    total += w; return w;
  });
  let roll = rng() * total;
  for (let i = 0; i < SPECIES.length; i++) { roll -= weights[i]; if (roll <= 0) return SPECIES[i]; }
  return SPECIES[0];
}
function makeFish(sp, x, y) {
  return { sp, x, y, dir: rng() < 0.5 ? 1 : -1, speed: rr(14, 34), phase: rng() * 6.28,
           scale: Math.min(rr(0.8, 1.2), 96 / sp.len), baseY: y, curious: rng() };
}
function spawnAmbient(n = 9) {
  S.fish = [];
  for (let i = 0; i < n; i++) {
    const depthF = rr(0.05, 0.95);
    const sp = pickSpecies(depthF);
    S.fish.push(makeFish(sp, rr(380, 1220), WATER_Y + 46 + depthF * 330));
  }
}
function splash(x, y, n = 22, col = 'rgba(220,240,255,') {
  for (let i = 0; i < n; i++) S.particles.push({ x, y, vx: rr(-70, 70), vy: rr(-190, -40), g: 520, life: rr(0.35, 0.8), t: 0, r: rr(1.5, 3.6), col });
  S.ripples.push({ x, y: WATER_Y + 3, r: 6, t: 0 });
}
function resetDay() {
  S.coins = 0; S.dayValue = 0; S.catches = 0; S.clockMin = 18 * 60;
  S.weather = 'Clear'; S.weatherT = 50; S.upgrades = { rod: 0, reel: 0, bait: 0, lantern: 0 };
  S.log = {}; S.hooked = null; S.bait = null; S.cast = null; S.lastCatch = null;
  S.dayOver = false; S.paused = false; spawnAmbient();
}
spawnAmbient();

// ---------- flow ----------
function startGame() { resetDay(); S.state = 'idle'; toast('Hold SPACE or mouse to charge your cast'); }
function beginCharge() { S.state = 'charging'; S.power = 0; S.powerDir = 1; }
function releaseCast() {
  const p = S.power / 100;
  const tx = 450 + p * (520 + S.upgrades.rod * 70);
  S.cast = { t: 0, dur: 0.85, x0: rodTip().x, y0: rodTip().y, x1: tx, y1: WATER_Y, power: p };
  S.state = 'casting'; sound.cast();
}
function landBait() {
  const p = S.cast.power;
  S.bait = { x: S.cast.x1, y: WATER_Y + 6, depthY: clamp(395 + p * 190 + S.upgrades.rod * 14, 380, 648), bob: 0 };
  S.cast = null; S.state = 'waiting';
  S.biteIn = rr(2.2, 5.5) / (1 + S.upgrades.bait * 0.25) * (S.weather === 'Fog' ? 1.35 : 1);
  splash(S.bait.x, WATER_Y, 26); sound.splash();
  for (const f of S.fish) if (Math.abs(f.x - S.bait.x) < 130 && rng() < 0.55) f.dir = f.x < S.bait.x ? -1 : 1;
}
function startBite() {
  const depthF = clamp((S.bait.y - WATER_Y) / 360, 0, 1);
  const sp = pickSpecies(depthF);
  S.candidate = makeFish(sp, S.bait.x + (rng() < 0.5 ? -70 : 70), S.bait.y + rr(-8, 14));
  S.candidate.dir = S.candidate.x < S.bait.x ? 1 : -1;
  S.state = 'bite'; S.biteWindow = 0.95; sound.bite();
  splash(S.bait.x, WATER_Y, 10);
}
function hookFish() {
  const sp = S.candidate.sp;
  const weight = +(sp.w * rr(0.6, 1.55)).toFixed(2);
  const value = Math.max(1, Math.round(sp.value * (0.65 + weight / sp.w * 0.55)));
  S.hooked = { sp, weight, value, x: S.bait.x, y: S.bait.y, startX: S.bait.x, startY: S.bait.y,
               progress: 0, tension: 42, danger: 0, slack: 0, surgeT: rr(1.2, 2.6), surge: 0, phase: rng() * 6.28 };
  S.candidate = null; S.bait = null; S.state = 'reeling'; sound.hook();
  toast(sp.rarity === 'Legendary' ? 'Something legendary is on the line!' : 'Hooked! Keep the tension in the green', 2.2);
}
function loseFish(why) {
  if (S.hooked) splash(S.hooked.x, WATER_Y, 20);
  S.hooked = null; S.state = 'idle';
  if (why === 'snap') { sound.snap(); toast('The line snapped! Ease off when it surges.'); }
  else { sound.escape(); toast('It slipped away... keep some tension on.'); }
}
function landCatch() {
  const h = S.hooked;
  S.lastCatch = { sp: h.sp, weight: h.weight, value: h.value };
  S.coins += h.value; S.dayValue += h.value; S.catches++;
  const e = S.log[h.sp.id] || { count: 0, best: 0 };
  e.count++; e.best = Math.max(e.best, h.weight); S.log[h.sp.id] = e;
  splash(352, WATER_Y, 34); sound.caught(h.sp.rarity === 'Legendary');
  S.hooked = null; S.state = 'catch';
}
function buyUpgrade(id) {
  const up = UPGRADES.find(u => u.id === id), lvl = S.upgrades[id];
  if (lvl >= 3) { toast('Already at max level'); return false; }
  const cost = up.costs[lvl];
  if (S.coins < cost) { toast(`Need ${cost} coins for ${up.name}`); return false; }
  S.coins -= cost; S.upgrades[id]++; sound.buy();
  toast(`${up.name} upgraded to level ${S.upgrades[id]}`); return true;
}

// ---------- update ----------
function update(dt) {
  if (S.paused || S.frozen) return;
  S.t += dt;
  if (S.toastT > 0) S.toastT -= dt;
  for (const p of S.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; }
  S.particles = S.particles.filter(p => p.t < p.life);
  for (const r of S.ripples) { r.t += dt; r.r += 46 * dt; }
  S.ripples = S.ripples.filter(r => r.t < 1.6);

  const playing = ['idle', 'charging', 'casting', 'waiting', 'bite', 'reeling', 'catch', 'shop', 'log'].includes(S.state);
  if (playing && !S.dayOver) {
    S.clockMin += dt * (360 / S.dayLengthSec);
    S.weatherT -= dt;
    if (S.weatherT <= 0) {
      S.weatherT = rr(38, 65);
      const next = ['Clear', 'Drizzle', 'Fog'][Math.floor(rng() * 3)];
      if (next !== S.weather) { S.weather = next; toast(next === 'Clear' ? 'The sky clears over the lake' : next === 'Drizzle' ? 'A soft drizzle — fish grow bold' : 'Fog rolls in; bites come slower'); }
    }
    if (S.clockMin >= 24 * 60 && !['reeling', 'casting', 'bite'].includes(S.state)) {
      S.dayOver = true; S.state = 'dayend';
    }
  }

  // ambient fish wander; the curious drift toward a waiting bait
  for (const f of S.fish) {
    f.phase += dt * 6;
    let tx = null;
    if ((S.state === 'waiting' || S.state === 'bite') && S.bait && f.curious > 0.45) tx = S.bait.x;
    if (tx !== null && Math.abs(tx - f.x) > 46) f.dir = tx > f.x ? 1 : -1;
    f.x += f.dir * f.speed * dt * (tx !== null ? 1.25 : 1);
    const targetY = tx !== null ? lerp(f.baseY, S.bait.y + Math.sin(f.phase * 0.4) * 16, 0.5) : f.baseY + Math.sin(S.t * 0.7 + f.phase) * 12;
    f.y += (targetY - f.y) * Math.min(1, dt * 1.6);
    if (f.x > 1245) f.dir = -1; if (f.x < 360) f.dir = 1;
  }
  if (S.candidate) { S.candidate.phase += dt * 9; S.candidate.x += (S.bait.x - S.candidate.x) * dt * 2.4; S.candidate.y += (S.bait.y - S.candidate.y) * dt * 2.4; }

  if (S.state === 'charging') {
    S.power += S.powerDir * 135 * dt;
    if (S.power >= 100) { S.power = 100; S.powerDir = -1; }
    if (S.power <= 0) { S.power = 0; S.powerDir = 1; }
  } else if (S.state === 'casting') {
    S.cast.t += dt;
    if (S.cast.t >= S.cast.dur) landBait();
  } else if (S.state === 'waiting') {
    S.bait.y += (S.bait.depthY - S.bait.y) * Math.min(1, dt * 0.55);
    S.bait.bob = Math.sin(S.t * 2.2) * 2.5;
    if (S.bait.y > S.bait.depthY - 26) { S.biteIn -= dt; if (S.biteIn <= 0) startBite(); }
  } else if (S.state === 'bite') {
    S.biteWindow -= dt;
    if (S.biteWindow <= 0) { S.candidate = null; S.state = 'waiting'; S.biteIn = rr(2.5, 6); toast('Too slow — it stole the bait and left'); }
  } else if (S.state === 'reeling' && S.hooked) {
    const h = S.hooked, fight = h.sp.fight;
    h.phase += dt * (7 + fight * 3);
    h.surgeT -= dt;
    if (h.surgeT <= 0) { h.surge = rr(0.7, 1.5) * fight; h.surgeT = rr(1.4, 3.2); splash(h.x, WATER_Y, 8); }
    h.surge = Math.max(0, h.surge - dt * 1.1);
    const greenLo = 34 - S.upgrades.reel * 4, greenHi = 76 + S.upgrades.reel * 4;
    if (S.holding) { h.tension += (30 + fight * 7) * dt; S.reelClickT -= dt; if (S.reelClickT <= 0) { sound.click(); S.reelClickT = 0.09; } }
    else h.tension -= 34 * dt;
    h.tension += h.surge * 26 * dt - (S.holding ? 0 : 6 * dt);
    h.tension = clamp(h.tension, 0, 100);
    if (h.tension >= greenLo && h.tension <= greenHi) h.progress += dt * 0.085 * (S.holding ? 1.35 : 0.45) / Math.sqrt(fight);
    else if (h.tension > greenHi) h.progress += dt * 0.02;
    else h.progress -= dt * 0.028 * fight;
    h.progress = clamp(h.progress, 0, 1);
    if (h.tension > 88) { h.danger += dt; if (h.danger > 1.15 + S.upgrades.reel * 0.35) return loseFish('snap'); }
    else h.danger = Math.max(0, h.danger - dt * 2);
    if (h.tension < 9) { h.slack += dt; if (h.slack > 2.6) return loseFish('slack'); }
    else h.slack = Math.max(0, h.slack - dt * 2);
    const e = h.progress * h.progress * (3 - 2 * h.progress);
    h.x = lerp(h.startX, 368, e) + Math.sin(h.phase * 0.9) * (14 + h.surge * 22);
    h.y = lerp(h.startY, WATER_Y + 34, e * e) + Math.cos(h.phase * 1.3) * 12;
    if (h.progress >= 1) landCatch();
  }
}

// ---------- input ----------
function press() {
  if (!params.get('test')) sound.ensure(); S.holding = true;
  if (S.paused) return;
  if (S.state === 'title') startGame();
  else if (S.state === 'idle') beginCharge();
  else if (S.state === 'bite') hookFish();
  else if (S.state === 'waiting') { S.bait = null; S.state = 'idle'; toast('Reeled in. Cast again when ready.'); }
  else if (S.state === 'catch') { S.state = S.dayOver ? 'dayend' : 'idle'; }
  else if (S.state === 'dayend') startGame();
}
function release() {
  S.holding = false;
  if (S.state === 'charging' && !S.paused) releaseCast();
}
function canvasPos(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) / r.width * W, y: (ev.clientY - r.top) / r.height * H };
}
canvas.addEventListener('mousedown', ev => {
  const p = canvasPos(ev);
  for (const b of S.buttons) if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { sound.ensure(); b.action(); return; }
  press();
});
window.addEventListener('mouseup', release);
canvas.addEventListener('touchstart', ev => { ev.preventDefault(); press(); }, { passive: false });
canvas.addEventListener('touchend', ev => { ev.preventDefault(); release(); }, { passive: false });
window.addEventListener('keydown', ev => {
  if (ev.repeat) return;
  const k = ev.key.toLowerCase();
  if (k === ' ' || k === 'enter') { ev.preventDefault(); press(); }
  else if (k === 'p' || k === 'escape') { if (S.state === 'shop' || S.state === 'log') S.state = 'idle'; else S.paused = !S.paused; }
  else if (k === 'm') toast(sound.toggleMute() ? 'Sound off' : 'Sound on');
  else if (k === 'r') startGame();
  else if (k === 'b' && ['idle', 'catch'].includes(S.state)) S.state = S.state === 'shop' ? 'idle' : 'shop';
  else if (k === 'l' && ['idle', 'catch'].includes(S.state)) S.state = 'log';
  else if (['1', '2', '3', '4'].includes(k) && S.state === 'shop') buyUpgrade(UPGRADES[+k - 1].id);
});
window.addEventListener('keyup', ev => { if (ev.key === ' ') release(); });

// ---------- drawing helpers ----------
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(str, x, y, size = 18, col = '#fff', align = 'left', weight = '600', font = 'system-ui, sans-serif') {
  ctx.font = `${weight} ${size}px ${font}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(6,10,24,0.55)'; ctx.fillText(str, x + 1.5, y + 1.5);
  ctx.fillStyle = col; ctx.fillText(str, x, y);
}
function panel(x, y, w, h, alpha = 0.88) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
  roundRect(x, y, w, h, 18); ctx.fillStyle = `rgba(16,24,46,${alpha})`; ctx.fill();
  ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,207,90,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}
function button(x, y, w, h, label, action, accent = false) {
  S.buttons.push({ x, y, w, h, action });
  roundRect(x, y, w, h, 10);
  ctx.fillStyle = accent ? '#e8a33d' : 'rgba(38,54,88,0.92)'; ctx.fill();
  ctx.strokeStyle = accent ? '#ffdf9e' : 'rgba(160,190,230,0.6)'; ctx.lineWidth = 1.6; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, 16, accent ? '#2a1a05' : '#eaf2ff', 'center', '700');
}

// Procedural fish: tapered body, wagging tail, fins, eye, species pattern.
function drawFish(sp, x, y, len, dir, phase, alpha = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1); ctx.globalAlpha = alpha;
  const hgt = len * (sp.id === 'eel' ? 0.18 : sp.id === 'pike' ? 0.24 : 0.34);
  const wag = Math.sin(phase) * len * 0.09;
  if (sp.pattern === 'boot' || sp.pattern === 'kettle') { drawJunk(sp, len, wag); ctx.restore(); return; }
  if (sp.glow) { ctx.shadowColor = sp.glow; ctx.shadowBlur = 26; }
  // tail
  ctx.fillStyle = sp.fin; ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.quadraticCurveTo(-len * 0.62, -hgt * 0.75 + wag, -len * 0.68, -hgt * 0.95 + wag);
  ctx.quadraticCurveTo(-len * 0.56, wag * 0.4, -len * 0.68, hgt * 0.95 + wag);
  ctx.quadraticCurveTo(-len * 0.62, hgt * 0.75 + wag, -len * 0.42, 0); ctx.fill();
  // body
  const grad = ctx.createLinearGradient(0, -hgt, 0, hgt);
  grad.addColorStop(0, sp.body); grad.addColorStop(0.62, sp.body); grad.addColorStop(1, sp.belly);
  ctx.fillStyle = grad; ctx.beginPath();
  ctx.moveTo(len * 0.5, 0);
  ctx.quadraticCurveTo(len * 0.28, -hgt, -len * 0.18, -hgt * 0.82);
  ctx.quadraticCurveTo(-len * 0.46, -hgt * 0.4, -len * 0.46, 0);
  ctx.quadraticCurveTo(-len * 0.46, hgt * 0.4, -len * 0.18, hgt * 0.82);
  ctx.quadraticCurveTo(len * 0.28, hgt, len * 0.5, 0); ctx.fill();
  ctx.shadowBlur = 0;
  // pattern, clipped to the body
  ctx.save(); ctx.clip();
  if (sp.pattern === 'bars' || sp.pattern === 'stripe') {
    ctx.fillStyle = 'rgba(20,40,20,0.35)';
    for (let i = 0; i < 4; i++) { ctx.save(); ctx.translate(len * (0.22 - i * 0.17), 0); ctx.rotate(0.25); ctx.fillRect(-len * 0.035, -hgt, len * 0.07, hgt * 2); ctx.restore(); }
  } else if (sp.pattern === 'spots') {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 14; i++) { const px = len * (0.36 - (i % 5) * 0.18), py = Math.sin(i * 2.7) * hgt * 0.55; ctx.beginPath(); ctx.arc(px, py, len * 0.028, 0, 6.29); ctx.fill(); }
  } else if (sp.pattern === 'scales' || sp.pattern === 'plates') {
    ctx.strokeStyle = 'rgba(90,55,15,0.4)'; ctx.lineWidth = 1.6;
    for (let rI = 0; rI < 3; rI++) for (let cI = 0; cI < 6; cI++) { ctx.beginPath(); ctx.arc(len * (0.34 - cI * 0.14), -hgt * 0.45 + rI * hgt * 0.45, len * 0.075, 0.15, 2.9); ctx.stroke(); }
  } else if (sp.pattern === 'patches') {
    ctx.fillStyle = sp.fin;
    for (const [px, py, pr] of [[0.24, -0.3, 0.16], [-0.05, 0.25, 0.2], [-0.3, -0.35, 0.13]]) { ctx.beginPath(); ctx.ellipse(len * px, hgt * py, len * pr, hgt * pr * 1.5, 0.4, 0, 6.29); ctx.fill(); }
  } else if (sp.pattern === 'glowline' || sp.pattern === 'aurora' || sp.pattern === 'lantern') {
    const cols = sp.pattern === 'aurora' ? ['#5affc8', '#5ab0e8', '#e05ae8'] : [sp.glow || '#ffcf5a'];
    cols.forEach((c, i) => {
      ctx.strokeStyle = c; ctx.lineWidth = len * 0.045; ctx.globalAlpha = alpha * 0.85;
      ctx.beginPath(); ctx.moveTo(len * 0.46, hgt * (0.1 + i * 0.22));
      ctx.quadraticCurveTo(0, hgt * (-0.35 + i * 0.3), -len * 0.46, hgt * (0.05 + i * 0.2)); ctx.stroke();
    });
    ctx.globalAlpha = alpha;
  }
  ctx.restore();
  // dorsal + pectoral fins
  ctx.fillStyle = sp.fin; ctx.beginPath();
  ctx.moveTo(len * 0.08, -hgt * 0.82); ctx.quadraticCurveTo(-len * 0.12, -hgt * 1.5, -len * 0.3, -hgt * 0.72);
  ctx.quadraticCurveTo(-len * 0.1, -hgt * 0.62, len * 0.08, -hgt * 0.82); ctx.fill();
  ctx.save(); ctx.translate(len * 0.14, hgt * 0.42); ctx.rotate(0.7 + Math.sin(phase * 1.4) * 0.25);
  ctx.beginPath(); ctx.ellipse(0, len * 0.09, len * 0.055, len * 0.13, 0, 0, 6.29); ctx.fill(); ctx.restore();
  if (sp.id === 'catfish') { // whiskers
    ctx.strokeStyle = 'rgba(200,205,225,0.75)'; ctx.lineWidth = 1.6;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(len * 0.48, hgt * 0.18 * s); ctx.quadraticCurveTo(len * 0.66, hgt * 0.42 * s, len * 0.72, hgt * 0.2 * s + wag * 0.3); ctx.stroke(); }
  }
  if (sp.pattern === 'lantern') { // the little lit lantern it carries
    ctx.strokeStyle = '#7a4a12'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(len * 0.3, -hgt * 0.7); ctx.quadraticCurveTo(len * 0.52, -hgt * 1.7, len * 0.66, -hgt * 1.25); ctx.stroke();
    ctx.shadowColor = '#ffcf5a'; ctx.shadowBlur = 30; ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.ellipse(len * 0.66, -hgt * 0.95, len * 0.065, len * 0.095, 0, 0, 6.29); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = '#a86a1c'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  // gill + eye + mouth
  ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(len * 0.3, 0, hgt * 0.72, -1.1, 1.1); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(len * 0.36, -hgt * 0.28, len * 0.045, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#10131f'; ctx.beginPath(); ctx.arc(len * 0.375, -hgt * 0.28, len * 0.026, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.arc(len * 0.47, hgt * 0.12, len * 0.045, 2.6, 5.6); ctx.stroke();
  ctx.restore();
}
function drawJunk(sp, len, wag) {
  ctx.rotate(wag * 0.01);
  if (sp.pattern === 'boot') {
    ctx.fillStyle = sp.body; ctx.beginPath();
    ctx.moveTo(-len * 0.18, -len * 0.42); ctx.lineTo(len * 0.14, -len * 0.42); ctx.lineTo(len * 0.14, len * 0.12);
    ctx.quadraticCurveTo(len * 0.52, len * 0.16, len * 0.52, len * 0.34); ctx.lineTo(-len * 0.18, len * 0.34); ctx.closePath(); ctx.fill();
    ctx.fillStyle = sp.fin; ctx.fillRect(-len * 0.22, len * 0.34, len * 0.78, len * 0.1);
    ctx.strokeStyle = 'rgba(255,235,200,0.7)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-len * 0.08, -len * (0.3 - i * 0.16)); ctx.lineTo(len * 0.06, -len * (0.3 - i * 0.16)); ctx.stroke(); }
  } else {
    ctx.fillStyle = sp.body; ctx.beginPath(); ctx.ellipse(0, len * 0.05, len * 0.34, len * 0.3, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.moveTo(len * 0.3, -len * 0.05); ctx.lineTo(len * 0.58, -len * 0.3); ctx.lineTo(len * 0.36, len * 0.14); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = sp.fin; ctx.lineWidth = len * 0.06;
    ctx.beginPath(); ctx.arc(-len * 0.05, -len * 0.28, len * 0.26, 3.4, 6.0); ctx.stroke();
    ctx.fillStyle = sp.fin; ctx.fillRect(-len * 0.12, -len * 0.34, len * 0.24, len * 0.09);
  }
}

// ---------- scene ----------
function drawScene() {
  const nf = nightF(), t = S.t;
  // sky: ember dusk melting into deep night
  const sky = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  sky.addColorStop(0, css(mix([64, 62, 120], [8, 12, 38], nf)));
  sky.addColorStop(0.55, css(mix([196, 96, 110], [30, 36, 78], nf)));
  sky.addColorStop(1, css(mix([252, 166, 88], [84, 62, 96], nf)));
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, WATER_Y);
  for (const s of STARS) {
    ctx.globalAlpha = (0.25 + nf * 0.75) * (0.55 + 0.45 * Math.sin(t * 1.7 + s.p));
    ctx.fillStyle = '#fff6dd'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // moon + halo
  const mx = 892, my = 82;
  const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 110);
  halo.addColorStop(0, `rgba(255,240,200,${0.35 + nf * 0.3})`); halo.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = halo; ctx.fillRect(mx - 115, my - 115, 230, 230);
  ctx.fillStyle = '#fdf3d0'; ctx.beginPath(); ctx.arc(mx, my, 30, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(220,200,160,0.5)';
  for (const [dx, dy, r] of [[-9, -6, 6], [10, 8, 4.5], [4, -14, 3.6]]) { ctx.beginPath(); ctx.arc(mx + dx, my + dy, r, 0, 6.29); ctx.fill(); }
  // clouds drifting
  ctx.fillStyle = `rgba(40,36,74,${0.35 + nf * 0.2})`;
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 317 + t * (4 + i)) % (W + 320)) - 160, cy = 44 + i * 34;
    for (const [dx, dy, r] of [[0, 0, 42], [44, 6, 32], [-46, 8, 30], [8, -14, 30]]) { ctx.beginPath(); ctx.ellipse(cx + dx, cy + dy, r * 1.7, r * 0.42, 0, 0, 6.29); ctx.fill(); }
  }
  // far mountains, then pine shore
  ctx.fillStyle = css(mix([92, 70, 110], [22, 28, 58], nf)); ctx.beginPath(); ctx.moveTo(0, WATER_Y);
  for (const [x, y] of [[0, 238], [150, 168], [300, 226], [470, 138], [640, 214], [820, 156], [990, 222], [1140, 172], [1280, 232], [1280, WATER_Y]]) ctx.lineTo(x, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = css(mix([46, 52, 78], [12, 18, 40], nf)); ctx.beginPath(); ctx.moveTo(0, WATER_Y);
  for (const [x, y] of [[0, 272], [220, 232], [430, 266], [700, 238], [940, 270], [1150, 244], [1280, 272], [1280, WATER_Y]]) ctx.lineTo(x, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = css(mix([26, 40, 52], [8, 14, 30], nf));
  for (const p of PINES) {
    const base = WATER_Y - 2, h = p.h;
    ctx.beginPath(); ctx.moveTo(p.x, base - h); ctx.lineTo(p.x - h * 0.24, base); ctx.lineTo(p.x + h * 0.24, base); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(p.x, base - h * 1.18); ctx.lineTo(p.x - h * 0.17, base - h * 0.42); ctx.lineTo(p.x + h * 0.17, base - h * 0.42); ctx.closePath(); ctx.fill();
  }
  // far-shore lanterns
  for (let i = 0; i < 9; i++) {
    const lx = 470 + i * 92 + Math.sin(i * 7.3) * 18, ly = WATER_Y - 16 - (i % 3) * 7;
    ctx.shadowColor = '#ffb84d'; ctx.shadowBlur = 16; ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.ellipse(lx, ly, 4.5, 6.5, 0, 0, 6.29); ctx.fill(); ctx.shadowBlur = 0;
  }
  drawUnderwater(nf, t);
  drawSurface(nf, t);
}
function drawUnderwater(nf, t) {
  const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
  g.addColorStop(0, css(mix([38, 110, 128], [16, 58, 88], nf)));
  g.addColorStop(0.5, css(mix([20, 74, 102], [10, 40, 70], nf)));
  g.addColorStop(1, css(mix([10, 40, 66], [5, 22, 46], nf)));
  ctx.fillStyle = g; ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // god rays slanting from the last light
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const rx = 240 + i * 185 + Math.sin(t * 0.3 + i * 1.7) * 22;
    const rg = ctx.createLinearGradient(rx, WATER_Y, rx - 130, H);
    rg.addColorStop(0, `rgba(255,205,130,${0.13 - nf * 0.07})`); rg.addColorStop(1, 'rgba(255,205,130,0)');
    ctx.fillStyle = rg; ctx.beginPath();
    ctx.moveTo(rx, WATER_Y); ctx.lineTo(rx + 62, WATER_Y); ctx.lineTo(rx - 70, H); ctx.lineTo(rx - 150, H); ctx.closePath(); ctx.fill();
  }
  // lantern light cone from the boat
  const cone = ctx.createRadialGradient(150, WATER_Y, 10, 150, WATER_Y, 340 + S.upgrades.lantern * 70);
  cone.addColorStop(0, 'rgba(255,190,90,0.20)'); cone.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = cone; ctx.fillRect(0, WATER_Y, 640, H - WATER_Y);
  ctx.restore();
  // plankton motes + rising bubbles
  for (const p of PLANKTON) {
    ctx.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(t * 0.8 + p.p));
    ctx.fillStyle = '#cfeee8'; ctx.beginPath();
    ctx.arc(p.x + Math.sin(t * 0.4 + p.p) * 8, p.y + Math.cos(t * 0.3 + p.p) * 6, p.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(210,240,255,0.5)'; ctx.lineWidth = 1.2;
  for (let i = 0; i < 26; i++) {
    const bx = (i * 173) % W + Math.sin(t * 1.3 + i * 2.1) * 7;
    const by = H - ((t * (16 + (i % 5) * 6) + i * 89) % (H - WATER_Y - 30));
    ctx.beginPath(); ctx.arc(bx, by, 1.8 + (i % 4), 0, 6.29); ctx.stroke();
  }
  // sandy floor, rocks, coral fans
  ctx.fillStyle = css(mix([74, 70, 58], [34, 38, 44], nf)); ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, H - 26 - Math.sin(x * 0.011 + 2) * 12);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  for (const r of ROCKS) {
    ctx.fillStyle = 'rgba(52,64,78,0.9)'; ctx.beginPath();
    ctx.ellipse(r.x, H - 18, r.w / 2, r.h / 2, 0, Math.PI, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(120,150,165,0.35)'; ctx.beginPath();
    ctx.ellipse(r.x - r.w * 0.12, H - 18 - r.h * 0.28, r.w * 0.28, r.h * 0.2, -0.3, Math.PI, 6.29); ctx.fill();
  }
  for (let i = 0; i < 8; i++) {
    const cx = 120 + i * 158, cy = H - 34 - (i % 3) * 8, col = ['#e0788a', '#e89a5a', '#9a7fe0'][i % 3];
    ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let b = -2; b <= 2; b++) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx + b * 9, cy - 26, cx + b * 15 + Math.sin(t + i) * 3, cy - 44 - Math.abs(b) * -6); ctx.stroke(); }
  }
  // kelp forest (back layer, then foreground silhouettes)
  for (const layer of [false, true]) for (const k of KELP) {
    if (k.fg !== layer) continue;
    ctx.strokeStyle = layer ? 'rgba(8,44,40,0.92)' : 'rgba(24,92,74,0.65)';
    ctx.lineWidth = layer ? 9 : 6; ctx.lineCap = 'round'; ctx.beginPath();
    ctx.moveTo(k.x, H - 14);
    ctx.bezierCurveTo(k.x + Math.sin(t * 0.9 + k.p) * 16, H - k.h * 0.4, k.x - Math.sin(t * 0.7 + k.p) * 20, H - k.h * 0.75, k.x + Math.sin(t * 1.1 + k.p) * 26, H - k.h);
    ctx.stroke();
    ctx.fillStyle = layer ? 'rgba(10,58,50,0.9)' : 'rgba(34,116,92,0.6)';
    for (let j = 1; j <= 3; j++) { const ly = H - k.h * j / 3.4; ctx.beginPath(); ctx.ellipse(k.x + Math.sin(t + k.p + j) * 14, ly, 15, 5.5, (j % 2 ? 0.7 : -0.7), 0, 6.29); ctx.fill(); }
  }
  // ambient fish + candidate + hooked fish
  for (const f of S.fish) drawFish(f.sp, f.x, f.y, f.sp.len * f.scale, f.dir, f.phase, 0.92);
  if (S.candidate && S.bait) drawFish(S.candidate.sp, S.candidate.x, S.candidate.y, S.candidate.sp.len * 1.05, S.candidate.dir, S.candidate.phase);
  if (S.hooked) {
    const h = S.hooked;
    drawFish(h.sp, h.x, h.y, h.sp.len * 1.35, -1, h.phase);
  }
}
function drawSurface(nf, t) {
  const g = ctx.createLinearGradient(0, WATER_Y - 4, 0, WATER_Y + 58);
  g.addColorStop(0, `rgba(255,${Math.round(lerp(190, 130, nf))},110,0.5)`);
  g.addColorStop(1, 'rgba(255,170,100,0)');
  ctx.fillStyle = g; ctx.fillRect(0, WATER_Y - 4, W, 62);
  ctx.strokeStyle = 'rgba(255,230,190,0.85)'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 16) { const y = WATER_Y + Math.sin(x * 0.03 + t * 2.1) * 2.2; x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
  ctx.stroke();
  for (const s of SPARKS) {
    ctx.globalAlpha = 0.14 + 0.5 * Math.abs(Math.sin(t * 1.9 + s.p));
    ctx.strokeStyle = s.x > 760 ? '#ffe9bb' : '#ffd9a0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + s.w, s.y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // moon + lantern reflection columns
  for (const [rx, col] of [[892, '255,240,200'], [150, '255,190,90']]) {
    for (let i = 0; i < 15; i++) {
      const y = WATER_Y + 8 + i * 11, w = 16 + i * 5 + Math.sin(t * 2.4 + i * 1.9) * 12;
      ctx.fillStyle = `rgba(${col},${0.30 - i * 0.017})`;
      ctx.fillRect(rx - w / 2 + Math.sin(t * 1.8 + i * 2.3) * 9, y, w, 3.4);
    }
  }
  for (const r of S.ripples) {
    ctx.globalAlpha = Math.max(0, 0.55 - r.t * 0.34);
    ctx.strokeStyle = '#dff2ff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.22, 0, 0, 6.29); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * 0.62, r.r * 0.14, 0, 0, 6.29); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const p of S.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.col + '0.9)'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (S.weather === 'Drizzle') {
    ctx.strokeStyle = 'rgba(190,220,255,0.45)'; ctx.lineWidth = 1.4; ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const rx = (i * 149 + t * 260) % W, ry = (i * 97 + t * 520) % WATER_Y;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 13);
    }
    ctx.stroke();
  } else if (S.weather === 'Fog') {
    for (let i = 0; i < 4; i++) {
      const fy = 190 + i * 42 + Math.sin(t * 0.25 + i * 2) * 8;
      const fg = ctx.createLinearGradient(0, fy - 30, 0, fy + 30);
      fg.addColorStop(0, 'rgba(225,232,245,0)'); fg.addColorStop(0.5, 'rgba(225,232,245,0.30)'); fg.addColorStop(1, 'rgba(225,232,245,0)');
      ctx.fillStyle = fg; ctx.fillRect(0, fy - 30, W, 60);
    }
  }
}

function drawBoatAndLine() {
  const t = S.t, bobY = Math.sin(t * 1.4) * 3, bend = S.hooked ? clamp(S.hooked.tension / 100, 0, 1) : S.state === 'charging' ? S.power / 260 : 0.06;
  const tip = rodTip(bend);
  // line first (behind fisher hand, over water)
  ctx.strokeStyle = 'rgba(240,248,255,0.9)'; ctx.lineWidth = 1.8;
  let lineEnd = null;
  if (S.state === 'casting' && S.cast) {
    const c = S.cast, k = c.t / c.dur;
    const bx = lerp(c.x0, c.x1, k), by = lerp(c.y0, c.y1, k) - Math.sin(k * Math.PI) * 150;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.quadraticCurveTo((tip.x + bx) / 2, Math.min(tip.y, by) - 26, bx, by); ctx.stroke();
    ctx.fillStyle = '#ffcf5a'; ctx.beginPath(); ctx.arc(bx, by, 5, 0, 6.29); ctx.fill();
  } else if ((S.state === 'waiting' || S.state === 'bite') && S.bait) {
    const dip = S.state === 'bite' ? 9 + Math.sin(t * 26) * 3 : S.bait.bob;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + S.bait.x) / 2, WATER_Y - 64, S.bait.x, WATER_Y + dip); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(S.bait.x, WATER_Y + dip); ctx.lineTo(S.bait.x, S.bait.y); ctx.stroke();
    // bobber: red/white, dips hard on a bite
    ctx.save(); ctx.translate(S.bait.x, WATER_Y + dip);
    ctx.fillStyle = '#f4f6f8'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#e04040'; ctx.beginPath(); ctx.arc(0, 0, 9, Math.PI, 6.29); ctx.fill();
    ctx.fillRect(-1.6, -17, 3.2, 9); ctx.restore();
    // glowing bait + hook
    ctx.shadowColor = '#8affd8'; ctx.shadowBlur = 12 + S.upgrades.bait * 6;
    ctx.fillStyle = '#baffe2'; ctx.beginPath(); ctx.arc(S.bait.x, S.bait.y, 5.5, 0, 6.29); ctx.fill(); ctx.shadowBlur = 0;
    if (S.state === 'bite') {
      const bounce = Math.abs(Math.sin(t * 9)) * 10;
      ctx.fillStyle = '#ffcf5a'; ctx.strokeStyle = '#7a4a05'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(S.bait.x, WATER_Y - 58 - bounce, 21, 0, 6.29); ctx.fill(); ctx.stroke();
      text('!', S.bait.x, WATER_Y - 56 - bounce, 30, '#5a3405', 'center', '900');
      text('STRIKE!', S.bait.x, WATER_Y - 96 - bounce, 21, '#ffe9a8', 'center', '900');
    }
  } else if (S.state === 'reeling' && S.hooked) {
    lineEnd = { x: S.hooked.x - S.hooked.sp.len * 0.62, y: S.hooked.y - 4 };
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + lineEnd.x) / 2, (tip.y + lineEnd.y) / 2 - 30 + bend * 46, lineEnd.x, lineEnd.y); ctx.stroke();
  } else if (S.state !== 'title') {
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.quadraticCurveTo(tip.x + 26, tip.y + 66, tip.x + 12, tip.y + 118); ctx.stroke();
    ctx.fillStyle = '#ffcf5a'; ctx.beginPath(); ctx.arc(tip.x + 12, tip.y + 122, 4.5, 0, 6.29); ctx.fill();
  }
  // hull with planks
  ctx.save(); ctx.translate(0, bobY);
  const hull = ctx.createLinearGradient(0, WATER_Y - 46, 0, WATER_Y + 34);
  hull.addColorStop(0, '#8a5a33'); hull.addColorStop(1, '#5a3a20');
  ctx.fillStyle = hull; ctx.beginPath();
  ctx.moveTo(62, WATER_Y - 42); ctx.lineTo(356, WATER_Y - 42);
  ctx.quadraticCurveTo(338, WATER_Y + 22, 268, WATER_Y + 30);
  ctx.lineTo(128, WATER_Y + 30); ctx.quadraticCurveTo(78, WATER_Y + 16, 62, WATER_Y - 42); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(40,22,10,0.55)'; ctx.lineWidth = 2;
  for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(70 + i * 5, WATER_Y - 42 + i * 17); ctx.lineTo(348 - i * 8, WATER_Y - 42 + i * 17); ctx.stroke(); }
  ctx.fillStyle = '#a87343'; ctx.fillRect(56, WATER_Y - 52, 308, 13);
  ctx.fillStyle = '#6e4525'; ctx.fillRect(56, WATER_Y - 41, 308, 4);
  // crates + bucket of the day's catch
  ctx.fillStyle = '#7a522c'; ctx.fillRect(84, WATER_Y - 84, 46, 34);
  ctx.strokeStyle = 'rgba(40,22,10,0.6)'; ctx.strokeRect(84, WATER_Y - 84, 46, 34);
  ctx.beginPath(); ctx.moveTo(84, WATER_Y - 84); ctx.lineTo(130, WATER_Y - 50); ctx.moveTo(130, WATER_Y - 84); ctx.lineTo(84, WATER_Y - 50); ctx.stroke();
  ctx.fillStyle = '#4a6a7a'; ctx.beginPath();
  ctx.moveTo(292, WATER_Y - 82); ctx.lineTo(330, WATER_Y - 82); ctx.lineTo(324, WATER_Y - 50); ctx.lineTo(298, WATER_Y - 50); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#bfe6f2'; ctx.beginPath(); ctx.ellipse(311, WATER_Y - 82, 19, 5, 0, 0, 6.29); ctx.fill();
  if (S.catches > 0) drawFish(SPECIES[1], 311, WATER_Y - 88, 40, 1, t * 3);
  // lantern post
  ctx.strokeStyle = '#4a3018'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(150, WATER_Y - 50); ctx.lineTo(150, WATER_Y - 158); ctx.quadraticCurveTo(150, WATER_Y - 176, 176, WATER_Y - 172); ctx.stroke();
  const flick = 0.9 + Math.sin(t * 11) * 0.06 + Math.sin(t * 23) * 0.04;
  const glow = ctx.createRadialGradient(178, WATER_Y - 146, 4, 178, WATER_Y - 146, 105 + S.upgrades.lantern * 22);
  glow.addColorStop(0, `rgba(255,205,110,${0.55 * flick})`); glow.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = glow; ctx.fillRect(40, WATER_Y - 290, 300, 300);
  ctx.shadowColor = '#ffb84d'; ctx.shadowBlur = 22; ctx.fillStyle = '#ffe2a0';
  ctx.beginPath(); ctx.ellipse(178, WATER_Y - 146, 13, 18, 0, 0, 6.29); ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = '#7a4a12'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(178, WATER_Y - 146, 13, 18, 0, 0, 6.29); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(165, WATER_Y - 152); ctx.lineTo(191, WATER_Y - 152); ctx.moveTo(165, WATER_Y - 140); ctx.lineTo(191, WATER_Y - 140); ctx.stroke();
  // fisher: coat, hat, arms to the rod
  const fx = 222, fy = WATER_Y - 50;
  ctx.fillStyle = '#31456e'; ctx.beginPath(); // coat
  ctx.moveTo(fx - 24, fy); ctx.quadraticCurveTo(fx - 27, fy - 62, fx - 8, fy - 82);
  ctx.lineTo(fx + 18, fy - 80); ctx.quadraticCurveTo(fx + 30, fy - 40, fx + 26, fy); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8b88a'; ctx.beginPath(); ctx.arc(fx + 4, fy - 98, 16, 0, 6.29); ctx.fill(); // head
  ctx.fillStyle = '#5a4632'; ctx.beginPath(); ctx.ellipse(fx + 4, fy - 108, 27, 7, -0.08, 0, 6.29); ctx.fill(); // hat brim
  ctx.beginPath(); ctx.ellipse(fx + 2, fy - 116, 16, 11, -0.08, Math.PI, 6.29); ctx.fill();
  ctx.fillStyle = '#c96f2e'; ctx.fillRect(fx - 14, fy - 112, 32, 5); // hat band
  ctx.fillStyle = '#e07840'; ctx.beginPath(); ctx.ellipse(fx + 2, fy - 82, 17, 7, 0.15, 0, 6.29); ctx.fill(); // scarf
  ctx.fillRect(fx - 12, fy - 82, 9, 26);
  ctx.fillStyle = '#2a1c10'; ctx.beginPath(); ctx.arc(fx + 13, fy - 99, 2.4, 0, 6.29); ctx.fill(); // eye
  ctx.strokeStyle = '#31456e'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(fx + 14, fy - 68); ctx.quadraticCurveTo(fx + 34, fy - 52, ROD_BASE.x - 6, ROD_BASE.y - bobY + 4); ctx.stroke();
  ctx.strokeStyle = '#e8b88a'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(ROD_BASE.x - 12, ROD_BASE.y - bobY + 6); ctx.lineTo(ROD_BASE.x + 2, ROD_BASE.y - bobY); ctx.stroke();
  ctx.restore();
  // rod, bent by tension
  ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath();
  ctx.moveTo(ROD_BASE.x - 34, ROD_BASE.y + 22 + bobY);
  ctx.quadraticCurveTo(ROD_BASE.x + 66, ROD_BASE.y - 62 + bend * 30 + bobY, tip.x, tip.y + bobY); ctx.stroke();
  ctx.strokeStyle = '#a87343'; ctx.lineWidth = 2.4; ctx.beginPath();
  ctx.moveTo(ROD_BASE.x + 40, ROD_BASE.y - 44 + bend * 16 + bobY);
  ctx.quadraticCurveTo(ROD_BASE.x + 92, ROD_BASE.y - 72 + bend * 28 + bobY, tip.x, tip.y + bobY); ctx.stroke();
  ctx.fillStyle = '#c8ccd4'; ctx.beginPath(); ctx.arc(ROD_BASE.x + 4, ROD_BASE.y + 14 + bobY, 9, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#5a6270'; ctx.beginPath(); ctx.arc(ROD_BASE.x + 4, ROD_BASE.y + 14 + bobY, 4, 0, 6.29); ctx.fill();
}

function drawHUD() {
  if (S.state === 'title') return;
  panel(16, 12, 300, 74, 0.78);
  ctx.fillStyle = '#ffcf5a'; ctx.beginPath(); ctx.arc(44, 49, 13, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#a86a1c'; ctx.lineWidth = 2.4; ctx.stroke();
  text('c', 44, 50, 16, '#7a4a05', 'center', '900');
  text(`${S.coins}`, 66, 40, 26, '#ffe9a8', 'left', '800');
  text(`coins  ·  ${S.catches} caught`, 66, 66, 15, '#c8d8ee');
  panel(430, 12, 420, 74, 0.78);
  const wIcon = S.weather === 'Clear' ? '☾' : S.weather === 'Drizzle' ? '☂' : '≈';
  text(`${clockStr()}   ${wIcon} ${S.weather}`, 640, 32, 22, '#eaf2ff', 'center', '800');
  text(`day's catch ${S.dayValue} / ${S.target} coins`, 640, 54, 14.5, '#ffe9a8', 'center', '700');
  roundRect(462, 66, 356, 10, 5); ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
  const frac = clamp(S.dayValue / S.target, 0, 1);
  if (frac > 0) { roundRect(462, 66, 356 * frac, 10, 5); ctx.fillStyle = frac >= 1 ? '#7fd08a' : '#ffcf5a'; ctx.fill(); }
  button(964, 20, 96, 44, 'Shop [B]', () => { if (['idle', 'catch'].includes(S.state)) S.state = 'shop'; });
  button(1072, 20, 96, 44, 'Log [L]', () => { if (['idle', 'catch'].includes(S.state)) S.state = 'log'; });
  button(1180, 20, 84, 44, sound.muted ? 'Muted' : 'Sound', () => toast(sound.toggleMute() ? 'Sound off' : 'Sound on'));
  if (S.toastT > 0 && S.toast) {
    ctx.font = '700 19px system-ui, sans-serif';
    const w = ctx.measureText(S.toast).width + 44;
    panel(640 - w / 2, 92, w, 42, 0.78);
    text(S.toast, 640, 114, 19, '#ffe9a8', 'center', '700');
  }
  const hints = {
    idle: 'Hold SPACE / mouse — charge cast      B shop · L log · P pause · M mute · R restart',
    charging: 'Release to cast — farther reaches deeper water',
    casting: '...', waiting: 'Wait for the bite...  (press to reel in early)',
    bite: 'STRIKE NOW — press SPACE / click!',
    reeling: 'HOLD to reel in · RELEASE to ease tension · stay in the green',
    catch: 'SPACE / click to keep fishing', shop: 'Click a card or press 1-4 to buy · Esc to close',
    log: 'Esc to close', dayend: 'SPACE for a new evening',
  };
  if (hints[S.state]) {
    ctx.font = '600 16px system-ui, sans-serif';
    const w = ctx.measureText(hints[S.state]).width + 40;
    panel(640 - w / 2, H - 46, w, 34, 0.66);
    text(hints[S.state], 640, H - 28, 16, '#dbe8fa', 'center', '600');
  }
  if (S.state === 'charging') {
    panel(520, 560, 240, 86, 0.8);
    text('CAST POWER', 640, 584, 15, '#c8d8ee', 'center', '800');
    roundRect(544, 600, 192, 20, 10); ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fill();
    const pg = ctx.createLinearGradient(544, 0, 736, 0);
    pg.addColorStop(0, '#7fd08a'); pg.addColorStop(0.7, '#ffcf5a'); pg.addColorStop(1, '#e05a4d');
    roundRect(544, 600, 192 * S.power / 100, 20, 10); ctx.fillStyle = pg; ctx.fill();
  }
  if (S.state === 'reeling' && S.hooked) {
    const h = S.hooked, greenLo = 34 - S.upgrades.reel * 4, greenHi = 76 + S.upgrades.reel * 4;
    panel(390, 556, 500, 104, 0.82);
    text(`LINE TENSION — ${h.sp.name}`, 640, 576, 16, RARITY_COLOR[h.sp.rarity], 'center', '800');
    const bx = 430, bw = 420;
    roundRect(bx, 596, bw, 22, 11); ctx.fillStyle = '#3a4a6a'; ctx.fill();
    ctx.fillStyle = '#e05a4d'; ctx.fillRect(bx + bw * 0.88, 596, bw * 0.12, 22);
    ctx.fillStyle = '#7fd08a'; ctx.fillRect(bx + bw * greenLo / 100, 596, bw * (greenHi - greenLo) / 100, 22);
    ctx.fillStyle = '#e8c85a'; ctx.fillRect(bx, 596, bw * greenLo / 100, 22);
    const nx = bx + bw * h.tension / 100;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(nx, 594); ctx.lineTo(nx - 8, 584); ctx.lineTo(nx + 8, 584); ctx.closePath(); ctx.fill();
    ctx.fillRect(nx - 2.5, 594, 5, 26);
    if (h.danger > 0.15) text('LINE STRAINING!', 640, 634, 16, '#ff8a7a', 'center', '900');
    else if (h.slack > 0.4) text('TOO SLACK — it is slipping off!', 640, 634, 16, '#ffe9a8', 'center', '900');
    else text(`reeling in... ${Math.round(h.progress * 100)}%`, 640, 634, 15, '#c8d8ee', 'center', '600');
    roundRect(bx, 644, bw, 8, 4); ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
    roundRect(bx, 644, bw * h.progress, 8, 4); ctx.fillStyle = '#5ab0e8'; ctx.fill();
  }
}

// ---------- panels ----------
function drawTitle() {
  ctx.fillStyle = 'rgba(8,12,30,0.34)'; ctx.fillRect(0, 0, W, H);
  panel(300, 66, 680, 520, 0.9);
  text('LANTERNTIDE', 640, 138, 64, '#ffe9a8', 'center', '800', 'Georgia, serif');
  text('—  One Quiet Cast  —', 640, 188, 24, '#a8c8e8', 'center', '600', 'Georgia, serif');
  text('Fish the lantern-lit lake from dusk to midnight.', 640, 228, 19, '#eaf2ff', 'center');
  text('Land 500 coins of catch before the clock strikes twelve.', 640, 256, 19, '#eaf2ff', 'center');
  const steps = [
    ['1', 'CHARGE & CAST', 'Hold SPACE / mouse,\nrelease to throw'],
    ['2', 'STRIKE THE BITE', 'Press the instant\nthe bobber dips'],
    ['3', 'MIND THE TENSION', 'Hold to reel, release\nto ease — stay green'],
  ];
  steps.forEach(([n, title, body], i) => {
    const x = 392 + i * 196, y = 318;
    roundRect(x - 84, y - 44, 168, 178, 14); ctx.fillStyle = 'rgba(38,54,88,0.85)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,207,90,0.4)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#ffcf5a'; ctx.beginPath(); ctx.arc(x, y - 18, 17, 0, 6.29); ctx.fill();
    text(n, x, y - 17, 19, '#2a1a05', 'center', '900');
    if (i === 0) { // rod arc + flying bobber
      ctx.strokeStyle = '#d8a860'; ctx.lineWidth = 4; ctx.beginPath();
      ctx.moveTo(x - 44, y + 42); ctx.quadraticCurveTo(x - 6, y + 2, x + 34, y + 16); ctx.stroke();
      ctx.setLineDash([3, 5]); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + 34, y + 16); ctx.quadraticCurveTo(x + 58, y - 6, x + 66, y + 30); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#e04040'; ctx.beginPath(); ctx.arc(x + 66, y + 34, 6, 0, 6.29); ctx.fill();
    } else if (i === 1) {
      ctx.fillStyle = '#f4f6f8'; ctx.beginPath(); ctx.arc(x, y + 36, 11, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#e04040'; ctx.beginPath(); ctx.arc(x, y + 36, 11, Math.PI, 6.29); ctx.fill();
      ctx.fillStyle = '#ffcf5a'; ctx.beginPath(); ctx.arc(x + 30, y + 6, 14, 0, 6.29); ctx.fill();
      text('!', x + 30, y + 7, 20, '#5a3405', 'center', '900');
      ctx.strokeStyle = 'rgba(190,225,255,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, y + 44, 30, 7, 0, 0, 6.29); ctx.stroke();
    } else {
      roundRect(x - 56, y + 22, 112, 15, 7); ctx.fillStyle = '#e8c85a'; ctx.fill();
      ctx.fillStyle = '#7fd08a'; ctx.fillRect(x - 20, y + 22, 56, 15);
      ctx.fillStyle = '#e05a4d'; ctx.fillRect(x + 44, y + 22, 12, 15);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x + 8, y + 44); ctx.lineTo(x, y + 56); ctx.lineTo(x + 16, y + 56); ctx.closePath(); ctx.fill();
    }
    text(title, x, y + 74, 15.5, '#ffe9a8', 'center', '800');
    body.split('\n').forEach((line, j) => text(line, x, y + 96 + j * 19, 14.5, '#c8d8ee', 'center', '500'));
  });
  button(520, 470, 240, 54, '▶  Start fishing', () => startGame(), true);
  text('B shop · L catch log · P pause · M mute · R restart', 640, 552, 15, '#8fa8c8', 'center', '500');
}
function discovered() { return SPECIES.filter(sp => S.log[sp.id]).length; }
function drawLogPanel(x, y, w, h, compact = false) {
  panel(x, y, w, h, 0.92);
  text('Catch Log', x + 24, y + 32, 24, '#ffe9a8', 'left', '800', 'Georgia, serif');
  text(`${discovered()} / ${SPECIES.length} species · ${S.catches} caught · ${S.dayValue} coins today`, x + 24, y + 60, 15, '#a8c8e8');
  const rows = compact ? SPECIES.filter(sp => S.log[sp.id]).slice(0, 7) : SPECIES;
  rows.forEach((sp, i) => {
    const ry = y + 92 + i * (compact ? 44 : 36);
    if (ry > y + h - 24) return;
    const got = S.log[sp.id];
    if (i % 2 === 0) { roundRect(x + 14, ry - 19, w - 28, 38, 8); ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill(); }
    drawFish(sp, x + 64, ry, 54, 1, S.t * 5 + i, got ? 1 : 0.16);
    text(got ? sp.name : '???', x + 112, ry - 8, 16, got ? '#eaf2ff' : '#5a6a84', 'left', '700');
    text(got ? `${sp.rarity} · ×${got.count} · best ${got.best.toFixed(2)} kg` : sp.rarity, x + 112, ry + 12, 13.5, RARITY_COLOR[sp.rarity]);
  });
  if (compact && discovered() === 0) text('Nothing logged yet — cast a line!', x + 24, y + 110, 16, '#c8d8ee');
}
function drawCatch() {
  const c = S.lastCatch; if (!c) return;
  ctx.fillStyle = 'rgba(8,12,30,0.42)'; ctx.fillRect(0, 0, W, H);
  panel(150, 120, 560, 480, 0.94);
  text(c.sp.rarity === 'Junk' ? 'Well... you caught something' : c.sp.rarity === 'Legendary' ? '★ LEGENDARY CATCH ★' : 'You caught a...', 430, 168, 20, RARITY_COLOR[c.sp.rarity], 'center', '800');
  text(c.sp.name, 430, 212, 42, '#ffe9a8', 'center', '800', 'Georgia, serif');
  // spotlight pool behind the fish
  const pool = ctx.createRadialGradient(430, 320, 10, 430, 320, 210);
  pool.addColorStop(0, 'rgba(90,170,200,0.5)'); pool.addColorStop(1, 'rgba(90,170,200,0)');
  ctx.fillStyle = pool; ctx.beginPath(); ctx.ellipse(430, 320, 230, 105, 0, 0, 6.29); ctx.fill();
  drawFish(c.sp, 430, 332, Math.min(238, c.sp.len * 2.15), 1, S.t * 6);
  text(`"${c.sp.blurb}"`, 430, 430, 16.5, '#c8d8ee', 'center', '500', 'Georgia, serif');
  const stats = [[`${c.weight.toFixed(2)} kg`, 'weight'], [`${c.value} coins`, 'value'], [c.sp.rarity, 'rarity']];
  stats.forEach(([v, label], i) => {
    const x = 262 + i * 168;
    roundRect(x - 72, 462, 144, 64, 12); ctx.fillStyle = 'rgba(38,54,88,0.9)'; ctx.fill();
    text(v, x, 486, 21, i === 2 ? RARITY_COLOR[c.sp.rarity] : '#ffe9a8', 'center', '800');
    text(label, x, 510, 13.5, '#8fa8c8', 'center', '600');
  });
  text(`Day so far: ${S.dayValue} / ${S.target} coins · ${S.catches} caught`, 430, 558, 16, '#a8c8e8', 'center', '600');
  drawLogPanel(742, 120, 388, 480, true);
}
function drawUpgradeIcon(icon, x, y, lvl) {
  ctx.save(); ctx.translate(x, y);
  if (icon === 'rod') {
    ctx.strokeStyle = '#d8a860'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-30, 34); ctx.quadraticCurveTo(2, -26, 38, -30); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(38, -30); ctx.lineTo(38, 12); ctx.stroke();
    ctx.fillStyle = '#e04040'; ctx.beginPath(); ctx.arc(38, 16, 6, 0, 6.29); ctx.fill();
  } else if (icon === 'reel') {
    ctx.strokeStyle = '#c8ccd4'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = '#8a94a4'; ctx.lineWidth = 4;
    for (let a = 0; a < 3; a++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a * 2.1) * 24, Math.sin(a * 2.1) * 24); ctx.stroke(); }
    ctx.fillStyle = '#5ab0e8'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#8a94a4'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(18, 18); ctx.lineTo(36, 34); ctx.stroke();
    ctx.fillStyle = '#ffcf5a'; ctx.beginPath(); ctx.arc(38, 36, 7, 0, 6.29); ctx.fill();
  } else if (icon === 'bait') {
    ctx.shadowColor = '#8affd8'; ctx.shadowBlur = 18;
    ctx.fillStyle = '#baffe2'; ctx.beginPath(); ctx.ellipse(0, 4, 16, 24, 0.4, 0, 6.29); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = '#c8ccd4'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(8, 26, 13, 2.8, 6.0); ctx.stroke();
    ctx.fillStyle = '#10131f'; ctx.beginPath(); ctx.arc(-4, -8, 3.4, 0, 6.29); ctx.fill();
  } else {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 52);
    glow.addColorStop(0, 'rgba(255,205,110,0.65)'); glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow; ctx.fillRect(-54, -54, 108, 108);
    ctx.fillStyle = '#ffe2a0'; ctx.beginPath(); ctx.ellipse(0, 2, 17, 24, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#a86a1c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 2, 17, 24, 0, 0, 6.29); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-17, -6); ctx.lineTo(17, -6); ctx.moveTo(-17, 10); ctx.lineTo(17, 10); ctx.stroke();
  }
  ctx.restore();
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < lvl ? '#ffcf5a' : 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(x - 22 + i * 22, y + 58, 7, 0, 6.29); ctx.fill();
  }
}
function drawShop() {
  ctx.fillStyle = 'rgba(8,12,30,0.5)'; ctx.fillRect(0, 0, W, H);
  panel(120, 84, 1040, 552, 0.94);
  text('The Tackle Lantern — Shop', 640, 130, 34, '#ffe9a8', 'center', '800', 'Georgia, serif');
  text(`You have ${S.coins} coins · today's catch is worth ${S.dayValue} coins · ${S.catches} fish landed`, 640, 168, 18, '#a8c8e8', 'center', '600');
  UPGRADES.forEach((up, i) => {
    const x = 156 + i * 252, y = 196, w = 228, h = 356, lvl = S.upgrades[up.id];
    const cost = lvl < 3 ? up.costs[lvl] : null;
    const afford = cost !== null && S.coins >= cost;
    roundRect(x, y, w, h, 16); ctx.fillStyle = 'rgba(38,54,88,0.85)'; ctx.fill();
    ctx.strokeStyle = afford ? 'rgba(255,207,90,0.75)' : 'rgba(140,165,205,0.4)'; ctx.lineWidth = 2; ctx.stroke();
    drawUpgradeIcon(up.icon, x + w / 2, y + 84, lvl);
    text(up.name, x + w / 2, y + 172, 21, '#eaf2ff', 'center', '800');
    text(`level ${lvl} / 3`, x + w / 2, y + 198, 14.5, '#8fa8c8', 'center', '600');
    // wrap desc by hand at ~24 chars
    const words = up.desc.split(' '); let line = '', ly = y + 228;
    for (const word of words) {
      if ((line + ' ' + word).length > 25) { text(line, x + w / 2, ly, 15, '#c8d8ee', 'center', '500'); ly += 21; line = word; }
      else line = line ? line + ' ' + word : word;
    }
    if (line) text(line, x + w / 2, ly, 15, '#c8d8ee', 'center', '500');
    if (cost === null) text('MAX LEVEL', x + w / 2, y + h - 40, 18, '#7fd08a', 'center', '900');
    else button(x + 34, y + h - 66, w - 68, 46, `Buy · ${cost} coins [${i + 1}]`, () => buyUpgrade(up.id), afford);
  });
  button(540, 572, 200, 46, 'Back to fishing', () => { S.state = 'idle'; }, true);
}
function drawDayEnd() {
  ctx.fillStyle = 'rgba(8,12,30,0.55)'; ctx.fillRect(0, 0, W, H);
  panel(340, 110, 600, 500, 0.94);
  const won = S.dayValue >= S.target;
  text('Midnight on the Lake', 640, 168, 38, '#ffe9a8', 'center', '800', 'Georgia, serif');
  text(won ? 'The lanterns approve — target reached!' : 'The fish keep their secrets tonight.', 640, 210, 19, won ? '#7fd08a' : '#c8d8ee', 'center', '600');
  const rows = [
    ['Coins of catch landed', `${S.dayValue} / ${S.target}`],
    ['Fish caught', `${S.catches}`],
    ['Species discovered', `${discovered()} / ${SPECIES.length}`],
    ['Coins in pocket', `${S.coins}`],
  ];
  rows.forEach(([k, v], i) => {
    const y = 272 + i * 56;
    if (i % 2 === 0) { roundRect(396, y - 24, 488, 48, 10); ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill(); }
    text(k, 424, y, 19, '#c8d8ee'); text(v, 856, y, 21, '#ffe9a8', 'right', '800');
  });
  const best = Object.entries(S.log).sort((a, b) => b[1].best - a[1].best)[0];
  if (best) {
    const sp = SPECIES.find(s => s.id === best[0]);
    drawFish(sp, 640, 520, 130, 1, S.t * 6);
    text(`Biggest: ${sp.name} · ${best[1].best.toFixed(2)} kg`, 640, 562, 16, RARITY_COLOR[sp.rarity], 'center', '700');
  }
  button(500, 596 - 44, 280, 48, 'Fish another evening', () => startGame(), true);
}
function render() {
  S.buttons = [];
  drawScene();
  drawBoatAndLine();
  drawHUD();
  if (S.state === 'title') drawTitle();
  else if (S.state === 'catch') drawCatch();
  else if (S.state === 'shop') drawShop();
  else if (S.state === 'log') { ctx.fillStyle = 'rgba(8,12,30,0.5)'; ctx.fillRect(0, 0, W, H); drawLogPanel(330, 56, 620, 608); button(1096, 76, 90, 42, 'Close', () => { S.state = 'idle'; }); }
  else if (S.state === 'dayend') drawDayEnd();
  if (S.paused) {
    ctx.fillStyle = 'rgba(8,12,30,0.55)'; ctx.fillRect(0, 0, W, H);
    panel(490, 280, 300, 160, 0.94);
    text('Paused', 640, 330, 36, '#ffe9a8', 'center', '800', 'Georgia, serif');
    text('P / Esc to resume · R restart', 640, 382, 16, '#c8d8ee', 'center');
  }
}

// ---------- deterministic screenshot scenes (?shot=cover|title|catch|shop&seed=1) ----------
function seedLog(entries) {
  S.log = {}; S.catches = 0;
  for (const [id, count, best] of entries) { S.log[id] = { count, best }; S.catches += count; }
}
function setupShot(name) {
  S.frozen = true; S.t = 14.25; S.paused = false;
  if (name === 'title') { S.state = 'title'; S.clockMin = 18 * 60 + 24; }
  else if (name === 'cover') {
    S.state = 'reeling'; S.clockMin = 19 * 60 + 42; S.weather = 'Clear';
    S.coins = 342; S.dayValue = 342; S.upgrades = { rod: 1, reel: 1, bait: 1, lantern: 1 };
    seedLog([['minnow', 2, 0.11], ['perch', 2, 0.72], ['trout', 1, 1.18], ['carp', 1, 2.05], ['koi', 1, 1.44]]);
    const sp = SPECIES.find(s => s.id === 'aurora');
    S.hooked = { sp, weight: 3.1, value: 548, x: 806, y: 472, startX: 980, startY: 520,
                 progress: 0.46, tension: 63, danger: 0, slack: 0, surgeT: 9, surge: 0.4, phase: 2.2 };
    S.ripples.push({ x: 806, y: WATER_Y + 3, r: 44, t: 0.4 }, { x: 806, y: WATER_Y + 3, r: 22, t: 0.1 });
    toast('Hooked! Keep the tension in the green', 99);
  } else if (name === 'catch') {
    S.state = 'catch'; S.clockMin = 21 * 60 + 8; S.weather = 'Drizzle';
    S.coins = 1054; S.dayValue = 1054; S.upgrades = { rod: 2, reel: 1, bait: 2, lantern: 1 };
    seedLog([['minnow', 2, 0.11], ['perch', 1, 0.66], ['trout', 2, 1.31], ['koi', 1, 1.52], ['glass', 1, 0.48], ['lantern', 1, 5.84]]);
    S.lastCatch = { sp: SPECIES.find(s => s.id === 'lantern'), weight: 5.84, value: 712 };
  } else if (name === 'shop') {
    S.state = 'shop'; S.clockMin = 21 * 60 + 15; S.weather = 'Clear';
    S.coins = 486; S.dayValue = 812; S.upgrades = { rod: 1, reel: 2, bait: 1, lantern: 0 };
    seedLog([['minnow', 3, 0.12], ['perch', 2, 0.8], ['carp', 2, 2.3], ['trout', 2, 1.2], ['pike', 1, 4.1], ['koi', 1, 1.4]]);
  }
}
if (SHOT) setupShot(SHOT);

// ---------- headless smoke test (?test=1): full cast→bite→reel→catch→shop ----------
function runTest() {
  const log = [];
  const step = (sec) => { for (let e = 0; e < sec; e += 1 / 30) update(1 / 30); };
  try {
    startGame(); log.push('state=' + S.state);
    press(); step(0.45); release(); log.push('afterRelease=' + S.state);
    step(1.2); log.push('waiting=' + S.state);
    if (S.state !== 'waiting') throw new Error('never reached waiting');
    S.biteIn = 0.01; S.bait.y = S.bait.depthY; step(0.2);
    log.push('bite=' + S.state);
    if (S.state !== 'bite') throw new Error('no bite');
    press(); release(); log.push('reeling=' + S.state + ':' + (S.hooked && S.hooked.sp.id));
    let guard = 0;
    while (S.state === 'reeling' && guard++ < 2400) {
      S.holding = S.hooked.tension < 56;
      update(1 / 30);
    }
    log.push('afterReel=' + S.state + ' catches=' + S.catches + ' coins=' + S.coins);
    if (S.state !== 'catch' || S.catches !== 1) throw new Error('catch failed');
    press(); release();
    S.state = 'shop'; S.coins += 200;
    const before = S.upgrades.rod;
    if (!buyUpgrade('rod') || S.upgrades.rod !== before + 1) throw new Error('shop buy failed');
    log.push('shop=ok rodLvl=' + S.upgrades.rod);
    S.state = 'idle'; S.clockMin = 24 * 60 - 0.01; step(0.2);
    log.push('dayend=' + S.state);
    if (S.state !== 'dayend') throw new Error('day end failed');
    render();
    document.getElementById('test-result').textContent = 'PASS ' + log.join(' ');
    document.title = 'PASS';
  } catch (err) {
    document.getElementById('test-result').textContent = 'FAIL ' + err.message + ' ' + log.join(' ');
    document.title = 'FAIL';
  }
}
if (params.get('test')) runTest();
window.Lanterntide = { S, press, release, update, render, startGame, buyUpgrade };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt); render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
