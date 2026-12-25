// Overworld: map loading/linking, movement, NPCs, trainers, encounters,
// rendering and the script API used by story scripts.
import { applyPuzzle, plowStep, openedPuzzle, OPEN_STATE } from '../data/gym-puzzles.ts';
import { VIVERO } from '../data/gym-layouts.ts';
import { stairStepOk } from '../data/stairs.ts';
import { MAPS, OUTDOOR, INTERIOR, refGymOrder } from '../data/maps.ts';
import { SCRIPTS } from '../data/story.ts';
import { SPECIES } from '../data/species.ts';
import { encounterList, waterTable, tileBiome, parkZone } from '../data/encounters.ts';
import { badgeOf, STOPS, STOP_INDEX } from '../data/route.ts';
import { TYPES } from '../data/types.ts';
import { ITEMS, isKeyItem } from '../data/items.ts';
import { T, TILE_INFO, tileCanvas, topCanvas, collAt, groundUnder, groundFor, drawBuildingTrim, drawElevation, themeOf, tollBoardCanvas, TOLL_BOARD_H } from '../gfx/tiles.ts';
import { TOLL_ROOF, tollZone } from '../data/toll-chars.ts';
import { cellCanvas } from '../gfx/edges.ts';
import { charSprite, protestSprite, SIGN_ROWS, walkPose } from '../gfx/characters.ts';
import { creatureSprite, creatureIcon } from '../gfx/creatures.ts';
import { overworldCreature } from '../gfx/overworld-creatures.ts';
// the overworld draws the whole canvas (FW x FH fills the window), not only the 480x270 safe area
import { FW as W, FH as H, setRenderer, getRenderer, fullView, text as ctext } from '../gfx/screen.ts';
import { CONTEST_CITY, contestScore } from '../data/events.ts';
import { vignette, shadow, backdrop, mapGlow, motes, grade, weatherAt, rain, lightning } from '../gfx/fx.ts';
import { fogReading } from '../data/toxicity.ts';
import { PLACES, ROUTES, DEPARTMENTS, PLACE_DEPT } from '../data/atlas.ts';
import { seaLegendCanvas, SEA_W, SEA_H, SEA_WL } from '../gfx/sea-legend.ts';
import { setFx, nightLevel, pixiActive } from '../gfx/pixi-layer.ts';
import { is3D, drawWorld3D } from '../gfx/world-3d.ts';
import { input } from '../core/input.ts';
import { sfx, playMusic, jingle, setAmbience, skippableWait } from '../core/audio.ts';
import { worldRng } from '../core/rng.ts';
import { h, wait, clamp, sanitizeName } from '../core/util.ts';
import { info as logInfo } from '../core/debuglog.ts';
import { say, ask, choose, fmt, fadeOut, fadeIn, uiRoot, closeDialog, toast, textInput, setLineFilter } from './ui.ts';
import { setTalker, setFaceLookup } from '../data/faces.ts';
// Faces in the dialog box: the visible people of this map who carry the speaker's name.
setFaceLookup((name) => W_.npcs.filter((n) => n.visible && (n.def.name ?? n.def.trainer?.name) === name).map((n) => n.def));
import { nightTalk, nightLine } from '../data/night-talk.ts';
import { sortija, jineteada, slots } from './minigames.ts';
import { state, flag, setFlag, addItem, hasItem, removeItem, markCaught, markSeen, loseMoney, spend, PARTY_MAX, badgeCount, settings } from './state.ts';
import { createCreature, heal as healCreature, displayName, maxHp, gainExp, canEvolve, relearnableMoves } from './creature.ts';
import { natureOf, NATURES } from '../data/natures.ts';
import { MOVES } from '../data/moves.ts';
import { runBattle, learnFlow } from './battle-scene.ts';
import { openPauseMenu, openShop, openPC, openParty } from './menus.ts';
import { drawGroundBall, drawPickBall, itemIcon } from '../gfx/items.ts';
import { EGG } from '../data/egg.ts';
import { blueprintById, findBlueprintForItem, resolveBlueprint } from '../data/blueprints.ts';
import { CRANE_DOCK, CRANE_EMPTY, CRANE_MOVING } from '../data/represa.ts';
import { SCANNER_ON } from '../data/aduana.ts';
import { questMarks, questKeyOf } from '../data/quest-marks.ts';
import { canoeCanvas } from '../gfx/ui-icons.ts';
import { fullText, sleepUntil, capital, weekday, dateText } from './calendar.ts';

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const WALK_MS = 210;
const RUN_MS = 115;
const SPACE_MS = Math.round(WALK_MS / 2); // Space: 2x speed
const BIKE_MS = Math.round(WALK_MS / 4); // bicycle: 4x walking, overworld only

// ---------------------------------------------------------------- linking
let linked = false;
function linkWorld() {
  if (linked) return;
  linked = true;
  for (const [id, m] of Object.entries(MAPS)) {
    m.id = id;
    m.w = Math.max(...m.tiles.map((r) => r.length));
    m.h = m.tiles.length;
    // Normalise ragged rows so a typo never crashes the game.
    m.tiles = m.tiles.map((r) => r.padEnd(m.w, m.indoor ? 'O' : '#'));
  }
  for (const [id, m] of Object.entries(OUTDOOR)) {
    const doors = [];
    m.tiles.forEach((row, y) => [...row].forEach((ch, x) => ch === 'D' && doors.push({ x, y })));
    m.doorWarps = {};
    doors.forEach((d, i) => {
      const def = m.doors?.[i];
      if (!def) return;
      const target = typeof def === 'string' ? { to: def } : def;
      m.doorWarps[`${d.x},${d.y}`] = target;
      const inner = INTERIOR[target.to];
      if (inner && !inner.exitTo) inner.exitTo = { map: id, x: d.x, y: d.y + 1 };
    });
    const signs = [];
    m.tiles.forEach((row, y) => [...row].forEach((ch, x) => ch === 'S' && signs.push(`${x},${y}`)));
    m.signText = Object.fromEntries(signs.map((k, i) => [k, m.signs?.[i] ?? '…']));
  }
  for (const m of Object.values(INTERIOR)) {
    const mats = [];
    m.tiles.forEach((row, y) => [...row].forEach((ch, x) => ch === 'm' && mats.push({ x, y })));
    m.mats = mats;
  }
}

// ---------------------------------------------------------------- state
const W_: any = {
  map: null,
  tiles: null,
  npcs: [],
  items: [],
  legend: null,
  player: { x: 0, y: 0, dir: 'down', moving: false, from: null, t: 0, dur: WALK_MS, step: 0 },
  scriptRunning: false,
  emote: null,
  anim: 0,
  lastDirPress: 0,
  stepEndAt: -1e9,
  bannerTimer: null,
  showCreature: null,
  flash: 0,
};

const flagsObj = () => state().flags;
const cond = (fn) => !fn || fn(flagsObj());
const req = (r) => !r || (typeof r === 'string' ? flag(r) : r(flagsObj()));

function tileAt(x, y) {
  const m = W_.map;
  if (x < 0 || y < 0 || x >= m.w || y >= m.h) return null;
  return (W_.tiles ?? m.tiles)[y][x];
}

const BG_WATER = new Set(['~', 'ӫ', 'Ӥ', 'Ӣ']);
const BG_SAND = new Set(['s', 'p']);
const BG_TREE = new Set(['#', 'q']);
const BG_ROCK = new Set(['R', 'K', 'ϰ', 'ϱ', 'ϳ', 'ϴ']);
const BG_GRASS = new Set(['.', ',', 'f']);
/**
 * Battle backdrop that matches the ground the player stands on: the terrain within a few tiles decides it
 * (a meadow with a small pond stays a meadow). The map's own `bg` is only the fallback for indoors, caves,
 * towns and places where no terrain dominates.
 */
function battleBg() {
  const m = W_.map;
  if (m.indoor || m.theme === 'cueva' || m.bg === 'cave' || m.bg === 'indoor') return m.bg;
  const R = 5;
  let n = 0, water = 0, sand = 0, tree = 0, rock = 0, grass = 0;
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const ch = tileAt(W_.player.x + dx, W_.player.y + dy);
    if (ch == null) continue;
    n++;
    if (BG_WATER.has(ch)) water++;
    else if (BG_SAND.has(ch)) sand++;
    else if (BG_TREE.has(ch)) tree++;
    else if (BG_ROCK.has(ch)) rock++;
    else if (BG_GRASS.has(ch)) grass++;
  }
  if (!n) return m.bg;
  const share = (k) => k / n;
  if (share(water + sand) >= 0.45 && sand > 0) return 'beach';
  if (share(water) >= 0.3) return 'wetland';
  if (share(tree) >= 0.35) return 'forest';
  if (share(rock) >= 0.3) return m.bg === 'canyon' ? 'canyon' : 'sierra';
  if (share(grass) >= 0.35) return 'field';
  return m.bg;
}

/** Gym mechanisms (gates, valves, lamps, clocks): state lives only while inside the gym (see gym-puzzles.ts). */
function applyGp() {
  const pz = W_.map.puzzle;
  if (!pz || !W_.gp) return;
  if (pz.openFlag && flag(pz.openFlag)) { applyPuzzle(W_.tiles, openedPuzzle(pz), OPEN_STATE); return; }
  applyPuzzle(W_.tiles, pz, { on: W_.gp.on, steps: W_.gp.steps, beaten: (id) => !!flag(`tr_${id}`), plowed: W_.gp.plowed, planted: W_.gp.planted });
}

let canoeGo = false; // true for the single step that boards the canoe
let canoeStep: string | null = null; // direction to step onto the water once the question's script is over
export function solidAt(x, y, { ignorePlayer = false, self = null, player = false, walls = false } = {}) {
  const ch = tileAt(x, y);
  if (ch == null) return true;
  // With the canoe, the player can sail on water.
  // The canoe is only boarded on purpose (Z facing the water, then "Sí"); once afloat, the player keeps sailing on water.
  const afloat = canoeGo || tileAt(W_.player.x, W_.player.y) === '~';
  const layer = collAt(W_.map, x, y); // the map's collision layer, when it says something, wins over the tile
  if (layer === true) return true;
  if (layer === null && TILE_INFO[ch]?.solid && !(player && ch === '~' && afloat && hasItem('canoa') && flag(badgeOf('rivera')))) return true;
  // walls: only the people placed to close a way (gates, blockers) count; the rest may move or leave
  // the show animal the player leads (Expo Rural) steps into the tile the player leaves: walking into it swaps places
  if (W_.npcs.some((n) => n !== self && n.visible && n.x === x && n.y === y && (!walls || n.def.gate || n.def.blocker))) return true;
  if (self && W_.map.stairs?.some((c) => c.x === x && c.y === y)) return true; // people walking about never take the stairs
  if (W_.items.some((it) => it.x === x && it.y === y)) return true;
  if (W_.legend && W_.legend.x === x && W_.legend.y === y) return true;
  if (!ignorePlayer && W_.player.x === x && W_.player.y === y) return true;
  return false;
}

function refreshEntities() {
  const m = W_.map;
  if (!state() || !m) return;
  applyGp();
  W_.npcs = (m.npcs ?? []).map((def, i) => {
    const prev = W_.npcs.find((n) => n.def === def);
    return prev ?? { def, i, x: def.x, y: def.y, ox: def.x, oy: def.y, dir: def.dir ?? 'down', visible: true, gone: typeof def.arrive === 'function' ? !!def.arrive(flagsObj()) : !!def.arrive, moving: false, t: 0, from: null, wanderAt: performance.now() + 1000 + worldRng.next() * 3000 };
  });
  for (const n of W_.npcs) n.visible = cond(n.def.cond) && !n.gone && !(n.def.gate && n.def.trainer && flag(`tr_${n.def.trainer.id}`));
  // the person who holds the next step of a mission already in the Diario wears a mark over the head
  const marks = questMarks((k) => !!flag(k));
  for (const n of W_.npcs) n.mark = n.visible ? marks.get(questKeyOf(n.def) ?? '') ?? null : null;
  W_.items = (m.items ?? []).filter((it) => !flag(`it_${it.id}`));
  W_.legend = m.legend && cond(m.legend.cond) && !flag(m.legend.flag) ? m.legend : null;
}

// Safari: the ticket is a deadline (S.safari.until). Nobody stays inside, or loads a save inside, without paid time.
export const SAFARI_GATE = { map: 'rivera', x: 11, y: 15 };
/** Where a timed park sends you out: the Safari's gate, or the contest organizer's spot. */
const gateFor = (id: string) => {
  const m: any = MAPS[id];
  if (m?.contest) { const t: any = MAPS[CONTEST_CITY]; const g = t?.contestGate; if (g) return { map: CONTEST_CITY, x: g.x, y: g.y }; }
  if (m?.safari) {
    // the Safari gate is the tile in front of the Mi Zoo ticket office, wherever Rivera's plan put it
    const dw: Record<string, any> = (MAPS[SAFARI_GATE.map] as any)?.doorWarps ?? {};
    const k = Object.keys(dw).find((key) => dw[key].to === 'safari_gate');
    if (k) { const [dx, dy] = k.split(',').map(Number); return { map: SAFARI_GATE.map, x: dx, y: dy + 1 }; }
  }
  return SAFARI_GATE;
};
const fishLeft = () => ((state().contest as any)?.fish ? ((state().contest as any).until ?? 0) - Date.now() : 0);
const safariLeft = () => (state().safari?.until ?? 0) - Date.now();
// Park equipment goes back to the park when you leave.
const safariStrip = () => { const S = state(); S.bag.safari_ball && delete S.bag.safari_ball; S.bag.cebo && delete S.bag.cebo; };

/** Background track of a map: the zone it belongs to, unless the map names its own non-generic track. */
function musicFor(id, m) {
  const own = m.music;
  if (own && own !== 'town' && own !== 'route') return own;
  if (m.indoor) {
    if (id.startsWith('gym_')) return 'gym';
    if (id.startsWith('casino_')) return 'casino';
    if (id.startsWith('ferry_')) return 'ferry';
    if (/^(anglo|represa|torre|pp|fabrica|radio|aduana|parrilla|muelle|obs)_/.test(id)) return 'pp';
    return own ?? 'town';
  }
  if (own === 'town') return m.theme === 'arena' ? 'beach' : 'town';
  if (m.theme === 'cueva') return 'cave';
  if (m.theme === 'arena' || m.bg === 'beach') return 'beach';
  if (m.theme === 'sierra' || m.bg === 'canyon') return 'sierra';
  if (/Bosque|Monte|Eucalipt|Pinar/.test(m.name ?? '')) return 'forest';
  return 'route';
}

export function loadMap(id, x, y, dir = 'down') {
  linkWorld();
  const S = state();
  if (MAPS[id]?.safari && safariLeft() <= 0) {
    S.safari = null;
    safariStrip();
    ({ map: id, x, y } = gateFor(id));
    dir = 'down';
  }
  const m = MAPS[id];
  W_.wxForce = null; W_.murkTo = null; W_.seaShow = null; W_.boltAt = -1e9;
  // a park redrawn since the save (Mi Zoo grew): a visitor saved on what is now a tree or a pond goes back to the entrance
  if ((m as any).start && (TILE_INFO[m.tiles[y]?.[x]]?.solid ?? true)) ({ x, y } = (m as any).start);
  if (!m.safari && S.safari && !S.contest) S.safari = null;
  if (W_.map?.safari && !m.safari) safariStrip();
  const changed = W_.map?.id !== id;
  if (changed) logInfo(`Entró a ${id}`);
  // Cuerda huida: going from the open world into a cave or a building, remember the spot it was entered from
  // (it stays while the player goes on from cave to cave or floor to floor, and goes away back in the open world).
  if (changed && W_.map && isOpenWorld(W_.map) && !isOpenWorld(m)) {
    const p = W_.player;
    S.escape = { map: W_.map.id, x: p.x, y: p.y, dir: BACK[p.dir] ?? 'down' };
  } else if (isOpenWorld(m)) S.escape = null;
  if (!m.indoor) S.flags[`v_${id}`] = true;
  W_.map = m;
  // Thickets already cut with the machete stay cut (flag cl_<map>_<x>_<y>).
  W_.tiles = m.tiles.slice();
  m.tiles.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '%' && S.flags[`cl_${id}_${x}_${y}`]) W_.tiles[y] = W_.tiles[y].slice(0, x) + '.' + W_.tiles[y].slice(x + 1);
    }
  });
  // Scenery that changes with the story (e.g. the Buquebus leaves for good): m.flagTiles = [{ flag, x, y, ch }]
  for (const e of (m as any).flagTiles ?? []) if (S.flags[e.flag]) W_.tiles[e.y] = W_.tiles[e.y].slice(0, e.x) + e.ch + W_.tiles[e.y].slice(e.x + 1);
  // Scenery that is only there for a while (e.g. the Fiesta de la Patria Gaucha): m.condTiles = [{ cond, x, y, ch }]
  for (const e of (m as any).condTiles ?? []) if (e.cond()) W_.tiles[e.y] = W_.tiles[e.y].slice(0, e.x) + e.ch + W_.tiles[e.y].slice(e.x + 1);
  // levers that stay put (pz.keep, e.g. the fog valves of the Torre de Niebla) are story flags named after the lever
  W_.gp = m.puzzle ? { on: new Set<string>(m.puzzle.keep ? m.puzzle.levers.filter((l) => S.flags[l.id]).map((l) => l.id) : []), steps: 0, plowed: new Set<string>(), planted: new Set<string>(), carry: false } : null;
  W_.ride = null; // grúa puente: las plataformas vuelven a su lugar al entrar (ver craneRide)
  applyGp();
  if (changed) { W_.npcs = []; W_.lit = hasItem('farol') && !!flag(badgeOf('punta')); } // the Farol lights dark maps by itself
  // The bicycle is never used indoors, and bike-only zones put you on it.
  if (m.indoor) W_.bike = false;
  else if (m.bikeOnly && hasItem('bici')) W_.bike = true;
  W_.player = { ...W_.player, x, y, dir, moving: false, from: null };
  S.pos = { map: id, x, y, dir };
  W_.parkZone = (m as any).parkZones ? parkZone(m, x, y)?.id ?? null : null;
  refreshEntities();
  playMusic(musicFor(id, m));
  setRenderer(fullView(drawWorld));
  if (changed && !m.indoor) showBanner(m);
  // a mission of the Diario has its next step on this map: say so once the banner is gone
  const here = changed ? [...new Set(W_.npcs.filter((n) => n.mark).map((n) => n.mark))] : [];
  if (here.length) setTimeout(() => { if (W_.map === m) toast(`Misión del Diario en esta zona: ${here.join(' · ')}`, 4000); }, m.indoor ? 300 : 2400);
  // A note about what is going on in town right now (e.g. the day of the fiesta)
  const note = changed && !m.indoor ? (m as any).enterNote?.() : null;
  if (note) setTimeout(() => toast(note, 3500), 2200);
}

/** Clear transient overworld state when returning to the title / account screens. */
export function resetWorld() {
  clearTimeout(W_.bannerTimer);
  uiRoot().querySelector('.map-banner')?.remove();
  W_.map = null;
  W_.tiles = [];
  W_.npcs = [];
  W_.items = [];
  W_.legend = null;
  W_.gp = null;
  W_.ride = null;
  W_.bike = false;
  W_.lit = false;
  W_.fishing = null;
  W_.sendHome = false;
  W_.emote = null;
  W_.scriptRunning = false;
  setAmbience({});
}

function bannerSubtitle(m) {
  const deptId = PLACE_DEPT[m.id];
  const dept = deptId ? DEPARTMENTS.find((d) => d.id === deptId)?.name : null;
  const place = PLACES.find((p) => p.id === m.id);
  if (dept && place?.note) return `Departamento de ${dept} · ${place.note}`;
  if (dept) return `Departamento de ${dept}`;
  const link = ROUTES[m.id];
  if (link) {
    const pName = (id: string) => PLACES.find((p) => p.id === id)?.name ?? id;
    return `Entre ${pName(link[0])} y ${pName(link[1])}`;
  }
  if (m.parkZones || m.contest) return 'Reserva y área natural';
  if (m.bikeOnly) return 'Ciclovía panorámica';
  return '';
}

function showBanner(mapOrName) {
  const old = uiRoot().querySelector('.map-banner');
  old?.remove();
  const isObj = typeof mapOrName === 'object' && mapOrName !== null;
  const title = fmt(isObj ? mapOrName.name : mapOrName);
  const sub = isObj ? bannerSubtitle(mapOrName) : '';
  const b = h('div', { class: 'map-banner' },
    h('span', { class: 'banner-title', text: title }),
    sub ? h('span', { class: 'banner-sub', text: sub }) : null);
  uiRoot().append(b);
  clearTimeout(W_.bannerTimer);
  W_.bannerTimer = setTimeout(() => b.remove(), 2600);
}

