# Designing a small game that people finish

## One sentence
"You are WHO, you do WHAT, against WHAT, until WHEN." If it needs an "and also", cut that. A game with one good verb beats a game with five weak ones.

- A knight lights three fires while the dead try to stop him.
- Three laps, three rivals, one drift button.

## The ten-second loop
Write what the player does again and again: *see, choose, act, get something*. Racing: see the bend, choose the line, drift, get the boost. If a step is missing, the game feels empty, and no scenery repairs it.

| Kind | The verb | What makes it good | What makes it dull |
|---|---|---|---|
| Adventure, melee | strike and dodge | enemies announce blows; two attack at most | life bars that are only long |
| First person | aim and move | cover, rooms with a shape, mixed enemies | flat arenas |
| Racing | drift | wide road, bends in different sizes, rivals near you | narrow roads, perfect rivals |
| Flying | swoop | things close to the ground and to each other | empty sky: speed cannot be seen |
| Platformer | jump | generous jumps, each step teaches one thing | pixel-exact jumps in 3D |
| Collecting | explore | a view from every hill to the next goal | things spread at random |

## Length and growth
A first game is 3 to 8 minutes. Plan it as beats:

1. **0:00-0:20** Do the verb with no danger. No text wall: one hint, one goal.
2. **0:20-1:30** The first real test, easy to win, then a reward one can see.
3. **Middle** The same verb, with one new thing each time: more of them, a new enemy, a new place. Never two new things at once.
4. **Rest** Before the last part: quiet, a view, a checkpoint.
5. **End** The largest test, then an end page with numbers worth beating (time, falls, coins).

After a loss the player should be back in play in five seconds, not far from where they fell.

## Three things that grow harder
Choose from: number, speed, less warning, two kinds together, less room, a clock. Leave life totals for last.

## The place
- Build a **path, not a field**. Every spot shows the next landmark: tower, smoke, light, colour.
- Small and full beats large and empty. On foot 150 to 300 m across is plenty; for cars 400; for flight 1000.
- Three places with a different mood are enough. Change the light with the story: `sky.blend`.

## The plan to show
```
THE LAST LANTERN: a knight brings the light back to a valley, one fire at a time.
Verb       strike, block, dodge
Loop       see the shrine, wake the dead, beat them, light the fire
Win, lose  the king falls / six wounds, back to the last fire
Harder     more of them, a stronger kind, a boss with two blows
Look       painted low-poly, night that turns to sunrise, blue and orange
Models     knight (swords, shield, run), skeleton, skeleton warrior
In code    trees, ruins, fire, blades, hearts
Length     about 5 minutes
```

## When the wish is too large
"Like Zelda", "like GTA": ask which moment they love (gliding, a chase, a boss) and build that moment as a complete game. Tell them this is the plan, and why. Offer the next part afterwards.

## Names, characters and brands
Do not build with characters, names, logos or music of existing games and films, even when a model site offers them "free". Make an original one with the same feeling.
