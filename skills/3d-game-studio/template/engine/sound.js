// Music and effects made by code when the game loads: nothing to download, nothing to license. Files from assets.json can be used too.
import { Sound as Score, MOODS } from '../film/engine/sound.js';
const EFFECTS = {
  step: [0.35, (s) => s.step(0.01, 0.5)], land: [0.5, (s) => { s.step(0.01, 0.9); s.air(0.01, 0.25, 0.4, [[0, 300], [1, 80]], { type: 'lowpass', up: 0.01, wet: 0.1 }); }], jump: [0.4, (s) => s.air(0.01, 0.25, 0.35, [[0, 300], [1, 900]], { up: 0.05, wet: 0.1 })],
  swing: [0.5, (s) => s.whoosh(0, 0.32, 0.6)], dash: [0.6, (s) => s.whoosh(0, 0.45, 0.7)], hit: [0.6, (s) => { s.drum(0.01, 0.9, 120); s.air(0.005, 0.12, 0.8, [[0, 3200], [1, 300]], { up: 0.004, wet: 0.2 }); }], clang: [1.2, (s) => { s.clash(0.01, 0.7); s.drum(0.01, 0.4, 140); }],
  hurt: [0.6, (s) => { s.drum(0.01, 1, 70); s.air(0.01, 0.2, 0.6, [[0, 700], [1, 120]], { type: 'lowpass', up: 0.01 }); }], boom: [2.2, (s) => s.boom(0.01, 0.9)], fire: [1.6, (s) => s.fire(0.05, 1.1, 0.6)], growl: [1.8, (s) => s.growl(0.02, 1.2, 0.6, 85)], shatter: [1.4, (s) => s.shatter(0.01, 0.6)],
  coin: [0.8, (s) => { s.bell(88, 0.01, 0.35, 0.3); s.bell(93, 0.08, 0.4, 0.5); }], pick: [1.2, (s) => { [74, 78, 81].forEach((m, i) => s.harp(m, 0.01 + i * 0.07, 0.4, 0.8)); }], good: [2.6, (s) => { [62, 66, 69, 74].forEach((m, i) => s.harp(m, 0.01 + i * 0.09, 0.4, 1.8)); s.strings([62, 66, 69], 0.1, 1.2, 0.09, 2000, 0.1); }], bad: [2.4, (s) => { s.strings([50, 53, 56], 0.01, 1.2, 0.12, 700, 0.05); s.drum(0.01, 0.7, 60); }], click: [0.2, (s) => s.bell(84, 0.005, 0.25, 0.1)], tick: [0.4, (s) => s.bell(74, 0.005, 0.4, 0.2)], go: [1, (s) => s.bell(86, 0.005, 0.5, 0.8)], boost: [1.1, (s) => { s.whoosh(0, 0.8, 0.8); s.air(0.02, 0.7, 0.4, [[0, 200], [1, 1600]], { up: 0.2 }); }], crash: [0.9, (s) => { s.drum(0.005, 1, 80); s.air(0.005, 0.35, 0.8, [[0, 1800], [1, 150]], { up: 0.004, q: 0.5 }); }],
};
export class Sounds {
  constructor(game) { this.game = game; this.made = {}; this.loops = {}; this.vol = { all: 0.8, music: 0.7 }; }
  /** Browsers allow sound only after a click: the menu calls this. */
  wake() {
    if (this.game.robot) return;
    if (this.c) return this.c.resume();
    const c = (this.c = new AudioContext()); this.out = c.createGain(); this.musicOut = c.createGain(); this.out.connect(c.destination); this.musicOut.connect(this.out); this.volume();
    (async () => { for (const k of Object.keys(EFFECTS)) await this.make(k); })();
    if (this.wants) { const w = this.wants; this.wants = null; this.music(w); }
  }
  volume() { if (this.out) { this.out.gain.value = this.vol.all; this.musicOut.gain.value = this.vol.music; } }
  hush(on) { if (this.c) on ? this.c.suspend() : this.c.resume(); }
  async make(k) { return (this.made[k] ||= (async () => { const own = this.game.assets[k]?.sound; if (own) return this.c.decodeAudioData(await (await fetch(own)).arrayBuffer()); const [len, f] = EFFECTS[k] || []; if (!f) throw new Error(`No sound '${k}'. There are: ${Object.keys(EFFECTS).join(', ')}, and sounds in assets.json`); const s = new Score(len, 44100); f(s); return trim(await s.c.startRendering()); })()); }
  /** play('hit', { vol, rate, at: a position in the world }) */
  async play(k, { vol = 1, rate = 1, at = null, vary = 0.08 } = {}) {
    if (this.game.robot) { if (!EFFECTS[k] && !this.game.assets[k]?.sound) this.make(k).catch((e) => { throw e; }); return; }
    if (!this.c || this.c.state !== 'running') return;
    const b = await this.make(k), s = this.c.createBufferSource(), g = this.c.createGain(), p = this.c.createStereoPanner(); let pan = 0;
    if (at) { const cam = this.game.camera, d = at.distanceTo(cam.position); vol *= 1 / (1 + (d / 9) ** 1.6); if (vol < 0.01) return; const v = at.clone().project(cam); pan = Math.max(-0.8, Math.min(0.8, v.x * 0.7)) * (v.z > 1 ? -1 : 1); }
    s.buffer = b; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary); g.gain.value = vol; p.pan.value = pan; s.connect(g).connect(p).connect(this.out); s.start();
  }
  /** A sound that goes on, such as an engine or a waterfall. Call it every frame with its volume and rate. */
  loop(id, k, { vol = 1, rate = 1 } = {}) {
    if (!this.c || this.c.state !== 'running') return; let l = this.loops[id];
    if (!l) { l = this.loops[id] = { g: this.c.createGain() }; l.g.gain.value = 0; l.g.connect(this.out); this.make(k).then((b) => { if (l.off) return; l.s = this.c.createBufferSource(); l.s.buffer = b; l.s.loop = true; l.s.connect(l.g); l.s.start(); }); }
    l.g.gain.setTargetAtTime(vol, this.c.currentTime, 0.05); if (l.s) l.s.playbackRate.setTargetAtTime(rate, this.c.currentTime, 0.05);
  }
  quiet() { for (const l of Object.values(this.loops)) { l.off = true; l.s?.stop(); } this.loops = {}; }
  /** music('battle'): a mood that goes round until another one takes over. Or the name of a sound in assets.json. */
  async music(mood) {
    if (mood === this.mood && !this.wants) return; if (mood && !MOODS[mood] && !this.game.assets[mood]?.sound) throw new Error(`No music '${mood}'. Moods: ${Object.keys(MOODS).join(', ')}`);
    this.mood = mood; if (!this.c) { this.wants = mood; return; }
    const old = this.playing; let next = null;
    if (mood) {
      const b = await (this.made['m-' + mood] ||= (async () => { const own = this.game.assets[mood]?.sound; if (own) return this.c.decodeAudioData(await (await fetch(own)).arrayBuffer()); const n = MOODS[mood].bar * 8, tail = 3, s = new Score(n + tail, 32000); s.music(0.02, n, mood); return wrap(await s.c.startRendering(), n, this.c); })());
      if (this.mood !== mood) return;
      const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = b; s.loop = true; g.gain.setValueAtTime(0.0001, this.c.currentTime); g.gain.linearRampToValueAtTime(1, this.c.currentTime + 1.6); s.connect(g).connect(this.musicOut); s.start(); next = { s, g };
    }
    if (old) { old.g.gain.cancelScheduledValues(this.c.currentTime); old.g.gain.setTargetAtTime(0, this.c.currentTime, 0.6); old.s.stop(this.c.currentTime + 3); }
    this.playing = next;
  }
}
const top = (b) => { let t = 1e-4; for (let c = 0; c < b.numberOfChannels; c++) for (const x of b.getChannelData(c)) t = Math.max(t, Math.abs(x)); return t; };
function trim(b) { const k = 0.85 / top(b); for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c), n = d.length; for (let i = 0; i < n; i++) d[i] *= k * Math.min(1, (n - i) / 4000); } return b; }
/** The echo that rings on after the last bar is laid over the first one, so the loop has no seam. */
function wrap(b, n, c) { const r = b.sampleRate, N = Math.floor(n * r), out = c.createBuffer(2, N, r), k = 0.6 / top(b); for (let ch = 0; ch < 2; ch++) { const a = b.getChannelData(ch), o = out.getChannelData(ch); for (let i = 0; i < N; i++) o[i] = a[i] * k; for (let i = N; i < a.length; i++) o[i - N] += a[i] * k; } return out; }
