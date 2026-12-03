// Radio de Salto, tomada por el Equipo PP (misión de EVENTS.radio en story.ts). Cuatro plantas:
//  - planta baja: recepción con la alfombra roja y, pasando el tabique, la discoteca con sus estantes de discos;
//  - primer piso: los estudios. Cada estudio tiene vidrio hacia su sala de control y una puerta acolchada que no se abre
//    mientras su luz de «al aire» está prendida. Las consolas de los controles pasan el aire de un estudio a otro: la del
//    control 1 cambia los estudios B y C, la del control 2 (detrás del estudio B) libera el estudio A, donde está la escalera.
//    Nadie queda encerrado: la puerta del estudio B solo la mueve la consola de afuera.
//  - segundo piso: la redacción, con el rack del transmisor. El último recluta cuida la puerta de la dirección y, al perder,
//    entrega la llave;
//  - la dirección: la Locutora Cáceres espera sentada en el escritorio del director desde el principio.
// Al liberar la radio vuelven el director (que entrega la MT) y los trabajadores; los reclutas ya no están.
import type { MapDef } from '../types.ts';
import { room } from './map-kit.ts';
import { mirrorRoom } from './mirror.ts';
import { tr, grunt } from './maps-act2.ts';
import { applyPuzzle, type Puzzle } from './gym-puzzles.ts';

const grid = (w: number, h: number, c = 'x') => Array.from({ length: h }, () => Array(w).fill(c));
const fill = (g: string[][], x1: number, y1: number, x2: number, y2: number, c: string) => { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) g[y][x] = c; };
const rows = (g: string[][]) => g.map((r) => r.join(''));

const PP = (f) => !f.radio_clear;
const BACK = (f) => !!f.radio_clear;
const npc = (x: number, y: number, look: string, name: string, text: string[], dir = 'down', cond = BACK) => ({ x, y, look, name, text, dir, cond });
const G = (id: string, x: number, y: number, dir: string, lv: [number, number], intro: string, lose: string, after: string, sight = 4, extra: any = {}) =>
  ({ ...grunt({ x, y, dir }, id, lv, intro, lose, after, { dir, sight, gate: true, cond: PP }), ...extra });

/** Planta baja: recepción (izquierda en el plano; el juego la espeja) y discoteca, unidas por una abertura en el tabique. */
const BAJA = (() => {
  const g = grid(22, 12);
  fill(g, 1, 1, 20, 10, 'Y');
  for (let y = 1; y <= 10; y++) g[y][10] = 'x';
  g[8][10] = 'Y'; g[9][10] = 'Y';
  g[0][2] = 'X'; g[0][8] = 'X'; g[0][5] = 'Ԭ'; g[0][13] = 'X'; g[0][17] = 'X';
  fill(g, 3, 3, 7, 3, 'n');            // mostrador de la recepción
  fill(g, 4, 4, 5, 10, 'A');           // alfombra roja de la puerta al mostrador
  g[1][1] = 'N'; g[1][9] = 'N'; g[3][1] = 'Կ'; // macetas y la radio antigua de la casa
  for (const y of [6, 7, 8]) g[y][1] = 'Ը'; // sillas de espera
  fill(g, 11, 3, 18, 3, 'ԫ');          // estantes de discos: se pasa por la derecha...
  fill(g, 13, 6, 20, 6, 'ԫ');          // ...y por la izquierda
  fill(g, 18, 10, 20, 10, 'Ԧ');        // la bandeja de los discos
  g[0][20] = 'Ӻ';
  g[11][4] = 'm'; g[11][5] = 'm';
  return rows(g);
})();

