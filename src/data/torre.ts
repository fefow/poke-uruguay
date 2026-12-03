// Torre de Niebla de Artigas: la antena del Equipo PP que tapa de niebla la ciudad y el río Cuareim. Tres plantas:
//  - planta baja, la sala de compresores: máquinas y tanques de niebla, y los cajones de geodas de la cantera que el PP
//    usa para cargar los compresores;
//  Entre piso y piso no hay puertas: escaleras de dos tramos con descanso (data/stairs.ts) que se suben caminando, cada
//  una en otro lugar (arriba a la izquierda, abajo a la derecha), y arriba se llega por el hueco de la bajada.
//  - la sala de difusores: tres difusores soplan niebla espesa y casi no se ve nada. Cada uno se cierra con su válvula
//    (queda cerrado para siempre: es una flag de historia) y la niebla de la sala afloja; con los tres cerrados se deshace
//    la cortina de niebla que tapa la escalera. En la niebla los reclutas tampoco ven lejos;
//  - la cima: la sala de control del transmisor, con racks y escritorios, y Bruma esperando delante del núcleo con
//    la baliza. Al vencerla la baliza se apaga (torre_clear).
// Al liberarla vuelven los mineros de la cooperativa a buscar sus geodas.
import type { MapDef } from '../types.ts';
import { room } from './map-kit.ts';
import { tr, grunt } from './maps-act2.ts';
import { applyPuzzle, type Puzzle } from './gym-puzzles.ts';
import { staircase, stairwell } from './stairs.ts';

const grid = (w: number, h: number, c = 'x') => Array.from({ length: h }, () => Array(w).fill(c));
const fill = (g: string[][], x1: number, y1: number, x2: number, y2: number, c: string) => { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) g[y][x] = c; };
const rows = (g: string[][]) => g.map((r) => r.join(''));

export const EMITTER_ON = 'Ⴊ', EMITTER_OFF = 'Ⴋ', FOG_CURTAIN = 'Ⴌ';
const PP = (f) => !f.torre_clear;
const BACK = (f) => !!f.torre_clear;
const npc = (x: number, y: number, look: string, name: string, text: string[], dir = 'down', cond = BACK) => ({ x, y, look, name, text, dir, cond });
const G = (id: string, x: number, y: number, dir: string, lv: [number, number], intro: string, lose: string, after: string, sight = 4) =>
  grunt({ x, y, dir }, id, lv, intro, lose, after, { dir, sight, gate: true, cond: PP });

/** Planta baja: la puerta de la calle abajo, en el medio; una barrera de compresores y tanques parte la sala y solo deja
 *  pasar por la derecha, junto a la recepción; la escalera sube arriba a la izquierda: un tramo hacia el oeste, el
 *  descanso, y otro tramo hacia el fondo hasta la boca. */
export const STAIRS_1 = (g: string[][]) => staircase(g, 7, 3, [['w', 3], ['n', 2]]);
const PLAN_1 = (() => {
  const g = grid(20, 12);
  fill(g, 1, 1, 18, 10, 'Y');
  for (const x of [8, 12, 16]) g[0][x] = 'Ⴎ';
  g[0][10] = 'X'; g[0][14] = 'X';
  const st = STAIRS_1(g);
  // barrera: compresores y tanques de punta a punta, con el paso a la derecha (x 16-17)
  fill(g, 1, 6, 15, 6, 'Ӹ'); for (const x of [1, 5, 10, 15]) g[6][x] = 'Ⴍ'; g[6][18] = 'Ⴍ';
  // arriba: compresores sueltos, tanques y los cajones de geodas junto a la escalera
  fill(g, 9, 2, 11, 2, 'Ӹ'); g[2][14] = 'Ⴍ'; g[2][16] = 'Ⴍ'; g[4][14] = 'Ⴍ'; g[4][15] = 'Ⴍ';
  g[5][1] = 'Э'; g[5][2] = 'Э'; g[1][1] = 'Э';
  // abajo: la recepción del PP y la alfombra de la puerta
  fill(g, 12, 8, 15, 8, 'n');
  fill(g, 9, 7, 10, 10, 'A');
  g[11][9] = 'm'; g[11][10] = 'm';
  return { rows: rows(g), st };
})();

/** Sala de difusores: tres naves separadas por hileras de tanques. Se llega por la bajada arriba a la izquierda; la nave
 *  del medio se cruza por abajo y la de la derecha por arriba; la escalera sube abajo a la derecha (un tramo hacia el
 *  este, el descanso y otro hacia el fondo) y su pie queda tapado por la cortina de niebla. */
