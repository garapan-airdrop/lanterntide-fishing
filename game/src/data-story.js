// data-story.js — people of the Six Waters: six quest-givers with chains,
// six cup rivals with distinct styles, recipes, daily events, achievements.
// Quest kinds: catch (species), count (any fish), weight (single fish kg),
// totalkg, rarity (catch of rarity+), coins (earn), shiny, release, boss,
// locations (distinct waters fished), atlas (species discovered).

export const NPCS = [
  {
    id: 'mira', name: 'Mira the Lantern-Keeper', home: 'lantern', color: '#ffcf6e',
    intro: 'I light the lake lamps every dusk. The fish gather to read by them, I swear it.',
    quests: [
      { id: 'mira1', title: 'First Light', kind: 'catch', species: 'ember-perch', n: 1, reward: 60,
        text: 'Catch me an Ember Perch before the lamps are lit. Their scales tell me if the lake is well.' },
      { id: 'mira2', title: 'Paper Trail', kind: 'catch', species: 'paper-carp', n: 2, reward: 140,
        text: 'Two Paper Carp for the festival scroll-painters. Gentle hands, please.' },
      { id: 'mira3', title: 'Whiskers After Dark', kind: 'catch', species: 'lantern-catfish', n: 1, reward: 320,
        text: 'A Lantern Catfish, caught at night. I want to see if its whiskers really glow.' },
      { id: 'mira4', title: 'The Keeper\'s Secret', kind: 'rarity', rarity: 'epic', n: 1, reward: 900,
        text: 'Something epic swims my lake. Land any epic fish and I will tell you what the lamps are really for.' },
    ],
  },
  {
    id: 'tobin', name: 'Tobin the Ferryman', home: 'estuary', color: '#ffb08a',
    intro: 'I ferry folk across the estuary. The fish pay no fare and I respect that.',
    quests: [
      { id: 'tobin1', title: 'Fare Enough', kind: 'count', n: 5, reward: 70,
        text: 'Five fish of any kind. The ferry cats have unionised and demand tribute.' },
      { id: 'tobin2', title: 'Drum Lesson', kind: 'catch', species: 'oyster-drum', n: 1, reward: 180,
        text: 'Hear that thumping under the oyster beds? Bring me the drummer.' },
      { id: 'tobin3', title: 'Heavy Crossing', kind: 'weight', kg: 8, n: 1, reward: 380,
        text: 'One fish over 8 kg. I want ballast with a story.' },
      { id: 'tobin4', title: 'Tyrant Tax', kind: 'boss', n: 1, reward: 1500,
        text: 'Gnash owes me three anchors and a dock. Settle the account, angler.' },
    ],
  },
  {
    id: 'sella', name: 'Sella the Guide', home: 'tarn', color: '#cfe8ee',
    intro: 'I guide climbers to the tarn. The fish up here have seen things. So have I.',
    quests: [
      { id: 'sella1', title: 'Cold Welcome', kind: 'catch', species: 'tarn-char', n: 2, reward: 160,
        text: 'Two Tarn Char for the climbers\' supper. Dawn bites best.' },
      { id: 'sella2', title: 'Ironjaw', kind: 'catch', species: 'ironjaw-trout', n: 1, reward: 340,
        text: 'An Ironjaw Trout straightened my grandfather\'s hook. Avenge us both.' },
      { id: 'sella3', title: 'White Receipt', kind: 'catch', species: 'glacier-whitefish', n: 1, reward: 520,
        text: 'The mountain issues receipts in the form of Glacier Whitefish. Collect one.' },
      { id: 'sella4', title: 'Crystal Proof', kind: 'rarity', rarity: 'epic', n: 2, reward: 1300,
        text: 'Two epic fish from any water. The climbers only believe in proof they can weigh.' },
    ],
  },
  {
    id: 'bram', name: 'Bram the Piermaster', home: 'saltpier', color: '#ff8fa3',
    intro: 'I run this pier. Mind the gulls, mind the tar, mind the Widow when it storms.',
    quests: [
      { id: 'bram1', title: 'Sardine Census', kind: 'catch', species: 'pier-sardine', n: 4, reward: 150,
        text: 'Four Pier Sardines. It is a census. The gulls dispute the methodology.' },
      { id: 'bram2', title: 'Copper Weight', kind: 'catch', species: 'copper-grouper', n: 1, reward: 480,
        text: 'A Copper Grouper has been sitting under pile nine like it owns the harbour. Evict it.' },
      { id: 'bram3', title: 'Ledger Day', kind: 'coins', n: 1200, reward: 600,
        text: 'Earn 1,200 coins in a single day. I want to see the pier economy sing.' },
      { id: 'bram4', title: 'Storm Watch', kind: 'rarity', rarity: 'legendary', n: 1, reward: 2200,
        text: 'Land a legendary fish — any water, any omen. Then we will talk about the Widow.' },
    ],
  },
  {
    id: 'yara', name: 'Yara the Root-Walker', home: 'mangrove', color: '#7df0a8',
    intro: 'I walk the mangrove roots at low tide. The maze lets me, mostly.',
    quests: [
      { id: 'yara1', title: 'Snapper Diplomacy', kind: 'catch', species: 'mangrove-snapper', n: 3, reward: 260,
        text: 'Three Mangrove Snapper. Diplomacy has failed; bring a rod.' },
      { id: 'yara2', title: 'Duel the Archer', kind: 'catch', species: 'archerfish', n: 1, reward: 420,
        text: 'An Archerfish keeps soaking my hat. Catch it and we are even.' },
      { id: 'yara3', title: 'Mercy of the Maze', kind: 'release', n: 5, reward: 550,
        text: 'Release five fish back to the maze. The roots remember kindness.' },
      { id: 'yara4', title: 'The Root King\'s Court', kind: 'atlas', n: 40, reward: 1800,
        text: 'Discover 40 species for the Atlas. Then the maze may show you its king.' },
    ],
  },
  {
    id: 'noor', name: 'Noor the Astronomer', home: 'lagoon', color: '#c9a7ff',
    intro: 'I chart the aurora from the lagoon. The fish below chart it too, in their way.',
    quests: [
      { id: 'noor1', title: 'Reef Census', kind: 'catch', species: 'coral-damsel', n: 3, reward: 300,
        text: 'Three Coral Damsels for the reef census. They are small and extremely official.' },
      { id: 'noor2', title: 'Shiny Hypothesis', kind: 'shiny', n: 1, reward: 900,
        text: 'Catch a shiny variant of anything. I have a hypothesis and need a glittering data point.' },
      { id: 'noor3', title: 'Six Waters', kind: 'locations', n: 6, reward: 1100,
        text: 'Fish all six waters of the Atlas. A complete chart, angler.' },
      { id: 'noor4', title: 'Serpent Season', kind: 'rarity', rarity: 'mythic', n: 1, reward: 4000,
        text: 'A mythic fish. The Atlas has three rumours with fins; bring me one, and we rewrite the sky.' },
    ],
  },
];