// ---------------------------------------------------------------- update
function safariClock() {
  const S = state();
  const left = safariLeft();
  if (left <= 0) {
    if (W_.scriptRunning || W_.safariEnding) return;
    W_.safariEnding = true;
    runScript(async () => {
      S.safari = null;
      for (let i = 0; i < 3; i++) { sfx('levelup'); await wait(450); }
      const g = gateFor(W_.map.id);
      if ((W_.map as any).contest) await say(['¡Ding, dong! Se terminó el tiempo del concurso.', 'Los guardaparques te acompañan de vuelta con los jueces.']);
      else await say(['¡Ding, dong! Se terminó el tiempo contratado.', 'Los guardaparques de Mi Zoo te acompañan hasta la salida.']);
      safariStrip();
      await doWarp(g.map, g.x, g.y, 'down');
    }).finally(() => { W_.safariEnding = false; });
  } else if (left <= 60000 && W_.safariWarned !== S.safari.until) {
    W_.safariWarned = S.safari.until;
    sfx('levelup');
    toast((W_.map as any).contest ? 'Aviso del concurso: queda 1 minuto.' : 'Aviso del Safari: queda 1 minuto de visita.', 5000);
  }
}

/** Fishing contest countdown, shown while it runs. */
function fishTimer() {
  const C: any = state().contest;
  let el = W_.fishTimerEl;
  if (!C?.fish) { if (el) { el.remove(); W_.fishTimerEl = null; } return; }
  const left = Math.max(0, C.until - Date.now());
  if (!el || !el.isConnected) {
    el = W_.fishTimerEl = h('div', { class: 'fish-timer' });
    Object.assign(el.style, { position: 'fixed', top: '12px', right: '16px', padding: '8px 14px', background: 'rgba(10,30,50,.82)', color: '#fff', font: 'bold 22px monospace', borderRadius: '8px', zIndex: 20, pointerEvents: 'none' });
    uiRoot().append(el);
  }
  const sec = Math.ceil(left / 1000);
  const txt = left > 0 ? `🎣 ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : '🎣 ¡Tiempo! Volvé con el juez';
  if (el.textContent !== txt) el.textContent = txt;
  if (left > 0 && left <= 60000 && W_.fishWarned !== C.until) { W_.fishWarned = C.until; sfx('levelup'); toast('Concurso de pesca: queda 1 minuto.', 4000); }
  if (left <= 0 && W_.fishOver !== C.until) { W_.fishOver = C.until; sfx('levelup'); toast('¡Tiempo! Volvé con el juez de pesca.', 6000); }
}

/** Caves (and dark outdoor tunnels) are always night-dark, unaffected by the in-game clock. */
export function isCave(m) {
  return !!m && !m.indoor && (m.theme === 'cueva' || !!m.dark);
}
/** Open world: streets, routes, beaches (not inside a building nor a cave). The Cuerda huida does nothing here. */
export const isOpenWorld = (m) => !!m && !m.indoor && !isCave(m);

// ---------------------------------------------------------------- Cuerda huida
const BACK = { up: 'down', down: 'up', left: 'right', right: 'left' };
/** Places the Cuerda huida never works in, with what the player is told: the ship (it sails), the League (no way back). */
const ESCAPE_DENY: [RegExp, string][] = [
  [/^ferry_/, 'En el barco no tiene efecto: alrededor no hay más que agua.'],
  [/^liga_/, 'En la Liga no hay vuelta atrás. La cuerda no tiene efecto.'],
];
/**
 * Where the Cuerda huida leaves the player, or why it does nothing here. Buildings: down the stairs (exitTo of each floor)
 * to the street, in front of the door. Caves (and buildings with no way to the street, like a room inside a cave): the
 * spot of the open world from where the player came in, kept in S.escape when they went in.
 */
export function escapeTarget(): { to?: { map: string; x: number; y: number; dir: string }; deny?: string } {
  const m = W_.map;
  const S = state();
  const no = 'Acá no tiene efecto. La Cuerda huida sirve dentro de cuevas y edificios.';
  if (!m || isOpenWorld(m)) return { deny: no };
  if (m.safari || S.safari || S.contest) return { deny: 'Durante la visita no se puede usar.' };
  if (labGuard()) return { deny: 'Antes de irte, elegí a tu compañero.' };
  if (m.noEscape) return { deny: m.noEscape === true ? no : m.noEscape };
  const own = ESCAPE_DENY.find(([re]) => re.test(m.id));
  if (own) return { deny: own[1] };
  const seen = new Set<string>();
  for (let cur: any = m; cur?.indoor && cur.exitTo && !seen.has(cur.id); cur = MAPS[cur.exitTo.map]) {
    seen.add(cur.id);
    const out: any = MAPS[cur.exitTo.map];
    if (isOpenWorld(out)) return { to: { map: cur.exitTo.map, x: cur.exitTo.x, y: cur.exitTo.y, dir: 'down' } };
  }
  const e = S.escape;
  if (e && isOpenWorld(MAPS[e.map])) return { to: { map: e.map, x: e.x, y: e.y, dir: e.dir ?? 'down' } };
  return { deny: no };
}

/** Night under the open sky: people on streets and routes change what they say (indoors and in caves nothing changes). */
export function outdoorNight(m = W_.map) {
  return !!m && !m.indoor && !isCave(m) && nightLevel() >= 1;
}
setLineFilter((line) => (outdoorNight() ? nightLine(line) : line));

function battleWeather() {
  const m = W_.map;
  if (!m) return 'clear';
  if (m.indoor || m.theme === 'cueva') {
    if (m.id === 'gym_florida') return 'pampero';
    if (/^(torre_|sede_|pp_|anglo_4)$/.test(m.id) || /^(torre_|sede_|pp_)/.test(m.id)) {
      return flag('anglo_clear') ? 'clear' : 'fog';
    }
    return 'clear';
  }
  const wx = m.dark ? 'clear' : mapWx(m);
  if (wx === 'rain' || wx === 'storm' || wx === 'fog') return wx;
  if (m.id === 'quebrada_cuervos' && flag('quebrada_clear')) return 'pampero';
  return 'clear';
}

/** What the player should hear around them, from the map's weather, biome and the in-game clock. */
function updateAmbience() {
  const m = W_.map;
  if (!m) return;
  if (m.indoor) return setAmbience({});
  if (m.theme === 'cueva') return setAmbience({ drips: 1, wind: 0.2 });
  const wx = m.dark ? 'clear' : mapWx(m);
  const night = nightLevel();
  const next: any = { wind: 0.25 };
  if (wx === 'rain') next.rain = 0.7;
  if (wx === 'storm') { next.rain = 1; next.thunder = 1; next.wind = 0.8; }
  if (wx === 'fog') next.wind = 0.4;
  if (m.theme === 'arena' || m.bg === 'beach') next.surf = 0.8;
  if (wx !== 'rain' && wx !== 'storm') {
    if (night > 0.5) next.crickets = 1;
    else next.birds = m.theme === 'arena' ? 0.3 : 1;
  }
  setAmbience(next);
}

export function updateWorld(dt, now) {
  W_.anim += dt;
  if (now - (W_.ambAt ?? -1e9) > 1000) { W_.ambAt = now; updateAmbience(); }
  if (W_.map.safari) safariClock();
  fishTimer();
  const p = W_.player;
  // NPCs keep animating during scripts: trainers walking up to you or leaving the scene depend on it.
  for (const n of W_.npcs) updateNpc(n, now, dt);
  if (W_.scriptRunning) return;

  let carry = -1;
  if (p.moving) {
    p.t += dt;
    if (p.t < p.dur) return;
    carry = p.t - p.dur; // time already spent on the next tile
    p.moving = false;
    p.t = 0;
    W_.stepEndAt = now;
    onStep();
    if (W_.scriptRunning || p.moving) return;
  }
  // Holding a direction chains the next step in this same frame, with the time left over from the last one: no
  // frame stands still between tiles (that hitch showed most when running or on the bicycle).
  playerControl(now);
  if (carry > 0 && p.moving && p.t === 0) p.t = Math.min(carry, p.dur / 2);
}

function playerControl(now) {
  const p = W_.player;
  if (!p.moving && spin()) return;
  if (p.moving) return;
  if (input.busy) return;
  if (canoeStep) {
    const d = canoeStep;
    canoeStep = null;
    input.clear(); // the Z that answered "Sí" must not also act on the water once afloat
    canoeGo = true;
    try { tryMove(d); } finally { canoeGo = false; }
    return;
  }
  let tapped = null;
  for (const a of input.take()) {
    if (a === 'start') return void runScript(() => openPauseMenu());
    if (a === 'a') return void interact();
    if (DIRS[a]) tapped = a;
  }
  // Quick taps shorter than a frame still count as one turn/step.
  if (tapped && !input.held(tapped)) {
    if (p.dir !== tapped) p.dir = tapped;
    else tryMove(tapped);
    return;
  }
  const d = input.heldDir();
  if (!d) {
    W_.lastDirPress = 0;
    return;
  }
  if (p.dir !== d) {
    p.dir = d;
    W_.lastDirPress = now;
    // turn in place first, like the classics, but not while already walking: a change of direction mid-walk (left, then down) goes straight on
    if (now - W_.stepEndAt > 140) return;
  }
  if (W_.lastDirPress && now - W_.lastDirPress < 70) return;
  tryMove(d);
}

const SPIN_DIR = { 'Ϣ': 'up', 'Ϥ': 'down', 'Ϧ': 'left', 'Ϩ': 'right' };
/** Launch arrows: standing on one throws the player along it, tile after tile, until a plain tile (or a wall) stops them. */
function spin() {
  const p = W_.player;
  if (W_.ride) return craneRide();
  let d = SPIN_DIR[tileAt(p.x, p.y)];
  // Ice (cámara de frío): after a step onto ice the player keeps gliding the same way until something stops them.
  if (!d && tileAt(p.x, p.y) === 'ӵ' && p.from && (p.x - p.from.x) * (DIRS[p.dir]?.[0] ?? 0) + (p.y - p.from.y) * (DIRS[p.dir]?.[1] ?? 0) > 0) d = p.dir;
  if (!d) return false;
  const [dx, dy] = DIRS[d];
  const nx = p.x + dx, ny = p.y + dy;
  p.dir = d;
  if (solidAt(nx, ny, { player: true })) return false;
  p.from = { x: p.x, y: p.y };
  p.x = nx; p.y = ny;
  p.moving = true; p.t = 0; p.dur = 80; p.step++;
  return true;
}

function tryMove(d) {
  const p = W_.player;
  const [dx, dy] = DIRS[d];
  const nx = p.x + dx;
  const ny = p.y + dy;
  const m = W_.map;
  // Leaving through the map edge
  if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h) {
    if (m.indoor) {
      if (tileAt(p.x, p.y) === 'm') return void runScript(() => (labGuard() ? SCRIPTS.lab_no_exit(api) : exitInterior()));
      return bump();
    }
    const side = nx < 0 ? 'w' : nx >= m.w ? 'e' : ny < 0 ? 'n' : 's';
    const ex = m.exits?.[side];
    if (!ex) return bump();
    if (!req(ex.req)) return void runScript(async () => { await say(ex.deny ?? 'No podés pasar.'); });
    return void runScript(() => crossEdge(side, ex.to));
  }
  // Stairs with flights (Torre de Niebla): only along the flights, in and out at the foot of the first one
  if (!stairStepOk(m.stairs, p.x, p.y, nx, ny)) return bump();
  // Warps on solid tiles (e.g. lighthouse door)
  const warp = m.warps?.find((w) => w.x === nx && w.y === ny);
  if (warp) {
    if (warp.needs && !hasItem(warp.needs) && !(warp.unless && [].concat(warp.unless).some((f) => flag(f)))) return void runScript(async () => { await say(warp.deny ?? 'Está cerrado con llave.'); });
    if (warp.req && !req(warp.req)) return void runScript(async () => { await say(warp.deny ?? 'No podés pasar todavía.'); });
    return void runScript(async () => { if (warp.sfx) sfx(warp.sfx); await doWarp(warp.to, warp.tx, warp.ty, warp.dir ?? 'up'); });
  }
  const door = m.doorWarps?.[`${nx},${ny}`];
  if (door) {
    if (!req(door.req)) return void runScript(async () => { await say(door.deny ?? 'Está cerrado.'); });
    return void runScript(() => enterInterior(door.to));
  }
  if (tileAt(nx, ny) === 'λ') {
    // desnivel: only crossed downwards, hopping to the tile below
    if (d !== 'down' || tileAt(nx, ny + 1) === 'λ' || solidAt(nx, ny + 1, { player: true })) return bump();
    p.from = { x: p.x, y: p.y };
    p.x = nx;
    p.y = ny + 1;
    p.moving = true;
    p.t = 0;
    p.dur = WALK_MS * 1.7;
    p.step++;
    sfx('ledge');
    return;
  }
  if (tileAt(nx, ny) === '\\') return void pushBoulder(dx, dy, nx, ny);
  if (tileAt(nx, ny) === 'ӽ' || tileAt(nx, ny) === 'Ӿ') return void pushBlock(dx, dy, nx, ny);
  if (tileAt(nx, ny) === 'Ϡ') return void climbFalls(dx, dy, nx, ny);
  const blocker = W_.npcs.find((n) => n.visible && n.x === nx && n.y === ny && n.def.blocker);
  if (blocker) return void runScript(async () => { await say(blocker.def.text, { name: blocker.def.name }); });
  if (solidAt(nx, ny, { player: true })) {
    const nxt = tileAt(nx, ny);
    if (nxt === '~' && hasItem('canoa')) {
      hint(flag(badgeOf('rivera'))
        ? 'Parate frente al agua y apretá A para subirte a la canoa.'
        : 'La Canoa no aguanta esta corriente todavía: hace falta la Medalla Rivera.');
    } else if (nxt === '%') {
      hint('Un zarzal espeso. Apretá A frente a él para cortarlo o examinarlo.');
    }
    return bump();
  }
  p.from = { x: p.x, y: p.y };
  p.x = nx;
  p.y = ny;
  p.moving = true;
  p.t = 0;
  p.dur = W_.bike ? BIKE_MS : input.held('b') ? RUN_MS : input.held('run') ? SPACE_MS : WALK_MS;
  p.step++;
}

// ---------------------------------------------------------------- Vivero del MGAP: camalotes para cruzar las acequias
/** A tub of camalotes: the player takes one in their arms (only one at a time). */
async function takeCamalote() {
  if (W_.gp.carry) return say('Ya llevás un camalote en brazos. Va en el agua, entre las estacas.');
  W_.gp.carry = true;
  sfx('confirm');
  await say('Sacaste un camalote de la tina: una mata de hojas verdes y redondas que flota sola. Lo llevás en brazos.');
}
/** The stakes of a crossing: with a camalote in hand, it goes into the water and opens from bank to bank. */
async function plantCamalote(g) {
  if (!W_.gp.carry) return say('Dos estacas marcan un lugar de la acequia. El agua es honda y corre: así no se cruza.');
  W_.gp.carry = false;
  W_.gp.planted.add(g.planted);
  applyGp();
  sfx('levelup');
  await say('Pusiste el camalote entre las estacas. Las raíces se agarran y la mata se abre de orilla a orilla: ahora se puede pisar.');
}

let hintAt = 0;
function hint(msg) {
  const now = performance.now();
  if (now - hintAt < 2500 || W_.scriptRunning) return;
  hintAt = now;
  void runScript(() => say(msg));
}

/** Sala de difusores (Torre de Niebla): how many fog emitters still blow. 0 = the room is clear. */
function fogLeft() {
  const m = W_.map;
  if (!m?.fogRoom || !m.puzzle || !W_.gp || (m.puzzle.openFlag && flag(m.puzzle.openFlag))) return 0;
  return m.puzzle.levers.filter((l) => !W_.gp.on.has(l.id)).length;
}
/** How far the player sees in the fog room: [clear radius, fully fogged radius] in tiles, or null. */
const FOG_ROOM_RING: Record<number, [number, number]> = { 3: [0.9, 3.2], 2: [1.5, 4.6], 1: [2.4, 7.2] };
export const fogRoomRing = (): [number, number] | null => FOG_ROOM_RING[fogLeft()] ?? null;

/** Aduana: walking into a lit scanner sounds the alarm, and the player goes back to the queue (leaving is never checked). */
async function scannerAlarm(x: number) {
  sfx('alarm');
  W_.flash = 1; await wait(90); W_.flash = 0;
  await say(['¡BIP, BIP, BIP! El pórtico del carril se pone en rojo y suena la alarma.', 'Las cabinas no dejan pasar a nadie con la alarma sonando. Hay que volver a la fila.']);
  await fadeOut();
  W_.player = { ...W_.player, x, y: W_.map.alarm.y, dir: 'up', moving: false, from: null };
  await fadeIn();
}

/** A valve, breaker or tap in a gym: flips on and off; the gates it moves follow the rules in gym-puzzles.ts. */
async function pullLever(l) {
  const on = W_.gp.on;
  const pz = W_.map.puzzle;
  if (pz.keep) {
    // valves/diffusers that stay shut (Torre de Niebla, Criolla): one turn, for good
    if (on.has(l.id)) return say(pz.use?.[1] ?? 'Ya está cerrada.');
    on.add(l.id);
    setFlag(l.id);
    sfx('hiss');
    applyGp();
    const left = pz.keepMsg ? pz.levers.filter((x) => !on.has(x.id)).length : fogLeft();
    const msg2 = pz.keepMsg
      ? (left === 0 ? pz.keepMsg[2] : left === 1 ? pz.keepMsg[0] : pz.keepMsg[1].replace('{n}', String(left)))
      : (left ? `El Medidor de Niebla marca menos. ${left === 1 ? 'Queda un difusor soplando' : `Quedan ${left} difusores soplando`} en la sala.` : 'El último difusor se apaga. La cortina de niebla de la escalera se deshace.');
    return say([pz.use?.[0] ?? 'Cerraste la válvula.', msg2]);
  }
  const now = !on.has(l.id);
  if (now) on.add(l.id); else on.delete(l.id);
  sfx('door');
  applyGp();
  const use = W_.map.puzzle.use ?? ['Accionaste el mecanismo. En algún lugar de la sala algo se movió.', 'Volviste el mecanismo a su lugar. En algún lugar de la sala algo se movió.'];
  await say(use[now ? 0 : 1]);
}

let blockAt = 0;
/** Carts and granite blocks in the gyms are pushed one tile at a time; a granite block pushed into the river fills that tile. */
function pushBlock(dx, dy, bx, by) {
  const now = performance.now();
  if (now - blockAt < 280) return;
  blockAt = now;
  const ch = tileAt(bx, by);
  const tx = bx + dx, ty = by + dy;
  const t = tileAt(tx, ty);
  const fill = ch === 'Ӿ' && t === 'ϸ';
  const taken = W_.npcs.some((n) => n.visible && n.x === tx && n.y === ty) || W_.items.some((it) => it.x === tx && it.y === ty) || (W_.player.x === tx && W_.player.y === ty);
  if (t == null || taken || (!fill && solidAt(tx, ty))) return bump();
  sfx('boulder');
  const put = (x, y, c) => { W_.tiles[y] = W_.tiles[y].slice(0, x) + c + W_.tiles[y].slice(x + 1); };
  put(bx, by, 'Y');
  put(tx, ty, fill ? 'Ϲ' : ch);
}

let pushAt = 0;
/** Fuerza: walking against a boulder pushes it one tile, if the one behind it is free. */
function pushBoulder(dx, dy, bx, by) {
  const now = performance.now();
  if (now - pushAt < 350) return;
  pushAt = now;
  if (!hasItem('guantes')) return hint('Una roca enorme. Hace falta fuerza para moverla.');
  if (!flag(badgeOf('tacuarembo'))) return hint('La roca no se mueve. Con los Guantes de Domador hace falta la Medalla Tacuarembó.');
  const tx = bx + dx, ty = by + dy;
  const ch = tileAt(tx, ty);
  if (ch == null || TILE_INFO[ch]?.solid || ch === '~' || solidAt(tx, ty)) return bump();
  sfx('boulder');
  const put = (x, y, c) => { W_.tiles[y] = W_.tiles[y].slice(0, x) + c + W_.tiles[y].slice(x + 1); };
  put(bx, by, '.');
  put(tx, ty, '\\');
}

let fallAt = 0;
/** Trepar: walking up into a waterfall climbs it with the soga (asks first); walking down from the ledge drops back. */
function climbFalls(dx, dy, fx, fy) {
  const now = performance.now();
  if (now - fallAt < 400) return;
  fallAt = now;
  if (dy === 0) return bump();
  let ey = fy;
  while (tileAt(fx, ey) === 'Ϡ') ey += dy;
  if (tileAt(fx, ey) == null || TILE_INFO[tileAt(fx, ey)]?.solid || solidAt(fx, ey)) return bump();
  const go = () => { sfx('confirm'); W_.player = { ...W_.player, x: fx, y: ey, dir: dy < 0 ? 'up' : 'down', moving: false, from: null }; };
  if (dy > 0) return go();
  if (!hasItem('soga')) return hint('Una cascada cae por la pared. Con una soga se podría trepar.');
  void runScript(async () => {
    if (!(await ask('Una cascada cae sobre una cornisa. ¿Trepar con la soga?'))) return;
    go();
  });
}

let bumpAt = 0;
function bump() {
  const now = performance.now();
  if (now - bumpAt > 300) bumpAt = now; // no bump sound
}

async function crossEdge(side, to) {
  const m2 = MAPS[to];
  linkWorld();
  const p = W_.player;
  let x, y;
  if (side === 'e') { x = 0; y = p.y; }
  else if (side === 'w') { x = m2.w - 1; y = p.y; }
  else if (side === 'n') { y = m2.h - 1; x = p.x; }
  else { y = 0; x = p.x; }
  x = Math.min(x, m2.w - 1);
  y = Math.min(y, m2.h - 1);
  // find nearest walkable tile along the arrival edge
  const afloat = tileAt(p.x, p.y) === '~'; // a sailor arrives on the water of the next map
  // a thicket already cut with the machete (flag cl_<map>_<x>_<y>) counts as open ground: arriving from the other side of
  // a cut zarzal must not drop the player on top of one that is still standing
  const cut = (cx, cy) => m2.tiles[cy]?.[cx] === '%' && flag(`cl_${to}_${cx}_${cy}`);
  const walk = (cx, cy) => m2.tiles[cy]?.[cx] != null && collAt(m2, cx, cy) !== true && (collAt(m2, cx, cy) === false || !TILE_INFO[m2.tiles[cy][cx]]?.solid || cut(cx, cy) || (afloat && m2.tiles[cy][cx] === '~'));
  if (!walk(x, y)) {
    for (let d = 1; d < 200; d++) {
      const cand = side === 'e' || side === 'w' ? [[x, y - d], [x, y + d]] : [[x - d, y], [x + d, y]];
      const ok = cand.find(([cx, cy]) => walk(cx, cy));
      if (ok) { [x, y] = ok; break; }
    }
  }
  await fadeOut(180);
  loadMap(to, x, y, { e: 'right', w: 'left', n: 'up', s: 'down' }[side]);
  await fadeIn(180);
}

async function enterInterior(id) {
  sfx('door');
  const inner = MAPS[id];
  linkWorld();
  const mat = inner.mats[0];
  await doWarp(id, mat.x, mat.y, 'up');
}

/** Laboratorio: después de hablar con Tabárez no se sale sin elegir compañero (un ayudante te frena). */
const labGuard = () => W_.map.id === 'lab' && flag('met_prof') && !flag('has_starter');

async function exitInterior() {
  const ex = W_.map.exitTo;
  sfx('door');
  await doWarp(ex.map, ex.x, ex.y, 'down');
}

async function doWarp(map, x, y, dir) {
  await fadeOut(200);
  loadMap(map, x, y, dir);
  await fadeIn(200);
}

/**
 * Poison keeps hurting outside battle: every 4 steps each poisoned creature loses a little HP until it is
 * cured (Ruda) or healed (home, Policlínica). A creature that drops to 0 faints and the poison ends.
 * Returns true when a script (faint messages) took over.
 */
export function poisonTick() {
  const S = state();
  if (W_.map?.safari || S.contest) { W_.psnSteps = 0; return false; }
  const sick = S.party.filter((c) => c.hp > 0 && c.status === 'psn');
  if (!sick.length) { W_.psnSteps = 0; return false; }
  W_.psnSteps = (W_.psnSteps ?? 0) + 1;
  if (W_.psnSteps % 4) return false;
  sfx('hit');
  W_.flash = 1;
  setTimeout(() => { W_.flash = 0; }, 90);
  const fallen = [];
  for (const c of sick) {
    c.hp = Math.max(0, c.hp - Math.max(1, Math.floor(maxHp(c) / 40)));
    if (c.hp === 0) { c.status = null; fallen.push(c); }
  }
  if (!fallen.length) return false;
  runScript(async () => {
    for (const c of fallen) await say(`¡${displayName(c)} cayó por el veneno!`);
    if (!S.party.some((c) => c.hp > 0)) await blackout();
  });
  return true;
}

// ---------------------------------------------------------------- grúa puente (Represa de Salto Grande)
// m.cranes: [{ path, panels }] (ver data/represa.ts). La plataforma está donde el tile es CRANE_DOCK (muelle con
// plataforma, se pisa) o CRANE_MOVING (en viaje, sobre el foso o el canal). Al pisar un muelle con plataforma desde el
// piso, la grúa lleva al jugador hasta el otro muelle; la botonera llama la plataforma a su lado.
const putTile = (x, y, c) => { W_.tiles[y] = W_.tiles[y].slice(0, x) + c + W_.tiles[y].slice(x + 1); };
/** El tile de una casilla del recorrido sin plataforma: el muelle vacío, o lo que hay abajo (foso, canal). */
const craneBase = (x, y) => { const c = W_.map.tiles[y][x]; return c === CRANE_DOCK ? CRANE_EMPTY : c; };
const onCranePath = (x, y) => (W_.map.cranes ?? []).some((c) => c.path.some(([a, b]) => a === x && b === y));
/** Extremo (0 o 1) donde está la plataforma, o -1 si está viajando. */
function craneEnd(c) {
  const [a, b] = [c.path[0], c.path[c.path.length - 1]];
  return tileAt(a[0], a[1]) === CRANE_DOCK ? 0 : tileAt(b[0], b[1]) === CRANE_DOCK ? 1 : -1;
}
/** Mueve la plataforma una casilla por el riel (de `from` a `to`); `last` la deja en el muelle. */
function craneStep(from, to, last) {
  putTile(from[0], from[1], craneBase(from[0], from[1]));
  putTile(to[0], to[1], last ? CRANE_DOCK : CRANE_MOVING);
}
async function callCrane(c, end) {
  const at = craneEnd(c);
  if (at === end) return say('La plataforma de la grúa ya está de este lado. Parate arriba y la grúa te cruza.');
  if (at < 0) return;
  const cells = end === 1 ? c.path : [...c.path].reverse();
  sfx('boulder');
  for (let i = 1; i < cells.length; i++) { await wait(240); craneStep(cells[i - 1], cells[i], i === cells.length - 1); }
  sfx('confirm');
  toast('La grúa dejó la plataforma de este lado.', 2200);
}
function startRide(x, y) {
  const c = W_.map.cranes.find((k) => [k.path[0], k.path[k.path.length - 1]].some(([a, b]) => a === x && b === y));
  if (!c) return;
  const cells = c.path[0][0] === x && c.path[0][1] === y ? c.path : [...c.path].reverse();
  W_.ride = { cells, i: 1, last: false };
  sfx('boulder');
}
/** Un tramo del viaje en la grúa: la plataforma y el jugador avanzan juntos una casilla, despacio. */
function craneRide() {
  const p = W_.player, r = W_.ride;
  const to = r.cells[r.i];
  r.last = r.i === r.cells.length - 1;
  craneStep(r.cells[r.i - 1], to, r.last);
  p.from = { x: p.x, y: p.y };
  p.x = to[0]; p.y = to[1];
  p.moving = true; p.t = 0; p.dur = 300;
  r.i++;
  return true;
}

function onStep() {
  const S = state();
  const p = W_.player;
  S.stats.steps++;
  // Arriba de la grúa: nada pasa (ni se guarda la posición) hasta llegar al otro muelle
  if (W_.ride) { if (!W_.ride.last) return; W_.ride = null; sfx('confirm'); }
  S.pos = { map: W_.map.id, x: p.x, y: p.y, dir: p.dir };
  if (W_.gp) {
    W_.gp.steps++;
    // Colonización: la tierra se ara al pisarla; pisar un surco de una parcela sin terminar la deja sin arar
    const plow = W_.map.puzzle?.plots ? plowStep(W_.map.puzzle, W_.gp.plowed, p.x, p.y) : null;
    applyGp();
    if (plow === 'reset') { sfx('bump'); toast('Pisaste un surco y se desarmó: la parcela quedó sin arar.', 3000); }
    else if (plow === 'done') { sfx('confirm'); toast('¡Parcela arada entera! Se abrió su tranquera.', 3000); }
  }
  const ch = tileAt(p.x, p.y);
  if (ch === CRANE_DOCK && p.from && W_.map.cranes && !onCranePath(p.from.x, p.from.y)) return void startRide(p.x, p.y);
  if (ch === SCANNER_ON && W_.map.alarm && p.from && p.from.y > p.y) return void runScript(() => scannerAlarm(p.x));
  if (W_.map.indoor && ch === 'm' && p.dir === 'down' && p.from && tileAt(p.from.x, p.from.y) !== 'm') {
    return void runScript(() => (labGuard() ? SCRIPTS.lab_no_exit(api) : exitInterior()));
  }
  if (S.repel > 0) {
    S.repel--;
    if (S.repel === 0) {
      runScript(async () => {
        await say('El efecto del Repelente se terminó.');
        const nextRepel = ['repelente_max', 'repelente_super', 'repelente'].find((k) => hasItem(k));
        if (nextRepel && (await ask(`¿Usar otro ${ITEMS[nextRepel].name}?`))) {
          S.repel = ITEMS[nextRepel].repel!;
          removeItem(nextRepel, 1);
          sfx('confirm');
          await say(`Usaste ${ITEMS[nextRepel].name}.`);
        }
      });
    }
  }
  // Getting into or out of the canoe splashes.
  if (p.from && (ch === '~') !== (tileAt(p.from.x, p.from.y) === '~')) sfx('splash');
  // Footsteps and grass rustle are silent: too many sounds at once bothered the player.
  if (TILE_INFO[ch]?.enc) { W_.rustle = { x: p.x, y: p.y, t0: null }; }
  if (poisonTick()) return;
  // The egg hatches by itself once the player has walked far enough with it.
  if (S.egg && hasItem(EGG.item) && S.stats.steps - S.egg.steps >= EGG.steps) return void runScript(() => api.eggHatch());
  // Route marker: walking right beside one saves the respawn point (it does not heal)
  if (!W_.map.indoor && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tileAt(p.x + dx, p.y + dy) === 'Щ')) {
    const cp = S.checkpoint;
    if (!cp || cp.map !== W_.map.id || cp.x !== p.x || cp.y !== p.y) {
      S.checkpoint = { map: W_.map.id, x: p.x, y: p.y };
      sfx('confirm');
      toast('Punto de control guardado. Si tus criaturas caen, volverás acá.', 3500);
    }
  }
  // Parks with zones (Mi Zoo): crossing into another zone shows its name, like a sign at the edge of each area.
  if (W_.map.parkZones) {
    const z = parkZone(W_.map, p.x, p.y);
    if (z && W_.parkZone !== z.id) { if (W_.parkZone) toast(z.name, 2600); W_.parkZone = z.id; }
  }
  // Scripted triggers
  for (const tr of W_.map.triggers ?? []) {
    if (p.x >= tr.x && p.x < tr.x + tr.w && p.y >= tr.y && p.y < tr.y + tr.h && cond(tr.cond)) {
      const npc = W_.npcs.find((n) => n.def.script === tr.script);
      return void runScript(() => SCRIPTS[tr.script](api, npc?.def ?? tr));
    }
  }
  // Trainers that can see you
  for (const n of W_.npcs) {
    const t = n.def.trainer;
    if (!t || !n.visible || flag(`tr_${t.id}`) || !n.def.sight) continue;
    if (sees(n)) return void runScript(() => trainerSpotted(n));
  }
  // Wild encounters. Grass never holds water creatures; they live in the water (canoe or rod). Caves have their own
  // biome: ground, rock, poison and bug creatures come out on any floor tile, with plain grass patches staying rare.
  if ((W_.map.enc || W_.map.fish) && S.party.some((c) => c.hp > 0)) {
    const base = W_.map.enc?.rate ?? 0.1;
    const cave = W_.map.theme === 'cueva';
    const surfing = ch === '~';
    const grass = !!TILE_INFO[ch]?.enc;
    const biome = tileBiome(W_.map, tileAt, p.x, p.y);
    const floor = cave && !surfing && !TILE_INFO[ch]?.solid;
    if (biome && (surfing || grass || floor || biome === 'sand')) {
      const pick = encounterList(W_.map, biome, isCave(W_.map) ? 1 : W_.map.indoor ? 0 : nightLevel(), p.x, p.y); // caves: always the night crowd
      const rate = surfing ? Math.max(0.1, base * 0.7) : biome === 'sand' ? Math.min(0.08, base) : floor && !grass ? Math.min(0.1, base) : base;
      if (pick.length && worldRng.chance(rate)) {
        const e = worldRng.weighted(pick.map(([sp, lo, hi, w]) => ({ sp, lo, hi, w })));
        const lvl = worldRng.int(e.lo, e.hi);
        const lead = S.party.find((c) => c.hp > 0);
        if (S.repel > 0 && lvl < lead.level) return;
        return void runScript(() => wildBattle(e.sp, lvl));
      }
    }
  }
}

function sees(n) {
  const p = W_.player;
  if (n.def.look === 'swimmer' && tileAt(p.x, p.y) !== '~') return false; // swimmers only challenge people who are on the water
  if (n.def.adjacent) { // only wakes up when the player stands right next to it, from any side
    const ax = p.x - n.x, ay = p.y - n.y;
    if (Math.abs(ax) + Math.abs(ay) !== 1) return false;
    n.dir = ax === 1 ? 'right' : ax === -1 ? 'left' : ay === 1 ? 'down' : 'up';
    return true;
  }
  if (!W_.map.indoor) return seesAround(n);
  const [dx, dy] = DIRS[n.face ?? n.dir]; // patrolling trainers watch the trail even while stepping sideways
  const fog = fogLeft(); // in the fog room nobody sees far: the thicker the fog, the shorter the look
  for (let i = 1; i <= (fog ? Math.min(n.def.sight, 4 - fog) : n.def.sight); i++) {
    const x = n.x + dx * i;
    const y = n.y + dy * i;
    if (x === p.x && y === p.y) return true;
    if (tileAt(x, y) !== '~' && solidAt(x, y, { ignorePlayer: true })) return false; // trainers see across open water
  }
  return false;
}

/** True when nothing on (x, y) stops a trainer's eyes: trees, walls, rocks and people do; open water does not. */
function seeThrough(x: number, y: number, n) {
  if (tileAt(x, y) === '~') return collAt(W_.map, x, y) !== true && !W_.npcs.some((o) => o !== n && o.visible && o.x === x && o.y === y);
  return !solidAt(x, y, { ignorePlayer: true, self: n });
}

/** Clear straight view from the trainer to (tx, ty): every tile the line crosses (both, where it passes a corner) is open. */
function clearView(n, tx: number, ty: number) {
  const ax = Math.abs(tx - n.x), ay = Math.abs(ty - n.y), sx = Math.sign(tx - n.x), sy = Math.sign(ty - n.y);
  let x = n.x, y = n.y, ix = 0, iy = 0;
  while (ix < ax || iy < ay) {
    const d = (1 + 2 * ix) * ay - (1 + 2 * iy) * ax; // which edge the line crosses next (0: exactly through a corner)
    if (d === 0) {
      if (!(x + sx === tx && y === ty) && !seeThrough(x + sx, y, n)) return false;
      if (!(x === tx && y + sy === ty) && !seeThrough(x, y + sy, n)) return false;
      x += sx; y += sy; ix++; iy++;
    } else if (d < 0) { x += sx; ix++; } else { y += sy; iy++; }
    if (x === tx && y === ty) return true;
    if (!seeThrough(x, y, n)) return false;
  }
  return true;
}

/**
 * Outdoors a trainer sees all around: the player is spotted anywhere within `sight` steps (counted as walking steps,
 * so the same reach the old straight line had, now in every direction) with a clear view and a way to walk up.
 * The way is kept on the NPC for trainerSpotted.
 */
function seesAround(n) {
  const p = W_.player, r = n.def.sight;
  const d = Math.abs(p.x - n.x) + Math.abs(p.y - n.y);
  if (d < 1 || d > r || !clearView(n, p.x, p.y)) return false;
  // walkers keep to dry ground when they can; swimmers, and anyone with only water between, cross it
  const path = (tileAt(n.x, n.y) !== '~' && approachPath(n, p.x, p.y, r + 2, false)) || approachPath(n, p.x, p.y, r + 2, true);
  if (!path) return false;
  n.spotPath = path;
  return true;
}

/** Shortest walk (at most `max` steps) for a trainer to a tile next to (tx, ty); with `water`, open water counts as a way. */
function approachPath(n, tx: number, ty: number, max: number, water: boolean): [number, number][] | null {
  const start = `${n.x},${n.y}`;
  const near = (x: number, y: number) => Math.abs(x - tx) + Math.abs(y - ty) === 1;
  if (near(n.x, n.y)) return [];
  const prev = new Map<string, string | null>([[start, null]]);
  let layer: [number, number][] = [[n.x, n.y]];
  for (let step = 0; step < max && layer.length; step++) {
    const next: [number, number][] = [];
    for (const [cx, cy] of layer) for (const [dx, dy] of Object.values(DIRS) as number[][]) {
      const nx = cx + dx, ny = cy + dy, k = `${nx},${ny}`;
      if (prev.has(k) || (nx === tx && ny === ty) || !seeThrough(nx, ny, n) || (!water && tileAt(nx, ny) === '~') || W_.map.doorWarps?.[k] || tileAt(nx, ny) === 'm') continue;
      prev.set(k, `${cx},${cy}`);
      if (near(nx, ny)) {
        const path: [number, number][] = [];
        for (let c: string | null = k; c && c !== start; c = prev.get(c) ?? null) path.unshift(c.split(',').map(Number) as [number, number]);
        return path;
      }
      next.push([nx, ny]);
    }
    layer = next;
  }
  return null;
}

async function trainerSpotted(n) {
  sfx('encounter');
  playMusic('spotted', { resume: musicFor(W_.map.id, W_.map) });
  if (n.spotPath) faceTile(n, W_.player.x, W_.player.y); // turns to the player before the "!"
  W_.emote = { npc: n, until: performance.now() + 700 };
  await wait(700);
  W_.emote = null;
  const p = W_.player;
  if (n.spotPath) {
    // seen from all around (outdoors): turn to the player, then walk the way found around rocks and trees
    const path = n.spotPath;
    n.spotPath = null;
    for (const [nx, ny] of path) {
      n.dir = ny < n.y ? 'up' : ny > n.y ? 'down' : nx < n.x ? 'left' : 'right';
      await npcStep(n, nx - n.x, ny - n.y);
    }
    faceTile(n, p.x, p.y);
  } else {
    // walk up to the player
    if (n.face) n.dir = n.face;
    const [dx, dy] = DIRS[n.dir];
    while (Math.abs(p.x - n.x) + Math.abs(p.y - n.y) > 1) {
      await npcStep(n, dx, dy);
    }
  }
  p.dir = opposite(n.dir);
  await trainerTalk(n);
  playMusic(musicFor(W_.map.id, W_.map));
}

/**
 * Cells the player can walk to from where they stand, with (bx, by) taken as blocked and `self` out of the way.
 * Other people do not count (only gates and blockers do): someone else standing in the same pass, like a person
 * waiting next to a bridge, must not hide that `self` blocks it too.
 */
function reachFromPlayer(bx: number, by: number, self) {
  const p = W_.player;
  const seen = new Set<string>([`${p.x},${p.y}`]);
  const q: [number, number][] = [[p.x, p.y]];
  for (let i = 0; i < q.length; i++) {
    const [cx, cy] = q[i];
    for (const [dx, dy] of Object.values(DIRS) as number[][]) {
      const nx = cx + dx, ny = cy + dy, k = `${nx},${ny}`;
      if (seen.has(k) || (nx === bx && ny === by) || solidAt(nx, ny, { self, ignorePlayer: true, player: true, walls: true })) continue;
      seen.add(k);
      q.push([nx, ny]);
    }
  }
  return seen.size;
}
/** True when someone standing on (x, y) would cut the player off from part of the map (a one-tile corridor, a doorway). */
function cutsPlayerOff(x: number, y: number, self, all = reachFromPlayer(-1, -1, self)) {
  return reachFromPlayer(x, y, self) < all - 1;
}
/**
 * Nobody may leave the player stuck: a trainer who walked up to the player and now stands in a narrow pass
 * (a bridge, a one-tile corridor) goes back to its own spot, or, when that spot blocks too or cannot be reached,
 * walks to the nearest tile where it blocks nothing. Called by runScript.
 */
async function clearTheWay(n) {
  const mapId = W_.map.id;
  if (!n.visible || n.def.gate || n.def.blocker) return;
  const all = reachFromPlayer(-1, -1, n);
  if (!cutsPlayerOff(n.x, n.y, n, all)) return;
  const home = `${n.def.x},${n.def.y}`;
  if (!cutsPlayerOff(n.def.x, n.def.y, n, all) && !solidAt(n.def.x, n.def.y, { self: n }) && await walkNpcPath(n, new Set([home]))) {
    n.dir = n.def.dir ?? 'down';
    return;
  }
  if (W_.map.id !== mapId) return;
  const start = `${n.x},${n.y}`;
  const prev = new Map<string, string | null>([[start, null]]);
  const q: [number, number][] = [[n.x, n.y]];
  let end: string | null = null;
  for (let i = 0; i < q.length && !end && i < 400; i++) {
    const [cx, cy] = q[i];
    for (const [dx, dy] of Object.values(DIRS) as number[][]) {
      const nx = cx + dx, ny = cy + dy, k = `${nx},${ny}`;
      if (prev.has(k) || solidAt(nx, ny, { self: n }) || W_.map.doorWarps?.[k] || tileAt(nx, ny) === 'm' || W_.map.warps?.some((w) => w.x === nx && w.y === ny)) continue;
      prev.set(k, `${cx},${cy}`);
      if (!cutsPlayerOff(nx, ny, n, all)) { end = k; break; }
      q.push([nx, ny]);
    }
  }
  if (!end || W_.map.id !== mapId) return;
  await walkNpcPath(n, new Set([end]));
}

const tollPaidAt: Record<string, number> = {};
const tollTries: Record<string, number> = {};
const opposite = (d) => ({ up: 'down', down: 'up', left: 'right', right: 'left' })[d];

function npcStep(n, dx, dy) {
  return new Promise((res) => {
    n.from = { x: n.x, y: n.y };
    n.x += dx;
    n.y += dy;
    n.moving = true;
    n.dur = WALK_MS;
    // a step that follows another one right away (same frame) starts with the time left over from it
    n.t = n.endAt === W_.anim ? Math.min(n.carry ?? 0, WALK_MS / 2) : 0;
    n.step = (n.step ?? 0) + 1; // alternates the left and right foot
    n.onDone = res;
  });
}

function findNpc(key: string) {
  return W_.npcs.find((o) => o.def.id === key || (o.def.script === 'starter' && o.def.species === key));
}
function faceTile(n, tx: number, ty: number) {
  const ax = tx - n.x, ay = ty - n.y;
  n.dir = Math.abs(ax) >= Math.abs(ay) ? (ax < 0 ? 'left' : 'right') : (ay < 0 ? 'up' : 'down');
}
/** Breadth-first walk of an NPC to the nearest of `goals` ("x,y" keys), facing each step. */
async function walkNpcPath(n, goals: Set<string>) {
  const start = `${n.x},${n.y}`;
  if (goals.has(start)) return true;
  const prev = new Map<string, string | null>([[start, null]]);
  const q: [number, number][] = [[n.x, n.y]];
  let end: string | null = null;
  for (let i = 0; i < q.length && !end; i++) {
    const [cx, cy] = q[i];
    for (const [dx, dy] of Object.values(DIRS) as number[][]) {
      const nx = cx + dx, ny = cy + dy, k = `${nx},${ny}`;
      const exit = goals.has(k); // an exit tile (door mat) can be a destination but is never walked across on the way
      if (prev.has(k) || solidAt(nx, ny, { self: n }) || (!exit && (W_.map.doorWarps?.[k] || tileAt(nx, ny) === 'm'))) continue;
      prev.set(k, `${cx},${cy}`);
      if (goals.has(k)) { end = k; break; }
      q.push([nx, ny]);
    }
  }
  if (!end) return false;
  const path: string[] = [];
  for (let k: string | null = end; k && k !== start; k = prev.get(k) ?? null) path.unshift(k);
  for (const k of path) {
    const [nx, ny] = k.split(',').map(Number);
    n.dir = ny < n.y ? 'up' : ny > n.y ? 'down' : nx < n.x ? 'left' : 'right';
    await npcStep(n, nx - n.x, ny - n.y);
  }
  return true;
}

/** Places an out-of-sight NPC on the farthest free tile (within `steps`, ahead of `prefer` first) and walks it to (x, y). */
async function walkIn(n, x: number, y: number, steps: number, prefer: number[] | null) {
  const p = W_.player;
  n.gone = false;
  n.visible = false;
  const free = (cx, cy) => !solidAt(cx, cy, { self: n }) && !W_.map.doorWarps?.[`${cx},${cy}`];
  const start = { x, y };
  const dist = new Map([[`${x},${y}`, 0]]);
  const q = [start];
  let far = start, farScore = -1;
  while (q.length) {
    const c = q.shift();
    const d = dist.get(`${c.x},${c.y}`);
    const ahead = prefer ? (c.x - p.x) * prefer[0] + (c.y - p.y) * prefer[1] : 0;
    const score = d + (ahead > 0 ? 100 : 0) + (Math.abs(c.x - p.x) + Math.abs(c.y - p.y) < 3 ? -200 : 0);
    if (score > farScore) { far = c; farScore = score; }
    if (d >= steps) continue;
    for (const [dx, dy] of Object.values(DIRS) as number[][]) {
      const nx = c.x + dx, ny = c.y + dy, k = `${nx},${ny}`;
      if (dist.has(k) || (nx === p.x && ny === p.y) || !free(nx, ny)) continue;
      dist.set(k, d + 1);
      q.push({ x: nx, y: ny });
    }
  }
  n.x = n.ox = far.x; n.y = n.oy = far.y; n.moving = false;
  n.visible = true;
  await wait(250);
  await walkNpcPath(n, new Set([`${x},${y}`]));
  n.ox = n.x; n.oy = n.y;
}

function updateNpc(n, now, dt) {
  if (n.moving) {
    n.t += dt;
    if (n.t >= n.dur) {
      n.moving = false;
      n.carry = n.t - n.dur;
      n.endAt = W_.anim;
      n.onDone?.();
      n.onDone = null;
    }
    return;
  }
  // Route trainers that pace along the trail: they keep facing it while they walk back and forth
  if (n.def.patrol && n.visible && !W_.scriptRunning && !input.busy) {
    if (now < n.wanderAt) return;
    n.wanderAt = now + 1100 + worldRng.next() * 1900;
    const [px, py, len] = n.def.patrol;
    const sgn = n.pdir ?? 1;
    const nx = n.x + px * sgn, ny = n.y + py * sgn;
    const off = (nx - n.ox) * px + (ny - n.oy) * py;
    if (Math.abs(off) > len || solidAt(nx, ny, { self: n }) || W_.map.doorWarps?.[`${nx},${ny}`] || tileAt(nx, ny) === 'm') { n.pdir = -sgn; return; }
    // The sprite shows the way it walks (not the way it watches), and goes back to watching the trail when it stops.
    n.face ??= n.dir;
    n.dir = px * sgn > 0 ? 'right' : px * sgn < 0 ? 'left' : py * sgn > 0 ? 'down' : 'up';
    void npcStep(n, px * sgn, py * sgn).then(() => { n.dir = n.face; });
    return;
  }
  // Townsfolk that stand still glance around now and then, and turn toward the player when they pass close by.
  if (!n.def.wander && n.visible && !W_.scriptRunning && !input.busy && n.def.look && n.def.look !== 'ball' && n.def.look !== 'machine' && n.def.look !== 'repetidora'
      && !n.def.script && !n.def.trainer && !n.def.sight && !n.def.patrol && !n.def.gate && !n.def.blocker && !n.def.critter && !String(n.def.look).startsWith('animal:')) {
    n.glanceAt ??= now + 1500 + worldRng.next() * 5000;
    if (now >= n.glanceAt) {
      n.glanceAt = now + 2500 + worldRng.next() * 6000;
      const p = W_.player;
      const near = Math.abs(p.x - n.x) + Math.abs(p.y - n.y) <= 3;
      if (near && worldRng.chance(0.6)) n.dir = Math.abs(p.x - n.x) > Math.abs(p.y - n.y) ? (p.x > n.x ? 'right' : 'left') : (p.y > n.y ? 'down' : 'up');
      else if (worldRng.chance(0.3)) n.dir = worldRng.pick(Object.keys(DIRS));
    }
    return;
  }
  if (!n.def.wander || !n.visible || W_.scriptRunning || input.busy) return;
  if (now < n.wanderAt) return;
  n.wanderAt = now + 1500 + worldRng.next() * 3000;
  const d = worldRng.pick(Object.keys(DIRS));
  n.dir = d;
  const [dx, dy] = DIRS[d];
  const nx = n.x + dx;
  const ny = n.y + dy;
  if (Math.abs(nx - n.ox) > 2 || Math.abs(ny - n.oy) > 2) return;
  if (solidAt(nx, ny, { self: n })) return;
  if (W_.map.doorWarps?.[`${nx},${ny}`] || tileAt(nx, ny) === 'm') return;
  npcStep(n, dx, dy);
}

// ---------------------------------------------------------------- interaction
const TALK_ACROSS = new Set(['n', 'Պ', 'Ꭾ', 'Ꭼ']); // counters, the Mi Zoo ticket window and its turnstiles
function interact() {
  const p = W_.player;
  const [dx, dy] = DIRS[p.dir];
  let tx = p.x + dx;
  let ty = p.y + dy;
  // talk across counters (and across the Mi Zoo turnstiles and its ticket window)
  if (TALK_ACROSS.has(tileAt(tx, ty))) { tx += dx; ty += dy; }
  const lever = W_.map.puzzle?.levers.find((l) => l.x === tx && l.y === ty);
  if (lever && W_.gp && !(W_.map.puzzle?.openFlag && flag(W_.map.puzzle.openFlag))) return void runScript(() => pullLever(lever));
  const pz = W_.map.puzzle;
  if (pz?.tubs && W_.gp) {
    if (pz.tubs.some(([x, y]) => x === tx && y === ty)) return void runScript(() => takeCamalote());
    const cross = pz.gates.find((o) => o.planted && o.tiles.some(([x, y]) => x === tx && y === ty));
    if (cross && !W_.gp.planted.has(cross.planted)) return void runScript(() => plantCamalote(cross));
    if (W_.gp.carry && tileAt(tx, ty) === VIVERO.ACEQUIA) return void runScript(() => say('Acá el camalote se iría con la corriente. Va entre las estacas.'));
  }
  const panel = (W_.map.cranes ?? []).flatMap((c) => c.panels.map((pn) => ({ c, pn }))).find((o) => o.pn[0] === tx && o.pn[1] === ty);
  if (panel) return void runScript(() => callCrane(panel.c, panel.pn[2]));
  const n = W_.npcs.find((o) => o.visible && o.x === tx && o.y === ty);
  if (n) return void runScript(() => talkTo(n));
  const it = W_.items.find((o) => o.x === tx && o.y === ty);
  if (it) return void runScript(() => pickItem(it));
  if (W_.legend && W_.legend.x === tx && W_.legend.y === ty) return void runScript(() => legendEncounter(W_.legend));
  const key = `${p.x + dx},${p.y + dy}`;
  if (W_.map.toll?.signs?.[key]) return void runScript(() => say(W_.map.toll.signs[key]));
  // poste indicador de un cruce (fingerposts.ts): a dónde lleva cada rumbo
  if (W_.map.posts?.[key]) return void runScript(() => say(`Cartel indicador: ${W_.map.posts[key].split('\n').join(' — ')}`));
  if (tileAt(p.x + dx, p.y + dy) === 'S' && W_.map.signText?.[key]) {
    return void runScript(() => say(W_.map.signText[key].split('\n').join(' — ')));
  }
  // things on the wall or on a stand that can be read (m.reads: { 'x,y': text }), e.g. the Mi Zoo park map and brochures
  if (W_.map.reads?.[key]) return void runScript(() => say(W_.map.reads[key]));
  if (tileAt(p.x + dx, p.y + dy) === 'B') return void runScript(() => say(worldRng.pick(BOOKS)));
  if (tileAt(p.x + dx, p.y + dy) === 'Щ') return void runScript(() => milestoneRest());
  if (tileAt(p.x + dx, p.y + dy) === 'E') return void runScript(() => sleepInBed());
  if (tileAt(p.x + dx, p.y + dy) === 'P' && !n) return void runScript(() => openPC());
  if (tileAt(p.x + dx, p.y + dy) === '%') return void runScript(() => cutBush(p.x + dx, p.y + dy));
  if (tileAt(p.x + dx, p.y + dy) === '\\') {
    return void runScript(() => say(
      !hasItem('guantes') ? 'Una roca muy pesada. Haría falta algo para empujarla.'
        : !flag(badgeOf('tacuarembo')) ? 'Una roca pesada. Los Guantes de Domador no alcanzan todavía: hace falta la Medalla Tacuarembó.'
        : 'Una roca pesada. Con los Guantes de Domador podés empujarla caminando contra ella.'
    ));
  }
  if (tileAt(p.x + dx, p.y + dy) === '~') {
    // On the shore with the canoe (and a current it can take): a small question instead of sailing off by walking.
    if (tileAt(p.x, p.y) !== '~' && hasItem('canoa')) {
      if (flag(badgeOf('rivera'))) {
        return void runScript(async () => {
          if (hasItem('cana_pescar') || hasItem('cana_buena') || hasItem('cana_super')) {
            // both tools: short list (touch and keyboard); Cancelar does nothing
            const opts = ['Usar canoa', 'Pescar', 'Cancelar'];
            const r = await choose(opts, { cancel: true, cls: 'menu-sub' });
            if (r === 0) canoeStep = p.dir;
            else if (r === 1) await fish();
          } else if (await ask('¿Querés usar la canoa?')) canoeStep = p.dir;
        });
      }
      return void runScript(async () => {
        await say('La Canoa no aguanta esta corriente todavía: hace falta la Medalla Rivera.');
        if (hasItem('cana_pescar') || hasItem('cana_buena') || hasItem('cana_super')) await fish();
      });
    }
    return void runScript(() => fish());
  }
}

/** Beds at home and in Policlínicas let the player sleep until 8:00 the next morning (to reach a weekday event). */
async function milestoneRest() {
  const S = state();
  await say(['Un mojón de la ruta, con el kilómetro pintado en rojo. El punto de control quedó anotado.', 'Al abrigo del mojón se puede armar la rueda del mate para descansar un rato con el equipo.']);
  const mateKey = ['te_marcela', 'mate', 'mate_dulce'].find((k) => hasItem(k));
  const canRecall = S.party.some((c) => relearnableMoves(c).length > 0);
  const opts: string[] = [];
  if (mateKey) opts.push(`Armar la rueda (usa 1 ${ITEMS[mateKey].name})`);
  if (canRecall) opts.push('Recordar un movimiento');
  opts.push('Seguir viaje');
  if (opts.length === 1) {
    await say('No llevás ningún Mate encima para cebar en este tramo.');
    return;
  }
  const pick = await choose(opts, { cls: 'menu-sub' });
  if (pick < 0 || opts[pick] === 'Seguir viaje') return;
  if (opts[pick].startsWith('Armar la rueda') && mateKey) {
    removeItem(mateKey, 1);
    for (const c of S.party) {
      if (c.hp > 0) c.hp = Math.min(maxHp(c), c.hp + Math.max(1, Math.ceil(maxHp(c) * 0.5)));
      for (const m of c.moves) {
        const cap = MOVES[m.id]?.pp ?? m.pp;
        m.pp = Math.min(cap, m.pp + Math.max(1, Math.ceil(cap * 0.5)));
      }
    }
    sfx('heal');
    const lead = S.party.find((c) => c.hp > 0) ?? S.party[0];
    if (lead) {
      const nat = NATURES[natureOf(lead)];
      const mood = nat.up === 'atk' || nat.up === 'spe'
        ? `${displayName(lead)} vigila el horizonte con inquietud mientras pasa el mate.`
        : nat.up === 'def' || nat.up === 'spd'
          ? `${displayName(lead)} se echa tranquilo junto al termo, cuidando al resto del grupo.`
          : `${displayName(lead)} se acerca curioso al vapor del agua caliente.`;
      await say([mood, 'El equipo recuperó la mitad de sus PS y PP al costado de la ruta.']);
    }
    if (canRecall && (await ask('Mientras sigue la rueda, ¿querés que alguna criatura recuerde un viejo movimiento?'))) {
      await relearnAtMilestone();
    }
    return;
  }
  if (opts[pick] === 'Recordar un movimiento') await relearnAtMilestone();
}

async function relearnAtMilestone() {
  const S = state();
  const compat = (c) => relearnableMoves(c).length ? { ok: true, label: 'Puede recordar' } : { ok: false, label: 'Al día' };
  const idx = await openParty({ mode: 'item', title: '¿Quién recuerda?', compat });
  if (idx == null || idx < 0) return;
  const c = S.party[idx];
  const pool = relearnableMoves(c);
  if (!pool.length) return say(`${displayName(c)} no tiene movimientos anteriores para recordar.`);
  const mvIdx = await choose(pool.map((m) => ({ label: MOVES[m].name, hint: `${MOVES[m].cat === 'est' ? 'Est.' : `Pot. ${MOVES[m].power}`} · PP ${MOVES[m].pp}` })), { cls: 'menu-shop', title: 'Recordar ataque' });
  if (mvIdx < 0) return;
  await learnFlow(c, pool[mvIdx]);
}

async function sleepInBed() {
  const own = W_.map.id === 'casa_jugador' || W_.map.theme === 'poli';
  if (!own) return say('Es la cama de otra persona. Mejor no tocarla.');
  await say(`Hoy es ${fullText()}.`);
  if (!(await ask('¿Querés dormir hasta mañana?'))) return;
  await fadeOut(450);
  sleepUntil(8);
  await wait(500);
  await fadeIn(450);
  await say(`Dormiste bien. Hoy es ${capital(weekday())} ${dateText()}.`);
}

const BOOKS = [
  'Un libro: "Guía de aves del Uruguay". Hay un dibujo de un hornero en su nido.',
  'Un libro: "Recetas de la abuela". La página del arroz con leche está manchada.',
  'Un libro: "Historia del candombe". Tiene fotos de llamadas en Barrio Sur.',
  'Un libro: "Tipos de criaturas". Fuego vence a Planta, Planta vence a Agua, Agua vence a Fuego.',
  'Un libro: "Leyendas orientales". Habla de un ave enorme que trae el viento pampero.',
];

async function talkTo(n) {
  setTalker(n.def); // the dialog face is the person you talk to (faces.ts)
  try { return await talkToNpc(n); } finally { setTalker(null); }
}

async function talkToNpc(n) {
  const p = W_.player;
  if (n.def.look && n.def.look !== 'ball') n.dir = opposite(p.dir);
  const d = n.def;
  if (d.trainer) return trainerTalk(n);
  if (d.script) return SCRIPTS[d.script](api, d);
  if (d.text) {
    if (foggyHere() && !d.critter && !d.protest) return say(fogTalk(n));
    const text = !d.critter && !d.gate && !d.blocker && outdoorNight() ? nightTalk(d.text, d.x, d.y) : d.text;
    const g = localGossip(d);
    return say(g ? [...(Array.isArray(text) ? text : [text]), g] : text);
  }
}

/** Townsfolk of a city whose gym the player has beaten, or everyone once the league is won, sometimes add a remark about it. */
function localGossip(d) {
  const m = W_.map;
  if (m.indoor || d.critter || d.gate || d.trainer || d.script) return null;
  if (((d.x * 5 + d.y * 11) % 3) !== 0) return null;
  if (flag('champion')) {
    const L = ['Dicen que alguien venció a la Liga entera. Con razón se vive más tranquilo.', 'Ahora el cielo está despejado. Ojalá dure.', 'Se habla del campeón en todos los almacenes del país.'];
    return L[(d.x + d.y) % L.length];
  }
  const stop = (STOPS as any[]).find((st) => st.id === m.id && st.gym);
  if (stop && flag(badgeOf(stop.id))) {
    const L = ['Te vi ganar en el gimnasio. ¡Qué combate!', 'Andá y contale al resto: en este pueblo ya hay un domador de verdad.', 'Dicen que venciste a nuestro líder. Bien hecho, che.'];
    return L[(d.x + d.y) % L.length];
  }
  return null;
}

const FOG_TALK = [
  ['No se ve nada con esta niebla. Ni siquiera sé si es de día.', 'Alguien tiene que hacer algo contra la banda del PP.'],
  ['Hace días que no veo el sol. Esa niebla no es natural.', 'Ya es hora de que alguien frene al Proyecto Pampero.'],
  ['Salí a caminar y casi me caigo al río. No se ve a dos pasos.', 'Dicen que las máquinas del PP la hacen. Que alguien las apague.'],
  ['Con esta niebla no me animo ni a cruzar la calle.', 'Alguien debería meterse con el PP, antes de que empeore.'],
  ['Todo gris, todo húmedo. Así no se puede trabajar.', 'Quiero que alguien le haga frente a esa banda del PP.'],
];
const fogTalk = (n) => FOG_TALK[(n.def.x * 7 + n.def.y * 3) % FOG_TALK.length];
/** The zone is under PP fog: a running machine here, or the Cabo Polonio / Quebrada fog that has not been cleared. */
function foggyHere() {
  const m = W_.map;
  if (m.indoor || m.dark) return false;
  return activeMachines().length > 0 || (m.id === 'cabo' && !flag('cabo_clear')) || ((m.id === 'quebrada' || m.id === 'quebrada_cuervos') && !flag('quebrada_clear'));
}

// Tiles that give light to the WebGL layer: [dy = height of the glow inside the tile, radius in logical px, colour, strength].
const LIGHT_TILES = {
  '|': { dy: 3, r: 30, color: 0xffd890, s: 0.7 },
  'Σ': { dy: 4, r: 30, color: 0xffd890, s: 0.7 },
  'П': { dy: 8, r: 26, color: 0xff9a40, s: 0.85, always: true },
  w: { dy: 8, r: 16, color: 0xffe0a0, s: 0.45 },
};

// Rematches: a common trainer belongs to the first gym ahead of their map (everything before Trinidad
// belongs to Trinidad's medal) and only offers a rematch once you hold the medal two gyms later.
// Each extra medal (and the Liga) raises the tier: stronger, already evolved teams.
// Rivals, leaders and bosses use scripts, not this path.
const RM_BONUS = [0, 4, 7, 10, 13, 16, 19, 22, 25, 28];
export function rematchTier(mapId, team = []) {
  const ref = refGymOrder(mapId, Math.max(0, ...team.map((m) => m[1])));
  const progress = badgeCount() + (flag('champion') ? 1 : 0);
  return Math.max(0, Math.min(RM_BONUS.length - 1, progress - ref - 1));
}

function rematchTeam(team, tier) {
  return team.map(([sp, lv]) => {
    const level = Math.min(90, lv + RM_BONUS[tier]);
    let key = sp;
    for (let evo = SPECIES[key].evo; evo && !evo.stone && level >= evo.lvl; evo = SPECIES[key].evo) key = evo.to;
    return [key, level];
  });
}

async function trainerTalk(n) {
  const t = n.def.trainer;
  if (flag(`tr_${t.id}`)) {
    const tier = rematchTier(W_.map.id, t.team);
    if (tier < 1 || flag(`rm${tier}_${t.id}`)) return say(t.after, { name: t.name });
    await say([t.after, 'Estuve entrenando desde la última vez.'].flat().filter(Boolean), { name: t.name });
    if (!(await ask('¿Aceptás una revancha?'))) return;
    const res = await api.battle({ ...t, intro: ['Ahora no me vas a ganar tan fácil.'], team: rematchTeam(t.team, tier), prize: Math.round(t.prize * (1 + tier * 0.8)) });
    if (res === 'win') setFlag(`rm${tier}_${t.id}`);
    return;
  }
  const res = await api.battle(t);
  if (res === 'win') {
    setFlag(`tr_${t.id}`);
    if (t.after) await say(t.after, { name: t.name });
    if (n.def.gives && !hasItem(n.def.gives)) await api.give(n.def.gives); // p. ej. el último recluta de la radio entrega la llave de la dirección
    if (n.def.gate) refreshEntities();
  }
}

async function pickItem(it) {
  setFlag(`it_${it.id}`);
  addItem(it.item, 1);
  refreshEntities();
  jingle(isKeyItem(it.item) ? 'key' : 'item'); // plays while the text is up; nothing waits for it afterwards
  await say(it.hidden ? `¡Había algo escondido! Obtuviste ${ITEMS[it.item].name}.` : `¡Obtuviste ${ITEMS[it.item].name}!`);
  await questTabHint(it.item);
  await blueprintPieceHint(it.item);
}

/** The first errand object explains where it went: the Misión tab of the bag lists what is still to be handed over. */
async function questTabHint(item) {
  if (ITEMS[item].pocket !== 'quest' || flag('ev_quest_tab')) return;
  setFlag('ev_quest_tab');
  await say('Es un encargo: quedó en la pestaña Misión de la mochila, y desaparece cuando lo entregás.');
}

async function blueprintPieceHint(item: string) {
  const bp = findBlueprintForItem(item);
  if (!bp) return;
  const res = resolveBlueprint(bp, state());
  if (res.status === 'partial' && !flag(`ev_bp_hint_${bp.id}`)) {
    setFlag(`ev_bp_hint_${bp.id}`);
    if (!flag('ev_bp_intro')) {
      setFlag('ev_bp_intro');
      await say('Esta pieza parece ser parte de un objeto más grande. Se anotó un plano incompleto en el Diario (pestaña Planos).');
    } else {
      toast('Pieza anotada en Diario → Planos (???)', 2400);
    }
  } else if (res.status === 'ready' && !flag(`ev_bp_ready_${bp.id}`)) {
    setFlag(`ev_bp_ready_${bp.id}`);
    toast(`¡Tenés todas las piezas de ${bp.title}!`, 2600);
  }
}

async function legendEncounter(L) {
  await say(L.text);
  sfx('encounter');
  const c = createCreature(L.species, L.level);
  const res = await runBattle({ foes: [c], wild: true, bg: battleBg(), music: 'battle', weather: L.species === 'pamperon' ? 'pampero' : battleWeather() });
  if (res === 'caught') setFlag(L.flag);
  else if (res === 'win') await say(`${SPECIES[L.species].name} desapareció… Quizás vuelva más tarde.`);
  if (res === 'lose') await blackout();
  refreshEntities();
}

async function cutBush(x, y) {
  if (!hasItem('machete')) return say('Un zarzal espeso y espinoso. Con algo filoso se podría abrir paso.');
  if (W_.map.id === 'fraybentos' && !flag(badgeOf('fraybentos'))) return say('Un zarzal espeso. Para usar el Machete hace falta la Medalla de Fray Bentos.');
  if (W_.map.id !== 'fraybentos' && !flag(badgeOf('salto'))) return say('Un zarzal espeso. El Machete no alcanza todavía: hace falta la Medalla Salto.');
  await say('Un zarzal espeso. Con el Machete se puede abrir paso.');
  if (!(await ask('¿Cortar el zarzal?'))) return;
  sfx('cut');
  W_.rustle = { x, y, t0: null };
  setFlag(`cl_${W_.map.id}_${x}_${y}`);
  W_.tiles[y] = W_.tiles[y].slice(0, x) + '.' + W_.tiles[y].slice(x + 1);
  await say('¡Despejaste el camino!');
}

/** Cities the Silbato del Hornero can reach: visited maps with a Policlínica facade. */
/** Gets on or off the bicycle (menu item). Returns the message to show. */
export function toggleBike() {
  const m = W_.map;
  if (m.indoor) return 'No se puede usar la bicicleta bajo techo.';
  if (W_.bike) {
    if (m.bikeOnly) return 'En la Ciclovía hay que ir en bicicleta.';
    W_.bike = false;
    return 'Te bajaste de la bicicleta.';
  }
  W_.bike = true;
  sfx('bell');
  return 'Te subiste a la bicicleta.';
}

export const isRidingBike = () => !!W_.bike;

export function quickToggleBike() {
  const m = W_.map;
  if (!m) return;
  if (m.indoor) { toast('No se puede usar la bicicleta bajo techo.', 1800); return; }
  toast(toggleBike(), 1800);
}

export async function useQuickRod() {
  if (!W_.map || W_.scriptRunning || input.busy) return;
  const rod = hasItem('cana_super') ? 3 : hasItem('cana_buena') ? 2 : hasItem('cana_pescar') ? 1 : 0;
  if (!rod) return;
  const p = W_.player;
  const [dx, dy] = DIRS[p.dir];
  if (tileAt(p.x + dx, p.y + dy) !== '~') {
    toast('Parate frente al agua para lanzar la caña.', 2000);
    return;
  }
  await runScript(() => fish());
}

/** The tile in front of a specific door target on an outdoor map. */
export function doorFront(m, target) {
  const k = (m.doors ?? []).findIndex((d) => (typeof d === 'string' ? d === target : d.to === target));
  if (k < 0) return null;
  let n = 0;
  for (let y = 0; y < m.tiles.length; y++) for (let x = 0; x < m.tiles[y].length; x++) if (m.tiles[y][x] === 'D' && n++ === k) return { x, y: y + 1 };
  return null;
}

/** The tile in front of the Policlínica door of an outdoor map (its door may be anywhere on the facade). */
export function poliFront(m) {
  const k = (m.doors ?? []).findIndex((d) => /^poli_/.test(typeof d === 'string' ? d : d.to));
  if (k < 0) return null;
  let n = 0;
  for (let y = 0; y < m.tiles.length; y++) for (let x = 0; x < m.tiles[y].length; x++) if (m.tiles[y][x] === 'D' && n++ === k) return { x, y: y + 1 };
  return null;
}

export function flyPoints() {
  linkWorld();
  const out = [];
  for (const [id, m] of Object.entries(OUTDOOR)) {
    if (!flag(`v_${id}`)) continue;
    const f = poliFront(m) ?? (id === 'carmelo' ? doorFront(m, 'lab') : null);
    if (f) out.push({ id, name: m.name, ...f });
  }
  out.sort((a, b) => (STOP_INDEX[a.id] ?? 999) - (STOP_INDEX[b.id] ?? 999));
  return out;
}

export async function flyTo(pt) {
  sfx('door');
  await doWarp(pt.id, pt.x, pt.y, 'down');
}

/**
 * What a rod can pull out of a map's fishing table: the Caña Vieja only gets the most common creature
 * at the low end of its level range, the Caña Buena the two most common up to the middle, and the
 * Súper Caña everything over the full range.
 */
export function fishFor(table, rod) {
  const byWeight = [...table].sort((a, b) => b[3] - a[3]);
  if (rod >= 3) return byWeight;
  const n = rod === 1 ? 1 : Math.min(2, byWeight.length);
  return byWeight.slice(0, n).map(([sp, lo, hi, w]) => [sp, lo, rod === 1 ? Math.min(hi, lo + 1) : Math.max(lo, Math.round((lo + hi) / 2)), w]);
}

/** Fishing: needs a rod and a `fish` table on the map. */
async function fish() {
  const rod = hasItem('cana_super') ? 3 : hasItem('cana_buena') ? 2 : hasItem('cana_pescar') ? 1 : 0;
  if (!rod) return say('El agua está turbia. Sin una caña, mejor no meterse.');
  const list = waterTable(W_.map, rod);
  if (!state().party.some((c) => c.hp > 0)) return say('Tus criaturas están debilitadas. Mejor no arriesgarse.');
  const contest = !!(state().contest as any)?.fish;
  if (contest && fishLeft() <= 0) return say('Se terminó el tiempo del concurso. Llevale tu mejor pez al juez.');
  const pl = W_.player;
  const [dx, dy] = DIRS[pl.dir];
  const fs = (W_.fishing = { phase: 'cast', tx: pl.x + dx, ty: pl.y + dy, dx, dy, t0: null });
  const to = (phase) => { fs.phase = phase; fs.t0 = null; };
  try {
    sfx('cast');
    await say('Lanzaste la caña al agua…', { auto: 700 });
    to('wait');
    await wait(1100 + worldRng.int(0, 1500));
    if (!worldRng.chance(contest ? 0.85 : 0.75)) {
      to('nothing');
      await wait(1100);
      W_.fishing = null;
      return say('No picó nada. Probá de nuevo.');
    }
    to('bite');
    sfx('bite');
    await wait(650);
    await say('¡Algo picó!', { auto: 600 });
  } finally {
    W_.fishing = null;
  }
  const e = worldRng.weighted(list.map(([sp, lo, hi, w]) => ({ sp, lo, hi, w })));
  if (contest) {
    // Fishing contest: the catch goes straight to the box and is judged afterwards.
    const S = state();
    if (fishLeft() <= 0) return say('Llegó tarde: se acabó el tiempo y la línea quedó floja.');
    const c = createCreature(e.sp, worldRng.int(e.lo, e.hi));
    c.ot = S.player.id;
    markCaught(c.species);
    S.stats.caught++;
    S.contest.uids.push(c.uid);
    S.box.push(c);
    sfx('catch');
    await say(`¡Sacaste un ${SPECIES[c.species].name} de nivel ${c.level}! Vale ${contestScore(c)} puntos.`);
    const left = Math.max(0, Math.ceil(fishLeft() / 1000));
    toast(`Tiempo restante: ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, 2500);
    return;
  }
  await wildBattle(e.sp, worldRng.int(e.lo, e.hi));
}

