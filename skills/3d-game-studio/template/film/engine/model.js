// Any rigged GLB as an actor. Everything is posed from the time alone, so any frame can be drawn on its own.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { V, clamp } from './tools.js';

const PARTS = { head: /head/i, neck: /neck/i, spine: /spine|chest|torso|body/i, tail: /tail/i };
const plain = (n) => n.replace(/^mixamorig[:_]?\d*:?/i, '').replace(/^.*[|:]/, '');
/** Bones by clean names. Sketchfab adds a number to every name ("Hips_01", "neck_02.15"), different in each file: take it off when all bones have one. */
export function boneNames(scene) {
  const l = [];
  scene.traverse((o) => { if (o.isBone) l.push([plain(o.userData.name || o.name), o]); });
  const real = l.filter(([n]) => !/^_?root/i.test(n));
  for (const tail of [/\.\d+$/, /_\d+$/]) if (real.length > 3 && real.every(([n]) => tail.test(n)) && new Set(real.map(([n]) => n.replace(tail, ''))).size === real.length) return new Map(l.map(([n, o]) => [n.replace(tail, ''), o]));
  return new Map(l);
}
const Q = new THREE.Quaternion(), E = new THREE.Euler(), UP = V(0, 1, 0);

/** Stone, ice or ash: a front crosses the figure and leaves another material behind it. */
function transformable(m, u) {
  const old = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    old?.call(m, s, r);
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 rest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nrest = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nprecision highp sampler3D; varying vec3 rest; uniform float front, k0, k1, edge; uniform vec3 along, tint; uniform sampler3D N3; float turned = 0., rim = 0.;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float size = abs(k1 - k0), q = (dot(rest, along) - k0) / (k1 - k0), n = texture(N3, rest * (3. / size)).r - .5, e = front * 1.5 - .25 - q + n * .35;
        turned = smoothstep(0., .05, e); rim = smoothstep(-.1, 0., e) * (1. - smoothstep(0., .16, e)) * step(.001, front) * step(front, .999);
        float lum = dot(diffuseColor.rgb, vec3(.3, .6, .1));
        diffuseColor.rgb = mix(diffuseColor.rgb, tint * (.6 + lum * 1.5) * (.7 + .6 * texture(N3, rest * (14. / size)).g), turned);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .88, turned);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - turned;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = totalEmissiveRadiance * (1. - turned) + vec3(.22, .75, 1.7) * rim * edge;');
  };
  m.customProgramCacheKey = () => 'turns';
}

