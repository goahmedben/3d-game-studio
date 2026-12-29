// The trailer of The Last Lantern, with the models of the game.
import * as THREE from 'three';
import { V, mix, span, ease, drift, shake, blow } from './engine/tools.js';
export const ORDER = ['dusk', 'rise', 'run', 'king', 'fire'];
const KNIGHT = { size: 1.8, show: ['1H_Sword', 'Round_Shield', 'Knight_Helmet', 'Knight_Cape'] }, KING = { size: 3.6, show: ['Skeleton_Warrior_Helmet', 'Skeleton_Warrior_Cloak'], tint: [1, 0.85, 0.68] };
// The blade the king also carries in the game
const cleaver = (k) => { const g = new THREE.Group(), s = new THREE.Shape([[-0.05, 0], [0.05, 0], [0.09, 0.5], [0.17, 0.92], [0.02, 1.12], [-0.05, 0.9]].map((p) => new THREE.Vector2(...p))), b = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 }), new THREE.MeshStandardMaterial({ color: 0x8d949c, metalness: 0.7, roughness: 0.42 })); b.position.set(0, 0.16, -0.01); b.castShadow = true; g.add(b, new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.34, 8), new THREE.MeshStandardMaterial({ color: 0x4a3222 }))); g.scale.setScalar(k); return g; };
const country = (S, o = {}) => S.ground({ seed: 5, flat: 15, hill: 18, trees: 380, crag: 40, moss: 0.5, ...o });

