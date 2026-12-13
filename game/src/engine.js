// Lanterntide engine: the night's state machine. Aim and charge a cast,
// watch the bobber through fake bites, strike on the real one, then read
// the fish's fight — surge, dive or zigzag — holding and easing against
// the tension meter. Coins, combo, quests, the shop, the journal, weather,
// the turning night and the legendary stirring all live here; drawing and
// sound are other files' jobs, fed by state.events.

import { SPECIES, BAITS, UPGRADES, QUEST_POOL, ZONE_NAMES, pickSpecies, rollSize, fishValue } from './species.js';
import { WATER_Y, ZONES, phaseName } from './scenery.js';

export const GOAL_COINS = 600;
export const NIGHT_SECONDS = 480; // 18:00 dusk to 06:00 dawn in eight minutes
const WEATHERS = ['clear', 'breeze', 'mist', 'rain'];
export const WEATHER_LABEL = { clear: 'Clear', breeze: 'Breeze', mist: 'Mist', rain: 'Rain' };

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGame(seed = 1) {
  const rng = mulberry32(seed * 2654435761);
  const state = {
    rng,
    mode: 'title', // title | aim | charge | castfly | wait | bite | reel | catchcard | end
    overlay: null, // null | shop | journal | pause | help
    time: 0,
    phaseT: 0.04,
    weather: 'clear',
    weatherTimer: 75,
    coins: 40,
    baitIdx: 0,
    upgrades: { rod: 0, reel: 0, line: 0, baitbox: 0, lantern: 0, creel: 0 },
    journal: {}, // speciesId -> { count, best }
    log: [], // recent catches, newest first
    combo: 0,
    bestCombo: 0,
    quests: [],
    aimX: 820,
    power: 0,
    cast: null,
    bobber: null,
    wait: null,
    bite: null,
    reel: null,
    catchInfo: null,
    swimmers: [],
    legendary: { active: false, timer: 0, nextIn: 95 + rng() * 60 },
    message: null, // { text, sub, until }
    toasts: [], // { text, color, born }
    events: [], // sound/particle cues for main.js: { type, ... }
    stats: { casts: 0, catches: 0, perfects: 0, snaps: 0, escapes: 0, spooks: 0, questsDone: 0, biggest: 0 },
    hintStage: 0,
    muted: false,
    grade: null,
  };
  state.quests = drawQuests(state, 3);
  seedSwimmers(state);
  return state;
}

function drawQuests(state, n) {
  const pool = [...QUEST_POOL];
  const out = [];
  while (out.length < n && pool.length) {
    const i = Math.floor(state.rng() * pool.length);
    const q = pool.splice(i, 1)[0];
    out.push({ ...q, progress: 0, seen: new Set() });
  }
  return out;
}

/** Ambient fish drifting under the surface, one or two per zone. */
function seedSwimmers(state) {
  state.swimmers = [];
  for (let zone = 0; zone < 3; zone++) {
    for (let i = 0; i < 3; i++) spawnSwimmer(state, zone);
  }
}

function spawnSwimmer(state, zone) {
  const phase = phaseName(state.phaseT);
  const candidates = SPECIES.filter((s) => s.zone === zone && s.rarity <= 2);
  const species = candidates[Math.floor(state.rng() * candidates.length)] ?? SPECIES[0];
  const z = ZONES[zone];
  state.swimmers.push({
    species,
    zone,
    x: z.x0 + 40 + state.rng() * (z.x1 - z.x0 - 80),
    y: WATER_Y + 70 + state.rng() * 150 + (phase === 'night' ? 10 : 0),
    dir: state.rng() < 0.5 ? -1 : 1,
    speed: 14 + state.rng() * 26,
    len: 42 + state.rng() * 38 + species.rarity * 8,
    wobble: state.rng() * Math.PI * 2,
  });
}

export function zoneOfX(x) {
  if (x < ZONES[1].x0) return 0;
  if (x < ZONES[2].x0) return 1;
  return 2;
}

