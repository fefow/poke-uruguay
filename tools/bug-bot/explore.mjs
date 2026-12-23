// Bug bot: explores every map of the game in a headless browser and reports what looks broken.
//
//   pnpm bot  (or npm run bot, or node tools/bug-bot/explore.mjs)   all maps, 20 s each, profile "avanzado"
//   node tools/bug-bot/explore.mjs --maps colonia,lab  only those maps
//   node tools/bug-bot/explore.mjs --secs 8 --profile inicio --seed 7 --limit 30
//
// It builds a QA bundle (QA=1, exposes window.__qa), serves dist/ on a local port, opens it in Chromium with
// Playwright (a devDependency; a global install also works), turns the 3D view off (software WebGL is slow and
// the bot never looks at pixels) and runs tools/bug-bot/agent.js on each map. No screenshots are taken.
// Output: tools/bug-bot/out/report.json and report.md (the folder is git-ignored).
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'tools', 'bug-bot', 'out');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const SECS = Number(arg('secs', 20));
const SEED = Number(arg('seed', 1));
const PROFILE = arg('profile', 'avanzado');
const LIMIT = Number(arg('limit', 1e9));
const ONLY = arg('maps', '');
const TRACE = process.argv.includes('--trace'); // one line per second of what the bot sees, printed after each map
const NO_BUILD = process.argv.includes('--no-build');

