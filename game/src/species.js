// Lanterntide species table: every fish is drawn procedurally from these
// parameters (body shape, palette, pattern) — no images anywhere.
export const SPECIES = [
  { id:'minnow',   name:'Ember Minnow',    rarity:'Common',    w:0.08, len:34,  depth:[0.05,0.45], body:'#e8a04c', belly:'#f7d9a0', fin:'#c96f2e', pattern:'stripe',  value:6,   fight:0.35, blurb:'A spark with fins. The lake is full of them.' },
  { id:'perch',    name:'Dusk Perch',      rarity:'Common',    w:0.5,  len:52,  depth:[0.1,0.55],  body:'#7fae56', belly:'#d9e6a8', fin:'#4c7a38', pattern:'bars',    value:14,  fight:0.5,  blurb:'Striped like the last light through pines.' },
  { id:'carp',     name:'Lantern Carp',    rarity:'Common',    w:1.6,  len:74,  depth:[0.45,0.9],  body:'#c98a3d', belly:'#f2d49b', fin:'#9a5f24', pattern:'scales',  value:26,  fight:0.75, blurb:'Slow, golden, and fond of warm shallows.' },
  { id:'trout',    name:'Moonspotted Trout',rarity:'Uncommon', w:0.9,  len:66,  depth:[0.15,0.6],  body:'#5f8fa8', belly:'#dceef2', fin:'#3d6378', pattern:'spots',   value:42,  fight:0.95, blurb:'Silver spots, as if it swallowed the moon.' },
  { id:'catfish',  name:'Whisker Catfish', rarity:'Uncommon',  w:2.8,  len:88,  depth:[0.6,0.98],  body:'#5a5f7a', belly:'#b9bcd0', fin:'#3c405a', pattern:'plain',   value:55,  fight:1.05, blurb:'It tastes the dark with long whiskers.' },
  { id:'koi',      name:'Paper Koi',       rarity:'Rare',      w:1.2,  len:72,  depth:[0.2,0.65],  body:'#f2ede2', belly:'#ffffff', fin:'#e07840', pattern:'patches', value:95,  fight:0.9,  blurb:'White as a festival lantern, blushed with orange.' },
  { id:'pike',     name:'Thorn Pike',      rarity:'Rare',      w:3.4,  len:104, depth:[0.3,0.8],   body:'#4e7d5a', belly:'#cfe0b8', fin:'#2f5238', pattern:'spots',   value:110, fight:1.35, blurb:'All teeth and patience. Reel with respect.' },
  { id:'eel',      name:'Velvet Eel',      rarity:'Rare',      w:1.9,  len:118, depth:[0.55,0.98], body:'#6a4a8a', belly:'#c9aee0', fin:'#4a2f66', pattern:'plain',   value:125, fight:1.25, blurb:'A ribbon of purple dusk that fights sideways.' },
  { id:'glass',    name:'Glassfin',        rarity:'Epic',      w:0.4,  len:58,  depth:[0.1,0.5],   body:'#a8e6e0', belly:'#eafffb', fin:'#5fb8b0', pattern:'glowline',value:190, fight:1.15, blurb:'Nearly transparent; only its lit seam gives it away.', glow:'#7ff2e2' },
  { id:'sturgeon', name:'Old Sturgeon',    rarity:'Epic',      w:9.5,  len:132, depth:[0.65,0.98], body:'#7a7268', belly:'#d8d2c4', fin:'#554e44', pattern:'plates',  value:240, fight:1.6,  blurb:'Older than the dock, older than the village.' },
  { id:'aurora',   name:'Aurora Salmon',   rarity:'Legendary', w:2.2,  len:92,  depth:[0.2,0.7],   body:'#3fae8a', belly:'#ffe9b8', fin:'#e05a8a', pattern:'aurora',  value:420, fight:1.7,  blurb:'Its flank carries the whole northern sky.', glow:'#5affc8' },
  { id:'lantern',  name:'The Lanternkeeper',rarity:'Legendary',w:4.4,  len:110, depth:[0.35,0.85], body:'#f5b93d', belly:'#fff3c8', fin:'#d97e1e', pattern:'lantern', value:650, fight:1.9,  blurb:'It carries a lit lantern through the deep. Nobody knows why.', glow:'#ffcf5a' },
  { id:'boot',     name:'Soggy Boot',      rarity:'Junk',      w:0.7,  len:52,  depth:[0.7,0.98],  body:'#6b4a2f', belly:'#8a623e', fin:'#54381f', pattern:'boot',    value:1,   fight:0.15, blurb:'Size 9. Left foot. The lake keeps the other.' },
  { id:'kettle',   name:'Tin Kettle',      rarity:'Junk',      w:0.9,  len:48,  depth:[0.7,0.98],  body:'#9aa4ae', belly:'#cfd6dc', fin:'#6e7880', pattern:'kettle',  value:2,   fight:0.15, blurb:'Still whistles a little when the wind is right.' },
];
export const RARITY_COLOR = { Common:'#b8c4cc', Uncommon:'#7fd08a', Rare:'#5ab0e8', Epic:'#c07fe8', Legendary:'#ffcf5a', Junk:'#a89880' };
export const UPGRADES = [
  { id:'rod',     name:'Bamboo Rod',    icon:'rod',     desc:'Longer, stronger casts reach deeper water.', costs:[60,140,280] },
  { id:'reel',    name:'Smooth Reel',   icon:'reel',    desc:'Wider green zone; the line forgives more.',  costs:[50,120,240] },
  { id:'bait',    name:'Glow Bait',     icon:'bait',    desc:'Rare fish notice your hook far sooner.',     costs:[70,160,320] },
  { id:'lantern', name:'Bright Lantern',icon:'lantern', desc:'Night fish gather in your circle of light.', costs:[50,130,260] },
];
