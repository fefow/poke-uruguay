// Fiesta de la Patria Gaucha (Tacuarembó). It starts the first time the player walks into the town and lasts two days
// of the in-game clock (48 in-game hours of play, about 36 real minutes). While it lasts, the open field north-east of
// the town turns into the fair ground: flags, stalls, a stage, fires, the sortija arch and the jineteada corral, with
// folk and horses. Three games give prizes (never MTs nor held items): the sortija (timing), the jineteada (balance)
// and the taba (luck). When the second day ends everything is packed up for good.
// State: S.fiesta = { t0 } (playtime in seconds when it started). Flags use the `ev_fg_` prefix.
import { state } from '../game/state.ts';
import { MS_PER_HOUR } from '../gfx/screen.ts';
import { fitToMap, teamOf } from './map-gen.ts';
import { TR } from './map-kit.ts';
import { stopBand, STOP_INDEX, gymAce } from './route.ts';
import { SPECIES } from './species.ts';

export const FIESTA_MAP = 'tacuarembo';
export const FIESTA_NAME = 'Fiesta de la Patria Gaucha';
const HOURS = 48;
const GIFT = 'criollo';
const GIFT_LEVEL = 5;

/** In-game hours since the fiesta started, or null before it starts. */
function hoursIn(): number | null {
  const f = state()?.fiesta;
  if (!f) return null;
  return ((state().stats.playtime - f.t0) * 1000) / MS_PER_HOUR;
}
/** 'antes' (the player has not arrived yet), 1 or 2 (the day of the fiesta), or 'fin'. */
export function fiestaDay(): 'antes' | 1 | 2 | 'fin' {
  const h = hoursIn();
  if (h == null) return 'antes';
  if (h >= HOURS) return 'fin';
  return h < 24 ? 1 : 2;
}
/** The fair ground is up until the second day is over (it is already there when the player first arrives). */
export const fiestaUp = () => fiestaDay() !== 'fin';
/** Text for the banner when walking into town during the fiesta. */
export function fiestaBanner(): string | null {
  const d = fiestaDay();
  if (d === 1 || d === 2) return `${FIESTA_NAME} · día ${d} de 2`;
  return null;
}
const hoursLeft = () => Math.max(0, Math.ceil(HOURS - (hoursIn() ?? 0)));
const dayFlag = (game: string) => `ev_fg_${game}_d${fiestaDay() === 2 ? 2 : 1}`;

