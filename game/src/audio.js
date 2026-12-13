// Lanterntide sound: everything is synthesised with WebAudio — water, cast
// whoosh, bobber plip, bite alarm, reel clicks, catch chime, and a slow
// two-note lantern pad under it all. No audio files, no network.

export class LakeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.padTimer = 0;
  }

  /** Create/resume the context; must be called from a user gesture. */
  wake() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
      this.startWater();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }

  tone(freq, dur, { type = 'sine', gain = 0.16, slide = 0, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, { gain = 0.14, freq = 900, q = 0.8, slide = 0, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t0);
    if (slide) filter.frequency.exponentialRampToValueAtTime(Math.max(60, freq + slide), t0 + dur);
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  /** Gentle looping lake wash: filtered noise with a slow breathing LFO. */
  startWater() {
    const len = this.ctx.sampleRate * 3;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = last * 0.96 + (Math.random() * 2 - 1) * 0.04;
      data[i] = last * 3.2;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    const g = this.ctx.createGain();
    g.gain.value = 0.05;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.022;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(filter).connect(g).connect(this.master);
    src.start();
    lfo.start();
  }

  /** Called every frame; plays a soft pentatonic pad note now and then. */
  ambience(dt, nightT) {
    if (!this.ctx || this.muted) return;
    this.padTimer -= dt;
    if (this.padTimer <= 0) {
      this.padTimer = 3.5 + Math.random() * 3.5;
      const scale = [220, 261.63, 293.66, 329.63, 392, 440];
      const note = scale[Math.floor(Math.random() * scale.length)];
      this.tone(note, 2.6, { type: 'triangle', gain: 0.028 + nightT * 0.02 });
      this.tone(note * 2, 1.8, { type: 'sine', gain: 0.012, delay: 0.04 });
      if (Math.random() < 0.4) this.tone(1180 + Math.random() * 500, 0.14, { gain: 0.014, delay: 0.7 }); // cricket-ish
    }
  }

  castWhoosh() { this.noise(0.42, { gain: 0.1, freq: 500, slide: 1500, q: 1.6 }); }
  plip() { this.tone(620, 0.16, { gain: 0.12, slide: -380 }); this.noise(0.12, { gain: 0.05, freq: 1400 }); }
  fakeBite() { this.tone(480, 0.1, { gain: 0.06, slide: -140 }); }
  bite() { this.tone(980, 0.12, { type: 'triangle', gain: 0.16 }); this.tone(1310, 0.16, { type: 'triangle', gain: 0.16, delay: 0.09 }); this.noise(0.25, { gain: 0.09, freq: 900 }); }
  hook(perfect) {
    this.noise(0.3, { gain: 0.13, freq: 700, slide: 900 });
    if (perfect) { this.tone(880, 0.2, { type: 'triangle', gain: 0.14 }); this.tone(1320, 0.3, { type: 'triangle', gain: 0.14, delay: 0.08 }); }
  }
  reelClick() { this.noise(0.03, { gain: 0.035, freq: 2400, q: 3 }); }
  splash(big = 1) { this.noise(0.4 * big, { gain: 0.12 * big, freq: 800, slide: -400 }); }
  snap() { this.tone(1500, 0.09, { type: 'square', gain: 0.07, slide: -1100 }); this.noise(0.18, { gain: 0.1, freq: 2000 }); }
  escape() { this.tone(520, 0.4, { gain: 0.09, slide: -300 }); }
  coin() { this.tone(1560, 0.09, { type: 'triangle', gain: 0.09 }); this.tone(2090, 0.16, { type: 'triangle', gain: 0.09, delay: 0.06 }); }
  catchChime(rarity) {
    const base = [523.25, 587.33, 659.25, 783.99, 1046.5];
    const notes = rarity >= 3 ? base : base.slice(0, 3 + Math.min(2, rarity));
    notes.forEach((n, i) => this.tone(n, 0.5, { type: 'triangle', gain: 0.13, delay: i * 0.09 }));
    if (rarity >= 4) this.tone(1568, 0.9, { gain: 0.12, delay: 0.5 });
  }
  questDone() { this.tone(783.99, 0.22, { type: 'triangle', gain: 0.12 }); this.tone(1046.5, 0.34, { type: 'triangle', gain: 0.12, delay: 0.11 }); }
  buy() { this.coin(); this.tone(392, 0.18, { type: 'triangle', gain: 0.1, delay: 0.12 }); }
  denied() { this.tone(196, 0.18, { type: 'triangle', gain: 0.1 }); }
  legendary() { [392, 523.25, 659.25, 783.99].forEach((n, i) => this.tone(n, 0.8, { type: 'sine', gain: 0.11, delay: i * 0.16 })); }
}
