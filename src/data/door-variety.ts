// Puertas en distintos lugares. Antes todas las casas, almacenes y Policlínicas tenían la puerta en el medio de la
// fachada y el felpudo de salida abajo al centro: entrar a cualquier edificio se sentía igual. Esta pasada elige para
// cada edificio un lado (izquierda, centro o derecha, fijo por su id) y corre hacia ese lado:
//  - la puerta de la fachada afuera (cambia de lugar con una ventana de la misma fachada), y
//  - el felpudo de salida adentro, sobre la pared de abajo,
// así la puerta de afuera y la de adentro quedan del mismo lado. Solo se mueve algo si todo sigue igual de alcanzable:
// el frente de la puerta nueva es el mismo suelo que el de la vieja, libre y unido a ella; adentro el felpudo nuevo cae
// en piso libre, con paso hacia la sala, y desde él se llega a todo lo que se llegaba antes. Si no cabe, queda como estaba.
// Es determinista e idempotente: se puede correr de nuevo (después de los parches del editor) y da lo mismo.
import { TILE_INFO } from '../gfx/tiles.ts';

export type Side = 'L' | 'C' | 'R';
const hashOf = (s: string) => [...s].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7);
// dos de cada cinco a la izquierda, dos a la derecha, uno queda en el centro
const SIDES: Side[] = ['L', 'R', 'C', 'R', 'L'];
const CHOSEN: Record<string, Side> = {};
/** Lados elegidos a mano en el editor (campo `doorSide` del parche de cada interior): mandan sobre el sorteo por id. */
export function setDoorSides(edits: Record<string, any>) {
  for (const k of Object.keys(CHOSEN)) delete CHOSEN[k];
  for (const [id, p] of Object.entries(edits ?? {})) if (p?.doorSide === 'L' || p?.doorSide === 'C' || p?.doorSide === 'R') CHOSEN[id] = p.doorSide;
}
export const autoSide = (id: string): Side => SIDES[hashOf(`${id}#puerta`) % SIDES.length];
export const doorSide = (id: string): Side => CHOSEN[id] ?? autoSide(id);

const solid = (c: string | undefined) => c === undefined || !!TILE_INFO[c]?.solid;
const walk = (c: string | undefined) => c !== undefined && (c === 'm' || !solid(c));

/**
 * Interiores que no se tocan: gimnasios (cada uno tiene su recorrido), los edificios de varios pisos con escaleras y
 * puzzles propios, el barco, la Liga, el laboratorio de Tabárez (la escena del primer compañero) y los que tienen el
 * felpudo en una pared propia.
 */
export const KEEP = /^(gym_|torre_|ferry_|anglo_|radio_|aduana_|represa_|sede_|liga_|shopping_|shop_mvd$|estadio$|safari|lab$|faro_|bici_tac$)/;

/** Columnas posibles del felpudo (dos casillas) para cada lado, en orden de preferencia. */
function matStarts(w: number, side: Side, id: string): number[] {
  const c = (w >> 1) - 1;
  const alt = hashOf(id) % 2;
  const L = alt ? [2, 1] : [1, 2];
  const R = alt ? [w - 4, w - 3] : [w - 3, w - 4];
  const order = side === 'L' ? [...L, ...R, c] : side === 'R' ? [...R, ...L, c] : [c, ...L, ...R];
  return [...new Set(order)].filter((s) => s >= 1 && s + 1 <= w - 2);
}

const flood = (rows: string[][], sx: number, sy: number) => {
  const seen = new Set([`${sx},${sy}`]);
  const q: [number, number][] = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (!seen.has(k) && walk(rows[ny]?.[nx])) { seen.add(k); q.push([nx, ny]); }
    }
  }
  return seen;
};

/** Corre el felpudo de un interior hacia `side`. Devuelve el lado donde quedó (o null si no se tocó). */
export function moveMat(id: string, m: any, side: Side): Side | null {
  // los pisos de arriba (se llega por una escalera: tienen exitTo propio) ya tienen la bajada donde llega la escalera
  if (!m?.indoor || KEEP.test(id) || m.warps?.length || m.exitTo) return null;
  const h = m.tiles.length, w = m.tiles[0].length, y = h - 1;
  const mats: number[] = [];
  m.tiles.forEach((r: string, yy: number) => [...r].forEach((c, x) => { if (c === 'm') { if (yy !== y) mats.push(-1); else mats.push(x); } }));
  // solo el felpudo de siempre: dos casillas juntas en la fila de abajo
  if (mats.length !== 2 || mats.includes(-1) || mats[1] !== mats[0] + 1) return null;
  // los disparadores de escena más angostos que la sala cuentan con la entrada donde está
  if ((m.triggers ?? []).some((t: any) => t.w < w)) return null;
  const rows = m.tiles.map((r: string) => [...r]);
  const old = mats[0];
  // el piso que queda donde estaba el felpudo: el de la fila de abajo, o el de la fila de arriba
  const floorCh = [...rows[y], ...rows[y - 1]].find((c) => c !== 'm' && walk(c) && !TILE_INFO[c]?.name?.includes('alfombra')) ?? 'i';
  const before = flood(rows, old, y);
  const busy = new Set([...(m.npcs ?? []).filter((n: any) => n.look !== null || n.script).map((n: any) => `${n.x},${n.y}`), ...(m.items ?? []).map((i: any) => `${i.x},${i.y}`)]);
  for (const s of matStarts(w, side, id)) {
    if (s === old) return sideOfMat(s, w);
    const cells = [s, s + 1];
    if (cells.some((x) => (rows[y][x] !== 'm' && !walk(rows[y][x])) || busy.has(`${x},${y}`))) continue;
    // paso libre hacia la sala justo encima del felpudo, sin nadie parado ahí
    if (cells.some((x) => !walk(rows[y - 1][x]) || rows[y - 1][x] === 'm' || busy.has(`${x},${y - 1}`))) continue;
    const next = rows.map((r: string[]) => [...r]);
    next[y][old] = floorCh; next[y][old + 1] = floorCh;
    next[y][s] = 'm'; next[y][s + 1] = 'm';
    const after = flood(next, s, y);
    if (after.size !== before.size || [...before].some((k) => !after.has(k))) continue;
    m.tiles = next.map((r: string[]) => r.join(''));
    return sideOfMat(s, w);
  }
  return null;
}
export const sideOfMat = (s: number, w: number): Side => (s + 1 < (w >> 1) ? 'L' : s > (w >> 1) - 1 ? 'R' : 'C');