// ---------------------------------------------------------------- scripts
export const FIESTA_SCRIPTS: Record<string, (api: any, npc?: any) => Promise<void>> = {
  // First step in Tacuarembó: the crier of the fiesta committee walks up to the player and tells what is going on.
  async fg_intro(api) {
    const who = 'Pregonero de la comisión';
    if (!state().fiesta) state().fiesta = { t0: state().stats.playtime };
    await api.npcApproach('fg_pregonero', 9);
    api.setFlag('ev_fg_intro');
    await api.say([
      `¡Llegaste justo! Hoy arranca la ${FIESTA_NAME}: dos días de fiesta en el predio del norte del pueblo.`,
      'Hay sortija, jineteada y taba, con premios para los que se animen. También hay música, fogones y tortas fritas.',
      ...(api.flag('parrilla_clear') ? [] : ['Ojo en el fondo del predio, por los fogones de la Criolla: el Equipo PP cerró el paso con tranqueras y difusores de niebla.']),
      'Cuando se termine el segundo día levantamos todo, así que no te duermas.',
    ], { name: who });
    await api.npcWalkOff('fg_pregonero', 12);
  },

  // The committee's table at the entrance of the fair ground.
  async fg_comision(api) {
    const who = 'Comisión de la fiesta';
    const d = fiestaDay();
    const h = hoursLeft();
    await api.say([
      `Bienvenido a la ${FIESTA_NAME}. Estamos en el día ${d === 2 ? 2 : 1} de 2; quedan unas ${h} horas de fiesta.`,
      'La sortija y la taba se juegan cada día. La jineteada da su premio mayor una sola vez.',
    ], { name: who });
  },

  // La sortija: three passes under the arch. All three rings: a Garrapiñada (once per day of fiesta).
  async fg_sortija(api, npc) {
    const who = npc?.name ?? 'Juez de la sortija';
    const f = dayFlag('sortija');
    if (api.flag(f)) return api.say(['Hoy ya te llevaste tu garrapiñada. Si mañana sigue la fiesta, volvé a correr.'], { name: who });
    await api.say(['La sortija: pasás al galope bajo el arco y tenés que enganchar la argolla con la vara.', 'Son tres pasadas, cada una más rápida. Si sacás las tres, la garrapiñada es tuya.'], { name: who });
    if (!(await api.ask('¿Corrés la sortija?', { name: who }))) return;
    const hits = await api.sortija();
    if (hits === 3) {
      api.setFlag(f);
      api.sfx('catch');
      await api.say('¡Las tres argollas! Hacía rato que no se veía una carrera así.', { name: who });
      await api.give('garrapinada', 1);
    } else if (hits > 0) {
      await api.say(`Sacaste ${hits} de 3. Para la garrapiñada hacen falta las tres. Podés volver a correr cuando quieras.`, { name: who });
    } else {
      await api.say('No enganchaste ninguna. Mirá la argolla, no al caballo. Podés volver a correr.', { name: who });
    }
  },

  // La jineteada: hold on to the colt until the bell. The first win gives a young Criollo; a later day, a Torta Frita.
  async fg_jineteada(api, npc) {
    const who = npc?.name ?? 'Juez de la jineteada';
    const won = api.flag('ev_fg_jinete');
    const f = dayFlag('jinete');
    if (won && api.flag(f)) return api.say('Por hoy ya fue suficiente. El potro también tiene que descansar.', { name: who });
    await api.say(won
      ? ['Volviste a la jineteada. El premio mayor ya es tuyo, pero el que aguanta se lleva una torta frita.']
      : ['La jineteada: subís al potro y tenés que aguantar arriba hasta que suene la campana.', 'El potro te va a tirar para un lado y para el otro: compensá con izquierda y derecha.', `Al que aguanta, la tropilla le regala un potrillo ${SPECIES[GIFT].name} criado acá.`], { name: who });
    if (!(await api.ask('¿Te subís?', { name: who }))) return;
    const ok = await api.jineteada(8);
    if (!ok) return api.say('Al suelo. Le pasa a los mejores. Sacudite el polvo y probá de nuevo cuando quieras.', { name: who });
    api.setFlag(f);
    api.sfx('catch');
    if (!won) {
      api.setFlag('ev_fg_jinete');
      await api.say('¡Aguantó hasta la campana! La tropilla cumple su palabra.', { name: who });
      api.giveCreature(GIFT, GIFT_LEVEL);
      await api.say(`{player} recibió a ${SPECIES[GIFT].name} (Nv. ${GIFT_LEVEL}).`);
    } else {
      await api.say('¡Otra vez arriba hasta el final! Tomá, te la ganaste.', { name: who });
      await api.give('torta_frita', 1);
    }
  },

  // La taba: $200 a throw. "Suerte" wins a prize, "culo" loses; at most three prizes a day.
  async fg_taba(api, npc) {
    const who = npc?.name ?? 'Tabero';
    const COST = 200;
    const won = () => [1, 2, 3].filter((i) => api.flag(`${dayFlag('taba')}_${i}`)).length;
    if (won() >= 3) return api.say('Ya te llevaste tres premios hoy. Dejá algo para los demás.', { name: who });
    await api.say(['La taba: la tirás al hoyo y, si cae de suerte, ganás. Si cae de culo, perdés.', `Cada tirada cuesta $${COST}. Premios: torta frita o alfajor.`], { name: who });
    for (;;) {
      if (won() >= 3) return api.say('Tres premios en un día. La taba te quiere.', { name: who });
      if (!(await api.ask(`¿Tirás? ($${COST})`, { name: who }))) return;
      if (!api.pay(COST)) return api.say('No te alcanza la plata para la tirada.', { name: who });
      api.sfx('throw');
      const r = Math.random();
      if (r < 0.4) {
        api.sfx('confirm');
        api.setFlag(`${dayFlag('taba')}_${won() + 1}`);
        const prize = Math.random() < 0.7 ? 'torta_frita' : 'alfajor';
        await api.say('¡Suerte! La taba cayó parada del lado bueno.', { name: who });
        await api.give(prize, 1);
      } else if (r < 0.85) {
        await api.say('Culo. Cayó del lado malo.', { name: who });
      } else {
        await api.say('Cayó de costado: no vale. Te devuelvo la plata.', { name: who });
        api.refund(COST);
      }
    }
  },

  // Folk of the fiesta: two lines, one for each day.
  async fg_folk(api, npc) {
    const lines = fiestaDay() === 2 && npc.text2 ? npc.text2 : npc.text;
    await api.say(lines, { name: npc.name });
  },

  // Permanent practice post at the Laguna fairground once the 48h fiesta ends.
  async fg_practica(api, npc) {
    const who = npc?.name ?? 'Capataz del ruedo';
    await api.say('La fiesta grande terminó, pero el ruedo de la Laguna queda abierto para practicar sortija o jineteada cuando quieras.', { name: who, keep: true });
    const mode = await api.choose(['Correr la sortija', 'Probar la jineteada', 'Salir'], { cls: 'menu-sub' });
    if (mode === 0) {
      const hits = await api.sortija();
      if (hits === 3) {
        api.sfx('catch');
        await api.say('¡Tres de tres en práctica! Mantenés el pulso intacto.', { name: who });
        if (!api.flag('ev_fg_practica')) { api.setFlag('ev_fg_practica'); await api.give('torta_frita', 2); }
      } else await api.say(`Sacaste ${hits} de 3. Volvé a practicar cuando gustes.`, { name: who });
    } else if (mode === 1) {
      const ok = await api.jineteada(8);
      if (ok) {
        api.sfx('catch');
        await api.say('¡Aguantaste los ocho segundos hasta la campana!', { name: who });
        if (!api.flag('ev_fg_practica')) { api.setFlag('ev_fg_practica'); await api.give('torta_frita', 2); }
      } else await api.say('Al suelo en práctica también vale experiencia. Probá de nuevo cuando quieras.', { name: who });
    }
  },

  // Fogonero de la Criolla: avisa de los difusores de niebla, entrega una torta frita antes de liberar el predio y cura al equipo con mate.
  async fg_fogatero(api, npc) {
    const who = npc?.name ?? 'Fogonero criollo';
    if (!api.flag('parrilla_clear')) {
      if (!api.flag('ev_cr_torta')) {
        await api.say([
          '¡Qué atropello! Con esos tres difusores de niebla el humo gris tapa hasta el asado del fogón.',
          'Si querés llegar al escenario vas a tener que voltear a los de gris de la tranquera y apagar las tres válvulas.',
          'Tomá una torta frita caliente para aguantar el tirón.',
        ], { name: who });
        api.setFlag('ev_cr_torta');
        await api.give('torta_frita', 1);
      } else {
        await api.say('Seguí apagando los difusores de niebla en las esquinas del predio para despejar la cortina del escenario.', { name: who });
      }
      if (await api.ask('¿Querés arrimarte al fogón a tomar unos mates y curar a tus criaturas?', { name: who })) {
        await api.healParty();
        await api.say('Mate cebado y brasas parejas. ¡A sacar a esa gente de la Criolla!', { name: who });
      }
      return;
    }
    await api.say('¡Ahora sí huele a coronilla y espinillo como corresponde en la Criolla!', { name: who });
    if (await api.ask('¿Te arrimás al fogón para curar a tus criaturas?', { name: who })) {
      await api.healParty();
      await api.say('Tu equipo quedó listo para seguir viaje por Tacuarembó.', { name: who });
    }
  },

  // Cantor de la banda en el escenario mayor tras liberar la Criolla.
  async fg_payada(api, npc) {
    const who = npc?.name ?? 'Cantor de la banda';
    await api.say([
      '¡Ahora sí volvió la música al escenario de la Patria Gaucha!',
      'Todo el predio de la Criolla celebra que sacaron al Equipo PP.',
    ], { name: who });
    if (await api.ask('¿Querés escuchar una payada por Tacuarembó?', { name: who })) {
      await api.say([
        '«En suelo colorado suena firme la bordona,',
        'se fue la niebla gris y volvió la gente buena;',
        'con {player} al frente hoy la Criolla se corona.»',
      ], { name: who });
    }
  },
};

