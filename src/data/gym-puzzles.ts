// Mecanismos de los gimnasios. Cada gimnasio tiene un recorrido propio hasta el líder:
//  - compuertas y válvulas (OSE, ANCAP), tablero de luces (UTE), carros y bloques que se empujan (Quiroga, Lavalleja),
//    puestos de control y barreras cruzadas por sectores (Defensa) y obstáculos que cambian
//    cada tantos pasos (INAVI con enjambres, Boiso con hélices), y parcelas que se aran enteras de una sola pasada para
//    que se abra su tranquera (Colonización), y las acequias del Vivero (MGAP): un camalote de la tina puesto entre
//    las estacas se abre de orilla a orilla y la acequia se cruza caminando.
// El estado de un gimnasio vive solo mientras se está adentro: al salir y volver a entrar todo vuelve a empezar, así que
// un carro atascado nunca deja a nadie encerrado. Las reglas son puras para que las pruebas simulen el mismo recorrido.
export type Gate = {
  id: string; tiles: [number, number][];
  closed: string; open?: string; init?: 'open' | 'closed';
  beaten?: number[];          // se abre al vencer a estos entrenadores (índice en el gimnasio)
  beatenIds?: string[];       // los mismos, ya resueltos a ids (lo completa layoutGym)
  allLevers?: string[];       // se abre con todas estas palancas activadas
  allGates?: string[];        // se abre con todas estas compuertas abiertas
  closedPhases?: number[];    // cerrada durante estas fases del reloj de pasos
  plowed?: string;            // se abre con esta parcela arada entera
  planted?: string;           // cruce de acequia: se abre cuando ya se puso un camalote entre sus estacas (Vivero)
};
/** Parcela: la tierra se vuelve surco al pisarla; pisar un surco de una parcela sin terminar la deja como al principio. */
export type Plot = { id: string; tiles: [number, number][]; entry?: [number, number] }; // entry: la casilla por donde se entra (pruebas)
export const SOIL = 'Ԛ', FURROW = 'ԛ';
export type Lever = { id: string; x: number; y: number; flips: string[]; chars?: [string, string] }; // chars: dibujo apagada/encendida (por defecto, la válvula)
export type Puzzle = {
  gates: Gate[]; levers: Lever[];
  period?: number; phases?: number;     // reloj: cada `period` pasos cambia la fase (de `phases`)
  goal: [number, number];               // casilla que alcanza el líder (pruebas)
  hint?: string[];                      // lo que cuenta el guía de la entrada
  use?: [string, string];               // mensaje al accionar una palanca (encendida, apagada)
  plots?: Plot[];                       // parcelas para arar (Colonización)
  tubs?: [number, number][];            // tinas de camalotes: de ahí se saca uno para ponerlo en un cruce (Vivero)
  openFlag?: string;                    // con esta flag de historia, todas las compuertas quedan abiertas (la radio liberada)
  keep?: boolean;                       // las palancas no vuelven atrás y se guardan como flags de historia con su id (Torre de Niebla)
  keepMsg?: [string, string, string];   // [queda 1, quedan {n}, todas listas] cuando keep=true (por defecto Torre de Niebla)
};
export type PuzzleState = { on: Set<string>; steps: number; beaten: (id: string) => boolean; plowed?: Set<string>; planted?: Set<string> };

export const plotDone = (pl: Plot, plowed: Set<string> | undefined) => !!plowed && pl.tiles.every(([x, y]) => plowed.has(`${x},${y}`));
/**
 * Un paso del jugador sobre (x, y): ara la tierra de su parcela. Si pisa un surco de una parcela que todavía no está
 * terminada, la parcela vuelve a quedar sin arar (salvo la casilla donde quedó parado). Devuelve qué pasó.
 */
export function plowStep(p: Puzzle, plowed: Set<string>, x: number, y: number): 'plow' | 'reset' | 'done' | null {
  const pl = p.plots?.find((o) => o.tiles.some(([a, b]) => a === x && b === y));
  if (!pl || plotDone(pl, plowed)) return null;
  const k = `${x},${y}`;
  let res: 'plow' | 'reset' | 'done' = 'plow';
  if (plowed.has(k)) { for (const [a, b] of pl.tiles) plowed.delete(`${a},${b}`); res = 'reset'; }
  plowed.add(k);
  return plotDone(pl, plowed) ? 'done' : res;
}