// Six cup rivals. style drives their simulated catch rhythm in the cup:
// sprinter = many small fish fast; sniper = slow, huge; steady = metronome;
// gambler = feast or famine; veteran = strong finish; prodigy = streaky.
export const RIVALS = [
  { id: 'pip', name: 'Pip Quickfingers', style: 'sprinter', skill: 0.62, color: '#7df0a8',
    quote: 'Small fish, fast hands, big pile. That is the whole strategy.' },
  { id: 'vera', name: 'Vera Longcast', style: 'sniper', skill: 0.78, color: '#6ec3ff',
    quote: 'I cast once. The lake understands.' },
  { id: 'otto', name: 'Otto Metronome', style: 'steady', skill: 0.7, color: '#ffcf6e',
    quote: 'One fish every nine minutes. I have done the maths. I am the maths.' },
  { id: 'luz', name: 'Luz the Gambler', style: 'gambler', skill: 0.72, color: '#ff8fa3',
    quote: 'Deep water, stardust paste, no regrets. Mostly no regrets.' },
  { id: 'marsh', name: 'Old Marsh', style: 'veteran', skill: 0.8, color: '#c9a7ff',
    quote: 'Forty seasons on these waters. The fish and I have an arrangement.' },
  { id: 'iko', name: 'Iko the Prodigy', style: 'prodigy', skill: 0.75, color: '#4fe0c0',
    quote: 'I do not chase fish. I schedule them.' },
];