async function wildBattle(sp, lvl) {
  const c = createCreature(sp, lvl);
  const res = await runBattle({ foes: [c], wild: true, bg: battleBg(), weather: battleWeather() });
  if (res === 'lose') await blackout();
}

async function blackout() {
  const S = state();
  if (S.contest) {
    if ((S.contest as any).fish) api.fishContestFinish(null);
    else api.contestFinish(null);
  }
  if (S.safari) { S.safari = null; safariStrip(); }
  // Small penalty, comparable to a trainer prize: 10% of the money, capped by progress.
  const lost = loseMoney(Math.min(Math.floor(S.player.money / 10), 100 + 50 * badgeCount()));
  await say([`Perdiste $${lost} en la confusión…`, '…', S.checkpoint ? 'Despertaste junto al último mojón de la ruta, con tus criaturas recuperadas.' : '¡Corriste a un lugar seguro para curar a tus criaturas!']);
  for (const c of S.party) healCreature(c);
  const lh = S.checkpoint ?? S.lastHeal;
  await fadeOut(300);
  loadMap(lh.map, lh.x, lh.y, 'up');
  await fadeIn(300);
}

/** Run a script exclusively (pauses world updates). */
export async function runScript(fn) {
  if (W_.scriptRunning) return;
  W_.scriptRunning = true;
  input.clear();
  try {
    await fn();
    // Cuerda huida used from the bag: once the menus are closed, out to the entrance
    if (W_.escapeTo) {
      const e = W_.escapeTo;
      W_.escapeTo = null;
      sfx('door');
      await fadeOut(300);
      loadMap(e.map, e.x, e.y, e.dir);
      await fadeIn(300);
    }
    // Lost a friendly (rival) match: after the scene, the party rests at the last place it healed (the mother's house by default).
    if (W_.sendHome) {
      W_.sendHome = false;
      const lh = state().lastHeal;
      await say('Volviste a descansar para recuperarte.');
      await fadeOut(300);
      loadMap(lh.map, lh.x, lh.y, 'up');
      await fadeIn(300);
    }
    // Whoever walked somewhere during the scene (a trainer who came up to the player, someone who arrived) must not stay
    // in a narrow pass: if their spot cuts the player off, they step aside before the player gets control back.
    refreshEntities();
    for (const n of W_.npcs) if (n.visible && !n.def.wander && !n.def.patrol && (n.x !== n.def.x || n.y !== n.def.y)) await clearTheWay(n);
  } catch (err) {
    console.error(err);
    await say(`Ups, algo salió mal: ${err.message}`);
  } finally {
    closeDialog();
    W_.scriptRunning = false;
    input.clear();
    refreshEntities();
  }
}