export const STAIRS_2 = (g: string[][]) => staircase(g, 16, 12, [['e', 3], ['n', 2]]);
export const FOG_PUZZLE: Puzzle = {
  gates: [{ id: 'cortina', tiles: [[15, 12]], closed: FOG_CURTAIN, open: 'Y', allLevers: ['tw_e1', 'tw_e2', 'tw_e3'] }],
  levers: [
    { id: 'tw_e1', x: 2, y: 9, flips: [], chars: [EMITTER_ON, EMITTER_OFF] },
    { id: 'tw_e2', x: 11, y: 11, flips: [], chars: [EMITTER_ON, EMITTER_OFF] },
    { id: 'tw_e3', x: 20, y: 3, flips: [], chars: [EMITTER_ON, EMITTER_OFF] },
  ],
  goal: [15, 12],
  keep: true,
  use: ['Cerraste la válvula del difusor. Deja de soplar y la niebla de la sala afloja.', 'La válvula está trabada: el difusor quedó cerrado.'],
  openFlag: 'torre_clear',
};
const PLAN_2 = (() => {
  const g = grid(22, 14);
  fill(g, 1, 1, 20, 12, 'Y');
  for (const x of [5, 10, 16]) g[0][x] = 'Ⴎ';
  g[0][8] = 'X'; g[0][13] = 'X'; g[0][18] = 'X';
  const down = stairwell(g, 2, 1, 'n');
  // hileras de tanques: izquierda | medio (paso abajo, y = 11) y medio | derecha (paso arriba, y = 2)
  for (let y = 1; y <= 12; y++) g[y][7] = 'Ⴍ'; g[11][7] = 'Y';
  for (let y = 1; y <= 12; y++) g[y][14] = 'Ⴍ'; g[2][14] = 'Y';
  // nave izquierda: compresores con un hueco y cajones
  fill(g, 1, 5, 5, 5, 'Ӹ'); g[5][3] = 'Y'; g[8][5] = 'Э'; g[11][2] = 'Э';
  // nave del medio: compresores que obligan a zigzaguear
  fill(g, 8, 4, 11, 4, 'Ӹ'); fill(g, 10, 8, 13, 8, 'Ӹ'); g[6][9] = 'Ⴍ'; g[10][9] = 'Э';
  // nave derecha: una fila de compresores (paso a la derecha) y la escalera abajo
  fill(g, 15, 6, 18, 6, 'Ӹ');
  const st = STAIRS_2(g);
  const t = rows(g);
  applyPuzzle(t, FOG_PUZZLE, { on: new Set(), steps: 0, beaten: () => false });
  return { rows: t, st, down };
})();

/** Piso 3, la cima: la sala de control del transmisor (racks y escritorios) y, al fondo, el núcleo con la baliza.
 *  Se llega por la bajada abajo a la derecha; la alfombra va hasta Bruma, que espera delante del núcleo. */
const PLAN_3 = (() => {
  const g = grid(18, 11);
  fill(g, 1, 1, 16, 9, 'Y');
  for (const x of [3, 5, 12, 14]) g[0][x] = 'X';
  g[0][1] = 'Ⴎ'; g[0][16] = 'Ⴎ';
  g[1][8] = 'Ⴏ'; g[1][9] = 'Ⴏ'; g[1][7] = 'Ԯ'; g[1][10] = 'Ԯ';
  fill(g, 1, 1, 4, 1, 'Ԯ'); fill(g, 13, 1, 16, 1, 'Ԯ');
  fill(g, 8, 3, 9, 8, 'A'); fill(g, 10, 8, 14, 8, 'A');   // alfombra de la bajada al núcleo
  // racks en hilera que separan la llegada del resto de la sala (paso por la alfombra)
  fill(g, 11, 5, 16, 5, 'Ԯ');
  fill(g, 2, 4, 4, 4, 'ӹ'); fill(g, 2, 7, 4, 7, 'ӹ'); fill(g, 12, 3, 14, 3, 'ӹ');
  g[7][16] = 'Ⴍ'; g[6][16] = 'Ⴍ'; g[6][11] = 'Э';
  const down = stairwell(g, 15, 9, 's');
  return { rows: rows(g), down };
})();

const LV: [number, number][] = [[40, 41], [40, 41], [41, 42], [41, 42], [42, 42], [42, 43], [42, 43], [43, 43]];

