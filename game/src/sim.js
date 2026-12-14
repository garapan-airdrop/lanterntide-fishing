// sim.js — pure game logic: encounter odds, sizes, variants, the fight
// model, quest/achievement evaluation, cup simulation and final grading.
// No DOM, no canvas: tests/smoke.mjs drives this file directly in Node.

import { SPECIES, SPECIES_BY_ID, RARITY_WEIGHT } from './data-species.js';
import { BAIT_BY_ID, LURE_BY_ID, WEATHERS, WEATHER_FLOW, GEAR, seasonForDay } from './data-world.js';
import { NPCS, RIVALS, ACHIEVEMENTS, DAILY_EVENTS } from './data-story.js';
import { clamp, lerp } from './rng.js';
import { absMin, CAMPAIGN_DAYS } from './save.js';

// ---------- time of day ----------
export function timeBand(clockMin) {
  const h = clockMin / 60;
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17.5) return 'day';
  if (h >= 17.5 && h < 20.5) return 'dusk';
  return 'night';
}
// 0 = deep night, 1 = midday; drives sky blending in the painter.
export function daylight(clockMin) {
  const h = clockMin / 60;
  if (h < 5 || h > 21) return 0;
  if (h < 7.5) return (h - 5) / 2.5;
  if (h > 18.5) return 1 - (h - 18.5) / 2.5;
  return 1;
}

export function eventMods(state) {
  const ev = DAILY_EVENTS.find((e) => e.id === state.eventId);
  return ev ? ev.mods : {};
}
export function buffActive(state, buffId) {
  return (state.buffs[buffId] || 0) > absMin(state);
}

// ---------- encounter odds ----------
// Weight of one species for a cast in the current conditions. Zero means
// "cannot bite here now" (wrong water, or a legendary outside its omen).
export function speciesWeight(state, sp, depth) {
  if (!sp.homes.includes(state.locationId)) return 0;
  if (sp.rarity === 'boss') return 0; // bosses arrive by challenge, not by roll
  const band = timeBand(state.clockMin);
  const season = seasonForDay(state.day).id;
  const mods = eventMods(state);
  let w = RARITY_WEIGHT[sp.rarity];

  const timeOk = sp.times.includes(band) || (mods.duskAlways && sp.times.includes('dusk'));
  const weatherOk = sp.weather.includes(state.weather);
  const seasonOk = sp.seasons.includes(season);
  const depthOk = sp.depth === depth;

  if (sp.rarity === 'legendary' || sp.rarity === 'mythic') {
    // Omens are exact: every condition must line up, then it is merely rare.
    if (!timeOk || !weatherOk || !seasonOk || !depthOk) return 0;
    w *= 1.0;
  } else {
    w *= timeOk ? 1.6 : 0.22;
    w *= weatherOk ? 1.45 : 0.65;
    w *= seasonOk ? 1.3 : 0.45;
    w *= depthOk ? 1.9 : 0.28;
  }

  // Bait steering: tags nudge matching species, rarityBoost lifts rare+.
  const bait = BAIT_BY_ID[state.baitId];
  const lure = LURE_BY_ID[state.lureId];
  const rarePlus = ['rare', 'epic', 'legendary', 'mythic'].includes(sp.rarity);
  if (rarePlus) w *= bait.rarityBoost * lure.rarityBoost;
  const tags = bait.tags;
  if (tags.includes('night') && sp.times.includes('night')) w *= 1.5;
  if (tags.includes('deep') && sp.depth === 'deep') w *= 1.5;
  if (tags.includes('surface') && sp.depth === 'shallow') w *= 1.5;
  if (tags.includes('predator') && ['surge', 'dive'].includes(sp.pattern)) w *= 1.45;
  if (tags.includes('salt') && ['estuary', 'saltpier', 'lagoon'].includes(state.locationId)) w *= 1.2;
  if (tags.includes('fresh') && ['lantern', 'tarn', 'mangrove'].includes(state.locationId)) w *= 1.2;
  if (tags.includes('rare') && rarePlus) w *= 1.4;

  if (rarePlus && mods.rareBoost) w *= mods.rareBoost;
  if (rarePlus && buffActive(state, 'luck')) w *= 1.35;
  if (rarePlus && buffActive(state, 'fortune')) w *= 1.2;
  // Perfect casts calm the water for better fish.
  if (state._perfectCast && rarePlus) w *= 1.5;
  return w;
}

