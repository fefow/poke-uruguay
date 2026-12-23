// Ciclovía de Tacuarembó: the only way from Tacuarembó to Tupambaé, ridden on the bike from the police control at the
// south end of the city. Tupambaé lies south of Tacuarembó, so the path runs downhill from north (top of the map, the
// largada) to south (bottom, the llegada and the road to Tupambaé). A long winding cycle path drawn by hand in
// stretches (largada, monte de eucaliptos, arroyo, campo, parador, sierras, bañado, llegada) with tree walls on both
// sides, so it is a guided route and not an open field. The path is two tiles of paving ('c'); a ring of ground and
// tall grass follows it; anything farther is wall.
// The plan below is written start-at-the-bottom (y grows towards the largada); buildCiclovia flips it at the end, and
// every coordinate that leaves this file goes through cicAt so it lands on the flipped map.

export const CIC_W = 44;
export const CIC_H = 150;
/** A point of the plan as it lands on the real (flipped) map. */
export const cicAt = (x: number, y: number) => ({ x, y: CIC_H - 1 - y });
const FLIP_DIR: Record<string, string> = { up: 'down', down: 'up', left: 'left', right: 'right' };

// Corners of the path, south to north. Each point is the top-left of the 2x2 brush.
const WAY: [number, number][] = [
  [21, 148], [21, 130], [8, 130], [8, 120], [34, 120], [34, 110], [21, 110], [21, 92], [35, 92], [35, 82], [8, 82], [8, 72],
  [30, 72], [30, 52], [10, 52], [10, 42], [32, 42], [32, 32], [14, 32], [14, 18], [30, 18], [30, 6], [22, 6], [22, 0],
];

// Stretches by row: [from y, to y, wall tile, grass beside the path?]
const STRETCH: [number, number, string, boolean][] = [
  [0, 9, '#', false],      // llegada
  [10, 27, '#', false],    // bañado (water beside the boardwalk)
  [28, 53, 'Ñ', true],     // sierras con pinos
  [54, 66, 'q', false],    // parador del medio
  [67, 95, '#', true],     // campo
  [96, 109, 'q', true],    // arroyo con ceibos
  [110, 136, 'Ö', true],   // monte de eucaliptos
  [137, 149, '#', false],  // largada
];
const stretchAt = (y: number) => STRETCH.find(([a, b]) => y >= a && y <= b)!;
const RIVER = [100, 103];
const MARSH = [12, 26];

