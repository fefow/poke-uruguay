// Mi Zoo (Rivera): el parque del Safari y su boletería.
//  - La boletería (safari_gate) es la entrada de un zoológico: ventanilla de venta de entradas con el boletero, los
//    molinetes con la guardaparque que controla el paso, el portón al parque, el mapa de los cuatro sectores, afiches
//    de fauna y el exhibidor de folletos. Se paga en la ventanilla y se pasa por el molinete (story.ts: safari_clerk).
//  - El parque (safari) es grande y tiene cuatro sectores, cada uno con su paisaje y sus criaturas: el Monte nativo
//    (noroeste, árboles cerrados con claros), la Serranía (noreste, cerros, piedras y tunas), la Pampa (suroeste,
//    pastizales abiertos con postes de hornero) y el Bañado (sureste, lagunas con totoras y sauces). Los separa un
//    cruce de senderos de pasto corto con la plaza de la entrada abajo. Al cruzar de sector aparece su nombre.
//    Las criaturas de agua solo salen en las lagunas (canoa o caña); las demás, en el pastizal de cada sector.
import type { MapDef } from '../types.ts';
import { room } from './map-kit.ts';
import { rng } from './map-gen.ts';

export const SAFARI_W = 60, SAFARI_H = 46;
/** Where the visitor appears after the turnstile, and the guard who walks you out. */
export const SAFARI_START = { x: 29, y: 42 };
const GUARD = { x: 28, y: 42 };

type Zone = { id: string; name: string; x: number; y: number; w: number; h: number };
// The four sectors split the map at the crossing of the two walkways (x 28-31, y 21-23); the walkways themselves
// belong to the nearest sector so every tile has one.
export const SAFARI_ZONES: Zone[] = [
  { id: 'monte', name: 'Monte nativo', x: 0, y: 0, w: 30, h: 22 },
  { id: 'sierra', name: 'Serranía', x: 30, y: 0, w: 30, h: 22 },
  { id: 'pampa', name: 'Pampa', x: 0, y: 22, w: 30, h: 24 },
  { id: 'banado', name: 'Bañado', x: 30, y: 22, w: 30, h: 24 },
];

const SOLID = new Set('#qpRμИוñöԟДРЪСד~FS'.split(''));
const WALK = (c: string) => !SOLID.has(c);