export function rollSpecies(state, rng, depth) {
  const rows = [];
  for (const sp of SPECIES) {
    const w = speciesWeight(state, sp, depth);
    if (w > 0) rows.push({ sp, w });
  }
  const picked = rng.weighted(rows);
  return picked ? picked.sp : SPECIES[0];
}

// ---------- size, variant, value ----------
export function rollCatch(state, rng, sp) {
  const t = Math.pow(rng.bell(), 1.35); // big fish are rarer than small
  const kg = +(sp.kgMin + (sp.kgMax - sp.kgMin) * t).toFixed(2);
  const cm = Math.round(14 + Math.cbrt(kg) * 26 + rng.range(-3, 3));
  const mods = eventMods(state);
  const lure = LURE_BY_ID[state.lureId];
  let shinyP = 1 / 110;
  if (mods.shinyBoost) shinyP *= mods.shinyBoost;
  if (lure.id === 'prism') shinyP *= 1.8;
  let variant = 'normal';
  if (rng.chance(shinyP / 6)) variant = 'prismatic';
  else if (rng.chance(shinyP)) variant = 'shiny';
  const sizeFrac = (kg - sp.kgMin) / Math.max(0.01, sp.kgMax - sp.kgMin);
  let value = sp.value * (0.55 + sizeFrac * 1.5);
  if (variant === 'shiny') value *= 3;
  if (variant === 'prismatic') value *= 8;
  return { speciesId: sp.id, kg, cm, variant, value: Math.max(1, Math.round(value)) };
}

export function salePrice(state, fish) {
  let v = fish.value;
  const mods = eventMods(state);
  if (mods.priceBoost) v *= mods.priceBoost;
  if (buffActive(state, 'fortune')) v *= 1.5;
  if (state.gear.boat >= 4) v *= 1.1; // Atlas Schooner prestige
  return Math.max(1, Math.round(v));
}

// ---------- bite timing ----------
export function bitePlan(state, rng, depth) {
  const bait = BAIT_BY_ID[state.baitId];
  const weather = WEATHERS[state.weather];
  const mods = eventMods(state);
  let mean = 7.5 / (bait.biteSpeed * weather.bite);
  if (depth === 'deep') mean *= 1.45;
  if (depth === 'shallow') mean *= 0.8;
  if (mods.biteBoost) mean /= mods.biteBoost;
  if (state._perfectCast) mean *= 0.75;
  const waitSec = clamp(rng.range(mean * 0.35, mean * 1.7), 1.6, 22);
  let fakeP = 0.38;
  if (mods.fakeBoost) fakeP = Math.min(0.75, fakeP * mods.fakeBoost);
  const fakes = [];
  if (rng.chance(fakeP)) fakes.push(waitSec * rng.range(0.3, 0.6));
  if (rng.chance(fakeP * 0.45)) fakes.push(waitSec * rng.range(0.62, 0.88));
  return { waitSec, fakes: fakes.sort((a, b) => a - b) };
}

// Hook grading by reaction time after the plunge.
export function hookGrade(reactionSec) {
  if (reactionSec <= 0.28) return 'perfect';
  if (reactionSec <= 0.65) return 'good';
  if (reactionSec <= 1.15) return 'late';
  return 'missed';
}

