// Sky, sun and fog that belong together. A look can also be an HDR picture from the asset finder.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { V } from './tools.js';

// sun: direction. high, mid, low: colours of the sky from the top down. cloud, light: cloud colours in shade and sun
export const LOOKS = {
  morning: { sun: [-0.6, 0.32, -0.6], sunCol: [1, 0.8, 0.6], power: 4, high: [0.12, 0.3, 0.62], mid: [0.42, 0.62, 0.82], low: [1, 0.78, 0.58], cloud: [0.72, 0.66, 0.76], light: [1.25, 1.02, 0.86], cover: 0.45, fog: 0.0035, fill: 0.9, exp: 1 },
  noon: { sun: [-0.45, 0.8, -0.4], sunCol: [1, 0.95, 0.86], power: 3.3, high: [0.05, 0.24, 0.68], mid: [0.22, 0.52, 0.9], low: [0.68, 0.86, 0.98], cloud: [0.74, 0.82, 0.92], light: [1.2, 1.2, 1.18], cover: 0.5, fog: 0.0022, fill: 0.72, exp: 1 },
  sunset: { sun: [0.5, 0.2, -0.85], sunCol: [1, 0.56, 0.28], power: 5, high: [0.1, 0.13, 0.36], mid: [0.36, 0.27, 0.42], low: [1.25, 0.56, 0.24], cloud: [0.4, 0.24, 0.36], light: [1.7, 0.72, 0.36], cover: 0.52, fog: 0.0042, fill: 0.62, exp: 1.05 },
  night: { sun: [-0.4, 0.55, -0.6], sunCol: [0.5, 0.66, 1], power: 1.7, high: [0.006, 0.012, 0.035], mid: [0.016, 0.032, 0.08], low: [0.05, 0.085, 0.16], cloud: [0.02, 0.03, 0.06], light: [0.1, 0.14, 0.24], cover: 0.4, fog: 0.007, fill: 1.5, exp: 1.25, stars: 1 },
  grey: { sun: [-0.4, 0.6, -0.5], sunCol: [0.85, 0.92, 1], power: 2, high: [0.3, 0.36, 0.44], mid: [0.46, 0.53, 0.6], low: [0.66, 0.71, 0.75], cloud: [0.38, 0.43, 0.5], light: [0.8, 0.84, 0.88], cover: 0.85, fog: 0.009, fill: 1.1, exp: 1 },
  snow: { sun: [-0.5, 0.35, -0.7], sunCol: [1, 0.9, 0.8], power: 3.4, high: [0.2, 0.36, 0.6], mid: [0.52, 0.66, 0.82], low: [0.95, 0.92, 0.92], cloud: [0.7, 0.76, 0.86], light: [1.1, 1.06, 1.04], cover: 0.6, fog: 0.007, fill: 1, exp: 0.92 },
  space: { sun: [-0.6, 0.35, -0.6], sunCol: [1, 0.96, 0.9], power: 5, high: [0.001, 0.002, 0.006], mid: [0.004, 0.005, 0.014], low: [0.012, 0.012, 0.03], cloud: [0.02, 0.006, 0.035], light: [0.05, 0.03, 0.09], cover: 0.55, fog: 0, fill: 1.2, exp: 1, stars: 1.6 },
  hell: { sun: [0.3, 0.25, -0.9], sunCol: [1, 0.34, 0.12], power: 4, high: [0.05, 0.012, 0.014], mid: [0.2, 0.04, 0.03], low: [0.95, 0.24, 0.06], cloud: [0.08, 0.03, 0.03], light: [0.9, 0.24, 0.08], cover: 0.62, fog: 0.01, fill: 1, exp: 1.05 },
};
const DOME = `varying vec3 d;uniform vec3 S,Sc,hi,md,lo,cc,cl;uniform float cover,T,stars,moon;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec2(13.1,7.7);a*=.5;}return s;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.),s=max(dot(v,S),0.);
vec3 c=mix(lo,md,smoothstep(0.,.22,y));c=mix(c,hi,smoothstep(.12,.75,y));c+=Sc*(pow(s,6.)*.14+pow(s,40.)*.35+pow(s,400.)*1.2);
vec2 g=v.xz/(v.y+.12);if(stars>0.){vec2 q=v.xz/(abs(v.y)+.6)*90.,i=floor(q);float r=h(i);c+=stars*step(.975,r)*smoothstep(.35,.0,length(fract(q)-.5))*(.4+2.*h(i+3.))*smoothstep(-.02,.2,v.y)*vec3(.8,.9,1.1);}
c+=Sc*smoothstep(.99935,.9997,s)*mix(26.,5.,moon);
if(v.y>.0){vec2 p=g*.9+vec2(T*.004,T*.002);float k=fb(p*1.3+fb(p*2.)*.5),a=smoothstep(1.-cover,1.-cover+.32,k+.12),b=fb((p+S.xz*.12)*1.3+.2);vec3 col=mix(cl,cc,smoothstep(-.1,.35,k-b+.12+(k-.5)*.6));col+=Sc*pow(s,12.)*.5*(1.-a*.6);c=mix(c,col,a*smoothstep(0.02,.22,v.y)*.92);}
if(v.y<0.)c=mix(lo,lo*.55,smoothstep(0.,-.5,v.y));
gl_FragColor=vec4(c,1.);}`;
export class Sky {
  constructor(game) {
    this.game = game;
    const { scene, renderer } = game;
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.05;
    this.fill = new THREE.HemisphereLight(0xffffff, 0x444444, 0.4);
    this.u = Object.fromEntries(['S', 'Sc', 'hi', 'md', 'lo', 'cc', 'cl'].map((k) => [k, { value: V() }]));
    for (const k of ['cover', 'T', 'stars', 'moon']) this.u[k] = { value: 0 };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, toneMapped: false, uniforms: this.u, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position=p.xyww;}', fragmentShader: DOME }));
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -100;
    scene.add(this.sun, this.sun.target, this.fill, this.dome);
    scene.fog = new THREE.FogExp2(0xffffff, 0.003);
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.dir = V(0, 1, 0);
    this.reach = 34;
  }
  /** game.sky.set('sunset') or set('noon', { fog: 0.001 }) or set({ picture: 'my-sky', ... }) for an HDR from the asset finder. */
  set(name, more = {}) {
    if (typeof name === 'object') { more = name; name = more.like || 'noon'; }
    const found = more.picture && this.game.assets[more.picture]?.sky?.light, L = (this.look = { ...LOOKS[name], ...found, ...more }), u = this.u, scene = this.game.scene;
    if (!LOOKS[name]) throw new Error(`No sky '${name}'. There are: ${Object.keys(LOOKS).join(', ')}`);
    this.dir.set(...L.sun).normalize();
    u.S.value.copy(this.dir); u.Sc.value.set(...L.sunCol); u.hi.value.set(...L.high); u.md.value.set(...L.mid); u.lo.value.set(...L.low); u.cc.value.set(...L.cloud); u.cl.value.set(...L.light);
    u.cover.value = L.cover; u.stars.value = L.stars || 0; u.moon.value = name === 'night' ? 1 : 0;
    this.sun.color.setRGB(...L.sunCol); this.sun.intensity = L.power;
    this.fill.color.setRGB(...L.mid).lerp(new THREE.Color(1, 1, 1), 0.3); this.fill.groundColor.setRGB(...L.low).multiplyScalar(0.35); this.fill.intensity = L.fill * 0.55;
    scene.fog.color.setRGB(...L.low).lerp(new THREE.Color().setRGB(...L.mid), 0.45); scene.fog.density = L.fog;
    this.game.renderer.toneMappingExposure = L.exp;
    this.dome.visible = true; scene.background = null;
    this.env?.dispose();
    const p = L.picture && this.game.assets[L.picture];
    if (L.picture && !p?.sky) throw new Error(`'${L.picture}' is not a sky in assets.json`);
    if (p) { this.env = this.pmrem.fromEquirectangular(p.sky); scene.background = p.picture || p.sky; scene.backgroundIntensity = L.brightness ?? 1; this.dome.visible = false; }
    else {
      const s = new THREE.Scene(), was = this.dome.parent;
      s.add(this.dome); this.env = this.pmrem.fromScene(s, 0, 0.1, 10); was.add(this.dome);
    }
    scene.environment = this.env.texture;
    scene.environmentIntensity = L.fill * 0.75;
  }
  /** Between two looks, for a time of day that changes: 0 is all `a`, 1 is all `b`. Not for every frame. */
  blend(a, b, k, more = {}) { const A = LOOKS[a], B = LOOKS[b], m = {}; for (const i of Object.keys(A)) m[i] = Array.isArray(A[i]) ? A[i].map((x, j) => x + (B[i][j] - x) * k) : A[i] + ((B[i] ?? 0) - A[i]) * k; this.set(a, { ...m, ...more }); }
  update(t, focus) {
    this.u.T.value = t;
    // Shadows only around the action, moved in whole steps so that their edges do not crawl
    const c = this.sun.shadow.camera, r = this.reach, step = (r * 2) / 2048;
    if (c.right !== r) { Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 260 }); c.updateProjectionMatrix(); }
    const f = this.sun.target.position.copy(focus), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), this.dir), i = q.clone().invert();
    f.applyQuaternion(i); f.x = Math.round(f.x / step) * step; f.y = Math.round(f.y / step) * step; f.applyQuaternion(q);
    this.sun.position.copy(f).addScaledVector(this.dir, 120);
    this.sun.target.updateMatrixWorld();
  }
}
export const loadSky = async (url) => { const t = await new HDRLoader().loadAsync(url); t.mapping = THREE.EquirectangularReflectionMapping; t.light = readLight(t.image); return t; };
/** Where the sun stands in an HDR picture, its colour, and the colours of the horizon for the fog, so that shadows fall the right way. */
function readLight({ data, width: w, height: h }) {
  const half = data instanceof Uint16Array, v = (i) => (half ? THREE.DataUtils.fromHalfFloat(data[i]) : data[i]), at = (x, y) => { const i = (y * w + x) * 4; return [v(i), v(i + 1), v(i + 2)]; }, lum = (c) => c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1;
  let top = 0; for (let y = 0; y < h / 2; y++) for (let x = 0; x < w; x++) top = Math.max(top, lum(at(x, y)));
  const dir = V(), sun = [0, 0, 0], low = [0, 0, 0], mid = [0, 0, 0];
  for (let y = 0; y < h / 2; y++) { const e = Math.PI / 2 - ((y + 0.5) / h) * Math.PI; for (let x = 0; x < w; x++) { const c = at(x, y), l = lum(c); if (l > top * 0.5) { const a = ((x + 0.5) / w - 0.5) * 2 * Math.PI; dir.add(V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)).multiplyScalar(l)); c.forEach((k, i) => { sun[i] += k; }); } } }
  const row = (y, to) => { for (let x = 0; x < w; x++) at(x, y).forEach((k, i) => { to[i] += Math.min(k, 1.5) / w; }); }; row(Math.round(h * 0.47), low); row(Math.round(h * 0.3), mid);
  dir.normalize(); if (dir.y < 0.12) { dir.y = 0.12; dir.normalize(); }
  const most = Math.max(...sun);
  return { sun: dir.toArray(), sunCol: sun.map((k) => k / most), low, mid, ...(top < 25 && { power: 1.2 }) }; // no clear sun: a covered sky with soft shadows
}
