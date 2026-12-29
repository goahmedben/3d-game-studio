# Making it look good

The engine gives light, shadow, sky, fog, glow and contrast. What remains is choice.

## Order of work
1. **Sky first.** It sets every colour. Choose the look, then turn the sun so that it comes from the side or a little from behind the goal: shapes get an edge and long shadows.
2. **Ground.** Two greens (or sands, or greys) near each other, one path colour that is clearly lighter or warmer.
3. **Large shapes.** Hills, forest, wall, tower. Squint at the picture: are there three clear layers, near, middle, far?
4. **The hero's colour** appears nowhere else in quantity. A red cape in a green valley needs no arrow.
5. Small things last: bushes, stones, flags, sparks.

## Colours
Colours in code are linear 0 to 1: `[0.2, 0.3, 0.1]` is a middle green. Pure white or black ground loses its shape: stay between 0.03 and 0.8.

| Mood | Sky | Ground | Accent |
|---|---|---|---|
| Friendly | `noon` | fresh green | red, yellow |
| Adventure | `sunset` | dark green, brown | orange fire |
| Danger | `night`, `grey` | blue-grey | one warm light |
| Cold | `snow` | near white, blue shade | red cloth |
| Other worlds | `space`, `hell` | dark | violet or cyan glow |

## Fog
Fog hides the end of the world and makes depth. On foot 0.003 to 0.008, racing 0.0025, flying 0.001, indoors 0.04. If hills look cut out with scissors, there is too little.

## Light in the dark
Night needs lamps, or it is only black. One `PointLight` at each place that matters, warm against blue; four or five at a time at most, they cost speed. Fire is a light plus `fx.flame`.

## Filling a place
- `spots` with `where`: forests come in groups. Use `bumps(x * 0.04, z * 0.04, 7) > 0.45` rather than an even spread.
- Keep 4 m beside a path free, then bushes, then trees. Mix sizes: `scale: [0.8, 1.9]`.
- A landmark at every goal: columns, a gate, a tower of blocks, a light.
- Ruins from `block`: heights that differ, a gap, one stone lying on the ground.

## Drawn or photo-real
HDR sky from `find --kind sky` with the engine's painted trees looks wrong. Either stay painted, or bring textures and models for everything (see `assets.md`). For an HDR sky choose an open place, not the inside of a forest: its trees stand still like wallpaper.

## Menu and moments
The menu is the first picture anybody sees: let the camera circle the finest place slowly, with the subject on the right, because the words stand on the left. Use `cut` for arrivals, first boss, victory: 2 to 3 seconds, never longer, always moving.

## Speed
`play` prints milliseconds and triangles. Under 16 ms is 60 pictures a second. The engine lowers the resolution by itself on slow machines, but this costs beauty. What helps most, in this order: fewer point lights, smaller `sky.reach`, fewer trees near the path, `slim` for models drawn often, less grass, `shadow: false` for small things. Measure with nothing else running: other programs change the number by a third.
