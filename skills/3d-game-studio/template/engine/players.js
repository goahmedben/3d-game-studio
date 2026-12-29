// Who the player is: somebody on foot, a car, or something that flies.
import * as THREE from 'three';
import { V, clamp, damp, turnTo, flat, mix } from './tools.js';

/**
 * On foot. view: 'third', 'first', 'side' (runs left and right), 'top'.
 * attacks: [{ clip, damage, range, arc, at (share of the clip when it lands), time, push }], one after the other in a combo.
 * shot: { damage, every, range, speed, colour, ammo } for weapons that shoot (always in first person).
 */
export class Hero {
  constructor(game, { model = null, height = 1.75, clips, show, hide, at = V(), yaw = 0, view = 'third', walk = 2.2, run = 5.6, jump = 1.5, jumps = 1, gravity = 24, hp = 5, attacks = null, shot = null, dash = true, distance = 4.6, block = false, weapon = null, blade = null, actor = null, radius = 0.36 } = {}) {
    Object.assign(this, { game, view, walkSpeed: walk, runSpeed: run, jumpV: Math.sqrt(2 * gravity * jump), jumps, gravity, hp, maxHp: hp, attacks, shot, canDash: dash, distance, blocks: block, side: 'us', kind: 'hero' });
    this.pos = at.clone(); this.vel = V(); this.r = radius; this.h = height; this.yaw = yaw; this.stands = true; this.left = jumps; this.mouse = view !== 'side' && view !== 'top'; this.look = { yaw, pitch: view === 'first' ? 0 : 0.22 }; this.safe = 0; this.coyote = 0; this.want = 0; this.combo = 0; this.act = null; this.cool = 0; this.lift = 0; this.stamina = 1; this.ghost = V();
    if (model || actor) { this.actor = actor || game.actor(model, { height, clips, show, hide }); game.scene.add(this.actor.g); this.actor.g.position.copy(this.pos); }
    if (view === 'first' && this.actor) this.actor.g.visible = false;
    if (weapon) { this.gun = typeof weapon === 'string' ? game.actor(weapon, { length: 0.6 }).g : weapon; game.scene.add(this.gun); this.gun.traverse((o) => { o.castShadow = false; }); }
    this.blade = blade; // [bone name, near the hand, tip] in metres along the weapon
    if (blade) { this.trail = game.fx.trail(); this.bladeBone = this.actor.bone(blade[0]); }
    game.player = this; game.add(this); this.eye = V(); this.camAt = null;
  }
  get busy() { return !!this.act || this.near; }
  dispose() { this.actor?.dispose(); this.gun?.removeFromParent(); }
  update(dt) {
    const G = this.game, I = G.input, A = this.actor; this.safe -= dt; this.cool -= dt; this.age = (this.age || 0) + dt;
    if (this.dead) { this.vel.x *= Math.exp(-6 * dt); this.vel.z *= Math.exp(-6 * dt); this.vel.y -= this.gravity * dt; G.solids.move(this, dt); A?.g.position.copy(this.pos); A?.update(dt); return; }
    const free = !G.film && !G.over;
    if (this.mouse && free) { this.look.yaw -= I.look.x; this.look.pitch = clamp(this.look.pitch + I.look.y, this.view === 'first' ? -1.45 : -0.5, 1.35); }
    // Direction on the screen → direction in the world
    let x = free ? I.move.x : 0, z = free ? I.move.y : 0; const a = this.view === 'side' || this.view === 'top' ? Math.PI : this.look.yaw; if (this.view === 'side') z = 0;
    const wx = Math.sin(a) * z - Math.cos(a) * x, wz = Math.cos(a) * z + Math.sin(a) * x, push = Math.min(1, Math.hypot(x, z));
    const blocking = (this.blocking = this.blocks && free && I.down('alt') && this.stands && !this.act);
    let top = blocking ? this.walkSpeed * 0.6 : this.runSpeed * (I.down('run') && this.stamina > 0.05 ? 1.28 : 1); if (I.touch && push < 0.55) top = this.walkSpeed;
    this.stamina = clamp(this.stamina + (I.down('run') && push > 0.5 ? -0.16 : 0.3) * dt, 0, 1);
    if (this.act) this.acting(dt, wx, wz, push);
    else {
      const k = this.stands ? 13 : 4.5; this.vel.x = damp(this.vel.x, wx * top, k, dt); this.vel.z = damp(this.vel.z, wz * top, k, dt);
      if (push > 0.1 && this.view !== 'first') this.yaw += turnTo(this.yaw, Math.atan2(wx, wz)) * (1 - Math.exp(-14 * dt)); if (this.view === 'first') this.yaw = this.look.yaw;
      if (free) this.actions(wx, wz, push);
    }
    // Jumps forgive: a little too early and a little too late both count
    this.coyote = this.stands ? 0.12 : this.coyote - dt; this.want -= dt; if (free && I.hit('jump')) this.want = 0.13; if (this.stands) this.left = this.jumps;
    if (this.want > 0 && !(this.act && this.act.kind !== 'attack') && (this.coyote > 0 || (this.left > 0 && this.jumps > 1))) { this.vel.y = this.jumpV; this.left = this.coyote > 0 ? this.jumps - 1 : this.left - 1; this.want = this.coyote = 0; this.stands = false; this.on = null; this.act = null; G.sounds.play('jump', { vol: 0.5 }); G.fx.puff(this.pos, 4, { size: 0.3 }); A?.play('jump', { fade: 0.08, again: true, speed: 1.1 }); }
    if (!this.stands && this.vel.y > 0 && !I.down('jump') && !I.robot) this.vel.y -= this.gravity * 0.9 * dt; // a short press is a short jump
    this.vel.y = Math.max(-32, this.vel.y - this.gravity * dt); const air = !this.stands, down = this.vel.y; G.solids.move(this, dt);
    if (air && this.stands && down < -5) { G.sounds.play('land', { vol: 0.6 }); G.fx.puff(this.pos, 7); if (this.hardLanding && down < -this.hardLanding) this.hurt(1); }
    if (this.view === 'side') this.pos.z = this.lane || 0;
    const s = Math.hypot(this.vel.x, this.vel.z);
    if (this.stands && s > 1) { this.paces = (this.paces || 0) + s * dt; if (this.paces > (s > 4 ? 1.35 : 0.8)) { this.paces = 0; G.sounds.play('step', { vol: 0.25 }); if (s > 4) G.fx.puff(this.pos, 1, { size: 0.22, alpha: 0.25 }); } }
    if (A) {
      if (!this.act) { if (blocking) A.play(A.has('block') ? 'block' : 'idle'); else if (!this.stands && this.air > 0.12) A.play('jump', { fade: 0.15 }); else if (this.stands) A.go(s); }
      this.air = this.stands ? 0 : (this.air || 0) + dt; this.lift = damp(this.lift, 0, 14, dt); A.g.position.copy(this.pos); A.g.rotation.y = this.yaw; A.update(dt);
      if (this.blade && this.act?.kind === 'attack' && this.act.k > 0.12 && this.act.k < 0.72) { A.g.updateMatrixWorld(true); const b = this.bladeBone, q = b.getWorldQuaternion(new THREE.Quaternion()), p = b.getWorldPosition(V()), d = V(...(this.blade[3] || [0, 1, 0])).applyQuaternion(q); this.trail.add(p.clone().addScaledVector(d, this.blade[1]), p.clone().addScaledVector(d, this.blade[2])); }
    }
    if (this.pos.y < (this.floor ?? -40)) this.fall();
    this.near = G.things.some((t) => t.hp > 0 && t.side && t.side !== this.side && !t.dead && flat(t.pos, this.pos) < 5);
  }
  actions(wx, wz, push) {
    const I = this.game.input, G = this.game;
    if (this.canDash && I.hit('dash') && this.cool <= 0 && this.stands) { const d = push > 0.2 ? Math.atan2(wx, wz) : this.yaw; if (this.view !== 'first') this.yaw = d; this.act = { kind: 'dash', t: 0, len: 0.42, dir: d }; this.safe = 0.36; this.cool = 0.75; this.actor?.play('dash', { once: true, again: true, speed: 1.35, fade: 0.06 }); G.sounds.play('dash', { vol: 0.45 }); G.fx.puff(this.pos, 6); return; }
    if (this.shot) { this.loaded = (this.loaded ?? 0) - 1 / 60; if ((I.down('attack') || I.hit('attack')) && this.loaded <= 0) this.shoot(); } else if (this.attacks && I.hit('attack')) this.swing();
    if (I.hit('use')) this.onUse?.();
  }
  swing() {
    const G = this.game, n = this.age - (this.lastSwing ?? -9) < 0.75 ? (this.combo + 1) % this.attacks.length : 0, a = { damage: 1, range: 1.7, arc: 2.1, at: 0.42, push: 3.5, speed: 1.35, lunge: 3.2, ...this.attacks[n] }; this.combo = n;
    // Turn to the nearest enemy that is roughly ahead
    let t = null, best = a.range + 2.6; for (const e of G.things) if (e.hp > 0 && !e.dead && e.side !== this.side && e.side) { const d = flat(e.pos, this.pos), off = Math.abs(turnTo(this.yaw, Math.atan2(e.pos.x - this.pos.x, e.pos.z - this.pos.z))); if (off < 1.9 && d + off * 0.8 < best) { best = d + off * 0.8; t = e; } }
    if (t) { this.yaw = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z); a.lunge *= clamp(flat(t.pos, this.pos) - (t.r || 0.4) - 0.7, 0, 1.6); }
    const len = this.actor?.play(a.clip || 'attack', { once: true, again: true, speed: a.speed, fade: 0.09 }) || a.time || 0.45; this.act = { kind: 'attack', t: 0, k: 0, len: Math.min(len, a.time || 0.8), a }; G.sounds.play('swing', { vol: 0.4, rate: 1 + n * 0.08 });
  }
  acting(dt) {
    const c = this.act, G = this.game; c.t += dt; c.k = c.t / c.len;
    if (c.kind === 'dash') { const s = this.runSpeed * 2.1 * (1 - c.k * 0.75); this.vel.x = Math.sin(c.dir) * s; this.vel.z = Math.cos(c.dir) * s; }
    else if (c.kind === 'attack') {
      const s = c.k < c.a.at ? c.a.lunge : 0; this.vel.x = damp(this.vel.x, Math.sin(this.yaw) * s, 18, dt); this.vel.z = damp(this.vel.z, Math.cos(this.yaw) * s, 18, dt);
      if (!c.done && c.k >= c.a.at) { c.done = true; const n = G.strike(this, c.a); if (n) { G.hold(0.055 + 0.02 * c.a.damage); G.kick(0.16 + 0.08 * c.a.damage); this.hits = (this.hits || 0) + n; } }
      if (c.done && G.input.hit('attack')) c.next = true; if (c.done && c.k > 0.72 && c.next) { this.lastSwing = this.age; this.act = null; return this.swing(); }
      if (c.done && G.input.press.has('dash')) { this.act = null; return; }
    } else { this.vel.x = damp(this.vel.x, 0, 7, dt); this.vel.z = damp(this.vel.z, 0, 7, dt); }
    if (c.k >= 1) { if (c.kind === 'attack') this.lastSwing = this.age; this.act = null; }
  }
  /** A shot along the view: at once for guns, or a flying ball when shot.speed is set. */
  shoot() {
    const G = this.game, s = { damage: 1, every: 0.22, range: 80, colour: [1, 0.75, 0.3], sound: 'hit', ...this.shot }; if (this.ammo !== undefined) { if (this.ammo <= 0) { G.sounds.play('click'); this.loaded = 0.3; return; } this.ammo--; } this.loaded = s.every;
    const from = this.view === 'first' ? this.eye.clone() : this.pos.clone().add(V(0, this.h * 0.65, 0)), dir = this.view === 'first' ? V(Math.sin(this.look.yaw) * Math.cos(this.look.pitch), -Math.sin(this.look.pitch), Math.cos(this.look.yaw) * Math.cos(this.look.pitch)) : V(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const muzzle = this.gun ? this.gun.localToWorld(V(...(s.muzzle || [0, 0.05, 0.4]))) : from.clone().addScaledVector(dir, 0.6); G.sounds.play(s.sound, { vol: 0.5, rate: 1.4 }); G.fx.burst(muzzle, 5, { colour: s.colour, speed: 2.5, size: 0.14, life: 0.12, up: 0 }); this.recoil = 1; this.actor?.has('cast') && this.view !== 'first' && this.actor.play('cast', { once: true, again: true, speed: 1.8 });
    if (s.speed) { const p = muzzle.clone(), v = dir.clone().multiplyScalar(s.speed); let left = s.range; G.add({ kind: 'ball', pos: p, update: function (dt) { p.addScaledVector(v, dt); left -= s.speed * dt; G.fx.one(p, V(), { colour: s.colour, size: s.size || 0.35, life: 0.22, fall: 0 }); const t = G.things.find((t) => t.hp > 0 && !t.dead && t.side && t.side !== 'us' && flat(t.pos, p) < (t.r || 0.4) + 0.35 && p.y > t.pos.y - 0.2 && p.y < t.pos.y + (t.h || 1.6) + 0.2); if (t) t.hurt(s.damage, dir, 3); if (t || left < 0 || p.y < G.solids.ground(p.x, p.z) || [...G.solids.near(p.x, p.z, 0.2)].some((q) => p.y > q.y0 && p.y < q.y1 && q.constructor && G.solids.constructor.push(q, p.x, p.z, 0.1))) { this.gone = true; G.fx.burst(p, 10, { colour: s.colour, speed: 4 }); } } }); return; }
    let best = s.range * G.solids.sight(from, from.clone().addScaledVector(dir, s.range)), hit = null;
    for (const t of G.things) { if (!(t.hp > 0) || t.dead || !t.side || t.side === this.side) continue; const c = t.pos.clone().add(V(0, (t.h || 1.6) * 0.55, 0)).sub(from), l = c.dot(dir); if (l < 0 || l > best) continue; const off = c.addScaledVector(dir, -l); if (Math.hypot(off.x, off.z) < (t.r || 0.4) + 0.12 && Math.abs(off.y) < (t.h || 1.6) * 0.55) { best = l; hit = t; } }
    const end = from.clone().addScaledVector(dir, best); if (hit) { hit.hurt(s.damage, dir, 2, this); this.hits = (this.hits || 0) + 1; } G.fx.burst(end, hit ? 8 : 5, { colour: s.colour, speed: 3 }); for (let i = 1; i < 7; i++) G.fx.one(muzzle.clone().lerp(end, i / 8), V(), { colour: s.colour, size: 0.07, life: 0.09, fall: 0 });
  }
  hurt(n, dir = V(), push = 5, by = null) {
    if (this.dead || this.safe > 0 || this.game.over) return false; const G = this.game;
    if (this.blocking && by && Math.abs(turnTo(this.yaw, Math.atan2(by.pos.x - this.pos.x, by.pos.z - this.pos.z))) < 1.2) { G.sounds.play('clang', { vol: 0.6 }); G.fx.burst(this.pos.clone().add(V(0, 1.1, 0)).addScaledVector(dir, -0.5), 12, { colour: [1.4, 1, 0.5], speed: 4 }); this.vel.addScaledVector(dir, push * 0.6); by.stagger?.(); this.safe = 0.2; return false; }
    this.hp -= n; this.safe = 0.9; this.taken = (this.taken || 0) + n; this.vel.x += dir.x * push; this.vel.z += dir.z * push; G.ui.hurt(0.8); G.kick(0.4); G.sounds.play('hurt', { vol: 0.8 }); this.actor?.flash(new THREE.Color(1, 0.2, 0.15)); this.onHurt?.();
    if (this.hp <= 0) this.die(); else if (this.actor?.has('hurt')) { this.actor.play('hurt', { once: true, again: true, speed: 1.6, fade: 0.05 }); this.act = { kind: 'hurt', t: 0, len: 0.28 }; } return true;
  }
  die() { this.dead = true; this.hp = 0; this.game.note('the hero died'); this.actor?.play('die', { once: true, fade: 0.1 }); this.onDie ? this.onDie() : this.game.finish(false); }
  /** Fell out of the world: back to the last safe place, for one life. */
  fall() { this.falls = (this.falls || 0) + 1; this.game.note('fell'); const p = this.spawn || V(0, this.game.solids.ground(0, 0), 0); this.pos.copy(p); this.vel.set(0, 0, 0); this.safe = 0; this.camAt = null; this.act = null; this.hurt(1, V(), 0); this.safe = 1.5; }
  heal(n = 1) { this.hp = Math.min(this.maxHp, this.hp + n); }
  camera(dt, c) {
    const G = this.game, H = this.h; c.fov = damp(c.fov, this.view === 'first' ? 72 : 56, 4, dt); c.updateProjectionMatrix();
    if (this.view === 'first') {
      const s = Math.hypot(this.vel.x, this.vel.z), b = this.stands ? Math.sin((this.age || 0) * 10) * 0.022 * Math.min(1, s / 4) : 0; this.eye.set(this.pos.x, this.pos.y + H * 0.92 + b, this.pos.z); c.position.copy(this.eye); const d = V(Math.sin(this.look.yaw) * Math.cos(this.look.pitch), -Math.sin(this.look.pitch), Math.cos(this.look.yaw) * Math.cos(this.look.pitch)); c.lookAt(this.eye.clone().add(d)); this.recoil = damp(this.recoil || 0, 0, 12, dt);
      if (this.gun) { c.updateMatrixWorld(true); this.gun.position.copy(c.localToWorld(V(0.24 + b * 0.5, -0.22 - Math.abs(b), -0.52 + this.recoil * 0.08))); this.gun.quaternion.copy(c.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(this.recoil * 0.16, Math.PI, 0))); this.gun.updateMatrixWorld(true); } return;
    }
    const at = this.pos.clone(); at.y += H * 0.78; this.camAt ||= at.clone(); const k = 1 - Math.exp(-15 * dt); this.camAt.x += (at.x - this.camAt.x) * k; this.camAt.z += (at.z - this.camAt.z) * k; this.camAt.y += (at.y - this.camAt.y) * (1 - Math.exp(-(this.stands ? 9 : 4.5) * dt)); if (this.camAt.distanceTo(at) > 6) this.camAt.copy(at);
    if (this.view === 'side') { const x = clamp(this.vel.x * 0.35, -2, 2); this.ahead = damp(this.ahead || 0, x, 2, dt); c.position.set(this.camAt.x + this.ahead, this.camAt.y + this.distance * 0.32, (this.lane || 0) + this.distance * 2.1); c.lookAt(this.camAt.x + this.ahead, this.camAt.y + 0.4, this.lane || 0); return; }
    if (this.view === 'top') { c.position.set(this.camAt.x, this.camAt.y + this.distance * 2.3, this.camAt.z + this.distance * 1.5); c.lookAt(this.camAt.x, this.camAt.y, this.camAt.z); return; }
    // With no mouse the camera swings in behind by itself
    const s = Math.hypot(this.vel.x, this.vel.z); if ((G.input.touch || G.input.robot) && s > 1.5) this.look.yaw += turnTo(this.look.yaw, Math.atan2(this.vel.x, this.vel.z)) * Math.min(1, dt * (G.input.robot ? 2.2 : 1.1));
    const y = this.look.yaw, p = this.look.pitch, d = V(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)), side = V(-Math.cos(y), 0, Math.sin(y)).multiplyScalar(0.38 * (H / 1.75)), look = this.camAt.clone().add(side), D = this.distance * (H / 1.75), see = clamp(G.solids.sight(look, look.clone().addScaledVector(d, D), 0.28) * D, 0.7, D); this.dist = see < (this.dist ?? D) ? damp(this.dist ?? D, see, 22, dt) : damp(this.dist ?? D, see, 3.5, dt);
    c.position.copy(look).addScaledVector(d, this.dist); c.position.y = Math.max(c.position.y, G.solids.ground(c.position.x, c.position.z) + 0.3); c.lookAt(look); if (this.actor) this.actor.g.visible = this.dist > 0.95 || this.dist > D * 0.5;
  }
  /** Plays by itself: goes to game.target, fights what is near, jumps over what is in the way. */
  pilot() {
    const G = this.game; if (this.dead) return {}; let foe = null, fd = this.shot ? 22 : 7; for (const t of G.things) if (t.hp > 0 && !t.dead && t.side && t.side !== this.side) { const d = this.pos.distanceTo(t.pos); if (d < fd && (!this.shot || G.solids.sight(this.pos.clone().add(V(0, 1.4, 0)), t.pos.clone().add(V(0, 1, 0))) > 0.95)) { fd = d; foe = t; } }
    const to = (foe && (this.attacks || this.shot) ? foe.pos : null) || G.target; if (!to) return {}; const o = { press: [], hold: [] }, d = flat(to, this.pos), t = G.time, via = d > 1.5 && Math.abs(to.y - this.pos.y) < 6 && !this.jumpy ? G.solids.way(this.pos, to, this.r + 0.08, (this.memo ||= {}), t) : to, a = Math.atan2(via.x - this.pos.x, via.z - this.pos.z);
    let dir = a, go = 1; if (foe && this.shot) { if (this.view === 'first') { this.look.yaw += turnTo(this.look.yaw, Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z)) * 0.2; this.look.pitch += (Math.atan2(this.pos.y + this.h * 0.92 - foe.pos.y - (foe.h || 1.6) * 0.55, d) - this.look.pitch) * 0.2; } o.hold.push('attack'); go = d > 9 ? 0.8 : d < 5 ? -0.8 : 0; if (!go) { dir = a + Math.PI / 2 * (Math.sin(t) > 0 ? 1 : -1); go = 0.6; } }
    else if (foe && this.attacks) { const reach = (this.attacks[0].range || 1.7) + (foe.r || 0.4) - 0.3; if (d < reach) { go = 0; if (Math.floor(t * 6) !== this.tapped) { this.tapped = Math.floor(t * 6); o.press.push('attack'); } } if (foe.winding && d < reach + 1.4 && G.chance() < 0.11) { o.press.push('dash'); dir = a + 2; go = 1; } }
    else if (this.view === 'first') { this.look.yaw += turnTo(this.look.yaw, a) * 0.12; this.look.pitch *= 0.95; }
    const s = Math.hypot(this.vel.x, this.vel.z); this.slowT = go && s < 0.8 && !this.act ? (this.slowT || 0) + 1 / 60 : 0; if (this.slowT > 0.35 && this.stands) { o.press.push('jump'); if (this.slowT > 1.2) { this.detour = 1.1; this.turn = -(this.turn || 1); this.slowT = 0; } } if ((this.detour = (this.detour || 0) - 1 / 60) > 0) dir += 1.35 * this.turn;
    const n = V(Math.sin(dir), 0, Math.cos(dir)); if (this.stands && go > 0 && G.solids.floor(this.pos.x + n.x * 0.9, this.pos.z + n.z * 0.9, this.pos.y + 0.5).h < this.pos.y - 1.5 && G.target?.y > this.pos.y - 3) { o.press.push('jump'); this.jumpy = true; }
    if (this.jumpy) { const v = this.vel.x * n.x + this.vel.z * n.z, down = Math.max(0, (this.vel.y + Math.sqrt(Math.max(0, this.vel.y ** 2 + 2 * this.gravity * Math.max(0, this.pos.y - to.y)))) / this.gravity); if (!this.stands) { go = clamp((d - v * Math.min(down, 0.25)) / 1.1, -0.7, 1); if (this.vel.y < -1 && this.left > 0 && this.jumps > 1 && d > 0.9 + v * down) o.press.push('jump'); } else if (d < 1.2) go = clamp(d, 0.25, 1); }
    if (d < 0.35) go = 0; const wx = n.x * go, wz = n.z * go;
    if (this.view === 'side') { o.x = Math.sign(to.x - this.pos.x) * Math.abs(go); return o; } if (this.view === 'top') { o.x = wx; o.y = -wz; return o; }
    const y = this.look.yaw; o.x = -(wx * Math.cos(y) - wz * Math.sin(y)); o.y = wx * Math.sin(y) + wz * Math.cos(y); return o;
  }
}

