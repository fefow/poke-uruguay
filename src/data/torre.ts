// Torre de Niebla de Artigas: la antena del Equipo PP que tapa de niebla la ciudad y el río Cuareim. Cuatro plantas:
//  - planta baja, la sala de compresores: máquinas y tanques de niebla, y los cajones de geodas de la cantera que el PP
//    usa para cargar los compresores;
//  - la sala de difusores: tres difusores soplan niebla espesa y casi no se ve nada. Cada uno se cierra con su válvula
//    (queda cerrado para siempre: es una flag de historia) y la niebla de la sala afloja; con los tres cerrados se deshace
//    la cortina de niebla que tapa la escalera. En la niebla los reclutas tampoco ven lejos;
//  - la sala de control del transmisor: racks y escritorios, y el último recluta cuida la escalera a la cima;
//  - la cima, el despacho de Bruma junto al núcleo del transmisor. Al vencerla la baliza se apaga (torre_clear).
// Al liberarla vuelven los mineros de la cooperativa a buscar sus geodas.
import type { MapDef } from '../types.ts';
import { room } from './map-kit.ts';
import { tr, grunt } from './maps-act2.ts';
import { applyPuzzle, type Puzzle } from './gym-puzzles.ts';

const grid = (w: number, h: number, c = 'x') => Array.from({ length: h }, () => Array(w).fill(c));
const fill = (g: string[][], x1: number, y1: number, x2: number, y2: number, c: string) => { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) g[y][x] = c; };
const rows = (g: string[][]) => g.map((r) => r.join(''));

export const EMITTER_ON = 'Ⴊ', EMITTER_OFF = 'Ⴋ', FOG_CURTAIN = 'Ⴌ';
const PP = (f) => !f.torre_clear;
const BACK = (f) => !!f.torre_clear;
const npc = (x: number, y: number, look: string, name: string, text: string[], dir = 'down', cond = BACK) => ({ x, y, look, name, text, dir, cond });
const G = (id: string, x: number, y: number, dir: string, lv: [number, number], intro: string, lose: string, after: string, sight = 4) =>
  grunt({ x, y, dir }, id, lv, intro, lose, after, { dir, sight, gate: true, cond: PP });

/** Planta baja: compresores y tanques; la recepción del PP junto a la puerta y la escalera al fondo a la derecha. */
const COMPRESORES = (() => {
  const g = grid(20, 12);
  fill(g, 1, 1, 18, 10, 'Y');
  for (const x of [2, 5, 9, 13]) g[0][x] = 'Ⴎ';
  g[0][7] = 'X'; g[0][11] = 'X'; g[0][17] = 'Ӻ';
  g[2][2] = 'Ⴍ'; g[2][4] = 'Ⴍ'; fill(g, 8, 2, 10, 2, 'Ӹ'); g[2][14] = 'Ⴍ';
  fill(g, 8, 5, 10, 5, 'Ӹ'); g[5][2] = 'Э'; g[5][3] = 'Э'; g[6][2] = 'Э'; g[5][14] = 'Ⴍ'; g[5][16] = 'Ⴍ';
  fill(g, 13, 8, 16, 8, 'n');                        // mostrador de la recepción del PP
  fill(g, 9, 6, 10, 10, 'A');                        // alfombra violeta de la puerta
  g[11][9] = 'm'; g[11][10] = 'm';
  return rows(g);
})();

