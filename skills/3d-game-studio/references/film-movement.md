# Movement

This is what separates a film from a screen saver. Viewers forgive a simple model. They do not forgive wrong movement.

Contents: read the inspection · steady · speed and weight · walking · flying · acting with turns · borrowing · checking

## Read the inspection

`node studio.js film inspect` measures every clip:

| It says | Meaning | Do |
|---|---|---|
| head swing over 40, neck over 60 | the clip throws the head about; made for a game seen from afar | `"steady"` in `assets.json` |
| the clip walks N units | it moves away from its place | nothing: it is taken out. Move the figure yourself at the speed it prints |
| the last pose is N degrees from the first | not a loop | keep the shot inside one run, or mix into another clip |
| Beat every N s, highest at, lowest at | the rhythm of wings or feet | time sounds and blows with it |

The inspection picture shows each clip as it came, then steadied. Compare the two rows.

## Steady

Animals and people keep the head still while the body works. Many downloaded clips do the opposite.

```json
"steady": { "head": 0.25, "neck": 0.25, "spine": 0.5, "tail": 0.5 }
```
The number is the part of the movement that stays: 1 all, 0 none. Below 0.15 it looks like a statue. Other keys are patterns for bone names, for instance `"ear|jaw": 0.5`. Never steady wings or legs.

## Speed and weight

Big things are slow. The clip's own speed is rarely right for the size you chose. Multiply the time you pass to `pose()`:

| Size | One wing beat or stride |
|---|---|
| bird, imp | 0.2 - 0.5 s |
| person | 0.95 - 1.1 s a stride walking, 0.65 - 0.75 running |
| horse, wolf | 0.45 - 0.6 s a gallop stride |
| 10 m creature | 1.2 - 1.6 s |
| 25 m dragon | 1.8 - 2.3 s |
| giant | 3 s and more |

If a large thing looks like a toy, slow it down before you change anything else. Also give the body a small answer to its own effort: `p.y + drift(t) * 0.02 * size`.

## Walking

`speed = distance the clip walks ÷ its seconds` (printed by `inspect`), multiplied by the same factor as the time. If the clip stays in place, the speed is about 1.3-1.5 leg lengths a second for a walk and 3-4 for a run. Look at a strip with the camera low and still: a foot on the ground must stay on the same spot. Put figures on `ground.at(x, z)` or `island.at(x, z)`, never on y = 0.

Standing people: take one moment of a walk (`pose('walk', 0.33)`) and turn the legs a little. Add breath: `aim('Spine', { nod: 0.02 * Math.sin(t * 1.8) })`.

## Flying and driving

`along(path, u, lean)` does the hard part: even speed, nose along the path, leaning into turns. Use 4-6 points and avoid tight corners. For travel in a straight line use `place()` with small `drift()` on height, yaw and roll, each with its own number.

To freeze or slow time, change the time you pass in, not the frame rate: `freeze(t, start, duration)`.

## Acting with turns

`aim(bone, { nod, side, tilt })` in radians works in the figure's own directions, whatever the bone looks like inside: nod is down, side is to its left. `aimChain([...neck bones], {...})` shares it, so a neck bends and does not break.

- **Look before you move.** Eyes and head first, 0.2-0.4 s later the body.
- **Prepare, act, settle.** Before a roar the head goes back; after it, it sinks slowly.
- **Nothing starts or stops at once.** `ease(span(t, 1.6, 2.4))`, and two bones never at the same moment.
- Small: 0.1 to 0.5 rad reads clearly. Over 0.8 on one bone looks broken.
- Fire, weapons and riders follow a bone: ask `where(bone)` *after* posing.

## Borrowing movement

`boy.borrow('run', S.file('jogger'))` puts another figure's clip on this one if the bones have the same names. All Mixamo figures work. So a character with only a walk can run, fall or wave: get the movement from any Mixamo figure in the same T-pose family.

## Check

`strip <shot> <time>` at the start, at the most violent moment and at the end. Look at one point (the nose, a foot) from picture to picture. It should travel in a smooth curve. A jump means the loop ended, two clips fight, or something in the shot does not come from `t`.
