// A road through the land: the drawn surface, its kerbs, where each car is, and how the computer drives it.
import * as THREE from 'three';
import { V, clamp, turnTo } from './tools.js';
export class Track {
  /** points: [[x, z], ...] a closed loop. Call it before world.terrain() and give the terrain track.height and track.mask. */
  constructor(game, points, { width = 11, hills = () => 0, laps = 3 } = {}) {
    this.game = game; this.w = width; this.hills = hills; this.laps = laps; game.track = this; const c = (this.c = new THREE.CatmullRomCurve3(points.map(([x, z]) => V(x, 0, z)), true, 'centripetal')); this.len = c.getLength(); this.n = Math.round(this.len / 2); this.P = c.getSpacedPoints(this.n).slice(0, this.n);
    // The road follows the hills, but smoothly
    let h = this.P.map((p) => hills(p.x, p.z)); for (let k = 0; k < 60; k++) h = h.map((x, i) => (h[(i + this.n - 1) % this.n] + x * 2 + h[(i + 1) % this.n]) / 4); this.P.forEach((p, i) => { p.y = h[i]; });
    this.D = this.P.map((_, i) => V().subVectors(this.P[(i + 1) % this.n], this.P[(i + this.n - 1) % this.n]).setY(0).normalize()); this.K = this.D.map((d, i) => { const e = this.D[(i + 4) % this.n]; return turnTo(Math.atan2(d.x, d.z), Math.atan2(e.x, e.z)) / 8; }); this.cells = new Map(); this.P.forEach((p, i) => { const k = Math.floor(p.x / 12) + ',' + Math.floor(p.z / 12); (this.cells.get(k) || this.cells.set(k, []).get(k)).push(i); });
    this.height = (x, z) => { const [d, i] = this.closest(x, z), k = clamp((d - width * 0.62) / (width * 1.3), 0, 1), e = k * k * (3 - 2 * k); if (i < 0) return hills(x, z); const y = this.level(x, z, i), q = clamp((d - width * 0.47) / 1.6, 0, 1); return y - 0.4 + 0.36 * q + (hills(x, z) - y + 0.04) * e; }; this.mask = (x, z) => clamp(1.35 - this.closest(x, z)[0] / (width * 0.62), 0, 1);
  }
  /** Height of the road at a place beside point i. */
  level(x, z, i) { const p = this.P[i], d = this.D[i], s = (x - p.x) * d.x + (z - p.z) * d.z, q = this.P[(i + (s > 0 ? 1 : this.n - 1)) % this.n], l = Math.hypot(q.x - p.x, q.z - p.z) || 1; return p.y + (q.y - p.y) * clamp(Math.abs(s) / l, 0, 1); }
  closest(x, z) { let b = 1e9, n = -1; const i = Math.floor(x / 12), j = Math.floor(z / 12); for (let u = -3; u < 4; u++) for (let v = -3; v < 4; v++) for (const k of this.cells.get(i + u + ',' + (j + v)) || []) { const d = (this.P[k].x - x) ** 2 + (this.P[k].z - z) ** 2; if (d < b) { b = d; n = k; } } if (n < 0) return [1e9, -1]; const p = this.P[n], d = this.D[n]; return [Math.abs((x - p.x) * d.z - (z - p.z) * d.x), n]; }
  nearest(p) { let b = 1e9, n = 0; const c = this.closest(p.x, p.z)[1]; if (c >= 0) return c / this.n; this.P.forEach((q, i) => { const d = q.distanceToSquared(p); if (d < b) { b = d; n = i; } }); return n / this.n; }
  at(u, side = 0, up = 0) { const i = ((Math.round(u * this.n) % this.n) + this.n) % this.n, p = this.P[i], d = this.D[i]; return V(p.x + d.z * side, p.y + up, p.z - d.x * side); }
  dir(u) { return this.D[((Math.round(u * this.n) % this.n) + this.n) % this.n]; }
  yaw(u) { const d = this.dir(u); return Math.atan2(d.x, d.z); }
  /** Draws the road. kerb: two colours that take turns. line: the middle line. */
  build({ colour = [0.2, 0.2, 0.23], kerb = [[0.85, 0.16, 0.12], [0.92, 0.9, 0.86]], line = [0.85, 0.82, 0.72], rough = 0.85 } = {}) {
    const P = [], C = [], I = [], W = this.w / 2, rows = [[-W - 0.7, 0.02, 2], [-W - 0.12, 0.12, 2], [-W, 0.03, 2], [-W, 0.03, 0], [-0.16, 0.07, 0], [-0.16, 0.072, 1], [0.16, 0.072, 1], [0.16, 0.07, 0], [W, 0.03, 0], [W, 0.03, 2], [W + 0.12, 0.12, 2], [W + 0.7, 0.02, 2]], R = rows.length;
    for (let i = 0; i <= this.n; i++) { const p = this.P[i % this.n], d = this.D[i % this.n], dash = i % 6 < 3; for (const [s, y, k] of rows) { P.push(p.x + d.z * s, p.y + y, p.z - d.x * s); C.push(...(k === 2 ? kerb[Math.floor(i / 2) % 2] : k === 1 && dash ? line : colour.map((c) => c * (0.92 + 0.16 * ((i * 7919) % 13) / 13)))); } if (i < this.n) for (let k = 0; k < R - 1; k++) { if (k === 2 || k === 4 || k === 6 || k === 8) continue; const a = i * R + k; I.push(a, a + 1, a + R, a + R, a + 1, a + R + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; this.game.world.root.add(m);
    const land = this.game.solids.ground, reach = W + 0.4; this.game.solids.ground = this.game.world.height = (x, z) => { const [e, i] = this.closest(x, z); return i >= 0 && e < reach ? this.level(x, z, i) + 0.04 : land(x, z); }; return this;
  }
  /** Puts a car on the grid and counts its laps. */
  enter(car, place = 0) { const u = 1 - (6 + place * 5) / this.len, p = this.at(u, (place % 2 ? 1 : -1) * this.w * 0.22, 0.1), d = this.dir(u); car.pos.copy(p); car.yaw = Math.atan2(d.x, d.z); if (car.camYaw !== undefined) car.camYaw = car.yaw; car.race = { u, lap: 0, gone: u - 1, best: null, from: 0 }; car.rough = (q) => clamp((this.closest(q.x, q.z)[0] - this.w * 0.52) / 2.5, 0, 1); (this.cars ||= []).push(car); return car; }
  update() {
    for (const c of this.cars || []) { const r = c.race, u = this.nearest(c.pos); let d = u - r.u; if (d < -0.5) d += 1; if (d > 0.5) d -= 1; if (Math.abs(d) < 0.2) { r.gone += d; r.u = u; } const lap = Math.floor(r.gone); if (lap > r.lap && !r.done) { const t = this.game.time - r.from; if (lap > 1 || r.lap === 0) r.best = Math.min(r.best ?? 1e9, t); r.from = this.game.time; r.lap = lap; if (lap >= this.laps) { r.done = this.game.time; } c.onLap?.(lap, t); } r.back = c.vel.dot(this.dir(u)) < -4; }
    const l = [...(this.cars || [])].sort((a, b) => (b.race.done ? 1e6 - b.race.done : b.race.gone) - (a.race.done ? 1e6 - a.race.done : a.race.gone)); l.forEach((c, i) => { c.place = i + 1; }); return l;
  }
  /** Steering for a car that follows the road. skill 0.7 to 1, lane in metres from the middle. */
  drive(car, skill = 0.9, lane = 0) {
    const v = car.speed, u = this.nearest(car.pos), far = (7 + v * 0.42) / this.len; let bend = 0; for (let i = 0; i < 26; i++) bend = Math.max(bend, Math.abs(this.K[Math.round(u * this.n + i * (0.3 + v / 38)) % this.n] || 0)); const k = this.K[Math.round((u + far) * this.n) % this.n] || 0, cut = clamp(-k * 60, -1, 1) * this.w * -0.24, t = this.at(u + far, clamp(lane + cut, -this.w * 0.38, this.w * 0.38)), off = turnTo(car.yaw, Math.atan2(t.x - car.pos.x, t.z - car.pos.z)), most = Math.sqrt((26 * skill) / Math.max(bend, 0.004));
    return { turn: clamp(-off * 2.6, -1, 1), gas: v > most ? (v > most * 1.2 ? -1 : 0) : 1, slide: Math.abs(off) > 0.42 && v > 16 };
  }
}
