// Lanterntide field guide: every species in the lake, the three baits, the
// tackle-shop upgrades and the quest pool. Pure data plus the weighted
// species picker; no drawing and no game state lives here.
//
// A species row: id, name, rarity (0 common .. 4 legendary), zone it haunts
// (0 shallows, 1 reedbed, 2 deep), the hours it feeds (dusk/night/dawn),
// weather it loves, body length in cm, base coin value, how it fights
// (calm / surge / dive / zigzag), strength, and its paint: [back, belly,
// accent] plus a pattern the fish artist understands.

export const RARITY_NAMES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
export const RARITY_COLORS = ['#b8c4ce', '#7fd08c', '#5db9e8', '#c792ea', '#ffd166'];
export const ZONE_NAMES = ['Shallows', 'Reedbed', 'The Deep'];

export const SPECIES = [
  { id: 'minnow',    name: 'Lantern Minnow',   rarity: 0, zone: 0, hours: ['dusk', 'night'], weather: 'any',   cm: [6, 12],   coins: 6,   fight: 'calm',   power: 0.35, paint: ['#8fa8b8', '#e8f0e8', '#ffd98a'], pattern: 'stripe' },
  { id: 'perch',     name: 'Amber Perch',      rarity: 0, zone: 0, hours: ['dusk', 'dawn'],  weather: 'any',   cm: [14, 26],  coins: 11,  fight: 'zigzag', power: 0.5,  paint: ['#c98a3d', '#f2ddae', '#7a4a1e'], pattern: 'bands' },
  { id: 'gudgeon',   name: 'Pebble Gudgeon',   rarity: 0, zone: 0, hours: ['dusk', 'dawn'],  weather: 'any',   cm: [9, 16],   coins: 8,   fight: 'calm',   power: 0.4,  paint: ['#7d7466', '#d8cfb8', '#4c4438'], pattern: 'spots' },
  { id: 'dace',      name: 'Silver Dace',      rarity: 0, zone: 1, hours: ['dusk', 'dawn'],  weather: 'breeze', cm: [15, 24], coins: 12,  fight: 'zigzag', power: 0.55, paint: ['#9fb6c4', '#f4f8f8', '#5d7d8f'], pattern: 'stripe' },
  { id: 'roach',     name: 'Ember Roach',      rarity: 0, zone: 1, hours: ['night', 'dusk'], weather: 'any',   cm: [16, 28],  coins: 13,  fight: 'calm',   power: 0.55, paint: ['#a8542e', '#f0c9a0', '#e8843c'], pattern: 'plain' },
  { id: 'bream',     name: 'Moon Bream',       rarity: 1, zone: 1, hours: ['night'],         weather: 'mist',  cm: [24, 40],  coins: 24,  fight: 'dive',   power: 0.8,  paint: ['#6d7f9e', '#dfe6f2', '#aebfe0'], pattern: 'scales' },
  { id: 'tench',     name: 'Velvet Tench',     rarity: 1, zone: 0, hours: ['dusk', 'night'], weather: 'mist',  cm: [22, 38],  coins: 26,  fight: 'dive',   power: 0.85, paint: ['#3f5a3a', '#a8b87a', '#d8c86a'], pattern: 'plain' },
  { id: 'chub',      name: 'Copper Chub',      rarity: 1, zone: 1, hours: ['dusk', 'dawn'],  weather: 'breeze', cm: [26, 44], coins: 28,  fight: 'surge',  power: 0.95, paint: ['#9e5a30', '#eecfa8', '#6e3c1c'], pattern: 'scales' },
  { id: 'eel',       name: 'Ribbon Eel',       rarity: 1, zone: 2, hours: ['night'],         weather: 'rain',  cm: [40, 70],  coins: 34,  fight: 'zigzag', power: 1.0,  paint: ['#2e4a4a', '#7fae9e', '#cfe8d8'], pattern: 'eel' },
  { id: 'pike',      name: 'Reed Pike',        rarity: 2, zone: 1, hours: ['dusk', 'dawn'],  weather: 'any',   cm: [45, 80],  coins: 52,  fight: 'surge',  power: 1.35, paint: ['#4a6b3a', '#cfd8a8', '#e8e4b8'], pattern: 'pike' },
  { id: 'trout',     name: 'Star Trout',       rarity: 2, zone: 1, hours: ['dawn', 'dusk'],  weather: 'rain',  cm: [30, 52],  coins: 58,  fight: 'zigzag', power: 1.25, paint: ['#5a6e8c', '#e8d8e8', '#e87a9e'], pattern: 'spots' },
  { id: 'catfish',   name: 'Dusk Catfish',     rarity: 2, zone: 2, hours: ['night'],         weather: 'any',   cm: [50, 90],  coins: 64,  fight: 'dive',   power: 1.5,  paint: ['#3a3f5c', '#8c94b8', '#d8dcf0'], pattern: 'catfish' },
  { id: 'koi',       name: 'Paper Koi',        rarity: 2, zone: 0, hours: ['dawn'],          weather: 'mist',  cm: [32, 55],  coins: 72,  fight: 'calm',   power: 1.1,  paint: ['#e8e2d4', '#fffaf0', '#e8543c'], pattern: 'koi' },
  { id: 'sturgeon',  name: 'Lantern Sturgeon', rarity: 3, zone: 2, hours: ['night'],         weather: 'mist',  cm: [80, 130], coins: 120, fight: 'dive',   power: 1.9,  paint: ['#4c4438', '#b8a888', '#ffd98a'], pattern: 'sturgeon' },
  { id: 'ghostcarp', name: 'Ghost Carp',       rarity: 3, zone: 2, hours: ['night', 'dawn'], weather: 'mist',  cm: [55, 95],  coins: 135, fight: 'surge',  power: 1.8,  paint: ['#c8d4dc', '#f4fafc', '#9fd8e8'], pattern: 'scales' },
  { id: 'emberfin',  name: 'Emberfin',         rarity: 3, zone: 1, hours: ['dusk'],          weather: 'breeze', cm: [28, 46], coins: 128, fight: 'zigzag', power: 1.6,  paint: ['#8c2e1e', '#f0a868', '#ffd166'], pattern: 'bands' },
  { id: 'glassfish', name: 'Glassfish',        rarity: 3, zone: 2, hours: ['night'],         weather: 'clear', cm: [18, 30],  coins: 140, fight: 'zigzag', power: 1.4,  paint: ['#a8d8e8', '#eafcff', '#ffffff'], pattern: 'glass' },
  { id: 'oldmoss',   name: 'Old Mossback',     rarity: 3, zone: 0, hours: ['dawn', 'dusk'],  weather: 'rain',  cm: [60, 105], coins: 150, fight: 'dive',   power: 2.0,  paint: ['#33402c', '#7d8c5c', '#4c6b3a'], pattern: 'spots' },
  { id: 'moonfish',  name: 'Moonfish of the Deep', rarity: 4, zone: 2, hours: ['night'],     weather: 'clear', cm: [70, 110], coins: 320, fight: 'surge',  power: 2.3,  paint: ['#d8dcf0', '#ffffff', '#ffd166'], pattern: 'moon' },
  { id: 'aurorafin', name: 'Aurorafin',        rarity: 4, zone: 1, hours: ['night', 'dawn'], weather: 'clear', cm: [42, 68],  coins: 300, fight: 'zigzag', power: 2.1,  paint: ['#2e6b6b', '#a8e8d8', '#c792ea'], pattern: 'aurora' },
  { id: 'sunkenking', name: 'The Sunken King', rarity: 4, zone: 2, hours: ['night'],         weather: 'rain',  cm: [95, 150], coins: 380, fight: 'dive',   power: 2.6,  paint: ['#2c2c3c', '#6b6b8c', '#ffd166'], pattern: 'crown' },
  { id: 'fireflykoi', name: 'Firefly Koi',     rarity: 4, zone: 0, hours: ['dusk', 'night'], weather: 'mist',  cm: [36, 60],  coins: 290, fight: 'calm',   power: 1.7,  paint: ['#3c3c2c', '#d8d8a8', '#ffe98a'], pattern: 'firefly' },
];