// ---------- the fight ----------
// A fish has stamina and distance. Reeling pulls it closer and drains
// stamina but raises tension; the fish's pattern pushes back in phases.
// Tension in the green zone is safe; pinned high snaps the line, pinned
// low lets it slip the hook. Skills: burst (Q) and steady (E).
export class Fight {
  constructor(state, rng, sp, fish, grade) {
    this.rng = rng;
    this.sp = sp;
    this.fish = fish;
    this.grade = grade;
    const sizeFrac = clamp((fish.kg - sp.kgMin) / Math.max(0.01, sp.kgMax - sp.kgMin), 0, 1);
    const rarityPower = { common: 0.72, uncommon: 0.95, rare: 1.25, epic: 1.68, legendary: 2.05, mythic: 2.4, boss: 2.55 }[sp.rarity];
    this.power = rarityPower * (0.75 + sizeFrac * 0.7);
    if (state._perfectCast) this.power *= 0.92;
    const weather = WEATHERS[state.weather];
    const mods = eventMods(state);
    this.weatherFight = weather.fight * (mods.calmBoost || 1);
    if (buffActive(state, 'calm')) this.weatherFight *= 0.72;
    const lure = LURE_BY_ID[state.lureId];
    this.calmFactor = lure.fightCalm;

    this.stamina = 100 * this.power;
    this.staminaMax = this.stamina;
    this.distance = 16 + this.power * 7; // metres to the boat
    this.tension = grade === 'perfect' ? 0.5 : grade === 'good' ? 0.56 : 0.64;
    this.drag = 0.5;
    this.phase = 'calm';
    this.phaseTimer = rng.range(1.2, 2.4);
    this.bossPhaseIdx = 0;
    this.slackTimer = 0;
    this.snapTimer = 0;
    this.burstCd = 0;
    this.steadyCd = 0;
    this.steadyTimer = 0;
    this.elapsed = 0;
    this.done = null; // 'caught' | 'escaped' | 'snapped'
    this.gear = {
      reelSpeed: GEAR.reel.tiers[state.gear.reel].speed,
      burst: GEAR.reel.tiers[state.gear.reel].burst,
      strength: GEAR.line.tiers[state.gear.line].strength,
      forgive: GEAR.line.tiers[state.gear.line].forgive,
    };
    this.armsBuff = buffActive(state, 'arms');
    if (grade === 'perfect') this.stamina *= 0.88; // head start
  }

  get staminaFrac() { return clamp(this.stamina / this.staminaMax, 0, 1); }

  nextPhase() {
    const table = {
      calm: ['calm', 'zigzag', 'surge'],
      zigzag: ['zigzag', 'calm', 'dive'],
      surge: ['surge', 'calm', 'stubborn'],
      dive: ['dive', 'calm', 'surge'],
      stubborn: ['stubborn', 'calm', 'zigzag'],
    };
    const base = this.sp.pattern;
    const options = table[base] || ['calm'];
    // Bosses escalate through named phases as stamina falls.
    if (this.sp.boss) {
      const frac = this.staminaFrac;
      this.bossPhaseIdx = frac > 0.75 ? 0 : frac > 0.5 ? 1 : frac > 0.25 ? 2 : 3;
    }
    const tired = this.staminaFrac < 0.3;
    this.phase = tired && this.rng.chance(0.55) ? 'calm' : this.rng.pick(options);
    this.phaseTimer = this.rng.range(1.4, 3.0) / (0.7 + this.power * 0.3);
  }

  useBurst() {
    if (this.burstCd > 0 || this.done) return false;
    this.burstCd = this.armsBuff ? 5.4 : 9;
    this.distance = Math.max(0, this.distance - 2.6 * this.gear.burst);
    this.stamina -= 7 * this.gear.burst;
    this.tension = clamp(this.tension + 0.16, 0, 1.15);
    return true;
  }
  useSteady() {
    if (this.steadyCd > 0 || this.done) return false;
    this.steadyCd = this.armsBuff ? 7.2 : 12;
    this.steadyTimer = 2.6;
    return true;
  }

