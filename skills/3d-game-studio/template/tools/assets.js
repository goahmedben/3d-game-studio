// Finds free assets, brings them into the project at a size a game can use, and keeps the credits.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { inflateRawSync as inflate } from 'node:zlib';

const APP = '3d-game-studio/1.0', LIST = 'assets.json', CACHE = 'out/cache';
export const list = () => (existsSync(LIST) ? JSON.parse(readFileSync(LIST, 'utf8')) : {});
const keep = (l) => writeFileSync(LIST, JSON.stringify(l, null, 2) + '\n');
const stop = (m) => { throw Object.assign(new Error(m), { plain: true }); };
const HOSTS = /(^|\.)(polyhaven\.(com|org)|ambientcg\.com|sketchfab\.com|poly\.pizza|githubusercontent\.com|github\.com|amazonaws\.com|cloudfront\.net|acg-download\.struffelproductions\.com|backblazeb2\.com)$/;
async function ask(url, o = {}) {
  if (!HOSTS.test(new URL(url).hostname)) stop('Not a known asset library: ' + new URL(url).hostname);
  const r = await fetch(url, { ...o, headers: { 'user-agent': APP, ...o.headers }, signal: AbortSignal.timeout(180000) });
  if (!r.ok) stop(`${new URL(url).hostname} answered ${r.status}${r.status === 401 ? ' (the key is missing or wrong)' : r.status === 403 || r.status === 429 ? ' (too many requests: wait a little)' : ''}`);
  return r;
}
const json = async (url, o) => (await ask(url, o)).json(), bytes = async (url, o) => Buffer.from(await (await ask(url, o)).arrayBuffer());
/** Lists of a library change rarely: ask once a day. */
async function daily(name, make) {
  const f = join(CACHE, name + '.json');
  if (existsSync(f) && Date.now() - statSync(f).mtimeMs < 864e5) return JSON.parse(readFileSync(f, 'utf8'));
  const d = await make();
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(f, JSON.stringify(d));
  return d;
}
const mb = (n) => (n ? (n / 1048576).toFixed(1) + ' MB' : '?');
const score = (words, text) => { let n = 0; for (const w of words) if (new RegExp('(^|[^a-z])' + w.replace(/s$/, ''), 'i').test(text)) n += 1; else if (text.toLowerCase().includes(w)) n += 0.4; return n; };

