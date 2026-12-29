// The Last Lantern: a knight brings the light back to a valley, one fire at a time.
import { Game, Hero, Foe, THREE, V, clamp, flat, mix, bumps, span } from '../engine/index.js';

// ---- the land: a valley with a path from the south gate, past three shrines, up to the old hall
const SHRINES = [[-26, 34], [30, 2], [-22, -36]], HALL = [2, -82], START = [2, 84];
const WAY = [START, [-4, 62], SHRINES[0], [-6, 18], SHRINES[1], [16, -20], SHRINES[2], [-8, -60], HALL];
const toLine = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], k = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k); };
const toWay = (x, z) => { let d = 1e9; for (let i = 1; i < WAY.length; i++) d = Math.min(d, toLine(x, z, WAY[i - 1], WAY[i])); return d + (bumps(x * 0.15, z * 0.15, 2) - 0.5) * 2.4; };
const toPlace = (x, z) => Math.min(...SHRINES.map((s) => Math.hypot(x - s[0], z - s[1]) - 9), Math.hypot(x - HALL[0], z - HALL[1]) - 17);
const land = (x, z) => {
  const near = Math.min(toWay(x, z), toPlace(x, z)), wild = clamp((near - 3) / 14, 0, 1), rim = clamp((near - 26) / 40, 0, 1);
  return bumps(x * 0.025, z * 0.025, 1) * 5 - 2.5 + (bumps(x * 0.09, z * 0.09, 4) - 0.4) * 2.6 * wild + rim * rim * (18 + 26 * bumps(x * 0.03, z * 0.03, 9));
};

// ---- small things made in code
const steel = new THREE.MeshStandardMaterial({ color: 0x8d949c, metalness: 0.75, roughness: 0.42 }), leather = new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.9 });
function cleaver(k = 1) {
  const g = new THREE.Group(), s = new THREE.Shape([[-0.05, 0], [0.05, 0], [0.09, 0.5], [0.17, 0.92], [0.02, 1.12], [-0.05, 0.9]].map((p) => new THREE.Vector2(...p))), b = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 }), steel);
  b.position.set(0, 0.16, -0.01); g.add(b, new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.34, 8), leather)); g.scale.setScalar(k); g.traverse((o) => { o.castShadow = true; }); return g;
}
const heart = () => { const s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(-0.9, 0.1, -0.5, 0.75, 0, 0.32); s.bezierCurveTo(0.5, 0.75, 0.9, 0.1, 0, -0.5); return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 3 }).center().scale(0.42, 0.42, 0.42), new THREE.MeshStandardMaterial({ color: 0xff3b3b, emissive: 0xc01818, emissiveIntensity: 0.9, roughness: 0.35 })); };

