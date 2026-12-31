// Salidas alineadas entre mapas vecinos (como las conexiones de los juegos clásicos).
// Cada lado de un mapa con salida tiene una o varias aberturas: tramos seguidos de casillas transitables en el borde.
// La abertura i de un lado se une con la abertura que le corresponde en el lado opuesto del vecino (por orden si hay
// la misma cantidad, si no por posición relativa), y de ahí sale el desplazamiento entre las coordenadas de los dos
// mapas. Con eso:
// - al cruzar, el jugador aparece frente al mismo camino del otro lado (crossEdge en world.ts), sin fundido;
// - más allá del borde se ve el comienzo del mapa vecino (ringAt, lo dibuja world-3d.ts), así el mundo sigue.
import { TILE_INFO, collAt } from '../gfx/tiles.ts';

type Side = 'n' | 's' | 'e' | 'w';
type MapLike = { id?: string; tiles: string[]; exits?: Record<string, any>; coll?: string[]; elev?: string[]; theme?: string | null; set?: string | null; indoor?: boolean };

const WATERS = new Set(['~', 'ӫ', 'ϸ']);
export const OPPOSITE: Record<Side, Side> = { n: 's', s: 'n', e: 'w', w: 'e' };
const W = (m: MapLike) => m.tiles[0].length;
const H = (m: MapLike) => m.tiles.length;

/** Casillas transitables del borde (sin agua: por el agua se llega navegando y se busca la orilla como antes). */
function open(m: MapLike, x: number, y: number) {
  const c = m.tiles[y]?.[x];
  if (c == null) return false;
  const k = collAt(m, x, y);
  if (k === true) return false;
  if (k === false) return true;
  return !TILE_INFO[c]?.solid;
}

const gapCache = new WeakMap<MapLike, Record<string, [number, number][]>>();
/** Aberturas de un lado: [desde, hasta] a lo largo del borde (x en n/s, y en e/w). */
export function edgeGaps(m: MapLike, side: Side): [number, number][] {
  let byMap = gapCache.get(m);
  if (!byMap) gapCache.set(m, (byMap = {}));
  if (byMap[side]) return byMap[side];
  const w = W(m), h = H(m);
  const len = side === 'n' || side === 's' ? w : h;
  const cell = (i: number): [number, number] => (side === 'n' ? [i, 0] : side === 's' ? [i, h - 1] : side === 'w' ? [0, i] : [w - 1, i]);
  const out: [number, number][] = [];
  for (let i = 0; i < len; i++) {
    if (!open(m, ...cell(i))) continue;
    let j = i;
    while (j + 1 < len && open(m, ...cell(j + 1))) j++;
    out.push([i, j]);
    i = j;
  }
  return (byMap[side] = out);
}

/** La abertura del vecino que le corresponde a la abertura `i` de este lado. */
function pairGap(mine: [number, number][], theirs: [number, number][], i: number, lenA: number, lenB: number): [number, number] | null {
  if (!theirs.length) return null;
  if (mine.length === theirs.length) return theirs[i];
  const rel = (mine[i][0] + mine[i][1] + 1) / 2 / lenA;
  let best = theirs[0], d = 1e9;
  for (const g of theirs) {
    const dd = Math.abs((g[0] + g[1] + 1) / 2 / lenB - rel);
    if (dd < d) { d = dd; best = g; }
  }
  return best;
}

/**
 * Desplazamiento a lo largo del borde para pasar de este mapa al vecino por `side`, cerca de la posición `along`
 * (x en n/s, y en e/w): coordenada en el vecino = along + offset. null si no hay con qué alinear.
 */
