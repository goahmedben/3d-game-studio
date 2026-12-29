// Small helpers for timing, curves and repeatable chance.
import * as THREE from 'three';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = THREE.MathUtils.clamp;
export const mix = THREE.MathUtils.lerp;
/** 0 before `a`, 1 after `b`, straight in between. */
export const span = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
export const ease = (k) => k * k * (3 - 2 * k);
export const fastStart = (k) => 1 - (1 - k) ** 3;
export const slowStart = (k) => k * k;
/** Slow living drift between about -1 and 1. Give every use its own `s`. */
export const drift = (t, s = 0) => Math.sin(t * 1.7 + s) * 0.5 + Math.sin(t * 2.9 + s * 2.3) * 0.3 + Math.sin(t * 5.3 + s * 4.1) * 0.2;
/** 1 at the moment of a blow `t0`, dying away after it, 0 before. */
export const blow = (t, t0, speed = 3) => (t < t0 ? 0 : Math.exp(-(t - t0) * speed));
/** Time that slows to a stop: runs normally until `t0`, then takes `d` seconds to freeze. */
export const freeze = (t, t0, d) => (t < t0 ? t : t0 + (d / 2) * (1 - (1 - clamp((t - t0) / d, 0, 1)) ** 2));
/** A smooth path through points given as [x, y, z]. */
export const path = (...p) => new THREE.CatmullRomCurve3(p.map((x) => V(...x)), false, 'centripetal');
/** Hand-held camera. `k` is in scene units: about 0.002 of the distance to the subject is calm, 0.01 is violent. */
export function shake(C, t, k) {
  C.eye.x += drift(t * 5, 1) * k;
  C.eye.y += drift(t * 5.7, 4) * k;
  C.at.x += drift(t * 4.3, 7) * k * 1.5;
  C.at.y += drift(t * 5.1, 9) * k * 1.5;
}
/** Chance that gives the same numbers every time. Never use Math.random in a shot: frames would not match. */
export function seeded(s) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (x, y, s) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return n - Math.floor(n);
};
const noise = (x, y, s = 0) => {
  const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j);
  return mix(mix(hash(i, j, s), hash(i + 1, j, s), u), mix(hash(i, j + 1, s), hash(i + 1, j + 1, s), u), v);
};
/** Natural-looking bumps, 0 to 1. */
export const bumps = (x, y, s = 0) => noise(x, y, s) * 0.5 + noise(x * 2.1, y * 2.1, s + 1) * 0.27 + noise(x * 4.3, y * 4.3, s + 2) * 0.15 + noise(x * 8.7, y * 8.7, s + 3) * 0.08;
