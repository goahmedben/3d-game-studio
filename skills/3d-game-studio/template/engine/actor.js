// A model in the game: finds which clip is the walk, the attack and the fall, mixes them, and keeps the feet on the ground.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { V, clamp } from './tools.js';

const no = /pose|sit|lie|floor|chair|back|left|right|strafe|start|end|land|stand_?up/i;
const ROLES = { idle: /idle|stand|breath|rest/i, walk: /walk/i, run: /run|sprint|jog|gallop|trot/i, jump: /jump|fall|air/i, attack: /attack|slash|slice|chop|punch|bite|swing|stab/i, hurt: /hit|hurt|damage|react/i, die: /death|die|dead|dying/i, dash: /dodge|roll|dash/i, cheer: /cheer|victory|win|dance|taunt|roar/i, cast: /cast|shoot|throw|spell|fire/i, fly: /fly|flap|glide/i, swim: /swim/i };
const WHITE = new THREE.Color(1, 1, 1);
export class Actor {
  constructor(src, info, { height = info.height || 1.8, length = null, yaw = info.yaw || 0, clips = {}, show = null, hide = null, tint = null, glow = null } = {}) {
    this.g = new THREE.Group(); // place this one
    this.turnable = new THREE.Group();
    this.turnable.rotation.y = (yaw * Math.PI) / 180;
    this.m = SkeletonUtils.clone(src.scene);
    this.turnable.add(this.m); this.g.add(this.turnable);
    this.meshes = []; this.bones = {}; this.skins = [];
    this.m.traverse((o) => {
      if (o.isBone) this.bones[o.userData.name || o.name] = o;
      if (!o.isMesh) return;
      const n = o.userData.name || o.name;
      if ((show && show.all === undefined && src.extras?.has(n) && !show.includes(n)) || hide?.some((h) => (h.test ? h.test(n) : h === n))) { o.visible = false; return; }
      this.meshes.push(o); o.castShadow = o.receiveShadow = true; o.frustumCulled = !o.isSkinnedMesh;
      const own = (m) => { m = m.clone(); if (tint) m.color.multiply(new THREE.Color(...tint)); if (m.map && m.transparent && !(m.opacity < 1)) { m.transparent = false; m.alphaTest = 0.4; m.depthWrite = true; } m.userData.e = m.emissive?.clone(); m.userData.k = m.emissiveIntensity; if (glow?.test?.(n)) { m.emissive.setRGB(...(glow.colour || [1, 0.4, 0.1])); } this.skins.push(m); return m; };
      o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material);
    });
    this.mixer = new THREE.AnimationMixer(this.m); this.all = {}; this.len = {};
    for (const c of src.animations) { const root = src.root; this.all[c.name] = src.still ? src.still.get(c) || (src.still.set(c, inPlace(c, root)), src.still.get(c)) : c; this.len[c.name] = c.duration; }
    this.roles = this.cast({ ...info.clips, ...clips });
    this.layers = []; this.now = null;
    if (this.roles.idle || this.roles.walk) { this.play('idle', { fade: 0 }); this.mixer.update(0.01); }
    // Size: height for people and animals, length for vehicles
    const b = src.box || (src.box = bounds(this)), s = b.getSize(V()), c = b.getCenter(V()), k = length ? length / Math.max(s.x, s.z) : height / s.y;
    this.m.scale.multiplyScalar(k); this.m.position.sub(V(c.x, b.min.y, c.z).multiplyScalar(k)).add(V());
    this.k = k; this.size = s.multiplyScalar(k); this.height = this.size.y; this.src = src;
  }
  cast(own) {
    const names = Object.keys(this.all), out = {};
    for (const [r, re] of Object.entries(ROLES)) {
      const l = names.filter((n) => re.test(n.replace(/^.*\|/, ''))), good = l.filter((n) => !no.test(n)), pick = (good.length ? good : l).sort((a, b) => a.length - b.length);
      if (pick.length) out[r] = r === 'attack' ? pick : pick[0];
    }
    for (const [r, n] of Object.entries(own)) { for (const x of [n].flat()) if (!this.all[x]) throw new Error(`There is no clip '${x}'. This model has: ${names.join(', ')}`); out[r] = n; }
    if (!names.length) return {};
    out.idle ||= names[0];
    out.walk ||= out.run || out.idle; out.run ||= out.walk;
    return out;
  }
  has(role) { return !!this.roles[role] || !!this.all[role]; }
  /** Plays a role ('run') or a clip by its own name. once: play to the end and keep the last pose. */
  play(role, { fade = 0.18, speed = 1, once = false, again = false, from = 0 } = {}) {
    let n = this.roles[role] ?? (this.all[role] ? role : null);
    if (Array.isArray(n)) n = n[0];
    if (!n) return 0;
    if (this.now?.name === n && !again) { this.now.a.timeScale = speed; return this.len[n] / speed; }
    const a = this.mixer.clipAction(this.all[n]);
    a.reset(); a.time = from; a.enabled = true; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); a.clampWhenFinished = once; a.timeScale = speed; a.weight = 1; a.play();
    if (this.now && this.now.a !== a) { if (fade) { a.crossFadeFrom(this.now.a, fade, false); } else this.now.a.stop(); }
    this.now = { name: n, a };
    return this.len[n] / Math.abs(speed);
  }
  /** Walk or run for a speed in metres a second, with the clip in step with the ground. */
  go(speed) {
    if (speed < 0.25) return this.play('idle');
    const w = this.stride('walk'), r = this.stride('run'), run = this.roles.run !== this.roles.walk && speed > (w + r) * 0.5, own = run ? r : w;
    this.play(run ? 'run' : 'walk', { speed: clamp(speed / own, 0.55, 2.2), fade: 0.22 });
  }
  /** Metres a second the clip was made for, measured at the foot that stands on the ground. */
  stride(role) {
    const n = this.roles[role], s = (this.src.stride ||= {});
    if (s[n]) return s[n] * this.k;
    const probe = SkeletonUtils.clone(this.src.scene), mixer = new THREE.AnimationMixer(probe), feet = [], N = 40, L = this.len[n];
    probe.traverse((o) => { if (o.isBone && /foot|ankle|paw|hoof/i.test(o.name) && !/ik|control|target|roll|pole/i.test(o.name)) feet.push(o); });
    let out = role === 'run' ? 3.2 / this.k : 1.4 / this.k;
    if (feet.length) {
      mixer.clipAction(this.all[n]).play();
      const at = Array.from({ length: N + 1 }, (_, i) => { mixer.setTime(((L * i) / N) % L); probe.updateMatrixWorld(true); return feet.map((f) => f.getWorldPosition(V())); }), low = Math.min(...at.flat().map((p) => p.y)), high = Math.max(...at.flat().map((p) => p.y)), v = [];
      for (let i = 0; i < N; i++) feet.forEach((_, f) => { const a = at[i][f], b = at[i + 1][f]; if (a.y < low + (high - low) * 0.18 && b.y < low + (high - low) * 0.18) v.push(Math.hypot(b.x - a.x, b.z - a.z) / (L / N)); });
      v.sort((a, b) => a - b);
      if (v.length > 2 && v[v.length >> 1] * this.k > 0.2) out = v[v.length >> 1];
    }
    s[n] = out;
    return out * this.k;
  }
  /** A short flash, for a blow. */
  flash(colour = WHITE, k = 1) { this.shine = k; this.shineCol = colour; }
  bone(...names) { for (const n of names) { const e = Object.entries(this.bones).find(([b]) => (n.test ? n.test(b) : b === n)); if (e) return e[1]; } return null; }
  /** Puts something in a hand or on a back. */
  hold(o, bone) { const b = typeof bone === 'object' && bone.isBone ? bone : this.bone(bone); if (!b) throw new Error('No bone ' + bone); b.add(o); this.g.updateMatrixWorld(true); const s = b.getWorldScale(V()); o.scale.multiplyScalar(1 / s.x); return o; }
  update(dt) {
    this.mixer.update(dt);
    if (this.shine > 0) { this.shine = Math.max(0, this.shine - dt * 6); for (const m of this.skins) if (m.emissive) { m.emissive.copy(m.userData.e).lerp(this.shineCol, this.shine * 0.8); m.emissiveIntensity = this.shine ? 1 : m.userData.k; } }
  }
  dispose() { this.mixer.stopAllAction(); this.g.removeFromParent(); this.skins.forEach((m) => m.dispose()); }
}
/** Shapes made in code as an actor, until there is a model: new Simple(group). It bobs when it walks. */
export class Simple {
  constructor(g) { this.g = new THREE.Group(); this.in = g; this.g.add(g); this.y = g.position.y; this.roles = {}; this.len = {}; this.skins = []; this.t = 0; this.v = 0; this.tip = 0; this.height = 1.7; this.k = 1; g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material = o.material.clone(); o.material.userData.e = o.material.emissive?.clone(); this.skins.push(o.material); } }); this.now = { a: { timeScale: 1 } }; }
  has() { return false; }
  play(r) { if (r === 'attack' || r === 'cast' || /attack/i.test(r)) this.tip = 1; if (r === 'die') this.down = true; return 0.5; }
  go(v) { this.v = v; }
  flash(c = WHITE, k = 1) { this.shine = k; this.shineCol = c; }
  hold(o) { this.in.add(o); return o; }
  bone() { return this.in; }
  update(dt) { this.t += dt * Math.min(this.v, 8) * 1.9; this.tip = Math.max(0, this.tip - dt * 3.4); this.in.position.y = this.y + Math.abs(Math.sin(this.t)) * 0.07 * Math.min(1, this.v); this.in.rotation.x = this.down ? Math.max(-1.5, this.in.rotation.x - dt * 5) : Math.sin(this.tip * Math.PI) * 0.6 + Math.min(this.v, 8) * 0.015; if (this.shine > 0) { this.shine = Math.max(0, this.shine - dt * 6); for (const m of this.skins) m.emissive?.copy(m.userData.e).lerp(this.shineCol, this.shine * 0.8); } }
  dispose() { this.g.removeFromParent(); }
}
/** Takes the travel out of a clip that walks away: the game moves the figure. */
function inPlace(clip, root) {
  if (!root) return clip;
  const t = clip.tracks.find((x) => x.name === root + '.position');
  if (!t) return clip;
  const v = t.values, n = v.length / 3, d = [0, 1, 2].map((i) => v[(n - 1) * 3 + i] - v[i]), big = Math.hypot(...d);
  if (big < 1e-3) return clip;
  const range = [0, 1, 2].map((i) => { let a = 1e9, b = -1e9; for (let k = 0; k < n; k++) { a = Math.min(a, v[k * 3 + i]); b = Math.max(b, v[k * 3 + i]); } return b - a; }), up = root && 1;
  if (/death|die|lie|sit|fall/i.test(clip.name)) return clip;
  const c = clip.clone(), w = c.tracks.find((x) => x.name === t.name).values;
  for (let k = 0; k < n; k++) for (let i = 0; i < 3; i++) if (range[i] > 0 && Math.abs(d[i]) > range[i] * 0.6 && i !== up) w[k * 3 + i] -= (d[i] * (t.times[k] - t.times[0])) / (t.times[n - 1] - t.times[0]);
  return c;
}
function bounds(a) { a.m.updateMatrixWorld(true); const b = new THREE.Box3(); for (const o of a.meshes) b.expandByObject(o, true); return b; }
/** Once for each loaded file: the bone that carries the body, and the names of loose parts such as weapons. */
export function study(src) {
  const bones = new Set(), names = new Set();
  src.scene.traverse((o) => { if (o.isBone) bones.add(o); if (o.isMesh && !o.isSkinnedMesh) names.add(o.userData.name || o.name); });
  src.extras = bones.size ? names : new Set(); src.still = new Map();
  src.root = [...bones].find((b) => /^(mixamorig:?)?(hips?|pelvis)$/i.test(b.name))?.name || [...bones].find((b) => /hips|pelvis/i.test(b.name) && !/ik|control/i.test(b.name))?.name || null;
  return src;
}
