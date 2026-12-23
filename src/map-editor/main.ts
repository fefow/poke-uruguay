// Visual map editor (map-editor.html). Paints tiles and moves, adds or removes people and items on any map
// the game builds, and stores the changes in src/data/map-overrides.js, which the game applies on top of
// its generated maps (see data/map-edits.js). Work in progress is kept in this browser; "Guardar en el juego"
// commits the file to GitHub (redeploys Pages).
import { OUTDOOR, INTERIOR, MAPS, MAP_ORIGINALS, MAP_EDITED, gamePlaced } from '../data/maps.ts';
import { CHAIN, STOPS } from '../data/route.ts';
import { mount3D, drawWorld3D, has3D } from '../gfx/world-3d.ts';
import { moveMat, moveFacadeDoor, autoSide, doorSide, sideOfMat, KEEP, type Side } from '../data/door-variety.ts';
import { DRAFTS_KEY } from '../data/map-probe.ts';
import { MAP_OVERRIDES } from '../data/map-overrides.js';
import { mapEditsSource, parseMapEditsSource, gameThings, editThings, thingsPatch, type GameExtras, type GameThing } from '../data/map-edits.ts';
import { ITEMS, isKeyItem } from '../data/items.ts';
import { cellCanvas } from '../gfx/edges.ts';
import { tileCanvas, topCanvas, groundFor, drawBuildingTrim, drawElevation, themeOf, cliffAt, elevAt, TILE_INFO, T, registerCustomTile, TILE_BACKGROUNDS } from '../gfx/tiles.ts';
import { CUSTOM } from '../data/custom-content.js';
import { SPRITE_OVERRIDES } from '../data/sprite-overrides.js';
import { setOverrides } from '../gfx/overrides.ts';
import { charSprite, LOOKS } from '../gfx/characters.ts';
import { drawItem } from '../gfx/items.ts';
import { h, safeStorage } from '../core/util.ts';
import { postMask } from '../data/fingerpost-chars.ts';
import { devToken, isDev, unlockDev, checkToken, lockDev } from '../core/devauth.ts';
import { workingMap, layerGrid, countOf, cellsOf, normDoor, doorOut } from './working.ts';
import { captureStamp, applyStampExtras, transformStamp, parseLibrary, type Stamp, type Transform } from './stamps.ts';
import { rectBetween, rectCells, lineCells, brushCells, copyRegion, pasteStamp, paintCells, replaceAll, changedCells, fitZoom, smartSmooth } from './ops.ts';

const REPO = 'fefow/poke-uruguay';
const FILE = 'src/data/map-overrides.js';
const store = safeStorage();
const MAX_UNDO = 120;
const CLIP_KEY = 'pokeuy:map-clip';
const CLIP_X_KEY = 'pokeuy:map-clip-x'; // lo que acompaña a las piezas copiadas: encima, colisión, puertas y carteles
const STAMPS_KEY = 'pokeuy:map-stamps'; // biblioteca de sellos
const RECENT_KEY = 'pokeuy:map-recent';
const ZOOMS = [1, 2, 3, 4, 5, 6];
const LOCKED = new Set<string>(); // nothing is locked: doors, signs and their data follow the tiles (see reconcile)
const SOLID = (c) => c === undefined || !!TILE_INFO[c]?.solid;
// Layers of a map, as in a classic layout: the ground, what is drawn over people, and the collision.
type LayerId = 'tiles' | 'top' | 'coll' | 'elev';
const LAYERS: [LayerId, string, string][] = [
  ['tiles', 'Suelo', 'Las piezas del mapa: pasto, caminos, árboles, casas. Lo que se ve debajo de la gente.'],
  ['top', 'Encima', 'Piezas que se dibujan por encima de la gente: copas de árboles, techos, arcos, puentes. Borrar deja la casilla vacía.'],
  ['coll', 'Colisión', 'Decide por dónde se camina sin cambiar lo que se ve. Bloqueado o Pasable mandan sobre la pieza; «Según la pieza» lo deja como estaba.'],
  ['elev', 'Altura', 'Mesetas: cada casilla tiene una altura (suelo, 1, 2 o 3). El borde de una zona más alta es un acantilado que no se pisa; para subir, poné una escalera («escalera de desnivel») en el borde.'],
];
const ELEV_PIECES: [string, string, string][] = [[' ', 'Suelo', 'rgba(255,255,255,.12)'], ['1', 'Altura 1', 'rgba(240,200,90,.55)'], ['2', 'Altura 2', 'rgba(240,140,60,.6)'], ['3', 'Altura 3', 'rgba(220,70,50,.65)']];
const COLL_PIECES: [string, string, string][] = [[' ', 'Según la pieza', 'rgba(255,255,255,.15)'], ['x', 'Bloqueado', 'rgba(255,40,60,.75)'], ['o', 'Pasable', 'rgba(60,220,110,.75)']];
/** A cell blocks walking: the collision layer first, then the tile. */
const solidCell = (W, x, y) => { const c = W.coll?.[y]?.[x]; return c === 'x' ? true : c === 'o' ? false : cliffAt(W, W.tiles, x, y) || SOLID(W.tiles[y]?.[x]); };
const blankLayer = (grid: string[][]) => grid.every((r) => r.every((c) => c === ' '));
const DIRS = [['down', 'Abajo'], ['up', 'Arriba'], ['left', 'Izquierda'], ['right', 'Derecha']];
const KIND_NAME = { trainer: 'Entrenador', script: 'Evento', critter: 'Animal', blocker: 'Guardia de paso', npc: 'Persona', added: 'Persona nueva' };
const ITEM_KEYS = Object.keys(ITEMS).filter((k) => !isKeyItem(k));

// ---------------------------------------------------------------- drafts and working copies
let base = structuredClone(MAP_OVERRIDES); // what the game has now
let drafts = load(); // { id: patch | null } changes not saved to GitHub yet (null = back to the original)
function load() {
  try { return JSON.parse(store.getItem(DRAFTS_KEY) || '{}'); } catch { return {}; }
}
function persist() {
  try { store.setItem(DRAFTS_KEY, JSON.stringify(drafts)); } catch { /* storage blocked */ }
}
const patchOf = (id) => (id in drafts ? drafts[id] : base[id]) ?? null;

/** The map as the editor works on it (working.ts): the original plus its patch, with removed things kept (hidden). */
const working = (id, patch?) => {
  const p = patch ?? patchOf(id) ?? {};
  const W = workingMap(MAP_ORIGINALS[id], p, S.doorTo);
  W.game = gameWorking(id, p.game); // lo que el juego pone solo, con lo que el editor corrió o sacó
  return W;
};
/** What the game places by itself in a map, with the editor's `game` changes (moved, taken out) on top. */
const gameWorking = (id, g?): GameThing[] => editThings(gameThings(gamePlaced(id)), g);

// ---------------------------------------------------------------- what the game adds by itself
// After the editor's changes the game places more things when it builds each map (maps.ts, after MAP_EDITED): fingerposts,
// the scenery of mission people, favour and mini-story people, tolls, checkpoints, swimmers, the Fray Bentos ship...
// The editor shows them over its working copy (dashed orange) so the map looks as in the game. With Mover they can be
// moved or taken out (Supr): that goes in the patch's `game` part, which the game applies after placing them
// (applyGameEdits). Taken-out things show as a dashed red square where they were, to bring them back. A cell the user
// has repainted in a draft shows the user's piece: the game places its things again when it loads the new map.
const gameOn = () => S.showGame && !!S.X && S.W.tiles.length === MAP_EDITED[S.id].tiles.length && S.W.tiles[0].length === MAP_EDITED[S.id].tiles[0].length;
/** S.X as the game ends up with it after the editor's moves: built from S.Xraw (as the game places it) and S.W.game. */
function shownExtras(): GameExtras | null {
  const raw = S.Xraw as GameExtras | null;
  if (!raw) return null;
  const th: GameThing[] = S.W?.game ?? [];
  const on = (k) => th.filter((t) => t.kind === k && !t.removed);
  const still = (t) => t.x === t.x0 && t.y === t.y0;
  return {
    tiles: on('tile').map((t) => ({ x: t.x, y: t.y, ch: t.ch, was: still(t) ? t.was : S.W.tiles[t.y]?.[t.x] })),
    top: on('top').map((t) => ({ x: t.x, y: t.y, ch: t.ch })),
    npcs: on('npc').map((t) => ({ ...t.npc, x: t.x, y: t.y, dir: t.dir ?? t.npc.dir, thing: t })),
    items: on('item').map((t) => ({ ...t.item, x: t.x, y: t.y, thing: t })),
    moved: raw.moved, gone: raw.gone, warps: raw.warps,
  };
}
/** The game's thing on a cell that Mover picks: a person or object first, then the encima piece, then the ground piece;
 * or one taken out from there (to bring it back). */
function gameThingAt(x: number, y: number): GameThing | null {
  if (!gameOn()) return null;
  const th: GameThing[] = S.W.game ?? [];
  const order = ['npc', 'item', 'top', 'tile'];
  const here = th.filter((t) => !t.removed && t.x === x && t.y === y && (t.kind !== 'tile' || S.X.tiles.some((c) => c.x === x && c.y === y && gameTile(x, y))));
  here.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  return here[0] ?? th.find((t) => t.removed && t.x0 === x && t.y0 === y) ?? null;
}
const thingName = (t: GameThing) => (t.kind === 'npc' ? gameNpcName(t.npc) : t.kind === 'item' ? ITEMS[t.item.item]?.name ?? t.item.item : TILE_INFO[t.ch]?.name ?? t.ch);
/** Whether a thing of the game can go to this cell. */
function gameFits(t: GameThing, x: number, y: number): string | null {
  const ch = S.W.tiles[y]?.[x];
  if (ch === undefined) return 'Fuera del mapa.';
  if (t.kind === 'tile' || t.kind === 'top') {
    if (t.kind === 'tile' && (ch === 'D' || ch === 'S')) return 'Ahí hay una puerta o un cartel.';
    if ((S.W.game as GameThing[]).some((o) => o !== t && !o.removed && o.kind === t.kind && o.x === x && o.y === y)) return 'Ahí ya hay otra cosa que pone el juego.';
    return null;
  }
  if (t.kind === 'npc' && t.npc.look === 'swimmer') { if (ch !== '~') return 'El nadador solo puede estar sobre agua.'; }
  else if (solidCell(S.W, x, y) || SOLID(shownRows()[y][x])) return 'Ahí no se puede parar.';
  if (occupied(x, y) || (S.W.game as GameThing[]).some((o) => o !== t && !o.removed && (o.kind === 'npc' || o.kind === 'item') && o.x === x && o.y === y)) return 'Esa casilla ya está ocupada.';
  return null;
}
/** The piece the game puts on this cell, if any (and the cell still has what the game expected under it). */
function gameTile(x: number, y: number): string | null {
  if (!gameOn()) return null;
  const t = S.X.tiles.find((c) => c.x === x && c.y === y);
  return t && S.W.tiles[y][x] === t.was ? t.ch : null;
}
/** The rows to draw: the working tiles with the game's own pieces on top. */
function shownRows(): string[] {
  const rows = S.W.tiles.map((r) => r.join(''));
  if (!gameOn()) return rows;
  const g2 = S.W.tiles.map((r) => [...r]);
  for (const t of S.X.tiles) if (g2[t.y]?.[t.x] === t.was) g2[t.y][t.x] = t.ch;
  return g2.map((r) => r.join(''));
}
/** The people the game adds, moves or takes away here, as they end up standing. */
function gamePeople(): { npcs: any[]; hidden: Set<string> } {
  if (!gameOn()) return { npcs: [], hidden: new Set() };
  const hidden = new Set<string>([...S.X.gone, ...S.X.moved.map((m) => m.from)].map((p) => `${p.x},${p.y}`));
  return { npcs: [...S.X.npcs, ...S.X.moved.map((m) => m.npc)], hidden };
}
const gameNpcName = (n) => n.name ?? n.trainer?.name ?? (String(n.look ?? '').startsWith('animal:') ? 'un animal' : n.look ?? 'alguien');
function gameAt(x: number, y: number): string | null {
  if (!gameOn()) return null;
  const out: string[] = [];
  const t = gameTile(x, y);
  if (t) out.push(TILE_INFO[t]?.name ?? t);
  const top = S.X.top.find((c) => c.x === x && c.y === y);
  if (top) out.push(TILE_INFO[top.ch]?.name ?? top.ch);
  for (const n of gamePeople().npcs) if (n.x === x && n.y === y) out.push(`${gameNpcName(n)}${n.cond ? ' (solo en un momento de la historia)' : ''}`);
  for (const t of S.W.game ?? []) if (t.removed && t.x0 === x && t.y0 === y) out.push(`${thingName(t)} (sacado)`);
  for (const it of S.X.items) if (it.x === x && it.y === y) out.push(ITEMS[it.item]?.name ?? it.item);
  for (const w of S.X.warps) if (w.x === x && w.y === y) out.push(`paso a ${nameOf(w.to)}`);
  return out.length ? out.join(', ') : null;
}
/** After any tile change: one door/sign record per 'D'/'S' tile (new ones get defaults, lost ones disappear). */
function reconcile(W) {
  const rows = W.tiles.map((r) => r.join(''));
  const old = new Map<string, any>(W.doors.map((d) => [`${d.x},${d.y}`, d]));
  W.doors = cellsOf(rows, 'D').map((c) => old.get(`${c.x},${c.y}`) ?? { ...c, to: S.doorTo });
  const oldS = new Map<string, any>(W.signs.map((d) => [`${d.x},${d.y}`, d]));
  W.signs = cellsOf(rows, 'S').map((c) => oldS.get(`${c.x},${c.y}`) ?? { ...c, text: '…' });
}

/** The patch that turns the original into W, or null when nothing changed. */
function diff(id, W) {
  const o = MAP_ORIGINALS[id];
  const p: any = {};
  const rows = W.tiles.map((r) => r.join(''));
  const sh = W.shift ?? { x: 0, y: 0 };
  if (rows.length !== o.tiles.length || rows[0].length !== o.tiles[0].length || rows.some((r, y) => r !== o.tiles[y])) p.tiles = rows;
  if (sh.x || sh.y) p.shift = { x: sh.x, y: sh.y };
  const npcs = {};
  W.npcs.filter((n) => n.key).forEach((n) => {
    const was0 = o.npcs.find((x) => x.key === n.key);
    const was = { ...was0, x: was0.x + sh.x, y: was0.y + sh.y };
    if (n.removed) { npcs[n.key] = { remove: true }; return; }
    const q: any = {};
    if (n.x !== was.x || n.y !== was.y) Object.assign(q, { x: n.x, y: n.y });
    if (n.dir !== was.dir) q.dir = n.dir;
    if (n.text && JSON.stringify(n.text) !== JSON.stringify(was.text)) q.text = n.text;
    if (n.look !== was.look) q.look = n.look;
    if (!!n.wander !== !!was.wander) q.wander = !!n.wander;
    if (Object.keys(q).length) npcs[n.key] = q;
  });
  if (Object.keys(npcs).length) p.npcs = npcs;
  const added = W.npcs.filter((n) => !n.key).map((n) => ({ x: n.x, y: n.y, look: n.look, dir: n.dir, text: n.text, ...(n.wander ? { wander: true } : {}) }));
  if (added.length) p.addNpcs = added;
  const items = {};
  W.items.filter((it) => !it.added).forEach((it) => {
    const was0 = o.items.find((x) => x.id === it.id);
    const was = { ...was0, x: was0.x + sh.x, y: was0.y + sh.y };
    if (it.removed) items[it.id] = { remove: true };
    else if (it.x !== was.x || it.y !== was.y) items[it.id] = { x: it.x, y: it.y };
  });
  if (Object.keys(items).length) p.items = items;
  const addItems = W.items.filter((it) => it.added).map(({ x, y, item, id: iid }) => ({ x, y, item, id: iid }));
  if (addItems.length) p.addItems = addItems;
  const sameJSON = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (!sameJSON(W.doors.map(doorOut), o.doors)) p.doors = W.doors.map(doorOut);
  if (!sameJSON(W.signs.map((s) => s.text), cellsOf(o.tiles, 'S').map((_, i) => o.signs[i] ?? '…'))) p.signs = W.signs.map((s) => s.text);
  const warps = W.warps.map(({ x, y, to, tx, ty }) => ({ x, y, to, tx, ty }));
  if (!sameJSON(warps, o.warps.map((w) => ({ ...w, x: w.x + sh.x, y: w.y + sh.y })))) p.warps = warps;
  for (const k of ['top', 'coll', 'elev']) {
    const now = W[k].map((r) => r.join(''));
    const was = layerGrid(o[k], now[0].length, now.length, sh).map((r) => r.join(''));
    if (now.some((r, y) => r !== was[y])) p[k] = blankLayer(W[k]) && !o[k] ? undefined : now;
    if (p[k] === undefined) delete p[k];
  }
  if (W.weather && W.weather !== 'random') p.weather = W.weather;
  if (W.ground && W.ground !== 'auto') p.ground = W.ground;
  if (W.doorSide) p.doorSide = W.doorSide; // lado elegido para la puerta de este edificio (door-variety.ts)
  const gp = thingsPatch(W.game ?? []);
  if (gp) p.game = gp; // lo que el juego pone solo, corrido o sacado
  return Object.keys(p).length ? p : null;
}

