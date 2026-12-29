# What a shot can use

```js
import { V, mix, span, ease, drift, path, shake, clamp, blow, freeze, fastStart, slowStart, seeded, bumps } from './engine/tools.js';
export const ORDER = ['first', 'second'];
export const SHOTS = { first: { len: 4, quality: { samples: 24 }, make(S) { /* build once */ return (t) => { /* set everything from t */ }; } } };
```
`quality` is optional: more `samples` for a shot with very fast movement (default 16).

## Tools
`V(x,y,z)` vector · `mix(a,b,k)` between · `span(t,a,b)` 0..1 from a to b · `ease(k)` soft start and end · `fastStart` `slowStart` · `drift(t,s)` living wander -1..1 · `blow(t,t0,speed)` 1 at the blow, dying away · `freeze(t,t0,d)` time that stops · `path([x,y,z],…)` · `shake(C,t,k)` · `seeded(n)()` repeatable chance · `bumps(x,z,seed)` natural noise 0..1

## Camera: `const C = S.C`
`look(name, {…})` · `eye` `at` `up` (vectors) · `fov` degrees · `roll` radians · `lens` `focus` · `shadowAt` `shadowR` · `air.uniforms` clouds and fog · `grade.uniforms` fade, white, vig, sat…
Everything goes back to its normal value between shots, and `look()` resets light, clouds and grade on every frame.

## Stage: `S`
| Call | Gives |
|---|---|
| `model(name, {…})` | an actor from `assets.json` or `cast.json`; options override it, `show: [...]` names the loose parts it keeps |
| `file(name)` | the loaded file, for `borrow()` |
| `many(name or shape, rows)` | copies of a still model: rows `[x, y, z, height, yaw, tiltX, tiltZ, width]` |
| `ground({ r, hill, flat, seed, trees, crag, moss, stone, cover, open })` | open country, level around the origin for `flat` units. `.at(x,z)` `.top(x,z)` |
| `island(x, y, z, r, { seed, hill, deep, trees, crag, moss })` | floating island. `.at(x,z)` world point, `.rim(angle)` radius |
| `boulder()` `tree()` | shapes for `many()` |
| `rock({ scale, moss, stone, cover })` | rock material for your own mesh |
| `grass(place, x, z, radius, count, { h, col, tip, keep })` | `.gust.value` wind |
| `motes(n, {…})` | `.amt.value` |
| `fire(max)` | `begin` `blaze` `breath` `spout` `put` `end`, `.power.value` |
| `lamp(colour, power)` | a point light; set `.position` and `.intensity` |
| `shock(V)` | growing shell of light: `.set(radius)` `.k.value` `.m.position` |
| `add(object)` | any three.js object. `S.scene` is the scene |

Snow or desert: `moss: 1, cover: [[0.55,0.6,0.7],[0.8,0.85,0.95]]` or `[[0.4,0.27,0.14],[0.62,0.45,0.26]]`. `stone` takes two colours the same way. `keep(x, z)` and `open(x, z)` return false / true to leave a place free.
Trees and boulders are for the middle distance. Near the camera use a real model.

## Actor: `const d = S.model('dragon')`
Order in a frame: `pose` → `place`/`along`/`ride` → `aim`/`turn` → read `where()`.

| Call | Does |
|---|---|
| `pose(clip, time, clip2, time2, w)` | the figure at that moment, optionally mixed |
| `place(V, yaw, pitch, roll)` | facing +z at yaw 0; `Math.PI` faces -z |
| `along(path, u, lean)` | follow a path, 0..1, even speed. Returns the position |
| `ride(mount, bone, { up, forward, t })` | sit on another actor |
| `aim(bone, { nod, side, tilt })` | turn in the figure's own directions |
| `aimChain([bones], {…})` | shared over a neck or spine |
| `turn(bone, x, y, z)` | turn in the bone's own axes: jaws, fingers |
| `where(bone)` | world position |
| `hold(mesh, bone)` | puts a thing made in metres in a hand, once, in `make` |
| `borrow(name, file, clipNumber)` | another figure's movement |
| `petrify(k, { glow, colour, axis, back })` | turns to stone, ice, ash |
| `clips` `length` `bones` `size` | what it has |

## Settings: `config.json`
`width` `height` of the video · `picture` `[w, h]` the drawn part; bars fill the rest (`[1920, 1080]` for none) · `fps` · `samples` 16 (8 quick, 24 for much blur) · `ground` cloud detail 18 · `loudness` · `crf` 20 (higher is a smaller file) · `words`: `{ "font": "fonts/Mine.woff2", "titleFont": "…", "size", "titleSize", "colour", "titleColour", "glow" }`. Take the game's own fonts.