  // input: {reeling:boolean, dragDelta:-1..1} ; dt seconds. Returns events.
  step(dt, input) {
    const events = [];
    if (this.done) return events;
    this.elapsed += dt;
    this.burstCd = Math.max(0, this.burstCd - dt);
    this.steadyCd = Math.max(0, this.steadyCd - dt);
    this.steadyTimer = Math.max(0, this.steadyTimer - dt);
    this.drag = clamp(this.drag + (input.dragDelta || 0) * dt * 0.55, 0.1, 1);

    this.phaseTimer -= dt;
    if (this.phaseTimer <= 0) { this.nextPhase(); events.push({ type: 'phase', phase: this.phase }); }

    const tired = 1 - this.staminaFrac * 0.55; // tired fish pull less
    let pull = {
      calm: 0.36, zigzag: 0.72, surge: 1.22, dive: 1.0, stubborn: 0.58,
    }[this.phase] * this.power * this.weatherFight * tired / this.calmFactor;
    if (this.sp.boss) pull *= 1 + this.bossPhaseIdx * 0.16;

    const dragFactor = 0.55 + this.drag * 0.9;
    if (input.reeling) {
      const reelRate = 2.5 * this.gear.reelSpeed * (this.armsBuff ? 1.25 : 1);
      const resist = this.phase === 'stubborn' ? 0.35 : this.phase === 'surge' ? 0.55 : 1;
      this.distance -= reelRate * resist * dt * (this.tension > 0.92 ? 0.4 : 1);
      this.stamina -= dt * (7.5 + pull * 5) * (this.tension >= 0.38 && this.tension <= 0.72 ? 1.35 : 0.8);
      this.tension += dt * (0.4 * dragFactor + pull * 0.38) / this.gear.forgive;
      events.push({ type: 'reel' });
    } else {
      this.distance += pull * 1.95 * dt;
      this.stamina -= dt * 1.1; // it tires itself out, slowly
      this.tension -= dt * (0.42 - pull * 0.16);
    }
    if (this.phase === 'zigzag') this.tension += Math.sin(this.elapsed * 7) * dt * 0.55;
    if (this.phase === 'dive' && !input.reeling) this.distance += dt * 1.8;
    if (this.steadyTimer > 0) {
      // Steady Hand drags tension toward the middle of the green.
      this.tension = lerp(this.tension, 0.55, dt * 2.4);
    }
    this.tension = clamp(this.tension, 0, 1.15);
    this.distance = clamp(this.distance, 0, 46);

    // Danger timers: red zone snaps, slack zone slips the hook.
    const snapAt = 0.88 + Math.min(0.1, (this.gear.strength - 1) * 0.07);
    if (this.tension >= snapAt) {
      this.snapTimer += dt * (1.6 - this.gear.strength * 0.28);
      if (this.snapTimer > 0.55) { this.done = 'snapped'; events.push({ type: 'snapped' }); }
    } else this.snapTimer = Math.max(0, this.snapTimer - dt * 2);
    if (this.tension <= 0.1) {
      this.slackTimer += dt;
      if (this.slackTimer > 1.5) { this.done = 'escaped'; events.push({ type: 'escaped' }); }
    } else this.slackTimer = Math.max(0, this.slackTimer - dt * 2);
    if (this.distance >= 45) { this.done = 'escaped'; events.push({ type: 'escaped' }); }

    if (this.stamina <= 0) this.distance -= dt * 6; // spent: it comes to hand
    if (this.distance <= 0.4 && this.staminaFrac < 0.42) {
      this.done = 'caught';
      events.push({ type: 'caught' });
    }
    if (this.elapsed > 150) { this.done = 'escaped'; events.push({ type: 'escaped' }); }
    return events;
  }
}

