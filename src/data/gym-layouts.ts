import { rng } from './map-gen.ts';
import { applyPuzzle, type Puzzle } from './gym-puzzles.ts';
// Six gym floor plans (12x12), each also mirrored: twelve gyms, twelve different insides. The leader always waits at
// the far end; trainers stand where the player has to pass; the old guide stands near the entrance.
const TOP = 'xxxxxXZxxxxx';
const MAT = 'YYYYYmmYYYYY';
const L = 'YYYYYAAYYYYY';
const OPEN = 'YYYYYYYYYYYY';
const NN = 'NYYYYYYYYYYN';

const PLANS = [
  { // zig-zag: walls with alternating gaps
    tiles: [TOP, NN, L, 'xxxxxxxxxxYY', OPEN, 'YYxxxxxxxxxx', OPEN, 'xxxxxxxxxxYY', OPEN, 'YYxxxxxxxxxx', L, MAT],
    trainers: [{ x: 7, y: 8, dir: 'left' }, { x: 4, y: 4, dir: 'right' }], guide: { x: 8, y: 10 },
  },
  { // two side blocks with a central corridor
    tiles: [TOP, NN, L, OPEN, 'YxxxxYYxxxxY', 'YxNNxYYxNNxY', 'YxNNxYYxNNxY', 'YxxxxYYxxxxY', OPEN, 'YxxYYYYYYxxY', L, MAT],
    trainers: [{ x: 5, y: 5, dir: 'down' }, { x: 2, y: 8, dir: 'right' }], guide: { x: 9, y: 10 },
  },
  { // ring around a solid centre
    tiles: [TOP, NN, L, OPEN, 'YYxxxxxxxxYY', 'YYxxxxxxxxYY', 'YYxxxxxxxxYY', 'YYxxxxxxxxYY', 'YYxxxxxxxxYY', OPEN, L, MAT],
    trainers: [{ x: 1, y: 5, dir: 'down' }, { x: 10, y: 7, dir: 'up' }], guide: { x: 3, y: 9 },
  },
  { // side rooms off a central hall
    tiles: [TOP, NN, L, OPEN, 'xxxxYYYYxxxx', 'YYYxYYYYxYYY', 'YYYxYYYYxYYY', 'YYYxYYYYxYYY', OPEN, OPEN, L, MAT],
    trainers: [{ x: 1, y: 6, dir: 'down' }, { x: 10, y: 6, dir: 'down' }], guide: { x: 6, y: 9 },
  },
  { // forest of pillars
    tiles: [TOP, NN, L, 'YNYYNYYNYYNY', OPEN, 'YYNYYNYYNYYY', OPEN, 'YNYYNYYNYYNY', OPEN, 'YYNYYNYYNYYY', L, MAT],
    trainers: [{ x: 3, y: 4, dir: 'right' }, { x: 8, y: 6, dir: 'left' }], guide: { x: 10, y: 8 },
  },
  { // cross-shaped hall
    tiles: [TOP, NN, L, OPEN, 'xxxYYYYYYxxx', 'xxxYYYYYYxxx', OPEN, OPEN, 'xxxYYYYYYxxx', 'xxxYYYYYYxxx', L, MAT],
    trainers: [{ x: 1, y: 6, dir: 'right' }, { x: 10, y: 7, dir: 'left' }], guide: { x: 6, y: 4 },
  },
];
/**
 * Correo Uruguayo (Mercedes): a mail sorting centre, 26x20. The player walks the belt lanes of the sorting floor in
 * a zig-zag between rows of pigeonhole shelves ('ϊ'), past parcels ('ϋ') and two postal workers, to the director's office.
 */
function correoPlan() {
  const W = 26, H = 20;
  const g: string[][] = Array.from({ length: H }, () => Array(W).fill('x'));
  const rect = (x1, y1, x2, y2, c) => { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) g[y][x] = c; };
  rect(8, 1, 17, 4, 'Y'); rect(12, 1, 13, 4, 'A'); g[1][8] = 'N'; g[1][17] = 'N'; g[4][8] = 'N'; g[4][17] = 'N'; // director's office
  g[0][12] = 'X'; g[0][13] = 'Z';
  rect(11, 5, 14, 5, 'Y');                                      // office door
  rect(1, 6, 24, 14, 'Y');                                      // sorting floor
  for (const y of [7, 10, 13]) rect(1, y, 24, y, 'ΐ');           // belts (the lanes)
  rect(1, 8, 24, 9, 'ϊ'); rect(3, 8, 4, 9, 'ΐ');                 // shelves with a gap on the left
  rect(1, 11, 24, 12, 'ϊ'); rect(21, 11, 22, 12, 'ΐ');           // shelves with a gap on the right
  for (const [x, y] of [[1, 7], [24, 7], [1, 10], [24, 10], [1, 13], [24, 13], [7, 6], [18, 6], [6, 14], [19, 14]]) g[y][x] = 'ϋ';
  rect(8, 15, 17, 18, 'Y'); rect(12, 15, 13, 18, 'A');          // reception hall
  for (const [x, y] of [[8, 15], [17, 15], [8, 18], [17, 18], [10, 16], [15, 16]]) g[y][x] = 'ϋ';
  g[19][12] = 'm'; g[19][13] = 'm';
  return {
    tiles: g.map((r) => r.join('')),
    leader: { x: 12, y: 2 },
    trainers: [{ x: 15, y: 10, dir: 'right' }, { x: 17, y: 7, dir: 'left' }],
    guide: { x: 10, y: 17 },
  };
}

/**
 * OSE (Maldonado), a water treatment plant 28x20: a big tank with a catwalk across it ('Ϲ'). The way to the
 * director's office goes over the catwalk or around the tank by either side; valves and pipes crowd the walls.
 */
