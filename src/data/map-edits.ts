// Changes made in the map editor are stored per map as a small patch over the generated map:
//   tiles     the whole tile grid (only when some tile changed; it may be bigger than the original; ignored if smaller or if the doors/signs no longer match)
//   shift     { x, y } how many columns/rows were added on the left/top (everything moves by that; patch positions are in the new coordinates)
//   npcs      { key: { x, y, dir, text } | { remove: true } } for people already in the map, by npcKey()
//   addNpcs   [{ x, y, look, dir, text, wander }] new people (they only talk)
//   items     { id: { x, y } | { remove: true } } for items already in the map
//   addItems  [{ x, y, item, id }] new items on the ground
//   ground    base ground behind trees, bushes and other see-through pieces ('.', 's', '=', ... absent = the map's own ground)
//   doors     [string | { to, req?, deny? }] every door of the map in reading order of its 'D' tiles (only with the matching tile grid)
//   signs     [string] the text of every 'S' tile, in reading order
//   warps     [{ x, y, to, tx, ty }] stairs and passages: step on (x, y) and arrive at (tx, ty) of map `to` (replaces the map's list)
//   weather   'clear' | 'rain' | 'storm' | 'fog' fixed weather for the zone (absent = random)
//   top       [string] the "encima" layer, same size as the map: a tile char drawn over people, ' ' = nothing
//   coll      [string] the collision layer, same size as the map: 'x' blocked, 'o' passable, ' ' = as the tile says
//   elev      [string] the height layer, same size as the map: '1'-'3' raised, ' ' ground level (edges become cliffs)
//   game      what the game places by itself after all that (fingerposts, mission scenery, favour people...), moved or taken out:
//             { tiles: { "x,y": { ch, remove? | x, y } }, top: { same }, npcs: { gameKey: { remove? | x, y, dir? } }, items: { id: { remove? | x, y } } }
//             (applyGameEdits, at the very end of maps.ts; an entry whose piece or person is no longer there is skipped)
// The game applies them after building every map (end of maps.js), so a generator change keeps the edits.

/** A stable name for a person in a map: what it is (trainer id, script or look) and which one of those it is. */
export function npcKeys(npcs = []) {
  const seen = new Map();
  return npcs.map((n) => {
    const base = n.trainer?.id ? `tr:${n.trainer.id}` : n.script ? `s:${n.script}${n.leader ? `:${n.leader}` : ''}` : `look:${n.look ?? 'none'}`;
    const k = seen.get(base) ?? 0;
    seen.set(base, k + 1);
    return k ? `${base}@${k}` : base;
  });
}

const count = (tiles, ch) => tiles.join('').split(ch).length - 1;