/** Sala de difusores: tres zonas unidas por pasos entre tanques; la escalera está en un nicho tapado por la cortina. */
export const STAIRS_2: [number, number] = [20, 0];
export const FOG_PUZZLE: Puzzle = {
  gates: [{ id: 'cortina', tiles: [[20, 2]], closed: FOG_CURTAIN, open: 'Y', allLevers: ['tw_e1', 'tw_e2', 'tw_e3'] }],
  levers: [
    { id: 'tw_e1', x: 2, y: 2, flips: [], chars: [EMITTER_ON, EMITTER_OFF] },
    { id: 'tw_e2', x: 11, y: 4, flips: [], chars: [EMITTER_ON, EMITTER_OFF] },
    { id: 'tw_e3', x: 19, y: 11, flips: [], chars: [EMITTER_ON, EMITTER_OFF] },
  ],
  goal: [20, 1],
  keep: true,
  use: ['Cerraste la válvula del difusor. Deja de soplar y la niebla de la sala afloja.', 'La válvula está trabada: el difusor quedó cerrado.'],
  openFlag: 'torre_clear',
};
const DIFUSORES = (() => {
  const g = grid(22, 14);
  fill(g, 1, 1, 20, 12, 'Y');
  for (const x of [3, 8, 14]) g[0][x] = 'Ⴎ';
  g[0][5] = 'X'; g[0][11] = 'X'; g[0][17] = 'X'; g[0][20] = 'Ӻ';
  g[1][19] = 'x'; g[2][19] = 'x';                    // el nicho de la escalera
  // fila de tanques que separa el corredor de abajo (paso en x=4)
  fill(g, 1, 8, 14, 8, 'Ⴍ'); g[8][4] = 'Y';
  // tabiques de tanques: izquierda | centro (paso en y=6) y centro | derecha (paso abajo, en y=10)
  for (let y = 1; y <= 7; y++) g[y][7] = 'Ⴍ'; g[6][7] = 'Y';
  for (let y = 1; y <= 12; y++) g[y][15] = 'Ⴍ'; g[10][15] = 'Y';
  // zona izquierda: compresores
  fill(g, 2, 5, 4, 5, 'Ӹ');
  // zona central: tanques sueltos y compresores
  g[2][9] = 'Ⴍ'; g[2][10] = 'Ⴍ'; g[6][12] = 'Ⴍ'; g[6][13] = 'Ⴍ'; g[5][9] = 'Ӹ'; g[5][10] = 'Ӹ';
  // zona derecha: serpentina hasta el nicho
  fill(g, 16, 5, 19, 5, 'Ӹ'); fill(g, 17, 8, 20, 8, 'Ⴍ');
  // corredor de abajo: cajones de geodas
  g[11][8] = 'Э'; g[11][9] = 'Э'; g[10][12] = 'Э';
  g[13][2] = 'm'; g[13][3] = 'm';
  const t = rows(g);
  applyPuzzle(t, FOG_PUZZLE, { on: new Set(), steps: 0, beaten: () => false });
  return t;
})();

/** Sala de control del transmisor: racks contra la pared, escritorios y la escalera a la cima. */
const CONTROL = (() => {
  const g = grid(18, 11);
  fill(g, 1, 1, 16, 9, 'Y');
  g[0][3] = 'X'; g[0][7] = 'X'; g[0][11] = 'X'; g[0][15] = 'Ӻ'; g[0][1] = 'Ⴎ'; g[0][13] = 'Ⴎ';
  fill(g, 2, 1, 6, 1, 'Ԯ'); fill(g, 9, 1, 11, 1, 'Ԯ');
  fill(g, 3, 4, 5, 4, 'ӹ'); fill(g, 10, 4, 12, 4, 'ӹ'); fill(g, 3, 7, 5, 7, 'ӹ');
  g[6][14] = 'Ⴍ'; g[7][14] = 'Ⴍ';
  g[10][2] = 'm'; g[10][3] = 'm';
  return rows(g);
})();

/** La cima: el núcleo del transmisor con su baliza, ventanales y el escritorio de Bruma. */
const CIMA = (() => {
  const g = grid(14, 10);
  fill(g, 1, 1, 12, 8, 'Y');
  for (const x of [2, 4, 9, 11]) g[0][x] = 'X';
  g[1][6] = 'Ⴏ'; g[1][7] = 'Ⴏ'; g[1][5] = 'Ԯ'; g[1][8] = 'Ԯ';
  fill(g, 6, 3, 7, 8, 'A');
  g[3][2] = 'ӹ'; g[3][3] = 'ӹ'; g[1][1] = 'Ⴍ'; g[1][12] = 'Ⴍ'; g[6][11] = 'Э';
  g[9][6] = 'm'; g[9][7] = 'm';
  return rows(g);
})();

const LV: [number, number][] = [[40, 41], [40, 41], [41, 42], [41, 42], [42, 42], [42, 43], [42, 43], [43, 43]];

