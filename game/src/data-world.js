// data-world.js — the six waters, seasons, weather, bait, lures and gear.
// Everything the simulation and the painter need to agree on lives here so
// the odds table and the scenery can never drift apart.

export const SEASONS = [
  { id: 'spring', name: 'Spring', tint: '#bfe8c8', note: 'Spawning runs and soft rain. Shallow fish feed boldly.' },
  { id: 'summer', name: 'Summer', tint: '#ffe9a8', note: 'Warm water, long evenings, surface frenzies at dusk.' },
  { id: 'autumn', name: 'Autumn', tint: '#ffc49a', note: 'Migrations pass through. Big fish fatten for winter.' },
  { id: 'winter', name: 'Winter', tint: '#cfe4f4', note: 'Cold, clear and quiet. The legendary omens wake up.' },
];
// A 14-day season walks through all four seasons, ~3.5 days each.
export const seasonForDay = (day) => SEASONS[Math.min(3, Math.floor(((day - 1) * 4) / 14))];

export const WEATHERS = {
  clear:  { id: 'clear',  name: 'Clear',  icon: '☀', bite: 1.0,  fight: 1.0,  vis: 1.0,  note: 'Calm water, honest bites.' },
  rain:   { id: 'rain',   name: 'Rain',   icon: '☂', bite: 1.25, fight: 1.05, vis: 0.85, note: 'Rain rings the surface; fish feed up.' },
  fog:    { id: 'fog',    name: 'Fog',    icon: '≋', bite: 1.1,  fight: 0.95, vis: 0.45, note: 'Shapes loom and vanish. Watch the bobber, not the shore.' },
  wind:   { id: 'wind',   name: 'Wind',   icon: '〰', bite: 0.9,  fight: 1.15, vis: 0.9,  note: 'Chop pushes your cast; hooked fish surf the gusts.' },
  storm:  { id: 'storm',  name: 'Storm',  icon: '⚡', bite: 1.35, fight: 1.3,  vis: 0.6,  note: 'Thunder wakes the giants — and strains every knot.' },
  aurora: { id: 'aurora', name: 'Aurora', icon: '✦', bite: 1.2,  fight: 1.0,  vis: 0.95, note: 'The sky dances. Rare things rise to watch.' },
};
// Weather transition flavour: what tends to follow what, by season.
export const WEATHER_FLOW = {
  clear:  ['clear', 'clear', 'wind', 'rain', 'fog'],
  rain:   ['rain', 'clear', 'storm', 'fog', 'wind'],
  fog:    ['fog', 'clear', 'rain', 'clear'],
  wind:   ['wind', 'clear', 'storm', 'rain'],
  storm:  ['rain', 'wind', 'clear', 'storm'],
  aurora: ['clear', 'aurora', 'fog'],
};

export const LOCATIONS = [
  {
    id: 'lantern', name: 'Lantern Lake', tag: 'Paper lanterns on still water',
    boatTier: 0, license: 0, ambience: 'lake',
    desc: 'A lantern-lit mountain lake. Perch under the lamps, catfish in the deep, and one very old story.',
    fauna: 'Ember perch · paper carp · lantern catfish',
    sky: ['#7ec8e8', '#cfeef2'], far: '#5d8a9a', mid: '#3e6e62', near: '#274a3e',
    water: ['#2e7a8a', '#123c4e'], accent: '#ffcf6e', kind: 'lake',
  },
  {
    id: 'estuary', name: 'Brine Estuary', tag: 'Where the river argues with the sea',
    boatTier: 0, license: 120, ambience: 'estuary',
    desc: 'Mudflats, oyster beds and a channel with a tyrant in it. The tide decides everything here.',
    fauna: 'Brine mullet · oyster drum · channel catfish',
    sky: ['#8ec4d8', '#e8e2c8'], far: '#7a8a7a', mid: '#55684e', near: '#37452f',
    water: ['#4a7a72', '#1c3e3a'], accent: '#ffb08a', kind: 'estuary',
  },
  {
    id: 'tarn', name: 'High Tarn', tag: 'A mirror held up to the peaks',
    boatTier: 1, license: 350, ambience: 'tarn',
    desc: 'Glacier-fed and bitterly clear. Char, whitefish, and trout with iron in their jaws.',
    fauna: 'Tarn char · glacier whitefish · ironjaw trout',
    sky: ['#9ad4f0', '#e6f4fa'], far: '#8aa4ba', mid: '#5d7a8a', near: '#33454f',
    water: ['#3a8aa8', '#14384e'], accent: '#cfe8ee', kind: 'tarn',
  },
  {
    id: 'saltpier', name: 'Salt Pier', tag: 'Gulls, tar and deep water off the piles',
    boatTier: 1, license: 600, ambience: 'pier',
    desc: 'A working pier over deep harbour water. Sardines above, grouper below, gulls everywhere.',
    fauna: 'Pier sardine · rusty mackerel · copper grouper',
    sky: ['#86b8d8', '#f2e2c2'], far: '#6e8296', mid: '#4a5e6e', near: '#2c3a44',
    water: ['#2e6e8a', '#102e42'], accent: '#ff8fa3', kind: 'pier',
  },
  {
    id: 'mangrove', name: 'Mangrove Maze', tag: 'Roots, shadows and ambushes',
    boatTier: 2, license: 1100, ambience: 'mangrove',
    desc: 'A root labyrinth where snapper ambush and archerfish duel insects. Bring patience and spare line.',
    fauna: 'Mangrove snapper · archerfish · tiger perch',
    sky: ['#a8d8b8', '#eef2d2'], far: '#5d8262', mid: '#3c5e42', near: '#223a26',
    water: ['#3a7a5e', '#16302a'], accent: '#7df0a8', kind: 'mangrove',
  },
  {
    id: 'lagoon', name: 'Aurora Lagoon', tag: 'Coral gardens under a dancing sky',
    boatTier: 3, license: 2000, ambience: 'lagoon',
    desc: 'A reef lagoon at the edge of the charts. By day it is a jewel box; by aurora night, a rumour mill.',
    fauna: 'Coral damsel · parrotfish · reef shark pup',
    sky: ['#7ad4e8', '#d2f4ee'], far: '#4a9a9e', mid: '#2e7268', near: '#1a463e',
    water: ['#2ea8b8', '#0e3e52'], accent: '#c9a7ff', kind: 'lagoon',
  },
];
export const LOCATION_BY_ID = Object.fromEntries(LOCATIONS.map((l) => [l.id, l]));

