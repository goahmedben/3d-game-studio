# The trailer

`film/` draws a finished MP4 from the same models: every frame is the average of many renders, with real motion blur and focus. It needs ffmpeg. No video service is involved. A film is judged by movement, framing and story, so work in this order.

```
node studio.js film sheet <shot|all> [pictures]     a whole shot at a glance: framing and story
node studio.js film strip <shot> <time>             frames that follow each other: movement
node studio.js film still <shot> <time>             one finished picture, also good as a cover
node studio.js film film                            draws everything: run it in the background
node studio.js film check                           black or frozen passages, loudness, an overview
```

1. **Shot list** with the user: 4 to 7 shots, one change in each, 15 to 30 seconds. Shapes that work are in `film-directing.md`.
2. Shots go in `film/shots.js`, words and sound in `film/cut.js`. Models from `assets.json` can be used by name; ones only for the film go in `film/cast.json` (paths from the project folder). `wiring/trailer-shots.js` and `wiring/trailer-cut.js` are a complete trailer to learn from.
3. Loose parts and things in hands: `S.model('knight', { size: 1.8, show: ['1H_Sword'] })`, `figure.hold(mesh, 'handslot.r')`.
4. Look at `sheet`, then `strip`, of every shot. Repair what is wrong before you go on.
5. `still` at full size for the important moments, then `film`. It prints how long it takes, keeps finished shots, and draws only changed ones again.
6. Open `film/out/film-sheet.jpg`, and tell the user that you have not heard the sound.

Read when needed: `film-api.md` (everything a shot can use), `film-light.md`, `film-movement.md` (why movement looks wrong, and cures), `film-sound.md`.

**Everything in a shot comes from `t`.** Frames are drawn many times and out of order: `Math.random()`, counters and `+=` give flicker.

## In the game
`node studio.js add film/out/film.mp4 --as intro`, then `film: 'intro'` in the `Game` options. It plays before the first run, can be skipped, and stays in the menu. Under 20 MB is kind: raise `crf` to 23 or set `"width": 1280, "height": 720` in `film/config.json`.

Assets with NC or editorial licences may not be used in a film that advertises something.
