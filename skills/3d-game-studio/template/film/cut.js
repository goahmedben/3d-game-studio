// Words, title, sound. Times are seconds from the start of the named shot.
/** [shot, start, how long, words]. A line may run on over the next shot. */
export const WORDS = [
  ['above', 1.2, 3.2, 'Someone folded her out of a letter.'],
  ['beside', 0.8, 2.8, 'She still knows the way.'],
];
/** [shot, start, how long, name] or null */
export const TITLE = ['home', 2.8, 3.2, 'Paper Crane'];
/** Your own files: { file: 'sounds/voice.mp3', shot: 'above', at: 1.2, volume: 1 } */
export const AUDIO = [];

/** `at(shot, seconds)` gives the time in the film. `end` is its length. */
export function score(s, at, end) {
  s.music(at('above', 0.2), at('home'), 'wonder');
  s.music(at('home'), end - 0.8, 'triumph', { vol: 0.8 });
  s.wind(0, end, 0.04);
  for (let t = at('above', 0.7); t < at('home', 3); t += 1.52) s.wing(t, 0.18);
  s.whoosh(at('above', 4.1), 1, 0.25, 0.4);
  s.bell(74, at('home', 2.8), 0.08);
}