/** Applies the editor's patches to the built maps, in place. Patches that no longer fit are skipped. */
export function applyMapEdits(maps, edits) {
  for (const [id, e] of Object.entries((edits ?? {}) as Record<string, any>)) {
    const m = maps[id];
    if (!m || !e) continue;
    if (typeof e.weather === 'string') m.weather = e.weather;
    if (typeof e.ground === 'string') m.ground = e.ground;
    // A map grown on its left or top: everything in it moves by the same amount (the editor's patch uses the new coordinates)
    const sx = Number.isInteger(e.shift?.x) ? e.shift.x : 0, sy = Number.isInteger(e.shift?.y) ? e.shift.y : 0;
    const grown = Array.isArray(e.tiles) && fitsGrown(m.tiles, e.tiles, e);
    if (grown && (sx || sy)) {
      for (const n of m.npcs ?? []) { n.x += sx; n.y += sy; }
      for (const it of m.items ?? []) { it.x += sx; it.y += sy; }
      for (const w of m.warps ?? []) { w.x += sx; w.y += sy; }
    }
    if (grown) m.tiles = [...e.tiles];
    // doors and signs follow the tiles: only taken when there is exactly one entry per 'D' / 'S'
    if (Array.isArray(e.doors) && e.doors.length === count(m.tiles, 'D') && e.doors.every((d) => (typeof d === 'string' && d) || (d && typeof d.to === 'string'))) m.doors = e.doors.map((d) => (typeof d === 'string' ? d : { ...d }));
    if (Array.isArray(e.signs) && e.signs.length === count(m.tiles, 'S') && e.signs.every((t) => typeof t === 'string')) m.signs = [...e.signs];
    if ((!Array.isArray(e.tiles) || grown) && Array.isArray(e.warps) && e.warps.every((w) => w && [w.x, w.y, w.tx, w.ty].every(Number.isInteger) && typeof w.to === 'string')) m.warps = e.warps.map((w) => ({ ...w }));
    if (e.npcs || e.addNpcs) {
      const keys = npcKeys(m.npcs);
      m.npcs = (m.npcs ?? []).flatMap((n, i) => {
        const p = e.npcs?.[keys[i]];
        if (!p) return [n];
        if (p.remove) return [];
        if (Number.isInteger(p.x) && Number.isInteger(p.y)) { n.x = p.x; n.y = p.y; }
        if (p.dir) n.dir = p.dir;
        if (Array.isArray(p.text) && n.text && !n.script && !n.trainer) n.text = p.text;
        if (typeof p.look === 'string' && !n.script && !n.trainer && !n.blocker && !n.critter) n.look = p.look;
        if (typeof p.wander === 'boolean' && !n.script && !n.trainer && !n.blocker && !n.critter) n.wander = p.wander;
        return [n];
      });
      for (const a of e.addNpcs ?? []) m.npcs.push({ x: a.x, y: a.y, look: a.look, dir: a.dir ?? 'down', text: a.text ?? ['…'], ...(a.wander ? { wander: true } : {}) });
    }
    if (e.items || e.addItems) {
      m.items = (m.items ?? []).flatMap((it) => {
        const p = e.items?.[it.id];
        if (!p) return [it];
        if (p.remove) return [];
        if (Number.isInteger(p.x) && Number.isInteger(p.y)) { it.x = p.x; it.y = p.y; }
        return [it];
      });
      for (const a of e.addItems ?? []) m.items.push({ x: a.x, y: a.y, item: a.item, id: a.id });
    }
    // the extra layers only fit a map of their exact size
    const fits = (a) => Array.isArray(a) && a.length === m.tiles.length && a.every((r) => typeof r === 'string' && r.length === m.tiles[0].length);
    if (fits(e.top)) m.top = [...e.top];
    if (fits(e.coll)) m.coll = [...e.coll];
    if (fits(e.elev)) m.elev = [...e.elev];
    // a map redrawn over its kept generation (gen: 'tidy'): the generated height, cover and collision layers were made
    // for the old tiles, so they go unless the patch brings its own
    else if (grown && e.gen === 'tidy') delete m.elev;
    if (grown && e.gen === 'tidy') { if (!fits(e.top)) delete m.top; if (!fits(e.coll)) delete m.coll; }
  }
}

/** Same or bigger map (grown in the editor): rectangular, and the same number of doors and signs. */
/**
 * Lo que el juego agrega o cambia solo, después de los cambios del editor de mapas: postes indicadores, escenas de los
 * pedidos, gente de los favores y mini historias, peajes, mojones, nadadores, el barco de Fray Bentos... El editor lo
 * muestra encima de su copia de trabajo (sin dejarlo editar), así ve el mapa igual que el juego.
 * `snap` es la foto tomada justo después de aplicar los cambios del editor (snapAfterEdits).
 */
