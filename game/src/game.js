// game.js — the state machine of Moonwater Atlas: aiming, casting, reading
// nibbles, hooking the plunge, fighting the fish, and everything around the
// water (travel, shop, journal, quests, tournament, days and weather).
// Rendering lives in render-scene/render-panels; rules in fishing-logic.

import {
  LOCATIONS, LOCATION_BY_ID, BAITS, BAIT_BY_ID, GEAR, QUEST_BY_ID,
  WEATHERS, WEATHER_IDS, RIVALS, TOURNAMENT, TUTORIAL_STEPS, FESTIVAL,
} from "./data-world.js";
import { SPECIES, speciesById } from "./data-species.js";
import {
  clamp, lerp, mulberry32, timeBand, planBite, rollCatch, createFight,
  stepFight, creelValue, questProgressFor, questStateProgress, rivalCatch,
} from "./fishing-logic.js";
import { SoundBank } from "./audio-synth.js";
import { drawScene, W, H, WATER_Y, ANGLER } from "./render-scene.js";
import {
  drawHUD, drawPowerMeter, drawFightMeter, drawBiteCue, drawTutorial,
  drawTitle, drawTravel, drawShop, drawJournal, drawQuests, drawHelp,
  drawPause, drawCatchCard, drawDayEnd, drawTournamentResult,
} from "./render-panels.js";

const DEPTH_ORDER = ["shallow", "mid", "deep"];

export class MoonwaterGame {
  constructor(canvas, { seed = 20261214 } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.sound = new SoundBank();
    this.rng = mulberry32(seed);
    this.time = 0;
    this.frozen = false;
    this.keys = new Set();
    this.reset(seed);
    this.bindInput();
  }

  reset(seed) {
    this.rng = mulberry32(seed);
    this.state = {
      screen: "title",
      prevScreen: "play",
      phase: "aim",
      loc: "lantern",
      day: 1,
      clock: 17.4,
      weather: "clear",
      weatherTimer: 55,
      lightning: 0,
      coins: 140,
      earnedTotal: 0,
      creel: [],
      journal: {},
      gear: { rod: 0, reel: 0, boat: 0 },
      bait: "worm",
      baitStock: { worm: 14, cricket: 6, shrimp: 3, roe: 2, lure: 0, goldfly: 1 },
      ownsLure: false,
      depth: "mid",
      aimAngle: -0.58,
      showAim: true,
      power: 0,
      chargeDir: 1,
      fly: null,
      bobber: null,
      bitePlan: null,
      biteTimer: 0,
      nibbleIdx: 0,
      nibbleFlash: 0,
      pendingCtx: null,
      fight: null,
      catchCard: null,
      questId: "q-first-light",
      questProgress: 0,
      questBaseline: 0,
      questShown: 0,
      questChoice: null,
      completedQuests: [],
      tournament: { active: false, timeLeft: 0, kg: 0, rivals: [], rivalTimer: 0 },
      tournamentResult: null,
      daySummary: null,
      dayCaught: 0,
      dayBest: null,
      daySoldValue: 0,
      journalLoc: "lantern",
      tutorialStep: 0,
      tutorialText: TUTORIAL_STEPS[0].text,
      message: "",
      messageTimer: 0,
      prompt: "",
      muted: false,
      mouse: { x: W / 2, y: H / 2 },
      buttons: [],
      particles: [],
      floaters: [],
      ambient: [],
      stats: {
        casts: 0, hooks: 0, perfects: 0, caught: 0,
        escapes: 0, snaps: 0, bestKg: 0, tournaments: 0, shiny: 0, legends: 0,
      },
    };
    this.state.castLanding = (power) => this.castLanding(power);
    for (let i = 0; i < 9; i++) this.spawnAmbient(true);
    this.updatePrompt();
  }

  // ---- geometry -----------------------------------------------------------
  castLanding(power) {
    const rodCast = GEAR.rod.tiers[this.state.gear.rod].cast;
    const aimBoost = clamp((-this.state.aimAngle - 0.12) / 1.1, 0.25, 1.15);
    const dist = (240 + power * 600 * rodCast) * (0.72 + aimBoost * 0.38);
    const depthY = { shallow: 22, mid: 54, deep: 92 }[this.state.depth];
    return {
      x: clamp(ANGLER.x + 130 + dist, 430, 1215),
      y: WATER_Y + depthY + power * 26,
      frac: clamp(dist / 900, 0, 1),
    };
  }