/**
 * The weather of a map right now: a scene can force it (a storm while a legend comes up), a map can tie it to the
 * story (weatherIf: the sea stays rough while Ballenaplata waits), otherwise the usual weather of the place.
 */
function mapWx(m) {
  if (W_.wxForce) return W_.wxForce;
  const story = m.weatherIf?.(flagsObj());
  return story ?? weatherAt(m.id, m.weather);
}
/** How murky the sea looks (0 calm, 1 dark and rough), easing toward what the scene or the map asks for. */
function murkNow() {
  const m = W_.map;
  const target = W_.murkTo ?? (m?.murkIf?.(flagsObj()) ? 1 : 0);
  W_.murkV = (W_.murkV ?? target) + (target - (W_.murkV ?? target)) * 0.025;
  if (Math.abs(W_.murkV - target) < 0.002) W_.murkV = target;
  return W_.murkV;
}
/** A legend that rises from the sea (def.sea): how far up it is (a scene animates it; once placed it is up). */
function seaRise(L) {
  if (L === W_.seaShow) return Math.min(1.2, (performance.now() - L.t0) / L.ms);
  return 1;
}

// ---------------------------------------------------------------- script API
export const api = {
  get state() { return state(); },
  say: (t, o) => say(t, o),
  ask: (q, o) => ask(q, o),
  choose: (o, opts) => choose(o, opts),
  flag,
  setFlag,
  /** Re-applies the current map's story scenery (m.flagTiles) right away, e.g. a net pulled out of the water. */
  applyFlagTiles() {
    for (const e of (W_.map as any)?.flagTiles ?? []) if (flag(e.flag)) W_.tiles[e.y] = W_.tiles[e.y].slice(0, e.x) + e.ch + W_.tiles[e.y].slice(e.x + 1);
  },
  hasItem,
  countItem: (k) => state().bag[k] ?? 0,
  badges: () => badgeCount(),
  takeItem: (k, q = 1) => removeItem(k, q),
  sfx,
  jingle,
  wait,
  starterKey: () => ['ceibito', 'tejuchispa', 'carpinchito'].find((k) => flag(`starter_${k}`)) ?? 'ceibito',
  typeNames: (k) => SPECIES[k].types.map((t) => TYPES[t].name).join('/'),
  async give(item, qty = 1) {
    addItem(item, qty);
    jingle(isKeyItem(item) ? 'key' : 'item'); // plays while the text is up; nothing waits for it afterwards
    await say(`¡{player} recibió ${ITEMS[item].name}${qty > 1 ? ` ×${qty}` : ''}!`);
    await questTabHint(item);
    await blueprintPieceHint(item);
  },
  async unlockBlueprint(id: string) {
    const bp = blueprintById(id);
    if (!bp || flag(`ev_bp_notified_${id}`)) return;
    setFlag(`ev_bp_${id}`);
    setFlag(`ev_bp_notified_${id}`);
    if (!flag('ev_bp_intro')) {
      setFlag('ev_bp_intro');
      await say(`¡Anotaste el plano de ${bp.title}! Podés ver el árbol de piezas que faltan en el Diario (pestaña Planos).`);
    } else {
      toast(`Plano anotado en Diario: ${bp.title}`, 2400);
    }
  },
  giveCreature(sp, lvl) {
    const S = state();
    const c = createCreature(sp, lvl, { ot: S.player.id });
    markCaught(sp);
    if (S.party.length < PARTY_MAX) S.party.push(c);
    else S.box.push(c);
    return c;
  },
  /** The egg from Tabárez: goes in the bag and starts counting steps. */
  async receiveEgg() {
    const S = state();
    setFlag('got_huevo');
    S.egg = { steps: S.stats.steps };
    await api.give(EGG.item);
  },
  /** The egg hatches: a short scene with the egg on screen, the creature joins the team (or the box) and may get a nickname. */
  async eggHatch() {
    const S = state();
    await say('¿Eh? ¡El Huevo se está moviendo!');
    const img = h('img', { class: 'creature-pop', src: itemIcon(EGG.item), alt: 'Huevo', width: 80, height: 80 });
    uiRoot().append(img);
    W_.showCreature = img;
    for (let i = 0; i < 3; i++) {
      img.style.rotate = '-8deg'; sfx('shake'); await wait(160);
      img.style.rotate = '8deg'; await wait(160);
      img.style.rotate = '0deg'; await wait(260);
    }
    removeItem(EGG.item, 1);
    S.egg = null;
    setFlag('huevo_nacio');
    const c = api.giveCreature(EGG.species, EGG.level);
    img.src = creatureIcon(EGG.species);
    img.alt = SPECIES[EGG.species].name;
    jingle('item');
    await say(`¡Del Huevo nació un ${SPECIES[EGG.species].name}!`);
    api.hideCreature();
    if (await ask(`¿Querés ponerle un apodo a ${SPECIES[EGG.species].name}?`)) {
      const nick = sanitizeName(await textInput('Apodo (máx. 10 letras)', ''), '');
      if (nick) c.nickname = nick;
    }
    if (!S.party.includes(c)) await say(`${displayName(c)} fue enviado a la Caja de la Policlínica.`);
  },
  /** Trade: the player hands over a creature of species `want`; gets `offer` at the same level (OT: the player). Returns true if traded. */
  async tradeCreature(want, offer) {
    const S = state();
    const i = await openParty({ mode: 'select', title: `Entregar un ${SPECIES[want].name}` });
    if (i < 0) return false;
    const old = S.party[i];
    if (old.species !== want) { await say(`Eso no es un ${SPECIES[want].name}.`); return false; }
    if (S.party.filter((c, k) => k !== i && c.hp > 0).length < 1) { await say('Necesitás otra criatura en condiciones para seguir viaje.'); return false; }
    const nw = createCreature(offer, old.level, { ot: S.player.id });
    markCaught(offer);
    S.party[i] = nw;
    sfx('confirm');
    return true;
  },
  /** Guardería: a creature left here gains experience for every step the player takes (stored in the box, S.daycare marks it). */
  async daycare() {
    const S = state();
    const dc = S.daycare;
    const kept = dc && S.box.find((c) => c.uid === dc.uid);
    if (dc && !kept) S.daycare = null;
    if (!S.daycare) {
      await say(['Bienvenido a la guardería. Cuido a tus criaturas mientras caminás: ganan experiencia con cada paso que das.', 'Dejala y volvé cuando quieras. Retirarla cuesta un poco más cuanto más haya crecido.']);
      if (!(await ask('¿Querés dejar una criatura?'))) return;
      if (S.party.filter((c) => c.hp > 0).length < 2) return say('Necesitás otra criatura en condiciones para seguir viaje.');
      const i = await openParty({ mode: 'select', title: '¿A quién dejás?' });
      if (i < 0) return;
      const c = S.party[i];
      if (S.party.filter((x, k) => k !== i && x.hp > 0).length < 1) return say('Necesitás otra criatura en condiciones para seguir viaje.');
      S.party.splice(i, 1);
      S.box.push(c);
      S.daycare = { uid: c.uid, steps: S.stats.steps };
      sfx('confirm');
      return say(`${displayName(c)} queda en buenas manos. Volvé cuando quieras.`);
    }
    const gained = Math.max(0, (S.stats.steps - dc.steps) * 2);
    const sim = { ...kept, moves: kept.moves.map((m) => ({ ...m })) };
    const before = sim.level;
    gainExp(sim, gained);
    const levels = sim.level - before;
    const price = 100 + levels * 80;
    await say(`${displayName(kept)} está bien. Subió ${levels} ${levels === 1 ? 'nivel' : 'niveles'} desde que lo dejaste.`);
    if (S.party.length >= PARTY_MAX) return say('Tu equipo está completo. Dejá lugar y volvé a buscarla.');
    if (!(await ask(`¿Retirar a ${displayName(kept)} por $${price}?`))) return;
    if (S.player.money < price) return say('No te alcanza el dinero.');
    loseMoney(price);
    S.box.splice(S.box.indexOf(kept), 1);
    S.daycare = null;
    S.party.push(kept);
    const { learnFlow, evolutionScene } = await import('./battle-scene.ts');
    sfx('levelup');
    for (const ev of gainExp(kept, gained)) {
      if (ev.type === 'learn') await learnFlow(kept, ev.move);
    }
    await say(`¡${displayName(kept)} está en el nivel ${kept.level}!`);
    if (canEvolve(kept)) await evolutionScene(kept);
  },
  /**
   * Criadero (Tacuarembó): up to three creatures stay here and gain experience with every step the player takes
   * (stored in the box, S.criadero marks them). Picking one up costs more the more it grew, and it can evolve on the spot.
   */
  async criadero() {
    const S = state();
    S.criadero = (S.criadero ?? []).filter((e) => S.box.some((c) => c.uid === e.uid));
    const MAX = 3;
    const growth = (e) => {
      const kept = S.box.find((c) => c.uid === e.uid);
      const gained = Math.max(0, (S.stats.steps - e.steps) * 3);
      const sim = { ...kept, moves: kept.moves.map((m) => ({ ...m })) };
      const before = sim.level;
      gainExp(sim, gained);
      return { kept, gained, levels: sim.level - before, price: 150 + (sim.level - before) * 120 };
    };
    await say(['Bienvenido al Criadero Los Teros. Acá las criaturas crecen con aire libre y buen pasto.', `Podés dejar hasta ${MAX}. Ganan experiencia con cada paso que das, y al retirarlas cobramos según lo que crecieron.`]);
    for (;;) {
      const opts = ['Dejar una criatura', ...(S.criadero.length ? ['Retirar una criatura'] : []), 'Nada, gracias'];
      const r = await choose(opts, { cancel: true });
      const pick = r < 0 ? 'Nada, gracias' : opts[r];
      if (pick === 'Nada, gracias') return say('Cuando quieras. Acá las cuidamos bien.');
      if (pick === 'Dejar una criatura') {
        if (S.criadero.length >= MAX) { await say('Los corrales están llenos. Retirá a alguna primero.'); continue; }
        if (S.party.filter((c) => c.hp > 0).length < 2) { await say('Necesitás otra criatura en condiciones para seguir viaje.'); continue; }
        const i = await openParty({ mode: 'select', title: '¿A quién dejás?' });
        if (i < 0) continue;
        const c = S.party[i];
        if (S.party.filter((x, k) => k !== i && x.hp > 0).length < 1) { await say('Necesitás otra criatura en condiciones para seguir viaje.'); continue; }
        S.party.splice(i, 1);
        S.box.push(c);
        S.criadero.push({ uid: c.uid, steps: S.stats.steps });
        sfx('confirm');
        await say(`${displayName(c)} se va al corral. Caminá tranquilo, que acá crece.`);
        continue;
      }
      const list = S.criadero.map((e) => ({ e, ...growth(e) }));
      const names = [...list.map((x) => `${displayName(x.kept)} Nv${x.kept.level} (+${x.levels})`), 'Volver'];
      const k = await choose(names, { cancel: true });
      if (k < 0 || k >= list.length) continue;
      const { e, kept, gained, levels, price } = list[k];
      await say(`${displayName(kept)} está bien. Subió ${levels} ${levels === 1 ? 'nivel' : 'niveles'} desde que lo dejaste.`);
      if (S.party.length >= PARTY_MAX) { await say('Tu equipo está completo. Dejá lugar y volvé a buscarla.'); continue; }
      if (!(await ask(`¿Retirar a ${displayName(kept)} por $${price}?`))) continue;
      if (S.player.money < price) { await say('No te alcanza el dinero.'); continue; }
      loseMoney(price);
      S.box.splice(S.box.indexOf(kept), 1);
      S.criadero.splice(S.criadero.indexOf(e), 1);
      S.party.push(kept);
      const { learnFlow, evolutionScene } = await import('./battle-scene.ts');
      sfx('levelup');
      for (const ev of gainExp(kept, gained)) {
        if (ev.type === 'learn') await learnFlow(kept, ev.move);
      }
      await say(`¡${displayName(kept)} está en el nivel ${kept.level}!`);
      if (canEvolve(kept)) await evolutionScene(kept);
    }
  },
  /** Gym rematches unlock every two gyms (badges, Liga, PP base) after the one being challenged. */
  gymRematchTier(order) {
    const progress = badgeCount() + (flag('champion') ? 1 : 0) + (flag('pp_clear') ? 1 : 0);
    return clamp(Math.floor((progress - order) / 2), 0, 4);
  },
  rematchTeam,
  async healParty({ silent = false } = {}) {
    const party = state().party;
    for (const c of party) healCreature(c);
    if (!silent) {
      // The classic healing machine: the screen dims, one ball per creature sits in a row and each lights up in turn.
      const prev = getRenderer();
      const t0 = performance.now();
      const n = party.length;
      setRenderer(fullView((g, t) => {
        prev?.(g, t);
        const age = performance.now() - t0;
        g.fillStyle = `rgba(6,8,24,${Math.min(0.7, age / 300)})`;
        g.fillRect(0, 0, W, H);
        const x0 = W / 2 - (n - 1) * 13;
        for (let i = 0; i < n; i++) {
          const x = x0 + i * 26, y = H / 2;
          drawBallIcon(g, x, y);
          const lit = age - 500 - i * 260;
          if (lit > 0) {
            const a = Math.min(1, lit / 120) * (0.6 + 0.4 * Math.sin(age / 60));
            g.fillStyle = `rgba(255,240,160,${a * 0.9})`;
            g.beginPath(); g.arc(x, y, 7 + Math.sin(age / 90), 0, 7); g.fill();
            drawBallIcon(g, x, y);
          }
        }
      }));
      await wait(500);
      const j = jingle('heal');
      await skippableWait(Math.max(900, n * 260 + 700));
      setRenderer(prev);
      await j;
    }
  },
  setLastHeal() {
    const p = W_.player;
    state().lastHeal = { map: W_.map.id, x: p.x, y: p.y };
    state().checkpoint = null;
  },
  /** A wild creature met on purpose (a swarm in a story). Losing sends the party to rest as usual. Returns 'win', 'caught', 'run' or 'lose'. */
  async wildBattle(sp, lvl) {
    const c = createCreature(sp, lvl);
    const res = await runBattle({ foes: [c], wild: true, bg: battleBg(), music: 'battle', weather: battleWeather() });
    if (res === 'lose') await blackout();
    return res;
  },
  async battle(trainer, { canLose = false, music }: { canLose?: boolean; music?: string } = {}) {
    const foes = trainer.team.map(([sp, lvl], i) => {
      const isAce = trainer.aceIvs && i === trainer.team.length - 1;
      return createCreature(sp, lvl, isAce ? { ivs: trainer.aceIvs } : undefined);
    });
    const res = await runBattle({ foes, wild: false, trainer, bg: battleBg(), canLose, music, weather: battleWeather() });
    if (res === 'lose') {
      if (canLose) { for (const c of state().party) healCreature(c); W_.sendHome = true; }
      else { await blackout(); }
    }
    return res;
  },
  async showCreature(key) {
    const img = h('img', { class: 'creature-pop', src: creatureIcon(key), alt: SPECIES[key].name, width: 80, height: 80 });
    uiRoot().append(img);
    W_.showCreature = img;
    sfx('confirm');
  },
  hideCreature() {
    W_.showCreature?.remove();
    W_.showCreature = null;
  },
  /**
   * Scripted NPC movement, so events show people moving about the world instead of popping in and out.
   * `key` is an NPC id, or the species of a starter ball.
   */
  npcHide(key) {
    const n = findNpc(key);
    if (!n) return;
    n.gone = true;
    n.visible = false;
  },
  /** A creature shown on the map (look 'animal:…') takes off and flies out of sight, then is gone. */
  async npcFlyOff(key, ms = 1800) {
    const n = findNpc(key);
    if (!n) return;
    n.fly = { t0: performance.now(), ms };
    await wait(ms);
    n.fly = null;
    n.gone = true;
    n.visible = false;
  },
  /** Walks the NPC to the tile (x, y) along free ground, one step at a time. Returns false when there is no way. */
  async npcWalkTo(key, x, y) {
    const n = findNpc(key);
    return !!n && (await walkNpcPath(n, new Set([`${x},${y}`])));
  },
  /**
   * Walks the NPC to a free tile beside `target` (an NPC key) and turns to face it.
   * With `side` it only uses that side of the target (e.g. 'down' = the front of a table): the tile right there, or,
   * when someone stands on it, the tiles beside it on the same row, and then it faces the target's row.
   */
  async npcWalkNextTo(key, target, side?: keyof typeof DIRS) {
    const n = findNpc(key), t = findNpc(target);
    if (!n || !t) return false;
    const free = (gx: number, gy: number) => !solidAt(gx, gy, { self: n }) && !W_.map.doorWarps?.[`${gx},${gy}`];
    const goals = new Set<string>();
    if (side) {
      const [sx, sy] = DIRS[side];
      const fx = t.x + sx, fy = t.y + sy;
      if (free(fx, fy)) goals.add(`${fx},${fy}`);
      else for (const d of [-1, 1]) {
        const gx = fx + (sy ? d : 0), gy = fy + (sx ? d : 0);
        if (free(gx, gy)) goals.add(`${gx},${gy}`);
      }
    } else {
      for (const [dx, dy] of Object.values(DIRS) as number[][]) if (free(t.x + dx, t.y + dy)) goals.add(`${t.x + dx},${t.y + dy}`);
    }
    const ok = await walkNpcPath(n, goals);
    if (ok) {
      if (side) { const [sx, sy] = DIRS[side]; faceTile(n, n.x - sx, n.y - sy); } else faceTile(n, t.x, t.y);
    }
    return ok;
  },
  /** The NPC walks to the nearest way out (door mat indoors, door tile outdoors), keeps facing it a moment and vanishes. */
  async npcExit(key) {
    const n = findNpc(key);
    if (!n) return;
    const goals = new Set<string>();
    for (let y = 0; y < W_.tiles.length; y++) for (let x = 0; x < W_.tiles[y].length; x++) {
      if ((W_.map.indoor && W_.tiles[y][x] === 'm') || W_.map.doorWarps?.[`${x},${y}`]) goals.add(`${x},${y}`);
    }
    await walkNpcPath(n, goals);
    await wait(150);
    sfx('door');
    n.gone = true;
    n.visible = false;
  },
  /** Turns the NPC towards the player. */
  npcFacePlayer(key) {
    const n = findNpc(key);
    if (n) faceTile(n, W_.player.x, W_.player.y);
  },
  /** Someone who was off screen: appears on a map edge or door tile and walks to (x, y). */
  async npcEnter(key, fromX, fromY, toX, toY) {
    const n = findNpc(key);
    if (!n) return false;
    n.gone = false;
    n.x = n.ox = fromX; n.y = n.oy = fromY; n.moving = false;
    n.visible = true;
    await wait(200);
    const ok = await walkNpcPath(n, new Set([`${toX},${toY}`]));
    n.ox = n.x; n.oy = n.y;
    return ok;
  },
  async npcLeave(id) {
    const n = W_.npcs.find((o) => o.def.id === id);
    if (!n) return;
    await fadeOut(150);
    n.gone = true;
    n.visible = false;
    for (const o of W_.npcs) {
      if (o.def.script === 'event_owner' || o === n) continue;
      if (o.def.cond) {
        const show = cond(o.def.cond);
        o.visible = show;
        o.gone = !show;
      }
    }
    await fadeIn(150);
  },
  /**
   * Someone who was out of sight (an NPC with `arrive`) walks up to the player from up to `steps` tiles away,
   * preferably from ahead of them, stops beside them and both face each other. Never pops in next to the player.
   */
  async npcApproach(key, steps = 9) {
    const n = findNpc(key);
    if (!n) return false;
    const p = W_.player;
    if (n.visible) return api.npcWalkToPlayer(key);
    const [fx, fy] = DIRS[p.dir];
    const free = (x, y) => !solidAt(x, y, { self: n }) && !W_.map.doorWarps?.[`${x},${y}`];
    const dest = [[fx, fy], [-fy, fx], [fy, -fx], [-fx, -fy]].map(([dx, dy]) => ({ x: p.x + dx, y: p.y + dy })).find((c) => free(c.x, c.y));
    if (!dest) { n.gone = false; n.visible = true; faceTile(n, p.x, p.y); return true; }
    await walkIn(n, dest.x, dest.y, steps, [fx, fy]);
    faceTile(n, p.x, p.y);
    p.dir = opposite(n.dir);
    return true;
  },
  /** Someone out of sight walks in to the tile (x, y), coming from the farthest reachable ground within `steps` tiles. */
  async npcWalkIn(key, x, y, steps = 10) {
    const n = findNpc(key);
    if (!n) return false;
    await walkIn(n, x, y, steps, null);
    return true;
  },
  /** A visible NPC walks to a free tile beside the player and faces them. */
  async npcWalkToPlayer(key) {
    const n = findNpc(key);
    if (!n) return false;
    const p = W_.player;
    const goals = new Set<string>();
    for (const [dx, dy] of Object.values(DIRS) as number[][]) {
      const gx = p.x + dx, gy = p.y + dy;
      if (!solidAt(gx, gy, { self: n }) && !W_.map.doorWarps?.[`${gx},${gy}`]) goals.add(`${gx},${gy}`);
    }
    const ok = await walkNpcPath(n, goals);
    faceTile(n, p.x, p.y);
    n.ox = n.x; n.oy = n.y;
    return ok;
  },
  /** The NPC turns to look at another NPC. */
  npcFaceNpc(key, target) {
    const n = findNpc(key), t = findNpc(target);
    if (n && t) faceTile(n, t.x, t.y);
  },
  /** The player turns to look at an NPC. */
  playerFaceNpc(key) {
    const n = findNpc(key);
    if (n) W_.player.dir = Math.abs(n.x - W_.player.x) >= Math.abs(n.y - W_.player.y) ? (n.x < W_.player.x ? 'left' : 'right') : (n.y < W_.player.y ? 'up' : 'down');
  },
  /** The NPC walks away from the player along free ground (up to `steps` tiles) and is gone once out of the way. */
  async npcWalkOff(key, steps = 16) {
    const n = findNpc(key);
    if (!n) return;
    const p = W_.player;
    const dist = new Map([[`${n.x},${n.y}`, 0]]);
    const q = [{ x: n.x, y: n.y }];
    let far = q[0], farD = 0;
    while (q.length) {
      const c = q.shift();
      const d = dist.get(`${c.x},${c.y}`);
      const away = Math.abs(c.x - p.x) + Math.abs(c.y - p.y);
      if (away > farD) { far = c; farD = away; }
      if (d >= steps) continue;
      for (const [dx, dy] of Object.values(DIRS) as number[][]) {
        const nx = c.x + dx, ny = c.y + dy, k = `${nx},${ny}`;
        if (dist.has(k) || solidAt(nx, ny, { self: n }) || W_.map.doorWarps?.[k]) continue;
        dist.set(k, d + 1);
        q.push({ x: nx, y: ny });
      }
    }
    await walkNpcPath(n, new Set([`${far.x},${far.y}`]));
    n.gone = true;
    n.visible = false;
  },
  /** After an event: the owner walks in from behind the player and stops beside them (never spawns on top of them). */
  async ownerArrives(ev) {
    const n = W_.npcs.find((o) => o.def.script === 'event_owner' && o.def.event === ev);
    if (!n) return;
    const p = W_.player;
    n.gone = false;
    n.visible = false;
    const [bx, by] = DIRS[p.dir];
    const near = [[-bx, -by], [-by, bx], [by, -bx], [bx, by]].map(([dx, dy]) => ({ x: p.x + dx, y: p.y + dy })).filter((c) => !solidAt(c.x, c.y, { self: n }));
    const dest = near[0];
    if (!dest) { n.x = n.ox = n.def.x; n.y = n.oy = n.def.y; n.visible = true; return; }
    // breadth-first from the destination: the farthest free tile within 6 steps is where he comes from
    const prev = new Map([[`${dest.x},${dest.y}`, null]]);
    const dist = new Map([[`${dest.x},${dest.y}`, 0]]);
    const q = [dest];
    let far = dest;
    while (q.length) {
      const c = q.shift();
      const d = dist.get(`${c.x},${c.y}`);
      if (d > dist.get(`${far.x},${far.y}`)) far = c;
      if (d >= 6) continue;
      for (const [dx, dy] of Object.values(DIRS) as number[][]) {
        const nx = c.x + dx, ny = c.y + dy, k = `${nx},${ny}`;
        if (dist.has(k) || (nx === p.x && ny === p.y) || solidAt(nx, ny, { self: n }) || W_.map.doorWarps?.[k]) continue;
        dist.set(k, d + 1);
        prev.set(k, c);
        q.push({ x: nx, y: ny });
      }
    }
    n.x = far.x; n.y = far.y; n.moving = false;
    n.visible = true;
    await wait(250);
    let c = far;
    while (prev.get(`${c.x},${c.y}`)) {
      const nx = prev.get(`${c.x},${c.y}`);
      const dx = nx.x - c.x, dy = nx.y - c.y;
      n.dir = dy < 0 ? 'up' : dy > 0 ? 'down' : dx < 0 ? 'left' : 'right';
      await npcStep(n, dx, dy);
      c = nx;
    }
    const ax = p.x - n.x, ay = p.y - n.y;
    n.dir = Math.abs(ax) >= Math.abs(ay) ? (ax < 0 ? 'left' : 'right') : (ay < 0 ? 'up' : 'down');
    p.dir = opposite(n.dir);
    n.ox = n.x; n.oy = n.y;
  },
  /** Toll booths: paying lets the player through (and back) for a while; failed tries are counted for this session. */
  tollRecent: (id) => (state().stats.steps - (tollPaidAt[id] ?? -9999)) < 150,
  tollPaid(id) { tollPaidAt[id] = state().stats.steps; tollTries[id] = 0; },
  tollTry(id) { tollTries[id] = (tollTries[id] ?? 0) + 1; return tollTries[id]; },
  /** Sends the player back to the tile they just came from (fade, same map). */
  async stepBack(dir?: string) {
    const p = W_.player;
    const to = p.from ?? { x: p.x, y: p.y };
    await doWarp(W_.map.id, to.x, to.y, dir ?? opposite(p.dir));
  },
  /** Moves the player to another map with a fade (used when the ferry sails). */
  warp: (map, x, y, dir = 'down') => doWarp(map, x, y, dir),
  /** The tile in front of the door of `map` that leads to `to` (where someone stepping out of that building stands). */
  doorFront(map, to) {
    const m = MAPS[map];
    const k = m.doors.findIndex((d) => (typeof d === 'string' ? d : d.to) === to);
    let n = 0;
    for (let y = 0; y < m.tiles.length; y++) for (let x = 0; x < m.tiles[y].length; x++) if (m.tiles[y][x] === 'D' && n++ === k) return { x, y: y + 1 };
    return { x: 2, y: 2 };
  },
  pay: (n) => spend(n),
  /** Gives back money just paid (a void throw): undoes the spend so the money ledger still balances. */
  refund(n) { const S = state(); S.player.money += n; S.stats.moneySpent = Math.max(0, S.stats.moneySpent - n); },
  /** Fiesta games (game/minigames.ts). */
  sortija: () => sortija(),
  jineteada: (s) => jineteada(s),
  /** Casino slot machine: plays inside the machine, with the player's fichas. */
  slots: () => slots({ count: () => state().bag.ficha ?? 0, take: (n) => { removeItem('ficha', n); }, give: (n) => { addItem('ficha', n); } }),
  /** Buy safari time: the clock only runs inside the Safari map. */
  safariStart(minutes) {
    state().safari = { until: Date.now() + minutes * 60000 };
    addItem('safari_ball', 30);
    addItem('cebo', 15);
  },
  safariLeft: () => Math.max(0, safariLeft()),
  safariLeave() { state().safari = null; safariStrip(); },
  get safariGate() { return gateFor('safari'); },
  /** Capture contest: the timed park with 20 balls; creatures caught go to the box and are judged afterwards. */
  contestStart(minutes, balls) {
    const S = state();
    S.safari = { until: Date.now() + minutes * 60000, contest: true };
    S.contest = { uids: [] };
    addItem('safari_ball', balls);
  },
  contestActive: () => !!state().contest,
  contestGate: () => gateFor('parque_concurso'),
  contestLeave() { state().safari = null; safariStrip(); },
  contestCreatures() { const S = state(); const ids = new Set(S.contest?.uids ?? []); return S.box.filter((c) => ids.has(c.uid)); },
  /** Keep one creature (it stays in the box); the others are released. */
  contestFinish(keepUid) {
    const S = state();
    const ids = new Set(S.contest?.uids ?? []);
    S.box = S.box.filter((c) => !ids.has(c.uid) || c.uid === keepUid);
    S.contest = null;
    S.safari = null;
    safariStrip();
  },
  /** Fishing contest: a countdown on the pier; catches go to the box and are judged afterwards. */
  fishContestStart(minutes) { state().contest = { uids: [], fish: true, until: Date.now() + minutes * 60000 } as any; },
  fishContestRunning: () => !!(state().contest as any)?.fish,
  fishContestLeft: () => Math.max(0, fishLeft()),
  fishContestEnd() { state().contest = null; },
  fishContestFinish(keepUid) {
    const S = state();
    const ids = new Set(S.contest?.uids ?? []);
    const pick = S.box.find((c) => c.uid === keepUid);
    S.box = S.box.filter((c) => !ids.has(c.uid));
    if (pick) { if (S.party.length < PARTY_MAX) S.party.push(pick); else S.box.push(pick); }
    S.contest = null;
  },
  markSeen: (sp) => markSeen(sp),
  openShop: (stock) => openShop(stock),
  openPC: () => openPC(),
  async flash() {
    for (let i = 0; i < 3; i++) {
      W_.flash = 1;
      await wait(120);
      W_.flash = 0;
      await wait(120);
    }
  },
  hallOfFame: () => import('./scenes.ts').then((m) => m.hallOfFame()),
  /** A pause in a scene that Z or X cut short. */
  pause: (ms) => skippableWait(ms),
  /** The player walks to (x, y) during a scene, one step at a time along dry free ground (the camera follows). */
  async playerWalkTo(x, y) {
    const p = W_.player;
    const start = `${p.x},${p.y}`, goal = `${x},${y}`;
    if (start === goal) return true;
    const prev = new Map<string, string | null>([[start, null]]);
    const q: [number, number][] = [[p.x, p.y]];
    let found = false;
    for (let i = 0; i < q.length && !found; i++) {
      const [cx, cy] = q[i];
      for (const [dx, dy] of Object.values(DIRS) as number[][]) {
        const nx = cx + dx, ny = cy + dy, k = `${nx},${ny}`;
        if (prev.has(k) || tileAt(nx, ny) === '~' || solidAt(nx, ny, { player: true }) || W_.map.doorWarps?.[k]) continue;
        prev.set(k, `${cx},${cy}`);
        if (k === goal) { found = true; break; }
        q.push([nx, ny]);
      }
    }
    if (!found) return false;
    const path: string[] = [];
    for (let k: string | null = goal; k && k !== start; k = prev.get(k) ?? null) path.unshift(k);
    for (const k of path) {
      const [nx, ny] = k.split(',').map(Number);
      p.dir = ny < p.y ? 'up' : ny > p.y ? 'down' : nx < p.x ? 'left' : 'right';
      p.from = { x: p.x, y: p.y };
      p.x = nx; p.y = ny;
      p.moving = true; p.t = 0; p.dur = WALK_MS;
      let last = performance.now();
      while (p.t < p.dur) { await wait(16); const now = performance.now(); p.t += now - last; last = now; }
      p.moving = false; p.t = 0;
    }
    return true;
  },
  /** The player turns to face a direction ('up', 'down', 'left', 'right'). */
  playerFace(dir) { if (DIRS[dir]) W_.player.dir = dir; },
  /** A lightning bolt over the scene: a flash and the thunder. */
  thunder() { W_.boltAt = performance.now(); sfx('thunder'); },
  /** A scene sets the weather and how dark and rough the sea looks (null, null: back to the map's own). */
  seaMood(wx: string | null, murk: number | null) { W_.wxForce = wx; W_.murkTo = murk; },
  /** A sea legend comes up through the water at (x, y), over `ms` (shown by the scene, before the story places it). */
  async seaRise(species: string, x: number, y: number, ms = 3200) {
    W_.seaShow = { species, x, y, sea: true, t0: performance.now(), ms };
    await wait(ms);
  },
  seaClear() { W_.seaShow = null; },
  /** Story cinematic by name (see game/cinematics.ts). */
  cinematic: (name) => import('./cinematics.ts').then((m) => m.playStoryScene(name)),
  credits: async () => {
    const m = await import('./scenes.ts');
    await m.credits();
    // Back home after the credits; the adventure continues.
    const S = state();
    S.lastHeal = { map: 'casa_jugador', x: 6, y: 5 };
    for (const c of S.party) healCreature(c);
    loadMap('casa_jugador', 6, 5, 'down');
    await fadeIn(400);
  },
};