export const phaseOf = (p: Puzzle, steps: number) => (p.period ? Math.floor(steps / p.period) % (p.phases ?? 2) : 0);

export function gateOpen(p: Puzzle, g: Gate, st: PuzzleState): boolean {
  if (g.beatenIds) return g.beatenIds.every((id) => st.beaten(id));
  if (g.allLevers) return g.allLevers.every((id) => st.on.has(id));
  if (g.allGates) return g.allGates.every((id) => gateOpen(p, p.gates.find((o) => o.id === id)!, st));
  if (g.closedPhases) return !g.closedPhases.includes(phaseOf(p, st.steps));
  if (g.planted) return !!st.planted?.has(g.planted);
  if (g.plowed) { const pl = p.plots?.find((o) => o.id === g.plowed); return !!pl && plotDone(pl, st.plowed); }
  let flips = 0;
  for (const l of p.levers) if (st.on.has(l.id) && l.flips.includes(g.id)) flips++;
  return (g.init === 'open') !== (flips % 2 === 1);
}
/** Con su flag de historia (la torre o la radio liberadas) todas las compuertas quedan abiertas, sea cual sea su regla:
 *  antes la cortina de niebla (que se abre con las tres válvulas) volvía a cerrarse y encerraba al que bajaba de la cima. */
export const openedPuzzle = (p: Puzzle): Puzzle => ({ ...p, gates: p.gates.map((g) => ({ id: g.id, tiles: g.tiles, closed: g.closed, open: g.open, init: 'open' as const })), levers: [] });
export const OPEN_STATE: PuzzleState = { on: new Set(), steps: 0, beaten: () => true };
export const leverChar = (on: boolean) => (on ? 'Ԓ' : 'ԑ');

/** Writes the current state of gates and levers into `rows` (mutates them). Returns true if something changed. */
export function applyPuzzle(rows: string[], p: Puzzle, st: PuzzleState): boolean {
  let changed = false;
  const put = (x: number, y: number, c: string) => { if (rows[y]?.[x] !== undefined && rows[y][x] !== c) { rows[y] = rows[y].slice(0, x) + c + rows[y].slice(x + 1); changed = true; } };
  for (const g of p.gates) { const ch = gateOpen(p, g, st) ? (g.open ?? 'Y') : g.closed; for (const [x, y] of g.tiles) put(x, y, ch); }
  for (const l of p.levers) put(l.x, l.y, l.chars ? l.chars[st.on.has(l.id) ? 1 : 0] : leverChar(st.on.has(l.id)));
  for (const pl of p.plots ?? []) for (const [x, y] of pl.tiles) put(x, y, st.plowed?.has(`${x},${y}`) ? FURROW : SOIL);
  return changed;
}

// ------------------------------------------------------------------------------------------------ simulation (tests)
const MOVES: [number, number][] = [[0, -1], [0, 1], [-1, 0], [1, 0]];
const PUSH = new Set(['ӽ', 'Ӿ']);
type Sim = { tiles: string[]; blocked: Set<string>; solid: (c: string) => boolean; puzzle: Puzzle; start: [number, number]; beatenAll?: boolean; plowedAll?: boolean; plantedAll?: boolean };

/** Levers and clock: breadth-first search over (position, levers, clock). Returns steps to the goal, or null, and whether
 *  every reachable state can still reach the goal (no soft lock). */