function loadPlaywright() {
  // the project's own copy (devDependency, npm or pnpm install), else a global one (npm i -g / pnpm add -g)
  const req = createRequire(join(ROOT, 'package.json'));
  try { return req('playwright'); } catch { /* not installed in the project */ }
  for (const cmd of ['npm root -g', 'pnpm root -g']) {
    try { return req(join(execSync(cmd, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(), 'playwright')); } catch { /* next */ }
  }
  throw new Error('Falta Playwright: corré «pnpm install» (o «npm install») y después «pnpm exec playwright install chromium» (o «npx playwright install chromium»)');
}

if (!NO_BUILD || !existsSync(join(ROOT, 'dist', 'game.js'))) {
  console.log('· build QA…');
  execSync('node build.mjs', { cwd: ROOT, env: { ...process.env, QA: '1' }, stdio: 'ignore' });
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/json', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = join(ROOT, 'dist', path === '/' ? 'index.html' : path);
  try { const body = await readFile(file); res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }); res.end(body); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const URL_ = `http://127.0.0.1:${server.address().port}/`;

const { chromium } = loadPlaywright();
let browser = await chromium.launch();
const agentSrc = await readFile(join(ROOT, 'tools', 'bug-bot', 'agent.js'), 'utf8');
const WORKERS = Number(arg('workers', 3));

/** One browser tab with the game loaded and a bot-ready save. */
async function boot(w) {
  if (w.page) await w.page.close().catch(() => {});
  if (!browser.isConnected()) browser = await chromium.launch(); // a crashed browser takes every tab with it
  const page = (w.page = await browser.newPage({ viewport: { width: 960, height: 540 } }));
  await page.addInitScript(() => { try { localStorage.setItem('pu-vista-3d', '0'); localStorage.setItem('urumon:settings', JSON.stringify({ textSpeed: 3, battleSpeed: 6, music: 0, sfx: 0, ambient: 0, anims: false })); } catch { /* */ } });
  await page.addInitScript(agentSrc);
  page.on('crash', () => console.log('  (la pestaña se colgó: crash de Chromium)'));
  page.on('pageerror', (e) => w.errs.push({ kind: 'error', msg: String(e.message).slice(0, 300) }));
  page.on('console', (m) => { if (m.type() === 'error') w.errs.push({ kind: 'consola', msg: m.text().slice(0, 300) }); });
  await page.goto(URL_);
  await page.waitForSelector('#loader-start:not([hidden])', { timeout: 120000 });
  await page.keyboard.press('Enter');
  // the opening cinematic also runs in "title" mode: wait for the press-start screen, or the boot flow takes the game back
  await page.keyboard.press('KeyX'); // B skips the cinematic
  await page.waitForSelector('.title-press', { timeout: 90000 });
  await page.evaluate((profile) => {
    const qa = window.__qa;
    const S = qa.newState({ name: 'Bot', look: 'player_m' });
    qa.setState(S);
    const give = (k, n = 1) => (S.bag[k] = (S.bag[k] ?? 0) + n);
    for (const f of ['has_starter', 'starter_ceibito', 'met_prof', 'dex', 'dex_quest', 'got_carta']) S.flags[f] = true;
    give('uru_dex'); give('mate', 20); give('esfera', 20);
    if (profile === 'avanzado') {
      for (let i = 1; i <= 12; i++) S.flags[`badge${i}`] = true;
      for (const f of ['got_mapa', 'got_cana', 'got_cana2', 'got_cana3', 'got_vuelo', 'got_guantes', 'got_farol', 'got_machete', 'got_soga', 'got_canoa', 'got_bici', 'got_medidor']) S.flags[f] = true;
      for (const k of ['mapa_uruguay', 'cana_super', 'machete', 'canoa', 'guantes', 'soga', 'farol', 'bici', 'silbato', 'medidor_niebla']) give(k);
      S.party.push(qa.createCreature('ceibarbol', 70), qa.createCreature('lobomarino', 70), qa.createCreature('jotereal', 70)); // one starter line only
      for (const f of ['quebrada_clear', 'anglo_clear', 'represa_clear', 'torre_clear']) S.flags[f] = true;
    } else {
      S.party.push(qa.createCreature('ceibito', 8));
    }
    qa.menus.setSessionExitHandler(null); // no "Cuenta" entry: the bot must not log itself out to the title
    S.repel = 250; // wild battles only slow the walk down; trainers still fight
    qa.input.resetForTests();
    return qa.enterGame();
  }, PROFILE);
  await page.waitForFunction(() => window.__qa.bot.mode() === 'game', null, { timeout: 30000 });
  await page.evaluate(() => window.__qa.bot.headless(true)); // no drawing: 60 fps instead of ~12 with software WebGL
  await page.evaluate(() => { window.__base = JSON.stringify(window.__qa.state()); });
}

const probe = { errs: [] };
await boot(probe);
let maps = await probe.page.evaluate(() => Object.keys(window.__qa.MAPS));
await probe.page.close();
if (ONLY) maps = ONLY.split(',').filter((m) => maps.includes(m));
maps = maps.slice(0, LIMIT);
console.log(`· ${maps.length} mapas, ${SECS} s cada uno, perfil ${PROFILE}, ${WORKERS} pestañas`);

const results = [];
const t0 = Date.now();
let next = 0, done = 0;
async function worker() {
  const w = { errs: [] };
  await boot(w);
  while (next < maps.length) {
    const i = next++;
    const map = maps[i];
    w.errs = [];
    let r;
    try {
      await w.page.evaluate(() => { const S = JSON.parse(window.__base); window.__qa.setState(S); });
      r = await w.page.evaluate((o) => window.__bot.episode(o), { map, ms: SECS * 1000, seed: SEED + i, trace: TRACE });
    } catch (e) {
      r = { events: [{ kind: 'error', msg: `el bot no pudo seguir: ${String(e.message).split('\n')[0]}`, where: map }], visits: {}, steps: 0, maps: [], broken: true };
    }
    for (const c of w.errs) r.events.push({ ...c, where: `${map} (episodio)` });
    results[i] = { map, ...r };
    console.log(`${String(++done).padStart(3)}/${maps.length} ${map.padEnd(22)} pasos ${String(r.steps).padStart(4)} mapas ${r.maps.length} ${r.events.length ? `⚠ ${r.events.map((e) => e.kind).join(',')}` : ''}`);
    if (TRACE) { for (const l of r.trace ?? []) console.log(`      ${l}`); console.log(`      equipo: ${r.party?.join(', ')} · validación: ${(r.saveErrors ?? []).join(' / ')}`); }
    if (r.broken) {
      for (let k = 0; k < 3; k++) { try { await boot(w); break; } catch (e) { console.log(`  (no se pudo reiniciar la pestaña: ${String(e.message).split('\n')[0]})`); } }
    }
  }
  await w.page.close().catch(() => {});
}
await Promise.all([...Array(WORKERS)].map(worker));
await browser.close().catch(() => {});
server.close();

// ---- report
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, 'report.json'), JSON.stringify({ profile: PROFILE, secs: SECS, seed: SEED, results }, null, 1));
const byKind = {};
for (const r of results.filter(Boolean)) for (const e of r.events) (byKind[e.kind] ??= []).push({ map: r.map, ...e });
const seenMaps = new Set(results.flatMap((r) => r.maps));
const ORDER = ['error', 'consola', 'softlock', 'atrapado', 'fuera', 'guardado', 'solido', 'pared', 'sinentrada'];
const TITLE = { error: 'Errores', consola: 'Errores de consola', softlock: 'Softlocks (escena, menú o batalla que no termina)', atrapado: 'Jugador atrapado', fuera: 'Posición o modo inválido', guardado: 'La partida deja de validar', solido: 'Parado sobre un tile sólido', pared: 'Paredes invisibles (el mapa dice que se camina)', sinentrada: 'Mapas que el bot no pudo probar' };
let md = `# Bot explorador: reporte\n\nPerfil **${PROFILE}**, ${SECS} s por mapa, semilla ${SEED}. ${results.length} episodios, ${results.reduce((a, r) => a + r.steps, 0)} pasos, ${seenMaps.size} mapas pisados, ${Math.round((Date.now() - t0) / 1000)} s.\n`;
for (const k of ORDER) {
  const list = byKind[k];
  if (!list?.length) continue;
  md += `\n## ${TITLE[k]} (${list.length})\n\n`;
  for (const e of list) md += `- \`${e.where}\` ${e.msg}${e.text ? ` — «${e.text}»` : ''}${e.npcs?.length ? ` — al lado: ${e.npcs.join(', ')}` : ''}\n`;
}
if (!Object.keys(byKind).length) md += '\nSin hallazgos.\n';
await writeFile(join(OUT, 'report.md'), md);
console.log(`\n${md}`);
