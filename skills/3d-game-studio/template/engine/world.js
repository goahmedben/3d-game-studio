// Ground, plants, rocks, water and props. Everything is drawn in few calls, and everything solid is known to game.solids.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, bumps, clamp, seeded, span, ease } from './tools.js';

const paint = (geo, f) => { const P = geo.attributes.position, c = new Float32Array(P.count * 3), p = V(); for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); const x = f(p, i); c.set(x, i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo; };
const mixed = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const plainGeo = (g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; };
export const WIND = { value: 0 };
/** Plants, columns and enemies between the camera and the player are drawn as a loose grid, so nobody loses sight of the hero. x: metres to the hero, y: how wide the hole is */
export const CLEAR = { value: new THREE.Vector2(0, 1.7) };
export const clearing = (m) => {
  if (m.userData.clearing) return m;
  const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.userData.clearing = true;
  m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.uniforms.CLEAR = CLEAR; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 CLEAR;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
    {float a=1.-(1.-smoothstep(CLEAR.y*.6,CLEAR.y,length(vViewPosition.xy)))*(1.-smoothstep(CLEAR.x-1.3,CLEAR.x-.5,vViewPosition.z));if(CLEAR.x>1.)a=min(a,smoothstep(.8,2.6,length(vViewPosition)));if(a<.98&&max(a,.06)<fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;}`); };
  m.customProgramCacheKey = () => 'clearing' + key; return m;
};
const sway = (m, k) => { m.onBeforeCompile = (s) => { s.uniforms.T = WIND; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float T;').replace('#include <begin_vertex>', `#include <begin_vertex>\n{vec4 o=vec4(0.,0.,0.,1.);\n#ifdef USE_INSTANCING\no=instanceMatrix*o;\n#endif\nfloat w=max(position.y-.15,0.);w*=w*${k.toFixed(3)};transformed.x+=w*(sin(T*1.6+o.x*.35+o.z*.2)+.4*sin(T*4.1+position.y*6.+o.x));transformed.z+=w*.6*sin(T*1.3+o.z*.4);}`); }; m.customProgramCacheKey = () => 'sway' + k; return m; };

export class World {
  constructor(game) { this.game = game; this.made = {}; }
  reset() { this.root?.removeFromParent(); this.root?.traverse((o) => { o.isInstancedMesh && o.dispose(); }); this.root = new THREE.Group(); this.game.scene.add(this.root); this.game.solids.clear(); this.height = () => 0; this.tuft = null; this.wet = null; this.ticks = []; }
  at(x, z, up = 0) { return V(x, this.game.solids.ground(x, z) + up, z); }
  /**
   * Open country. height(x, z) → metres. colour(x, z, height, steep) → [r, g, b] or nothing for the usual paint.
   * path(x, z) → 0 to 1 where people or cars go: no grass grows there. grass: 0 for none.
   * texture: names from assets.json laid over the paint: { flat, steep, path }.
   */
  terrain({ size = 400, cells = 220, height = () => 0, path = () => 0, colour = null, grass = 1, grassHeight = 0.42, low = [0.16, 0.27, 0.08], high = [0.34, 0.42, 0.13], rock = [0.36, 0.33, 0.3], dirt = [0.42, 0.31, 0.2], texture = null, tile = 5, edge = size * 0.48 } = {}) {
    const n = cells + 1, H = new Float32Array(n * n), step = size / cells, half = size / 2;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = height(i * step - half, j * step - half);
    const g = new THREE.PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2), P = g.attributes.position, col = new Float32Array(n * n * 3), mask = new Float32Array(n * n * 2), gm = new Float32Array(n * n * 4);
    for (let k = 0; k < n * n; k++) P.setY(k, H[k]);
    g.computeVertexNormals();
    const N = g.attributes.normal;
    for (let k = 0; k < n * n; k++) {
      const x = P.getX(k), z = P.getZ(k), steep = 1 - N.getY(k), way = clamp(path(x, z), 0, 1), cliff = span(steep, 0.12, 0.3);
      let c = colour?.(x, z, H[k], steep) || mixed(low, high, clamp(bumps(x * 0.045, z * 0.045, 5) * 1.5 - 0.25, 0, 1));
      c = mixed(mixed(c, dirt, way), rock.map((v) => v * (0.8 + 0.4 * bumps(x * 0.2, z * 0.2 + H[k] * 0.3, 8))), cliff);
      col.set(c, k * 3); mask.set([cliff, way], k * 2);
      gm.set([H[k], (1 - way) * (1 - cliff) * (this.wet !== null && H[k] < this.wet + 0.4 ? 0 : 1), bumps(x * 0.08, z * 0.08, 14), 0], k * 4);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('mask', new THREE.BufferAttribute(mask, 2));
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }), white = new THREE.DataTexture(new Uint8Array([188, 188, 188, 255]), 1, 1); white.needsUpdate = true;
    const T = (k) => { const a = texture?.[k] && this.game.assets[texture[k]]; if (texture?.[k] && !a?.ground) throw new Error(`'${texture[k]}' is not a ground in assets.json`); return a?.ground || white; };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tf: { value: T('flat') }, ts: { value: T('steep') }, tp: { value: T('path') }, tile: { value: 1 / tile } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 mask;varying vec2 mk;varying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nmk=mask;wp=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 mk;varying vec3 wp;uniform sampler2D tf,ts,tp;uniform float tile;
        float gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        {vec2 q=wp.xz*tile;vec3 a=texture2D(tf,q).rgb*.62+texture2D(tf,q*.23+.3).rgb*.38,b=texture2D(ts,vec2(wp.x+wp.z,wp.y*1.4)*tile).rgb,c=texture2D(tp,q).rgb;
        float br=gn(wp.xz*1.7)*.5+gn(wp.xz*5.3)*.3+gn(wp.xz*17.)*.2;vec3 d=mix(mix(a,c,smoothstep(.3,.7,mk.y+(br-.5)*.5)),b,mk.x);
        diffuseColor.rgb*=(d/.5029)*mix(.78,1.2,br);}`);
    };
    m.customProgramCacheKey = () => 'terrain';
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; this.root.add(mesh);
    // The exact height of the drawn triangles, so nothing floats
    this.game.solids.ground = this.height = (x, z) => { const u = clamp((x + half) / step, 0, cells - 1e-4), v = clamp((z + half) / step, 0, cells - 1e-4), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i; return a + b < 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + n] - H[k]) * b : H[k + n + 1] + (H[k + n] - H[k + n + 1]) * (1 - a) + (H[k + 1] - H[k + n + 1]) * (1 - b); };
    this.game.solids.edge = edge; this.path = path; this.size = size;
    if (grass) {
      const tex = new THREE.DataTexture(Uint16Array.from(gm, THREE.DataUtils.toHalfFloat), n, n, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
      this.grass(tex, { size, cells, count: Math.round(26000 * grass), h: grassHeight, low, high });
    }
    return this;
  }
  /** Grass that is always around the camera: one draw call, however large the land. */
  grass(tex, { size, cells, count, h, low, high, reach = 26 }) {
    const R = seeded(5), A = new Float32Array(count * 4), g = new THREE.InstancedBufferGeometry();
    for (let i = 0; i < count; i++) A.set([R() * reach * 2, R() * reach * 2, R() * 6.283, 0.6 + R() * 0.8], i * 4);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -0.72, 0.45, 0, 0.72, 0.45, 0, 0, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]); g.setAttribute('a', new THREE.InstancedBufferAttribute(A, 4)); g.instanceCount = this.game.low ? count * 0.35 : count;
    const u = { T: WIND, hm: { value: tex }, eye: { value: V() }, push: { value: V() }, size: { value: size }, cells: { value: cells }, reach: { value: reach }, H: { value: h }, cl: { value: V(...low) }, ch: { value: V(...high) } };
    const m = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 a;uniform sampler2D hm;uniform vec3 eye,push;uniform float T,size,reach,H,cells;varying float tipk,tone;')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3(sin(a.z)*.35,1.,cos(a.z)*.35));')
        .replace('#include <begin_vertex>', `vec2 w=eye.xz+mod(a.xy-eye.xz,reach*2.)-reach;vec4 t=texture2D(hm,((w/size+.5)*cells+.5)/(cells+1.));float far=distance(w,eye.xz)/reach;
          float k=a.w*H*smoothstep(.35,.75,t.g)*(1.-smoothstep(.72,1.,far))*(.55+.9*t.b);tipk=position.y;tone=t.b*.8+a.w*.25-.1;
          vec2 dir=vec2(cos(a.z),sin(a.z));float b=position.y*position.y;vec2 wind=vec2(.32,.12)*(sin(T*1.7+w.x*.32+w.y*.21)*.6+.5+.25*sin(T*5.+a.z*9.));vec2 away=w-push.xz;float d=length(away);wind+=away/max(d,.1)*smoothstep(1.1,.2,d)*1.3;
          vec3 transformed=vec3(w.x+dir.x*position.x*.022*(1.+far*2.2)*step(.01,k)+(dir.y*.3+wind.x)*b*k,t.r+position.y*k-.02,w.y+dir.y*position.x*.022*(1.+far*2.2)*step(.01,k)+(-dir.x*.3+wind.y)*b*k);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float tipk,tone;uniform vec3 cl,ch;').replace('#include <color_fragment>', 'diffuseColor.rgb=mix(cl,ch*1.1,clamp(tone,0.,1.))*mix(.5,1.2,tipk);').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
    };
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; this.root.add(mesh); this.tuft = { u, mesh };
  }
  /** Still or gently moving water at a height. Call it before terrain(), so that no grass grows under it. */
  water(y, { colour = [0.03, 0.14, 0.17], size = 2000, foam = 1 } = {}) {
    this.wet = y;
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(...colour), roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.88 });
    m.onBeforeCompile = (s) => { s.uniforms.T = WIND; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;uniform float T;float wh(vec2 p){return sin(p.x+T)*.5+sin(p.y*1.3-T*.8)*.5+sin((p.x+p.y)*.7+T*1.3)*.5;}').replace('#include <normal_fragment_maps>', `vec2 q=wp.xz;float e=.08,d=${foam.toFixed(2)}/(1.+pow(length(vViewPosition)*.012,2.));float f0=wh(q*1.1)+.5*wh(q*2.7+3.)+.25*wh(q*6.1);float fx=wh((q+vec2(e,0))*1.1)+.5*wh((q+vec2(e,0))*2.7+3.)+.25*wh((q+vec2(e,0))*6.1),fz=wh((q+vec2(0,e))*1.1)+.5*wh((q+vec2(0,e))*2.7+3.)+.25*wh((q+vec2(0,e))*6.1);normal=normalize((viewMatrix*vec4(normalize(vec3((f0-fx)/e*.045*d,1.,(f0-fz)/e*.045*d)),0.)).xyz);`); };
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), m); mesh.position.y = y; mesh.receiveShadow = true; this.root.add(mesh);
    return this;
  }
  /**
   * Many copies of one thing. what: a shape made here ('pine', 'oak', 'birch', 'rock', 'bush', 'dead', 'cloud'), a model from assets.json, or { geometry, material }.
   * list: [x, z, scale = 1, yaw = 0, y = on the ground]. solid: radius of its post at scale 1, or 'box'. Models are 1 at their own size unless `height` is given.
   */
  put(what, list, { solid, height, shadow = true, sink = 0.05, thin = false, colour } = {}) {
    if (!list.length) return;
    const parts = this.parts(what, height, colour), own = { pine: 0.35, oak: 0.4, birch: 0.22, dead: 0.3, rock: 0.75 }[what], s = solid === undefined ? own : solid, tall = parts.box.max.y, q = new THREE.Quaternion(), M = new THREE.Matrix4(), Y = V(0, 1, 0), B = parts.box.getSize(V());
    if (what !== 'rock' && what !== 'cloud' && s !== 'box') for (const p of parts) p.material = clearing(p.material);
    // In tiles, so that what is behind the player is not drawn
    const tiles = new Map();
    for (const it of list) { const k = Math.floor(it[0] / 60) + ',' + Math.floor(it[1] / 60); (tiles.get(k) || tiles.set(k, []).get(k)).push(it); }
    for (const l of tiles.values()) for (const p of parts) {
      const mesh = new THREE.InstancedMesh(p.geometry, p.material, l.length);
      l.forEach(([x, z, k = 1, yaw = 0, y = this.game.solids.ground(x, z) - sink * k], i) => mesh.setMatrixAt(i, M.compose(V(x, y, z), q.setFromAxisAngle(Y, yaw), V(k, k, k))));
      mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.computeBoundingSphere(); this.root.add(mesh);
    }
    if (s) for (const [x, z, k = 1, yaw = 0, y = this.game.solids.ground(x, z) - sink * k] of list) if (s === 'box') { const c = parts.box.getCenter(V()).multiplyScalar(k).applyAxisAngle(Y, yaw); this.game.solids.box(x + c.x, y + parts.box.min.y * k, z + c.z, B.x * k, B.y * k, B.z * k, yaw, { thin }); } else this.game.solids.post(x, y, z, s * k, tall * k * (what === 'rock' ? 0.8 : 1), { thin: thin || what !== 'rock' });
  }
  parts(what, height, colour) {
    if (what.geometry) { what.geometry.computeBoundingBox(); return Object.assign([what], { box: what.geometry.boundingBox }); }
    const key = what + (height || '') + (colour || '');
    if (this.made[key]) return this.made[key];
    let l;
    if (SHAPES[what]) l = SHAPES[what](colour);
    else {
      const src = this.game.assets[what]?.model; if (!src) throw new Error(`'${what}' is neither a shape (${Object.keys(SHAPES).join(', ')}) nor a model in assets.json`);
      src.scene.updateMatrixWorld(true); l = [];
      src.scene.traverse((o) => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld), m = o.material.clone(); if (m.map && m.transparent) Object.assign(m, { transparent: false, alphaTest: 0.4, side: THREE.DoubleSide }); l.push({ geometry: g, material: m }); });
      const b = new THREE.Box3(); l.forEach((p) => { p.geometry.computeBoundingBox(); b.union(p.geometry.boundingBox); });
      const k = height ? height / (b.max.y - b.min.y) : 1, c = b.getCenter(V()); l.forEach((p) => p.geometry.translate(-c.x, -b.min.y, -c.z).scale(k, k, k));
    }
    const b = new THREE.Box3(); l.forEach((p) => { p.geometry.computeBoundingBox(); b.union(p.geometry.boundingBox); });
    return (this.made[key] = Object.assign(l, { box: b }));
  }
  /** Places for scatter: n points inside a radius that pass `where(x, z)`, at least `gap` apart. */
  spots(n, { r = this.size * 0.45, seed = 1, gap = 2, where = () => true, scale = [0.8, 1.3] } = {}) {
    const R = seeded(seed), out = [], cell = new Map();
    for (let t = 0; out.length < n && t < n * 14; t++) {
      const a = R() * 6.283, d = Math.sqrt(R()) * r, x = Math.cos(a) * d, z = Math.sin(a) * d, i = Math.floor(x / gap), j = Math.floor(z / gap), k = scale[0] + R() * (scale[1] - scale[0]), yaw = R() * 6.283;
      let ok = this.path ? this.path(x, z) < 0.15 : true;
      for (let u = -1; ok && u < 2; u++) for (let v = -1; ok && v < 2; v++) for (const p of cell.get(i + u + ',' + (j + v)) || []) if (Math.hypot(p[0] - x, p[1] - z) < gap) ok = false;
      if (!ok || !where(x, z)) continue;
      const p = [x, z, k, yaw]; out.push(p); const key = i + ',' + j; (cell.get(key) || cell.set(key, []).get(key)).push(p);
    }
    return out;
  }
  /** A solid block: walls, platforms, steps. pattern: 'brick', 'stone', 'plank' or 'tile'. moves(dt) → { x, y, z } makes it travel, and carries who stands on it. */
  block(x, y, z, w, h, d, { yaw = 0, colour = [0.5, 0.47, 0.43], pattern = null, bevel = 0.06, moves = null, material = null, top = null, rough = 0.9 } = {}) {
    const g = blockGeo(w, h, d, bevel), tall = h > 1.9, m = material || (this.made['m' + pattern + rough + tall] ||= ((x) => (tall ? clearing(x) : x))(patterned(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough }), pattern))); // walls and columns never hide the hero
    paint(g, (p) => { const k = 0.82 + 0.3 * bumps(p.x * 0.9 + x + p.y, p.z * 0.9 + z + p.y * 0.7, 3); return (top && p.y > h * 0.5 - 0.2 ? top : colour).map((c) => c * k * (0.75 + 0.25 * span(p.y, -h / 2, h / 2))); });
    const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y + h / 2, z); mesh.rotation.y = yaw; mesh.castShadow = mesh.receiveShadow = true; this.root.add(mesh);
    const s = this.game.solids.box(x, y, z, w, h, d, yaw, moves ? { moves: (dt) => { const p = moves(dt); mesh.position.set(p.x, p.y + h / 2, p.z); return p; } } : {});
    s.mesh = mesh; return s;
  }
  update(dt, focus, eye, wide) { WIND.value += dt; if (wide) CLEAR.value.set(wide, 99); else CLEAR.value.set(focus.distanceTo(eye), 1.7); if (this.tuft) { this.tuft.u.eye.value.copy(focus).lerp(eye, 0.25); this.tuft.u.push.value.copy(focus); this.tuft.mesh.visible = this.game.quality > 0.3; } }
}
/** Bricks, stones, planks or tiles drawn by the shader, in metres, so that every wall fits every other. */
function patterned(m, kind) {
  const size = { brick: [0.62, 0.3, 0.5, 0.022], stone: [1.25, 0.62, 0.5, 0.035], plank: [0.34, 40, 0, 0.018], tile: [1, 1, 0, 0.025] }[kind]; if (!kind) return m; if (!size) throw new Error(`No pattern '${kind}': brick, stone, plank or tile`);
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 op,on;').replace('#include <begin_vertex>', '#include <begin_vertex>\nop=position+vec3(0.,modelMatrix[3].y,0.);on=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 op,on;float ph(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
      vec4 cell(vec2 q){vec2 z=vec2(${size[0].toFixed(3)},${size[1].toFixed(3)}),g=q/z;g.x+=mod(floor(g.y),2.)*${size[2].toFixed(2)};vec2 i=floor(g),f=abs(fract(g)-.5)*z;float e=min(z.x*.5-f.x,z.y*.5-f.y);return vec4(smoothstep(${(size[3] * 0.35).toFixed(4)},${(size[3] * 1.5).toFixed(4)},e+(ph(i+floor(q*14.))-.5)*.008),ph(i),i);}
      vec2 face(){vec3 a=abs(on);return a.y>.7?op.xz:a.x>a.z?vec2(op.z,op.y):vec2(op.x,op.y);}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec4 br=cell(face());diffuseColor.rgb*=mix(.42,.74+.5*br.y,br.x);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{float e=1.-br.x;vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);vec3 r1=cross(py,normal),r2=cross(normal,px);float d=dot(px,r1);vec3 gr=sign(d)*(dFdx(br.x)*r1+dFdy(br.x)*r2);normal=normalize(abs(d)*normal-gr*.018);}');
  };
  m.customProgramCacheKey = () => 'pattern' + kind; return m;
}
function blockGeo(w, h, d, b) {
  b = Math.min(b, w / 3, h / 3, d / 3); const s = new THREE.Shape([new THREE.Vector2(-w / 2 + b, -d / 2 + b), new THREE.Vector2(w / 2 - b, -d / 2 + b), new THREE.Vector2(w / 2 - b, d / 2 - b), new THREE.Vector2(-w / 2 + b, d / 2 - b)]);
  return new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, steps: Math.max(1, Math.round(h / 1.2)) }).rotateX(-Math.PI / 2).translate(0, -h / 2 + b, 0);
}
// ---- plants and rocks in a painted, low-poly style that goes with KayKit, Kenney and Quaternius models
const lump = (r, sy, seed, detail = 2, rough = 0.3) => { const g = mergeVertices(new THREE.IcosahedronGeometry(r, detail).deleteAttribute('uv').deleteAttribute('normal')), P = g.attributes.position, p = V(); for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); const k = 1 - rough / 2 + rough * bumps(p.x / r + seed * 3 + 9, p.y / r + p.z / r + seed + 9, seed); P.setXYZ(i, p.x * k, p.y * k * sy, p.z * k); } g.computeVertexNormals(); return g; };
const leaves = (k) => sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), k), wood = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
const shaded = (g, low, high, y0, y1) => paint(g, (p, i) => { const k = clamp((p.y - y0) / (y1 - y0) + (bumps(p.x * 3 + 5, p.z * 3 + p.y * 2, 2) - 0.5) * 0.5, 0, 1); return mixed(low, high, k); });
const trunk = (h, r0, r1, col, bend = 0.1) => { const g = new THREE.CylinderGeometry(r1, r0, h, 7, 5).translate(0, h / 2, 0), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i) / h; P.setX(i, P.getX(i) * (y < 0.05 ? 1.5 : 1) + Math.sin(y * 3) * bend); P.setZ(i, P.getZ(i) * (y < 0.05 ? 1.5 : 1)); } return paint(plainGeo(g), (p) => col.map((c) => c * (0.6 + 0.6 * bumps(p.x * 9, p.y * 3 + p.z * 9, 4)))); };
const SHAPES = {
  pine(c = [[0.03, 0.1, 0.06], [0.16, 0.33, 0.14]]) {
    const R = seeded(8), l = [];
    for (let i = 0; i < 6; i++) { const k = i / 6, r = 1.75 * (1 - k) ** 0.9 + 0.22, h = 1.7 - k * 0.6, g = new THREE.ConeGeometry(r, h, 11, 2), P = g.attributes.position; for (let j = 0; j < P.count; j++) { const y = (P.getY(j) + h / 2) / h, a = Math.atan2(P.getZ(j), P.getX(j)), w = 1 + (1 - y) * 0.2 * Math.sin(a * 5 + i * 2); P.setXYZ(j, P.getX(j) * w, P.getY(j) - (1 - y) * 0.16 * (Math.sin(a * 5 + i * 2) + 1), P.getZ(j) * w); } g.rotateY(R() * 6); g.translate(0, 1.7 + i * 0.86, 0); g.computeVertexNormals(); l.push(paint(plainGeo(g), (p) => { const k2 = clamp(Math.hypot(p.x, p.z) / r, 0, 1); return mixed(c[0], c[1], clamp(k2 * 0.8 + k * 0.3 + (bumps(p.x * 4, p.z * 4, i) - 0.5) * 0.4, 0, 1)); })); }
    return [{ geometry: mergeGeometries(l), material: leaves(0.0035) }, { geometry: trunk(2.2, 0.2, 0.13, [0.24, 0.15, 0.09]), material: wood() }];
  },
  oak(c = [[0.06, 0.15, 0.04], [0.36, 0.46, 0.13]]) {
    const l = [[0, 3.6, 0, 1.5], [1.05, 3.1, 0.3, 1.05], [-0.95, 3.2, 0.5, 1.1], [0.2, 3.0, -1.05, 1.05], [-0.3, 4.4, -0.2, 1.05], [0.3, 2.9, 1.0, 0.9]].map(([x, y, z, r], i) => plainGeo(shaded(lump(r, 0.82, i + 1), c[0], c[1], -r * 0.9, r * 0.9).translate(x, y, z)));
    return [{ geometry: mergeGeometries(l), material: leaves(0.006) }, { geometry: trunk(3, 0.26, 0.15, [0.27, 0.18, 0.11], 0.12), material: wood() }];
  },
  birch(c = [[0.28, 0.2, 0.03], [0.86, 0.56, 0.12]]) {
    const l = [[0, 3.9, 0, 0.95], [0.35, 3.1, 0.2, 0.85], [-0.3, 3.3, -0.2, 0.8], [0, 4.8, 0, 0.65]].map(([x, y, z, r], i) => plainGeo(shaded(lump(r, 1.15, i + 11), c[0], c[1], -r, r).translate(x, y, z)));
    return [{ geometry: mergeGeometries(l), material: leaves(0.007) }, { geometry: trunk(3.8, 0.13, 0.07, [0.72, 0.69, 0.62], 0.07), material: wood() }];
  },
  cloud(c = [[0.62, 0.68, 0.82], [1, 0.99, 0.97]]) { const l = [[0, 0, 0, 3], [2.8, -0.4, 0.4, 2.1], [-2.7, -0.3, -0.3, 2.3], [1.1, 0.9, -0.6, 2], [-1.2, 0.6, 0.9, 1.9], [4.6, -0.8, 0, 1.2]].map(([x, y, z, r], i) => plainGeo(shaded(lump(r, 0.72, i + 31, 3, 0.2), c[0], c[1], -r * 0.7, r * 0.5).translate(x, y, z))); return [{ geometry: mergeGeometries(l), material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: 0x8899bb, emissiveIntensity: 0.25 }) }]; },
  dead(c = [0.2, 0.16, 0.14]) {
    const R = seeded(4), l = [trunk(3.4, 0.24, 0.06, c, 0.2)];
    for (let i = 0; i < 6; i++) { const g = new THREE.CylinderGeometry(0.015, 0.06, 1.5 - i * 0.14, 5).translate(0, 0.7 - i * 0.07, 0).rotateZ(0.75 + R() * 0.4).rotateY(i * 2.4 + R()).translate(0.1, 1.5 + i * 0.33, 0); l.push(paint(plainGeo(g), () => c)); }
    return [{ geometry: mergeGeometries(l), material: wood() }];
  },
  bush(c = [[0.05, 0.13, 0.04], [0.28, 0.4, 0.12]]) { const l = [[0, 0.32, 0, 0.5], [0.42, 0.24, 0.1, 0.36], [-0.36, 0.25, 0.2, 0.38]].map(([x, y, z, r], i) => plainGeo(shaded(lump(r, 0.85, i + 21), c[0], c[1], -r * 0.8, r * 0.8).translate(x, y, z))); return [{ geometry: mergeGeometries(l), material: leaves(0.05) }]; },
  rock(c = [0.4, 0.38, 0.36]) {
    const g = new THREE.IcosahedronGeometry(1, 5).deleteAttribute('uv'), P = g.attributes.position, p = V(), R = seeded(17), cuts = [];
    for (let i = 0; i < 20; i++) { const y = 1 - (2 * (i + 0.5)) / 20, a = i * 2.39996 + R(), r = Math.sqrt(1 - y * y); cuts.push([V(Math.cos(a) * r, y, Math.sin(a) * r).normalize(), 0.56 + R() * 0.3]); }
    for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i).normalize(); let k = 1.1; for (const [n, d] of cuts) { const x = p.dot(n); if (x > 0.05) k = Math.min(k, d / x); } P.setXYZ(i, p.x * k * 1.15, p.y * k * 0.95 + 0.45, p.z * k); }
    g.computeVertexNormals(); return [{ geometry: paint(g, (q) => mixed(c.map((x) => x * 0.55), c.map((x) => x * 1.15), clamp(q.y * 0.7 + (bumps(q.x * 4 + 9, q.z * 4 + q.y * 3, 6) - 0.4) * 0.6, 0, 1))), material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }) }];
  },
};
export { mergeGeometries, paint, ease };