export function solveLevers(sim: Sim) {
  const { puzzle: p } = sim;
  const W = sim.tiles[0].length;
  const cyc = p.period ? p.period * (p.phases ?? 2) : 1;
  const ids = p.levers.map((l) => l.id);
  const rowsFor = new Map<string, string[]>();
  const plowed = sim.plowedAll ? new Set((p.plots ?? []).flatMap((pl) => pl.tiles.map(([x, y]) => `${x},${y}`))) : undefined;
  const planted = sim.plantedAll ? new Set(p.gates.filter((g) => g.planted).map((g) => g.planted!)) : undefined;
  const grid = (mask: number, t: number) => {
    const ph = p.period ? Math.floor(t / p.period) : 0;
    const k = `${mask}/${ph}`;
    let r = rowsFor.get(k);
    if (!r) { r = sim.tiles.slice(); applyPuzzle(r, p, { on: new Set(ids.filter((_, i) => mask >> i & 1)), steps: ph * (p.period ?? 0), beaten: () => !!sim.beatenAll, plowed, planted }); rowsFor.set(k, r); }
    return r;
  };
  const key = (x: number, y: number, m: number, t: number) => ((((y * W + x) * 64 + m) * cyc) + t);
  const start = key(sim.start[0], sim.start[1], 0, 0);
  const seen = new Map<number, number>([[start, 0]]);
  const rev = new Map<number, number[]>();
  const q = [start];
  const dec = (k: number) => { const t = k % cyc; k = (k - t) / cyc; const m = k % 64; k = (k - m) / 64; return [k % W, Math.floor(k / W), m, t]; };
  let goal: number | null = null;
  const link = (a: number, b: number) => { (rev.get(b) ?? rev.set(b, []).get(b)!).push(a); };
  for (let i = 0; i < q.length; i++) {
    const cur = q[i]; const [x, y, m, t] = dec(cur);
    const rows = grid(m, t);
    if (x === p.goal[0] && y === p.goal[1] && goal == null) goal = cur;
    const push = (nk: number) => { link(cur, nk); if (!seen.has(nk)) { seen.set(nk, seen.get(cur)! + 1); q.push(nk); } };
    for (const [dx, dy] of MOVES) {
      const nx = x + dx, ny = y + dy;
      const nm = rows[ny]?.[nx];
      if (nm === undefined) continue;
      const lv = p.levers.findIndex((l) => l.x === nx && l.y === ny);
      if (lv >= 0) { push(key(x, y, m ^ (1 << lv), t)); continue; }
      if (sim.solid(nm) || sim.blocked.has(`${nx},${ny}`)) continue;
      push(key(nx, ny, m, (t + 1) % cyc));
    }
  }
  const goals = [...seen.keys()].filter((k) => { const [x, y] = dec(k); return x === p.goal[0] && y === p.goal[1]; });
  const back = new Set(goals); const bq = [...goals];
  for (let i = 0; i < bq.length; i++) for (const a of rev.get(bq[i]) ?? []) if (!back.has(a)) { back.add(a); bq.push(a); }
  return { solved: goals.length > 0, steps: goals.length ? Math.min(...goals.map((k) => seen.get(k)!)) : null, softLock: [...seen.keys()].some((k) => !back.has(k)), states: seen.size };
}

/** Pushable blocks (all of one kind per gym): search over pushes; the player may walk freely between pushes (flood fill).
 *  Granite blocks pushed into the river (`ϸ`) fill that tile and disappear. */
