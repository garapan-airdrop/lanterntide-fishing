// smoke.mjs — headless logic simulation: thousands of casts and fights
// through sim.js with assertions. Run: node tests/smoke.mjs
import { makeRng } from '../game/src/rng.js';
import { SPECIES, LEGENDARIES, BOSSES } from '../game/src/data-species.js';
import { LOCATIONS, BAITS, LURES, GEAR } from '../game/src/data-world.js';
import { NPCS, RIVALS, ACHIEVEMENTS, RECIPES } from '../game/src/data-story.js';
import { freshState } from '../game/src/save.js';
import {
  rollSpecies, rollCatch, bitePlan, hookGrade, Fight, speciesWeight,
  applyQuestEvent, checkAchievements, startCup, cupTick, cupStandings,
  cupPlayerCatch, finalGrade, timeBand,
} from '../game/src/sim.js';

let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log(`  PASS ${name}`); }
  else { failed++; console.log(`  FAIL ${name} ${extra}`); }
}

console.log('== catalogue ==');
check('72+ species', SPECIES.length >= 72, `got ${SPECIES.length}`);
check('6 legendaries+mythics with omens', LEGENDARIES.length >= 6 && LEGENDARIES.every((s) => s.omen));
check('3 bosses with phases', BOSSES.length === 3 && BOSSES.every((s) => s.boss.length >= 3));
check('6 locations', LOCATIONS.length === 6);
check('8 baits, 5 lures', BAITS.length === 8 && LURES.length === 5);
check('gear 4 tracks x 5 tiers', Object.values(GEAR).every((g) => g.tiers.length === 5));
check('6 NPCs x 4 quests', NPCS.length === 6 && NPCS.every((n) => n.quests.length === 4));
check('6 rivals', RIVALS.length === 6);
check('20+ achievements', ACHIEVEMENTS.length >= 20, `got ${ACHIEVEMENTS.length}`);
check('recipes exist', RECIPES.length >= 6);
check('every species has a home water', SPECIES.every((s) => s.homes.length >= 1));
check('every location has fauna', LOCATIONS.every((l) => SPECIES.some((s) => s.homes.includes(l.id))));

console.log('== encounter odds ==');
{
  const rng = makeRng(42);
  const state = freshState(42);
  const seen = new Set();
  const rarityCount = {};
  for (let i = 0; i < 6000; i++) {
    state.locationId = LOCATIONS[i % 6].id;
    state.clockMin = [400, 700, 1120, 1290][i % 4];
    state.weather = ['clear', 'rain', 'fog', 'wind', 'storm', 'aurora'][i % 6];
    state.day = 1 + (i % 14);
    const sp = rollSpecies(state, rng, ['shallow', 'mid', 'deep'][i % 3]);
    seen.add(sp.id);
    rarityCount[sp.rarity] = (rarityCount[sp.rarity] || 0) + 1;
    const fish = rollCatch(state, rng, sp);
    if (!(fish.kg >= sp.kgMin - 0.01 && fish.kg <= sp.kgMax + 0.01)) throw new Error('kg out of range');
    if (!(fish.value >= 1)) throw new Error('value');
  }
  check('rolls cover 55+ species', seen.size >= 55, `saw ${seen.size}`);
  check('commons dominate', rarityCount.common > rarityCount.rare * 3, JSON.stringify(rarityCount));
  check('bosses never roll randomly', !rarityCount.boss);
  console.log('   rarity mix:', rarityCount, 'distinct:', seen.size);
}
{
  // Legendary omen is exact: Aurora Serpent only lagoon/night/aurora/mid.
  const state = freshState(7);
  const serpent = SPECIES.find((s) => s.id === 'aurora-serpent');
  state.locationId = 'lagoon'; state.clockMin = 22 * 60; state.weather = 'aurora'; state.day = 12;
  check('omen met -> weight > 0', speciesWeight(state, serpent, 'mid') > 0);
  state.weather = 'clear';
  check('wrong weather -> weight 0', speciesWeight(state, serpent, 'mid') === 0);
  state.weather = 'aurora';
  check('wrong depth -> weight 0', speciesWeight(state, serpent, 'deep') === 0);
  state.clockMin = 12 * 60;
  check('wrong hour -> weight 0', speciesWeight(state, serpent, 'mid') === 0);
}

console.log('== bite & hook ==');
{
  const rng = makeRng(9);
  const state = freshState(9);
  let fakes = 0, waits = 0;
  for (let i = 0; i < 2000; i++) {
    const plan = bitePlan(state, rng, 'mid');
    if (!(plan.waitSec >= 1.6 && plan.waitSec <= 22)) throw new Error('wait range');
    fakes += plan.fakes.length; waits += plan.waitSec;
  }
  check('fake bites happen', fakes > 300, `fakes=${fakes}`);
  check('mean wait sane', waits / 2000 > 3 && waits / 2000 < 12, `mean=${(waits / 2000).toFixed(2)}`);
  check('hook grades', hookGrade(0.1) === 'perfect' && hookGrade(0.5) === 'good'
    && hookGrade(0.9) === 'late' && hookGrade(2) === 'missed');
  check('time bands', timeBand(400) === 'dawn' && timeBand(700) === 'day'
    && timeBand(1120) === 'dusk' && timeBand(1300) === 'night');
}