// ---------------------------------------------------------------- render
function drawWorld(g, t) {
  const m = W_.map;
  if (!m) return;
  if (is3D()) { drawWorld3DFrame(g, t); return; }
  const p = W_.player;
  const ppos = entityPos(p);
  const mw = m.w * T;
  const mh = m.h * T;
  // Interiors are zoomed so the room always covers the whole canvas (the camera scrolls the rest).
  // whole-number zoom only: a fractional one makes some art pixels 2 px wide and others 3 (eyes shrink, lines break)
  // The "Zoom del mapa" option (1 normal, 2 close) also applies outdoors and never goes below what a room needs.
  const userZ = Math.min(3, Math.max(1, Math.round(settings.mapZoom ?? 1)));
  const Z = m.indoor ? Math.max(userZ, Math.min(3, Math.max(1, Math.round(Math.max(W / mw, H / mh))))) : userZ;
  const VW = W / Z;
  const VH = H / Z;
  // camera
  let cx = ppos.x + T / 2 - VW / 2;
  let cy = ppos.y + T / 2 - VH / 2;
  cx = mw <= VW ? (mw - VW) / 2 : Math.max(0, Math.min(mw - VW, cx));
  cy = mh <= VH ? (mh - VH) / 2 : Math.max(0, Math.min(mh - VH, cy));
  cx = Math.round(cx);
  cy = Math.round(cy);
  backdrop(g);
  g.save();
  g.scale(Z, Z);
  if (mw < VW || mh < VH) mapGlow(g, Math.max(0, -cx), Math.max(0, -cy), Math.min(mw, VW), Math.min(mh, VH));
  const frame = Math.floor(t / 400);
  // Caves are always dark: the clock never brightens them (day and night only change the outside).
  const cave = isCave(m);
  const night0 = cave ? 1 : nightLevel();
  const x0 = Math.max(0, Math.floor(cx / T));
  const y0 = Math.max(0, Math.floor(cy / T));
  const x1 = Math.min(m.w - 1, Math.ceil((cx + VW) / T));
  const y1 = Math.min(m.h - 1, Math.ceil((cy + VH) / T));
  for (let y = y0; y <= y1; y++) {
    const row = W_.tiles[y];
    for (let x = x0; x <= x1; x++) g.drawImage(m.indoor ? tileCanvas(row[x], frame, m.theme, groundFor(W_.tiles, x, y, m.ground, m.theme)) : cellCanvas(W_.tiles, x, y, frame, themeOf(m, row[x]), groundFor(W_.tiles, x, y, m.ground, m.theme), m.ground), x * T - cx, y * T - cy);
  }
  if (!m.indoor) { drawElevation(g, m, W_.tiles, x0, y0, x1, y1, cx, cy); drawBuildingTrim(g, W_.tiles, x0, y0, x1, y1, cx, cy, m.theme); }
  if (!m.indoor) { drawShoreFoam(g, frame, t, x0, y0, x1, y1, cx, cy); drawCastShadows(g, x0, y0, x1, y1, cx, cy); }
  // a murky sea (Ballenaplata up): the water goes grey-green and dark, with whitecaps running across it
  const murkW = m.indoor ? 0 : murkNow();
  if (murkW > 0.01) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const ch = W_.tiles[y][x];
    if (ch !== '~' && ch !== 'ӫ') continue;
    g.fillStyle = `rgba(28,44,48,${0.5 * murkW})`;
    g.fillRect(x * T - cx, y * T - cy, T, T);
    const k = (Math.sin(x * 1.9 + y * 0.7 - t / 260) + Math.sin(y * 2.3 - t / 410)) * 0.5;
    if (k > 0.78) { g.fillStyle = `rgba(220,232,236,${0.7 * murkW})`; g.fillRect(x * T - cx + ((x * 5 + y * 3) % 9), y * T - cy + ((x * 7 + y) % 12), 5, 1); }
  }
  // light sources for the WebGL layer: street lamps, fires and (at night) lit windows
  {
    const lights = [];
    if (pixiActive()) {
      for (let y = y0; y <= y1; y++) {
        const row = W_.tiles[y];
        for (let x = x0; x <= x1; x++) {
          const ch = row[x];
          const L = LIGHT_TILES[ch];
          if (L && (L.always || night0 > 0.2)) lights.push({ x: ((x * T - cx) + 8) * Z, y: ((y * T - cy) + L.dy) * Z, r: L.r * Z, color: L.color, strength: L.s });
        }
      }
    }
    setFx(!m.indoor && !m.dark, night0, lights.slice(0, 48));
  }
  // ground items
  for (const it of W_.items) {
    if (it.hidden) continue; // hidden in a rock or a tree: found only by checking that spot
    shadow(g, it.x * T - cx + 8, it.y * T - cy + 13, 5, 2);
    drawGroundBall(g, it.x * T - cx, it.y * T - cy - 1);
  }
  // legend
  const L = W_.seaShow ?? W_.legend;
  if (L?.sea) {
    // a sea legend: the water line crosses its body (see gfx/sea-legend.ts), drawn a bit larger than a person
    const k = 0.6, w = Math.round(SEA_W * k), hh = Math.round(SEA_H * k);
    g.drawImage(seaLegendCanvas(L.species, seaRise(L), t, '2d'), Math.round(L.x * T - cx + T / 2 - w / 2), Math.round(L.y * T - cy + 12 - SEA_WL * k), w, hh);
  } else if (L) {
    const spr = creatureSprite(L.species);
    const bob = Math.sin(t / 300) * 2;
    g.drawImage(spr, L.x * T - cx - 8, L.y * T - cy - 18 + bob, 32, 32);
  }
  // entities sorted by y
  const ents: any[] = W_.npcs.filter((n) => n.visible).map((n) => ({ n, pos: entityPos(n) }));
  ents.push({ n: p, pos: ppos, player: true });
  ents.sort((a, b) => a.pos.y - b.pos.y);
  for (const { n, pos, player } of ents) {
    const sx = Math.round(pos.x - cx);
    const sy = Math.round(pos.y - cy);
    if (!player && n.def.look === null) continue;
    if (!player && n.def.look === 'ball') { drawBallIcon(g, sx + 8, sy + 6); continue; }
    if (!player && n.def.look === 'machine') { drawFogMachine(g, sx, sy, t); continue; }
    if (!player && n.def.look === 'repetidora') { drawRelay(g, sx, sy, t); continue; }
    let look = player ? state().player.look : n.def.look;
    if (look === 'swimmer' && tileAt(n.x, n.y) !== '~') look = 'turista'; // swimmers only show in the water
    const rowing = !!player && tileAt(n.x, n.y) === '~'; // in the canoe the legs stay still: the player is rowing
    const f = rowing ? 0 : walkPose(n);
    if (!player && typeof look === 'string' && look.startsWith('animal:')) {
      // creatures seen in the distance: they wander but cannot be fought or caught
      // taking off (npcFlyOff): it climbs away to the north-east while its shadow fades on the ground
      const fk = n.fly ? Math.min(1, (performance.now() - n.fly.t0) / n.fly.ms) : 0;
      const flyX = Math.round(fk * 48), flyY = Math.round(fk * fk * 170);
      const ow = overworldCreature(look.slice(7), !!n.moving || !!n.fly, t);
      const sr = ow ? Math.max(6, ow.width * 0.36) : 6;
      shadow(g, sx + 8, sy + 13, sr * (1 - fk), sr * 0.4 * (1 - fk));
      const hop = n.moving ? Math.abs(Math.sin(t / 90)) * 2 : n.fly ? Math.round(Math.abs(Math.sin(t / 70)) * 3) : 0;
      g.save();
      if (fk) g.globalAlpha = 1 - fk * 0.7;
      if (ow) {
        // its own map sprite (faces right): feet on the tile, mirrored when it walks left
        const ox = sx + 8 - Math.floor(ow.width / 2) + flyX, oy = sy + 14 - ow.height - Math.round(hop / 2) - flyY;
        if (n.dir === 'left') { g.translate(ox * 2 + ow.width, 0); g.scale(-1, 1); }
        g.drawImage(ow, ox, oy);
      } else if (n.dir === 'right') { g.translate(sx + 20, 0); g.scale(-1, 1); g.drawImage(creatureSprite(look.slice(7)), -flyX, sy - 7 - hop - flyY, 24, 24); }
      else g.drawImage(creatureSprite(look.slice(7)), sx - 4 + flyX, sy - 7 - hop - flyY, 24, 24); // battle sprite (faces left)
      g.restore();
      continue;
    }
    shadow(g, sx + 8, sy + 13, 5.5, 2.2);
    // Jumping down a ledge: the sprite arcs up while its shadow stays on the ground.
    const hopK = player && p.moving && p.from && p.y - p.from.y === 2 ? Math.min(1, p.t / p.dur) : -1;
    const lift = hopK >= 0 ? Math.round(Math.sin(hopK * Math.PI) * 7) : 0;
    if (player && tileAt(p.x, p.y) === '~') {
      // wake behind the canoe while paddling
      if (p.moving) {
        const [wx, wy] = DIRS[p.dir];
        const k = (t / 260) % 1;
        g.strokeStyle = `rgba(255,255,255,${0.6 * (1 - k)})`;
        g.lineWidth = 1;
        g.beginPath(); g.ellipse(sx + 8 - wx * (8 + k * 6), sy + 12 - wy * (6 + k * 5), 4 + k * 5, 2 + k * 2, 0, 0, 7); g.stroke();
      }
      // editable: 'ui:canoa_agua' (side) and 'ui:canoa_agua_v' (front); it turns with the paddler
      const side = p.dir === 'left' || p.dir === 'right';
      g.drawImage(canoeCanvas(p.dir), Math.round(side ? sx - 4 : sx), Math.round(side ? sy + 4 : sy - 4));
    }
    if (player && W_.bike) drawBike(g, sx, sy, n.dir);
    if (!player && n.def.sign != null && look !== 'swimmer') g.drawImage(protestSprite(look, n.dir, f, n.def.sign), sx, sy - 4 - SIGN_ROWS); // protester with a placard
    else {
      const spr = charSprite(look, n.dir, f);
      g.drawImage(spr, sx, sy - 4 - (spr.height - 17) - (player && W_.bike ? 2 : 0) - lift); // tall looks (gym leaders) grow upwards
    }
    // Tall grass covers your feet, also while walking through it: the tile you are mostly on decides.
    const half = n.moving && n.from && n.t / n.dur < 0.5;
    const tx = half ? n.from.x : n.x;
    const ty = half ? n.from.y : n.y;
    if (TILE_INFO[tileAt(tx, ty)]?.enc && lift === 0) {
      const sway = n.moving ? 1 : 0;
      g.drawImage(tileCanvas(','), 0, 10, 16, 6, sx, sy + 10 + sway, 16, 6 - sway);
    }
  }
  // Leaves kicked up when stepping into tall grass.
  if (W_.rustle) {
    const age = t - (W_.rustle.t0 ??= t);
    if (age > 360) W_.rustle = null;
    else {
      const q = age / 360;
      const bx = W_.rustle.x * T - cx + 8, by = W_.rustle.y * T - cy + 10;
      for (const [vx, vy, c] of [[-6, -7, '#3f9a3a'], [5, -8, '#6cc04a'], [-3, -10, '#2f7a2e'], [7, -5, '#8ad860']] as [number, number, string][]) {
        g.fillStyle = c;
        g.fillRect(Math.round(bx + vx * q), Math.round(by + vy * q + 10 * q * q), 2, 1);
      }
    }
  }
  // The "encima" layer: treetops, roofs and arches drawn over people, as the top layer of a classic map.
  const underToll = !!m.toll && tollZone(m.toll, p.x, p.y);
  if (m.top) {
    for (let y = y0; y <= y1; y++) {
      const row = m.top[y];
      if (!row) continue;
      for (let x = x0; x <= x1; x++) {
        const ch = row[x];
        if (!ch || ch === ' ' || !TILE_INFO[ch]) continue;
        // a toll's roof goes see-through while the player walks under it (its lights still show)
        if (underToll && TOLL_ROOF.has(ch)) { g.globalAlpha = 0.42; g.drawImage(topCanvas(ch, frame, m.theme), x * T - cx, y * T - cy); g.globalAlpha = 1; continue; }
        g.drawImage(topCanvas(ch, frame, m.theme), x * T - cx, y * T - cy);
      }
    }
  }
  // the blue board with the toll's name, up on its legs
  if (m.toll?.board) g.drawImage(tollBoardCanvas(m.toll.name), m.toll.board.x * T - cx, m.toll.board.y * T + 4 - TOLL_BOARD_H - cy);
  if (W_.fishing) drawFishing(g, cx, cy, t);
  if (W_.emote) {
    const pos = entityPos(W_.emote.npc);
    const ex = Math.round(pos.x - cx) + 4;
    const ey = Math.round(pos.y - cy) - 16;
    g.fillStyle = '#fff'; g.fillRect(ex, ey, 9, 11);
    g.fillStyle = '#1a1a24'; g.fillRect(ex + 3, ey + 2, 3, 5); g.fillRect(ex + 3, ey + 8, 3, 2);
  }
  // mission marks: a gold bubble that bobs over whoever holds the next step of a mission in the Diario
  for (const n of W_.npcs) {
    if (!n.mark || !n.visible || W_.emote?.npc === n) continue;
    const pos = entityPos(n);
    const ex = Math.round(pos.x - cx) + 3;
    const ey = Math.round(pos.y - cy) - 17 + (Math.floor(t / 400) % 2);
    drawQuestMark(g, ex, ey);
  }
  g.restore();
  if (!m.indoor) {
    const night = grade(g, cave ? 0 : undefined); // hour 0: the night grade, whatever the clock says
    if (!pixiActive()) motes(g, t, { night });
    if (!m.dark && m.theme !== 'cueva') {
      const wx = mapWx(m);
      const murk = murkNow();
      const pp = fogReading(state().flags).pct / 100;
      if (murk > 0.01) { g.fillStyle = `rgba(14,24,38,${0.34 * murk})`; g.fillRect(0, 0, W, H); }
      if (wx === 'rain') rain(g, t, false);
      else if (wx === 'storm') { rain(g, t * 1.4, true); lightning(g, t); }
      if (wx === 'fog' || plantRunning()) {
        drawFog(g, t, 0.45 + 0.55 * pp);
        g.fillStyle = `rgba(205,212,222,${0.12 + 0.14 * pp})`; g.fillRect(0, 0, W, H);
      } else if (pp > 0.25) {
        g.fillStyle = `rgba(196,204,214,${(pp - 0.25) * 0.14})`; g.fillRect(0, 0, W, H);
        if (pp >= 0.6) drawFog(g, t, (pp - 0.55) * 0.7);
      }
    }
    if ((m.id === 'cabo' && !flag('cabo_clear')) || ((m.id === 'quebrada' || m.id === 'quebrada_cuervos') && !flag('quebrada_clear'))) {
      const pp = fogReading(state().flags).pct / 100;
      drawFog(g, t, 0.5 + 0.5 * pp);
    }
    // A PP fog machine that is still running fills its zone with thick fog: almost nothing shows except its lit panel.
    const machines = activeMachines();
    if (machines.length && !m.dark) {
      const px0 = (ppos.x - cx + T / 2) * Z, py0 = (ppos.y - cy + T / 2) * Z;
      const gr = g.createRadialGradient(px0, py0, T * 1.2 * Z, px0, py0, T * 4 * Z);
      gr.addColorStop(0, 'rgba(196,204,216,0.35)');
      gr.addColorStop(1, 'rgba(196,204,216,0.93)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      drawFog(g, t);
      g.save(); g.scale(Z, Z); drawMachineGlows(g, t, cx, cy, machines); g.restore();
    }
  }
  const ring = fogRoomRing();
  if (ring) {
    // Torre de Niebla: the blowing emitters fill the room; each one shut opens the view a little more
    const px0 = (ppos.x - cx + T / 2) * Z, py0 = (ppos.y - cy + T / 2) * Z;
    const gr = g.createRadialGradient(px0, py0, T * ring[0] * Z, px0, py0, T * ring[1] * Z);
    gr.addColorStop(0, 'rgba(204,210,220,0.2)');
    gr.addColorStop(1, 'rgba(204,210,220,0.96)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    drawFog(g, t);
  }
  if (m.dark && !W_.lit) {
    const px0 = (ppos.x - cx + T / 2) * Z, py0 = (ppos.y - cy + T / 2) * Z;
    const gr = g.createRadialGradient(px0, py0, T * 1.3 * Z, px0, py0, T * 3.8 * Z);
    gr.addColorStop(0, 'rgba(6,6,16,0)');
    gr.addColorStop(1, 'rgba(6,6,16,0.97)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
  } else if (cave) {
    // a cave without the need for a lamp (or one already lit) is still dim: the light fades a few tiles from the player
    const px0 = (ppos.x - cx + T / 2) * Z, py0 = (ppos.y - cy + T / 2) * Z;
    const gr = g.createRadialGradient(px0, py0, T * 2.5 * Z, px0, py0, T * 7.5 * Z);
    gr.addColorStop(0, 'rgba(6,6,16,0.12)');
    gr.addColorStop(1, 'rgba(6,6,16,0.78)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
  }
  if (m.dark && !m.indoor) { g.save(); g.scale(Z, Z); drawMachineGlows(g, t, cx, cy, activeMachines()); g.restore(); }
  vignette(g, m.indoor ? 0.7 : 1);
  boltFlash(g);
  if (W_.flash) { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); }
}

/** A lightning bolt a scene asked for (api.thunder): a white flash that fades in a fraction of a second. */
function boltFlash(g) {
  const age = performance.now() - (W_.boltAt ?? -1e9);
  if (age < 0 || age > 420) return;
  const a = age < 70 ? 0.75 : age < 140 ? 0.2 : age < 200 ? 0.55 : 0.55 * (1 - (age - 200) / 220);
  g.fillStyle = `rgba(236,242,255,${Math.max(0, a)})`;
  g.fillRect(0, 0, W, H);
}

// Prueba visual 3D: el mundo lo dibuja Three.js; el canvas 2D queda transparente encima para lluvia, rayos y destellos.
function drawWorld3DFrame(g, t) {
  const m = W_.map;
  const wx = m.dark || m.indoor || m.theme === 'cueva' ? 'clear' : mapWx(m);
  const murk = m.indoor ? 0 : murkNow();
  const pp = m.dark || m.indoor || m.theme === 'cueva' ? 0 : fogReading(state().flags).pct / 100;
  const machines = !m.dark && !m.indoor && activeMachines().length > 0;
  const story = (m.id === 'cabo' && !flag('cabo_clear')) || ((m.id === 'quebrada' || m.id === 'quebrada_cuervos') && !flag('quebrada_clear'));
  // the same fog as the 2D map: a running PP machine is thickest, then the story fog, then the weather
  const fog = machines ? 'machine' : story ? 'story' : wx === 'fog' || (!m.dark && !m.indoor && plantRunning()) ? 'weather' : null;
  const userZ = Math.min(3, Math.max(1, Math.round(settings.mapZoom ?? 1)));
  drawWorld3D({ map: m, tiles: W_.tiles, npcs: W_.npcs, items: W_.items, legend: W_.seaShow ?? W_.legend, seaRise: (L) => seaRise(L), murk, player: W_.player, emote: W_.emote, marks: W_.npcs.filter((n) => n.mark && n.visible && W_.emote?.npc !== n), lit: !!W_.lit, bike: !!W_.bike, flash: W_.flash, look: state().player.look || 'player_m', fishing: W_.fishing ?? null, fog, weather: wx as any, ppFog: pp, checkpoint: state().checkpoint?.map === m.id ? state().checkpoint : null, zoom: userZ, entityPos, tileAt, fogRing: fogRoomRing() }, t);
  g.clearRect(0, 0, W, H);
  // La lluvia se dibuja en 3D en espacio de mundo; el rayo sigue iluminando toda la pantalla
  if (wx === 'storm') lightning(g, t);
  if (murk > 0.01) { g.fillStyle = `rgba(14,24,38,${0.2 * murk})`; g.fillRect(0, 0, W, H); }
  if (fogRoomRing()) { g.fillStyle = 'rgba(204,210,220,0.3)'; g.fillRect(0, 0, W, H); drawFog(g, t); }
  if (fog && !m.dark) {
    // a thin veil over everything (like the 2D one) and the drifting banks on top, easing as PP fog drops
    const veil = fog === 'machine' ? 0.28 : fog === 'weather' ? 0.1 + 0.1 * pp : 0.06 + 0.08 * pp;
    g.fillStyle = `rgba(205,212,222,${veil.toFixed(2)})`;
    g.fillRect(0, 0, W, H);
    drawFog(g, t, fog === 'machine' ? 1 : 0.45 + 0.55 * pp);
  } else if (pp > 0.5 && !m.dark && !m.indoor) {
    drawFog(g, t, (pp - 0.5) * 0.5);
  }
  vignette(g, m.indoor ? 0.5 : 0.7);
  boltFlash(g);
  if (W_.flash) { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); }
}

const SHADOW_CASTERS = { '#': 7.5, q: 7.5, p: 6, R: 5 };
/** Trees and rocks drop a soft shadow on the open ground right below them, which grounds them in the scene. */
function drawCastShadows(g, x0, y0, x1, y1, cx, cy) {
  const tiles = W_.tiles;
  g.fillStyle = 'rgba(12,30,18,0.2)';
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const rx = SHADOW_CASTERS[tiles[y][x]];
      if (!rx) continue;
      const below = tiles[y + 1]?.[x];
      if (below === undefined || TILE_INFO[below]?.solid || TILE_INFO[below]?.over) continue;
      g.beginPath();
      g.ellipse(x * T - cx + 9, (y + 1) * T - cy + 2, rx, 3, 0, 0, 7);
      g.fill();
    }
  }
}