// ---------- quests ----------
export function questProgress(state, quest) {
  const rec = state.quests[quest.id] || { progress: 0, done: false, claimed: false };
  return rec;
}
export function currentQuest(state, npc) {
  for (const q of npc.quests) {
    const rec = questProgress(state, q);
    if (!rec.claimed) return q;
  }
  return null;
}
// Feed a game event into every active quest; returns quests newly completed.
export function applyQuestEvent(state, ev) {
  const completed = [];
  for (const npc of NPCS) {
    const q = currentQuest(state, npc);
    if (!q) continue;
    const rec = state.quests[q.id] || (state.quests[q.id] = { progress: 0, done: false, claimed: false });
    if (rec.done) continue;
    let gain = 0;
    switch (q.kind) {
      case 'catch': if (ev.type === 'catch' && ev.speciesId === q.species) gain = 1; break;
      case 'count': if (ev.type === 'catch') gain = 1; break;
      case 'weight': if (ev.type === 'catch' && ev.kg >= q.kg) gain = 1; break;
      case 'rarity': {
        const order = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'boss'];
        if (ev.type === 'catch' && order.indexOf(ev.rarity) >= order.indexOf(q.rarity)) gain = 1;
        break;
      }
      case 'coins': if (ev.type === 'earnDay') rec.progress = Math.max(rec.progress, ev.amount); break;
      case 'shiny': if (ev.type === 'catch' && ev.variant !== 'normal') gain = 1; break;
      case 'release': if (ev.type === 'release') gain = 1; break;
      case 'boss': if (ev.type === 'catch' && ev.rarity === 'boss') gain = 1; break;
      case 'locations': rec.progress = Object.keys(state.visited).length; break;
      case 'atlas': rec.progress = Object.keys(state.journal).length; break;
      default: break;
    }
    if (gain) rec.progress += gain;
    const target = q.kind === 'coins' ? q.n : (q.n || 1);
    if (!rec.done && rec.progress >= target) {
      rec.done = true;
      completed.push({ npc, quest: q });
    }
  }
  return completed;
}

// ---------- achievements ----------
export function checkAchievements(state) {
  const s = state.stats;
  const discovered = Object.keys(state.journal).length;
  const tests = {
    'first-cast': s.casts >= 1, 'first-fish': s.caught >= 1,
    'perfect-hook': s.perfectHooks >= 1, 'ten-fish': s.caught >= 10,
    'fifty-fish': s.caught >= 50, 'hundred-fish': s.caught >= 100,
    'big-one': s.bestKg > 15, 'monster': s.bestKg > 40,
    'shiny': s.shiny >= 1, 'prismatic': s.prismatic >= 1,
    'epic': Object.keys(state.journal).some((id) => SPECIES_BY_ID[id]?.rarity === 'epic'),
    'legendary': Object.keys(state.journal).some((id) => SPECIES_BY_ID[id]?.rarity === 'legendary'),
    'mythic': Object.keys(state.journal).some((id) => SPECIES_BY_ID[id]?.rarity === 'mythic'),
    'boss': s.bossCaught >= 1,
    'atlas-10': discovered >= 10, 'atlas-30': discovered >= 30, 'atlas-60': discovered >= 60,
    'rich': state.coins >= 5000,
    'quester': s.questsDone >= 6,
    'all-quests': s.questsDone >= NPCS.reduce((a, n) => a + n.quests.length, 0),
    'cup-win': state.cupWins >= 1,
    'merciful': s.released >= 15,
    'night-owl': s.nightCaught >= 10,
    'storm-rider': s.stormCaught >= 5,
  };
  const fresh = [];
  for (const ach of ACHIEVEMENTS) {
    if (tests[ach.id] && !state.achievements[ach.id]) {
      state.achievements[ach.id] = state.day;
      fresh.push(ach);
    }
  }
  return fresh;
}

