// Boot: loader -> title -> game loop.
import { mountScreen, render, setAfterRender } from './gfx/screen.ts';
import { mountPixi, renderPixi, sleepPixi } from './gfx/pixi-layer.ts';
import { mount3D, drew3DThisFrame } from './gfx/world-3d.ts';
import { buildTileset, tileCanvas, TILE_INFO, collAt } from './gfx/tiles.ts';
import { validateSave } from './save/validate.ts';
import { buildAllSprites, creatureSprite } from './gfx/creatures.ts';
import { DEX_ORDER } from './data/species.ts';
import { pamperoFrame } from './gfx/pampero.ts';
import { charSprite, LOOKS } from './gfx/characters.ts';
import { pollGamepads, input, keyName } from './core/input.ts';
import { initAudio, setVolumes, sfx } from './core/audio.ts';
import { h, nextFrame, viewTransition, wait } from './core/util.ts';
import { mountUI, say, closeDialog, fadeIn, fadeOut, uiRoot, toast } from './game/ui.ts';
import { state, setState, newState, settings, badgeCount } from './game/state.ts';
import { loadMap, resetWorld, updateWorld, worldState, runScript, solidAt, poisonTick, quickToggleBike, useQuickRod, isRidingBike, api as scriptApi } from './game/world.ts';
import { SCRIPTS } from './data/story.ts';
import { startTitle, playCinematic, newGameIntro, credits, titleRenderer } from './game/scenes.ts';
import * as menus from './game/menus.ts';
import * as battle from './game/battle-scene.ts';
import { openOptions, openMap, openBag, openParty, openDex, openFogMeter, openJournal, openFlight, openCard, openSummary, setSessionExitHandler, type SessionExitKind } from './game/menus.ts';
import { createCreature } from './game/creature.ts';
import { mountHud, updateHud, flashSaved } from './game/hud.ts';
import { mountSidebar, updateSidebar } from './game/sidebar.ts';
import { VERSION } from './version.ts';
import { mountFitText } from './core/fit-text.ts';
import { MAPS } from './data/maps.ts';
import { initSaves, listSaves, loadGame, saveGame, getBuildHash, setSaveBackend, isCloud, localSavesToMigrate, migrateLocalToCloud, deleteSave, cachedSaves } from './save/index.ts';
import { authScreen, savesHub, confirmModal, accountLayerOpen } from './game/account-screens.ts';
import { currentUser, signIn, signUp, signOut, clearSession, AuthError } from './save/auth.ts';
import { installErrorCapture, setContext, mountDebugPanel, log } from './core/debuglog.ts';
import { SAVE_CONFIG } from './save/config.ts';
import { mountTouchPad, TOUCH } from './core/touchpad.ts';
import { mountFullscreen } from './core/fullscreen.ts';
import { mountPerf, perfTick } from './core/perf.ts';
import { advanceClock } from './game/calendar.ts';
import { PROBE } from './data/map-probe.ts';

const $ = (s) => document.querySelector(s);
let mode = 'loading';
let qaHeadless = false; // QA builds: the bug bot (tools/bug-bot) turns drawing off, it only reads the game state
/* global __QA__ */
if (typeof __QA__ !== 'undefined' && __QA__) window.__qa = { MAPS, validateSave, tileCanvas, titleRenderer, keys: DEX_ORDER, pamperoFrame, creatureSprite, updateWorld, poisonTick, charSprite, newState, setState, input, SCRIPTS, scriptApi, menus, battle, loadMap, worldState, state, runScript, say, setFlag: (k) => (state().flags[k] = true), createCreature, saveGame, addMon: (sp, lv) => state().party.push(createCreature(sp, lv)), enterGame: () => enterGame(), newGameIntro, bot: { solidAt, TILE_INFO, collAt, inBattle: battle.inBattle, mode: () => mode, headless: (v) => (qaHeadless = !!v) } };

// ---------------------------------------------------------------- bug log
installErrorCapture();
setContext(() => {
  const S = state();
  const m = worldState.map?.id;
  const p = worldState.player;
  return {
    mode,
    where: m ? `${m} (${p?.x},${p?.y})` : mode,
    party: S?.party.map((c) => `${c.species} nv${c.level} ${c.hp}PS`) ?? [],
    badges: S ? badgeCount() : 0,
    playtime: S ? Math.round(S.stats.playtime) : 0,
  };
});