function osePlan() {
  const W = 28, H = 20;
  const g: string[][] = Array.from({ length: H }, () => Array(W).fill('x'));
  const rect = (x1, y1, x2, y2, c) => { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) g[y][x] = c; };
  rect(10, 1, 17, 4, 'Y'); rect(13, 1, 14, 4, 'A'); for (const [x, y] of [[10, 1], [17, 1], [10, 4], [17, 4]]) g[y][x] = 'N';
  g[0][13] = 'X'; g[0][14] = 'Z';
  rect(12, 5, 15, 5, 'Y');
  rect(1, 6, 26, 17, 'Y');
  rect(8, 8, 19, 14, 'ϸ'); rect(13, 8, 14, 14, 'Ϲ');           // the tank and the catwalk across it
  rect(1, 8, 7, 8, 'ϸ'); rect(20, 8, 26, 8, 'ϸ');                // a canal on each side closes the pockets where the valves are: the catwalk is the only way north
  for (let x = 2; x < 10; x++) g[5][x] = 'ϻ'; for (let x = 18; x < 26; x++) g[5][x] = 'ϻ';
  for (const [x, y] of [[2, 14], [25, 14], [6, 16], [21, 16], [4, 11], [23, 11]]) g[y][x] = 'ϼ';
  rect(10, 18, 17, 18, 'Y');
  g[19][13] = 'm'; g[19][14] = 'm';
  // three sluice gates across the catwalk; four valves around the tank move them in pairs
  const gate = (id, y) => ({ id, tiles: [[13, y], [14, y]] as [number, number][], closed: 'Ӽ', open: 'Ϲ' });
  const puzzle: Puzzle = {
    gates: [gate('A', 9), gate('B', 11), gate('C', 13)],
    levers: [{ id: 'v1', x: 6, y: 10, flips: ['A', 'B'] }, { id: 'v2', x: 21, y: 10, flips: ['B', 'C'] }, { id: 'v3', x: 6, y: 13, flips: ['C'] }, { id: 'v4', x: 21, y: 13, flips: ['A'] }],
    goal: [13, 5],
    use: ['Giraste la válvula. Se oye correr agua por las cañerías.', 'Cerraste la válvula. El agua deja de correr.'],
    hint: ['Las compuertas de la pasarela están cerradas. Cada válvula del contorno del tanque mueve más de una.'],
  };
  return {
    tiles: g.map((r) => r.join('')),
    leader: { x: 13, y: 2 },
    trainers: [{ x: 9, y: 16, dir: 'up' }, { x: 17, y: 7, dir: 'left' }],
    guide: { x: 5, y: 16 },
    puzzle,
  };
}


type GymPlan = { puzzle?: Puzzle; tiles: string[]; leader: { x: number; y: number; dir?: string }; trainers: { x: number; y: number; dir: string }[]; guide: { x: number; y: number }; npcs?: any[]; reads?: Record<string, string> };
const blank = (W = 28, H = 20) => {
  const g: string[][] = Array.from({ length: H }, () => Array(W).fill('x'));
  const rect = (x1, y1, x2, y2, c) => { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) g[y][x] = c; };
  /** the director's room at the top: carpet down the middle, pillars at the corners, banners over it, a door below */
  const office = (x1 = 10, x2 = 17, doorX1 = 12, doorX2 = 15) => {
    rect(x1, 1, x2, 4, 'Y'); rect(13, 1, 14, 4, 'A'); for (const [x, y] of [[x1, 1], [x2, 1], [x1, 4], [x2, 4]]) g[y][x] = 'N';
    g[0][13] = 'X'; g[0][14] = 'Z'; rect(doorX1, 5, doorX2, 5, 'Y');
  };
  const mat = (x = 13) => { g[19][x] = 'm'; g[19][x + 1] = 'm'; };
  return { g, rect, office, mat, out: () => g.map((r) => r.join('')) };
};

/**
 * Centro Toxicológico (Fray Bentos, veneno; the plan keeps the id `anglo`): a lab of teleport crates of reagents. Every room is sealed; each holds three crates (red, blue,
 * yellow) that send the visitor to another room. Only one crate per room moves you forward; the director's office has no
 * door at all and can only be reached by the last crate of the chain. Two trainers stand next to crates.
 */
const ANGLO_CHAIN = ['Ϟ', 'Ϛ', 'Ϝ', 'Ϝ', 'Ϟ', 'Ϛ']; // lobby, then R5, R3, R1, R4, R2: the colour that moves forward in each
function angloPlan(id = 'gym_frb'): GymPlan & { warps: any[] } {
  const { g, rect, mat, out } = blank();
  type Room = { x1: number; y1: number; x2: number; y2: number };
  const rooms: Room[] = [
    { x1: 10, y1: 14, x2: 17, y2: 18 }, // lobby
    { x1: 2, y1: 15, x2: 8, y2: 18 },   // R5
    { x1: 2, y1: 9, x2: 8, y2: 13 },    // R3
    { x1: 2, y1: 2, x2: 8, y2: 7 },     // R1
    { x1: 19, y1: 9, x2: 25, y2: 13 },  // R4
    { x1: 19, y1: 2, x2: 25, y2: 7 },   // R2
  ];
  const office: Room = { x1: 10, y1: 1, x2: 17, y2: 5 };
  for (const r of [...rooms, office]) rect(r.x1, r.y1, r.x2, r.y2, 'Y');
  rect(13, 1, 14, 5, 'A'); g[0][13] = 'X'; g[0][14] = 'Z';
  for (const [x, y] of [[10, 1], [17, 1], [10, 5], [17, 5]]) g[y][x] = 'N';
  mat();
  [[10, 18, 'Ϯ'], [17, 18, 'Ϯ'], [3, 16, 'ϯ'], [7, 11, 'Ϯ'], [20, 11, 'ϯ'], [24, 4, 'Ϯ'], [4, 4, 'ϯ'], [10, 14, 'ϯ'], [17, 14, 'ϯ'], [2, 13, 'ϼ'], [25, 9, 'ϼ'], [8, 7, 'Ϯ'], [19, 7, 'Ϯ']].forEach(([x, y, c]: any) => { g[y][x] = c; });
  rect(13, 15, 14, 18, 'A');                                       // red runner in the lobby
  const land = (r: Room) => ({ x: r.x1 + ((r.x2 - r.x1) >> 1), y: r.y2 });
  const warps: any[] = [];
  const pads: { x: number; y: number }[][] = [];
  rooms.forEach((r, k) => {
    const cx = r.x1 + ((r.x2 - r.x1) >> 1), py = r.y1 + 1;
    const xs = [r.x1 + 1, cx, r.x2 - 1];
    // a different arrangement of colours in each room, so a position never means the same thing twice
    const order = [['Ϛ', 'Ϝ', 'Ϟ'], ['Ϝ', 'Ϟ', 'Ϛ'], ['Ϟ', 'Ϛ', 'Ϝ'], ['Ϝ', 'Ϛ', 'Ϟ'], ['Ϟ', 'Ϝ', 'Ϛ'], ['Ϛ', 'Ϟ', 'Ϝ']][(k * 5 + 2) % 6];
    pads[k] = [];
    order.forEach((c, j) => {
      const x = xs[j]; g[py][x] = c; pads[k].push({ x, y: py });
      const good = c === ANGLO_CHAIN[k];
      const dest = good ? (k === 5 ? office : rooms[k + 1]) : (j === 1 && k > 1 ? rooms[k - 1] : rooms[0]);
      const l = good && k === 5 ? { x: 13, y: 5 } : land(dest);
      warps.push({ x, y: py, to: id, tx: l.x, ty: l.y });
    });
  });
  g[5][11] = 'Ϟ'; warps.push({ x: 11, y: 5, to: id, tx: 13, ty: 17 }); // the way out of the office
  return {
    tiles: out(), leader: { x: 13, y: 2 }, warps,
    trainers: [{ x: pads[3][1].x - 1, y: pads[3][1].y, dir: 'right' }, { x: pads[4][2].x - 1, y: pads[4][2].y, dir: 'right' }],
    guide: { x: 12, y: 17 },
  };
}