export const SHOTS = {
  // Somebody small in front of a wide dark valley
  dusk: { len: 4.6, make(S) {
    const C = S.C, land = country(S), k = S.model('knight', KNIGHT); S.grass(land, 0, 0, 15, 46000, { h: 0.36, keep: (x, z) => Math.hypot(x, z) > 0.5 && Math.hypot(x - 1, z - 4.6) > 1.3 }); S.motes(260, { col: [3, 1.6, 0.6], size: 0.014, box: 16, fall: 0.2, wind: [1.2, 0, 0.4], glow: 1 });
    return (t) => { C.look('gold', { sun: [0.3, 0.09, -1], exp: 0.85 }); const p = land.at(0, 0), e = ease(t / 4.6); k.pose('Idle', t); k.place(p, Math.PI); C.eye.set(mix(1.5, 1, e), p.y + mix(0.8, 1.35, e), mix(5.4, 4.2, e)); C.at.set(0.6, p.y + mix(1.5, 1.7, e), -6); C.fov = 40; C.focus = C.eye.distanceTo(k.where('head')); C.lens = 0.012; C.shadowAt.copy(p); C.shadowR = 10; shake(C, t, 0.012); };
  } },
  // The dead get up between the camera and the last light
  rise: { len: 4.2, make(S) {
    const C = S.C, land = country(S, { seed: 9 }), l = [[-1.5, 0, 0.2], [1.3, -1.6, 0.7], [-0.2, -3.4, 0.45]].map(([x, z, d]) => { const m = S.model('minion', { size: 1.65, show: [] }); m.hold(cleaver(1), 'handslot.r'); return { m, x, z, d }; }), F = S.fire(1400); S.grass(land, 0, 0, 14, 38000, { h: 0.3, keep: (x, z) => l.every((q) => Math.hypot(x - q.x, z - q.z) > 0.7) }); F.cS.value.set(0.05, 0.05, 0.07); F.cL.value.set(0.35, 0.4, 0.55); const lamp = S.lamp(0x6f9cff, 0);
    return (t) => { C.look('night', { exp: 1.5 }); F.begin(); for (const q of l) F.spout(t, q.d + 0.1, land.at(q.x, q.z), { h: 1.2, r: 1.1, size: 0.6, n: 40 }); F.end(); for (const q of l) { q.m.pose('Spawn_Ground_Skeletons', Math.min(Math.max(0, t - q.d), q.m.length.Spawn_Ground_Skeletons * 0.99)); q.m.place(land.at(q.x, q.z), -q.x * 0.12); } lamp.position.set(-3, 3.5, 3.4); lamp.intensity = 34; const p = land.at(0, 0); C.eye.set(mix(0.6, 0.2, ease(t / 4.2)), p.y + 0.55, mix(5, 4.3, ease(t / 4.2))); C.at.set(0, p.y + 0.95, -1); C.fov = 38; C.focus = 4.6; C.lens = 0.01; C.shadowAt.copy(p); C.shadowR = 9; shake(C, t, 0.014 + 0.05 * blow(t, 0.3, 2)); };
  } },
  run: { len: 3.2, make(S) {
    const C = S.C, land = country(S, { seed: 12, open: (x, z) => Math.abs(x) < 7 }), k = S.model('knight', KNIGHT); S.grass(land, 0, 0, 24, 60000, { h: 0.34, keep: (x) => Math.abs(x) > 0.8 }); S.motes(240, { col: [3, 1.4, 0.5], size: 0.016, box: 18, fall: 0.3, glow: 1 });
    return (t) => { C.look('gold', { sun: [-0.7, 0.13, -0.8], exp: 0.9 }); const z = 8 - t * 5.2, p = land.at(0, z); k.pose('Running_A', t * 1.05); k.place(p, Math.PI); C.eye.set(-2.3 + t * 0.35, p.y + 0.55, z - 3.3); C.at.set(0.1, p.y + 1, z - 0.2); C.fov = 38; C.focus = C.eye.distanceTo(k.where('head')); C.lens = 0.014; C.shadowAt.copy(p); C.shadowR = 9; shake(C, t, 0.03); };
  } },
  // The blow that is too large for him
  king: { len: 3.6, make(S) {
    const C = S.C, land = country(S, { seed: 9 }), k = S.model('knight', KNIGHT), g = S.model('warrior', KING), F = S.fire(3000), lamp = S.lamp(0xff6a20, 0);
    g.hold(cleaver(2.3), 'handslot.r');
    return (t) => { C.look('night', { exp: 1.35 }); const a = land.at(0, 1.5), b = land.at(0.3, -1.9), f = land.at(-4.6, -1.2); F.begin(); F.blaze(t, f, { r: 0.9, h: 4, rate: 340, size: 1, power: 1.3 }); F.end(); lamp.position.copy(f).add(V(1.6, 2.6, 3.4)); lamp.intensity = 260 * (1 + 0.12 * drift(t * 7, 1)); const L = g.length['2H_Melee_Attack_Chop']; g.pose('2H_Melee_Attack_Chop', Math.min(L * 0.98, L * (0.04 + 0.4 * ease(span(t, 0, 2.1)) + 0.5 * span(t, 2.1, 2.7)))); g.place(b, 0); k.pose('Blocking', t); k.place(a, Math.PI + 0.1, 0, 0); k.aim('spine', { nod: -0.15 * ease(span(t, 0.4, 1.6)) + 0.35 * blow(t, 2.3, 2) }); C.eye.set(mix(2.4, 1.9, ease(t / 3.6)), a.y + 0.62, mix(5.1, 4.5, ease(t / 3.6))); C.at.set(0.1, a.y + mix(1.3, 2, ease(span(t, 0.2, 1.8))), -1); C.fov = 44; C.focus = 4.4; C.lens = 0.008; C.shadowAt.copy(a); C.shadowR = 9; shake(C, t, 0.02 + 0.4 * blow(t, 2.35, 4)); };
  } },
  // The answer: light
  fire: { len: 5.4, make(S) {
    const C = S.C, land = country(S, { seed: 5 }), k = S.model('knight', KNIGHT), F = S.fire(9000), lamp = S.lamp(0xff7a2a, 0), stone = S.boulder({ seed: 4, moss: 0.1 }); S.many(stone, [[0, land.at(0, -4).y - 0.4, -4, 1.4, 0, 0, 0, 2.2]]); S.grass(land, 0, 0, 15, 42000, { h: 0.34, keep: (x, z) => Math.hypot(x, z + 4) > 1.6 && Math.hypot(x, z) > 0.5 });
    return (t) => { C.look('night', { exp: 1.3 }); const p = land.at(-0.9, 0), f = land.at(0, -4).add(V(0, 0.75, 0)), on = ease(span(t, 0.7, 1.5)); F.begin(); if (t > 0.6) F.blaze(t - 0.6, f, { r: 0.75, h: 4.4, rate: 420, size: 1.1, power: 1.5 }); F.end(); k.pose('Idle', t); k.place(p, Math.PI - 0.15); k.aim('head', { nod: -0.2 * on }); lamp.position.copy(f).add(V(0, 1.6, 0.6)); lamp.intensity = 520 * on * (1 + 0.14 * drift(t * 7, 2)); C.eye.set(mix(0.5, 0.2, ease(t / 5)), p.y + mix(1.1, 1.7, ease(t / 5)), mix(3.4, 6.2, ease(t / 5))); C.at.set(-0.1, p.y + mix(1.5, 1.9, ease(t / 5)), -3); C.fov = 42; C.focus = C.eye.distanceTo(k.where('head')); C.lens = 0.008; C.shadowAt.copy(p); C.shadowR = 10; C.grade.uniforms.fade.value = 0.35 * ease(span(t, 2, 2.8)) + 0.65 * ease(span(t, 4.7, 5.3)); shake(C, t, 0.015 + 0.06 * blow(t, 0.7, 2)); };
  } },
};