export const TORRE: Record<string, MapDef> = {
  torre_1: room(COMPRESORES, {
    name: 'Torre de Niebla: compresores', music: 'cave', theme: 'torre',
    warps: [{ x: 17, y: 0, to: 'torre_2', tx: 2, ty: 12 }],
    npcs: [
      G('tw_g1', 6, 4, 'right', LV[0], 'Esta torre es del Equipo PP. Media ciudad respira lo que sale de acá.', 'Qué mala suerte.', 'Los compresores mandan la niebla arriba, a los difusores.'),
      G('tw_g2', 12, 9, 'left', LV[1], 'Recepción cerrada. Las visitas, por la ventana.', 'Estoy acabado.', 'Arriba no se ve nada. Ni nosotros vemos.'),
      G('tw_g3', 16, 1, 'right', LV[2], 'La escalera no es para curiosos.', 'Pasá, pasá.', 'Si subís, cerrá los difusores. Si podés encontrarlos.', 1),
      { x: 3, y: 8, look: 'obrero', dir: 'up', name: 'Minero', cond: PP, text: ['Me trajeron de la cantera para cargar geodas en los compresores. Dicen que las amatistas afinan la niebla.', 'Arriba están los difusores. Cuando soplan, no se ve ni la mano propia.'] },
      npc(3, 8, 'obrero', 'Minero de la cooperativa', ['Venimos a buscar las geodas que se llevaron. Estaban metidas en los compresores, como si fueran carbón.', 'La cooperativa va a desarmar esta torre pieza por pieza.'], 'up'),
      npc(13, 4, 'gaucho', 'Minero de la cooperativa', ['Mirá estos cajones. Las mejores amatistas de la cantera, usadas para echar humo.'], 'left'),
    ],
    items: [{ x: 1, y: 9, item: 'mate_dulce', id: 'tw_item1' }],
  }),
  torre_2: room(DIFUSORES, {
    name: 'Torre de Niebla: sala de difusores', music: 'cave', theme: 'torre',
    exitTo: { map: 'torre_1', x: 17, y: 1 },
    warps: [{ x: STAIRS_2[0], y: STAIRS_2[1], to: 'torre_3', tx: 2, ty: 9 }],
    puzzle: FOG_PUZZLE,
    fogRoom: true,
    flagTiles: FOG_PUZZLE.levers.map((l) => ({ flag: 'torre_clear', x: l.x, y: l.y, ch: EMITTER_OFF })),
    npcs: [
      G('tw_g4', 5, 2, 'left', LV[3], '¿Quién anda ahí? No veo nada.', 'Ni te vi venir.', 'Hay tres difusores en la sala. Cada uno tiene su válvula.', 3),
      G('tw_g5', 13, 3, 'down', LV[4], 'En esta niebla te escucho antes de verte.', 'Me perdí en mi propia niebla.', 'Con los tres difusores cerrados se levanta la cortina de la escalera.', 3),
      { ...tr({ x: 18, y: 10, dir: 'left' }, 'clerk', 'tw_t1', 'Dr. Salazar', 'Técnico PP', ['electrico', 'veneno'], LV[5], ['Yo diseñé los difusores. Ni yo me animo a cruzar la sala sin mapa.', 'Mis cálculos fallaron.', 'Dr. Díaz nos dio los planos. Decía que era un estudio del clima.'], { sight: 3 }), gate: true, cond: PP },
    ],
    items: [{ x: 1, y: 7, item: 'alfajor_triple', id: 'tw_item2' }],
  }),
  torre_3: room(CONTROL, {
    name: 'Torre de Niebla: control del transmisor', music: 'cave', theme: 'torre',
    exitTo: { map: 'torre_2', x: 20, y: 1 },
    warps: [{ x: 15, y: 0, to: 'torre_4', tx: 6, ty: 8 }],
    npcs: [
      G('tw_g6', 8, 7, 'left', LV[6], 'Desde estos racks se manda la niebla a toda la frontera.', 'Se me cortó la señal.', 'Bruma está en la cima, junto al transmisor.'),
      G('tw_g7', 15, 1, 'down', LV[7], 'Soy el último antes de la cima. Bruma no quiere visitas.', 'Bueno, se terminó.', 'Subí. Ella te está esperando desde que entraste.', 3),
      npc(10, 6, 'clerk', 'Técnica de la cooperativa', ['Estoy apagando los racks uno por uno. Mandaban la señal de los difusores a cada máquina de la zona.'], 'up'),
    ],
  }),
  torre_4: room(CIMA, {
    name: 'Torre de Niebla: cima', music: 'cave', theme: 'torre',
    exitTo: { map: 'torre_3', x: 15, y: 1 },
    flagTiles: [{ flag: 'torre_clear', x: 6, y: 1, ch: 'Ⴐ' }, { flag: 'torre_clear', x: 7, y: 1, ch: 'Ⴐ' }],
    npcs: [{ x: 6, y: 3, look: 'bruma', dir: 'down', id: 'bruma2', cond: PP, script: 'bruma2' }],
  }),
};
