# Making it feel good

## Movement
- The engine already forgives jumps pressed a little early or late, turns figures smoothly and keeps feet in step. Tune `run`, `jump`, `distance` first, one at a time.
- Run speed 5 to 6 for people, 7 to 8 for light, quick heroes. Above that rooms and gaps must grow too.
- Jump height 1.5 with one jump, 1.9 with two. A gap to cross is at most two thirds of what the hero can reach.
- Cars: more `drift` for fun, more `grip` for control. Road at least three cars wide.

## A blow that lands
All within a tenth of a second: freeze (`hold(0.06)`), flash, push back, sparks, sound, a small shake. The engine does this for `Hero` and `Foe`. If a blow feels weak, look at `at` first: the hit must fall on the moment the weapon passes through, which `inspect` and `film strip` show.

## Fair enemies
- `warn` 0.5 to 0.7 s for ordinary ones, 0.8 to 1.2 s for heavy blows, and a clip where one sees it.
- Two attackers at a time (`game.attackers`), the others circle.
- A weak enemy falls after 2 to 3 blows, a strong one after 5 to 6. More is work, not danger.
- A boss: two blows with different warnings, one change at half life, a pause after its large blow in which it can be struck.
- After a wound the hero is safe for a moment: keep it.

## Difficulty
The robot plays straight and without fear. If it wins with full life, the game is too easy; if it cannot win, look whether the way is clear before you make it easier. A first game should be won by most people at the second or third try. Try `--seed 2` and `--seed 3` as well.

## Reward
Every action answers with something seen **and** heard. Small: `coin` and sparks. Middle: `good`, `ui.big`. Large: the world changes, light comes back, a gate opens. Do not use the large one for small things.

## Sound
All effects and seven kinds of music are made by the engine, with nothing to license. Change music with danger, not with place. Give steps, wind or an engine sound a place under everything (`loop`). Own sounds: `add file.ogg --as roar`, then `play('roar')`.
You cannot hear the game. Say so, and ask the user to listen for things that are too loud, too often, or missing.

## Words
Goal lines are orders of at most six words: "Light the second fire". Hints appear when they are needed, not all at the start. People who speak say one or two sentences.

## For everybody
Never only colour to tell friend from enemy: use shape or size too. No fast full-screen flashes. The settings page has sound, music, look speed and picture quality; names on touch buttons are words, not signs.