export function tensionCap(state) {
  return 100 + state.upgrades.line * 22;
}
export function comboCap(state) {
  return 5 + (state.upgrades.creel >= 2 ? 1 : 0);
}
export function comboMultiplier(state) {
  return 1 + Math.min(state.combo, comboCap(state)) * 0.15;
}

function say(state, text, sub = '', seconds = 3.2) {
  state.message = { text, sub, until: state.time + seconds };
}
function toast(state, text, color = '#ffe3a8') {
  state.toasts.push({ text, color, born: state.time });
  if (state.toasts.length > 4) state.toasts.shift();
}
function emit(state, type, data = {}) {
  state.events.push({ type, ...data });
}

export function startNight(state) {
  state.mode = 'aim';
  say(state, 'Dusk on Lanterntide', `Earn ${GOAL_COINS} coins before dawn. Aim with the mouse, hold to charge, release to cast.`, 5);
  emit(state, 'start');
}

/** Shop / journal / pause / bait / restart actions from buttons and keys. */
export function applyAction(state, action) {
  if (action === 'start' && state.mode === 'title') { startNight(state); return; }
  if (action === 'restart') {
    const fresh = createGame(Math.floor(Math.random() * 1e9));
    Object.assign(state, fresh);
    startNight(state);
    return;
  }
  if (action.startsWith('bait:')) {
    if (state.mode === 'aim' || state.mode === 'title') {
      state.baitIdx = Number(action.slice(5));
      emit(state, 'click');
    }
    return;
  }
  if (action === 'shop' || action === 'journal' || action === 'help') {
    if (['aim', 'title', 'catchcard'].includes(state.mode)) {
      state.overlay = state.overlay === action ? null : action;
      emit(state, 'click');
    }
    return;
  }
  if (action === 'pause') {
    if (state.mode !== 'title' && state.mode !== 'end') {
      state.overlay = state.overlay === 'pause' ? null : 'pause';
    }
    return;
  }
  if (action === 'close') { state.overlay = null; return; }
  if (action.startsWith('buy:')) {
    const id = action.slice(4);
    const item = UPGRADES.find((u) => u.id === id);
    const level = state.upgrades[id];
    if (!item || level >= 3) return;
    const cost = item.costs[level];
    if (state.coins < cost) { emit(state, 'denied'); toast(state, 'Not enough coins', '#f2a0a0'); return; }
    state.coins -= cost;
    state.upgrades[id] = level + 1;
    emit(state, 'buy');
    toast(state, `${item.name} → Lv ${level + 1}`, '#a8e8b8');
  }
}

/** The fish's pull right now, by fight pattern and remaining stamina. */
export function fishPull(reel) {
  const t = reel.t;
  let pull;
  switch (reel.species.fight) {
    case 'surge': pull = 0.38 + Math.pow(Math.max(0, Math.sin(t * 0.95 + reel.phase)), 3) * 1.65; break;
    case 'dive': pull = 1.02 + Math.sin(t * 0.55 + reel.phase) * 0.3; break;
    case 'zigzag': pull = 0.72 + Math.sin(t * 2.7 + reel.phase) * 0.55; break;
    default: pull = 0.48 + Math.sin(t * 1.1 + reel.phase) * 0.2;
  }
  return pull * reel.species.power * (0.42 + 0.58 * reel.stamina);
}

function beginWait(state) {
  const bait = BAITS[state.baitIdx];
  const zone = zoneOfX(state.bobber.x);
  const biteScale = 1 / (bait.biteRate * (1 + state.upgrades.baitbox * 0.16));
  const perfectBonus = state.cast.perfect ? 0.55 : 1;
  const biteIn = (2.6 + state.rng() * 5.5) * biteScale * perfectBonus;
  state.wait = {
    t: 0,
    biteAt: biteIn,
    fakeAt: biteIn > 3.4 && state.rng() < 0.62 ? 1.2 + state.rng() * (biteIn - 2) : Infinity,
    fakeUntil: 0,
    zone,
  };
  state.mode = 'wait';
  if (state.hintStage === 1) state.hintStage = 2;
}