// ---------------------------------------------------------------- the fair ground
// '.' keeps the ground. Banderines (ϐ) with poles (ϑ), stalls (ϒ ϓ), sortija arch (ϕ ϖ Ϸ). The fiesta ground starts at
// (32, 1) (west sector x=32..38 for the 48h Fiesta games); el Predio de la Criolla cercado queda permanente en x=39..51, y=1..11.
const GROUND = [
  'ϑϐϐϐϐϐϐϐϐϐϐϐϐϐϐϑ',
  '.ϒϒ..ϓϒ.........',
  '................',
  '................',
  '.ϕϖϷ............',
  '................',
  '................',
  '................',
  '................',
  'ϑϐϐϐϐϐϐϐϐϐϐϐϐϐϐϑ',
];
const GW = GROUND[0].length, GH = GROUND.length;

/** The open field that fits the fair ground best: fewest tiles that are not plain grass, nearest to the north-east. */
function findGround(tiles: string[]) {
  const H = tiles.length, W = tiles[0].length;
  let best = null as null | { x: number; y: number; bad: number; d: number };
  for (let y = 1; y + GH < H - 1; y++) for (let x = 1; x + GW < W - 1; x++) {
    let bad = 0;
    for (let dy = 0; dy < GH && (!best || bad <= best.bad); dy++) for (let dx = 0; dx < GW; dx++) if (tiles[y + dy][x + dx] !== '.') bad++;
    const d = (W - x) + y;
    if (!best || bad < best.bad || (bad === best.bad && d < best.d)) best = { x, y, bad, d };
  }
  return best;
}

