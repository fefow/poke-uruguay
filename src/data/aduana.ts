// Aduana de Rivera, tomada por el Equipo PP (misión de EVENTS.aduana en story.ts). Dos plantas:
//  - planta baja, el control de frontera: el hall de espera con la fila y, del otro lado de las cabinas, tres carriles con
//    su pórtico escáner. Cada carril lleva a una sala: monitoreo (carril 1), revisión de equipaje (carril 2) y el depósito
//    de decomisos (carril 3), donde está la escalera. Un pórtico en rojo hace sonar la alarma a quien entra por él, y el
//    jugador vuelve a la fila; salir hacia el hall nunca suena. Desde el monitoreo, cada panel apaga el escáner de su
//    carril (2 o 3), pero el carril 1 es el de respaldo: se prende cuando se apaga otro. La sala de equipaje comunica con el
//    monitoreo, así que nadie queda sin poder volver a los paneles.
//  - planta alta, la jefatura: el archivo y el despacho del jefe, donde espera el Inspector Bianchi. El último recluta
//    cuida la puerta del despacho.
// Al liberar la aduana, los escáneres quedan apagados y vuelven los aduaneros y el administrador.
import type { MapDef } from '../types.ts';
import { room } from './map-kit.ts';
import { mirrorRoom } from './mirror.ts';
import { tr, grunt } from './maps-act2.ts';
import { applyPuzzle, type Puzzle } from './gym-puzzles.ts';

const grid = (w: number, h: number, c = 'x') => Array.from({ length: h }, () => Array(w).fill(c));
const fill = (g: string[][], x1: number, y1: number, x2: number, y2: number, c: string) => { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) g[y][x] = c; };
const rows = (g: string[][]) => g.map((r) => r.join(''));

export const SCANNER_ON = 'Ⴀ', SCANNER_OFF = 'Ⴁ';
const PP = (f) => !f.aduana_clear;
const BACK = (f) => !!f.aduana_clear;
const npc = (x: number, y: number, look: string, name: string, text: string[], dir = 'down', cond = BACK) => ({ x, y, look, name, text, dir, cond });
const G = (id: string, x: number, y: number, dir: string, lv: [number, number], intro: string, lose: string, after: string, sight = 4) =>
  grunt({ x, y, dir }, id, lv, intro, lose, after, { dir, sight, gate: true, cond: PP });

/** Columna de cada carril (el pórtico está en la fila de las cabinas). */
export const LANES = { L1: 4, L2: 11, L3: 19 } as const;
export const BOOTH_ROW = 8;
export const ADUANA_PUZZLE: Puzzle = {
  gates: (['L1', 'L2', 'L3'] as const).map((id) => ({ id, tiles: [[LANES[id], BOOTH_ROW] as [number, number]], closed: SCANNER_ON, open: SCANNER_OFF, ...(id === 'L1' ? { init: 'open' as const } : {}) })),
  levers: [
    { id: 'k2', x: 3, y: 1, flips: ['L1', 'L2'], chars: ['Ⴄ', 'Ⴅ'] },
    { id: 'k3', x: 5, y: 1, flips: ['L1', 'L3'], chars: ['Ⴄ', 'Ⴅ'] },
  ],
  goal: [21, 1],
  use: ['Giraste la perilla del panel. En las pantallas, un pórtico pasa a verde y el del carril 1 cambia de color.', 'Volviste la perilla a su lugar. En las pantallas, un pórtico pasa a rojo y el del carril 1 cambia de color.'],
  openFlag: 'aduana_clear',
};