export function edgeOffset(m: MapLike, m2: MapLike, side: Side, along: number): number | null {
  const mine = edgeGaps(m, side), theirs = edgeGaps(m2, OPPOSITE[side]);
  if (!mine.length || !theirs.length) return null;
  // la abertura más cercana a `along`
  let i = 0, d = 1e9;
  mine.forEach((g, k) => {
    const dd = along < g[0] ? g[0] - along : along > g[1] ? along - g[1] : 0;
    if (dd < d) { d = dd; i = k; }
  });
  const lenA = side === 'n' || side === 's' ? W(m) : H(m);
  const lenB = side === 'n' || side === 's' ? W(m2) : H(m2);
  const g2 = pairGap(mine, theirs, i, lenA, lenB);
  if (!g2) return null;
  const g = mine[i];
  // se alinean los centros (con aberturas del mismo ancho, casilla por casilla)
  return Math.round((g2[0] + g2[1]) / 2 - (g[0] + g[1]) / 2);
}

/** Dónde aparece el jugador en el vecino al salir por `side` desde (x, y). */
export function arrivalAt(m: MapLike, m2: MapLike, side: Side, x: number, y: number): { x: number; y: number } {
  const w2 = W(m2), h2 = H(m2);
  const along = side === 'n' || side === 's' ? x : y;
  const off = edgeOffset(m, m2, side, along) ?? 0;
  const a = along + off;
  if (side === 'e') return { x: 0, y: Math.max(0, Math.min(h2 - 1, a)) };
  if (side === 'w') return { x: w2 - 1, y: Math.max(0, Math.min(h2 - 1, a)) };
  if (side === 'n') return { x: Math.max(0, Math.min(w2 - 1, a)), y: h2 - 1 };
  return { x: Math.max(0, Math.min(w2 - 1, a)), y: 0 };
}

/** Cuántas casillas de vecino (o de monte) se dibujan más allá de cada borde: la cámara mira hacia el norte. */
export const RING = { n: 10, s: 6, e: 9, w: 9 } as const;

export interface RingCell { c: string; theme: string | null; set: string | null; ground?: string | null }

/**
 * Lo que se ve más allá del borde de `m` en (x, y) (fuera del mapa): el mapa vecino donde hay salida, alineado con
 * su abertura; si no, el monte que rodea el mapa (o el agua, si el borde es agua). null dentro del mapa o muy lejos.
 */
export function ringBuilder(m: MapLike, maps: Record<string, MapLike>) {
  const w = W(m), h = H(m);
  const own = { theme: m.theme ?? null, set: m.set ?? null };
  const filler = (ex: number, ey: number): RingCell => {
    const c = m.tiles[ey][ex];
    const name = (TILE_INFO[c]?.name ?? '').toLowerCase();
    const water = WATERS.has(c) || name === 'agua' || name.startsWith('agua ') || name.startsWith('mar ');
    return { c: water ? '~' : '#', ...own };
  };
  const cache = new Map<string, RingCell | null>();
  return (x: number, y: number): RingCell | null => {
    if (x >= 0 && y >= 0 && x < w && y < h) return null;
    if (x < -RING.w || x >= w + RING.e || y < -RING.n || y >= h + RING.s) return null;
    const key = `${x},${y}`;
    if (cache.has(key)) return cache.get(key)!;
    let out: RingCell | null = null;
    const ex = Math.max(0, Math.min(w - 1, x)), ey = Math.max(0, Math.min(h - 1, y));
    const outX = x < 0 || x >= w, outY = y < 0 || y >= h;
    const side: Side | null = outX && outY ? null : outY ? (y < 0 ? 'n' : 's') : x < 0 ? 'w' : 'e';
    const exit = side ? m.exits?.[side] : null;
    const m2 = exit?.to ? maps[exit.to] : null;
    if (side && m2 && !m2.indoor) {
      const along = side === 'n' || side === 's' ? x : y;
      const off = edgeOffset(m, m2, side, along);
      if (off != null) {
        const w2 = W(m2), h2 = H(m2);
        const a = along + off;
        const [nx, ny] = side === 'n' ? [a, h2 + y] : side === 's' ? [a, y - h] : side === 'w' ? [w2 + x, a] : [x - w, a];
        const c = m2.tiles[ny]?.[nx];
        if (c != null) out = { c, theme: m2.theme ?? null, set: m2.set ?? null, ground: (m2 as any).ground ?? null };
      }
    }
    if (!out) out = filler(ex, ey);
    cache.set(key, out);
    return out;
  };
}