// ---------------------------------------------------------------- editor state
const S: any = {
  id: null, W: null, tool: 'paint', tile: '.', zoom: 2, grid: true, brush: 1,
  sel: null, // { type: 'npc'|'item', ref }
  drag: null, painting: false, hover: null, undo: [], redo: [], problems: [], filter: '', tileFilter: '',
  area: null, // selected rectangle { x, y, w, h } (tool Selección)
  shape: null, // { from: cell, to: cell } while dragging a line, rectangle or selection
  clip: loadJSON(CLIP_KEY, null), // copied tiles (string[][]), kept between maps and visits
  clipX: loadJSON(CLIP_X_KEY, null) as Omit<Stamp, 'tiles'> | null, // extras of the copy (only when the Suelo layer was copied)
  stamps: parseLibrary(loadJSON(STAMPS_KEY, [])) as Stamp[],
  pasting: false, // the clipboard follows the pointer until a click places it
  recent: loadJSON(RECENT_KEY, []) as string[],
  showSolid: false, showChanges: false, onlyEdited: false,
  showGame: true, // lo que el juego pone solo (postes, escenas de pedidos, gente de favores...), en naranja; con Mover se corren o se sacan
  X: null as GameExtras | null, // eso mismo, para el mapa abierto, como queda con lo que se corrió o sacó (shownExtras)
  Xraw: null as GameExtras | null, // y como lo pone el juego
  pan: null, spaceDown: false, lastPaint: null, smart: true, stroke: [],
  history: new Map(), // id -> { undo, redo } so switching maps keeps each map's undo
  back: [] as string[], // maps opened before this one (Volver)
  doorTo: 'casa_jugador', // where a door painted from the palette leads until changed in the inspector
  layer: 'tiles' as LayerId, // the layer being painted
  tileBy: { tiles: '.', top: '#', coll: 'x' } as Record<LayerId, string>, // the chosen piece of each layer
};
// S.tile is the chosen piece of the layer being painted
delete S.tile;
Object.defineProperty(S, 'tile', { get: () => S.tileBy[S.layer], set: (v) => { S.tileBy[S.layer] = v; } });
/** The grid of the layer being painted. */
const L = (): string[][] => S.W[S.layer];
const pieceName = (ch) => (S.layer === 'coll' ? COLL_PIECES.find(([c]) => c === ch)?.[1] ?? ch : S.layer === 'elev' ? ELEV_PIECES.find(([c]) => c === ch)?.[1] ?? ch : ch === ' ' ? 'Borrar (vacío)' : `${TILE_INFO[ch]?.name ?? ch} "${ch}"`);
/** How a piece of the current layer looks in the palette and in previews. */
function pieceCanvas(ch, theme) {
  if (S.layer !== 'coll' && S.layer !== 'elev' && ch !== ' ') return S.layer === 'top' ? topCanvas(ch, 0, theme) : tileCanvas(ch, 0, theme);
  const c = h('canvas', { width: T, height: T }) as HTMLCanvasElement;
  const x = c.getContext('2d');
  if (S.layer === 'coll') {
    x.fillStyle = COLL_PIECES.find(([k]) => k === ch)?.[2] ?? '#888'; x.fillRect(0, 0, T, T);
    x.fillStyle = '#fff'; x.font = 'bold 11px sans-serif'; x.fillText(ch === 'x' ? '✕' : ch === 'o' ? '✓' : '·', 4, 12);
  } else if (S.layer === 'elev') {
    x.fillStyle = ELEV_PIECES.find(([k]) => k === ch)?.[2] ?? '#888'; x.fillRect(0, 0, T, T);
    x.fillStyle = '#fff'; x.font = 'bold 11px sans-serif'; x.fillText(ch === ' ' ? '0' : ch, 5, 12);
  } else { x.strokeStyle = '#f66'; x.lineWidth = 2; x.beginPath(); x.moveTo(2, 2); x.lineTo(14, 14); x.moveTo(14, 2); x.lineTo(2, 14); x.stroke(); }
  return c;
}
function loadJSON(k, def) { try { const v = JSON.parse(store.getItem(k) || 'null'); return v ?? def; } catch { return def; } }
function saveJSON(k, v) { try { store.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } }
const nameOf = (id) => (MAPS[id]?.name ?? id).replace('{rival}', 'tu rival');
const isOutdoor = (id) => id in OUTDOOR;

// ---------------------------------------------------------------- layout
const root = document.getElementById('editor');
const pending = h('span', { class: 'ed-pending' });
const badge = h('button', { class: 'ed-btn ed-mini me-badge', type: 'button', title: 'Revisión en vivo de los mapas con cambios. Clic: lista de problemas', onclick: () => { liveNow(); reviewAll(); } });
const statusEl = h('p', { class: 'me-status', role: 'status' });
const btn = (text, onclick, extra = {}) => h('button', { class: 'ed-btn', type: 'button', text, onclick, ...extra });
const undoBtn = btn('Deshacer', () => undo(), { title: 'Ctrl+Z' });
const redoBtn = btn('Rehacer', () => redo(), { title: 'Ctrl+Y' });
const resetBtn = btn('Volver al original', () => resetMap(), { title: 'Descarta todos los cambios de este mapa' });
const saveBtn = btn('Guardar en el juego', () => saveToGitHub(), { class: 'ed-btn is-primary' });
const head = h('header', { class: 'ed-head' },
  h('div', { class: 'ed-brand' }, h('b', { text: 'Poke Uruguay' }), h('span', { text: 'Editor de mapas' })),
  h('a', { class: 'ed-btn ed-mini', href: 'editor.html', text: 'Editor de sprites' }),
  h('a', { class: 'ed-btn ed-mini', href: 'texts.html', text: 'Editor de textos' }),
  pending,
  badge,
  h('div', { class: 'ed-actions' }, btn('Atajos', () => toggleHelp(), { class: 'ed-btn ed-mini', title: 'Atajos de teclado (tecla ?)' }), undoBtn, redoBtn, resetBtn, btn('Descargar', () => download()), saveBtn));

const search = h('input', { class: 'ed-input', type: 'search', placeholder: 'Buscar mapa…  (Ctrl+P)', oninput: () => { S.filter = search.value.toLowerCase(); renderMapList(); },
  onkeydown: (ev) => { if (ev.key === 'Enter') { const first = mapList.querySelector('.me-map') as HTMLElement; first?.click(); search.blur(); } } });
const editedChk = h('input', { type: 'checkbox', onchange: () => { S.onlyEdited = editedChk.checked; renderMapList(); } });
const mapList = h('ul', { class: 'ed-list me-maps' });
const reviewAllBtn = btn('Revisar todos los editados', () => reviewAll(), { class: 'ed-btn ed-mini', title: 'Corre la revisión en cada mapa con cambios y lista los que tienen problemas' });
const reviewOut = h('div', { class: 'me-review' });
const side = h('aside', { class: 'ed-side' }, search, h('label', { class: 'me-check' }, editedChk, ' Solo mapas con cambios'), mapList, reviewAllBtn, reviewOut);

const canvas = h('canvas', { class: 'me-canvas' });
const g = canvas.getContext('2d');
const hoverEl = h('p', { class: 'me-hover' });
const zoomSel = h('select', { class: 'ed-input me-zoom', title: 'Ctrl + rueda del mouse también cambia el zoom', onchange: () => setZoom(+zoomSel.value) },
  ZOOMS.map((z) => h('option', { value: z, text: `Zoom ×${z}`, selected: z === S.zoom })));
const fitBtn = btn('Ajustar', () => setZoom(fitZoom(S.W.tiles[0].length, S.W.tiles.length, T, stage.clientWidth - 24, stage.clientHeight - 24)), { class: 'ed-btn ed-mini me-fit', title: 'El zoom entero más grande en el que entra el mapa entero (tecla 0)' });
const gridChk = h('input', { type: 'checkbox', checked: S.grid, onchange: () => { S.grid = gridChk.checked; draw(); } });
const solidChk = h('input', { type: 'checkbox', onchange: () => { S.showSolid = solidChk.checked; draw(); } });
const smartChk = h('input', { type: 'checkbox', checked: true, onchange: () => { S.smart = smartChk.checked; } });
const changesChk = h('input', { type: 'checkbox', onchange: () => { S.showChanges = changesChk.checked; draw(); } });
const gameChk = h('input', { type: 'checkbox', checked: true, onchange: () => { S.showGame = gameChk.checked; draw(); } });
const brushSel = h('select', { class: 'ed-input me-zoom', title: 'Tamaño del pincel (teclas [ y ])', onchange: () => { S.brush = +brushSel.value; } },
  [1, 2, 3, 5].map((n) => h('option', { value: n, text: `Pincel ${n}×${n}`, selected: n === S.brush })));
const toolBtns: Record<string, HTMLElement> = {};
const layerBtns: Record<string, HTMLElement> = {};
const layerHint = h('p', { class: 'ed-hint' });
function setLayer(id: LayerId) {
  S.layer = id;
  if (S.pasting) stopPaste();
  if (id !== 'tiles' && S.tool === 'move') setTool('paint');
  status(LAYERS.find(([k]) => k === id)[2]);
  renderPalette();
  draw();
}
const layerBar = h('div', { class: 'me-row', title: 'Capa que se pinta (tecla K cambia de capa)' }, ...LAYERS.map(([id, label, tip]) => (layerBtns[id] = h('button', { class: 'ed-btn ed-mini', type: 'button', title: tip, onclick: () => setLayer(id) }, label))));
const TOOLS = [
  ['paint', 'Pincel', 'B', 'Pinta casilla por casilla. Shift + clic: línea recta desde la última casilla pintada.'],
  ['line', 'Línea', 'L', 'Arrastrá de una punta a la otra.'],
  ['rect', 'Rectángulo', 'R', 'Arrastrá de una esquina a la otra. Con Shift al soltar: solo el borde.'],
  ['fill', 'Rellenar', 'G', 'Rellena la zona del mismo suelo. Shift + clic: cambia esa pieza en todo el mapa (o en la selección).'],
  ['select', 'Selección', 'M', 'Marcá una zona para copiar (Ctrl+C), cortar (Ctrl+X), borrar o rellenar. Ctrl+V pega.'],
  ['pick', 'Cuentagotas', 'I', 'Toma la pieza de una casilla. También con clic derecho o Alt + clic.'],
  ['move', 'Mover / elegir', 'V', 'Elegí y arrastrá personas y objetos. Las flechas los corren una casilla.'],
];
const view3dBtn = btn('Vista 3D', () => setView3D(!v3.on), { class: 'ed-btn ed-mini', title: 'Mira el mapa en 3D con tus cambios sin guardar (tecla 3)' });
const toolbar = h('div', { class: 'me-toolbar' },
  TOOLS.map(([id, label, key, tip]) => (toolBtns[id] = h('button', { class: 'ed-btn ed-mini', type: 'button', title: tip, onclick: () => setTool(id) }, label, ' ', h('kbd', { text: key })))),
  h('span', { class: 'me-sep' }),
  brushSel,
  h('label', { class: 'me-check', title: 'Tecla H' }, gridChk, ' Grilla'),
  h('label', { class: 'me-check', title: 'Marca en rojo lo que no se pisa (tecla P)' }, solidChk, ' Paso'),
  h('label', { class: 'me-check', title: 'Marca las casillas distintas al mapa original (tecla C)' }, changesChk, ' Cambios'),
  h('label', { class: 'me-check', title: 'Muestra en naranja lo que el juego pone solo al cargar el mapa: postes indicadores, escenas de los pedidos, gente de favores y mini historias, peajes, mojones... Con Mover se eligen: arrastrar los corre, Supr los saca (tecla E)' }, gameChk, ' Del juego'),
  h('label', { class: 'me-check', title: 'Pincel inteligente (tecla J): al pintar agua, árboles, pastizal, camino o arena, completa los huecos de una casilla y une las esquinas sueltas para que cada borde tenga su pieza' }, smartChk, ' Inteligente'),
  view3dBtn, fitBtn, zoomSel);
const stage = h('div', { class: 'me-stage' }, canvas);
// ---------------------------------------------------------------- vista 3D del mapa (con los cambios sin guardar)
const v3 = { on: false, mounted: false, ok: true, raf: 0, rev: 0, cam: { x: 0, y: 0 } };
const v3host = h('div', { class: 'me-3d-canvas' });
const v3hint = h('p', { class: 'ed-hint me-3d-hint', text: 'Flechas o WASD mueven la cámara (el muñeco marca dónde mira). Es solo para mirar: para editar volvé a la vista 2D (tecla 3).' });
const v3pad = h('div', { class: 'me-3d-pad' },
  ...[['◀', -1, 0], ['▲', 0, -1], ['▼', 0, 1], ['▶', 1, 0]].map(([t, dx, dy]) => h('button', { class: 'ed-btn ed-mini', type: 'button', text: t, onclick: () => moveCam(dx as number, dy as number) })));
const panel3d = h('div', { class: 'me-3d', hidden: true }, v3host, v3pad, v3hint);
function moveCam(dx: number, dy: number) {
  const wid = S.W.tiles[0].length, hgt = S.W.tiles.length;
  v3.cam = { x: Math.max(0, Math.min(wid - 1, v3.cam.x + dx)), y: Math.max(0, Math.min(hgt - 1, v3.cam.y + dy)) };
}
/** Lo mismo que arma el juego para dibujar el mundo, pero con el mapa de trabajo del editor. */
function view3D() {
  const W = S.W, rows = shownRows();
  const m: any = { ...MAPS[S.id], id: `${S.id}#${v3.rev}`, w: rows[0].length, h: rows.length, tiles: rows, ground: W.ground === 'auto' ? undefined : W.ground,
    top: blankLayer(W.top) ? undefined : W.top.map((r) => r.join('')), elev: blankLayer(W.elev) ? undefined : W.elev.map((r) => r.join('')) };
  const GP = gamePeople();
  const npcs = [...W.npcs.filter((n) => !n.removed && !GP.hidden.has(`${n.x},${n.y}`)), ...GP.npcs].map((n) => ({ def: { look: n.look, sign: null }, x: n.x, y: n.y, dir: n.dir ?? 'down', visible: true, moving: false, t: 0, dur: 1, from: null }));
  const items = [...W.items.filter((i) => !i.removed), ...(gameOn() ? S.X.items : [])].map((i) => ({ x: i.x, y: i.y, item: i.item, id: i.id, hidden: !!i.hidden }));
  const player = { x: v3.cam.x, y: v3.cam.y, dir: 'down', moving: false, from: null, t: 0, dur: 1 };
  const entityPos = (e) => ({ x: e.x * T, y: e.y * T });
  const tileAt = (x, y) => (x < 0 || y < 0 || x >= m.w || y >= m.h ? null : rows[y][x]);
  return { map: m, tiles: rows, npcs, items, legend: null, player, emote: null, lit: true, bike: false, flash: 0, look: 'player_m', fishing: null, fog: null, weather: 'clear' as const, checkpoint: null, zoom: 1, entityPos, tileAt };
}
function frame3D(t: number) {
  if (!v3.on) return;
  try { drawWorld3D(view3D() as any, t); } catch (e) { console.warn('Vista 3D', e); status('La vista 3D falló con este mapa: mirá la consola.', 'warn'); setView3D(false); return; }
  v3.raf = requestAnimationFrame(frame3D);
}
function setView3D(on: boolean) {
  if (on && !v3.mounted) {
    v3.mounted = true;
    v3.ok = mount3D(v3host);
    const cv = v3host.querySelector('canvas') as HTMLCanvasElement | null;
    if (cv) Object.assign(cv.style, { width: '100%', height: '100%', objectFit: 'contain', display: 'block', background: '#0b0f14', borderRadius: '12px' });
  }
  if (on && !v3.ok) { status('Este navegador no tiene WebGL: no hay vista 3D.', 'warn'); return; }
  v3.on = on;
  stage.hidden = on;
  panel3d.hidden = !on;
  view3dBtn.classList.toggle('is-primary', on);
  cancelAnimationFrame(v3.raf);
  if (on) {
    const c = probeCell();
    v3.cam = { x: c.x, y: c.y };
    v3.rev++;
    v3.raf = requestAnimationFrame(frame3D);
    status('Vista 3D: así se ve el mapa con tus cambios sin guardar. Flechas para mover la cámara.', 'ok');
  } else { draw(); status(`${nameOf(S.id)}: vista 2D.`); }
}
const helpEl = h('div', { class: 'me-help', hidden: true });
const center = h('main', { class: 'me-center' }, toolbar, stage, panel3d, hoverEl, statusEl, helpEl);

