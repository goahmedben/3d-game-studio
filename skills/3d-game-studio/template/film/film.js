// Draws the film, frame by frame, in a hidden Chrome. Run it from the game's folder:
//   node studio.js film doctor                         is everything installed, and is the graphics chip used?
//   node studio.js film inspect [model]                what a model holds and what is wrong with its movement, with pictures
//   node studio.js film sheet <shot|all> [frames=8]    the whole shot at a glance        --from 1 --to 2 to look closer
//   node studio.js film strip <shot> <time> [frames=8] frames that follow each other: the only way to judge movement
//   node studio.js film still <shot> <time>            one finished frame at full size
//   node studio.js film film                           draws what changed, then sound, words, and the finished video
//   node studio.js film check [video]                  looks for black or frozen passages, measures the sound, makes a sheet
//   node studio.js film credits                        who made the models, and which licences forbid what you may want to do
// Also: --size <width> --samples <n> --out <file>. Pictures go to out/.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), OUT = join(HERE, 'out'), SHOTS = join(OUT, 'shots');
const json = (f, d) => (existsSync(join(HERE, f)) ? JSON.parse(readFileSync(join(HERE, f), 'utf8')) : d);
const CONFIG = { width: 1920, height: 1080, picture: [1920, 804], fps: 24, samples: 16, ground: 18, root: '..', loudness: -16, crf: 20, ...json('config.json', {}) };
// The models of the game are in ../assets.json, models only for the film in cast.json. Only those the shots name are loaded
const models = (root) => { const f = join(root, 'assets.json'); return existsSync(f) ? Object.fromEntries(Object.entries(JSON.parse(readFileSync(f, 'utf8'))).filter(([, a]) => a.file)) : {}; };
const pick = (all) => { if (/^(inspect|credits)$/.test(process.argv[2]) && process.argv[3]) return all; const t = existsSync(join(HERE, 'shots.js')) ? readFileSync(join(HERE, 'shots.js'), 'utf8') : '', l = Object.entries(all).filter(([n]) => new RegExp(`['"\`]${n}['"\`]`).test(t)); return Object.fromEntries(l); };
const ROOT = resolve(HERE, CONFIG.root), CAST = pick({ ...models(ROOT), ...json('cast.json', {}) }), FFMPEG = process.env.FFMPEG || 'ffmpeg', FFPROBE = process.env.FFPROBE || 'ffprobe';
const args = [], opt = {};
for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith('--')) opt[a.slice(2)] = process.argv[++i]; else args.push(a); }
const [mode = 'help', ...rest] = args, t0 = Date.now(), took = () => ((Date.now() - t0) / 1000).toFixed(0) + ' s';
const stop = (m) => { throw Object.assign(new Error(m), { plain: true }); };

// ---- tools
function findChrome() {
  const l = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', (process.env.LOCALAPPDATA || '') + '/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium'];
  return l.find((f) => f && existsSync(f)) || stop('Chrome was not found. Install it, or set CHROME to the path of Chrome, Edge or Chromium.');
}
function ffmpeg(a, input) {
  const p = spawn(FFMPEG, ['-y', '-loglevel', 'error', ...a], { stdio: [input ? 'pipe' : 'ignore', 'inherit', 'inherit'] });
  const done = new Promise((ok, no) => { p.on('error', () => no(Object.assign(new Error('ffmpeg was not found. Install it, or set FFMPEG to its path.'), { plain: true }))); p.on('close', (c) => (c ? no(new Error('ffmpeg failed')) : ok())); });
  done.catch(() => {});
  p.stdin?.on('error', () => {});
  return { put: (b) => new Promise((k) => p.stdin.write(b, k)), end: () => { p.stdin?.end(); return done; }, done };
}
const probe = (f, a) => { const r = spawnSync(FFPROBE, ['-v', 'error', ...a, f], { encoding: 'utf8' }); return r.stdout?.trim() || ''; };
const report = (f, a) => spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-i', f, ...a, '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 }).stderr || '';