function buildPark(): string[] {
  const W = SAFARI_W, H = SAFARI_H;
  const r = rng('mi-zoo-2');
  const g: string[][] = Array.from({ length: H }, () => Array(W).fill('.'));
  const set = (x: number, y: number, c: string) => { if (x > 0 && y > 0 && x < W - 1 && y < H - 1) g[y][x] = c; };
  const get = (x: number, y: number) => g[y]?.[x];
  const blob = (cx: number, cy: number, rx: number, ry: number, c: string | ((x: number, y: number) => void), rough = 0.25) => {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d <= 1 - rough + r() * rough * 2) { if (typeof c === 'string') set(x, y, c); else c(x, y); }
    }
  };
  const inRect = (x: number, y: number, x0: number, y0: number, x1: number, y1: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const scatter = (n: number, x0: number, y0: number, x1: number, y1: number, c: string, on = '.', gap = 1) => {
    for (let k = 0, tries = 0; k < n && tries < n * 40; tries++) {
      const x = x0 + Math.floor(r() * (x1 - x0 + 1)), y = y0 + Math.floor(r() * (y1 - y0 + 1));
      if (get(x, y) !== on) continue;
      let ok = true;
      for (let dy = -gap; dy <= gap && ok; dy++) for (let dx = -gap; dx <= gap; dx++) if ((dx || dy) && SOLID.has(get(x + dx, y + dy) ?? '#')) { ok = false; break; }
      if (!ok) continue;
      set(x, y, c); k++;
    }
  };

  // --- Monte nativo (noroeste): monte cerrado con claros de pastizal unidos por picadas
  for (let y = 1; y <= 19; y++) for (let x = 1; x <= 26; x++) g[y][x] = r() < 0.12 ? 'q' : '#';
  const glades: [number, number, number, number][] = [[6, 5, 4, 3], [17, 4, 4, 2.6], [8, 14, 4.5, 3], [20, 13, 4, 3.2], [13, 9, 3, 2.2]];
  for (const [cx, cy, rx, ry] of glades) blob(cx, cy, rx, ry, (x, y) => { if (inRect(x, y, 1, 1, 26, 19)) g[y][x] = r() < 0.75 ? ',' : '.'; });
  // picadas: de claro a claro y hacia el sendero central (dos tiles de ancho, con pastizal)
  const lane = (ax: number, ay: number, bx: number, by: number, c = ',') => {
    let x = ax, y = ay;
    while (x !== bx || y !== by) {
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) if (inRect(x + dx, y + dy, 1, 1, 26, 19)) g[y + dy][x + dx] = r() < 0.6 ? c : '.';
      if (x !== bx && (y === by || r() < 0.5)) x += Math.sign(bx - x); else y += Math.sign(by - y);
    }
  };
  lane(6, 5, 13, 9); lane(13, 9, 17, 4); lane(13, 9, 8, 14); lane(8, 14, 20, 13); lane(20, 13, 26, 15); lane(17, 4, 26, 6);
  for (let y = 1; y <= 19; y++) for (let x = 1; x <= 26; x++) if (g[y][x] === '.' && r() < 0.06) g[y][x] = r() < 0.5 ? 'Ф' : 'f';
  // palmeras de butiá y troncos caídos en el borde de los claros
  scatter(5, 2, 2, 25, 18, 'p', ',', 0); scatter(4, 2, 2, 25, 18, 'Д', '.', 1);

  // --- Serranía (noreste): lomas de cerro con pedregal, tunas y pastizal serrano entre las piedras
  for (let y = 1; y <= 19; y++) for (let x = 33; x <= 58; x++) g[y][x] = r() < 0.35 ? 'ν' : r() < 0.5 ? 'ζ' : '.';
  for (const [cx, cy, rx, ry] of [[39, 3, 2.6, 1.6], [53, 3, 3, 1.6], [47, 10, 2, 1.5], [56, 14, 1.6, 2.2], [37, 16, 2, 1.4]] as [number, number, number, number][]) blob(cx, cy, rx, ry, 'μ', 0.2);
  for (const [cx, cy, rx, ry] of [[44, 4, 3, 2.2], [36, 9, 3.4, 2.6], [52, 8, 3.6, 2.4], [43, 16, 4, 2.6], [51, 17, 3.4, 2]] as [number, number, number, number][]) blob(cx, cy, rx, ry, (x, y) => { if (inRect(x, y, 33, 1, 58, 19) && get(x, y) !== 'μ') g[y][x] = ','; });
  scatter(10, 33, 1, 58, 19, 'R', 'ν', 1); scatter(7, 33, 1, 58, 19, 'И', 'ζ', 1); scatter(4, 33, 1, 58, 19, 'ו', '.', 1); scatter(5, 33, 1, 58, 19, 'Ц', 'ν', 0);

  // --- Pampa (suroeste): campo abierto, pastizales grandes, flores, postes con nido de hornero y un ombú
  for (let y = 25; y <= 44; y++) for (let x = 1; x <= 26; x++) g[y][x] = r() < 0.15 ? 'ζ' : '.';
  for (const [cx, cy, rx, ry] of [[6, 28, 4.5, 2.6], [16, 27, 5, 2.2], [22, 33, 4, 3], [9, 35, 5, 2.6], [17, 40, 5, 2.4], [4, 41, 2.6, 2]] as [number, number, number, number][]) blob(cx, cy, rx, ry, (x, y) => { if (inRect(x, y, 1, 25, 26, 44)) g[y][x] = ','; });
  scatter(9, 1, 25, 26, 44, 'f', '.', 0); scatter(6, 1, 25, 26, 44, 'Р', '.', 1); scatter(3, 1, 25, 26, 44, 'ԟ', '.', 1);
  set(13, 31, 'ö'); set(3, 33, 'Ъ');

  // --- Bañado (sureste): lagunas con totoras, paja brava y sauces en la orilla; pastizal húmedo alrededor
  for (let y = 25; y <= 44; y++) for (let x = 33; x <= 58; x++) g[y][x] = '.';
  for (const [cx, cy, rx, ry] of [[40, 29, 4.5, 3], [51, 33, 5.5, 3.6], [41, 40, 4, 2.4], [55, 42, 2.6, 1.6]] as [number, number, number, number][]) blob(cx, cy, rx, ry, '~', 0.15);
  // orilla: totoras pegadas al agua, después pastizal húmedo
  for (let y = 25; y <= 44; y++) for (let x = 33; x <= 58; x++) {
    if (g[y][x] === '~') continue;
    const nearW = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => get(x + dx, y + dy) === '~');
    let near2 = false;
    for (let dy = -3; dy <= 3 && !near2; dy++) for (let dx = -3; dx <= 3; dx++) if (get(x + dx, y + dy) === '~') { near2 = true; break; }
    if (nearW) g[y][x] = r() < 0.35 ? 'Ю' : r() < 0.6 ? ',' : '.';
    else if (near2) g[y][x] = r() < 0.7 ? ',' : r() < 0.5 ? 'Ч' : '.';
    else if (r() < 0.08) g[y][x] = 'ז';
  }
  scatter(5, 33, 25, 58, 44, 'ñ', '.', 1); scatter(5, 33, 25, 58, 44, 'Ч', '.', 0);

  // --- Senderos de pasto corto: el cruce del centro y la plaza de la entrada
  for (let y = 1; y < H - 1; y++) for (let x = 27; x <= 32; x++) g[y][x] = (x === 27 || x === 32) && r() < 0.12 ? 'f' : '.';
  for (let x = 1; x < W - 1; x++) for (let y = 20; y <= 24; y++) if (x < 27 || x > 32) g[y][x] = (y === 20 || y === 24) && r() < 0.12 ? 'f' : '.';
  // Bordes de cada sector contra el sendero: una fila de su paisaje con aberturas
  const edge = (cells: [number, number][], c: () => string, gaps: number[]) => cells.forEach(([x, y], i) => { if (!gaps.some((gp) => Math.abs(i - gp) <= 1)) g[y][x] = c(); else if (SOLID.has(g[y][x])) g[y][x] = ','; });
  const treeC = () => (r() < 0.15 ? 'q' : '#'), rockC = () => (r() < 0.5 ? 'R' : 'μ'), pampaC = () => 'F', wetC = () => (r() < 0.4 ? 'ñ' : 'Ч');
  edge(Array.from({ length: 19 }, (_, i) => [26, 1 + i] as [number, number]), treeC, [5, 13]);
  edge(Array.from({ length: 25 }, (_, i) => [1 + i, 19] as [number, number]), treeC, [5, 18]);
  edge(Array.from({ length: 19 }, (_, i) => [33, 1 + i] as [number, number]), rockC, [3, 8, 15]);
  edge(Array.from({ length: 25 }, (_, i) => [34 + i, 19] as [number, number]), rockC, [4, 12, 20]);
  edge(Array.from({ length: 25 }, (_, i) => [1 + i, 25] as [number, number]), pampaC, [4, 12, 20]);
  edge(Array.from({ length: 13 }, (_, i) => [26, 26 + i] as [number, number]), pampaC, [3, 10]);
  edge(Array.from({ length: 25 }, (_, i) => [34 + i, 25] as [number, number]), wetC, [3, 11, 19]);
  edge(Array.from({ length: 13 }, (_, i) => [33, 26 + i] as [number, number]), wetC, [2, 9]);
  // mirador del cruce: bancos, cesto y bebedero; carteles de los sectores en cada esquina
  set(27, 21, 'S'); set(32, 21, 'S'); set(27, 23, 'S'); set(32, 23, 'S');
  set(29, 20, 'ד'); set(30, 24, 'ד'); set(31, 20, 'С');
  // plaza de la entrada: cerco con el portón, bancos, cartel y macetas
  for (let y = 40; y <= 44; y++) for (let x = 24; x <= 35; x++) g[y][x] = '.';
  for (let x = 24; x <= 35; x++) if (x < 28 || x > 31) g[39][x] = 'F';
  set(24, 40, 'F'); set(35, 40, 'F');
  set(25, 42, 'ד'); set(34, 42, 'ד'); set(26, 44, 'Ь'); set(33, 44, 'Ь'); set(31, 41, 'S'); set(27, 41, 'С'); set(33, 40, 'Ъ');

  // border
  for (let x = 0; x < W; x++) { g[0][x] = '#'; g[H - 1][x] = '#'; }
  for (let y = 0; y < H; y++) { g[y][0] = '#'; g[y][W - 1] = '#'; }

  // Nothing walkable may be cut off: anything the visitor cannot reach from the entrance becomes scenery of its sector.
  const seen = new Set<string>();
  const q: [number, number][] = [[SAFARI_START.x, SAFARI_START.y]];
  seen.add(`${SAFARI_START.x},${SAFARI_START.y}`);
  while (q.length) {
    const [x, y] = q.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (!seen.has(k) && get(nx, ny) != null && WALK(get(nx, ny)!)) { seen.add(k); q.push([nx, ny]); }
    }
  }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (seen.has(`${x},${y}`) || !WALK(g[y][x])) continue;
    g[y][x] = x < 30 ? (y < 22 ? '#' : 'ξ') : y < 22 ? 'R' : 'ñ';
  }
  return g.map((row) => row.join(''));
}