const tileSearch = h('input', { class: 'ed-input', type: 'search', placeholder: 'Buscar pieza…', oninput: () => { S.tileFilter = tileSearch.value.toLowerCase(); renderPalette(); } });
const current = h('div', { class: 'me-current' });
const recentEl = h('div', { class: 'me-recent', title: 'Últimas piezas usadas' });
const areaBox = h('div', { class: 'me-inspector' });
const linksEl = h('div', { class: 'me-links' });
const palette = h('div', { class: 'me-palette' });
const inspector = h('div', { class: 'me-inspector' });
const entityList = h('ul', { class: 'me-entities' });
const checks = h('div', { class: 'me-checks' });
const WEATHERS: [string, string][] = [['random', 'Aleatorio (cambia solo)'], ['clear', 'Siempre despejado'], ['rain', 'Siempre lluvia'], ['storm', 'Siempre tormenta'], ['fog', 'Siempre niebla']];
const weatherSel = h('select', { class: 'ed-input', onchange: () => edit(() => { S.W.weather = weatherSel.value; }) },
  WEATHERS.map(([v, n]) => h('option', { value: v, text: n })));
const groundSel = h('select', { class: 'ed-input', title: 'Suelo que se ve detrás de árboles, arbustos y piezas con transparencia en este mapa', onchange: () => edit(() => { S.W.ground = groundSel.value; }) },
  TILE_BACKGROUNDS.map(([v, n]) => h('option', { value: v, text: v === 'auto' ? 'Automático (pasto, o el suelo de al lado)' : n })));
const addLook = h('select', { class: 'ed-input' }, Object.keys(LOOKS).filter((k) => !k.startsWith('leader_') && !k.startsWith('player') && k !== 'rival' && k !== 'mom').map((k) => h('option', { value: k, text: k, selected: k === 'oldman' })));
function mapSelect(value, onchange) {
  const ids = Object.keys(MAPS).sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'es'));
  return h('select', { class: 'ed-input', onchange: (ev) => onchange(ev.target.value) }, ids.map((id) => h('option', { value: id, text: `${nameOf(id)} (${id})`, selected: id === value })));
}
const doorToSel = mapSelect('casa_jugador', (v) => { S.doorTo = v; });
const addItemSel = h('select', { class: 'ed-input' }, ITEM_KEYS.map((k) => h('option', { value: k, text: ITEMS[k].name, selected: k === 'te_marcela' })));
const sizeInfo = h('p', { class: 'ed-hint' });
const growIn = (def = 0) => h('input', { class: 'ed-input', type: 'number', min: '0', max: '120', value: String(def), style: { width: '100%' } });
const GROW: [string, string, HTMLInputElement][] = [['left', 'Izq.', growIn()], ['top', 'Arriba', growIn()], ['right', 'Der.', growIn()], ['bottom', 'Abajo', growIn()]];
// ---------------------------------------------------------------- probar en el juego
const PROBE_STOP_KEY = 'pokeuy:map-probe-stop';
const probeStopSel = h('select', { class: 'ed-input', title: 'Cuánta historia tiene hecha la partida de prueba', onchange: () => { try { store.setItem(PROBE_STOP_KEY, probeStopSel.value); } catch { /* storage blocked */ } } },
  h('option', { value: '', text: 'Toda la historia hecha (12 medallas)' }),
  ...STOPS.map((st) => h('option', { value: st.id, text: `Hecha hasta ${st.name}` })));
try { probeStopSel.value = store.getItem(PROBE_STOP_KEY) ?? ''; } catch { /* storage blocked */ }
/** Casilla donde empieza la prueba: lo elegido, si no la que está bajo el puntero, si no la entrada del mapa; siempre una que se pisa. */
function probeCell(): { x: number; y: number } {
  const W = S.W, wid = W.tiles[0].length, hgt = W.tiles.length;
  const r = S.sel?.ref;
  let want: { x: number; y: number } | null = r && Number.isInteger(r.x) && Number.isInteger(r.y) ? { x: r.x, y: r.y + (S.sel.type === 'door' ? 1 : 0) } : S.hover ?? null;
  if (!want) {
    const rows = W.tiles.map((row) => row.join(''));
    const my = rows.findIndex((row) => row.includes('m'));
    want = my >= 0 ? { x: rows[my].indexOf('m'), y: Math.max(0, my - 1) } : { x: wid >> 1, y: hgt >> 1 };
  }
  const taken = new Set(W.npcs.filter((n) => !n.removed && n.look !== null).map((n) => `${n.x},${n.y}`));
  for (let d = 0; d < Math.max(wid, hgt); d++) {
    for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
      const x = want.x + dx, y = want.y + dy;
      if (x < 0 || y < 0 || x >= wid || y >= hgt || solidCell(W, x, y) || taken.has(`${x},${y}`)) continue;
      return { x, y };
    }
  }
  return want;
}
function probar() {
  if (!isDev()) { status('Probar en el juego pide el modo desarrollo: desbloquealo con el token.', 'warn'); return; }
  const c = probeCell();
  const q = new URLSearchParams({ probar: S.id, x: String(c.x), y: String(c.y), t: String(Date.now()) });
  if (probeStopSel.value) q.set('historia', probeStopSel.value);
  const win = window.open(`index.html?${q}`, 'poke-uruguay-prueba');
  status(win ? `Probando ${nameOf(S.id)} desde la casilla ${c.x},${c.y}, con tus cambios sin guardar.` : 'El navegador bloqueó la ventana nueva: permitila para este sitio.', win ? '' : 'warn');
}
const probeBox = h('div', {},
  h('label', { class: 'me-field' }, 'Historia de la partida de prueba', probeStopSel),
  btn('Probar este mapa en el juego', () => probar(), { class: 'ed-btn is-primary', title: 'Tecla T. Abre el juego en una pestaña con tus cambios sin guardar' }),
  h('p', { class: 'ed-hint', text: 'Empieza en la casilla elegida (o bajo el puntero, o en la entrada). La partida de prueba no se guarda en ninguna ranura.' }));

// ---------------------------------------------------------------- lado de la puerta de cada edificio
const SIDE_NAME: Record<string, string> = { auto: 'Automático (por edificio)', L: 'Izquierda', C: 'Centro', R: 'Derecha' };
const probeOf = (id: string, W: any) => {
  const m: any = MAPS[id];
  return { indoor: m.indoor, exitTo: m.exitTo, triggers: m.triggers, warps: W.warps, npcs: W.npcs.filter((n) => !n.removed), items: W.items.filter((i) => !i.removed), coll: W.coll, elev: W.elev, tiles: W.tiles.map((r) => r.join('')) };
};
const sideSelect = (value: string, onchange: (v: string) => void) => h('select', { class: 'ed-input', onchange: (ev) => onchange(ev.target.value) },
  Object.entries(SIDE_NAME).map(([v, n]) => h('option', { value: v, text: n, selected: v === value })));
/** ¿Este interior admite correr su puerta? (no los gimnasios, torres, pisos con escalera, etc.: door-variety.ts) */
const canMoveDoor = (id: string, W: any) => !KEEP.test(id) && !(MAPS[id] as any)?.exitTo && moveMat(id, probeOf(id, W), 'C') !== null;
const doorSideBox = h('div', {});
const doorSideSection = h('section', { hidden: true }, h('h2', { text: 'Puerta del edificio' }), doorSideBox);
function renderDoorSide() {
  const id = S.id;
  const show = !!(MAPS[id] as any)?.indoor && canMoveDoor(id, S.W);
  doorSideSection.hidden = !show;
  if (!show) return;
  const mat = S.W.tiles.length - 1;
  const x = S.W.tiles[mat].findIndex((c) => c === 'm');
  doorSideBox.replaceChildren(
    h('label', { class: 'me-field' }, 'Lado de la puerta (adentro y en la fachada)', sideSelect(S.W.doorSide ?? 'auto', (v) => setIndoorSide(v))),
    h('p', { class: 'ed-hint', text: `Ahora el felpudo de salida está ${x >= 0 ? { L: 'a la izquierda', C: 'en el centro', R: 'a la derecha' }[sideOfMat(x, S.W.tiles[0].length)] : 'en otro lugar'}. Al cambiarlo, la puerta de afuera se corre al mismo lado cuando el juego carga.` }));
}
function setIndoorSide(v: string) {
  const want: Side = v === 'auto' ? autoSide(S.id) : (v as Side);
  const probe = probeOf(S.id, S.W);
  const got = moveMat(S.id, probe, want);
  if (got === null) { status('La puerta no se puede mover ahí: no hay lugar libre o taparía el camino.', 'warn'); renderDoorSide(); return; }
  edit(() => { S.W.tiles = probe.tiles.map((r) => [...r]); S.W.doorSide = v === 'auto' ? undefined : v; });
  status(got === want ? `Puerta ${SIDE_NAME[got].toLowerCase()}.` : `Quedó ${SIDE_NAME[got].toLowerCase()} porque ${SIDE_NAME[want].toLowerCase()} no tiene lugar libre.`, got === want ? '' : 'warn');
}
/** Desde una puerta de la fachada: corre la puerta de afuera y deja elegido el lado en el edificio al que lleva. */
function setBuildingSide(door: any, v: string) {
  const id = door.to;
  const want: Side = v === 'auto' ? autoSide(id) : (v as Side);
  const Wi = working(id);
  const inner = probeOf(id, Wi);
  const got = moveMat(id, inner, want);
  if (got === null) { status('Ese edificio no admite cambiar la puerta de lugar.', 'warn'); renderInspector(); return; }
  const outer = probeOf(S.id, S.W);
  const before = outer.tiles[door.y];
  moveFacadeDoor(outer, door.x, door.y, got);
  const nx = [...outer.tiles[door.y]].findIndex((c, x) => c === 'D' && before[x] !== 'D');
  edit(() => { S.W.tiles = outer.tiles.map((r) => [...r]); if (nx >= 0) door.x = nx; });
  Wi.tiles = inner.tiles.map((r) => [...r]);
  Wi.doorSide = v === 'auto' ? undefined : v;
  const p = diff(id, Wi);
  if (JSON.stringify(p) === JSON.stringify(base[id] ?? null)) delete drafts[id]; else drafts[id] = p;
  persist(); syncPending(); renderMapList();
  status(`Puerta ${SIDE_NAME[got].toLowerCase()} en ${nameOf(id)}${nx < 0 ? ' (la fachada no tiene lugar para correrla: solo cambió adentro)' : ''}.`, nx < 0 ? 'warn' : '');
}

const libName = h('input', { class: 'ed-input', type: 'text', placeholder: 'Nombre del sello (casa chica, peaje, torre…)', maxlength: '60' });
const libBox = h('div', { class: 'me-library' });
const right = h('aside', { class: 'me-right' },
  h('section', {}, h('h2', { text: 'Probar en el juego' }), probeBox),
  h('section', {}, h('h2', { text: 'Capa' }), layerBar, layerHint),
  h('section', {}, h('h2', { text: 'Piezas' }), h('a', { class: 'ed-btn ed-mini is-primary', href: 'editor.html#nueva-pieza', target: '_blank', rel: 'noopener', title: 'Abre el editor de sprites para crear y dibujar una pieza nueva; después de guardarla aparece acá', text: '＋ Nueva pieza' }), current, recentEl, tileSearch, palette),
  h('section', {}, h('h2', { text: 'Zona y portapapeles' }), areaBox),
  h('section', {}, h('h2', { text: 'Biblioteca de sellos' }), libBox),
  h('section', {}, h('h2', { text: 'Seleccionado' }), inspector),
  h('section', {}, h('h2', { text: 'Conexiones' }), linksEl),
  doorSideSection,
  h('section', {}, h('h2', { text: 'Clima de la zona' }), weatherSel,
    h('p', { class: 'ed-hint', text: 'Aleatorio: despejado, lluvia, tormenta o niebla según el momento. En interiores no se nota.' })),
  h('section', {}, h('h2', { text: 'Fondo base del mapa' }), groundSel,
    h('p', { class: 'ed-hint', text: 'El suelo que se ve detrás de árboles, arbustos, rocas y las piezas dibujadas con transparencia. Automático: pasto, o el suelo que tengan alrededor.' })),
  h('section', {}, h('h2', { text: 'Tamaño del mapa' }), sizeInfo,
    h('div', { class: 'me-row' }, ...GROW.map(([k, label, inp]) => h('label', { class: 'me-field', style: { flex: '1' } }, label, inp))),
    btn('Agrandar con la pieza elegida', () => growMap(), { title: 'Agrega filas y columnas nuevas rellenas con la pieza que tengas elegida; después pintás la forma que quieras' }),
    h('p', { class: 'ed-hint', text: 'Máximo 200×200. Las filas nuevas se rellenan con la pieza elegida (por ejemplo árboles o pared para cerrar lo que no uses). Si agrandás por la izquierda o arriba, todo lo que hay en el mapa se corre. Ojo: algunos mapas se conectan con otros por coordenadas fijas, y agrandar por esos lados puede desalinear una entrada; en ese caso preferí agrandar por la derecha o abajo.' })),
  h('section', {}, h('h2', { text: 'Agregar' }),
    h('div', { class: 'me-row' }, addLook, btn('+ Persona', () => addNpc())),
    h('div', { class: 'me-row' }, addItemSel, btn('+ Objeto', () => addItem())),
    h('div', { class: 'me-row' }, btn('+ Paso / escalera', () => addWarp(), { title: 'Un punto que lleva a otra casilla de otro mapa o piso' })),
    h('label', { class: 'me-field' }, 'Las puertas nuevas (pieza «Puerta» de la paleta) llevan a', doorToSel),
    h('p', { class: 'ed-hint', text: 'Pintá la pieza Puerta o Cartel y después cambiá su destino o texto con Mover. Pisar encima con otra pieza la borra.' })),
  h('section', {}, h('h2', { text: 'Gente y objetos' }), entityList),
  h('section', {}, h('h2', { text: 'Revisión' }), checks));
root.append(head, h('div', { class: 'ed-body me-body' }, side, center, right));

function status(text, kind = '') {
  statusEl.textContent = text;
  statusEl.className = `me-status ${kind ? `is-${kind}` : ''}`;
}

// ---------------------------------------------------------------- lists
function renderMapList() {
  const group = (title, ids) => {
    const shown = ids.filter((id) => (!S.filter || id.toLowerCase().includes(S.filter) || nameOf(id).toLowerCase().includes(S.filter)) && (!S.onlyEdited || patchOf(id)));
    if (!shown.length) return [];
    return [h('li', { class: 'me-group', text: title }), ...shown.map((id) => h('li', {
      class: `me-map ${id === S.id ? 'is-active' : ''}`, onclick: () => openMap(id), title: id,
    }, h('span', { text: nameOf(id) }), h('small', { text: id }), patchOf(id) ? h('i', { class: `me-dot ${id in drafts ? 'is-draft' : ''}`, title: id in drafts ? 'Cambios sin guardar' : 'Editado' }) : null, BAD.has(id) ? h('i', { class: 'me-dot is-bad', title: `${BAD.get(id)} problema${BAD.get(id) === 1 ? '' : 's'}: abrí el mapa para verlos` }) : null))];
  };
  mapList.replaceChildren(...group('Exteriores (en orden de la historia)', storyOrder().outdoor), ...group('Interiores (por ciudad, en orden de la historia)', storyOrder().indoor));
}

/** Maps in the order the player meets them: the route from Carmelo to Montevideo, then whatever is left; interiors follow their city. */
let ORDER = null;
const PARENT: Record<string, string> = {}; // interior -> the map whose door leads into it
function storyOrder() {
  if (ORDER) return ORDER;
  const outdoor = [...new Set([...CHAIN, ...Object.keys(OUTDOOR)])].filter((id) => id in OUTDOOR);
  const seen = new Set<string>();
  const indoor: string[] = [];
  const visit = (id: string) => {
    for (const d of (MAPS[id] as any)?.doors ?? []) {
      const to = typeof d === 'string' ? d : d?.to;
      if (to && to in INTERIOR && !seen.has(to)) { seen.add(to); PARENT[to] = id; indoor.push(to); visit(to); }
    }
    for (const w of Object.values((MAPS[id] as any)?.doorWarps ?? {})) {
      const to = (w as any)?.to;
      if (to && to in INTERIOR && !seen.has(to)) { seen.add(to); indoor.push(to); visit(to); }
    }
  };
  outdoor.forEach(visit);
  for (const id of Object.keys(INTERIOR)) if (!seen.has(id)) indoor.push(id);
  return (ORDER = { outdoor, indoor });
}

