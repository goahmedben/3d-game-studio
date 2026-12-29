// Places: ground, floating islands, rocks, trees, grass, weather. All drawn by code, no files needed.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FX, SOFT } from './camera.js';
import { Fire } from './fire.js';
import { Model } from './model.js';
import { V, seeded, clamp, mix, bumps } from './tools.js';

/** Rock painted by position, so it needs no texture and never repeats. `moss` covers what faces up: grass, snow or sand by `cover`. */
export function rock(N3, { scale = 0.06, moss = 0.6, rune = null, dark = 1, stone = [[0.2, 0.175, 0.165], [0.43, 0.385, 0.35]], cover = [[0.055, 0.075, 0.03], [0.16, 0.17, 0.06]] } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.93, metalness: 0, color: 0xffffff });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { N3: { value: N3 }, lit: rune || { value: 0 }, stA: { value: V(...stone[0]) }, stB: { value: V(...stone[1]) }, grA: { value: V(...cover[0]) }, grB: { value: V(...cover[1]) } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp,wn;varying vec2 vq;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvec4 wq=vec4(position,1.);vec3 nq=normal;\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;nq=mat3(instanceMatrix)*nq;\n#endif\nwp=(modelMatrix*wq).xyz;wn=normalize(mat3(modelMatrix)*nq);vq=uv;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler3D;varying vec3 wp,wn;varying vec2 vq;uniform sampler3D N3;uniform float lit;uniform vec3 stA,stB,grA,grB;').replace('#include <map_fragment>', `
vec3 b=pow(abs(wn),vec3(4.));b/=b.x+b.y+b.z;vec3 q=wp*${scale.toFixed(4)};vec3 big=texture(N3,wp*${(scale * 0.13).toFixed(5)}).rgb;vec3 fine=texture(N3,wp*${(scale * 1.9).toFixed(5)}).rgb;vec3 mic=texture(N3,wp*${(scale * 9).toFixed(5)}).rgb;
float strat=texture(N3,vec3(wp.xz*${(scale * 0.05).toFixed(5)},wp.y*${(scale * 1.1).toFixed(5)})).r;vec3 rk=mix(stA,stB,smoothstep(.25,.75,strat*.5+fine.r*.3+mic.g*.3));rk*=.75+.5*big.b;
float up=smoothstep(.55,.85,wn.y+(fine.r-.5)*.5);vec3 ms=mix(grA,grB,fine.g);diffuseColor.rgb=mix(rk,ms,up*${moss.toFixed(2)})*${dark.toFixed(2)};float crk=smoothstep(.62,.8,mic.g)*.35;diffuseColor.rgb*=1.-crk;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{vec3 e=vec3(.35,0.,0.)/${(scale * 60).toFixed(3)};float s0=texture(N3,wp*${(scale * 1.9).toFixed(5)}).r+.4*texture(N3,wp*${(scale * 7).toFixed(5)}).g;vec3 gr=vec3(texture(N3,(wp+e.xyy)*${(scale * 1.9).toFixed(5)}).r+.4*texture(N3,(wp+e.xyy)*${(scale * 7).toFixed(5)}).g-s0,texture(N3,(wp+e.yxy)*${(scale * 1.9).toFixed(5)}).r+.4*texture(N3,(wp+e.yxy)*${(scale * 7).toFixed(5)}).g-s0,texture(N3,(wp+e.yyx)*${(scale * 1.9).toFixed(5)}).r+.4*texture(N3,(wp+e.yyx)*${(scale * 7).toFixed(5)}).g-s0);normal=normalize(normal-(viewMatrix*vec4(gr,0.)).xyz*2.2);}`)
      .replace('#include <emissivemap_fragment>', rune ? `#include <emissivemap_fragment>\nfloat ce=abs(fract(vq.x)-.5)*2.;float cr=smoothstep(.86,.99,ce)*(.2+.9*texture(N3,wp*.35).r);vec3 cq=texture(N3,wp*.11).rgb;float cor=smoothstep(.045,.0,abs(cq.r-.52))*.55;totalEmissiveRadiance+=(cr+cor)*(vec3(3.6,.75,.09)*lit+vec3(.02,.05,.09)*(1.-lit));` : '#include <emissivemap_fragment>'); }; m.customProgramCacheKey = () => 'rock' + scale + moss + dark + !!rune; return m;
}

