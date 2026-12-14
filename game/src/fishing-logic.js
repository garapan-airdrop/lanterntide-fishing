// fishing-logic.js — pure rules of the Moonwater Atlas, no DOM, no canvas.
// Everything here is deterministic given a seeded rng, so the headless smoke
// test can play cast → hook → catch → sell → journal without a browser.

import { SPECIES, RARITY, speciesAtLocation } from "./data-species.js";
import { SEASONS, WEATHERS, FESTIVAL, GEAR } from "./data-world.js";

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;

// Small, fast, seedable PRNG (mulberry32). Same seed, same lake.
export function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Clock hours -> the band fish care about.
export function timeBand(clock) {
  const h = ((clock % 24) + 24) % 24;
  if (h >= 5 && h < 8) return "dawn";
  if (h >= 8 && h < 17.5) return "day";
  if (h >= 17.5 && h < 20.5) return "dusk";
  return "night";
}

export function formatClock(clock) {
  const h = Math.floor(((clock % 24) + 24) % 24);
  const m = Math.floor((((clock % 1) + 1) % 1) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function seasonForDay(day) {
  return SEASONS[Math.floor((day - 1) / 3) % SEASONS.length];
}

// How strongly one species wants this exact cast. Conditions multiply, so a
// legendary in its one true mood out-weights commons, and is nearly absent
// otherwise — reading the water is the skill, not mashing.
export function speciesWeight(species, ctx) {
  let w = RARITY[species.rarity].weight;
  if (species.depth === ctx.depth) w *= 3.2;
  else if (
    (species.depth === "mid" && ctx.depth !== "mid") ||
    (ctx.depth === "mid" && species.depth !== "mid")
  ) w *= 0.55;
  else w *= 0.12;

  if (species.times.includes(ctx.band)) w *= 2.6;
  else w *= species.rarity === "legendary" ? 0.01 : 0.22;

  if (species.weathers.includes(ctx.weather)) w *= 2.2;
  else w *= species.rarity === "legendary" ? 0.01 : 0.4;

  if (species.bait === ctx.bait) w *= 2.4;
  else w *= 0.55;

  const season = seasonForDay(ctx.day || 1);
  if (species.depth === "shallow") w *= season.shallowBonus;
  if (species.depth === "deep") w *= season.deepBonus;

  // Far casts reach the shelf where the big ones patrol.
  if (ctx.castFrac > 0.72 && species.maxKg > 2) w *= 1.8;
  if (ctx.castFrac < 0.3 && species.maxKg > 4) w *= 0.35;

  // A better rod presents the bait more convincingly to wary fish.
  if (species.rarity === "epic" || species.rarity === "legendary") {
    w *= 1 + (ctx.rodTier || 0) * 0.22;
  }
  return w;
}

export function rollSpecies(rng, ctx) {
  const pool = speciesAtLocation(ctx.loc);
  const weights = pool.map((s) => speciesWeight(s, ctx));
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

// Size skews small; a perfect hook and deep water nudge the big end.
export function rollCatch(rng, ctx) {
  const species = rollSpecies(rng, ctx);
  const skew = Math.pow(rng(), 1.7 - (ctx.perfect ? 0.45 : 0));
  const kg = lerp(species.minKg, species.maxKg, clamp(skew, 0, 1));
  const shiny = rng() < 1 / 42;
  const sizeFrac = (kg - species.minKg) / Math.max(0.001, species.maxKg - species.minKg);
  let value = Math.round(species.coins * (0.55 + sizeFrac * 1.15));
  if (shiny) value *= 5;
  if (ctx.perfect) value = Math.round(value * 1.15);
  return { species, kg: Math.round(kg * 100) / 100, shiny, value, perfect: !!ctx.perfect };
}

// A bite is a small story: maybe nibbles (fake-outs), then the plunge.
// Hooking a nibble scares the fish; waiting through the plunge loses it.
export function planBite(rng, ctx) {
  const weather = WEATHERS[ctx.weather] || WEATHERS.clear;
  const baitMatch = ctx.baitMatches ? 1.35 : 1;
  const pace = clamp(weather.bite * baitMatch, 0.55, 2.1);
  const nibbles = [];
  const nibbleCount = rng() < 0.62 ? 1 + Math.floor(rng() * 3) : 0;
  let t = 0.7 + rng() * 1.6;
  for (let i = 0; i < nibbleCount; i++) {
    nibbles.push(t);
    t += 0.55 + rng() * 1.15;
  }
  const plungeAt = (t + 0.5 + rng() * 2.6) / pace;
  return {
    nibbles: nibbles.map((n) => n / pace),
    plungeAt,
    perfectWindow: 0.38,
    hookWindow: 1.05,
  };
}

// The fight: distance to close, tension to respect, stamina to drain.
// Each species' style rewrites the rules mid-fight in readable phases.
export function createFight(rng, caught, gear) {
  const s = caught.species;
  const heft = clamp(caught.kg / 6, 0.08, 2.6);
  const rarityBoost = { common: 0.8, uncommon: 1, rare: 1.25, epic: 1.55, legendary: 2 }[s.rarity];
  return {
    species: s,
    kg: caught.kg,
    shiny: caught.shiny,
    value: caught.value,
    perfect: caught.perfect,
    distance: 26 + heft * 16 + rarityBoost * 7,
    maxDistance: 26 + heft * 16 + rarityBoost * 7,
    tension: 0.32,
    stamina: 1,
    phase: "calm",
    phaseTimer: 1.1 + rng() * 0.8,
    steerDir: 0,
    steerNeed: 0,
    slackTimer: 0,
    redTimer: 0,
    elapsed: 0,
    strength: (0.75 + heft * 0.5) * rarityBoost / (GEAR.reel.tiers[gear.reel].strength),
    outcome: null,
  };
}

const PHASES_BY_STYLE = {
  calm: ["calm", "calm", "zigzag", "calm"],
  surge: ["calm", "surge", "calm", "surge", "zigzag"],
  dive: ["calm", "dive", "calm", "dive", "stubborn"],
  zigzag: ["zigzag", "calm", "zigzag", "surge"],
  stubborn: ["stubborn", "calm", "stubborn", "dive"],
};

export function nextFightPhase(rng, fight) {
  const options = PHASES_BY_STYLE[fight.species.fight] || PHASES_BY_STYLE.calm;
  fight.phase = options[Math.floor(rng() * options.length)];
  fight.phaseTimer = 1.15 + rng() * 1.15;
  fight.steerNeed = fight.phase === "zigzag" ? (rng() < 0.5 ? -1 : 1) : 0;
  return fight.phase;
}

// input: { reeling: bool, steer: -1|0|1 } — returns events for sound/particles.
export function stepFight(rng, fight, input, dt) {
  const events = [];
  if (fight.outcome) return events;
  fight.elapsed += dt;
  fight.phaseTimer -= dt;
  if (fight.phaseTimer <= 0) {
    nextFightPhase(rng, fight);
    events.push(`phase:${fight.phase}`);
  }

  const tired = 1 - fight.stamina * 0.55;
  let pull = 0.16 * fight.strength * tired;
  if (fight.phase === "surge") pull = 0.62 * fight.strength * tired;
  if (fight.phase === "dive") pull = 0.4 * fight.strength * tired;
  if (fight.phase === "stubborn") pull = 0.3 * fight.strength * tired;
  if (fight.phase === "zigzag") {
    pull = input.steer === -fight.steerNeed ? 0.08 : 0.42 * fight.strength * tired;
  }

  if (input.reeling) {
    const gain = fight.phase === "calm" ? 5.2 : fight.phase === "dive" ? 2.1 : 3.4;
    fight.distance -= gain * dt * (0.65 + fight.stamina * 0.2);
    fight.tension += (pull + 0.34) * dt;
    if (fight.tension > 0.42 && fight.tension < 0.86) {
      fight.stamina = clamp(fight.stamina - dt * 0.085, 0, 1);
    }
  } else {
    fight.tension -= 0.85 * dt;
    fight.distance += (fight.phase === "surge" ? 2.6 : 1.1) * dt * fight.strength;
    fight.stamina = clamp(fight.stamina + dt * 0.012, 0, 1);
  }
  fight.tension = clamp(fight.tension, 0, 1.12);
  fight.distance = clamp(fight.distance, 0, fight.maxDistance * 1.35);

  if (fight.tension >= 1) {
    fight.redTimer += dt;
    if (fight.redTimer > 0.55) {
      fight.outcome = "snapped";
      events.push("snapped");
      return events;
    }
  } else {
    fight.redTimer = Math.max(0, fight.redTimer - dt * 2);
  }

  if (fight.tension < 0.07 && fight.elapsed > 1.2) {
    fight.slackTimer += dt;
    if (fight.slackTimer > 2.4) {
      fight.outcome = "escaped";
      events.push("escaped");
      return events;
    }
  } else {
    fight.slackTimer = Math.max(0, fight.slackTimer - dt * 1.6);
  }

  if (fight.distance <= 0.4) {
    fight.outcome = "landed";
    events.push("landed");
  } else if (fight.distance >= fight.maxDistance * 1.34) {
    fight.outcome = "escaped";
    events.push("escaped");
  }
  return events;
}

export function gradeFor(earnedCoins) {
  for (const g of FESTIVAL.grades) {
    if (earnedCoins >= g.coins) return g;
  }
  return FESTIVAL.grades[FESTIVAL.grades.length - 1];
}

export function creelValue(creel) {
  return creel.reduce((sum, c) => sum + c.value, 0);
}

export function creelWeight(creel) {
  return Math.round(creel.reduce((sum, c) => sum + c.kg, 0) * 100) / 100;
}

// Does this catch advance the active quest? ctx carries place/time/weather.
export function questProgressFor(quest, caught, ctx) {
  if (!quest || !caught) return 0;
  const s = caught.species;
  switch (quest.kind) {
    case "catchAt": return s.loc === quest.loc ? 1 : 0;
    case "catchTime": return ctx.band === quest.time ? 1 : 0;
    case "catchWeather": return ctx.weather === quest.weather ? 1 : 0;
    case "rareWeather":
      return ["rare", "epic", "legendary"].includes(s.rarity) &&
        ["fog", "rain"].includes(ctx.weather) ? 1 : 0;
    case "epic": return ["epic", "legendary"].includes(s.rarity) ? 1 : 0;
    default: return 0;
  }
}

export function questStateProgress(quest, state) {
  if (!quest) return 0;
  switch (quest.kind) {
    case "earn": return state.earnedTotal;
    case "gearTier": return Math.max(state.gear.rod, state.gear.reel, state.gear.boat);
    case "discover": return Object.keys(state.journal).length;
    case "tournament": return state.stats.tournaments;
    default: return state.questProgress;
  }
}

export function legendaryHint(species) {
  if (species.rarity !== "legendary") return species.blurb;
  return `Legendary · ${species.times.join("/")} · ${species.weathers.join("/")} · ` +
    `${species.depth} water · loves ${species.bait}.`;
}

export function allSpeciesCount() {
  return SPECIES.length;
}

// Tournament rivals land fish on their own clocks; skill bends the odds.
export function rivalCatch(rng, rival, locId) {
  const caught = rollCatch(rng, {
    loc: locId, depth: "mid", band: "day", weather: "clear",
    bait: "lure", castFrac: 0.6, day: 1, rodTier: 2,
  });
  const kg = Math.round(caught.kg * (0.6 + rival.skill * 0.7) * 100) / 100;
  return { name: rival.name, species: caught.species, kg };
}
