// data-almanac.js — the readable half of the Atlas: lore for each water,
// season and weather guides, fight-pattern field notes and angler's tips.
// Shown in the Atlas panel's Almanac tab; also feeds dawn forecast toasts.

export const LOCATION_LORE = {
  lantern: {
    title: 'Lantern Lake — the lit water',
    paragraphs: [
      'Every dusk Mira walks the shore path with a long pole, lighting forty paper lanterns strung between the pines. The custom is older than the village: the first keeper lit them so night fishers could find the deep channel, and the fish, obligingly, learned to gather where the light pools.',
      'The lake is two waters in one. The lantern shallows are warm, weedy and full of perch and carp. The centre drops away into a cold black bowl where catfish cruise and, on aurora nights in the cold months, something with glowing whiskers is said to rise.',
      'Festival week the whole shore glows and the cinder koi are released. Catching one is luck; catching one shiny is a story your grandchildren will exaggerate.',
    ],
    bestFor: 'Beginners, night fishing, koi and catfish. Glow Grubs after dark.',
  },
  estuary: {
    title: 'Brine Estuary — the argument',
    paragraphs: [
      'Twice a day the river and the sea renegotiate the estuary, and the fish attend every session. At the turn of the tide the silver shad run in ribbons, the mullet leap for reasons of their own, and the oyster drums begin their slow percussion under the beds.',
      'Tobin the ferryman has crossed here for thirty years and maintains the channel catfish known as Gnash owes him three anchors and a dock. The posted warnings agree with Tobin.',
      'Fog at dawn in spring or autumn is the estuary at its most secretive. That is when the ferrymen stop joking about the Tide Mother.',
    ],
    bestFor: 'Tide-turn feeding, drum and catfish, cut bait in the channel.',
  },
  tarn: {
    title: 'High Tarn — the mirror',
    paragraphs: [
      'The tarn sits in a stone bowl under the peaks, fed by a glacier that calves with a sound like distant applause. The water is so clear that on calm mornings you can watch a trout decide about your lure from twenty metres away.',
      'Sella the guide brings climbers up the scree path and brings fish down. She claims the ironjaw trout are descended from one legendary hook-straightener, and that the glacier whitefish are the mountain issuing receipts.',
      'Winter is the tarn\'s true season. The aurora reflects in black water, the crystal pike hunt the shallows at dawn, and the old story about a fish with a visible heart stops sounding like a story.',
    ],
    bestFor: 'Trout and char, clear-water sight fishing, winter legends.',
  },
  saltpier: {
    title: 'Salt Pier — the working water',
    paragraphs: [
      'The pier is tar, gulls and deep water. Sardines silver the surface, mackerel patrol the mid-water, and under pile nine a copper grouper the size of a barrel has been sitting for years like it pays rent.',
      'Bram the piermaster runs a tight harbour and a loose census. His gulls are organised, his crates are stacked, and on storm nights he watches the water beyond the piles where a pale-banded shark circles — the Pier Widow, wearing her mourning ribbon.',
      'Nowhere else can you fish a storm from solid planks. The giants know it too; thunder wakes them, and the pier is where you meet them standing up.',
    ],
    bestFor: 'Storm fishing, grouper and mackerel, squid strips in the deep.',
  },
  mangrove: {
    title: 'Mangrove Maze — the labyrinth',
    paragraphs: [
      'At low tide the mangroves stand on their roots like a forest of stilts, and every pool between them is a held breath. Snapper ambush from the root shadows, archerfish duel insects off the leaves, and four-eye fish watch you from both worlds at once.',
      'Yara walks the roots where no path exists. She says the maze lets her, mostly, and that the roots remember kindness — released fish, she insists, tell the others.',
      'Deep in the maze, where the channels never quite dry, the Root King holds court: an arapaima crowned in living roots, older than the charts, answering only to summer rain at dusk.',
    ],
    bestFor: 'Ambush predators, mercy karma, summer-rain legends.',
  },
  lagoon: {
    title: 'Aurora Lagoon — the jewel box',
    paragraphs: [
      'By day the lagoon is a jewel box: coral damsels, parrotfish crunching reef into beach, sailfin tangs racing the trade wind. Noor the astronomer charts the aurora from a hut on the reef flat and swears the fish below chart it too.',
      'By night, when the sky dances, the lagoon changes its mind about what is possible. Violet rays glide over white sand, moon jellies pulse like slow lanterns, and a ribbon of living aurora is said to descend and become, briefly, a serpent.',
      'The reef charts mark one hole with a skull and a question mark. That is the Krakenling\'s address. Noor has stopped asking what it is; the Atlas lists it under protest and wonder.',
    ],
    bestFor: 'Reef colour by day, aurora rarities by night, glow bait.',
  },
};