export type EditedSnap = { tiles: string[]; top?: string[]; npcs: Map<any, { x: number; y: number }>; items: Set<any>; warps: Set<any> };
export type GameExtras = {
  tiles: { x: number; y: number; ch: string; was: string }[];
  top: { x: number; y: number; ch: string }[];
  npcs: any[];                              // gente o animales que el juego pone (con su condición, si la tienen)
  moved: { from: { x: number; y: number }; npc: any }[]; // gente del mapa que el juego corre de lugar
  gone: { x: number; y: number; npc: any }[];            // gente del mapa que el juego saca
  items: any[];
  warps: any[];
};
export function snapAfterEdits(m: any): EditedSnap {
  return {
    tiles: [...m.tiles], top: m.top ? [...m.top] : undefined,
    npcs: new Map((m.npcs ?? []).map((n) => [n, { x: n.x, y: n.y }])),
    items: new Set(m.items ?? []), warps: new Set(m.warps ?? []),
  };
}
export function gameExtras(m: any, snap: EditedSnap | undefined): GameExtras {
  const out: GameExtras = { tiles: [], top: [], npcs: [], moved: [], gone: [], items: [], warps: [] };
  if (!m || !snap) return out;
  const same = m.tiles.length === snap.tiles.length && m.tiles[0]?.length === snap.tiles[0]?.length;
  if (same) m.tiles.forEach((r, y) => { const a = [...r], b = [...snap.tiles[y]]; a.forEach((ch, x) => { if (ch !== b[x]) out.tiles.push({ x, y, ch, was: b[x] }); }); });
  if (m.top && same) m.top.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== ' ' && ch !== snap.top?.[y]?.[x]) out.top.push({ x, y, ch }); }));
  const now = new Set(m.npcs ?? []);
  for (const n of m.npcs ?? []) {
    const was = snap.npcs.get(n);
    if (!was) out.npcs.push(n);
    else if (was.x !== n.x || was.y !== n.y) out.moved.push({ from: was, npc: n });
  }
  for (const [n, at] of snap.npcs) if (!now.has(n)) out.gone.push({ ...at, npc: n });
  out.items = (m.items ?? []).filter((it) => !snap.items.has(it));
  out.warps = (m.warps ?? []).filter((w) => !snap.warps.has(w));
  return out;
}

// ---------------------------------------------------------------- what the game places, edited in the editor
/** A thing the game places by itself in a map, as the editor can move it or take it out. */
export type GameThing = {
  kind: 'tile' | 'top' | 'npc' | 'item';
  key: string;            // "x,y" for pieces, gameNpcKeys() for people, the id for items
  x0: number; y0: number; // where the game puts it
  x: number; y: number;   // where it ends up (after the editor's change)
  removed: boolean;
  ch?: string; was?: string; // pieces: the piece and what was under it
  npc?: any; item?: any; dir?: string; // people: the way they face, when the editor turned them
  locked?: string;        // why it cannot be moved or taken out here
  keep?: string;          // why it can be moved but not taken out (a mission or scene needs it, or it blocks a way)
};
/** Pieces of a toll plaza: the game builds the plaza as a whole (lanes, lights, roof, board) and keeps its layout apart. */
const TOLL_PIECES = /[ѢѲѶѸҎҨѹѺѻѼҏҩҋҌҍѽѾѿҤҥҦ]/;
/** A stable name for a person the game adds: trainer, script, id, name or look, and which one of those it is. */
export function gameNpcKeys(npcs: any[] = []) {
  const seen = new Map<string, number>();
  return npcs.map((n) => {
    const base = n.trainer?.id ? `tr:${n.trainer.id}` : n.script ? `s:${n.script}${n.leader ? `:${n.leader}` : ''}` : n.id ? `id:${n.id}` : n.name ? `name:${n.name}` : `look:${n.look ?? 'none'}`;
    const k = seen.get(base) ?? 0;
    seen.set(base, k + 1);
    return k ? `${base}@${k}` : base;
  });
}
/** The things the game placed (gameExtras) as a list the editor can move or take out. People the game moves or takes
 * away from the map's own list (X.moved, X.gone) and the passages it adds stay as they are. */