export function solvePushes(sim: Sim, limit = 600000) {
  const { puzzle: p } = sim;
  const W = sim.tiles[0].length;
  const rows0 = sim.tiles.slice();
  applyPuzzle(rows0, p, { on: new Set(), steps: 0, beaten: () => !!sim.beatenAll });
  const init: number[] = [];
  let kind = 'ӽ';
  const base = rows0.map((r, y) => [...r].map((c, x) => { if (PUSH.has(c)) { init.push(y * W + x); kind = c; return 'Y'; } return c; }));
  init.sort((a, b) => a - b);
  const fillable = kind === 'Ӿ';
  const walk = (blocks: number[], filled: number[], x: number, y: number) => {
    const c = base[y]?.[x];
    if (c === undefined || sim.blocked.has(`${x},${y}`) || blocks.includes(y * W + x)) return false;
    return !sim.solid(c) || filled.includes(y * W + x);
  };
  const region = (blocks: number[], filled: number[], from: number) => {
    const seen = new Set([from]); const q = [from];
    for (let i = 0; i < q.length; i++) { const x = q[i] % W, y = Math.floor(q[i] / W); for (const [dx, dy] of MOVES) { const n = (y + dy) * W + x + dx; if (!seen.has(n) && walk(blocks, filled, x + dx, y + dy)) { seen.add(n); q.push(n); } } }
    return seen;
  };
  const startPl = sim.start[1] * W + sim.start[0];
  const goalPl = p.goal[1] * W + p.goal[0];
  const mk = (blocks: number[], filled: number[], pl: number) => { const r = region(blocks, filled, pl); return { blocks, filled, r, key: `${blocks.join(',')}|${filled.join(',')}|${Math.min(...r)}` }; };
  const first = mk(init, [], startPl);
  const seen = new Set([first.key]);
  let frontier = [first];
  for (let depth = 0; frontier.length && seen.size < limit; depth++) {
    const next: typeof frontier = [];
    for (const f of frontier) {
      if (f.r.has(goalPl)) return { solved: true, pushes: depth, states: seen.size };
      f.blocks.forEach((b, bi) => {
        const bx = b % W, by = Math.floor(b / W);
        for (const [dx, dy] of MOVES) {
          if (!f.r.has((by - dy) * W + bx - dx)) continue;
          const tx = bx + dx, ty = by + dy, ti = ty * W + tx;
          const fill = fillable && base[ty]?.[tx] === 'ϸ' && !f.filled.includes(ti);
          if (!fill && !walk(f.blocks, f.filled, tx, ty)) continue;
          const nb = f.blocks.slice(); const nf = f.filled.slice();
          if (fill) { nb.splice(bi, 1); nf.push(ti); nf.sort((a, c) => a - c); } else nb[bi] = ti;
          nb.sort((a, c) => a - c);
          const c = mk(nb, nf, b);
          if (!seen.has(c.key)) { seen.add(c.key); next.push(c); }
        }
      });
    }
    frontier = next;
  }
  return { solved: false, pushes: null, states: seen.size };
}

/** Parcelas: cuántas maneras hay de arar cada una entera de una pasada desde su entrada (`entry`, la primera casilla
 *  que se pisa), sin volver a pisar un surco (los tacurús no son parte de la parcela). */
export function plowPaths(pl: Plot, entry: [number, number] = pl.entry!, limit = 5000) {
  const cells = new Set(pl.tiles.map(([x, y]) => `${x},${y}`));
  let count = 0;
  const seen = new Set<string>([`${entry[0]},${entry[1]}`]);
  const dfs = (x: number, y: number) => {
    if (count >= limit) return;
    if (seen.size === cells.size) { count++; return; }
    for (const [dx, dy] of MOVES) {
      const k = `${x + dx},${y + dy}`;
      if (cells.has(k) && !seen.has(k)) { seen.add(k); dfs(x + dx, y + dy); seen.delete(k); }
    }
  };
  if (cells.has(`${entry[0]},${entry[1]}`)) dfs(entry[0], entry[1]);
  return count;
}


/**
 * Vivero: los cruces en orden. Para cada cruce (en el orden de `gates`, con los anteriores ya plantados) el jugador llega
 * a una tina y a la orilla de ese cruce caminando. Devuelve el primero que no se puede plantar.
 */
export function plantOrder(sim: Sim): { ok: boolean; stuck?: string } {
  const p = sim.puzzle;
  const planted = new Set<string>();
  for (const g of p.gates.filter((o) => o.planted)) {
    const rows = sim.tiles.slice();
    applyPuzzle(rows, p, { on: new Set(), steps: 0, beaten: () => true, planted });
    const free = (x: number, y: number) => { const c = rows[y]?.[x]; return c !== undefined && !sim.solid(c) && !sim.blocked.has(`${x},${y}`); };
    const seen = new Set([`${sim.start[0]},${sim.start[1]}`]); const q: [number, number][] = [sim.start];
    for (let i = 0; i < q.length; i++) for (const [dx, dy] of MOVES) { const nx = q[i][0] + dx, ny = q[i][1] + dy, k = `${nx},${ny}`; if (!seen.has(k) && free(nx, ny)) { seen.add(k); q.push([nx, ny]); } }
    const near = ([x, y]: [number, number]) => MOVES.some(([dx, dy]) => seen.has(`${x + dx},${y + dy}`));
    if (!(p.tubs ?? []).some(near) || !g.tiles.some(near)) return { ok: false, stuck: g.id };
    planted.add(g.planted!);
  }
  return { ok: true };
}