/**
 * Quiroga (Salto, psíquico): the writer's library. Four long reading aisles, two tiles high, are split by shelf walls
 * that each have a single one-tile gap, alternating right and left, so the way to the study goes back and forth. A
 * trainer stands in front of the first two gaps, so there is no way past them without being seen.
 */
function quirogaPlan(): GymPlan {
  const { g, rect, office, out } = blank();
  office();
  rect(1, 6, 26, 7, 'Y'); rect(1, 9, 26, 10, 'Y'); rect(1, 12, 26, 13, 'Y'); rect(1, 15, 26, 16, 'Y'); // aisles
  rect(1, 8, 26, 8, 'ϻ'); rect(1, 11, 26, 11, 'ϻ'); rect(1, 14, 26, 14, 'ϻ');                           // shelves
  g[8][24] = 'Y'; g[11][3] = 'Y'; g[14][24] = 'Y';                                                         // the gaps
  rect(10, 17, 17, 18, 'Y'); g[19][13] = 'm'; g[19][14] = 'm';
  for (const [x, y] of [[8, 6], [16, 6], [20, 7], [7, 10], [15, 9], [21, 10], [8, 13], [16, 12], [12, 16], [20, 15], [5, 16]]) g[y][x] = 'ϼ';     // reading desks
  for (let x = 2; x < 10; x++) if (g[5][x] === 'x') g[5][x] = 'ϻ'; for (let x = 18; x < 26; x++) if (g[5][x] === 'x') g[5][x] = 'ϻ';
  // book carts ('ӽ') plug each gap and jam the aisles: they are pushed, never pulled
  for (const [x, y] of [[24, 14], [3, 11], [24, 8], [21, 12], [21, 13], [18, 6], [18, 7], [6, 9], [6, 10]]) g[y][x] = 'ӽ';
  const puzzle: Puzzle = { gates: [], levers: [], goal: [13, 5], hint: ['Los carros de libros se empujan, no se tiran. Si uno queda contra la pared, salí y volvé a entrar: la biblioteca se acomoda sola.'] };
  return { tiles: out(), leader: { x: 13, y: 2 }, trainers: [{ x: 14, y: 16, dir: 'left' }, { x: 12, y: 10, dir: 'right' }], guide: { x: 11, y: 18 }, puzzle };
}


/**
 * Defensa (Rivera, lucha): Cuartel de la frontera. Un patio central de formación flanqueado por dos alas tácticas
 * (patio de capoeira al oeste, dojo de karate al este) y dos garitas al norte. Cuatro puestos de control mueven
 * las barreras entre sectores en pares y encienden las dos balizas que destraban la barrera del despacho de Mariela.
 */
function defensaPlan(): GymPlan {
  const { g, rect, office, mat, out } = blank();
  office();
  rect(1, 6, 26, 17, 'Y');
  rect(10, 18, 17, 18, 'Y');
  // patio central adoquinado y tapetes de entrenamiento en ambas alas y garitas
  rect(12, 6, 15, 17, 'Ϲ');
  rect(3, 13, 6, 16, 'Ϲ'); rect(21, 13, 24, 16, 'Ϲ');
  rect(3, 7, 6, 9, 'Ϲ'); rect(21, 7, 24, 9, 'Ϲ');
  // muros reforzados que separan el patio central de las alas oeste y este
  rect(9, 6, 9, 17, 'x'); rect(18, 6, 18, 17, 'x');
  g[15][9] = 'Y'; g[16][9] = 'Y';     // paso libre al ala oeste (patio de capoeira)
  g[15][18] = 'Ԙ'; g[16][18] = 'Ԙ';   // acceso al ala este (barrera B_SE)
  // divisoria horizontal entre patios de entrenamiento y garitas del norte
  rect(1, 11, 8, 11, 'x'); rect(19, 11, 26, 11, 'x');
  g[11][10] = 'ϼ'; g[11][11] = 'ϼ'; g[11][16] = 'ϼ'; g[11][17] = 'ϼ';
  // trincheras de bolsas de arena en los recorridos tácticos y flancos del patio central
  for (const [x, y] of [
    [3, 15], [4, 15], [7, 13], [7, 14], [1, 17], [8, 17],           // ala suroeste (capoeira)
    [4, 9], [5, 9], [7, 7], [1, 10], [8, 10],                       // garita noroeste
    [23, 15], [24, 15], [20, 13], [20, 14], [19, 17], [26, 17],     // ala sureste (karate)
    [22, 9], [23, 9], [20, 7], [19, 10], [26, 10],                  // garita noreste
    [10, 13], [17, 13], [10, 7], [17, 7],                           // parapetos del patio central
  ]) g[y][x] = 'ϼ';
  for (const x of [2, 5, 8, 19, 22, 25]) g[5][x] = 'ϻ';
  mat();
  const puzzle: Puzzle = {
    gates: [
      { id: 'B_SE', tiles: [[18, 15], [18, 16]], closed: 'Ԙ', open: 'Y' },
      { id: 'B_NW', tiles: [[4, 11], [5, 11]], closed: 'Ԙ', open: 'Y' },
      { id: 'B_NE', tiles: [[22, 11], [23, 11]], closed: 'Ԙ', open: 'Y' },
      { id: 'B_MID', tiles: [12, 13, 14, 15].map((x) => [x, 11] as [number, number]), closed: 'Ԙ', open: 'Ϲ' },
      { id: 'L1', tiles: [[11, 5]], closed: 'ԓ', open: 'Ԕ' },
      { id: 'L2', tiles: [[16, 5]], closed: 'ԓ', open: 'Ԕ' },
      { id: 'B_CMD', tiles: [12, 13, 14, 15].map((x) => [x, 5] as [number, number]), closed: 'Ԙ', open: 'Y', allGates: ['L1', 'L2'] },
    ],
    levers: [
      { id: 'c1', x: 2, y: 13, flips: ['B_SE', 'B_NW'] },
      { id: 'c2', x: 2, y: 7, flips: ['B_NE', 'L1'] },
      { id: 'c3', x: 25, y: 13, flips: ['B_MID', 'B_NW'] },
      { id: 'c4', x: 25, y: 7, flips: ['L2'] },
    ],
    goal: [13, 5],
    use: ['Activaste el puesto de control. Se oyen moverse las barreras del cuartel.', 'Desactivaste el puesto de control. Las barreras cambian de lugar.'],
    hint: [
      'El cuartel se recorre por sectores: cada puesto de control mueve más de una barrera y las garitas del norte arman las balizas.',
      'La barrera del despacho de Mariela recién sube cuando las dos balizas de la pared están encendidas.',
    ],
  };
  return {
    tiles: out(),
    leader: { x: 13, y: 2 },
    trainers: [
      { x: 6, y: 15, dir: 'left' },
      { x: 21, y: 15, dir: 'right' },
      { x: 11, y: 8, dir: 'right' },
    ],
    guide: { x: 11, y: 17 },
    puzzle,
  };
}


