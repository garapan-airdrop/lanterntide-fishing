// main.js — Tidebound Atlas game controller: state machine (title → aim →
// power → cast → wait → plunge → fight → catch), clock/weather/cup ticking,
// input (keyboard/mouse/touch), tutorial, save/load and screenshot staging.
// Rendering lives in render.js, panels in ui.js, rules in sim.js.

import { makeRng, clamp, lerp, fmtCoins, fmtKg } from './rng.js';
import { SPECIES_BY_ID, RARITY_LABEL } from './data-species.js';
import { LOCATIONS, LOCATION_BY_ID, BAITS, BAIT_BY_ID, LURES, GEAR, WEATHERS, WEATHER_FLOW, seasonForDay } from './data-world.js';
import { NPCS, NPC_DIALOG, RIVAL_TAUNTS, RECIPES, DAILY_EVENTS, TUTORIAL } from './data-story.js';
import {
  timeBand, rollSpecies, rollCatch, salePrice, bitePlan, hookGrade, Fight,
  applyQuestEvent, checkAchievements, startCup, cupTick, cupStandings,
  cupPlayerCatch, buffActive, eventMods, forecast, omenWatch, valueBreakdown,
  streakBonus, nextHint,
} from './sim.js';
import { freshState, freshToday, saveGame, loadGame, hasSave, clearSave, exportSave, importSave, absMin, CAMPAIGN_DAYS, DAY_START_MIN, DAY_END_MIN } from './save.js';
import { ScenePainter, Particles, WATER_Y, AIM_MIN_X, AIM_MAX_X, fracForX, xForFrac, depthForFrac } from './render.js';
import { drawFish } from './fishart.js';
import { SoundEngine } from './audio.js';
import { UI } from './ui.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = parseInt(params.get('seed') || '20261214', 10) || 20261214;

class Game {
  constructor() {
    this.canvas = $('scene');
    this.ctx = this.canvas.getContext('2d');
    this.painter = new ScenePainter(this.ctx);
    this.particles = new Particles();
    this.sound = new SoundEngine();
    this.rng = makeRng(SEED);
    this.state = freshState(SEED);
    this.ui = new UI(this);
    this.phase = 'title'; // title|aim|power|castfly|wait|plunge|fight|catch
    this.t = 0;
    this.aimFrac = 0.45;
    this.power = 0;
    this.powerDir = 1;
    this.sweet = { center: 0.62, width: 0.2 };
    this.castAnim = null;
    this.bobber = { x: 0, visible: false, dip: 0, plunge: false };
    this.waitPlan = null;
    this.waitElapsed = 0;
    this.pendingSpecies = null;
    this.pendingFish = null;
    this.plungeAt = 0;
    this.fight = null;
    this.fightFishX = 0;
    this.keys = new Set();
    this.reeling = false;
    this.jumpers = [];
    this.jumperTimer = 2;
    this.shake = 0;
    this.lightning = 0;
    this.lightningX = 900;
    this.thunderTimer = 6;
    this.tutorialStep = -1;
    this.paused = false;
    this.bossChallenge = null;
    this.lastSaveAt = 0;
    this.bindInput();
    this.bindChrome();
    this.stageShot();
    this.refreshTitle();
    requestAnimationFrame((now) => this.frame(now));
  }

  // ---------- setup / staging ----------
  stageShot() {
    if (!SHOT) return;
    // Deterministic staged states for screenshots (real renders, seeded).
    this.state = freshState(SEED);
    this.rng = makeRng(SEED);
    const s = this.state;
    s.tutorialDone = true;
    if (SHOT === 'title') {
      s.locationId = 'lantern';
      s.clockMin = 19 * 60 + 12; // dusk, lanterns lit
      s.weather = 'clear';
      this.phase = 'title';
    } else if (SHOT === 'fight') {
      s.locationId = 'lagoon';
      s.clockMin = 21 * 60 + 5;
      s.weather = 'aurora';
      s.coins = 3840;
      s.gear = { rod: 3, reel: 3, line: 3, boat: 3 };
      s.licenses = { lantern: true, estuary: true, tarn: true, saltpier: true, mangrove: true, lagoon: true };
      s.baitId = 'glowgrub';
      s.baits.glowgrub = 9;
      this.startSeason(false);
      const sp = SPECIES_BY_ID['aurora-serpent'];
      const fish = { speciesId: sp.id, kg: 34.5, cm: 212, variant: 'shiny', value: 11700 };
      this.beginFight(sp, fish, 'perfect');
      this.fight.distance = 9;
      this.fight.stamina = this.fight.staminaMax * 0.46;
      this.fight.tension = 0.63;
      this.fight.phase = 'surge';
      this.phase = 'fight';
    } else if (SHOT === 'journal' || SHOT === 'shop') {
      s.locationId = 'lantern';
      s.clockMin = 10 * 60 + 20;
      s.weather = 'clear';
      s.coins = 5210;
      s.gear = { rod: 2, reel: 2, line: 2, boat: 2 };
      s.licenses = { lantern: true, estuary: true, tarn: true, saltpier: true, mangrove: true };
      const found = ['ember-perch', 'paper-carp', 'lantern-catfish', 'cinder-koi', 'brine-mullet',
        'oyster-drum', 'tarn-char', 'glacier-whitefish', 'ironjaw-trout', 'pier-sardine',
        'copper-grouper', 'mangrove-snapper', 'archerfish', 'coral-damsel', 'parrotfish',
        'ghost-koi', 'velvet-sturgeon', 'aurora-smelt', 'tiger-perch', 'harbor-ray'];
      found.forEach((id, i) => {
        const sp = SPECIES_BY_ID[id];
        s.journal[id] = {
          count: 1 + (i % 5), bestKg: +(sp.kgMin + (sp.kgMax - sp.kgMin) * 0.62).toFixed(2),
          shiny: id === 'cinder-koi', prismatic: false, firstDay: 1 + (i % 6),
        };
      });
      s.creel = [
        { speciesId: 'copper-grouper', kg: 14.2, cm: 96, variant: 'normal', value: 438 },
        { speciesId: 'cinder-koi', kg: 4.8, cm: 71, variant: 'shiny', value: 1280 },
        { speciesId: 'saffron-trout', kg: 2.6, cm: 58, variant: 'normal', value: 96 },
        { speciesId: 'oyster-drum', kg: 6.1, cm: 74, variant: 'normal', value: 118 },
      ];
      s.day = 6;
      this.startSeason(false);
      this.phase = 'aim';
      setTimeout(() => this.ui.open(SHOT === 'journal' ? 'journal' : 'shop'), 60);
    }
    this.sound.setMuted(true);
  }

  refreshTitle() {
    $('btn-continue').classList.toggle('hidden', !hasSave() || !!SHOT);
  }

