// Starts a new game project:  node new.js <folder> [example folder]
// Copies the engine, the tools and the smallest complete game, or an example that brings its own src/. Never overwrites anything.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = join(dirname(fileURLToPath(import.meta.url)), '..'), [where, example] = process.argv.slice(2);
if (!where) { console.log('node new.js <folder> [example folder]'); process.exit(1); }
const from = example ? resolve(example) : join(here, 'start'), to = resolve(where);
if (!existsSync(join(from, 'src', 'game.js'))) { console.log(`${from} holds no src/game.js. Leave it out for the plain start.`); process.exit(1); }
if (existsSync(join(to, 'studio.js')) || existsSync(join(to, 'src'))) { console.log(`${to} already holds a project. Nothing was changed.`); process.exit(1); }
mkdirSync(to, { recursive: true });
const copy = (dir) => cpSync(dir, to, { recursive: true, force: false, errorOnExist: false, filter: (f) => !/[\\/](node_modules|out|dist)([\\/]|$)/.test(f.slice(dir.length)) });
copy(from); // first: its own trailer stays when the template brings the sample shot
copy(join(here, 'template'));
const pack = join(to, 'package.json'), p = JSON.parse(readFileSync(pack, 'utf8'));
p.name = basename(to).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'game';
writeFileSync(pack, JSON.stringify(p, null, 2) + '\n');
console.log(`Made ${to}.\nNext:  cd "${to}" && npm install && node studio.js doctor`);