function strikeBite(state) {
  const zone = state.wait.zone;
  const species = pickSpecies({
    zone,
    phase: phaseName(state.phaseT),
    weather: state.weather,
    bait: BAITS[state.baitIdx],
    rareBonus: state.upgrades.baitbox * 0.14 + (phaseName(state.phaseT) === 'night' ? state.upgrades.lantern * 0.16 : 0),
    legendaryEvent: state.legendary.active && zone === 2,
    rng: state.rng,
  });
  state.bite = { t: 0, window: 0.9, species, zone };
  state.mode = 'bite';
  emit(state, 'bite', { x: state.bobber.x, y: WATER_Y });
}

function hookFish(state, perfect) {
  const { species, zone } = state.bite;
  const { cm, sizeT } = rollSize(species, state.rng);
  state.reel = {
    species, cm, sizeT, zone, perfect,
    t: 0,
    distance: Math.min(1, Math.max(0.42, (state.bobber.x - 400) / 820)),
    tension: 42,
    stamina: perfect ? 0.68 : 1,
    slackTime: 0,
    phase: state.rng() * Math.PI * 2,
    fishX: state.bobber.x,
    fishY: WATER_Y + 90,
    clickTimer: 0,
    splashTimer: 0,
  };
  state.bite = null;
  state.mode = 'reel';
  if (perfect) {
    state.stats.perfects++;
    toast(state, 'PERFECT HOOK! Fish starts tired', '#ffd166');
    progressQuests(state, 'perfect');
  }
  emit(state, 'hook', { perfect, x: state.bobber.x, y: WATER_Y });
  if (state.hintStage === 2) state.hintStage = 3;
}

function loseFish(state, why) {
  const bait = BAITS[state.baitIdx];
  if (why === 'spook') {
    state.stats.spooks++;
    say(state, 'Spooked it!', bait.comboKeep ? 'Corn Pearl saves your combo.' : 'That was only a nibble. Combo lost.', 2.4);
    emit(state, 'escape');
  } else if (why === 'snap') {
    state.stats.snaps++;
    say(state, 'The line snapped!', 'Ease off when the tension needle climbs into the red.', 2.8);
    emit(state, 'snap');
  } else if (why === 'slack') {
    state.stats.escapes++;
    say(state, 'It shook the hook…', 'Keep some tension on the line — slack lets fish escape.', 2.8);
    emit(state, 'escape');
  } else if (why === 'missed') {
    say(state, 'Too slow — it took the bait.', 'Strike the moment the bobber plunges.', 2.4);
    emit(state, 'escape');
  }
  if (!bait.comboKeep || why !== 'spook') state.combo = 0;
  state.reel = null;
  state.bite = null;
  state.wait = null;
  state.bobber = null;
  state.mode = 'aim';
}

function landCatch(state) {
  const r = state.reel;
  const base = fishValue(r.species, r.sizeT);
  const comboMult = comboMultiplier(state);
  const creelMult = 1 + state.upgrades.creel * 0.12;
  const perfectBonus = r.perfect ? 1.25 : 1;
  const coins = Math.round(base * comboMult * creelMult * perfectBonus);
  state.coins += coins;
  state.combo = Math.min(state.combo + 1, comboCap(state));
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  state.stats.catches++;
  state.stats.biggest = Math.max(state.stats.biggest, r.cm);
  const entry = state.journal[r.species.id] ?? { count: 0, best: 0 };
  const isNew = entry.count === 0;
  entry.count++;
  entry.best = Math.max(entry.best, r.cm);
  state.journal[r.species.id] = entry;
  state.log.unshift({ species: r.species, cm: r.cm, coins, when: clockLabel(state) });
  if (state.log.length > 8) state.log.pop();
  state.catchInfo = {
    species: r.species, cm: r.cm, sizeT: r.sizeT, coins, base,
    combo: state.combo, comboMult, perfect: r.perfect, isNew,
    weightKg: Math.round(Math.pow(r.cm / 100, 3) * 11 * 10) / 10,
    zone: r.zone,
  };
  state.reel = null;
  state.bobber = null;
  state.mode = 'catchcard';
  emit(state, 'catch', { rarity: r.species.rarity, x: 430, y: WATER_Y - 40 });
  if (state.hintStage === 3) state.hintStage = 4;

  progressQuests(state, 'catch', r);
  if (state.combo >= 3) progressQuests(state, 'combo');
}

