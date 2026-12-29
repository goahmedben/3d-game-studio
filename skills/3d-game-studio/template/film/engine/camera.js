// The film camera. A finished frame is the average of many renders taken a hair apart in time, on the lens and on
// the sun: real motion blur, real focus, soft shadows, clean edges. It is slow on purpose and never runs in the game.
import * as THREE from 'three';
const V3 = (...a) => new THREE.Vector3(...a);

/** A small block of seamless 3D noise: r = billowy, g = cellular detail, b = smooth. */
function noise3D(n = 64) {
  const R = new Float32Array(n * n * n * 3), rnd = (() => { let s = 1234567; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
  const lat = (f) => { const g = new Float32Array(f * f * f); for (let i = 0; i < g.length; i++) g[i] = rnd(); return (x, y, z) => { const X = x * f, Y = y * f, Z = z * f, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z), s = (t) => t * t * t * (t * (t * 6 - 15) + 10), u = s(X - i), v = s(Y - j), w = s(Z - k), G = (a, b, c) => g[((c % f) * f + (b % f)) * f + (a % f)], m = (a, b, t) => a + (b - a) * t; return m(m(m(G(i, j, k), G(i + 1, j, k), u), m(G(i, j + 1, k), G(i + 1, j + 1, k), u), v), m(m(G(i, j, k + 1), G(i + 1, j, k + 1), u), m(G(i, j + 1, k + 1), G(i + 1, j + 1, k + 1), u), v), w); }; };
  const wor = (f) => { const p = []; for (let i = 0; i < f * f * f; i++) p.push([rnd(), rnd(), rnd()]); return (x, y, z) => { const X = x * f, Y = y * f, Z = z * f, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z); let d = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const q = p[(((k + c + f) % f) * f + ((j + b + f) % f)) * f + ((i + a + f) % f)], dx = i + a + q[0] - X, dy = j + b + q[1] - Y, dz = k + c + q[2] - Z; d = Math.min(d, dx * dx + dy * dy + dz * dz); } return 1 - Math.min(1, Math.sqrt(d)); }; };
  const L = [4, 8, 16, 32].map(lat), W = [4, 8, 16].map(wor), D = new Uint8Array(n * n * n * 4); let o = 0;
  for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, o += 4) { const x = i / n, y = j / n, z = k / n, p = L[0](x, y, z) * 0.53 + L[1](x, y, z) * 0.27 + L[2](x, y, z) * 0.13 + L[3](x, y, z) * 0.07, w = W[0](x, y, z), w1 = W[1](x, y, z), w2 = W[2](x, y, z); D[o] = 255 * Math.min(1, Math.max(0, p * 0.55 + (w * 0.6 + w1 * 0.28 + w2 * 0.12) * 0.55)); D[o + 1] = 255 * (w1 * 0.62 + w2 * 0.38); D[o + 2] = 255 * p; D[o + 3] = 255 * L[3](x, y, z); }
  const t = new THREE.Data3DTexture(D, n, n, n); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}

