// Music and sound effects made from nothing: no samples, no licences. Everything is scheduled in seconds of film time.
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export class Sound {
  constructor(length, rate = 48000) {
    const c = (this.c = new OfflineAudioContext(2, Math.ceil(length * rate), rate));
    this.length = length;
    this.list = [];
    const limiter = c.createDynamicsCompressor();
    Object.assign(limiter.threshold, { value: -14 });
    limiter.ratio.value = 4;
    limiter.connect(c.destination);
    this.bus = c.createGain();
    this.bus.connect(limiter);
    let s = 7;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1; // the same noise every time
    this.noise = c.createBuffer(1, rate * 2, rate);
    this.noise.getChannelData(0).forEach((_, i, d) => { d[i] = rnd(); });
    const n = Math.floor(rate * 3.6), hall = c.createBuffer(2, n, rate);
    for (let ch = 0; ch < 2; ch++) {
      const x = hall.getChannelData(ch);
      for (let i = 0, low = 0; i < n; i++) { low += (rnd() - low) * (0.55 - (0.4 * i) / n); x[i] = low * (1 - i / n) ** 2.6; }
    }
    this.hall = c.createConvolver();
    this.hall.buffer = hall;
    const g = c.createGain();
    g.gain.value = 0.9;
    this.hall.connect(g).connect(this.bus);
  }
  // ---- building blocks
  env(t, up, len, down, vol) {
    const g = this.c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + up);
    g.gain.setValueAtTime(vol, Math.max(t + up, t + len));
    g.gain.linearRampToValueAtTime(0.0001, Math.max(t + up, t + len) + down);
    return g;
  }
  out(node, pan = 0, wet = 0.4) {
    const p = this.c.createStereoPanner(), w = this.c.createGain();
    p.pan.value = pan;
    w.gain.value = wet;
    node.connect(p);
    p.connect(this.bus);
    p.connect(w).connect(this.hall);
  }
  tone(type, f, t, end, to, detune = 0) {
    const o = this.c.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = detune;
    o.connect(to);
    o.start(t);
    o.stop(end);
    return o;
  }
  /** Noise through a moving filter: `points` are [part of the length, frequency]. The base of most effects. */
  air(t, len, vol, points, { q = 0.8, type = 'bandpass', pan = 0, wet = 0.3, up = 0.03 } = {}) {
    const s = this.c.createBufferSource(), b = this.c.createBiquadFilter(), g = this.c.createGain();
    s.buffer = this.noise;
    s.loop = true;
    b.type = type;
    b.Q.value = q;
    points.forEach(([k, f], i) => (i ? b.frequency.exponentialRampToValueAtTime(f, t + len * k) : b.frequency.setValueAtTime(f, t)));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.max(0.004, len * up));
    g.gain.exponentialRampToValueAtTime(0.0006, t + len);
    s.connect(b).connect(g);
    this.out(g, pan, wet);
    s.start(t, (t * 7.3) % 1.9);
    s.stop(t + len + 0.05);
  }
  // ---- instruments (notes are MIDI numbers: 60 is middle C)
  strings(notes, t, len, vol = 0.04, bright = 900, up = 1.2) {
    notes.forEach((m, i) => {
      const g = this.env(t, Math.min(up, len * 0.6), len, 1.8, vol), f = this.c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(bright * 0.45, t);
      f.frequency.linearRampToValueAtTime(bright, t + len * 0.6);
      f.frequency.linearRampToValueAtTime(bright * 0.5, t + len + 1.6);
      f.connect(g);
      for (const d of [-9, 0, 8]) this.tone('sawtooth', hz(m), t, t + len + 2, f, d);
      this.out(g, (i / Math.max(1, notes.length - 1) - 0.5) * 0.9, 0.45);
    });
  }
  choir(notes, t, len, vol = 0.04) {
    notes.forEach((m, i) => {
      const g = this.env(t, Math.min(0.9, len * 0.5), len, 1.6, vol), mouth = this.c.createGain();
      for (const [f, q, v] of [[700, 5, 1], [1100, 7, 0.5], [2700, 9, 0.16]]) {
        const b = this.c.createBiquadFilter(), k = this.c.createGain();
        b.type = 'bandpass';
        b.frequency.value = f;
        b.Q.value = q;
        k.gain.value = v * 2.4;
        mouth.connect(b).connect(k).connect(g);
      }
      const sway = this.c.createGain();
      sway.gain.value = 7;
      this.tone('sine', 4.6 + i * 0.3, t, t + len + 2, sway);
      for (const d of [-7, 6]) sway.connect(this.tone('sawtooth', hz(m), t, t + len + 2, mouth, d).detune);
      this.out(g, i % 2 ? 0.45 : -0.45, 0.9);
    });
  }
  harp(m, t, vol = 0.1, len = 2.2, pan = 0) {
    const g = this.c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    this.tone('triangle', hz(m), t, t + len, g);
    const h = this.c.createGain();
    h.gain.setValueAtTime(0.35, t);
    h.gain.exponentialRampToValueAtTime(0.002, t + len * 0.35);
    h.connect(g);
    this.tone('sine', hz(m) * 2.002, t, t + len, h);
    this.out(g, pan, 0.7);
  }
  flute(m, t, len, vol = 0.07) {
    const g = this.env(t, 0.12, len * 0.85, 0.35, vol), o = this.tone('triangle', hz(m), t, t + len + 0.6, g), a = this.c.createGain();
    a.gain.setValueAtTime(0, t);
    a.gain.linearRampToValueAtTime(11, t + Math.min(0.8, len));
    this.tone('sine', 5, t, t + len + 0.6, a);
    a.connect(o.detune);
    this.out(g, 0.12, 0.95);
  }
  bell(m, t, vol = 0.08, len = 5) {
    for (const [r, v] of [[1, 1], [2.01, 0.5], [2.76, 0.35], [5.4, 0.12]]) {
      const g = this.c.createGain();
      g.gain.setValueAtTime(vol * v, t);
      g.gain.exponentialRampToValueAtTime(0.0005, t + len / Math.sqrt(r));
      this.tone('sine', hz(m) * r, t, t + len, g);
      this.out(g, 0.1, 0.9);
    }
  }
  drum(t, vol = 0.5, f = 88) {
    const g = this.c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
    const o = this.tone('sine', f, t, t + 1.2, g);
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.42, t + 0.35);
    this.out(g, 0, 0.4);
    this.air(t, 0.09, vol * 0.35, [[0, 900], [1, 200]], { type: 'lowpass', up: 0.05 });
  }
  // ---- effects
  boom(t, vol = 0.8) { this.drum(t, vol, 70); this.drum(t + 0.02, vol * 0.6, 46); this.air(t, 1.5, vol * 0.4, [[0, 2600], [1, 90]], { type: 'lowpass', up: 0.01, wet: 0.5 }); }
  whoosh(t, len = 0.6, vol = 0.35, pan = 0) { this.air(t, len, vol, [[0, 240], [0.45, 1700], [1, 200]], { pan, up: 0.45 }); }
  wing(t, vol = 0.35, pan = 0) { this.air(t, 0.62, vol, [[0, 90], [0.3, 420], [1, 70]], { q: 0.7, type: 'lowpass', pan, up: 0.32 }); this.air(t + 0.05, 0.4, vol * 0.25, [[0, 500], [0.4, 1500], [1, 400]], { pan, up: 0.4 }); }
  step(t, vol = 0.2, pan = 0) { this.air(t, 0.16, vol, [[0, 700], [1, 160]], { type: 'lowpass', pan, up: 0.05, wet: 0.15 }); this.air(t + 0.03, 0.12, vol * 0.4, [[0, 2600], [1, 1400]], { pan, up: 0.2, wet: 0.1 }); }
  steps(from, to, every, vol = 0.2) { for (let t = from, i = 0; t < to; t += every, i++) this.step(t, vol, i % 2 ? 0.15 : -0.15); }
  clash(t, vol = 0.3, pan = 0) { for (const f of [2100, 3370, 5210, 7130]) { const g = this.c.createGain(); g.gain.setValueAtTime(vol * 0.16, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.9); this.tone('square', f, t, t + 1, g); this.out(g, pan, 0.5); } this.air(t, 0.18, vol, [[0, 6000], [1, 2200]], { type: 'highpass', pan, up: 0.01 }); }
  shatter(t, vol = 0.3) { for (let i = 0; i < 16; i++) this.air(t + i * 0.045 + ((i * 7919) % 13) * 0.006, 0.09, vol * (0.4 + ((i * 31) % 7) / 10), [[0, 5200 - i * 120], [1, 1800]], { q: 3, pan: Math.sin(i * 2.4) * 0.6, wet: 0.5 }); this.air(t, 1.3, vol * 0.45, [[0, 7000], [1, 1400]], { type: 'highpass', wet: 0.6, up: 0.35 }); }
  wind(t, len, vol = 0.05, f = 420) { const s = this.c.createBufferSource(), b = this.c.createBiquadFilter(), g = this.env(t, Math.min(1.5, len / 3), len - Math.min(1, len / 3), Math.min(1, len / 3), vol); s.buffer = this.noise; s.loop = true; b.type = 'bandpass'; b.Q.value = 0.5; for (let x = 0; x < len; x += 1.3) b.frequency.linearRampToValueAtTime(f * (1 + 0.45 * Math.sin((t + x) * 1.9)), t + x + 0.01); s.connect(b).connect(g); this.out(g, 0, 0.35); s.start(t); s.stop(t + len + 0.1); }
  fire(t, len, vol = 0.35, pan = 0) {
    const s = this.c.createBufferSource(), b = this.c.createBiquadFilter(), g = this.env(t, 0.18, len, 0.7, vol), l = this.c.createBufferSource(), low = this.c.createBiquadFilter(), d = this.c.createGain();
    s.buffer = l.buffer = this.noise;
    s.loop = l.loop = true;
    b.type = low.type = 'lowpass';
    b.frequency.setValueAtTime(300, t);
    b.frequency.linearRampToValueAtTime(1500, t + 0.35);
    b.frequency.linearRampToValueAtTime(500, t + len + 0.6);
    l.playbackRate.value = 0.02; // very slow noise makes the flame flutter
    low.frequency.value = 16;
    d.gain.value = 900;
    l.connect(low).connect(d).connect(b.frequency);
    s.connect(b).connect(g);
    this.out(g, pan, 0.3);
    for (const n of [s, l]) { n.start(t, 0.3); n.stop(t + len + 0.8); }
  }
  /** A large animal. `f` 40 is a giant, 75 a dragon or lion, 140 a wolf. */
  growl(t, len = 2, vol = 0.4, f = 75) {
    const c = this.c, g = this.env(t, 0.12, len * 0.6, len * 0.5, vol), throat = c.createWaveShaper(), m = c.createGain();
    throat.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 3.5));
    for (const [h, q, v] of [[260, 2.5, 1], [620, 4, 0.8], [1150, 5, 0.4], [2300, 5, 0.14]]) {
      const b = c.createBiquadFilter(), k = c.createGain();
      b.type = 'bandpass';
      b.Q.value = q;
      b.frequency.setValueAtTime(h * 0.8, t);
      b.frequency.linearRampToValueAtTime(h * 1.25, t + len * 0.3);
      b.frequency.linearRampToValueAtTime(h * 0.6, t + len * 1.1);
      k.gain.value = v;
      throat.connect(b).connect(k).connect(g);
    }
    for (const [r, d] of [[1, 0], [1.007, 9], [0.5, -6]]) {
      const o = this.tone('sawtooth', f * r, t, t + len * 1.2, m, d), a = c.createGain();
      o.frequency.setValueAtTime(f * r * 0.75, t);
      o.frequency.linearRampToValueAtTime(f * r * 1.6, t + len * 0.25);
      o.frequency.exponentialRampToValueAtTime(f * r * 0.55, t + len * 1.15);
      a.gain.value = f * r * 0.28;
      this.tone('sine', 23 + d, t, t + len * 1.2, a);
      a.connect(o.frequency);
    }
    m.connect(throat);
    this.out(g, 0, 0.8);
  }
  // ---- a score without knowing music
  /**
   * Fills `from`..`to` with music. mood: 'wonder' | 'tender' | 'sorrow' | 'menace' | 'chase' | 'battle' | 'triumph'.
   * `root` moves the key (0 = D); keep it the same through a film unless the story turns. End a passage a little before the next begins.
   */
  music(from, to, mood = 'wonder', { vol = 1, root = 0 } = {}) {
    const M = MOODS[mood];
    if (!M) throw new Error(`No mood '${mood}'. There are: ${Object.keys(MOODS).join(', ')}`);
    const n = Math.max(1, Math.round((to - from) / M.bar)), bar = (to - from) / n;
    for (let i = 0; i < n; i++) {
      const t = from + i * bar, last = i === n - 1, ch = M.chords[last && n > 1 ? M.chords.length - 1 : i % M.chords.length].map((x) => x + root), rise = 0.75 + (0.25 * i) / n;
      this.strings(ch, t, bar, M.strings * vol * rise, M.bright, M.up);
      if (M.choir) this.choir(ch.slice(-2).map((x) => x + 12), t, bar, M.choir * vol * rise);
      if (M.harp) for (let k = 0, s = bar / M.harp; k < M.harp; k++) this.harp(ch[[0, 1, 2, 3, 2, 1][k % 6] % ch.length] + 12, t + k * s, 0.055 * vol, 1.8, Math.sin(k) * 0.5);
      if (M.tune) M.tune.slice((i % 2) * 4, (i % 2) * 4 + 4).forEach((m, k) => this.flute(m + root, t + (k * bar) / 4, bar / 4, 0.05 * vol));
      if (M.drums) for (let k = 0, s = bar / M.drums; k < M.drums; k++) this.drum(t + k * s, (k % 4 ? 0.22 : 0.46) * vol * rise, k % 4 === 3 ? 96 : 82);
      if (M.pulse) for (let k = 0, s = bar / M.pulse; k < M.pulse; k++) this.strings([ch[0] - 12 + (k % 8 === 7 ? 1 : 0)], t + k * s, s * 0.3, 0.05 * vol, 700, 0.02);
    }
  }
  async render() {
    const b = await this.c.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1), n = L.length, pcm = new Int16Array(n * 2);
    let top = 1e-6;
    for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(L[i]), Math.abs(R[i]));
    const k = (0.92 / top) * 32767, tail = this.c.sampleRate * 1.2;
    for (let i = 0; i < n; i++) { const e = Math.min(1, (n - i) / tail); pcm[i * 2] = L[i] * k * e; pcm[i * 2 + 1] = R[i] * k * e; }
    return pcm;
  }
}
export const MOODS = {
  wonder: { bar: 4.2, chords: [[50, 57, 62, 66], [47, 57, 62, 66], [43, 55, 59, 66], [45, 57, 61, 64]], strings: 0.032, bright: 1500, up: 1.2, choir: 0.014, harp: 12 },
  tender: { bar: 4.4, chords: [[53, 60, 65, 69], [50, 57, 62, 65], [46, 58, 62, 65], [48, 55, 64, 67]], strings: 0.024, bright: 1100, up: 1.4, harp: 6, tune: [69, 72, 74, 72, 69, 67, 65, 67] },
  sorrow: { bar: 5.2, chords: [[50, 57, 62, 65], [46, 53, 62, 65], [43, 55, 58, 62], [45, 52, 57, 61]], strings: 0.036, bright: 620, up: 1.8, choir: 0.018 },
  menace: { bar: 4, chords: [[38, 45, 50, 51], [38, 44, 50, 53], [37, 44, 49, 52]], strings: 0.042, bright: 380, up: 1.6, choir: 0.012, drums: 2 },
  chase: { bar: 2.4, chords: [[50, 57, 62, 65], [46, 53, 58, 62], [48, 55, 60, 64], [45, 57, 61, 64]], strings: 0.026, bright: 1700, up: 0.15, drums: 8, pulse: 16 },
  battle: { bar: 2.8, chords: [[38, 50, 57, 62], [38, 50, 58, 62], [36, 48, 55, 63], [37, 49, 57, 64]], strings: 0.04, bright: 2000, up: 0.1, choir: 0.026, drums: 8, pulse: 8 },
  triumph: { bar: 3.6, chords: [[50, 57, 62, 66, 69], [43, 55, 62, 67, 71], [45, 57, 61, 64, 69], [50, 57, 62, 66, 74]], strings: 0.038, bright: 2200, up: 0.3, choir: 0.032, drums: 4, harp: 8 },
};