// Practical notes per water, shown on the travel cards.
export const LOCATION_NOTES = {
  lantern: {
    bestTimes: 'Dusk shallows, night deep', hazard: 'Fake bites among the lantern ripples',
    landmark: 'Forty paper lanterns and Mira\'s shore path',
    tip: 'Start here. Sell perch, buy the Willow Rod, then explore.',
  },
  estuary: {
    bestTimes: 'Dawn tide-turn, dusk channel', hazard: 'Gnash, the Channel Tyrant, at dusk',
    landmark: 'Oyster beds and Tobin\'s ferry crossing',
    tip: 'Cut bait in the deep channel; watch for dawn fog in spring.',
  },
  tarn: {
    bestTimes: 'Dawn mid-water, winter nights', hazard: 'Ironjaw trout straighten weak hooks',
    landmark: 'Glacier tongue and scree path',
    tip: 'Clear water rewards perfect casts. Winter is omen season.',
  },
  saltpier: {
    bestTimes: 'Dawn mackerel, storm nights', hazard: 'The Pier Widow circles in storms',
    landmark: 'Lighthouse, pile nine, organised gulls',
    tip: 'The only place to fish a storm standing up. Upgrade line.',
  },
  mangrove: {
    bestTimes: 'Day ambushes, summer-rain dusk', hazard: 'Roots eat slack line; keep tension up',
    landmark: 'Root labyrinth and Yara\'s invisible paths',
    tip: 'Release fish here for karma; the maze remembers.',
  },
  lagoon: {
    bestTimes: 'Day reef colour, aurora nights', hazard: 'The Krakenling\'s marked hole',
    landmark: 'Coral gardens and Noor\'s aurora hut',
    tip: 'Glow bait under aurora. The Serpent keeps that appointment.',
  },
};

// Eight baits. `tags` steer the odds: species whose note/habitat match a tag
// get a nudge; `rarityBoost` lifts rare+ weights; `biteSpeed` shortens waits.
export const BAITS = [
  { id: 'worm',    name: 'Garden Worm',   price: 4,   tags: ['fresh'],        rarityBoost: 1.0,  biteSpeed: 1.0,  desc: 'The honest classic. Everything eats worms.' },
  { id: 'bread',   name: 'Bread Ball',    price: 3,   tags: ['surface'],      rarityBoost: 0.9,  biteSpeed: 1.15, desc: 'Cheap, cheerful, beloved of carp and minnows.' },
  { id: 'shrimp',  name: 'Brine Shrimp',  price: 9,   tags: ['salt'],         rarityBoost: 1.1,  biteSpeed: 1.05, desc: 'Salt-water candy. Estuary and pier fish approve.' },
  { id: 'cutbait', name: 'Cut Bait',      price: 14,  tags: ['predator'],     rarityBoost: 1.25, biteSpeed: 0.95, desc: 'Oily chunks that call in anything with teeth.' },
  { id: 'glowgrub',name: 'Glow Grub',     price: 18,  tags: ['night', 'deep'],rarityBoost: 1.35, biteSpeed: 1.0,  desc: 'Bioluminescent larvae. Night and deep fish cannot resist.' },
  { id: 'squid',   name: 'Squid Strip',   price: 22,  tags: ['salt', 'deep'], rarityBoost: 1.45, biteSpeed: 0.9,  desc: 'Tough, chewy, and exactly what grouper dream about.' },
  { id: 'goldcorn',name: 'Golden Corn',   price: 26,  tags: ['fresh', 'rare'],rarityBoost: 1.6,  biteSpeed: 1.0,  desc: 'Honey-glazed corn. Carp royalty has been summoned with less.' },
  { id: 'stardust',name: 'Stardust Paste',price: 60,  tags: ['rare', 'night'],rarityBoost: 2.2,  biteSpeed: 0.85, desc: 'Alchemist-grade paste that glitters like fallen stars. Legends notice.' },
];
export const BAIT_BY_ID = Object.fromEntries(BAITS.map((b) => [b.id, b]));

