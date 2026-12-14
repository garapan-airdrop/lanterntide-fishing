// audio.js — every sound is synthesised with WebAudio; no audio files.
// Cast whoosh, splashes, bobber plips, reel clicks, tension creaks, catch
// jingles scaled by rarity, and a soft per-location ambience bed (filtered
// noise "water" + sparse plucks). Mute persists via the save file.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ambienceNodes = null;
    this.ambienceKind = null;
    this.reelTimer = 0;
  }

  // Browsers require a user gesture; main.js calls this on first input.
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    const comp = this.ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(this.ctx.destination);
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.55;
  }

  tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  noise(dur, { gain = 0.2, freq = 800, q = 0.8, type = 'bandpass', delay = 0, slideTo = null } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type; filter.frequency.setValueAtTime(freq, t0); filter.Q.value = q;
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  // ---- game sounds ----
  cast(power = 0.5) {
    this.noise(0.35, { gain: 0.12 + power * 0.12, freq: 500, slideTo: 1800, q: 2 });
    this.tone(320 + power * 260, 0.22, { type: 'sine', gain: 0.05, slideTo: 140 });
  }
  splash(big = false) {
    this.noise(big ? 0.55 : 0.3, { gain: big ? 0.32 : 0.18, freq: big ? 700 : 1100, slideTo: 300, q: 0.6 });
    this.tone(big ? 180 : 260, 0.18, { gain: 0.08, slideTo: 90 });
    if (big) this.noise(0.4, { gain: 0.14, freq: 2400, delay: 0.08, q: 0.5 });
  }
  plip() { this.tone(720, 0.09, { gain: 0.1, slideTo: 380 }); }
  fakeBite() { this.plip(); this.tone(540, 0.08, { gain: 0.06, slideTo: 300, delay: 0.07 }); }
  plunge() {
    this.splash(true);
    this.tone(880, 0.16, { type: 'triangle', gain: 0.16, slideTo: 1320 });
    this.tone(1320, 0.2, { type: 'triangle', gain: 0.12, delay: 0.07 });
  }
  hook(perfect = false) {
    this.tone(perfect ? 1180 : 760, 0.14, { type: 'square', gain: 0.07 });
    if (perfect) { this.tone(1560, 0.22, { type: 'triangle', gain: 0.14, delay: 0.06 }); this.tone(2090, 0.3, { gain: 0.1, delay: 0.13 }); }
  }
  reelTick(speed = 1) {
    const now = performance.now();
    if (now - this.reelTimer < 70 / speed) return;
    this.reelTimer = now;
    this.noise(0.03, { gain: 0.05, freq: 3200, q: 4 });
  }
  creak(tension = 0.8) {
    this.tone(90 + tension * 60, 0.16, { type: 'sawtooth', gain: 0.035, slideTo: 70 });
  }
  snap() {
    this.noise(0.12, { gain: 0.3, freq: 3800, q: 1.5 });
    this.tone(1400, 0.25, { type: 'triangle', gain: 0.12, slideTo: 200 });
  }
  escape() {
    this.splash(false);
    this.tone(520, 0.35, { gain: 0.09, slideTo: 220 });
  }
  skill() { this.tone(660, 0.12, { type: 'triangle', gain: 0.12, slideTo: 990 }); }
  coin() {
    this.tone(1560, 0.09, { type: 'square', gain: 0.05 });
    this.tone(2090, 0.16, { type: 'square', gain: 0.05, delay: 0.06 });
  }
  buy() { this.coin(); this.tone(1040, 0.14, { type: 'triangle', gain: 0.1, delay: 0.1 }); }
  error() { this.tone(180, 0.18, { type: 'square', gain: 0.07, slideTo: 140 }); }
  questDone() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.24, { type: 'triangle', gain: 0.13, delay: i * 0.09 })); }
  achievement() { [784, 988, 1175].forEach((f, i) => this.tone(f, 0.3, { gain: 0.12, delay: i * 0.1 })); }
  thunder() {
    this.noise(1.4, { gain: 0.28, freq: 140, type: 'lowpass', q: 0.4 });
    this.noise(0.25, { gain: 0.16, freq: 2600, q: 0.7 });
  }
  catchJingle(rarity = 'common') {
    const scales = {
      common: [523, 659, 784],
      uncommon: [523, 659, 784, 880],
      rare: [587, 740, 880, 1175],
      epic: [659, 831, 988, 1319, 1568],
      legendary: [523, 659, 784, 1046, 1319, 1568, 2093],
      mythic: [440, 659, 880, 1109, 1319, 1760, 2217],
      boss: [392, 523, 659, 784, 1046, 1319],
    };
    const notes = scales[rarity] || scales.common;
    notes.forEach((f, i) => this.tone(f, 0.34, { type: 'triangle', gain: 0.14, delay: i * 0.085 }));
    this.splash(true);
  }
  dayStart() { [392, 523, 659].forEach((f, i) => this.tone(f, 0.4, { type: 'triangle', gain: 0.1, delay: i * 0.12 })); }
  uiClick() { this.tone(840, 0.05, { type: 'triangle', gain: 0.05 }); }
  pageTurn() { this.noise(0.16, { gain: 0.05, freq: 1800, slideTo: 700, q: 1.2 }); }
  travelBell() {
    this.tone(659, 0.5, { type: 'sine', gain: 0.1 });
    this.tone(988, 0.7, { type: 'sine', gain: 0.06, delay: 0.14 });
    this.noise(0.8, { gain: 0.06, freq: 500, slideTo: 900, q: 0.7, delay: 0.1 });
  }
  bossSting() {
    this.tone(98, 1.1, { type: 'sawtooth', gain: 0.12, slideTo: 73 });
    this.tone(147, 1.1, { type: 'sawtooth', gain: 0.08, delay: 0.08, slideTo: 110 });
    this.noise(0.7, { gain: 0.12, freq: 300, type: 'lowpass' });
  }
  shinySparkle() {
    [1568, 2093, 2637, 3136].forEach((f, i) =>
      this.tone(f, 0.32, { gain: 0.07, delay: i * 0.07 }));
  }
  reelWhine(tension = 0.7) {
    this.tone(420 + tension * 520, 0.09, { type: 'sawtooth', gain: 0.018 });
  }
  bobberBob() { this.tone(520, 0.07, { gain: 0.035, slideTo: 340 }); }
  creelThump() {
    this.noise(0.14, { gain: 0.14, freq: 240, type: 'lowpass' });
    this.tone(130, 0.16, { gain: 0.1, slideTo: 80 });
  }
  fanfare() { [523, 659, 784, 1046, 784, 1046, 1319].forEach((f, i) => this.tone(f, 0.42, { type: 'triangle', gain: 0.15, delay: i * 0.13 })); }

  // ---- ambience: filtered noise water + sparse plucks, per location kind ----
  setAmbience(kind, weather = 'clear') {
    if (!this.ctx) return;
    const key = kind + ':' + weather;
    if (key === this.ambienceKind) return;
    this.stopAmbience();
    this.ambienceKind = key;
    const ctx = this.ctx;
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { // pinkish noise
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = weather === 'storm' ? 900 : weather === 'rain' ? 1400 : 520;
    const g = ctx.createGain();
    g.gain.value = weather === 'storm' ? 0.16 : weather === 'rain' ? 0.11 : 0.055;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = kind === 'lagoon' || kind === 'pier' ? 0.11 : 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = g.gain.value * 0.45;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(filter).connect(g).connect(this.master);
    src.start(); lfo.start();
    // Sparse wildlife plucks: frogs at the mangrove, gulls at the pier, etc.
    const pluckEvery = { lake: 4200, estuary: 3600, tarn: 6000, pier: 3000, mangrove: 2400, lagoon: 3800 }[kind] || 4000;
    const baseNote = { lake: 880, estuary: 660, tarn: 1175, pier: 1568, mangrove: 392, lagoon: 988 }[kind] || 880;
    const timer = setInterval(() => {
      if (this.muted || !this.ctx) return;
      if (Math.random() < 0.75) {
        const f = baseNote * [1, 1.125, 1.335, 1.5][Math.floor(Math.random() * 4)];
        this.tone(f, 0.22, { type: kind === 'mangrove' ? 'square' : 'sine', gain: 0.028, slideTo: f * 0.82 });
      }
    }, pluckEvery);
    this.ambienceNodes = { src, lfo, timer };
  }

  // ---- generative music: slow pentatonic plucks over a soft pad ----
  // Each water has a root note and scale flavour; night plays sparser and
  // lower. Notes are scheduled sparsely so the water stays in front.
  startMusic(kind = 'lake', night = false) {
    if (!this.ctx) return;
    const key = kind + (night ? ':night' : ':day');
    if (key === this.musicKey) return;
    this.stopMusic();
    this.musicKey = key;
    const roots = { lake: 220, estuary: 196, tarn: 247, pier: 208, mangrove: 175, lagoon: 233 };
    const root = roots[kind] || 220;
    const scale = night ? [1, 1.189, 1.335, 1.498, 1.782] : [1, 1.122, 1.26, 1.498, 1.682, 2];
    let step = 0;
    const playNote = () => {
      if (this.muted || !this.ctx) return;
      step += 1;
      // A wandering melody: mostly stepwise, occasional leap, rests built in.
      if (Math.random() < (night ? 0.42 : 0.3)) return;
      const idx = Math.max(0, Math.min(scale.length - 1,
        Math.round(scale.length / 2 + Math.sin(step * 0.7) * 2 + (Math.random() - 0.5) * 2)));
      const freq = root * 2 * scale[idx];
      this.tone(freq, night ? 1.6 : 1.15, { type: 'triangle', gain: 0.045 });
      this.tone(freq * 2, 0.5, { gain: 0.012 });
      if (step % 8 === 0) {
        // Soft pad chord underneath, walking a slow I–vi–IV–V progression
        // in the water's root so the music breathes instead of looping.
        const progression = [
          [1, 1.26, 1.498],        // I
          [0.891, 1.122, 1.335],    // vi
          [0.749, 0.944, 1.122],    // IV
          [0.841, 1.059, 1.26],     // V
        ];
        const chord = progression[Math.floor(step / 8) % progression.length];
        for (const ratio of chord) {
          this.tone(root * ratio, 4.6, { type: 'sine', gain: 0.026 });
          this.tone(root * ratio * 2, 3.2, { type: 'sine', gain: 0.008 });
        }
        if (!night) this.tone(root * 2, 3.4, { type: 'sine', gain: 0.012 });
      }
      if (step % 16 === 12 && !night) {
        // A little answering phrase in the high register, daytime only.
        const answer = [scale[scale.length - 1], scale[scale.length - 2], scale[scale.length - 1]];
        answer.forEach((ratio, i) =>
          this.tone(root * 2 * ratio, 0.9, { type: 'triangle', gain: 0.03, delay: i * 0.32 }));
      }
    };
    playNote();
    this.musicTimer = setInterval(playNote, night ? 2100 : 1650);
  }

  stopMusic() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
    this.musicKey = null;
  }

  stopAmbience() {
    if (!this.ambienceNodes) return;
    try { this.ambienceNodes.src.stop(); this.ambienceNodes.lfo.stop(); } catch { /* already stopped */ }
    clearInterval(this.ambienceNodes.timer);
    this.ambienceNodes = null;
    this.ambienceKind = null;
  }
}
