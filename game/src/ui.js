// ui.js — DOM panels over the canvas: travel, shop, Atlas journal, quests,
// cup, aquarium, crafting, ledger, help, pause, day-end and final grade.
// The UI never mutates state directly; every button calls an app action
// implemented in main.js, then re-renders the open panel.

import { SPECIES, SPECIES_BY_ID, RARITY_LABEL, SPECIES_TIPS } from './data-species.js';
import { LOCATION_LORE, SEASON_GUIDE, WEATHER_GUIDE, FIGHT_NOTES, ANGLER_TIPS, GLOSSARY, CREDITS } from './data-almanac.js';
import { LOCATIONS, LOCATION_BY_ID, LOCATION_NOTES, BAITS, LURES, GEAR, WEATHERS, seasonForDay } from './data-world.js';
import { NPCS, RIVALS, RECIPES, ACHIEVEMENTS, BUFFS, CUP_PRIZES } from './data-story.js';
import { currentQuest, questProgress, cupStandings, finalGrade, salePrice, timeBand } from './sim.js';
import { fmtCoins, fmtKg, fmtClock, titleCase } from './rng.js';
import { fishThumbnail } from './fishart.js';
import { CAMPAIGN_DAYS } from './save.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pips = (on, total = 5) =>
  `<span class="pips">${Array.from({ length: total }, (_, i) => `<span class="pip${i < on ? ' on' : ''}"></span>`).join('')}</span>`;

export class UI {
  constructor(app) {
    this.app = app;
    this.openPanel = null;
    this.tab = {};
    $('panelclose').addEventListener('click', () => this.close());
    $('panelwrap').addEventListener('click', (e) => { if (e.target === $('panelwrap')) this.close(); });
  }

  get state() { return this.app.state; }

  toast(msg, small = false, ms = 3400) {
    const el = document.createElement('div');
    el.className = 'toast' + (small ? ' small' : '');
    el.innerHTML = msg;
    $('toast').appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .4s'; }, ms - 400);
    setTimeout(() => el.remove(), ms);
    while ($('toast').children.length > 4) $('toast').firstChild.remove();
  }

  prompt(html) {
    const el = $('prompt');
    if (!html) { el.classList.add('hidden'); return; }
    el.innerHTML = html;
    el.classList.remove('hidden');
  }

  refreshHud() {
    const s = this.state;
    const loc = LOCATION_BY_ID[s.locationId];
    const weather = WEATHERS[s.weather];
    const season = seasonForDay(s.day);
    $('hud-day').innerHTML = `<b>Day ${s.day}</b> <span class="sub">of ${CAMPAIGN_DAYS}</span><br>` +
      `<span class="sub">${fmtClock(s.clockMin)} · ${season.name} · ${titleCase(timeBand(s.clockMin))}</span>`;
    $('hud-loc').innerHTML = `<b>${esc(loc.name)}</b><br><span class="sub">${weather.icon} ${weather.name} · ${esc(loc.tag)}</span>`;
    const ev = this.app.todayEvent();
    $('hud-event-name').textContent = ev.name;
    const creelKg = s.creel.reduce((a, f) => a + f.kg, 0);
    $('hud-coins').innerHTML = `<b>${fmtCoins(s.coins)}</b> coins<br>` +
      `<span class="sub">creel ${s.creel.length} fish · ${creelKg.toFixed(1)} kg · karma ${s.karma}</span>`;
    const bait = BAITS.find((b) => b.id === s.baitId);
    $('bait-name').textContent = bait.name;
    $('bait-count').textContent = '×' + (s.baits[s.baitId] || 0);
    const lure = LURES.find((l) => l.id === s.lureId);
    const buffs = Object.keys(s.buffs).filter((b) => this.app.buffOn(b))
      .map((b) => `${BUFFS[b].icon} ${BUFFS[b].name}`).join(' · ');
    $('bait-hint').textContent = `lure: ${lure.name} · keys 1–8 / B${buffs ? ' · ' + buffs : ''}`;
    $('btn-mute').textContent = s.muted ? '✕' : '♪';
    // Cup button glows while a heat is live.
    document.querySelectorAll('[data-panel="tourney"]').forEach((b) => b.classList.toggle('hot', !!s.cup));
  }

  open(name) {
    this.openPanel = name;
    $('panelwrap').classList.add('open');
    this.render();
  }
  close() {
    this.openPanel = null;
    $('panelwrap').classList.remove('open');
    this.app.onPanelClosed();
  }
  get isOpen() { return !!this.openPanel; }

  render() {
    if (!this.openPanel) return;
    const body = $('panelbody');
    body.innerHTML = '';
    const renderers = {
      travel: () => this.renderTravel(body),
      shop: () => this.renderShop(body),
      journal: () => this.renderJournal(body),
      quests: () => this.renderQuests(body),
      tourney: () => this.renderCup(body),
      tank: () => this.renderTank(body),
      craft: () => this.renderCraft(body),
      stats: () => this.renderLedger(body),
      help: () => this.renderHelp(body),
      pause: () => this.renderPause(body),
      dayend: () => this.renderDayEnd(body),
      final: () => this.renderFinal(body),
    };
    (renderers[this.openPanel] || renderers.help)();
    this.refreshHud();
  }

  head(title, sub) {
    $('paneltitle').textContent = title;
    $('panelsub').textContent = sub || '';
  }

  tabs(body, panel, options) {
    const cur = this.tab[panel] || options[0].id;
    this.tab[panel] = cur;
    const wrap = document.createElement('div');
    wrap.className = 'tabs';
    for (const opt of options) {
      const b = document.createElement('button');
      b.className = 'tab' + (opt.id === cur ? ' on' : '');
      b.textContent = opt.label;
      b.addEventListener('click', () => { this.tab[panel] = opt.id; this.render(); });
      wrap.appendChild(b);
    }
    body.appendChild(wrap);
    return cur;
  }

  card(html) {
    const el = document.createElement('div');
    el.className = 'card';
    el.innerHTML = html;
    return el;
  }