/** A car that is fun before it is correct. drift: how far it slides with the brake held. */
export class Car {
  constructor(game, { model, length = 3.6, yaw = 0, at = V(), top = 34, power = 17, grip = 7.5, turn = 2.1, drift = 1.8, wheels = /wheel/i, front = /front/i, body = /^body|chassis/i, player = true, hide, tint } = {}) {
    Object.assign(this, { game, top, power, grip, steerK: turn, driftK: drift, side: player ? 'us' : null, kind: player ? 'car' : 'rival' }); this.actor = game.actor(model, { length, hide, tint }); this.pos = at.clone(); this.vel = V(); this.yaw = yaw; this.r = length * 0.3; this.h = this.actor.height; this.stands = true; this.step = 0.5; this.steer = 0; this.boostT = 0; this.up = V(0, 1, 0); this.lean = 0; this.nose = 0; this.spin = 0; this.gravity = 26;
    this.wheels = []; this.actor.m.traverse((o) => { const n = o.userData.name || o.name; if (wheels.test(n)) { o.rotation.order = 'YXZ'; const b = new THREE.Box3().setFromObject(o), s = b.getSize(V()); this.wheels.push({ o, front: front.test(n), r: Math.max(0.12, s.y / 2) }); } if (body.test(n)) this.shell = o; });
    if (this.shell) this.shellY = this.shell.position.y; if (player) { game.player = this; this.camYaw = yaw; } game.add(this); this.drive = { gas: 0, turn: 0, slide: false };
  }
  get speed() { return Math.hypot(this.vel.x, this.vel.z); }
  boost(s = 1.2) { this.boostT = Math.max(this.boostT, s); this.game.sounds.play('boost', { at: this.side ? null : this.pos, vol: 0.6 }); }
  update(dt) {
    const G = this.game, I = G.input, D = this.drive; if (this.side) { const free = !G.film && !G.over && !this.hold; D.gas = free ? clamp(I.move.y + (I.gas || 0) + (I.touch && !I.move.y ? 0.9 : 0), -1, 1) : 0; D.turn = free ? I.move.x : 0; D.slide = free && (I.down('jump') || I.down('dash')); if (free && I.hit('reset')) this.reset(); }
    const f = V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), r = V(f.z, 0, -f.x); let v = this.vel.dot(f), s = this.vel.dot(r); this.boostT -= dt; const rough = this.rough ? this.rough(this.pos) : 0, top = this.top * (this.boostT > 0 ? 1.35 : 1) * (1 - 0.45 * rough) * (this.pace || 1);
    const wheel = this.stands ? 1 : 0.15; this.steer = damp(this.steer, D.turn, 9, dt);
    if (D.gas > 0) v += this.power * D.gas * (this.boostT > 0 ? 2.2 : 1) * Math.max(0, 1 - v / top) * wheel * dt * 1.35; else if (D.gas < 0) v += (v > 0.5 ? -30 : -9 * Math.max(0, 1 + v / 9)) * wheel * dt; if (this.boostT > 0) v = Math.max(v, damp(v, top, 2.2, dt)); v -= (v * (D.gas ? 0.06 : 0.35) + Math.max(0, Math.abs(v) - top) * Math.sign(v) * 1.4) * wheel * dt; if (this.hold) v *= Math.exp(-8 * dt);
    const sliding = D.slide && Math.abs(v) > 9 && this.stands; this.sliding = sliding && Math.abs(this.steer) > 0.25; const bite = this.steerK * clamp(Math.abs(v) / 7, 0, 1) * (1 - 0.42 * clamp(Math.abs(v) / this.top, 0, 1)) * (sliding ? 1.45 : 1); this.yaw -= this.steer * bite * Math.sign(v) * wheel * dt; s *= Math.exp(-(sliding ? this.driftK : this.grip * (1 - 0.35 * rough)) * wheel * dt);
    this.vel.x = f.x * v + r.x * s; this.vel.z = f.z * v + r.z * s;
    // A long drift pays with a push out of the bend
    if (this.sliding) { this.charge = Math.min(1.6, (this.charge || 0) + dt); } else { if (this.charge > 0.55 && this.stands) this.boost(this.charge * 0.75); this.charge = 0; }
    this.vel.y -= this.gravity * dt; const y = this.pos.y, stood = this.stands; G.solids.move(this, dt); if (this.stands && stood) this.climb = damp(this.climb || 0, (this.pos.y - y) / dt, 12, dt); if (stood && !this.stands && this.climb > 2) this.vel.y = Math.min(9, this.climb * 0.8); if (!stood && this.stands) { this.climb = 0; if (this.fell > 5) { this.bump = 0.12; if (this.side) { G.sounds.play('land'); G.kick(0.2); } G.fx.puff(this.pos, 8); } }
    if (this.hit && this.hit.speed > 5) { if (this.side) { G.kick(Math.min(0.6, this.hit.speed / 30)); G.sounds.play('crash', { vol: Math.min(1, this.hit.speed / 18) }); this.bumps = (this.bumps || 0) + 1; } G.fx.burst(this.pos.clone().add(V(-this.hit.x * this.r, 0.5, -this.hit.z * this.r)), 10, { speed: 6 }); }
    for (const o of G.things) if (o !== this && o.wheels && o.pos.distanceTo(this.pos) < this.r + o.r + 0.5) { const n = V().subVectors(this.pos, o.pos).setY(0), d = n.length() || 1; n.divideScalar(d); const over = this.r + o.r + 0.5 - d; this.pos.addScaledVector(n, over * 0.5); o.pos.addScaledVector(n, -over * 0.5); const k = this.vel.dot(n) - o.vel.dot(n); if (k < 0) { this.vel.addScaledVector(n, -k * 0.7); o.vel.addScaledVector(n, k * 0.7); if (this.side && k < -4) { G.sounds.play('crash', { vol: 0.4 }); G.kick(0.15); } } }
    // Lie on the ground, lean in bends
    const e = 1.1, g = G.solids.ground, n = this.stands ? V(g(this.pos.x - e, this.pos.z) - g(this.pos.x + e, this.pos.z), 2 * e, g(this.pos.x, this.pos.z - e) - g(this.pos.x, this.pos.z + e)).normalize() : V(0, 1, 0); this.up.lerp(this.on ? V(0, 1, 0) : n, 1 - Math.exp(-(this.stands ? 12 : 1.5) * dt)).normalize();
    this.lean = damp(this.lean, -this.steer * clamp(v / 18, -1, 1) * 0.1, 7, dt); this.nose = damp(this.nose, clamp((D.gas > 0 ? -0.045 : D.gas < 0 && v > 2 ? 0.07 : 0) - (this.boostT > 0 ? 0.06 : 0), -0.12, 0.1), 6, dt); this.bump = damp(this.bump || 0, 0, 9, dt);
    const A = this.actor, q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), this.up); A.g.position.copy(this.pos); A.g.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), this.yaw)); if (this.shell) { this.shell.rotation.set(this.nose, 0, this.lean); this.shell.position.y = this.shellY - this.bump / A.k; } else { A.g.rotateX(this.nose); A.g.rotateZ(this.lean); }
    this.spin += (v / (this.wheels[0]?.r || 0.4)) * dt; for (const w of this.wheels) { w.o.rotation.x = this.spin; if (w.front) w.o.rotation.y = -this.steer * 0.42; } A.update(dt);
    if (this.stands && (this.sliding || (rough > 0.5 && v > 10))) for (const k of [-1, 1]) if (G.chance() < dt * 40) G.fx.puff(this.pos.clone().addScaledVector(f, -this.r * 1.2).addScaledVector(r, k * this.r * 0.8), 1, { size: 0.55, colour: rough > 0.5 ? [0.5, 0.4, 0.28] : [0.8, 0.8, 0.82], alpha: 0.35 });
    if (this.charge > 0.55 && G.chance() < dt * 50) G.fx.burst(this.pos.clone().addScaledVector(f, -this.r * 1.3), 1, { colour: this.charge > 1.2 ? [1.4, 0.4, 1.6] : [0.4, 0.9, 1.8], speed: 3, size: 0.14, life: 0.3 }); if (this.boostT > 0) G.fx.flame(this.pos.clone().addScaledVector(f, -this.r * 1.7).add(V(0, 0.45, 0)), dt, { r: 0.12, size: 0.6, colour: [0.5, 0.9, 2], rate: 70 });
    if (this.side) { G.speedNow = clamp((v - this.top * 0.75) / this.top, 0, 0.6) * 1.6; G.sounds.loop('engine', G.assets.engine?.sound ? 'engine' : 'fire', { vol: 0.12 + 0.22 * Math.abs(D.gas), rate: 0.6 + (Math.abs(v) / this.top) * 1.25 }); if (G.assets.skid?.sound) G.sounds.loop('skid', 'skid', { vol: this.sliding ? 0.35 : 0 }); if (this.pos.y < (this.floor ?? -40)) this.reset(); }
  }
  rest(dt) { this.actor.update(dt); }
  dispose() { this.actor.dispose(); }
  /** Back on the road. */
  reset() { const T = this.game.track; if (T) { const u = T.nearest(this.pos), p = T.at(u), d = T.dir(u); this.pos.copy(p); this.yaw = Math.atan2(d.x, d.z); } this.vel.set(0, 0, 0); this.camYaw = this.yaw; this.resets = (this.resets || 0) + 1; }
  camera(dt, c) {
    const v = this.speed, back = this.vel.dot(V(Math.sin(this.yaw), 0, Math.cos(this.yaw))) < -2, want = v > 3 && !back ? Math.atan2(this.vel.x, this.vel.z) : this.yaw; this.camYaw += turnTo(this.camYaw, this.yaw + turnTo(this.yaw, want) * 0.45) * (1 - Math.exp(-6 * dt)); const L = this.r / 1.08, d = (5.6 + v * 0.045) * L, h = (2.5 + v * 0.008) * L; this.camP ||= this.pos.clone(); this.camP.x = this.pos.x; this.camP.z = this.pos.z; this.camP.y = damp(this.camP.y, this.pos.y, 9, dt);
    c.position.set(this.camP.x - Math.sin(this.camYaw) * d, this.camP.y + h, this.camP.z - Math.cos(this.camYaw) * d); c.position.y = Math.max(c.position.y, this.game.solids.ground(c.position.x, c.position.z) + 0.6); c.lookAt(this.camP.x + Math.sin(this.camYaw) * 3, this.camP.y + 1.1 * L, this.camP.z + Math.cos(this.camYaw) * 3); c.rotateZ(this.steer * v * 0.0011); c.fov = damp(c.fov, 58 + clamp(v / this.top, 0, 1.3) * 17, 4, dt); c.updateProjectionMatrix();
  }
  pilot() { const T = this.game.track; if (!T) { const t = this.game.target; if (!t) return {}; const off = turnTo(this.yaw, Math.atan2(t.x - this.pos.x, t.z - this.pos.z)); return { x: clamp(-off * 2.4, -1, 1), y: Math.abs(off) > 1 ? 0.45 : 1 }; } const p = T.drive(this, 0.96, 0); return { x: p.turn, y: p.gas, hold: p.slide ? ['jump'] : [] }; }
}