// Crafting: special baits and buff dishes. Costs are creel fish (any) or coins.
export const RECIPES = [
  { id: 'chum', name: 'Chum Ball ×3', kind: 'bait', bait: 'cutbait', yield: 3, fishCost: 2, coinCost: 0,
    desc: 'Mince two creel fish into three Cut Bait.' },
  { id: 'glowmix', name: 'Glow Grub Jar ×2', kind: 'bait', bait: 'glowgrub', yield: 2, fishCost: 1, coinCost: 20,
    desc: 'One fish plus alchemist salts makes two Glow Grubs.' },
  { id: 'starpaste', name: 'Stardust Paste ×1', kind: 'bait', bait: 'stardust', yield: 1, fishCost: 3, coinCost: 80,
    desc: 'Three fish and star-salt, ground under a clear sky.' },
  { id: 'soup', name: 'Lantern Soup', kind: 'dish', buff: 'luck', hours: 3, fishCost: 2, coinCost: 0,
    desc: 'Eat: +35% rare-fish odds for 3 hours.' },
  { id: 'skewer', name: 'Ember Skewers', kind: 'dish', buff: 'arms', hours: 3, fishCost: 2, coinCost: 0,
    desc: 'Eat: reel 25% faster and skills recharge 40% quicker for 3 hours.' },
  { id: 'broth', name: 'Tide Broth', kind: 'dish', buff: 'calm', hours: 4, fishCost: 3, coinCost: 10,
    desc: 'Eat: fish surge 30% less and tension is forgiving for 4 hours.' },
  { id: 'feast', name: 'Atlas Feast', kind: 'dish', buff: 'fortune', hours: 5, fishCost: 5, coinCost: 50,
    desc: 'Eat: +50% sale prices and +20% rare odds for 5 hours.' },
];
export const BUFFS = {
  luck: { name: 'Lantern Soup luck', icon: '✦' },
  arms: { name: 'Ember arms', icon: '⚡' },
  calm: { name: 'Tide calm', icon: '≋' },
  fortune: { name: 'Atlas fortune', icon: '◎' },
};

// One daily event per day, drawn at dawn.
export const DAILY_EVENTS = [
  { id: 'golden', name: 'Golden Hour All Day', desc: 'Dusk-loving fish bite at every hour today.', mods: { duskAlways: true } },
  { id: 'migration', name: 'Silver Migration', desc: 'Rare fish odds +60% in every water.', mods: { rareBoost: 1.6 } },
  { id: 'market', name: 'Night Market', desc: 'Buyers pay +40% for every fish today.', mods: { priceBoost: 1.4 } },
  { id: 'frenzy', name: 'Feeding Frenzy', desc: 'Bites come twice as fast; fake bites too.', mods: { biteBoost: 2, fakeBoost: 1.8 } },
  { id: 'calm', name: 'Glass Calm', desc: 'Fish fight 25% gentler today.', mods: { calmBoost: 0.75 } },
  { id: 'festival', name: 'Lantern Festival', desc: 'Shiny odds tripled; the lake is strung with lights.', mods: { shinyBoost: 3 } },
  { id: 'cupday', name: 'Atlas Cup Day', desc: 'A cup heat runs today — enter from the Cup panel.', mods: { cup: true } },
  { id: 'quiet', name: 'A Quiet Day', desc: 'No omens, no crowds. Just you and the water.', mods: {} },
];

