// All sound is synthesized with WebAudio — no audio files.
// Gentle water ambience, cast whoosh, splash, bite ding, reel clicks,
// catch jingle. M toggles mute; the context starts on first input.
export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.master = null; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.ambience();
    } catch (e) { this.ctx = null; }
  }
  toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.5; return this.muted; }
  tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  noise(dur, vol, freq, q = 1, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, (dur * this.ctx.sampleRate) | 0);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t0);
  }
  ambience() {
    // Looping filtered noise, slowly breathing like small waves.
    const len = 4 * this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = this.ctx.createGain(); g.gain.value = 0.05;
    const lfo = this.ctx.createOscillator(), lg = this.ctx.createGain();
    lfo.frequency.value = 0.11; lg.gain.value = 0.025;
    lfo.connect(lg); lg.connect(g.gain);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(); lfo.start();
  }
  cast()   { this.noise(0.35, 0.10, 1400, 2); }
  splash() { this.noise(0.28, 0.22, 900, 0.8); this.tone(320, 0.18, 'sine', 0.06, 140); }
  bite()   { this.tone(1318, 0.22, 'sine', 0.22); this.tone(1975, 0.3, 'sine', 0.14, null, 0.07); }
  hook()   { this.tone(660, 0.12, 'triangle', 0.2, 990); }
  click()  { this.noise(0.03, 0.05, 2600, 4); }
  snap()   { this.noise(0.12, 0.25, 3000, 1); this.tone(900, 0.25, 'sawtooth', 0.08, 180); }
  escape() { this.splash(); this.tone(520, 0.3, 'sine', 0.1, 260, 0.05); }
  coin()   { this.tone(1568, 0.1, 'square', 0.05); this.tone(2093, 0.18, 'square', 0.05, null, 0.07); }
  buy()    { this.coin(); this.tone(1046, 0.2, 'triangle', 0.12, null, 0.12); }
  caught(legendary) {
    const notes = legendary ? [523, 659, 784, 1046, 1318] : [523, 659, 784, 1046];
    notes.forEach((n, i) => this.tone(n, 0.32, 'triangle', 0.16, null, i * 0.1));
    this.splash();
  }
}
