// Represa de Salto Grande (Salto). Antes era un edificio de oficinas con el mismo interior que la radio; ahora es su propio
// lugar en tres partes:
//  - represa_ext: la represa vista desde abajo, sobre el río Uruguay. El muro de hormigón cruza el mapa de punta a punta
//    con el coronamiento (la ruta por arriba), el vertedero en el medio (pilas y compuertas con el agua cayendo a la
//    pileta de espuma), y la boca de la galería en la orilla oeste. En la orilla este, la estación transformadora y las
//    torres de alta tensión. Se llega desde Salto por la boca de la galería del acceso y se vuelve por el portón.
//  - represa_1: la sala de turbinas. Generadores, tuberías forzadas, el canal de fuga y los fosos de las turbinas abiertas
//    por mantenimiento. Se cruza con las plataformas de la grúa puente: la botonera llama a la plataforma y, al subirse,
//    la grúa te lleva al otro lado (ver `cranes` y world.ts).
//  - represa_2: la galería de inspección y la sala de control, donde espera Garúa.
// Leyenda de tiles: ver TILE_INFO en gfx/tiles.ts (bloque «Represa de Salto Grande»).
import { tr, grunt } from './maps-act2.ts';
import { room } from './map-kit.ts';
import { wildList, fishList } from './map-gen.ts';

const grid = (w: number, h: number, c: string) => Array.from({ length: h }, () => Array(w).fill(c));
const fill = (g: string[][], x1: number, y1: number, x2: number, y2: number, c: string) => { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) g[y][x] = c; };
const rows = (g: string[][]) => g.map((r) => r.join(''));
const npc = (x: number, y: number, look: string, text: string[], extra: any = {}) => ({ x, y, look, text, ...extra });

/** Una grúa puente: `path` va de una plataforma a la otra (la primera y la última casilla son los muelles); `panels` son
 *  las botoneras, cada una con el extremo (0 o 1) al que llama la plataforma. Dónde está la plataforma al entrar lo dicen
 *  los tiles: ն es el muelle con la plataforma, շ el muelle vacío. */
export type Crane = { path: [number, number][]; panels: [number, number, 0 | 1][] };
export const CRANE_DOCK = 'ն', CRANE_EMPTY = 'շ', CRANE_MOVING = 'ո', CRANE_PANEL = 'չ';

// ---------------------------------------------------------------- exterior
export const EXT_W = 40, EXT_H = 28;
/** Boca de la galería (entrada a la sala de turbinas) y el portón de vuelta a Salto. */
export const EXT_PORTAL = { x: 8, y: 6 }, EXT_GATE = { x: 8, y: 27 };
const SPILL_X = 15, SPILL = 'դգգդգգդգգդգգդ'; // pilas (դ) y vanos del vertedero (գ), 13 de ancho

