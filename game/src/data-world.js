// data-world.js — the four waters, gear, bait, people and promises of the
// Moonwater Atlas. Palettes drive the renderer; prices and unlocks drive the
// shop and travel map; quests branch, so the story you get is the one you pick.

export const LOCATIONS = [
  {
    id: "lantern",
    name: "Lantern Lake",
    sub: "Still water · paper lanterns · fireflies",
    blurb: "Where every atlas begins. Calm, kind, and quietly haunted by one very old fish.",
    boatNeeded: 0,
    travelFee: 0,
    depthMax: 2,
    features: ["lanterns", "fireflies", "willow", "dock"],
    palette: {
      hillFar: "#2c4a6b", hillNear: "#1d3a2e", shore: "#274435",
      waterTop: "#2e6b8a", waterDeep: "#123a52", foam: "#bfe6f2",
      accent: "#ffc95e", tree: "#17382a",
    },
  },
  {
    id: "reedmouth",
    name: "Reedmouth Estuary",
    sub: "Brackish current · herons · mud flats",
    blurb: "River argues with sea here, and the fish take sides. Watch the tide, mind the herons.",
    boatNeeded: 1,
    travelFee: 15,
    depthMax: 3,
    features: ["reeds", "heron", "mudflat", "channel"],
    palette: {
      hillFar: "#4a6b5a", hillNear: "#2e4f3a", shore: "#5a5a3a",
      waterTop: "#3a7a72", waterDeep: "#17453f", foam: "#d2f0e2",
      accent: "#ffd98a", tree: "#24422e",
    },
  },
  {
    id: "cloudpine",
    name: "Cloudpine Tarn",
    sub: "Cold mountain water · pine · first snow",
    blurb: "A bowl of meltwater above the clouds. The trout are white, the pike are weather.",
    boatNeeded: 2,
    travelFee: 30,
    depthMax: 3,
    features: ["pines", "snowpeak", "mist", "rocks"],
    palette: {
      hillFar: "#5a7291", hillNear: "#2e4a3f", shore: "#3d5a4a",
      waterTop: "#3d7ea6", waterDeep: "#173f5c", foam: "#e2f2fb",
      accent: "#ffe9b8", tree: "#1d3d2c",
    },
  },
  {
    id: "saltpier",
    name: "Saltpier Deep",
    sub: "Open sea · lighthouse · the drop-off",
    blurb: "Cast past the pier piles and the bottom falls away. Something circles the light.",
    boatNeeded: 3,
    travelFee: 55,
    depthMax: 4,
    features: ["lighthouse", "pier", "waves", "gulls"],
    palette: {
      hillFar: "#3a5a7d", hillNear: "#274a63", shore: "#6b5a44",
      waterTop: "#2a6b96", waterDeep: "#0f3350", foam: "#d8f2ff",
      accent: "#ffdf8a", tree: "#1d3d33",
    },
  },
];

export const LOCATION_BY_ID = Object.fromEntries(LOCATIONS.map((l) => [l.id, l]));

export const SEASONS = [
  { id: "spring", name: "Spring", note: "Spawning shallows: shallow fish bite boldly.", shallowBonus: 1.6, deepBonus: 0.8 },
  { id: "summer", name: "Summer", note: "Long light: dusk and night fishing shine.", shallowBonus: 1.1, deepBonus: 1.0 },
  { id: "autumn", name: "Autumn", note: "Fat fish, falling leaves, hungry epics.", shallowBonus: 1.0, deepBonus: 1.3 },
  { id: "winter", name: "Winter", note: "Slow deep water; legends stir under the cold.", shallowBonus: 0.7, deepBonus: 1.7 },
];

export const WEATHERS = {
  clear: { name: "Clear", icon: "☀", bite: 1.0, note: "Calm surface, honest bites." },
  rain:  { name: "Rain", icon: "🌧", bite: 1.35, note: "Rain rings the water; fish rise to feed." },
  fog:   { name: "Fog", icon: "🌫", bite: 1.15, note: "Fog hides you. Rare things come close." },
  wind:  { name: "Wind", icon: "💨", bite: 0.9, note: "Chop on the water; casts drift, predators hunt." },
  storm: { name: "Storm", icon: "⛈", bite: 1.25, note: "Dangerous, electric. Legends love it." },
};
export const WEATHER_IDS = Object.keys(WEATHERS);

export const BAITS = [
  { id: "worm",    name: "Garden Worm",  price: 2,  note: "Trusty. Everything has eaten one." },
  { id: "cricket", name: "Cricket",      price: 4,  note: "Kicks on the surface; shallow fish notice." },
  { id: "shrimp",  name: "River Shrimp", price: 7,  note: "Estuary and sea fish cannot resist." },
  { id: "roe",     name: "Cured Roe",    price: 9,  note: "Bottom-feeders and old kings approve." },
  { id: "lure",    name: "Brass Lure",   price: 14, note: "Reusable flash for hunters. Never consumed." },
  { id: "goldfly", name: "Goldfly",      price: 16, note: "A gilded fly for glowing, legendary tastes." },
];
export const BAIT_BY_ID = Object.fromEntries(BAITS.map((b) => [b.id, b]));

