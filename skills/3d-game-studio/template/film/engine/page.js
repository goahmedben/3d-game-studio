// The page the film is drawn in. film.js opens it in a hidden Chrome and asks for one frame at a time.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Camera } from './camera.js';
import { Stage } from './world.js';
import { Sound } from './sound.js';

export async function open(cast) {
  const q = new URLSearchParams(location.search), canvas = document.createElement('canvas');
  document.body.append(canvas);
  const C = new Camera(+q.get('w'), +q.get('h'), canvas);
  const draco = new DRACOLoader().setDecoderPath('/node_modules/three/examples/jsm/libs/draco/gltf/');
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setDRACOLoader(draco), models = {};
  await Promise.all(Object.entries(cast).map(async ([name, { file, ...info }]) => {
    try { models[name] = { src: await loader.loadAsync('/' + encodeURI(file)), info }; } catch (e) { throw new Error(`Could not load '${name}' from ${file}: ${e.message || e}`); }
  }));
  const S = new Stage(C, models);
  const send = async (body) => (await fetch('/frame', { method: 'POST', body })).text();
  const shoot = async (at, t, o) => {
    C.shoot(at, t, o);
    if (C.r.getContext().isContextLost()) return 'lost';
    const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.97));
    if (C.r.getContext().isContextLost()) return 'lost';
    return send(blob);
  };
  Object.assign(window, { THREE, S });
  return { C, S, shoot, send, THREE };
}

export async function film({ SHOTS, ORDER, WORDS, TITLE, AUDIO, score, cast }) {
  const { S, shoot, send } = await open(cast);
  const starts = (fps) => { const q = {}; let t = 0; for (const n of ORDER) { if (!SHOTS[n]) throw new Error(`ORDER names '${n}', but there is no such shot`); q[n] = t; t += Math.round(SHOTS[n].len * fps) / fps; } q.end = t; return q; };
  let now = null, at = null;
  window.film = {
    order: ORDER,
    plan: (fps) => ({ order: ORDER, starts: starts(fps), words: WORDS || [], title: TITLE || null, audio: AUDIO || [] }),
    len: (n) => { if (!SHOTS[n]) throw new Error(`No shot '${n}'. There are: ${Object.keys(SHOTS).join(', ')}`); return SHOTS[n].len; },
    async frame(name, t, o) { if (now !== name) { S.reset(); at = SHOTS[name].make(S, SHOTS[name].len); now = name; } return shoot(at, t, { ...o, ...(SHOTS[name].quality || {}) }); },
    async sound(fps) { const q = starts(fps), s = new Sound(q.end); score?.(s, (shot, d = 0) => { if (!(shot in q)) throw new Error(`The score asks for shot '${shot}', which is not in ORDER`); return q[shot] + d; }, q.end); return send((await s.render()).buffer); },
  };
  window.ready = true;
}