function extTiles() {
  const g = grid(EXT_W, EXT_H, '.');
  // el embalse, arriba del muro
  fill(g, 0, 0, EXT_W - 1, 3, '~');
  // los bordes: monte a los costados y abajo
  fill(g, 0, 0, 1, EXT_H - 1, '#'); fill(g, EXT_W - 2, 0, EXT_W - 1, EXT_H - 1, '#'); fill(g, 0, EXT_H - 1, EXT_W - 1, EXT_H - 1, '#');
  // el muro: coronamiento (con el pórtico grúa sobre el vertedero) y dos filas de paramento
  fill(g, 2, 4, 37, 4, 'ա'); fill(g, SPILL_X, 4, SPILL_X + SPILL.length - 1, 4, 'ե');
  fill(g, 2, 5, 37, 6, 'բ');
  for (const y of [5, 6, 7]) [...SPILL].forEach((c, i) => { g[y][SPILL_X + i] = y === 7 && c === 'գ' ? 'զ' : c; });
  g[EXT_PORTAL.y][EXT_PORTAL.x] = 'ծ';
  // la pileta de espuma al pie del vertedero y el río que sigue hacia el sur
  fill(g, SPILL_X, 8, SPILL_X + 12, 9, 'զ');
  fill(g, SPILL_X, 10, SPILL_X + 12, EXT_H - 2, '~');
  // orillas de arena y piedras
  for (let y = 7; y < EXT_H - 1; y++) { g[y][SPILL_X - 1] = 's'; g[y][SPILL_X + 13] = 's'; }
  for (const [x, y] of [[14, 11], [14, 21], [28, 9], [28, 24], [13, 23]]) g[y][x] = 'R';
  // orilla oeste: la explanada de hormigón frente a la galería y el camino desde el portón
  fill(g, 3, 7, 13, 8, 'է');
  fill(g, EXT_PORTAL.x, 9, EXT_PORTAL.x, EXT_H - 2, '=');
  fill(g, EXT_PORTAL.x, 16, 13, 16, '=');
  fill(g, 2, 10, 4, 12, '#'); fill(g, 2, 13, 3, 15, '#'); fill(g, 11, 10, 12, 12, '#');
  fill(g, 2, 19, 6, 24, ','); fill(g, 10, 18, 12, 21, ',');
  fill(g, 2, 25, 4, 26, '#'); fill(g, 11, 24, 13, 26, '#');
  for (const [x, y] of [[5, 9], [10, 13], [6, 17], [3, 17], [12, 23]]) g[y][x] = 'f';
  // el puente peatonal aguas abajo
  fill(g, SPILL_X - 1, 16, SPILL_X + 13, 16, 'b');
  // orilla este: explanada, estación transformadora cercada, torres de alta tensión y pastizal
  fill(g, 29, 7, 37, 8, 'է');
  fill(g, 30, 10, 36, 14, 'F'); fill(g, 31, 11, 35, 13, 'է');
  for (const x of [31, 33, 35]) g[12][x] = 'ժ';
  fill(g, 29, 16, 31, 16, '=');
  for (const [x, y] of [[29, 11], [33, 18], [36, 21], [31, 24]]) g[y][x] = 'թ';
  fill(g, 33, 22, 35, 25, ','); fill(g, 34, 15, 37, 16, '#'); fill(g, 36, 9, 37, 13, '#');
  // carteles (en orden de lectura: el de la galería, el del portón)
  g[9][10] = 'S'; g[25][9] = 'S';
  g[EXT_GATE.y][EXT_GATE.x] = 'ի';
  return rows(g);
}

const EXT_LV: [number, number] = [45, 46];

export const REPRESA_OUTDOOR: Record<string, any> = {
  represa_ext: {
    name: 'Represa de Salto Grande', music: 'route', bg: 'field',
    tiles: extTiles(),
    signs: [
      'GALERÍA DE LA CASA DE MÁQUINAS\nSala de turbinas · Sala de control\nSolo personal autorizado.',
      'REPRESA DE SALTO GRANDE\nRío Uruguay · Salto ↓',
    ],
    // vuelta a Salto por el portón (el destino lo completa maps.ts con la boca de la galería de Salto)
    warps: [] as any[],
    entry: { x: EXT_GATE.x, y: EXT_GATE.y - 1 },
    enc: { rate: 0.1, list: wildList(['electrico', 'agua', 'volador'], 44, 46, 8, 'rpx') },
    fish: fishList(44, 47, 'rpx'),
    npcs: [
      grunt({ x: EXT_PORTAL.x + 1, y: 21, dir: 'down' }, 'rp_e1', EXT_LV, 'Vuelta para atrás. La represa es nuestra.', 'Me empapé.', 'La galería está al pie del muro. Adentro hay más de los nuestros.', { sight: 4, gate: true }),
      grunt({ x: EXT_PORTAL.x - 1, y: 12, dir: 'down' }, 'rp_e2', EXT_LV, 'Nadie entra a la galería sin permiso de Garúa.', 'Perdí.', 'Garúa está en la sala de control, al fondo de todo.', { sight: 4, gate: true }),
      npc(11, 8, 'obrero', ['Trabajo en la represa hace veinte años. Nunca vi el vertedero así de abierto.', 'Los de gris echaron a todo el turno y se encerraron adentro, en la sala de control.'], { dir: 'left', name: 'Operario', cond: (f) => !f.represa_clear }),
      npc(11, 8, 'obrero', ['Volvimos al turno de siempre. Las turbinas giran para la ciudad y no para la niebla.', 'Si querés verlas de cerca, la galería queda abierta.'], { dir: 'left', name: 'Operario', cond: (f) => f.represa_clear }),
      npc(29, 23, 'pescador', ['Abajo del vertedero el agua viene oxigenada y los dorados suben a comer.', 'Cuando abren las compuertas, mejor alejarse de la orilla.'], { dir: 'left', name: 'Pescador' }),
    ],
    items: [{ x: 37, y: 25, item: 'ultraesfera', id: 'rp_item0' }],
  },
};