/**
 * MGAP (Tacuarembó, planta): la Expo Rural, al estilo de la Rural del Prado. Un hall de feria con puestos de artesanías,
 * mate y asado, una pista de jura con sus bretes frente al palco del ministro, y dos pabellones (bovinos al oeste, ovinos
 * al este) con corrales de exposición. Mecánica: cada animal de exposición se lleva de tiro hasta su brete en la pista
 * (el animal pisa las mismas casillas que el jugador, una atrás). Con el criollo del hall en su brete se abre el pabellón
 * de bovinos; con el novillo, el de ovinos; con la oveja, la tranquera del palco de Ramón.
 */
export const EXPO = {
  PISTA: 'ᐁ', RAIL: 'ᐂ', GATE: 'ᐃ', GATE_OPEN: 'ᐄ', BRETE_EQ: 'ᐅ', BRETE_BO: 'ᐆ', BRETE_OV: 'ᐇ', PLAQUE: 'ᐈ', PLAQUE_WON: 'ᐉ',
  RAIL_V: 'ᐑ', GATE_V: 'ᐒ', GATE_V_OPEN: 'ᐓ',
  STRAW: 'ᐊ', CRAFTS: 'ᐋ', MATE: 'ᐌ', GRILL: 'ᐍ', TRACTOR_L: 'ᐎ', TRACTOR_R: 'ᐏ', TROUGH: 'ᐐ',
};
function mgapPlan(): GymPlan {
  const { g, rect, office, mat, out } = blank();
  const E = EXPO;
  office();
  // la pared del fondo: banderines (ϻ) y los carteles de la jura sobre cada brete; la tranquera del palco en el medio
  for (let x = 1; x <= 26; x++) g[5][x] = x % 2 ? 'ϻ' : 'x';
  rect(13, 5, 14, 5, E.GATE);
  for (const x of [9, 11, 16, 18]) g[5][x] = E.PLAQUE;
  // pista de jura: aserrín, baranda blanca alrededor; los bretes en la baranda del norte, frente al palco
  rect(8, 6, 19, 13, E.RAIL); rect(9, 7, 18, 12, E.PISTA);
  g[6][9] = E.BRETE_EQ; g[6][11] = E.BRETE_BO; g[6][13] = E.PISTA; g[6][14] = E.PISTA; g[6][16] = E.BRETE_OV; g[6][18] = E.BRETE_BO;
  g[13][13] = E.PISTA; g[13][14] = E.PISTA;                                   // entrada a la pista desde el hall
  rect(8, 9, 8, 10, E.GATE); rect(19, 9, 19, 10, E.GATE);                     // tranqueras de los pabellones
  // pabellón de bovinos (oeste) y de ovinos (este): pasillo de ladrillo y corrales con cama de paja
  rect(1, 6, 7, 12, 'Y'); rect(20, 6, 26, 12, 'Y');
  // corrales: cama de paja con comedero, cercados con la baranda blanca hacia el pasillo
  const pen = (x1: number, x2: number, y1: number, y2: number, railX: number, railY: number, trough: [number, number]) => {
    rect(x1, y1, x2, y2, E.STRAW);
    rect(railX, Math.min(y1, railY), railX, Math.max(y2, railY), E.RAIL);
    rect(Math.min(x1, railX), railY, Math.max(x2, railX), railY, E.RAIL);
    g[trough[1]][trough[0]] = E.TROUGH;
  };
  pen(1, 3, 6, 7, 4, 8, [3, 6]); pen(1, 3, 12, 12, 4, 11, [3, 12]);
  pen(24, 26, 6, 7, 23, 8, [24, 6]); pen(24, 26, 12, 12, 23, 11, [24, 12]);
  g[6][7] = 'א'; g[12][7] = 'א'; g[12][6] = 'Ξ'; g[6][20] = 'א'; g[12][20] = 'א'; g[12][21] = 'Ξ';
  // el hall de la feria
  rect(1, 14, 26, 18, 'Y');
  g[14][1] = E.CRAFTS; g[14][2] = E.CRAFTS; g[14][4] = E.MATE; g[14][5] = E.MATE;
  g[17][1] = E.GRILL; g[17][2] = E.GRILL;
  g[17][7] = E.TRACTOR_L; g[17][8] = E.TRACTOR_R;
  g[14][20] = 'א'; g[14][21] = 'Ξ';
  // el box de los criollos: dos caballos; la puerta del box queda abierta
  rect(24, 14, 26, 15, E.STRAW); rect(23, 14, 23, 16, E.RAIL); rect(23, 16, 26, 16, E.RAIL); g[16][25] = E.GATE_OPEN;
  g[17][19] = 'N'; g[17][10] = 'N';
  g[14][9] = E.CRAFTS; g[14][10] = E.CRAFTS; g[14][17] = E.MATE; g[14][18] = E.MATE;
  mat();
  // la baranda que corre de norte a sur se dibuja de costado (y sus tranqueras también)
  const along = (c: string | undefined) => c === E.RAIL || c === E.GATE || c === E.GATE_OPEN || c === 'x' || c === 'ϻ';
  for (let y = 1; y < 19; y++) for (let x = 1; x < 27; x++) {
    const c = g[y][x];
    if (c !== E.RAIL && c !== E.GATE) continue;
    if (along(g[y][x - 1]) || along(g[y][x + 1])) continue;
    if ([E.RAIL, E.GATE, E.RAIL_V, E.GATE_V, 'x', 'ϻ', E.PLAQUE, E.PLAQUE_WON].includes(g[y - 1][x]) || [E.RAIL, E.GATE].includes(g[y + 1][x])) g[y][x] = c === E.RAIL ? E.RAIL_V : E.GATE_V;
  }
  const puzzle: Puzzle = {
    gates: [
      { id: 'P_BO', tiles: [[8, 9], [8, 10]], closed: E.GATE_V, open: E.GATE_V_OPEN, judged: 'EQ' },
      { id: 'P_OV', tiles: [[19, 9], [19, 10]], closed: E.GATE_V, open: E.GATE_V_OPEN, judged: 'BO' },
      { id: 'PALCO', tiles: [[13, 5], [14, 5]], closed: E.GATE, open: E.GATE_OPEN, judged: 'OV' },
      { id: 'C_EQ', tiles: [[9, 5]], closed: E.PLAQUE, open: E.PLAQUE_WON, judged: 'EQ' },
      { id: 'C_BO', tiles: [[11, 5]], closed: E.PLAQUE, open: E.PLAQUE_WON, judged: 'BO' },
      { id: 'C_OV', tiles: [[16, 5]], closed: E.PLAQUE, open: E.PLAQUE_WON, judged: 'OV' },
      { id: 'C_CAMPEON', tiles: [[18, 5]], closed: E.PLAQUE_WON, open: E.PLAQUE_WON },
    ],
    levers: [],
    herds: [
      { id: 'EQ', brete: [9, 6], name: 'el caballo criollo', kind: 'equinos' },
      { id: 'BO', brete: [11, 6], name: 'el novillo Hereford', kind: 'bovinos' },
      { id: 'OV', brete: [16, 6], name: 'la oveja Corriedale', kind: 'ovinos', f: true },
    ],
    goal: [13, 4],
    hint: [
      'Hoy es la jura de la Expo Rural. Ramón mira todo desde el palco y quiere ver cómo trata cada retador a los animales.',
      'Cada animal de exposición tiene su brete en la pista. Hablale para tomarlo del cabestro: te sigue a un paso. Para dejarlo en el brete, entrá vos primero y salí por donde viniste.',
      'Cuando un animal queda jurado le cuelgan la cucarda y se abre la tranquera del pabellón que sigue.',
    ],
  };
  const critter = (x: number, y: number, sp: string, text: string, wander = true) => ({ x, y, look: `animal:${sp}`, dir: 'down', wander, critter: true, text: [text] });
  const herd = (x: number, y: number, sp: string, id: string, text: string) => ({ x, y, look: `animal:${sp}`, dir: 'down', critter: true, herd: id, text: [text] });
  return {
    tiles: out(), leader: { x: 13, y: 2 },
    trainers: [{ x: 6, y: 7, dir: 'down' }, { x: 21, y: 7, dir: 'down' }],
    guide: { x: 11, y: 17 },
    puzzle,
    npcs: [
      herd(25, 14, 'criollo', 'EQ', 'Un caballo criollo de exposición, cepillado y con la crin trenzada. Tiene el cabestro colgando.'),
      herd(1, 10, 'novillo', 'BO', 'Un novillo Hereford de exposición, bañado y peinado para la jura. Está atado al palenque.'),
      herd(26, 10, 'oveja', 'OV', 'Una oveja Corriedale de exposición, con el vellón recién esquilado en los bordes. Espera tranquila.'),
      critter(24, 15, 'alazan', 'Un alazán del haras de Tacuarembó. Lo traen para el desfile, no para la jura.', false),
      critter(18, 6, 'toro', 'El Gran Campeón de la Expo del año pasado. Tiene la cucarda tricolor colgada del brete.', false),
      critter(2, 7, 'ternero', 'Un ternero de cabaña, todavía chico para la jura. Muge apenas te ve.'),
      critter(1, 12, 'novillo', 'Un Aberdeen Angus negro, de los que se rematan esta tarde.'),
      critter(25, 6, 'carnero', 'Un carnero Merino con los cuernos en espiral. Mira de costado.'),
      critter(26, 12, 'oveja', 'Una oveja de la cabaña de al lado. Rumia y no se mueve.'),
      { x: 12, y: 8, look: 'gaucho', dir: 'down', name: 'Jurado', text: ['Soy el jurado de la Expo. Acá se juzga cómo está criado cada animal, no quién lo trae.', 'El criollo va al brete de equinos, el novillo al de bovinos y la oveja al de ovinos. Cada brete tiene su cartel arriba.'] },
      { x: 3, y: 15, look: 'girl', dir: 'up', name: 'Artesana', text: ['Ponchos de lana, mates de calabaza tallados y riendas de cuero trenzado. Todo hecho en Tacuarembó.'] },
      { x: 5, y: 15, look: 'oldman', dir: 'up', name: 'Matero', text: ['Yerba, termos y bombillas. En la Rural no se camina sin el mate abajo del brazo.'] },
      { x: 3, y: 17, look: 'gaucho', dir: 'left', name: 'Asador', text: ['Asado con cuero desde las seis de la mañana. Al ministro le guardo la mejor tira.'] },
      { x: 16, y: 16, look: 'abuela', dir: 'up', name: 'Visitante', text: ['Vengo a la Expo todos los años desde que era chica. Lo mejor es la jura: hoy se ve quién crió bien a sus animales.'] },
      { x: 9, y: 16, look: 'boy', dir: 'left', name: 'Gurí', text: ['¡Mirá el tractor de exposición! Dicen que ara solo una chacra entera en un día.'] },
    ],
    reads: {
      '1,14': 'Puesto de artesanías: ponchos, mates tallados, cuchillos con cabo de asta y riendas trenzadas.',
      '2,14': 'Puesto de artesanías: ponchos, mates tallados, cuchillos con cabo de asta y riendas trenzadas.',
      '4,14': 'Puesto del mate: yerba de varias marcas, termos y bombillas de alpaca.',
      '5,14': 'Puesto del mate: yerba de varias marcas, termos y bombillas de alpaca.',
      '1,17': 'La parrilla del asado con cuero. El humo se siente en todo el hall.',
      '2,17': 'La parrilla del asado con cuero. El humo se siente en todo el hall.',
      '9,14': 'Puesto de quesos y dulces caseros de las estancias de la zona.',
      '10,14': 'Puesto de quesos y dulces caseros de las estancias de la zona.',
      '17,14': 'Puesto de la Sociedad de Fomento Rural: folletos de semillas, praderas y sanidad animal.',
      '18,14': 'Puesto de la Sociedad de Fomento Rural: folletos de semillas, praderas y sanidad animal.',
      '7,17': 'Un tractor nuevo, lustrado para la muestra de maquinaria agrícola.',
      '8,17': 'Un tractor nuevo, lustrado para la muestra de maquinaria agrícola.',
      '9,5': 'Brete de equinos.', '11,5': 'Brete de bovinos.', '16,5': 'Brete de ovinos.', '18,5': 'Gran Campeón del año pasado.',
    },
  };
}


