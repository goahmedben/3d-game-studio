// Looks at a model before it is cast: what it holds, how it moves, and what is wrong with the movement.
import * as THREE from 'three';
import { open } from './page.js';
import { Model, PARTS } from './model.js';
import { V } from './tools.js';

const deg = (r) => Math.round((r * 180) / Math.PI);

/** How far each part turns away from its average during a clip, how it repeats, and how far it walks. */
function measure(m, clip, N = 96) {
  const L = m.length[clip], bones = Object.entries(m.bones), root = m.root, turns = {}, places = {}, tmp = new THREE.Quaternion();
  for (const [n] of bones) { turns[n] = []; places[n] = []; }
  for (let i = 0; i < N; i++) {
    m.pose(clip, (L * i) / N);
    m.g.updateMatrixWorld(true);
    const r = root.getWorldPosition(V());
    for (const [n, b] of bones) { turns[n].push(b.getWorldQuaternion(tmp).clone()); places[n].push(b.getWorldPosition(V()).sub(r)); }
  }
  const swing = {};
  for (const p in PARTS) {
    let most = 0;
    for (const [n] of bones) if (PARTS[p].test(n)) {
      const a = new THREE.Quaternion(0, 0, 0, 0);
      for (const q of turns[n]) { const s = a.dot(q) < 0 ? -1 : 1; a.set(a.x + q.x * s, a.y + q.y * s, a.z + q.z * s, a.w + q.w * s); }
      a.normalize();
      const off = turns[n].map((q) => q.angleTo(a));
      most = Math.max(most, Math.max(...off) * 2);
    }
    if (most) swing[p] = deg(most);
  }
  // The bone that travels most up and down gives the beat: a wing tip, a foot
  let lead = null, range = 0;
  for (const [n] of bones) { const y = places[n].map((p) => p.y), d = Math.max(...y) - Math.min(...y); if (d > range) { range = d; lead = n; } }
  const beat = {};
  if (lead) {
    const y = places[lead].map((p) => p.y), mean = y.reduce((a, b) => a + b) / N, z = y.map((v) => v - mean), power = z.reduce((a, v) => a + v * v, 0) || 1;
    const same = (k) => z.reduce((a, v, i) => a + v * z[(i + k) % N], 0) / power;
    let best = N;
    for (let k = 4; k <= N / 2; k++) if (same(k) > 0.85 && same(k) >= same(k - 1) && same(k) >= same(k + 1)) { best = k; break; }
    const top = y.slice(0, best).indexOf(Math.max(...y.slice(0, best))), low = y.slice(0, best).indexOf(Math.min(...y.slice(0, best)));
    Object.assign(beat, { bone: lead, every: +((L * best) / N).toFixed(2), top: +((L * top) / N).toFixed(2), bottom: +((L * low) / N).toFixed(2) });
  }
  m.pose(clip, 0);
  const first = bones.map(([, b]) => b.quaternion.clone());
  m.pose(clip, L * 0.9999);
  const gaps = bones.map(([n, b], i) => [deg(b.quaternion.angleTo(first[i])), n]).sort((a, b) => b[0] - a[0])[0] || [0, ''];
  return { seconds: +L.toFixed(2), swing, beat, loopGap: gaps[0], loopBone: gaps[1], walks: +(m.drifts?.[clip]?.length() || 0).toFixed(2) };
}

export async function inspect(cast) {
  const { C, S, shoot } = await open(cast);
  const make = (name, more) => { S.reset(); return S.model(name, more); };
  let shown = null;
  window.film = {
    names: Object.keys(cast),
    report(name) {
      const src = S.models[name].src;
      if (src.scene.getObjectByProperty('isSkinnedMesh', true) === undefined && !src.animations.length) {
        const m = make(name);
        return { rigged: false, clips: {}, size: m.size.toArray().map((x) => +x.toFixed(2)), triangles: count(m), parts: m.meshes.length };
      }
      const m = make(name, { steady: null }), clips = {};
      for (const c in m.clips) clips[c] = measure(m, c);
      return { rigged: true, size: m.size.toArray().map((x) => +x.toFixed(2)), triangles: count(m), parts: m.meshes.length, bones: Object.keys(m.bones), root: m.root?.name, clips };
    },
    /** View 0-3: front, its left, back, above. From 4 on: the clip from the front quarter, k going 0..1. */
    async picture(name, view, clip, k, steady) {
      const key = [name, clip, JSON.stringify(steady)].join();
      if (!shown || shown.key !== key) shown = { key, m: make(name, steady === undefined ? {} : { steady }) };
      const m = shown.m, s = Math.max(...m.size.toArray()), mid = V(0, S.models[name].info.by === 'length' ? 0 : m.size.y / 2, 0), a = [0, Math.PI / 2, Math.PI, 0][view] ?? 0.9;
      return shoot(() => {
        C.look('studio');
        if (clip) m.pose(clip, k * m.length[clip]);
        const d = view === 3 ? V(0, 1, 0.001) : V(Math.sin(a), view > 3 ? 0.18 : 0.05, Math.cos(a));
        C.at.copy(mid);
        C.eye.copy(mid).addScaledVector(d.normalize(), s * 2.3);
        C.fov = 30;
        C.shadowAt.copy(mid);
        C.shadowR = s;
      }, 0, { samples: 4 });
    },
  };
  window.ready = true;
}
const count = (m) => Math.round(m.meshes.reduce((a, o) => a + (o.geometry.index?.count || o.geometry.attributes.position.count) / 3, 0));
