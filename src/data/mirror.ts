// Espejar una planta de izquierda a derecha. Sirve para que un edificio con su recorrido ya armado (y probado) tenga la
// entrada y la escalera del otro lado, sin rehacer el puzzle: se dan vuelta las filas y con ellas todo lo que tiene una
// columna (personas, objetos, escaleras, disparadores, palancas y compuertas, grúas). Las piezas de dos casillas que no
// son simétricas (un generador «կհ») se nombran en `swap` para que la mitad izquierda siga a la izquierda.

const DIR: Record<string, string> = { left: 'right', right: 'left' };

/** Da vuelta las filas de una planta; `swap` es una lista de pares de caracteres que se intercambian ('կհ', 'ձղ'). */
export function mirrorRows(rows: string[], swap: string[] = []) {
  const sw = new Map<string, string>();
  for (const p of swap) { const [a, b] = [...p]; sw.set(a, b); sw.set(b, a); }
  return rows.map((r) => [...r].reverse().map((c) => sw.get(c) ?? c).join(''));
}

/** Una planta espejada, con todo lo que lleva adentro. No toca los otros mapas: ver `mirrorLinks`. */
export function mirrorRoom<T extends Record<string, any>>(def: T, swap: string[] = []): T {
  const w = def.tiles[0].length;
  const mx = (x: number) => w - 1 - x;
  const flipDir = (o: any) => ({ ...o, ...(o.dir && DIR[o.dir] ? { dir: DIR[o.dir] } : {}), ...(o.face && DIR[o.face] ? { face: DIR[o.face] } : {}) });
  const out: any = { ...def, tiles: mirrorRows(def.tiles, swap) };
  if (def.npcs) out.npcs = def.npcs.map((n: any) => {
    const o = flipDir({ ...n, x: mx(n.x) });
    // los entrenadores llevan la dirección también dentro de su ficha
    if (n.trainer?.dir && DIR[n.trainer.dir]) o.trainer = { ...n.trainer, dir: DIR[n.trainer.dir] };
    return o;
  });
  if (def.items) out.items = def.items.map((i: any) => ({ ...i, x: mx(i.x) }));
  if (def.warps) out.warps = def.warps.map((p: any) => ({ ...p, x: mx(p.x) }));
  if (def.triggers) out.triggers = def.triggers.map((t: any) => ({ ...t, x: w - t.x - t.w }));
  if (def.puzzle) out.puzzle = mirrorPuzzle(def.puzzle, w);
  if (def.cranes) out.cranes = def.cranes.map((c: any) => ({ ...c, path: c.path.map(([x, y]: number[]) => [mx(x), y]), panels: c.panels.map(([x, y, e]: number[]) => [mx(x), y, e]) }));
  return out as T;
}

export function mirrorPuzzle<P extends Record<string, any>>(pz: P, w: number): P {
  const mx = (x: number) => w - 1 - x;
  return {
    ...pz,
    gates: pz.gates?.map((g: any) => ({ ...g, tiles: g.tiles.map(([x, y]: number[]) => [mx(x), y]) })),
    levers: pz.levers?.map((l: any) => ({ ...l, x: mx(l.x) })),
    ...(pz.goal ? { goal: [mx(pz.goal[0]), pz.goal[1]] } : {}),
  };
}

/** Después de espejar `id` (ancho `w`): las escaleras y salidas de los otros pisos que llegan a él cambian de columna. */
export function mirrorLinks(maps: Record<string, any>, id: string, w: number) {
  for (const m of Object.values(maps)) {
    for (const p of m.warps ?? []) if (p.to === id) p.tx = w - 1 - p.tx;
    if (m.exitTo?.map === id) m.exitTo = { ...m.exitTo, x: w - 1 - m.exitTo.x };
  }
}
