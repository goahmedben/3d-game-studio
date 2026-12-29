# What the engine offers

Contents: Game · World · Sky · Players · Enemies · Figures · Track · Things · Screen · Effects · Sound · Solids · Tools · The robot

```js
import { Game, Hero, Car, Flyer, Foe, Rival, Track, Simple, LOOKS, THREE, V, clamp, mix, damp, span, ease, flat, turnTo, seeded, bumps } from '../engine/index.js';
```

## Game
```js
const game = new Game({
  name: 'My Game', tagline: 'One line.', id: 'my-game',            // id: where the best score is kept
  assets: ['hero', 'wolf'],                                        // names from assets.json that are loaded
  controls: [['W A S D', 'walk']], touch: [['attack', 'Hit'], ['jump', 'Jump']],   // up to 4 buttons
  theme: { main: '#ffae3d', 'main-ink': '#1b1320', title: 'Georgia,serif' },
  menuMusic: 'wonder', music: 'chase', film: 'intro',              // film: a video in assets.json, played before the first run
  best: (s) => s + ' s',                                           // how the best score is written in the menu
  build(G) {}, begin(G) {}, update(G, dt) {}, menu(G, t) {},
});
game.start();
```
`build` makes the world and the player. `begin` runs when play starts. `update` runs every step. `menu` moves the camera behind the menu.

| On `game` | |
|---|---|
| `run` | an empty object for each run: keep your state here |
| `player` `time` `camera` `scene` `things` | |
| `chance()` | 0 to 1, the same for the same seed |
| `target` | next place to go, a vector: the robot walks there |
| `note('text')` | a line in the robot's report |
| `after(seconds, f)` | later, in game time |
| `finish(won, { title, text, lines: [['Time', '1:20']], score, least })` | the end page. `least: true` when lower is better |
| `cut(seconds, (t, camera, k) => {}, then)` | takes the camera for a moment |
| `kick(0.4)` `hold(0.06)` `slow = 0.35` | shake, freeze for a blow, slow motion |
| `attackers` | how many enemies strike at once (2) |
| `onKill = (foe) => {}` | |

## World: `game.world`
```js
W.water(-2, { colour: [0.03, 0.14, 0.17] });                      // before terrain, so no grass grows under it
W.terrain({ size: 300, cells: 240, height: (x, z) => bumps(x * 0.02, z * 0.02, 1) * 12,
  path: (x, z) => 0..1, grass: 1, grassHeight: 0.42, edge: 140,   // edge: how far one can walk
  low, high, dirt, rock: [r, g, b], colour: (x, z, h, steep) => [r, g, b] || null,
  texture: { flat: 'turf', steep: 'cliff', path: 'gravel' }, tile: 5 });
W.put('pine', W.spots(300, { r: 130, gap: 4, seed: 3, scale: [0.9, 1.8], where: (x, z) => true }));
W.put('crate', [[4, 2, 1, 0.3]], { height: 1.2, solid: 'box' });  // [x, z, scale, yaw, y]
W.block(x, y, z, width, height, depth, { yaw, colour, pattern: 'brick', top, moves: (dt) => ({ x, y, z }) });
W.at(x, z, up)                                                    // a point on the ground
W.root.add(mesh)                                                  // your own things: gone with the run
```
Shapes: `pine` `oak` `birch` `dead` `bush` `rock` `cloud`; the option `colour` takes `[[dark], [light]]` for plants. `solid`: radius of a post, `'box'`, or `false`. Patterns: `brick` `stone` `plank` `tile`. Plants, blocks taller than 1.9 and enemies between camera and hero turn into a loose grid by themselves.
For indoors skip `terrain` and set `game.solids.ground = () => 0`. For islands in the sky use `() => -60`.

## Sky: `game.sky`
`set('sunset', { fog: 0.004, sun: [x, y, z] })` · looks: `morning` `noon` `sunset` `night` `grey` `snow` `space` `hell` · `blend('night', 'sunset', 0.4)` · `set({ picture: 'my-sky' })` for an HDR sky: sun, shadows and fog follow the picture · `reach` 34: metres of shadow around the player, 46 for cars, 90 for planes.

## Players (one per game)
```js
new Hero(G, { model: 'knight', height: 1.8, at: W.at(0, 0), yaw: Math.PI, view: 'third',   // third, first, side, top
  hp: 6, run: 5.4, jump: 1.5, jumps: 1, distance: 4.6, block: true, dash: true, show: ['1H_Sword'],
  attacks: [{ clip: 'Slice', at: 0.4, damage: 1, range: 1.9, arc: 2, push: 5, speed: 1.4 }],      // a combo; `at`: share of the clip when it lands
  blade: ['handslot.r', 0.2, 1.1] });                                                             // light along the blade
new Hero(G, { view: 'first', weapon: mesh, shot: { damage: 1, every: 0.17, range: 60, speed: 0 } });  // speed above 0: a flying ball
new Car(G, { model: 'red', length: 3.6, top: 34, power: 17, grip: 7.5, drift: 1.8 });
new Flyer(G, { model: 'plane', length: 6, speed: 30, fast: 55, turn: 1.35, shot: {...}, ceiling: 260 });
```
`pos` `vel` `yaw` `hp` `maxHp` `dead` `taken` · `hurt(n)` `heal(n)` · `spawn` where a fallen hero comes back · `floor` height under which it has fallen · `onDie` · car: `speed` `boost(seconds)` `charge` `hold` `place` `onLap(n, time)`.

