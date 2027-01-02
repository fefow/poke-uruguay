// Palacio Salvo (Montevideo): el edificio más alto de la zona, frente a la Plaza Independencia. Cuatro plantas unidas
// por escaleras de dos tramos que se suben caminando (data/stairs.ts), cada una en otro lado, como en la Torre de Niebla:
//  - planta baja: la galería con la recepción y el registro de criaturas del país;
//  - las oficinas del quinto piso: escritorios, archivos y gente que da datos de combate;
//  - los departamentos del décimo piso: un pasillo con los vecinos del edificio;
//  - el mirador de la torre, arriba de todo: ventanales a los cuatro lados y la ciudad entera a los pies.
import type { MapDef } from '../types.ts';
import { room } from './map-kit.ts';
import { staircase, stairwell } from './stairs.ts';

const grid = (w: number, h: number, c = 'x') => Array.from({ length: h }, () => Array(w).fill(c));
const fill = (g: string[][], x1: number, y1: number, x2: number, y2: number, c: string) => { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) g[y][x] = c; };
const rows = (g: string[][]) => g.map((r) => r.join(''));
const wallRow = (g: string[][], win: number[], deco: [number, string][] = []) => { for (const x of win) g[0][x] = 'X'; for (const [x, c] of deco) g[0][x] = c; };

/** Planta baja: la galería. La puerta de la calle abajo en el medio, la recepción adelante y la escalera a la derecha. */
const PB = (() => {
  const g = grid(20, 12);
  fill(g, 1, 1, 18, 10, 'i');
  wallRow(g, [3, 6, 13], [[5, 'Լ'], [9, 'Խ'], [11, 'Լ']]);
  fill(g, 1, 1, 3, 1, 'B'); g[1][7] = 'N'; g[1][12] = 'N';
  fill(g, 7, 3, 12, 3, 'n'); // mostrador de la recepción
  fill(g, 9, 4, 10, 10, 'A'); // alfombra de la puerta
  for (const [x, y] of [[4, 5], [4, 8], [15, 8]]) g[y][x] = 'N'; // macetas de la galería
  fill(g, 2, 6, 3, 6, 'Ռ'); fill(g, 14, 10, 16, 10, 'Ռ'); // bancos de espera
  g[10][1] = 'Ղ'; g[10][18] = 'Ղ';
  const st = staircase(g, 15, 4, [['e', 2], ['n', 3]]);
  g[11][9] = 'm'; g[11][10] = 'm';
  return { rows: rows(g), st };
})();

/** Quinto piso, las oficinas: escritorios en fila, archivos al fondo. Se llega por la derecha y se sigue por la izquierda. */
const P5 = (() => {
  const g = grid(20, 12);
  fill(g, 1, 1, 18, 10, 'i');
  wallRow(g, [5, 8, 11, 14], [[10, 'Խ']]);
  const down = stairwell(g, 17, 1, 'n');
  fill(g, 6, 1, 13, 1, 'B');
  for (const y of [4, 7]) { fill(g, 7, y, 8, y, 'T'); fill(g, 11, y, 12, y, 'T'); g[y + 1][7] = 'Ը'; g[y + 1][12] = 'Ը'; }
  fill(g, 14, 9, 17, 9, 'Ճ'); g[10][1] = 'N'; g[10][18] = 'N'; g[6][18] = 'Տ';
  const st = staircase(g, 4, 4, [['w', 2], ['n', 3]]);
  return { rows: rows(g), st, down };
})();

/** Décimo piso, los departamentos: el pasillo largo con las puertas de los vecinos y la escalera del otro lado. */
const P10 = (() => {
  const g = grid(20, 12);
  fill(g, 1, 1, 18, 10, 'i');
  wallRow(g, [6, 9, 12], [[4, 'Լ'], [14, 'Ծ']]);
  const down = stairwell(g, 2, 1, 'n');
  // dos hileras de departamentos (muro con puerta cerrada) dejan un pasillo en el medio
  fill(g, 5, 4, 14, 4, 'x'); for (const x of [6, 9, 12]) g[4][x] = 'Լ';
  fill(g, 5, 7, 14, 7, 'x'); for (const x of [7, 10, 13]) g[7][x] = 'Ծ';
  fill(g, 5, 5, 14, 6, 'A');
  for (const [x, y] of [[1, 9], [4, 10], [16, 10]]) g[y][x] = 'N';
  g[9][8] = 'Ժ'; g[9][9] = 'Ի';
  const st = staircase(g, 15, 6, [['e', 2], ['n', 5]]);
  return { rows: rows(g), st, down };
})();

/** El mirador de la torre: una sala chica con ventanales en todo el frente; la bajada queda abajo a la derecha. */
const MIRADOR = (() => {
  const g = grid(14, 10);
  fill(g, 1, 1, 12, 8, 'i');
  for (let x = 1; x < 13; x++) g[0][x] = x === 3 || x === 10 ? 'x' : 'X'; // ventanales, con dos paños de muro para los apliques
  fill(g, 4, 3, 9, 3, 'A');
  g[5][2] = 'Կ'; g[6][11] = 'N'; g[1][1] = 'Ղ'; g[1][12] = 'Ղ';
  const down = stairwell(g, 11, 8, 's');
  return { rows: rows(g), down };
})();

