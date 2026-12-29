import * as THREE from 'three';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const { clamp, lerp: mix, damp } = THREE.MathUtils;
export const span = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
export const ease = (k) => k * k * (3 - 2 * k);
/** The short way round from one angle to another. */
export const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
export const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Chance that repeats with the same seed. Use game.chance for play, seeded() for scenery. */
export function seeded(s) { return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, y, s) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
const noise = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j); return mix(mix(hash(i, j, s), hash(i + 1, j, s), u), mix(hash(i, j + 1, s), hash(i + 1, j + 1, s), u), v); };
/** Natural bumps, 0 to 1. */
export const bumps = (x, y, s = 0) => noise(x, y, s) * 0.5 + noise(x * 2.1, y * 2.1, s + 1) * 0.27 + noise(x * 4.3, y * 4.3, s + 2) * 0.15 + noise(x * 8.7, y * 8.7, s + 3) * 0.08;
