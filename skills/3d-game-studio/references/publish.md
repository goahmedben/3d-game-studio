# Publishing

## Build and test
```
node studio.js build
node studio.js credits
```
`dist/` holds the whole game with links that work in any folder. It leaves out assets that the game never names, and tells you. Open it through a web server, not by double click: browsers do not load models from the disk. Quick look: `npx serve dist`, or any static server.
Check before handing over: menu, one full run, a loss, "Play again", pause, sound, and the credits page.

Size: under 15 MB starts quickly; over 40 MB people leave. Large ones are usually HDR sky pictures, music and figures with many clips (`slim <name> --clips Idle,Run,Jump`).

## itch.io
The user does this in their own account:
1. Make a zip of what is **inside** `dist/`, so that `index.html` lies at the top.
2. Create new project, kind of project **HTML**, upload the zip, tick **This file will be played in the browser**.
3. Size 1280 x 720, tick the full-screen button. "Mobile friendly" only after a test on a phone.
4. Cover picture 630 x 500: `node studio.js shot --at 20 --width 1260 --height 1000`, then make it smaller.
5. Copy `CREDITS.md` into the description. itch.io asks about AI use: answer truthfully.

## Other places
- **Own site, Netlify, Cloudflare Pages, GitHub Pages:** upload the content of `dist/`. Nothing runs on the server.
- **Game portals** (CrazyGames, Poki and others) want their own code for adverts and saving. Read their current rules first.
- **Steam and other PC shops** need a wrapper such as Electron or Tauri. This skill does not do that part.

Uploading makes a game public. Do it only after a clear yes that names the place.

## Phones
Touch controls appear by themselves: left thumb moves, right side looks, up to four buttons from `touch`. Keep to two or three. Phones get fewer grass blades and a lower resolution. A test in a small window is not a test on a phone: ask the user to open the address on theirs.

## The page
First picture: the hero in action, no menu. First sentence: the verb. Then controls, length, credits. A 15 to 30 second film sells more than text: see `film.md`.