// iOS reloads a tab whose content process it killed (out of memory) without any error or pagehide, and the
// player just sees the game load again. A marker in sessionStorage survives that reload and is cleared on a
// normal exit, so the bug log (uploaded with the others) says where it happened: map, battle, open panels.
const ALIVE = 'pokeuy:alive';
try {
  const prev = sessionStorage.getItem(ALIVE);
  sessionStorage.removeItem(ALIVE);
  if (prev) log('warn', 'El navegador recargó la página en medio de la partida (probable falta de memoria)', prev);
} catch { /* storage blocked */ }
setInterval(() => {
  if (mode !== 'game') return;
  try {
    const panels = [...document.querySelectorAll('#ui > .panel, #ui > .menu')].map((e) => e.className).join(' | ');
    sessionStorage.setItem(ALIVE, JSON.stringify({ t: new Date().toISOString(), where: worldState.map?.id ?? '', battle: battle.inBattle(), panels }));
  } catch { /* storage full or blocked */ }
}, 1500);
addEventListener('pagehide', () => { try { sessionStorage.removeItem(ALIVE); } catch { /* */ } });

// ---------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); // schedule first so one error never freezes the game
  const raw = now - last;
  const dt = Math.min(50, raw);
  last = now;
  perfTick(now, raw);
  pollGamepads();
  if (mode === 'game') {
    updateWorld(dt, now);
    const S = state();
    if (S) S.stats.playtime += dt / 1000;
    advanceClock(dt);
  }
  if (qaHeadless) return;
  // phones: the on-screen pad only shows while walking the world (hidden on intro, title, login, save slots and in battles)
  const padOff = mode !== 'game' || battle.inBattle();
  document.body.classList.toggle('gb-off', padOff);
  // pre-game panels (options, sound, controls) and the credits still need a few buttons: show only D-pad, Z and X there
  document.body.classList.toggle('gb-mini', padOff && mode !== 'game' && !battle.inBattle()
    && (!!document.querySelector('.panel:not(.panel-name):not(.panel-qty)') || document.body.classList.contains('gb-credits')));
  updateHud(now);
  updateSidebar(now, mode === 'game');
  // The login and save-slot screens cover the title: its last frame stays under them instead of being redrawn.
  if (mode === 'title' && accountLayerOpen()) return;
  render(now);
}