  // ---------- travel ----------
  renderTravel(body) {
    const s = this.state;
    this.head('Travel the Six Waters', `Boat: ${GEAR.boat.tiers[s.gear.boat].name} · ${fmtCoins(s.coins)} coins`);
    const weather = WEATHERS[s.weather];
    body.insertAdjacentHTML('beforeend',
      `<p style="margin-bottom:12px;color:var(--ink-dim);font-size:14px">` +
      `Now: <b style="color:var(--ink)">${weather.icon} ${weather.name}</b> — ${esc(weather.note)} ` +
      `Season: <b style="color:var(--ink)">${seasonForDay(s.day).name}</b>. ` +
      `Sailing takes 30 minutes; the local quest-giver will greet you.</p>`);
    const grid = document.createElement('div');
    grid.className = 'grid';
    for (const loc of LOCATIONS) {
      const here = s.locationId === loc.id;
      const boatOk = s.gear.boat >= loc.boatTier;
      const licensed = !!s.licenses[loc.id];
      const card = this.card(`
        <h3 style="color:${loc.accent}">${esc(loc.name)}</h3>
        <p><i>${esc(loc.tag)}</i></p>
        <p style="margin-top:5px">${esc(loc.desc)}</p>
        <p style="margin-top:5px">Fauna: ${esc(loc.fauna)}</p>
        <p style="margin-top:5px"><b style="color:var(--teal)">Best:</b> ${esc(LOCATION_NOTES[loc.id].bestTimes)}</p>
        <p><b style="color:var(--rose)">Hazard:</b> ${esc(LOCATION_NOTES[loc.id].hazard)}</p>
        <p><b style="color:var(--gold)">Landmark:</b> ${esc(LOCATION_NOTES[loc.id].landmark)}</p>
        <p style="margin-top:5px"><i>${esc(LOCATION_NOTES[loc.id].tip)}</i></p>
        <div class="foot"></div>`);
      const foot = card.querySelector('.foot');
      if (here) foot.innerHTML = '<span class="owned">You are here</span>';
      else if (!boatOk) foot.innerHTML = `<span class="owned" style="color:var(--rose)">Needs ${GEAR.boat.tiers[loc.boatTier].name}</span>`;
      else if (!licensed) {
        const b = document.createElement('button');
        b.className = 'buy';
        b.textContent = `License · ${fmtCoins(loc.license)}`;
        b.disabled = s.coins < loc.license;
        b.addEventListener('click', () => { this.app.buyLicense(loc.id); this.render(); });
        foot.appendChild(b);
      } else {
        const b = document.createElement('button');
        b.className = 'buy';
        b.textContent = 'Sail there (30 min)';
        b.addEventListener('click', () => { this.app.travel(loc.id); this.close(); });
        foot.appendChild(b);
      }
      grid.appendChild(card);
    }
    body.appendChild(grid);
    const note = document.createElement('p');
    note.style.cssText = 'margin-top:12px;color:var(--ink-dim);font-size:13.5px';
    note.textContent = 'Weather and season change what bites where. Legendary omens are printed in the Atlas.';
    body.appendChild(note);
  }

  // ---------- shop ----------
  renderShop(body) {
    const s = this.state;
    this.head('Outfitter & Market', `${fmtCoins(s.coins)} coins · creel ${s.creel.length} fish`);
    const tab = this.tabs(body, 'shop', [
      { id: 'sell', label: 'Sell Fish' }, { id: 'gear', label: 'Gear' },
      { id: 'bait', label: 'Bait' }, { id: 'lures', label: 'Lures' },
    ]);
    if (tab === 'sell') this.shopSell(body);
    else if (tab === 'gear') this.shopGear(body);
    else if (tab === 'bait') this.shopBait(body);
    else this.shopLures(body);
  }