export function addFiesta(OUTDOOR: Record<string, any>) {
  const m = OUTDOOR[FIESTA_MAP];
  if (!m) return;
  // Anclar los juegos temporales en (32, 1) para dejar las paradas al oeste (x=32..38) y los banderines cruzando hasta x=47.
  const canAnchor = m.tiles[1]?.slice(32, 39) === '.......' && m.tiles[10]?.slice(32, 39) === '.......';
  const g = canAnchor ? { x: 32, y: 1 } : findGround(m.tiles);
  if (!g) return;
  const { x: ox, y: oy } = g;
  // Predio permanente de la Criolla (x=39..51, y=1..11): cercado con F, suelo de tierra colorada (η), dos barreras (tranquera
  // cerrada por reclutas en y=7 y cortina de niebla alimentada por tres difusores en y=4) y Escenario Mayor de 7 casillas al norte.
  const grid: string[][] = m.tiles.map((r: string) => [...r]);
  const put = (x: number, y: number, ch: string) => { if (grid[y]?.[x] !== undefined) grid[y][x] = ch; };
  // Interior de tierra colorada (x=40..50, y=2..9)
  for (let y = 2; y <= 9; y++) for (let x = 40; x <= 50; x++) put(x, y, 'η');
  // Cerco perimetral F (oeste, este y sur con portada abierta en x=42..43, y=10)
  for (let y = 1; y <= 10; y++) { put(39, y, 'F'); put(51, y, 'F'); }
  for (let x = 39; x <= 51; x++) put(x, 10, x === 42 || x === 43 ? 'η' : 'F');
  // Acceso sur de la Criolla (y=11) y cartel explicativo
  put(40, 11, 'Σ'); put(41, 11, 'ח'); put(42, 11, 'η'); put(43, 11, 'η'); put(45, 11, 'Σ');
  m.reads = { ...(m.reads ?? {}), '41,11': ['PREDIO DE LA CRIOLLA · PATRIA GAUCHA', 'Fogones, mesas, puestos regionales y escenario mayor. Entrada libre.'] };
  // Sector 3: Escenario Mayor (y=2..3)
  put(40, 2, 'Σ');
  for (let x = 41; x <= 47; x++) put(x, 2, x === 44 ? 'ƍ' : 'ϔ');
  put(48, 2, 'ƈ'); put(49, 2, 'ƈ'); put(50, 2, 'П');
  put(40, 3, 'З'); put(50, 3, 'З');
  // Barrera del escenario (y=4): cerco + postes con cinta del PP + paso (44..45) cerrado por cortina de niebla en tiempo de ejecución
  for (const x of [40, 41, 43, 46, 48, 49, 50]) put(x, 4, 'F');
  for (const x of [42, 47]) put(x, 4, 'Ⴃ');
  // Sector 2: Fogones y difusores (y=5..6; toda la fila y=6 queda abierta)
  put(46, 5, 'П'); put(50, 5, 'τ');
  // Barrera media (y=7): cerco + postes con cinta + paso (44..45) cerrado por tranquera hasta vencer a pa_g1 y pa_g2
  for (const x of [40, 42, 43, 46, 47, 49, 50]) put(x, 7, 'F');
  for (const x of [41, 48]) put(x, 7, 'Ⴃ');
  // Sector 1: Patio de mesas y folletos (y=8..9)
  put(40, 8, 'З'); put(46, 8, 'З'); put(49, 8, 'П'); put(50, 8, 'τ');
  put(40, 9, 'Ш'); put(49, 9, 'א'); put(50, 9, 'ב');
  m.tiles = grid.map((r) => r.join(''));

  // Puzzle del predio: la tranquera (y=7) abre al derrotar a pa_g1 y pa_g2; la cortina del escenario (y=4) cede al apagar 3 difusores.
  m.puzzle = {
    gates: [
      { id: 'criolla_tranquera', tiles: [[44, 7], [45, 7]], closed: 'ԝ', open: 'Ԟ', beatenIds: ['pa_g1', 'pa_g2'] },
      { id: 'criolla_niebla', tiles: [[44, 4], [45, 4]], closed: 'Ⴌ', open: 'η', allLevers: ['ev_cr_d1', 'ev_cr_d2', 'ev_cr_d3'] },
    ],
    levers: [
      { id: 'ev_cr_d1', x: 48, y: 9, flips: [], chars: ['Ⴊ', 'Ⴋ'] },
      { id: 'ev_cr_d2', x: 40, y: 5, flips: [], chars: ['Ⴊ', 'Ⴋ'] },
      { id: 'ev_cr_d3', x: 49, y: 5, flips: [], chars: ['Ⴊ', 'Ⴋ'] },
    ],
    goal: [44, 3],
    keep: true,
    openFlag: 'parrilla_clear',
    use: ['Cerraste la válvula del difusor de niebla. El humo gris se corta de golpe.', 'Este difusor ya quedó apagado.'],
    keepMsg: [
      'Queda un difusor de niebla soplando en la Criolla.',
      'Quedan {n} difusores de niebla soplando en la Criolla.',
      '¡Se apagó el último difusor! La cortina de niebla frente al escenario se disipa.',
    ],
  };
  // Al vencer a Rondeau desaparecen los tres difusores y las cintas del Equipo PP.
  m.flagTiles = [
    ...(m.flagTiles ?? []),
    ...[
      [48, 9], [40, 5], [49, 5],
      [41, 7], [48, 7], [42, 4], [47, 4],
    ].map(([x, y]) => ({ flag: 'parrilla_clear', x, y, ch: 'η' })),
  ];
  m.items = [...(m.items ?? []), { x: 40, y: 6, item: 'mate_dulce', id: 'criolla_mate' }];

  // decorations: only on plain grass, and only while the fiesta lasts (applied by the world when the map loads)
  m.condTiles ??= [];
  GROUND.forEach((row, dy) => [...row].forEach((ch, dx) => {
    if (ch !== '.' && m.tiles[oy + dy]?.[ox + dx] === '.') m.condTiles.push({ x: ox + dx, y: oy + dy, ch, cond: fiestaUp });
  }));
  m.enterNote = fiestaBanner;
  const up = () => fiestaUp();
  const folk = (x, y, look, name, text, text2 = null, extra = {}) => ({ x: ox + x, y: oy + y, look, dir: 'down', name, script: 'fg_folk', text, text2, cond: up, ...extra });
  const [, tacHi] = stopBand(STOP_INDEX.tacuarembo);
  const ppLv = [tacHi - 1, Math.min(tacHi, gymAce('tacuarembo') - 2)];
  const bossSupLv = [tacHi - 1, tacHi, Math.min(tacHi + 1, gymAce('tacuarembo') - 1)];
  const ppGrunt = (x: number, y: number, dir: string, id: string, sight: number, lines: [string, string, string]) => ({
    x, y, look: 'grunt', dir, sight, fixed: true, cond: (f: Record<string, any>) => !f.parrilla_clear,
    trainer: TR(id, 'Recluta PP', 'Equipo PP', teamOf(['veneno', 'siniestro'], ppLv, id), Math.round(ppLv[ppLv.length - 1] * 20), lines[0], lines[1], lines[2], 'grunt'),
  });
  const fiestaFolk: any[] = [
    { x: ox, y: oy + 2, look: 'clerk', dir: 'right', name: 'Comisión de la fiesta', script: 'fg_comision', cond: up },
    { x: ox, y: oy + 5, look: 'gaucho', dir: 'right', name: 'Juez de la sortija', script: 'fg_sortija', cond: up },
    { x: ox + 1, y: oy + 6, look: 'animal:criollo', dir: 'right', cond: up },
    { x: ox + 4, y: oy + 2, look: 'oldman', dir: 'down', name: 'Tabero', script: 'fg_taba', cond: up },
    { x: ox + 3, y: oy + 8, look: 'gaucho', dir: 'down', name: 'Juez de la jineteada', script: 'fg_jineteada', cond: up },
    { x: ox + 1, y: oy + 8, look: 'animal:criollo', dir: 'left', cond: up },
    { x: ox + 4, y: oy + 7, look: 'animal:criollo', dir: 'right', wander: true, cond: up },
    folk(1, 2, 'artesana', 'Artesana', ['Tejo ponchos y fajas en el telar. Para la fiesta traje los colores de siempre: celeste, blanco y un poco de rojo.'], ['Quedan pocas fajas. La gente del interior compra temprano.']),
    folk(3, 2, 'cocinero', 'Vendedor de tortas fritas', ['Tortas fritas recién hechas. Acá no se venden: el que gana en la taba se lleva una.'], ['La masa la hacemos a la madrugada. Ayer se acabaron antes de la medianoche.']),
    folk(5, 5, 'campesina', 'Asadora', ['Hay costillar al fuego desde el mediodía. A la noche se arma la ronda alrededor del fogón.'], ['Último día de fogón. El humo se ve desde la ruta.']),
    folk(2, 6, 'nino', 'Nene', ['¡Mirá los caballos! Cuando sea grande quiero correr la sortija.'], ['Ayer vi a uno que aguantó toda la jineteada. ¡Fue increíble!'], { wander: true }),
    folk(4, 5, 'abuela', 'Abuela', ['Vengo a la Patria Gaucha desde que era chica. Antes se venía a caballo desde las estancias.'], ['Mañana ya no queda nada de esto. Hay que aprovechar.']),
    folk(5, 8, 'hincha', 'Paisano', ['Las fogatas, los caballos, la guitarra... Para mí es la mejor fiesta del año.'], ['Estoy juntando fuerzas para la última noche.'], { wander: true }),
    // the crier only walks in for the welcome and leaves
    { x: ox, y: oy + 3, look: 'cop', dir: 'down', id: 'fg_pregonero', name: 'Pregonero de la comisión', cond: (f) => !f.ev_fg_intro, arrive: true },
    // permanent post-fiesta practice steward so players never lose access to Sortija or Jineteada
    { x: ox + 2, y: oy + 4, look: 'gaucho', dir: 'down', name: 'Capataz del ruedo', script: 'fg_practica', cond: (f) => !!f.ev_fg_intro && !fiestaUp() },
  ];
  // NPCs permanentes o de historia dentro de la Criolla (coordenadas exactas sobre tierra colorada η).
  const ppCampaign: any[] = [
    // Sector 1 (patio sur): 2 reclutas que habilitan la tranquera + difusor #1
    ppGrunt(41, 8, 'right', 'pa_g1', 3, ['¡Vecinos, acérquense! La niebla del Equipo PP cuida las pasturas y hace engordar el ganado. ¡Eh, vos! No arruines la charla.', 'Se me volaron los folletos.', 'La tranquera del medio no se abre hasta que nos saquen a los dos del patio.']),
    ppGrunt(47, 8, 'down', 'pa_g2', 2, ['Con una máquina de niebla en cada potrero se terminan las sequías. ¡Firmá acá! ¿Qué mirás?', 'Mal argumento…', 'Pasando la tranquera te espera lo más espeso. Y no toques ese difusor de la esquina.']),
    // Sector 2 (fogones): recluta + encargada que custodian los difusores #2 y #3
    ppGrunt(42, 5, 'down', 'pa_g3', 2, ['¡Mirá qué limpia y pareja sale la niebla de este costado! Nadie toca las válvulas mientras estemos acá.', 'Se me escapó la presión.', 'Si querés abrir la cortina del escenario vas a tener que apagar los tres difusores del predio.']),
    {
      x: 48, y: 5, look: 'grunt', dir: 'down', sight: 2, fixed: true, cond: (f: Record<string, any>) => !f.parrilla_clear,
      trainer: TR('pa_g4', 'Encargada PP', 'Equipo PP', teamOf(['veneno', 'siniestro', 'fuego'], bossSupLv, 'pa_g4'), Math.round(bossSupLv[bossSupLv.length - 1] * 25),
        'Soy la encargada de la demostración en la Criolla. Nadie sube al escenario sin probar nuestra niebla.',
        '¡Se me descontroló la caldera!',
        'Apagá el último difusor si te animás. El Capataz Rondeau te espera arriba en el escenario.', 'grunt'),
    },
    // Ambiente pre-liberación
    { x: 45, y: 8, look: 'gaucho', dir: 'left', fixed: true, name: 'Paisano', cond: (f: Record<string, any>) => !f.parrilla_clear, text: ['Me dieron un folleto que promete «lluvia a pedido», pero en la letra chica cobra por cada litro de agua.', 'Además pusieron esa cortina de niebla frente al escenario y nadie puede pasar a tocar.'] },
    { x: 44, y: 11, look: 'campesina', dir: 'left', fixed: true, name: 'Paisana', cond: (f: Record<string, any>) => !f.parrilla_clear, text: ['Esos de gris cerraron la Criolla con tranqueras, cintas y difusores para hacer campaña por sus máquinas de niebla.', 'Primero hay que vencer a los dos del patio y después apagar los tres difusores para llegar al escenario.'] },
    // Sector 3 (Escenario Mayor)
    { x: 43, y: 3, look: 'machine', dir: 'down', fixed: true, id: 'pp_demo_machine', name: 'Máquina de niebla', cond: (f: Record<string, any>) => !f.parrilla_clear, text: ['Una máquina de niebla del Equipo PP con un cartel prolijo: «Clima a medida para su estancia».', 'De cerca huele a humo gris y deja el pasto quemado alrededor.'] },
    { x: 44, y: 3, look: 'pp_capataz', dir: 'down', fixed: true, id: 'boss_parrilla', name: 'Capataz Rondeau', script: 'event_boss', event: 'parrilla', reqTrainers: ['pa_g1', 'pa_g2', 'pa_g3', 'pa_g4'], cond: (f: Record<string, any>) => !f.parrilla_clear },
  ];
  const fogonero: any = { x: 50, y: 6, look: 'gaucho', dir: 'left', fixed: true, name: 'Fogonero criollo', script: 'fg_fogatero' };
  const postClearBand: any[] = [
    // Banda de músicos que toma el escenario y vecinos celebrando después de vencer al Equipo PP
    { x: 43, y: 3, look: 'murguero', dir: 'down', fixed: true, name: 'Guitarrero de la banda', cond: (f: Record<string, any>) => !!f.parrilla_clear, text: ['Afinamos las seis cuerdas apenas sacaron esa máquina ruidosa.', '¡Que suene la milonga en el escenario hasta la madrugada!'] },
    { x: 44, y: 3, look: 'gaucho', dir: 'down', fixed: true, name: 'Cantor de la banda', script: 'fg_payada', cond: (f: Record<string, any>) => !!f.parrilla_clear },
    { x: 45, y: 3, look: 'artesana', dir: 'down', fixed: true, name: 'Acordeonista de la banda', cond: (f: Record<string, any>) => !!f.parrilla_clear, text: ['Con el acordeón y el bombo recuperamos la fiesta.', '¡Pasá por las mesas que el asado está a punto!'] },
    { x: 47, y: 3, look: 'gaucho', dir: 'down', fixed: true, name: 'Asador de la Patria Gaucha', script: 'event_owner', event: 'parrilla', cond: (f: Record<string, any>) => !!f.parrilla_clear },
    { x: 44, y: 11, look: 'campesina', dir: 'left', fixed: true, name: 'Paisana', cond: (f: Record<string, any>) => !!f.parrilla_clear, text: ['¡Se fueron los de gris! Ahora la banda toca en el escenario y se comparte el asado tranquilo en la Criolla.'] },
    { x: 42, y: 6, look: 'hincha', dir: 'up', fixed: true, name: 'Paisano', cond: (f: Record<string, any>) => !!f.parrilla_clear, text: ['¡Qué gusto ver el escenario lleno de música y sin humo gris!', 'Con la guitarra y la payada volvió el alma de la Criolla.'] },
    { x: 45, y: 8, look: 'abuela', dir: 'up', fixed: true, name: 'Vecina', cond: (f: Record<string, any>) => !!f.parrilla_clear, text: ['Nos sentamos en familia en las mesas de la Criolla a comer asado y escuchar música.', 'Gracias por devolverle la tranquilidad a Tacuarembó.'] },
  ];
  const baseTaken = new Set<string>([
    ...(m.npcs ?? []).map((o) => `${o.x},${o.y}`),
    ...m.condTiles.map((t) => `${t.x},${t.y}`),
    ...m.puzzle.levers.map((l) => `${l.x},${l.y}`),
    '40,6', '42,10', '43,10', '42,11', '43,11',
    ...[...ppCampaign, fogonero, ...postClearBand].map((o) => `${o.x},${o.y}`),
  ]);
  // Si algún vecino previo del pueblo cayó dentro del predio cercado de la Criolla, reubicarlo afuera sin pisar obstáculos.
  const displaced = (m.npcs ?? []).filter((o) => !o.blocker && !o.fixed && o.x >= 39 && o.x <= 51 && o.y >= 1 && o.y <= 10);
  if (displaced.length) {
    for (let y = 1; y <= 10; y++) for (let x = 39; x <= 51; x++) baseTaken.add(`${x},${y}`);
    fitToMap(m.tiles, displaced, baseTaken);
  }
  fitToMap(m.tiles, fiestaFolk, baseTaken);
  (m.npcs ??= []).push(...fiestaFolk, ...ppCampaign, fogonero, ...postClearBand);
  // the welcome: anywhere in town, the first step
  (m.triggers ??= []).push({ x: 0, y: 0, w: m.tiles[0].length, h: m.tiles.length, script: 'fg_intro', cond: (f) => !f.ev_fg_intro });
}
