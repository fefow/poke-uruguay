// Postes indicadores en los cruces de camino: un poste de madera con una tablita en flecha por cada rumbo, como los
// carteles de ruta que dicen «Rosario →». Se ponen solos en todos los mapas de afuera: se buscan los cruces del camino
// (donde el camino se abre en tres o más ramales), se ve por qué ramal se llega a cada salida del mapa y, si el cruce
// separa salidas distintas, se planta un poste en la esquina del cruce, sin pisar el camino ni cortar el paso.
// Al leerlo dice a dónde lleva cada rumbo, con los nombres reales de las rutas, ciudades y localidades vecinas.
// Criterio (para no llenar los mapas de carteles):
// - solo cruces de verdad: tres o más ramales de camino, y al menos dos salidas del mapa por ramales distintos (o, en un
//   mapa con una sola salida, el cruce que la separa de los otros ramales);
// - nada en laberintos, cuevas oscuras, el Safari ni interiores (un cartel ahí resolvería el camino: sería una pista);
// - como mucho uno cada 600 casilleros de mapa (de 1 a 4, y no más que las salidas del mapa más uno), a 12 casilleros
//   o más uno de otro;
// - los cruces que separan más salidas van primero.
import { TILE_INFO, collAt } from '../gfx/tiles.ts';
import { POST_ARROW, POST_BITS, POST_CHARS, postChar, postMask, type PostDir } from './fingerpost-chars.ts';

const D4: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** Caminos, calles, veredas, asfalto, rambla y puentes. */
const PATH = new Set(['=', 'c', 'b', '0', '-', ':', '_', '?', ...Array.from({ length: 6 }, (_, i) => String.fromCharCode(0xe200 + i))]);
/** Donde puede ir el poste: pasto corto, flores y arena. */
const GROUND = new Set(['.', 'f', 's']);

type Cell = [number, number];

function walkable(m: any, x: number, y: number) {
  const t = m.tiles[y]?.[x];
  if (t === undefined) return false;
  const c = collAt(m, x, y);
  if (c === true) return false;
  if (c === false) return true;
  return !TILE_INFO[t]?.solid || !!TILE_INFO[t]?.ledge;
}

/** Distancia caminando (el camino cuesta 1, el resto 3) desde el borde de una salida a cada casillero. */
function distFrom(m: any, side: string, w: number, h: number) {
  const dist = new Float64Array(w * h).fill(Infinity);
  const buckets: number[][] = [];
  const push = (i: number, d: number) => { (buckets[d] ??= []).push(i); };
  for (let k = 0; k < (side === 'e' || side === 'w' ? h : w); k++) {
    const [x, y] = side === 'w' ? [0, k] : side === 'e' ? [w - 1, k] : side === 'n' ? [k, 0] : [k, h - 1];
    if (!walkable(m, x, y)) continue;
    dist[y * w + x] = 0;
    push(y * w + x, 0);
  }
  for (let d = 0; d < buckets.length; d++) {
    for (const i of buckets[d] ?? []) {
      if (dist[i] !== d) continue;
      const x = i % w, y = (i / w) | 0;
      for (const [dx, dy] of D4) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || !walkable(m, nx, ny)) continue;
        const nd = d + (PATH.has(m.tiles[ny][nx]) ? 1 : 3);
        if (nd < dist[ny * w + nx]) { dist[ny * w + nx] = nd; push(ny * w + nx, nd); }
      }
    }
  }
  return dist;
}

/** Los casilleros a distancia 2 (en cuadrado) del centro, dando la vuelta en orden. */
const RING: Cell[] = (() => {
  const out: Cell[] = [];
  for (let x = -2; x <= 2; x++) out.push([x, -2]);
  for (let y = -1; y <= 2; y++) out.push([2, y]);
  for (let x = 1; x >= -2; x--) out.push([x, 2]);
  for (let y = 1; y >= -1; y--) out.push([-2, y]);
  return out;
})();