export function buildCiclovia() {
  const W = CIC_W, H = CIC_H;
  const g: string[][] = [...Array(H)].map((_, y) => Array(W).fill(stretchAt(y)[2]));
  const path = new Set<string>();
  const main = new Set<string>(); // the left/top column of the brush: the boardwalk and bridges are one tile wide
  for (let k = 0; k < WAY.length - 1; k++) {
    const [x0, y0] = WAY[k], [x1, y1] = WAY[k + 1];
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let t = 0; t <= n; t++) {
      const x = x0 + Math.sign(x1 - x0) * t, y = y0 + Math.sign(y1 - y0) * t;
      main.add(`${x},${y}`);
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (y + dy < H) path.add(`${x + dx},${y + dy}`);
    }
  }
  // distance (Chebyshev) of every cell to the paving, up to 3
  const dist: number[][] = [...Array(H)].map(() => Array(W).fill(9));
  for (const key of path) {
    const [px, py] = key.split(',').map(Number);
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const x = px + dx, y = py + dy;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      dist[y][x] = Math.min(dist[y][x], Math.max(Math.abs(dx), Math.abs(dy)));
    }
  }
  const marsh = (y: number) => y >= MARSH[0] && y <= MARSH[1];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = dist[y][x];
    if (d > 3) continue;
    const grassy = stretchAt(y)[3];
    if (marsh(y)) g[y][x] = d === 0 && main.has(`${x},${y}`) ? 'b' : '~';
    else if (d === 0) g[y][x] = 'c';
    else if (d === 1) g[y][x] = '.';
    else g[y][x] = grassy && (x * 7 + y * 3) % 11 !== 0 ? ',' : '.';
  }
  // the arroyo crosses the whole map; one plank bridge over it
  for (let y = RIVER[0]; y <= RIVER[1]; y++) for (let x = 1; x < W - 1; x++) g[y][x] = x === 21 ? 'b' : '~';
  const rect = (x0: number, y0: number, x1: number, y1: number, ch: string) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (g[y]?.[x] !== undefined && !path.has(`${x},${y}`)) g[y][x] = ch; };
  const put = (x: number, y: number, ch: string) => { g[y][x] = ch; };
  // largada: open plaza with benches, lamps, bike racks and a water fountain
  rect(10, 138, 34, 146, '.');
  for (const [x, y] of [[13, 140], [13, 143]]) put(x, y, 'Δ');
  for (const [x, y] of [[18, 139], [25, 139], [18, 145], [25, 145]]) put(x, y, 'Σ');
  for (const x of [28, 29, 30]) put(x, 141, 'Й');
  put(31, 144, 'Ъ');
  for (const [x, y] of [[11, 146], [16, 141], [33, 139], [27, 146]]) put(x, y, 'f');
  // banks of the arroyo: a strip of sand-coloured ground with flowers either side of the bridge
  for (const x of [18, 25]) put(x, RIVER[0] - 1, 'f');
  // parador del medio: a clearing with an ombú, benches, a table and the fountain
  rect(19, 55, 40, 65, '.');
  put(37, 57, 'ö');
  for (const [x, y] of [[35, 60], [35, 62]]) put(x, y, 'Δ');
  put(24, 59, 'З');
  put(24, 62, 'Ъ');
  for (const [x, y] of [[33, 56], [27, 64]]) put(x, y, 'Σ');
  for (const x of [26, 27]) put(x, 57, 'Й');
  for (const [x, y] of [[21, 56], [39, 64], [20, 63], [38, 55]]) put(x, y, 'f');
  // sierras: loose rocks and fallen trunks in the ring of grass
  for (const [x, y] of [[6, 50], [18, 40], [28, 45], [36, 36], [11, 39], [24, 29]]) if (g[y][x] === ',' || g[y][x] === '.') put(x, y, 'R');
  for (const [x, y] of [[26, 49], [16, 44]]) if (g[y][x] === ',' || g[y][x] === '.') put(x, y, 'Д');
  // bañado: islands of reeds (tall grass) on both sides of the boardwalk
  // (each one tied to the boardwalk by a short jetty, so the people on them can walk up to you)
  rect(19, 20, 23, 22, ','); put(21, 19, 'b');
  rect(16, 21, 17, 25, ','); put(15, 22, 'b');
  rect(32, 13, 33, 16, ','); put(31, 14, 'b');
  // llegada: a lookout with an ombú and benches before the road to Tupambaé
  rect(16, 2, 38, 9, '.');
  put(35, 3, 'ö');
  for (const [x, y] of [[18, 4], [18, 8]]) put(x, y, 'Δ');
  for (const [x, y] of [[21, 3], [26, 9]]) put(x, y, 'Σ');
  for (const [x, y] of [[33, 8], [37, 6], [17, 6]]) put(x, y, 'f');
  // signs (row-major order matters: texts are matched to 'S' tiles top to bottom)
  const SIGNS: [number, number, string][] = [
    [25, 8, 'CICLOVÍA DE TACUAREMBÓ · LLEGADA\nSur ↓ Tupambaé\nNorte ↑ Tacuarembó'],
    [28, 64, 'PARADOR DE LA CICLOVÍA\nMitad del recorrido. Agua fresca y sombra de ombú.'],
    [24, 99, 'ARROYO TRANQUERAS\nPuente angosto: de a una bicicleta por vez.'],
    [24, 146, 'CICLOVÍA DE TACUAREMBÓ\nSur ↓ Tupambaé, cuesta abajo por el monte, las sierras y el bañado.'],
  ];
  for (const [x, y] of SIGNS) put(x, y, 'S');
  // map border; only the paving leaves the map
  for (let x = 0; x < W; x++) for (const y of [0, H - 1]) if (!path.has(`${x},${y}`)) g[y][x] = '#';
  for (let y = 0; y < H; y++) for (const x of [0, W - 1]) g[y][x] = '#';
  // flip: the largada goes to the top (north, next to Tacuarembó) and the ride runs downhill to Tupambaé
  g.reverse();
  const signs = SIGNS.map(([x, y, t]) => ({ ...cicAt(x, y), t })).sort((a, b) => a.y - b.y || a.x - b.x).map((o) => o.t);
  return { tiles: g.map((r) => r.join('')), signs };
}