/** Primer piso: control 1, estudio C, estudio B con el control 2 detrás, y el estudio A con la escalera. */
const STUDIO_GATES = { A: [20, 9], B: [15, 9], C: [9, 9] } as const;
export const RADIO_PUZZLE: Puzzle = {
  gates: (['A', 'B', 'C'] as const).map((id) => ({ id, tiles: [STUDIO_GATES[id] as [number, number]], closed: 'ԩ', open: 'Ԫ', ...(id === 'C' ? { init: 'open' as const } : {}) })),
  levers: [
    { id: 'k1', x: 3, y: 2, flips: ['B', 'C'], chars: ['Ԥ', 'ԥ'] },
    { id: 'k2', x: 15, y: 1, flips: ['A'], chars: ['Ԥ', 'ԥ'] },
  ],
  goal: [21, 1],
  use: ['Moviste el selector de la consola. Las luces de «al aire» cambian de estudio.', 'Volviste el selector a su lugar. Las luces de «al aire» cambian de estudio.'],
  openFlag: 'radio_clear',
};
const ESTUDIOS = (() => {
  const g = grid(24, 14);
  fill(g, 1, 10, 22, 12, 'Y');         // pasillo
  fill(g, 1, 1, 5, 8, 'Y');            // control 1
  for (let y = 2; y <= 7; y++) g[y][6] = 'Ԩ'; // vidrio del control 1 al estudio C
  fill(g, 7, 1, 11, 8, 'Y');           // estudio C
  fill(g, 13, 1, 17, 3, 'Y');          // control 2
  g[4][13] = 'Y'; for (let x = 14; x <= 17; x++) g[4][x] = 'Ԩ'; // vidrio del control 2 al estudio B
  fill(g, 13, 5, 17, 8, 'Y');          // estudio B
  fill(g, 19, 1, 22, 8, 'Y');          // estudio A
  for (let x = 7; x <= 11; x++) g[0][x] = 'ԭ';
  for (let x = 19; x <= 22; x++) g[0][x] = 'ԭ';
  g[0][9] = 'Ԭ'; g[0][2] = 'X'; g[0][14] = 'X'; g[0][16] = 'X';
  g[0][21] = 'Ӻ';
  g[9][3] = 'Y';                       // la puerta del control 1 no tiene llave
  g[9][8] = 'Ԭ'; g[9][14] = 'Ԭ'; g[9][21] = 'Ԭ';
  g[2][2] = 'Ԧ'; g[2][4] = 'Ԧ'; g[3][3] = 'Y'; g[1][1] = 'Ԯ'; g[1][5] = 'Ԯ';
  g[1][14] = 'Ԧ'; g[1][16] = 'Ԧ'; g[1][17] = 'Ԯ';
  g[4][9] = 'ԧ'; g[6][16] = 'ԧ'; g[4][20] = 'ԧ';
  g[8][7] = 'N'; g[8][22] = 'N'; g[12][22] = 'N';
  g[13][2] = 'm'; g[13][3] = 'm';
  const t = rows(g);
  applyPuzzle(t, RADIO_PUZZLE, { on: new Set(), steps: 0, beaten: () => false });
  return t;
})();

/** Segundo piso: la redacción, el rack del transmisor y la puerta de la dirección arriba a la izquierda. */
const REDACCION = (() => {
  const g = grid(22, 12);
  fill(g, 1, 1, 20, 10, 'Y');
  g[0][4] = 'ԯ'; g[0][9] = 'X'; g[0][13] = 'X'; g[0][17] = 'X';
  for (const y of [4, 7]) { fill(g, 6, y, 8, y, 'ӹ'); fill(g, 11, y, 13, y, 'ӹ'); }
  fill(g, 16, 4, 17, 4, 'ӹ');
  for (let y = 1; y <= 4; y++) g[y][20] = 'Ԯ';
  g[1][1] = 'N'; g[10][1] = 'N'; g[1][7] = 'P'; g[1][12] = 'P';
  g[11][19] = 'm'; g[11][20] = 'm';
  return rows(g);
})();