export const GEAR = {
  rod: {
    label: "Rod",
    tiers: [
      { name: "Bamboo Rod", price: 0, cast: 1.0, note: "Grandmother's spare. It bends, it believes." },
      { name: "Willow Rod", price: 120, cast: 1.18, note: "Longer casts reach the deep shelf." },
      { name: "Carbon Rod", price: 340, cast: 1.38, note: "Feather-light, lightning hook-sets." },
      { name: "Moonwood Rod", price: 780, cast: 1.62, note: "Carved under a full moon; hums near legends." },
      { name: "Atlas Rod", price: 1600, cast: 1.9, note: "The rod the festival posters draw." },
    ],
  },
  reel: {
    label: "Reel & Line",
    tiers: [
      { name: "Twine Reel", price: 0, strength: 1.0, note: "Holds, mostly, if you are gentle." },
      { name: "Brass Reel", price: 110, strength: 1.3, note: "Smoother drag, stronger line." },
      { name: "Tide Reel", price: 320, strength: 1.65, note: "Built for estuary arguments." },
      { name: "Storm Reel", price: 720, strength: 2.1, note: "Drag that sings instead of snapping." },
      { name: "Leviathan Reel", price: 1500, strength: 2.7, note: "Rated for things with their own weather." },
    ],
  },
  boat: {
    label: "Boat",
    tiers: [
      { name: "Old Dock", price: 0, note: "Lantern Lake only, but the lanterns are lovely." },
      { name: "Reed Skiff", price: 180, note: "Unlocks Reedmouth Estuary." },
      { name: "Pine Canoe", price: 520, note: "Unlocks Cloudpine Tarn." },
      { name: "Saltpier Sloop", price: 1100, note: "Unlocks Saltpier Deep and the drop-off." },
    ],
  },
};

export const NPCS = [
  { id: "mira", name: "Mira the Lantern-Keeper", home: "lantern", color: "#ffc95e",
    line: "Every lantern on this lake is a fish somebody loved. Add yours." },
  { id: "tobin", name: "Tobin the Ferryman", home: "reedmouth", color: "#7fe0a8",
    line: "Tide goes out, tide comes in. Fish make up their minds faster." },
  { id: "sella", name: "Sella of the Pines", home: "cloudpine", color: "#a8d8ff",
    line: "The tarn keeps what the sky drops. Fish gently." },
  { id: "captain", name: "Captain Wren", home: "saltpier", color: "#ff9d7a",
    line: "Past the piles, the chart just says 'here be supper'." },
];

// Branching quest chain: finish one, choose A or B, and the next promise —
// and its reward — follows your choice. `kind` is checked by fishing-logic.
export const QUESTS = [
  { id: "q-first-light", npc: "mira", title: "First Light",
    text: "Catch any 3 fish at Lantern Lake before the lanterns dim.",
    kind: "catchAt", loc: "lantern", count: 3, reward: 60,
    choice: "Mira asks what the lake should become.",
    a: { label: "A quiet sanctuary", next: "q-quiet" },
    b: { label: "A festival ground", next: "q-festival" } },
  { id: "q-quiet", npc: "mira", title: "Quiet Water",
    text: "Catch 2 fish at night, any water. Let the dark do the talking.",
    kind: "catchTime", time: "night", count: 2, reward: 90,
    choice: "A fog rolls in. Follow it, or wait it out?",
    a: { label: "Follow the fog", next: "q-fog" },
    b: { label: "Wait for clear skies", next: "q-clear" } },
  { id: "q-festival", npc: "mira", title: "Festival Grounds",
    text: "Sell fish worth 150 coins total. The festival needs funding.",
    kind: "earn", count: 150, reward: 80,
    choice: "Spend the goodwill on gear, or on the tournament?",
    a: { label: "Gear up", next: "q-gear" },
    b: { label: "Enter the tournament", next: "q-tourney" } },
  { id: "q-fog", npc: "sella", title: "What Fog Hides",
    text: "Catch 1 rare-or-better fish in fog or rain.",
    kind: "rareWeather", count: 1, reward: 180,
    choice: "Sella offers a map corner. Mountain, or sea?",
    a: { label: "Mountain map", next: "q-tarn" },
    b: { label: "Sea chart", next: "q-pier" } },
  { id: "q-clear", npc: "tobin", title: "Clear Skies, Full Creel",
    text: "Catch 5 fish in clear weather.",
    kind: "catchWeather", weather: "clear", count: 5, reward: 120,
    choice: "Tobin can ferry you one way today.",
    a: { label: "Up to the tarn", next: "q-tarn" },
    b: { label: "Out to the pier", next: "q-pier" } },
  { id: "q-gear", npc: "tobin", title: "Tools of the Trade",
    text: "Own any tier-2 gear (rod, reel or boat).",
    kind: "gearTier", count: 2, reward: 100,
    choice: "Test the new gear where it matters.",
    a: { label: "Test it in the tarn", next: "q-tarn" },
    b: { label: "Test it at the pier", next: "q-pier" } },
  { id: "q-tourney", npc: "captain", title: "The Lantern Cup",
    text: "Place in a tournament (any finish counts; winning pays more).",
    kind: "tournament", count: 1, reward: 140,
    choice: "The cup crowd wants a rematch venue.",
    a: { label: "Rematch at the tarn", next: "q-tarn" },
    b: { label: "Rematch at the pier", next: "q-pier" } },
  { id: "q-tarn", npc: "sella", title: "Above the Clouds",
    text: "Catch 3 fish at Cloudpine Tarn (needs the Pine Canoe).",
    kind: "catchAt", loc: "cloudpine", count: 3, reward: 220,
    choice: "One last promise before the festival.",
    a: { label: "Hunt a legend", next: "q-legend" },
    b: { label: "Fill the atlas", next: "q-atlas" } },
  { id: "q-pier", npc: "captain", title: "Past the Piles",
    text: "Catch 3 fish at Saltpier Deep (needs the Sloop).",
    kind: "catchAt", loc: "saltpier", count: 3, reward: 220,
    choice: "One last promise before the festival.",
    a: { label: "Hunt a legend", next: "q-legend" },
    b: { label: "Fill the atlas", next: "q-atlas" } },
  { id: "q-legend", npc: "mira", title: "The Old Ones",
    text: "Catch 1 epic-or-better fish. Conditions are everything.",
    kind: "epic", count: 1, reward: 400,
    choice: "The atlas is nearly written.",
    a: { label: "Write the last page", next: "q-atlas" },
    b: { label: "Write it twice", next: "q-atlas" } },
  { id: "q-atlas", npc: "mira", title: "The Moonwater Atlas",
    text: "Discover 20 species in your journal.",
    kind: "discover", count: 20, reward: 500,
    choice: "The festival lanterns are lit. The water is yours.",
    a: { label: "Keep fishing", next: null },
    b: { label: "Keep fishing", next: null } },
];
export const QUEST_BY_ID = Object.fromEntries(QUESTS.map((q) => [q.id, q]));