export class Stage {
  constructor(C, models) { this.C = C; this.scene = C.scene; this.models = models; this.made = {}; }
  reset() {
    for (const o of [...this.scene.children]) if (o !== this.C.sun && o !== this.C.sun.target) this.scene.remove(o);
    Object.assign(this.C, { roll: 0, lens: 0, fov: 40, focus: 20, shadowR: 40 });
    this.C.up.set(0, 1, 0);
  }
  add(o) { this.scene.add(o.g || o.mesh || o); return o; }
  /** A model named in cast.json. `more` overrides what is written there. */
  model(name, more = {}) {
    const m = this.models[name];
    if (!m) throw new Error(`No model '${name}' in cast.json. There are: ${Object.keys(this.models).join(', ') || 'none'}`);
    return this.add(new Model(m.src, this.C.N3, { ...m.info, ...more }));
  }
  /** The loaded file itself, for borrow(). */
  file(name) { return this.models[name].src; }
  fire(max = 4000) { return this.add(new Fire(this.C.N3, max)); }
  lamp(colour = 0xff7a2a, power = 100) { return this.add(new THREE.PointLight(colour, power, 0, 2)); }
  /** Many copies of one shape. `list` rows: [x, y, z, height, yaw, tilt x, tilt z, width]. `what` is a cast name or { geo, mat }. */
  many(what, list, parent = this.scene) {
    const parts = typeof what === 'string' ? this.parts(what) : [what].flat(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), g = new THREE.Group();
    for (const { geo, mat } of parts) {
      const i = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(([x, y, z, h, yaw = 0, a = 0, b = 0, w = 1], n) => i.setMatrixAt(n, M.compose(V(x, y, z), q.setFromEuler(e.set(a, yaw, b)), V(h * w, h, h * w))));
      i.castShadow = i.receiveShadow = true;
      i.frustumCulled = false;
      g.add(i);
    }
    parent.add(g);
    return g;
  }
  /** A still model from the cast, cut into parts one unit high, for many(). */
  parts(name) {
    return (this.made['p' + name] ||= (() => {
      const s = this.models[name].src.scene, l = [], b = new THREE.Box3();
      s.updateMatrixWorld(true);
      s.traverse((o) => {
        if (!o.isMesh) return;
        const geo = o.geometry.clone().applyMatrix4(o.matrixWorld), mat = o.material.clone();
        if (mat.transparent && mat.map) Object.assign(mat, { transparent: false, alphaTest: 0.35, depthWrite: true, side: THREE.DoubleSide, roughness: 1 });
        geo.computeBoundingBox();
        b.union(geo.boundingBox);
        l.push({ geo, mat });
      });
      const c = b.getCenter(V()), h = b.max.y - b.min.y;
      l.forEach((x) => x.geo.translate(-c.x, -b.min.y, -c.z).scale(1 / h, 1 / h, 1 / h));
      return l;
    })());
  }
  rock(o = {}) { return (this.made['r' + JSON.stringify(o)] ||= rock(this.C.N3, o)); }
  /** A weathered boulder one unit high. */
  boulder(o = {}) {
    return (this.made['b' + JSON.stringify(o)] ||= (() => {
      // A ball cut by flat planes, the way rock splits, then roughened
      const geo = new THREE.IcosahedronGeometry(1, 28), P = geo.attributes.position, p = V(), R = seeded(o.seed || 17), cuts = [];
      for (let i = 0; i < 26; i++) { const y = 1 - (2 * (i + 0.5)) / 26, a = i * 2.39996 + R() * 0.9, c = Math.sqrt(1 - y * y); cuts.push([V(Math.cos(a) * c, y * 0.7 + (R() - 0.5) * 0.3, Math.sin(a) * c).normalize(), 0.5 + R() * 0.3]); }
      for (let i = 0; i < P.count; i++) {
        p.fromBufferAttribute(P, i).normalize();
        let k = 1.1;
        for (const [n, d] of cuts) { const x = p.dot(n); if (x > 0.05) k = Math.min(k, d / x); }
        k *= 1 + (bumps(p.x * 5 + p.y * 3 + 20, p.z * 5 + p.y * 4 + 20, 5) - 0.5) * 0.16;
        P.setXYZ(i, p.x * k * 0.62, p.y * k * 0.8 + 0.42, p.z * k * 0.62);
      }
      geo.computeVertexNormals();
      return { geo, mat: this.rock({ scale: 0.16, ...o, seed: undefined }) };
    })());
  }
  /** A fir tree one unit high, for the middle distance. Use a real model near the camera. */
  tree({ leaf = 0x26331d, bark = 0x3a2a1e } = {}) {
    return (this.made['t' + leaf + bark] ||= (() => {
      const R = seeded(31), sheets = [];
      for (let i = 0; i < 210; i++) {
        const k = i / 210, y = 0.14 + k * 0.84, len = (1 - k) ** 0.85 * 0.25 * (0.75 + R() * 0.5) + 0.012, g = new THREE.PlaneGeometry(len * 0.62, len, 2, 4), P = g.attributes.position;
        for (let j = 0; j < P.count; j++) { const v = P.getY(j) / len + 0.5; P.setX(j, P.getX(j) * (1 - v * 0.85) * (j % 3 === 1 ? 1 : 0.8 + R() * 0.4)); P.setZ(j, -v * v * len * 0.38 + (j % 3 === 1 ? len * 0.09 : 0)); P.setY(j, v * len); }
        g.rotateX(Math.PI / 2 + 0.12 - k * 0.5); g.rotateY(i * 2.39996 + R() * 0.4); g.translate(0, y, 0); sheets.push(g);
      }
      const leaves = mergeGeometries(sheets), trunk = new THREE.CylinderGeometry(0.004, 0.02, 0.95, 6).translate(0, 0.47, 0);
      leaves.computeVertexNormals();
      return [{ geo: leaves, mat: new THREE.MeshStandardMaterial({ color: leaf, roughness: 1, side: THREE.DoubleSide }) }, { geo: trunk, mat: new THREE.MeshStandardMaterial({ color: bark, roughness: 1 }) }];
    })());
  }
  /** Open country around the origin. `flat` is the radius kept level for the actors. `top(x, z)` gives the height. */
  ground({ r = 400, hill = 14, flat = 12, seed = 1, trees = 0, crag = 0, moss = 0.75, dark = 1, scale = 0.06, stone, cover, open = null } = {}) {
    const top = (x, z) => { const d = Math.hypot(x, z), k = clamp((d - flat) / (flat * 3 + 20), 0, 1); return (bumps(x * 0.011 + 40, z * 0.011 + 40, seed) - 0.42) * hill * 2.6 * k * k + (bumps(x * 0.16 + 9, z * 0.16 + 9, seed + 5) - 0.5) * 0.12 * (1 + k * 6); };
    const n = 300, m = 220, P = [], I = [];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, d = r * (j / m) ** 2.4, x = Math.cos(a) * d, z = Math.sin(a) * d; P.push(x, top(x, z), z); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
    g.setIndex(I);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, this.rock({ scale, moss, dark, stone, cover }));
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    const R = seeded(seed * 77), spots = (count, near) => Array.from({ length: count }, () => { const a = R() * 6.283, d = near + (r * 0.7 - near) * R() ** 1.7; return [Math.cos(a) * d, Math.sin(a) * d]; }).filter(([x, z]) => !open?.(x, z));
    if (trees) this.many(this.tree(), spots(trees, flat * 1.4).map(([x, z]) => [x, top(x, z) - 0.2, z, 7 + R() * 9, R() * 6.28]));
    if (crag) this.many(this.boulder({ moss, dark, stone, cover }), spots(crag, flat * 1.2).map(([x, z]) => { const h = 1 + R() ** 3 * 16; return [x, top(x, z) - h * 0.2, z, h, R() * 6.28, (R() - 0.5) * 0.5, (R() - 0.5) * 0.5, 0.8 + R()]; }));
    return { mesh, top, at: (x, z) => V(x, top(x, z), z) };
  }
  /** A floating island with its top at y. Its height is top(x, z) in its own frame, at(x, z) in the world. */
  island(x, y, z, r, { seed = 1, hill = 0.12, deep = 1.5, trees = 0, crag = 0, moss = 0.75, scale = null, dark = 1, open = null, stone, cover } = {}) {
    const na = 220, nt = 60, nb = 70, P = [], U = [], I = [], rim = (a) => r * (0.72 + 0.56 * bumps(Math.cos(a) * 1.7 + 9, Math.sin(a) * 1.7 + 9, seed)), top = (px, pz) => { const a = Math.atan2(pz, px), k = clamp(Math.hypot(px, pz) / rim(a), 0, 1); return r * hill * ((bumps(px / r * 2.4 + 5, pz / r * 2.4 + 5, seed + 4) - 0.35) * 2 * (1 - k ** 5) + (bumps(px / r * 9, pz / r * 9, seed + 7) - 0.5) * 0.25) - k ** 9 * r * 0.03; };
    for (let j = 0; j <= nt + nb; j++) for (let i = 0; i <= na; i++) { const a = (i % na) / na * Math.PI * 2, R = rim(a), c = Math.cos(a), s = Math.sin(a); if (j <= nt) { const k = (j / nt) ** 0.8, px = c * R * k, pz = s * R * k; P.push(px, top(px, pz), pz); } else { const k = (j - nt) / nb, st = Math.floor(k * 9 + bumps(a * 2, 0, seed) * 2) / 9, rg = 1 - Math.abs(bumps(c * 5 + 20, s * 5 + k * 1.4 + 20, seed + 11) * 2 - 1), R2 = R * ((1 - k) ** 0.72 * (0.74 + rg * 0.42 + (bumps(c * 14 + 40, s * 14 + k * 9, seed + 2) - 0.5) * 0.24 - (k * 9 - st * 9) * 0.02) * (k > 0.02 ? 1 : 1) + 0.0), m = Math.min(1, k * 14), px = c * mix(R, R2, m), pz = s * mix(R, R2, m); P.push(px, mix(top(c * R, s * R), -r * deep * k * (0.75 + 0.5 * rg), m), pz); } U.push(i / na, j / (nt + nb)); }
    for (let j = 0; j < nt + nb; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + na + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); { const N = g.attributes.normal; for (let j = 0; j <= nt + nb; j++) { const a = j * (na + 1), b = a + na; N.setXYZ(b, N.getX(a), N.getY(a), N.getZ(a)); } }
    const m = new THREE.Mesh(g, this.rock({ scale: scale ?? 2.4 / r, moss, dark, stone, cover })); m.castShadow = m.receiveShadow = true; const G = new THREE.Group(); G.add(m); G.position.set(x, y, z); this.scene.add(G); const R = seeded(seed * 91), t = []; for (let i = 0; i < trees; i++) { const a = R() * 6.283, k = Math.sqrt(R()) * 0.86, px = Math.cos(a) * rim(a) * k, pz = Math.sin(a) * rim(a) * k; if (bumps(px / r * 3, pz / r * 3, seed + 30) < 0.42 || open?.(px, pz)) continue; t.push([px, top(px, pz) - 0.3, pz, r * 0.09 * (0.7 + R() * 0.9), R() * 6.28]); } if (t.length) this.many(this.tree(), t, G);
    const cr = []; for (let i = 0; i < crag; i++) { const a = R() * 6.283, k = 0.55 + R() * 0.42, px = Math.cos(a) * rim(a) * k, pz = Math.sin(a) * rim(a) * k; cr.push([px, top(px, pz) - r * 0.08, pz, r * (0.16 + R() * 0.3), R() * 6.28, (R() - 0.5) * 0.3, (R() - 0.5) * 0.3, 0.9 + R() * 0.8]); } if (cr.length) this.many(this.boulder({ moss, dark, stone, cover }), cr, G); return { g: G, top, rim, at: (px, pz) => V(x + px, y + top(px, pz), z + pz) };
  }
  /** Grass bending in the wind around (x, z) of an island or ground. `gust.value` drives the wind. */
  grass(isle, cx, cz, rad, n, { h = 0.55, col = [0.20, 0.23, 0.07], tip = [0.62, 0.56, 0.22], keep = () => true, seed = 3, w = 0.022 } = {}) {
    const g = new THREE.InstancedBufferGeometry(), P = [], I = [], s = 4; for (let i = 0; i <= s; i++) { const k = i / s, ww = (1 - k ** 1.6); P.push(-ww, k, 0, ww, k, 0); if (i < s) { const a = i * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I); const R = seeded(seed), A = [], B = []; for (let i = 0; i < n; i++) { const a = R() * 6.283, d = rad * Math.sqrt(R()), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (!keep(x, z)) continue; if (isle.rim && Math.hypot(x, z) > isle.rim(Math.atan2(z, x)) * 0.985) continue; const p = isle.at(x, z), c = bumps(x * 0.35, z * 0.35, 8); A.push(p.x, p.y - 0.03, p.z, h * (0.35 + c * 1.1) * (0.6 + R() * 0.8)); B.push(R() * 6.283, 0.25 + R() * 0.55, R(), c); }
    g.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); g.instanceCount = A.length / 4; const u = this.C.u.T, m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, metalness: 0, envMapIntensity: 0.7 }); const gust = { value: 1 };
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { T: u, gust, cA: { value: V(...col) }, cB: { value: V(...tip) } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 a,b;uniform float T,gust;varying float gk,gr;').replace('#include <begin_vertex>', `float k=position.y;gk=k;gr=b.z*.6+b.w*.4;vec2 f=vec2(cos(b.x),sin(b.x));float wv=sin(a.x*.22+a.z*.13-T*2.6)*.5+sin(a.x*.61-a.z*.35-T*4.3+b.x)*.28+sin(T*9.+b.x*3.)*.10;vec2 wd=vec2(.86,.5)*(.42+.5*wv)*gust;vec2 bend=(f.yx*vec2(-1.,1.)*b.y+wd)*k*k*a.w;vec3 transformed=vec3(a.x+f.x*position.x*${w.toFixed(4)}+bend.x,a.y+a.w*k*(1.-.35*k*dot(wd,wd)),a.z+f.y*position.x*${w.toFixed(4)}+bend.y);`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float gk,gr;uniform vec3 cA,cB;').replace('#include <map_fragment>', 'diffuseColor.rgb=mix(cA*(.3+.7*gk),cB,gk*gk*(.4+.6*gr))*(.7+.6*gr);'); }; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = true; this.scene.add(o); return { mesh: o, gust }; }
  /** Dust, snow, ash or embers drifting around the camera. `amt.value` fades them. */
  motes(n, { col = [1, 1, 1], size = 0.03, box = 30, fall = -0.8, wind = [1.5, 0, 0.6], glow = 0 } = {}) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); const R = seeded(12), A = new Float32Array(n * 4).map(() => R()); g.setAttribute('a', new THREE.InstancedBufferAttribute(A, 4)); g.instanceCount = n; const amt = { value: 1 }; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, uniforms: { ...FX, T: this.C.u.T, amt, col: { value: V(...col) } }, vertexShader: `in vec4 a;uniform float T;out vec2 q;out float k;void main(){q=position.xy;vec3 B=vec3(${box.toFixed(2)});vec3 p=a.xyz*B+vec3(${wind[0].toFixed(3)},${fall.toFixed(3)},${wind[2].toFixed(3)})*T*(.6+a.w)+vec3(sin(T*1.3+a.w*40.),sin(T*.9+a.x*30.)*.5,cos(T*1.1+a.y*40.))*.5;p=mod(p-cameraPosition+B*.5,B)-B*.5;k=smoothstep(.5,.35,max(abs(p.x),max(abs(p.y),abs(p.z)))/B.x)*smoothstep(.3,1.5,length(p));p+=cameraPosition;vec4 v=viewMatrix*vec4(p,1.);v.xy+=position.xy*${size.toFixed(4)}*(.4+a.w);gl_Position=projectionMatrix*v;}`, fragmentShader: `precision highp float;${SOFT}in vec2 q;in float k;out vec4 o;uniform vec3 col;uniform float amt;void main(){float r=length(q);if(r>1.)discard;float a=(1.-r*r)*k*amt*soft(.05);o=vec4(col,a*${glow ? '1.' : '.75'});}`, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending })); m.frustumCulled = false; m.renderOrder = 6; m.layers.set(1); this.scene.add(m); return { mesh: m, amt }; }
  /** A growing shell of pale light: a spell, a blast of cold, a sound made visible. set(radius), k.value strength. */
  shock(c) { const u = { ...FX, N3: { value: this.C.N3 }, k: { value: 1 }, T: this.C.u.T }, m = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: u, vertexShader: 'out vec3 n,w,l;void main(){l=position;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normalize(position);gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'precision highp float;precision highp sampler3D;' + SOFT + 'in vec3 n,w,l;out vec4 o;uniform sampler3D N3;uniform float k,T;void main(){vec3 v=normalize(cameraPosition-w);float f=clamp(1.-abs(dot(v,normalize(n))),0.,1.);float a=texture(N3,l*vec3(1.1,.5,1.1)+vec3(0.,T*.05,0.)).b;float b=texture(N3,l*vec3(5.,1.3,5.)-vec3(0.,T*.12,0.)).b;float s=pow(f,7.)*1.3+pow(f,2.)*.16+smoothstep(.42,.8,a*.55+b*.5)*.2;s*=soft(6.);o=vec4(vec3(.55,.95,1.6)*s*k,min(.65,s*.5)*k);}' })); m.position.copy(c); m.frustumCulled = false; m.renderOrder = 4; m.layers.set(1); this.scene.add(m); return { m, k: u.k, set: (r) => m.scale.setScalar(r) }; }
}