/** Pieces made in the sprite editor: deployed ones plus drafts waiting in this browser. */
const MINE: string[] = [];
function loadMine() {
  MINE.length = 0;
  let own: any = { tiles: [], removed: { tiles: [] } };
  let sp: any = {};
  try { own = { ...own, ...JSON.parse(localStorage.getItem('pokeuy:custom-drafts') || '{}') }; } catch { /* none */ }
  try { sp = JSON.parse(localStorage.getItem('pokeuy:sprite-drafts') || '{}'); } catch { /* none */ }
  const gone = own.removed?.tiles ?? [];
  const all = [...(CUSTOM.tiles ?? []).filter((t) => !(own.tiles ?? []).some((n) => n.ch === t.ch)), ...(own.tiles ?? [])].filter((t) => !gone.includes(t.ch));
  for (const t of all) { registerCustomTile(t.ch, t.name, !!t.solid); MINE.push(t.ch); }
  const table = { ...SPRITE_OVERRIDES };
  // Drafts only matter for pieces that are not in the game yet; for everything else the saved art wins (old drafts must not hide it).
  const fresh = new Set((own.tiles ?? []).filter((n) => !(CUSTOM.tiles ?? []).some((d) => d.ch === n.ch)).map((n) => n.ch));
  for (const [k, v] of Object.entries(sp)) { if (v && fresh.has(k.replace(/^tile:/, '').slice(0, -1))) table[k] = v; }
  setOverrides(table);
}
loadMine();
// Coming back from the sprite editor tab: pick up new or redrawn pieces without reloading.
window.addEventListener('focus', () => { loadMine(); renderPalette(); try { draw(); } catch { /* not ready */ } });

function renderPalette() {
  const theme = MAPS[S.id]?.theme ?? null;
  for (const [k, b] of Object.entries(layerBtns)) b.classList.toggle('is-active', k === S.layer);
  layerHint.textContent = LAYERS.find(([k]) => k === S.layer)[2];
  if (S.layer !== 'tiles') {
    const pieces = S.layer === 'coll' ? COLL_PIECES.map(([c]) => c) : S.layer === 'elev' ? ELEV_PIECES.map(([c]) => c) : [' ', ...Object.keys(TILE_INFO).filter((ch) => !LOCKED.has(ch) && (!S.tileFilter || TILE_INFO[ch].name.toLowerCase().includes(S.tileFilter)))];
    palette.replaceChildren(...pieces.map((ch) => h('button', { type: 'button', class: `me-tile ${ch === S.tile ? 'is-active' : ''}`, title: pieceName(ch), onclick: () => pickTile(ch) }, pieceCanvas(ch, theme))));
    current.replaceChildren(pieceCanvas(S.tile, theme), h('span', { text: `${LAYERS.find(([k]) => k === S.layer)[1]}: ${pieceName(S.tile)}` }));
    recentEl.replaceChildren();
    return;
  }
  const okCh = (ch) => !LOCKED.has(ch) && (!S.tileFilter || TILE_INFO[ch].name.toLowerCase().includes(S.tileFilter));
  const order = [...MINE.filter(okCh), ...Object.keys(TILE_INFO).filter((ch) => !MINE.includes(ch) && okCh(ch))];
  palette.replaceChildren(...order.map((ch) => {
    const c = h('canvas', { width: T, height: T });
    c.getContext('2d').drawImage(tileCanvas(ch, 0, theme), 0, 0);
    return h('button', { type: 'button', class: `me-tile ${ch === S.tile ? 'is-active' : ''} ${MINE.includes(ch) ? 'is-mine' : ''}`, title: `${MINE.includes(ch) ? '★ Tuya · ' : ''}${TILE_INFO[ch].name} "${ch}"${TILE_INFO[ch].solid ? ' · no se pisa' : ''}`, onclick: () => pickTile(ch) }, c);
  }));
  const c = h('canvas', { width: T, height: T });
  c.getContext('2d').drawImage(tileCanvas(S.tile, 0, theme), 0, 0);
  current.replaceChildren(c, h('span', { text: `${TILE_INFO[S.tile]?.name ?? S.tile} "${S.tile}"${TILE_INFO[S.tile]?.solid ? ' · no se pisa' : ''}` }));
  recentEl.replaceChildren(...S.recent.filter((ch) => TILE_INFO[ch]).map((ch, i) => {
    const rc = h('canvas', { width: T, height: T });
    rc.getContext('2d').drawImage(tileCanvas(ch, 0, theme), 0, 0);
    return h('button', { type: 'button', class: `me-tile ${ch === S.tile ? 'is-active' : ''}`, title: `${TILE_INFO[ch].name} "${ch}"${i < 9 ? ` · tecla ${i + 1}` : ''}`, onclick: () => pickTile(ch) }, rc);
  }));
}

function pickTile(ch) {
  if (LOCKED.has(ch)) return status('Las puertas y los carteles no se pintan: van atados a su destino y su texto.', 'warn');
  S.tile = ch;
  if (S.layer !== 'tiles') { if (S.tool === 'pick' || S.tool === 'move') setTool('paint'); renderPalette(); return; }
  S.recent = [ch, ...S.recent.filter((c) => c !== ch)].slice(0, 10);
  saveJSON(RECENT_KEY, S.recent);
  if (S.tool === 'pick' || S.tool === 'move') setTool('paint');
  renderPalette();
}

function renderEntities() {
  const W = S.W;
  const li = (type, ref, label, sub) => h('li', {
    class: `${S.sel?.ref === ref ? 'is-active' : ''} ${ref.removed ? 'is-removed' : ''}`, onclick: () => { select(type, ref); },
  }, h('span', { text: label }), h('small', { text: sub }));
  entityList.replaceChildren(
    ...W.npcs.map((n) => li('npc', n, n.name ?? (n.look ? `${KIND_NAME[n.kind]} (${n.look})` : KIND_NAME[n.kind]), `${KIND_NAME[n.kind]} · ${n.x},${n.y}${n.removed ? ' · borrado' : ''}`)),
    ...W.items.map((it) => li('item', it, ITEMS[it.item]?.name ?? it.item, `Objeto · ${it.x},${it.y}${it.removed ? ' · borrado' : ''}`)),
    ...W.warps.map((w) => li('warp', w, `Paso → ${nameOf(w.to)}`, `Paso · ${w.x},${w.y}`)),
    ...W.doors.map((d) => li('door', d, `Puerta → ${nameOf(d.to)}`, `Puerta · ${d.x},${d.y}`)),
    ...W.signs.map((sg) => li('sign', sg, `Cartel: ${(sg.text || '').split('\n')[0].slice(0, 26)}`, `Cartel · ${sg.x},${sg.y}`)));
}

function renderInspector() {
  const sel = S.sel;
  if (!sel) { inspector.replaceChildren(h('p', { class: 'ed-hint', text: 'Elegí una persona, objeto, puerta, cartel o paso con la herramienta Mover, o desde la lista de abajo.' })); return; }
  const r = sel.ref;
  const rows = [];
  if (sel.type === 'game') { inspector.replaceChildren(...gameInspector(r)); return; }
  if (sel.type === 'door' || sel.type === 'sign' || sel.type === 'warp') {
    rows.push(h('p', {}, h('b', { text: { door: 'Puerta', sign: 'Cartel', warp: 'Paso (escalera)' }[sel.type] }), ` · casilla ${r.x},${r.y}`));
    if (sel.type === 'sign') {
      const ta = h('textarea', { class: 'ed-input me-text', rows: 5, text: r.text });
      ta.addEventListener('change', () => edit(() => { r.text = ta.value; }));
      rows.push(h('label', { class: 'me-field' }, 'Texto del cartel', ta));
    } else {
      const to = mapSelect(r.to, (v) => edit(() => { r.to = v; if (sel.type === 'warp') { r.tx = Math.min(r.tx, MAPS[v].tiles[0].length - 1); r.ty = Math.min(r.ty, MAPS[v].tiles.length - 1); } }));
      rows.push(h('label', { class: 'me-field' }, sel.type === 'door' ? 'Lleva a' : 'Lleva a (otro piso o mapa)', to));
      if (sel.type === 'door' && isOutdoor(S.id) && INTERIOR[r.to] && !KEEP.test(r.to) && canMoveDoor(r.to, working(r.to))) {
        rows.push(h('label', { class: 'me-field' }, 'Lado de la puerta (afuera y adentro)', sideSelect(patchOf(r.to)?.doorSide ?? 'auto', (v) => setBuildingSide(r, v))));
        rows.push(h('p', { class: 'ed-hint', text: 'Corre la puerta dentro de su fachada y el felpudo de la sala al mismo lado. Deshacer solo deshace la fachada: el cambio adentro se vuelve a elegir en ese mapa.' }));
      }
      if (sel.type === 'door' && (r.req || r.deny)) rows.push(h('p', { class: 'ed-hint', text: `Esta puerta está cerrada por la historia${r.req ? ` (hasta: ${r.req})` : ''}: esa condición se conserva.` }));
      if (sel.type === 'warp') {
        const num = (k, max) => h('input', { class: 'ed-input', type: 'number', min: '0', max: String(max), value: String(r[k]), style: { width: '100%' }, onchange: (ev) => edit(() => { r[k] = Math.max(0, Math.min(max, Math.floor(+ev.target.value || 0))); }) });
        const tm = MAPS[r.to];
        rows.push(h('div', { class: 'me-row' }, h('label', { class: 'me-field', style: { flex: '1' } }, 'Llega en X', num('tx', (tm?.tiles[0].length ?? 1) - 1)), h('label', { class: 'me-field', style: { flex: '1' } }, 'Y', num('ty', (tm?.tiles.length ?? 1) - 1))));
        rows.push(h('p', { class: 'ed-hint', text: 'Pisar esta casilla lleva al jugador a esa casilla del otro mapa. Para una escalera de ida y vuelta, poné un paso en cada piso que apunte al otro.' }));
      }
      rows.push(btn('Abrir ese mapa', () => openMap(r.to, true), { class: 'ed-btn ed-mini' }));
    }
    rows.push(h('div', { class: 'me-row' }, btn('Borrar', () => removeSel(), { class: 'ed-btn me-danger' })));
    inspector.replaceChildren(...rows);
    return;
  }
  if (sel.type === 'npc') {
    rows.push(h('p', {}, h('b', { text: r.name ?? KIND_NAME[r.kind] }), ` · ${KIND_NAME[r.kind]} · casilla ${r.x},${r.y}`));
    if (r.kind === 'added' || r.kind === 'npc') {
      const look = h('select', { class: 'ed-input', onchange: () => { if (look.value === 'swimmer' && S.W.tiles[r.y]?.[r.x] !== '~') { look.value = r.look; status('El nadador solo puede estar sobre agua: movelo al agua primero.', 'warn'); return; } edit(() => { r.look = look.value; }); } },
        Object.keys(LOOKS).map((k) => h('option', { value: k, text: k, selected: k === r.look })));
      rows.push(h('label', { class: 'me-field' }, 'Aspecto', look));
      const wander = h('input', { type: 'checkbox', checked: r.wander, onchange: () => edit(() => { r.wander = wander.checked; }) });
      rows.push(h('label', { class: 'me-check' }, wander, ' Camina por la zona'));
    }
    const dir = h('select', { class: 'ed-input', onchange: () => edit(() => { r.dir = dir.value; }) }, DIRS.map(([d, n]) => h('option', { value: d, text: n, selected: d === (r.dir ?? 'down') })));
    rows.push(h('label', { class: 'me-field' }, 'Mira hacia', dir));
    if (r.text) {
      const ta = h('textarea', { class: 'ed-input me-text', rows: 4, text: r.text.join('\n') });
      ta.addEventListener('change', () => edit(() => { r.text = ta.value.split('\n').map((s) => s.trim()).filter(Boolean); if (!r.text.length) r.text = ['…']; }));
      rows.push(h('label', { class: 'me-field' }, 'Qué dice (una línea por cuadro de diálogo)', ta));
    } else if (r.kind !== 'critter') {
      rows.push(h('p', { class: 'ed-hint', text: 'Lo que dice viene de la historia del juego: acá solo se puede mover.' }));
    }
  } else {
    rows.push(h('p', {}, h('b', { text: ITEMS[r.item]?.name ?? r.item }), ` · casilla ${r.x},${r.y}`));
  }
  rows.push(h('div', { class: 'me-row' },
    r.removed ? btn('Volver a poner', () => edit(() => { r.removed = false; })) : btn('Borrar', () => removeSel(), { class: 'ed-btn me-danger' })));
  inspector.replaceChildren(...rows);
}

/** The inspector of something the game places by itself (a fingerpost, a mission truck, a favour person...). */
function gameInspector(t: GameThing) {
  const KIND = { tile: 'Pieza', top: 'Pieza de encima', npc: 'Persona', item: 'Objeto' };
  const rows: any[] = [h('p', {}, h('b', { text: thingName(t) }), ` · ${KIND[t.kind]} que pone el juego solo`)];
  const moved = t.x !== t.x0 || t.y !== t.y0;
  rows.push(h('p', { class: 'ed-hint', text: t.removed ? `Sacada: el juego la ponía en ${t.x0},${t.y0}.` : `Casilla ${t.x},${t.y}${moved ? ` (el juego la ponía en ${t.x0},${t.y0})` : ''}.` }));
  if (t.locked) {
    rows.push(h('p', { class: 'ed-hint', text: `No se corre ni se saca: ${t.locked}.` }));
    return rows;
  }
  if (t.kind === 'npc' && !t.removed) {
    const dir = h('select', { class: 'ed-input', onchange: () => edit(() => { t.dir = dir.value; }) }, DIRS.map(([d, n]) => h('option', { value: d, text: n, selected: d === (t.dir ?? t.npc.dir ?? 'down') })));
    rows.push(h('label', { class: 'me-field' }, 'Mira hacia', dir));
  }
  const notes: string[] = [];
  if (t.keep) notes.push(`Se puede correr pero no sacar: ${t.keep}.`);
  if (t.kind === 'tile' && postMask(t.ch)) notes.push('Es un poste indicador: lleva con él el texto de su cruce. Para un poste nuevo en otro cruce, pintalo con el pincel y el juego le escribe los rumbos.');
  if (t.kind === 'npc' && (t.npc.script || t.npc.cond || t.npc.arrive)) notes.push('Es parte de una escena o aparece solo en un momento de la historia: después de correrla, probala en el juego (tecla T).');
  if (t.kind === 'tile' && (MAPS[S.id].flagTiles ?? []).some((f) => (f.x === t.x && f.y === t.y) || (f.x === t.x0 && f.y === t.y0))) notes.push('Se va sola en un momento de la historia: al correrla, se va desde su nuevo lugar.');
  notes.push('El juego la vuelve a poner sola si cambia lo que hay debajo; lo corrido o sacado acá se guarda aparte y se aplica después.');
  for (const n of notes) rows.push(h('p', { class: 'ed-hint', text: n }));
  rows.push(h('div', { class: 'me-row' },
    t.removed ? btn('Volver a poner', () => edit(() => { t.removed = false; t.x = t.x0; t.y = t.y0; })) : t.keep ? null : btn('Sacar', () => removeSel(), { class: 'ed-btn me-danger' }),
    !t.removed && moved ? btn('A su lugar', () => edit(() => { t.x = t.x0; t.y = t.y0; })) : null));
  return rows;
}