// 24 achievements; check(state, stats) ids are evaluated in sim.js.
export const ACHIEVEMENTS = [
  { id: 'first-cast', name: 'First Cast', desc: 'Make your first cast.' },
  { id: 'first-fish', name: 'First Fish', desc: 'Land your first fish.' },
  { id: 'perfect-hook', name: 'Perfect Hook', desc: 'Hook a fish in the perfect window.' },
  { id: 'ten-fish', name: 'Creel Warmer', desc: 'Land 10 fish in total.' },
  { id: 'fifty-fish', name: 'Seasoned Hand', desc: 'Land 50 fish in total.' },
  { id: 'hundred-fish', name: 'Atlas Regular', desc: 'Land 100 fish in total.' },
  { id: 'big-one', name: 'The Big One', desc: 'Land a fish over 15 kg.' },
  { id: 'monster', name: 'Monster Hunter', desc: 'Land a fish over 40 kg.' },
  { id: 'shiny', name: 'It Glitters', desc: 'Catch a shiny variant.' },
  { id: 'prismatic', name: 'Prismatic', desc: 'Catch a prismatic variant.' },
  { id: 'epic', name: 'Epic Tale', desc: 'Land an epic fish.' },
  { id: 'legendary', name: 'Living Legend', desc: 'Land a legendary fish.' },
  { id: 'mythic', name: 'Rumour, Landed', desc: 'Land a mythic fish.' },
  { id: 'boss', name: 'Boss Slayer', desc: 'Defeat a boss fish.' },
  { id: 'atlas-10', name: 'Atlas Apprentice', desc: 'Discover 10 species.' },
  { id: 'atlas-30', name: 'Atlas Cartographer', desc: 'Discover 30 species.' },
  { id: 'atlas-60', name: 'Atlas Master', desc: 'Discover 60 species.' },
  { id: 'rich', name: 'Coin Counter', desc: 'Hold 5,000 coins at once.' },
  { id: 'quester', name: 'Friend of the Waters', desc: 'Complete 6 quests.' },
  { id: 'all-quests', name: 'Beloved of Six Waters', desc: 'Complete every quest chain.' },
  { id: 'cup-win', name: 'Cup Champion', desc: 'Win an Atlas Cup heat.' },
  { id: 'merciful', name: 'Merciful Angler', desc: 'Release 15 fish.' },
  { id: 'night-owl', name: 'Night Owl', desc: 'Land 10 fish at night.' },
  { id: 'storm-rider', name: 'Storm Rider', desc: 'Land 5 fish during storms.' },
];

