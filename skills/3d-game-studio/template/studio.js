// The studio. Run it from the game's folder:
//   node studio.js doctor                       is everything installed?
//   node studio.js find "<words>" [--kind model|figure|sky|ground] [--in packs,polyhaven,ambientcg,sketchfab,polypizza]
//   node studio.js get <id> [--as name]         downloads it, makes it fit for a game, writes down the credit
//   node studio.js add <file> [--as name]       the same for a file you already have
//   node studio.js slim <name> [--tris n] [--tex n] [--clips a,b]
//   node studio.js inspect <name>               what a model holds and what is wrong with its movement, with pictures
//   node studio.js dev                          the game in the browser, reloaded at every change
//   node studio.js play [--minutes 4] [--seed 1] [--patience 60]  a robot plays the whole game: errors, where it got stuck, pictures, speed
//   node studio.js shot [--at 10,30,60]         large pictures of moments of that robot game
//   node studio.js build                        the finished game in dist/, ready for itch.io or any web host
//   node studio.js credits                      who made what, and which licences forbid selling
//   node studio.js film ...                     the trailer: "node studio.js film help"
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, watch, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
process.chdir(HERE);
const args = [], opt = {};
for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith('--')) opt[a.slice(2)] = process.argv[i + 1]?.startsWith('--') || i + 1 >= process.argv.length ? true : process.argv[++i]; else args.push(a); }
const [mode = 'help', ...rest] = args, stop = (m) => { throw Object.assign(new Error(m), { plain: true }); };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.hdr': 'application/octet-stream', '.mp4': 'video/mp4', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2' };

