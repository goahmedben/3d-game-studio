# Directing

Contents: shapes by length · the shot list · camera · cutting · captions · trailers for stores

## Shapes that work

| Length | Shape | Shots |
|---|---|---|
| 15 s | one question, one answer: something is coming → we see it → name | 4-5 |
| 30 s | a calm world → what breaks it → one act of courage → name | 7-9 |
| 60 s | world → someone we care for → loss → cost → the one who acts → name | 13-16 |
| 90 s | the same, with a quiet scene before the turn and a last picture after the climax | 18-22 |

A story film needs one feeling per part, and the parts must differ: light and wide, then small and warm, then dark, then fast. If you can swap two shots and nobody would notice, one of them is not needed.

Begin with movement or a mystery, never with a logo or a paragraph of text. End on a picture that is worth a poster.

## The shot list

Write this and show it before you build:

```
 #  shot    s    what we see → what changes                         words                      light
 1  rise    4.6  empty cloud → a dragon breaks through, passes us   -                          dawn
 2  call    5.0  a boy alone → it hovers in front of him            "The queen had one son."   gold
```

"What changes" is the test. "The dragon flies" is not a shot. "The dragon sees us" is.

## Camera

Sizes in `C.fov` and distance, for a subject of height h:
- **Wide** (place): subject under a third of the picture. fov 45-58.
- **Full** (action): subject fills two thirds. fov 38-48, distance about 1.5-2.5 h.
- **Close** (feeling): head and shoulders. fov 24-34, distance about 1-2 h, `C.lens` on, focus on the eyes.

What each move says:
- **Slow push in**: this matters. The safest move there is. 5-15% closer over the shot is enough.
- **Rise or pull back**: how small they are.
- **Low and looking up**: power. Put a giant at the top of the picture and something small at the bottom.
- **Travelling with it**: camera and subject at the same speed, background rushing by. The best way to show speed.
- **It passes us**: subject comes from far, goes over or beside the camera. Best opener for anything that flies or drives. Let the camera turn late, as an operator would.
- **Orbit**: only around something that is doing something.

Always ease: `mix(a, b, ease(t / len))`. A linear camera feels like a machine. Add `shake()` everywhere, very little: an absolutely still camera looks fake. Lean into turns with a small `C.roll`.

Place the subject off centre and give it room in the direction it looks or moves. Keep something near the camera (grass, a rock edge, drifting motes) and something far away: depth is what makes a picture feel expensive. Put the sun behind or beside the subject; light from the camera's side flattens everything.

## Cutting

- 2.5 to 6 seconds a shot. Action 1.5 to 3. A quiet picture may stand 6 to 8 if something keeps moving.
- Cut on movement, a blow or a sound. End a shot a moment before it is finished.
- Keep the direction of travel over a cut: left to right stays left to right, unless the story turns.
- After three quick shots, one long one. The rest is where people feel it.
- Fades cost time. Use them for the end, or for a real gap in time.

## Captions

- At most one line per shot, at most about eight words, and not in every shot.
- They tell what the picture cannot: time, loss, a name, a promise. Not "The dragon breathes fire."
- On screen at least 0.35 s a word plus one second. Start them half a second after the cut.
- Read them alone, in order: they should tell the story in the voice of the game.

## Trailers for stores

- The first 3 seconds decide. Start with the most readable, most surprising picture.
- Stores and app shops usually want to see the game itself: say so to the user, and mix this film with captured play when the rules ask for it. Check the shop's current rules.
- Many people watch without sound: the film must work silent.
- Vertical (`"width": 1080, "height": 1920, "picture": [1080, 1920]`) needs its own framing. Subjects are taller than wide, so stand closer and look along the movement. Do not crop the wide film.