  shopSell(body) {
    const s = this.state;
    if (!s.creel.length) {
      body.insertAdjacentHTML('beforeend',
        '<p style="color:var(--ink-dim)">Your creel is empty. The water provides; go ask it.</p>');
      return;
    }
    const total = s.creel.reduce((a, f) => a + salePrice(s, f), 0);
    const head = document.createElement('div');
    head.style.cssText = 'display:flex;align-items:center;gap:12px;margin-bottom:12px';
    head.innerHTML = `<span style="font-size:16px">Creel value: <b style="color:var(--gold)">${fmtCoins(total)} coins</b></span>`;
    const sellAll = document.createElement('button');
    sellAll.className = 'buy';
    sellAll.textContent = 'Sell everything';
    sellAll.addEventListener('click', () => { this.app.sellAll(); this.render(); });
    head.appendChild(sellAll);
    body.appendChild(head);
    const table = document.createElement('table');
    table.className = 'board';
    table.innerHTML = '<tr><th>Fish</th><th>Rarity</th><th>Weight</th><th>Price</th><th></th></tr>';
    s.creel.forEach((fish, i) => {
      const sp = SPECIES_BY_ID[fish.speciesId];
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${esc(sp.name)}${fish.variant !== 'normal' ? ` <b style="color:var(--gold)">✦ ${fish.variant}</b>` : ''}</td>
        <td class="rarity-${sp.rarity}">${RARITY_LABEL[sp.rarity]}</td>
        <td>${fmtKg(fish.kg)} · ${fish.cm} cm</td>
        <td class="price">${fmtCoins(salePrice(s, fish))}</td><td></td>`;
      const b = document.createElement('button');
      b.className = 'ghost';
      b.textContent = 'Sell';
      b.addEventListener('click', () => { this.app.sellOne(i); this.render(); });
      tr.lastChild.appendChild(b);
      table.appendChild(tr);
    });
    body.appendChild(table);
  }

  shopGear(body) {
    const s = this.state;
    const grid = document.createElement('div');
    grid.className = 'grid';
    for (const track of ['rod', 'reel', 'line', 'boat']) {
      const tier = s.gear[track];
      const cur = GEAR[track].tiers[tier];
      const next = GEAR[track].tiers[tier + 1];
      const statLine = (t) => {
        if (track === 'rod') return `power ×${t.power} · sweet-spot ${Math.round(t.sweet * 100)}%`;
        if (track === 'reel') return `retrieve ×${t.speed} · burst ×${t.burst}`;
        if (track === 'line') return `strength ×${t.strength} · forgiveness ×${t.forgive}`;
        return t.reach;
      };
      const card = this.card(`
        <h3>${GEAR[track].name} ${pips(tier + 1)}</h3>
        <p><b style="color:var(--ink)">${esc(cur.name)}</b></p>
        <p>${esc(GEAR[track].stat)}</p>
        <p style="margin-top:4px;color:var(--teal)">${esc(statLine(cur))}</p>
        ${next ? `<p style="color:var(--ink-dim)">→ ${esc(statLine(next))}</p>` : ''}
        ${next ? `<p style="margin-top:6px">Next: <b style="color:var(--teal)">${esc(next.name)}</b></p>` : '<p style="margin-top:6px" class="owned">Master tier reached</p>'}
        <div class="foot"></div>`);
      if (next) {
        const b = document.createElement('button');
        b.className = 'buy';
        b.textContent = `Upgrade · ${fmtCoins(next.price)}`;
        b.disabled = s.coins < next.price;
        b.addEventListener('click', () => { this.app.buyGear(track); this.render(); });
        card.querySelector('.foot').appendChild(b);
      }
      grid.appendChild(card);
    }
    body.appendChild(grid);
  }

  shopBait(body) {
    const s = this.state;
    const grid = document.createElement('div');
    grid.className = 'grid';
    for (const bait of BAITS) {
      const owned = s.baits[bait.id] || 0;
      const card = this.card(`
        <h3>${esc(bait.name)} <span class="price">×${owned}</span></h3>
        <p>${esc(bait.desc)}</p>
        <div class="foot"><span class="price">${bait.price} coins each</span></div>`);
      const foot = card.querySelector('.foot');
      for (const n of [1, 5, 20]) {
        const b = document.createElement('button');
        b.className = n === 5 ? 'buy' : 'ghost';
        b.textContent = `+${n}`;
        b.disabled = s.coins < bait.price * n;
        b.addEventListener('click', () => { this.app.buyBait(bait.id, n); this.render(); });
        foot.appendChild(b);
      }
      grid.appendChild(card);
    }
    body.appendChild(grid);
  }

  shopLures(body) {
    const s = this.state;
    const grid = document.createElement('div');
    grid.className = 'grid';
    for (const lure of LURES) {
      const owned = !!s.luresOwned[lure.id];
      const equipped = s.lureId === lure.id;
      const card = this.card(`
        <h3>${esc(lure.name)}</h3>
        <p>${esc(lure.desc)}</p>
        <p style="margin-top:5px">Rare odds ×${lure.rarityBoost} · calmer fights ×${lure.fightCalm}</p>
        <div class="foot"></div>`);
      const foot = card.querySelector('.foot');
      if (equipped) foot.innerHTML = '<span class="owned">Equipped</span>';
      else if (owned) {
        const b = document.createElement('button');
        b.className = 'ghost';
        b.textContent = 'Equip';
        b.addEventListener('click', () => { this.app.equipLure(lure.id); this.render(); });
        foot.appendChild(b);
      } else {
        const b = document.createElement('button');
        b.className = 'buy';
        b.textContent = `Buy · ${fmtCoins(lure.price)}`;
        b.disabled = s.coins < lure.price;
        b.addEventListener('click', () => { this.app.buyLure(lure.id); this.render(); });
        foot.appendChild(b);
      }
      grid.appendChild(card);
    }
    body.appendChild(grid);
  }
  // ---------- Atlas journal ----------
  renderJournal(body) {
    const s = this.state;
    const discovered = Object.keys(s.journal).length;
    this.head('The Tidebound Atlas', `${discovered} of ${SPECIES.length} species discovered`);
    const tab = this.tabs(body, 'journal', [
      { id: 'atlas', label: 'Species Atlas' }, { id: 'ach', label: 'Achievements' },
      { id: 'almanac', label: 'Almanac' },
    ]);
    if (tab === 'ach') return this.renderAchievements(body);
    if (tab === 'almanac') return this.renderAlmanac(body);
    const bar = document.createElement('div');
    bar.className = 'bar';
    bar.style.marginBottom = '12px';
    bar.innerHTML = `<div style="width:${(discovered / SPECIES.length) * 100}%"></div>`;
    body.appendChild(bar);
    const filter = this.tabs(body, 'atlasfilter', [
      { id: 'all', label: 'All waters' },
      ...LOCATIONS.map((l) => ({ id: l.id, label: l.name })),
      { id: 'legend', label: 'Legendary & Boss' },
    ]);
    const grid = document.createElement('div');
    grid.className = 'atlas';
    const list = SPECIES.filter((sp) => {
      if (filter === 'all') return true;
      if (filter === 'legend') return ['legendary', 'mythic', 'boss'].includes(sp.rarity);
      return sp.homes.includes(filter);
    });
    for (const sp of list) {
      const rec = s.journal[sp.id];
      const card = document.createElement('div');
      card.className = 'fishcard' + (rec ? '' : ' locked') + (rec?.shiny || rec?.prismatic ? ' shiny' : '');
      const thumb = fishThumbnail(sp, rec?.prismatic ? 'prismatic' : rec?.shiny ? 'shiny' : 'normal');
      if (!rec) {
        // silhouette for undiscovered species
        const ctx = thumb.getContext('2d');
        ctx.globalCompositeOperation = 'source-in';
        ctx.fillStyle = 'rgba(16,42,56,0.92)';
        ctx.fillRect(0, 0, thumb.width, thumb.height);
      }
      card.appendChild(thumb);
      const meta = rec
        ? `×${rec.count} · best ${fmtKg(rec.bestKg)}${rec.prismatic ? ' · ✦ prismatic' : rec.shiny ? ' · ✦ shiny' : ''}`
        : sp.homes.map((h) => LOCATION_BY_ID[h].name).join(' · ');
      card.insertAdjacentHTML('beforeend', `
        <div class="nm ${rec ? 'rarity-' + sp.rarity : ''}">${rec ? esc(sp.name) : '???'}</div>
        <div class="meta">${RARITY_LABEL[sp.rarity]} · ${esc(meta)}</div>`);
      card.addEventListener('click', () => this.speciesDetail(sp));
      grid.appendChild(card);
    }
    body.appendChild(grid);
    const detail = document.createElement('div');
    detail.id = 'species-detail';
    detail.style.cssText = 'margin-top:14px';
    body.appendChild(detail);
    if (this._detailSpecies) this.speciesDetail(this._detailSpecies, true);
  }

  speciesDetail(sp, keep = false) {
    const s = this.state;
    this._detailSpecies = sp;
    const el = document.getElementById('species-detail');
    if (!el) return;
    const rec = s.journal[sp.id];
    const homes = sp.homes.map((h) => LOCATION_BY_ID[h].name).join(', ');
    el.innerHTML = `
      <div class="card">
        <h3 class="rarity-${sp.rarity}">${rec ? esc(sp.name) : 'Undiscovered species'} · ${RARITY_LABEL[sp.rarity]}</h3>
        <p>${rec ? esc(sp.note) : 'The Atlas page is blank. Rumours only.'}</p>
        <p style="margin-top:6px">Waters: ${esc(homes)} · Depth: ${sp.depth} · Active: ${sp.times.join(', ')}
          · Loves: ${sp.weather.join(', ')} weather · Seasons: ${sp.seasons.join(', ')}</p>
        <p>Size: ${sp.kgMin}–${sp.kgMax} kg · Fight: ${sp.pattern}${rec ? ` · Caught ×${rec.count}, best ${fmtKg(rec.bestKg)}, first on day ${rec.firstDay}` : ''}</p>
        ${SPECIES_TIPS[sp.id] ? `<p style="margin-top:6px"><b style="color:var(--teal)">Angler's tip:</b> ${esc(SPECIES_TIPS[sp.id])}</p>` : ''}
        ${sp.omen ? `<p style="margin-top:6px;color:var(--gold)"><b>Omen:</b> ${esc(sp.omen)}</p>` : ''}
        ${sp.boss ? `<p style="margin-top:6px;color:var(--rose)"><b>Boss phases:</b> ${sp.boss.map(esc).join(' → ')}. Challenge it from the Cup panel at its water, dusk or night.</p>` : ''}
      </div>`;
    if (!keep) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  renderAlmanac(body) {
    const s = this.state;
    const section = (title) => {
      const h = document.createElement('h3');
      h.style.cssText = 'margin:18px 0 10px;font-size:18px;color:var(--gold)';
      h.textContent = title;
      body.appendChild(h);
    };
    const gridOf = (cards) => {
      const grid = document.createElement('div');
      grid.className = 'grid';
      for (const html of cards) grid.appendChild(this.card(html));
      body.appendChild(grid);
    };
    section('The Six Waters');
    gridOf(LOCATIONS.map((loc) => {
      const lore = LOCATION_LORE[loc.id];
      const here = s.locationId === loc.id ? ' · <span class="owned">you are here</span>' : '';
      return `<h3 style="color:${loc.accent}">${esc(lore.title)}${here}</h3>` +
        lore.paragraphs.map((p) => `<p style="margin-top:6px">${esc(p)}</p>`).join('') +
        `<p style="margin-top:8px"><b style="color:var(--teal)">Best for:</b> ${esc(lore.bestFor)}</p>`;
    }));
    section('Seasons of the Campaign');
    gridOf(SEASON_GUIDE.map((g) => `
      <h3>${esc(g.title)}${seasonForDay(s.day).id === g.id ? ' · <span class="owned">now</span>' : ''}</h3>
      <p style="margin-top:5px">${esc(g.text)}</p>
      <p style="margin-top:7px"><b style="color:var(--teal)">Tip:</b> ${esc(g.tip)}</p>`));
    section('Weather Lore');
    gridOf(WEATHER_GUIDE.map((g) => `
      <h3>${WEATHERS[g.id].icon} ${esc(g.title)}${s.weather === g.id ? ' · <span class="owned">now</span>' : ''}</h3>
      <p style="margin-top:5px">${esc(g.text)}</p>
      <p style="margin-top:7px"><b style="color:var(--teal)">Tip:</b> ${esc(g.tip)}</p>`));
    section('Reading the Fight');
    gridOf(FIGHT_NOTES.map((f) => `
      <h3>${esc(f.title)}</h3><p style="margin-top:5px">${esc(f.text)}</p>`));
    section('Glossary');
    const gloss = document.createElement('table');
    gloss.className = 'board';
    gloss.innerHTML = GLOSSARY.map((g) =>
      `<tr><td style="white-space:nowrap"><b style="color:var(--gold)">${esc(g.term)}</b></td><td>${esc(g.def)}</td></tr>`).join('');
    body.appendChild(gloss);
    section('Angler\'s Tips');
    const tips = document.createElement('div');
    tips.className = 'card';
    tips.innerHTML = '<ol style="margin-left:20px;line-height:1.65;font-size:13.5px;color:var(--ink-dim)">' +
      ANGLER_TIPS.map((t) => `<li>${esc(t)}</li>`).join('') + '</ol>';
    body.appendChild(tips);
    section('Credits');
    gridOf(CREDITS.map((c) => `
      <h3>${esc(c.role)}</h3><p style="margin-top:5px">${esc(c.name)}</p>`));
    body.insertAdjacentHTML('beforeend',
      '<p class="ticker" style="margin-top:14px;text-align:center">' +
      'Tidebound Atlas — Six Waters. Built for make.fun. Tight lines.</p>');
  }

  renderAchievements(body) {
    const s = this.state;
    const grid = document.createElement('div');
    grid.className = 'grid';
    for (const ach of ACHIEVEMENTS) {
      const day = s.achievements[ach.id];
      grid.appendChild(this.card(`
        <h3 style="color:${day ? 'var(--gold)' : 'var(--ink-dim)'}">${day ? '★' : '☆'} ${esc(ach.name)}</h3>
        <p>${esc(ach.desc)}</p>
        ${day ? `<p class="owned" style="margin-top:5px">Unlocked day ${day}</p>` : ''}`));
    }
    body.appendChild(grid);
  }

  // ---------- quests ----------
  renderQuests(body) {
    const s = this.state;
    this.head('People of the Six Waters', 'Quest chains pay coins and open the story of each water');
    const grid = document.createElement('div');
    grid.className = 'grid';
    for (const npc of NPCS) {
      const q = currentQuest(s, npc);
      const doneCount = npc.quests.filter((x) => questProgress(s, x).claimed).length;
      const card = this.card(`
        <h3 style="color:${npc.color}">${esc(npc.name)}</h3>
        <p><i>${esc(npc.intro)}</i></p>
        <p style="margin-top:5px">${LOCATION_BY_ID[npc.home].name} · chain ${doneCount}/${npc.quests.length} ${pips(doneCount, npc.quests.length)}</p>
        <div class="quest-slot"></div>`);
      const slot = card.querySelector('.quest-slot');
      if (!q) {
        slot.innerHTML = '<p class="owned" style="margin-top:8px">Chain complete. You are family now.</p>';
      } else {
        const rec = questProgress(s, q);
        const target = q.n || 1;
        const pct = Math.min(100, (rec.progress / target) * 100);
        slot.innerHTML = `
          <p style="margin-top:9px"><b style="color:var(--ink)">${esc(q.title)}</b> · reward <span class="price">${fmtCoins(q.reward)}</span></p>
          <p>“${esc(q.text)}”</p>
          <div class="bar" style="margin-top:8px"><div style="width:${pct}%"></div></div>
          <p style="margin-top:4px">${Math.min(rec.progress, target)} / ${target}${rec.done ? ' · <b style="color:var(--good)">complete!</b>' : ''}</p>
          <div class="foot"></div>`;
        if (rec.done) {
          const b = document.createElement('button');
          b.className = 'buy';
          b.textContent = `Claim ${fmtCoins(q.reward)} coins`;
          b.addEventListener('click', () => { this.app.claimQuest(npc.id, q.id); this.render(); });
          slot.querySelector('.foot').appendChild(b);
        }
      }
      grid.appendChild(card);
    }
    body.appendChild(grid);
  }

  // ---------- Atlas Cup + boss challenges ----------
  renderCup(body) {
    const s = this.state;
    this.head('The Atlas Cup', '90-minute heats against six rivals · score = kg + best×0.6 + fish×0.4 + rarity bonus');
    if (s.cup) {
      const rows = cupStandings(s);
      const table = document.createElement('table');
      table.className = 'board';
      table.innerHTML = '<tr><th>#</th><th>Angler</th><th>Fish</th><th>Total kg</th><th>Best</th><th>Score</th></tr>';
      rows.forEach((r, i) => {
        table.insertAdjacentHTML('beforeend',
          `<tr class="${r.me ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.name)}${r.me ? ' (you)' : ''}</td>
           <td>${r.fish}</td><td>${r.kg.toFixed(1)}</td><td>${r.best.toFixed(1)} kg</td><td><b>${r.score.toFixed(1)}</b></td></tr>`);
      });
      body.appendChild(table);
      const left = Math.max(0, s.cup.endsAtAbs - ((s.day - 1) * 1440 + s.clockMin));
      body.insertAdjacentHTML('beforeend',
        `<p style="margin-top:10px;color:var(--gold);font-weight:700">${Math.ceil(left)} minutes left in the heat. Fish anywhere — every catch counts.</p>`);
      if (s.cup.log.length) {
        body.insertAdjacentHTML('beforeend',
          `<p style="margin-top:6px;color:var(--ink-dim);font-size:13.5px">${s.cup.log.slice(-4).map(esc).join('<br>')}</p>`);
      }
    } else {
      const grid = document.createElement('div');
      grid.className = 'grid';
      for (const r of RIVALS) {
        grid.appendChild(this.card(`
          <h3 style="color:${r.color}">${esc(r.name)}</h3>
          <p>Style: <b style="color:var(--ink)">${r.style}</b></p>
          <p><i>“${esc(r.quote)}”</i></p>`));
      }
      body.appendChild(grid);
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:12px;align-items:center;margin-top:14px';
      const fee = 150;
      row.innerHTML = `<span>Entry fee <b class="price">${fee} coins</b> · winner takes <b class="price">900</b>, podium pays too. Cup wins so far: <b>${s.cupWins}</b></span>`;
      const b = document.createElement('button');
      b.className = 'buy';
      b.textContent = 'Enter the heat';
      b.disabled = s.coins < fee;
      b.addEventListener('click', () => { this.app.enterCup(); this.render(); });
      row.appendChild(b);
      body.appendChild(row);
      const prizeTable = document.createElement('table');
      prizeTable.className = 'board';
      prizeTable.style.marginTop = '14px';
      prizeTable.innerHTML = '<tr><th>Place</th><th>Title</th><th>Prize</th></tr>' +
        CUP_PRIZES.map((p) => `<tr><td>${p.place}</td><td>${esc(p.label)}</td><td class="price">${fmtCoins(p.coins)} coins</td></tr>`).join('') +
        '<tr><td>5–7</td><td>Also fished</td><td class="price">60 coins</td></tr>';
      body.appendChild(prizeTable);
      body.insertAdjacentHTML('beforeend',
        '<p class="ticker" style="margin-top:10px">Heats run 90 minutes of game time. Fish anywhere; ' +
        'rarity adds bonus score. The horn sounds at entry — rivals start catching immediately.</p>');
    }
    // Boss challenges
    const bossHead = document.createElement('h3');
    bossHead.style.cssText = 'margin:20px 0 10px;font-size:18px';
    bossHead.textContent = 'Boss Challenges';
    body.appendChild(bossHead);
    const grid = document.createElement('div');
    grid.className = 'grid';
    for (const sp of SPECIES.filter((x) => x.rarity === 'boss')) {
      const home = sp.homes[0];
      const here = s.locationId === home;
      const band = timeBand(s.clockMin);
      const timeOk = sp.times.includes(band);
      const beaten = !!s.journal[sp.id];
      const card = this.card(`
        <h3 class="rarity-boss">${esc(sp.name)} ${beaten ? '★' : ''}</h3>
        <p>${esc(sp.note)}</p>
        <p style="margin-top:5px">${LOCATION_BY_ID[home].name} · ${sp.times.join(' / ')} · phases: ${sp.boss.map(esc).join(' → ')}</p>
        <div class="foot"></div>`);
      const foot = card.querySelector('.foot');
      if (!here) foot.innerHTML = `<span style="color:var(--ink-dim);font-size:13px">Travel to ${LOCATION_BY_ID[home].name} to challenge</span>`;
      else if (!timeOk) foot.innerHTML = '<span style="color:var(--ink-dim);font-size:13px">It only answers at dusk or night</span>';
      else {
        const b = document.createElement('button');
        b.className = 'buy';
        b.textContent = 'Challenge the boss';
        b.addEventListener('click', () => { this.app.challengeBoss(sp.id); this.close(); });
        foot.appendChild(b);
      }
      grid.appendChild(card);
    }
    body.appendChild(grid);
  }

  // ---------- aquarium ----------
  renderTank(body) {
    const s = this.state;
    this.head('Living Aquarium', `${s.aquarium.length} of 12 display slots · fish here are safe from the market`);
    if (!s.aquarium.length) {
      body.insertAdjacentHTML('beforeend',
        '<p style="color:var(--ink-dim)">Empty glass and good intentions. Send a catch here from the catch card, or move one from your creel below.</p>');
    } else {
      const grid = document.createElement('div');
      grid.className = 'atlas';
      s.aquarium.forEach((fish, i) => {
        const sp = SPECIES_BY_ID[fish.speciesId];
        const card = document.createElement('div');
        card.className = 'fishcard' + (fish.variant !== 'normal' ? ' shiny' : '');
        card.appendChild(fishThumbnail(sp, fish.variant));
        card.insertAdjacentHTML('beforeend', `
          <div class="nm rarity-${sp.rarity}">${esc(sp.name)}${fish.variant !== 'normal' ? ' ✦' : ''}</div>
          <div class="meta">${fmtKg(fish.kg)} · ${fish.cm} cm</div>`);
        const b = document.createElement('button');
        b.className = 'ghost';
        b.style.marginTop = '7px';
        b.textContent = 'Back to creel';
        b.addEventListener('click', () => { this.app.tankToCreel(i); this.render(); });
        card.appendChild(b);
        grid.appendChild(card);
      });
      body.appendChild(grid);
    }
    if (s.creel.length && s.aquarium.length < 12) {
      const h = document.createElement('h3');
      h.style.cssText = 'margin:18px 0 10px';
      h.textContent = 'From your creel';
      body.appendChild(h);
      const table = document.createElement('table');
      table.className = 'board';
      s.creel.forEach((fish, i) => {
        const sp = SPECIES_BY_ID[fish.speciesId];
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${esc(sp.name)}${fish.variant !== 'normal' ? ' ✦ ' + fish.variant : ''}</td>
          <td class="rarity-${sp.rarity}">${RARITY_LABEL[sp.rarity]}</td><td>${fmtKg(fish.kg)}</td><td></td>`;
        const b = document.createElement('button');
        b.className = 'ghost';
        b.textContent = 'Display';
        b.addEventListener('click', () => { this.app.creelToTank(i); this.render(); });
        tr.lastChild.appendChild(b);
        table.appendChild(tr);
      });
      body.appendChild(table);
    }
  }

  // ---------- crafting ----------
  renderCraft(body) {
    const s = this.state;
    this.head('Camp Crafting', `Creel fish: ${s.creel.length} · coins: ${fmtCoins(s.coins)} · dishes buff the next hours`);
    const grid = document.createElement('div');
    grid.className = 'grid';
    for (const r of RECIPES) {
      const can = s.creel.length >= r.fishCost && s.coins >= r.coinCost;
      const active = r.kind === 'dish' && this.app.buffOn(r.buff);
      const card = this.card(`
        <h3>${esc(r.name)} ${active ? '<span class="owned">· active</span>' : ''}</h3>
        <p>${esc(r.desc)}</p>
        <p style="margin-top:5px">Costs ${r.fishCost} creel fish${r.coinCost ? ` + ${r.coinCost} coins` : ''}</p>
        <div class="foot"></div>`);
      const b = document.createElement('button');
      b.className = 'buy';
      b.textContent = r.kind === 'dish' ? 'Cook & eat' : 'Craft';
      b.disabled = !can;
      b.addEventListener('click', () => { this.app.craft(r.id); this.render(); });
      card.querySelector('.foot').appendChild(b);
      grid.appendChild(card);
    }
    body.appendChild(grid);
    body.insertAdjacentHTML('beforeend',
      '<p style="margin-top:12px;color:var(--ink-dim);font-size:13.5px">Crafting uses your smallest creel fish first. Buffs stack with daily events and lures.</p>');
  }

  // ---------- ledger / stats ----------
  renderLedger(body) {
    const s = this.state;
    const st = s.stats;
    this.head('Day Ledger & Season Stats', `Day ${s.day} of ${CAMPAIGN_DAYS} · ${seasonForDay(s.day).name}`);
    const discovered = Object.keys(s.journal).length;
    const stats = [
      ['Coins', fmtCoins(s.coins)], ['Species found', `${discovered}/${SPECIES.length}`],
      ['Fish landed', st.caught], ['Best fish', st.bestKg ? fmtKg(st.bestKg) : '—'],
      ['Perfect hooks', st.perfectHooks], ['Escaped / snapped', `${st.escaped} / ${st.snapped}`],
      ['Shiny / prismatic', `${st.shiny} / ${st.prismatic}`], ['Quests done', st.questsDone],
      ['Cup wins', s.cupWins], ['Karma (releases)', s.karma],
      ['Total weight', `${st.totalKg.toFixed(1)} kg`], ['Coins earned', fmtCoins(st.soldCoins)],
    ];
    const grid = document.createElement('div');
    grid.className = 'statgrid';
    for (const [k, v] of stats) {
      grid.insertAdjacentHTML('beforeend', `<div class="stat"><div class="v">${v}</div><div class="k">${k}</div></div>`);
    }
    body.appendChild(grid);
    if (s.dayLedger.length) {
      const h = document.createElement('h3');
      h.style.cssText = 'margin:18px 0 8px';
      h.textContent = 'Past days';
      body.appendChild(h);
      // Coins-earned bar chart across the season so far.
      const chart = document.createElement('canvas');
      chart.width = 980; chart.height = 150;
      chart.style.cssText = 'width:100%;height:150px;background:rgba(255,255,255,.04);border:1px solid rgba(140,220,205,.2);border-radius:12px;margin-bottom:12px';
      const cx = chart.getContext('2d');
      const maxCoins = Math.max(200, ...s.dayLedger.map((d) => d.soldCoins));
      const slot = chart.width / CAMPAIGN_DAYS;
      cx.font = '12px "Segoe UI", system-ui, sans-serif';
      cx.textAlign = 'center';
      for (let day = 1; day <= CAMPAIGN_DAYS; day++) {
        const entry = s.dayLedger.find((d) => d.day === day);
        const x = (day - 0.5) * slot;
        if (entry) {
          const bh = Math.max(4, (entry.soldCoins / maxCoins) * 104);
          const grad = cx.createLinearGradient(0, 122 - bh, 0, 122);
          grad.addColorStop(0, '#ffcf6e');
          grad.addColorStop(1, '#4fe0c0');
          cx.fillStyle = grad;
          cx.beginPath();
          cx.roundRect(x - slot * 0.32, 122 - bh, slot * 0.64, bh, 5);
          cx.fill();
          cx.fillStyle = '#eaf6f4';
          cx.fillText(fmtCoins(entry.soldCoins), x, 112 - bh);
          cx.fillStyle = '#7df0a8';
          for (let f = 0; f < Math.min(8, entry.caught); f++) {
            cx.beginPath(); cx.arc(x - 14 + f * 4.4, 134, 1.7, 0, Math.PI * 2); cx.fill();
          }
        }
        cx.fillStyle = day === s.day ? '#ffcf6e' : 'rgba(185,214,210,0.75)';
        cx.fillText('D' + day, x, 147);
      }
      body.appendChild(chart);
      body.insertAdjacentHTML('beforeend',
        '<p style="color:var(--ink-dim);font-size:12.5px;margin:-6px 0 10px">Bars: coins earned per day · dots: fish caught (max 8 shown)</p>');
      const table = document.createElement('table');
      table.className = 'board';
      table.innerHTML = '<tr><th>Day</th><th>Event</th><th>Caught</th><th>Best</th><th>Earned</th><th>Quests</th></tr>';
      for (const d of s.dayLedger) {
        table.insertAdjacentHTML('beforeend',
          `<tr><td>${d.day}</td><td>${esc(d.event)}</td><td>${d.caught}</td>
           <td>${d.bestName ? `${esc(d.bestName)} ${d.bestKg.toFixed(1)} kg` : '—'}</td>
           <td class="price">${fmtCoins(d.soldCoins)}</td><td>${d.questsDone}</td></tr>`);
      }
      body.appendChild(table);
    }
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:10px;margin-top:18px;flex-wrap:wrap';
    const sleep = document.createElement('button');
    sleep.className = 'buy';
    sleep.style.margin = '0';
    sleep.textContent = s.day >= CAMPAIGN_DAYS ? 'End the season' : 'Sleep — end the day';
    sleep.addEventListener('click', () => this.app.endDay());
    const save = document.createElement('button');
    save.className = 'ghost';
    save.textContent = 'Save now';
    save.addEventListener('click', () => { this.app.saveNow(); this.toast('Season saved.', true); });
    const reset = document.createElement('button');
    reset.className = 'ghost';
    reset.style.color = 'var(--rose)';
    reset.textContent = 'Reset season';
    reset.addEventListener('click', () => {
      if (reset.dataset.armed) { this.app.resetSeason(); this.close(); }
      else { reset.dataset.armed = '1'; reset.textContent = 'Really reset? Click again'; }
    });
    row.append(sleep, save, reset);
    body.appendChild(row);
    // Portable season code: export / import between browsers.
    const h = document.createElement('h3');
    h.style.cssText = 'margin:20px 0 8px';
    h.textContent = 'Season code';
    body.appendChild(h);
    const area = document.createElement('textarea');
    area.className = 'savecode';
    area.placeholder = 'Export fills this box with your season code. Paste a code here and Import to restore it.';
    area.spellcheck = false;
    body.appendChild(area);
    const row2 = document.createElement('div');
    row2.style.cssText = 'display:flex;gap:10px;margin-top:10px;flex-wrap:wrap';
    const exp = document.createElement('button');
    exp.className = 'ghost';
    exp.textContent = 'Export season code';
    exp.addEventListener('click', () => {
      area.value = this.app.exportSeason();
      area.select();
      this.toast('Season code ready — copy it somewhere safe.', true);
    });
    const imp = document.createElement('button');
    imp.className = 'ghost';
    imp.textContent = 'Import season code';
    imp.addEventListener('click', () => {
      if (this.app.importSeason(area.value.trim())) this.render();
    });
    row2.append(exp, imp);
    body.appendChild(row2);
  }

  renderHelp(body) {
    this.head('How to Play', 'Fourteen days, six waters, seventy-five species');
    body.innerHTML = `
      <div class="grid">
        <div class="card"><h3>The cast</h3><p>Aim with mouse or ← →. SPACE starts the power meter, SPACE again sets it.
          Land in the golden sweet-spot for a perfect cast. Cast distance picks the depth band: shallows, mid-water, the deep.
          Keys 1–8 or B switch bait; lures are equipped in the shop.</p></div>
        <div class="card"><h3>The bite</h3><p>Small bobber dips are fake bites — striking early spooks the fish.
          When the bobber plunges and STRIKE! flashes, hit SPACE fast: perfect, good, late, or missed.</p></div>
        <div class="card"><h3>The fight</h3><p>Hold SPACE (or mouse/touch) to reel, release to give line.
          Keep tension in the green: slack slips the hook, red snaps the line.
          Q = Reel Burst, E = Steady Hand, A/D or ←/→ adjust drag mid-fight.
          Read the fish: surges, dives, zigzags and stubborn sulks each want a different answer.</p></div>
        <div class="card"><h3>The season</h3><p>Days run 06:00–22:00 through four seasons with living weather.
          Sell fish, upgrade rod/reel/line/boat, buy licenses, follow six quest chains, enter Atlas Cup heats,
          craft baits and buff dishes, fill the Atlas and the aquarium. Day 14 ends with your final grade, S to D.</p></div>
        <div class="card"><h3>Legends & bosses</h3><p>Six legendary and three mythic fish bite only inside their exact omens —
          printed in the Atlas. Three boss fish answer challenges at dusk or night from the Cup panel, in phases.</p></div>
        <div class="card"><h3>Keys</h3><p>SPACE cast / hook / reel · Q burst · E steady · A/D drag · 1–8 bait ·
          T travel · S shop · J atlas · Esc pause/close · M mute. Touch: tap to cast and hook, hold to reel.</p></div>
        <div class="card"><h3>Weather & seasons</h3><p>Weather turns every few hours and changes bite rates, cast drift,
          visibility and fight power. Aurora only dances at night. The 14 days walk through spring, summer,
          autumn and winter — legendary omens favour the cold months.</p></div>
        <div class="card"><h3>Daily events</h3><p>Each dawn brings an event: golden hour, silver migration, night market,
          feeding frenzy, glass calm, lantern festival or cup day. The HUD names it; the Almanac explains the rest.</p></div>
        <div class="card"><h3>Streaks & karma</h3><p>Three perfect hooks in a row start a coin streak.
          Releasing fish earns karma. Both feed your final grade alongside the Atlas, quests, cups and coins.</p></div>
        <div class="card"><h3>Saving</h3><p>Your season autosaves in the browser. Continue from the title screen,
          save manually in the Ledger, or reset there if the water has beaten you.</p></div>
      </div>`;
  }

  renderPause(body) {
    this.head('Paused', 'The water waits for you');
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap';
    const resume = document.createElement('button');
    resume.className = 'buy'; resume.style.margin = '0'; resume.textContent = 'Resume';
    resume.addEventListener('click', () => this.close());
    const help = document.createElement('button');
    help.className = 'ghost'; help.textContent = 'How to Play';
    help.addEventListener('click', () => this.open('help'));
    const mute = document.createElement('button');
    mute.className = 'ghost';
    mute.textContent = this.state.muted ? 'Unmute' : 'Mute';
    mute.addEventListener('click', () => { this.app.toggleMute(); this.render(); });
    const title = document.createElement('button');
    title.className = 'ghost'; title.textContent = 'Save & title screen';
    title.addEventListener('click', () => { this.close(); this.app.toTitle(); });
    row.append(resume, help, mute, title);
    body.appendChild(row);
    const h = document.createElement('h3');
    h.style.cssText = 'margin:20px 0 10px';
    h.textContent = 'Settings';
    body.appendChild(h);
    const settings = { particles: true, shake: true, music: true, ...(this.state.settings || {}) };
    const grid = document.createElement('div');
    grid.className = 'grid';
    const defs = [
      ['particles', 'Splash particles', 'Spray, sparkles and rings on casts and catches.'],
      ['shake', 'Screen shake', 'A little thump on plunges, surges and snapped lines.'],
      ['music', 'Generative music', 'Slow pentatonic plucks, tuned per water and hour.'],
    ];
    for (const [key, label, desc] of defs) {
      const card = this.card(`
        <h3>${label}</h3><p>${desc}</p><div class="foot"></div>`);
      const b = document.createElement('button');
      b.className = settings[key] ? 'buy' : 'ghost';
      b.style.margin = '0';
      b.textContent = settings[key] ? 'On' : 'Off';
      b.addEventListener('click', () => { this.app.toggleSetting(key); this.render(); });
      card.querySelector('.foot').appendChild(b);
      grid.appendChild(card);
    }
    body.appendChild(grid);
    body.insertAdjacentHTML('beforeend',
      '<p class="ticker" style="margin-top:12px">Settings save with your season. ' +
      'Mute (M) silences everything, music included.</p>');
  }

  renderDayEnd(body) {
    const s = this.state;
    const d = s.dayLedger[s.dayLedger.length - 1] || { day: s.day, caught: 0, soldCoins: 0, bestName: '', bestKg: 0, questsDone: 0, event: '' };
    this.head(`Day ${d.day} — Ledger`, d.event);
    const grid = document.createElement('div');
    grid.className = 'statgrid';
    const rows = [
      ['Fish caught', d.caught], ['Coins earned', fmtCoins(d.soldCoins)],
      ['Best fish', d.bestName ? `${d.bestName}` : '—'],
      ['Best weight', d.bestKg ? fmtKg(d.bestKg) : '—'],
      ['Quests completed', d.questsDone], ['Coins held', fmtCoins(s.coins)],
      ['Species in Atlas', `${Object.keys(s.journal).length}/${SPECIES.length}`],
      ['Days left', CAMPAIGN_DAYS - s.day],
    ];
    for (const [k, v] of rows) {
      grid.insertAdjacentHTML('beforeend', `<div class="stat"><div class="v">${v}</div><div class="k">${k}</div></div>`);
    }
    body.appendChild(grid);
    const b = document.createElement('button');
    b.className = 'buy';
    b.style.cssText = 'margin:18px 0 0';
    b.textContent = `Begin Day ${s.day} — ${seasonForDay(s.day).name}`;
    b.addEventListener('click', () => { this.close(); this.app.beginDay(); });
    body.appendChild(b);
  }

  renderFinal(body) {
    const s = this.state;
    const g = finalGrade(s);
    this.head('Season Complete', 'The Atlas closes its cover — for now');
    body.innerHTML = `
      <div style="text-align:center;padding:8px 0 4px">
        <div style="font-size:96px;font-weight:900;color:var(--gold);line-height:1;text-shadow:0 6px 34px rgba(255,207,110,.4)">${g.grade}</div>
        <div style="font-size:22px;font-weight:800">${esc(g.title)}</div>
        <div style="color:var(--ink-dim);margin-top:4px">Score ${fmtCoins(g.score)} · ${g.discovered}/${SPECIES.length} species · ${s.stats.caught} fish · best ${fmtKg(s.stats.bestKg)}</div>
      </div>`;
    const grid = document.createElement('div');
    grid.className = 'statgrid';
    const parts = [
      ['Atlas discovery', g.parts.atlas], ['Coins & sales', Math.round(g.parts.coins)],
      ['Quests', g.parts.quests], ['Cup wins', g.parts.cups],
      ['Biggest fish', Math.round(g.parts.best)], ['Achievements', g.parts.achievements],
      ['Karma', Math.round(g.parts.karma)], ['Shiny found', s.stats.shiny + s.stats.prismatic],
    ];
    for (const [k, v] of parts) {
      grid.insertAdjacentHTML('beforeend', `<div class="stat"><div class="v">${fmtCoins(v)}</div><div class="k">${k}</div></div>`);
    }
    body.appendChild(grid);
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:10px;margin-top:18px;justify-content:center';
    const again = document.createElement('button');
    again.className = 'buy'; again.style.margin = '0'; again.textContent = 'New Season';
    again.addEventListener('click', () => { this.close(); this.app.newSeason(); });
    const free = document.createElement('button');
    free.className = 'ghost'; free.textContent = 'Keep fishing (free play)';
    free.addEventListener('click', () => { this.close(); this.app.freePlay(); });
    row.append(again, free);
    body.appendChild(row);
  }
}