/** La dirección: el escritorio del director, sillas para las visitas, discos enmarcados y la radio antigua. */
const DIRECCION = (() => {
  const g = grid(14, 10);
  fill(g, 1, 1, 12, 8, 'Y');
  fill(g, 6, 4, 7, 8, 'A');
  fill(g, 5, 3, 8, 3, 'ӹ');
  g[0][3] = 'X'; g[0][10] = 'X'; g[0][6] = 'Ԭ';
  g[1][1] = 'ԫ'; g[1][2] = 'ԫ'; g[1][11] = 'B'; g[1][12] = 'B';
  g[5][5] = 'Ը'; g[5][8] = 'Ը';
  g[5][12] = 'Կ'; g[8][1] = 'N'; g[8][12] = 'N'; g[4][1] = 'Ԯ';
  g[9][6] = 'm'; g[9][7] = 'm';
  return rows(g);
})();

const LV: [number, number][] = [[45, 46], [45, 46], [45, 46], [46, 46], [46, 47], [46, 47], [46, 47], [47, 47]];

export const RADIO: Record<string, MapDef> = {
  // la planta baja se espeja: la recepción queda a la derecha y la escalera arriba a la izquierda
  radio_sal: mirrorRoom(room(BAJA, {
    name: 'Radio de Salto: recepción y discoteca', music: 'cave', theme: 'radio',
    warps: [{ x: 20, y: 0, to: 'radio_sal2', tx: 2, ty: 12 }],
    npcs: [
      G('rd_g1', 7, 7, 'left', LV[0], 'Esta radio ahora es del Equipo PP. La recepción está cerrada.', 'Se me cortó la señal.', 'Los estudios están arriba. Pasando la discoteca.'),
      G('rd_g2', 14, 4, 'left', LV[1], 'Ni se te ocurra tocar un disco.', 'Rayaste mi estrategia.', 'Acá ya no pasa música, solo nuestros boletines.'),
      G('rd_g3', 17, 1, 'right', LV[2], 'La escalera es solo para el personal de la radio. O sea, nosotros.', 'Fuera del aire.', 'Arriba las puertas de los estudios no se abren mientras están al aire.'),
      { x: 8, y: 9, look: 'oldman', dir: 'left', name: 'Oyente', cond: PP, text: ['Vine a pedir un tema para mi señora y me encontré con esto.', 'Desde que llegaron los de gris, el pronóstico dice «niebla» todos los días. Y afuera hay sol.'] },
      npc(5, 2, 'maestra', 'Recepcionista Silvia', ['¡Volvimos! Bienvenido a la Radio de Salto.', 'Los estudios están arriba y la dirección en el segundo piso. Pasá cuando quieras.']),
      npc(15, 8, 'boy', 'Programador Nicolás', ['Los del PP desordenaron toda la discoteca. Tangos con cumbias, folclore con rock.', 'Me va a llevar una semana ponerla en orden. Pero vale la pena.'], 'up'),
      npc(8, 9, 'oldman', 'Oyente', ['Hoy por fin pasaron mi tema. Y el pronóstico dijo sol. Como afuera.'], 'left'),
    ],
    items: [{ x: 20, y: 8, item: 'mate_dulce', id: 'rd_it1' }],
  })),
  radio_sal2: room(ESTUDIOS, {
    name: 'Radio de Salto: estudios', music: 'cave', theme: 'radio',
    exitTo: { map: 'radio_sal', x: 1, y: 1 }, // planta baja espejada: la escalera está arriba a la izquierda
    warps: [{ x: 21, y: 0, to: 'radio_sal3', tx: 19, ty: 10 }],
    puzzle: RADIO_PUZZLE,
    npcs: [
      G('rd_g4', 12, 11, 'left', LV[3], 'Los estudios están ocupados. Estamos al aire.', 'Corte comercial.', 'Si la luz de la puerta está prendida, el estudio está al aire y no se entra.'),
      { ...tr({ x: 10, y: 7, dir: 'left' }, 'clerk', 'rd_t1', 'Técnica Méndez', 'Técnica PP', ['psiquico', 'electrico'], LV[4], ['Calibro el transmisor para que llegue a todo el litoral.', 'Me saturaste la señal.', 'Las consolas de los controles deciden qué estudio sale al aire.'], { sight: 3 }), cond: PP },
      G('rd_g5', 13, 5, 'down', LV[5], 'Este estudio es mío mientras dure el programa.', 'Se terminó el programa.', 'Detrás de este estudio hay otro control.', 3),
      npc(2, 5, 'clerk', 'Operador Martín', ['Volví a mi consola. Desde acá decido qué estudio sale al aire.', 'Los del PP dejaban prendida la luz de los estudios para que nadie entrara.'], 'right'),
      npc(21, 5, 'maestra', 'Locutora Fernández', ['«Buenas tardes, Salto. Volvemos con el pronóstico de verdad: cielo despejado.»', 'Perdón, es la costumbre. Gracias por devolvernos el micrófono.'], 'left'),
      npc(16, 3, 'boy', 'Productor Joaquín', ['Desde este control se ve todo el estudio B. Los del PP grababan acá sus boletines de niebla.'], 'down'),
    ],
    items: [{ x: 8, y: 7, item: 'alfajor_triple', id: 'rd_it2' }],
  }),
  radio_sal3: room(REDACCION, {
    name: 'Radio de Salto: redacción', music: 'cave', theme: 'radio',
    exitTo: { map: 'radio_sal2', x: 21, y: 1 },
    warps: [{ x: 4, y: 0, to: 'radio_sal4', tx: 6, ty: 8, needs: 'llave_radio', unless: ['radio_clear', 'tr_rd_g8'], deny: 'La puerta de la dirección está cerrada con llave. Tiene una chapa: «Dirección».' }],
    npcs: [
      G('rd_g6', 15, 9, 'left', LV[5], 'En la redacción escribimos las noticias que nos conviene.', 'Me borraste el titular.', 'La dirección está cerrada. La llave la tiene el último de nosotros.'),
      G('rd_g7', 14, 6, 'left', LV[6], 'Del transmisor sale todo lo que dice el Equipo PP.', 'Interferencia.', 'La Locutora Cáceres está en la oficina del director.'),
      G('rd_g8', 4, 1, 'down', LV[7], 'Soy el último que queda. Nadie entra a la dirección.', 'Bueno, se terminó.', 'Tomá, ya no me sirve. La Locutora Cáceres te espera adentro.', 4, { gives: 'llave_radio' }),
      { x: 2, y: 6, look: 'girl', dir: 'right', name: 'Periodista', cond: PP, text: ['Me sacaron el escritorio y me tienen escribiendo boletines de niebla.', 'La jefa de ellos se encerró en la oficina del director.'] },
      npc(9, 6, 'girl', 'Periodista Lucía', ['Ya volví a mi escritorio. La primera noticia de hoy: el Equipo PP dejó la Radio de Salto.'], 'up'),
      npc(18, 2, 'clerk', 'Técnico Raúl', ['El transmisor está bien. Lo forzaron para que llegara más lejos, pero no le hicieron daño.', 'La antena del techo se ve desde toda la ciudad.'], 'right'),
    ],
    items: [{ x: 1, y: 5, item: 'ultraesfera', id: 'rd_it3' }],
  }),
  radio_sal4: room(DIRECCION, {
    name: 'Radio de Salto: dirección', music: 'cave', theme: 'radio',
    exitTo: { map: 'radio_sal3', x: 4, y: 1 },
    npcs: [
      { x: 7, y: 2, look: 'pp_capataz', dir: 'down', id: 'boss_radio', cond: PP, script: 'event_boss', event: 'radio' },
      { x: 7, y: 2, look: 'director_radio', dir: 'down', name: 'Director Etchebarne', cond: BACK, script: 'event_owner', event: 'radio' },
    ],
  }),
};