/** Soft white foam that laps along every shore (water next to land): drawn over the ground pass, under objects. */
function drawShoreFoam(g, frame, t, x0, y0, x1, y1, cx, cy) {
  const tiles = W_.tiles;
  const isWater = (x, y) => tiles[y]?.[x] === '~' || groundUnder(tiles, x, y) === '~'; // boats and reeds in the water count as water
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (tiles[y][x] !== '~') continue;
      const px = x * T - cx, py = y * T - cy;
      const lap = 0.5 + 0.5 * Math.sin(t / 520 + x * 0.9 + y * 0.6);
      const a = 0.28 + 0.34 * lap;
      g.fillStyle = `rgba(255,255,255,${a})`;
      const off = Math.round(lap); // the wave creeps 1px toward the water and back
      // [dx, dy, edge rectangle] for each side that touches land
      if (tiles[y - 1]?.[x] !== undefined && !isWater(x, y - 1)) for (let i = 1; i < T - 1; i += 3) g.fillRect(px + i, py + off, 2, 1);
      if (tiles[y + 1]?.[x] !== undefined && !isWater(x, y + 1)) for (let i = 2; i < T - 1; i += 3) g.fillRect(px + i, py + T - 1 - off, 2, 1);
      if (tiles[y]?.[x - 1] !== undefined && !isWater(x - 1, y)) for (let i = 1; i < T - 1; i += 3) g.fillRect(px + off, py + i, 1, 2);
      if (tiles[y]?.[x + 1] !== undefined && !isWater(x + 1, y)) for (let i = 2; i < T - 1; i += 3) g.fillRect(px + T - 1 - off, py + i, 1, 2);
    }
  }
}

