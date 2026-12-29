# Finding and repairing assets

## Commands
```
node studio.js find "<words>" [--kind model|figure|sky|ground] [--in packs,polyhaven,ambientcg,sketchfab,polypizza] [--any]
node studio.js get <id> [--as name] [--tris 8000] [--tex 1024] [--clips Idle,Run] [--res 1k]
node studio.js add <file.glb|.jpg|.ogg|.mp4> [--as name] [--credit ".." --licence ".." --source ".."]
node studio.js slim <name> [--tris n] [--tex n] [--clips a,b]
node studio.js inspect <name>
```
Plain words, one or two: "pine", "wooden crate", "robot". Every search writes `out/find.jpg`, numbered like the list. `get` simplifies, shrinks textures, compresses, and writes maker and licence into `assets.json`.

## Where things come from

| Library | Holds | Licence | Key |
|---|---|---|---|
| `packs` (KayKit and Kenney on GitHub) | figures with many clips, dungeons, cars, furniture, one clean low-poly style | CC0 | no |
| `polyhaven` | photo-real skies, grounds, rocks, plants, furniture | CC0 | no |
| `ambientcg` | photo-real grounds and walls | CC0 | no |
| `sketchfab` | everything, very mixed quality | per model, read it | search no, download yes |
| `polypizza` | low-poly models | CC0 or CC BY | `POLYPIZZA_KEY` |

**Sketchfab** gives files only to members. Either the user opens the page, downloads the GLB and you `add` it, or they put their own token in `SKETCHFAB_TOKEN` themselves. Do not ask them to paste keys or passwords in the chat.
**Poly Haven** offers its service free of charge and asks to be named: keep its line on the credits page.
**Also good, by hand:** quaternius.com and kenney.nl (CC0 packs), mixamo.com (figures and movement, account needed; use in games is allowed, passing on the raw files is not). Sound: freesound.org (filter by CC0), kenney.nl.

Tell the user what is contacted: a search sends only the search words to these libraries.

## One style
Mixing styles is what makes games look cheap. Decide once:

- **Painted low-poly** (KayKit, Kenney, Quaternius): goes with the engine's own trees, rocks and drawn skies. Light files, quick, forgiving. The best choice for most games.
- **Photo-real** (Poly Haven, scans): needs HDR skies, ground textures and real models for *everything* near the camera. Do not mix with the engine's round trees.

Take figures from one maker. If one must come from elsewhere, bring it closer with `tint`, the same height and the same light.

## assets.json
```json
"wolf": {
  "file": "assets/wolf.glb",
  "height": 1.1,                         metres, or give it in code
  "yaw": 180,                            when it runs backwards
  "clips": { "idle": "Armature|Sit", "attack": ["Bite", "Claw"] },   only when guessing fails
  "credit": "...", "licence": "CC BY 4.0", "source": "https://..."
}
```
Grounds have `ground` and `normal`, skies `sky` and `picture`, sounds `sound`, films `video`. The engine guesses which clip is idle, walk, run, jump, attack, hurt, die and block from the names.

## Cures

| Seen in `inspect` or in play | Cure |
|---|---|
| It faces away or sideways | `"yaw"`: 180, 90 or -90 |
| Holds five swords at once | `show: ['1H_Sword']` in code: the loose parts it may keep; names are in the report |
| Wrong clip plays | `"clips"`, with names from the report |
| No clips at all | use it as a prop, or a figure from `packs`; or let it hover and bob as a ghost, robot or ship |
| Too heavy (over 20,000 triangles for a figure, 5,000 for a prop drawn often) | `slim` |
| Hair or leaves have square edges | they are cut out: texture too small, `--tex 1024` |
| Clip walks away and jumps back | nothing: the engine takes the travel out |

## Licences

| Licence | In a game you sell or show with adverts |
|---|---|
| CC0 | yes |
| CC BY | yes, with the maker on the credits page (the menu has one, filled from `assets.json`) |
| CC BY-SA | with credit; your changed model must carry the same licence |
| CC BY-NC | no |
| CC BY-ND | no: making it fit is a change |
| Editorial, "Standard" | not without reading it; mostly no |

`find` hides what cannot be used in a game for sale; `--any` shows it. `credits` warns about what is in the project.

**An uploader cannot give away what is not theirs.** Model sites are full of characters from films and games marked "free". If you recognise it, or the name sounds like a brand, leave it out and tell the user why. This is general information, not legal advice.