// ---- the libraries. Each has find(words, kind) → [{ id, name, kind, licence, by, tris, size, picture, page }] and get(id, name, opt)
const PACKS = {
  adventurers: ['KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0', 'figure', 'Kay Lousberg', 'knight barbarian mage wizard rogue thief hero warrior fantasy character with 76 movements'],
  skeletons: ['KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0', 'figure', 'Kay Lousberg', 'skeleton undead enemy monster foe fantasy character with 95 movements'],
  dungeon: ['KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0', 'model', 'Kay Lousberg', 'dungeon castle interior wall floor torch chest barrel stairs fantasy'],
  city: ['KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0', 'model', 'Kay Lousberg', 'city town street road building house car taxi police bench'],
  furniture: ['KayKit-Game-Assets/KayKit-Furniture-Bits-1.0', 'model', 'Kay Lousberg', 'furniture room home chair table bed lamp sofa'],
  halloween: ['KayKit-Game-Assets/KayKit-Halloween-Bits-1.0', 'model', 'Kay Lousberg', 'halloween graveyard grave coffin pumpkin crypt horror fence'],
  hexagon: ['KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0', 'model', 'Kay Lousberg', 'medieval hexagon strategy tile castle tower village mountain forest'],
  restaurant: ['KayKit-Game-Assets/KayKit-Restaurant-Bits-1.0', 'model', 'Kay Lousberg', 'restaurant kitchen food cooking plate stove'],
  space: ['KayKit-Game-Assets/KayKit-Space-Base-Bits-1.0', 'model', 'Kay Lousberg', 'space base sci-fi lander moon mars planet dome solar station'],
  racing: ['KenneyNL/Starter-Kit-Racing', 'model', 'Kenney', 'racing race car truck vehicle track motorcycle drive'],
  platformer: ['KenneyNL/Starter-Kit-3D-Platformer', 'model', 'Kenney', 'platformer platform coin jump cloud flag character'],
  fps: ['KenneyNL/Starter-Kit-FPS', 'model', 'Kenney', 'first person shooter blaster gun weapon enemy wall'],
  buildings: ['KenneyNL/Starter-Kit-City-Builder', 'model', 'Kenney', 'city building house road pavement grass trees'],
};
const LIB = {
  packs: {
    async find(words, kind) {
      if (kind && !['model', 'figure'].includes(kind)) return [];
      const out = [];
      for (const [p, [repo, k, by, about]] of Object.entries(PACKS)) {
        if (kind === 'figure' && k !== 'figure') continue;
        const own = score(words, about);
        const files = await daily('pack-' + p, async () => (await json(`https://api.github.com/repos/${repo}/git/trees/HEAD?recursive=1`)).tree.filter((t) => /\.(glb|gltf)$/i.test(t.path)).map((t) => [t.path, t.size]));
        for (const [f, size] of files) { const n = basename(f, extname(f)), s = score(words, n.replace(/[-_]/g, ' ')) * 2 + own * 0.5; if (s) out.push({ s, id: `packs:${p}/${n}`, name: n, kind: k, licence: 'CC0', by, size: f.endsWith('.glb') ? size : 0, page: 'https://github.com/' + repo }); }
      }
      return out;
    },
    async get(id, name) {
      const [p, n] = id.split('/'), [repo, , by] = PACKS[p] || stop(`No pack '${p}'. There are: ${Object.keys(PACKS).join(', ')}`), files = await daily('pack-' + p, async () => (await json(`https://api.github.com/repos/${repo}/git/trees/HEAD?recursive=1`)).tree.filter((t) => /\.(glb|gltf)$/i.test(t.path)).map((t) => [t.path, t.size]));
      const f = files.find(([x]) => basename(x, extname(x)) === n)?.[0] || stop(`No '${n}' in ${p}`), base = `https://raw.githubusercontent.com/${repo}/HEAD/`, at = (x) => base + x.split('/').map(encodeURIComponent).join('/');
      return { ...(await model(at(f), name, (u) => at(join(dirname(f), decodeURIComponent(u)).replace(/\\/g, '/')))), credit: `${by}, '${n}'`, licence: 'CC0', source: 'https://github.com/' + repo };
    },
  },
  polyhaven: {
    async find(words, kind) {
      if (kind === 'figure') return [];
      const out = [];
      for (const [t, k] of [['models', 'model'], ['hdris', 'sky'], ['textures', 'ground']]) {
        if (kind && kind !== k) continue;
        const all = await daily('polyhaven-' + t, async () => Object.entries(await json('https://api.polyhaven.com/assets?t=' + t)).map(([id, a]) => [id, a.name, [...a.categories, ...a.tags].join(' '), Object.keys(a.authors).join(', '), a.polycount || 0, a.download_count || 0]));
        for (const [id, name, tags, by, tris, n] of all) { const s = score(words, name) * 2 + score(words, tags); if (s) out.push({ s: s + Math.min(0.9, n / 1e6), id: 'polyhaven:' + id, name, kind: k, licence: 'CC0', by, tris, picture: `https://cdn.polyhaven.com/asset_img/thumbs/${id}.png?width=256&height=256`, page: 'https://polyhaven.com/a/' + id }); }
      }
      return out;
    },
    async get(id, name, { res = '1k' }) {
      const [f, info] = await Promise.all([json('https://api.polyhaven.com/files/' + encodeURIComponent(id)), json('https://api.polyhaven.com/info/' + encodeURIComponent(id))]), by = { credit: `${Object.keys(info.authors).join(', ')} (Poly Haven), '${info.name}'`, licence: 'CC0', source: 'https://polyhaven.com/a/' + id };
      if (f.hdri) return { ...(await sky(f.hdri[res]?.hdr.url || f.hdri['1k'].hdr.url, f.tonemapped?.url, name)), ...by };
      if (f.gltf && info.type !== 1) { const g = f.gltf[res]?.gltf || f.gltf['1k'].gltf; return { ...(await model(g.url, name, (u) => g.include[decodeURIComponent(u)]?.url || stop('Missing file ' + u))), ...by }; }
      const pic = (k) => f[k]?.[res]?.jpg?.url;
      return { ...(await ground(name, { color: await bytes(pic('Diffuse') || pic('diff') || stop('This texture has no colour picture')), normal: pic('nor_gl') && (await bytes(pic('nor_gl'))) })), ...by };
    },
  },
  ambientcg: {
    async find(words, kind) {
      if (kind && kind !== 'ground') return [];
      const d = await json('https://ambientcg.com/api/v2/full_json?type=Material&limit=12&include=displayData,imageData&q=' + encodeURIComponent(words.join(' ')));
      return d.foundAssets.map((a, i) => ({ s: 1.2 - i * 0.05, id: 'ambientcg:' + a.assetId, name: a.displayName || a.assetId, kind: 'ground', licence: 'CC0', by: 'ambientCG', picture: a.previewImage?.['256-PNG'], page: 'https://ambientcg.com/a/' + a.assetId }));
    },
    async get(id, name, { res = '1k' }) {
      const zip = await bytes(`https://ambientcg.com/get?file=${encodeURIComponent(id)}_${res.toUpperCase()}-JPG.zip`), f = unzip(zip, /_(Color|NormalGL)\.jpg$/);
      return { ...(await ground(name, { color: f.Color, normal: f.NormalGL })), credit: `ambientCG, '${id}'`, licence: 'CC0', source: 'https://ambientcg.com/a/' + id };
    },
  },
  sketchfab: {
    async find(words, kind) {
      if (kind && !['model', 'figure'].includes(kind)) return [];
      const d = await json(`https://api.sketchfab.com/v3/search?type=models&downloadable=true&count=16&sort_by=-likeCount${kind === 'figure' ? '&animated=true&rigged=true' : ''}&max_face_count=300000&q=${encodeURIComponent(words.join(' '))}`);
      return d.results.filter((r) => !r.isAgeRestricted).map((r, i) => ({ s: 1.6 - i * 0.04, id: 'sketchfab:' + r.uid, name: r.name, kind: r.animationCount ? 'figure' : 'model', licence: r.license?.label || '?', by: r.user?.displayName || '?', tris: r.faceCount, size: r.archives?.glb?.size, clips: r.animationCount, picture: r.thumbnails.images.find((x) => x.width >= 200 && x.width <= 480)?.url || r.thumbnails.images[0]?.url, page: r.viewerUrl }));
    },
    async get(id, name) {
      const token = process.env.SKETCHFAB_TOKEN || stop(`Sketchfab lets only its members download. Two ways:\n  - open https://sketchfab.com/models/${id} , download the GLB, then: node studio.js add <the file> --as ${name}\n  - or put your own API token (sketchfab.com, Settings, Password & API) in the environment variable SKETCHFAB_TOKEN`);
      const [info, d] = await Promise.all([json('https://api.sketchfab.com/v3/models/' + encodeURIComponent(id)), json(`https://api.sketchfab.com/v3/models/${encodeURIComponent(id)}/download`, { headers: { authorization: 'Token ' + token } })]);
      return { ...(await model(d.glb?.url || stop('This model has no GLB'), name)), credit: `${info.user.displayName}, '${info.name}'`, licence: info.license?.label || '?', source: info.viewerUrl };
    },
  },
  polypizza: {
    async find(words, kind) {
      if (!process.env.POLYPIZZA_KEY || (kind && !['model', 'figure'].includes(kind))) return [];
      const d = await json('https://api.poly.pizza/v1.1/search/' + encodeURIComponent(words.join(' ')) + '?Limit=16', { headers: { 'x-auth-token': process.env.POLYPIZZA_KEY } });
      return (d.results || []).map((r, i) => ({ s: 1.5 - i * 0.04, id: 'polypizza:' + r.ID, name: r.Title, kind: r.Animated ? 'figure' : 'model', licence: r.Licence, by: r.Creator?.Username, tris: r['Tri Count'], picture: r.Thumbnail, page: 'https://poly.pizza/m/' + r.ID }));
    },
    async get(id, name) {
      const r = await json('https://api.poly.pizza/v1.1/model/' + encodeURIComponent(id), { headers: { 'x-auth-token': process.env.POLYPIZZA_KEY || stop('Put your own key from poly.pizza in POLYPIZZA_KEY') } });
      return { ...(await model(r.Download, name)), credit: `${r.Creator?.Username}, '${r.Title}'`, licence: r.Licence, source: 'https://poly.pizza/m/' + id };
    },
  },
};