/** Lavalleja (Treinta y Tres, roca): a quarry cut by a river. One stone bridge joins the bank where you arrive with the far bank. */
function lavallejaPlan(): GymPlan {
  const { g, rect, out } = blank();
  rect(17, 1, 24, 4, 'Y'); rect(20, 1, 21, 4, 'A'); for (const [x, y] of [[17, 1], [24, 1], [17, 4], [24, 4]]) g[y][x] = 'N';
  g[0][20] = 'X'; g[0][21] = 'Z';
  rect(19, 5, 22, 5, 'Y');
  rect(1, 6, 26, 17, 'Y'); rect(12, 6, 14, 17, 'ϸ');                 // the river cuts the quarry in two
  rect(4, 18, 9, 18, 'Y'); g[19][6] = 'm'; g[19][7] = 'm';
  for (const [x, y] of [[2, 7], [3, 15], [8, 16], [16, 8], [24, 7], [17, 15], [22, 12], [25, 16], [19, 9], [26, 11]]) g[y][x] = 'ϼ';
  for (let x = 2; x < 26; x += 3) if (g[5][x] === 'x') g[5][x] = 'ϻ';
  // granite blocks ('Ӿ') on the west bank: pushed into the river they fill a tile; three in a row make a crossing
  // they travel along a lane (rows 9-10) walled in by boulders: row 10 lets the player walk beside them
  rect(2, 8, 11, 8, 'ϼ'); rect(2, 11, 11, 11, 'ϼ');
  for (const [x, y] of [[3, 9], [5, 9], [7, 9], [9, 9]]) g[y][x] = 'Ӿ';
  const puzzle: Puzzle = { gates: [], levers: [], goal: [20, 5], hint: ['Los bloques de granito se empujan hacia el río y lo rellenan de a una casilla. El río es ancho: un solo bloque no alcanza.'] };
  return { tiles: out(), leader: { x: 20, y: 2 }, trainers: [{ x: 9, y: 13, dir: 'right' }, { x: 20, y: 10, dir: 'left' }], guide: { x: 3, y: 17 }, puzzle };
}