/** Wheels and frame under the rider. */
function drawBike(g, sx, sy, dir) {
  const side = dir === 'left' || dir === 'right';
  g.fillStyle = '#1a1a24';
  if (side) {
    for (const cx of [sx + 2, sx + 14]) { g.beginPath(); g.arc(cx, sy + 12, 3.6, 0, 7); g.fill(); g.fillStyle = '#9aa0b8'; g.beginPath(); g.arc(cx, sy + 12, 1.6, 0, 7); g.fill(); g.fillStyle = '#1a1a24'; }
    g.fillStyle = '#d83a3a'; g.fillRect(sx + 3, sy + 7, 10, 2);
  } else {
    g.fillRect(sx + 6, sy + 8, 4, 9);
    g.fillStyle = '#9aa0b8'; g.fillRect(sx + 7, sy + 10, 2, 5);
    g.fillStyle = '#d83a3a'; g.fillRect(sx + 3, sy + 6, 10, 1);
  }
}

/** Rod, line and bobber while fishing: cast arc, idle bobbing with ripples, a bite splash, or reeling in empty. */
function drawFishing(g, cx, cy, t) {
  const f = W_.fishing;
  f.t0 ??= t;
  const age = t - f.t0;
  const ppos = entityPos(W_.player);
  const hx = Math.round(ppos.x - cx) + 8 + f.dx * 4;
  const hy = Math.round(ppos.y - cy) + 6 + f.dy * 2;
  const tipx = hx + f.dx * 8 + (f.dx ? 0 : 3);
  const tipy = hy + f.dy * 8 - 6;
  // rod
  g.fillStyle = '#6a4a2a';
  for (let i = 0; i <= 8; i++) g.fillRect(Math.round(hx + (tipx - hx) * (i / 8)), Math.round(hy + (tipy - hy) * (i / 8)), 1, 1);
  const wx = f.tx * T - cx + 8;
  const wy = f.ty * T - cy + 9;
  let bx = wx, by = wy, dip = 0, slack = 0;
  if (f.phase === 'cast') {
    const q = Math.min(1, age / 450);
    bx = tipx + (wx - tipx) * q;
    by = tipy + (wy - tipy) * q - Math.sin(q * Math.PI) * 14;
  } else if (f.phase === 'wait') {
    by += Math.sin(age / 380) * 0.8;
  } else if (f.phase === 'bite') {
    dip = Math.abs(Math.sin(age / 70)) * 3 + 1;
    by += dip;
  } else if (f.phase === 'nothing') {
    const q = Math.max(0, (age - 500) / 550);
    bx = wx + (tipx - wx) * Math.min(1, q);
    by = wy + (tipy - wy) * Math.min(1, q) - Math.sin(Math.min(1, q) * Math.PI) * 6;
    slack = 3;
  }
  // line
  g.fillStyle = 'rgba(255,255,255,0.8)';
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const q = i / steps;
    g.fillRect(Math.round(tipx + (bx - tipx) * q), Math.round(tipy + (by - tipy) * q + Math.sin(q * Math.PI) * slack), 1, 1);
  }
  const landed = f.phase !== 'cast' || age > 450;
  const afloat = f.phase === 'wait' || f.phase === 'bite' || (f.phase === 'nothing' && age < 500);
  if (landed && afloat) {
    // ripples
    const r = ((age / 700) % 1);
    g.strokeStyle = `rgba(255,255,255,${0.55 * (1 - r)})`;
    g.lineWidth = 1;
    g.beginPath(); g.ellipse(wx, wy + 1, 2 + r * 7, 1 + r * 3, 0, 0, 7); g.stroke();
    if (f.phase === 'bite') {
      g.strokeStyle = 'rgba(255,255,255,0.8)';
      const r2 = (age / 260) % 1;
      g.beginPath(); g.ellipse(wx, wy + 1, 3 + r2 * 9, 1.5 + r2 * 4, 0, 0, 7); g.stroke();
      g.fillStyle = '#d8f0ff';
      for (const [ox, oy] of [[-4, -3], [4, -4], [0, -6], [-6, -1], [6, -1]]) g.fillRect(Math.round(wx + ox * (0.5 + (age / 260) % 1 * 0.6)), Math.round(wy + oy * (0.5 + (age / 260) % 1 * 0.7)), 1, 1);
    }
  }
  // bobber
  g.fillStyle = '#f8f8f8'; g.fillRect(Math.round(bx) - 1, Math.round(by) - 1, 3, 3);
  g.fillStyle = '#e0263a'; g.fillRect(Math.round(bx) - 1, Math.round(by) - 2, 3, 2);
  g.fillStyle = '#1a1a24'; g.fillRect(Math.round(bx) - 2, Math.round(by) - 1, 1, 1); g.fillRect(Math.round(bx) + 2, Math.round(by) - 1, 1, 1);
  if (f.phase === 'bite') {
    const ex = Math.round(ppos.x - cx) + 4, ey = Math.round(ppos.y - cy) - 18;
    g.fillStyle = '#fff'; g.fillRect(ex, ey, 9, 11);
    g.fillStyle = '#1a1a24'; g.fillRect(ex + 3, ey + 2, 3, 5); g.fillRect(ex + 3, ey + 8, 3, 2);
  }
}