// ---------------------------------------------------------------- sala de turbinas
// Tres zonas sobre el canal de fuga, separadas por dos fosos de turbina abiertos. Desde la entrada (sur) se cruza el canal
// con la grúa A, el primer foso con la B y el segundo con la C; la D vuelve del medio a la entrada.
export const R1_W = 28, R1_H = 17;
export const R1_CRANES: Crane[] = [
  { path: [[6, 11], [6, 10], [6, 9], [6, 8]], panels: [[5, 11, 0], [5, 8, 1]] },
  { path: [[11, 6], [12, 6], [13, 6]], panels: [[11, 5, 0], [13, 5, 1]] },
  { path: [[19, 6], [20, 6], [21, 6]], panels: [[19, 5, 0], [21, 5, 1]] },
  { path: [[16, 8], [16, 9], [16, 10], [16, 11]], panels: [[17, 8, 0], [17, 11, 1]] },
];
/** Dónde espera cada plataforma al entrar: A y B del otro lado (hay que llamarlas), C y D listas. */
const R1_START: (0 | 1)[] = [1, 1, 0, 1];
export const R1_STAIRS = { x: 25, y: 1 };
function salaTurbinas() {
  const g = grid(R1_W, R1_H, 'x');
  fill(g, 1, 1, R1_W - 2, R1_H - 2, 'Y');
  fill(g, 1, 9, R1_W - 2, 10, 'պ');                 // canal de fuga
  fill(g, 1, 11, R1_W - 2, 11, 'ռ'); fill(g, 1, 8, R1_W - 2, 8, 'ռ'); // barandas a los dos lados del canal
  fill(g, 12, 1, 12, 8, 'յ'); fill(g, 20, 1, 20, 8, 'յ'); // fosos de turbina abiertos
  // generadores (2x2) con su tubería forzada que baja del muro
  for (const [x, y] of [[2, 2], [7, 2], [15, 2], [23, 4]]) { g[y][x] = 'կ'; g[y][x + 1] = 'հ'; g[y + 1][x] = 'ձ'; g[y + 1][x + 1] = 'ղ'; }
  for (const x of [2, 7, 15, 23]) g[0][x] = 'ճ';
  for (const x of [5, 13, 14, 18]) g[0][x] = 'տ';
  // tableros de control
  for (const [x, y] of [[1, 15], [2, 15], [25, 15], [26, 15], [10, 1], [18, 1], [26, 7]]) g[y][x] = 'մ';
  R1_CRANES.forEach((c, i) => {
    c.path.forEach(([x, y], k) => { if (k === 0 || k === c.path.length - 1) g[y][x] = (k === 0 ? 0 : 1) === R1_START[i] ? CRANE_DOCK : CRANE_EMPTY; });
    for (const [x, y] of c.panels) g[y][x] = CRANE_PANEL;
  });
  g[R1_STAIRS.y][R1_STAIRS.x] = 'Ӻ';
  g[R1_H - 1][13] = 'm'; g[R1_H - 1][14] = 'm';
  return rows(g);
}

// ---------------------------------------------------------------- galería de inspección y sala de control
function salaControl() {
  const g = grid(22, 12, 'x');
  fill(g, 1, 8, 20, 10, 'Y');   // galería de inspección
  fill(g, 1, 1, 7, 6, 'Y');     // sala de compuertas
  fill(g, 9, 1, 20, 6, 'Y');    // sala de control
  g[7][4] = 'Y'; g[7][14] = 'Y'; // los dos pasos desde la galería
  for (let x = 10; x <= 19; x++) g[0][x] = 'տ';
  for (const x of [11, 12, 13, 17, 18, 19]) g[3][x] = 'վ';
  for (const [x, y] of [[1, 1], [2, 1], [6, 1], [7, 1], [9, 6], [20, 1]]) g[y][x] = 'մ';
  g[11][2] = 'm'; g[11][3] = 'm';
  return rows(g);
}