// ---------------------------------------------------------------- loader
async function boot() {
  mountScreen($('#view'));
  const pixiOk = await mountPixi($('#view'), $('#screen'));
  const has3D = mount3D($('#screen'));
  // El mundo y los combates se dibujan en 3D: se ve su canvas con el 2D transparente encima; en menús, título y escenas sigue Pixi.
  setAfterRender(() => {
    const on = has3D && drew3DThisFrame(performance.now());
    $('#screen').classList.toggle('three-on', on);
    if (!on && pixiOk) renderPixi();
    else if (on && pixiOk) sleepPixi();
  });
  mountUI($('#ui'));
  mountFitText();
  mountSidebar($('#stage'), {
    menu: null,
    journal: () => runScript(() => openJournal()),
    bag: () => runScript(() => openBag({ mode: 'field' })),
    party: () => runScript(() => openParty({ mode: 'field' })),
    dex: () => runScript(() => openDex()),
    bike: () => quickToggleBike(),
    fly: () => runScript(() => openFlight()),
    rod: () => { void runScript(() => useQuickRod()); },
    isRiding: () => isRidingBike(),
    map: () => runScript(() => openMap()),
    options: () => runScript(() => openOptions()),
    fog: () => runScript(() => openFogMeter()),
    card: () => runScript(() => openCard()),
    summary: (i) => runScript(() => openSummary(i)),
  });
  mountHud({
    screen: $('#screen'),
    game: () => mode === 'game',
    openSettings: () => runScript(() => openOptions()),
    openMap: () => runScript(() => openMap()),
    openJournal: () => runScript(() => openJournal()),
    openDex: () => runScript(() => openDex()),
    openParty: () => runScript(() => openParty({ mode: 'field' })),
    openBag: () => runScript(() => openBag({ mode: 'field' })),
    toggleBike: () => quickToggleBike(),
    openFlight: () => runScript(() => openFlight()),
    useRod: () => { void runScript(() => useQuickRod()); },
    isRiding: () => isRidingBike(),
  });
  setSessionExitHandler((kind) => { void leaveGame(kind); });
  mountDebugPanel({ blockInput: () => input.push(() => {}), getBuild: getBuildHash });
  mountFullscreen();
  // Phones and tablets get an on-screen pad built like a handheld console (landscape); a hint asks to rotate in portrait.
  mountTouchPad();
  mountPerf();
  setVolumes(settings);
  requestAnimationFrame(frame);

  const loader = $('#loader');
  const label = $('#loader-label');
  const setP = (p, msg?) => {
    loader.style.setProperty('--p', p.toFixed(3)); // arma el logo de Zernux (control + nombre)
    $('#loader-pct').textContent = `${Math.round(p * 100)}%`;
    if (msg) label.textContent = msg;
  };
  const steps: [string, (sub?: (p: number) => void) => Promise<any>][] = [
    ['Calentando el agua…', async () => {
      await Promise.race([
        Promise.all([document.fonts?.load('16px "Press Start 2P"'), document.fonts?.load('16px "Pixelify Sans"')]),
        wait(2500),
      ]).catch(() => {});
    }],
    ['Armando la montañita…', async (sub) => buildTileset(sub)],
    ['Dejando hinchar la yerba…', async (sub) => {
      const looks = Object.keys(LOOKS);
      looks.forEach((l, i) => { for (const d of ['down', 'up', 'left', 'right']) for (const f of [0, 1, 2, 3]) charSprite(l, d, f); sub((i + 1) / looks.length); });
    }],
    ['Cebando el primer mate…', async (sub) => {
      // chunked so the bar keeps moving
      let done = 0;
      await new Promise<void>((res) => {
        buildAllSprites((p) => { done = p; sub(p); });
        res();
      });
      return done;
    }],
    ['Pasando el termo…', async () => { await initSaves(); }],
  ];
  for (let i = 0; i < steps.length; i++) {
    const [msg, fn] = steps[i];
    setP(i / steps.length, msg);
    await nextFrame();
    const t0 = performance.now();
    await fn((p) => setP((i + p) / steps.length));
    // Fake loading: every step lasts at least LOADER_STEP_MS and the bar fills smoothly.
    let el;
    while ((el = performance.now() - t0) < LOADER_STEP_MS) {
      setP((i + Math.min(1, el / LOADER_STEP_MS)) / steps.length);
      await nextFrame();
    }
    setP((i + 1) / steps.length);
    await nextFrame();
  }
  setP(1, '¡Listo para tomar!');
  loader.classList.add('done');
  await wait(500);
  const start = $('#loader-start');
  start.hidden = false;
  start.focus();
  await new Promise<void>((res) => {
    const go = () => {
      removeEventListener('keydown', go);
      start.removeEventListener('click', go);
      res();
    };
    start.addEventListener('click', go);
    addEventListener('keydown', go);
  });
  initAudio();
  sfx('confirm');
  await viewTransition(() => { $('#loader').hidden = true; });
  input.clear();
  mode = 'title';
  if (PROBE && MAPS[PROBE.map]) { await startProbe(); return; } // «Probar en el juego» del editor de mapas
  await playCinematic(); // the intro opens the game (B skips it)
  input.clear();
  startTitle();
  await fadeIn(300);
  await titleScreen();
}

// ---------------------------------------------------------------- title
const LOADER_STEP_MS = 900;

async function titleScreen() {
  mode = 'title';
  startTitle();
  const touch = matchMedia(TOUCH).matches;
  const press = h('button', { class: 'title-press', type: 'button', tabindex: '-1' },
    touch ? h('span', { class: 'title-tap', 'aria-hidden': 'true' }) : h('kbd', { text: 'Enter' }),
    h('span', { text: touch ? 'Tocá para empezar' : 'Presioná Enter para empezar' }));
  const ui = h('div', { class: 'title-ui' },
    h('div', { class: 'title-logo' },
      h('div', { class: 'title-mark', 'aria-hidden': 'true' }, h('b')),
      h('h1', { text: 'Poke Uruguay' }),
      h('p', { text: 'La tierra de los charrúas' })),
    press,
    h('div', { class: 'title-foot' }, h('span', { text: 'Zernux' }), h('span', { text: `Versión ${VERSION}` })));
  (document.querySelector('#screen') ?? uiRoot()).append(ui); // the whole 1920x1080 stage, not the centred UI column
  requestAnimationFrame(() => ui.classList.add('is-in'));
  ui.addEventListener('click', () => input.press('a')); // a tap or click anywhere starts
  await input.waitFor(['a', 'start']);
  ui.classList.add('is-out');
  setTimeout(() => ui.remove(), 300);
  sfx('confirm');
  await titleLoop({ openAuth: SAVE_CONFIG.backend === 'supabase' && !currentUser() });
}