// ---------------------------------------------------------------- drawing
function draw() {
  const W = S.W;
  if (!W) return;
  const m = MAPS[S.id];
  const hgt = W.tiles.length, wid = W.tiles[0].length;
  const Z = S.zoom, Zt0 = T;
  canvas.width = wid * T * Z;
  canvas.height = hgt * T * Z;
  g.imageSmoothingEnabled = false;
  g.setTransform(Z, 0, 0, Z, 0, 0);
  S.X = shownExtras();
  const rows = shownRows();
  for (let y = 0; y < hgt; y++) for (let x = 0; x < wid; x++) g.drawImage(m.indoor ? tileCanvas(rows[y][x], 0, m.theme, groundFor(rows, x, y, S.W.ground, m.theme)) : cellCanvas(rows, x, y, 0, themeOf(MAPS[S.id], rows[y][x]), groundFor(rows, x, y, S.W.ground, m.theme), S.W.ground), x * T, y * T);
  if (!m.indoor) { drawElevation(g, { elev: W.elev }, rows, 0, 0, wid - 1, hgt - 1, 0, 0); drawBuildingTrim(g, rows, 0, 0, wid - 1, hgt - 1, 0, 0, m.theme); }
  for (const it of W.items) {
    if (it.removed) continue;
    g.globalAlpha = it.hidden ? 0.5 : 1; // hidden in the scenery: the game does not draw it
    drawItem(g, it.item, it.x * T, it.y * T - 1);
    g.globalAlpha = 1;
  }
  for (const w of W.warps) {
    g.fillStyle = 'rgba(255,224,90,.28)'; g.fillRect(w.x * Zt0, w.y * Zt0, Zt0, Zt0);
    g.strokeStyle = '#ffe05a'; g.lineWidth = 1; g.strokeRect(w.x * Zt0 + 0.5, w.y * Zt0 + 0.5, Zt0 - 1, Zt0 - 1);
    g.fillStyle = '#ffe05a'; g.font = '8px sans-serif'; g.fillText('⇅', w.x * Zt0 + 4, w.y * Zt0 + 12);
  }
  const GP = gamePeople();
  if (gameOn()) for (const it of S.X.items) { g.globalAlpha = 0.85; drawItem(g, it.item, it.x * T, it.y * T - 1); g.globalAlpha = 1; }
  for (const n of [...W.npcs, ...GP.npcs]) {
    if (n.removed) continue;
    if (!GP.npcs.includes(n) && GP.hidden.has(`${n.x},${n.y}`)) continue; // the game moves this person away or takes them out
    let spr = null;
    try { if (n.look && !String(n.look).startsWith('animal:')) spr = charSprite(n.look, n.dir ?? 'down', 0); } catch { spr = null; }
    if (spr) g.drawImage(spr, n.x * T, n.y * T - 2 - (spr.height - 17)); // tall looks (gym leaders) grow upwards
    else { g.fillStyle = n.kind === 'critter' ? 'rgba(200,140,60,.85)' : 'rgba(255,255,255,.7)'; g.fillRect(n.x * T + 4, n.y * T + 4, 8, 8); }
  }
  // the "encima" layer over people (faded while painting another layer, so the ground stays visible)
  g.globalAlpha = S.layer === 'top' || S.layer === 'tiles' ? 1 : 0.45;
  W.top.forEach((r, y) => r.forEach((ch, x) => { if (ch !== ' ' && TILE_INFO[ch]) g.drawImage(topCanvas(ch, 0, m.theme), x * T, y * T); }));
  if (gameOn()) for (const c of S.X.top) if (W.top[c.y]?.[c.x] === ' ' && TILE_INFO[c.ch]) g.drawImage(topCanvas(c.ch, 0, m.theme), c.x * T, c.y * T);
  g.globalAlpha = 1;
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (gameOn()) { // what the game puts by itself: dashed orange, so it reads as "not editable here"
    const Zg = T * Z;
    g.strokeStyle = 'rgba(255,150,40,.95)'; g.lineWidth = 2; g.setLineDash([4, 3]);
    const cells = new Map<string, { x: number; y: number }>();
    for (const c of [...S.X.tiles.filter((t) => gameTile(t.x, t.y)), ...S.X.top, ...GP.npcs, ...S.X.items, ...S.X.warps]) cells.set(`${c.x},${c.y}`, c);
    for (const c of cells.values()) g.strokeRect(c.x * Zg + 1.5, c.y * Zg + 1.5, Zg - 3, Zg - 3);
    // what the editor took out: dashed red where the game used to put it (Mover + clic to bring it back)
    g.strokeStyle = 'rgba(255,70,70,.95)';
    for (const t of (W.game ?? []) as GameThing[]) {
      if (!t.removed) continue;
      g.strokeRect(t.x0 * Zg + 1.5, t.y0 * Zg + 1.5, Zg - 3, Zg - 3);
      g.beginPath(); g.moveTo(t.x0 * Zg + 4, t.y0 * Zg + 4); g.lineTo(t.x0 * Zg + Zg - 4, t.y0 * Zg + Zg - 4); g.stroke();
    }
    g.setLineDash([]);
  }
  // exits and doors, labelled at screen size so they stay readable at any zoom
  const tag = (text, px, py, color, align = 'center') => {
    g.font = '600 12px system-ui, sans-serif';
    const w = g.measureText(text).width + 8;
    const x0 = Math.max(2, Math.min(canvas.width - w - 2, align === 'center' ? px - w / 2 : align === 'right' ? px - w : px));
    const y0 = Math.max(2, Math.min(canvas.height - 18, py));
    g.fillStyle = 'rgba(10,12,30,.78)'; g.fillRect(x0, y0, w, 16);
    g.fillStyle = color; g.fillText(text, x0 + 4, y0 + 12);
  };
  const S1 = T * Z;
  for (const [side, ex] of Object.entries(m.exits ?? {})) {
    const label = `${{ n: '↑', s: '↓', w: '←', e: '→' }[side]} ${nameOf(ex.to)}`;
    if (side === 'n') tag(label, canvas.width / 2, 2, '#ffe05a');
    else if (side === 's') tag(label, canvas.width / 2, canvas.height - 18, '#ffe05a');
    else if (side === 'w') tag(label, 2, canvas.height / 2 - 8, '#ffe05a', 'left');
    else tag(label, canvas.width - 2, canvas.height / 2 - 8, '#ffe05a', 'right');
  }
  for (const d of W.doors) tag(d.to ? nameOf(d.to) : '¿?', d.x * S1 + S1 / 2, d.y * S1 - 18, '#fff');
  for (const w of W.warps) tag(`⇅ ${nameOf(w.to)}`, w.x * S1 + S1 / 2, w.y * S1 - 18, '#ffe05a');
  if (S.grid && Z >= 2) {
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1;
    g.beginPath();
    for (let x = 0; x <= wid; x++) { g.moveTo(x * T * Z + 0.5, 0); g.lineTo(x * T * Z + 0.5, hgt * T * Z); }
    for (let y = 0; y <= hgt; y++) { g.moveTo(0, y * T * Z + 0.5); g.lineTo(wid * T * Z, y * T * Z + 0.5); }
    g.stroke();
  }
  const Zt = T * Z;
  if (S.showSolid || S.layer === 'coll') {
    g.fillStyle = 'rgba(255,40,60,.32)';
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (solidCell(W, x, y)) g.fillRect(x * Zt, y * Zt, Zt, Zt); }));
  }
  if (S.layer === 'coll') { // what the collision layer itself says, on top of the result
    W.coll.forEach((r, y) => r.forEach((c, x) => {
      if (c === ' ') return;
      g.strokeStyle = c === 'x' ? '#ff4a5a' : '#4ae07a'; g.lineWidth = 2;
      g.strokeRect(x * Zt + 2, y * Zt + 2, Zt - 4, Zt - 4);
      if (c === 'o') { g.fillStyle = 'rgba(60,220,110,.28)'; g.fillRect(x * Zt, y * Zt, Zt, Zt); }
    }));
  }
  if (S.layer === 'elev') { // each height tinted, with its number
    g.font = `bold ${Math.max(8, Zt / 2)}px sans-serif`;
    W.elev.forEach((r, y) => r.forEach((c, x) => {
      if (c === ' ') return;
      g.fillStyle = ELEV_PIECES.find(([k]) => k === c)?.[2] ?? 'rgba(255,255,255,.3)'; g.fillRect(x * Zt, y * Zt, Zt, Zt);
      g.fillStyle = '#fff'; g.fillText(c, x * Zt + Zt * 0.3, y * Zt + Zt * 0.7);
    }));
  }
  if (S.layer === 'top') {
    g.strokeStyle = 'rgba(127,232,255,.8)'; g.lineWidth = 1; g.setLineDash([3, 3]);
    W.top.forEach((r, y) => r.forEach((c, x) => { if (c !== ' ') g.strokeRect(x * Zt + 1.5, y * Zt + 1.5, Zt - 3, Zt - 3); }));
    g.setLineDash([]);
  }
  if (S.showChanges) {
    g.fillStyle = 'rgba(80,220,255,.35)';
    g.strokeStyle = 'rgba(80,220,255,.9)'; g.lineWidth = 1;
    for (const c of changedCells(MAP_ORIGINALS[S.id].tiles, W.tiles, W.shift)) { g.fillRect(c.x * Zt, c.y * Zt, Zt, Zt); g.strokeRect(c.x * Zt + 0.5, c.y * Zt + 0.5, Zt - 1, Zt - 1); }
  }
  // previews: the shape being dragged, or the clipboard under the pointer
  const ghost = (cells, ch) => {
    g.globalAlpha = 0.75;
    for (const c of cells) if (W.tiles[c.y]?.[c.x] !== undefined) g.drawImage(pieceCanvas(ch, m.theme), c.x * Zt, c.y * Zt, Zt, Zt);
    g.globalAlpha = 1;
  };
  if (S.shape && S.tool === 'line') ghost(lineCells(S.shape.from, S.shape.to), S.tile);
  if (S.shape && S.tool === 'rect') ghost(rectCells(S.shape.from, S.shape.to, !S.shape.border), S.tile);
  if (S.pasting && S.clip && S.hover) {
    g.globalAlpha = 0.75;
    S.clip.forEach((r, dy) => r.forEach((ch, dx) => { if (W.tiles[S.hover.y + dy]?.[S.hover.x + dx] !== undefined) g.drawImage(pieceCanvas(ch, m.theme), (S.hover.x + dx) * Zt, (S.hover.y + dy) * Zt, Zt, Zt); }));
    g.globalAlpha = 1;
    g.setLineDash([6, 4]); g.strokeStyle = '#7fe8ff'; g.lineWidth = 2;
    g.strokeRect(S.hover.x * Zt + 1, S.hover.y * Zt + 1, S.clip[0].length * Zt - 2, S.clip.length * Zt - 2);
    g.setLineDash([]);
  }
  const area = S.shape && S.tool === 'select' ? rectBetween(S.shape.from, S.shape.to) : S.area;
  if (area) {
    g.fillStyle = 'rgba(127,232,255,.12)'; g.fillRect(area.x * Zt, area.y * Zt, area.w * Zt, area.h * Zt);
    g.setLineDash([6, 4]); g.strokeStyle = '#7fe8ff'; g.lineWidth = 2;
    g.strokeRect(area.x * Zt + 1, area.y * Zt + 1, area.w * Zt - 2, area.h * Zt - 2);
    g.setLineDash([]);
  }
  // problems in red, selection in yellow, hover in white
  g.lineWidth = 2;
  g.strokeStyle = 'rgba(255,70,70,.95)';
  for (const p of S.problems) if (p.x != null) g.strokeRect(p.x * T * Z + 1, p.y * T * Z + 1, T * Z - 2, T * Z - 2);
  if (S.sel && !S.sel.ref.removed) { g.strokeStyle = '#ffe05a'; g.strokeRect(S.sel.ref.x * T * Z + 1, S.sel.ref.y * T * Z + 1, T * Z - 2, T * Z - 2); }
  if (S.hover && !S.pasting) {
    const size = S.tool === 'paint' ? S.brush : 1;
    const b = brushCells(S.hover, size)[0];
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1; g.strokeRect(b.x * Zt + 0.5, b.y * Zt + 0.5, size * Zt - 1, size * Zt - 1);
  }
}

// ---------------------------------------------------------------- editing
const snap = () => JSON.stringify({ tiles: S.W.tiles, top: S.W.top, coll: S.W.coll, elev: S.W.elev, npcs: S.W.npcs, items: S.W.items, weather: S.W.weather, ground: S.W.ground, doorSide: S.W.doorSide, shift: S.W.shift, doors: S.W.doors, signs: S.W.signs, warps: S.W.warps, game: thingsPatch(S.W.game ?? []) });
function pushUndo() {
  S.undo.push(snap());
  if (S.undo.length > MAX_UNDO) S.undo.shift();
  S.redo = [];
}
function restoreSnap(json) {
  const o = JSON.parse(json);
  o.game = gameWorking(S.id, o.game);
  S.W = o;
  weatherSel.value = o.weather ?? 'random';
  groundSel.value = o.ground ?? 'auto';
  if (S.sel) S.sel = null;
}
function undo() {
  if (!S.undo.length) return;
  S.redo.push(snap());
  restoreSnap(S.undo.pop());
  changed();
}
function redo() {
  if (!S.redo.length) return;
  S.undo.push(snap());
  restoreSnap(S.redo.pop());
  changed();
}
/** One undoable change. */
function edit(fn) {
  pushUndo();
  fn();
  changed();
}
function changed() {
  v3.rev++;
  reconcile(S.W);
  sizeInfo.textContent = `Ahora: ${S.W.tiles[0].length}×${S.W.tiles.length} casillas.`;
  const p = diff(S.id, S.W);
  const was = base[S.id] ?? null;
  if (JSON.stringify(p) === JSON.stringify(was)) delete drafts[S.id];
  else drafts[S.id] = p;
  persist();
  runChecks();
  draw();
  renderEntities();
  renderInspector();
  renderMapList();
  syncPending();
  syncReplaceFrom();
  renderArea();
  renderLinks();
  renderDoorSide();
  liveReview();
  undoBtn.disabled = !S.undo.length;
  redoBtn.disabled = !S.redo.length;
}

/** Smart brush: tidies round the painted cells so the terrain gets clean edge pieces (see smartSmooth). */
function smartTidy(cells) {
  if (!S.smart || S.layer !== 'tiles' || !cells.length) return;
  const grid = L();
  const keep = (x, y) => !!entityAt(x, y) || LOCKED.has(grid[y]?.[x]) || grid[y - 1]?.[x] === 'D';
  const n = smartSmooth(grid, cells, S.tile, keep).length;
  if (n) status(`Pincel inteligente: ${n} casilla${n === 1 ? '' : 's'} más para que los bordes queden prolijos.`, 'ok');
}
function setTile(x, y, ch) {
  const row = L()[y];
  if (!row || row[x] === undefined || row[x] === ch) return false;
  if (LOCKED.has(row[x])) { status('Esa casilla es una puerta o un cartel: no se puede pintar encima.', 'warn'); return false; }
  row[x] = ch;
  return true;
}
function fill(x0, y0, ch) {
  const grid = L();
  const from = grid[y0]?.[x0];
  if (from === undefined || from === ch || LOCKED.has(from)) return;
  const q = [[x0, y0]];
  const seen = new Set([`${x0},${y0}`]);
  while (q.length) {
    const [x, y] = q.pop();
    grid[y][x] = ch;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (!seen.has(k) && grid[ny]?.[nx] === from) { seen.add(k); q.push([nx, ny]); }
    }
  }
}
function entityAt(x, y) {
  const n = S.W.npcs.find((o) => !o.removed && o.x === x && o.y === y);
  if (n) return { type: 'npc', ref: n };
  const it = S.W.items.find((o) => !o.removed && o.x === x && o.y === y);
  if (it) return { type: 'item', ref: it };
  const w = S.W.warps.find((o) => o.x === x && o.y === y);
  if (w) return { type: 'warp', ref: w };
  const d = S.W.doors.find((o) => o.x === x && o.y === y);
  if (d) return { type: 'door', ref: d };
  const sg = S.W.signs.find((o) => o.x === x && o.y === y);
  if (sg) return { type: 'sign', ref: sg };
  const gt = gameThingAt(x, y);
  return gt ? { type: 'game', ref: gt } : null;
}
const occupied = (x, y, except?) => [...S.W.npcs, ...S.W.items].some((o) => o !== except && !o.removed && o.x === x && o.y === y);
function select(type, ref) {
  S.sel = { type, ref };
  draw();
  renderEntities();
  renderInspector();
}
/** What a deleted door or sign turns into: the chosen tile, or plain ground. */
const LOCKED_FALLBACK = (ch) => (ch === 'D' || ch === 'S' ? '.' : ch);
function removeSel() {
  const r = S.sel?.ref;
  if (!r) return;
  if (S.sel.type === 'game' && (r.locked || r.keep)) return status(r.locked ? `No se puede sacar: ${r.locked}.` : `No se puede sacar: ${r.keep}. Se puede correr.`, 'warn');
  edit(() => {
    if (S.sel.type === 'game') { if (r.locked || r.keep) return; r.removed = true; }
    else if (S.sel.type === 'warp') S.W.warps.splice(S.W.warps.indexOf(r), 1);
    else if (S.sel.type === 'door' || S.sel.type === 'sign') S.W.tiles[r.y][r.x] = LOCKED_FALLBACK(S.tile);
    else if (r.kind === 'added') S.W.npcs.splice(S.W.npcs.indexOf(r), 1);
    else if (r.added) S.W.items.splice(S.W.items.indexOf(r), 1);
    else r.removed = true;
    S.sel = null;
  });
}
function freeSpot() {
  const W = S.W;
  const cy = Math.floor(W.tiles.length / 2), cx = Math.floor(W.tiles[0].length / 2);
  for (let r = 0; r < 40; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const x = cx + dx, y = cy + dy;
    if (!SOLID(W.tiles[y]?.[x]) && !occupied(x, y)) return [x, y];
  }
  return [cx, cy];
}
/** Closest free water tile to the centre of the map (swimmers can only stand on water), or null. */
function waterSpot(): [number, number] | null {
  const W = S.W;
  const cy = Math.floor(W.tiles.length / 2), cx = Math.floor(W.tiles[0].length / 2);
  for (let r = 0; r < Math.max(W.tiles.length, W.tiles[0].length); r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const x = cx + dx, y = cy + dy;
    if (W.tiles[y]?.[x] === '~' && !occupied(x, y)) return [x, y];
  }
  return null;
}
function addNpc() {
  let [x, y] = freeSpot();
  if (addLook.value === 'swimmer') {
    const w = waterSpot();
    if (!w) { status('Este mapa no tiene agua: el nadador solo puede estar sobre agua.', 'warn'); return; }
    [x, y] = w;
  }
  edit(() => {
    const n = { key: null, kind: 'added', x, y, look: addLook.value, dir: 'down', text: ['Hola.'], wander: false };
    S.W.npcs.push(n);
    S.sel = { type: 'npc', ref: n };
  });
  setTool('move');
  status('Persona agregada en el centro: arrastrala con Mover y escribí qué dice.', 'ok');
}
function addWarp() {
  const [x, y] = freeSpot();
  const to = S.id === 'casa_jugador' ? 'lab' : 'casa_jugador';
  edit(() => {
    const w = { x, y, to, tx: 1, ty: 1 };
    S.W.warps.push(w);
    S.sel = { type: 'warp', ref: w };
  });
  setTool('move');
  status('Paso agregado en el centro: arrastralo a su lugar y elegí a qué mapa lleva y dónde llega.', 'ok');
}
function addItem() {
  const [x, y] = freeSpot();
  const used = new Set(S.W.items.map((it) => it.id));
  let n = 1;
  while (used.has(`ed_${S.id}_${n}`)) n++;
  edit(() => {
    const it = { id: `ed_${S.id}_${n}`, x, y, item: addItemSel.value, added: true };
    S.W.items.push(it);
    S.sel = { type: 'item', ref: it };
  });
  setTool('move');
  status('Objeto agregado en el centro: arrastralo con Mover a donde quieras.', 'ok');
}
/** Adds rows/columns on any side, filled with the chosen tile. Everything in the map keeps its place on the ground. */
function growMap() {
  const n = Object.fromEntries(GROW.map(([k, , inp]) => [k, Math.max(0, Math.min(120, Math.floor(+inp.value || 0)))]));
  if (!n.left && !n.top && !n.right && !n.bottom) return status('Poné cuántas filas o columnas querés agregar.', 'warn');
  const wid = S.W.tiles[0].length + n.left + n.right, hgt = S.W.tiles.length + n.top + n.bottom;
  if (wid > 200 || hgt > 200) return status('El mapa no puede pasar de 200×200 casillas.', 'warn');
  const ch = LOCKED.has(S.tileBy.tiles) ? '.' : S.tileBy.tiles;
  edit(() => {
    const W = S.W;
    const old = W.tiles;
    const blank = () => Array(wid).fill(ch);
    const rows = [];
    for (let y = 0; y < n.top; y++) rows.push(blank());
    for (const r of old) rows.push([...Array(n.left).fill(ch), ...r, ...Array(n.right).fill(ch)]);
    for (let y = 0; y < n.bottom; y++) rows.push(blank());
    W.tiles = rows;
    for (const k of ['top', 'coll', 'elev']) W[k] = layerGrid(W[k].map((r) => r.join('')), wid, hgt, { x: n.left, y: n.top });
    for (const o of [...W.npcs, ...W.items]) { o.x += n.left; o.y += n.top; }
    W.shift = { x: (W.shift?.x ?? 0) + n.left, y: (W.shift?.y ?? 0) + n.top };
    S.sel = null;
  });
  for (const [, , inp] of GROW) inp.value = '0';
  status(`Mapa agrandado a ${S.W.tiles[0].length}×${S.W.tiles.length}. Ahora pintá la forma que quieras.`, 'ok');
}
function resetMap() {
  if (!patchOf(S.id)) return status('Este mapa no tiene cambios.');
  edit(() => { S.W = working(S.id, {}); S.sel = null; });
  status('Mapa vuelto al original. Si lo guardás, el juego también vuelve al original.', 'ok');
}