export const BAITS = [
  { id: 'worm', name: 'Worm',      blurb: 'Steady. Bites come evenly, any hour.',       biteRate: 1.0,  rareBoost: 0.0,  comboKeep: false, color: '#e88ca0' },
  { id: 'moth', name: 'Glow Moth', blurb: 'Slow, but rare fish cannot resist it.',     biteRate: 0.72, rareBoost: 0.85, comboKeep: false, color: '#ffe98a' },
  { id: 'corn', name: 'Corn Pearl', blurb: 'Fast bites; a spooked fish keeps your combo.', biteRate: 1.45, rareBoost: -0.25, comboKeep: true, color: '#ffd166' },
];

// Six tackle upgrades, three levels each. `effect` is read by the engine.
export const UPGRADES = [
  { id: 'rod',     name: 'Willow Rod',    icon: 'rod',     blurb: 'Wider perfect-cast ring, farther reach.', costs: [60, 140, 280] },
  { id: 'reel',    name: 'Brass Reel',    icon: 'reel',    blurb: 'Reels in 18% faster per level.',          costs: [55, 130, 260] },
  { id: 'line',    name: 'Silk Line',     icon: 'line',    blurb: '+22 tension cap per level. Fewer snaps.', costs: [50, 120, 240] },
  { id: 'baitbox', name: 'Bait Box',      icon: 'box',     blurb: 'Bites sooner; rare fish visit more.',     costs: [65, 150, 300] },
  { id: 'lantern', name: 'Bright Lantern', icon: 'lantern', blurb: 'Lantern light draws rare night fish.',    costs: [70, 160, 320] },
  { id: 'creel',   name: 'Woven Creel',   icon: 'creel',   blurb: '+12% coins per level; combo cap +1.',     costs: [60, 145, 290] },
];