function progressQuests(state, kind, reel = null) {
  for (const q of [...state.quests]) {
    let advanced = false;
    if (kind === 'catch' && reel) {
      if (q.kind === 'variety' && !q.seen.has(reel.species.id)) { q.seen.add(reel.species.id); q.progress = q.seen.size; advanced = true; }
      else if (q.kind === 'rare' && reel.species.rarity >= 2) { q.progress++; advanced = true; }
      else if (q.kind === 'epic' && reel.species.rarity >= 3) { q.progress++; advanced = true; }
      else if (q.kind === 'deep' && reel.zone === 2) { q.progress++; advanced = true; }
      else if (q.kind === 'shallows' && reel.zone === 0) { q.progress++; advanced = true; }
      else if (q.kind === 'big' && reel.cm > 50) { q.progress++; advanced = true; }
      else if (q.kind === 'night' && phaseName(state.phaseT) === 'night') { q.progress++; advanced = true; }
      else if (q.kind === 'streak') { q.progress = state.combo; advanced = true; }
    } else if (kind === 'perfect' && q.kind === 'perfect') { q.progress++; advanced = true; }
    else if (kind === 'combo' && q.kind === 'combo') { q.progress = Math.max(q.progress, state.combo); advanced = true; }

    if (advanced && q.progress >= q.need) {
      state.coins += q.reward;
      state.stats.questsDone++;
      toast(state, `Quest done: ${q.text}  +${q.reward} coins`, '#a8e8b8');
      emit(state, 'quest');
      const idx = state.quests.indexOf(q);
      const fresh = drawQuests(state, 1)[0];
      if (fresh) state.quests[idx] = fresh;
      else state.quests.splice(idx, 1);
    }
  }
}

