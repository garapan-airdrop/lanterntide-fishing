// Lanterntide boot and frame loop: canvas scaling, mouse/touch/keyboard
// input, the render order (sky, shore, cutaway lake, swimmers, dock, line,
// HUD), and translating engine events into synthesised sound and particles.
// ?shot=cover|play|catch|shop freezes a showcase state for screenshots;
// ?seed=n makes the night deterministic.

import {
  W, H, WATER_Y, ZONES, Particles, paletteAt, drawSky, drawShore, drawWater,
  drawZoneBuoys, drawFloatingLanterns, drawFireflies, drawWeather, drawDockAndAngler,
} from './scenery.js';
import { ZONE_NAMES } from './species.js';
import { drawFish } from './fishart.js';
import { createGame, updateGame, applyAction, applyShot, zoneOfX } from './engine.js';
import {
  drawTopBar, drawQuests, drawBottomBar, drawAimAndPower, drawBobberAndBite,
  drawReelMeters, drawMessages, drawTitle, drawCatchCard, drawShop,
  drawJournal, drawHelp, drawPause, drawEnd,
} from './hud.js';
import { LakeAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const shot = params.get('shot');
const state = createGame(seed);
if (shot) applyShot(state, shot);

const audio = new LakeAudio();
const particles = new Particles();
let buttons = [];

const input = { held: false, pressed: false, aimX: 820 };
let pointerHeld = false;
let spaceHeld = false;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function toGameCoords(clientX, clientY) {
  const scale = Math.min(canvas.width / W, canvas.height / H);
  const ox = (canvas.width - W * scale) / 2;
  const oy = (canvas.height - H * scale) / 2;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  return {
    x: (clientX * dpr - ox) / scale,
    y: (clientY * dpr - oy) / scale,
  };
}

function buttonAt(x, y) {
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
  }
  return null;
}

function doAction(action) {
  audio.wake();
  if (action === 'mute') {
    state.muted = audio.toggleMute();
    return;
  }
  if (action === 'dismiss') {
    input.pressed = true; // catch card advances on the same press logic
    return;
  }
  applyAction(state, action);
}

canvas.addEventListener('pointermove', (e) => {
  const p = toGameCoords(e.clientX, e.clientY);
  input.aimX = p.x;
});
canvas.addEventListener('pointerdown', (e) => {
  audio.wake();
  const p = toGameCoords(e.clientX, e.clientY);
  input.aimX = p.x;
  const hit = buttonAt(p.x, p.y);
  if (hit) {
    doAction(hit.action);
    return;
  }
  if (state.overlay) return;
  pointerHeld = true;
  input.pressed = true;
});
window.addEventListener('pointerup', () => { pointerHeld = false; });
canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  audio.wake();
  const key = e.key.toLowerCase();
  if (key === ' ' || key === 'enter') {
    e.preventDefault();
    if (state.mode === 'title') doAction('start');
    else if (state.mode === 'end') doAction('restart');
    else { spaceHeld = true; input.pressed = true; }
  } else if (key === 'arrowleft' || key === 'a') input.aimX = Math.max(ZONES[0].x0 + 8, input.aimX - 46);
  else if (key === 'arrowright' || key === 'd') input.aimX = Math.min(ZONES[2].x1 - 8, input.aimX + 46);
  else if (key >= '1' && key <= '3') doAction(`bait:${Number(key) - 1}`);
  else if (key === 's') doAction('shop');
  else if (key === 'j') doAction('journal');
  else if (key === 'h') doAction('help');
  else if (key === 'p' || key === 'escape') doAction(state.overlay && state.overlay !== 'pause' ? 'close' : 'pause');
  else if (key === 'm') doAction('mute');
  else if (key === 'r' && state.mode === 'end') doAction('restart');
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ') spaceHeld = false;
});