const game = new Game({
  name: 'The Last Lantern', id: 'last-lantern', tagline: 'Three fires keep the dead asleep. Tonight they are out.', theme: { main: '#ffae3d', title: 'Georgia,"Times New Roman",serif' },
  assets: ['knight', 'minion', 'warrior'], menuMusic: 'sorrow', music: 'wonder',
  controls: [['W A S D', 'walk'], ['Mouse', 'look around'], ['Left button', 'strike, three times for a combo'], ['Right button', 'raise the shield'], ['Ctrl', 'dodge'], ['Space', 'jump'], ['Shift', 'sprint'], ['Gamepad', 'sticks, A jump, X strike, B dodge, LB shield']],
  touch: [['attack', 'Strike'], ['dash', 'Dodge'], ['alt', 'Shield'], ['jump', 'Jump']], best: (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`,

  build(G) {
    const W = G.world, run = (G.run = { lit: 0, kills: 0, lights: [] });
    G.sky.blend('night', 'sunset', 0.3);
    W.terrain({ size: 300, cells: 240, height: land, path: (x, z) => clamp(1.7 - toWay(x, z) / 1.9, 0, 1) || clamp(1.2 - (toPlace(x, z) + 9) / 5, 0, 1), low: [0.1, 0.19, 0.07], high: [0.33, 0.37, 0.12], dirt: [0.3, 0.23, 0.17], rock: [0.23, 0.225, 0.24], grass: 1.25, edge: 128 });
    const free = (x, z) => toWay(x, z) > 4 && toPlace(x, z) > 1.5;
    W.put('pine', W.spots(420, { r: 140, seed: 3, gap: 4.2, scale: [0.9, 1.9], where: (x, z) => free(x, z) && bumps(x * 0.04, z * 0.04, 21) > 0.42 && toWay(x, z) > 7 }));
    W.put('birch', W.spots(70, { r: 110, seed: 5, gap: 5, scale: [0.9, 1.4], where: (x, z) => free(x, z) && bumps(x * 0.04, z * 0.04, 21) < 0.45 }));
    W.put('dead', W.spots(26, { r: 60, seed: 6, gap: 8, scale: [0.8, 1.5], where: (x, z) => free(x, z) && z < -30 }));
    W.put('rock', W.spots(120, { r: 130, seed: 7, gap: 5, scale: [0.4, 2.4], where: (x, z) => free(x, z) && toWay(x, z) > 4 }));
    W.put('bush', W.spots(150, { r: 120, seed: 8, gap: 3, scale: [0.6, 1.5], where: free }));

    // Shrines: a round floor, broken columns, a bowl for the fire
    run.shrines = SHRINES.map(([x, z], i) => {
      const y = land(x, z), stone = [0.5, 0.48, 0.45], s = { p: V(x, y, z), i, state: 'dark', foes: [] };
      W.block(x, y - 0.55, z, 3.4, 1, 3.4, { colour: stone, pattern: 'stone', bevel: 0.12 }); W.block(x, y + 0.4, z, 1.5, 0.75, 1.5, { colour: stone, pattern: 'stone', bevel: 0.1 });
      for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + i, h = [3.6, 1.2, 2.7, 3.6, 0.8, 2][(k + i * 2) % 6], px = x + Math.cos(a) * 7.6, pz = z + Math.sin(a) * 7.6; if (toWay(px, pz) < 2.2) continue; const g = land(px, pz); W.block(px, g - 0.3, pz, 1.25, 0.6, 1.25, { colour: stone, pattern: 'stone', yaw: a }); W.block(px, g + 0.25, pz, 0.82, h, 0.82, { colour: stone, pattern: 'stone', yaw: a, bevel: 0.12 }); if (h > 3) W.block(px, g + 0.25 + h, pz, 1.2, 0.35, 1.2, { colour: stone, pattern: 'stone', yaw: a }); }
      const bowl = new THREE.Mesh(new THREE.LatheGeometry([[0.12, 0], [0.5, 0.1], [0.72, 0.42], [0.62, 0.42], [0.4, 0.2], [0, 0.16]].map((p) => new THREE.Vector2(...p)), 18), steel); bowl.position.set(x, y + 1.15, z); bowl.castShadow = true; W.root.add(bowl);
      s.fire = V(x, y + 1.4, z); s.lamp = new THREE.PointLight(0xff8a35, 0, 26, 1.7); s.lamp.position.set(x, y + 2.6, z); W.root.add(s.lamp);
      G.zone(V(x, y, z), 9.5, () => wakeShrine(G, s)); return s;
    });

    // The old hall: walls around a court, with a gate that opens for the third fire
    const [hx, hz] = HALL, hy = land(hx, hz), wall = [0.42, 0.4, 0.4];
    for (let k = 0; k < 22; k++) { const a = (k / 22) * 6.283 + 0.1428, x = hx + Math.sin(a) * 16.5, z = hz + Math.cos(a) * 16.5; if (Math.cos(a) > 0.95) continue; const h = 2.6 + 3.4 * bumps(k * 0.7, 3, 5) + (k % 5 === 0 ? 2.5 : 0); W.block(x, land(x, z) - 1, z, 4.75, h + 1, 1.5, { yaw: a, colour: wall, pattern: 'stone', bevel: 0.16 }); }
    for (const s of [-1, 1]) W.block(hx + s * 3.7, hy - 1, hz + 16.2, 1.9, 7.4, 1.9, { colour: wall, pattern: 'stone', bevel: 0.16 }); W.block(hx, hy + 6.1, hz + 16.2, 10.6, 1.1, 2, { colour: wall, pattern: 'stone', bevel: 0.2 });
    let open = 0; run.gate = W.block(hx, hy - 0.4, hz + 16.2, 5.6, 5.6, 0.45, { colour: [0.25, 0.16, 0.1], pattern: 'plank', moves: (dt) => { if (run.open) open = Math.min(1, open + dt / 2.6); return { x: hx, y: hy - 0.4 - open * 5.7, z: hz + 16.2 }; } });
    G.zone(V(hx, hy, hz + 5), 10.5, () => boss(G));

    const h = new Hero(G, { model: 'knight', height: 1.8, at: V(START[0], land(...START), START[1]), yaw: Math.PI, hp: 6, run: 5.4, block: true, show: ['1H_Sword', 'Round_Shield', 'Knight_Helmet', 'Knight_Cape'], blade: ['handslot.r', 0.25, 1.15],
      attacks: [{ clip: '1H_Melee_Attack_Slice_Diagonal', at: 0.4, speed: 1.5 }, { clip: '1H_Melee_Attack_Slice_Horizontal', at: 0.4, speed: 1.5 }, { clip: '1H_Melee_Attack_Chop', at: 0.45, speed: 1.35, damage: 2, push: 7, range: 2 }] });
    h.spawn = h.pos.clone(); h.onDie = () => G.finish(false, { title: 'The night wins', text: 'The fires you lit still burn in the valley.', lines: [['Fires lit', `${run.lit} of 3`], ['Skeletons beaten', run.kills]] });
    G.onKill = (f) => { run.kills++; if (!f.boss && G.chance() < 0.3) drop(G, f.pos); };
    // A few of the dead already walk about
    for (const [x, z] of [[-9, 58], [-1, 20], [6, 14], [23, -14], [-4, -58]]) skeleton(G, x, z, { sight: 9 });
    G.target = run.shrines[0].p;
  },
  begin(G) { G.ui.say('Old watchman', 'The three fires are out, and the dead are walking. Light them again, and the hall will open.'); G.ui.hint('<kbd>W A S D</kbd> walk · <kbd>Left button</kbd> strike · <kbd>Ctrl</kbd> dodge', 8); G.ui.goal('Follow the path to the first shrine'); },
  update(G, dt) {
    const h = G.player, r = G.run; G.ui.bar('hp', h.hp / h.maxHp, { label: 'Life', where: 'bl' }); G.ui.number('fires', `${r.lit} / 3`, { label: 'Fires', where: 'tr' });
    for (const s of r.shrines) if (s.state === 'lit') { const near = s.p.distanceTo(G.camera.position) < 70; if (near) { G.fx.flame(s.fire, dt, { r: 0.42, size: 1, rate: 44 }); s.lamp.intensity = 46 * (1 + 0.12 * Math.sin(G.time * 11) + 0.08 * Math.sin(G.time * 23)); } } else if (s.state === 'fight' && s.foes.every((f) => f.dead)) light(G, s);
    G.ui.mark('goal', h.dead || r.boss ? null : G.target, { far: 11 });
  },
  menu(G, t) { const s = V(-26, land(-26, 34), 34), a = t * 0.05 + 2.2, c = G.camera; c.fov = 48; c.updateProjectionMatrix(); c.position.set(s.x + Math.cos(a) * 15, 0, s.z + Math.sin(a) * 15); c.position.y = Math.max(land(c.position.x, c.position.z) + 1.6, s.y + 2.6); c.lookAt(s.x - 5 * Math.sin(a), s.y + 2.8, s.z + 5 * Math.cos(a)); G.focus.copy(s); },
});

function skeleton(G, x, z, o = {}) {
  const f = new Foe(G, { model: 'minion', height: 1.6, hp: 3, speed: 3.5, at: V(x, land(x, z), z), yaw: G.chance() * 6, show: [], attack: { clip: '1H_Melee_Attack_Slice_Diagonal', damage: 1, range: 1.55, warn: 0.6 }, ...o });
  f.actor.hold(cleaver(), 'handslot.r'); f.blood = [1.1, 1.05, 0.9]; return f;
}
function drop(G, p) { const at = V(p.x, G.solids.ground(p.x, p.z) + 0.75, p.z); G.pickup(heart(), at, () => { G.player.heal(1); G.sounds.play('pick', { vol: 0.6 }); G.fx.burst(at, 12, { colour: [1.4, 0.3, 0.3], speed: 3 }); }, { glow: [1.2, 0.25, 0.25] }); }
function wakeShrine(G, s) {
  s.state = 'fight'; G.sounds.play('boom', { vol: 0.6 }); G.kick(0.3); G.sounds.music('battle'); G.ui.goal(`Defend shrine ${s.i + 1}`); G.ui.big(['The dead rise', 'They heard you', 'The last fire'][s.i], '', 1.6);
  const n = 3 + s.i; for (let k = 0; k < n; k++) { const a = (k / n) * 6.283 + 0.6, x = s.p.x + Math.cos(a) * 5.2, z = s.p.z + Math.sin(a) * 5.2; G.fx.puff(V(x, land(x, z), z), 10, { size: 0.7 }); s.foes.push(skeleton(G, x, z, { spawn: 'Spawn_Ground_Skeletons', guard: 60, sight: 40 })); }
  if (s.i) for (let k = 0; k < s.i; k++) { const a = 2.2 + k * 2.4, x = s.p.x + Math.cos(a) * 6, z = s.p.z + Math.sin(a) * 6, w = new Foe(G, { model: 'warrior', height: 1.9, hp: 6, speed: 3, at: V(x, land(x, z), z), spawn: 'Spawn_Ground_Skeletons', guard: 60, sight: 40, show: ['Skeleton_Warrior_Helmet', 'Skeleton_Warrior_Cloak'], attack: { clip: '1H_Melee_Attack_Chop', damage: 1, range: 1.9, warn: 0.75, push: 9 } }); w.actor.hold(cleaver(1.25), 'handslot.r'); w.blood = [1.1, 1.05, 0.9]; s.foes.push(w); }
}
function light(G, s) {
  const r = G.run, h = G.player; s.state = 'lit'; r.lit++; h.spawn = s.p.clone().add(V(0, 1.5, 3)); h.heal(3); G.note(`fire ${r.lit} is lit`); G.sounds.play('fire', { vol: 1 }); G.sounds.play('good', { vol: 0.8 }); G.sounds.music('wonder'); s.lamp.intensity = 40; G.fx.burst(s.fire, 60, { colour: [1.6, 0.6, 0.15], speed: 8, up: 4, size: 0.2, life: 1.3 }); G.fx.ring(V(s.p.x, s.p.y + 0.1, s.p.z), { r: 14, life: 1.1 });
  const y0 = Math.atan2(h.pos.x - s.p.x, h.pos.z - s.p.z); G.cut(3, (t, c, k) => { const a = y0 + 0.5 + k * 0.7, d = mix(8, 10, k); c.position.set(s.p.x + Math.sin(a) * d, s.p.y + mix(2.4, 4.6, k), s.p.z + Math.cos(a) * d); c.lookAt(s.p.x, s.p.y + 2.1, s.p.z); });
  G.after(0.5, () => G.sky.blend('night', 'sunset', [0, 0.5, 0.75, 1][r.lit])); G.ui.big(r.lit < 3 ? 'The fire is lit' : 'The valley is awake', r.lit < 3 ? 'Your wounds close' : 'The gate of the old hall opens', 2.6);
  if (r.lit < 3) { G.target = r.shrines[r.lit].p; G.ui.goal(`Go to shrine ${r.lit + 1}`); } else { r.open = true; G.target = V(HALL[0], land(...HALL), HALL[1] + 4); G.ui.goal('Enter the old hall'); G.ui.say('Old watchman', 'One of them remembers how to be a king. Watch the red ring when he swings.'); }
}
function boss(G) {
  const r = G.run; if (r.boss) return; const [x, z] = HALL, y = land(x, z - 6); r.open = false; G.sounds.music('battle'); G.ui.goal('Send the king back to sleep'); G.sounds.play('growl', { vol: 1, rate: 0.7 });
  const b = (r.boss = new Foe(G, { model: 'warrior', name: 'The King Who Woke', boss: true, height: 3.3, hp: 48, speed: 3.1, walk: 1.6, at: V(x, y, z - 6), yaw: 0, sight: 60, guard: 200, spawn: 'Skeletons_Awaken_Standing', tint: [1, 0.82, 0.62], show: ['Skeleton_Warrior_Helmet', 'Skeleton_Warrior_Cloak'] })); b.actor.hold(cleaver(2.1), 'handslot.r'); b.blood = [1.4, 0.8, 0.4];
  b.blows = [{ clip: '2H_Melee_Attack_Slice', range: 3.3, arc: 2.4, warn: 0.85, damage: 1, push: 11, rest: 1 }, { clip: '2H_Melee_Attack_Chop', range: 4, ring: true, arc: 6.3, warn: 1.15, damage: 2, push: 13, rest: 1.5 }];
  b.onHurt = () => { if (!r.called && b.hp < b.maxHp * 0.5) { r.called = true; G.ui.big('The king calls his guard', '', 1.8); G.sounds.play('growl', { rate: 0.6 }); for (const s of [-1, 1]) skeleton(G, x + s * 8, z + 2, { spawn: 'Spawn_Ground_Skeletons', sight: 60, guard: 90 }); } };
  b.onDie = () => { G.slow = 0.35; G.kick(0.8); G.after(0.6, () => { G.slow = 1; }); for (const f of G.each('foe')) if (f !== b && !f.dead) f.hurt(99); const t = Math.round(G.time); G.finish(true, { title: 'The valley sleeps', text: 'Three fires burn, and nothing walks between them but the wind.', score: t, least: true, lines: [['Time', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`], ['Skeletons beaten', r.kills + 1], ['Wounds taken', G.player.taken || 0]] }); };
  G.player.spawn = V(x, land(x, z + 10), z + 10); G.cut(2.8, (t, c, k) => { c.position.set(x + mix(3.4, 2, k), y + mix(0.7, 1.5, k), z - 6 + mix(6.4, 5, k)); c.lookAt(x, y + 2.4, z - 6); c.fov = 46; c.updateProjectionMatrix(); }, () => G.ui.big('The King Who Woke', '', 1.8));
}
game.start();