/** A PP fog plant on this road that the protest wants shut (see addLeverGate): it veils the zone like a foggy day. */
function plantRunning() {
  return W_.npcs.some((n) => n.def.script === 'route_palanca' && n.def.crowd?.length && !flag(n.def.doneFlag));
}

/** PP fog machines in this map that are still running. */
function activeMachines() {
  return W_.npcs.filter((n) => n.def.script === 'route_fog' && n.def.doneFlag && !flag(n.def.doneFlag));
}

/** The lit panel of each running machine, drawn over the fog (or the darkness of a cave). */
function drawMachineGlows(g, t, cx, cy, machines) {
  for (const n of machines) {
    const pos = entityPos(n), sx = Math.round(pos.x - cx), sy = Math.round(pos.y - cy);
    const pulse = 0.55 + 0.25 * Math.sin(t / 260);
    const glow = g.createRadialGradient(sx + 12, sy + 10, 1, sx + 12, sy + 10, 26);
    glow.addColorStop(0, `rgba(255,70,60,${pulse})`); glow.addColorStop(1, 'rgba(255,70,60,0)');
    g.fillStyle = glow; g.fillRect(sx - 20, sy - 18, 64, 64);
    drawFogMachine(g, sx, sy, t);
  }
}

function drawFog(g, t, alphaScale = 1) {
  g.save();
  const a1 = (0.22 * alphaScale).toFixed(3);
  const a2 = (0.14 * alphaScale).toFixed(3);
  for (let i = 0; i < 6; i++) {
    const x = ((t / 40 + i * 80) % (W + 160)) - 120;
    const y = 30 + i * 36 + Math.sin(t / 900 + i) * 8;
    g.fillStyle = `rgba(220,226,235,${a1})`;
    g.beginPath(); g.ellipse(x, y, 90, 20, 0, 0, 7); g.fill();
    g.fillStyle = `rgba(232,238,244,${a2})`;
    g.beginPath(); g.ellipse(x + 34, y - 8, 56, 12, 0, 0, 7); g.fill();
  }
  g.restore();
}

/** The mission mark: a gold bubble with a dark outline and a «!», 11x13, with its tail pointing down at the person. */
function drawQuestMark(g, x, y) {
  g.fillStyle = '#3a2408'; g.fillRect(x, y + 1, 11, 9); g.fillRect(x + 1, y, 9, 11); g.fillRect(x + 4, y + 11, 3, 1); g.fillRect(x + 5, y + 12, 1, 1);
  g.fillStyle = '#ffd23a'; g.fillRect(x + 1, y + 1, 9, 9); g.fillRect(x + 4, y + 10, 3, 1);
  g.fillStyle = '#fff3a8'; g.fillRect(x + 2, y + 2, 2, 1);
  g.fillStyle = '#3a2408'; g.fillRect(x + 4, y + 2, 3, 4); g.fillRect(x + 4, y + 7, 3, 2);
}

function entityPos(e) {
  if (e.moving && e.from) {
    const k = Math.min(1, e.t / e.dur);
    return { x: (e.from.x + (e.x - e.from.x) * k) * T, y: (e.from.y + (e.y - e.from.y) * k) * T };
  }
  return { x: e.x * T, y: e.y * T };
}

/** PP fog machine: a grey box with a vent that puffs smoke. */
function drawFogMachine(g, sx, sy, t) {
  shadow(g, sx + 8, sy + 14, 7, 2.4);
  g.fillStyle = '#4a4a5a'; g.fillRect(sx + 1, sy + 4, 14, 10);
  g.fillStyle = '#7a7a8a'; g.fillRect(sx + 1, sy + 4, 14, 3);
  g.fillStyle = '#2a2a3a'; g.fillRect(sx + 3, sy + 9, 6, 4);
  g.fillStyle = Math.floor(t / 400) % 2 ? '#ff5a4a' : '#c83a3a'; g.fillRect(sx + 11, sy + 9, 2, 2);
  g.fillStyle = Math.floor(t / 400) % 2 ? '#5aff7a' : '#2a8a44'; g.fillRect(sx + 11, sy + 6, 2, 2); g.fillStyle = '#ffd24a'; g.fillRect(sx + 4, sy + 5, 2, 1);
  const k = (t / 400) % 1;
  g.fillStyle = `rgba(210,215,225,${0.7 - k * 0.6})`;
  g.beginPath(); g.arc(sx + 8 + Math.sin(t / 300) * 2, sy + 2 - k * 7, 2.5 + k * 2.5, 0, 7); g.fill();
}

/** PP relay (repetidora): a lattice mast on a tin box, a dish and a blue light that blinks with the call it repeats. */
function drawRelay(g, sx, sy, t) {
  shadow(g, sx + 8, sy + 14, 7, 2.4);
  g.fillStyle = '#3a3e4a'; g.fillRect(sx + 2, sy + 8, 12, 7);
  g.fillStyle = '#6a7080'; g.fillRect(sx + 2, sy + 8, 12, 2);
  g.fillStyle = '#c8b84a'; g.fillRect(sx + 4, sy + 11, 3, 2);
  g.fillStyle = '#8a90a0'; g.fillRect(sx + 7, sy - 12, 2, 20);
  g.fillStyle = '#5a6070';
  for (let y = -10; y < 8; y += 4) { g.fillRect(sx + 6, sy + y, 4, 1); }
  g.fillStyle = '#b8c0cc'; g.fillRect(sx + 9, sy - 6, 4, 3); g.fillRect(sx + 12, sy - 7, 1, 5);
  const on = Math.floor(t / 350) % 2 === 0;
  g.fillStyle = on ? '#6ac8ff' : '#2a5a8a'; g.fillRect(sx + 7, sy - 14, 2, 2);
  if (on) {
    const k = (t / 350) % 1;
    g.strokeStyle = `rgba(106,200,255,${0.6 - k * 0.5})`; g.lineWidth = 1;
    g.beginPath(); g.arc(sx + 8, sy - 13, 3 + k * 5, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
  }
}

function drawBallIcon(g, x, y) { drawPickBall(g, x, y); }

export const worldState = W_;
export { ctext };