  startSeason(withTutorial) {
    $('title').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('dock').classList.remove('hidden');
    this.phase = 'aim';
    this.sound.unlock();
    this.sound.setMuted(this.state.muted);
    this.sound.setAmbience(LOCATION_BY_ID[this.state.locationId].ambience, this.state.weather);
    this.sound.startMusic(LOCATION_BY_ID[this.state.locationId].ambience,
      timeBand(this.state.clockMin) === 'night');
    this.ui.refreshHud();
    this.updatePrompt();
    if (withTutorial && !this.state.tutorialDone) {
      this.tutorialStep = 0;
      this.showTutorial();
    }
  }

  newSeason() {
    clearSave();
    this.rng = makeRng(SEED ^ (Date.now() & 0xffff));
    this.state = freshState(SEED);
    this.state.muted = this.sound.muted;
    this.rollDailyEvent(true);
    this.startSeason(true);
    this.ui.toast('<b>Day 1</b> — Lantern Lake at dawn. The Atlas is blank; fill it.', false, 4200);
    this.saveNow();
  }

  continueSeason() {
    const loaded = loadGame();
    if (!loaded) return this.newSeason();
    this.state = loaded;
    this.rng = makeRng(SEED ^ loaded.day * 7919);
    this.startSeason(false);
    this.ui.toast(`Welcome back — <b>Day ${loaded.day}</b>, ${LOCATION_BY_ID[loaded.locationId].name}.`, false, 3600);
  }

  toTitle() {
    this.saveNow();
    this.phase = 'title';
    $('title').classList.remove('hidden');
    $('hud').classList.add('hidden');
    $('dock').classList.add('hidden');
    this.ui.prompt(null);
    this.refreshTitle();
  }

  freePlay() {
    this.state.finished = false;
    this.state.day = CAMPAIGN_DAYS;
    this.state.clockMin = DAY_START_MIN;
    this.phase = 'aim';
    this.ui.toast('Free play — the Six Waters are yours.', false, 3600);
    this.updatePrompt();
  }

  resetSeason() {
    clearSave();
    this.newSeason();
  }

  saveNow() {
    if (SHOT) return;
    saveGame(this.state);
    this.lastSaveAt = this.t;
  }

  // ---------- daily rhythm ----------
  todayEvent() {
    return DAILY_EVENTS.find((e) => e.id === this.state.eventId) || DAILY_EVENTS[DAILY_EVENTS.length - 1];
  }
  buffOn(id) { return buffActive(this.state, id); }

  rollDailyEvent(firstDay = false) {
    const s = this.state;
    let ev = this.rng.pick(DAILY_EVENTS);
    if (firstDay) ev = DAILY_EVENTS.find((e) => e.id === 'golden');
    if ((s.day === 4 || s.day === 8 || s.day === 12) && this.rng.chance(0.75)) {
      ev = DAILY_EVENTS.find((e) => e.id === 'cupday');
    }
    s.eventId = ev.id;
    return ev;
  }

  rollWeather() {
    const s = this.state;
    const band = timeBand(s.clockMin);
    let next = this.rng.pick(WEATHER_FLOW[s.weather] || ['clear']);
    if (next === 'aurora' && band !== 'night') next = 'clear';
    if (band === 'night' && s.weather === 'clear' && this.rng.chance(
      s.locationId === 'lagoon' ? 0.34 : s.locationId === 'tarn' ? 0.22 : 0.1)) next = 'aurora';
    if (next !== s.weather) {
      s.weather = next;
      this.sound.setAmbience(LOCATION_BY_ID[s.locationId].ambience, next);
      this.ui.toast(`${WEATHERS[next].icon} <b>${WEATHERS[next].name}</b> — ${WEATHERS[next].note}`, true, 3600);
      if (next === 'storm') this.sound.thunder();
    }
    s.weatherTimerMin = this.rng.range(110, 240);
  }

  advanceClock(minutes) {
    const s = this.state;
    if (this.phase === 'title' || s.finished) return;
    s.clockMin += minutes;
    s.weatherTimerMin -= minutes;
    if (s.weatherTimerMin <= 0) this.rollWeather();
    if (s.weather === 'aurora' && timeBand(s.clockMin) !== 'night') {
      s.weather = 'clear';
      this.sound.setAmbience(LOCATION_BY_ID[s.locationId].ambience, 'clear');
    }
    // Music follows the hour: sparser and lower after dark.
    const nightNow = timeBand(s.clockMin) === 'night';
    if (nightNow !== this._musicNight && (!s.settings || s.settings.music !== false)) {
      this._musicNight = nightNow;
      this.sound.startMusic(LOCATION_BY_ID[s.locationId].ambience, nightNow);
      if (nightNow) this.ui.toast('🌙 Night falls on the Six Waters. Glow bait, deep water, old stories.', true, 4200);
      else if (timeBand(s.clockMin) === 'dawn') this.ui.toast('🌅 Dawn. The golden hour opens — everything feeds.', true, 4200);
    }
    if (s.cup) {
      const news = cupTick(s, this.rng, minutes);
      for (const n of news) { s.cup.log.push(n); this.ui.toast(`🏆 ${n}`, true, 3200); }
      if (absMin(s) >= s.cup.endsAtAbs) this.finishCup();
    }
    if (s.clockMin >= DAY_END_MIN && this.phase !== 'fight' && this.phase !== 'catch') {
      this.endDay();
    }
  }

  endDay() {
    const s = this.state;
    if (s.finished) return;
    // Settle an unfinished cup before sleep.
    if (s.cup) this.finishCup();
    const ev = this.todayEvent();
    s.dayLedger.push({
      day: s.day, event: ev.name, caught: s.today.caught, soldCoins: s.today.soldCoins,
      bestKg: s.today.bestKg, bestName: s.today.bestName, questsDone: s.today.questsDone,
    });
    this.phase = 'aim';
    this.bobber.visible = false;
    this.fight = null;
    if (s.day >= CAMPAIGN_DAYS) {
      s.finished = true;
      this.sound.fanfare();
      this.saveNow();
      this.ui.open('final');
      return;
    }
    s.day += 1;
    s.clockMin = DAY_START_MIN;
    s.today = freshToday();
    const newEv = this.rollDailyEvent();
    s.weather = this.rng.pick(['clear', 'clear', 'wind', 'rain', 'fog']);
    s.weatherTimerMin = this.rng.range(140, 260);
    this.sound.setAmbience(LOCATION_BY_ID[s.locationId].ambience, s.weather);
    this.saveNow();
    this.ui.open('dayend');
    this.ui.toast(`<b>Day ${s.day}</b> — ${newEv.name}. ${newEv.desc}`, false, 5200);
    const fc = forecast(s, this.rng);
    setTimeout(() => this.ui.toast(
      `Forecast: ${WEATHERS[fc.current].name} now, likely ${WEATHERS[fc.likely].name} later. ${seasonForDay(s.day).note}`,
      true, 5200), 1600);
  }

