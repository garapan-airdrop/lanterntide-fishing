// Lanterntide interface: HUD, title, catch card, tackle shop, species
// journal, help, pause and the dawn reckoning. Everything is drawn on the
// canvas in a lantern-lit serif style; clickable regions are pushed into a
// buttons array the input layer hit-tests. The interface stays at the
// frame's edges so the water keeps the middle.

import { SPECIES, BAITS, UPGRADES, RARITY_NAMES, RARITY_COLORS, ZONE_NAMES } from './species.js';
import { W, H, WATER_Y, ZONES, roundRect, drawLantern } from './scenery.js';
import { drawFish } from './fishart.js';
import { GOAL_COINS, WEATHER_LABEL, clockLabel, tensionCap, comboMultiplier, zoneOfX } from './engine.js';

const INK = '#f3ead2';
const DIM = '#b9c6da';
const GOLD = '#ffd166';
const PANEL = 'rgba(13,20,38,0.88)';
const PANEL_EDGE = 'rgba(255,205,110,0.55)';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function text(ctx, str, x, y, { size = 16, color = INK, align = 'left', weight = 600, italic = false } = {}) {
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function button(ctx, buttons, x, y, w, h, label, action, { active = false, size = 15, sub = null } = {}) {
  ctx.fillStyle = active ? 'rgba(122,84,32,0.92)' : 'rgba(24,36,60,0.9)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = active ? GOLD : 'rgba(170,200,235,0.45)';
  ctx.lineWidth = active ? 2 : 1.2;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + (sub ? -1 : size * 0.36), { size, align: 'center', color: active ? '#ffe9b8' : INK });
  if (sub) text(ctx, sub, x + w / 2, y + h / 2 + 15, { size: 11.5, align: 'center', color: DIM, weight: 400 });
  buttons.push({ x, y, w, h, action });
}

function coinIcon(ctx, x, y, r = 9) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
  g.addColorStop(0, '#ffe9a8');
  g.addColorStop(1, '#d99a2e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9a6a1c';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  text(ctx, '¢', x, y + r * 0.42, { size: r * 1.15, align: 'center', color: '#7a5410', weight: 700 });
}

function stars(ctx, rarity, x, y, size = 15) {
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i <= rarity ? RARITY_COLORS[rarity] : 'rgba(160,175,200,0.3)';
    ctx.font = `${size}px Georgia, serif`;
    ctx.textAlign = 'left';
    ctx.fillText('★', x + i * (size + 2), y);
  }
}

