# Light, sky, fire and weather

## Looks

`C.look(name, { ... })` first in every frame.

| Name | For |
|---|---|
| `dawn` | hope, beginnings; purple and gold |
| `noon` | clear adventure |
| `gold` | memory, love, the last good day |
| `night` | stars and moon; needs a warm light (fire, lamp) or an edge light to read |
| `cold` | loss, winter, magic |
| `storm` | grey danger |
| `ash` | war, the end; red |
| `studio` | plain grey: product shots, interiors with your own set |

Change any value: `sun: [x, y, z]` (direction; low y is long shadows and drama), `exp` brightness, `fog`, `env` light from the sky, `sat`, `stars`, `clouds: 1` for the sea of cloud below. Colours are linear and may go above 1.

Keep one light per part of the story and change it when the story turns.

Best sun: behind the subject and to one side, 5-20 degrees high. The camera direction is eye to at, so for a camera looking toward -z use `sun: [0.3, 0.13, -1]`. If the face goes black, move the sun to the side or raise `env`, before raising `exp`.

## Clouds

With `clouds: 1`, set `C.air.uniforms`: `sea` (height), `amp` (how hilly), `thick`, `dens`, `near` (keep free around the camera). Something burning below or inside: `flare` (colour) and `fpos` (x, y, z, radius).

## Focus and lens

`C.lens` is the opening in scene units: 0 is all sharp. Try 0.005-0.012 with people, 0.03-0.07 with a 25 m creature. Always set `C.focus` to a distance you measure: `C.eye.distanceTo(d.where('head'))`. In shots with stars, sparks or snow keep it small, or each speck becomes a ring of dots.

`C.shadowAt` and `C.shadowR` say where shadows are sharp: the subject and a radius just around it. Too large and shadows go soft and blocky.

## Fire

```js
const F = S.fire(9000);                       // in make(): the most particles at once
F.begin();
F.blaze(t, V(0, 0, 0), { r: 2, h: 6, rate: 300, size: 1.8, power: 1 });   // standing fire
F.breath(t, from, to, mouth, { rate: 900, speed: 60, size: 1.7 });        // jet; mouth(time) → [position, direction, speed]
F.spout(t, t0, V(0, 0, 0), { h: 26, r: 17 });                             // cloud or dust thrown up; colours F.cS, F.cL
F.end();
```
`mouth(time)` must give where the mouth was at *that* time, so pose the figure inside it and keep the results in a Map; then pose for `t` again after `F.end()`. The Paper Crane example has none; copy this:

```js
const memo = new Map(), mouth = (tb) => { const k = Math.round(tb * 240); let m = memo.get(k);
  if (!m) { pose(k / 240); const p = d.where('jaw'), h = d.where('head'); memo.set(k, (m = [p, p.clone().sub(h).normalize(), V(0, 0, 0)])); } return m; };
```
If flames are white, lower `F.power.value` (0.6; night 0.45). Fire needs a light too: `S.lamp(0xff7a2a, 0)` near it with a flickering intensity (`3000 * (1 + 0.15 * drift(t * 8, 2))` for something 25 m away; it falls with the square of the distance). Light that touches the world is what makes fire real.

## Weather and scale

`S.motes(n, { col, size, box, fall, wind, glow })`: dust in the sun, snow, ash, embers (`glow: 1`). A few hundred near the camera give more depth than any other trick.
`S.grass(place, x, z, radius, count, { h })` near the camera, with `gust.value` raised when something large lands.
A giant needs small things: trees, birds, people. Without them it is just a figure.

## Grade

`C.grade.uniforms` after `look()`: `fade` (to black), `white` (flash), `vig`, `grain`, `sat`, `bl` (glow), `ray` (sun rays), `con`.