  beginDay() {
    this.sound.dayStart();
    const banner = $('daybanner');
    $('daybanner-h').textContent = `Day ${this.state.day}`;
    $('daybanner-p').textContent = `${seasonForDay(this.state.day).name} · ${this.todayEvent().name}`;
    banner.classList.add('show');
    setTimeout(() => banner.classList.remove('show'), 1900);
    this.phase = 'aim';
    this.updatePrompt();
    this.ui.refreshHud();
  }
  // ---------- cast / bite / fight flow ----------
  updatePrompt() {
    const bait = BAIT_BY_ID[this.state.baitId];
    const prompts = {
      aim: `Aim with mouse / ← → · <span class="key">SPACE</span> to set power · bait: ${bait.name} ×${this.state.baits[this.state.baitId] || 0}`,
      power: 'Press <span class="key">SPACE</span> in the golden sweet-spot!',
      castfly: '…',
      wait: 'Watch the bobber. Small dips are fake bites — wait for the plunge.',
      plunge: '<b>STRIKE!</b> <span class="key">SPACE</span> now!',
      fight: '', // the fight panel carries its own instructions
      catch: '',
      title: '',
    };
    this.ui.prompt(prompts[this.phase] || '');
    $('castbtn').disabled = !['aim', 'power', 'plunge'].includes(this.phase);
    $('castbtn').innerHTML = this.phase === 'power' ? 'SET POWER' : this.phase === 'plunge' ? 'STRIKE!' : 'CAST&nbsp; ␣';
  }

  primaryAction() {
    this.sound.unlock();
    if (this.ui.isOpen || this.paused) return;
    if (this.phase === 'aim') this.beginPower();
    else if (this.phase === 'power') this.releaseCast();
    else if (this.phase === 'plunge') this.strike();
    else if (this.phase === 'wait') this.earlyStrike();
  }

  beginPower() {
    const s = this.state;
    if ((s.baits[s.baitId] || 0) <= 0) {
      this.sound.error();
      this.ui.toast(`Out of ${BAIT_BY_ID[s.baitId].name}! Buy bait in the Shop or craft more.`, false, 3800);
      return;
    }
    this.phase = 'power';
    this.power = 0;
    this.powerDir = 1;
    const rod = GEAR.rod.tiers[s.gear.rod];
    this.sweet = {
      center: clamp(this.aimFrac * 0.82 + 0.14 + this.rng.range(-0.05, 0.05), 0.2, 0.92),
      width: rod.sweet,
    };
    this.advanceTutorial('aim');
    this.updatePrompt();
  }

  releaseCast() {
    const s = this.state;
    const rod = GEAR.rod.tiers[s.gear.rod];
    const inSweet = Math.abs(this.power - this.sweet.center) <= this.sweet.width / 2;
    const perfect = Math.abs(this.power - this.sweet.center) <= this.sweet.width * 0.18;
    s._perfectCast = perfect;
    // Landing spot: aim nudged by power error and wind.
    let frac = clamp(this.aimFrac + (this.power - this.sweet.center) * 0.55, 0.02, 1);
    if (s.weather === 'wind') frac = clamp(frac + this.rng.range(-0.07, 0.07), 0.02, 1);
    if (s.weather === 'storm') frac = clamp(frac + this.rng.range(-0.11, 0.11), 0.02, 1);
    frac = clamp(frac * (0.86 + rod.power * 0.14), 0.02, 1);
    this.castTargetX = xForFrac(frac);
    this.castDepth = depthForFrac(frac);
    s.baits[s.baitId] -= 1;
    s.stats.casts += 1;
    s.today.casts += 1;
    this.phase = 'castfly';
    this.castAnim = { t: 0, dur: 0.72, x0: 470, y0: 268, x1: this.castTargetX, perfect, inSweet };
    this.sound.cast(this.power);
    this.advanceTutorial('power');
    this.checkAchievements();
    this.updatePrompt();
    this.ui.refreshHud();
  }

  landCast() {
    const s = this.state;
    const { perfect, inSweet } = this.castAnim;
    this.castAnim = null;
    this.bobber = { x: this.castTargetX, visible: true, dip: 0, plunge: false };
    this.particles.splash(this.castTargetX, WATER_Y + 6, perfect ? 34 : 22);
    this.particles.ring(this.castTargetX, WATER_Y + 8);
    this.sound.splash(false);
    if (perfect) {
      this.particles.text(this.castTargetX, WATER_Y - 54, 'PERFECT CAST', '#ffcf6e', 24);
      this.particles.sparkle(this.castTargetX, WATER_Y - 6, 16);
    } else if (!inSweet) {
      this.particles.text(this.castTargetX, WATER_Y - 54, this.castDepth === 'deep' ? 'deep…' : 'off the mark', '#b9d6d2', 16);
    }
    // Roll the fish now; it reveals itself at the plunge.
    if (this.bossChallenge) {
      this.pendingSpecies = SPECIES_BY_ID[this.bossChallenge];
      this.bossChallenge = null;
      this.waitPlan = { waitSec: this.rng.range(2.4, 4.2), fakes: [1.1] };
    } else {
      this.pendingSpecies = rollSpecies(s, this.rng, this.castDepth);
      this.waitPlan = bitePlan(s, this.rng, this.castDepth);
    }
    this.pendingFish = rollCatch(s, this.rng, this.pendingSpecies);
    this.waitElapsed = 0;
    this.phase = 'wait';
    this.advanceTutorial('wait');
    this.updatePrompt();
  }

  earlyStrike() {
    // Striking at a fake bite (or nothing) spooks the fish.
    this.sound.escape();
    this.particles.splash(this.bobber.x, WATER_Y + 6, 16);
    this.particles.text(this.bobber.x, WATER_Y - 52, 'spooked it!', '#ff8fa3', 19);
    this.state.stats.escaped += 0; // not hooked yet — no escape counted
    this.resetToAim();
  }

  plunge() {
    this.phase = 'plunge';
    this.plungeAt = this.t;
    this.bobber.plunge = true;
    this.bobber.dip = 16;
    this.state.stats.bites += 1;
    this.sound.plunge();
    this.particles.splash(this.bobber.x, WATER_Y + 4, 30);
    this.particles.ring(this.bobber.x, WATER_Y + 8, 'rgba(255,207,110,0.9)', 84);
    this.shake = Math.max(this.shake, 3);
    this.advanceTutorial('hook');
    this.updatePrompt();
  }

  strike() {
    const reaction = this.t - this.plungeAt;
    const grade = hookGrade(reaction);
    this.bobber.plunge = false;
    if (grade === 'missed') {
      this.sound.escape();
      this.particles.text(this.bobber.x, WATER_Y - 56, 'too slow…', '#ff8fa3', 20);
      this.resetToAim();
      return;
    }
    this.state.stats.hooks += 1;
    if (grade === 'perfect') {
      this.state.stats.perfectHooks += 1;
      this.hookStreak = (this.hookStreak || 0) + 1;
      this.particles.text(this.bobber.x, WATER_Y - 70, 'PERFECT HOOK!', '#7df0a8', 26);
      this.particles.sparkle(this.bobber.x, WATER_Y - 20, 20, '#7df0a8');
      if (this.hookStreak >= 3) {
        const bonus = streakBonus(this.hookStreak);
        this.state.coins += bonus;
        this.particles.text(this.bobber.x, WATER_Y - 104,
          `hook streak ×${this.hookStreak} · +${bonus} coins`, '#ffcf6e', 19);
        this.sound.coin();
      }
    } else {
      this.hookStreak = 0;
      this.particles.text(this.bobber.x, WATER_Y - 64, grade === 'good' ? 'Hooked!' : 'Late hook…', '#eaf6f4', 21);
    }
    this.sound.hook(grade === 'perfect');
    this.beginFight(this.pendingSpecies, this.pendingFish, grade);
    this.checkAchievements();
  }

