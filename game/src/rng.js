// rng.js — deterministic seeded randomness and small math helpers.
// The whole game draws from one mulberry32 stream so a ?seed= URL (used for
// screenshots and smoke tests) replays the exact same season every time.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const next = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + next() * (hi - lo),
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    // Weighted pick over [{w, ...}] rows; returns the row or null.
    weighted(rows) {
      let total = 0;
      for (const r of rows) total += Math.max(0, r.w);
      if (total <= 0) return null;
      let roll = next() * total;
      for (const r of rows) {
        roll -= Math.max(0, r.w);
        if (roll <= 0) return r;
      }
      return rows[rows.length - 1];
    },
    // Fisher–Yates shuffle in place, returns the array.
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    },
    // Bell-ish 0..1 (mean of three uniforms) for sizes and timings.
    bell: () => (next() + next() + next()) / 3,
    get state() { return a >>> 0; },
  };
}

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const TAU = Math.PI * 2;

// Format helpers shared by HUD, panels and the day ledger.
export const fmtCoins = (n) => Math.round(n).toLocaleString('en-US');
export const fmtKg = (kg) => (kg >= 10 ? kg.toFixed(1) : kg.toFixed(2)) + ' kg';
export const fmtClock = (mins) => {
  const m = ((Math.floor(mins) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60), mm = m % 60;
  return String(h).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
};
export const titleCase = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());

// Colour mixing for sky/water gradients across the day-night cycle.
export function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mixHex(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  const c = A.map((v, i) => Math.round(lerp(v, B[i], clamp(t, 0, 1))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
export function rgba(hex, alpha) {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

// A tiny event bus so audio/UI can react without circular imports.
export function makeBus() {
  const map = new Map();
  return {
    on(ev, fn) {
      if (!map.has(ev)) map.set(ev, []);
      map.get(ev).push(fn);
    },
    emit(ev, payload) {
      for (const fn of map.get(ev) || []) fn(payload);
    },
  };
}
