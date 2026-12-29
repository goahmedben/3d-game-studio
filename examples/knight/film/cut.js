export const WORDS = [['dusk', 1, 3, 'Three fires keep the dead asleep.'], ['rise', 0.6, 2.8, 'Tonight they are out.']];
export const TITLE = ['fire', 2.1, 2.9, 'The Last Lantern'];
export const AUDIO = [];
export function score(s, at, end) {
  s.wind(0, end, 0.05); s.music(at('dusk', 0.2), at('rise') - 0.3, 'sorrow'); s.music(at('rise'), at('run'), 'menace'); for (const d of [0.3, 0.8, 0.55]) s.step(at('rise', d), 0.4); s.growl(at('rise', 1.2), 1.6, 0.3, 90);
  s.music(at('run'), at('king'), 'chase'); s.steps(at('run', 0.1), at('run', 3.1), 0.33, 0.22); s.music(at('king'), at('king', 2.3), 'battle'); s.growl(at('king', 0.6), 1.4, 0.5, 60); s.whoosh(at('king', 2), 0.5, 0.4); s.clash(at('king', 2.35), 0.4); s.boom(at('king', 2.35), 0.9);
  s.boom(at('fire', 0.7), 0.5); s.fire(at('fire', 0.7), 4.2, 0.3); s.music(at('fire', 1.2), end - 0.4, 'triumph'); s.boom(at('fire', 2.1), 0.7);
}