  beginFight(sp, fish, grade) {
    this.fight = new Fight(this.state, this.rng, sp, fish, grade);
    this.phase = 'fight';
    this.bobber.visible = false;
    this.fightFishX = clamp(this.bobber.x || 760, 520, 1120);
    $('fightui').classList.add('show');
    $('fight-fish').textContent = sp.rarity === 'boss' ? `${sp.name} — ${sp.boss[0]}` : 'Tension';
    this.advanceTutorial('fight');
    this.updatePrompt();
  }

  endFight(result) {
    const fight = this.fight;
    const sp = fight.sp;
    const fish = fight.fish;
    $('fightui').classList.remove('show');
    this.fight = null;
    if (result === 'caught') {
      this.registerCatch(sp, fish);
      this.showCatchCard(sp, fish);
    } else if (result === 'snapped') {
      this.state.stats.snapped += 1;
      this.sound.snap();
      this.shake = 7;
      this.particles.text(this.fightFishX, WATER_Y - 70, 'LINE SNAPPED!', '#ff7a6e', 26);
      this.ui.toast('The line snapped. Stronger line and a gentler drag next time.', true, 3600);
      this.resetToAim();
    } else {
      this.state.stats.escaped += 1;
      this.sound.escape();
      this.particles.splash(this.fightFishX, WATER_Y + 6, 30);
      this.particles.text(this.fightFishX, WATER_Y - 70, 'it slipped away…', '#ff8fa3', 22);
      this.resetToAim();
    }
    this.saveNow();
  }

  registerCatch(sp, fish) {
    const s = this.state;
    const isNew = !s.journal[sp.id];
    const rec = s.journal[sp.id] || (s.journal[sp.id] = { count: 0, bestKg: 0, shiny: false, prismatic: false, firstDay: s.day });
    rec.count += 1;
    rec.bestKg = Math.max(rec.bestKg, fish.kg);
    if (fish.variant === 'shiny') { rec.shiny = true; s.stats.shiny += 1; }
    if (fish.variant === 'prismatic') { rec.prismatic = true; s.stats.prismatic += 1; }
    s.stats.caught += 1;
    s.stats.totalKg = +(s.stats.totalKg + fish.kg).toFixed(2);
    if (fish.kg > s.stats.bestKg) { s.stats.bestKg = fish.kg; s.stats.bestSpeciesId = sp.id; }
    if (timeBand(s.clockMin) === 'night') s.stats.nightCaught += 1;
    if (s.weather === 'storm') s.stats.stormCaught += 1;
    if (sp.rarity === 'boss') s.stats.bossCaught += 1;
    s.today.caught += 1;
    if (fish.kg > s.today.bestKg) { s.today.bestKg = fish.kg; s.today.bestName = sp.name; }
    fish.isNew = isNew;
    cupPlayerCatch(s, fish, sp);
    const done = applyQuestEvent(s, { type: 'catch', speciesId: sp.id, kg: fish.kg, rarity: sp.rarity, variant: fish.variant });
    for (const { npc, quest } of done) {
      this.ui.toast(`Quest complete: <b>${quest.title}</b> — claim ${fmtCoins(quest.reward)} from ${npc.name} (Quests).`, false, 4600);
      this.sound.questDone();
    }
    this.checkAchievements();
  }

  showCatchCard(sp, fish) {
    this.phase = 'catch';
    this.pendingCatch = { sp, fish };
    this.sound.catchJingle(sp.rarity);
    if (fish.variant !== 'normal') setTimeout(() => this.sound.shinySparkle(), 420);
    // Milestone callouts at round numbers.
    const caught = this.state.stats.caught;
    if ([10, 25, 50, 75, 100, 150, 200].includes(caught)) {
      setTimeout(() => this.ui.toast(`🎣 <b>${caught} fish</b> landed this season. The Atlas grows heavy.`, false, 4200), 900);
    }
    const discovered = Object.keys(this.state.journal).length;
    if (fish.isNew && [10, 20, 30, 40, 50, 60, 70, 75].includes(discovered)) {
      setTimeout(() => this.ui.toast(`📖 <b>${discovered} of 75 species</b> in the Atlas.`, false, 4200), 1500);
    }
    this.shake = Math.max(this.shake, sp.rarity === 'boss' || sp.rarity === 'legendary' ? 6 : 2.5);
    this.particles.sparkle(640, 300, fish.variant !== 'normal' ? 42 : 22,
      fish.variant === 'prismatic' ? '#c9a7ff' : '#ffcf6e');
    const gradeEl = $('catch-grade');
    gradeEl.textContent = fish.isNew ? '★ New species for the Atlas! ★'
      : fish.variant === 'prismatic' ? '✦ PRISMATIC VARIANT ✦'
      : fish.variant === 'shiny' ? '✦ SHINY VARIANT ✦'
      : `${RARITY_LABEL[sp.rarity]} catch`;
    gradeEl.style.color = fish.variant !== 'normal' || fish.isNew ? 'var(--gold)' : 'var(--teal)';
    $('catch-name').innerHTML = `<span class="rarity-${sp.rarity}">${sp.name}</span>`;
    $('catch-kg').textContent = fmtKg(fish.kg);
    $('catch-cm').textContent = fish.cm + ' cm';
    $('catch-val').textContent = fmtCoins(salePrice(this.state, fish));
    const breakdown = valueBreakdown(this.state, fish);
    $('catch-desc').innerHTML = sp.note +
      (breakdown.length > 2
        ? `<br><span style="color:var(--teal)">${breakdown.slice(1, -1)
            .map((r) => `${r.label} +${r.coins}`).join(' · ')}</span>`
        : '');
    const art = $('catch-art');
    const actx = art.getContext('2d');
    actx.clearRect(0, 0, art.width, art.height);
    drawFish(actx, art.width / 2, art.height / 2, 228, sp, { variant: fish.variant, t: this.t });
    $('catch-tank').disabled = this.state.aquarium.length >= 12;
    $('catchcard').classList.add('show');
    this.advanceTutorial('catch');
    this.updatePrompt();
    this.ui.refreshHud();
  }

