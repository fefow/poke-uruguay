// La copia de trabajo del editor de mapas: el mapa original del juego (MAP_ORIGINALS) más el parche del editor.
// Sin DOM, para que la prueba «editor de mapas» compare lo que arma el editor con lo que arma el juego (applyMapEdits).
import { fitsGrown } from '../data/map-edits.ts';

/** A grid of single chars the size of the map, from a layer saved as strings (blank where it says nothing). */
export function layerGrid(src: string[] | undefined, wid: number, hgt: number, shift = { x: 0, y: 0 }) {
  const out = Array.from({ length: hgt }, () => Array(wid).fill(' '));
  if (!Array.isArray(src)) return out;
  src.forEach((r, y) => [...r].forEach((c, x) => { const tx = x + shift.x, ty = y + shift.y; if (out[ty]?.[tx] !== undefined) out[ty][tx] = c; }));
  return out;
}
/** The map as the editor works on it: the original plus its patch, with removed things kept (hidden) so they can come back. */
export function workingMap(o: any, patch: any, doorTo = 'casa_jugador') {
  const p: any = patch ?? {};
  const grown = Array.isArray(p.tiles) && fitsGrown(o.tiles, p.tiles, p);
  const tiles = (grown ? p.tiles : o.tiles).map((r) => [...r]);
  const shift = grown ? { x: p.shift?.x ?? 0, y: p.shift?.y ?? 0 } : { x: 0, y: 0 };
  const npcs: any[] = o.npcs.map((n0) => {
    const n = { ...n0, x: n0.x + shift.x, y: n0.y + shift.y };
    const q = p.npcs?.[n.key];
    return { ...n, text: n.text ? [...n.text] : null, ...(q && !q.remove ? { x: q.x ?? n.x, y: q.y ?? n.y, dir: q.dir ?? n.dir, text: q.text && n.text ? [...q.text] : n.text, look: q.look ?? n.look, wander: q.wander ?? n.wander } : {}), removed: !!q?.remove };
  });
  for (const a of p.addNpcs ?? []) npcs.push({ key: null, kind: 'added', x: a.x, y: a.y, look: a.look, dir: a.dir ?? 'down', text: [...(a.text ?? ['…'])], wander: !!a.wander });
  const items = o.items.map((it0) => {
    const it = { ...it0, x: it0.x + shift.x, y: it0.y + shift.y };
    const q = p.items?.[it.id];
    return { ...it, ...(q && !q.remove ? { x: q.x ?? it.x, y: q.y ?? it.y } : {}), removed: !!q?.remove };
  });
  for (const a of p.addItems ?? []) items.push({ ...a, added: true });
  const W: any = { tiles, npcs, items, weather: p.weather ?? 'random', ground: p.ground ?? 'auto', shift, doorSide: ['L', 'C', 'R'].includes(p.doorSide) ? p.doorSide : undefined, gen: p.gen === 'tidy' ? 'tidy' : undefined };
  const hgt = tiles.length, wid = tiles[0].length;
  const fitsNow = (a) => Array.isArray(a) && a.length === hgt && a.every((r) => typeof r === 'string' && r.length === wid);
  W.top = fitsNow(p.top) ? layerGrid(p.top, wid, hgt) : layerGrid(o.top, wid, hgt, shift);
  W.coll = fitsNow(p.coll) ? layerGrid(p.coll, wid, hgt) : layerGrid(o.coll, wid, hgt, shift);
  W.elev = fitsNow(p.elev) ? layerGrid(p.elev, wid, hgt) : layerGrid(o.elev, wid, hgt, shift);
  // Doors and signs belong to the 'D' / 'S' tiles in reading order; warps are plain positions.
  const rows = tiles.map((r) => r.join(''));
  const doors = Array.isArray(p.doors) && p.doors.length === countOf(rows, 'D') ? p.doors : o.doors;
  const signs = Array.isArray(p.signs) && p.signs.length === countOf(rows, 'S') ? p.signs : o.signs;
  W.doors = cellsOf(rows, 'D').map((c, i) => ({ ...c, ...normDoor(doors[i] ?? doorTo) }));
  W.signs = cellsOf(rows, 'S').map((c, i) => ({ ...c, text: signs[i] ?? '…' }));
  W.warps = (Array.isArray(p.warps) ? p.warps : o.warps.map((w) => ({ ...w, x: w.x + shift.x, y: w.y + shift.y }))).map((w) => ({ ...w }));
  return W;
}
export const countOf = (rows: string[], ch: string) => rows.join('').split(ch).length - 1;
export function cellsOf(rows: string[], ch: string) {
  const out: { x: number; y: number }[] = [];
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === ch) out.push({ x, y }); }));
  return out;
}
export const normDoor = (d) => (typeof d === 'string' ? { to: d } : { ...d });
export const doorOut = (d) => { const { x, y, ...rest } = d; return Object.keys(rest).length === 1 ? rest.to : rest; };