export const PALACIO: Record<string, MapDef> = {
  palacio: room(PB.rows, {
    name: 'Palacio Salvo',
    stairs: PB.st.cells,
    warps: [{ x: PB.st.top[0], y: PB.st.top[1], to: 'palacio_2', tx: P5.down.arrive[0], ty: P5.down.arrive[1], dir: 'down', sfx: 'door' }],
    npcs: [
      { x: 9, y: 2, look: 'clerk', dir: 'down', name: 'Recepcionista', text: ['Bienvenido al Palacio Salvo.', 'Son veintisiete pisos. Ascensor hay, pero anda cuando quiere: la escalera está a la derecha.', 'Si tenés el Mapa de Uruguay, mirá cuántos lugares ya visitaste.'] },
      { x: 2, y: 2, look: 'prof', dir: 'down', name: 'Archivista', text: ['En este palacio guardamos registros de todas las criaturas del país.', 'Algunas evolucionan al subir de nivel. Entrenalas con paciencia.'] },
      { x: 5, y: 7, look: 'turista', dir: 'up', name: 'Turista', text: ['Lo construyeron en 1928. Durante años fue el edificio más alto de Sudamérica.', 'Dicen que desde el mirador se ve hasta el Cerro.'] },
    ],
  }),
  palacio_2: room(P5.rows, {
    name: 'Palacio Salvo · Piso 5',
    stairs: P5.st.cells,
    warps: [
      { x: P5.down.at[0], y: P5.down.at[1], to: 'palacio', tx: PB.st.last[0], ty: PB.st.last[1], dir: 'down', sfx: 'door' },
      { x: P5.st.top[0], y: P5.st.top[1], to: 'palacio_3', tx: P10.down.arrive[0], ty: P10.down.arrive[1], dir: 'down', sfx: 'door' },
    ],
    npcs: [
      { x: 9, y: 5, look: 'boy', dir: 'down', name: 'Oficinista', text: ['Dato útil: si una criatura está dormida o paralizada, es más fácil capturarla.'] },
      { x: 10, y: 8, look: 'girl', dir: 'up', name: 'Oficinista', text: ['El tipo Lucha es fuerte contra Normal, Roca y Siniestro.', 'Pero sufre contra Volador y Psíquico.'] },
      { x: 15, y: 6, look: 'obrero', dir: 'left', name: 'Técnico del ascensor', text: ['El ascensor es de la época en que se hizo el edificio. Cada tanto se queda entre dos pisos.', 'Por eso todos suben por la escalera. Es más lento, pero llega.'] },
    ],
  }),
  palacio_3: room(P10.rows, {
    name: 'Palacio Salvo · Piso 10',
    stairs: P10.st.cells,
    warps: [
      { x: P10.down.at[0], y: P10.down.at[1], to: 'palacio_2', tx: P5.st.last[0], ty: P5.st.last[1], dir: 'down', sfx: 'door' },
      { x: P10.st.top[0], y: P10.st.top[1], to: 'palacio_4', tx: MIRADOR.down.arrive[0], ty: MIRADOR.down.arrive[1], dir: 'up', sfx: 'door' },
    ],
    npcs: [
      { x: 8, y: 5, look: 'abuela', dir: 'down', name: 'Vecina', text: ['Vivo en este piso hace cuarenta años. Cuando sopla el viento del sur, el edificio entero cruje.', 'Arriba está el mirador. Subí, que la vista vale la escalera.'] },
      { x: 12, y: 6, look: 'nino', dir: 'up', name: 'Botija', text: ['Desde la ventana de casa se ve la Rambla y el puerto. De noche se ven las luces de los barcos.'] },
      { x: 3, y: 8, look: 'artesana', dir: 'right', name: 'Vecina', text: ['El edificio tiene departamentos, oficinas y hasta un mirador. Es una ciudad entera para arriba.'] },
    ],
  }),
  palacio_4: room(MIRADOR.rows, {
    name: 'Palacio Salvo · Mirador',
    warps: [{ x: MIRADOR.down.at[0], y: MIRADOR.down.at[1], to: 'palacio_3', tx: P10.st.last[0], ty: P10.st.last[1], dir: 'down', sfx: 'door' }],
    npcs: [
      { x: 6, y: 2, look: 'oldman', dir: 'up', name: 'Guía del mirador', text: ['Desde acá arriba se ve toda la ciudad: la Plaza Independencia a los pies, la Ciudad Vieja y el puerto al oeste.', 'Al otro lado de la bahía, el Cerro con su fortaleza. Al este, el Estadio Centenario y la Rambla hasta Pocitos.', 'Los días de niebla no se ve ni la plaza. Ojalá no vuelvan esos días.'] },
      { x: 9, y: 5, look: 'turista', dir: 'up', name: 'Fotógrafa', text: ['Subí los diez pisos de escalera con el trípode. Valió la pena.'] },
    ],
    items: [{ x: 2, y: 7, item: 'mate_dulce', id: 'salvo_item1' }],
  }),
};