  resolveCatch(action) {
    const { sp, fish } = this.pendingCatch || {};
    if (!sp) return;
    const s = this.state;
    $('catchcard').classList.remove('show');
    this.pendingCatch = null;
    if (action === 'keep') {
      s.creel.push({ speciesId: sp.id, kg: fish.kg, cm: fish.cm, variant: fish.variant, value: fish.value });
      this.ui.toast(`${sp.name} into the creel (${s.creel.length} fish). Sell at the Shop.`, true, 3000);
    } else if (action === 'release') {
      const karmaGain = sp.rarity === 'boss' ? 10 : sp.rarity === 'legendary' || sp.rarity === 'mythic' ? 8 : fish.variant !== 'normal' ? 5 : 2;
      s.karma += karmaGain;
      s.stats.released += 1;
      s.today.released += 1;
      this.particles.splash(640, WATER_Y + 8, 26);
      this.particles.text(640, WATER_Y - 60, `+${karmaGain} karma`, '#7df0a8', 20);
      const done = applyQuestEvent(s, { type: 'release' });
      for (const { quest } of done) this.ui.toast(`Quest complete: <b>${quest.title}</b> — claim in Quests.`, false, 4200);
      this.checkAchievements();
    } else if (action === 'tank') {
      s.aquarium.push({ speciesId: sp.id, kg: fish.kg, cm: fish.cm, variant: fish.variant, value: fish.value });
      this.ui.toast(`${sp.name} now lives in your aquarium.`, true, 3200);
    }
    this.resetToAim();
    this.saveNow();
  }

  resetToAim() {
    this.phase = 'aim';
    this.bobber.visible = false;
    this.bobber.plunge = false;
    this.fight = null;
    $('fightui').classList.remove('show');
    this.state._perfectCast = false;
    this.updatePrompt();
    this.ui.refreshHud();
  }