/** Top bar: coins and goal, clock and phase, weather, combo flame. */
export function drawTopBar(ctx, state, t) {
  panel(ctx, 16, 14, 300, 58);
  coinIcon(ctx, 44, 36, 12);
  text(ctx, `${state.coins}`, 64, 45, { size: 26, weight: 700 });
  text(ctx, `/ ${GOAL_COINS} by dawn`, 64 + ctx.measureText(`${state.coins}`).width + 8, 45, { size: 14.5, color: DIM });
  // Goal progress.
  ctx.fillStyle = 'rgba(120,140,175,0.35)';
  roundRect(ctx, 32, 56, 268, 7, 4);
  ctx.fill();
  ctx.fillStyle = state.coins >= GOAL_COINS ? '#8fe3a0' : GOLD;
  roundRect(ctx, 32, 56, 268 * Math.min(1, state.coins / GOAL_COINS), 7, 4);
  ctx.fill();

  panel(ctx, 512, 14, 256, 58);
  const phase = state.phaseT < 0.16 ? 'Dusk' : state.phaseT > 0.84 ? 'Dawn' : 'Night';
  text(ctx, clockLabel(state), 640, 42, { size: 27, align: 'center', weight: 700 });
  text(ctx, `${phase} · ${WEATHER_LABEL[state.weather]}`, 640, 60, { size: 13.5, align: 'center', color: DIM });
  // Night progress: a moon dot travelling dusk -> dawn along the panel foot.
  ctx.strokeStyle = 'rgba(150,175,215,0.4)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(536, 69);
  ctx.quadraticCurveTo(640, 63, 744, 69);
  ctx.stroke();
  const mt = state.phaseT;
  const mx = (1 - mt) * (1 - mt) * 536 + 2 * (1 - mt) * mt * 640 + mt * mt * 744;
  const my = (1 - mt) * (1 - mt) * 69 + 2 * (1 - mt) * mt * 63 + mt * mt * 69;
  ctx.fillStyle = '#fdf6dc';
  ctx.shadowColor = 'rgba(253,246,220,0.9)';
  ctx.shadowBlur = 7;
  ctx.beginPath();
  ctx.arc(mx, my, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  if (state.combo >= 2) {
    const pulse = 1 + Math.sin(t * 6) * 0.05;
    panel(ctx, 786, 14, 150, 58);
    ctx.save();
    ctx.translate(861, 43);
    ctx.scale(pulse, pulse);
    text(ctx, `COMBO x${state.combo}`, 0, 2, { size: 19, align: 'center', color: GOLD, weight: 700 });
    text(ctx, `coins ×${comboMultiplier(state).toFixed(2)}`, 0, 21, { size: 12.5, align: 'center', color: DIM });
    ctx.restore();
  }
  if (state.legendary.active) {
    panel(ctx, 952, 14, 312, 58);
    text(ctx, '✦ A LEGEND STIRS IN THE DEEP ✦', 1108, 40, { size: 16.5, align: 'center', color: GOLD, weight: 700 });
    text(ctx, `${Math.ceil(state.legendary.timer)}s — cast far, now!`, 1108, 61, { size: 13, align: 'center', color: DIM });
  }
}

/** Active quests, top-right under the bar. */
export function drawQuests(ctx, state) {
  const x = 952, y = state.legendary.active ? 84 : 84, w = 312;
  panel(ctx, x, y, w, 34 + state.quests.length * 30);
  text(ctx, 'TONIGHT’S QUESTS', x + 16, y + 24, { size: 13, color: GOLD, weight: 700 });
  state.quests.forEach((q, i) => {
    const qy = y + 50 + i * 30;
    text(ctx, q.text, x + 16, qy, { size: 14.5, weight: 400 });
    text(ctx, `${Math.min(q.progress, q.need)}/${q.need}`, x + w - 76, qy, { size: 14.5, align: 'right', color: DIM });
    coinIcon(ctx, x + w - 58, qy - 5, 7);
    text(ctx, `${q.reward}`, x + w - 46, qy, { size: 14.5, color: GOLD });
  });
}

/** Bait chips bottom-left; shop/journal/pause/mute bottom-right. */
export function drawBottomBar(ctx, state, buttons) {
  text(ctx, 'BAIT  (1·2·3)', 24, H - 78, { size: 12, color: DIM, weight: 700 });
  BAITS.forEach((bait, i) => {
    const x = 20 + i * 138;
    const active = state.baitIdx === i;
    button(ctx, buttons, x, H - 68, 128, 50, bait.name, `bait:${i}`, { active, size: 15.5 });
    ctx.fillStyle = bait.color;
    ctx.beginPath();
    ctx.arc(x + 18, H - 43, 6, 0, Math.PI * 2);
    ctx.fill();
  });
  const items = [
    ['Shop  S', 'shop'], ['Journal  J', 'journal'], ['Help  H', 'help'],
    [state.overlay === 'pause' ? 'Resume  P' : 'Pause  P', 'pause'],
    [state.muted ? 'Unmute  M' : 'Mute  M', 'mute'],
  ];
  items.forEach(([label, action], i) => {
    button(ctx, buttons, W - 20 - (items.length - i) * 112, H - 68, 102, 50, label, action, {
      active: state.overlay === action, size: 14.5,
    });
  });
}

/** Aim ring on the water + cast power meter. */
export function drawAimAndPower(ctx, state, t) {
  if (state.mode !== 'aim' && state.mode !== 'charge') return;
  const x = state.aimX;
  const zone = zoneOfX(x);
  const ringR = 26 + state.upgrades.rod * 13;
  const pulse = 1 + Math.sin(t * 4) * 0.07;
  ctx.strokeStyle = 'rgba(255,209,102,0.95)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(x, WATER_Y + 4, ringR * pulse, ringR * 0.34 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,209,102,0.4)';
  ctx.beginPath();
  ctx.ellipse(x, WATER_Y + 4, ringR * 1.55 * pulse, ringR * 0.52 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, ZONE_NAMES[zone], x, WATER_Y - 26, { size: 15, align: 'center', color: '#ffe3a8', weight: 700 });

  if (state.mode === 'charge') {
    // Where the cast will land at this power.
    const reach = 0.62 + state.power * 0.5 + state.upgrades.rod * 0.035;
    const landX = Math.max(ZONES[0].x0 + 6, Math.min(ZONES[2].x1 - 6, 400 + (x - 400) * reach));
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(landX, WATER_Y + 4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.moveTo(486, WATER_Y - 218);
    ctx.quadraticCurveTo((486 + landX) / 2, WATER_Y - 218 - 60 - state.power * 110, landX, WATER_Y);
    ctx.stroke();
    ctx.setLineDash([]);
    // Power meter beside the angler.
    const mx = 372, my = WATER_Y - 268, mh = 210;
    panel(ctx, mx - 14, my - 34, 64, mh + 58, 12);
    text(ctx, 'POWER', mx + 18, my - 14, { size: 12, align: 'center', color: GOLD, weight: 700 });
    ctx.fillStyle = 'rgba(120,140,175,0.35)';
    roundRect(ctx, mx, my, 36, mh, 8);
    ctx.fill();
    const grad = ctx.createLinearGradient(0, my + mh, 0, my);
    grad.addColorStop(0, '#7fd08c');
    grad.addColorStop(0.62, '#ffd166');
    grad.addColorStop(1, '#f2795c');
    ctx.fillStyle = grad;
    const fh = mh * state.power;
    roundRect(ctx, mx, my + mh - fh, 36, fh, 8);
    ctx.fill();
    text(ctx, 'release!', mx + 18, my + mh + 20, { size: 12.5, align: 'center', color: DIM, italic: true });
  }
}

/** Bobber, bite alarm and the strike prompt. */
export function drawBobberAndBite(ctx, state, t) {
  if (!state.bobber) return;
  const { x, dip } = state.bobber;
  const y = WATER_Y + dip;
  if (state.mode === 'bite') {
    const frac = 1 - state.bite.t / state.bite.window;
    ctx.strokeStyle = frac > 0.62 ? '#ffd166' : '#f2795c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y - 34, 30, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
    const bounce = Math.abs(Math.sin(t * 10)) * 8;
    text(ctx, '!', x, y - 22 - bounce, { size: 44, align: 'center', color: '#ffd166', weight: 700 });
    panel(ctx, x - 118, y - 128, 236, 40, 12);
    text(ctx, 'STRIKE!  Click / Space', x, y - 102, { size: 18, align: 'center', color: '#ffe9b8', weight: 700 });
  }
  // Bobber: red-white float with a lantern bead.
  ctx.fillStyle = '#e8e2d4';
  ctx.beginPath();
  ctx.ellipse(x, y, 9, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d94f3d';
  ctx.beginPath();
  ctx.ellipse(x, y - 2.6, 9, 4.6, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3c2c1c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - 6);
  ctx.lineTo(x, y - 17);
  ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.shadowColor = 'rgba(255,205,110,0.95)';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(x, y - 19, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  if (state.mode === 'wait') {
    const faking = state.wait && state.wait.t >= state.wait.fakeAt && state.wait.t < state.wait.fakeAt + 0.55;
    if (faking) text(ctx, '…a nibble. Wait for the plunge.', x, y - 46, { size: 15, align: 'center', color: DIM, italic: true });
  }
}

/** Tension meter, fish stamina and distance during the fight. */
export function drawReelMeters(ctx, state, t) {
  if (state.mode !== 'reel') return;
  const r = state.reel;
  const cap = tensionCap(state);
  const x = 390, y = H - 142, w = 500;
  panel(ctx, x - 18, y - 52, w + 36, 118, 14);
  text(ctx, `${r.species.name}  ·  ${r.species.fight.toUpperCase()} FIGHT`, x, y - 28, { size: 16, color: RARITY_COLORS[r.species.rarity], weight: 700 });
  text(ctx, r.stamina > 0.55 ? 'fresh' : r.stamina > 0.25 ? 'tiring' : 'exhausted', x + w, y - 28, { size: 13.5, align: 'right', color: DIM, italic: true });

  // Tension track with green and red zones.
  ctx.fillStyle = 'rgba(90,120,170,0.45)';
  roundRect(ctx, x, y - 16, w, 20, 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(110,205,130,0.85)';
  ctx.fillRect(x + w * 0.3, y - 16, w * 0.52, 20);
  ctx.fillStyle = 'rgba(242,121,92,0.9)';
  ctx.fillRect(x + w * 0.82, y - 16, w * 0.18, 20);
  text(ctx, 'SLACK', x + w * 0.15, y - 2, { size: 10.5, align: 'center', color: '#dbe7f5', weight: 700 });
  text(ctx, 'REEL HERE', x + w * 0.56, y - 2, { size: 10.5, align: 'center', color: '#12351c', weight: 700 });
  text(ctx, 'SNAP!', x + w * 0.91, y - 2, { size: 10.5, align: 'center', color: '#4a1608', weight: 700 });
  const frac = Math.min(1, r.tension / cap);
  const nx = x + w * frac;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(nx, y + 12);
  ctx.lineTo(nx - 8, y + 24);
  ctx.lineTo(nx + 8, y + 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(nx - 1.6, y - 20, 3.2, 32);
  if (r.tension > cap * 0.82) {
    text(ctx, 'EASE OFF!', x + w / 2, y - 66 + Math.sin(t * 14) * 2, { size: 21, align: 'center', color: '#f2795c', weight: 700 });
  } else if (r.slackTime > 0.7) {
    text(ctx, 'TOO SLACK — REEL!', x + w / 2, y - 66, { size: 19, align: 'center', color: '#9fd8e8', weight: 700 });
  }
  // Stamina and distance bars.
  text(ctx, 'Stamina', x, y + 40, { size: 12, color: DIM });
  ctx.fillStyle = 'rgba(120,140,175,0.35)';
  roundRect(ctx, x + 62, y + 30, 168, 9, 5);
  ctx.fill();
  ctx.fillStyle = '#c792ea';
  roundRect(ctx, x + 62, y + 30, 168 * r.stamina, 9, 5);
  ctx.fill();
  text(ctx, 'Distance', x + 262, y + 40, { size: 12, color: DIM });
  ctx.fillStyle = 'rgba(120,140,175,0.35)';
  roundRect(ctx, x + 330, y + 30, 168, 9, 5);
  ctx.fill();
  ctx.fillStyle = '#5db9e8';
  roundRect(ctx, x + 330, y + 30, 168 * Math.min(1, r.distance), 9, 5);
  ctx.fill();
  text(ctx, 'Hold to reel · release to ease', x + w / 2, y + 52, { size: 13, align: 'center', color: DIM, italic: true });
}

/** Centre banner messages and corner toasts. */
export function drawMessages(ctx, state, t) {
  if (state.message && state.time < state.message.until && state.mode !== 'title') {
    const remain = state.message.until - state.time;
    ctx.globalAlpha = Math.min(1, remain / 0.6);
    const w = Math.max(420, ctx.measureText(state.message.text).width + 160);
    panel(ctx, 640 - w / 2, 92, w, state.message.sub ? 74 : 52, 14);
    text(ctx, state.message.text, 640, 126, { size: 23, align: 'center', weight: 700, color: '#ffe9b8' });
    if (state.message.sub) text(ctx, state.message.sub, 640, 152, { size: 14.5, align: 'center', color: DIM });
    ctx.globalAlpha = 1;
  }
  state.toasts.forEach((toast, i) => {
    const age = state.time - toast.born;
    ctx.globalAlpha = Math.min(1, (4.2 - age) / 0.7);
    const y = 196 + i * 36 - Math.max(0, 0.4 - age) * 18;
    ctx.font = '600 15.5px Georgia, serif';
    const w = ctx.measureText(toast.text).width + 34;
    panel(ctx, 640 - w / 2, y - 22, w, 32, 16);
    text(ctx, toast.text, 640, y, { size: 15.5, align: 'center', color: toast.color });
    ctx.globalAlpha = 1;
  });
  // First-night hints along the bottom centre.
  const hints = [
    'Aim at a zone, then HOLD to charge your cast — release to throw.',
    'Watch the bobber. A nibble is a trick; strike only on the plunge!',
    'It bit! Strike fast for a PERFECT hook.',
    'Hold to reel while the needle is green. Ease off in the red!',
    '',
  ];
  const hint = hints[state.hintStage];
  if (hint && ['aim', 'charge', 'wait', 'bite'].includes(state.mode) && !state.overlay) {
    ctx.font = 'italic 600 15.5px Georgia, serif';
    const w = ctx.measureText(hint).width + 40;
    panel(ctx, 640 - w / 2, H - 112, w, 34, 17);
    text(ctx, hint, 640, H - 90, { size: 15.5, align: 'center', color: '#ffe9b8', italic: true });
  }
  void t;
}

/** Title screen over the living lake. */
export function drawTitle(ctx, state, buttons, t) {
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(8,12,30,0.42)');
  shade.addColorStop(0.55, 'rgba(8,12,30,0.12)');
  shade.addColorStop(1, 'rgba(8,12,30,0.4)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);

  drawLantern(ctx, 218, 142 + Math.sin(t * 1.3) * 5, 1.5, t);
  drawLantern(ctx, 1062, 142 + Math.cos(t * 1.1) * 5, 1.5, t + 4);
  text(ctx, 'L A N T E R N T I D E', 640, 158, { size: 76, align: 'center', weight: 700, color: '#fdf3d8' });
  text(ctx, '— one quiet cast —', 640, 198, { size: 24, align: 'center', italic: true, color: GOLD });
  text(ctx, `A lantern-lit lake, 22 species, one night. Earn ${GOAL_COINS} coins before dawn.`, 640, 238, { size: 18.5, align: 'center', color: INK });

  panel(ctx, 340, 262, 600, 148, 16);
  const lines = [
    ['1  AIM & CAST', 'Mouse picks a zone — Shallows, Reedbed or The Deep. Hold to charge, release to throw into the ring.'],
    ['2  READ THE BITE', 'Nibbles are tricks. Strike the plunge fast for a PERFECT hook.'],
    ['3  FIGHT THE FISH', 'Surge, dive or zigzag — hold to reel in the green, ease off in the red, never go slack.'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 300 + i * 42;
    text(ctx, head, 372, y, { size: 15, color: GOLD, weight: 700 });
    text(ctx, body, 372, y + 20, { size: 13.8, color: DIM, weight: 400 });
  });

  const pulse = 1 + Math.sin(t * 3.2) * 0.02;
  ctx.save();
  ctx.translate(640, 472);
  ctx.scale(pulse, pulse);
  ctx.translate(-640, -472);
  button(ctx, buttons, 500, 442, 280, 60, 'Begin the night  ▶', 'start', { active: true, size: 21 });
  ctx.restore();
  text(ctx, 'Mouse · Space · Touch    |    S shop · J journal · P pause · M mute', 640, 534, { size: 14, align: 'center', color: DIM });
  text(ctx, 'Baits, quests, weather and a legendary that stirs in The Deep…', 640, 558, { size: 14, align: 'center', color: DIM, italic: true });
}

/** The catch card plus tonight's creel log. */
export function drawCatchCard(ctx, state, buttons, t) {
  const info = state.catchInfo;
  if (!info) return;
  ctx.fillStyle = 'rgba(6,10,24,0.45)';
  ctx.fillRect(0, 0, W, H);
  const x = 268, y = 108, w = 560, h = 470;
  panel(ctx, x, y, w, h, 20);
  ctx.strokeStyle = RARITY_COLORS[info.species.rarity];
  ctx.lineWidth = 2.4;
  roundRect(ctx, x, y, w, h, 20);
  ctx.stroke();

  text(ctx, info.isNew ? '✦ NEW SPECIES ✦' : 'CAUGHT!', x + w / 2, y + 44, {
    size: 17, align: 'center', color: info.isNew ? GOLD : DIM, weight: 700,
  });
  text(ctx, info.species.name, x + w / 2, y + 86, { size: 38, align: 'center', weight: 700 });
  stars(ctx, info.species.rarity, x + w / 2 - 46, y + 116, 17);
  text(ctx, RARITY_NAMES[info.species.rarity], x + w / 2 + 52, y + 116, { size: 15, color: RARITY_COLORS[info.species.rarity] });

  // Portrait pool.
  const pool = ctx.createRadialGradient(x + w / 2, y + 216, 20, x + w / 2, y + 216, 240);
  pool.addColorStop(0, 'rgba(70,120,180,0.55)');
  pool.addColorStop(1, 'rgba(20,40,80,0.05)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + 216, 248, 96, 0, 0, Math.PI * 2);
  ctx.fill();
  const flop = Math.max(0, 1 - (state.time % 10)) * 0.4;
  drawFish(ctx, info.species, x + w / 2, y + 216 + Math.sin(t * 2.2) * 5, 330, t, { dir: 1, flop, glow: 0.7 });

  const stats = [
    [`${info.cm.toFixed(1)} cm`, 'length'],
    [`${info.weightKg.toFixed(1)} kg`, 'weight'],
    [ZONE_NAMES[info.zone], 'caught in'],
    [info.perfect ? 'PERFECT' : `x${info.combo} combo`, info.perfect ? 'hook bonus +25%' : `coins ×${info.comboMult.toFixed(2)}`],
  ];
  stats.forEach(([value, label], i) => {
    const sx = x + 42 + i * 128;
    text(ctx, value, sx + 54, y + 356, { size: 19, align: 'center', weight: 700, color: i === 3 && info.perfect ? GOLD : INK });
    text(ctx, label, sx + 54, y + 378, { size: 12, align: 'center', color: DIM });
  });
  coinIcon(ctx, x + w / 2 - 62, y + 402, 13);
  text(ctx, `+${info.coins} coins`, x + w / 2 - 42, y + 411, { size: 27, weight: 700, color: GOLD });
  button(ctx, buttons, x + w / 2 - 110, y + h - 52, 220, 42, 'Cast again  ▶', 'dismiss', { active: true, size: 17 });

  // Tonight's creel: the log that shows what the day was worth.
  const lx = 856, lw = 356;
  panel(ctx, lx, y, lw, h, 20);
  text(ctx, 'TONIGHT’S CREEL', lx + 24, y + 42, { size: 16, color: GOLD, weight: 700 });
  text(ctx, `${state.stats.catches} caught · ${Object.keys(state.journal).length}/22 species`, lx + 24, y + 66, { size: 13.5, color: DIM });
  state.log.slice(0, 7).forEach((entry, i) => {
    const ey = y + 104 + i * 48;
    drawFish(ctx, entry.species, lx + 66, ey - 6, 74, t + i, { dir: 1 });
    text(ctx, entry.species.name, lx + 118, ey - 8, { size: 15.5, weight: 600, color: RARITY_COLORS[entry.species.rarity] });
    text(ctx, `${entry.cm.toFixed(1)} cm · ${entry.when}`, lx + 118, ey + 12, { size: 12.5, color: DIM });
    coinIcon(ctx, lx + lw - 76, ey - 6, 8);
    text(ctx, `${entry.coins}`, lx + lw - 62, ey, { size: 15, color: GOLD, weight: 700 });
  });
  const total = state.log.reduce((sum, e) => sum + e.coins, 0);
  ctx.strokeStyle = 'rgba(255,205,110,0.4)';
  ctx.beginPath();
  ctx.moveTo(lx + 24, y + h - 52);
  ctx.lineTo(lx + lw - 24, y + h - 52);
  ctx.stroke();
  text(ctx, 'Recent haul', lx + 24, y + h - 24, { size: 14, color: DIM });
  coinIcon(ctx, lx + lw - 96, y + h - 30, 9);
  text(ctx, `${total}`, lx + lw - 80, y + h - 23, { size: 17, color: GOLD, weight: 700 });
}

const UPGRADE_ICONS = {
  rod: '🎣', reel: '◎', line: '∿', box: '▣', lantern: '✦', creel: '▤',
};

/** Tackle shop with the journal progress strip beneath. */
export function drawShop(ctx, state, buttons, t) {
  ctx.fillStyle = 'rgba(6,10,24,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = 150, y = 84, w = 980, h = 552;
  panel(ctx, x, y, w, h, 20);
  drawLantern(ctx, x + 54, y + 48, 1.1, t);
  text(ctx, 'The Lantern Tackle Shop', x + 96, y + 56, { size: 31, weight: 700 });
  text(ctx, 'Gear changes the cast, the fight and the haul. Three levels each.', x + 96, y + 82, { size: 14.5, color: DIM });
  coinIcon(ctx, x + w - 150, y + 44, 12);
  text(ctx, `${state.coins}`, x + w - 130, y + 53, { size: 25, weight: 700, color: GOLD });
  button(ctx, buttons, x + w - 118, y + h - 62, 96, 42, 'Close', 'close', { size: 15 });

  UPGRADES.forEach((item, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const cx = x + 28 + col * 316, cy = y + 112 + row * 172, cw = 300, ch = 156;
    const level = state.upgrades[item.id];
    ctx.fillStyle = 'rgba(28,42,72,0.75)';
    roundRect(ctx, cx, cy, cw, ch, 14);
    ctx.fill();
    ctx.strokeStyle = level >= 3 ? 'rgba(143,227,160,0.7)' : 'rgba(150,180,220,0.35)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    text(ctx, UPGRADE_ICONS[item.icon] ?? '✦', cx + 24, cy + 42, { size: 26, color: GOLD });
    text(ctx, item.name, cx + 62, cy + 38, { size: 19, weight: 700 });
    // Level pips.
    for (let p = 0; p < 3; p++) {
      ctx.fillStyle = p < level ? GOLD : 'rgba(140,160,195,0.35)';
      ctx.beginPath();
      ctx.arc(cx + 68 + p * 22, cy + 56, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
    text(ctx, level >= 3 ? 'MAX' : `Lv ${level} → ${level + 1}`, cx + 142, cy + 61, { size: 13, color: DIM });
    // Wrap the blurb by hand into two lines.
    const words = item.blurb.split(' ');
    let line1 = '', line2 = '';
    for (const word of words) {
      if ((line1 + ' ' + word).length <= 34) line1 = (line1 + ' ' + word).trim();
      else line2 = (line2 + ' ' + word).trim();
    }
    text(ctx, line1, cx + 24, cy + 88, { size: 14, color: DIM, weight: 400 });
    if (line2) text(ctx, line2, cx + 24, cy + 106, { size: 14, color: DIM, weight: 400 });
    if (level >= 3) {
      text(ctx, 'Fully upgraded ✓', cx + cw / 2, cy + ch - 16, { size: 15, align: 'center', color: '#8fe3a0', weight: 700 });
    } else {
      const cost = item.costs[level];
      const afford = state.coins >= cost;
      button(ctx, buttons, cx + 24, cy + ch - 42, cw - 48, 34,
        afford ? `Upgrade — ${cost} coins` : `Needs ${cost} coins`, `buy:${item.id}`,
        { active: afford, size: 15 });
    }
  });

  // Journal progress strip: silhouettes still to find.
  const jy = y + h - 92;
  text(ctx, `SPECIES JOURNAL  ${Object.keys(state.journal).length}/22 found`, x + 28, jy + 6, { size: 13, color: GOLD, weight: 700 });
  SPECIES.forEach((species, i) => {
    const found = Boolean(state.journal[species.id]);
    drawFish(ctx, species, x + 52 + i * 42, jy + 34, 38, t + i * 0.7, {
      dir: 1, silhouette: !found, alpha: found ? 1 : 0.85,
    });
  });
}

/** Full species journal grid. */
export function drawJournal(ctx, state, buttons, t) {
  ctx.fillStyle = 'rgba(6,10,24,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = 110, y = 70, w = 1060, h = 580;
  panel(ctx, x, y, w, h, 20);
  text(ctx, 'Species Journal', x + 32, y + 50, { size: 30, weight: 700 });
  text(ctx, `${Object.keys(state.journal).length} of 22 discovered · zones, hours and weather decide who bites`, x + 32, y + 76, { size: 14.5, color: DIM });
  button(ctx, buttons, x + w - 118, y + h - 62, 96, 42, 'Close', 'close', { size: 15 });

  SPECIES.forEach((species, i) => {
    const col = i % 6, row = Math.floor(i / 6);
    const cx = x + 26 + col * 172, cy = y + 98 + row * 104, cw = 160, ch = 94;
    const entry = state.journal[species.id];
    ctx.fillStyle = entry ? 'rgba(30,48,84,0.8)' : 'rgba(18,26,46,0.8)';
    roundRect(ctx, cx, cy, cw, ch, 12);
    ctx.fill();
    ctx.strokeStyle = entry ? RARITY_COLORS[species.rarity] : 'rgba(130,150,185,0.3)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    drawFish(ctx, species, cx + cw / 2, cy + 34, 104, t + i, { dir: 1, silhouette: !entry });
    if (entry) {
      text(ctx, species.name, cx + cw / 2, cy + 68, { size: 13.5, align: 'center', weight: 700, color: RARITY_COLORS[species.rarity] });
      text(ctx, `x${entry.count} · best ${entry.best.toFixed(1)} cm`, cx + cw / 2, cy + 86, { size: 11.5, align: 'center', color: DIM });
    } else {
      text(ctx, '???', cx + cw / 2, cy + 68, { size: 14, align: 'center', color: DIM, weight: 700 });
      text(ctx, `${ZONE_NAMES[species.zone]} · ${species.hours.join('/')}`, cx + cw / 2, cy + 86, { size: 11, align: 'center', color: DIM });
    }
  });
}

export function drawHelp(ctx, state, buttons) {
  ctx.fillStyle = 'rgba(6,10,24,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = 300, y = 96, w = 680, h = 520;
  panel(ctx, x, y, w, h, 20);
  text(ctx, 'How to fish Lanterntide', x + 36, y + 52, { size: 29, weight: 700 });
  const rows = [
    ['Aim', 'Move the mouse (or ← →) to pick a spot. Shallows are safe, The Deep hides giants.'],
    ['Cast', 'Hold mouse / Space / touch to charge power, release to throw. Land in the gold ring for a perfect cast.'],
    ['Bait', 'Keys 1·2·3 — Worm is steady, Glow Moth draws rares, Corn Pearl is fast and saves combos.'],
    ['Bite', 'Small dips are nibbles — striking then spooks the fish. Strike the plunge, fast, for a PERFECT hook.'],
    ['Reel', 'Hold to reel. Green needle drains the fish; red snaps the line; slack lets it shake free.'],
    ['Fight', 'Surge fish burst, dive fish pull steady, zigzag fish swing the needle. Read, don’t mash.'],
    ['Night', 'Dusk, night and dawn feed different species. Mist, rain and breeze matter too.'],
    ['Goal', `Earn ${GOAL_COINS} coins by dawn. Quests, combos and shop gear all help. A legend stirs in The Deep…`],
  ];
  rows.forEach(([head, body], i) => {
    const ry = y + 96 + i * 46;
    text(ctx, head, x + 36, ry, { size: 16, color: GOLD, weight: 700 });
    // crude wrap at 62 chars
    const words = body.split(' ');
    let line = '', lines = [];
    for (const word of words) {
      if ((line + ' ' + word).length > 64) { lines.push(line); line = word; }
      else line = (line + ' ' + word).trim();
    }
    lines.push(line);
    lines.slice(0, 2).forEach((l, j) => text(ctx, l, x + 128, ry + j * 19, { size: 14, color: INK, weight: 400 }));
  });
  button(ctx, buttons, x + w / 2 - 70, y + h - 62, 140, 42, 'Close', 'close', { active: true, size: 15 });
}

export function drawPause(ctx, state, buttons) {
  ctx.fillStyle = 'rgba(6,10,24,0.5)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 490, 240, 300, 220, 18);
  text(ctx, 'Paused', 640, 300, { size: 34, align: 'center', weight: 700 });
  text(ctx, 'The lake waits for you.', 640, 330, { size: 15, align: 'center', color: DIM, italic: true });
  button(ctx, buttons, 540, 352, 200, 46, 'Resume', 'pause', { active: true, size: 16 });
  button(ctx, buttons, 540, 406, 200, 42, 'Restart night', 'restart', { size: 15 });
}

/** Dawn reckoning: grade, tallies and the night's worth. */
export function drawEnd(ctx, state, buttons, t) {
  ctx.fillStyle = 'rgba(20,18,36,0.45)';
  ctx.fillRect(0, 0, W, H);
  const x = 340, y = 84, w = 600, h = 540;
  panel(ctx, x, y, w, h, 22);
  drawLantern(ctx, x + 70, y + 66, 1.2, t);
  drawLantern(ctx, x + w - 70, y + 66, 1.2, t + 3);
  text(ctx, 'Dawn over Lanterntide', 640, y + 70, { size: 36, align: 'center', weight: 700 });
  text(ctx, state.coins >= GOAL_COINS ? 'The creel is heavy. What a night.' : 'The lanterns fade — the lake keeps its secrets.', 640, y + 100, { size: 15.5, align: 'center', color: DIM, italic: true });

  ctx.fillStyle = 'rgba(122,84,32,0.9)';
  ctx.beginPath();
  ctx.arc(640, y + 188, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, state.grade ?? 'C', 640, y + 212, { size: 68, align: 'center', weight: 700, color: '#ffe9b8' });
  text(ctx, 'GRADE', 640, y + 268, { size: 13, align: 'center', color: GOLD, weight: 700 });

  const rows = [
    ['Coins earned', `${state.coins} / ${GOAL_COINS}`],
    ['Fish caught', `${state.stats.catches}  (biggest ${state.stats.biggest.toFixed(1)} cm)`],
    ['Species found', `${Object.keys(state.journal).length} / 22`],
    ['Perfect hooks', `${state.stats.perfects}`],
    ['Best combo', `x${state.bestCombo}`],
    ['Quests done', `${state.stats.questsDone}`],
    ['Lost fish', `${state.stats.snaps + state.stats.escapes + state.stats.spooks}  (snaps ${state.stats.snaps} · escapes ${state.stats.escapes} · spooked ${state.stats.spooks})`],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 294 + i * 28;
    text(ctx, label, x + 90, ry, { size: 16, color: DIM });
    text(ctx, value, x + w - 90, ry, { size: 16, align: 'right', weight: 700 });
  });
  button(ctx, buttons, 520, y + h - 66, 240, 48, 'Fish another night  ▶', 'restart', { active: true, size: 17 });
}