/** Fire, ash and light are drawn after the air, and fade softly where they meet something solid. */
export const FX = { tD: { value: null }, res: { value: new THREE.Vector2(1, 1) } }, SOFT = 'uniform highp sampler2D tD;uniform vec2 res;float soft(float w){float d=texture(tD,gl_FragCoord.xy/res).r;float z=.1*9000./(9000.-d*8999.9);return clamp((z-1./gl_FragCoord.w)/w,0.,1.);}\n';
export const LOOKS = {
  dawn: { sun: [-0.45, 0.16, -1], sunCol: [8.5, 4.3, 1.9], hor: [0.78, 0.40, 0.24], mid: [0.24, 0.25, 0.42], zen: [0.035, 0.075, 0.21], glow: [1.9, 0.72, 0.2], amb: [0.23, 0.25, 0.42], shade: [0.13, 0.12, 0.23], env: 0.8, fog: 0.00026, exp: 0.8 },
  noon: { sun: [-0.5, 0.42, -0.7], sunCol: [9, 7.2, 5.2], hor: [0.85, 0.86, 0.92], mid: [0.3, 0.5, 0.82], zen: [0.05, 0.16, 0.45], glow: [1.1, 0.8, 0.5], amb: [0.45, 0.55, 0.75], shade: [0.3, 0.36, 0.52], env: 0.8, fog: 0.0003, exp: 0.72 },
  gold: { sun: [0.55, 0.11, -0.85], sunCol: [11, 5.0, 1.9], hor: [1.5, 0.66, 0.26], mid: [0.55, 0.33, 0.42], zen: [0.09, 0.09, 0.25], glow: [2.8, 1.05, 0.28], amb: [0.42, 0.33, 0.44], shade: [0.30, 0.20, 0.32], env: 0.7, fog: 0.0004, exp: 0.8 },
  night: { sun: [-0.35, 0.42, -0.9], sunCol: [0.75, 1.05, 1.75], hor: [0.055, 0.085, 0.16], mid: [0.022, 0.036, 0.085], zen: [0.006, 0.01, 0.03], glow: [0.10, 0.16, 0.30], amb: [0.05, 0.075, 0.15], shade: [0.02, 0.03, 0.07], env: 0.8, fog: 0.0006, exp: 1.5, stars: 1 },
  cold: { sun: [-0.4, 0.3, -1], sunCol: [2.6, 3.4, 4.6], hor: [0.36, 0.47, 0.60], mid: [0.14, 0.21, 0.32], zen: [0.03, 0.055, 0.11], glow: [0.4, 0.55, 0.75], amb: [0.20, 0.27, 0.38], shade: [0.10, 0.14, 0.22], env: 0.75, fog: 0.0007, exp: 0.95, sat: 0.72 },
  storm: { sun: [-0.5, 0.35, -0.8], sunCol: [1.5, 1.8, 2.2], hor: [0.2, 0.24, 0.27], mid: [0.1, 0.125, 0.15], zen: [0.03, 0.04, 0.055], glow: [0.15, 0.2, 0.25], amb: [0.13, 0.16, 0.2], shade: [0.06, 0.07, 0.09], env: 0.8, fog: 0.0016, exp: 1.15, sat: 0.8 },
  studio: { sun: [0.5, 0.75, 0.65], sunCol: [4.6, 4.4, 4.1], hor: [0.34, 0.35, 0.37], mid: [0.26, 0.27, 0.29], zen: [0.2, 0.21, 0.23], glow: [0.05, 0.05, 0.05], amb: [0.3, 0.3, 0.3], shade: [0.2, 0.2, 0.21], env: 1, fog: 0, exp: 0.9, sat: 1 },
  ash: { sun: [0.3, 0.07, -1], sunCol: [9, 2.7, 0.7], hor: [1.05, 0.26, 0.07], mid: [0.23, 0.07, 0.08], zen: [0.035, 0.018, 0.035], glow: [2.6, 0.6, 0.12], amb: [0.22, 0.12, 0.14], shade: [0.13, 0.05, 0.07], env: 0.65, fog: 0.0006, exp: 0.95 },
};
const HEAD = `precision highp float;precision highp sampler3D;
uniform vec3 SUN,sunCol,hor,mid,zen,glow,amb,shade;uniform float stars,T;uniform sampler3D N3;
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 sky(vec3 d,float disc){float h=max(d.y,0.);vec3 c=mix(hor,mid,smoothstep(0.,.26,h));c=mix(c,zen,smoothstep(.12,.75,h));float s=max(dot(d,SUN),0.);
c+=glow*(pow(s,5.)*.16+pow(s,24.)*.3+pow(s,220.)*.9);
vec2 q=d.xz/(h+.12);float a=texture(N3,vec3(q*.055+T*.0006,.2)).b*.6+texture(N3,vec3(q*vec2(.16,.31)+.3,.7)).b*.4;float m=smoothstep(.48,.72,a)*smoothstep(.015,.2,h);
c=mix(c,mix(hor,sunCol*.16,.35+.65*pow(s,3.)),m*.5);
if(disc>0.){c+=sunCol*disc*smoothstep(.99975,.99992,dot(d,SUN));vec3 g=floor(d*420.);float r=h13(g);c+=stars*(1.-m)*vec3(.7,.8,1.)*step(.9984,r)*fract(r*7919.)*smoothstep(.05,.35,h)*1.3;}
c=mix(c,mix(shade,hor,.25),smoothstep(-.005,-.12,d.y));return c;}`;
const QUAD = 'out vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}';