// Ambient dialog: greetings on arrival, thanks on claim, idle colour.
export const NPC_DIALOG = {
  mira: {
    greet: [
      'Mind the lantern strings, angler. The perch are reading tonight.',
      'You smell of lake water and good decisions. Welcome back.',
      'The lamps are lit. Whatever you catch, catch it gently.',
    ],
    thanks: [
      'The lake approves. I can always tell by the ripples.',
      'There. The festival scrolls will sing this year.',
    ],
    idle: 'Forty lanterns, one lake, and every fish with an opinion.',
  },
  tobin: {
    greet: [
      'Ferry\'s docked, cats are fed, Gnash is still a criminal. Fish well.',
      'Tide\'s turning. That is when the estuary tells the truth.',
      'Mind the oyster beds. They drum louder when you are close.',
    ],
    thanks: [
      'Fare paid in full, angler. The cats send their regards.',
      'Ha! Put that on the ferry ledger under "justice".',
    ],
    idle: 'I have crossed this water ten thousand times. It still surprises me.',
  },
  sella: {
    greet: [
      'Thin air, clear water, honest fish. Welcome to the tarn.',
      'Climbers up, fish down. That is the whole economy here.',
      'Watch the shallows at dawn. The mist pike writes its name there.',
    ],
    thanks: [
      'The mountain issues another receipt. Well fished.',
      'My grandfather\'s hook is avenged. He would have liked you.',
    ],
    idle: 'The glacier calved this morning. The char applauded, probably.',
  },
  bram: {
    greet: [
      'Mind the gulls, mind the tar. Pier rules, pier fish.',
      'Pile nine is occupied, the census is disputed, all is normal.',
      'Storm coming? Good. The Widow keeps office hours then.',
    ],
    thanks: [
      'Entered in the pier ledger in my best handwriting.',
      'The harbour economy sings, angler. It sings.',
    ],
    idle: 'A pier is just a road that decided to stop and fish.',
  },
  yara: {
    greet: [
      'The roots let you in. Do not make them regret it.',
      'Low tide, long shadows. The maze is thinking about you.',
      'An archerfish soaked my hat again. We are not even. Yet.',
    ],
    thanks: [
      'The maze remembers kindness. And good fishing.',
      'Walk soft on the roots, angler. You belong here now.',
    ],
    idle: 'Every pool in this maze is a held breath. Fish accordingly.',
  },
  noor: {
    greet: [
      'The aurora forecast is promising. The fish have read it too.',
      'Chart the sky, chart the reef. One of them is easier.',
      'If the serpent descends tonight, I want witnesses. That is you.',
    ],
    thanks: [
      'Data received, hypothesis strengthened, astronomer delighted.',
      'We shall rewrite a small corner of the sky together.',
    ],
    idle: 'The reef crunches coral into beach, one bite at a time. So do we all.',
  },
};

// Rival chatter shown when a cup heat starts.
export const RIVAL_TAUNTS = [
  'Pip Quickfingers is already casting. Pip is always already casting.',
  'Vera Longcast nods once. The lake understands.',
  'Otto Metronome checks his watch. One fish every nine minutes.',
  'Luz the Gambler is tying on stardust paste. Of course she is.',
  'Old Marsh smiles like the fish owe him money.',
  'Iko the Prodigy has scheduled the fish. The fish have not agreed.',
];

export const CUP_PRIZES = [
  { place: 1, coins: 900, label: 'Champion' },
  { place: 2, coins: 450, label: 'Runner-up' },
  { place: 3, coins: 250, label: 'Podium' },
  { place: 4, coins: 60, label: 'Also fished' },
];

// Interactive tutorial script (main.js advances it on real actions).
export const TUTORIAL = [
  { id: 'aim', title: '1 · Aim your cast', body: 'Move the mouse (or ← →) to aim along the water. Farther casts reach deeper bands — shallows, mid-water, the deep. Press SPACE or CAST when ready.' },
  { id: 'power', title: '2 · Set the power', body: 'The power meter sweeps. Press SPACE again inside the golden sweet-spot for a perfect cast — better odds, calmer fish.' },
  { id: 'wait', title: '3 · Read the bobber', body: 'Small dips are fake bites — do not strike. When the bobber plunges and the ring flashes, that is the real bite.' },
  { id: 'hook', title: '4 · Strike!', body: 'Press SPACE the instant it plunges. Strike inside the first heartbeat for a PERFECT hook and a head start in the fight.' },
  { id: 'fight', title: '5 · Fight in the green', body: 'Hold SPACE to reel, release to give line. Keep the tension needle in the green: slack lets it escape, red snaps the line. Q = Reel Burst, E = Steady Hand, A/D = drag.' },
  { id: 'catch', title: '6 · Land it', body: 'Drain its stamina and reel it to the boat. Keep it for coins, release it for karma, or show it off in your aquarium.' },
  { id: 'explore', title: '7 · The Six Waters', body: 'Sell fish, upgrade gear, buy licenses and boats, follow quests, enter the Cup. You have 14 days — make the Atlas remember you.' },
];