/** Los ramales de camino que salen del casillero (x, y): tramos seguidos de camino en el anillo, unidos al centro. */
function branches(m: any, x: number, y: number): Cell[][] {
  const isPath = (cx: number, cy: number) => PATH.has(m.tiles[cy]?.[cx]);
  // camino unido al centro sin salir del cuadrado de 5x5
  const near = new Set<string>([`${x},${y}`]);
  const st: Cell[] = [[x, y]];
  while (st.length) {
    const [cx, cy] = st.pop()!;
    for (const [dx, dy] of D4) {
      const nx = cx + dx, ny = cy + dy, k = `${nx},${ny}`;
      if (Math.abs(nx - x) > 2 || Math.abs(ny - y) > 2 || near.has(k) || !isPath(nx, ny)) continue;
      near.add(k); st.push([nx, ny]);
    }
  }
  const on = RING.map(([dx, dy]) => near.has(`${x + dx},${y + dy}`));
  // una plaza o un patio empedrado no es un cruce: el camino de un cruce es angosto (calles de 1 o 2 de ancho)
  if (near.size > 16 || on.filter(Boolean).length > 9 || !on.some(Boolean)) return [];
  // un hueco de un solo casillero (un farol, un banco) no separa dos ramales: es el mismo camino que lo rodea
  const gap = on.map((v, i) => !v && on[(i + 1) % RING.length] && on[(i + RING.length - 1) % RING.length]);
  const open = on.map((v, i) => v || gap[i]);
  const start = open.findIndex((v) => !v);
  if (start < 0) return [];
  const runs: Cell[][] = [];
  let cur: Cell[] | null = null;
  for (let k = 1; k <= RING.length; k++) {
    const i = (start + k) % RING.length;
    if (open[i]) { if (on[i]) (cur ??= []).push([x + RING[i][0], y + RING[i][1]]); }
    else if (cur) { runs.push(cur); cur = null; }
  }
  if (cur) runs.push(cur);
  return runs;
}

/** El nombre que va en la tablita: la ciudad o localidad vecina, o la que queda al final de la ruta vecina. */
export function destName(maps: Record<string, any>, fromId: string, toId: string) {
  const t = maps[toId];
  if (!t) return null;
  const name = String(t.name ?? toId).replace('{rival}', '').trim();
  const isRoad = /^(r_|ruta)/.test(toId) || /^(Ruta|Camino|Canal)\b/.test(name);
  if (!isRoad) return name;
  const far = Object.values(t.exits ?? {}).map((e: any) => e.to).find((to) => to !== fromId && maps[to] && !/^(r_|ruta)/.test(to));
  return far ? `${maps[far].name} (${name})` : name;
}

interface Junction { x: number; y: number; dirs: Map<PostDir, string[]>; score: number }

/** Qué rumbo toma cada salida desde el cruce (x, y): por el ramal en que la salida queda más cerca. */
function readJunction(m: any, id: string, maps: Record<string, any>, x: number, y: number, dists: [string, Float64Array][], w: number): Junction | null {
  const runs = branches(m, x, y);
  if (runs.length < 3) return null;
  const dirs = new Map<PostDir, string[]>();
  const used = new Set<number>();
  for (const [side, dist] of dists) {
    let best = Infinity, run = -1, cell: Cell | null = null;
    runs.forEach((r, i) => r.forEach(([cx, cy]) => { const d = dist[cy * w + cx]; if (d < best) { best = d; run = i; cell = [cx, cy]; } }));
    if (run < 0 || !(best < dist[y * w + x])) continue;
    // el rumbo del ramal: hacia el medio del tramo en el anillo (el primer paso, como un cartel de ruta)
    const r = runs[run];
    const mx = r.reduce((a, c) => a + c[0], 0) / r.length - x, my = r.reduce((a, c) => a + c[1], 0) / r.length - y;
    const [ax, ay] = Math.abs(mx) === Math.abs(my) && cell ? [cell[0] - x, cell[1] - y] : [mx, my];
    const dir: PostDir = Math.abs(ax) >= Math.abs(ay) ? (ax > 0 ? 'e' : 'w') : ay > 0 ? 's' : 'n';
    const name = destName(maps, id, m.exits[side].to);
    if (!name) continue;
    used.add(run);
    const list = dirs.get(dir) ?? [];
    if (!list.includes(name)) list.push(name);
    dirs.set(dir, list);
  }
  const exits = dists.length;
  if (exits >= 2 ? used.size < 2 : used.size < 1) return null;
  return { x, y, dirs, score: used.size * 10 + runs.length };
}