/** Piezas de fachada que pueden cambiar de lugar con la puerta: ventana de casa, fachada de Policlínica y de almacén. */
const FACADE = new Set(['w', 'I', 't']);
const ROADS = new Set(['c', '=', 'b']);
const sameGround = (a: string, b: string) => a === b || (ROADS.has(a) && ROADS.has(b));

/**
 * Corre la puerta (x, y) de un mapa de afuera hacia `side` dentro de su fachada. Devuelve el lado donde quedó, o null si
 * la fachada no es de las que se mueven o el frente nuevo no sirve.
 */
export function moveFacadeDoor(m: any, x: number, y: number, side: Side): Side | null {
  const row = [...m.tiles[y]];
  // la fachada: las piezas iguales a los costados de la puerta (todas de la misma clase)
  const kind = FACADE.has(row[x - 1]) ? row[x - 1] : FACADE.has(row[x + 1]) ? row[x + 1] : null;
  if (!kind) return null;
  let a = x, b = x;
  while (row[a - 1] === kind) a--;
  while (row[b + 1] === kind) b++;
  // en las fachadas de Policlínica y almacén la pieza de la punta queda como esquina
  if (kind !== 'w') { a++; b--; }
  if (b - a < 2) return null;
  // la puerta ya movida en una pasada anterior: la fachada se mide igual (la puerta cuenta como una pieza más)
  const center = (a + b) >> 1;
  const want = side === 'L' ? a : side === 'R' ? b : center;
  const order = [...new Set([want, center, x])];
  const front = m.tiles[y + 1]?.[x];
  if (front === undefined) return null;
  const busy = new Set([...(m.npcs ?? []).map((n: any) => `${n.x},${n.y}`), ...(m.items ?? []).map((i: any) => `${i.x},${i.y}`), ...(m.warps ?? []).map((w: any) => `${w.x},${w.y}`)]);
  for (const nx of order) {
    if (nx === x) return nx === center ? 'C' : nx < center ? 'L' : 'R';
    const nf = m.tiles[y + 1]?.[nx];
    if (nf === undefined || solid(nf) || nf === '~' || !sameGround(front, nf) || busy.has(`${nx},${y + 1}`)) continue;
    if (m.coll && (m.coll[y]?.[nx] ?? ' ') !== ' ') continue;
    if (m.coll && (m.coll[y + 1]?.[nx] ?? ' ') === 'x') continue;
    if (m.elev && (m.elev[y + 1]?.[nx] ?? ' ') !== (m.elev[y + 1]?.[x] ?? ' ')) continue;
    // el frente nuevo se une con el viejo por la vereda de la fachada
    let ok = true;
    for (let k = Math.min(x, nx); k <= Math.max(x, nx); k++) if (solid(m.tiles[y + 1][k]) || m.tiles[y + 1][k] === '~') ok = false;
    if (!ok) continue;
    row[x] = kind; row[nx] = 'D';
    m.tiles = m.tiles.map((r: string, yy: number) => (yy === y ? row.join('') : r));
    return nx === center ? 'C' : nx < center ? 'L' : 'R';
  }
  return null;
}

const target = (d: any) => (typeof d === 'string' ? d : d?.to);

/**
 * La pasada completa: cada puerta de afuera que lleva a un interior que puede cambiar, y ese interior. El orden de las
 * puertas en la lista `doors` no cambia, porque la puerta solo se corre dentro de su propia fachada (misma fila).
 */
export function varyDoors(OUTDOOR: Record<string, any>, INTERIOR: Record<string, any>) {
  const done = new Set<string>();
  for (const m of Object.values(OUTDOOR)) {
    const pos: { x: number; y: number }[] = [];
    m.tiles.forEach((r: string, y: number) => [...r].forEach((c, x) => { if (c === 'D') pos.push({ x, y }); }));
    pos.forEach((p, i) => {
      const id = target(m.doors?.[i]);
      const inner = id && INTERIOR[id];
      if (!inner || KEEP.test(id) || inner.warps?.length) return;
      const want = doorSide(id);
      // afuera se corre solo si el interior también puede cambiar, así las dos puertas quedan del mismo lado
      const probe = { ...inner, tiles: [...inner.tiles] };
      const inSide = moveMat(id, probe, want);
      if (!inSide) return;
      moveFacadeDoor(m, p.x, p.y, inSide);
      if (!done.has(id)) { inner.tiles = probe.tiles; done.add(id); }
    });
  }
  // interiores a los que se llega de otra forma (o sin fachada que se mueva): igual cambian adentro
  for (const [id, m] of Object.entries(INTERIOR)) if (!done.has(id)) moveMat(id, m, doorSide(id));
}