/** Boiso (Florida, volador): an airfield hangar; engines and fuselages stand in two rows beside a marked runway. */
function boisoPlan(): GymPlan {
  const { g, rect, office, mat, out } = blank();
  office(); rect(1, 6, 26, 17, 'Y'); rect(10, 18, 17, 18, 'Y');
  rect(12, 6, 15, 17, 'Ϲ');
  // three hangar walls cut the field; each is crossed on the runway through a spinning propeller
  for (const y of [9, 12, 15]) { rect(1, y, 26, y, 'ϻ'); rect(12, y, 15, y, 'Ԗ'); }
  for (const [x, y] of [[3, 7], [7, 10], [20, 10], [24, 7], [4, 13], [22, 13], [8, 16], [21, 16]]) { g[y][x] = 'ϼ'; g[y][x + 1] = 'ϼ'; }
  for (let x = 2; x < 26; x += 3) g[5][x] = 'ϻ';
  mat();
  const gate = (id, y, ph) => ({ id, tiles: [12, 13, 14, 15].map((x) => [x, y] as [number, number]), closed: 'Ԗ', open: 'Ϲ', closedPhases: [ph] });
  const puzzle: Puzzle = { gates: [gate('H1', 15, 0), gate('H2', 12, 1), gate('H3', 9, 0)], levers: [], period: 6, phases: 2, goal: [13, 5], hint: ['Las hélices giran por turnos: cuando una frena, la otra arranca. Se cruza entre una y otra.'] };
  return { tiles: out(), leader: { x: 13, y: 2 }, trainers: [{ x: 9, y: 10, dir: 'right' }, { x: 20, y: 13, dir: 'left' }], guide: { x: 22, y: 17 }, puzzle };
}


/** ANCAP (Durazno, fuego): a refinery. The floor is molten metal; the way through is a snaking steel walkway. */
function ancapPlan(): GymPlan {
  const { g, rect, office, mat, out } = blank();
  office(); rect(1, 6, 26, 17, 'ϸ'); rect(10, 18, 17, 18, 'Y');
  for (const [a, b, c, d] of [[12, 16, 15, 17], [3, 16, 15, 17], [3, 12, 4, 17], [3, 12, 24, 13], [23, 8, 24, 13], [5, 8, 24, 9], [5, 6, 6, 9], [5, 6, 15, 7]]) rect(a, b, c, d, 'Ϲ');
  for (let x = 2; x < 26; x += 3) g[5][x] = 'ϻ';
  mat();
  // fire jets cross the walkway in three places; valves beside it close one jet and open another
  const jet = (id, tiles, init) => ({ id, tiles: tiles as [number, number][], closed: 'ӿ', open: 'Ϲ', init: init as 'open' | 'closed' });
  const puzzle: Puzzle = {
    gates: [jet('G1', [[3, 14], [4, 14]], 'closed'), jet('G2', [[23, 10], [24, 10]], 'open'), jet('G3', [[5, 8], [6, 8]], 'closed')],
    levers: [{ id: 'k1', x: 2, y: 16, flips: ['G1', 'G2'] }, { id: 'k2', x: 18, y: 14, flips: ['G2', 'G3'] }, { id: 'k3', x: 14, y: 10, flips: ['G1', 'G3'] }],
    goal: [13, 5],
    use: ['Giraste la válvula. Se oye correr gas por los caños.', 'Volviste la válvula a su lugar. Se oye correr gas por los caños.'],
    hint: ['Cada válvula cierra un chorro y abre otro. Mirá antes de girarla: hay chorros que ya están abiertos.'],
  };
  return { tiles: out(), leader: { x: 13, y: 2 }, trainers: [{ x: 14, y: 13, dir: 'left' }, { x: 9, y: 8, dir: 'right' }], guide: { x: 4, y: 17 }, puzzle };
}