export const TORRE: Record<string, MapDef> = {
  torre_1: room(PLAN_1.rows, {
    name: 'Torre de Niebla: compresores', music: 'cave', theme: 'torre',
    stairs: PLAN_1.st.cells,
    warps: [{ x: PLAN_1.st.top[0], y: PLAN_1.st.top[1], to: 'torre_2', tx: PLAN_2.down.arrive[0], ty: PLAN_2.down.arrive[1], dir: 'down', sfx: 'door' }],
    npcs: [
      G('tw_g1', 6, 8, 'right', LV[0], 'Esta torre es del Equipo PP. Media ciudad respira lo que sale de acá.', 'Qué mala suerte.', 'Los compresores mandan la niebla arriba, a los difusores.'),
      G('tw_g2', 12, 9, 'left', LV[1], 'Recepción cerrada. Las visitas, por la ventana.', 'Estoy acabado.', 'Arriba no se ve nada. Ni nosotros vemos.'),
      G('tw_g3', 11, 3, 'left', LV[2], 'La escalera no es para curiosos.', 'Pasá, pasá.', 'Si subís, cerrá los difusores. Si podés encontrarlos.', 3),
      { x: 3, y: 8, look: 'obrero', dir: 'up', name: 'Minero', cond: PP, text: ['Me trajeron de la cantera para cargar geodas en los compresores. Dicen que las amatistas afinan la niebla.', 'Arriba están los difusores. Cuando soplan, no se ve ni la mano propia.'] },
      npc(3, 8, 'obrero', 'Minero de la cooperativa', ['Venimos a buscar las geodas que se llevaron. Estaban metidas en los compresores, como si fueran carbón.', 'La cooperativa va a desarmar esta torre pieza por pieza.'], 'up'),
      npc(13, 4, 'gaucho', 'Minero de la cooperativa', ['Mirá estos cajones. Las mejores amatistas de la cantera, usadas para echar humo.'], 'left'),
    ],
    items: [{ x: 1, y: 9, item: 'mate_dulce', id: 'tw_item1' }],
  }),
  torre_2: room(PLAN_2.rows, {
    name: 'Torre de Niebla: sala de difusores', music: 'cave', theme: 'torre',
    stairs: PLAN_2.st.cells,
    warps: [
      { x: PLAN_2.down.at[0], y: PLAN_2.down.at[1], to: 'torre_1', tx: PLAN_1.st.last[0], ty: PLAN_1.st.last[1], dir: 'down', sfx: 'door' },
      { x: PLAN_2.st.top[0], y: PLAN_2.st.top[1], to: 'torre_3', tx: PLAN_3.down.arrive[0], ty: PLAN_3.down.arrive[1], dir: 'up', sfx: 'door' },
    ],
    puzzle: FOG_PUZZLE,
    fogRoom: true,
    flagTiles: FOG_PUZZLE.levers.map((l) => ({ flag: 'torre_clear', x: l.x, y: l.y, ch: EMITTER_OFF })),
    npcs: [
      G('tw_g4', 4, 3, 'left', LV[3], '¿Quién anda ahí? No veo nada.', 'Ni te vi venir.', 'Hay tres difusores en la sala. Cada uno tiene su válvula.', 3),
      G('tw_g5', 11, 6, 'down', LV[4], 'En esta niebla te escucho antes de verte.', 'Me perdí en mi propia niebla.', 'Con los tres difusores cerrados se levanta la cortina de la escalera.', 3),
      { ...tr({ x: 17, y: 9, dir: 'left' }, 'clerk', 'tw_t1', 'Dr. Salazar', 'Técnico PP', ['electrico', 'veneno'], LV[5], ['Yo diseñé los difusores. Ni yo me animo a cruzar la sala sin mapa.', 'Mis cálculos fallaron.', 'Dr. Díaz nos dio los planos. Decía que era un estudio del clima.'], { sight: 3 }), gate: true, cond: PP },
    ],
    items: [{ x: 1, y: 12, item: 'alfajor_triple', id: 'tw_item2' }],
  }),
  torre_3: room(PLAN_3.rows, {
    name: 'Torre de Niebla: cima', music: 'cave', theme: 'torre',
    warps: [{ x: PLAN_3.down.at[0], y: PLAN_3.down.at[1], to: 'torre_2', tx: PLAN_2.st.last[0], ty: PLAN_2.st.last[1], dir: 'down', sfx: 'door' }],
    flagTiles: [{ flag: 'torre_clear', x: 8, y: 1, ch: 'Ⴐ' }, { flag: 'torre_clear', x: 9, y: 1, ch: 'Ⴐ' }],
    npcs: [
      G('tw_g6', 11, 8, 'right', LV[6], 'Desde estos racks se manda la niebla a toda la frontera. Bruma no quiere visitas.', 'Se me cortó la señal.', 'Ella te está esperando desde que entraste.', 4),
      { x: 8, y: 3, look: 'bruma', dir: 'down', id: 'bruma2', cond: PP, script: 'bruma2' },
      npc(13, 6, 'clerk', 'Técnica de la cooperativa', ['Estoy apagando los racks uno por uno. Mandaban la señal de los difusores a cada máquina de la zona.'], 'up'),
    ],
  }),
};
