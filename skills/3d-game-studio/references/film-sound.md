# Sound

All of it is made by code, so there is nothing to license. You cannot hear it: be careful with volumes, use the numbers below, and ask the user to listen.

## Music without knowing music

`s.music(from, to, mood, { vol, root })`, in film seconds. Moods: `wonder` `tender` `sorrow` `menace` `chase` `battle` `triumph`.

- One mood per part of the story, not per shot. Change on a cut.
- Leave holes. Half a second of only wind before the turn is stronger than any drum.
- Keep `root` the same through the film (0 = D). Raise it by 2 for the last part to lift the end.

Single notes: `strings([notes], t, length, vol)`, `choir`, `harp(note, t, vol)`, `flute`, `bell`, `drum`. MIDI numbers: D minor is 50 53 57 62 65 69.

## Effects

| Call | Volume |
|---|---|
| `wind(t, length, vol)` | 0.03-0.06, under everything |
| `whoosh(t, length, vol, pan)` something passes | 0.25-0.45 |
| `wing(t, vol)` one beat | 0.2 far - 0.5 near |
| `step(t)`, `steps(from, to, every)` | 0.15-0.25 |
| `growl(t, length, vol, pitch)` 40 giant, 75 dragon, 140 wolf | 0.1 far - 0.6 |
| `fire(t, length, vol)` | 0.12 camp - 0.7 breath |
| `boom(t, vol)` a blow, a landing, the title | 0.5-0.9 |
| `clash`, `shatter` metal, ice or glass | 0.25-0.35 |

Anything new: `air(t, length, vol, [[0, 200], [0.5, 1500], [1, 150]], { type, q, up })` is noise through a moving filter.

A large thing far away is heard later and lower. Put a blow exactly on the frame it is seen, and a whoosh so that its loudest point (about 45% in) is when it passes.

Wing or foot sounds from the inspection: with a clip that is lowest at `L`, repeats every `N`, and played as `pose(clip, a + t * r)`, the beats fall at `t = (k * N + L - a) / r`. The sound belongs on the way down, a little before `L`.

## The user's own files

```js
export const AUDIO = [{ file: 'sounds/voice.mp3', shot: 'call', at: 0.8, volume: 1.2 }];
```
Paths from the film folder. For a composed track, put it at the first shot and leave out `s.music`. Ask where the file comes from: most music may not be used in a trailer without a licence. With a voice, keep the music `vol` at 0.5 under it.

The finished film is levelled to -16 LUFS (`loudness` in `config.json`; -14 is common for social video).
