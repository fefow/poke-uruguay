// Bug bot, static pass: map-to-map edges, the part tests/check-maps.mjs does not look at.
// check-maps checks that the map you leave has a walkable tile on its exit edge; this checks where you arrive:
// the edge of the next map must have a walkable tile (crossEdge in world.ts looks along that edge only, and with
// none it drops the player on whatever is there), and the way back should exist.
import { TILE_INFO, collAt } from '../../src/gfx/tiles.ts';
import { MAPS, OUTDOOR } from '../../src/data/maps.ts';
import { FAVORS } from '../../src/data/favors.ts';
import { MINI_STORIES } from '../../src/data/mini-stories.ts';
import { LEYENDAS } from '../../src/data/leyendas.ts';

const OPP = { e: 'w', w: 'e', n: 's', s: 'n' };
const walk = (m, x, y) => { const t = m.tiles[y]?.[x]; if (t == null) return false; const c = collAt(m, x, y); if (c === true) return false; if (c === false) return true; return !TILE_INFO[t]?.solid || t === '~'; };
const edge = (m, side) => {
  const h = m.tiles.length, w = m.tiles[0].length;
  return side === 'e' ? m.tiles.map((_, y) => [w - 1, y]) : side === 'w' ? m.tiles.map((_, y) => [0, y]) : side === 'n' ? [...m.tiles[0]].map((_, x) => [x, 0]) : [...m.tiles[h - 1]].map((_, x) => [x, h - 1]);
};

// maps a script takes you to (Mi Zoo's park, the fishing contest), not a door or an exit
const BY_SCRIPT = ['safari', 'parque_concurso'];

/** Maps a player can walk to from the town with the player's house, through exits, doors and warps. */
export function reachableMaps() {
  const g = {};
  const add = (a, b) => (g[a] ??= new Set()).add(b);
  for (const [id, m] of Object.entries(MAPS)) {
    for (const e of Object.values(m.exits ?? {})) add(id, e.to);
    for (const d of m.doors ?? []) { const t = typeof d === 'string' ? d : d.to; add(id, t); add(t, id); }
    for (const w of m.warps ?? []) add(id, w.to);
    for (const w of Object.values(m.doorWarps ?? {})) { add(id, w.to); add(w.to, id); }
  }
  const home = Object.keys(MAPS).find((k) => g[k]?.has('casa_jugador'));
  const seen = new Set([home, ...BY_SCRIPT]);
  const q = [...seen];
  while (q.length) for (const b of g[q.pop()] ?? []) if (!seen.has(b) && MAPS[b]) { seen.add(b); q.push(b); }
  return seen;
}

export function staticEdges() {
  const out = [];
  const reach = reachableMaps();
  for (const id of Object.keys(MAPS)) if (!reach.has(id)) out.push({ kind: 'huerfano', where: id, msg: `ninguna puerta, salida ni warp lleva a ${id} (mapa viejo o sin conectar)` });
  // story data that sends the player to a map nobody can walk to: a favor, mini story or legend that can not be finished
  const refs = (o, path, acc) => {
    if (!o || typeof o !== 'object') return acc;
    if (typeof o.map === 'string') acc.push([o.map, path]);
    for (const [k, v] of Object.entries(o)) if (typeof v === 'object' && typeof v !== 'function') refs(v, `${path}.${v.id ?? k}`, acc);
    return acc;
  };
  for (const [name, data] of [['favores', FAVORS], ['mini historias', MINI_STORIES], ['leyendas', LEYENDAS]]) {
    for (const [map, path] of refs(data, name, [])) {
      if (!MAPS[map]) out.push({ kind: 'historia', where: path, msg: `${path} usa el mapa "${map}", que no existe` });
      else if (!reach.has(map)) out.push({ kind: 'historia', where: path, msg: `${path} pone a alguien en ${map}, adonde no se puede llegar: esa parte no se puede terminar` });
    }
  }
  for (const [id, m] of Object.entries(OUTDOOR)) {
    if (!reach.has(id)) continue;
    for (const [side, ex] of Object.entries(m.exits ?? {})) {
      const m2 = OUTDOOR[ex.to];
      if (!m2) continue;
      const arrive = OPP[side];
      const cells = edge(m2, arrive);
      if (!cells.some(([x, y]) => walk(m2, x, y))) {
        if (cells.some(([x, y]) => m2.tiles[y][x] === '%')) out.push({ kind: 'llegada', where: `${id} → ${ex.to}`, msg: `el borde ${arrive} de ${ex.to} solo se pasa por un zarzal: llegando desde ${id} sin haberlo cortado, el jugador aparece encima del zarzal` });
        else out.push({ kind: 'llegada', where: `${id} → ${ex.to}`, msg: `saliendo de ${id} por ${side} se llega al borde ${arrive} de ${ex.to}, que no tiene ningún tile caminable: el jugador aparece sobre un obstáculo` });
      }
      const back = m2.exits?.[arrive];
      if (!back) out.push({ kind: 'sentido', where: `${id} → ${ex.to}`, msg: `${ex.to} no tiene salida ${arrive} de vuelta a ${id}` });
      else if (back.to !== id) out.push({ kind: 'sentido', where: `${id} → ${ex.to}`, msg: `la salida ${arrive} de ${ex.to} lleva a ${back.to}, no de vuelta a ${id}` });
    }
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = staticEdges();
  for (const e of r) console.log(`✗ [${e.kind}] ${e.where}: ${e.msg}`);
  console.log(`${r.length} hallazgos`);
}
