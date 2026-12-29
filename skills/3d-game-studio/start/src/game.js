// The smallest complete game: walk, collect, win. Replace it with yours.
import { Game, Hero, Simple, THREE, V, bumps } from '../engine/index.js';
const land = (x, z) => bumps(x * 0.03, z * 0.03, 2) * 6;
const figure = () => { const g = new THREE.Group(), m = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }), add = (geo, c, y, z = 0) => { const o = new THREE.Mesh(geo, m(c)); o.position.set(0, y, z); g.add(o); }; add(new THREE.CapsuleGeometry(0.33, 0.6, 6, 16), 0x2f7fd6, 0.65); add(new THREE.SphereGeometry(0.27, 20, 14), 0xffd9b0, 1.42); add(new THREE.BoxGeometry(0.34, 0.09, 0.12), 0x1c2430, 1.46, 0.22); return g; };
const game = new Game({
  name: 'My Game', tagline: 'Find the seven lights.', assets: [], controls: [['W A S D', 'walk'], ['Mouse', 'look'], ['Space', 'jump']], touch: [['jump', 'Jump']],
  build(G) {
    G.sky.set('morning'); G.world.terrain({ size: 200, height: land }); G.world.put('oak', G.world.spots(90, { gap: 6 })); G.world.put('rock', G.world.spots(40, { gap: 6, seed: 4 }));
    // No model yet: a figure made of simple shapes. Use new Hero(G, { model: 'name' }) as soon as you have one
    new Hero(G, { actor: new Simple(figure()), at: G.world.at(0, 0) });
    G.run.left = G.world.spots(7, { r: 45, gap: 14, seed: 9 }).map(([x, z]) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), new THREE.MeshStandardMaterial({ color: 0xffd060, emissive: 0xffa020, emissiveIntensity: 1.5 })); return G.pickup(m, G.world.at(x, z, 1.1), (p) => { G.run.left = G.run.left.filter((q) => q !== p); G.note('light found'); G.sounds.play('pick'); G.fx.burst(p.pos, 20); if (!G.run.left.length) G.finish(true, { title: 'All seven', lines: [['Time', Math.round(G.time) + ' s']] }); }, { glow: [1.4, 0.8, 0.2] }); });
  },
  update(G) { const p = G.player.pos, l = G.run.left.sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p)); G.target = l[0]?.pos || null; G.ui.number('left', l.length, { label: 'Lights left' }); G.ui.mark('goal', G.target); },
  menu(G, t) { G.camera.position.set(Math.cos(t * 0.1) * 14, land(0, 0) + 7, Math.sin(t * 0.1) * 14); G.camera.lookAt(0, land(0, 0) + 2, 0); },
});
game.start();