export const SEASON_GUIDE = [
  {
    id: 'spring', title: 'Spring — the waking',
    text: 'Spawning runs crowd the shallows and everything is hungry. Carp and perch feed boldly in daylight; the First Lantern Koi omen opens at dusk on Lantern Lake. Rain is frequent and kind.',
    tip: 'Fish shallow with bread and worms; sell early, upgrade the rod first.',
  },
  {
    id: 'summer', title: 'Summer — the long light',
    text: 'Warm water and long evenings. Surface frenzies at dusk, archerfish and snapper in the mangroves, marlin off the lagoon mouth when storms build. The Root King answers summer rain.',
    tip: 'Dusk is prime time. Keep glow grubs for the short, rich nights.',
  },
  {
    id: 'autumn', title: 'Autumn — the migration',
    text: 'Silver runs pass through every water and big fish fatten for winter. Seatrout, tarpon and frost salmon move; the Pier Widow\'s storm season begins.',
    tip: 'Migration days stack with autumn: rare odds climb. Fish the estuary at dawn.',
  },
  {
    id: 'winter', title: 'Winter — the omens',
    text: 'Cold, clear and quiet. Most fish sulk deep, but the legendary omens wake: Old Lantern, Glacier Heart, the Aurora Serpent, starfall trout. Aurora nights are frequent at the tarn and lagoon.',
    tip: 'Save stardust paste for winter nights. Check the Atlas omens before every cast.',
  },
];

export const WEATHER_GUIDE = [
  { id: 'clear', title: 'Clear', text: 'Honest fishing. Sight-feeders hunt, casts land where aimed, and dusk/night omens that ask for clear skies open.', tip: 'Best for learning a new water.' },
  { id: 'rain', title: 'Rain', text: 'Rain rings the surface and fish feed up through it. Bites come faster, catfish and eels stir, and the Root King stirs with them.', tip: 'Cut bait and worms; expect fake bites among the rings.' },
  { id: 'fog', title: 'Fog', text: 'The shore vanishes and only the bobber tells the truth. Mist pike and ghost koi hunt the murk; the Tide Mother\'s omen needs dawn fog.', tip: 'Watch the bobber, not the water. Strike on the plunge ring.' },
  { id: 'wind', title: 'Wind', text: 'Chop pushes your cast off aim and hooked fish surf the gusts. Mackerel and trevally love it; your line hand will not.', tip: 'Aim upwind of the depth band you want; keep drag moderate.' },
  { id: 'storm', title: 'Storm', text: 'Thunder wakes the giants — bite rates and fight power both surge. The Pier Widow and thunder catfish feed hardest now. Lines snap for the careless.', tip: 'Strong line, low drag, steady hand ready. Worth it.' },
  { id: 'aurora', title: 'Aurora', text: 'The sky dances and rare things rise to watch. Aurora smelt, violet rays and the Serpent itself only feed under the lights.', tip: 'Glow bait, mid-water, and patience. Screenshot weather.' },
];

export const FIGHT_NOTES = [
  { pattern: 'calm', title: 'Calm fish', text: 'Steady pressure, honest runs. Reel in the green and they come to hand. Burst freely.' },
  { pattern: 'zigzag', title: 'Zigzag fish', text: 'Tension saws up and down as they change direction. Short reel pulses; do not chase the needle.' },
  { pattern: 'surge', title: 'Surge fish', text: 'Explosive runs that spike tension. Release line the instant a surge starts, reel when it spends itself.' },
  { pattern: 'dive', title: 'Dive fish', text: 'They sound for the bottom and gain distance while you rest. Keep gentle pressure; never let slack build.' },
  { pattern: 'stubborn', title: 'Stubborn fish', text: 'They sulk and barely move, but reeling against them spikes tension. Wait them out; stamina drains even at rest.' },
  { pattern: 'boss', title: 'Boss fish', text: 'Named terrors fight in phases, each meaner than the last. Save Steady Hand for the final phase and keep drag low.' },
];

