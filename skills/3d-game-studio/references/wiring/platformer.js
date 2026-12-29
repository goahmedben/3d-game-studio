// Cloud Steps: jump from island to island, collect the stars, ring the bell. A complete small platformer.
import { Game, Hero, THREE, V, seeded, mix } from '../engine/index.js';
const GRASS = [0.3, 0.46, 0.14], EARTH = [0.42, 0.3, 0.2], WOOD = [0.5, 0.34, 0.2];
const star = () => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, r = i % 2 ? 0.22 : 0.5; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }).center(), new THREE.MeshStandardMaterial({ color: 0xffd23d, emissive: 0xc07a00, emissiveIntensity: 0.7, roughness: 0.35 })); };
const game = new Game({
  name: 'Cloud Steps', tagline: 'Up there, somebody left a bell.', assets: ['knight'], music: 'triumph', theme: { main: '#ffcf3d' }, controls: [['W A S D', 'run'], ['Space', 'jump, once more in the air'], ['Mouse', 'look'], ['Ctrl', 'dash']], touch: [['jump', 'Jump'], ['dash', 'Dash']],
  build(G) {
    G.sky.set('morning', { fog: 0.0035, low: [0.72, 0.8, 0.95], mid: [0.32, 0.55, 0.85] }); const W = G.world, R = seeded(12), r = (G.run = { stars: 0, all: 0, steps: [] }); G.solids.ground = () => -60;
    let p = V(0, 0, 0), a = Math.PI; const land = (x, y, z, w, d, yaw = 0) => { W.block(x, y - 0.5, z, w, 0.5, d, { colour: GRASS, yaw, bevel: 0.12 }); W.block(x, y - 1.7, z, w * 0.86, 1.2, d * 0.86, { colour: EARTH, yaw, bevel: 0.2, pattern: 'stone' }); W.block(x, y - 2.8, z, w * 0.5, 1.1, d * 0.5, { colour: EARTH, yaw, bevel: 0.2, pattern: 'stone' }); };
    const give = (x, y, z) => { r.all++; const q = V(x, y, z); G.pickup(star(), q, () => { r.stars++; G.sounds.play('coin', { vol: 0.6 }); G.fx.burst(q, 14, { colour: [1.6, 1.1, 0.2], speed: 4 }); }, { spin: 2.4 }); };
    land(0, 0, 0, 7, 7); r.steps.push(p.clone());
    for (let i = 1; i <= 22; i++) {
      a += (R() - 0.5) * 0.8; const big = i % 6 === 0, gap = (big ? 6.6 : 4.2) + R() * 0.8, y = p.y + (R() * 1.7 - 0.35), q = V(p.x + Math.sin(a) * gap, y, p.z + Math.cos(a) * gap);
      if (big) { land(q.x, q.y, q.z, 6, 6, a); W.put('birch', [[q.x + Math.cos(a) * 2, q.z - Math.sin(a) * 2, 0.8, a, q.y]]); W.put('bush', [[q.x - Math.cos(a) * 2.2, q.z + Math.sin(a) * 2.2, 0.9, a, q.y]]); }
      else if (i % 4 === 3) { const o = q.clone(), c = Math.cos(a) * 1.6, s = -Math.sin(a) * 1.6; let t = R() * 6; W.block(q.x, q.y - 0.4, q.z, 2.4, 0.4, 2.4, { colour: WOOD, pattern: 'plank', yaw: a, moves: (dt) => { t += dt * 0.9; const k = Math.sin(t); return { x: o.x + c * k, y: o.y - 0.4, z: o.z + s * k }; } }); }
      else W.block(q.x, q.y - 0.6, q.z, 2.5, 0.6, 2.5, { colour: i % 2 ? GRASS : [0.52, 0.5, 0.47], pattern: i % 2 ? null : 'stone', yaw: a, bevel: 0.12 });
      if (i % 2) give(q.x, q.y + 1, q.z); else give(mix(p.x, q.x, 0.5), Math.max(p.y, q.y) + 1.9, mix(p.z, q.z, 0.5)); r.steps.push(q.clone()); p = q;
    }
    const e = V(p.x + Math.sin(a) * 6.8, p.y + 0.3, p.z + Math.cos(a) * 6.8); land(e.x, e.y, e.z, 8, 8, a); r.steps.push(e); const bell = new THREE.Mesh(new THREE.LatheGeometry([[0, 1], [0.25, 0.95], [0.38, 0.6], [0.45, 0.2], [0.65, 0], [0.56, 0]].map((v) => new THREE.Vector2(...v)), 24), new THREE.MeshStandardMaterial({ color: 0xffc040, metalness: 0.8, roughness: 0.25, side: THREE.DoubleSide })); bell.position.set(e.x, e.y + 1.7, e.z); bell.castShadow = true; W.root.add(bell); for (const s of [-1, 1]) W.block(e.x + Math.cos(a) * s, e.y, e.z - Math.sin(a) * s, 0.25, 3, 0.25, { colour: WOOD }); W.block(e.x, e.y + 2.8, e.z, 2.5, 0.25, 0.3, { colour: WOOD, yaw: a });
    G.zone(e, 1.6, () => { G.sounds.play('good'); G.fx.burst(bell.position, 50, { colour: [1.6, 1.1, 0.3], speed: 7 }); G.finish(true, { title: 'The bell rings', lines: [['Stars', `${r.stars} of ${r.all}`], ['Time', Math.round(G.time) + ' s'], ['Falls', h.falls || 0]] }); });
    W.put('cloud', Array.from({ length: 70 }, () => { const s = r.steps[Math.floor(R() * r.steps.length)], b = R() * 6.283, d = 14 + R() * 60; return [s.x + Math.cos(b) * d, s.z + Math.sin(b) * d, 0.7 + R() * 2.2, R() * 6, s.y - 9 - R() * 22]; }), { shadow: false }); const h = new Hero(G, { model: 'knight', show: ['Knight_Helmet', 'Knight_Cape'], height: 1.5, at: V(0, 0, 0), yaw: Math.PI, run: 6, jump: 1.9, jumps: 2, hp: 5, distance: 5.6 }); h.look.pitch = 0.34; h.floor = -14; h.spawn = V(0, 0.1, 0); r.next = 1;
  },
  update(G) { const h = G.player, r = G.run; h.floor = r.steps[Math.max(0, r.next - 1)].y - 14; for (let i = r.next; i < r.steps.length; i++) if (h.stands && Math.hypot(h.pos.x - r.steps[i].x, h.pos.z - r.steps[i].z) < 2.4 && Math.abs(h.pos.y - r.steps[i].y) < 0.6) { r.next = i + 1; if (i % 6 === 0) { h.spawn = r.steps[i].clone().add(V(0, 0.2, 0)); G.note('checkpoint ' + i / 6); G.ui.big('Checkpoint', '', 1); } } G.target = r.steps[Math.min(r.next, r.steps.length - 1)]; G.ui.bar('hp', h.hp / h.maxHp, { label: 'Lives', where: 'bl' }); G.ui.number('stars', `${r.stars} / ${r.all}`, { label: 'Stars' }); },
  menu(G, t) { const c = G.camera, a = t * 0.08; c.position.set(Math.sin(a) * 13, 5, Math.cos(a) * 13); c.lookAt(0, 2.2, -4); },
});
game.start();