export const SAFARI_TILES = buildPark();

/** Texts of the four sector signs at the crossing and the one at the entrance plaza (in reading order of the 'S' tiles). */
function signTexts(tiles: string[]) {
  const T: Record<string, string> = {
    '27,21': 'Monte nativo ↖\nTalas, butiás y ceibos. Gatos monteses, coatíes, carpinteros y aves de la noche.',
    '32,21': 'Serranía ↗\nCerros, pedregales y tunas. Lagartos, tatúes de piedra, alacranes y cuervos.',
    '27,23': 'Pampa ↙\nPastizal abierto. Ñandúes, venados, teros, mulitas y caballos criollos.',
    '32,23': 'Bañado ↘\nLagunas con totoras. Chajáes, garzas, flamencos y sapos. En el agua, yacarés y mbiguáes.',
    '31,41': 'Mi Zoo · Parque de fauna del Uruguay\nCuatro sectores: Monte nativo, Serranía, Pampa y Bañado. Respetá el tiempo de tu entrada.',
  };
  const out: string[] = [];
  tiles.forEach((row, y) => [...row].forEach((c, x) => { if (c === 'S') out.push(T[`${x},${y}`] ?? 'Mi Zoo.'); }));
  return out;
}

// Creatures by sector: [species, lo, hi, weight, sector]. Levels are written 40-45 and rescaled to Rivera's band
// (maps.ts retuneBuildings), keeping the young forms a little lower than the grown ones.
const W = (zone: string, list: [string, number][]) => list.map(([sp, w], i) => [sp, 40 + (i % 3), w >= 8 ? 43 : 45, w, zone]);
const SAFARI_WILD = [
  ...W('monte', [['tala', 10], ['butia', 9], ['gatomontes', 9], ['coati', 8], ['carpintero', 8], ['zorrigris', 7], ['candil', 6], ['buho', 5], ['pombero', 5], ['monarca', 6], ['yararita', 5], ['luzmala', 2]]),
  ...W('sierra', [['arenisca', 10], ['cuarcita', 9], ['guijarro', 9], ['tucotuco', 8], ['alacran', 8], ['pollitera', 6], ['lagartosierra', 5], ['pedrusco', 5], ['cuervon', 6], ['capitan', 3], ['cerro', 2]]),
  ...W('pampa', [['nandulin', 10], ['teruterito', 10], ['venadito', 9], ['mulitin', 9], ['hornerito', 8], ['chimango', 7], ['criollo', 6], ['cardo', 6], ['lechuza', 5], ['tatu', 5], ['nanduro', 3], ['bagual', 2]]),
  ...W('banado', [['tamborilero', 10], ['garza', 9], ['sapo', 9], ['camalote', 8], ['irupe', 7], ['flamenco', 6], ['martinchico', 6], ['guara', 5], ['cururu', 4], ['garzon', 3], ['chajareal', 2]]),
  // water: only in the lagoons of the Bañado (canoe or rod)
  ...([['yacarito', 24], ['mbigua', 20], ['pejerrey', 18], ['dorado', 12], ['mbiguazon', 5]] as [string, number][]).map(([sp, w], i) => [sp, 40 + (i % 3), w >= 8 ? 43 : 45, w, 'banado']),
];