/** Planta baja: hall de espera abajo; arriba, monitoreo, equipaje y depósito, cada uno detrás de su carril. */
const CONTROL = (() => {
  const g = grid(24, 15);
  fill(g, 1, 1, 22, 13, 'Y');
  fill(g, 1, BOOTH_ROW, 22, BOOTH_ROW, 'x');         // tabique de las cabinas
  for (const x of Object.values(LANES)) { g[BOOTH_ROW][x - 1] = 'Ⴆ'; g[BOOTH_ROW][x + 1] = 'Ⴆ'; g[BOOTH_ROW + 1][x] = 'A'; }
  for (let y = 1; y < BOOTH_ROW; y++) { g[y][8] = 'x'; g[y][15] = 'x'; }
  g[4][8] = 'Y';                                     // puerta entre equipaje y monitoreo
  g[0][2] = 'X'; g[0][6] = 'X'; g[0][11] = 'Ⴉ'; g[0][13] = 'X'; g[0][17] = 'X'; g[0][21] = 'Ӻ';
  // monitoreo: los dos paneles, archivo y escritorio
  g[1][1] = 'B'; g[1][7] = 'B'; g[5][1] = 'ӹ'; g[5][2] = 'ӹ'; g[7][7] = 'N';
  // revisión de equipaje: la máquina de rayos X y la mesa donde se abren las valijas
  g[2][10] = 'Ⴂ'; g[2][11] = 'Ⴂ'; g[5][12] = 'T'; g[5][13] = 'T';
  // depósito de decomisos: estantes en serpentina y pallets
  fill(g, 16, 2, 19, 2, 'Ⴇ'); fill(g, 19, 4, 22, 4, 'Ⴇ'); g[6][16] = 'Ⴈ'; g[6][17] = 'Ⴈ'; g[6][21] = 'Ⴈ'; g[6][22] = 'Ⴈ';
  // hall: la fila con sus postes, sillas de espera y macetas
  fill(g, 2, 11, 8, 11, 'Ⴃ'); fill(g, 15, 11, 21, 11, 'Ⴃ');
  for (const x of [1, 2, 3, 20, 21, 22]) g[13][x] = 'Ը';
  g[9][1] = 'N'; g[9][22] = 'N';
  g[14][11] = 'm'; g[14][12] = 'm';
  const t = rows(g);
  applyPuzzle(t, ADUANA_PUZZLE, { on: new Set(), steps: 0, beaten: () => false });
  return t;
})();

/** Planta alta: el archivo a la izquierda, el despacho del jefe a la derecha y el pasillo abajo. */
const JEFATURA = (() => {
  const g = grid(18, 11);
  fill(g, 1, 1, 16, 9, 'Y');
  fill(g, 1, 6, 16, 6, 'x'); g[6][4] = 'Y'; g[6][13] = 'Y';
  for (let y = 1; y < 6; y++) g[y][8] = 'x';
  g[0][3] = 'X'; g[0][6] = 'X'; g[0][11] = 'X'; g[0][13] = 'Ⴉ'; g[0][15] = 'X';
  fill(g, 2, 2, 6, 2, 'B'); g[4][2] = 'B'; g[4][3] = 'B'; g[4][6] = 'B';
  fill(g, 12, 2, 14, 2, 'ӹ'); g[1][10] = 'N'; g[1][16] = 'N'; g[4][11] = 'Ը'; g[4][15] = 'Ը';
  fill(g, 13, 3, 13, 5, 'A');
  g[9][16] = 'N'; g[7][1] = 'N';
  g[10][2] = 'm'; g[10][3] = 'm';
  return rows(g);
})();

const LV: [number, number][] = [[43, 44], [43, 44], [44, 44], [44, 45], [44, 45], [45, 45], [45, 46]];