## Enemies
```js
new Foe(G, { model: 'skeleton', height: 1.6, at, hp: 3, speed: 3.4, sight: 14, spawn: 'ClipName',
  attack: { clip, damage: 1, range: 1.5, warn: 0.6, rest: 1.1, push: 6 }, shot: { speed: 11, range: 12, damage: 1 }, boss: false, name: '' });
```
It waits, notices, walks round corners, circles, warns, strikes. `foe.blows = [{...}, {...}]` for several attacks (`ring: true` hits all around). `onHurt` `onDie`. `wait: Infinity` sleeps until `wake()`.
Your own enemy: anything given to `game.add()` with `pos`, `hp`, `r`, `h`, `side: 'them'`, `update(dt)` and `hurt(n, dir, push)`. See `enemy()` in the flyer.

## Figures
`G.actor('name', { height or length, show, hide, tint, clips })` → `.g` to place, `.play('run' or 'ClipName', { once, fade, speed })`, `.go(metresPerSecond)` walks or runs in step with the ground, `.hold(mesh, 'handslot.r')` puts a thing made in metres in a hand, `.flash()`, `.update(dt)`.
`new Simple(group)` makes an actor from your own three.js shapes: `new Hero(G, { actor: new Simple(group) })`.

## Track
```js
const T = new Track(G, [[0, 90], [48, 96], ...], { width: 12, hills, laps: 3 });      // a closed loop, before terrain
W.terrain({ height: T.height, path: T.mask, ... }); T.build(); T.enter(car, place);  T.update() every frame
new Rival(G, { model, length, skill: 0.95, lane: 1.5 })
```
`at(u, side, up)` a point on the road, u 0 to 1 · `yaw(u)` · `closest(x, z)[0]` metres from the road.

## Things
`G.pickup(meshOrName, position, (p) => {}, { r, glow: [r, g, b], spin })` · `G.zone(position, radius, () => {}, { again })` · `G.add({ update(dt) {}, dispose() {} })`, set `gone = true` to remove it · `G.each('foe')` · `G.strike(who, { range, arc, damage })`.

## Screen: `game.ui`
`bar(id, 0..1, { label, where, colour })` · `number(id, value, { label, where })`, where: `tl tr tc bl br bc` · `goal('text')` · `hint('<kbd>E</kbd> open', seconds)`, not shown on phones · `say('Mira', 'text')` · `big('Lap 2', 'small line', seconds)` · `mark(id, position, { far })` arrow to a place, `null` removes it · `pop(position, '+5')` · `drop(id)`. Text that came from a person or a file must go through `esc()` before `hint`.

## Effects: `game.fx`
`burst(p, n, { colour, speed, size, life })` · `puff(p, n)` dust · `flame(p, dt, { r, size, rate })` every frame · `ring(p, { r })` · `one(p, velocity, {...})`. Colours above 1 glow.

## Sound: `game.sounds`
`play('hit', { vol, rate, at: position })` with `step land jump swing dash hit clang hurt boom fire growl shatter coin pick good bad tick go click`, or a sound from `assets.json` · `loop(id, name, { vol, rate })` every frame · `music('battle')`: `wonder tender sorrow menace chase battle triumph`, or a sound from `assets.json`.

## Input: `game.input`
`hit('use')` once per press · `down('run')` · `move.x` `move.y`. Actions: `up down left right jump run use alt dash reset attack`. Keyboard, mouse, gamepad and touch all give the same actions.

## Solids: `game.solids`
Boxes and posts, no physics engine. `box(x, y, z, w, h, d, yaw)` `post(x, y, z, r, h)` `remove(s)` `ground(x, z)` `sight(a, b)` 1 when free `way(from, to, r, memo, time)` round corners. For your own body: `{ pos, vel, r, h, step }`, then `move(body, dt)` sets `stands`, `hit`.

## The robot
`play` presses the player's own buttons. It goes to `game.target`, fights what is near, jumps over gaps, follows a track. For a game with other rules tell it what to press, in the options of `Game`: `robot: (G) => ({ x, y, press: ['use'], hold: ['run'] })` (x, y: the stick). Return nothing to leave it to the usual pilot.