export function gameThings(X: GameExtras): GameThing[] {
  const out: GameThing[] = [];
  const keysN = gameNpcKeys(X.npcs);
  for (const t of X.tiles) out.push({ kind: 'tile', key: `${t.x},${t.y}`, x0: t.x, y0: t.y, x: t.x, y: t.y, removed: false, ch: t.ch, was: t.was, ...(TOLL_PIECES.test(t.ch) ? { locked: 'es parte de un peaje: el juego lo arma entero' } : {}) });
  for (const t of X.top) out.push({ kind: 'top', key: `${t.x},${t.y}`, x0: t.x, y0: t.y, x: t.x, y: t.y, removed: false, ch: t.ch, was: ' ', ...(TOLL_PIECES.test(t.ch) ? { locked: 'es el techo de un peaje: el juego lo arma entero' } : {}) });
  X.npcs.forEach((n, i) => {
    const keep = n.script || n.leader ? 'es parte de una misión o una escena: sin esta persona la historia se puede trabar'
      : n.blocker || n.gate ? 'cierra un camino hasta un momento de la historia' : undefined;
    out.push({ kind: 'npc', key: keysN[i], x0: n.x, y0: n.y, x: n.x, y: n.y, removed: false, npc: n, ...(keep ? { keep } : {}) });
  });
  for (const it of X.items) if (it.id) out.push({ kind: 'item', key: it.id, x0: it.x, y0: it.y, x: it.x, y: it.y, removed: false, item: it });
  return out;
}
/** Puts the editor's `game` patch on the things (in place). Entries that no longer match anything are ignored. */
export function editThings(things: GameThing[], g: any) {
  if (!g || typeof g !== 'object') return things;
  const group = { tile: g.tiles, top: g.top, npc: g.npcs, item: g.items };
  for (const t of things) {
    const p = group[t.kind]?.[t.key];
    if (!p || t.locked) continue;
    if ((t.kind === 'tile' || t.kind === 'top') && p.ch !== t.ch) continue; // the game now puts something else there
    if (p.remove) { if (!t.keep) t.removed = true; continue; }
    if (Number.isInteger(p.x) && Number.isInteger(p.y)) { t.x = p.x; t.y = p.y; }
    if (t.kind === 'npc' && typeof p.dir === 'string') t.dir = p.dir;
  }
  return things;
}
/** The `game` patch that turns the things as the game puts them into these (null when nothing changed). */
export function thingsPatch(things: GameThing[]) {
  const g: any = {};
  const put = (k, key, v) => { (g[k] ??= {})[key] = v; };
  const name = { tile: 'tiles', top: 'top', npc: 'npcs', item: 'items' };
  for (const t of things) {
    if (t.locked) continue;
    const moved = t.x !== t.x0 || t.y !== t.y0;
    const turned = t.kind === 'npc' && t.dir !== undefined && t.dir !== t.npc?.dir;
    if (t.keep) t.removed = false;
    if (!t.removed && !moved && !turned) continue;
    const v: any = t.kind === 'tile' || t.kind === 'top' ? { ch: t.ch } : {};
    if (t.removed) v.remove = true;
    else {
      if (moved) Object.assign(v, { x: t.x, y: t.y });
      if (turned) v.dir = t.dir;
    }
    put(name[t.kind], t.key, v);
  }
  return Object.keys(g).length ? g : null;
}
/** Applies the editor's `game` patch to a finished map (end of maps.ts): moves or takes out what the game placed by itself.
 * Fingerpost and toll-sign texts, and the story scenery that changes with a flag (flagTiles), follow their piece. */