/** The two files we need from a zip, with nothing to install. */
function unzip(b, want) {
  const out = {};
  let e = b.length - 22;
  while (e > 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  let at = b.readUInt32LE(e + 16);
  for (let i = b.readUInt16LE(e + 10); i > 0; i--) {
    const how = b.readUInt16LE(at + 10), size = b.readUInt32LE(at + 20), n = b.readUInt16LE(at + 28), x = b.readUInt16LE(at + 30), c = b.readUInt16LE(at + 32), from = b.readUInt32LE(at + 42), name = b.toString('utf8', at + 46, at + 46 + n), m = want.exec(name);
    if (m) { const s = from + 30 + b.readUInt16LE(from + 26) + b.readUInt16LE(from + 28), d = b.subarray(s, s + size); out[m[1]] = how ? inflate(d) : d; }
    at += 46 + n + x + c;
  }
  return out;
}

// ---- making them fit for a game
async function gltf() {
  const [{ NodeIO }, { ALL_EXTENSIONS }, F, { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier }, { default: sharp }] = await Promise.all([import('@gltf-transform/core'), import('@gltf-transform/extensions'), import('@gltf-transform/functions'), import('meshoptimizer'), import('sharp')]);
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
  return { io: new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), F, MeshoptEncoder, MeshoptSimplifier, sharp };
}
const triangles = (doc) => Math.round(doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0));
async function model(url, name, part) {
  const G = await gltf(), main = await bytes(url);
  let doc;
  // A gltf comes in pieces, and some glb files keep their pictures outside
  const text = main.readUInt32LE(0) === 0x46546c67 ? null : main.toString('utf8'), j = text ? JSON.parse(text) : JSON.parse(main.toString('utf8', 20, 20 + main.readUInt32LE(12))), res = {};
  for (const x of [...(j.buffers || []), ...(j.images || [])]) if (x.uri && !x.uri.startsWith('data:')) res[x.uri] = new Uint8Array(await bytes((part || stop('This model needs other files'))(x.uri)));
  if (text) doc = await G.io.readJSON({ json: j, resources: res });
  else {
    const at = 20 + main.readUInt32LE(12);
    if (at < main.length) { res['@glb.bin'] = new Uint8Array(main.subarray(at + 8, at + 8 + main.readUInt32LE(at))); }
    doc = await G.io.readJSON({ json: j, resources: res });
  }
  return save(G, doc, name, {});
}
/** Fewer triangles, smaller pictures, only the wanted clips. */
async function save(G, doc, name, { tris, tex, clips, trim }) {
  const root = doc.getRoot(), before = triangles(doc), rigged = root.listSkins().length > 0;
  if (clips) for (const a of root.listAnimations()) if (!clips.includes(a.getName())) a.dispose();
  const goal = tris ?? (rigged ? 40000 : 8000);
  if (before > goal * 1.15) await doc.transform(G.F.dedup(), G.F.weld(), G.F.simplify({ simplifier: G.MeshoptSimplifier, ratio: goal / before, error: tris ? 0.05 : 0.01 }));
  await doc.transform(G.F.resample({ tolerance: 1e-3 }), G.F.dedup(), G.F.prune({ keepLeaves: true }), G.F.textureCompress({ encoder: G.sharp, targetFormat: 'webp', resize: [tex || 1024, tex || 1024], quality: 84 }), G.F.meshopt({ encoder: G.MeshoptEncoder, level: 'medium' }));
  const file = `assets/${name}.glb`, b = await G.io.writeBinary(doc);
  mkdirSync('assets', { recursive: true });
  writeFileSync(file, b);
  console.log(`${file}: ${before.toLocaleString('en')} → ${triangles(doc).toLocaleString('en')} triangles, ${mb(b.length)}, ${root.listAnimations().length} clips`);
  return { file };
}
async function sky(hdr, picture, name) {
  const { default: sharp } = await import('sharp');
  mkdirSync('assets', { recursive: true });
  writeFileSync(`assets/${name}.hdr`, await bytes(hdr));
  // The light needs a small HDR; the eye needs a sharp picture
  if (picture) await sharp(await bytes(picture), { limitInputPixels: false }).resize(4096, 2048).jpeg({ quality: 86 }).toFile(`assets/${name}.jpg`);
  console.log(`assets/${name}.hdr`, mb(statSync(`assets/${name}.hdr`).size), picture ? 'and .jpg ' + mb(statSync(`assets/${name}.jpg`).size) : '');
  return { sky: `assets/${name}.hdr`, picture: picture ? `assets/${name}.jpg` : undefined };
}
async function ground(name, { color, normal }) {
  const { default: sharp } = await import('sharp'), out = {};
  mkdirSync('assets', { recursive: true });
  for (const [k, b] of [['color', color], ['normal', normal]]) if (b) { out[k] = `assets/${name}-${k}.webp`; await sharp(b).resize(1024, 1024).webp({ quality: k === 'color' ? 82 : 90 }).toFile(out[k]); }
  console.log(Object.values(out).join(' '));
  return { ground: out.color, normal: out.normal };
}
const clean = (n) => String(n).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'asset';
const remember = (name, info) => { const l = list(); const old = { ...l[name] }; for (const k of ['file', 'sky', 'picture', 'ground', 'normal', 'sound', 'video']) delete old[k]; l[name] = { ...old, ...info }; keep(l); console.log(`'${name}' is in assets.json: ${info.credit || 'maker?'}, ${info.licence || 'licence?'}`); warn(name, l[name]); };
function warn(n, c) {
  const l = c.licence || '', say = (t) => console.log(`  ! ${n}: ${t}`);
  if (!l || l === '?') say('write down "credit", "licence" and "source" before anybody else sees the game');
  if (/NC|non.?commercial/i.test(l)) say('not for commercial use: not in a game you sell, show with adverts, or use to advertise');
  if (/ND|no.?deriv/i.test(l)) say('no changes allowed: a game that repaints or simplifies it may break the licence');
  if (/SA|share.?alike/i.test(l)) say('share alike: ask yourself if you can give your changes away under the same licence');
  if (/editorial|standard/i.test(l)) say('this licence does not simply allow use in a game: read it');
}