// ---------------------------------------------------------------- biblioteca de sellos
function saveLibrary() { saveJSON(STAMPS_KEY, S.stamps); }
function stampThumb(st: Stamp) {
  const c = h('canvas', { width: st.tiles[0].length * T, height: st.tiles.length * T, class: 'me-clip' });
  const cg = c.getContext('2d');
  st.tiles.forEach((r, y) => r.forEach((ch, x) => cg.drawImage(tileCanvas(ch, 0, null), x * T, y * T)));
  return c;
}
function addStamp() {
  if (!S.clip?.length) return status('Copiá primero una zona (Selección, Ctrl+C): eso es lo que se guarda.', 'warn');
  const name = libName.value.trim();
  if (!name) return status('Ponele un nombre al sello.', 'warn');
  const st = { ...clipStamp(), name };
  S.stamps = [...S.stamps.filter((o) => o.name !== name), st];
  libName.value = '';
  saveLibrary();
  renderLibrary();
  status(`Sello «${name}» guardado en la biblioteca.`, 'ok');
}
function useStamp(st: Stamp) {
  setClip(st);
  startPaste();
}
function exportLibrary() {
  const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(S.stamps)], { type: 'application/json' })), download: 'sellos-poke-uruguay.json' });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function importLibrary(file: File | undefined) {
  if (!file) return;
  file.text().then((t) => {
    let list: Stamp[] = [];
    try { list = parseLibrary(JSON.parse(t)); } catch { /* no es JSON */ }
    if (!list.length) return status('Ese archivo no tiene sellos válidos.', 'warn');
    S.stamps = [...S.stamps.filter((o) => !list.some((n) => n.name === o.name)), ...list];
    saveLibrary();
    renderLibrary();
    status(`${list.length} sello${list.length === 1 ? '' : 's'} importado${list.length === 1 ? '' : 's'}.`, 'ok');
  });
}
const importIn = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: () => { importLibrary(importIn.files?.[0]); importIn.value = ''; } });
function renderLibrary() {
  const items = S.stamps.map((st: Stamp, i: number) => h('li', { class: 'me-stamp' },
    h('button', { class: 'ed-btn ed-mini', type: 'button', title: 'Elegirlo y pegarlo: clic donde va la esquina de arriba a la izquierda', onclick: () => useStamp(st) }, stampThumb(st)),
    h('span', { text: `${st.name} · ${st.tiles[0].length}×${st.tiles.length}${st.doors?.length ? ` · ${st.doors.length}🚪` : ''}` }),
    btn('✕', () => { S.stamps = S.stamps.filter((o: Stamp) => o !== st); saveLibrary(); renderLibrary(); }, { class: 'ed-btn ed-mini me-danger', title: 'Borrar de la biblioteca' })));
  libBox.replaceChildren(
    h('div', { class: 'me-row' }, libName, btn('Guardar copiado', () => addStamp(), { class: 'ed-btn ed-mini is-primary', title: 'Guarda lo último que copiaste con ese nombre' })),
    items.length ? h('ul', { class: 'me-stamps' }, ...items) : h('p', { class: 'ed-hint', text: 'Todavía no hay sellos. Marcá un edificio o una sala con Selección, copiá (Ctrl+C) y guardalo acá con un nombre.' }),
    h('div', { class: 'me-row' }, btn('Exportar', () => exportLibrary(), { class: 'ed-btn ed-mini', title: 'Descarga la biblioteca para compartirla o hacer copia' }), btn('Importar', () => importIn.click(), { class: 'ed-btn ed-mini' }), importIn),
    h('p', { class: 'ed-hint', text: 'Un sello lleva suelo, Encima, colisión, puertas (con su destino) y carteles. Al pegarlo se puede espejar (X), dar vuelta (Y) o girar (R). La biblioteca queda en este navegador: exportala para tenerla en otro.' }));
}

// ---------------------------------------------------------------- zone, clipboard and stamps
const areaName = (r) => `${r.w}×${r.h} desde ${r.x},${r.y}`;
function copyArea(cut = false) {
  if (!S.area) return status('Marcá una zona con la herramienta Selección (M) primero.', 'warn');
  if (S.layer === 'tiles') setClip(captureStamp(S.W, S.area));
  else { S.clip = copyRegion(L(), S.area); S.clipX = null; saveJSON(CLIP_KEY, S.clip); saveJSON(CLIP_X_KEY, null); }
  if (cut) {
    const r = S.area;
    edit(() => paintCells(L(), rectCells({ x: r.x, y: r.y }, { x: r.x + r.w - 1, y: r.y + r.h - 1 }), S.tile, LOCKED));
    status(`Cortado ${areaName(r)}: quedó rellenado con ${pieceName(S.tile)}. Ctrl+V para pegar.`, 'ok');
  } else status(`Copiado ${areaName(S.area)}. Ctrl+V para pegar (sirve también en otro mapa).`, 'ok');
  renderArea();
}
function fillArea() {
  if (!S.area) return;
  const r = S.area;
  edit(() => paintCells(L(), rectCells({ x: r.x, y: r.y }, { x: r.x + r.w - 1, y: r.y + r.h - 1 }), S.tile, LOCKED));
}
function startPaste() {
  if (!S.clip?.length) return status('No hay nada copiado todavía.', 'warn');
  S.pasting = true;
  S.area = null;
  canvas.dataset.tool = 'paste';
  status('Pegando: hacé clic donde va la esquina de arriba a la izquierda. X espeja, Y da vuelta, R gira. Esc cancela.', 'ok');
  renderArea();
  draw();
}
function stopPaste() {
  S.pasting = false;
  canvas.dataset.tool = S.tool;
  renderArea();
  draw();
}
/** El portapapeles como sello (piezas + lo que las acompaña) y al revés. */
const clipStamp = (): Stamp => ({ tiles: S.clip, ...(S.clipX ?? {}) });
function setClip(st: Stamp) {
  const { tiles, name, ...extra } = st;
  S.clip = tiles;
  S.clipX = Object.keys(extra).length ? extra : null;
  saveJSON(CLIP_KEY, S.clip);
  saveJSON(CLIP_X_KEY, S.clipX);
}
function transformClip(kind: Transform, what) {
  if (!S.clip) return;
  setClip(transformStamp(clipStamp(), kind));
  status(`Portapapeles ${what}.`, 'ok');
  renderArea();
  draw();
}
function replaceInMap(from) {
  if (LOCKED.has(from)) return status('Las puertas y los carteles no se reemplazan.', 'warn');
  let n = 0;
  edit(() => { n = replaceAll(L(), from, S.tile, LOCKED, S.area ?? undefined); });
  status(`${n} casilla${n === 1 ? '' : 's'} de ${pieceName(from)} cambiada${n === 1 ? '' : 's'} por ${pieceName(S.tile)}${S.area ? ' dentro de la selección' : ' en todo el mapa'}.`, n ? 'ok' : '');
}
function renderArea() {
  const rows = [];
  if (S.area) {
    rows.push(h('p', { class: 'ed-hint', text: `Zona marcada: ${areaName(S.area)}.` }));
    rows.push(h('div', { class: 'me-row me-wrap' },
      btn('Copiar', () => copyArea(), { class: 'ed-btn ed-mini', title: 'Ctrl+C' }),
      btn('Cortar', () => copyArea(true), { class: 'ed-btn ed-mini', title: 'Ctrl+X: copia y rellena la zona con la pieza elegida' }),
      btn('Rellenar con la pieza', () => fillArea(), { class: 'ed-btn ed-mini', title: 'Supr: rellena la zona con la pieza elegida' }),
      btn('Soltar', () => { S.area = null; renderArea(); draw(); }, { class: 'ed-btn ed-mini', title: 'Esc' })));
  } else rows.push(h('p', { class: 'ed-hint', text: 'Con Selección (M) marcás una zona para copiarla a otro lugar o a otro mapa, rellenarla, o limitar el reemplazo de piezas.' }));
  if (S.clip?.length) {
    const c = h('canvas', { width: S.clip[0].length * T, height: S.clip.length * T, class: 'me-clip' });
    const cg = c.getContext('2d');
    const theme = MAPS[S.id]?.theme ?? null;
    S.clip.forEach((r, y) => r.forEach((ch, x) => cg.drawImage(tileCanvas(ch, 0, theme), x * T, y * T)));
    rows.push(h('div', { class: 'me-clipbox' }, c, h('small', { text: `Copiado: ${S.clip[0].length}×${S.clip.length}` })));
    rows.push(h('div', { class: 'me-row me-wrap' },
      btn(S.pasting ? 'Cancelar pegado' : 'Pegar', () => (S.pasting ? stopPaste() : startPaste()), { class: `ed-btn ed-mini ${S.pasting ? '' : 'is-primary'}`, title: 'Ctrl+V' }),
      btn('Espejar', () => transformClip('flipH', 'espejado'), { class: 'ed-btn ed-mini', title: 'X mientras pegás' }),
      btn('Dar vuelta', () => transformClip('flipV', 'dado vuelta'), { class: 'ed-btn ed-mini', title: 'Y mientras pegás' }),
      btn('Girar', () => transformClip('rotate', 'girado'), { class: 'ed-btn ed-mini', title: 'R mientras pegás' })));
    const x = S.clipX;
    const extras = [x?.doors?.length && `${x.doors.length} puerta${x.doors.length === 1 ? '' : 's'}`, x?.signs?.length && `${x.signs.length} cartel${x.signs.length === 1 ? '' : 'es'}`, x?.top && 'capa Encima', x?.coll && 'colisión'].filter(Boolean);
    rows.push(h('p', { class: 'ed-hint', text: `Con la capa Suelo se copia también lo que lo acompaña${extras.length ? `: ${extras.join(', ')}` : ' (puertas, carteles, Encima y colisión, si hay)'}.` }));
  }
  rows.push(h('div', { class: 'me-row' },
    btn('Reemplazar', () => replaceInMap(replaceFrom.value), { class: 'ed-btn ed-mini', title: 'Cambia todas las piezas del tipo elegido por la pieza actual' }),
    replaceFrom));
  rows.push(h('p', { class: 'ed-hint', text: `Cambia cada «${replaceFrom.selectedOptions[0]?.textContent ?? ''}» por la pieza elegida${S.area ? ', solo dentro de la zona marcada' : ' en todo el mapa'}. Atajo: Shift + clic con Rellenar.` }));
  areaBox.replaceChildren(...rows);
}
const replaceFrom = h('select', { class: 'ed-input', title: 'Pieza a reemplazar', onchange: () => renderArea() });
function syncReplaceFrom() {
  const used = [...new Set(S.W.tiles.flat())].filter((ch: string) => !LOCKED.has(ch) && TILE_INFO[ch]) as string[];
  const keep = used.includes(replaceFrom.value) ? replaceFrom.value : used[0];
  replaceFrom.replaceChildren(...used.map((ch) => h('option', { value: ch, text: `${TILE_INFO[ch].name} "${ch}"`, selected: ch === keep })));
}

/** Exits, doors and the way back: one click opens the other map. */
function renderLinks() {
  const m = MAPS[S.id];
  const go = (to, label) => (MAPS[to] ? btn(label, () => openMap(to, true), { class: 'ed-btn ed-mini me-link', title: to }) : h('span', { class: 'ed-hint', text: `${label} (no existe)` }));
  const items = [];
  if (S.back.length) items.push(btn(`← Volver a ${nameOf(S.back[S.back.length - 1])}`, () => goBack(), { class: 'ed-btn ed-mini is-primary', title: 'Alt + ←' }));
  for (const [side, ex] of Object.entries(m.exits ?? {}) as [string, any][]) items.push(go(ex.to, `${{ n: '↑', s: '↓', w: '←', e: '→' }[side]} ${nameOf(ex.to)}`));
  for (const to of [...new Set(S.W.doors.map((d) => d.to))] as string[]) items.push(go(to, `🚪 ${nameOf(to)}`));
  for (const to of [...new Set(S.W.warps.map((w) => w.to))] as string[]) items.push(go(to, `⇅ ${nameOf(to)}`));
  if (PARENT[S.id]) items.push(go(PARENT[S.id], `⌂ Salir a ${nameOf(PARENT[S.id])}`));
  const from = Object.entries(MAPS).filter(([id, mm]: [string, any]) => id !== S.id && ((mm.doors ?? []).some((d) => (typeof d === 'string' ? d : d?.to) === S.id) || (mm.warps ?? []).some((w) => w.to === S.id)) || Object.values(mm.exits ?? {}).some((ex: any) => ex.to === S.id && id !== S.id)).map(([id]) => id);
  linksEl.replaceChildren(...(items.length ? items : [h('p', { class: 'ed-hint', text: 'Este mapa no tiene salidas registradas.' })]),
    ...(from.length ? [h('p', { class: 'ed-hint', text: 'Se entra desde:' }), ...from.map((id) => go(id, `↳ ${nameOf(id)}`))] : []),
    h('p', { class: 'ed-hint', text: 'Doble clic sobre una puerta del mapa también la abre.' }));
}
function goBack() {
  const id = S.back.pop();
  if (id) openMap(id, false);
}
function doorTarget(x, y) {
  return S.W.doors.find((d) => d.x === x && d.y === y)?.to ?? null;
}

function setZoom(z, anchor?: { clientX: number; clientY: number }) {
  z = Math.max(ZOOMS[0], Math.min(ZOOMS[ZOOMS.length - 1], Math.round(z)));
  if (z === S.zoom) { zoomSel.value = String(z); return; }
  const r = stage.getBoundingClientRect();
  const ax = anchor ? anchor.clientX - r.left : stage.clientWidth / 2, ay = anchor ? anchor.clientY - r.top : stage.clientHeight / 2;
  const cr = canvas.getBoundingClientRect();
  const mx = (r.left + ax - cr.left) / S.zoom, my = (r.top + ay - cr.top) / S.zoom; // map pixel under the anchor
  S.zoom = z;
  zoomSel.value = String(z);
  draw();
  const cr2 = canvas.getBoundingClientRect();
  stage.scrollLeft += cr2.left + mx * z - (r.left + ax);
  stage.scrollTop += cr2.top + my * z - (r.top + ay);
}