/** Rod pose per mode: angle, bend under load, body lean. */
function rodPose() {
  const t = state.time;
  switch (state.mode) {
    case 'charge':
      return { angle: -0.78 - state.power * 0.34, bend: state.power * 0.35, lean: -state.power * 0.5 };
    case 'castfly': {
      const k = Math.min(1, state.cast.t * 2.2);
      return { angle: -1.12 + k * 0.62, bend: 0.3 * (1 - k), lean: k * 0.7 };
    }
    case 'wait':
      return { angle: -0.6 + Math.sin(t * 1.4) * 0.012, bend: 0.06, lean: 0.1 };
    case 'bite':
      return { angle: -0.52, bend: 0.34, lean: 0.35 };
    case 'reel': {
      const load = state.reel.tension / 130;
      return { angle: -0.66 + load * 0.2, bend: 0.25 + load * 0.85, lean: 0.25 + load * 0.4 };
    }
    case 'catchcard':
      return { angle: -0.95, bend: 0.12, lean: 0.2 };
    default:
      return { angle: -0.72 + Math.sin(t * 0.9) * 0.02, bend: 0.04, lean: 0 };
  }
}

function drawLine(tip) {
  let end = null;
  let sag = 26;
  if (state.mode === 'castfly' && state.cast) {
    end = { x: state.cast.x, y: state.cast.y };
    sag = 8;
  } else if ((state.mode === 'wait' || state.mode === 'bite') && state.bobber) {
    end = { x: state.bobber.x, y: WATER_Y + state.bobber.dip - 14 };
    sag = state.mode === 'bite' ? 4 : 30;
  } else if (state.mode === 'reel' && state.reel) {
    const len = fishDrawLength(state.reel.cm);
    end = { x: state.reel.fishX - len * 0.48, y: state.reel.fishY };
    sag = Math.max(2, 30 - state.reel.tension * 0.28);
  } else if (state.mode === 'aim' || state.mode === 'charge' || state.mode === 'title') {
    end = { x: tip.tipX + 4, y: tip.tipY + 30 + Math.sin(state.time * 1.8) * 3 };
    sag = 2;
  }
  if (!end) return;
  ctx.strokeStyle = 'rgba(240,246,255,0.82)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(tip.tipX, tip.tipY);
  ctx.quadraticCurveTo((tip.tipX + end.x) / 2, Math.max(tip.tipY, end.y) + sag, end.x, end.y);
  ctx.stroke();
  // The lure / bait bead at the end of the line.
  if (state.mode === 'castfly' || state.mode === 'aim' || state.mode === 'charge' || state.mode === 'title') {
    ctx.fillStyle = '#ffd98a';
    ctx.shadowColor = 'rgba(255,205,110,0.9)';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(end.x, end.y + 3, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function fishDrawLength(cm) {
  return Math.min(196, 58 + cm * 1.15);
}

function drawSwimmers(t) {
  for (const s of state.swimmers) {
    // Soft shadow on the bed, then the fish itself, dimmed by depth.
    ctx.fillStyle = 'rgba(4,10,24,0.35)';
    ctx.beginPath();
    ctx.ellipse(s.x, H - 40, s.len * 0.42, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    const depthFade = 0.55 + Math.max(0, 1 - (s.y - WATER_Y) / 220) * 0.45;
    drawFish(ctx, s.species, s.x, s.y + Math.sin(t * 1.6 + s.wobble) * 4, s.len, t + s.wobble, {
      dir: s.dir, alpha: depthFade,
    });
  }
}

function drawHookedFish(t) {
  if (state.mode !== 'reel' || !state.reel) return;
  const r = state.reel;
  const len = fishDrawLength(r.cm);
  const nearSurface = r.distance < 0.3;
  drawFish(ctx, r.species, r.fishX, r.fishY, len, t, {
    dir: -1,
    flop: nearSurface ? 0.75 : 0.3,
    glow: r.species.rarity >= 3 ? 0.8 : 0.25,
    tilt: Math.sin(t * 2.4) * 0.1,
  });
  if (nearSurface) {
    ctx.strokeStyle = 'rgba(220,242,255,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.fishX, WATER_Y + 3, len * 0.55 + Math.sin(t * 9) * 6, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function render() {
  const t = state.time;
  const pal = paletteAt(state.phaseT);
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0a1024';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);

  drawSky(ctx, pal, t);
  drawShore(ctx, pal, t, state.weather);
  drawWater(ctx, pal, t, state.weather, state.legendary.active ? 0.8 + Math.sin(t * 2.4) * 0.2 : 0);
  drawSwimmers(t);
  drawFloatingLanterns(ctx, t, state.weather);
  const activeZone = state.mode === 'reel' && state.reel ? state.reel.zone
    : state.bobber ? zoneOfX(state.bobber.x) : zoneOfX(state.aimX);
  if (state.mode !== 'title') drawZoneBuoys(ctx, t, activeZone, ZONE_NAMES);
  drawWeather(ctx, state.weather, t);

  const pose = rodPose();
  const tip = drawDockAndAngler(ctx, pal, t, { ...pose, lanternLevel: state.upgrades.lantern });
  drawLine(tip);
  drawHookedFish(t);
  particles.draw(ctx);
  drawFireflies(ctx, pal, t, 16 + state.upgrades.lantern * 8);

  buttons = [];
  if (state.mode !== 'title') {
    drawTopBar(ctx, state, t);
    if (!state.overlay && state.mode !== 'catchcard' && state.mode !== 'end') drawQuests(ctx, state);
    drawBottomBar(ctx, state, buttons);
    drawAimAndPower(ctx, state, t);
    drawBobberAndBite(ctx, state, t);
    drawReelMeters(ctx, state, t);
    drawMessages(ctx, state, t);
  }
  if (state.mode === 'title') drawTitle(ctx, state, buttons, t);
  if (state.mode === 'catchcard') drawCatchCard(ctx, state, buttons, t);
  if (state.overlay === 'shop') drawShop(ctx, state, buttons, t);
  if (state.overlay === 'journal') drawJournal(ctx, state, buttons, t);
  if (state.overlay === 'help') drawHelp(ctx, state, buttons);
  if (state.overlay === 'pause') drawPause(ctx, state, buttons);
  if (state.mode === 'end') drawEnd(ctx, state, buttons, t);
}

function drainEvents() {
  for (const ev of state.events) {
    switch (ev.type) {
      case 'cast': audio.castWhoosh(); break;
      case 'plip': audio.plip(); particles.splash(ev.x, WATER_Y, 0.7); break;
      case 'fakebite': audio.fakeBite(); particles.ripple(ev.x, WATER_Y, 0.55); break;
      case 'bite': audio.bite(); particles.splash(ev.x, WATER_Y, 1.15); break;
      case 'hook': audio.hook(ev.perfect); particles.splash(ev.x, WATER_Y, 1.3); break;
      case 'reelclick': audio.reelClick(); break;
      case 'splash': audio.splash(ev.power); particles.splash(ev.x, WATER_Y, ev.power); break;
      case 'snap': audio.snap(); break;
      case 'escape': audio.escape(); break;
      case 'catch':
        audio.catchChime(ev.rarity);
        particles.sparkle(ev.x, ev.y, ev.rarity >= 4 ? '#ffd166' : '#ffe9b8', ev.rarity >= 3 ? 34 : 20);
        particles.splash(430, WATER_Y, 1.2);
        break;
      case 'quest': audio.questDone(); break;
      case 'buy': audio.buy(); break;
      case 'denied': audio.denied(); break;
      case 'legendary': audio.legendary(); break;
      case 'click': audio.coin(); break;
      default: break;
    }
  }
  state.events.length = 0;
}

let last = performance.now();
let statusTimer = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  input.held = pointerHeld || spaceHeld;
  if (!shot) {
    updateGame(state, dt, input);
  } else {
    state.time += dt;
    // Showcase states breathe (water, fireflies) but never advance.
    if (shot === 'play') particles.ripple(762, WATER_Y, 0.9);
  }
  input.pressed = false;
  particles.update(dt);
  drainEvents();
  audio.ambience(dt, Math.sin(state.phaseT * Math.PI));
  render();

  statusTimer -= dt;
  if (statusTimer <= 0) {
    statusTimer = 1.2;
    statusEl.textContent = `Lanterntide. ${state.coins} coins. Mode ${state.mode}. ${Object.keys(state.journal).length} species found.`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Handle for automated smoke tests; harmless in play.
window.__lanterntide = { state, applyAction, audio };
