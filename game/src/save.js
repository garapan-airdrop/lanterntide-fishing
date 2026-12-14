// save.js — season state factory plus localStorage save/load/reset.
// One save slot ("tidebound-atlas-save-v1"); the title screen offers
// Continue when a save exists. All fields are plain JSON so the whole
// season round-trips without class instances.

export const SAVE_KEY = 'tidebound-atlas-save-v1';
export const CAMPAIGN_DAYS = 14;
export const DAY_START_MIN = 6 * 60;   // 06:00
export const DAY_END_MIN = 22 * 60;    // 22:00 — then the ledger, then sleep

export function freshState(seed = 1) {
  return {
    version: 1,
    seed,
    day: 1,
    clockMin: DAY_START_MIN,
    coins: 120,
    locationId: 'lantern',
    weather: 'clear',
    weatherTimerMin: 150,
    eventId: 'quiet',
    gear: { rod: 0, reel: 0, line: 0, boat: 0 },
    licenses: { lantern: true },
    baits: { worm: 14, bread: 8, shrimp: 0, cutbait: 0, glowgrub: 0, squid: 0, goldcorn: 0, stardust: 0 },
    baitId: 'worm',
    luresOwned: { none: true },
    lureId: 'none',
    creel: [],            // [{speciesId, kg, cm, value, variant}]
    aquarium: [],         // same shape, max 12 shown
    journal: {},          // speciesId -> {count, bestKg, shiny, prismatic, firstDay}
    quests: {},           // questId -> {progress, done, claimed}
    achievements: {},     // id -> day unlocked
    buffs: {},            // buffId -> expiry clock stamp (absolute minutes)
    karma: 0,
    cup: null,            // active cup heat or null
    cupWins: 0,
    tutorialDone: false,
    muted: false,
    settings: { particles: true, shake: true, music: true },
    visited: { lantern: true },
    dayLedger: [],        // per-day summaries
    today: freshToday(),
    stats: freshStats(),
    finished: false,
    finalGrade: null,
  };
}

export function freshToday() {
  return { casts: 0, caught: 0, soldCoins: 0, bestKg: 0, bestName: '', questsDone: 0, released: 0, spent: 0 };
}

export function freshStats() {
  return {
    casts: 0, bites: 0, hooks: 0, perfectHooks: 0, caught: 0, escaped: 0,
    snapped: 0, released: 0, soldCoins: 0, spentCoins: 0, bestKg: 0,
    bestSpeciesId: null, shiny: 0, prismatic: 0, nightCaught: 0,
    stormCaught: 0, bossCaught: 0, questsDone: 0, totalKg: 0,
  };
}

// Absolute minute stamp across the whole season (for buff expiry).
export const absMin = (s) => (s.day - 1) * 1440 + s.clockMin;

export function saveGame(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false; // private mode / quota — the season simply will not persist
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1 || typeof parsed.day !== 'number') return null;
    // Merge over a fresh state so older saves gain new fields safely.
    const base = freshState(parsed.seed || 1);
    const merged = { ...base, ...parsed };
    merged.gear = { ...base.gear, ...(parsed.gear || {}) };
    merged.baits = { ...base.baits, ...(parsed.baits || {}) };
    merged.stats = { ...base.stats, ...(parsed.stats || {}) };
    merged.today = { ...base.today, ...(parsed.today || {}) };
    return merged;
  } catch {
    return null;
  }
}

export function hasSave() {
  try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; }
}

export function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* nothing to clear */ }
}

// Export / import a season as a portable text code (base64 of the JSON),
// so a player can move a season between browsers. Import validates shape
// the same way loadGame does and never trusts the payload blindly.
export function exportSave(state) {
  const json = JSON.stringify(state);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return 'TIDEBOUND1.' + btoa(bin);
}

export function importSave(code) {
  try {
    if (!code || !code.startsWith('TIDEBOUND1.')) return null;
    const bin = atob(code.slice('TIDEBOUND1.'.length).trim());
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || parsed.version !== 1 || typeof parsed.day !== 'number') return null;
    if (parsed.day < 1 || parsed.day > CAMPAIGN_DAYS + 1) return null;
    if (typeof parsed.coins !== 'number' || parsed.coins < 0) return null;
    const base = freshState(parsed.seed || 1);
    const merged = { ...base, ...parsed };
    merged.gear = { ...base.gear, ...(parsed.gear || {}) };
    merged.baits = { ...base.baits, ...(parsed.baits || {}) };
    merged.stats = { ...base.stats, ...(parsed.stats || {}) };
    merged.today = { ...base.today, ...(parsed.today || {}) };
    return merged;
  } catch {
    return null;
  }
}