const LV = (a: number): [number, number] => [a, a + 1];
export const REPRESA_INTERIOR: Record<string, any> = {
  represa_1: room(salaTurbinas(), {
    name: 'Represa: sala de turbinas', music: 'cave', theme: 'represa',
    exitTo: { map: 'represa_ext', x: EXT_PORTAL.x, y: EXT_PORTAL.y + 1 },
    warps: [{ x: R1_STAIRS.x, y: R1_STAIRS.y, to: 'represa_2', tx: 2, ty: 10 }],
    cranes: R1_CRANES,
    npcs: [
      npc(24, 13, 'obrero', ['Nos encerraron acá abajo cuando entraron. La grúa puente corre por arriba del canal y de los fosos.', 'Con la botonera llamás la plataforma; te parás arriba y la grúa te cruza al otro lado.'], { dir: 'left', name: 'Operario de turno', cond: (f) => !f.represa_clear }),
      npc(24, 13, 'obrero', ['Las cuatro turbinas vuelven a dar luz al litoral.', 'La grúa quedó andando: con la botonera la llamás y te cruza.'], { dir: 'left', name: 'Operario de turno', cond: (f) => f.represa_clear }),
      grunt({ x: 9, y: 13 }, 'rp_g1', LV(45), 'La represa es nuestra.', 'No puede ser.', 'Garúa está más arriba.', { dir: 'left', sight: 3 }),
      tr({ x: 2, y: 6, dir: 'right' }, 'clerk', 'rp_t1', 'Ing. Ferrari', 'Técnico PP', ['electrico', 'agua'], LV(45), ['Las turbinas son mi trabajo.', 'Me corté la luz.', 'La energía mueve las torres de niebla.'], { sight: 3 }),
      grunt({ x: 14, y: 1 }, 'rp_g2', LV(46), 'Volvé afuera.', 'Perdí.', 'Pasá nomás.', { dir: 'down', sight: 4 }),
      grunt({ x: 22, y: 2 }, 'rp_g3', LV(46), 'La escalera de la sala de control la cuido yo.', 'Me ganaste.', 'Garúa no perdona a los que pierden.', { dir: 'right', sight: 3 }),
    ],
    items: [{ x: 1, y: 1, item: 'ultraesfera', id: 'rp_item1' }, { x: 19, y: 1, item: 'alfajor_triple', id: 'rp_item2' }],
  }),
  represa_2: room(salaControl(), {
    name: 'Represa: sala de control', music: 'cave', theme: 'represa',
    exitTo: { map: 'represa_1', x: R1_STAIRS.x, y: R1_STAIRS.y + 1 },
    npcs: [
      grunt({ x: 9, y: 9 }, 'rp_g4', LV(46), 'Esta galería pasa por adentro del muro. No tiene salida para vos.', 'Uh.', 'La sala de control está al fondo, a la derecha.', { dir: 'left', sight: 4 }),
      tr({ x: 19, y: 6, dir: 'left' }, 'clerk', 'rp_t2', 'Ing. Acosta', 'Técnica PP', ['electrico', 'psiquico'], LV(46), ['Desde este tablero se abren las compuertas del vertedero.', 'Se me cayó el sistema.', 'Garúa decide cuánta agua pasa y para quién.'], { sight: 3 }),
      { x: 15, y: 2, look: 'garua', dir: 'down', id: 'garua2', cond: (f) => !f.represa_clear, script: 'garua2' },
    ],
    items: [{ x: 1, y: 6, item: 'alfajor_triple', id: 'rp_item3' }],
  }),
};

/** Salto: la boca de la galería del acceso (el bloque «represa» del plano de la ciudad) lleva a represa_ext y el portón
 *  de represa_ext vuelve a ese mismo lugar. Se llama después de los arreglos del editor, con la ciudad ya armada. */
export function linkRepresa(salto: any, ext: any) {
  let k = 0, door: { x: number; y: number } | null = null;
  const at = (salto.doors ?? []).findIndex((d: any) => (typeof d === 'string' ? d : d.to) === 'represa_ext');
  if (at < 0) return;
  salto.tiles.forEach((row: string, y: number) => [...row].forEach((c, x) => { if (c === 'D' && k++ === at) door = { x, y }; }));
  if (!door) return;
  const { x, y } = door;
  salto.tiles[y] = salto.tiles[y].slice(0, x) + 'ց' + salto.tiles[y].slice(x + 1);
  salto.doors.splice(at, 1);
  (salto.warps ??= []).push({ x, y, to: 'represa_ext', tx: ext.entry.x, ty: ext.entry.y, sfx: 'door' });
  ext.warps.push({ x: EXT_GATE.x, y: EXT_GATE.y, to: 'salto', tx: x, ty: y + 1, dir: 'down', sfx: 'door' });
  (ext.warps as any[]).push({ x: EXT_PORTAL.x, y: EXT_PORTAL.y, to: 'represa_1', tx: 13, ty: R1_H - 2, sfx: 'door' });
}