  // ---- input --------------------------------------------------------------
  bindInput() {
    const toGame = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: (event.clientX - rect.left) / rect.width * W,
        y: (event.clientY - rect.top) / rect.height * H,
      };
    };
    this.canvas.addEventListener("pointermove", (event) => {
      const p = toGame(event);
      this.state.mouse = p;
      if (this.state.screen === "play" && ["aim", "charge"].includes(this.state.phase)) {
        const hand = { x: ANGLER.x + 26, y: ANGLER.y - 78 };
        const ang = Math.atan2(p.y - hand.y, Math.max(40, p.x - hand.x));
        this.state.aimAngle = clamp(ang, -1.28, -0.1);
        this.advanceTutorial("aim");
      }
    });
    this.canvas.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      this.sound.ensure();
      const p = toGame(event);
      this.state.mouse = p;
      if (this.clickButton(p)) return;
      this.pressAction();
    });
    window.addEventListener("pointerup", () => this.releaseAction());
    this.canvas.addEventListener("wheel", (event) => {
      event.preventDefault();
      if (this.state.screen === "play") this.cycleDepth(event.deltaY > 0 ? 1 : -1);
    }, { passive: false });
    window.addEventListener("keydown", (event) => {
      if (event.repeat && event.code !== "Space") return;
      this.sound.ensure();
      this.keys.add(event.code);
      this.handleKey(event);
    });
    window.addEventListener("keyup", (event) => {
      this.keys.delete(event.code);
      if (event.code === "Space") this.releaseAction();
    });
  }

  clickButton(p) {
    const buttons = this.state.buttons;
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        this.sound.click();
        this.handleAction(b.action, b.data);
        return true;
      }
    }
    return false;
  }

  pressAction() {
    const s = this.state;
    if (s.catchCard) { this.handleAction("dismissCatch"); return; }
    if (s.screen !== "play") return;
    if (s.phase === "aim") this.beginCharge();
    else if (s.phase === "wait" || s.phase === "bite") this.tryHook();
    // During a fight, holding is read from keys/pointer each frame.
    this.pointerHeld = true;
  }

  releaseAction() {
    const s = this.state;
    this.pointerHeld = false;
    if (s.screen === "play" && s.phase === "charge") this.releaseCast();
  }

  get reelingHeld() {
    return this.keys.has("Space") || !!this.pointerHeld;
  }

  handleKey(event) {
    const s = this.state;
    const code = event.code;
    if (["Space", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(code)) {
      event.preventDefault();
    }
    if (code === "KeyM") { this.handleAction("mute"); return; }
    if (s.catchCard) {
      if (code === "Space" || code === "Enter" || code === "Escape") this.handleAction("dismissCatch");
      return;
    }
    if (s.screen === "title") {
      if (code === "Space" || code === "Enter") this.handleAction("start");
      if (code === "KeyH") this.handleAction("help");
      return;
    }
    if (code === "Escape") {
      if (s.screen === "pause") this.handleAction("resume");
      else if (s.screen !== "play") this.handleAction("closePanel");
      else this.handleAction("pause");
      return;
    }
    if (code === "KeyP") {
      this.handleAction(s.screen === "pause" ? "resume" : "pause");
      return;
    }
    if (s.screen !== "play") return;

    switch (code) {
      case "Space":
        if (!event.repeat) this.pressAction();
        break;
      case "ArrowLeft": s.aimAngle = clamp(s.aimAngle - 0.045, -1.28, -0.1); break;
      case "ArrowRight": s.aimAngle = clamp(s.aimAngle + 0.045, -1.28, -0.1); break;
      case "KeyQ": this.cycleDepth(-1); break;
      case "KeyE": this.cycleDepth(1); break;
      case "KeyB": this.cycleBait(); break;
      case "KeyT": this.openPanel("travel"); this.advanceTutorial("travel"); break;
      case "KeyS": this.openPanel("shop"); this.advanceTutorial("sell"); break;
      case "KeyJ": s.journalLoc = s.loc; this.openPanel("journal"); break;
      case "KeyK": this.openPanel("quests"); break;
      case "KeyH": this.openPanel("help"); break;
      case "KeyU": this.startTournament(); break;
      case "KeyN": this.endDay(); break;
      default: {
        const digit = /^Digit([1-6])$/.exec(code);
        if (digit) this.selectBait(BAITS[Number(digit[1]) - 1].id, true);
      }
    }
    this.updatePrompt();
  }

  // ---- actions from panels --------------------------------------------------
  handleAction(action, data) {
    const s = this.state;
    switch (action) {
      case "start":
        s.screen = "play";
        this.say("Lantern Lake at dusk. Aim, hold SPACE, and cast past the lanterns.");
        break;
      case "help": this.openPanel("help"); break;
      case "pause": s.prevScreen = s.screen; s.screen = "pause"; break;
      case "resume": s.screen = "play"; break;
      case "mute":
        s.muted = this.sound.setMuted(!s.muted);
        this.say(s.muted ? "Sound off." : "Sound on.");
        break;
      case "closePanel": s.screen = "play"; break;
      case "travel": this.travelTo(data); break;
      case "locked": this.say(`You need the ${GEAR.boat.tiers[LOCATION_BY_ID[data].boatNeeded].name} — see the shop.`); this.sound.deny(); break;
      case "sellCreel": this.sellCreel(); break;
      case "buyBait": this.buyBait(data); break;
      case "selectBait": this.selectBait(data, true); break;
      case "buyGear": this.buyGear(data); break;
      case "journalLoc": s.journalLoc = data; break;
      case "questChoice": this.chooseQuest(data); break;
      case "dismissCatch":
        s.catchCard = null;
        if (s.questChoice) s.screen = "quests";
        break;
      case "dismissDay": s.daySummary = null; s.screen = "play"; break;
      case "dismissTournament": s.tournamentResult = null; s.screen = "play"; break;
      default: break;
    }
    this.updatePrompt();
  }

  openPanel(screen) {
    const s = this.state;
    if (s.screen === "play" || s.screen === "title") s.prevScreen = s.screen;
    s.screen = screen;
  }

  say(message, seconds = 3.4) {
    this.state.message = message;
    this.state.messageTimer = seconds;
    const status = document.getElementById("status");
    if (status) status.textContent = message;
  }

  advanceTutorial(stepId) {
    const s = this.state;
    const current = TUTORIAL_STEPS[s.tutorialStep];
    if (current && current.id === stepId) {
      s.tutorialStep++;
      s.tutorialText = TUTORIAL_STEPS[s.tutorialStep]?.text || "";
    }
  }

  // ---- casting, biting, fighting -------------------------------------------
  beginCharge() {
    const s = this.state;
    if (s.bait !== "lure" && s.baitStock[s.bait] <= 0) {
      this.say(`Out of ${BAIT_BY_ID[s.bait].name}! Press B for other bait, S for the shop.`);
      this.sound.deny();
      return;
    }
    s.phase = "charge";
    s.power = 0;
    s.chargeDir = 1;
    this.advanceTutorial("charge");
  }

  releaseCast() {
    const s = this.state;
    const landing = this.castLanding(s.power);
    if (s.bait !== "lure") s.baitStock[s.bait]--;
    s.stats.casts++;
    s.phase = "fly";
    s.fly = {
      x: 420, y: 300, t: 0, dur: 0.55 + s.power * 0.4,
      fromX: 420, fromY: 300, toX: landing.x, toY: landing.y,
      frac: landing.frac, power: s.power,
    };
    this.sound.castWhoosh();
    this.updatePrompt();
  }

  landCast() {
    const s = this.state;
    s.bobber = { x: s.fly.toX, y: s.fly.toY };
    s.pendingCtx = {
      loc: s.loc,
      depth: s.depth,
      band: timeBand(s.clock),
      weather: s.weather,
      bait: s.bait,
      castFrac: s.fly.frac,
      day: s.day,
      rodTier: s.gear.rod,
    };
    s.bitePlan = planBite(this.rng, s.pendingCtx);
    s.biteTimer = 0;
    s.nibbleIdx = 0;
    s.phase = "wait";
    s.fly = null;
    this.sound.splash(false);
    this.burst(s.bobber.x, WATER_Y + 12, 16, "#dff2ff", "drop");
    this.ring(s.bobber.x, WATER_Y + 14);
    this.advanceTutorial("wait");
    this.updatePrompt();
  }

  tryHook() {
    const s = this.state;
    if (s.phase === "wait") {
      // Hooking a nibble — or nothing at all — scares the fish away.
      s.phase = "aim";
      s.bobber = null;
      s.stats.escapes++;
      this.sound.escape();
      this.say(s.nibbleFlash > 0
        ? "Too soon! That was only a nibble — wait for the plunge."
        : "Nothing there yet. Watch for the plunge, then hook.");
      this.updatePrompt();
      return;
    }
    if (s.phase !== "bite") return;
    const perfect = s.biteTimer <= s.bitePlan.perfectWindow;
    s.stats.hooks++;
    if (perfect) s.stats.perfects++;
    const caught = rollCatch(this.rng, { ...s.pendingCtx, perfect });
    s.fight = createFight(this.rng, caught, s.gear);
    s.phase = "fight";
    this.sound.hookSet(perfect);
    this.burst(s.bobber.x, WATER_Y + 10, perfect ? 30 : 18, perfect ? "#ffe9a8" : "#dff2ff", "drop");
    this.floater(s.bobber.x, WATER_Y - 66,
      perfect ? "PERFECT HOOK!" : "Hooked!", perfect ? "#ffe9a8" : "#ffffff", perfect ? 30 : 24);
    this.advanceTutorial("hook");
    this.updatePrompt();
  }

  landFish() {
    const s = this.state;
    const f = s.fight;
    const caught = {
      species: f.species, kg: f.kg, shiny: f.shiny,
      value: f.value, perfect: f.perfect,
    };
    s.creel.push(caught);
    s.stats.caught++;
    s.stats.bestKg = Math.max(s.stats.bestKg, f.kg);
    if (f.shiny) s.stats.shiny++;
    if (f.species.rarity === "legendary") s.stats.legends++;
    s.dayCaught++;
    if (!s.dayBest || f.kg > s.dayBest.kg) s.dayBest = caught;

    const entry = s.journal[f.species.id];
    const isNew = !entry;
    if (entry) {
      entry.count++;
      entry.best = Math.max(entry.best, f.kg);
      if (f.shiny) entry.shiny++;
    } else {
      s.journal[f.species.id] = { count: 1, best: f.kg, shiny: f.shiny ? 1 : 0 };
    }

    if (s.tournament.active) s.tournament.kg += f.kg;

    const quest = QUEST_BY_ID[s.questId];
    s.questProgress += questProgressFor(quest, caught, s.pendingCtx || {});

    s.catchCard = { ...caught, isNew };
    s.phase = "aim";
    s.fight = null;
    s.bobber = null;
    this.sound.catchJingle(f.species.rarity, f.shiny);
    this.burst(ANGLER.x + 90, WATER_Y - 60, 26, "#ffe9a8", "spark");
    this.advanceTutorial("reel");
    this.checkQuest();
    this.updatePrompt();
  }

  loseFish(kind) {
    const s = this.state;
    const name = s.fight ? s.fight.species.name : "The fish";
    if (kind === "snapped") {
      s.stats.snaps++;
      this.sound.snap();
      this.say(`The line snapped! The ${name} keeps your ${BAIT_BY_ID[s.bait].name}. Ease off in the red.`);
    } else {
      s.stats.escapes++;
      this.sound.escape();
      this.say(`The ${name} shook free. Keep tension in the green — never fully slack.`);
    }
    s.phase = "aim";
    s.fight = null;
    s.bobber = null;
    this.updatePrompt();
  }

  // ---- economy, travel, quests, tournament, days ----------------------------
  sellCreel() {
    const s = this.state;
    if (!s.creel.length) return;
    const value = creelValue(s.creel);
    const count = s.creel.length;
    s.coins += value;
    s.earnedTotal += value;
    s.daySoldValue += value;
    s.creel = [];
    this.sound.coin();
    this.say(`Sold ${count} fish for ${value} coins. The ledger smiles.`);
    this.checkQuest();
  }

  buyBait(id) {
    const s = this.state;
    const bait = BAIT_BY_ID[id];
    if (id === "lure" && s.ownsLure) { this.selectBait(id, true); return; }
    if (s.coins < bait.price) {
      this.say(`Not enough coins for ${bait.name} (${bait.price}c). Sell fish first.`);
      this.sound.deny();
      return;
    }
    s.coins -= bait.price;
    if (id === "lure") {
      s.ownsLure = true;
      this.say("Brass Lure tied on — reusable forever, hunters beware.");
    } else {
      s.baitStock[id] += 5;
      this.say(`Bought 5 × ${bait.name}.`);
    }
    this.sound.buy();
    this.selectBait(id, false);
  }

  selectBait(id, announce) {
    const s = this.state;
    if (id === "lure" && !s.ownsLure) {
      if (announce) this.say("You don't own the Brass Lure yet — 14c in the shop (S).");
      return;
    }
    s.bait = id;
    if (announce) this.say(`Bait: ${BAIT_BY_ID[id].name}${id === "lure" ? " (reusable)" : ` ×${s.baitStock[id]}`}`);
    this.updatePrompt();
  }

  cycleBait() {
    const s = this.state;
    const start = BAITS.findIndex((b) => b.id === s.bait);
    for (let i = 1; i <= BAITS.length; i++) {
      const next = BAITS[(start + i) % BAITS.length];
      if (next.id === "lure" && !s.ownsLure) continue;
      if (next.id !== "lure" && s.baitStock[next.id] <= 0) continue;
      this.selectBait(next.id, true);
      return;
    }
    this.say("No bait left at all! The shop (S) sells worms for 2c.");
    this.sound.deny();
  }

  cycleDepth(dir) {
    const s = this.state;
    const idx = DEPTH_ORDER.indexOf(s.depth);
    s.depth = DEPTH_ORDER[clamp(idx + dir, 0, DEPTH_ORDER.length - 1)];
    this.say(`Fishing ${s.depth} water.`);
    this.advanceTutorial("depth");
    this.updatePrompt();
  }

  buyGear(kind) {
    const s = this.state;
    const next = GEAR[kind].tiers[s.gear[kind] + 1];
    if (!next) return;
    if (s.coins < next.price) {
      this.say(`${next.name} costs ${next.price}c — you have ${s.coins}c.`);
      this.sound.deny();
      return;
    }
    s.coins -= next.price;
    s.gear[kind]++;
    this.sound.fanfare();
    this.say(`New ${GEAR[kind].label}: ${next.name}! ${next.note}`);
    this.checkQuest();
  }

  travelTo(locId) {
    const s = this.state;
    const loc = LOCATION_BY_ID[locId];
    if (s.gear.boat < loc.boatNeeded) { this.handleAction("locked", locId); return; }
    if (s.coins < loc.travelFee) {
      this.say(`The ferry to ${loc.name} costs ${loc.travelFee}c.`);
      this.sound.deny();
      return;
    }
    s.coins -= loc.travelFee;
    s.loc = locId;
    s.journalLoc = locId;
    s.clock = (s.clock + 0.8) % 24;
    s.phase = "aim";
    s.bobber = null;
    s.fight = null;
    s.screen = "play";
    this.rerollWeather();
    this.say(`${loc.name}. ${loc.blurb}`);
    this.sound.splash(false);
  }

  questShownValue() {
    const s = this.state;
    const quest = QUEST_BY_ID[s.questId];
    if (!quest) return 0;
    if (["earn", "discover", "tournament"].includes(quest.kind)) {
      return Math.max(0, questStateProgress(quest, s) - s.questBaseline);
    }
    if (quest.kind === "gearTier") return questStateProgress(quest, s);
    return s.questProgress;
  }

  checkQuest() {
    const s = this.state;
    const quest = QUEST_BY_ID[s.questId];
    s.questShown = this.questShownValue();
    if (!quest || s.questChoice) return;
    if (s.questShown >= quest.count) {
      s.coins += quest.reward;
      s.earnedTotal += quest.reward;
      s.completedQuests.push(quest.id);
      s.questChoice = quest.id;
      this.sound.fanfare();
      this.say(`Promise kept: “${quest.title}” +${quest.reward}c. Press K to choose what comes next.`, 5);
      if (!s.catchCard && s.screen === "play") s.screen = "quests";
    }
  }

  chooseQuest(which) {
    const s = this.state;
    const done = QUEST_BY_ID[s.questChoice];
    if (!done) return;
    const nextId = done[which].next;
    s.questChoice = null;
    s.questId = nextId;
    s.questProgress = 0;
    s.questBaseline = nextId ? questStateProgress(QUEST_BY_ID[nextId], s) : 0;
    s.questShown = this.questShownValue();
    s.screen = "play";
    if (nextId) this.say(`New promise: “${QUEST_BY_ID[nextId].title}” — ${QUEST_BY_ID[nextId].text}`, 5);
    else this.say("The atlas is written. Every water is yours, legend.", 5);
    this.checkQuest();
  }

  startTournament() {
    const s = this.state;
    if (s.tournament.active) { this.say("The Lantern Cup is already running!"); return; }
    if (s.coins < TOURNAMENT.entryFee) {
      this.say(`Lantern Cup entry is ${TOURNAMENT.entryFee}c — sell some fish first.`);
      this.sound.deny();
      return;
    }
    s.coins -= TOURNAMENT.entryFee;
    s.tournament = {
      active: true,
      timeLeft: TOURNAMENT.seconds,
      kg: 0,
      rivals: RIVALS.map((r) => ({ name: r.name, skill: r.skill, kg: 0 })),
      rivalTimer: 5,
    };
    this.sound.fanfare();
    this.say(`🏆 The Lantern Cup begins! Heaviest creel in ${TOURNAMENT.seconds} seconds wins ${TOURNAMENT.prizes[0]}c.`, 5);
  }

  finishTournament() {
    const s = this.state;
    const standings = [
      { name: "You", kg: Math.round(s.tournament.kg * 100) / 100 },
      ...s.tournament.rivals.map((r) => ({ name: r.name, kg: Math.round(r.kg * 100) / 100 })),
    ].sort((a, b) => b.kg - a.kg);
    standings.forEach((row, i) => { row.prize = TOURNAMENT.prizes[i] || 0; });
    const mine = standings.findIndex((r) => r.name === "You");
    const prize = standings[mine].prize;
    s.coins += prize;
    s.earnedTotal += prize;
    s.stats.tournaments++;
    s.tournament.active = false;
    s.tournamentResult = { standings, place: mine + 1 };
    s.screen = "tourney";
    if (mine === 0) this.sound.fanfare();
    else this.sound.coin();
    this.checkQuest();
  }

  endDay() {
    const s = this.state;
    if (s.tournament.active) { this.say("Finish the Lantern Cup first!"); return; }
    const festival = s.day === FESTIVAL.day;
    s.daySummary = {
      day: s.day,
      caught: s.dayCaught,
      bestName: s.dayBest ? s.dayBest.species.name : null,
      bestKg: s.dayBest ? s.dayBest.kg : 0,
      soldValue: s.daySoldValue,
      heldValue: creelValue(s.creel),
      festival,
    };
    s.day++;
    s.clock = 6.4;
    s.dayCaught = 0;
    s.dayBest = null;
    s.daySoldValue = 0;
    s.phase = "aim";
    s.bobber = null;
    s.fight = null;
    s.screen = "dayend";
    this.rerollWeather();
  }

  rerollWeather() {
    const s = this.state;
    const roll = this.rng();
    s.weather = roll < 0.42 ? "clear" : roll < 0.62 ? "rain"
      : roll < 0.78 ? "fog" : roll < 0.92 ? "wind" : "storm";
    s.weatherTimer = 48 + this.rng() * 42;
  }

  // ---- particles & ambient life ----------------------------------------------
  burst(x, y, count, color, kind) {
    for (let i = 0; i < count; i++) {
      const ang = this.rng() * Math.PI * 2;
      const speed = 30 + this.rng() * 130;
      this.state.particles.push({
        x, y, kind, color,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed - 70,
        size: kind === "spark" ? 5 + this.rng() * 6 : 1.6 + this.rng() * 2.6,
        life: 0.55 + this.rng() * 0.6,
        maxLife: 1.1,
      });
    }
  }

  ring(x, y) {
    this.state.particles.push({
      x, y, kind: "ring", color: "rgba(230,246,255,0.8)",
      vx: 0, vy: 0, size: 12, life: 0.9, maxLife: 0.9,
    });
  }

  floater(x, y, text, color, size) {
    this.state.floaters.push({ x, y, text, color, size, life: 1.5, maxLife: 1.5 });
  }

  spawnAmbient(anywhere = false) {
    const dir = this.rng() < 0.5 ? 1 : -1;
    this.state.ambient.push({
      x: anywhere ? 380 + this.rng() * 840 : dir > 0 ? 360 : 1240,
      y: WATER_Y + 46 + this.rng() * 190,
      dir,
      speed: 14 + this.rng() * 30,
      size: 34 + this.rng() * 46,
      jump: 0,
      jumpCooldown: 4 + this.rng() * 14,
    });
  }

  updateAmbient(dt) {
    const s = this.state;
    for (const a of s.ambient) {
      a.x += a.dir * a.speed * dt;
      a.y += Math.sin(this.time * 1.3 + a.size) * 4 * dt;
      a.jumpCooldown -= dt;
      if (a.jump > 0) {
        a.jump -= dt * 1.5;
        if (a.jump <= 0) this.ring(a.x, WATER_Y + 12);
      } else if (a.jumpCooldown <= 0 && a.y < WATER_Y + 110) {
        a.jump = 1;
        a.jumpCooldown = 7 + this.rng() * 18;
        this.burst(a.x, WATER_Y + 8, 7, "#dff2ff", "drop");
      }
    }
    s.ambient = s.ambient.filter((a) => a.x > 330 && a.x < 1280);
    while (s.ambient.length < 9) this.spawnAmbient();
  }

  // ---- main loop --------------------------------------------------------------
  update(dt) {
    const s = this.state;
    if (this.frozen) return;
    this.time += dt;
    s.messageTimer = Math.max(0, s.messageTimer - dt);
    s.nibbleFlash = Math.max(0, s.nibbleFlash - dt);
    s.lightning = Math.max(0, s.lightning - dt * 3.2);

    for (const p of s.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === "drop" ? 330 : 26) * dt;
      if (p.kind === "ring") p.size += 62 * dt;
    }
    s.particles = s.particles.filter((p) => p.life > 0);
    for (const f of s.floaters) {
      f.life -= dt;
      f.y -= 34 * dt;
    }
    s.floaters = s.floaters.filter((f) => f.life > 0);
    this.updateAmbient(dt);

    if (s.screen !== "play" || s.catchCard) return;

    // The clock and sky keep their own counsel.
    s.clock += dt / 52;
    if (s.clock >= 24) {
      s.clock -= 24;
      this.endDay();
      return;
    }
    s.weatherTimer -= dt;
    if (s.weatherTimer <= 0) {
      const before = s.weather;
      this.rerollWeather();
      if (s.weather !== before) {
        this.say(`${WEATHERS[s.weather].icon} Weather turns: ${WEATHERS[s.weather].name}. ${WEATHERS[s.weather].note}`);
        if (s.weather === "storm") this.sound.thunder();
      }
    }
    if (s.weather === "storm" && this.rng() < dt * 0.14) {
      s.lightning = 1;
      this.sound.thunder();
    }

    if (s.tournament.active) {
      s.tournament.timeLeft -= dt;
      s.tournament.rivalTimer -= dt;
      if (s.tournament.rivalTimer <= 0) {
        s.tournament.rivalTimer = 5.5 + this.rng() * 5;
        const rival = s.tournament.rivals[Math.floor(this.rng() * s.tournament.rivals.length)];
        const caught = rivalCatch(this.rng, rival, s.loc);
        rival.kg += caught.kg;
        this.say(`🏆 ${rival.name} lands a ${caught.species.name} (${caught.kg.toFixed(2)} kg). Cup total ${rival.kg.toFixed(2)} kg.`);
      }
      if (s.tournament.timeLeft <= 0) {
        this.finishTournament();
        return;
      }
    }

    switch (s.phase) {
      case "charge": {
        s.power += s.chargeDir * dt * 0.85;
        if (s.power >= 1) { s.power = 1; s.chargeDir = -1; }
        if (s.power <= 0) { s.power = 0; s.chargeDir = 1; }
        break;
      }
      case "fly": {
        const fly = s.fly;
        fly.t += dt;
        const frac = clamp(fly.t / fly.dur, 0, 1);
        fly.x = lerp(fly.fromX, fly.toX, frac);
        fly.y = lerp(fly.fromY, fly.toY, frac) - Math.sin(frac * Math.PI) * (120 + fly.power * 130);
        if (frac >= 1) this.landCast();
        break;
      }
      case "wait": {
        s.biteTimer += dt;
        const plan = s.bitePlan;
        while (s.nibbleIdx < plan.nibbles.length && s.biteTimer >= plan.nibbles[s.nibbleIdx]) {
          s.nibbleIdx++;
          s.nibbleFlash = 0.85;
          s.bobber.y += 5;
          this.sound.nibble();
          this.ring(s.bobber.x, WATER_Y + 14);
          setTimeout(() => { if (s.bobber) s.bobber.y -= 5; }, 180);
        }
        // Gentle bobbing.
        s.bobber.y += Math.sin(this.time * 2.6) * 5 * dt;
        if (s.biteTimer >= plan.plungeAt) {
          s.phase = "bite";
          s.biteTimer = 0;
          s.bobber.y += 13;
          this.sound.plunge();
          this.burst(s.bobber.x, WATER_Y + 8, 26, "#eaf7ff", "drop");
          this.ring(s.bobber.x, WATER_Y + 14);
          this.updatePrompt();
        }
        break;
      }
      case "bite": {
        s.biteTimer += dt;
        s.bobber.x += Math.sin(this.time * 16) * 26 * dt;
        if (s.biteTimer > s.bitePlan.hookWindow) {
          s.phase = "aim";
          s.bobber = null;
          s.stats.escapes++;
          this.sound.escape();
          this.say("Too slow — it spat the bait and left a story instead.");
          this.updatePrompt();
        }
        break;
      }
      case "fight": {
        const steer = (this.keys.has("KeyA") || this.keys.has("ArrowLeft") ? -1 : 0) +
          (this.keys.has("KeyD") || this.keys.has("ArrowRight") ? 1 : 0);
        const events = stepFight(this.rng, s.fight,
          { reeling: this.reelingHeld, steer }, dt);
        if (this.reelingHeld) this.sound.reelTick(s.fight.tension);
        if (s.fight.tension > 0.9 && this.rng() < dt * 2.4) this.sound.lineStrain();
        // The fish drags the bobber around as distance changes.
        const frac = clamp(s.fight.distance / s.fight.maxDistance, 0, 1.2);
        s.bobber.x = clamp(430 + frac * 640, 420, 1180);
        s.bobber.y = WATER_Y + 40 + frac * 44;
        for (const event of events) {
          if (event === "landed") this.landFish();
          else if (event === "snapped" || event === "escaped") this.loseFish(event);
          else if (event.startsWith("phase:") && s.fight) {
            const phase = event.slice(6);
            if (phase === "surge") this.floater(s.bobber.x, WATER_Y - 40, "SURGE!", "#ff8a6b", 24);
            if (phase === "zigzag") {
              this.floater(s.bobber.x, WATER_Y - 40,
                s.fight.steerNeed < 0 ? "◀ ZIGZAG" : "ZIGZAG ▶", "#d59bff", 24);
            }
          }
        }
        break;
      }
      default: break;
    }
    s.questShown = this.questShownValue();
  }

  updatePrompt() {
    const s = this.state;
    const prompts = {
      aim: "Aim with the mouse · hold SPACE to charge your cast",
      charge: "Release to cast — past the marker is the deep shelf!",
      fly: "…",
      wait: "Nibbles lie — hook only the plunge",
      bite: "PLUNGE! Press SPACE to hook!",
      fight: "Hold SPACE to reel · release on SURGE · A/D steer",
    };
    s.prompt = s.screen === "play" ? (prompts[s.phase] || "") : "";
  }

  draw() {
    const s = this.state;
    s.buttons = [];
    drawScene(this.ctx, s, this.time);
    if (s.screen === "title") {
      drawTitle(this.ctx, s, this.time);
      return;
    }
    // Full-screen panels carry their own headers; the HUD belongs to the water.
    const panelScreens = ["travel", "shop", "journal", "quests", "help"];
    if (!panelScreens.includes(s.screen)) {
      drawHUD(this.ctx, s, this.time);
      drawTutorial(this.ctx, s);
      drawPowerMeter(this.ctx, s);
      drawFightMeter(this.ctx, s, this.time);
      drawBiteCue(this.ctx, s, this.time);
    }
    if (s.screen === "travel") drawTravel(this.ctx, s, this.time);
    else if (s.screen === "shop") drawShop(this.ctx, s, this.time);
    else if (s.screen === "journal") drawJournal(this.ctx, s, this.time);
    else if (s.screen === "quests") drawQuests(this.ctx, s, this.time);
    else if (s.screen === "help") drawHelp(this.ctx, s);
    else if (s.screen === "pause") drawPause(this.ctx, s);
    else if (s.screen === "dayend") drawDayEnd(this.ctx, s);
    else if (s.screen === "tourney") drawTournamentResult(this.ctx, s);
    if (s.catchCard) drawCatchCard(this.ctx, s, this.time);
  }

  // ---- screenshot presets: real game states, posed for the camera ----------
  applyShot(name) {
    const s = this.state;
    this.frozen = true;
    this.time = 12.35;
    s.coins = 486;
    s.earnedTotal = 1240;
    s.day = 3;
    s.gear = { rod: 2, reel: 2, boat: 2 };
    s.ownsLure = true;
    s.stats = {
      casts: 64, hooks: 41, perfects: 9, caught: 33,
      escapes: 6, snaps: 2, bestKg: 7.42, tournaments: 1, shiny: 1, legends: 0,
    };
    const seedJournal = [
      "ember-perch", "reed-minnow", "pond-dace", "silt-carp", "moth-tetra",
      "lantern-koi", "velvet-eel", "glass-pike", "moon-eye", "ink-catfish",
      "aurora-trout", "mud-goby", "tide-shiner", "reed-bass", "brine-mullet",
      "salt-trout", "mangrove-snapper", "pine-minnow", "frost-dace",
      "tarn-perch", "snowmelt-char", "cloud-trout", "starfall-koi",
    ];
    for (const id of seedJournal) {
      const sp = speciesById(id);
      s.journal[id] = {
        count: 1 + Math.floor(this.rng() * 6),
        best: Math.round((sp.minKg + (sp.maxKg - sp.minKg) * (0.4 + this.rng() * 0.55)) * 100) / 100,
        shiny: id === "lantern-koi" ? 1 : 0,
      };
    }
    s.creel = [
      { species: speciesById("lantern-koi"), kg: 1.84, shiny: true, value: 190, perfect: true },
      { species: speciesById("glass-pike"), kg: 2.61, shiny: false, value: 58, perfect: false },
      { species: speciesById("silt-carp"), kg: 2.2, shiny: false, value: 19, perfect: false },
      { species: speciesById("moon-eye"), kg: 1.32, shiny: false, value: 96, perfect: false },
    ];
    s.questId = "q-fog";
    s.questProgress = 0;
    s.tutorialStep = 8;
    s.tutorialText = "";

    if (name === "title") {
      s.screen = "title";
      s.clock = 18.6;
      s.weather = "clear";
      s.loc = "lantern";
    } else if (name === "cast") {
      s.screen = "play";
      s.loc = "lantern";
      s.clock = 18.35;
      s.weather = "rain";
      s.phase = "wait";
      s.depth = "mid";
      s.bait = "goldfly";
      s.bobber = { x: 872, y: WATER_Y + 62 };
      s.nibbleFlash = 0.8;
      s.message = "🌧 Rain rings the water; fish rise to feed.";
      s.messageTimer = 3;
      this.ring(872, WATER_Y + 16);
      this.burst(872, WATER_Y + 8, 12, "#dff2ff", "drop");
    } else if (name === "fight") {
      s.screen = "play";
      s.loc = "saltpier";
      s.clock = 19.1;
      s.weather = "storm";
      s.phase = "fight";
      s.depth = "deep";
      s.bait = "lure";
      s.gear = { rod: 3, reel: 3, boat: 3 };
      s.bobber = { x: 905, y: WATER_Y + 58 };
      const caught = {
        species: speciesById("pearl-marlin"), kg: 9.64,
        shiny: false, value: 512, perfect: true,
      };
      s.fight = createFight(this.rng, caught, s.gear);
      s.fight.phase = "surge";
      s.fight.tension = 0.81;
      s.fight.stamina = 0.44;
      s.fight.distance = s.fight.maxDistance * 0.52;
      s.lightning = 0.25;
      this.burst(905, WATER_Y + 6, 34, "#eaf7ff", "drop");
      this.ring(905, WATER_Y + 16);
    } else if (name === "journal") {
      s.screen = "journal";
      s.loc = "lantern";
      s.journalLoc = "lantern";
      s.clock = 18.2;
      s.weather = "clear";
      s.phase = "aim";
    } else if (name === "shop") {
      s.screen = "shop";
      s.loc = "lantern";
      s.clock = 17.9;
      s.weather = "clear";
      s.phase = "aim";
    }
    s.questShown = this.questShownValue();
    this.updatePrompt();
    // Settle particles so the still frame shows them mid-splash.
    for (const p of s.particles) {
      p.x += p.vx * 0.22;
      p.y += p.vy * 0.22;
      p.life = Math.max(p.life, 0.7);
    }
  }
}

export { LOCATIONS, SPECIES };