// ---------- Atlas Cup ----------
// A 90-minute (game time) heat: you fish for real, rivals are simulated in
// ticks with style-shaped catch rhythms. Score = total kg + rarity bonus.
export function startCup(state, rng) {
  return {
    endsAtAbs: absMin(state) + 90,
    startedDay: state.day,
    player: { name: 'You', kg: 0, fish: 0, best: 0, score: 0 },
    rivals: RIVALS.map((r) => ({
      id: r.id, name: r.name, style: r.style, skill: r.skill, color: r.color,
      kg: 0, fish: 0, best: 0, score: 0, nextInMin: rng.range(3, 12), streak: 0,
    })),
    log: ['The cup horn sounds. Ninety minutes on the water.'],
  };
}
const RIVAL_FISH = {
  sprinter: [0.2, 1.6, 4], sniper: [2.5, 14, 16], steady: [0.8, 4.5, 9],
  gambler: [0.3, 18, 7], veteran: [1.2, 9, 11], prodigy: [0.6, 8, 9],
};
export function cupTick(state, rng, minutes) {
  const cup = state.cup;
  if (!cup) return [];
  const news = [];
  for (const r of cup.rivals) {
    r.nextInMin -= minutes;
    while (r.nextInMin <= 0) {
      const [lo, hi, gap] = RIVAL_FISH[r.style];
      let kg = rng.range(lo, hi) * (0.6 + r.skill * 0.7);
      if (r.style === 'gambler' && rng.chance(0.3)) kg *= 0.15; // a dud cast
      if (r.style === 'prodigy') { r.streak = rng.chance(0.5) ? r.streak + 1 : 0; kg *= 1 + r.streak * 0.18; }
      if (r.style === 'veteran' && absMin(state) > cup.endsAtAbs - 25) kg *= 1.45; // strong finish
      kg = +kg.toFixed(2);
      r.kg = +(r.kg + kg).toFixed(2);
      r.fish += 1;
      r.best = Math.max(r.best, kg);
      r.score = +(r.kg + r.best * 0.6 + r.fish * 0.4).toFixed(2);
      if (kg > 6) news.push(`${r.name} lands a ${kg} kg fish!`);
      r.nextInMin += gap * rng.range(0.55, 1.5) / (0.7 + r.skill * 0.5);
    }
  }
  return news;
}
export function cupStandings(state) {
  const cup = state.cup;
  if (!cup) return [];
  const rows = [
    { ...cup.player, me: true },
    ...cup.rivals.map((r) => ({ name: r.name, kg: r.kg, fish: r.fish, best: r.best, score: r.score, color: r.color })),
  ];
  return rows.sort((a, b) => b.score - a.score);
}
export function cupPlayerCatch(state, fish, sp) {
  const cup = state.cup;
  if (!cup) return;
  const rarityBonus = { common: 0, uncommon: 0.5, rare: 2, epic: 6, legendary: 15, mythic: 25, boss: 20 }[sp.rarity] || 0;
  cup.player.kg = +(cup.player.kg + fish.kg).toFixed(2);
  cup.player.fish += 1;
  cup.player.best = Math.max(cup.player.best, fish.kg);
  cup.player.score = +(cup.player.kg + cup.player.best * 0.6 + cup.player.fish * 0.4 + rarityBonus).toFixed(2);
}

// ---------- forecast & omen watch ----------
// A soft forecast: what the weather is likely to do next, and which
// legendary omens are within reach today. Shown at dawn and in Travel.
export function forecast(state, rng) {
  const flow = WEATHER_FLOW[state.weather] || ['clear'];
  const counts = {};
  for (const w of flow) counts[w] = (counts[w] || 0) + 1;
  const likely = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  void rng;
  return { current: state.weather, likely, changesInMin: Math.round(state.weatherTimerMin) };
}

export function omenWatch(state) {
  const season = seasonForDay(state.day).id;
  const band = timeBand(state.clockMin);
  const notes = [];
  for (const sp of SPECIES) {
    if (!['legendary', 'mythic'].includes(sp.rarity)) continue;
    if (!sp.seasons.includes(season)) continue;
    const here = sp.homes.includes(state.locationId);
    const timeSoon = sp.times.includes(band)
      || sp.times.some((t) => ['dawn', 'day', 'dusk', 'night'].indexOf(t)
        === (['dawn', 'day', 'dusk', 'night'].indexOf(band) + 1) % 4);
    if (here && timeSoon) {
      notes.push({
        speciesId: sp.id, name: sp.name,
        ready: sp.weather.includes(state.weather) && sp.times.includes(band),
        omen: sp.omen,
      });
    }
  }
  return notes;
}