// Lures are permanent unlocks; one equipped at a time.
export const LURES = [
  { id: 'none',     name: 'Bare Hook',      price: 0,    rarityBoost: 1.0,  fightCalm: 1.0,  desc: 'Just bait and optimism.' },
  { id: 'spoon',    name: 'Copper Spoon',   price: 180,  rarityBoost: 1.15, fightCalm: 1.0,  desc: 'Flashes like a fleeing baitfish.' },
  { id: 'feather',  name: 'Feather Jig',    price: 320,  rarityBoost: 1.25, fightCalm: 1.08, desc: 'Pulses softly; hooked fish surge less.' },
  { id: 'prism',    name: 'Prism Spinner',  price: 750,  rarityBoost: 1.45, fightCalm: 1.12, desc: 'Throws rainbows. Shiny fish investigate rainbows.' },
  { id: 'moonmoth', name: 'Moonmoth Fly',   price: 1400, rarityBoost: 1.7,  fightCalm: 1.18, desc: 'Tied from shed moonmoth wings. Night water, mastered.' },
];
export const LURE_BY_ID = Object.fromEntries(LURES.map((l) => [l.id, l]));

// Four gear tracks, five tiers each. Stats feed cast/fight math in sim.js.
export const GEAR = {
  rod: {
    name: 'Rod', stat: 'cast power & sweet-spot width',
    tiers: [
      { name: 'Bamboo Pole', price: 0, power: 1.0, sweet: 0.16 },
      { name: 'Willow Rod', price: 150, power: 1.12, sweet: 0.19 },
      { name: 'Graphite Rod', price: 420, power: 1.25, sweet: 0.22 },
      { name: 'Tideglass Rod', price: 1100, power: 1.4, sweet: 0.26 },
      { name: 'Atlas Master Rod', price: 2800, power: 1.6, sweet: 0.31 },
    ],
  },
  reel: {
    name: 'Reel', stat: 'retrieve speed & burst strength',
    tiers: [
      { name: 'Wooden Spool', price: 0, speed: 1.0, burst: 1.0 },
      { name: 'Brass Reel', price: 140, speed: 1.15, burst: 1.1 },
      { name: 'Ball-Bearing Reel', price: 400, speed: 1.32, burst: 1.22 },
      { name: 'Silk-Drag Reel', price: 1050, speed: 1.52, burst: 1.38 },
      { name: 'Chronometer Reel', price: 2600, speed: 1.78, burst: 1.6 },
    ],
  },
  line: {
    name: 'Line', stat: 'snap threshold & tension forgiveness',
    tiers: [
      { name: 'Twine', price: 0, strength: 1.0, forgive: 1.0 },
      { name: 'Braided Hemp', price: 120, strength: 1.25, forgive: 1.1 },
      { name: 'Fluorocarbon', price: 380, strength: 1.55, forgive: 1.22 },
      { name: 'Spider-Silk Line', price: 980, strength: 1.95, forgive: 1.38 },
      { name: 'Aurora Filament', price: 2400, strength: 2.5, forgive: 1.6 },
    ],
  },
  boat: {
    name: 'Boat', stat: 'waters you can reach',
    tiers: [
      { name: 'Shore & Rowboat', price: 0, reach: 'Lake and estuary banks' },
      { name: 'Sturdy Skiff', price: 500, reach: 'High Tarn and Salt Pier' },
      { name: 'Mangrove Canoe', price: 1300, reach: 'The Mangrove Maze' },
      { name: 'Reef Runner', price: 3000, reach: 'Aurora Lagoon' },
      { name: 'Atlas Schooner', price: 6500, reach: 'Everywhere, in style (+10% sale prices)' },
    ],
  },
};

// Depth bands the cast power chooses between.
export const DEPTHS = [
  { id: 'shallow', name: 'Shallows', hint: 'small, quick, surface feeders' },
  { id: 'mid', name: 'Mid-water', hint: 'the busy middle of the food chain' },
  { id: 'deep', name: 'The Deep', hint: 'slow bites, heavy consequences' },
];