export const ADUANA: Record<string, MapDef> = {
  // la planta se dibuja con el depósito a la derecha y se espeja: en el juego el depósito y su escalera quedan a la izquierda
  aduana_riv: mirrorRoom(room(CONTROL, {
    name: 'Aduana de Rivera: control de frontera', music: 'cave', theme: 'aduana',
    warps: [{ x: 21, y: 0, to: 'aduana_riv2', tx: 2, ty: 9 }],
    puzzle: ADUANA_PUZZLE,
    alarm: { y: BOOTH_ROW + 2 },
    npcs: [
      G('ad_g1', 2, 3, 'right', LV[0], 'Monitoreo cerrado. Acá se decide quién pasa y quién vuelve a la fila.', 'Se me colgó el sistema.', 'Cada panel apaga el escáner de su carril. El del carril 1 es el de respaldo.'),
      G('ad_g2', 13, 4, 'left', LV[1], 'Abrí la valija. Ah, no traés valija. Entonces abrí el equipo.', 'Revisión aprobada… para vos.', 'Del equipaje se pasa al monitoreo por la puerta del costado.'),
      { ...tr({ x: 9, y: 6, dir: 'right' }, 'clerk', 'ad_t1', 'Perita Sosa', 'Técnica PP', ['electrico', 'acero'], LV[2], ['Calibré estos escáneres para que solo dejen pasar a los nuestros.', 'Falsa alarma.', 'El depósito queda detrás del carril 3. Solo se entra con ese escáner apagado.'], { sight: 3 }), gate: true, cond: PP },
      G('ad_g3', 16, 3, 'right', LV[3], 'Todo lo que hay en estos estantes es decomiso. Y ahora es nuestro.', 'Me decomisaste la victoria.', 'Arriba está la jefatura. El inspector no recibe a nadie.', 5),
      G('ad_g4', 22, 1, 'left', LV[4], 'La escalera es para el personal. El personal somos nosotros.', 'Pasá, pasá.', 'Bianchi está en el despacho del jefe.', 2),
      { x: 21, y: 12, look: 'camionero', dir: 'left', name: 'Camionero', cond: PP, text: ['Hace tres días que espero para cruzar. Los de gris pasan sus camiones sin revisar y a los demás nos mandan de vuelta a la fila.', 'Cada vez que paso por un pórtico en rojo, suena la alarma y vuelvo al principio.'] },
      { x: 2, y: 12, look: 'girl', dir: 'right', name: 'Pasajera', cond: PP, text: ['Vine a visitar a mi tía de Livramento. Me tienen esperando desde la mañana.', 'Allá arriba, en la sala de monitoreo, se ven las pantallas de los carriles.'] },
      npc(6, 9, 'cop', 'Aduanero Pereira', ['Carril 1 habilitado. Documentos, por favor.', 'Es broma. Pasá, que hoy invita la casa.'], 'left'),
      npc(4, 2, 'clerk', 'Operadora Gómez', ['Volví a mi panel. Los escáneres quedaron apagados hasta que el sistema se revise entero.', 'El PP los había reprogramado para que sonaran con cualquiera que no fuera de ellos.'], 'up'),
      npc(21, 12, 'camionero', 'Camionero', ['¡Por fin! Me revisaron la carga en cinco minutos y ya cruzo.', 'Llevo naranjas de Salto para Livramento. Tomá una, por las dudas. Ah, no, se me terminaron.'], 'left'),
      npc(13, 6, 'cop', 'Aduanera Rodríguez', ['En el depósito había cajones de niebla con papeles de «material de estudio». Los vamos a devolver al juzgado.'], 'up'),
    ],
    items: [{ x: 22, y: 7, item: 'ultraesfera', id: 'ad_it1' }, { x: 14, y: 1, item: 'refuerzo_defensa', id: 'ad_it2' }],
  })),
  aduana_riv2: room(JEFATURA, {
    name: 'Aduana de Rivera: jefatura', music: 'cave', theme: 'aduana',
    exitTo: { map: 'aduana_riv', x: 2, y: 1 }, // al pie de la escalera del depósito (planta espejada)
    npcs: [
      G('ad_g5', 8, 8, 'left', LV[5], 'Esta planta es de la jefatura. Y la jefatura somos nosotros.', 'Expediente cerrado.', 'El último de nosotros cuida la puerta del despacho.'),
      G('ad_g6', 13, 7, 'down', LV[6], 'Soy el último que queda. Al despacho no entra nadie sin turno.', 'Te doy el turno.', 'El Inspector Bianchi te espera adentro.', 2),
      { x: 5, y: 4, look: 'maestra', dir: 'left', name: 'Funcionaria', cond: PP, text: ['Me tienen archivando planillas con sellos falsos: «material de estudio del clima».', 'Son máquinas de niebla. Cruzan la frontera en cajones de fruta.'] },
      npc(5, 4, 'maestra', 'Funcionaria Acosta', ['Ya separé todas las planillas falsas. Van directo al juzgado.', 'El archivo vuelve a tener lo que tiene que tener.'], 'left'),
      { x: 13, y: 3, look: 'pp_capataz', dir: 'down', id: 'boss_aduana', cond: PP, script: 'event_boss', event: 'aduana' },
      { x: 13, y: 3, look: 'clerk', dir: 'down', name: 'Administrador Núñez', cond: BACK, script: 'event_owner', event: 'aduana' },
    ],
    items: [{ x: 3, y: 3, item: 'mate_dulce', id: 'ad_it3' }],
  }),
};