async function titleLoop({ notice = '', openAuth = false }: { notice?: string; openAuth?: boolean } = {}) {
  if (openAuth && SAVE_CONFIG.backend === 'supabase') notice = await accountMenu(notice);
  while (true) {
    const act = await savesHub({
      slots: SAVE_CONFIG.slots,
      account: currentUser(),
      cloud: isCloud(),
      canLogin: SAVE_CONFIG.backend === 'supabase',
      load: () => listSaves(),
      cached: cachedSaves(),
      remove: (slot) => deleteSave(slot),
      notice,
      version: VERSION,
    });
    notice = '';
    if (act.type === 'expired') {
      // The server no longer accepts this session: sign in again instead of
      // showing an empty list that looks like lost progress.
      clearSession();
      setSaveBackend('local');
      notice = await accountMenu('Tu sesión venció. Volvé a iniciar sesión.');
    } else if (act.type === 'logout') { await signOut(); setSaveBackend('local'); notice = await accountMenu(); }
    else if (act.type === 'login') notice = await accountMenu();
    else if (act.type === 'options') await openOptions();
    else if (act.type === 'credits') { await credits(); await fadeIn(300); startTitle(); }
    else if (act.type === 'load') { if (await continueGame(act.save)) return; }
    else if (act.type === 'new') { if (await startNewGame(act.slot)) return; }
  }
}

async function leaveGame(kind: SessionExitKind) {
  await fadeOut(250);
  resetWorld();
  setState(null);
  lastSaved = '';
  saveFailedAt = 0;
  retryAt = 0;
  mode = 'title';
  startTitle();
  await fadeIn(300);
  if (kind === 'logout' || kind === 'switch') {
    await signOut();
    setSaveBackend('local');
    await titleLoop({
      notice: kind === 'switch' ? 'Entrá con otra cuenta.' : 'Cerraste sesión.',
      openAuth: true,
    });
  } else if (kind === 'login') {
    await titleLoop({ openAuth: true });
  } else {
    await titleLoop({ openAuth: false });
  }
}

// ---------------------------------------------------------------- account
// Username + password. Cloud saves follow the player across devices; "sin cuenta"
// keeps the old behaviour (saves stay in this browser). Returns a line for the
// save screen's banner.
async function accountMenu(notice = '') {
  const res = await authScreen({ notice, signIn, signUp });
  if (res.kind === 'local') {
    setSaveBackend('local');
    return 'Jugás sin cuenta: las partidas quedan solo en este dispositivo. Podés iniciar sesión cuando quieras.';
  }
  setSaveBackend('cloud');
  const hello = res.created ? `¡Cuenta creada, ${res.username}! Tu progreso se guarda online.` : `¡Hola de nuevo, ${res.username}!`;
  const moved = await offerMigration();
  return moved ? `${hello} ${moved}` : hello;
}

async function offerMigration() {
  const pending = await localSavesToMigrate().catch(() => []);
  if (!pending.length) return '';
  const n = pending.length;
  const host = h('div', { class: 'acct acct-hub is-in' });
  document.querySelector('#screen').append(host);
  const pop = input.push(() => {});
  const ok = await confirmModal(host, {
    title: 'Partidas en este dispositivo',
    text: `Hay ${n} partida${n > 1 ? 's' : ''} guardada${n > 1 ? 's' : ''} solo en este navegador. ¿La${n > 1 ? 's' : ''} subo a tu cuenta? Se usan las mismas ranuras si están libres.`,
    ok: 'Subir a mi cuenta', cancel: 'Ahora no',
  });
  let out = '';
  if (ok) {
    const res = await migrateLocalToCloud();
    out = `Se subieron ${res.moved} partida${res.moved === 1 ? '' : 's'}.${res.failed.length ? ` ${res.failed.slice(0, 2).join(' ')}` : ''}`;
  }
  pop();
  host.remove();
  return out;
}

async function continueGame(save) {
  const res = await loadGame(save.slot);
  if (!res.ok) {
    sfx('bump');
    await say([res.reason, ...(res.errors ?? []).slice(0, 3).map((e) => `• ${e}`)]);
    return false;
  }
  setState(res.state);
  state().slot = save.slot;
  if (res.outdated) await say('Esta partida es de una versión anterior del juego. ¡Se adaptó sin problemas!');
  if (res.fromBackup) toast('Se cargó la copia guardada en este dispositivo, que tenía el progreso más reciente.', 5000);
  // Saves that went past the Anglo before the Medidor de Niebla existed get it by mail from Tabárez.
  const S = state();
  if (S.flags.anglo_pp && !S.flags.got_medidor) {
    S.flags.got_medidor = true;
    S.bag.medidor_niebla = 1;
    await say(['Llegó un paquete del Maestro Tabárez: un Medidor de Niebla.', 'Mide cuánta niebla del Equipo PP queda en Uruguay. Se ve en tu ficha, arriba a la izquierda.']);
  }
  await enterGame();
  return true;
}

