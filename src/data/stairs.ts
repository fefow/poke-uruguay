// Escaleras de varios tramos dentro de un edificio (Torre de Niebla): se suben caminando, tramo por tramo, con un
// descanso en cada giro, hasta la boca de arriba (la caja de la escalera con su puerta oscura), que lleva al piso
// siguiente. Del otro lado, en el piso de arriba, la bajada es el hueco del piso con su baranda.
// Este módulo es puro (sin dibujo): arma los casilleros en la grilla del mapa y dice la altura de cada punto
// (para el 3D) y por dónde se puede entrar y salir de la escalera (para caminar).
export type Dir = 'n' | 's' | 'e' | 'w';
export const STAIR_UP: Record<Dir, string> = { n: 'Ⴑ', e: 'Ⴒ', w: 'Ⴓ', s: 'Ⴘ' }; // tramo que sube hacia ese lado
export const STAIR_LANDING = 'Ⴔ', STAIR_TOP = 'Ⴖ', STAIR_DOWN = 'Ⴗ', STAIR_RAIL = 'Ⴕ';
export const STAIR_CHARS = new Set([...Object.values(STAIR_UP), STAIR_LANDING, STAIR_TOP]);
const D: Record<Dir, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

/** Un casillero de la escalera: tramo (sube de h0 a h1 hacia dir), descanso (altura h) o boca (la puerta de arriba). */
export type StairCell = { x: number; y: number; kind: 'flight' | 'landing' | 'top'; dir: Dir; h0: number; h1: number };
export type Staircase = { cells: StairCell[]; entry: [number, number]; top: [number, number]; last: [number, number] };
/** Lo que sube cada casillero de tramo, en tiles (cuatro escalones). */
export const RISE = 0.16;

/**
 * Arma una escalera en la grilla `g` desde el casillero (x, y): cada tramo `[dir, largo]` sube hacia dir; entre dos tramos
 * va un descanso en el giro; después del último tramo, la boca. Se entra solo por el pie del primer tramo (`entry`).
 */
export function staircase(g: string[][], x: number, y: number, runs: [Dir, number][]): Staircase {
  const cells: StairCell[] = [];
  let h = 0;
  const [d0x, d0y] = D[runs[0][0]];
  const entry: [number, number] = [x - d0x, y - d0y];
  runs.forEach(([dir, len], i) => {
    const [dx, dy] = D[dir];
    for (let k = 0; k < len; k++) {
      cells.push({ x, y, kind: 'flight', dir, h0: h, h1: h + RISE });
      g[y][x] = STAIR_UP[dir];
      h += RISE; x += dx; y += dy;
    }
    if (i < runs.length - 1) {
      const nd = runs[i + 1][0];
      cells.push({ x, y, kind: 'landing', dir: nd, h0: h, h1: h });
      g[y][x] = STAIR_LANDING;
      x += D[nd][0]; y += D[nd][1];
    }
  });
  const lastDir = runs[runs.length - 1][0];
  cells.push({ x, y, kind: 'top', dir: lastDir, h0: h, h1: h });
  g[y][x] = STAIR_TOP;
  const prev = cells[cells.length - 2];
  return { cells, entry, top: [x, y], last: [prev.x, prev.y] };
}

/** La bajada en el piso de arriba: el hueco (warp) y la baranda a los costados. `side` es hacia dónde se entra al hueco. */
export function stairwell(g: string[][], x: number, y: number, side: Dir) {
  g[y][x] = STAIR_DOWN;
  const [dx, dy] = D[side];
  for (const s of [-1, 1]) g[y + dx * s][x + dy * s] = STAIR_RAIL; // a los costados de la dirección de entrada
  return { at: [x, y] as [number, number], arrive: [x - dx, y - dy] as [number, number] };
}

const cellAt = (cells: StairCell[] | undefined, x: number, y: number) => cells?.findIndex((c) => c.x === x && c.y === y) ?? -1;

/**
 * ¿Se puede dar este paso? Dentro de la escalera solo se va al casillero de antes o al de después (no se salta por la
 * baranda); desde el piso se entra solo por el pie del primer tramo, y de la escalera se sale solo por ahí.
 */
export function stairStepOk(cells: StairCell[] | undefined, ax: number, ay: number, bx: number, by: number) {
  if (!cells?.length) return true;
  const a = cellAt(cells, ax, ay), b = cellAt(cells, bx, by);
  if (a < 0 && b < 0) return true;
  if (a >= 0 && b >= 0) return Math.abs(a - b) === 1;
  const i = a >= 0 ? a : b;
  if (i !== 0) return false;
  const [ex, ey] = a >= 0 ? [bx, by] : [ax, ay];
  const c = cells[0];
  return ex === c.x - D[c.dir][0] && ey === c.y - D[c.dir][1];
}

/** Altura del piso en el punto (px, pz) (en tiles, el centro del casillero x está en x + 0.5): sube por los tramos. */
export function stairLift(cells: StairCell[] | undefined, px: number, pz: number) {
  if (!cells?.length) return 0;
  const x = Math.floor(px), y = Math.floor(pz);
  const c = cells.find((o) => o.x === x && o.y === y);
  if (!c) return 0;
  if (c.kind !== 'flight') return c.h0;
  const fx = px - x, fz = pz - y;
  const t = c.dir === 'n' ? 1 - fz : c.dir === 's' ? fz : c.dir === 'e' ? fx : 1 - fx;
  return c.h0 + (c.h1 - c.h0) * Math.max(0, Math.min(1, t));
}