export const GLOSSARY = [
  { term: 'Atlas', def: 'The journal of the Six Waters. A species is "in the Atlas" once you have landed it; silhouettes mark the rest.' },
  { term: 'Bait tag', def: 'What a bait advertises: fresh, salt, surface, deep, night, predator or rare. Matching fish bite more readily.' },
  { term: 'Boss fish', def: 'A named terror with phase fights. Challenged deliberately at its water, dusk or night, from the Cup panel.' },
  { term: 'Creel', def: 'Your fish basket. Creel fish can be sold, crafted into bait and dishes, or moved to the aquarium.' },
  { term: 'Cup heat', def: 'A 90-minute Atlas Cup contest against six rivals. Score is kilograms plus best-fish and rarity bonuses.' },
  { term: 'Depth band', def: 'Shallows, mid-water or the deep, chosen by cast distance. Species and legends specify their band.' },
  { term: 'Drag', def: 'Reel resistance, adjustable mid-fight with A/D. High drag gains line fast and snaps it faster.' },
  { term: 'Fake bite', def: 'A small bobber dip that is not a bite. Striking spooks the fish and wastes the bait.' },
  { term: 'Golden hour', def: 'Dawn and dusk, the great changeovers when most species feed. Also a daily event that stretches it all day.' },
  { term: 'Karma', def: 'Earned by releasing fish. Counts toward your final grade; the maze remembers.' },
  { term: 'License', def: 'One-time permit for a water, bought in Travel. Boats gate reach; licenses gate permission.' },
  { term: 'Omen', def: 'The exact conditions under which a legendary or mythic fish can bite. Printed in the Atlas, never approximate.' },
  { term: 'Perfect cast', def: 'Power stopped in the heart of the sweet-spot. Calmer fish, faster bites, better rare odds.' },
  { term: 'Perfect hook', def: 'Striking within a heartbeat of the plunge. Drains stamina and builds your hook streak.' },
  { term: 'Plunge', def: 'The real bite: bobber under, gold ring flashing, STRIKE! on screen. You have about a second.' },
  { term: 'Prismatic', def: 'A rainbow variant, roughly one in 660 fish. Sells for eight times; the aquarium argues otherwise.' },
  { term: 'Shiny', def: 'A glittering variant, roughly one in 110 fish. Triple value, permanent bragging rights.' },
  { term: 'Slack', def: 'Tension near zero. Hold it there and the hook slips free. As deadly as strain.' },
  { term: 'Streak', def: 'Consecutive perfect hooks. From three onward, each pays a coin bonus.' },
  { term: 'Sweet-spot', def: 'The golden band on the power meter. Better rods widen it; the green heart is perfection.' },
  { term: 'Tension', def: 'Line strain in the fight. Green is safe, amber is warning, red snaps, blue slips.' },
];

export const CREDITS = [
  { role: 'Design & code', name: 'Tidebound Atlas team — every system in this game is hand-written JavaScript, no engine, no libraries.' },
  { role: 'Art', name: 'Procedural canvas painting: six parallax waters, seventy-five fish drawn from shape and palette, weather and aurora in code.' },
  { role: 'Music & sound', name: 'WebAudio synthesis: generative pentatonic music per water, ambience beds, and every splash, creak and jingle.' },
  { role: 'Writing', name: 'Species notes, quest chains, rival banter and this almanac, written for the Six Waters.' },
  { role: 'The fish', name: 'Seventy-five species, three bosses, and one leviathan that declines to be interviewed.' },
  { role: 'The anglers', name: 'Mira, Tobin, Sella, Bram, Yara and Noor — and six rivals who will absolutely beat you once.' },
  { role: 'You', name: 'Fourteen days, six waters, one blank Atlas. Make it remember you.' },
];

export const ANGLER_TIPS = [
  'A perfect cast calms the fish and lifts rare odds — the sweet-spot is worth learning.',
  'Fake bites dip; real bites plunge. Striking at a dip spooks the fish and wastes the bait.',
  'Perfect hooks drain 12% of the fish\'s stamina before the fight starts.',
  'Slack is as deadly as strain: below 10% tension for a breath, the hook slips.',
  'Lower drag in a surge, raise it when the fish sulks. A/D works mid-fight.',
  'Reel Burst is best spent in a calm phase, not during a surge.',
  'Steady Hand pins tension to the green — save it for red-line moments.',
  'Bait tags matter: glow for night and deep, cut bait for predators, corn for carp royalty.',
  'Lures are permanent. The Prism Spinner makes shiny fish curious.',
  'Sell before the Night Market event ends; prices drop at dawn.',
  'Cup heats count fish from any water — fish your best spot, not the nearest.',
  'Rivals have styles: Pip piles small fish, Vera lands monsters slowly. Pace accordingly.',
  'Releasing fish earns karma, and karma is part of your final grade.',
  'The aquarium keeps prize fish safe from an accidental Sell Everything.',
  'Crafting uses your smallest creel fish first — keep the trophies, mince the minnows.',
  'Lantern Soup before a legendary hunt: luck stacks with stardust paste.',
  'Weather turns every few hours. If the omen needs fog, wait for fog.',
  'Aurora only happens at night, most often over the lagoon and tarn.',
  'Storms are dangerous and profitable in equal measure. Upgrade line first.',
  'Depth is a choice, not a detail: legends specify their band exactly.',
  'Dawn and dusk are the great changeovers — most species feed at one or both.',
  'A bigger boat is a key, not a luxury: three waters hide behind hull tiers.',
  'Licenses are one-time. The Atlas Schooner also raises every sale price.',
  'Quest rewards fund upgrades faster than selling commons. Follow the chains.',
  'Shiny fish sell for triple; prismatic for eight times. The aquarium disagrees.',
  'Check the day ledger: your best hours and waters are written there.',
  'When in doubt, fish the lantern shallows at dusk. Something always bites.',
  'The bobber ring flashes gold on a real plunge. Trust the ring.',
  'Tired fish pull less. Long fights favour the patient angler.',
  'Fourteen days is short. Spend day one learning, day fourteen legend-hunting.',
];