export const SAFARI_WILD_SPECIES: string[] = [...new Set(SAFARI_WILD.map((w) => String(w[0])))];

// Wanderers you can see in each sector (their overworld sprites): they graze and do not fight.
const critter = (x: number, y: number, sp: string, text: string) => ({ x, y, look: `animal:${sp}`, wander: true, critter: true, dir: 'down' as const, text: [text] });

export const SAFARI_MAPS: Record<string, MapDef> = {
  safari: {
    name: 'Mi Zoo', music: 'route', bg: 'field', safari: true, fullWild: true,
    tiles: SAFARI_TILES,
    signs: signTexts(SAFARI_TILES),
    parkZones: SAFARI_ZONES,
    start: SAFARI_START,
    enc: { rate: 0.2, list: SAFARI_WILD },
    npcs: [
      { x: GUARD.x, y: GUARD.y, look: 'guardaparque', dir: 'right', script: 'safari_exit', name: 'Guardaparque' },
      { x: 30, y: 22, look: 'guardaparque', dir: 'down', name: 'Guardaparque', text: ['Desde este cruce salen los cuatro sectores del parque. Cada uno tiene su paisaje y sus criaturas.', 'En el pastizal de cada sector aparecen las suyas. Las de agua solo están en las lagunas del Bañado.'] },
      { x: 13, y: 9, look: 'biologo', dir: 'left', name: 'Bióloga', text: ['Estoy contando gatos monteses. De día duermen en los claros del monte.', 'De noche se ven más las aves nocturnas. Fijate en los ojos que brillan.'] },
      { x: 46, y: 13, look: 'exploradora', dir: 'down', name: 'Montañista', text: ['Entre las piedras de la serranía viven los lagartos. Salen a tomar sol en los pastizales.', 'Cuidado con las tunas: pinchan.'] },
      { x: 12, y: 30, look: 'turista', dir: 'right', name: 'Turista', text: ['¡Vi un ñandú corriendo por la pampa! Corre más rápido que un caballo.', 'Los horneros hacen el nido en los postes. Mirá ese de ahí.'] },
      { x: 46, y: 36, look: 'pescador', dir: 'up', name: 'Pescador', text: ['En las lagunas del bañado hay yacarés, mbiguáes, pejerreyes y dorados. Con la caña o en canoa los vas a encontrar.', 'En el pastizal de la orilla, en cambio, andan los chajáes y las garzas.'] },
      critter(6, 29, 'nandulin', 'El ñandú te mira de costado y sigue picoteando el pasto.'),
      critter(20, 37, 'venadito', 'Un venado de campo. Levanta la cabeza y vuelve a pastar.'),
      critter(14, 42, 'criollo', 'Un caballo criollo suelto en el campo del parque.'),
      critter(37, 33, 'garza', 'Una garza blanca quieta en la orilla, esperando un pez.'),
      critter(56, 28, 'flamenco', 'Un flamenco rosado, parado en una pata.'),
      critter(10, 6, 'gatomontes', 'Un gato montés se estira entre los pastos del claro.'),
      critter(54, 11, 'cuervon', 'Un cuervo posado entre las piedras de la serranía.'),
    ],
  },
};