export function clockLabel(state) {
  const mins = 18 * 60 + state.phaseT * 12 * 60;
  const h = Math.floor(mins / 60) % 24;
  const m = Math.floor(mins % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function endNight(state) {
  state.mode = 'end';
  state.overlay = null;
  const species = Object.keys(state.journal).length;
  const score = state.coins + species * 18 + state.stats.questsDone * 25 + state.bestCombo * 12;
  state.grade = score >= 980 ? 'S' : score >= 760 ? 'A' : score >= 540 ? 'B' : 'C';
  state.finalScore = score;
  emit(state, 'end');
}

/**
 * Advance the night. input: { held, pressed, aimX } — held/pressed are the
 * cast/reel button (mouse, touch or Space), aimX the pointer's lake x.
 */
export function updateGame(state, dt, input) {
  state.time += dt;
  state.toasts = state.toasts.filter((t) => state.time - t.born < 4.2);
  updateSwimmers(state, dt);

  if (state.mode === 'title' || state.mode === 'end' || state.overlay) return;

  // The night turns; weather drifts; legendaries stir.
  state.phaseT = Math.min(1, state.phaseT + dt / NIGHT_SECONDS);
  state.weatherTimer -= dt;
  if (state.weatherTimer <= 0) {
    state.weatherTimer = 65 + state.rng() * 45;
    const next = WEATHERS[Math.floor(state.rng() * WEATHERS.length)];
    if (next !== state.weather) {
      state.weather = next;
      toast(state, `Weather turns: ${WEATHER_LABEL[next]}`, '#bcd8f2');
    }
  }
  const leg = state.legendary;
  if (leg.active) {
    leg.timer -= dt;
    if (leg.timer <= 0) { leg.active = false; leg.nextIn = 110 + state.rng() * 70; }
  } else if (phaseName(state.phaseT) === 'night') {
    leg.nextIn -= dt;
    if (leg.nextIn <= 0) {
      leg.active = true;
      leg.timer = 38;
      say(state, 'The deep water glows…', 'Something legendary is feeding in The Deep. Cast far, now!', 4.5);
      emit(state, 'legendary');
    }
  }
  if (state.phaseT >= 1 && state.mode !== 'reel' && state.mode !== 'catchcard') {
    endNight(state);
    return;
  }

  switch (state.mode) {
    case 'aim': {
      state.aimX = Math.max(ZONES[0].x0 + 8, Math.min(ZONES[2].x1 - 8, input.aimX));
      if (input.pressed) {
        state.mode = 'charge';
        state.power = 0;
        state.powerDir = 1;
      }
      break;
    }
    case 'charge': {
      state.aimX = Math.max(ZONES[0].x0 + 8, Math.min(ZONES[2].x1 - 8, input.aimX));
      state.power += state.powerDir * dt * 1.15;
      if (state.power >= 1) { state.power = 1; state.powerDir = -1; }
      if (state.power <= 0) { state.power = 0; state.powerDir = 1; }
      if (!input.held) launchCast(state);
      break;
    }
    case 'castfly': {
      const c = state.cast;
      c.t += dt / c.flightTime;
      const t = Math.min(1, c.t);
      c.x = c.fromX + (c.toX - c.fromX) * t;
      c.y = c.fromY + (WATER_Y - c.fromY) * t - Math.sin(t * Math.PI) * c.arc;
      if (c.t >= 1) {
        state.bobber = { x: c.toX, dip: 0 };
        emit(state, 'plip', { x: c.toX, y: WATER_Y });
        if (c.perfect) toast(state, 'Perfect cast — right in the ring!', '#ffd166');
        beginWait(state);
      }
      break;
    }
    case 'wait': {
      const w = state.wait;
      w.t += dt;
      const faking = w.t >= w.fakeAt && w.t < w.fakeAt + 0.55;
      if (faking && !w.fakeAnnounced) { w.fakeAnnounced = true; emit(state, 'fakebite', { x: state.bobber.x, y: WATER_Y }); }
      state.bobber.dip = faking ? Math.sin((w.t - w.fakeAt) / 0.55 * Math.PI) * 7 : Math.sin(state.time * 2.1) * 1.6;
      if (input.pressed) {
        if (faking) loseFish(state, 'spook');
        else {
          // Impatient reel-in: bring the empty line back, no penalty.
          state.wait = null;
          state.bobber = null;
          state.mode = 'aim';
          toast(state, 'Reeled in empty', '#bcd8f2');
        }
        break;
      }
      if (w.t >= w.biteAt) strikeBite(state);
      break;
    }
    case 'bite': {
      const b = state.bite;
      b.t += dt;
      state.bobber.dip = 16 + Math.sin(state.time * 26) * 3;
      if (input.pressed) {
        hookFish(state, b.t <= 0.34);
      } else if (b.t > b.window) {
        loseFish(state, 'missed');
      }
      break;
    }
    case 'reel': {
      updateReel(state, dt, input);
      break;
    }
    case 'catchcard': {
      if (input.pressed) {
        state.catchInfo = null;
        state.mode = state.phaseT >= 1 ? 'end' : 'aim';
        if (state.mode === 'end') endNight(state);
      }
      break;
    }
    default:
      break;
  }
}

function launchCast(state) {
  const reach = 0.62 + state.power * 0.5 + state.upgrades.rod * 0.035;
  const wanted = state.aimX;
  const landed = 400 + (wanted - 400) * reach + (state.rng() - 0.5) * 14;
  const toX = Math.max(ZONES[0].x0 + 6, Math.min(ZONES[2].x1 - 6, landed));
  const ringHalf = 26 + state.upgrades.rod * 13;
  state.cast = {
    fromX: 486, fromY: WATER_Y - 218,
    toX, x: 486, y: WATER_Y - 218,
    t: 0,
    flightTime: 0.55 + Math.abs(toX - 486) / 1400,
    arc: 90 + state.power * 130,
    perfect: Math.abs(toX - wanted) <= ringHalf,
    wantedX: wanted,
    ringHalf,
  };
  state.stats.casts++;
  state.mode = 'castfly';
  emit(state, 'cast');
  if (state.hintStage === 0) state.hintStage = 1;
}

function updateReel(state, dt, input) {
  const r = state.reel;
  r.t += dt;
  const pull = fishPull(r);
  const cap = tensionCap(state);
  const reelSpeed = 0.145 * (1 + state.upgrades.reel * 0.18);

  if (input.held) {
    r.tension += (17 + pull * 34) * dt;
    const inGreen = r.tension > cap * 0.3 && r.tension < cap * 0.82;
    r.distance -= reelSpeed * (inGreen ? 1.12 : 0.62) * dt * (1.25 - r.species.power * 0.16);
    if (inGreen) r.stamina = Math.max(0, r.stamina - dt * (0.055 + pull * 0.03));
    r.clickTimer -= dt;
    if (r.clickTimer <= 0) { r.clickTimer = 0.09; emit(state, 'reelclick'); }
  } else {
    r.tension -= 58 * dt;
    r.distance += pull * 0.028 * dt;
  }
  r.tension = Math.max(0, r.tension);
  r.distance = Math.min(1.04, r.distance);

  if (r.tension >= cap) { loseFish(state, 'snap'); return; }
  if (r.tension < 7) {
    r.slackTime += dt;
    if (r.slackTime > 2.3) { loseFish(state, 'slack'); return; }
  } else {
    r.slackTime = Math.max(0, r.slackTime - dt * 2);
  }
  if (r.distance <= 0.015) { landCatch(state); return; }

  // Where the fish is in the water, for the painter.
  const dockEdge = 412;
  r.fishX = dockEdge + (state.bobber.x - dockEdge) * r.distance;
  const depthByFight = r.species.fight === 'dive' ? 150 : r.species.fight === 'zigzag' ? 92 : 112;
  r.fishY = WATER_Y + depthByFight
    + Math.sin(r.t * (r.species.fight === 'zigzag' ? 3.4 : 1.6) + r.phase) * 30
    - (1 - r.distance) * 46;
  r.fishY = Math.max(WATER_Y + 26, Math.min(WATER_Y + 205, r.fishY));
  if (r.distance < 0.3) {
    r.splashTimer -= dt;
    if (r.splashTimer <= 0) {
      r.splashTimer = 0.34 + state.rng() * 0.3;
      emit(state, 'splash', { x: r.fishX, y: WATER_Y, power: 0.8 + r.species.power * 0.3 });
    }
  }
}

function updateSwimmers(state, dt) {
  const bobberX = state.bobber?.x;
  for (const s of state.swimmers) {
    s.wobble += dt;
    let vx = s.dir * s.speed;
    // A curious swimmer drifts toward a waiting bobber — the bite telegraph.
    if ((state.mode === 'wait' || state.mode === 'bite') && bobberX && Math.abs(s.x - bobberX) < 210 && s.zone === zoneOfX(bobberX)) {
      vx = Math.sign(bobberX - s.x) * 34;
      s.dir = Math.sign(bobberX - s.x) || s.dir;
      s.y += ((WATER_Y + 58) - s.y) * dt * 0.8;
    } else {
      s.y += Math.sin(s.wobble * 0.9) * 7 * dt;
    }
    s.x += vx * dt;
    const z = ZONES[s.zone];
    if (s.x < z.x0 + 34) { s.x = z.x0 + 34; s.dir = 1; }
    if (s.x > z.x1 - 34) { s.x = z.x1 - 34; s.dir = -1; }
    s.y = Math.max(WATER_Y + 44, Math.min(WATER_Y + 212, s.y));
  }
}

/** Deterministic showcase states for screenshots (?shot=...). */
export function applyShot(state, shot) {
  state.hintStage = 4;
  state.coins = 385;
  state.upgrades = { rod: 1, reel: 1, line: 1, baitbox: 0, lantern: 1, creel: 1 };
  state.combo = 3;
  state.bestCombo = 4;
  state.stats = { casts: 21, catches: 14, perfects: 5, snaps: 1, escapes: 1, spooks: 2, questsDone: 3, biggest: 88.4 };
  const caught = [
    ['minnow', 5, 11.2], ['perch', 4, 24.6], ['roach', 3, 27.1], ['bream', 2, 38.2],
    ['tench', 2, 34.8], ['chub', 2, 41.3], ['pike', 1, 72.5], ['trout', 1, 47.9],
    ['catfish', 1, 88.4], ['koi', 1, 49.2], ['dace', 3, 22.4], ['eel', 1, 61.7],
  ];
  for (const [id, count, best] of caught) state.journal[id] = { count, best };
  state.log = [
    { species: SPECIES.find((s) => s.id === 'catfish'), cm: 88.4, coins: 118, when: '23:41' },
    { species: SPECIES.find((s) => s.id === 'pike'), cm: 72.5, coins: 84, when: '23:18' },
    { species: SPECIES.find((s) => s.id === 'koi'), cm: 49.2, coins: 96, when: '22:57' },
    { species: SPECIES.find((s) => s.id === 'trout'), cm: 47.9, coins: 79, when: '22:31' },
  ];
  state.quests = [
    { ...QUEST_POOL[1], progress: 0, seen: new Set() },
    { ...QUEST_POOL[3], progress: 1, seen: new Set() },
    { ...QUEST_POOL[4], progress: 1, seen: new Set() },
  ];

  if (shot === 'cover') {
    state.mode = 'title';
    state.phaseT = 0.1;
    state.weather = 'mist';
  } else if (shot === 'play') {
    state.mode = 'reel';
    state.phaseT = 0.46;
    state.weather = 'clear';
    state.legendary.active = true;
    state.legendary.timer = 30;
    state.bobber = { x: 1085, dip: 14 };
    const species = SPECIES.find((s) => s.id === 'ghostcarp');
    state.reel = {
      species, cm: 81.6, sizeT: 0.66, zone: 2, perfect: true, t: 4.2,
      distance: 0.52, tension: 74, stamina: 0.46, slackTime: 0,
      phase: 1.2, fishX: 762, fishY: WATER_Y + 96, clickTimer: 0, splashTimer: 9,
    };
    state.message = { text: 'Ghost Carp — it surges!', sub: 'Hold to reel in the green. Ease off in the red.', until: state.time + 99 };
  } else if (shot === 'catch') {
    state.mode = 'catchcard';
    state.phaseT = 0.62;
    state.weather = 'clear';
    const species = SPECIES.find((s) => s.id === 'moonfish');
    state.journal.moonfish = { count: 1, best: 96.3 };
    state.catchInfo = {
      species, cm: 96.3, sizeT: 0.66, coins: 512, base: 372, combo: 4,
      comboMult: 1.6, perfect: true, isNew: true, weightKg: 9.8, zone: 2,
    };
    state.coins = 897;
  } else if (shot === 'shop') {
    state.mode = 'aim';
    state.overlay = 'shop';
    state.phaseT = 0.3;
    state.weather = 'breeze';
    state.aimX = 820;
  }
  return state;
}

export { ZONE_NAMES };
