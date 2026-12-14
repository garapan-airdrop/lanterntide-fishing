// audio-synth.js — every sound in Moonwater Atlas is synthesized live with
// WebAudio: water, casts, splashes, reel clicks and little jingles. No audio
// files, no network, and a mute that actually mutes.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ambientNodes = null;
    this.lastReelTick = 0;
  }

  // Browsers require a user gesture; main.js calls this on first input.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    const comp = this.ctx.createDynamicsCompressor();
    this.master.connect(comp);
    comp.connect(this.ctx.destination);
    this.startAmbient();
    return true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.03);
    }
    return this.muted;
  }

  tone(freq, dur, { type = "sine", gain = 0.16, slideTo = null, delay = 0 } = {}) {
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
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, { gain = 0.12, freq = 900, q = 0.7, delay = 0, sweepTo = null } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(freq, t0);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  // A soft loop of filtered noise breathing like water against a dock,
  // plus a slow two-note pad that changes with the hour.
  startAmbient() {
    if (!this.ctx || this.ambientNodes) return;
    const len = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    const g = this.ctx.createGain();
    g.gain.value = 0.055;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.028;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start();
    lfo.start();
    this.ambientNodes = { src, lfo, gain: g };
  }

  click() { this.tone(660, 0.07, { type: "triangle", gain: 0.08 }); }
  castWhoosh() { this.noise(0.42, { gain: 0.1, freq: 500, sweepTo: 1900, q: 1.4 }); }
  splash(big = false) {
    this.noise(big ? 0.5 : 0.28, { gain: big ? 0.22 : 0.12, freq: big ? 700 : 1100, sweepTo: 260, q: 0.6 });
    this.tone(big ? 180 : 260, 0.22, { type: "sine", gain: 0.1, slideTo: 70 });
  }
  nibble() {
    this.tone(880, 0.09, { type: "sine", gain: 0.07, slideTo: 620 });
    this.noise(0.08, { gain: 0.04, freq: 1600 });
  }
  plunge() {
    this.splash(true);
    this.tone(520, 0.16, { type: "triangle", gain: 0.14, slideTo: 980 });
  }
  hookSet(perfect = false) {
    this.tone(perfect ? 1180 : 760, 0.14, { type: "triangle", gain: 0.16, slideTo: perfect ? 1560 : 920 });
    if (perfect) this.tone(1760, 0.22, { type: "sine", gain: 0.1, delay: 0.07 });
    this.noise(0.16, { gain: 0.08, freq: 1400, sweepTo: 500 });
  }
  reelTick(tension = 0.4) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastReelTick < 0.075) return;
    this.lastReelTick = now;
    this.tone(1500 + tension * 900, 0.03, { type: "square", gain: 0.018 });
  }
  lineStrain() { this.tone(210, 0.3, { type: "sawtooth", gain: 0.045, slideTo: 320 }); }
  snap() {
    this.noise(0.12, { gain: 0.2, freq: 2600, q: 2 });
    this.tone(1400, 0.3, { type: "sawtooth", gain: 0.08, slideTo: 180 });
  }
  escape() {
    this.splash(false);
    this.tone(440, 0.35, { type: "sine", gain: 0.1, slideTo: 196 });
  }
  coin() {
    this.tone(1320, 0.09, { type: "square", gain: 0.05 });
    this.tone(1760, 0.16, { type: "square", gain: 0.05, delay: 0.07 });
  }
  buy() {
    this.coin();
    this.tone(880, 0.18, { type: "triangle", gain: 0.1, delay: 0.05 });
  }
  deny() { this.tone(196, 0.2, { type: "triangle", gain: 0.12, slideTo: 147 }); }
  thunder() {
    this.noise(1.4, { gain: 0.16, freq: 110, q: 0.4, sweepTo: 55 });
    this.tone(58, 1.2, { type: "sine", gain: 0.14, slideTo: 38 });
  }
  fanfare() {
    [523, 659, 784, 1046].forEach((f, i) =>
      this.tone(f, 0.34, { type: "triangle", gain: 0.14, delay: i * 0.13 }));
  }

  // Rarity is audible: commons plip, legends get the full lantern chime.
  catchJingle(rarity, shiny = false) {
    const scales = {
      common: [523, 659],
      uncommon: [523, 659, 784],
      rare: [587, 740, 880, 1174],
      epic: [659, 831, 988, 1318, 1568],
      legendary: [523, 659, 784, 1046, 1318, 1568, 2093],
    };
    const notes = scales[rarity] || scales.common;
    notes.forEach((f, i) =>
      this.tone(f, 0.3, { type: "triangle", gain: 0.13, delay: i * 0.09 }));
    if (shiny) {
      [2637, 3135, 3520].forEach((f, i) =>
        this.tone(f, 0.24, { type: "sine", gain: 0.07, delay: 0.18 + i * 0.08 }));
    }
    this.splash(false);
  }
}