export function applyGameEdits(m: any, snap: EditedSnap | undefined, g: any) {
  if (!m || !snap || !g) return;
  const things = editThings(gameThings(gameExtras(m, snap)), g);
  const rows = m.tiles.map((r) => [...r]);
  const top = m.top ? m.top.map((r) => [...r]) : null;
  const texts = [m.posts, m.toll?.signs].filter(Boolean);
  const moves: { t: GameThing; said: (string | undefined)[]; flags: any[] }[] = [];
  // first take every changed piece off (so two pieces can trade places), then put the moved ones down
  for (const t of things) {
    if (t.kind !== 'tile' && t.kind !== 'top') continue;
    if (!t.removed && t.x === t.x0 && t.y === t.y0) continue;
    if (t.kind === 'tile') rows[t.y0][t.x0] = t.was; else if (top) top[t.y0][t.x0] = ' ';
    const said = texts.map((o) => { const v = o[t.key]; delete o[t.key]; return v; });
    const flags = (m.flagTiles ?? []).filter((f) => f.x === t.x0 && f.y === t.y0);
    if (flags.length) m.flagTiles = m.flagTiles.filter((f) => !flags.includes(f));
    if (!t.removed) moves.push({ t, said, flags });
  }
  for (const { t, said, flags } of moves) {
    const grid = t.kind === 'tile' ? rows : top;
    if (grid?.[t.y]?.[t.x] === undefined) continue;
    const under = grid[t.y][t.x];
    grid[t.y][t.x] = t.ch;
    texts.forEach((o, i) => { if (said[i] !== undefined) o[`${t.x},${t.y}`] = said[i]; });
    // a piece that goes away with the story: what is under it at its new place comes back then
    for (const f of flags) m.flagTiles.push({ ...f, x: t.x, y: t.y, ch: t.kind === 'tile' ? under : f.ch });
  }
  m.tiles = rows.map((r) => r.join(''));
  if (top) m.top = top.map((r) => r.join(''));
  // people and items: the same objects of the map, moved or taken out
  const outN = new Set(things.filter((t) => t.kind === 'npc' && t.removed).map((t) => t.npc));
  const outI = new Set(things.filter((t) => t.kind === 'item' && t.removed).map((t) => t.item));
  for (const t of things) {
    if (t.removed) continue;
    const o = t.kind === 'npc' ? t.npc : t.kind === 'item' ? t.item : null;
    if (!o) continue;
    o.x = t.x; o.y = t.y;
  }
  for (const t of things) if (t.kind === 'npc' && !t.removed && t.dir) t.npc.dir = t.dir;
  if (outN.size) m.npcs = m.npcs.filter((n) => !outN.has(n));
  if (outI.size) m.items = m.items.filter((it) => !outI.has(it));
}

export function fitsGrown(before, after, extra?: { doors?: unknown[]; signs?: unknown[] }) {
  // doors and signs may be added or removed when the patch carries their full lists (one entry per tile)
  const doorsOk = count(after, 'D') === count(before, 'D') || (Array.isArray(extra?.doors) && extra.doors.length === count(after, 'D'));
  const signsOk = count(after, 'S') === count(before, 'S') || (Array.isArray(extra?.signs) && extra.signs.length === count(after, 'S'));
  return after.length >= before.length && after.length <= 200 && after.every((r) => typeof r === 'string' && r.length === after[0].length && r.length <= 200)
    && after[0].length >= before[0].length && doorsOk && signsOk;
}

/** Same size, and the same number of doors and signs (they are matched to their targets and texts in order). */
export function fitsTiles(before, after) {
  return after.length === before.length && after.every((r) => typeof r === 'string' && r.length === before[0].length)
    && count(after, 'D') === count(before, 'D') && count(after, 'S') === count(before, 'S');
}

export function mapEditsSource(map) {
  const keys = Object.keys(map).sort();
  const lines = keys.map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(map[k])}`);
  return `// Map changes made in the visual map editor (map-editor.html), applied on top of the generated maps.
// Written by the editor: edit there, not by hand.
export const MAP_OVERRIDES = {
${lines.join(',\n')}${lines.length ? '\n' : ''}};
`;
}

export function parseMapEditsSource(src) {
  const start = src.indexOf('{', src.indexOf('MAP_OVERRIDES'));
  const end = src.lastIndexOf('}');
  if (start < 0 || end < start) return {};
  const body = src.slice(start, end + 1);
  return body.replace(/\s/g, '') === '{}' ? {} : JSON.parse(body);
}