/** A plane, a dragon, a ship in space. Up and down point the nose, left and right bank. */
export class Flyer {
  constructor(game, { model, length = 6, at = V(0, 40, 0), yaw = 0, speed = 30, fast = 55, turn = 1.35, hp = 5, shot = { damage: 1, every: 0.16, speed: 150, range: 260, colour: [0.4, 1, 1.8] }, r = 1.6, clips, invert = false, ceiling = 260, actor = null } = {}) { Object.assign(this, { game, cruise: speed, fast, turnK: turn, hp, maxHp: hp, shot, r, side: 'us', kind: 'flyer', invert, ceiling, mouse: true, h: r }); this.actor = actor || game.actor(model, { length, clips }); game.scene.add(this.actor.g); if (this.actor.has?.('fly')) this.actor.play('fly'); this.pos = at.clone(); this.vel = V(); this.yaw = yaw; this.pitch = 0; this.bank = 0; this.v = speed; this.safe = 0; this.loaded = 0; this.fuel = 1; this.aim = { x: 0, y: 0 }; game.player = this; game.add(this); this.camQ = null; }
  update(dt) {
    const G = this.game, I = G.input; this.safe -= dt; this.loaded -= dt; if (this.dead) { this.vel.y -= 12 * dt; this.pos.addScaledVector(this.vel, dt); this.actor.g.position.copy(this.pos); this.actor.g.rotateZ(dt * 3); G.fx.flame(this.pos, dt, { size: 1.4 }); return; }
    const free = !G.film && !G.over; this.aim.x = clamp(this.aim.x * Math.exp(-2.6 * dt) + (free ? I.look.x * 1.7 : 0), -1, 1); this.aim.y = clamp(this.aim.y * Math.exp(-2.6 * dt) + (free ? I.look.y * 1.7 : 0), -1, 1); const x = clamp((free ? I.move.x : 0) + this.aim.x, -1, 1), y = clamp((free ? -I.move.y * (this.invert ? -1 : 1) : 0) + this.aim.y, -1, 1), dash = free && I.down('run') && this.fuel > 0.02; this.fuel = clamp(this.fuel + (dash ? -0.28 : 0.14) * dt, 0, 1);
    this.yaw -= x * this.turnK * dt; this.pitch = damp(this.pitch, -y * 0.85, 2.6, dt); if (this.pos.y > this.ceiling && this.pitch > 0) this.pitch *= Math.exp(-4 * dt); this.bank = damp(this.bank, x * 0.95, 4, dt); this.v = damp(this.v, dash ? this.fast : this.cruise, 1.8, dt); G.speedNow = dash ? 0.9 : 0;
    const f = V(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)); this.dirNow = f; this.vel.copy(f).multiplyScalar(this.v); this.pos.addScaledVector(this.vel, dt); const low = G.solids.ground(this.pos.x, this.pos.z) + this.r; if (this.pos.y < low) { this.pos.y = low; this.pitch = Math.max(this.pitch, 0.25); this.hurt(1); }
    for (const s of G.solids.near(this.pos.x, this.pos.z, this.r)) if (!s.ghost && this.pos.y > s.y0 - this.r && this.pos.y < s.y1 + this.r * 0.5) { const p = G.solids.constructor.push(s, this.pos.x, this.pos.z, this.r); if (p) { this.pos.x += p.x * p.k; this.pos.z += p.z * p.k; this.yaw = Math.atan2(p.x, p.z) * 0.5 + this.yaw * 0.5; this.hurt(1); } } const e = G.solids.edge; if (e) { const d = Math.hypot(this.pos.x, this.pos.z); if (d > e) { this.pos.x *= e / d; this.pos.z *= e / d; this.yaw += turnTo(this.yaw, Math.atan2(-this.pos.x, -this.pos.z)) * Math.min(1, dt * 1.6); } }
    const A = this.actor; A.g.position.copy(this.pos); A.g.rotation.set(-this.pitch, this.yaw, this.bank, 'YXZ'); A.update(dt); if (free && this.shot && I.down('attack') && this.loaded <= 0) { this.loaded = this.shot.every; this.fire(); }
  }
  dispose() { this.actor.dispose(); }
  fire() { const G = this.game, s = this.shot, o = V(0, 0, 0); let t = null, best = 0.16; for (const e of G.things) if (e.hp > 0 && !e.dead && e.side && e.side !== 'us') { o.subVectors(e.pos, this.pos); const d = o.length(), off = Math.acos(clamp(o.divideScalar(d).dot(this.dirNow), -1, 1)); if (d < s.range && off < best) { best = off; t = e; } } const p = this.pos.clone().addScaledVector(this.dirNow, this.r * 1.6), v = t ? t.pos.clone().sub(p).normalize().multiplyScalar(s.speed) : this.dirNow.clone().multiplyScalar(s.speed + this.v); let left = s.range / s.speed; G.sounds.play('swing', { vol: 0.35, rate: 1.7 }); G.add({ kind: 'ball', pos: p, update(dt) { p.addScaledVector(v, dt); left -= dt; G.fx.one(p, v.clone().multiplyScalar(0.1), { colour: s.colour, size: 0.55, life: 0.12, fall: 0, slow: 0, long: 0.1 }); for (const e of G.things) if (e.hp > 0 && !e.dead && e.side && e.side !== 'us' && e.pos.distanceTo(p) < (e.r || 1) + 1.2) { e.hurt(s.damage, v.clone().normalize(), 2); left = 0; break; } if (left <= 0 || p.y < G.solids.ground(p.x, p.z)) this.gone = true; } }); }
  hurt(n) { if (this.dead || this.safe > 0 || this.game.over) return false; this.hp -= n; this.safe = 1.2; this.game.ui.hurt(1); this.game.kick(0.7); this.game.sounds.play('crash'); this.taken = (this.taken || 0) + n; this.actor.flash?.(new THREE.Color(1, 0.2, 0.1)); if (this.hp <= 0) { this.dead = true; this.game.note('shot down'); this.onDie ? this.onDie() : this.game.finish(false); } return true; }
  heal(n = 1) { this.hp = Math.min(this.maxHp, this.hp + n); }
  camera(dt, c) { const L = this.r * 5.2, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-this.pitch * 0.75, this.yaw, this.bank * 0.3, 'YXZ')); (this.camQ ||= q.clone()).slerp(q, 1 - Math.exp(-5 * dt)); c.position.copy(this.pos).add(V(0, L * 0.28, -L).applyQuaternion(this.camQ)); c.position.y = Math.max(c.position.y, this.game.solids.ground(c.position.x, c.position.z) + 1); c.up.set(0, 1, 0).applyQuaternion(this.camQ); c.lookAt(this.pos.clone().add(V(0, L * 0.1, L * 1.4).applyQuaternion(this.camQ))); c.up.set(0, 1, 0); c.fov = damp(c.fov, mix(60, 80, clamp((this.v - this.cruise) / (this.fast - this.cruise), 0, 1)), 4, dt); c.updateProjectionMatrix(); }
  pilot() { const G = this.game; let t = G.target, d = 1e9; for (const e of G.things) if (e.hp > 0 && !e.dead && e.side && e.side !== 'us') { const l = e.pos.distanceTo(this.pos); if (l < Math.min(d, 220)) { d = l; t = e.pos; } } if (!t) return {}; const o = V().subVectors(t, this.pos), off = turnTo(this.yaw, Math.atan2(o.x, o.z)), up = Math.atan2(o.y, Math.hypot(o.x, o.z)), safe = this.pos.y - G.solids.ground(this.pos.x + this.vel.x, this.pos.z + this.vel.z) < 9 ? 0.6 : up; return { x: clamp(-off * 2, -1, 1), y: clamp(safe * 1.3, -1, 1) * (this.invert ? -1 : 1), hold: Math.abs(off) < 0.2 ? ['attack'] : [] }; }
}
