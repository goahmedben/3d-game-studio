// The game: loads, draws, keeps time, and moves between menu, play, pause and the end.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { V, clamp, damp, seeded, ease } from './tools.js';
import { Input } from './input.js';
import { Solids } from './solids.js';
import { Sky, loadSky } from './sky.js';
import { World } from './world.js';
import { Fx } from './fx.js';
import { Ui, esc } from './ui.js';
import { Sounds } from './sound.js';
import { Actor, study } from './actor.js';

const query = new URLSearchParams(location.search);
export class Game {
  /**
   * name, tagline, controls: [[key, what it does], ...], theme: { main, title, ... }, assets: names from assets.json,
   * build(game): makes one run. Called again for every new run. menu(game, t): moves the camera behind the menu.
   */
  constructor(opt) {
    this.opt = opt; this.robot = query.has('robot'); this.canvas = document.querySelector('canvas') || document.body.appendChild(document.createElement('canvas')); this.canvas.tabIndex = -1;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' }));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(58, 1, 0.1, 3000);
    this.key = 'game-' + (opt.id || opt.name).toLowerCase().replace(/[^a-z0-9]+/g, '-'); this.save = {}; try { if (!this.robot) this.save = JSON.parse(localStorage[this.key] || '{}'); } catch { /* private window */ }
    this.input = new Input(this.canvas, this.robot); this.solids = new Solids(); this.world = new World(this); this.fx = new Fx(this); this.sounds = new Sounds(this); this.low = this.input.touch; this.quality = 1; this.scale = 1;
    this.ui = new Ui(this, opt); this.assets = {}; this.list = {}; this.state = 'load'; this.time = 0; this.things = []; this.shake = 0; this.stop = 0; this.slow = 1; this.log = []; this.focus = V(); this.speedNow = 0;
    const T = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.low ? 0 : 2 }), c = (this.composer = new EffectComposer(r, T));
    c.addPass(new RenderPass(this.scene, this.camera)); c.addPass((this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), opt.bloom ?? 0.32, 0.55, 1)));
    c.addPass((this.lens = new ShaderPass({ uniforms: { tDiffuse: { value: null }, rush: { value: 0 }, warm: { value: 0 }, fade: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D tDiffuse;uniform float rush,warm,fade;void main(){vec2 d=u-.5;float r=dot(d,d);vec3 c=texture2D(tDiffuse,u).rgb;if(rush>.01){vec3 s=c;for(int i=1;i<6;i++)s+=texture2D(tDiffuse,u-d*rush*r*float(i)*.12).rgb;c=s/6.;}float l=dot(c,vec3(.3,.6,.1));c=max(mix(vec3(l),c,1.16),0.);c=.2*pow(c/.2,vec3(1.17));c*=1.-r*.72;c=mix(c,c*vec3(1.2,.8,.7),warm);gl_FragColor=vec4(c*(1.-fade),1.);}' })));
    c.addPass(new OutputPass());
    addEventListener('resize', () => this.resize()); this.resize();
    addEventListener('keydown', (e) => { if (e.code === 'Escape' && this.state === 'pause') this.resume(); else if ((e.code === 'Escape' || e.code === 'KeyP') && this.state === 'play') this.pause(); });
    this.input.onPause = () => (this.state === 'play' ? this.pause() : this.state === 'pause' && this.resume());
    if (!this.robot) { document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(); this.sounds.hush(true); } else this.sounds.hush(false); }); document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && this.state === 'play' && this.input.lock && !this.input.touch) this.pause(); }); }
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.pause(); }); this.canvas.addEventListener('webglcontextrestored', () => this.resize());
  }
  resize() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, this.low ? 1.25 : 1.5) * this.scale; this.renderer.setPixelRatio(d); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(d); this.composer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  applySettings() { const s = this.save, p = s.picture || 'auto'; this.sounds.vol = { all: s.all ?? 0.8, music: s.music ?? 0.7 }; this.sounds.volume(); this.input.speed = s.look ?? 1; if (p !== 'auto') { this.scale = { low: 0.6, medium: 0.8, high: 1 }[p]; this.quality = { low: 0.2, medium: 0.7, high: 1 }[p]; this.resize(); } this.bloom.enabled = p !== 'low'; }
  keep() { try { if (!this.robot) localStorage[this.key] = JSON.stringify(this.save); } catch { /* private window */ } }
  async load() {
    const p = this.ui.page('load', `<h2>${esc(this.opt.name)}</h2><i></i>`), bar = p.querySelector('i'); this.list = await (await fetch('assets.json')).json();
    const names = this.opt.assets || Object.keys(this.list), gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader(); let n = 0;
    await Promise.all(names.map(async (k) => {
      const a = this.list[k], o = (this.assets[k] = {}); if (!a) throw new Error(`'${k}' is not in assets.json`);
      if (a.file) { o.model = study(await gl.loadAsync(a.file)); o.info = a; }
      if (a.sky) { o.sky = await loadSky(a.sky); if (a.picture) { o.picture = await tl.loadAsync(a.picture); o.picture.mapping = THREE.EquirectangularReflectionMapping; o.picture.colorSpace = THREE.SRGBColorSpace; } }
      if (a.ground) { o.ground = await tl.loadAsync(a.ground); o.ground.wrapS = o.ground.wrapT = THREE.RepeatWrapping; o.ground.colorSpace = THREE.SRGBColorSpace; o.ground.anisotropy = 8; }
      if (a.sound) o.sound = a.sound; if (a.video) o.video = a.video;
      bar.style.setProperty('--v', ++n / names.length);
    }));
    this.sky = new Sky(this);
  }
  /** Starts everything. The last line of src/game.js. */
  async start() {
    try {
      await this.load(); this.applySettings(); this.make(); this.home();
      if (this.robot) { this.hook(); return; }
      let was = performance.now(); const tick = (now) => { requestAnimationFrame(tick); const dt = Math.min(0.05, (now - was) / 1000); was = now; if (document.hidden) return; this.step(dt); this.draw(); this.adapt(dt); }; requestAnimationFrame(tick);
    } catch (e) { console.error(e); window.failed = String(e.stack || e); this.ui.page('veil', `<h2>The game could not start</h2><p>${esc(e.message)}</p>`, [['Try again', () => location.reload()]]); }
  }
  /** One run of the game, from nothing. */
  make() {
    for (const t of this.things) t.dispose?.(); this.things = []; this.world.reset(); this.fx.reset(); this.ui.clear(); this.sounds.quiet(); this.player = null; this.run = {}; this.time = 0; this.late = []; this.shake = this.stop = 0; this.slow = 1; this.over = null; this.film = null; this.target = null; this.lens.uniforms.fade.value = 0;
    this.chance = seeded(this.robot ? +query.get('seed') || 1 : (Math.random() * 1e9) | 0);
    this.sky.set('noon'); this.opt.build(this);
  }
  // ---- pages
  home() {
    this.state = 'menu'; document.body.classList.remove('playing'); this.input.active = false; document.exitPointerLock?.(); this.sounds.music(this.opt.menuMusic ?? 'wonder');
    const film = this.opt.film && this.assets[this.opt.film]?.video, keys = (this.opt.controls || []).map(([k, t]) => `<b>${esc(k)}</b><span>${esc(t)}</span>`).join('');
    this.ui.page('menu', `<h1>${esc(this.opt.name)}</h1><p>${esc(this.opt.tagline || '')}</p>${this.save.best !== undefined ? `<p>Best: ${esc(this.opt.best?.(this.save.best) ?? this.save.best)}</p>` : ''}`, [['Play', async () => { if (film && !this.save.seen) { this.save.seen = 1; this.keep(); await this.watch(film); } this.begin(); }], ...(film ? [['Watch the film', async () => { await this.watch(film); this.home(); }]] : []), ['How to play', () => this.ui.page('veil', `<h2>How to play</h2><div class="keys">${keys}</div>`, [['Back', () => this.home()]])], ['Settings', () => this.ui.settings(() => this.home())], ['Credits', () => this.ui.credits(() => this.home())]]);
  }
  begin() { if (this.time || this.over) this.make(); this.ui.shut(); this.state = 'play'; document.body.classList.add('playing'); this.input.active = true; this.input.done(); this.input.lock = !!this.player?.mouse; this.canvas.focus(); this.input.grab(); this.input.pads(this.opt.touch || [['attack', 'Hit'], ['jump', 'Jump'], ['dash', 'Dodge']]); this.sounds.music(this.opt.music ?? 'chase'); this.opt.begin?.(this); }
  pause() { if (this.state !== 'play' || this.robot) return; this.state = 'pause'; this.input.active = false; document.body.classList.remove('playing'); document.exitPointerLock?.(); this.ui.page('veil', '<h2>Paused</h2>', [['Go on', () => this.resume()], ['Start again', () => { this.make(); this.begin(); }], ['Settings', () => this.ui.settings(() => { this.state = 'play'; this.pause(); })], ['Leave', () => { this.make(); this.home(); }]]); }
  resume() { this.ui.shut(); this.state = 'play'; document.body.classList.add('playing'); this.input.active = true; this.input.done(); this.canvas.focus(); this.input.grab(); }
  /** The end of a run. lines: [[name, value], ...]. score: kept if it is the best (lower is better with `least`). */
  finish(won, { title = won ? 'You did it' : 'You fell', text = '', lines = [], score, least = false } = {}) {
    if (this.over) return; this.over = won ? 'won' : 'lost'; this.log.push([this.time, won ? 'won' : 'lost']); const best = this.save.best, top = score !== undefined && won && (best === undefined || (least ? score < best : score > best)); if (top) { this.save.best = score; this.keep(); }
    this.sounds.music(won ? 'triumph' : 'sorrow'); this.sounds.play(won ? 'good' : 'bad');
    this.after(won ? 1.8 : 1.4, () => { this.state = 'end'; this.input.active = false; document.body.classList.remove('playing'); document.exitPointerLock?.(); this.ui.page('veil', `<h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}${top && best !== undefined ? '<p><b>New best!</b></p>' : ''}<div class="stats">${lines.map(([a, b]) => `<span>${esc(a)}</span><b>${esc(b)}</b>`).join('')}</div>`, [[won ? 'Play again' : 'Try again', () => { this.make(); this.begin(); }], ['Menu', () => { this.make(); this.home(); }]]); });
  }
  /** Plays a film from assets.json over the game. It can be skipped, and the game goes on if the file is missing. */
  watch(src) { this.sounds.music(null); return new Promise((done) => { const v = document.createElement('video'), b = document.createElement('button'); let over = false; const end = () => { if (over) return; over = true; removeEventListener('keydown', key, true); v.remove(); b.remove(); done(); }, key = (e) => { if (['Escape', 'Enter', 'Space'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); end(); } }; b.textContent = 'Skip'; b.onclick = end; b.style.cssText = 'position:fixed;right:22px;top:20px;z-index:21'; Object.assign(v, { src, playsInline: true, volume: this.sounds.vol.all, onended: end, onerror: end }); v.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:contain;background:#000;z-index:20'; addEventListener('keydown', key, true); document.body.append(v, b); v.play().catch(end); }); }
  // ---- what a game is made of
  /** A model from assets.json as a living figure or a thing. Options: height or length in metres, clips, show, hide, tint. */
  actor(name, o = {}) { const a = this.assets[name]; if (!a?.model) throw new Error(`'${name}' is not a model in assets.json`); const x = new Actor(a.model, a.info, o); this.scene.add(x.g); return x; }
  /** Anything with update(dt). It leaves when `gone` is true. */
  add(t) { this.things.push(t); return t; }
  /** Do something in s seconds of play. */
  after(s, f) { this.late.push({ t: s, f }); }
  each(kind) { return this.things.filter((t) => t.kind === kind && !t.gone); }
  note(t) { this.log.push([this.time, t]); }
  /** A thing to walk into: pickup(mesh or model name, position, what happens). Turns and floats. */
  pickup(what, p, on, { r = 1.1, height = 0.7, bob = 0.12, spin = 1.6, glow = null, kind = 'pickup' } = {}) {
    const m = typeof what === 'string' ? this.actor(what, { height }).g : what; this.scene.add(m); m.position.copy(p); m.traverse((o) => { o.castShadow = true; });
    return this.add({ kind, pos: p, m, t: this.chance() * 6, update: function (dt) { const G = this.game; this.t += dt; m.position.y = p.y + Math.sin(this.t * 2.2) * bob; m.rotation.y += spin * dt; if (glow && G.chance() < dt * 5) G.fx.one(m.position, V((G.chance() - 0.5) * 0.5, 0.7, (G.chance() - 0.5) * 0.5), { colour: glow, size: 0.09, life: 0.9, fall: 0, slow: 0.5 }); const me = G.player; if (me && !me.dead && Math.hypot(me.pos.x - p.x, me.pos.z - p.z) < r + (me.r || 0.4) && Math.abs(me.pos.y - p.y) < 1.9 + (me.r || 0)) { this.gone = true; m.removeFromParent(); on(this); } }, game: this, dispose: () => m.removeFromParent() });
  }
  /** Calls `on` once when the player comes within r of a place. */
  zone(p, r, on, { again = false } = {}) { const z = this.add({ kind: 'zone', pos: p, r, update: () => { const me = this.player; if (me && !me.dead && Math.hypot(me.pos.x - p.x, me.pos.z - p.z) < r && Math.abs(me.pos.y - p.y) < Math.max(3, r)) { if (!z.in) { z.in = true; if (!again) z.gone = true; on(); } } else z.in = false; } }); return z; }
  /** Strikes everything of another side in front of `who`. Returns how many were hit. */
  strike(who, { range = 1.9, arc = 2, damage = 1, push = 4, up = 0 } = {}) {
    let n = 0; const dir = V(Math.sin(who.yaw), 0, Math.cos(who.yaw));
    for (const t of [...this.things]) { if (t.hp === undefined || t.dead || t.side === who.side || t === who) continue; const d = V().subVectors(t.pos, who.pos), h = Math.abs(d.y); d.y = 0; const l = d.length(); if (l > range + (t.r || 0.4) || h > 2.2 + (t.h || 0) * 0.3) continue; if (l > 0.7 && d.normalize().dot(dir) < Math.cos(arc / 2)) continue; if (t.hurt(damage, l > 0.01 ? d : dir, push, who, up)) n++; }
    return n;
  }
  kick(k) { this.shake = Math.min(1.2, this.shake + k); }
  hold(s) { this.stop = Math.max(this.stop, s); }
  /** A moment with the camera taken over: look(t, camera) for s seconds, then `then`. */
  cut(s, look, then) { this.film = { t: 0, s, look, then }; }
  // ---- time
  step(dt) {
    this.input.read(dt); const real = dt;
    if (this.state === 'play') {
      if (this.stop > 0) { this.stop -= dt; dt = dt * 0.05; } dt *= this.slow;
      const n = Math.max(1, Math.ceil(dt / 0.021)); for (let i = 0; i < n; i++) this.live(dt / n, i === 0);
      this.input.done();
    } else if (this.state === 'menu' || this.state === 'end') { this.idle = (this.idle || 0) + dt; for (const t of this.things) t.rest?.(dt); this.fx.update(dt); if (this.state === 'menu') this.opt.menu?.(this, this.idle, dt); }
    const at = this.player && this.state !== 'menu' ? this.player.pos : this.focus; this.world.update(this.state === 'pause' ? 0 : dt, at, this.camera.position, this.state === 'menu' ? 8 : this.film ? 4 : 0); this.sky.update(this.time + (this.idle || 0), at); this.ui.update(this.state === 'pause' ? 0 : real);
  }
  live(dt) {
    this.time += dt; this.solids.tick(dt);
    for (const l of this.late) l.t -= dt; const due = this.late.filter((l) => l.t <= 0); this.late = this.late.filter((l) => l.t > 0); due.forEach((l) => l.f());
    for (const t of [...this.things]) if (!t.gone) t.update?.(dt, this); this.things = this.things.filter((t) => { if (t.gone) t.dispose?.(); return !t.gone; });
    this.opt.update?.(this, dt); this.fx.update(dt); const c = this.camera, me = this.player;
    if (this.film) { const f = this.film; f.t += dt; f.look(f.t, c, ease(clamp(f.t / f.s, 0, 1))); if (f.t >= f.s || (f.t > 0.5 && this.input.hit('jump'))) { this.film = null; f.then?.(); } } else me?.camera?.(dt, c);
    this.shake = Math.max(0, this.shake - dt * 1.9); if (this.shake) { const k = this.shake ** 2 * 0.35, t = this.time * 31; c.position.x += Math.sin(t * 1.1) * k; c.position.y += Math.sin(t * 1.37 + 2) * k; c.rotation.z += Math.sin(t * 0.9 + 1) * k * 0.09; }
    this.lens.uniforms.rush.value = damp(this.lens.uniforms.rush.value, this.speedNow, 5, dt);
  }
  draw() { this.renderer.info.reset(); this.composer.render(); }
  /** Lowers the resolution on slow computers and raises it again on fast ones. */
  adapt(dt) { if ((this.save.picture || 'auto') !== 'auto' || this.state === 'pause') return; const a = (this.pace ||= { n: 0, t: 0 }); a.n++; a.t += dt; if (a.t < 1.5) return; const ms = (a.t / a.n) * 1000; a.n = a.t = 0; const was = this.scale; if (ms > 21) this.scale = Math.max(0.55, this.scale - (ms > 32 ? 0.15 : 0.08)); else if (ms < 17.4 && this.scale < 1) this.scale = Math.min(1, this.scale + 0.03); this.quality = this.scale; if (Math.abs(this.scale - was) > 0.01) this.resize(); }
  /** What "studio.js play" uses. */
  hook() {
    const W = innerWidth, H = innerHeight, stuck = []; let from = null, still = 0;
    window.robot = {
      begin: () => { this.begin(); this.step(1 / 60); }, menu: () => { for (let i = 0; i < 30; i++) this.step(1 / 30); this.draw(); }, draw: () => { this.draw(); },
      run: (s) => { for (let i = 0; i < Math.round(s * 60) && this.state !== 'end'; i++) { this.input.bot = (!this.film && !this.over && (this.opt.robot?.(this) || this.player?.pilot?.(1 / 60))) || {}; this.step(1 / 60); const p = this.player?.pos; if (p && !this.over && !this.film && !this.player.dead) { if (!from || from.distanceTo(p) > 1.6 || this.player.busy) { from = p.clone(); still = 0; } else if ((still += 1 / 60) > 9) { stuck.push([this.time, p.x, p.y, p.z]); still = 0; if (stuck.length > 8) return this.report(stuck); } } } return this.report(stuck); },
      speed: () => { this.renderer.setPixelRatio(1); const gl = this.renderer.getContext(), px = new Uint8Array(4), one = () => { this.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; this.renderer.setSize(1280, 720, false); this.composer.setPixelRatio(1); this.composer.setSize(1280, 720); for (let i = 0; i < 12; i++) one(); const t = performance.now(); for (let i = 0; i < 40; i++) one(); const ms = (performance.now() - t) / 40, o = { ms, calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles }; this.resize(); return o; }, W, H, game: this,
    };
  }
  report(stuck) { return { time: this.time, over: this.state === 'end' ? this.over : null, log: this.log.slice(-40), stuck }; }
}