// ---------------------------------------------------------------- boletería
//      0123456789012345678
const GATE_ROWS = [
  'xᎨᎩᎪxxxᎫᎫᎫᎫxxxXxXx',
  'NiiixAAAAAAAAxiiiN',
  'iiiixᎭᎭᎬᎬᎬᎬᎭᎭxiiii',
  'iiiiiiiiiiiiixiiii',
  'ᎯiiiiiiiiiiiixᎮᎮᎮᎮ',
  'Ꭿiiiiiiiiiiiiiiiii',
  'NiiiiiiiiiiiiiiiiN',
  'ՌՌiiiiiiiiiiiiiiՌՌ',
  'NiiiiiiimmiiiiiiiN',
];

export const SAFARI_GATE_MAP: Record<string, MapDef> = {
  safari_gate: room(GATE_ROWS, {
    name: 'Mi Zoo: boletería', theme: 'zoo',
    reads: {
      '1,0': ['Mapa de Mi Zoo. El parque tiene cuatro sectores alrededor de un cruce de senderos.', 'Arriba a la izquierda, el Monte nativo; arriba a la derecha, la Serranía; abajo a la izquierda, la Pampa; abajo a la derecha, el Bañado con sus lagunas.', 'Un punto rojo marca la entrada: «Usted está aquí».'],
      '2,0': ['Mapa de Mi Zoo. El parque tiene cuatro sectores alrededor de un cruce de senderos.', 'Arriba a la izquierda, el Monte nativo; arriba a la derecha, la Serranía; abajo a la izquierda, la Pampa; abajo a la derecha, el Bañado con sus lagunas.', 'Un punto rojo marca la entrada: «Usted está aquí».'],
      '3,0': ['Afiche: «El yacaré overo vive en los bañados del norte. No le tires comida.»'],
      '0,4': ['Folletos de Mi Zoo. «Dentro del parque solo se usan las Safari Balls y las Galletas de Campaña que entrega la boletería. Tus otros objetos quedan guardados en la mochila hasta que salgas.»'],
      '0,5': ['Folleto: «La Galleta de Campaña hace que la criatura se encariñe y sea más fácil de atrapar. Las criaturas del Safari no se debilitan: se atrapan o se van.»'],
      '7,0': ['Por el portón se ve el parque: pastizales, árboles y, a lo lejos, los cerros.'],
      '8,0': ['Por el portón se ve el parque: pastizales, árboles y, a lo lejos, los cerros.'],
      '9,0': ['Por el portón se ve el parque: pastizales, árboles y, a lo lejos, los cerros.'],
      '10,0': ['Por el portón se ve el parque: pastizales, árboles y, a lo lejos, los cerros.'],
    },
    npcs: [
      { x: 15, y: 3, look: 'boletero', dir: 'down', script: 'safari_clerk', name: 'Boletero' },
      { x: 11, y: 3, look: 'biologo', dir: 'down', script: 'safari_tracker', name: 'Naturalista de Mi Zoo' },
      { x: 8, y: 1, look: 'guardaparque', dir: 'down', name: 'Guardaparque', text: ['Por el molinete pasa quien tiene entrada. Las entradas se venden en la ventanilla de la derecha.', 'Adentro hay cuatro sectores: Monte nativo, Serranía, Pampa y Bañado.'] },
      { x: 2, y: 1, look: 'turista', dir: 'up', name: 'Turista', text: ['Estoy mirando el mapa. Quiero ir primero al Bañado a ver los flamencos.'] },
      { x: 6, y: 6, look: 'nino', dir: 'up', name: 'Niño', text: ['¡Mi papá dice que en la Serranía hay lagartos enormes! Yo quiero ver los yacarés.'] },
      { x: 15, y: 7, look: 'abuela', dir: 'right', name: 'Señora', text: ['Vengo todos los años. Me siento acá a descansar mientras mis nietos recorren el parque.'] },
    ],
  }),
};
