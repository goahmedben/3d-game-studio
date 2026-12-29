// The shots. Each has a length and a make(S): build the place once, then return a function that sets
// EVERYTHING from the time t alone (seconds in the shot). No Math.random, no counters: frames are drawn out of order.
import { V, mix, span, ease, drift, path, shake, clamp } from './engine/tools.js';

export const ORDER = ['above', 'beside', 'home'];
const BEAT = 1.05; // how fast the wing clip plays

export const SHOTS = {
  // One small thing in a very large sky
  above: { len: 5, make(S) {
    const C = S.C, bird = S.model('crane'), way = path([-9, 24, -70], [-2, 27, -40], [2, 26, -10], [9, 31, 26]);
    S.island(-150, 0, -330, 90, { seed: 4, trees: 260, crag: 7 });
    S.island(170, 14, -430, 100, { seed: 9, trees: 260, crag: 8 });
    return (t) => {
      C.look('dawn', { sun: [0.25, 0.13, -1], clouds: 1 });
      bird.pose('fly', t * BEAT);
      const p = bird.along(way, 0.08 + t * 0.15, 0.8);
      C.eye.set(mix(3, 5, t / 5), 25.4, 9);
      C.at.copy(p).add(V(0, 0.4, 0));
      C.fov = mix(34, 26, ease(t / 5));
      C.focus = C.eye.distanceTo(p);
      C.lens = 0.03;
      C.shadowAt.copy(p);
      C.shadowR = 6;
      shake(C, t, 0.03);
    };
  } },
  // Close enough to see the folds
  beside: { len: 4, make(S) {
    const C = S.C, bird = S.model('crane');
    return (t) => {
      C.look('gold', { sun: [-0.7, 0.2, -0.6], clouds: 1 });
      const z = t * 9, p = V(0, 40 + drift(t, 0) * 0.12, z);
      bird.pose('fly', 0.4 + t * BEAT);
      bird.place(p, drift(t * 0.4, 2) * 0.05, 0.04, drift(t * 0.6, 5) * 0.1);
      bird.aimChain(['neck_01', 'neck_02', 'head'], { side: 0.5 * ease(span(t, 1.6, 2.6)) });
      C.eye.set(mix(3.6, 2.9, ease(t / 4)), 40.7, z + mix(3.4, 2.3, ease(t / 4)));
      C.at.copy(p).add(V(0, 0.25, 0.35));
      C.fov = 34;
      C.focus = C.eye.distanceTo(bird.where('head'));
      C.lens = 0.02;
      C.shadowAt.copy(p);
      C.shadowR = 3;
      shake(C, t, 0.008);
    };
  } },
  // Home, and the name
  home: { len: 6.5, make(S) {
    const C = S.C, bird = S.model('crane'), isle = S.island(0, 0, -26, 34, { seed: 21, hill: 0.1, crag: 6, trees: 60 }), way = path([7, 21, 26], [4, 17, 8], [-3, 14, -12], [-16, 19, -46]);
    S.island(-190, -10, -330, 90, { seed: 6, trees: 220, crag: 7 });
    S.motes(500, { col: [3, 2, 0.9], size: 0.014, box: 16, fall: 0.15, glow: 1 });
    void isle;
    return (t) => {
      C.look('gold', { sun: [-0.3, 0.14, -1], clouds: 1 });
      C.air.uniforms.sea.value = -12;
      bird.pose('fly', 0.2 + t * BEAT);
      const p = bird.along(way, clamp(0.05 + t * 0.13, 0, 1), 1);
      C.eye.set(mix(3, 1, ease(t / 6.5)), mix(15, 17, ease(t / 6.5)), 34);
      C.at.set(0, 12, -20).lerp(p, 0.25);
      C.fov = 38;
      C.focus = 45;
      C.shadowAt.set(0, 4, -20);
      C.shadowR = 45;
      shake(C, t, 0.05);
      C.grade.uniforms.fade.value = 0.4 * ease(span(t, 2.6, 3.6)) + 0.6 * ease(span(t, 5.8, 6.4));
    };
  } },
};
