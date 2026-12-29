---
name: 3d-game-studio
description: Makes complete, playable 3D browser games from one sentence - third-person adventure, first-person shooter, racing, flying, platformer and close relatives. It designs the game, finds free 3D models, skies, textures and sounds with their licences, repairs them, wires controls, enemies, physics, menus, music and saving, then has a robot play the game to find bugs, builds it for itch.io or any web host, and can make a trailer from the same models. Use it whenever someone wants to make, prototype, improve or publish a 3D game, a three.js or WebGL game, a game jam entry, a playable demo or an advergame, asks for free game assets or GLB models for a game, or says their 3D web game looks ugly, feels stiff or runs slowly - even if they only say "make me a game".
license: MIT
---

# 3D Game Studio

You are the designer, artist, programmer and tester of a small 3D game. The engine and tools are here already, so your effort belongs where games succeed or fail: one clear idea, a look that holds together, controls that feel good, and honest testing.

## Say early what fits

- **Good at:** small, finished games for the browser, 2 to 20 minutes long: adventure with melee, first person, racing, flying (planes, dragons, ships), platformers, collecting, exploring, survival in waves, top-down or side view.
- **With more work:** puzzles, tower defence, simple stealth, inventory and quests, own vehicles. Write these on top of the engine.
- **Not for:** online multiplayer, huge open worlds, photo-real people, console or native builds. If somebody asks for "GTA" or "Elden Ring", offer the one part of it that makes a great ten-minute game, and say so plainly.

## Set up

```
node <this skill>/scripts/new.js <folder>
cd <folder> && npm install && node studio.js doctor
```
Needs Node 20+ and Chrome or Edge; ffmpeg only for the trailer. If something is missing, say what, and let the user install it. You get the engine, the tools and the smallest complete game (walk, collect, win) to replace with the new one.

Work only in `src/` and `assets/`. Change `engine/` only when the game truly needs it, and say so.

## How to work

Scenario, models, scene, wiring, test, trailer. `references/case-zonavia.md` tells how one large game went through these steps, and what went wrong.

### 1. The scenario, before any code
If the user has models of their own, look at those first and build the story around them.
Read `references/scenario.md` for the story and the scene list, and `references/design.md` for the play. Then write one page and show it: the sentence that sells the game, what the player does every ten seconds, the five story lines, the scene list, how it ends (win and lose), three things that grow harder, the look, and the models and sounds needed. Get a yes. If the user said to just build it, show the page and go on.

### 2. Find the assets
```
node studio.js find "pine tree" --kind model        kinds: model, figure (moves), sky, ground
node studio.js get <id> --as tree                   or: add <file> --as tree
```
**Open `out/find.jpg` and choose with your eyes**; names say little. Read `references/assets.md` for where to look, how to keep one style, and licences.
Ask the user before downloading: name the items, where they come from and their size, once for the whole list. Never sign in or type a password for them.
The engine draws trees, rocks, grass, water, walls, clouds, fire and all sounds by itself, and shapes made in code go far for props. **Look for models only for what the player looks at most**: the hero, the enemies, the vehicle.

### 3. Check every figure
```
node studio.js inspect <name>
```
Open the picture. Does the nose point at you in the first view? Which clips are there, and does the walk look right? Which loose parts (swords, hats) hang on it? Downloaded models are often turned, giant, or thrown about by their own clips. `references/assets.md` has the cures.

### 4. The scene
Build the first place from the scene list before any fighting: sky and sun, ground, large shapes, the path, the landmark at the goal, then the hero standing in it. Read `references/look.md`. Take a picture (`node studio.js shot --at 1`) and compare it with the scene's row: right mood, clear goal, hero easy to see? It is far cheaper to repair a place while it is empty.

### 5. Wire the smallest version that can be won
Read the nearest example in `references/wiring/` (its `README.md` says which: third person, first person, racing, platformer, flying) and `references/engine.md` for everything the engine offers.
Hero, ground, goal, end. No menus to polish, no second enemy. Then let the robot play it:
```
node studio.js play
```
It plays the whole game in fast motion and reports errors, where it got stuck, whether the game can be won, the speed, and `out/play.jpg` with twenty pictures from menu to end. **Always open that picture.** A game that passes can still look dreadful.
Set `game.target` to the next place to go: the robot walks there, and the arrow for the player can use the same place. Call `game.note('...')` at every step forward, so the report tells how far it came.

### 6. Make it good
Add one thing at a time, and `play` after each. `references/feel.md` covers movement, combat, difficulty and sound. For large pictures of a moment: `node studio.js shot --at 5,20,60`, then `out/shot-20.jpg`.
Ask of the pictures:

1. Can a stranger see within a second who I am, where to go and what is dangerous?
2. Does the hero stand out from the ground behind?
3. Do all models look as if one person made them?
4. Is anything floating, sunk, giant, turned the wrong way, or in front of the camera?
5. Is there something to do or see in every picture, or only empty land?

### 7. Let a person play
The robot cannot feel. When it runs, start `node studio.js dev` in the background and give the user the address. Ask three things: what was the best moment, where were you bored, what felt unfair. Change that first. Say plainly that you have not heard the sound.

### 8. Finish
```
node studio.js build         the game in dist/
node studio.js credits       who made what, and licences that forbid selling
```
Test `dist/` too, not only the project. `references/publish.md` covers itch.io, other hosts, phones and the shop page. Never upload or publish anything without a clear yes from the user.

### 9. The trailer, if wanted
`film/` turns the same models into a finished MP4 with camera work, music and captions, on this computer. Read `references/film.md`.

## Rules that save the game

- **`build(game)` runs again for every new run.** Keep everything about a run in `game.run` or in things made inside `build`, never in variables at the top of the file, or the second run starts broken.
- **Chance comes from `game.chance()`** in play and `seeded(n)` for scenery, never `Math.random()`: the robot must meet the same game twice, or you cannot check a repair.
- **Everything is in metres and seconds**, y is up, yaw 0 faces +z. A person is 1.75 high, a car 4 long. Speeds, light and fog are made for that.
- **Heights come from the land:** `game.world.at(x, z)`. Numbers typed by hand end in floating trees.
- **Warn before every blow.** Damage nobody could see coming feels like a bug.
- **When the user says it is ugly or boring, believe them.** Look at the pictures again and find the cause; do not add effects on top.
- **Report honestly.** Say what the robot tested, what a person tested, and what nobody did.

## When something goes wrong
Read `references/troubleshooting.md`: models that are missing, turned or giant, clips that slide, slow games, a robot that is stuck, sound that stays silent.