export class Model {
  /**
   * `src` a loaded GLB. `size` metres (or any unit you keep to), measured `by` 'height' or 'length'.
   * `yaw` degrees that make the model face +Z. `steady` as in steady(). `tint` multiplies the colours.
   */
  constructor(src, N3, { size = 1.8, by = 'height', yaw = 0, steady = null, tint = null, matte = false, keepTravel = false, show = null, hide = null } = {}) {
    this.g = new THREE.Group();
    this.m = SkeletonUtils.clone(src.scene);
    this.inner = new THREE.Group();
    this.inner.rotation.y = (yaw * Math.PI) / 180;
    this.inner.add(this.m);
    this.g.add(this.inner);
    this.bones = {};
    this.meshes = [];
    this.saved = new Map();
    this.keepTravel = keepTravel;
    this.u = { front: { value: 0 }, k0: { value: 0 }, k1: { value: 1 }, edge: { value: 1 }, along: { value: V(0, 1, 0) }, tint: { value: V(0.46, 0.465, 0.47) }, N3: { value: N3 } };
    this.m.traverse((o) => {
      if (!o.isMesh) return;
      // Weapons and hats that hang on a figure as loose parts: only those in `show`
      const part = o.userData.name || o.name;
      if ((show && !o.isSkinnedMesh && !show.includes(part)) || hide?.includes(part)) { o.visible = false; return; }
      this.meshes.push(o);
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false; // a skinned mesh keeps the bounds of its rest pose, and vanishes at the edge of the picture
      const dress = (m) => {
        m = m.clone();
        // Half-transparent hair, leaves and wings cannot be sorted: cut them out instead
        if (m.transparent && m.map && !(m.opacity < 1)) Object.assign(m, { transparent: false, alphaTest: 0.4, depthWrite: true });
        if (matte) Object.assign(m, { metalness: 0, roughness: 0.85 });
        if (tint) m.color?.multiply(new THREE.Color(...tint));
        if (m.isMeshStandardMaterial) transformable(m, this.u);
        return m;
      };
      o.material = Array.isArray(o.material) ? o.material.map(dress) : dress(o.material);
    });
    this.bones = Object.fromEntries(boneNames(this.m));
    this.mixer = new THREE.AnimationMixer(this.m);
    this.clips = {};
    this.length = {};
    for (const c of src.animations) this.addClip(c.name || 'clip' + Object.keys(this.clips).length, c);
    this.root = this.findRoot();
    this.steadyParts = null;
    this.pose(Object.keys(this.clips)[0], 0);
    this.hips = this.root?.position.clone();
    this.by = by;
    this.fit(size, by);
    if (steady) this.steady(steady);
  }
  findRoot() {
    const all = Object.entries(this.bones), named = (r) => all.find(([n]) => r.test(n))?.[1];
    return named(/^(hips?|pelvis)$/i) || named(/hips|pelvis/i) || named(/root/i) || all[0]?.[1] || null;
  }
  box() {
    this.g.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(this.m, true);
  }
  fit(size, by) {
    const b = this.box(), s = b.getSize(V());
    this.m.scale.multiplyScalar(size / (by === 'length' ? Math.max(s.x, s.y, s.z) : s.y));
    const c = this.box(), mid = c.getCenter(V());
    // Feet on the ground for walkers, middle of the body for anything measured by length (flyers, vehicles)
    const off = this.inner.worldToLocal(V(mid.x, by === 'length' ? mid.y : c.min.y, mid.z));
    this.m.position.sub(off);
    this.home = this.m.position.clone();
    this.size = this.box().getSize(V());
    const g = new THREE.Box3();
    this.meshes.forEach((o) => { o.geometry.computeBoundingBox(); g.union(o.geometry.boundingBox); });
    this.shape = g;
    const d = g.getSize(V());
    this.front(d.x > d.y && d.x > d.z ? 'x' : d.y > d.z ? 'y' : 'z');
  }
  front(axis, back = false) {
    this.u.along.value.set(+(axis === 'x'), +(axis === 'y'), +(axis === 'z'));
    this.u.k0.value = (back ? this.shape.max : this.shape.min)[axis];
    this.u.k1.value = (back ? this.shape.min : this.shape.max)[axis];
  }
  addClip(name, clip) {
    const a = (this.clips[name] = this.mixer.clipAction(clip));
    a.play();
    a.weight = 0;
    this.length[name] = clip.duration;
  }
  /** Takes the turns of another model's clip, for skeletons whose bones have the same names (all Mixamo figures do). */
  borrow(name, src, clip = 0) {
    const from = src.animations[clip], tracks = [], theirs = new Map([...boneNames(src.scene)].map(([n, b]) => [b.name, n]));
    for (const t of from.tracks) {
      const i = t.name.lastIndexOf('.'), to = this.bones[theirs.get(t.name.slice(0, i))];
      if (!to || t.name.slice(i + 1) !== 'quaternion') continue;
      const c = t.clone();
      c.name = to.name + '.quaternion';
      tracks.push(c);
    }
    if (!tracks.length) throw new Error(`borrow('${name}'): the two skeletons share no bone names`);
    this.addClip(name, new THREE.AnimationClip(name, from.duration, tracks));
    (this.borrowed ||= new Set()).add(name);
  }
  /** Puts back the bones that turn() and steady() moved: the mixer only rewrites a bone when its clip changes it. */
  undo() {
    for (const [b, q] of this.saved) b.quaternion.copy(q);
    this.saved.clear();
  }
  save(b) { if (!this.saved.has(b)) this.saved.set(b, b.quaternion.clone()); }
  /** The figure at `time` seconds of `clip`, optionally mixed with a second clip by `w`. */
  pose(clip, time = 0, clip2 = null, time2 = 0, w = 0) {
    this.undo();
    if (clip && !this.clips[clip]) throw new Error(`No clip '${clip}'. This model has: ${Object.keys(this.clips).join(', ') || 'none'}`);
    for (const k in this.clips) {
      const a = this.clips[k], L = this.length[k] || 1;
      a.weight = k === clip ? 1 - w : k === clip2 ? w : 0;
      a.enabled = a.weight > 0;
      a.time = (((k === clip ? time : time2) % L) + L) % L;
    }
    this.mixer.update(0);
    this.settle(clip);
    if (this.home && !this.keepTravel) this.stay(clip, time);
    if (this.steadyParts) this.calm(clip, w);
    return this;
  }
  /**
   * Clips of one file often stand in different places, and many walk away. Take that out and keep the sway, so place() decides
   * where the figure is: walkers keep their feet at y = 0, anything measured by length turns about the middle of its body.
   */
  stay(clip, time) {
    if (!this.root || !clip) return;
    this.drifts ||= {};
    this.middles ||= {};
    const a = this.clips[clip], L = this.length[clip] || 1;
    if (!this.drifts[clip]) {
      const t = a.time, others = Object.values(this.clips).map((x) => [x, x.weight, x.enabled]), mean = V(), n = 24;
      others.forEach(([x]) => { x.weight = +(x === a); x.enabled = x === a; });
      this.m.position.copy(this.home);
      const at = (x) => { a.time = x; this.mixer.update(0); this.settle(clip); this.g.updateMatrixWorld(true); return this.inner.worldToLocal(this.root.getWorldPosition(V())); };
      const first = at(0), drift = at(L * 0.999).sub(first).setY(0);
      for (let i = 0; i < n; i++) mean.add(at((L * i) / n).addScaledVector(drift, -i / n));
      mean.divideScalar(n);
      this.drifts[clip] = drift;
      this.middles[clip] = this.by === 'length' ? mean : mean.setY(0);
      others.forEach(([x, w, e]) => { x.weight = w; x.enabled = e; });
      a.time = t;
      this.mixer.update(0);
      this.settle(clip);
    }
    const k = (((time % L) + L) % L) / L;
    this.m.position.copy(this.home).sub(this.middles[clip]).addScaledVector(this.drifts[clip], -k);
  }
  /** A borrowed clip has no height for the hips: use the height they had in the figure's own clip. */
  settle(clip) { if (this.hips && this.borrowed?.has(clip)) this.root.position.copy(this.hips); }
  /**
   * Keeps only part of the swing of whole body parts, around their average pose in each clip.
   * steady({ head: 0.2, neck: 0.2, spine: 0.5, tail: 0.5 }) keeps a fifth of the head's movement. Any other key is a pattern for bone names.
   */
  steady(parts) {
    this.steadyParts = parts;
    this.average = {};
    return this;
  }
  calm(clip, w) {
    if (!clip) return;
    if (!this.average[clip]) {
      const list = [];
      for (const n in this.bones) for (const p in this.steadyParts) if ((PARTS[p] || new RegExp(p, 'i')).test(n)) { list.push({ b: this.bones[n], keep: this.steadyParts[p], q: new THREE.Quaternion(0, 0, 0, 0) }); break; }
      const a = this.clips[clip], t = a.time, now = Object.values(this.clips).map((x) => [x, x.weight, x.enabled]);
      now.forEach(([x]) => { x.weight = +(x === a); x.enabled = x === a; });
      for (let i = 0; i < 48; i++) {
        a.time = (this.length[clip] * i) / 48;
        this.mixer.update(0);
        for (const { b, q } of list) {
          const c = b.quaternion, s = q.dot(c) < 0 ? -1 : 1;
          q.set(q.x + c.x * s, q.y + c.y * s, q.z + c.z * s, q.w + c.w * s);
        }
      }
      list.forEach((x) => x.q.normalize());
      now.forEach(([x, k, e]) => { x.weight = k; x.enabled = e; });
      a.time = t;
      this.mixer.update(0);
      this.average[clip] = list;
    }
    for (const { b, keep, q } of this.average[clip]) {
      this.save(b);
      b.quaternion.slerp(q, (1 - keep) * (1 - w));
    }
  }
  bone(name) {
    const b = this.bones[name] || Object.values(this.bones).find((x) => x.name === name);
    if (!b) throw new Error(`No bone '${name}'. Run "inspect" to list them.`);
    return b;
  }
  /** Adds a turn (radians) to one bone on top of the clip, in the bone's own axes. Undone by the next pose(). */
  turn(name, x = 0, y = 0, z = 0) {
    const b = this.bone(name);
    this.save(b);
    b.quaternion.multiply(Q.setFromEuler(E.set(x, y, z)));
    return this;
  }
  /** Turns a bone about axes of the figure: `nod` down, `side` to its left, `tilt`. No need to know how the bone is built. */
  aim(name, { nod = 0, side = 0, tilt = 0 } = {}) {
    const b = this.bone(name);
    this.save(b);
    this.g.updateMatrixWorld(true);
    const body = this.g.getWorldQuaternion(new THREE.Quaternion()), parent = b.parent.getWorldQuaternion(new THREE.Quaternion());
    const turn = body.clone().multiply(Q.setFromEuler(E.set(nod, side, tilt, 'YXZ'))).multiply(body.clone().invert());
    b.quaternion.premultiply(parent.clone().invert().multiply(turn).multiply(parent));
    return this;
  }
  /** Shares one aim over a chain of bones, so a neck bends and does not break. */
  aimChain(names, a) {
    const n = names.length;
    for (const x of names) this.aim(x, { nod: (a.nod || 0) / n, side: (a.side || 0) / n, tilt: (a.tilt || 0) / n });
    return this;
  }
  /** Hangs a thing made in metres on a bone: a sword on 'handslot.r'. */
  hold(o, name) {
    const b = this.bone(name);
    b.add(o);
    this.g.updateMatrixWorld(true);
    o.scale.multiplyScalar(1 / b.getWorldScale(V()).x);
    return o;
  }
  /** Where a bone is, in the world, with an optional offset in the bone's own axes. */
  where(name, x = 0, y = 0, z = 0) {
    this.g.updateMatrixWorld(true);
    return this.bone(name).localToWorld(V(x, y, z));
  }
  /** Position and direction. Facing +Z at yaw 0; pitch lifts the nose; roll leans. */
  place(p, yaw = 0, pitch = 0, roll = 0) {
    this.g.position.copy(p);
    this.g.rotation.set(-pitch, yaw, roll, 'YXZ');
    this.g.updateMatrixWorld(true);
    return this;
  }
  /** Follows a path (0 to 1) at an even speed, nose along it, leaning into the turns. Returns the position. */
  along(curve, u, lean = 1, roll = 0) {
    const at = (k) => curve.getTangentAt(clamp(k, 0.001, 0.999), V()), p = curve.getPointAt(clamp(u, 0, 1), V()), t = at(u), a = at(u - 0.03), b = at(u + 0.03);
    const bend = Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z);
    this.place(p, Math.atan2(t.x, t.z), Math.asin(clamp(t.y, -1, 1)), clamp(bend * 4 * lean, -1.2, 1.2) + roll);
    return p;
  }
  /** Seats this figure on another one: follows `bone` of `mount`, upright on its back. */
  ride(mount, bone, { up = 0, forward = 0, sway = 1, t = 0 } = {}) {
    const p = mount.where(bone);
    this.g.quaternion.copy(mount.g.getWorldQuaternion(new THREE.Quaternion()));
    this.g.position.copy(p).add(V(0, up, forward).applyQuaternion(this.g.quaternion));
    this.g.rotateX(0.06 * Math.sin(t * 3.7) * sway);
    this.g.rotateZ(0.04 * Math.sin(t * 2.3) * sway);
    this.g.updateMatrixWorld(true);
  }
  /** Turns the figure to stone (or anything: `colour`) from one end to the other, `k` 0 to 1. `glow` lights the edge. The front runs along the longest side unless `axis` names one of the file's own axes. */
  petrify(k, { glow = 1.6, colour = null, axis = null, back = false } = {}) {
    if (axis) this.front(axis, back);
    this.u.front.value = k;
    this.u.edge.value = glow;
    if (colour) this.u.tint.value.set(...colour);
  }
}
export { UP, PARTS };