export const commands = {
  async find(words, opt) {
    words = words.join(' ').toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) stop('What should I look for? For instance: node studio.js find "pine tree" --kind model');
    if (opt.kind && !['model', 'figure', 'sky', 'ground'].includes(opt.kind)) stop('--kind is model, figure (moves), sky or ground');
    const libs = opt.in ? opt.in.split(',') : Object.keys(LIB), all = [];
    await Promise.all(libs.map(async (l) => { try { all.push(...(await (LIB[l] || stop(`No library '${l}'. There are: ${Object.keys(LIB).join(', ')}`)).find(words, opt.kind))); } catch (e) { console.log(`! ${l}: ${e.message}`); } }));
    // Free for a game that is sold comes first
    const open = (x) => (/NC|ND|editorial|standard|non.?commercial|no.?deriv/i.test(x.licence) ? 0 : 1);
    const heavy = (x) => x.tris > 600000; // film models with millions of triangles: no game can draw them
    const best = all.filter((x) => opt.any || (open(x) && !heavy(x))).sort((a, b) => b.s - a.s).slice(0, +opt.max || 16), hidden = all.filter((x) => !open(x) || heavy(x)).length;
    best.forEach((x, i) => console.log(`${String(i + 1).padStart(2)}  ${x.id}\n      ${x.name} · ${x.kind}${x.clips ? `, ${x.clips} clips` : ''} · ${x.licence} · by ${x.by}${x.tris ? ` · ${x.tris.toLocaleString('en')} triangles` : ''}${x.size ? ' · ' + mb(x.size) : ''} · ${x.page}`));
    if (!best.length) console.log('Nothing found. Try one plain word, or another --kind.');
    if (hidden && !opt.any) console.log(`(${hidden} left out: not free for commercial use, or far too heavy. --any shows them)`);
    const pics = best.map((x, i) => [i, x.picture]).filter((x) => x[1]);
    if (pics.length) {
      const { default: sharp } = await import('sharp'), W = 232, cols = 4, rows = Math.ceil(best.length / cols), layers = [], labels = [];
      await Promise.all(best.map(async (x, i) => {
        const left = (i % cols) * W, top = Math.floor(i / cols) * W;
        try { if (x.picture) layers.push({ input: await sharp(await bytes(x.picture)).resize(W - 6, W - 6, { fit: 'cover' }).flatten({ background: '#444' }).png().toBuffer(), left: left + 3, top: top + 3 }); } catch { /* a missing picture is no reason to stop */ }
        labels.push({ input: Buffer.from(`<svg width="${W}" height="${W}"><rect x="6" y="6" width="38" height="26" rx="4" fill="#000c"/><text x="25" y="25" font-family="Arial" font-size="18" fill="#fff" text-anchor="middle">${i + 1}</text></svg>`), left, top });
      }));
      mkdirSync('out', { recursive: true });
      await sharp({ create: { width: W * cols, height: W * rows, channels: 3, background: '#222' } }).composite([...layers, ...labels]).jpeg({ quality: 82 }).toFile('out/find.jpg');
      console.log('\nout/find.jpg shows them by number. Some results come from Poly Haven (polyhaven.com) and Sketchfab (sketchfab.com).');
    }
  },
  async get([id], opt) {
    const i = (id || '').indexOf(':'), lib = LIB[id?.slice(0, i)] || stop('Give the id that "find" printed, for instance polyhaven:boulder_01'), name = clean(opt.as || id.slice(i + 1).split('/').pop());
    remember(name, await lib.get(id.slice(i + 1), name, opt));
  },
  /** A file the user already has. Sketchfab writes maker and licence inside its files. */
  async add([file], opt) {
    if (!file || !existsSync(file)) stop('No file ' + file);
    const name = clean(opt.as || basename(file, extname(file)));
    if (/\.(jpe?g|png|webp)$/i.test(file)) return remember(name, { ...(await ground(name, { color: readFileSync(file) })), credit: opt.credit, licence: opt.licence, source: opt.source });
    if (/\.(mp4|webm)$/i.test(file)) { mkdirSync('assets', { recursive: true }); const to = `assets/${name}${extname(file).toLowerCase()}`; writeFileSync(to, readFileSync(file)); return remember(name, { video: to, credit: opt.credit || 'Made for this game', licence: opt.licence || 'own work', source: opt.source }); }
    if (/\.(ogg|mp3|wav|m4a)$/i.test(file)) { mkdirSync('assets', { recursive: true }); const to = `assets/${name}${extname(file).toLowerCase()}`; writeFileSync(to, readFileSync(file)); return remember(name, { sound: to, credit: opt.credit, licence: opt.licence, source: opt.source }); }
    const G = await gltf(), doc = await G.io.read(file), x = doc.getRoot().getAsset().extras || {};
    remember(name, { ...(await save(G, doc, name, options(opt))), credit: opt.credit || (x.author ? `${x.author.replace(/\s*\(http.*/, '')}, '${x.title}'` : undefined), licence: opt.licence || x.license?.replace(/\s*\(http.*/, ''), source: opt.source || x.source });
  },
  async slim([name], opt) {
    const c = list()[name] || stop(`'${name}' is not in assets.json`), G = await gltf(), doc = await G.io.read(c.file || stop('Only models can be made smaller'));
    await save(G, doc, name, options(opt));
  },
  credits() {
    const l = Object.entries(list());
    if (!l.length) return console.log('assets.json is empty');
    writeFileSync('CREDITS.md', '# Credits\n\n' + l.map(([, c]) => `- ${c.credit || 'unknown maker'}. ${c.licence || 'licence unknown'}.${c.source ? ' ' + c.source : ''}`).filter((x, i, a) => a.indexOf(x) === i).join('\n') + '\n');
    for (const [n, c] of l) { console.log(`${n}: ${c.credit || '?'}, ${c.licence || '?'}`); warn(n, c); }
    console.log('CREDITS.md written. The credits page of the game reads assets.json by itself.');
  },
};
const options = (o) => ({ tris: +o.tris || undefined, tex: +o.tex || undefined, clips: o.clips?.split(',').map((x) => x.trim()) });
