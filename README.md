# 3D Game Studio

**A skill for Claude Code that takes you from an idea to a playable 3D browser game, and its trailer.**

[![Zonavia](media/zonavia.webp)](media/trailer.mp4)

*Zonavia, a browser game made with this process. Click for the trailer with sound, or [play it in your browser](https://goahmedben.github.io/zonavia/).*

Ask an AI for a 3D game and you usually get a cube on a green plane. What is missing is the process around the code: a story worth playing, models that fit together, somebody who looks at the result and says "not good enough yet". This skill is that process.

## What it does

1. **Scenario.** A story built around the models you have or can get, written as a one-page plan with a scene list. You say yes before any code.
2. **Models.** Searches KayKit, Kenney, Poly Haven, ambientCG, Sketchfab and Poly Pizza, shows you pictures, and notes makers and licences. Then it repairs the usual trouble: too heavy, giant, facing backwards, holding five swords.
3. **Scene.** Sky, light, land, landmark, path. Checked in pictures while it is still empty and cheap to change.
4. **Wiring.** Keyboard, mouse, gamepad and touch; camera, enemies, combat, racing, flight, jumping; menus, saving, music and sound made by code.
5. **Testing.** A robot plays the game from menu to end and reports errors, dead ends and speed, with pictures. Then you play, and your complaints come first.
6. **Trailer.** The same models become an MP4 with camera work, motion blur, music and captions, drawn on your computer. No AI video service.

## Install

In Claude Code:

```
/plugin marketplace add goahmedben/3d-game-studio
/plugin install 3d-game-studio@3d-game-studio
```

Or copy the folder `skills/3d-game-studio` into `~/.claude/skills/`.

Then ask:

> Make me a game where a lighthouse keeper sails between islands and lights the lamps before the storm comes.

You need Claude Code, Node.js 20 or newer, Chrome or Edge, and a computer with a graphics chip (an ordinary laptop is enough). ffmpeg only for the trailer.

## Zonavia, the proof

| | |
|---|---|
| ![Rings](media/zonavia-rings.jpg) | ![The Queen](media/zonavia-queen.jpg) |
| ![A boss](media/zonavia-boss.jpg) | ![Story film](media/zonavia-film.jpg) |

A dragon rider wakes a world of stone: four acts, five bosses, two endings, and a story film drawn from 3D models. It runs in the browser on a laptop without a gaming card.

To be clear about what this proves: Zonavia came **before** the skill, and the skill is what was learned from it. It took many rounds of "this is not good enough". One sentence gives you a playable first version; your feedback takes it further. The game itself is not in this repository: [play it here](https://goahmedben.github.io/zonavia/). [How it was made, mistakes included](skills/3d-game-studio/references/case-zonavia.md).

## Try the examples without Claude

```
git clone https://github.com/goahmedben/3d-game-studio
cd 3d-game-studio
node skills/3d-game-studio/scripts/new.js ../my-knight examples/knight
cd ../my-knight
npm install
node studio.js dev
```

| | |
|---|---|
| ![The Last Lantern](media/last-lantern.jpg) | ![Pocket Rally](media/pocket-rally.jpg) |
| `examples/knight`: three shrines, a boss, sunrise | `examples/racer`: three laps, three rivals, one drift button |

`examples/flyer` is a third, very small one: a red plane and twelve rings.

## What it is not for

Online multiplayer, huge open worlds, photo-real people, console builds. It makes small games of a few minutes, and finishes them.

## Good to know

- **Tested on Windows 11.** The code also covers macOS and Linux, but nobody has tried it there yet. Reports are welcome.
- **Not tested yet:** real phones and gamepads.
- **Network:** no tracking. `npm install` fetches the libraries; `find` and `get` send your search words to the asset sites named above. `SKETCHFAB_TOKEN` and `POLYPIZZA_KEY` are optional, and go only to the site they belong to.
- **Your games are yours.** For downloaded models, the licence of each maker counts. The tool lists them; it is a help, not legal advice.

## Licence

Code and text: [MIT](LICENSE). Models, pictures and video: see [CREDITS.md](CREDITS.md).