const HELP: [string, string][] = [
  ['B / L / R / G / M / I / V', 'Pincel, Línea, Rectángulo, Rellenar, Selección, Cuentagotas, Mover'],
  ['T', 'Probar este mapa en el juego, con tus cambios sin guardar'],
  ['3', 'Vista 3D del mapa con tus cambios (flechas mueven la cámara; 3 o Esc vuelve)'],
  ['K', 'Cambiar de capa: Suelo, Encima, Colisión'],
  ['[ y ]', 'Achicar o agrandar el pincel'],
  ['J', 'Pincel inteligente: completa huecos y esquinas del agua, árboles, pastizal, camino y arena'],
  ['1 … 9', 'Elegir una de las últimas piezas usadas'],
  ['Clic derecho o Alt + clic', 'Tomar la pieza de la casilla (cuentagotas)'],
  ['Shift + clic (Pincel)', 'Línea recta desde la última casilla pintada'],
  ['Shift al soltar (Rectángulo)', 'Solo el borde'],
  ['Shift + clic (Rellenar)', 'Cambiar esa pieza en todo el mapa o en la selección'],
  ['Ctrl+C / Ctrl+X / Ctrl+V', 'Copiar, cortar y pegar la zona marcada (también entre mapas)'],
  ['X / Y / R al pegar', 'Espejar, dar vuelta, girar'],
  ['Supr', 'Rellenar la zona marcada con la pieza, o borrar la persona u objeto elegido'],
  ['Flechas', 'Correr una casilla la persona u objeto elegido'],
  ['Esc', 'Cancelar el pegado o soltar la selección'],
  ['Ctrl + rueda, + / −, 0', 'Zoom, y zoom que entra entero'],
  ['Espacio + arrastrar, o rueda apretada', 'Moverse por el mapa'],
  ['H / P / C', 'Grilla, lo que no se pisa, cambios respecto al original'],
  ['E', 'Mostrar u ocultar lo que el juego pone solo (en naranja: postes, escenas de pedidos, gente de favores…). Con Mover se corren; Supr los saca; en rojo lo sacado'], ,
  ['Doble clic en una puerta', 'Abrir el mapa al que lleva'],
  ['Alt + ←', 'Volver al mapa anterior'],
  ['Ctrl+P', 'Buscar mapa'],
  ['Ctrl+Z / Ctrl+Y', 'Deshacer / Rehacer (cada mapa guarda el suyo)'],
  ['Ctrl+S', 'Guardar en el juego'],
];
function toggleHelp(force?: boolean) {
  const show = force ?? helpEl.hidden;
  helpEl.hidden = !show;
  if (show) helpEl.replaceChildren(h('h2', { text: 'Atajos de teclado' }), h('dl', {}, ...HELP.flatMap(([k, v]) => [h('dt', {}, h('kbd', { text: k })), h('dd', { text: v })])),
    btn('Cerrar', () => toggleHelp(false), { class: 'ed-btn ed-mini' }));
}

// ---------------------------------------------------------------- mouse and keys
function cellAt(ev) {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((ev.clientX - r.left) / (T * S.zoom));
  const y = Math.floor((ev.clientY - r.top) / (T * S.zoom));
  return S.W?.tiles[y]?.[x] === undefined ? null : { x, y };
}
/** Same as cellAt, but clamped to the map (for shapes dragged past the edge). */
function cellClamped(ev) {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((ev.clientX - r.left) / (T * S.zoom));
  const y = Math.floor((ev.clientY - r.top) / (T * S.zoom));
  return { x: Math.max(0, Math.min(S.W.tiles[0].length - 1, x)), y: Math.max(0, Math.min(S.W.tiles.length - 1, y)) };
}
canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
stage.addEventListener('pointerdown', (ev) => {
  if (ev.button === 1 || (ev.button === 0 && S.spaceDown)) {
    ev.preventDefault();
    stage.setPointerCapture(ev.pointerId);
    S.pan = { x: ev.clientX, y: ev.clientY, sl: stage.scrollLeft, st: stage.scrollTop };
    stage.classList.add('is-panning');
  }
}, { capture: true });
stage.addEventListener('pointermove', (ev) => {
  if (!S.pan) return;
  stage.scrollLeft = S.pan.sl - (ev.clientX - S.pan.x);
  stage.scrollTop = S.pan.st - (ev.clientY - S.pan.y);
});
const endPan = () => { if (S.pan) { S.pan = null; stage.classList.remove('is-panning'); } };
stage.addEventListener('pointerup', endPan);
stage.addEventListener('pointercancel', endPan);
stage.addEventListener('wheel', (ev) => {
  if (!(ev.ctrlKey || ev.metaKey)) return;
  ev.preventDefault();
  setZoom(S.zoom + (ev.deltaY < 0 ? 1 : -1), ev);
}, { passive: false });

canvas.addEventListener('pointerdown', (ev) => {
  if (S.pan || ev.button === 1) return;
  const c = cellAt(ev);
  if (!c) return;
  canvas.setPointerCapture(ev.pointerId);
  if (S.pasting) {
    if (ev.button === 2) { stopPaste(); return; }
    let n = 0;
    edit(() => {
      n = pasteStamp(L(), S.clip, c.x, c.y, LOCKED);
      if (S.layer === 'tiles' && S.clipX) { reconcile(S.W); n += applyStampExtras(S.W, clipStamp(), c.x, c.y); } // puertas, carteles, encima y colisión del sello
    });
    status(`Pegado (${n} casilla${n === 1 ? '' : 's'}). Seguí haciendo clic para pegar otra vez, o Esc para terminar.`, 'ok');
    return;
  }
  if (ev.button === 2 || ev.altKey || S.tool === 'pick') { pickTile(L()[c.y][c.x]); return; }
  if (S.tool === 'move') {
    const e = entityAt(c.x, c.y);
    if (!e) { S.sel = null; draw(); renderEntities(); renderInspector(); return; }
    select(e.type, e.ref);
    if (e.type === 'npc' || e.type === 'item' || e.type === 'warp' || (e.type === 'game' && !e.ref.removed && !e.ref.locked)) S.drag = { ref: e.ref, before: snap(), moved: false };
    return;
  }
  if (S.tool === 'fill') {
    if (ev.shiftKey) { replaceInMap(L()[c.y][c.x]); return; }
    edit(() => fill(c.x, c.y, S.tile));
    return;
  }
  if (S.tool === 'line' || S.tool === 'rect' || S.tool === 'select') {
    S.shape = { from: c, to: c, border: false };
    if (S.tool === 'select') S.area = null;
    draw();
    return;
  }
  // pincel
  pushUndo();
  S.painting = true;
  const cells = ev.shiftKey && S.lastPaint ? lineCells(S.lastPaint, c).flatMap((p) => brushCells(p, S.brush)) : brushCells(c, S.brush);
  paintCells(L(), cells, S.tile, LOCKED);
  S.stroke = [...cells];
  if (cells.some((p) => LOCKED.has(L()[p.y]?.[p.x]))) status('Las puertas y los carteles no se pintan: quedaron como estaban.', 'warn');
  S.lastPaint = c;
  draw();
});
canvas.addEventListener('pointermove', (ev) => {
  if (S.pan) return;
  const c = cellAt(ev);
  S.hover = c;
  if (c) {
    const ch = S.W.tiles[c.y][c.x];
    const e = entityAt(c.x, c.y);
    const door = ch === 'D' ? doorTarget(c.x, c.y) : null;
    const shape = S.shape ? ` · ${rectBetween(S.shape.from, S.shape.to).w}×${rectBetween(S.shape.from, S.shape.to).h}` : '';
    hoverEl.textContent = `Casilla ${c.x},${c.y} · ${TILE_INFO[ch]?.name ?? ch} "${ch}"${solidCell(S.W, c.x, c.y) ? ' (no se pisa)' : ''}${S.W.top[c.y][c.x] !== ' ' ? ` · encima: ${TILE_INFO[S.W.top[c.y][c.x]]?.name ?? S.W.top[c.y][c.x]}` : ''}${S.W.coll[c.y][c.x] !== ' ' ? ` · colisión: ${S.W.coll[c.y][c.x] === 'x' ? 'bloqueado' : 'pasable'}` : ''}${elevAt(S.W, c.x, c.y) ? ` · altura ${elevAt(S.W, c.x, c.y)}${cliffAt(S.W, S.W.tiles, c.x, c.y) ? ' (acantilado)' : ''}` : ''}${door ? ` · lleva a ${nameOf(door)} (doble clic)` : ''}${e ? ` · ${e.type === 'npc' ? (e.ref.name ?? KIND_NAME[e.ref.kind]) : ITEMS[e.ref.item]?.name}` : ''}${shape}`;
  }
  const pr = c && S.problems.find((q) => q.x === c.x && q.y === c.y);
  if (pr) hoverEl.textContent += ` · ⚠ ${pr.msg}`;
  const gm = c && gameAt(c.x, c.y);
  if (gm) hoverEl.textContent += ` · lo pone el juego: ${gm} (con Mover se corre o se saca)`;
  if (S.shape) { S.shape.to = cellClamped(ev); S.shape.border = ev.shiftKey; }
  if (S.painting && c && S.tool === 'paint') {
    const from = S.lastPaint ?? c;
    const more = lineCells(from, c).flatMap((p) => brushCells(p, S.brush));
    paintCells(L(), more, S.tile, LOCKED); // no gaps on fast strokes
    S.stroke.push(...more);
    S.lastPaint = c;
  }
  if (S.drag && c && (c.x !== S.drag.ref.x || c.y !== S.drag.ref.y) && S.sel?.type === 'game') {
    const why = gameFits(S.drag.ref, c.x, c.y);
    if (why) status(why, 'warn');
    else { S.drag.ref.x = c.x; S.drag.ref.y = c.y; S.drag.moved = true; }
  } else if (S.drag && c && (c.x !== S.drag.ref.x || c.y !== S.drag.ref.y)) {
    if (S.drag.ref.look === 'swimmer' && S.W.tiles[c.y][c.x] !== '~') status('El nadador solo puede estar sobre agua.', 'warn');
    else if ((S.drag.ref.look === 'swimmer' || !solidCell(S.W, c.x, c.y)) && !occupied(c.x, c.y, S.drag.ref)) { S.drag.ref.x = c.x; S.drag.ref.y = c.y; S.drag.moved = true; }
  }
  draw();
});
const endStroke = (ev?) => {
  if (S.painting) { S.painting = false; smartTidy(S.stroke); S.stroke = []; changed(); }
  if (S.shape) {
    const { from, to } = S.shape;
    const border = !!ev?.shiftKey;
    S.shape = null;
    if (S.tool === 'line') edit(() => { const cells = lineCells(from, to); paintCells(L(), cells, S.tile, LOCKED); smartTidy(cells); });
    else if (S.tool === 'rect') edit(() => { const cells = rectCells(from, to, !border); paintCells(L(), cells, S.tile, LOCKED); smartTidy(cells); });
    else if (S.tool === 'select') {
      S.area = rectBetween(from, to);
      status(`Zona ${areaName(S.area)}: Ctrl+C copia, Ctrl+X corta, Supr la rellena con la pieza elegida.`, 'ok');
      renderArea();
      draw();
    }
  }
  if (S.drag) {
    if (S.drag.moved) { S.undo.push(S.drag.before); S.redo = []; changed(); }
    S.drag = null;
  }
};
canvas.addEventListener('pointerup', endStroke);
canvas.addEventListener('pointercancel', () => endStroke());
canvas.addEventListener('pointerleave', () => { S.hover = null; draw(); });
canvas.addEventListener('dblclick', (ev) => {
  const c = cellAt(ev);
  if (!c || S.W.tiles[c.y][c.x] !== 'D') return;
  const to = doorTarget(c.x, c.y);
  if (to && MAPS[to]) openMap(to, true);
});

function setTool(id) {
  if (S.pasting) stopPaste();
  S.tool = id;
  S.shape = null;
  for (const [k, b] of Object.entries(toolBtns)) b.classList.toggle('is-active', k === id);
  canvas.dataset.tool = id;
  const tip = TOOLS.find((t) => t[0] === id)?.[3];
  if (tip) status(tip);
}
function nudge(dx, dy) {
  const r = S.sel?.ref;
  if (!r || r.removed) return;
  const x = r.x + dx, y = r.y + dy;
  if (S.sel.type === 'game') {
    if (r.locked) return status(`No se puede correr: ${r.locked}.`, 'warn');
    const why = gameFits(r, x, y);
    if (why) return status(why, 'warn');
    return edit(() => { r.x = x; r.y = y; });
  }
  const t = S.W.tiles[y]?.[x];
  if (t === undefined) return;
  if (r.look === 'swimmer' ? t !== '~' : SOLID(t)) return status('Ahí no se puede parar.', 'warn');
  if (occupied(x, y, r)) return status('Esa casilla ya está ocupada.', 'warn');
  edit(() => { r.x = x; r.y = y; });
}
addEventListener('keyup', (ev) => { if (ev.key === ' ') { S.spaceDown = false; stage.classList.remove('can-pan'); } });
addEventListener('keydown', (ev) => {
  const typing = ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement || ev.target instanceof HTMLSelectElement;
  const k = ev.key.toLowerCase();
  const mod = ev.ctrlKey || ev.metaKey;
  if (mod && k === 's') { ev.preventDefault(); if (!saveBtn.disabled) saveToGitHub(); return; }
  if (mod && k === 'p') { ev.preventDefault(); search.focus(); search.select(); return; }
  if (typing || !S.W) return;
  if (k === '3' && !mod) { ev.preventDefault(); setView3D(!v3.on); return; }
  if (v3.on) {
    const d: Record<string, [number, number]> = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1] };
    if (d[k] && !mod) ev.preventDefault();
    if (d[k] && !mod) moveCam(...d[k]);
    if (k === 'escape') setView3D(false);
    return; // en la vista 3D no se edita
  }
  if (mod && k === 'z') { ev.preventDefault(); ev.shiftKey ? redo() : undo(); return; }
  if (mod && k === 'y') { ev.preventDefault(); redo(); return; }
  if (mod && k === 'c') { ev.preventDefault(); copyArea(); return; }
  if (mod && k === 'x') { ev.preventDefault(); copyArea(true); return; }
  if (mod && k === 'v') { ev.preventDefault(); startPaste(); return; }
  if (ev.altKey && ev.key === 'ArrowLeft') { ev.preventDefault(); goBack(); return; }
  if (mod || ev.altKey) return;
  if (ev.key === ' ') { ev.preventDefault(); S.spaceDown = true; stage.classList.add('can-pan'); return; }
  if (S.pasting) {
    if (k === 'escape') return stopPaste();
    if (k === 'x') return transformClip('flipH', 'espejado');
    if (k === 'y') return transformClip('flipV', 'dado vuelta');
    if (k === 'r') return transformClip('rotate', 'girado');
  }
  const arrows = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
  if (arrows && S.sel) { ev.preventDefault(); nudge(arrows[0], arrows[1]); return; }
  const tool = { b: 'paint', l: 'line', r: 'rect', g: 'fill', m: 'select', i: 'pick', v: 'move' }[k];
  if (tool) setTool(tool);
  else if (k === 'k') { const ids = LAYERS.map(([id]) => id); setLayer(ids[(ids.indexOf(S.layer) + 1) % ids.length]); }
  else if (k === 't' && !ev.ctrlKey && !ev.metaKey) probar();
  else if (k === 'h') { S.grid = !S.grid; gridChk.checked = S.grid; draw(); }
  else if (k === 'p') { S.showSolid = !S.showSolid; solidChk.checked = S.showSolid; draw(); }
  else if (k === 'j') { S.smart = !S.smart; smartChk.checked = S.smart; status(S.smart ? 'Pincel inteligente prendido.' : 'Pincel inteligente apagado.'); }
  else if (k === 'c') { S.showChanges = !S.showChanges; changesChk.checked = S.showChanges; draw(); }
  else if (k === 'e') { S.showGame = !S.showGame; gameChk.checked = S.showGame; status(S.showGame ? 'Se ve lo que el juego pone solo (en naranja).' : 'Solo se ve lo que está en el editor.'); draw(); }
  else if (k === '[' || k === ']') { const sizes = [1, 2, 3, 5]; const i = Math.max(0, Math.min(sizes.length - 1, sizes.indexOf(S.brush) + (k === ']' ? 1 : -1))); S.brush = sizes[i]; brushSel.value = String(S.brush); draw(); }
  else if (/^[1-9]$/.test(k) && S.layer === 'tiles' && S.recent[+k - 1]) pickTile(S.recent[+k - 1]);
  else if (k === '+' || k === '=') setZoom(S.zoom + 1);
  else if (k === '-') setZoom(S.zoom - 1);
  else if (k === '0') fitBtn.click();
  else if (k === '?') toggleHelp();
  else if (k === 'escape') { if (!helpEl.hidden) toggleHelp(false); else if (S.area) { S.area = null; renderArea(); draw(); } else if (S.sel) { S.sel = null; draw(); renderEntities(); renderInspector(); } }
  else if (k === 'delete' || k === 'backspace') { if (S.sel) removeSel(); else if (S.area) fillArea(); }
});