export const RIVALS = [
  { name: "Pell", skill: 0.55, color: "#7fe0a8" },
  { name: "Odra", skill: 0.7, color: "#6fc3ff" },
  { name: "Fenwick", skill: 0.85, color: "#d59bff" },
  { name: "Old June", skill: 1.0, color: "#ffc95e" },
];

export const TOURNAMENT = {
  name: "The Lantern Cup",
  entryFee: 40,
  seconds: 100,
  prizes: [320, 170, 90, 45, 0],
};

export const FESTIVAL = {
  day: 7,
  grades: [
    { grade: "S", coins: 2600, title: "Atlas Legend" },
    { grade: "A", coins: 1800, title: "Festival Champion" },
    { grade: "B", coins: 1100, title: "Respected Angler" },
    { grade: "C", coins: 550, title: "Lantern Friend" },
    { grade: "D", coins: 0, title: "Still Learning the Water" },
  ],
};

export const TUTORIAL_STEPS = [
  { id: "aim", text: "Move the mouse to aim your cast." },
  { id: "charge", text: "Hold SPACE (or mouse) to charge power, release to cast." },
  { id: "depth", text: "Press Q / E to choose shallow, mid or deep water." },
  { id: "wait", text: "Watch the bobber. Small dips are nibbles — do not hook yet!" },
  { id: "hook", text: "When it PLUNGES with a splash, press SPACE fast. Perfect timing pays." },
  { id: "reel", text: "Hold SPACE to reel. Ease off when tension runs red; steer with A / D." },
  { id: "sell", text: "Press S for the shop: sell your creel, buy bait and gear." },
  { id: "travel", text: "Press T to travel, J for your journal, H for help. Good fishing!" },
];

export const HELP_LINES = [
  ["Aim", "Mouse, or ← → arrow keys"],
  ["Cast", "Hold + release SPACE / mouse / touch"],
  ["Depth", "Q shallower · E deeper (mouse wheel works too)"],
  ["Bait", "1–6 pick bait · B cycles"],
  ["Hook", "SPACE / click the instant the bobber plunges"],
  ["Reel", "Hold SPACE; release during a SURGE; A / D steer a zigzag"],
  ["Travel", "T — four waters, unlocked by better boats"],
  ["Shop", "S — sell the creel, buy bait, rods, reels, boats"],
  ["Journal", "J — atlas of 48 species, silhouettes until found"],
  ["Quests", "K — promises from Mira, Tobin, Sella and Captain Wren"],
  ["Tournament", "U — the Lantern Cup: 100 seconds, heaviest creel wins"],
  ["Rest", "N — end the day, tally the ledger, sleep"],
  ["Pause / Mute", "P pauses · M mutes the synthesized sound"],
  ["Reading water", "Time, weather, season, depth and bait all change the odds"],
  ["Legends", "Each legendary fish wants one exact mood of sky. Check the journal hints"],
];
