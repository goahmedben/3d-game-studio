// What cannot be walked through. Boxes and round posts with flat tops, plus the ground: simple, fast, and never stuck in a wall.
import { V } from './tools.js';
const CELL = 8;
export class Solids {
  constructor() { this.clear(); }
  clear() { this.grid = new Map(); this.moving = []; this.ground = () => -1e9; this.edge = 0; }
  put(s) {
    s.reach = s.r ?? Math.hypot(s.hx, s.hz);
    if (s.yaw === undefined) s.yaw = 0;
    s.c = Math.cos(s.yaw); s.s = Math.sin(s.yaw);
    if (s.moves) { s.dx = s.dy = s.dz = 0; this.moving.push(s); return s; }
    for (let i = Math.floor((s.x - s.reach) / CELL); i <= Math.floor((s.x + s.reach) / CELL); i++) for (let j = Math.floor((s.z - s.reach) / CELL); j <= Math.floor((s.z + s.reach) / CELL); j++) { const k = i + ',' + j; (this.grid.get(k) || this.grid.set(k, []).get(k)).push(s); }
    return s;
  }
  /** A box: middle of its floor, its full width, height and depth, and its turn. */
  box(x, y, z, w, h, d, yaw = 0, more = {}) { return this.put({ x, z, y0: y, y1: y + h, hx: w / 2, hz: d / 2, yaw, ...more }); }
  post(x, y, z, r, h, more = {}) { return this.put({ x, z, y0: y, y1: y + h, r, ...more }); }
  remove(s) { this.moving = this.moving.filter((x) => x !== s); for (const l of this.grid.values()) { const i = l.indexOf(s); if (i >= 0) l.splice(i, 1); } }
  near(x, z, r = 1) {
    const out = new Set(this.moving);
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) for (const s of this.grid.get(i + ',' + j) || []) out.add(s);
    return out;
  }
  /** How far a point is inside a solid, seen from above, and the way out. */
  static push(s, x, z, r) {
    const dx = x - s.x, dz = z - s.z;
    if (s.r) { const d = Math.hypot(dx, dz) || 1e-4, k = s.r + r - d; return k > 0 ? { k, x: dx / d, z: dz / d } : null; }
    const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c, qx = Math.max(-s.hx, Math.min(s.hx, lx)), qz = Math.max(-s.hz, Math.min(s.hz, lz));
    let nx = lx - qx, nz = lz - qz, d = Math.hypot(nx, nz), k;
    if (d > 1e-5) { k = r - d; nx /= d; nz /= d; } else { const ex = s.hx - Math.abs(lx), ez = s.hz - Math.abs(lz); if (ex < ez) { nx = Math.sign(lx) || 1; nz = 0; k = ex + r; } else { nx = 0; nz = Math.sign(lz) || 1; k = ez + r; } }
    return k > 0 ? { k, x: nx * s.c + nz * s.s, z: -nx * s.s + nz * s.c } : null;
  }
  /** Height of what is under a point, looking down from `y`. */
  floor(x, z, y, r = 0.1) {
    let h = this.ground(x, z), on = null;
    for (const s of this.near(x, z, r)) if (!s.ghost && s.y1 <= y && s.y1 > h && Solids.push(s, x, z, r)) { h = s.y1; on = s; }
    return { h, on };
  }
  /** Moves a body { pos (feet), vel, r, h, step } for dt seconds. Tells it if it stands, on what, and what it ran into. */
  move(b, dt) {
    if (b.on?.moves) { b.pos.x += b.on.dx; b.pos.z += b.on.dz; if (b.stands) b.pos.y = b.on.y1; }
    const step = b.step ?? 0.45, n = Math.max(1, Math.ceil((Math.hypot(b.vel.x, b.vel.z) * dt) / (b.r * 0.7)));
    b.hit = null;
    for (let i = 0; i < n; i++) {
      b.pos.x += (b.vel.x * dt) / n;
      b.pos.z += (b.vel.z * dt) / n;
      for (const s of this.near(b.pos.x, b.pos.z, b.r + 0.2)) {
        if (s.ghost || s.y1 <= b.pos.y + (b.stands ? step : 0.12) || s.y0 >= b.pos.y + b.h) continue;
        const p = Solids.push(s, b.pos.x, b.pos.z, b.r);
        if (!p) continue;
        b.pos.x += p.x * p.k; b.pos.z += p.z * p.k;
        const v = b.vel.x * p.x + b.vel.z * p.z;
        if (v < 0) { b.vel.x -= p.x * v; b.vel.z -= p.z * v; }
        b.hit = { solid: s, x: p.x, z: p.z, speed: -v };
      }
    }
    if (this.edge) { const d = Math.hypot(b.pos.x, b.pos.z); if (d > this.edge) { b.pos.x *= this.edge / d; b.pos.z *= this.edge / d; } }
    const was = b.pos.y;
    b.pos.y += b.vel.y * dt;
    if (b.vel.y > 0) for (const s of this.near(b.pos.x, b.pos.z, b.r)) if (!s.ghost && s.y0 >= was + b.h - 0.05 && s.y0 < b.pos.y + b.h && Solids.push(s, b.pos.x, b.pos.z, b.r * 0.7)) { b.pos.y = s.y0 - b.h; b.vel.y = 0; }
    const f = this.floor(b.pos.x, b.pos.z, was + (b.stands ? step : 0.2), b.r * 0.5), stood = b.stands;
    // Stay on the floor going downhill and down steps
    if (b.vel.y <= 0 && b.pos.y <= f.h + (stood ? step : 0)) { b.fell = stood ? 0 : -b.vel.y; b.pos.y = f.h; b.vel.y = 0; b.stands = true; b.on = f.on; } else { b.stands = false; b.on = null; }
    return b;
  }
  /** How far one can see from a to b: 0 to 1. */
  sight(a, b, r = 0.15) {
    const n = Math.max(2, Math.ceil(a.distanceTo(b) / 0.35)), p = V();
    for (let i = 1; i <= n; i++) { p.lerpVectors(a, b, i / n); if (p.y < this.ground(p.x, p.z) + r) return (i - 1) / n; for (const s of this.near(p.x, p.z, r)) if (!s.ghost && !s.thin && p.y > s.y0 && p.y < s.y1 && Solids.push(s, p.x, p.z, r)) return (i - 1) / n; }
    return 1;
  }
  /** Can a body of radius r stand here, coming from height y? */
  free(x, z, y, r, step = 0.5) { for (const s of this.near(x, z, r)) if (!s.ghost && s.y1 > y + step && s.y0 < y + 1.4 && Solids.push(s, x, z, r)) return false; return true; }
  /** Straight on, or round the corners? Returns the next place to walk to. Asked again only now and then: keep `memo` with the walker. */
  way(from, to, r, memo, now) {
    if (memo.at && now < memo.until) { while (memo.at.length > 1 && Math.hypot(memo.at[0].x - from.x, memo.at[0].z - from.z) < 0.7) memo.at.shift(); return memo.at[0]; }
    memo.until = now + 0.5; const far = Math.hypot(to.x - from.x, to.z - from.z), dir = { x: (to.x - from.x) / (far || 1), z: (to.z - from.z) / (far || 1) }; let open = true;
    for (let d = 0.4; open && d < far - 0.6; d += 0.5) { const x = from.x + dir.x * d, z = from.z + dir.z * d; open = this.free(x, z, Math.max(from.y, this.ground(x, z)), r); }
    if (open || far > 60) { memo.at = [V(to.x, to.y, to.z)]; return memo.at[0]; }
    const C = 0.8, I = Math.round((to.x - from.x) / C), J = Math.round((to.z - from.z) / C), key = (i, j) => i * 4096 + j, seen = new Map([[0, null]]), heap = [[0, 0, 0, 0]], cost = new Map([[0, 0]]); let best = [0, 0], near = 1e9;
    for (let n = 0; heap.length && n < 2600; n++) {
      let m = 0; for (let k = 1; k < heap.length; k++) if (heap[k][0] < heap[m][0]) m = k; const [, i, j, g] = heap[m]; heap[m] = heap[heap.length - 1]; heap.pop(); const h = Math.hypot(I - i, J - j); if (h < near) { near = h; best = [i, j]; } if (h < 1.1) break; if (g > cost.get(key(i, j))) continue;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const u = i + a, v = j + b, k = key(u, v), c = g + Math.hypot(a, b); if (c >= (cost.get(k) ?? 1e9)) continue; const x = from.x + u * C, z = from.z + v * C; if (!this.free(x, z, Math.max(from.y, this.ground(x, z)), r) || this.floor(x, z, from.y + 2.5).h < from.y - 6) continue; cost.set(k, c); seen.set(k, [i, j]); heap.push([c + Math.hypot(I - u, J - v), u, v, c]); }
    }
    const out = []; for (let c = best; c && (c[0] || c[1]); c = seen.get(key(c[0], c[1]))) out.unshift(V(from.x + c[0] * C, to.y, from.z + c[1] * C)); memo.until = now + 1.2; memo.at = out.length ? out.slice(Math.min(1, out.length - 1)) : [V(to.x, to.y, to.z)]; return memo.at[0];
  }
  tick(dt) { for (const s of this.moving) { const x = s.x, y = s.y1, z = s.z, h = s.y1 - s.y0, p = s.moves(dt); s.x = p.x; s.z = p.z; s.y0 = p.y; s.y1 = p.y + h; s.dx = s.x - x; s.dy = s.y1 - y; s.dz = s.z - z; } }
}