// Riders and other trainers along the way, standing on the ground beside the paving and looking at it.
// [x, y, dir, look, id, name, class, types, level offset from the top of the band, texts, gate?] (plan coordinates)
const PLAN_TRAINERS: [number, number, string, string, string, string, string, string[], number, [string, string, string], boolean?][] = [
  [23, 134, 'left', 'ciclista', 'cic_a', 'Agustina', 'Ciclista', ['volador', 'electrico'], -2, ['¡Carrera! Si me ganás, seguís.', 'Me pasaste por encima.', 'El monte de eucaliptos tiene curvas cerradas. Frená antes.']],
  [20, 119, 'down', 'biologo', 'cic_d', 'Ignacio', 'Naturalista', ['bicho', 'planta'], -2, ['Entre los eucaliptos se esconden bichos que no salen en ningún libro.', 'Anoto la derrota.', 'El arroyo que viene corta todo el campo. Hay un solo puente.']],
  [28, 122, 'up', 'ciclista', 'cic_b', 'Camila', 'Ciclista', ['electrico', 'normal'], -1, ['Esta ciclovía es mía. Pagá peaje con un combate.', 'Buen ritmo.', 'Todavía falta muchísimo.']],
  [27, 109, 'down', 'ciclista', 'cic_e', 'Micaela', 'Ciclista', ['volador', 'normal'], -1, ['Paré a tomar agua y te vi venir.', 'Me dejaste sin aire.', 'Al puente se sube de a uno.']],
  [21, 101, 'down', 'ciclista', 'cic_f', 'Natalia', 'Ciclista', ['agua', 'volador'], 0, ['El puente es angosto. Si querés pasar, primero ganame.', 'Pasá, pasá.', 'Del otro lado empieza el campo abierto.'], true],
  [23, 97, 'left', 'pescador', 'cic_g', 'Washington', 'Pescador', ['agua'], -1, ['En este arroyo pican tarariras grandes como un brazo.', 'Se me cortó la línea.', 'Si tenés caña, probá acá.']],
  [37, 87, 'left', 'gaucho', 'cic_h', 'Eber', 'Peón', ['normal', 'lucha'], -2, ['Crucé el alambrado para ver a los de la bici. Ahora me toca a mí.', 'Se me fue la tropilla y el combate.', 'Al parador le falta poco.']],
  [20, 81, 'down', 'estudiante', 'cic_i', 'Joaquín', 'Estudiante', ['normal', 'volador'], -2, ['Voy al liceo de Tupambaé en bicicleta todos los días.', 'Llego tarde otra vez.', 'Lo mejor es la bajada de las sierras.']],
  [14, 84, 'up', 'ciclista', 'cic_j', 'Lucía', 'Ciclista', ['electrico', 'volador'], -1, ['Hago este tramo dos veces por día. Nadie me gana.', 'Bueno, vos sí.', 'Seguí, que el camino da muchas vueltas.']],
  [18, 74, 'up', 'ciclista', 'cic_k', 'Carolina', 'Ciclista', ['normal', 'electrico'], 0, ['Me entreno para la vuelta ciclista femenina. Vos sos mi práctica.', 'Me falta piso.', 'En el parador te dan agua y te reponen.']],
  [20, 51, 'down', 'oldman', 'cic_l', 'Héctor', 'Baqueano', ['planta', 'tierra'], -1, ['Las sierras de acá las conozco piedra por piedra.', 'Me ganaste de local.', 'Arriba de todo se ve el bañado.']],
  [12, 47, 'left', 'ciclista', 'cic_m', 'Sofía', 'Ciclista', ['volador', 'electrico'], 0, ['En la bajada se separa quien sabe frenar de quien no.', 'Me quedé sin piernas.', 'Bajando viene el bañado.']],
  [26, 44, 'up', 'ciclista', 'cic_c', 'Paula', 'Ciclista', ['volador', 'normal'], 0, ['La bajada de las sierras es la más rápida. Y la más peligrosa.', 'Estaba difícil.', 'Ya pasaste la mitad.']],
  [22, 31, 'down', 'turista', 'cic_n', 'Valeria', 'Viajera', ['normal', 'tierra'], -1, ['Vengo de Melo por la ciclovía y no me canso de mirar.', 'Qué bien peleás.', 'La pasarela del bañado es angosta. Andá despacio.']],
  [14, 24, 'down', 'ciclista', 'cic_o', 'Florencia', 'Ciclista', ['agua', 'electrico'], 0, ['Nadie cruza la pasarela sin pasar por mí.', 'Pasá. Ganaste el derecho.', 'Ya casi llegás a la salida.'], true],
  [21, 20, 'up', 'pescador', 'cic_p', 'Rosario', 'Pescadora', ['agua', 'volador'], -1, ['En el bañado hay más garzas que gente.', 'Me mojé por nada.', 'Más allá del bañado está Tupambaé.']],
  [32, 8, 'left', 'ciclista', 'cic_q', 'Daniela', 'Ciclista', ['volador', 'normal'], 0, ['Este es el último tramo. Te espero desde hace rato.', 'Llegaste con todo.', 'Más abajo, en el mirador, hay alguien que premia a los que llegan.']],
];

/** The trainers on the real (flipped) map: same people, facing the paving from the other side of the flip. */
export const CIC_TRAINERS = PLAN_TRAINERS.map(([x, y, dir, ...rest]) => [cicAt(x, y).x, cicAt(x, y).y, FLIP_DIR[dir] ?? dir, ...rest] as typeof PLAN_TRAINERS[number]);