async function bundle(code) {
  const { build } = await import('esbuild');
  const r = await build({ stdin: { contents: code.replace('CASTJSON', () => JSON.stringify(CAST)), resolveDir: HERE, loader: 'js' }, bundle: true, format: 'esm', target: 'es2022', write: false, legalComments: 'none', logLevel: 'silent' }).catch((e) => stop('The film does not compile:\n' + e.errors.map((x) => `  ${x.location?.file || ''}:${x.location?.line || ''}  ${x.text}`).join('\n')));
  return r.outputFiles[0].text;
}
const PAGE = "import { film } from './engine/page.js'; import * as shots from './shots.js'; import * as cut from './cut.js'; const cast = CASTJSON; film({ ...shots, ...cut, cast }).catch((e) => { window.failed = String(e.stack || e); });";
const LOOK = "import { inspect } from './engine/inspect.js'; const cast = CASTJSON; const only = new URLSearchParams(location.search).get('only'); inspect(only ? { [only]: cast[only] } : cast).catch((e) => { window.failed = String(e.stack || e); });";
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };

/** A hidden Chrome with the film loaded. `take(bytes)` receives every picture or sound. */
async function studio(code, w, h, only = '') {
  const js = await bundle(code), inside = (base, p) => { const f = resolve(base, '.' + p); return f.startsWith(base + sep) ? f : null; }, me = { take: null };
  const server = http.createServer(async (q, r) => {
    try {
      if (q.headers.host !== `127.0.0.1:${server.address().port}`) throw 0;
      if (q.url === '/frame') { const c = []; for await (const x of q) c.push(x); await me.take(Buffer.concat(c)); return r.end('ok'); }
      const p = decodeURIComponent(q.url.split('?')[0]);
      if (p === '/') { r.setHeader('content-type', 'text/html'); return r.end('<meta charset="utf-8"><link rel="icon" href="data:,"><body style="margin:0"><script type="module" src="/film-page.js"></script>'); }
      if (p === '/film-page.js') { r.setHeader('content-type', 'text/javascript'); return r.end(js); }
      const f = p.startsWith('/node_modules/') ? inside(existsSync(join(HERE, 'node_modules')) ? HERE : ROOT, p) : inside(ROOT, p);
      if (!f) throw 0;
      r.setHeader('content-type', TYPES[extname(f).toLowerCase()] || 'application/octet-stream');
      r.end(await readFile(f));
    } catch { r.statusCode = 404; r.end(); }
  });
  await new Promise((k) => server.listen(0, '127.0.0.1', k));
  const { default: puppeteer } = await import('puppeteer-core'), angle = { win32: ['--use-angle=d3d11'], darwin: ['--use-angle=metal'] }[process.platform] || [];
  const browser = await puppeteer.launch({ executablePath: findChrome(), headless: true, protocolTimeout: 1800000, args: ['--mute-audio', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-domain-blocking-for-3d-apis', ...angle] });
  const page = await browser.newPage();
  let said = 0;
  page.on('pageerror', (e) => { if (said++ < 6) console.log('ERROR', String(e.stack || e).slice(0, 700)); });
  page.on('console', (m) => { if (['error', 'warn'].includes(m.type()) && said++ < 10) console.log(m.text().slice(0, 1200)); });
  const start = async () => {
    await page.goto(`http://127.0.0.1:${server.address().port}/?w=${w}&h=${h}&only=${encodeURIComponent(only)}`);
    await page.waitForFunction('window.ready || window.failed', { timeout: 180000 });
    const bad = await page.evaluate(() => window.failed);
    if (bad) stop(bad);
  };
  me.close = async () => { if (browser) await quit(browser); server.close(); };
  try { await start(); } catch (e) { await me.close(); throw e; }
  /** Draws one picture and hands it over. The driver may reset the chip under load: then load everything again and repeat. */
  me.draw = async (fn, ...a) => {
    for (let tries = 0; ; tries++) {
      let pic = null, r;
      me.take = async (b) => { pic = b; };
      try { r = await page.evaluate(fn, ...a); } catch (e) { if (!/detached|closed|Target|context/i.test(e.message)) throw Object.assign(e, { plain: true }); r = 'lost'; }
      if (r !== 'lost' && pic) return pic;
      if (tries > 5) stop('The graphics driver keeps resetting. Close other heavy programs, or lower "samples" or the picture size.');
      console.log('graphics driver reset: drawing this frame again');
      await new Promise((k) => setTimeout(k, 3000));
      await start();
    }
  };
  me.page = page;
  return me;
}
const even = (x) => Math.round(x / 2) * 2, [PW, PH] = CONFIG.picture, sized = (w) => [even(w), even((w * PH) / PW)];
const frame = (s, shot, t, samples) => s.draw((n, t, o) => film.frame(n, t, o), shot, t, { samples, fps: CONFIG.fps, steps: CONFIG.ground });
async function tiles(out, list, cols, draw) {
  mkdirSync(dirname(out), { recursive: true });
  const e = ffmpeg(['-f', 'image2pipe', '-c:v', 'mjpeg', '-i', '-', '-vf', `tile=${cols}x${Math.ceil(list.length / cols)}:padding=4`, '-frames:v', '1', '-q:v', '3', out], true);
  for (const x of list) await e.put(await draw(x));
  await e.end();
  console.log(relative(process.cwd(), out), took());
}

// ---- commands
const run = {
  help() { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).slice(0, 11).map((l) => l.slice(3)).join('\n')); },

  async doctor() {
    const ok = (n, v) => console.log(v ? 'ok   ' : 'MISSING ', n, v || '');
    ok('Node 20 or newer', +process.versions.node.split('.')[0] >= 20 && process.versions.node);
    for (const [n, f] of [['ffmpeg', FFMPEG], ['ffprobe', FFPROBE]]) ok(n, (spawnSync(f, ['-version'], { encoding: 'utf8' }).stdout || '').split('\n')[0].slice(0, 40));
    for (const n of ['three', 'esbuild', 'puppeteer-core']) ok(n, [HERE, ROOT].some((d) => existsSync(join(d, 'node_modules', n))) && 'installed');
    ok('Chrome', findChrome());
    const s = await studio("import { open } from './engine/page.js'; open({}).then(({ C }) => { const g = C.r.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); window.chip = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; window.ready = true; }).catch((e) => { window.failed = String(e); });", 64, 64);
    const chip = await s.page.evaluate(() => window.chip);
    await s.close();
    ok('graphics chip', chip);
    if (/swiftshader|llvmpipe|software|basic render/i.test(chip)) console.log('WARNING  Chrome is drawing without a graphics chip. Sheets will work, a full film may take many hours.');
  },

  async inspect() {
    if (rest[0] && !CAST[rest[0]]) stop(`'${rest[0]}' is not a model in assets.json or cast.json`);
    const s = await studio(LOOK, 420, 420, rest[0] || '');
    try {
      for (const name of await s.page.evaluate(() => film.names)) {
        const r = await s.page.evaluate((n) => film.report(n), name);
        console.log(`\n${name}: ${r.rigged ? r.bones.length + ' bones, root ' + r.root : 'no skeleton (a prop: use S.many, or place it whole)'}, ${r.triangles.toLocaleString('en')} triangles in ${r.parts} parts, ${r.size.join(' x ')} units`);
        if (r.rigged) console.log('  bones:', r.bones.slice(0, 70).join(' ') + (r.bones.length > 70 ? ` … and ${r.bones.length - 70} more` : ''));
        const steady = {};
        for (const [c, m] of Object.entries(r.clips)) {
          console.log(`  clip '${c}': ${m.seconds} s. Swing in degrees: ${Object.entries(m.swing).map(([k, v]) => k + ' ' + v).join(', ') || 'no named parts'}.` + (m.beat.bone ? ` Beat: ${m.beat.bone} every ${m.beat.every} s, highest at ${m.beat.top}, lowest at ${m.beat.bottom}.` : ''));
          const note = (t) => console.log('    ! ' + t);
          for (const [p, lim, keep] of [['head', 40, 0.25], ['neck', 60, 0.25], ['spine', 70, 0.5], ['tail', 120, 0.5]]) if (m.swing[p] > lim) { steady[p] = keep; }
          if (m.swing.head > 40 || m.swing.neck > 60) note('the head is thrown about: living things keep it still. Try the "steady" below, and look at the sheet.');
          if (m.loopGap > 12) note(`the last pose is ${m.loopGap} degrees away from the first (${m.loopBone}): it will jump if the shot runs past ${m.seconds} s. Stay inside one run of it.`);
          if (m.walks > r.size[1] * 0.15) note(`the clip walks ${m.walks} units: this is taken out. Move the figure ${(m.walks / m.seconds).toFixed(2)} units a second, or its feet will slide.`);
        }
        const has = Object.keys(steady).length;
        if (has) console.log('  suggested in assets.json:  "steady": ' + JSON.stringify(steady));
        if (r.rigged && !Object.keys(r.clips).length) console.log('    ! a skeleton but no clips: borrow() one from a figure with the same bone names, or pose it with aim()');
        const list = [0, 1, 2, 3].map((v) => [v, Object.keys(r.clips)[0], 0]);
        for (const c of Object.keys(r.clips).slice(0, 4)) { for (let i = 0; i < 8; i++) list.push([9, c, i / 8, null]); if (has) for (let i = 0; i < 8; i++) list.push([9, c, i / 8, steady]); }
        await tiles(join(OUT, `inspect-${name}.jpg`), list, 4, ([v, c, k, st]) => s.draw((n, v, c, k, st) => film.picture(n, v, c, k, st === undefined ? undefined : st), name, v, c || null, k, st));
        console.log('  first row: front, its left side, back, above. The nose must point at you in the first picture: if not, set "yaw".' + (has ? ' Then each clip twice: as it came, and steadied.' : ' Then each clip.'));
      }
    } finally { await s.close(); }
    run.credits(rest[0]);
  },

  async sheet() {
    const [w, h] = sized(+opt.size || 640), s = await studio(PAGE, w, h);
    try {
      const all = await s.page.evaluate(() => film.order), n = +rest[1] || 8;
      for (const shot of !rest[0] || rest[0] === 'all' ? all : rest[0].split(',')) {
        const len = await s.page.evaluate((x) => film.len(x), shot), a = +opt.from || 0, b = +opt.to || len;
        await tiles(join(OUT, `sheet-${shot}.jpg`), Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 0.5)) / n), 4, (t) => frame(s, shot, t, +opt.samples || 4));
      }
    } finally { await s.close(); }
  },

  async strip() {
    const [w, h] = sized(+opt.size || 640), s = await studio(PAGE, w, h), [shot, t = 0, n = 8] = rest;
    try { await tiles(join(OUT, `strip-${shot}.jpg`), Array.from({ length: +n }, (_, i) => +t + i / CONFIG.fps), 4, (x) => frame(s, shot, x, +opt.samples || 6)); } finally { await s.close(); }
  },

  async still() {
    const [w, h] = sized(+opt.size || PW), s = await studio(PAGE, w, h), [shot, t = 0] = rest, out = opt.out || join(OUT, `still-${shot}.jpg`);
    try { mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, await frame(s, shot, +t, +opt.samples || CONFIG.samples)); console.log(relative(process.cwd(), out), took()); } finally { await s.close(); }
  },

  async film() {
    mkdirSync(SHOTS, { recursive: true });
    const fps = CONFIG.fps, s = await studio(PAGE, PW, PH), plan = await s.page.evaluate((f) => film.plan(f), fps);
    try {
      // A shot is drawn again only if its own code, the engine, the models or the settings changed
      const code = await bundle("export * from './shots.js'; export * from './engine/world.js'; export * from './engine/camera.js'; export const cast = CASTJSON;"), files = Object.values(CAST).map((c) => { const f = resolve(ROOT, c.file); return existsSync(f) ? statSync(f).size + ':' + statSync(f).mtimeMs : ''; }).join();
      const { shots, looks } = splitShots(code), key = (n) => createHash('sha1').update([looks, shots[n] ?? code, files, PW, PH, fps, CONFIG.samples, CONFIG.ground].join('|')).digest('hex');
      const todo = [...new Set(plan.order)].filter((n) => !(existsSync(join(SHOTS, n + '.mp4')) && existsSync(join(SHOTS, n + '.key')) && readFileSync(join(SHOTS, n + '.key'), 'utf8') === key(n)));
      console.log(`${plan.order.length} shots, ${plan.starts.end.toFixed(1)} s. To draw: ${todo.join(', ') || 'nothing'}`);
      let total = 0, drawn = 0;
      const lens = {};
      for (const n of todo) total += lens[n] = Math.round((await s.page.evaluate((x) => film.len(x), n)) * fps);
      const began = Date.now();
      for (const n of todo) {
        const part = join(SHOTS, n + '.part.mp4'), e = ffmpeg(['-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '12', '-preset', 'fast', '-pix_fmt', 'yuv420p', part], true);
        for (let i = 0; i < lens[n]; i++) {
          await e.put(await frame(s, n, i / fps, CONFIG.samples));
          if (++drawn % (fps * 2) === 0) { const each = (Date.now() - began) / drawn / 1000; console.log(`${n}: ${drawn} of ${total} frames, ${each.toFixed(1)} s each, about ${Math.ceil(((total - drawn) * each) / 60)} min left`); }
        }
        await e.end();
        renameSync(part, join(SHOTS, n + '.mp4'));
        writeFileSync(join(SHOTS, n + '.key'), key(n));
        const black = [...report(join(SHOTS, n + '.mp4'), ['-vf', 'blackdetect=d=0.1:pix_th=0.02:pic_th=0.99']).matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)];
        if (black.length) console.log(`! ${n} is black ${black.map((b) => `from ${(+b[1]).toFixed(1)} to ${(+b[2]).toFixed(1)} s`).join(', ')}. Fine for a fade, otherwise delete out/shots/${n}.key and look at a sheet.`);
      }
      s.take = async (b) => writeFileSync(join(OUT, 'score.pcm'), b);
      await s.page.evaluate((f) => film.sound(f), fps);
      await words(s.page, plan);
    } finally { await s.close(); }
    await join_(plan);
    await run.check();
  },

  async check() {
    const f = rest[0] || opt.out || join(OUT, 'film.mp4');
    if (!existsSync(f)) stop(f + ' does not exist yet');
    const [w, h] = probe(f, ['-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0']).split(','), len = +probe(f, ['-show_entries', 'format=duration', '-of', 'csv=p=0']);
    console.log(`\n${relative(process.cwd(), f)}: ${w} x ${h}, ${len.toFixed(1)} s, ${(statSync(f).size / 1048576).toFixed(0)} MB`);
    // Look inside the letterbox bars only, or a black picture with a caption hides from the test
    const k = w / PW, ph = Math.min(+h, even(PH * k)), crop = `crop=${w}:${even(ph * 0.72)}:0:${even((h - ph) / 2 + ph * 0.04)}`;
    const pic = report(f, ['-an', '-vf', `${crop},blackdetect=d=0.1:pix_th=0.03:pic_th=0.98,freezedetect=n=-55dB:d=0.8`]), sound = report(f, ['-vn', '-af', 'ebur128=peak=true']);
    const black = [...pic.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => `${(+m[1]).toFixed(1)}-${(+m[2]).toFixed(1)} s`), still = [...pic.matchAll(/freeze_start: ([\d.]+)/g)].map((m) => (+m[1]).toFixed(1) + ' s');
    console.log(black.length ? '! black: ' + black.join(', ') : 'ok   no black passages');
    console.log(still.length ? '! nothing moves from: ' + still.join(', ') : 'ok   no frozen passages');
    const loud = sound.slice(sound.lastIndexOf('Summary')), I = /I:\s+(-?[\d.]+) LUFS/.exec(loud)?.[1], P = /Peak:\s+(-?[\d.]+) dBFS/.exec(loud)?.[1];
    console.log(I ? `${Math.abs(I - CONFIG.loudness) < 1.6 && P < 0 ? 'ok  ' : '!'} sound: ${I} LUFS (aimed at ${CONFIG.loudness}), peak ${P} dB` : '! no sound');
    const n = Math.min(40, Math.max(12, Math.round(len / 2)));
    await ffmpeg(['-i', f, '-vf', `fps=${(n / len).toFixed(5)},scale=480:-2,tile=4x${Math.ceil(n / 4)}:padding=4`, '-frames:v', '1', '-q:v', '3', join(OUT, 'film-sheet.jpg')]).done;
    console.log(relative(process.cwd(), join(OUT, 'film-sheet.jpg')), 'shows the whole film: look at it before calling it finished');
    run.credits();
  },

  credits(only) {
    const l = Object.entries(CAST).filter(([n]) => !only || n === only);
    if (!l.length) return;
    console.log('\nModels');
    for (const [n, c] of l) {
      const lic = c.licence || c.license || '';
      console.log(`  ${n}: ${c.credit || 'maker not written down'}, ${lic || 'licence not written down'}${c.source ? ', ' + c.source : ''}`);
      if (!lic) console.log('    ! write "credit", "licence" and "source" in cast.json before the film is shown to anyone');
      if (/NC|non.?commercial/i.test(lic)) console.log('    ! not for commercial use: a trailer for something you sell is commercial');
      if (/ND|no.?deriv/i.test(lic)) console.log('    ! no derivatives: new light, movement or stone skin may not be allowed');
      if (/editorial/i.test(lic)) console.log('    ! editorial only: not for a game or its trailer');
    }
  },
};