console.log('== fight simulation (skilled player) ==');
function simulateFight(state, rng, sp, skill = 0.85) {
  const fish = rollCatch(state, rng, sp);
  const fight = new Fight(state, rng, sp, fish, 'good');
  let t = 0;
  const history = [];
  while (!fight.done && t < 160) {
    // Human-ish policy: decisions lag ~0.27s behind the needle and wobble
    // with skill; burst when calm, steady when tension spikes.
    history.push(fight.tension);
    const seen = history[Math.max(0, history.length - 9)];
    const reeling = seen < 0.66 + (rng.next() - 0.5) * (1.15 - skill);
    if (fight.phase === 'calm' && fight.burstCd <= 0 && rng.chance(0.5)) fight.useBurst();
    if (fight.tension > 0.8 && fight.steadyCd <= 0) fight.useSteady();
    fight.step(1 / 30, { reeling, dragDelta: fight.tension > 0.8 ? -1 : 0 });
    t += 1 / 30;
  }
  return fight.done;
}
{
  const rng = makeRng(1234);
  const state = freshState(1234);
  const outcomes = { caught: 0, escaped: 0, snapped: 0 };
  const byRarity = {};
  for (let i = 0; i < 900; i++) {
    state.locationId = LOCATIONS[i % 6].id;
    const sp = rollSpecies(state, rng, ['shallow', 'mid', 'deep'][i % 3]);
    const result = simulateFight(state, rng, sp, 0.55 + (i % 5) * 0.09);
    outcomes[result] = (outcomes[result] || 0) + 1;
    byRarity[sp.rarity] = byRarity[sp.rarity] || { n: 0, caught: 0 };
    byRarity[sp.rarity].n++;
    if (result === 'caught') byRarity[sp.rarity].caught++;
  }
  console.log('   outcomes:', outcomes);
  console.log('   by rarity:', Object.fromEntries(Object.entries(byRarity)
    .map(([k, v]) => [k, `${v.caught}/${v.n}`])));
  check('skilled player lands most fish', outcomes.caught > 550, JSON.stringify(outcomes));
  check('some fish escape or snap', outcomes.escaped + outcomes.snapped > 20);
  // Boss fights are hard but winnable with good gear.
  const bossState = freshState(5);
  bossState.gear = { rod: 4, reel: 4, line: 4, boat: 4 };
  bossState.lureId = 'moonmoth';
  let bossWins = 0;
  for (let i = 0; i < 60; i++) {
    if (simulateFight(bossState, rng, BOSSES[i % 3], 0.92) === 'caught') bossWins++;
  }
  console.log('   boss wins with top gear:', bossWins, '/ 60');
  check('bosses winnable with top gear', bossWins >= 12, `wins=${bossWins}`);
  // A player who only holds reel should snap lines.
  const rng2 = makeRng(77);
  let snaps = 0;
  for (let i = 0; i < 60; i++) {
    const sp = SPECIES[i % SPECIES.length];
    const fight = new Fight(state, rng2, sp, rollCatch(state, rng2, sp), 'good');
    let t = 0;
    while (!fight.done && t < 160) { fight.step(1 / 30, { reeling: true, dragDelta: 1 }); t += 1 / 30; }
    if (fight.done === 'snapped') snaps++;
  }
  check('mashing reel snaps lines', snaps > 15, `snaps=${snaps}`);
  // A player who never reels loses the fish.
  let escapes = 0;
  for (let i = 0; i < 40; i++) {
    const sp = SPECIES[i % SPECIES.length];
    const fight = new Fight(state, rng2, sp, rollCatch(state, rng2, sp), 'good');
    let t = 0;
    while (!fight.done && t < 160) { fight.step(1 / 30, { reeling: false, dragDelta: 0 }); t += 1 / 30; }
    if (fight.done === 'escaped') escapes++;
  }
  check('never reeling loses fish', escapes > 25, `escapes=${escapes}`);
}

console.log('== quests / achievements / cup / grade ==');
{
  const state = freshState(3);
  let done = applyQuestEvent(state, { type: 'catch', speciesId: 'ember-perch', kg: 1, rarity: 'common', variant: 'normal' });
  check('mira1 completes on ember perch', done.some((d) => d.quest.id === 'mira1'));
  state.stats.casts = 1; state.stats.caught = 1; state.stats.perfectHooks = 1;
  const fresh = checkAchievements(state);
  check('achievements unlock', fresh.length >= 3, `got ${fresh.map((a) => a.id)}`);
  const rng = makeRng(31);
  state.cup = startCup(state, rng);
  for (let m = 0; m < 90; m += 5) cupTick(state, rng, 5);
  cupPlayerCatch(state, { kg: 12.5 }, SPECIES.find((s) => s.id === 'copper-grouper'));
  const rows = cupStandings(state);
  check('cup standings have 7 rows', rows.length === 7);
  check('rivals caught fish', rows.filter((r) => !r.me).every((r) => r.fish > 0));
  console.log('   cup:', rows.map((r) => `${r.name}:${r.score}`).join(' '));
  const g = finalGrade(state);
  check('grade computed', ['S', 'A', 'B', 'C', 'D'].includes(g.grade) && g.score >= 0);
  const rich = freshState(1);
  rich.coins = 9000; rich.stats.soldCoins = 20000; rich.stats.questsDone = 24;
  rich.cupWins = 4; rich.stats.bestKg = 80; rich.karma = 60;
  for (const sp of SPECIES.slice(0, 70)) rich.journal[sp.id] = { count: 3, bestKg: 5, shiny: true, prismatic: false, firstDay: 2 };
  for (const a of ACHIEVEMENTS) rich.achievements[a.id] = 5;
  check('maxed season grades S', finalGrade(rich).grade === 'S', JSON.stringify(finalGrade(rich)));
}

console.log(`\nSMOKE ${failed === 0 ? 'PASS' : 'FAIL'} — ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