/** El texto del poste: un rumbo por línea, en el orden de las agujas del reloj. */
const postText = (dirs: Map<PostDir, string[]>) => (['n', 'e', 's', 'w'] as PostDir[]).filter((d) => dirs.has(d)).map((d) => `${POST_ARROW[d]} ${dirs.get(d)!.join(' / ')}`).join('\n');
const maskOf = (dirs: Map<PostDir, string[]>) => [...dirs.keys()].reduce((a, d) => a | POST_BITS[d], 0);

function reachCount(m: any, w: number, h: number, starts: Cell[]) {
  const seen = new Uint8Array(w * h);
  const st = [...starts];
  for (const [x, y] of st) seen[y * w + x] = 1;
  let n = st.length;
  while (st.length) {
    const [x, y] = st.pop()!;
    for (const [dx, dy] of D4) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[ny * w + nx] || !walkable(m, nx, ny)) continue;
      seen[ny * w + nx] = 1; n++; st.push([nx, ny]);
    }
  }
  return n;
}

/** Pone los postes indicadores en todos los mapas de afuera. Devuelve cuántos puso en cada mapa. */
export function addFingerposts(outdoor: Record<string, any>, maps: Record<string, any> = outdoor) {
  const placed: Record<string, number> = {};
  for (const [id, m] of Object.entries(outdoor)) {
    if (!m?.tiles || m.indoor || m.dark || m.safari || m.maze) continue;
    const sides = Object.keys(m.exits ?? {}).filter((s) => maps[m.exits[s].to]);
    if (!sides.length) continue;
    const h = m.tiles.length, w = m.tiles[0].length;
    const rows: string[][] = m.tiles.map((r: string) => [...r]);
    const view = { ...m, tiles: rows };
    const dists: [string, Float64Array][] = sides.map((s) => [s, distFrom(view, s, w, h)]);
    const posts: Record<string, string> = {};
    // un poste dibujado a mano en el editor: se le calcula el texto y los rumbos desde el camino de al lado
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!postMask(rows[y][x])) continue;
      let j: Junction | null = null;
      for (let r = 1; r <= 2 && !j; r++) for (let dy = -r; dy <= r && !j; dy++) for (let dx = -r; dx <= r && !j; dx++) {
        if (PATH.has(rows[y + dy]?.[x + dx])) j = readJunction(view, id, maps, x + dx, y + dy, dists, w);
      }
      if (!j) continue; // sin cruce al lado queda como poste sin tablitas legibles
      rows[y][x] = postChar(maskOf(j.dirs));
      posts[`${x},${y}`] = postText(j.dirs);
    }
    // los cruces del mapa
    const found: Junction[] = [];
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
      if (!PATH.has(rows[y][x])) continue;
      const j = readJunction(view, id, maps, x, y, dists, w);
      if (j) found.push(j);
    }
    // de cada grupo de casilleros de un mismo cruce queda el de más puntaje (y el primero que aparece)
    found.sort((a, b) => b.score - a.score || a.y - b.y || a.x - b.x);
    const max = Math.max(1, Math.min(4, sides.length + 1, Math.round((w * h) / 600)));
    const taken: Cell[] = Object.keys(posts).map((k) => k.split(',').map(Number) as Cell);
    const far = (x: number, y: number) => taken.every(([tx, ty]) => Math.abs(tx - x) + Math.abs(ty - y) >= 12);
    const people = [...(m.npcs ?? []), ...(m.items ?? []).filter((i: any) => !i.hidden), ...(m.legend ? [m.legend] : [])];
    const marks: Cell[] = [
      ...(m.warps ?? []).map((o: any) => [o.x, o.y] as Cell),
      ...(m.flagTiles ?? []).map((o: any) => [o.x, o.y] as Cell),
    ];
    const zones: [number, number, number, number][] = (m.triggers ?? []).map((t: any) => [t.x, t.y, t.w ?? 1, t.h ?? 1]);
    const busy = (x: number, y: number) =>
      people.some((o) => Math.abs(o.x - x) <= 2 && Math.abs(o.y - y) <= 2) ||
      marks.some(([mx, my]) => Math.abs(mx - x) <= 1 && Math.abs(my - y) <= 1) ||
      zones.some(([zx, zy, zw, zh]) => x >= zx - 1 && x <= zx + zw && y >= zy - 1 && y <= zy + zh);
    // desde dónde se mide que el poste no corte el paso: los bordes caminables y el frente de las puertas
    const starts: Cell[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if ((x === 0 || y === 0 || x === w - 1 || y === h - 1) && walkable(view, x, y)) starts.push([x, y]);
      if (rows[y][x] === 'D' && walkable(view, x, y + 1)) starts.push([x, y + 1]);
    }
    let before = reachCount(view, w, h, starts);
    const near = (x: number, y: number, set: string) => D4.some(([dx, dy]) => set.includes(rows[y + dy]?.[x + dx] ?? ''));
    const nearPost = (x: number, y: number) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (postMask(rows[y + dy]?.[x + dx])) return true; return false; };
    const nearToll = (x: number, y: number) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (m.toll && /[ѢѲѶѸҎҨҩѺҤҥҦ]/.test(rows[y + dy]?.[x + dx] ?? '')) return true; return false; };
    let count = Object.keys(posts).length;
    for (const j of found) {
      if (count >= max) break;
      if (!far(j.x, j.y) || nearToll(j.x, j.y)) continue;
      // la esquina del cruce más cercana, al lado del camino, sobre pasto o tierra
      const spots: [number, number, number][] = [];
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const x = j.x + dx, y = j.y + dy;
        if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1 || !GROUND.has(rows[y][x]) || !walkable(view, x, y)) continue;
        if (m.top?.[y]?.[x] && m.top[y][x] !== ' ' && m.top[y][x] !== '.') continue;
        if (m.coll?.[y]?.[x] && m.coll[y][x] !== ' ' && m.coll[y][x] !== '.') continue;
        const touch = D4.filter(([ex, ey]) => PATH.has(rows[y + ey]?.[x + ex])).length;
        if (!touch || near(x, y, 'DSmЩ') || rows[y + 1]?.[x] === 'D' || rows[y - 1]?.[x] === 'D' || nearPost(x, y) || busy(x, y)) continue;
        // mejor pegado al cruce, en una esquina (toca camino por dos lados) y adelante (abajo) del cruce
        spots.push([x, y, Math.max(Math.abs(dx), Math.abs(dy)) * 4 + Math.abs(dx) + Math.abs(dy) - touch * 2 + (dy < 0 ? 1 : 0)]);
      }
      spots.sort((a, b) => a[2] - b[2]);
      for (const [x, y] of spots) {
        const was = rows[y][x];
        rows[y][x] = POST_CHARS[0];
        const after = reachCount(view, w, h, starts);
        if (after < before - 1) { rows[y][x] = was; continue; }
        before = after;
        rows[y][x] = postChar(maskOf(j.dirs));
        posts[`${x},${y}`] = postText(j.dirs);
        taken.push([x, y]);
        count++;
        break;
      }
    }
    if (!Object.keys(posts).length) continue;
    m.tiles = rows.map((r) => r.join(''));
    m.posts = posts;
    placed[id] = Object.keys(posts).length;
  }
  return placed;
}