/** INAVI (Canelones, bicho): a vineyard hedge maze, different every gym but always solvable; trainers wait at junctions. */
function inaviPlan(): GymPlan {
  const { g, rect, office, mat, out } = blank();
  office(9, 16, 11, 12); rect(1, 6, 26, 17, 'ϸ');
  const NC = 8, NR = 4, ox = 2, oy = 6;
  const rand = rng('inavi-maze');
  const seen = new Set<number>(); const parent = new Map<number, number>();
  const key = (i, j) => j * NC + i;
  const start: [number, number] = [3, NR - 1];
  const stack: [number, number][] = [start]; seen.add(key(...start));
  while (stack.length) {
    const [i, j] = stack[stack.length - 1];
    const nx = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([dx, dy]) => [i + dx, j + dy] as [number, number]).filter(([a, b]) => a >= 0 && a < NC && b >= 0 && b < NR && !seen.has(key(a, b)));
    if (!nx.length) { stack.pop(); continue; }
    const n = nx[Math.floor(rand() * nx.length)];
    seen.add(key(...n)); parent.set(key(...n), key(i, j)); stack.push(n);
  }
  const cell = (k) => [k % NC, Math.floor(k / NC)] as [number, number];
  for (let k = 0; k < NC * NR; k++) { const [i, j] = cell(k); rect(ox + 3 * i, oy + 3 * j, ox + 3 * i + 1, oy + 3 * j + 1, 'Y'); }
  for (const [c, p] of parent) {
    const [ci, cj] = cell(c), [pi, pj] = cell(p);
    if (ci !== pi) rect(ox + 3 * Math.min(ci, pi) + 2, oy + 3 * cj, ox + 3 * Math.min(ci, pi) + 2, oy + 3 * cj + 1, 'Y');
    else rect(ox + 3 * ci, oy + 3 * Math.min(cj, pj) + 2, ox + 3 * ci + 1, oy + 3 * Math.min(cj, pj) + 2, 'Y');
  }
  // the exit cell (top row, under the office door) and the way to it
  const exit: [number, number] = [3, 0];
  const route: number[] = []; for (let k: number | undefined = key(...exit); k !== undefined; k = parent.get(k)) route.unshift(k);
  rect(ox + 3 * 3, 5, ox + 3 * 3 + 1, 5, 'Y');
  rect(10, 18, 17, 18, 'Y'); rect(ox + 3 * 3, 17, ox + 3 * 3 + 1, 18, 'Y'); g[19][ox + 9] = 'm'; g[19][ox + 10] = 'm';
  // insect habitat: hedges with grapes, flowers and cobwebs, bee hives and giant mushrooms (all solid, same as the hedge they replace)
  const deco = rng('inavi-habitat');
  for (let y = 6; y <= 17; y++) for (let x = 1; x <= 26; x++) if (g[y][x] === 'ϸ') { const d = deco(); g[y][x] = d < 0.14 ? 'Ұ' : d < 0.26 ? 'ұ' : d < 0.32 ? 'Ҳ' : d < 0.36 ? 'ҳ' : d < 0.4 ? 'Ҵ' : 'ϸ'; }
  for (const [x, y] of [[2, 18], [25, 18]]) g[y][x] = 'ҳ';
  for (const [x, y] of [[4, 2], [5, 3], [22, 2], [21, 3], [6, 1], [20, 1]]) g[y][x] = 'N';
  const spot = (n: number) => { const [i, j] = cell(route[Math.min(route.length - 1, Math.max(1, Math.floor((route.length * n))))]); return { x: ox + 3 * i, y: oy + 3 * j }; };
  const t1 = spot(0.35), t2 = spot(0.7);
  // swarms plug some of the connectors along the route, taking turns: every 10 steps the closed ones open and the others close
  const link = (k: number) => {
    const [ci, cj] = cell(route[k + 1]), [pi, pj] = cell(route[k]);
    return ci !== pi ? [0, 1].map((d) => [ox + 3 * Math.min(ci, pi) + 2, oy + 3 * cj + d] as [number, number]) : [0, 1].map((d) => [ox + 3 * ci + d, oy + 3 * Math.min(cj, pj) + 2] as [number, number]);
  };
  const swarmLinks = [1, 3, 5, 7].filter((k) => k + 1 < route.length - 1);
  const puzzle: Puzzle = {
    gates: swarmLinks.map((k, n) => ({ id: `S${n}`, tiles: link(k), closed: 'ԕ', open: 'Y', closedPhases: [n % 2] })),
    levers: [], period: 10, phases: 2, goal: [ox + 9, 5],
    hint: ['Los enjambres cambian de pasillo cada tanto: lo que está cerrado ahora se abre enseguida. Con paciencia se cruza.'],
  };
  return { tiles: out(), leader: { x: 13, y: 2 }, trainers: [{ ...t1, dir: 'down' }, { ...t2, dir: 'down' }], guide: { x: 13, y: 18 }, puzzle };
}

/** UTE (Montevideo, eléctrico): the power station. A live transformer hub in the middle; the ring around it is the only way, with generators at the corners. */
function utePlan(): GymPlan {
  const { g, rect, office, mat, out } = blank();
  office(); rect(1, 6, 26, 17, 'Y'); rect(10, 18, 17, 18, 'Y');
  rect(9, 8, 18, 14, 'ϸ');
  rect(12, 6, 15, 7, 'Ϲ'); rect(12, 15, 15, 17, 'Ϲ'); rect(3, 6, 3, 17, 'Ϲ'); rect(24, 6, 24, 17, 'Ϲ');
  for (const [x, y] of [[1, 6], [26, 6], [1, 17], [26, 17], [6, 9], [6, 14], [21, 9], [21, 14]]) { g[y][x] = 'ϼ'; }
  for (let x = 2; x < 26; x += 2) g[5][x] = 'ϻ';
  mat();
  // the armoured door of the director's office opens only with the four lamps above it lit; four breakers switch the lamps in pairs
  const lamp = (id, x) => ({ id, tiles: [[x, 5]] as [number, number][], closed: 'ԓ', open: 'Ԕ' });
  const puzzle: Puzzle = {
    gates: [lamp('L1', 9), lamp('L2', 10), lamp('L3', 17), lamp('L4', 18),
      { id: 'D', tiles: [12, 13, 14, 15].map((x) => [x, 5] as [number, number]), closed: 'Ӽ', open: 'Y', allGates: ['L1', 'L2', 'L3', 'L4'] }],
    levers: [{ id: 'b1', x: 2, y: 9, flips: ['L1', 'L2'] }, { id: 'b2', x: 25, y: 9, flips: ['L2', 'L3'] }, { id: 'b3', x: 2, y: 14, flips: ['L3', 'L4'] }, { id: 'b4', x: 25, y: 14, flips: ['L4', 'L1'] }],
    goal: [13, 5],
    use: ['Subiste la llave del tablero. Se oye un zumbido y algunas luces cambian.', 'Bajaste la llave del tablero. Se oye un zumbido y algunas luces cambian.'],
    hint: ['La puerta blindada de la oficina se abre con las cuatro luces prendidas. Cada tablero cambia dos luces vecinas.'],
  };
  return { tiles: out(), leader: { x: 13, y: 2 }, trainers: [{ x: 24, y: 7, dir: 'down' }, { x: 3, y: 7, dir: 'down' }], guide: { x: 10, y: 17 }, puzzle };
}

/**
 * Instituto de Colonización (Trinidad, tierra): un galpón de campo partido por dos alambrados. Cada tramo tiene una
 * parcela cercada con una sola entrada; su tranquera se abre cuando la parcela queda arada entera, y la tierra arada no
 * se vuelve a pisar (si se pisa un surco, la parcela queda sin arar otra vez). Los tacurús obligan a pensar el recorrido.
 * La última parcela está frente a la oficina de Elena. Lo que no se alcanza son chacras ya sembradas.
 */