const settings = (small) => ({ entryPoints: ['src/game.js'], bundle: true, format: 'esm', target: 'es2022', outfile: small ? 'dist/game.js' : 'out/dev/game.js', minify: !!small, sourcemap: small ? false : 'inline', legalComments: small ? 'linked' : 'none', logLevel: 'silent' });
const compile = async (small) => (await import('esbuild')).build(settings(small)).catch((e) => stop('The game does not compile:\n' + e.errors.map((x) => `  ${x.location?.file || ''}:${x.location?.line || ''}  ${x.text}`).join('\n')));
const page = () => readFileSync('src/index.html', 'utf8');
/** Serves the game to this computer only. */
function serve(port, more = '') {
  const inside = (base, p) => { const f = resolve(base, '.' + p); return f.startsWith(resolve(base) + sep) ? f : null; }, open = new Set();
  const server = http.createServer(async (q, r) => {
    const p = decodeURIComponent(q.url.split('?')[0]);
    try {
      if (!/^(127\.0\.0\.1|localhost)(:|$)/.test(q.headers.host || '')) throw 0;
      if (p === '/live') { r.writeHead(200, { 'content-type': 'text/event-stream' }); open.add(r); q.on('close', () => open.delete(r)); return; }
      r.setHeader('cache-control', 'no-store');
      if (p === '/' || p === '/index.html') { r.setHeader('content-type', TYPES['.html']); return r.end(page() + more); }
      const f = p === '/game.js' ? 'out/dev/game.js' : p === '/assets.json' ? 'assets.json' : p.startsWith('/assets/') ? inside('assets', p.slice(7)) : null;
      if (!f) throw 0;
      const b = await readFile(f), range = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '');
      r.setHeader('content-type', TYPES[extname(f).toLowerCase()] || 'application/octet-stream');
      if (range) { const a = +range[1], z = Math.min(b.length - 1, +(range[2] || b.length - 1)); r.writeHead(206, { 'content-range': `bytes ${a}-${z}/${b.length}`, 'accept-ranges': 'bytes' }); return r.end(b.subarray(a, z + 1)); }
      r.end(b);
    } catch { r.statusCode = 404; r.end(); }
  });
  return new Promise((ok, no) => { server.on('error', (e) => no(e.code === 'EADDRINUSE' ? Object.assign(new Error(`Port ${port} is taken: add --port ${port + 1}`), { plain: true }) : e)); server.listen(port, '127.0.0.1', () => ok({ server, port: server.address().port, tell: (m) => open.forEach((r) => r.write(`data: ${m}\n\n`)) })); });
}
function findChrome() {
  const l = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', (process.env.LOCALAPPDATA || '') + '/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium'];
  return l.find((f) => f && existsSync(f)) || stop('Chrome was not found. Install it, or set CHROME to the path of Chrome, Edge or Chromium.');
}
/** Lets Chrome end by itself: killing it on Windows prints a page of errors that mean nothing. */
async function quit(browser) { const gone = new Promise((k) => browser.process()?.once('exit', k)); try { (await browser.target().createCDPSession()).send('Browser.close').catch(() => {}); } catch { /* it is gone already */ } if (!(await Promise.race([gone.then(() => 1), new Promise((k) => setTimeout(k, 5000))]))) await browser.close().catch(() => {}); }
/** The game in a hidden Chrome, with its clock in our hands. */
async function robot(w, h) {
  await compile();
  const s = await serve(0), { default: puppeteer } = await import('puppeteer-core'), angle = { win32: ['--use-angle=d3d11'], darwin: ['--use-angle=metal'] }[process.platform] || [];
  const browser = await puppeteer.launch({ executablePath: findChrome(), headless: true, protocolTimeout: 600000, args: ['--mute-audio', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-domain-blocking-for-3d-apis', `--window-size=${w},${h}`, ...angle] });
  const p = await browser.newPage(), said = [], note = (t) => { if (!said.includes(t) && said.length < 12) said.push(t); };
  await p.setViewport({ width: w, height: h });
  p.on('pageerror', (e) => note('ERROR ' + String(e.stack || e).slice(0, 600)));
  p.on('console', (m) => { if (['error', 'warn'].includes(m.type()) && !/GPU stall|favicon/.test(m.text())) note(m.type() + ' ' + m.text().slice(0, 500)); });
  const close = async () => { await quit(browser); s.server.close(); };
  try {
    await p.goto(`http://127.0.0.1:${s.port}/?robot=1&seed=${+opt.seed || 1}`);
    await p.waitForFunction('window.robot || window.failed', { timeout: 120000 }).catch(() => stop('The game did not start.\n' + said.join('\n')));
    const bad = await p.evaluate(() => window.failed);
    if (bad) stop(bad);
  } catch (e) { await close(); throw e; }
  return { p, said, close };
}

const run = {
  help() { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).slice(0, 13).map((l) => l.slice(3)).join('\n')); },
  async doctor() {
    const installed = (n) => { for (let d = HERE; ; d = dirname(d)) { if (existsSync(join(d, 'node_modules', n))) return true; if (d === dirname(d)) return false; } };
    const ok = (n, v) => console.log(v ? 'ok      ' : 'MISSING ', n, v || '');
    ok('Node 20 or newer', +process.versions.node.split('.')[0] >= 20 && process.versions.node);
    for (const n of ['three', 'esbuild', 'puppeteer-core', 'sharp', 'meshoptimizer', '@gltf-transform/core']) ok(n, installed(n) && 'installed');
    ok('Chrome', findChrome());
    const f = (spawnSync(process.env.FFMPEG || 'ffmpeg', ['-version'], { encoding: 'utf8' }).stdout || '').split('\n')[0].slice(0, 40);
    ok('ffmpeg', f || '');
    if (!f) console.log('         only the trailer needs it');
    console.log(process.env.SKETCHFAB_TOKEN ? 'ok       Sketchfab key' : '-        no SKETCHFAB_TOKEN: searching works, downloads from Sketchfab go through your browser and "add"');
  },
  async dev() {
    await compile();
    const s = await serve(+opt.port || 5173, '<script>new EventSource("/live").onmessage=()=>location.reload()</script>');
    console.log(`The game runs at http://localhost:${s.port}  (Ctrl+C stops it)`);
    let wait;
    for (const d of ['src', 'engine', 'assets']) if (existsSync(d)) watch(d, { recursive: true }, () => { clearTimeout(wait); wait = setTimeout(async () => { try { await compile(); s.tell('new'); console.log('reloaded', new Date().toLocaleTimeString()); } catch (e) { console.log(e.message); } }, 150); });
    await new Promise(() => {});
  },
  async build() {
    rmSync('dist', { recursive: true, force: true });
    mkdirSync('dist');
    await compile(true);
    writeFileSync('dist/index.html', page());
    const l = JSON.parse(readFileSync('assets.json', 'utf8')), code = readFileSync('dist/game.js', 'utf8'), used = {};
    let size = statSync('dist/game.js').size;
    for (const [n, a] of Object.entries(l)) {
      if (!new RegExp(`["'\`]${n}["'\`]|[{,]${n}:`).test(code)) { console.log(`left out: '${n}' is in assets.json, but the game never names it`); continue; }
      used[n] = a;
      for (const f of [a.file, a.sky, a.picture, a.ground, a.normal, a.sound, a.video]) if (f) { mkdirSync(dirname(join('dist', f)), { recursive: true }); cpSync(f, join('dist', f)); size += statSync(f).size; }
    }
    writeFileSync('dist/assets.json', JSON.stringify(used));
    console.log(`dist/ is ready: ${(size / 1048576).toFixed(1)} MB before compression. Put the content of the folder in a zip for itch.io ("This file will be played in the browser").`);
    if (size > 40e6) console.log('! That is a lot to wait for. "slim" the largest models.');
  },
  async play() {
    const { p, said, close } = await robot(960, 540), { default: sharp } = await import('sharp'), shots = [], most = (+opt.minutes || 5) * 60, t0 = Date.now();
    try {
      await p.evaluate(() => robot.menu());
      shots.push(await p.screenshot({ type: 'jpeg', quality: 80 }));
      await p.evaluate(() => robot.begin());
      const every = Math.max(4, most / 60);
      let r, last = -99, news = 0, said1 = 0; const patience = +opt.patience || 60;
      do {
        r = await p.evaluate((s) => robot.run(s), 2);
        if (r.time - last >= every) { last = r.time; await p.evaluate(() => robot.draw()); shots.push(await p.screenshot({ type: 'jpeg', quality: 80 })); }
      if (r.log.length !== said1) { said1 = r.log.length; news = r.time; }
      } while (!r.over && r.time < most && r.time - news < patience && Date.now() - t0 < 500000);
      if (r.over) { await p.evaluate(() => robot.run(2.5)); await p.evaluate(() => robot.draw()); shots.push(await p.screenshot({ type: 'jpeg', quality: 80 })); }
      const speed = await p.evaluate(() => robot.speed());
      mkdirSync('out', { recursive: true });
      const pick = shots.length <= 20 ? shots : [...Array(20)].map((_, i) => shots[Math.round((i * (shots.length - 1)) / 19)]), W = 480, H = 270;
      await sharp({ create: { width: W * 4, height: H * Math.ceil(pick.length / 4), channels: 3, background: '#111' } }).composite(await Promise.all(pick.map(async (b, i) => ({ input: await sharp(b).resize(W - 4, H - 4).toBuffer(), left: (i % 4) * W + 2, top: Math.floor(i / 4) * H + 2 })))).jpeg({ quality: 84 }).toFile('out/play.jpg');
      console.log(r.over ? `The robot ${r.over === 'won' ? 'WON' : 'LOST'} after ${Math.round(r.time)} s of play.` : `Not finished after ${Math.round(r.time)} s of play. The robot gave up because nothing new happened for a while, or time was up. Look at the last pictures: is the goal clear and reachable?`);
      for (const e of r.log) console.log(`  ${String(Math.round(e[0])).padStart(4)} s  ${e[1]}`);
      console.log(r.stuck.length ? '! stuck at ' + r.stuck.map((s) => `${Math.round(s[0])} s (${s.slice(1).map((x) => x.toFixed(0)).join(', ')})`).join('; ') : 'ok   never stuck');
      console.log(`${speed.ms < 16 ? 'ok  ' : '!'} one picture at 1280 x 720 takes ${speed.ms.toFixed(1)} ms on this computer (under 16 is 60 a second), ${speed.calls} draw calls, ${speed.triangles.toLocaleString('en')} triangles`);
      console.log(said.length ? '! the browser said:\n' + said.map((x) => '  ' + x).join('\n') : 'ok   no errors in the browser');
      console.log('out/play.jpg shows the game from the menu to the end: look at it');
    } finally { await close(); }
  },
  async shot() {
    const { p, said, close } = await robot(+opt.width || 1600, +opt.height || 900);
    try {
      mkdirSync('out', { recursive: true });
      await p.evaluate(() => robot.menu());
      await p.screenshot({ path: 'out/shot-menu.jpg', type: 'jpeg', quality: 90 });
      await p.evaluate(() => robot.begin());
      let now = 0;
      for (const at of String(opt.at || '3,12,30').split(',').map(Number)) { while (now < at) { const s = Math.min(2, at - now); await p.evaluate((x) => robot.run(x), s); now += s; } await p.evaluate(() => robot.draw()); const f = `out/shot-${at}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 90 }); console.log(f); }
      if (said.length) console.log(said.join('\n'));
    } finally { await close(); }
  },
  inspect() { if (!rest[0]) stop('Which model? node studio.js inspect <name>'); return run.film('inspect', rest[0]); },
  film(...a) { const more = a.length ? a : process.argv.slice(3); return new Promise((k) => spawn(process.execPath, ['film/film.js', ...more], { stdio: 'inherit' }).on('close', (c) => { process.exitCode = c; k(); })); },
};
try {
  const lib = ['find', 'get', 'add', 'slim', 'credits'].includes(mode) ? (await import('./tools/assets.js')).commands : null;
  if (!lib && !run[mode]) stop(`No command '${mode}'. Try: node studio.js help`);
  await (lib ? lib[mode](rest, opt) : run[mode]());
  process.exit();
} catch (e) { console.error(e.plain ? e.message : e.stack || e); process.exit(1); }