/** Splits the bundled code into the text of each shot and everything else, to know which shots a change touches. */
function splitShots(code) {
  const i = code.search(/\bSHOTS\d* = \{/), shots = {};
  if (i < 0) return { shots, looks: code };
  let d = 0, j = code.indexOf('{', i), from = j + 1, end = code.length, str = null;
  const parts = [];
  for (let k = j; k < code.length; k++) {
    const c = code[k];
    if (str) { if (c === '\\') k++; else if (c === str) str = null; continue; }
    if (c === '/' && code[k + 1] === '/') { k = code.indexOf('\n', k); continue; }
    if (c === '"' || c === "'" || c === '`') { str = c; continue; }
    if ('{[('.includes(c)) d++;
    if ('}])'.includes(c) && --d === 0) { parts.push(code.slice(from, k)); end = k; break; }
    if (c === ',' && d === 1) { parts.push(code.slice(from, k)); from = k + 1; }
  }
  for (const p of parts) { const n = /^\s*(?:\/\/[^\n]*\n\s*)*["']?([\w$-]+)["']?\s*:/.exec(p)?.[1]; if (n) shots[n] = p; }
  return { shots, looks: (code.slice(0, i) + code.slice(end)).replace(/\bORDER\d* = \[[^\]]*\]/, '') };
}
/** Lets Chrome end by itself: killing it on Windows prints a page of errors that mean nothing. */
async function quit(browser) { const gone = new Promise((k) => browser.process()?.once('exit', k)); try { (await browser.target().createCDPSession()).send('Browser.close').catch(() => {}); } catch { /* it is gone already */ } if (!(await Promise.race([gone.then(() => 1), new Promise((k) => setTimeout(k, 5000))]))) await browser.close().catch(() => {}); }
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** Captions and title as clear pictures the size of the video. */
async function words(page, plan) {
  const { width: W, height: H } = CONFIG, S = { font: 'Georgia, "Times New Roman", serif', titleFont: '', size: Math.min(W * 0.0245, H * 0.044), titleSize: W * 0.12, colour: '#fff3df', titleColour: '#ffe9c4', glow: '#000', ...CONFIG.words }, bar = (H - (PH * W) / PW) / 2;
  const face = (f, n) => (f && /\.(woff2?|ttf|otf)$/i.test(f) ? `@font-face{font-family:${n};src:url(data:font/${extname(f).slice(1)};base64,${readFileSync(resolve(HERE, f), 'base64')})}` : ''), name = (f, n) => (face(f, n) ? n : f), tf = S.titleFont || S.font;
  await page.setViewport({ width: W, height: H });
  const shot = async (html, file) => { await page.setContent(`<style>${face(S.font, 'words')}${face(tf, 'title')}*{margin:0}body{width:${W}px;height:${H}px;position:relative;overflow:hidden;text-align:center}.w{position:absolute;left:10%;right:10%;bottom:${bar + H * 0.036}px;font:${S.size}px/1.25 ${name(S.font, 'words')};color:${S.colour};text-shadow:0 0 5px #000c,0 2px 22px #000d,0 0 60px #0009}.t{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:${S.titleSize}px/1.05 ${name(tf, 'title')};color:${S.titleColour};white-space:nowrap;text-shadow:0 0 ${W * 0.015}px ${S.glow},0 0 ${W * 0.06}px ${S.glow}}</style>${html}`); await page.evaluate(async (most) => { await document.fonts.ready; const t = document.querySelector('.t'), w = t?.firstElementChild.getBoundingClientRect().width; if (w > most) t.style.fontSize = (parseFloat(getComputedStyle(t).fontSize) * most) / w + 'px'; }, W * 0.86); await page.screenshot({ path: file, omitBackground: true }); };
  for (const [i, w] of plan.words.entries()) await shot(`<div class="w">${esc(w[3])}</div>`, join(OUT, `words-${i}.png`));
  if (plan.title) await shot(`<div class="t"><span>${esc(plan.title[3]).replace(/\n/g, '<br>')}</span></div>`, join(OUT, 'title.png'));
}
async function join_(plan) {
  const { width: W, height: H, fps } = CONFIG, out = opt.out || join(OUT, 'film.mp4'), list = join(OUT, 'list.txt'), q = plan.starts, at = (s, d) => { if (!(s in q)) stop(`The words or sounds name a shot '${s}' that is not in ORDER`); return q[s] + d; };
  writeFileSync(list, plan.order.map((n) => `file 'shots/${n}.mp4'`).join('\n'));
  const lines = plan.words.map(([s, d, l], i) => [at(s, d), l, `words-${i}.png`, 0.45]);
  if (plan.title) lines.push([at(plan.title[0], plan.title[1]), plan.title[2], 'title.png', 0.7]);
  const inputs = ['-f', 'concat', '-safe', '0', '-i', list, '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', join(OUT, 'score.pcm')];
  let v = `[0:v]setpts=PTS-STARTPTS,scale=${W}:-2,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2[v0]`, n = 2;
  lines.forEach(([a, l, f, d], i) => { inputs.push('-loop', '1', '-framerate', String(fps), '-t', String(l), '-i', join(OUT, f)); v += `;[${n++}:v]format=rgba,fade=in:st=0:d=${d}:alpha=1,fade=out:st=${Math.max(0, l - d).toFixed(2)}:d=${d}:alpha=1,setpts=PTS+${a.toFixed(3)}/TB[w${i}];[v${i}][w${i}]overlay=eof_action=pass[v${i + 1}]`; });
  let a = '', mixed = '[1:a]';
  plan.audio.forEach((x, i) => { const f = resolve(HERE, x.file); if (!existsSync(f)) stop('No sound file ' + f); inputs.push('-i', f); const ms = Math.round(at(x.shot, x.at || 0) * 1000); a += `;[${n++}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${x.volume ?? 1},adelay=${ms}|${ms}[a${i}]`; mixed += `[a${i}]`; });
  a += plan.audio.length ? `;${mixed}amix=inputs=${plan.audio.length + 1}:normalize=0:duration=first[mix]` : ';[1:a]anull[mix]';
  a += `;[mix]loudnorm=I=${CONFIG.loudness}:TP=-1.5:LRA=14,aresample=48000[a]`;
  mkdirSync(dirname(resolve(out)), { recursive: true });
  await ffmpeg([...inputs, '-filter_complex', `${v};[v${lines.length}]format=yuv420p[v]${a}`, '-map', '[v]', '-map', '[a]', '-r', String(fps), '-c:v', 'libx264', '-preset', 'slow', '-crf', String(CONFIG.crf), '-c:a', 'aac', '-b:a', '224k', '-movflags', '+faststart', '-t', String(q.end), out]).done;
  rmSync(join(OUT, 'score.pcm'), { force: true });
  console.log('finished', relative(process.cwd(), out), took());
}

try {
  if (!run[mode]) stop(`No command '${mode}'. Try: node film.js help`);
  await run[mode](...(mode === 'credits' ? [rest[0]] : []));
  process.exit(0);
} catch (e) { console.error(e.plain ? e.message : e.stack || e); process.exit(1); }
