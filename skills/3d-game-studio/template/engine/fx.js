// Sparks, dust, smoke, rings, sword trails: what makes a blow feel like one.
import * as THREE from 'three';
import { V, seeded } from './tools.js';
const MAX = 1400;
export class Fx {
  constructor(game) {
    this.game = game; this.R = seeded(3); this.n = 0; this.P = Array.from({ length: MAX }, () => ({ life: 0, p: V(), v: V(), c: new THREE.Color() })); this.next = 0;
    const make = (blending, glow) => {
      const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
      const A = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), D = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); [A, B, D].forEach((x) => x.setUsage(THREE.DynamicDrawUsage)); g.setAttribute('a', A); g.setAttribute('b', B); g.setAttribute('d', D);
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending, vertexShader: `attribute vec4 a,b,d;varying vec2 u;varying vec4 c;void main(){u=uv;c=b;vec4 p=viewMatrix*vec4(a.xyz,1.);vec3 v=mat3(viewMatrix)*d.xyz;vec2 q=position.xy*a.w;float l=length(v.xy);if(d.w>0.&&l>.01){vec2 x=v.xy/l;q=x*position.y*a.w*(1.+l*d.w)+vec2(x.y,-x.x)*position.x*a.w*.6;}p.xy+=q;gl_Position=projectionMatrix*p;}`, fragmentShader: glow ? 'varying vec2 u;varying vec4 c;void main(){float r=length(u-.5)*2.;float k=smoothstep(1.,.0,r);gl_FragColor=vec4(c.rgb*c.a*(k*k+smoothstep(.45,.1,r)*1.5),1.);}' : 'varying vec2 u;varying vec4 c;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){float r=length(u-.5)*2.;float k=smoothstep(1.,.2,r+(n(u*5.+c.r*9.)-.5)*.6);gl_FragColor=vec4(c.rgb,k*c.a);}' });
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = glow ? 6 : 5; g.instanceCount = 0; return { mesh, g, A, B, D };
    };
    this.glow = make(THREE.AdditiveBlending, true); this.dust = make(THREE.NormalBlending, false); this.rings = []; this.trails = [];
  }
  reset() { this.P.forEach((p) => { p.life = 0; }); this.game.scene.add(this.glow.mesh, this.dust.mesh); this.rings.forEach((r) => r.m.removeFromParent()); this.rings = []; this.trails.forEach((r) => r.mesh.removeFromParent()); this.trails = []; }
  one(p, v, { colour = [1, 0.7, 0.3], size = 0.12, life = 0.6, fall = 9, slow = 1.5, glow = true, grow = 0, long = glow ? 0.05 : 0, alpha = 1 } = {}) { const q = this.P[this.next++ % MAX]; q.p.copy(p); q.v.copy(v); Object.assign(q, { life, full: life, size, fall, slow, glow, grow, long, alpha }); q.c.setRGB(...colour); return q; }
  rnd() { return this.R() * 2 - 1; }
  /** A handful flying apart from a point. */
  burst(p, n = 14, { speed = 5, up = 2, spread = 0.1, ...o } = {}) { for (let i = 0; i < n; i++) { const v = V(this.rnd(), this.rnd(), this.rnd()).normalize().multiplyScalar(speed * (0.35 + this.R() * 0.65)); v.y += up; this.one(V(p.x + this.rnd() * spread, p.y + this.rnd() * spread, p.z + this.rnd() * spread), v, { ...o, size: (o.size || 0.12) * (0.6 + this.R() * 0.8), life: (o.life || 0.6) * (0.6 + this.R() * 0.7) }); } }
  puff(p, n = 6, { colour = [0.6, 0.52, 0.42], size = 0.5, speed = 1.4, alpha = 0.4, ...o } = {}) { this.burst(p, n, { colour, size, speed, up: 0.7, glow: false, fall: -0.4, slow: 2.4, grow: 1.6, life: 0.8, alpha, spread: 0.2, ...o }); }
  /** Standing fire: call it every frame. */
  flame(p, dt, { r = 0.25, size = 0.5, colour = [1.6, 0.55, 0.12], rate = 26 } = {}) { let n = rate * dt; for (; n > 0; n--) if (this.R() < n) this.one(V(p.x + this.rnd() * r, p.y + this.R() * 0.1, p.z + this.rnd() * r), V(this.rnd() * 0.3, 1.6 + this.R() * 1.4, this.rnd() * 0.3), { colour, size: size * (0.6 + this.R() * 0.7), life: 0.45 + this.R() * 0.35, fall: -1.5, slow: 0.4, long: 0.02, grow: -0.7 }); if (this.R() < rate * dt * 0.12) this.one(p, V(this.rnd() * 0.6, 2.5 + this.R() * 2, this.rnd() * 0.6), { colour, size: 0.05, life: 1.4, fall: -0.6, slow: 0.3 }); }
  /** A ring that runs over the ground. */
  ring(p, { r = 4, life = 0.5, colour = [1, 0.7, 0.35], width = 0.16 } = {}) { const m = new THREE.Mesh(new THREE.RingGeometry(1 - width, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(...colour), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.position.copy(p); m.position.y += 0.08; this.game.scene.add(m); this.rings.push({ m, r, t: 0, life }); }
  /** The arc a blade leaves: give it two points on the blade; call .add() while it cuts. */
  trail({ colour = [1, 0.9, 0.7], n = 16 } = {}) {
    const g = new THREE.BufferGeometry(), P = new Float32Array(n * 6), C = new Float32Array(n * 6), idx = []; for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); mesh.frustumCulled = false; this.game.scene.add(mesh);
    const T = { mesh, l: [], add: (a, b) => { T.l.unshift({ a: a.clone(), b: b.clone(), t: 0 }); T.l.length = Math.min(T.l.length, n); }, tick: (dt) => { T.l.forEach((x) => { x.t += dt * 6; }); T.l = T.l.filter((x) => x.t < 1); mesh.visible = T.l.length > 1; for (let i = 0; i < n; i++) { const x = T.l[Math.min(i, T.l.length - 1)]; if (!x) break; x.a.toArray(P, i * 6); x.b.toArray(P, i * 6 + 3); const k = i < T.l.length ? (1 - x.t) ** 2 : 0; for (let j = 0; j < 3; j++) { C[i * 6 + j] = colour[j] * k * 0.15; C[i * 6 + 3 + j] = colour[j] * k; } } g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; } };
    this.trails.push(T); return T;
  }
  update(dt) {
    const N = { glow: 0, dust: 0 };
    for (const q of this.P) {
      if (q.life <= 0) continue; q.life -= dt; if (q.life <= 0) continue;
      q.v.y -= q.fall * dt; q.v.multiplyScalar(Math.exp(-q.slow * dt)); q.p.addScaledVector(q.v, dt);
      const L = q.glow ? this.glow : this.dust, i = (q.glow ? N.glow++ : N.dust++) * 4, k = q.life / q.full, s = q.size * (1 + q.grow * (1 - k)) * (q.glow ? Math.min(1, k * 3) : 1);
      L.A.array.set([q.p.x, q.p.y, q.p.z, s], i); L.B.array.set([q.c.r, q.c.g, q.c.b, q.alpha * (q.glow ? Math.min(1, k * 2) : k * Math.min(1, (1 - k) * 8))], i); L.D.array.set([q.v.x, q.v.y, q.v.z, q.long], i);
    }
    for (const k of ['glow', 'dust']) { const L = this[k]; L.g.instanceCount = N[k]; L.A.needsUpdate = L.B.needsUpdate = L.D.needsUpdate = true; }
    this.rings = this.rings.filter((r) => { r.t += dt / r.life; if (r.t >= 1) { r.m.removeFromParent(); r.m.geometry.dispose(); r.m.material.dispose(); return false; } const e = 1 - (1 - r.t) ** 3; r.m.scale.setScalar(0.2 + e * r.r); r.m.material.opacity = 1 - r.t; return true; });
    this.trails.forEach((t) => t.tick(dt));
  }
}