  checkAchievements() {
    for (const ach of checkAchievements(this.state)) {
      this.ui.toast(`★ Achievement: <b>${ach.name}</b> — ${ach.desc}`, false, 4400);
      this.sound.achievement();
    }
  }
  // ---------- economy / progression actions (called by ui.js) ----------
  spend(amount) {
    const s = this.state;
    if (s.coins < amount) { this.sound.error(); return false; }
    s.coins -= amount;
    s.stats.spentCoins += amount;
    s.today.spent += amount;
    return true;
  }
  earn(amount) {
    const s = this.state;
    s.coins += amount;
    s.stats.soldCoins += amount;
    s.today.soldCoins += amount;
    const done = applyQuestEvent(s, { type: 'earnDay', amount: s.today.soldCoins });
    for (const { quest } of done) this.ui.toast(`Quest complete: <b>${quest.title}</b> — claim in Quests.`, false, 4200);
    this.checkAchievements();
  }
  sellOne(index) {
    const s = this.state;
    const fish = s.creel[index];
    if (!fish) return;
    const price = salePrice(s, fish);
    s.creel.splice(index, 1);
    this.earn(price);
    this.sound.coin();
    this.ui.toast(`Sold ${SPECIES_BY_ID[fish.speciesId].name} for <b>${fmtCoins(price)}</b>.`, true, 2600);
    this.saveNow();
  }
  sellAll() {
    const s = this.state;
    if (!s.creel.length) return;
    const total = s.creel.reduce((a, f) => a + salePrice(s, f), 0);
    const n = s.creel.length;
    s.creel = [];
    this.earn(total);
    this.sound.buy();
    this.ui.toast(`Sold ${n} fish for <b>${fmtCoins(total)} coins</b>.`, false, 3600);
    this.saveNow();
  }
  buyGear(track) {
    const s = this.state;
    const next = GEAR[track].tiers[s.gear[track] + 1];
    if (!next || !this.spend(next.price)) return;
    s.gear[track] += 1;
    this.sound.buy();
    this.ui.toast(`${GEAR[track].name} upgraded: <b>${next.name}</b>.`, false, 3600);
    this.saveNow();
  }
  buyBait(baitId, n) {
    const bait = BAIT_BY_ID[baitId];
    if (!this.spend(bait.price * n)) return;
    this.state.baits[baitId] = (this.state.baits[baitId] || 0) + n;
    this.sound.buy();
    this.saveNow();
  }
  buyLure(lureId) {
    const lure = LURES.find((l) => l.id === lureId);
    if (!this.spend(lure.price)) return;
    this.state.luresOwned[lureId] = true;
    this.state.lureId = lureId;
    this.sound.buy();
    this.ui.toast(`<b>${lure.name}</b> equipped.`, true, 3200);
    this.saveNow();
  }
  equipLure(lureId) {
    this.state.lureId = lureId;
    this.sound.skill();
    this.saveNow();
  }
  buyLicense(locId) {
    const loc = LOCATION_BY_ID[locId];
    if (!this.spend(loc.license)) return;
    this.state.licenses[locId] = true;
    this.sound.buy();
    this.ui.toast(`License bought: <b>${loc.name}</b>. Sail when ready.`, false, 3800);
    this.saveNow();
  }
  travel(locId) {
    const s = this.state;
    if (this.phase === 'fight' || this.phase === 'catch') return;
    s.locationId = locId;
    s.visited[locId] = true;
    this.resetToAim();
    this.sound.setAmbience(LOCATION_BY_ID[locId].ambience, s.weather);
    this.sound.startMusic(LOCATION_BY_ID[locId].ambience, timeBand(s.clockMin) === 'night');
    // The local quest-giver greets you when you arrive at their water.
    const npc = NPCS.find((n) => n.home === locId);
    if (npc && this.rng.chance(0.85)) {
      const line = this.rng.pick(NPC_DIALOG[npc.id].greet);
      setTimeout(() => this.ui.toast(`<b style="color:${npc.color}">${npc.name}:</b> “${line}”`, true, 4600), 700);
    }
    for (const omen of omenWatch(s)) {
      setTimeout(() => this.ui.toast(
        omen.ready
          ? `✦ <b>Omen aligned:</b> ${omen.name} can bite here, now. ${omen.omen}`
          : `✦ Omen watch: ${omen.name} is near its hour. ${omen.omen}`,
        false, 5600), 1500);
    }
    this.sound.splash(true);
    this.advanceClock(30);
    const done = applyQuestEvent(s, { type: 'travel' });
    for (const { quest } of done) this.ui.toast(`Quest complete: <b>${quest.title}</b> — claim in Quests.`, false, 4200);
    this.sound.travelBell();
    this.ui.toast(`<b>${LOCATION_BY_ID[locId].name}</b> — ${LOCATION_BY_ID[locId].tag}.`, false, 3800);
    this.ui.refreshHud();
    this.saveNow();
  }
  claimQuest(npcId, questId) {
    const s = this.state;
    const npc = NPCS.find((n) => n.id === npcId);
    const quest = npc.quests.find((q) => q.id === questId);
    const rec = s.quests[questId];
    if (!rec || !rec.done || rec.claimed) return;
    rec.claimed = true;
    s.stats.questsDone += 1;
    s.today.questsDone += 1;
    s.coins += quest.reward;
    this.sound.questDone();
    const thanks = this.rng.pick(NPC_DIALOG[npc.id].thanks);
    this.ui.toast(`${npc.name} pays <b>${fmtCoins(quest.reward)} coins</b>. “${thanks}”`, false, 4400);
    this.checkAchievements();
    this.saveNow();
  }
  enterCup() {
    const s = this.state;
    if (s.cup || !this.spend(150)) return;
    s.cup = startCup(s, this.rng);
    this.sound.fanfare();
    this.ui.toast('🏆 <b>Atlas Cup heat started!</b> 90 minutes — every catch counts, anywhere.', false, 4600);
    setTimeout(() => this.ui.toast(this.rng.pick(RIVAL_TAUNTS), true, 4200), 1200);
    this.ui.refreshHud();
    this.saveNow();
  }
  finishCup() {
    const s = this.state;
    if (!s.cup) return;
    const rows = cupStandings(s);
    const place = rows.findIndex((r) => r.me) + 1;
    const prize = place === 1 ? 900 : place === 2 ? 450 : place === 3 ? 250 : 60;
    if (place === 1) s.cupWins += 1;
    s.coins += prize;
    s.cup = null;
    this.sound.fanfare();
    this.ui.toast(`🏆 Cup finished: <b>${place}${place === 1 ? 'st' : place === 2 ? 'nd' : place === 3 ? 'rd' : 'th'} place</b> — prize ${fmtCoins(prize)} coins. Winner: ${rows[0].name}.`, false, 6200);
    this.checkAchievements();
    this.ui.refreshHud();
    this.saveNow();
  }
  challengeBoss(speciesId) {
    const sp = SPECIES_BY_ID[speciesId];
    this.bossChallenge = speciesId;
    this.ui.toast(`⚔ <b>${sp.name}</b> stirs below. Cast deep and hold on.`, false, 4600);
    this.sound.bossSting();
    this.sound.thunder();
    this.aimFrac = 0.88;
    this.phase = 'aim';
    this.updatePrompt();
  }
  craft(recipeId) {
    const s = this.state;
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe || s.creel.length < recipe.fishCost || s.coins < recipe.coinCost) { this.sound.error(); return; }
    // Smallest fish first.
    s.creel.sort((a, b) => a.kg - b.kg);
    s.creel.splice(0, recipe.fishCost);
    if (recipe.coinCost) this.spend(recipe.coinCost);
    if (recipe.kind === 'bait') {
      s.baits[recipe.bait] = (s.baits[recipe.bait] || 0) + recipe.yield;
      this.ui.toast(`Crafted <b>${recipe.name}</b>.`, true, 3200);
    } else {
      s.buffs[recipe.buff] = absMin(s) + recipe.hours * 60;
      this.ui.toast(`Ate <b>${recipe.name}</b> — buff active ${recipe.hours}h.`, false, 3800);
    }
    this.sound.buy();
    this.ui.refreshHud();
    this.saveNow();
  }
  creelToTank(index) {
    const s = this.state;
    if (s.aquarium.length >= 12 || !s.creel[index]) return;
    s.aquarium.push(s.creel.splice(index, 1)[0]);
    this.sound.splash(false);
    this.saveNow();
  }
  tankToCreel(index) {
    const s = this.state;
    if (!s.aquarium[index]) return;
    s.creel.push(s.aquarium.splice(index, 1)[0]);
    this.saveNow();
  }
  exportSeason() {
    return exportSave(this.state);
  }
  importSeason(code) {
    const loaded = importSave(code);
    if (!loaded) {
      this.sound.error();
      this.ui.toast('That save code did not parse. Season unchanged.', false, 3800);
      return false;
    }
    this.state = loaded;
    this.resetToAim();
    this.sound.setAmbience(LOCATION_BY_ID[loaded.locationId].ambience, loaded.weather);
    this.sound.startMusic(LOCATION_BY_ID[loaded.locationId].ambience,
      timeBand(loaded.clockMin) === 'night');
    this.ui.toast(`Season imported — <b>Day ${loaded.day}</b>, ${LOCATION_BY_ID[loaded.locationId].name}.`, false, 4200);
    this.ui.refreshHud();
    this.saveNow();
    return true;
  }
  toggleMute() {
    this.state.muted = !this.state.muted;
    this.sound.setMuted(this.state.muted);
    this.ui.refreshHud();
    this.saveNow();
  }
  toggleSetting(key) {
    const s = this.state;
    s.settings = { particles: true, shake: true, music: true, ...(s.settings || {}) };
    s.settings[key] = !s.settings[key];
    if (key === 'music') {
      if (s.settings.music) {
        this.sound.startMusic(LOCATION_BY_ID[s.locationId].ambience,
          timeBand(s.clockMin) === 'night');
      } else this.sound.stopMusic();
    }
    if (key === 'shake' && !s.settings.shake) this.shake = 0;
    this.sound.uiClick();
    this.saveNow();
    return s.settings[key];
  }
  onPanelClosed() {
    this.updatePrompt();
    this.ui.refreshHud();
  }

  // ---------- tutorial ----------
  showTutorial() {
    const step = TUTORIAL[this.tutorialStep];
    if (!step) return this.endTutorial();
    $('tut-title').textContent = step.title;
    $('tut-body').textContent = step.body;
    $('tut-steps').innerHTML = TUTORIAL.map((_, i) =>
      `<span class="${i <= this.tutorialStep ? 'on' : ''}"></span>`).join('');
    $('tutorial').classList.add('show');
  }
  advanceTutorial(actionId) {
    if (this.tutorialStep < 0) return;
    const step = TUTORIAL[this.tutorialStep];
    if (step && step.id === actionId) {
      this.tutorialStep += 1;
      if (this.tutorialStep >= TUTORIAL.length) this.endTutorial();
      else this.showTutorial();
    }
  }
  endTutorial() {
    this.tutorialStep = -1;
    this.state.tutorialDone = true;
    $('tutorial').classList.remove('show');
    this.saveNow();
  }

  // ---------- input ----------
  bindChrome() {
    $('btn-new').addEventListener('click', () => { this.sound.unlock(); this.newSeason(); });
    $('btn-continue').addEventListener('click', () => { this.sound.unlock(); this.continueSeason(); });
    $('btn-how').addEventListener('click', () => this.ui.open('help'));
    $('btn-mute').addEventListener('click', () => { this.sound.unlock(); this.toggleMute(); });
    $('btn-pause').addEventListener('click', () => this.ui.open('pause'));
    $('castbtn').addEventListener('click', () => this.primaryAction());
    document.querySelectorAll('[data-panel]').forEach((b) => {
      b.addEventListener('click', () => {
        this.sound.unlock();
        if (this.phase === 'fight' || this.phase === 'catch') {
          this.ui.toast('Finish this fish first!', true, 2400);
          return;
        }
        this.ui.open(b.dataset.panel);
      });
    });
    $('bait-prev').addEventListener('click', () => this.cycleBait(-1));
    $('bait-next').addEventListener('click', () => this.cycleBait(1));
    $('catch-keep').addEventListener('click', () => this.resolveCatch('keep'));
    $('catch-release').addEventListener('click', () => this.resolveCatch('release'));
    $('catch-tank').addEventListener('click', () => this.resolveCatch('tank'));
  }

  cycleBait(dir) {
    const ids = BAITS.map((b) => b.id);
    let i = ids.indexOf(this.state.baitId);
    for (let n = 0; n < ids.length; n++) {
      i = (i + dir + ids.length) % ids.length;
      if ((this.state.baits[ids[i]] || 0) > 0 || n === ids.length - 1) break;
    }
    this.state.baitId = ids[i];
    this.sound.plip();
    this.ui.refreshHud();
    this.updatePrompt();
  }
  selectBait(index) {
    if (!BAITS[index]) return;
    this.state.baitId = BAITS[index].id;
    this.sound.plip();
    this.ui.refreshHud();
    this.updatePrompt();
  }

  bindInput() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) { this.keys.add(e.code); return; }
      this.keys.add(e.code);
      this.sound.unlock();
      const code = e.code;
      if (code === 'Space') {
        e.preventDefault();
        if (this.phase === 'fight') this.reeling = true;
        else this.primaryAction();
      } else if (code === 'KeyQ' && this.phase === 'fight') this.useSkill('burst');
      else if (code === 'KeyE' && this.phase === 'fight') this.useSkill('steady');
      else if (code === 'KeyM') this.toggleMute();
      else if (code === 'KeyB') this.cycleBait(1);
      else if (code.startsWith('Digit')) this.selectBait(parseInt(code.slice(5), 10) - 1);
      else if (code === 'Escape') {
        if (this.ui.isOpen) this.ui.close();
        else if (this.phase !== 'title') this.ui.open('pause');
      } else if (code === 'KeyT' && this.phase === 'aim') this.ui.open('travel');
      else if (code === 'KeyS' && this.phase === 'aim') this.ui.open('shop');
      else if (code === 'KeyJ' && this.phase === 'aim') this.ui.open('journal');
      else if (code === 'KeyC' && this.phase === 'aim') this.ui.open('tourney');
      else if (code === 'KeyH' && this.phase !== 'title') this.ui.open('help');
      else if (code === 'KeyP' && this.phase !== 'title') this.ui.open('pause');
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Space') this.reeling = false;
    });
    const toGameX = (clientX) => {
      const rect = this.canvas.getBoundingClientRect();
      return ((clientX - rect.left) / rect.width) * 1280;
    };
    this.canvas.addEventListener('mousemove', (e) => {
      if (this.phase === 'aim') {
        this.aimFrac = clamp(fracForX(toGameX(e.clientX)), 0.02, 1);
      }
    });
    this.canvas.addEventListener('mousedown', (e) => {
      this.sound.unlock();
      if (this.phase === 'fight') { this.reeling = true; return; }
      if (this.phase === 'aim') this.aimFrac = clamp(fracForX(toGameX(e.clientX)), 0.02, 1);
      this.primaryAction();
    });
    window.addEventListener('mouseup', () => { this.reeling = false; });
    this.canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.sound.unlock();
      const touch = e.touches[0];
      if (this.phase === 'fight') { this.reeling = true; return; }
      if (this.phase === 'aim') this.aimFrac = clamp(fracForX(toGameX(touch.clientX)), 0.02, 1);
      this.primaryAction();
    }, { passive: false });
    this.canvas.addEventListener('touchmove', (e) => {
      if (this.phase === 'aim') {
        this.aimFrac = clamp(fracForX(toGameX(e.touches[0].clientX)), 0.02, 1);
      }
    }, { passive: true });
    this.canvas.addEventListener('touchend', () => { this.reeling = false; });
  }

  useSkill(which) {
    if (!this.fight) return;
    const ok = which === 'burst' ? this.fight.useBurst() : this.fight.useSteady();
    if (ok) {
      this.sound.skill();
      this.particles.text(this.fightFishX, WATER_Y - 96,
        which === 'burst' ? 'REEL BURST!' : 'STEADY HAND', which === 'burst' ? '#ffcf6e' : '#4fe0c0', 20);
      if (which === 'burst') this.particles.splash(this.fightFishX, WATER_Y + 6, 18);
    } else this.sound.error();
  }

  // ---------- per-frame ----------
  frame(now) {
    const dt = Math.min(0.05, (now - (this._lastNow || now)) / 1000);
    this._lastNow = now;
    this.step(dt);
    this.draw();
    requestAnimationFrame((n) => this.frame(n));
  }

  step(dt) {
    this.t += dt;
    if (this.state.settings && this.state.settings.shake === false) this.shake = 0;
    this.shake = Math.max(0, this.shake - dt * 16);
    this.lightning = Math.max(0, this.lightning - dt * 2.6);
    this.particles.step(dt);
    // ambient jumping fish
    this.jumperTimer -= dt;
    if (this.jumperTimer <= 0 && this.phase !== 'title') {
      this.jumperTimer = this.rng.range(2.2, 6.5);
      const here = Object.values(SPECIES_BY_ID).filter((sp) => sp.homes.includes(this.state.locationId) && sp.rarity !== 'boss');
      const sp = this.rng.pick(here);
      const x0 = this.rng.range(480, 1080);
      this.jumpers.push({
        sp, x0, x1: x0 + this.rng.range(-130, 130), life: 0, ttl: 0.85,
        height: this.rng.range(38, 84), len: this.rng.range(44, 78),
      });
      if (this.rng.chance(0.5)) this.particles.splash(x0, WATER_Y + 8, 10);
    }
    for (const j of this.jumpers) j.life += dt;
    this.jumpers = this.jumpers.filter((j) => j.life < j.ttl);
    if (this.state.weather === 'storm' && this.phase !== 'title') {
      this.thunderTimer -= dt;
      if (this.thunderTimer <= 0) {
        this.thunderTimer = this.rng.range(4, 11);
        this.lightning = 1;
        this.lightningX = this.rng.range(240, 1160);
        setTimeout(() => this.sound.thunder(), 240);
      }
    }
    // Ambient waterside ticker: a line of local colour every ~75 seconds.
    this.tickerTimer = (this.tickerTimer ?? 50) - dt;
    if (this.tickerTimer <= 0 && this.phase === 'aim' && !this.ui.isOpen) {
      this.tickerTimer = this.rng.range(65, 110);
      const npc = NPCS.find((n) => n.home === this.state.locationId);
      const lines = [
        npc ? `${npc.name.split(' ')[0]}: “${NPC_DIALOG[npc.id].idle}”` : null,
        'A gull inspects your creel and files no complaint.',
        'Somewhere under the boat, something large changes its mind.',
        'The water keeps its own ledger. You are a line in it.',
        'A distant splash. Probably a mullet. Probably.',
        'The lanterns sway. The fish are reading again.',
      ].filter(Boolean);
      const hint = nextHint(this.state);
      this.ui.toast(hint && this.rng.chance(0.6) ? `💡 ${hint}` : this.rng.pick(lines), true, 4400);
    }
    if (this.ui.isOpen || this.phase === 'title') return;

    // Clock: 1 real second = 2 game minutes (slower while fighting).
    const clockRate = this.phase === 'fight' ? 0.7 : this.phase === 'catch' ? 0.3 : 2;
    this.advanceClock(dt * clockRate);
    if (this.t - this.lastSaveAt > 30) this.saveNow();

    if (this.phase === 'aim') {
      const dir = (this.keys.has('ArrowRight') || this.keys.has('KeyD') ? 1 : 0)
        - (this.keys.has('ArrowLeft') || this.keys.has('KeyA') ? 1 : 0);
      if (dir) this.aimFrac = clamp(this.aimFrac + dir * dt * 0.55, 0.02, 1);
    } else if (this.phase === 'power') {
      this.power += this.powerDir * dt * 1.35;
      if (this.power >= 1) { this.power = 1; this.powerDir = -1; }
      if (this.power <= 0) { this.power = 0; this.powerDir = 1; }
    } else if (this.phase === 'castfly') {
      this.castAnim.t += dt;
      if (this.castAnim.t >= this.castAnim.dur) this.landCast();
    } else if (this.phase === 'wait') {
      this.waitElapsed += dt;
      const plan = this.waitPlan;
      while (plan.fakes.length && this.waitElapsed >= plan.fakes[0]) {
        plan.fakes.shift();
        this.bobber.dip = 7;
        this.sound.fakeBite();
        this.particles.ring(this.bobber.x, WATER_Y + 8, 'rgba(220,246,255,0.7)', 40);
        setTimeout(() => { if (this.phase === 'wait') this.bobber.dip = 0; }, 260);
      }
      if (this.waitElapsed >= plan.waitSec) this.plunge();
    } else if (this.phase === 'plunge') {
      if (this.t - this.plungeAt > 1.25) {
        this.bobber.plunge = false;
        this.particles.text(this.bobber.x, WATER_Y - 56, 'it got away…', '#ff8fa3', 20);
        this.sound.escape();
        this.resetToAim();
      }
    } else if (this.phase === 'fight' && this.fight) {
      const dragDelta = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0)
        - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
      const events = this.fight.step(dt, { reeling: this.reeling, dragDelta });
      const f = this.fight;
      // Fish position tracks distance; surges throw spray.
      const targetX = clamp(430 + f.distance * 26, 470, 1140);
      this.fightFishX = lerp(this.fightFishX, targetX, dt * 3.2);
      if (this.reeling) this.sound.reelTick(1 + f.tension);
      if (f.tension > 0.84 && this.rng.chance(dt * 7)) this.sound.creak(f.tension);
      if (f.phase === 'surge' && this.rng.chance(dt * 9)) {
        this.particles.splash(this.fightFishX, WATER_Y + 4, 12);
        this.shake = Math.max(this.shake, 2.2);
      }
      for (const ev of events) {
        if (ev.type === 'phase' && f.sp.boss) {
          $('fight-fish').textContent = `${f.sp.name} — ${f.sp.boss[f.bossPhaseIdx]}`;
          this.particles.text(this.fightFishX, WATER_Y - 110, f.sp.boss[f.bossPhaseIdx] + '!', '#ff8fa3', 22);
        }
        if (ev.type === 'caught' || ev.type === 'escaped' || ev.type === 'snapped') {
          this.endFight(ev.type);
          break;
        }
      }
      if (this.fight) this.refreshFightUi();
    }
    this.particles.enabled = !this.state.settings || this.state.settings.particles !== false;
    // HUD clock refresh ~2x/sec
    if (Math.floor(this.t * 2) !== this._hudTick) {
      this._hudTick = Math.floor(this.t * 2);
      this.ui.refreshHud();
    }
  }

  refreshFightUi() {
    const f = this.fight;
    if (!f) return;
    $('tensionneedle').style.left = `${clamp(f.tension, 0, 1) * 100}%`;
    $('fight-stamina').style.width = `${f.staminaFrac * 100}%`;
    $('fight-dist').textContent = `${Math.max(0, f.distance).toFixed(0)} m · ${f.phase}`;
    const burst = $('skill-burst');
    burst.textContent = f.burstCd > 0 ? `Q · Burst ${f.burstCd.toFixed(0)}s` : 'Q · Reel Burst';
    burst.classList.toggle('cd', f.burstCd > 0);
    const steady = $('skill-steady');
    steady.textContent = f.steadyCd > 0 ? `E · Steady ${f.steadyCd.toFixed(0)}s` : 'E · Steady Hand';
    steady.classList.toggle('cd', f.steadyCd > 0);
    $('fight-drag').textContent = `Drag ${Math.round(f.drag * 100)}%`;
  }

  draw() {
    const s = this.state;
    const loc = LOCATION_BY_ID[s.locationId];
    let lineTo = null;
    let lineSag = 26;
    let lineHot = false;
    let rodBend = 0;
    let rodAngle = -0.72;
    let hooked = null;
    if (this.phase === 'power') {
      rodAngle = -0.72 - this.power * 0.55;
      rodBend = this.power * 0.35;
    } else if (this.phase === 'castfly' && this.castAnim) {
      const a = this.castAnim;
      const p = clamp(a.t / a.dur, 0, 1);
      rodAngle = lerp(-1.25, -0.35, p);
      const x = lerp(a.x0, a.x1, p);
      const y = lerp(a.y0, WATER_Y + 4, p) - Math.sin(p * Math.PI) * 190;
      lineTo = { x, y };
      lineSag = 8;
    } else if (this.phase === 'wait' || this.phase === 'plunge') {
      lineTo = { x: this.bobber.x, y: WATER_Y + 2 + (this.bobber.dip || 0) };
      lineSag = 34;
      rodBend = this.phase === 'plunge' ? 0.55 : 0.08;
    } else if (this.phase === 'fight' && this.fight) {
      const f = this.fight;
      const fishY = WATER_Y + 16 + Math.sin(this.t * 3.4) * 7 - (f.phase === 'surge' ? 12 : 0);
      hooked = { sp: f.sp, fish: f.fish, x: this.fightFishX, y: fishY };
      lineTo = { x: this.fightFishX + 40, y: fishY - 8 };
      lineSag = clamp(30 - f.tension * 34, 2, 30);
      lineHot = f.tension > 0.84;
      rodBend = 0.25 + f.tension * 0.85;
      rodAngle = -0.58;
    } else if (this.phase === 'aim') {
      rodAngle = -0.72 + Math.sin(this.t * 1.3) * 0.03;
    }
    this.painter.draw({
      state: s, loc, t: this.t, phase: this.phase,
      aimFrac: this.aimFrac, power: this.power, sweet: this.sweet,
      bobber: this.bobber, lineTo, lineSag, lineHot, rodBend, rodAngle,
      rodGrip: { x: 44, y: -86 },
      anglerLean: this.phase === 'fight' ? -0.06 - (this.fight?.tension || 0) * 0.08 : 0,
      hooked, jumpers: this.jumpers, particles: this.particles,
      shake: this.shake, lightning: this.lightning, lightningX: this.lightningX,
    });
  }
}

const game = new Game();
// Automation / smoke-test surface (also handy for curious players).
window.__tidebound = {
  game,
  get state() { return game.state; },
  get phase() { return game.phase; },
  act: () => game.primaryAction(),
  setReeling: (v) => { game.reeling = !!v; },
  openPanel: (name) => game.ui.open(name),
  closePanel: () => game.ui.close(),
  newSeason: () => game.newSeason(),
  resolveCatch: (a) => game.resolveCatch(a),
  version: 'tidebound-atlas-1.0',
};