function incPlan(): GymPlan {
  const { g, rect, out } = blank();
  const SOIL = 'Ԛ', FENCE = 'Ԝ', GATE = 'ԝ', TACURU = 'ԟ', CROP = 'Ԡ';
  // la oficina de Elena
  rect(10, 1, 17, 4, 'Y'); rect(13, 1, 14, 4, 'A'); for (const [x, y] of [[10, 1], [17, 1], [10, 4], [17, 4]]) g[y][x] = 'N';
  g[0][13] = 'X'; g[0][14] = 'Z';
  rect(12, 5, 15, 5, FENCE);
  // el galpón: tres tramos (sur, medio y norte) separados por alambrados
  rect(1, 6, 26, 17, 'Y');
  rect(1, 14, 26, 14, FENCE); rect(1, 10, 26, 10, FENCE);
  rect(10, 18, 17, 18, 'Y'); g[19][13] = 'm'; g[19][14] = 'm';
  type Box = { id: string; x1: number; y1: number; x2: number; y2: number; entry: [number, number]; gap: [number, number]; gate: [number, number]; tacurus: [number, number][] };
  const boxes: Box[] = [
    { id: 'A', x1: 18, y1: 15, x2: 21, y2: 17, entry: [18, 17], gap: [17, 17], gate: [19, 14], tacurus: [[20, 16]] },
    { id: 'B', x1: 4, y1: 11, x2: 8, y2: 13, entry: [8, 13], gap: [9, 13], gate: [5, 10], tacurus: [[6, 11]] },
    { id: 'C', x1: 11, y1: 6, x2: 16, y2: 9, entry: [11, 9], gap: [10, 9], gate: [13, 5], tacurus: [[13, 8], [15, 7]] },
  ];
  const plots = boxes.map((b) => {
    rect(b.x1 - 1, b.y1, b.x1 - 1, b.y2, FENCE); rect(b.x2 + 1, b.y1, b.x2 + 1, b.y2, FENCE);
    rect(b.x1, b.y1, b.x2, b.y2, SOIL);
    for (const [x, y] of b.tacurus) g[y][x] = TACURU;
    g[b.gap[1]][b.gap[0]] = 'Y';
    const tiles: [number, number][] = [];
    for (let y = b.y1; y <= b.y2; y++) for (let x = b.x1; x <= b.x2; x++) if (g[y][x] === SOIL) tiles.push([x, y]);
    return { id: b.id, tiles, entry: b.entry };
  });
  // lo que queda del otro lado de cada parcela (no se llega): chacras ya sembradas y algún tacurú
  rect(23, 15, 26, 17, CROP); rect(1, 11, 2, 13, CROP); rect(18, 6, 26, 9, CROP);
  for (const [x, y] of [[24, 16], [21, 8], [25, 7]]) g[y][x] = TACURU;
  // fardos, rollos y bolsas de semilla en lo que se recorre
  for (const [x, y, c] of [[1, 15, 'א'], [2, 15, 'א'], [1, 17, 'Ξ'], [6, 17, 'ϼ'], [8, 15, 'ϼ'], [25, 11, 'א'], [26, 11, 'Ξ'], [22, 13, 'ϼ'], [1, 6, 'Ξ'], [2, 6, 'א'], [1, 9, 'ϼ']] as [number, number, string][]) g[y][x] = c;
  // planos de las colonias en la pared del fondo
  for (const x of [2, 5, 8, 19, 22, 25]) g[5][x] = 'ϻ';
  const puzzle: Puzzle = {
    gates: boxes.map((b) => ({ id: `T${b.id}`, tiles: [b.gate], closed: GATE, open: 'Ԟ', plowed: b.id })),
    levers: [], plots, goal: [13, 4],
    hint: ['Elena entrega la tierra a quien la trabaja. Cada parcela tiene una tranquera que se abre recién cuando la parcela está arada entera.', 'La tierra arada no se pisa de nuevo: si pisás un surco, la parcela queda como al principio.'],
  };
  return { tiles: out(), leader: { x: 13, y: 2 }, trainers: [{ x: 12, y: 11, dir: 'down' }, { x: 8, y: 6, dir: 'down' }], guide: { x: 11, y: 17 }, puzzle };
}

const FLIP = { left: 'right', right: 'left', up: 'up', down: 'down' };

/** Re-lay a gym interior with plan `i` (0-11): plans 6-11 are the mirror images of 0-5. */
export function layoutGym(m, i, id = '') {
  const made = ({ correo: correoPlan, ose: osePlan, anglo: angloPlan, quiroga: quirogaPlan, defensa: defensaPlan, mgap: mgapPlan, lavalleja: lavallejaPlan, boiso: boisoPlan, ancap: ancapPlan, inavi: inaviPlan, ute: utePlan, inc: incPlan } as Record<string, () => any>)[(m.npcs ?? []).find((n) => n.leader)?.leader];
  const bespoke = !!made;
  const plan = made ? (made as any)(id) : PLANS[i % PLANS.length];
  if ((plan as any).warps) m.warps = (plan as any).warps;
  if ((plan as any).reads) m.reads = { ...(m.reads ?? {}), ...(plan as any).reads };
  const mirror = !bespoke && i >= PLANS.length;
  const fx = (x) => (mirror ? 11 - x : x);
  const lead = (plan as any).leader ?? { x: 5, y: 2 };
  m.tiles = plan.tiles.map((r) => (mirror ? [...r].reverse().join('') : r));
  const trainers = (m.npcs ?? []).filter((n) => n.trainer);
  const leader = (m.npcs ?? []).find((n) => n.script === 'leader');
  const guide = (m.npcs ?? []).find((n) => !n.trainer && n.script !== 'leader');
  if (leader) { leader.x = lead.x; leader.y = lead.y; if (lead.dir) leader.dir = lead.dir; }
  trainers.forEach((n, k) => { const s = plan.trainers[k % plan.trainers.length]; n.x = fx(s.x); n.y = s.y; n.dir = mirror ? FLIP[s.dir] : s.dir; });
  if (guide) { guide.x = fx(plan.guide.x); guide.y = plan.guide.y; }
  // la gente y los animales propios del plan (la Expo Rural): se agregan una sola vez, después del guía
  for (const n of (plan as any).npcs ?? []) if (!(m.npcs ?? []).some((o) => o.x === n.x && o.y === n.y)) (m.npcs ??= []).push(n);
  // this gym's mechanism: the guide at the door tells what it is (never how to solve it), barriers wait for their guard
  const pz = (plan as any).puzzle as Puzzle | undefined;
  if (pz) {
    const ids = trainers.map((n) => n.trainer.id);
    m.puzzle = { ...pz, gates: pz.gates.map((g) => (g.beaten ? { ...g, beatenIds: g.beaten.map((k) => ids[k]).filter(Boolean) } : g)) };
    applyPuzzle(m.tiles, m.puzzle, { on: new Set(), steps: 0, beaten: () => false });
    if (guide && pz.hint) guide.text = [...(Array.isArray(guide.text) ? guide.text : [guide.text]), ...pz.hint];
    else if (pz.hint) (m.npcs ??= []).push({ x: plan.guide.x, y: plan.guide.y, look: 'oldman', dir: 'down', text: pz.hint });
  }
}
