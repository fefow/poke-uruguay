// Sellos del editor de mapas: un trozo de mapa con todo lo que lo hace un edificio o una sala (piezas de suelo, de
// «Encima», colisión, y los datos de sus puertas y carteles). Se copian, espejan, giran y se guardan en la biblioteca.
import { copyRegion, flipH, flipV, rotate, type Grid, type Rect } from './ops.ts';

export interface StampDoor { x: number; y: number; to: string; req?: string; deny?: string }
export interface StampSign { x: number; y: number; text: string }
/** Todo en coordenadas relativas a la esquina de arriba a la izquierda del sello. */
export interface Stamp { name?: string; tiles: Grid; top?: Grid; coll?: Grid; doors?: StampDoor[]; signs?: StampSign[] }

export type Transform = 'flipH' | 'flipV' | 'rotate';
const GRID = { flipH, flipV, rotate };

/** A dónde va la casilla (x, y) de un sello de w×h después de la transformación. */
function mapCell(kind: Transform, x: number, y: number, w: number, h: number): [number, number] {
  if (kind === 'flipH') return [w - 1 - x, y];
  if (kind === 'flipV') return [x, h - 1 - y];
  return [h - 1 - y, x]; // un cuarto de vuelta en sentido horario (igual que ops.rotate)
}

export function transformStamp(s: Stamp, kind: Transform): Stamp {
  const h = s.tiles.length, w = s.tiles[0]?.length ?? 0;
  const at = <T extends { x: number; y: number }>(o: T): T => { const [x, y] = mapCell(kind, o.x, o.y, w, h); return { ...o, x, y }; };
  const fn = GRID[kind];
  return {
    ...(s.name ? { name: s.name } : {}),
    tiles: fn(s.tiles),
    ...(s.top ? { top: fn(s.top) } : {}),
    ...(s.coll ? { coll: fn(s.coll) } : {}),
    ...(s.doors ? { doors: s.doors.map(at) } : {}),
    ...(s.signs ? { signs: s.signs.map(at) } : {}),
  };
}

/** Un sello de la zona `r` del mapa de trabajo (`W`: tiles/top/coll como grillas de caracteres, doors/signs con su casilla). */
export function captureStamp(W: any, r: Rect): Stamp {
  const tiles = copyRegion(W.tiles, r);
  const inside = (o: { x: number; y: number }) => o.x >= r.x && o.y >= r.y && o.x < r.x + tiles[0].length && o.y < r.y + tiles.length;
  const rel = <T extends { x: number; y: number }>(o: T): T => ({ ...o, x: o.x - r.x, y: o.y - r.y });
  const blank = (g: Grid) => g.every((row) => row.every((c) => c === ' '));
  const top = copyRegion(W.top, r), coll = copyRegion(W.coll, r);
  const doors: StampDoor[] = W.doors.filter(inside).map((d: any) => rel({ x: d.x, y: d.y, to: d.to, ...(d.req ? { req: d.req } : {}), ...(d.deny ? { deny: d.deny } : {}) }));
  const signs: StampSign[] = W.signs.filter(inside).map((s: any) => rel({ x: s.x, y: s.y, text: s.text }));
  return { tiles, ...(blank(top) ? {} : { top }), ...(blank(coll) ? {} : { coll }), ...(doors.length ? { doors } : {}), ...(signs.length ? { signs } : {}) };
}

/**
 * Pone los datos extra del sello con su esquina en (x, y). Las piezas de suelo ya se pegaron y las puertas y carteles de
 * `W` ya existen en esas casillas (se llama después de reconciliar). Devuelve cuántas cosas cambió.
 */
export function applyStampExtras(W: any, s: Stamp, x: number, y: number): number {
  let n = 0;
  const put = (dst: Grid, src?: Grid) => src?.forEach((row, dy) => row.forEach((c, dx) => {
    if (c === ' ' || dst[y + dy]?.[x + dx] === undefined || dst[y + dy][x + dx] === c) return;
    dst[y + dy][x + dx] = c; n++;
  }));
  put(W.top, s.top);
  put(W.coll, s.coll);
  for (const d of s.doors ?? []) {
    const rec = W.doors.find((o: any) => o.x === x + d.x && o.y === y + d.y);
    if (!rec) continue;
    rec.to = d.to;
    if (d.req) rec.req = d.req; else delete rec.req;
    if (d.deny) rec.deny = d.deny; else delete rec.deny;
    n++;
  }
  for (const sg of s.signs ?? []) {
    const rec = W.signs.find((o: any) => o.x === x + sg.x && o.y === y + sg.y);
    if (rec) { rec.text = sg.text; n++; }
  }
  return n;
}

/** Una biblioteca guardada (JSON) puede venir de cualquier lado: solo pasan sellos bien formados. */
export function parseLibrary(raw: unknown): Stamp[] {
  const grid = (g: any): g is Grid => Array.isArray(g) && g.length > 0 && g.length <= 200 && g.every((r) => Array.isArray(r) && r.length === g[0].length && r.length > 0 && r.length <= 200 && r.every((c) => typeof c === 'string' && c.length === 1));
  const sameSize = (g: any, t: Grid) => grid(g) && g.length === t.length && g[0].length === t[0].length;
  const out: Stamp[] = [];
  for (const s of Array.isArray(raw) ? raw : []) {
    if (!s || typeof s.name !== 'string' || !s.name.trim() || !grid(s.tiles)) continue;
    const stamp: Stamp = { name: s.name.trim().slice(0, 60), tiles: s.tiles };
    if (sameSize(s.top, s.tiles)) stamp.top = s.top;
    if (sameSize(s.coll, s.tiles)) stamp.coll = s.coll;
    const doors = (Array.isArray(s.doors) ? s.doors : []).filter((d: any) => d && Number.isInteger(d.x) && Number.isInteger(d.y) && typeof d.to === 'string' && d.to);
    if (doors.length) stamp.doors = doors.map((d: any) => ({ x: d.x, y: d.y, to: d.to, ...(typeof d.req === 'string' ? { req: d.req } : {}), ...(typeof d.deny === 'string' ? { deny: d.deny } : {}) }));
    const signs = (Array.isArray(s.signs) ? s.signs : []).filter((d: any) => d && Number.isInteger(d.x) && Number.isInteger(d.y) && typeof d.text === 'string');
    if (signs.length) stamp.signs = signs.map((d: any) => ({ x: d.x, y: d.y, text: d.text }));
    out.push(stamp);
  }
  return out;
}