// ---------------------------------------------------------------- checks (same rules as tests/check-maps.mjs)
/** What is wrong with map `id` as W has it (blocked exits, people or items out of reach, ...). */
function problemsOf(id, W) {
  const m = MAPS[id];
  const rows = W.tiles.map((r) => r.join(''));
  const at = (x, y) => rows[y]?.[x];
  const hgt = rows.length, wid = rows[0].length;
  const out = [];
  const npcs = W.npcs.filter((n) => !n.removed), items = W.items.filter((i) => !i.removed);
  for (const n of npcs) if (n.look !== 'swimmer' && solidCell(W, n.x, n.y) && n.look !== 'ball' && n.look !== null) out.push({ x: n.x, y: n.y, msg: `${n.name ?? KIND_NAME[n.kind]} está parado sobre algo que no se pisa.` });
  for (const n of npcs) if (n.look === 'swimmer' && at(n.x, n.y) !== '~') out.push({ x: n.x, y: n.y, msg: `${n.name ?? KIND_NAME[n.kind]} es un nadador y está en tierra: tiene que estar sobre agua.` });
  for (const it of items) if (solidCell(W, it.x, it.y) && !it.hidden) out.push({ x: it.x, y: it.y, msg: `${ITEMS[it.item]?.name ?? it.item} está sobre algo que no se pisa.` });
  for (const d of W.doors) if (!MAPS[d.to]) out.push({ x: d.x, y: d.y, msg: `La puerta lleva a un mapa que no existe (${d.to}).` });
  // Un paso (warp) puede estar sobre una casilla sólida a propósito (puerta del faro, cajas del Centro Toxicológico, caseta del barco): no es error.
  for (const w of W.warps) {
    if (!MAPS[w.to]) { out.push({ x: w.x, y: w.y, msg: `El paso lleva a un mapa que no existe (${w.to}).` }); continue; }
    const WT = w.to === id ? W : working(w.to);
    const land = WT.tiles[w.ty]?.[w.tx];
    if (land === undefined) out.push({ x: w.x, y: w.y, msg: `El paso hacia ${nameOf(w.to)} llega fuera del mapa (${w.tx},${w.ty}).` });
    else if (solidCell(WT, w.tx, w.ty)) {
      // El juego agrega cosas después de los parches del editor (el muelle de Fray Bentos, por ejemplo): si el mapa final sí se pisa ahí
      // y esa casilla no cambió desde lo guardado, no es error.
      const fin = MAPS[w.to].tiles[w.ty]?.[w.tx];
      const saved = w.to in drafts ? working(w.to, base[w.to])?.tiles[w.ty]?.[w.tx] : land;
      if (!(fin !== undefined && !SOLID(fin) && saved === land)) out.push({ x: w.x, y: w.y, msg: `El paso hacia ${nameOf(w.to)} llega a una casilla que no se pisa (${w.tx},${w.ty}).` });
    }
  }
  const pass = (x, y) => { const t = at(x, y); const c = W.coll?.[y]?.[x]; if (t !== undefined && c === 'x') return false; if (t !== undefined && c === 'o') return true; if (cliffAt(W, W.tiles, x, y)) return false; return t !== undefined && (!SOLID(t) || t === '%' || t === '~' || t === '\\'); };
  let starts = [];
  if (isOutdoor(id)) {
    for (const side of Object.keys(m.exits ?? {})) {
      const cells = side === 'e' ? rows.map((_, y) => [wid - 1, y]) : side === 'w' ? rows.map((_, y) => [0, y]) : side === 'n' ? [...rows[0]].map((_, x) => [x, 0]) : [...rows[hgt - 1]].map((_, x) => [x, hgt - 1]);
      const open = cells.filter(([x, y]) => pass(x, y));
      if (!open.length) out.push({ msg: `La salida hacia ${nameOf(m.exits[side].to)} quedó tapada.` });
      starts.push(...open.map(([x, y]) => [x, y, side]));
    }
  } else {
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'm') starts.push([x, y, 'mat']); }));
  }
  if (starts.length) {
    const seen = new Set([`${starts[0][0]},${starts[0][1]}`]);
    const q = [[starts[0][0], starts[0][1]]];
    while (q.length) {
      const [x, y] = q.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
        if (pass(nx, ny) && !seen.has(k)) { seen.add(k); q.push([nx, ny]); }
      }
    }
    // Los pasos (cajas que teletransportan, escaleras) llevan a otra parte del mismo mapa: lo que queda del otro lado también se alcanza.
    for (let again = true; again;) {
      again = false;
      for (const w of W.warps) {
        if (w.to !== id || seen.has(`${w.tx},${w.ty}`) || !pass(w.tx, w.ty)) continue;
        if (![[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen.has(`${w.x + dx},${w.y + dy}`))) continue;
        again = true;
        seen.add(`${w.tx},${w.ty}`);
        const q2 = [[w.tx, w.ty]];
        while (q2.length) {
          const [x, y] = q2.pop();
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
            if (pass(nx, ny) && !seen.has(k)) { seen.add(k); q2.push([nx, ny]); }
          }
        }
      }
    }
    const near = (x, y) => seen.has(`${x},${y}`) || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen.has(`${x + dx},${y + dy}`));
    for (const [x, y, side] of starts) if (!seen.has(`${x},${y}`)) out.push({ x, y, msg: `La salida ${side === 'mat' ? 'de la puerta' : `hacia ${nameOf(m.exits[side].to)}`} quedó separada del resto del mapa.` });
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'D' && isOutdoor(id) && !seen.has(`${x},${y + 1}`)) out.push({ x, y, msg: 'No se puede llegar al frente de una puerta.' }); }));
    for (const n of npcs) if (n.look !== null && n.kind !== 'critter' && !near(n.x, n.y)) out.push({ x: n.x, y: n.y, msg: `No se puede llegar a ${n.name ?? KIND_NAME[n.kind].toLowerCase()}.` });
    for (const it of items) if (!near(it.x, it.y)) out.push({ x: it.x, y: it.y, msg: `No se puede llegar a ${ITEMS[it.item]?.name ?? it.item}.` });
  }
  return out;
}
function runChecks() {
  const out = problemsOf(S.id, S.W);
  S.problems = out;
  checks.replaceChildren(out.length
    ? h('ul', { class: 'me-problems' }, out.map((p) => h('li', { text: p.msg, class: p.x != null ? 'is-link' : '', title: p.x != null ? 'Ir a esa casilla' : '', onclick: () => p.x != null && scrollToCell(p.x, p.y) })))
    : h('p', { class: 'me-ok', text: 'Todo en orden: se llega a todas las salidas, puertas, personas y objetos.' }));
}
function scrollToCell(x, y) {
  const Zt = T * S.zoom;
  stage.scrollTo({ left: x * Zt - stage.clientWidth / 2 + Zt / 2 + 12, top: y * Zt - stage.clientHeight / 2 + Zt / 2 + 12, behavior: 'smooth' });
  S.hover = { x, y };
  draw();
}
/** Problems in every map with changes (saved or not). */
function edited() { return [...new Set([...Object.keys(base), ...Object.keys(drafts)])].filter((id) => MAPS[id] && patchOf(id)); }
function reviewAll() {
  const bad = edited().map((id) => [id, id === S.id ? S.problems : problemsOf(id, working(id))] as [string, any[]]).filter(([, p]) => p.length);
  reviewOut.replaceChildren(bad.length
    ? h('ul', { class: 'me-problems' }, bad.map(([id, p]) => h('li', { class: 'is-link', onclick: () => openMap(id, true), title: p.map((x) => x.msg).join('\n') }, `${nameOf(id)}: ${p.length} problema${p.length === 1 ? '' : 's'}`)))
    : h('p', { class: 'me-ok', text: `Los ${edited().length} mapas editados están en orden.` }));
}

/** Revisión en vivo: tras cada cambio, mapas editados (y los que llevan a ellos) con problemas; marca en la lista y en la cabecera. */
const BAD = new Map<string, number>();
let liveTimer: any = 0;
function liveNow() {
  clearTimeout(liveTimer);
  const ids = new Set(edited());
  for (const [mid, mm] of Object.entries(MAPS) as [string, any][]) {
    if (ids.has(mid)) continue;
    const goes = [...(mm.doors ?? []).map((d) => (typeof d === 'string' ? d : d?.to)), ...(mm.warps ?? []).map((w) => w.to)];
    if (goes.some((to) => ids.has(to))) ids.add(mid);
  }
  BAD.clear();
  for (const id of ids) {
    if (!MAPS[id]) continue;
    const n = (id === S.id ? S.problems : problemsOf(id, working(id))).length;
    if (n) BAD.set(id, n);
  }
  const total = [...BAD.values()].reduce((a, b) => a + b, 0);
  badge.textContent = BAD.size ? `⚠ ${total} problema${total === 1 ? '' : 's'} en ${BAD.size} mapa${BAD.size === 1 ? '' : 's'}` : '✔ Revisión en orden';
  badge.classList.toggle('is-bad', !!BAD.size);
  renderMapList();
}
function liveReview() { clearTimeout(liveTimer); liveTimer = setTimeout(liveNow, 250); }

// ---------------------------------------------------------------- open a map
function openMap(id, remember = false) {
  if (S.pasting) stopPaste();
  if (S.id && S.id !== id) {
    S.history.set(S.id, { undo: S.undo, redo: S.redo });
    if (remember) S.back = [...S.back.filter((x) => x !== S.id), S.id].slice(-20);
  }
  S.id = id;
  S.W = working(id);
  S.Xraw = gamePlaced(id);
  S.X = shownExtras();
  S.sel = null;
  S.area = null;
  S.shape = null;
  S.lastPaint = null;
  const hist = S.history.get(id) ?? { undo: [], redo: [] };
  S.undo = hist.undo;
  S.redo = hist.redo;
  undoBtn.disabled = !S.undo.length;
  redoBtn.disabled = !S.redo.length;
  try { store.setItem('pokeuy:map-last', id); } catch { /* storage blocked */ }
  weatherSel.value = S.W.weather ?? 'random';
  groundSel.value = S.W.ground ?? 'auto';
  renderMapList();
  renderPalette();
  runChecks();
  renderEntities();
  renderInspector();
  renderDoorSide();
  syncReplaceFrom();
  renderArea();
  renderLinks();
  draw();
  liveReview();
  stage.scrollTo(0, 0);
  sizeInfo.textContent = `Ahora: ${S.W.tiles[0].length}×${S.W.tiles.length} casillas.`;
  const nG = S.Xraw.tiles.length + S.Xraw.top.length + S.Xraw.npcs.length + S.Xraw.moved.length + S.Xraw.items.length + S.Xraw.warps.length;
  status(`${nameOf(id)}: ${S.W.tiles[0].length}×${S.W.tiles.length} casillas.${nG ? ` En naranja, ${nG} cosa${nG === 1 ? '' : 's'} que el juego pone solo (tecla E; con Mover se corren o se sacan).` : ''}`);
}

function syncPending() {
  const n = Object.keys(drafts).length;
  pending.textContent = n ? `${n} mapa${n === 1 ? '' : 's'} con cambios sin guardar` : 'Sin cambios pendientes';
  pending.classList.toggle('has-changes', !!n);
  saveBtn.disabled = !n;
}

// ---------------------------------------------------------------- files & GitHub
function live() {
  const out = { ...base };
  for (const [k, v] of Object.entries(drafts)) {
    if (v) out[k] = v;
    else delete out[k];
  }
  return out;
}
function download() {
  const blob = new Blob([mapEditsSource(live())], { type: 'text/javascript' });
  const a = h('a', { href: URL.createObjectURL(blob), download: 'map-overrides.js' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const b64encode = (text) => btoa(unescape(encodeURIComponent(text)));
const b64decode = (b64) => decodeURIComponent(escape(atob(b64.replace(/\s/g, ''))));

async function saveToGitHub() {
  if (!Object.keys(drafts).length) return status('No hay cambios para guardar.');
  const bad = Object.keys(drafts).filter((id) => MAPS[id] && drafts[id] && (id === S.id ? S.problems : problemsOf(id, working(id))).length);
  if (bad.length && !confirm(`Hay problemas en la revisión (algo quedó tapado o fuera de alcance) en: ${bad.map(nameOf).join(', ')}. ¿Guardar igual?`)) return;
  const url = `https://api.github.com/repos/${REPO}/contents/${FILE}`;
  const headers = { Authorization: `Bearer ${devToken()}`, Accept: 'application/vnd.github+json' };
  status('Guardando en GitHub…');
  try {
    // The browser may keep an old copy of the file (and its sha): always ask GitHub again, and if someone
    // saved in between (409), read the new copy and retry a few times before giving up.
    let merged;
    for (let attempt = 1; ; attempt++) {
      const cur = await fetch(`${url}?ref=main&t=${Date.now()}`, { headers, cache: 'no-store' });
      if (!cur.ok) throw await ghError(cur);
      const meta = await cur.json();
      // Merge on top of what is on GitHub now, so edits made from another computer are kept.
      merged = parseMapEditsSource(b64decode(meta.content));
      for (const [k, v] of Object.entries(drafts)) {
        if (v) merged[k] = v;
        else delete merged[k];
      }
      const names = Object.keys(drafts).map(nameOf).join(', ');
      const body = { message: `Editor de mapas: ${names}`, content: b64encode(mapEditsSource(merged)), sha: meta.sha, branch: 'main' };
      const put = await fetch(url, { method: 'PUT', headers, body: JSON.stringify(body), cache: 'no-store' });
      if ((put.status === 409 || put.status === 422) && attempt < 5) { await new Promise((r) => setTimeout(r, 1200 * attempt)); continue; }
      if (!put.ok) throw await ghError(put);
      break;
    }
    base = merged;
    drafts = {};
    persist();
    renderMapList();
    syncPending();
    status('Guardado. El juego publicado se actualiza solo en uno o dos minutos.', 'ok');
  } catch (err) {
    status(`No se pudo guardar en GitHub: ${err.message} Se descargó el archivo con tus cambios para que no los pierdas.`, 'error');
    download();
  }
}
async function ghError(res) {
  let detail = '';
  try { detail = (await res.json()).message ?? ''; } catch { /* no body */ }
  const hint = {
    401: 'El token venció o es incorrecto: generá uno nuevo.',
    403: 'El token no tiene permiso de escritura (Contents: Read and write) sobre este repositorio, o GitHub limitó los pedidos.',
    404: 'El token no ve el repositorio, o falta el archivo de mapas en main.',
    409: 'Alguien guardó al mismo tiempo: probá de nuevo.',
    422: 'GitHub rechazó el cambio: probá de nuevo.',
  }[res.status] ?? '';
  return new Error(`GitHub respondió ${res.status}${detail ? ` («${detail}»)` : ''}. ${hint}`);
}

// ---------------------------------------------------------------- start
// Locked until a GitHub token with write access to the repo is verified (checked again on every visit).
function start() {
  lock.remove();
  setTool('paint');
  renderLibrary();
  syncPending();
  let last = null;
  try { last = store.getItem('pokeuy:map-last'); } catch { /* storage blocked */ }
  openMap(MAPS[last] ? last : 'carmelo');
}
const lockInput = h('input', { type: 'password', class: 'ed-input', placeholder: 'Token de GitHub', autocomplete: 'off', spellcheck: 'false' });
const lockMsg = h('p', { class: 'ed-lock-msg', role: 'status' });
const lockForm = h('form', { class: 'ed-lock-card' },
  h('b', { text: 'Poke Uruguay' }),
  h('h1', { text: 'Editor de mapas' }),
  h('p', { text: 'Acceso solo para el desarrollador. Ingresá un token de GitHub con permiso de escritura sobre el repo del juego.' }),
  lockInput,
  h('button', { class: 'ed-btn is-primary', type: 'submit', text: 'Entrar' }),
  lockMsg);
const lock = h('div', { class: 'ed-lock' }, lockForm);
document.body.append(lock);
const denied = { denied: 'Ese token no tiene permiso de escritura sobre el repo.', offline: 'No se pudo conectar con GitHub. Probá de nuevo.' };
lockForm.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  lockMsg.textContent = 'Verificando…';
  const r = await unlockDev(lockInput.value);
  if (r === 'ok') start();
  else lockMsg.textContent = denied[r];
});
if (isDev()) {
  lockMsg.textContent = 'Verificando acceso…';
  checkToken(devToken()).then((r) => {
    if (r === 'ok') return start();
    if (r === 'denied') lockDev();
    lockMsg.textContent = denied[r];
  });
}
// QA builds open straight away (no token) so test scripts can drive the editor.
if (typeof __QA__ !== 'undefined' && __QA__) { start(); window.__me = { S, openMap, draw, diff, working }; }