/** New game in an empty slot picked on the save screen (autosave writes there). */
async function startNewGame(slot) {
  await fadeOut(300);
  newState({ name: 'Jugador', look: 'player_m' });
  state().slot = slot;
  await newGameIntro();
  loadMap('casa_jugador', 6, 5, 'down');
  mode = 'game';
  await fadeIn(500);
  worldState.scriptRunning = true;
  await say(['¡Hoy es el día! Vas a recibir tu primera criatura.', `Hablá con tu madre antes de salir. (${keyName('a')} para hablar · Enter para abrir el menú)`]);
  worldState.scriptRunning = false;
  return true;
}

/** Partida de prueba pedida por el editor de mapas (solo modo desarrollo): sin ranura, no se guarda nada. */
async function startProbe() {
  const { probeState } = await import('./game/devtools.ts');
  const map = MAPS[PROBE!.map];
  newState({ name: 'Jugador', look: 'player_m' });
  probeState(PROBE!.stop);
  const S = state();
  const x = Math.min(PROBE!.x, map.tiles[0].length - 1), y = Math.min(PROBE!.y, map.tiles.length - 1);
  S.pos = { map: PROBE!.map, x, y, dir: 'down' };
  S.lastHeal = { map: PROBE!.map, x, y };
  await fadeOut(100);
  loadMap(PROBE!.map, x, y, 'down');
  mode = 'game';
  await fadeIn(300);
  toast('Prueba del editor de mapas: esta partida no se guarda');
}

async function enterGame() {
  await fadeOut(250);
  const S = state();
  loadMap(S.pos.map, S.pos.x, S.pos.y, S.pos.dir);
  mode = 'game';
  await fadeIn(300);
}

// Autosave into the slot in use: every few seconds when something changed,
// and when the tab is hidden or closed.
let lastSaved = '';
let saveFailedAt = 0;
let retryAt = 0;
function autosave(force = false) {
  const S = state();
  if (mode !== 'game' || !S?.slot || worldState.scriptRunning || document.querySelector('.bhud')) return;
  const sig = `${S.pos.map}|${S.pos.x}|${S.pos.y}|${S.stats.steps}|${S.stats.battlesWon}|${S.party.length}|${Object.keys(S.flags).length}|${Math.floor(S.stats.playtime / 60)}`;
  // unchanged: skip, unless the last write failed and its retry time has come
  if (!force && sig === lastSaved && (!retryAt || Date.now() < retryAt)) return;
  lastSaved = sig;
  saveGame(S.slot, S).then(() => { flashSaved(); saveFailedAt = 0; retryAt = 0; }).catch((err) => {
    console.warn('Autoguardado falló:', err.message);
    // try again soon even if the player stands still
    retryAt = Date.now() + (err.transient ? 3000 : 20_000);
    if (err.transient) return;
    // Tell the player, at most once a minute, with the cause and whether the progress is safe.
    if (Date.now() - saveFailedAt > 60_000) {
      saveFailedAt = Date.now();
      const text = !isCloud() ? `No se pudo guardar la partida: ${err.message}`
        : err.backedUp ? `No se pudo guardar online (${err.message}). Tu progreso quedó guardado en este dispositivo y se reintenta solo.`
        : `No se pudo guardar online (${err.message}). Se reintenta solo.`;
      toast(text, 5000);
    }
  });
}
setInterval(autosave, 6000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') autosave(true); });
addEventListener('pagehide', () => autosave(true));

// Offline support when hosted on its own (https, top-level window).
if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window && document.querySelector('link[rel=manifest]')) {
  // When a new deploy takes over: reload right away outside a game; in the middle of a
  // game never (it used to reload while the player was healing, losing unsaved progress).
  // The running build keeps working and the new one loads next time the game opens.
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    if (mode !== 'game') { location.reload(); return; }
    autosave(true);
    toast('Hay una versión nueva del juego. Se aplica la próxima vez que lo abras.', 5000);
  });
  navigator.serviceWorker.register('./sw.ts').catch(() => {});
}

boot().catch((err) => {
  console.error(err);
  const label = $('#loader-label');
  if (label) label.textContent = `Error al cargar: ${err.message}`;
});

export { SAVE_CONFIG, closeDialog };