// Catch value breakdown for the catch card / ledger tooltips.
export function valueBreakdown(state, fish) {
  const sp = SPECIES_BY_ID[fish.speciesId];
  const rows = [{ label: `${sp.name} base`, coins: fish.value }];
  const mods = eventMods(state);
  let running = fish.value;
  if (mods.priceBoost) {
    rows.push({ label: 'Night Market ×1.4', coins: Math.round(running * (mods.priceBoost - 1)) });
    running *= mods.priceBoost;
  }
  if (buffActive(state, 'fortune')) {
    rows.push({ label: 'Atlas Feast ×1.5', coins: Math.round(running * 0.5) });
    running *= 1.5;
  }
  if (state.gear.boat >= 4) {
    rows.push({ label: 'Schooner prestige ×1.1', coins: Math.round(running * 0.1) });
    running *= 1.1;
  }
  rows.push({ label: 'Sale price', coins: Math.max(1, Math.round(running)) });
  return rows;
}

// Perfect-hook streak payout: from the third consecutive perfect hook,
// each pays a growing coin bonus. Pure so the smoke test can pin it.
export function streakBonus(streak) {
  if (streak < 3) return 0;
  return streak * 15;
}

// What the player should do next, for the prompt line when idle a while.
// Ordered by urgency: cup clock, empty bait, full creel, omen, quest.
export function nextHint(state) {
  if (state.cup) {
    const left = Math.max(0, state.cup.endsAtAbs - absMin(state));
    return `Cup heat: ${Math.ceil(left)} minutes left — every catch counts.`;
  }
  const totalBait = Object.values(state.baits).reduce((a, b) => a + b, 0);
  if (totalBait <= 3) return 'Bait is nearly gone — visit the Shop or craft more.';
  if (state.creel.length >= 10) return 'Creel is heavy — sell at the Shop before the market turns.';
  const omens = omenWatch(state);
  if (omens.some((o) => o.ready)) return 'A legendary omen is aligned here, now. Cast its depth.';
  if (omens.length) return `Omen watch: ${omens[0].name} is near its hour.`;
  for (const npc of NPCS) {
    const q = currentQuest(state, npc);
    if (q && questProgress(state, q).done) {
      return `Quest complete: claim "${q.title}" from ${npc.name}.`;
    }
  }
  if (state.coins >= 500 && state.gear.boat < 1) {
    return 'You can afford the Sturdy Skiff — the Tarn and Pier await.';
  }
  return null;
}

// ---------- final grading ----------
export function finalGrade(state) {
  const discovered = Object.keys(state.journal).length;
  const parts = {
    atlas: discovered * 22,
    coins: Math.min(1600, state.coins * 0.22 + state.stats.soldCoins * 0.08),
    quests: state.stats.questsDone * 130,
    cups: state.cupWins * 350,
    best: Math.min(900, state.stats.bestKg * 14),
    achievements: Object.keys(state.achievements).length * 55,
    karma: Math.min(300, state.karma * 6),
  };
  const score = Math.round(Object.values(parts).reduce((a, b) => a + b, 0));
  const grade = score >= 5200 ? 'S' : score >= 3900 ? 'A' : score >= 2700 ? 'B' : score >= 1600 ? 'C' : 'D';
  const titles = {
    S: 'Legend of the Six Waters', A: 'Atlas Master Angler', B: 'Seasoned Tidebound',
    C: 'Promising Fisher', D: 'The Water Keeps Its Secrets',
  };
  return { score, grade, title: titles[grade], parts, discovered, days: CAMPAIGN_DAYS };
}