export class Camera {
  constructor(W, H, canvas) {
    this.W = W; this.H = H; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); r.setPixelRatio(1); r.setSize(W, H, false); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.getContext().getExtension('EXT_float_blend'); r.getContext().getExtension('OES_texture_float_linear');
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 9000); this.eye = V3(); this.at = V3(); this.up = V3(0, 1, 0); this.focus = 20; this.lens = 0; this.fov = 40; this.roll = 0;
    const s = this.sun = new THREE.DirectionalLight(0xffffff, 1); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.04; this.scene.add(s, s.target); this.shadowAt = V3(); this.shadowR = 40;
    const rt = (w, h, type = THREE.HalfFloatType, depth) => new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: !!depth, depthTexture: depth ? new THREE.DepthTexture(w, h, THREE.FloatType) : null, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.LinearSRGBColorSpace });
    this.raw = rt(W, H, THREE.HalfFloatType, true); this.sum = rt(W, H, THREE.FloatType); this.mips = []; for (let i = 1; i < 8; i++) this.mips.push([rt(W >> i, Math.max(2, H >> i)), rt(W >> i, Math.max(2, H >> i))]); this.shaft = [rt(W >> 2, H >> 2), rt(W >> 2, H >> 2)];
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.q); this.qc = new THREE.Camera(); this.N3 = noise3D();
    const u = this.u = { SUN: { value: V3() }, sunCol: { value: V3() }, hor: { value: V3() }, mid: { value: V3() }, zen: { value: V3() }, glow: { value: V3() }, amb: { value: V3() }, shade: { value: V3() }, stars: { value: 0 }, T: { value: 0 }, N3: { value: this.N3 } };
    const mat = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD, fragmentShader: 'precision highp float;in vec2 uv0;out vec4 o;' + frag, uniforms, depthTest: false, depthWrite: false, ...extra }); this.mat = mat;
    this.air = mat(HEAD + `uniform sampler2D tC;uniform highp sampler2D tD;uniform mat4 iP,iV;uniform vec3 eye;uniform float J,fog,far,near,sea,amp,thick,dens,cover,edge;uniform int steps;uniform vec4 fpos;uniform vec3 flare;
float cl(vec3 p,bool fine){float d=0.;
if(dens>0.){float lo=texture(N3,vec3(p.xz*.00115,.35)+vec3(T*.0006,0.,0.)).r*.65+texture(N3,vec3(p.xz*.0041+.4,.6)).r*.35;float top=sea+(lo-.5)*amp*3.4;float h=(top-p.y)/thick;
if(h>0.){float b=clamp(h,0.,1.);vec3 q=p*.0125+vec3(T*.004,-T*.002,0.);float n=texture(N3,q).r;if(fine)n=n*.6+texture(N3,p*.041+vec3(0.,-T*.01,0.)).g*.28+texture(N3,p*.13).g*.12;d=clamp(b-(1.-b*.75)*(1.-n)*edge+cover,0.,1.);d=smoothstep(0.02,.5,d)*dens;if(h>1.)d=dens;}}
return d;}
void main(){vec3 c=texture(tC,uv0).rgb;float z=texture(tD,uv0).r;vec4 v=iP*vec4(uv0*2.-1.,z*2.-1.,1.);v.xyz/=v.w;vec3 dv=normalize((iP*vec4(uv0*2.-1.,1.,1.)).xyz);vec3 d=normalize(mat3(iV)*dv);bool open=z>=1.;float dist=open?1e5:length(v.xyz);
if(open)c=sky(d,1.);else{float f=1.-exp(-pow(dist*fog,1.35));vec3 fc=sky(normalize(vec3(d.x,max(d.y,.03)*.6,d.z)),0.);c=mix(c,fc,f);}
if(dens>0.){float hi=sea+amp*1.5+4.,lo=sea-amp*1.5-thick;lo-=25.;float a=(lo-eye.y)/d.y,b=(hi-eye.y)/d.y,t0=max(min(a,b),near),t1=min(max(a,b),min(dist,far));
if(t1>t0){float s=max(dot(d,SUN),0.),g=.72,g2=g*g,ph=.75*(1.-g2)/pow(1.+g2-2.*g*s,1.5)*.25+.34;float tr=1.;vec3 L=vec3(0.);float n=float(steps),pt=t0,r=fract(h13(vec3(gl_FragCoord.xy,J*61.7))+J);float mt=0.,mw=0.,de=0.,fd=0.,t=t0;
for(int i=0;i<steps;i++){float dt;if(fd<=0.){float k=(float(i)+1.)/n,e=t0+(t1-t0)*pow(k,2.2);dt=e-pt;float tp=t;t=pt+dt*r;pt=e;de=cl(eye+d*t,true);if(de<=.003)continue;
if(dt>5.){float A=tp,B=t;for(int j=0;j<5;j++){float m=(A+B)*.5;if(cl(eye+d*m,false)>.003)B=m;else A=m;}t=B;}fd=min(dt,3.+t*.012);t+=fd*(r-.3);dt=fd;de=cl(eye+d*t,true);}
else{dt=fd;t+=fd;fd*=1.25;if(t>t1)break;de=cl(eye+d*t,true);}
if(de>.003){vec3 p=eye+d*t;float l=cl(p+SUN*9.,true)*12.+cl(p+SUN*30.,false)*28.+cl(p+SUN*75.,false)*40.;float rel=clamp((de-cl(p+SUN*5.,true))*1.6+.35,0.,1.);float sh=(exp(-l*.05)*.62+exp(-l*.011)*.34)*(.45+.9*rel);float up=clamp((p.y-sea)/(amp+1.)*.5+.6,0.,1.);
vec3 li=sunCol*sh*ph*.38+mix(shade,amb,up)*.8+flare.rgb*exp(-distance(p,fpos.xyz)/max(fpos.w,.1));float x=1.-exp(-de*dt*.085);L+=tr*x*li;mt+=t*tr*x;mw+=tr*x;tr*=1.-x;if(tr<.01)break;}}
if(tr>.01&&de>=dens*.95&&dens>0.){L+=tr*(mix(shade,amb,.35)*.85+sunCol*.022);mt+=t*tr;mw+=tr;tr=0.;}
if(mw>0.){float f=1.-exp(-pow(mt/mw*fog*.9,1.35));vec3 fc=sky(normalize(vec3(d.x,.02,d.z)),0.);L=mix(L,fc*(1.-tr),f);}
c=c*tr+L;}}
o=vec4(min(c,vec3(60.)),1.);}`, { ...u, tC: { value: null }, tD: { value: null }, iP: { value: new THREE.Matrix4() }, iV: { value: new THREE.Matrix4() }, eye: { value: V3() }, J: { value: 0 }, fog: { value: 0 }, far: { value: 6000 }, near: { value: 0.5 }, sea: { value: 0 }, amp: { value: 30 }, thick: { value: 30 }, dens: { value: 1 }, cover: { value: 0 }, edge: { value: 0.9 }, steps: { value: 18 }, fpos: { value: new THREE.Vector4(0, 0, 0, 1) }, flare: { value: V3() } });
    this.add = mat('uniform sampler2D t;uniform float k;void main(){o=vec4(texture(t,uv0).rgb*k,1.);}', { t: { value: null }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.down = mat('uniform sampler2D t;uniform vec2 px;uniform float first;void main(){vec3 c=vec3(0.);float W=0.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec3 s=texture(t,uv0+vec2(x,y)*px).rgb;float w=(x==0?2.:1.)*(y==0?2.:1.);if(first>0.){float l=max(s.r,max(s.g,s.b));s*=smoothstep(.75,2.6,l);w/=1.+l*.15;}c+=s*w;W+=w;}o=vec4(c/W,1.);}', { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.upm = mat('uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0.);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)c+=texture(t,uv0+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.)/16.;o=vec4(texture(b,uv0).rgb+c*k,1.);}', { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });
    this.mask = mat('uniform sampler2D t;uniform vec2 s;uniform float a;void main(){vec3 c=texture(t,uv0).rgb;float l=max(c.r,max(c.g,c.b));vec2 d=(uv0-s)*vec2(a,1.);o=vec4(min(c,vec3(9.))*smoothstep(1.1,3.2,l)*exp(-dot(d,d)*5.),1.);}', { t: { value: null }, s: { value: new THREE.Vector2() }, a: { value: 1 } });
    this.ray = mat('uniform sampler2D t;uniform vec2 s;uniform float len;void main(){vec3 c=vec3(0.);float W=0.;for(int i=0;i<24;i++){float k=float(i)/24.;float w=1.-k*.8;c+=texture(t,mix(uv0,s,k*len)).rgb*w;W+=w;}o=vec4(c/W,1.);}', { t: { value: null }, s: { value: new THREE.Vector2() }, len: { value: 0.6 } });
    this.grade = mat(`uniform sampler2D t,b,g;uniform float ex,bl,ray,sat,vig,grain,seed,fade,white,con;uniform vec3 tint,lift;
vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,d=v*(.983729*v+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/d),0.,1.);}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
void main(){vec2 d=uv0-.5;vec3 c;vec2 ab=d*dot(d,d)*.006;c.r=texture(t,uv0+ab).r;c.g=texture(t,uv0).g;c.b=texture(t,uv0-ab).b;c+=texture(b,uv0).rgb*bl+texture(g,uv0).rgb*ray;c*=ex*(1.-vig*dot(d,d)*1.5)*tint;c=aces(c*1.5);
float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=mix(c,smoothstep(0.,1.,c),con);c+=lift*(1.-c);c=pow(max(c,0.),vec3(1./2.2));c+=(h(gl_FragCoord.xy)-.5)*grain*(1.-l*.6);c=mix(c,vec3(1.,.95,.86),white);c*=1.-fade;o=vec4(c,1.);}`,
      { t: { value: null }, b: { value: null }, g: { value: null }, ex: { value: 1 }, bl: { value: 0.07 }, ray: { value: 0.3 }, sat: { value: 1.05 }, vig: { value: 0.75 }, grain: { value: 0.025 }, seed: { value: 0 }, fade: { value: 0 }, white: { value: 0 }, con: { value: 0.25 }, tint: { value: V3(1, 1, 1) }, lift: { value: V3(0.004, 0.003, 0.008) } });
    this.pm = new THREE.PMREMGenerator(r); this.dome = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, uniforms: { ...u, below: { value: V3() } }, vertexShader: 'out vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: HEAD + 'uniform vec3 below;in vec3 d;out vec4 o;void main(){vec3 v=normalize(d);vec3 c=sky(v,0.);c=mix(c,below,smoothstep(.02,-.15,v.y));o=vec4(min(c,vec3(6.)),1.);}' })); this.envScene = new THREE.Scene(); this.envScene.add(this.dome); this.envs = {};
  }
  /** Chooses the hour of the day. `more` overrides single values. */
  look(name, more = {}) {
    const L = this.L = { sat: 1.06, stars: 0, clouds: 0, ...LOOKS[name], ...more }, u = this.u; for (const k of ['sunCol', 'hor', 'mid', 'zen', 'glow', 'amb', 'shade']) u[k].value.set(...L[k]); u.SUN.value.set(...L.sun).normalize(); u.stars.value = L.stars; const m = Math.max(...L.sunCol); this.sun.color.setRGB(...L.sunCol.map((x) => x / m)); this.sun.intensity = m * 0.62;
    const key = name + JSON.stringify(more); if (!this.envs[key]) { this.dome.material.uniforms.below.value.set(...L.shade).multiplyScalar(0.8).addScaledVector(V3(...L.hor), 0.18); this.envs[key] = this.pm.fromScene(this.envScene, 0, 0.1, 100).texture; } this.scene.environment = this.envs[key]; this.scene.environmentIntensity = L.env;
    const a = this.air.uniforms, g = this.grade.uniforms; a.fog.value = L.fog; a.dens.value = L.clouds; a.sea.value = 0; a.amp.value = 52; a.thick.value = 46; a.flare.value.set(0, 0, 0); a.cover.value = 0; a.edge.value = 0.95; a.near.value = 0.5; g.ex.value = L.exp; g.sat.value = L.sat; g.bl.value = 0.028; g.ray.value = 0.13; g.fade.value = g.white.value = 0; g.vig.value = 0.75; g.tint.value.set(1, 1, 1); this.sun.visible = true;
  }
  pass(m, to, clear) { this.q.material = m; const r = this.r; r.setRenderTarget(to); r.autoClear = !!clear; r.render(this.qs, this.qc); r.autoClear = true; }
  /** One finished frame. `at(t)` must set everything in the picture from the time alone. */
  shoot(at, t, { samples = 8, steps = 18, shutter = 0.5, fps = 24, seed = 1 } = {}) {
    const r = this.r, C = this.cam, W = this.W, H = this.H, a = this.air.uniforms, R = (n) => { const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x); }, hal = (i, b) => { let f = 1, x = 0; while (i > 0) { f /= b; x += f * (i % b); i = Math.floor(i / b); } return x; };
    r.setRenderTarget(this.sum); r.setClearColor(0, 0); r.clear(); const X = V3(), Y = V3(), Z = V3(), P = V3(), SD = this.u.SUN.value;
    for (let s = 0; s < samples; s++) {
      const tt = t + ((s + R(s)) / samples - 0.5) * shutter / fps; this.u.T.value = tt; at(tt);
      C.fov = this.fov; C.up.copy(this.up); C.position.copy(this.eye); C.lookAt(this.at); if (this.roll) C.rotateZ(this.roll); C.updateMatrixWorld(true); C.updateProjectionMatrix();
      const jx = hal(s + 1, 2) - 0.5, jy = hal(s + 1, 3) - 0.5, an = hal(s + 1, 5) * 6.283, ra = Math.sqrt((s + 0.5) / samples) * this.lens, dx = Math.cos(an) * ra, dy = Math.sin(an) * ra; C.matrixWorld.extractBasis(X, Y, Z); C.position.addScaledVector(X, dx).addScaledVector(Y, dy); C.updateMatrixWorld(true); const e = C.projectionMatrix.elements; e[8] += -e[0] * dx / this.focus + jx * 2 / W; e[9] += -e[5] * dy / this.focus + jy * 2 / H; C.projectionMatrixInverse.copy(C.projectionMatrix).invert();
      const S = this.sun, sa = hal(s + 1, 7) * 6.283, sr = Math.sqrt(hal(s + 1, 11)) * 0.018; P.copy(SD).add(X.set(Math.cos(sa) * sr, Math.sin(sa * 1.7) * sr, Math.sin(sa) * sr)); S.target.position.copy(this.shadowAt); S.position.copy(this.shadowAt).addScaledVector(P, this.shadowR * 3); const c = S.shadow.camera; c.left = c.bottom = -this.shadowR; c.right = c.top = this.shadowR; c.near = 0.1; c.far = this.shadowR * 6; c.updateProjectionMatrix(); S.target.updateMatrixWorld();
      r.setRenderTarget(this.raw); r.setClearColor(0, 0); r.clear(); r.render(this.scene, C);
      a.tC.value = this.raw.texture; a.tD.value = this.raw.depthTexture; a.iP.value.copy(C.projectionMatrixInverse); a.iV.value.copy(C.matrixWorld); a.eye.value.copy(C.position); a.J.value = R(s + 50 + Math.floor(t * fps) * 3.7); a.steps.value = steps;
      this.tmp ||= new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false }); this.pass(this.air, this.tmp); FX.tD.value = this.raw.depthTexture; FX.res.value.set(W, H); C.layers.set(1); r.setRenderTarget(this.tmp); r.autoClear = false; r.shadowMap.autoUpdate = false; r.render(this.scene, C); r.shadowMap.autoUpdate = true; r.autoClear = true; C.layers.set(0); this.add.uniforms.t.value = this.tmp.texture; this.add.uniforms.k.value = 1 / samples; this.pass(this.add, this.sum);
      // Wait for the graphics chip after every pass: a long queue makes Windows reset it
      r.readRenderTargetPixels(this.tmp, 0, 0, 1, 1, this.one ||= new Uint16Array(4));
    }
    const d = this.down.uniforms; let src = this.sum.texture, w = W, h = H; this.mips.forEach(([m], i) => { d.t.value = src; d.px.value.set(1 / w, 1 / h); d.first.value = i ? 0 : 1; this.pass(this.down, m); src = m.texture; w = m.width; h = m.height; });
    const U = this.upm.uniforms; let top = this.mips[6][0]; for (let i = 5; i >= 0; i--) { const [b, o] = this.mips[i]; U.t.value = top.texture; U.b.value = b.texture; U.px.value.set(1 / top.width, 1 / top.height); U.k.value = 1; this.pass(this.upm, o); top = o; }
    P.copy(SD).multiplyScalar(5000).add(C.position).project(C); const front = SD.dot(Z.set(0, 0, -1).transformDirection(C.matrixWorld)) > 0.1, sx = P.x * 0.5 + 0.5, sy = P.y * 0.5 + 0.5; const g = this.grade.uniforms, k = g.ray.value; if (front) { this.mask.uniforms.t.value = this.sum.texture; this.mask.uniforms.s.value.set(sx, sy); this.mask.uniforms.a.value = W / H; this.pass(this.mask, this.shaft[0]); const q = this.ray.uniforms; q.s.value.set(sx, sy); q.t.value = this.shaft[0].texture; q.len.value = 0.85; this.pass(this.ray, this.shaft[1]); q.t.value = this.shaft[1].texture; q.len.value = 0.12; this.pass(this.ray, this.shaft[0]); } else g.ray.value = 0;
    g.t.value = this.sum.texture; g.b.value = top.texture; g.g.value = this.shaft[0].texture; g.seed.value = (t * 24) % 97; this.pass(this.grade, null, true); g.ray.value = k;
  }
}