// Quest pool. kind drives the progress check in the engine; `need` is the
// count, `reward` the coins. Three are active at a time.
export const QUEST_POOL = [
  { id: 'q-variety',  text: 'Catch 3 different species',   kind: 'variety',  need: 3, reward: 45 },
  { id: 'q-rare',     text: 'Land a Rare or better fish',  kind: 'rare',     need: 1, reward: 60 },
  { id: 'q-combo',    text: 'Reach a x3 combo',            kind: 'combo',    need: 3, reward: 50 },
  { id: 'q-deep',     text: 'Catch 2 fish from The Deep',  kind: 'deep',     need: 2, reward: 55 },
  { id: 'q-perfect',  text: 'Hook 2 fish perfectly',       kind: 'perfect',  need: 2, reward: 55 },
  { id: 'q-shallows', text: 'Catch 3 fish in the Shallows', kind: 'shallows', need: 3, reward: 35 },
  { id: 'q-big',      text: 'Land a fish over 50 cm',      kind: 'big',      need: 1, reward: 50 },
  { id: 'q-night',    text: 'Catch 3 fish after dark',     kind: 'night',    need: 3, reward: 45 },
  { id: 'q-epic',     text: 'Land an Epic or better fish', kind: 'epic',     need: 1, reward: 110 },
  { id: 'q-five',     text: 'Catch 5 fish in a row',       kind: 'streak',   need: 5, reward: 70 },
];

/**
 * Pick the species that takes the bait. Weights favour the cast zone, the
 * feeding hours, loved weather and the chosen bait; rarity is steep, and a
 * legendary only stirs during its event (or very rarely at night).
 * `ctx`: { zone, phase, weather, bait, rareBonus, legendaryEvent, rng }
 */
export function pickSpecies(ctx) {
  const weights = SPECIES.map((s) => {
    let w = [100, 42, 15, 4.2, 0.55][s.rarity];
    w *= s.zone === ctx.zone ? 3.2 : 0.32;
    w *= s.hours.includes(ctx.phase) ? 2.4 : 0.16;
    if (s.weather !== 'any') w *= s.weather === ctx.weather ? 2.6 : 0.45;
    if (s.rarity >= 2) w *= 1 + ctx.bait.rareBoost + ctx.rareBonus;
    if (s.rarity === 4) w *= ctx.legendaryEvent ? 26 : (ctx.phase === 'night' ? 0.5 : 0.05);
    return Math.max(w, 0.001);
  });
  let total = 0;
  for (const w of weights) total += w;
  let roll = ctx.rng() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

/** Roll a caught fish's size: a bell-ish curve across the species' range. */
export function rollSize(species, rng) {
  const t = (rng() + rng() + rng()) / 3;
  const cm = species.cm[0] + t * (species.cm[1] - species.cm[0]);
  return { cm: Math.round(cm * 10) / 10, sizeT: t };
}

/** Coin value of a catch before combo and creel multipliers. */
export function fishValue(species, sizeT) {
  return Math.round(species.coins * (0.7 + sizeT * 0.9));
}
