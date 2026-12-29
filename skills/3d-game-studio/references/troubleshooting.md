# When something goes wrong

| You see | Cause and cure |
|---|---|
| "is not in assets.json" | the name in `assets: [...]` and the one in `assets.json` differ |
| A model is not in the picture | is it under the ground or behind the camera? `node studio.js inspect <name>`. If it is fine there, the place is wrong: use `world.at(x, z)` |
| Runs backwards or sideways | `"yaw"` 180, 90 or -90 in `assets.json` |
| Giant or tiny | give `height` (people) or `length` (vehicles) in metres |
| Feet slide | use `actor.go(speed)`, not `play('run')`; check that walk and run are not the same clip |
| Wrong clip | `"clips"` in `assets.json` |
| Floating or sunk trees | `spots` before `terrain`: the land must exist first |
| Second run is broken | something about the run lives outside `build`. Move it to `game.run` |
| Robot "gave up" | look at the last pictures. No `game.target`? Goal not reachable? No `note()` for a long time? For long quiet parts `--patience 120` |
| Robot stuck at a place | walk there in `dev`: a wall without a gap, or a solid that is wider than its picture |
| Robot wins, people do not | it reacts at once. Longer `warn`, fewer attackers |
| Falls through the floor | very fast bodies and very thin floors: at least 0.4 m thick |
| No sound | browsers wait for a click: it starts with the menu button. The robot is always silent |
| Mouse does not turn the view | click in the picture first; Escape frees the mouse |
| Slow | `look.md`, Speed. Is Chrome using the graphics chip? `chrome://gpu` |
| Slow only in the first second | shaders are being made: show the menu over the finished world, as the engine does |
| Too dark, too bright | `sky.set(name, { exp: 1.2 })`; add a lamp rather than exposure at night |
| Shadows end near the player | `sky.reach` larger, for less sharp shadows |
| Things flicker on the ground | two surfaces at the same height: lift one by 2 cm |
| Black page in `dist/` | opened by double click: it needs a web server. Else look in the browser's console |
| "Port is taken" | `node studio.js dev --port 5180` |
| Chrome or ffmpeg not found | set `CHROME` or `FFMPEG` to the full path |
| npm fails on `sharp` | only one version may be installed: delete `node_modules` and install again |
| A library answers 429 or 403 | too many questions: wait a minute; downloaded lists are kept for a day |

Film: dots or steps in fast movement → `quality: { samples: 24 }`. Flicker → something does not come from `t`. "Graphics driver reset" → it goes on by itself. Very slow → `"samples": 8` in `film/config.json` for a first version.
