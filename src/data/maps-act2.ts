// Act 2: Durazno and the north and west of the country (Durazno, Tacuarembó, Rivera, Salto,
// Paysandú, Fray Bentos), the Equipo PP hideouts and the Liga. Maps come from map-gen.js.
import type { MapDef } from '../types.ts';
import { TR, room, HOUSE, GYM, poli, shop, casaNpc } from './map-kit.ts';
import { city, route, wildList, fishList, teamOf, fitToMap } from './map-gen.ts';
import { iceRoom, ICE_START, ICE_STAIRS } from './ice-room.ts';
import { parkTiles, PARK, CONTEST_CITY } from './events.ts';
import { mapBand } from './route.ts';

// ---------------------------------------------------------------- helpers
export const tr = (spot, look, id, name, cls, types, levels, [intro, lose, after], opts: any = {}) => ({
  x: spot.x, y: spot.y, look, dir: opts.dir ?? spot.dir ?? 'down', sight: opts.sight ?? 4, ...(opts.cond ? { cond: opts.cond } : {}), ...(opts.gate ? { gate: true } : {}),
  trainer: TR(id, name, cls, opts.team ?? teamOf(types, levels, id), Math.round(levels[levels.length - 1] * 20), intro, lose, after, look),
});
export const grunt = (spot, id, levels, intro, lose, after, opts: any = {}) => tr(spot, 'grunt', id, 'Recluta PP', 'Equipo PP', ['veneno', 'siniestro'], levels, [intro, lose, after], opts);
const npc = (x, y, look, text, extra = {}) => ({ x, y, look, text: [].concat(text), ...extra });
const wander = (x, y, look, text) => npc(x, y, look, text, { wander: true });
const house = (name, ...npcs) => room(HOUSE, { name, npcs });

const FOREST = ['planta', 'bicho', 'veneno'];
const SEDE_LV = mapBand('montevideo')[1] - 2;

// ---------------------------------------------------------------- DURAZNO (gym 4, fire)
const DUR = city({
  seed: 'durazno', w: 26, h: 18, sa: 6, sb: 13, base: '`', border: 'K', road: '=',
  a: [['fuego', 2, 'gym_dur'], ['poli', 11, 'poli_dur'], ['shop', 18, 'shop_dur']],
  b: [['house', 3, 'casa_dur']],
  vroads: [14], nroads: [9],
  decor: { ';': 26, R: 8 },
  water: [[18, 9, 3, 2, '^'], [6, 15, 3, 1, '^'], [20, 15, 4, 1, '^']],
  signs: [[16, 7]],
  exits: { e: 6, n: 9 },
});

// ---------------------------------------------------------------- RUTA 5: Durazno -> Tacuarembó
// Open prairie: wide, almost no trees, big grass fields and a blocked road.
const R5 = route({ seed: 'ruta5', w: 30, h: 30, axis: 'v', from: 14, to: 9, grass: [[9, 3, 6]], ponds: [], trees: 0, rocks: 3, flowers: 22, gates: [20] });
// ---------------------------------------------------------------- TACUAREMBÓ (gym 5, grass)
const TAC = city({
  seed: 'tacuarembo', sa: 6, sb: 15,
  a: [['houseG', 2, 'casa_tac'], ['planta', 8, 'gym_tac'], ['poli', 17, 'poli_tac'], ['shop', 23, 'shop_tac']],
  b: [['houseO', 4, 'casa_tac2'], ['houseB', 10, 'bici_tac'], ['parrilla', 17, 'parrilla_tac']],
  vroads: [14], nroads: [14], sroads: [14], decor: { '#': 14, q: 6, f: 14 },
  signs: [[26, 7], [7, 16]],
  exits: { w: 6, e: 6, s: 14, n: 14 },
});
// ---------------------------------------------------------------- CICLOVÍA (bicycle only)
// A long paved cycle path north of Tacuarembó: you are on the bike the whole way, trainers block it and the end has a reward.
const CIC = route({ seed: 'ciclovia', w: 16, h: 62, axis: 'v', from: 8, to: 8, path: 'c', grass: [[2, 3, 3]], ponds: [], trees: 8, rocks: 4, flowers: 30, gates: [16, 28, 40], signs: 0 });
// ---------------------------------------------------------------- RUTA 30: Tacuarembó -> Rivera
// Short and tidy: a customs post (fence line with one opening) before the border city.
const R30 = route({ seed: 'ruta30', w: 30, h: 14, axis: 'h', from: 6, to: 7, grass: [[3, 3, 4]], ponds: [], trees: 6, treeChar: '#', flowers: 4, gates: [12] });
// ---------------------------------------------------------------- RIVERA (gym 6, fighting)
const RIV = city({
  seed: 'rivera', sa: 6, sb: 15,
  a: [['houseB', 2, 'casa_riv'], ['lucha', 8, 'gym_riv'], ['poli', 17, 'poli_riv'], ['shop', 23, 'shop_riv']],
  b: [['aduana', 4, 'aduana_riv'], ['houseG', 9, 'safari_gate'], ['houseO', 17, 'casa_riv2'], ['torre', 23, 'torre_1']],
  vroads: [14], decor: { '#': 8, q: 4, f: 10 },
  signs: [[26, 7], [14, 18]],
  exits: { w: 6 },
});
// ---------------------------------------------------------------- RUTA 31: Salto <- Tacuarembó
// Long and dense: cane fields and woods, with a guarded road block halfway.
const R31 = route({ seed: 'ruta31', w: 44, h: 16, axis: 'h', from: 8, to: 6, grass: [[7, 3, 4]], ponds: [[1, 3, 3]], trees: 45, treeChar: '#', rocks: 3, gates: [24] });
// ---------------------------------------------------------------- SALTO (gym 7, psychic)
const SAL = city({
  seed: 'salto', sa: 6, sb: 15,
  a: [['houseV', 3, 'casa_sal'], ['psiquico', 9, 'gym_sal'], ['poli', 18, 'poli_sal'], ['shop', 23, 'shop_sal']],
  b: [['radio', 3, 'radio_sal'], ['house', 18, 'casa_sal2']],
  vroads: [15], sroads: [15], decor: { p: 8, f: 12, '#': 6 },
  water: [[1, 16, 8, 3], [20, 17, 6, 2]],
  signs: [[7, 7], [14, 18]],
  exits: { e: 6, s: 15 },
});
// ---------------------------------------------------------------- RUTA 3: Salto -> Paysandú
// River crossing: a long bridge over the Uruguay with guards that cannot be avoided.
const R3 = route({ seed: 'ruta3', w: 18, h: 48, axis: 'v', from: 9, to: 9, grass: [[2, 3, 4]], ponds: [], trees: 6, bridge: [14, 34], gates: [19, 29] });
// ---------------------------------------------------------------- PAYSANDÚ (locality)
const PAY = city({
  seed: 'paysandu', w: 26, h: 18, sa: 6, sb: 13, road: 'c',
  a: [['houseO', 3, 'casa_pay'], ['poli', 10, 'poli_pay'], ['shop', 18, 'shop_pay']],
  b: [['houseG', 6, 'casa_pay2']],
  vroads: [14], nroads: [12], sroads: [14], decor: { '#': 8, q: 6, f: 10 },
  signs: [[16, 7]],
  exits: { n: 12, s: 14 },
});
// ---------------------------------------------------------------- RUTA 24: Paysandú -> Fray Bentos
// Rocky ridge: narrow and short, packed with boulders.
const R24 = route({ seed: 'ruta24', w: 20, h: 26, axis: 'v', from: 10, to: 10, grass: [[4, 3, 4]], ponds: [[1, 3, 3]], trees: 3, rocks: 28, gates: [12] });
// ---------------------------------------------------------------- FRAY BENTOS (gym 8, dark)
const FRB = city({
  seed: 'fraybentos', sa: 6, sb: 15, road: 'c',
  a: [['house', 2, 'casa_frb'], ['siniestro', 8, 'gym_frb'], ['poli', 17, 'poli_frb'], ['shop', 23, 'shop_frb']],
  b: [['houseB', 1], ['guarida', 7, 'anglo_1'], ['houseG', 17, 'casa_frb2']],
  vroads: [14], decor: { '#': 8, f: 8 },
  water: [[1, 17, 26, 1]],
  signs: [[6, 7], [26, 7]],
  exits: { n: 14 },
});

const sign = (texts) => (r) => texts.slice(0, r.signs.length);

export const ACT2_OUTDOOR: Record<string, MapDef> = {
  // Mi Zoo (Rivera): paid time inside a big park full of wild creatures.
  safari: {
    name: 'Mi Zoo', music: 'route', bg: 'field', safari: true, fullWild: true,
    tiles: [
    '##########################',
    '#,,,,,,,,,,,==,,,,,,,,,,,#',
    '#,,,,,,,,,ff==ff,,,,,,,,,#',
    '#,,,,~~~~,,,==,,,~~~~,,,,#',
    '#,,,,~~~~,,,==,,,~~~~,,,,#',
    '#,,,,~~~~,,,==,,,~~~~,,,,#',
    '#,,,,,,,,,,,==,,,~~~~,,,,#',
    '#,,#,,,,,,,,==,,,,,,,,#,,#',
    '#,,#,,#,,,,,==,,,,,#,,#,,#',
    '#,,,,,,,,,,,==,,,,,,,,,,,#',
    '#========================#',
    '#........................#',
    '#,,,,,,,,,,,==,,,,,,,,,,,#',
    '#,,,,,,,,#,,==,#,,,,,,,,,#',
    '#,,,~~~~~#,,==,#,,~~~~,,,#',
    '#,,,~~~~~,,,==,,,,~~~~,,,#',
    '#,,,~~~~~,,,==,,,,~~~~,,,#',
    '#,,,,,,,,,,....,,,~~~~,,,#',
    '#,,,,,,,,,,.==.,,,,,,,,,,#',
    '##########################',
    ],
    signs: [],
    enc: {
      rate: 0.22,
      list: [
        ...wildList(['normal', 'volador'], 40, 45, 4, 'sf1'),
        ...wildList(['planta', 'bicho'], 40, 45, 4, 'sf2'),
        ...wildList(['agua', 'tierra'], 40, 45, 4, 'sf3'),
        ...wildList(['electrico', 'roca'], 40, 45, 3, 'sf4'),
        ...wildList(['veneno', 'psiquico'], 40, 45, 3, 'sf5'),
        ...wildList(['fuego', 'lucha', 'siniestro'], 40, 45, 3, 'sf6'),
      ].map(([k, a, b]) => [k, a, b, 6]),
    },
    fish: fishList(40, 44, 'sf'),
    npcs: [
      { x: 12, y: 18, look: 'cop', dir: 'up', script: 'safari_exit' },
      { ...npc(14, 17, 'oldman', ['Esto es un parque, no un campo de batalla: acá se viene a ver y a atrapar criaturas.', 'Fijate el tiempo que contrataste. Cuando suena la campana, los guardias te acompañan a la salida.'], { dir: 'left' }) },
    ],
  },
  // Capture contest park (Canelones): timed visit like the Safari, balls given at the start, judged afterwards.
  parque_concurso: {
    name: 'Parque de Canelones', music: 'route', bg: 'field', safari: true, contest: true, fullWild: true,
    tiles: parkTiles(),
    signs: [],
    enc: {
      rate: 0.24,
      list: (() => {
        const [lo, hi] = mapBand(CONTEST_CITY) as [number, number];
        return [...wildList(['bicho'], lo, hi, 6, 'pc1'), ...wildList(['planta', 'volador'], lo, hi, 4, 'pc2'), ...wildList(['veneno', 'tierra'], lo, hi, 3, 'pc3')].map(([k, a, b]) => [k, a, b, 6]);
      })(),
    },
    npcs: [
      { x: PARK.gate.x, y: PARK.gate.y, look: 'cop', dir: 'up', script: 'ev_concurso_salida', name: 'Guardaparque' },
    ],
  },
  durazno: {
    name: 'Durazno', music: 'town', bg: 'canyon', tiles: DUR.tiles,
    doors: [...DUR.doors],
    signs: ['DURAZNO\nEn el centro del país el verano pega fuerte. Dicen que bajo la ceniza todavía hay brasas de un antiguo volcán.\nGimnasio de Durazno ←'],
    exits: {
      e: { to: 'minas' },
      n: { to: 'ruta5', req: 'pp_clear', deny: ['Un camino de tierra sube hacia el norte.', 'Antes de seguir, hay que resolver lo de la fábrica de Minas: el Equipo PP sigue activo.'] },
    },
    enc: { rate: 0.12, list: wildList(['fuego'], 31, 34, 5, 'dur', ['pavesa', 'alazan', 'hormiga']) },
    npcs: [
      npc(7, 8, 'gaucho', ['Acá la gente trabaja con el fuego desde siempre.', 'El gimnasio es la sede de ANCAP en Durazno. Su presidenta, Candelaria, domina el fuego.'], { dir: 'right' }),
      tr({ x: 7, y: 7, dir: 'right' }, 'gaucho', 'dur_a', 'Rodrigo', 'Herrero', ['fuego'], [32, 32], ['El calor de acá forja criaturas duras.', 'Se enfrió la cosa.', 'En esta zona volcánica todo es de Fuego. Llevá algo de Agua o de Roca.']),
      tr({ x: 16, y: 8, dir: 'left' }, 'girl', 'dur_b', 'Camila', 'Geóloga', ['fuego'], [32, 33], ['Estudio por qué el suelo guarda tanto calor.', 'Buen combate.', 'Los datos no cierran: el calor aumenta desde que llegó el Equipo PP.']),
      wander(12, 9, 'oldman', ['Hace décadas no llueve como antes. La ceniza lo cubre todo.', 'Las criaturas de fuego se sienten cómodas acá.']),
      npc(20, 8, 'boy', ['Cruzando el puente de hierro se llega al norte. Pero el camino está cortado por la gente de gris.'], { cond: (f) => !f.pp_clear }),
    ],
    items: [{ x: 23, y: 11, item: 'piedra_agata', id: 'dur_item1' }],
  },

  ruta5: {
    name: 'Ruta 5', music: 'route', bg: 'field', tiles: R5.tiles,
    signs: sign(['RUTA 5\nDurazno ↓  ·  Tacuarembó ↑\nCuidado con los camiones.'])(R5),
    exits: { s: { to: 'durazno' }, n: { to: 'tacuarembo' } },
    enc: { rate: 0.11, list: wildList(['normal', 'planta', 'tierra', 'volador', 'bicho'], 35, 38, 9, 'r5') },
    fish: fishList(35, 38, 5),
    npcs: [
      tr(R5.spots[0], 'oldman', 'r5_a', 'Aureliano', 'Camionero', ['normal', 'tierra'], [35, 36], ['Llevo veinte años por esta ruta. Combatamos.', 'Frené a tiempo.', 'Más adelante hay un cruce con policía. No es normal.']),
      tr(R5.spots[1], 'girl', 'r5_b', 'Mirta', 'Estudiante', ['planta', 'bicho'], [35, 37], ['Voy a Tacuarembó a rendir un examen.', 'Qué mala suerte.', 'Dicen que en Tacuarembó el líder entrena entre los árboles.']),
      grunt(R5.spots[2], 'r5_g1', [36, 37], 'Los de gris cortamos este camino.', 'Pasá, nomás.', 'La Torre de Niebla de Rivera ya está encendida. No van a llegar a tiempo.'),
      tr(R5.spots[4], 'boy', 'r5_c', 'Joaquín', 'Montañista', ['roca', 'volador'], [36, 37], ['¿Un combate? Dale.', 'Buen combate.', 'Descansá en la Policlínica de Tacuarembó antes de seguir.']),
      tr(R5.gateSpots[0], 'oldman', 'r5_gate', 'Hernán', 'Camionero', ['normal', 'tierra'], [37, 38], ['Mi camión se rompió justo acá. Y no te dejo pasar sin un combate.', 'Fue justo.', 'Cuando lo arreglen, seguí hacia Tacuarembó.'], { gate: true, sight: 3, dir: 'down' }),
      { ...npc(R5.walk[14].x, R5.walk[14].y, 'rival', [], { id: 'rival_r5', cond: (f) => !f.rival5, script: 'rival_r5', dir: 'up' }) },
    ],
    items: [{ ...R5.itemSpots[0], item: 'mate_dulce', id: 'r5_item1' }],
  },

  tacuarembo: {
    name: 'Tacuarembó', music: 'town', bg: 'field', tiles: TAC.tiles,
    doors: [...TAC.doors],
    signs: [
      'TACUAREMBÓ\nTierra de gauchos y cuna del tango. Cada marzo, la Patria Gaucha.',
      'GIMNASIO DE TACUAREMBÓ\nLíder: Ramón, ministro de Ganadería. Tipo Planta.',
    ],
    exits: {
      s: { to: 'ruta5' },
      n: { to: 'ciclovia', req: 'got_bici', deny: ['Al norte empieza la Ciclovía, un camino pavimentado larguísimo.', 'Un cartel dice: "Solo bicicletas".'] },
      e: { to: 'ruta30', req: 'badge5', deny: ['El camino al este lleva a Rivera.', 'Un guardia te frena: "Sólo pasan entrenadores con la Medalla Tacuarembó".'] },
      w: { to: 'ruta31', req: 'badge6', deny: ['El camino al oeste baja hacia Salto.', 'Un guardia te frena: "La Ruta 31 está cerrada. Primero resolvé lo de Rivera".'] },
    },
    enc: { rate: 0.1, list: wildList(FOREST, 40, 43, 8, 'tac') },
    npcs: [
      wander(10, 8, 'gaucho', ['En Tacuarembó se hizo el primer asado de la Patria Gaucha.', 'Si te gusta el campo, andá a ver el desfile.']),
      npc(20, 9, 'girl', ['Dicen que Gardel nació acá. Otros dicen que en Toulouse.', 'En Tacuarembó nadie se pone de acuerdo.'], { dir: 'down' }),
      tr({ x: 12, y: 8, dir: 'right' }, 'oldman', 'tac_a', 'Segundo', 'Baqueano', FOREST, [37, 38], ['Conozco este monte como a mi casa.', 'Me ganaste de visitante.', 'El ministro Ramón es duro pero justo.']),
      npc(19, 16, 'gaucho', ['La parrilla de la Patria Gaucha fue tomada por el Equipo PP. Hay reclutas adentro.', 'Si los sacás, el dueño te va a agradecer.'], { dir: 'up', cond: (f) => !f.parrilla_clear }),
      npc(19, 16, 'gaucho', ['La parrilla vuelve a abrir. Se huele el asado hasta acá.'], { dir: 'up', cond: (f) => f.parrilla_clear }),
      npc(24, 9, 'cop', ['Hay movimiento raro en el norte. Los camiones del Equipo PP no paran.'], { dir: 'left' }),
      npc(5, 13, 'clerk', ['La Policlínica y el almacén están sobre la calle principal. Nunca se equivocan: siempre están en el mismo lugar.']),
    ],
    items: [{ x: 22, y: 12, item: 'torta_frita', id: 'tac_item1' }],
  },

  ciclovia: {
    name: 'Ciclovía', music: 'route', bg: 'field', bikeOnly: true, tiles: CIC.tiles,
    exits: { s: { to: 'tacuarembo' } },
    enc: { rate: 0.08, list: wildList(['volador', 'electrico'], 44, 47, 5, 'cic') },
    npcs: [
      tr(CIC.gateSpots[0], 'ciclista', 'cic_a', 'Nicolás', 'Ciclista', ['volador', 'electrico'], [44, 45], ['¡Carrera! Si me ganás, seguís.', 'Me pasaste por encima.', 'Más adelante hay más ciclistas.'], { gate: true, sight: 4, dir: 'down' }),
      tr(CIC.gateSpots[1], 'ciclista', 'cic_b', 'Camila', 'Ciclista', ['electrico', 'normal'], [45, 46], ['Esta ciclovía es mía. Pagá peaje con un combate.', 'Buen ritmo.', 'Al final hay alguien esperando.'], { gate: true, sight: 4, dir: 'down' }),
      tr(CIC.gateSpots[2], 'ciclista', 'cic_c', 'Tomás', 'Ciclista', ['volador', 'normal'], [46, 47], ['El último tramo es el más duro.', 'Estaba difícil.', 'Ya casi llegás.'], { gate: true, sight: 4, dir: 'down' }),
      { x: CIC.walk[3].x, y: CIC.walk[3].y + 1, look: 'oldman', dir: 'down', script: 'gift_ciclovia' },
    ],
    items: [{ ...CIC.itemSpots[0], item: 'dulce_de_leche', id: 'cic_item1' }],
  },

  ruta30: {
    name: 'Ruta 5', music: 'route', bg: 'field', tiles: R30.tiles,
    signs: sign(['RUTA 30\nTacuarembó ←  ·  Rivera →\nFrontera con Brasil a pocos kilómetros.'])(R30),
    exits: { w: { to: 'tacuarembo' }, e: { to: 'rivera' } },
    enc: { rate: 0.12, list: wildList(['planta', 'bicho', 'veneno', 'lucha'], 39, 42, 9, 'r30') },
    fish: fishList(39, 42, 30),
    npcs: [
      tr(R30.spots[0], 'boy', 'r30_a', 'Gonzalo', 'Naturalista', ['bicho', 'planta'], [39, 40], ['Busco una especie que no figura en ningún libro.', 'Qué curioso.', 'Si ves una mariposa gigante, avisame.']),
      tr(R30.spots[1], 'girl', 'r30_b', 'Mariana', 'Apicultora', ['bicho'], [39, 41], ['No te acerques a las colmenas.', 'Zumbó fuerte.', 'La miel de esta zona es de las mejores del país.']),
      grunt(R30.spots[2], 'r30_g1', [40, 41], 'Esta ruta es nuestra desde ahora.', 'Qué mala suerte.', 'Rivera ya es de la jefa Bruma.'),
      tr(R30.spots[3], 'gaucho', 'r30_c', 'Atilio', 'Peón', ['normal', 'lucha'], [40, 41], ['Para pasar tenés que ganarle al peón.', 'Buen combate, amigo.', 'En la frontera se habla mezclado: portuñol.']),
      tr(R30.gateSpots[0], 'cop', 'r30_aduana', 'Inspector Duarte', 'Aduana', ['normal', 'lucha'], [41, 42], ['Aduana de Rivera. Documentos, por favor. Y un combate de rutina.', 'Todo en orden. Pasá.', 'Del otro lado de la plaza ya es Brasil.'], { gate: true, sight: 3 }),
      grunt(R30.spots[4], 'r30_g2', [41, 42], 'Dije que nadie pasa.', 'Está bien.', 'Pregunten en la plaza por la Torre.'),
    ],
    items: [{ ...R30.itemSpots[0], item: 'ultraesfera', id: 'r30_item1' }],
  },

  rivera: {
    name: 'Rivera', music: 'town', bg: 'field', tiles: RIV.tiles,
    doors: [...RIV.doors],
    signs: [
      'RIVERA\nLa ciudad que comparte calle con Brasil. La Plaza Internacional es una sola, con dos banderas.',
      'TORRE DE NIEBLA\nEntrada prohibida. — Equipo PP.',
    ],
    exits: { w: { to: 'ruta30' } },
    enc: { rate: 0.1, list: wildList(['lucha', 'normal', 'bicho', 'planta'], 40, 42, 8, 'riv') },
    npcs: [
      wander(10, 9, 'girl', ['En Rivera cruzás la calle y estás en otro país.', 'Mi abuelo vendía en un lado y compraba en el otro.']),
      npc(6, 14, 'cop', ['La aduana fue tomada por gente de gris. Nadie puede cruzar a Brasil.', 'Si los desalojás, hay recompensa.'], { dir: 'up', cond: (f) => !f.aduana_clear }),
      npc(6, 14, 'cop', ['La aduana funciona otra vez. Gracias.'], { dir: 'up', cond: (f) => f.aduana_clear }),
      npc(22, 9, 'oldman', ['La niebla de la Torre nos tiene sin sol desde hace días.', 'La policía no puede entrar. Alguien tiene que subir.'], { dir: 'left', cond: (f) => !f.torre_clear }),
      npc(22, 9, 'oldman', ['El sol volvió a Rivera. Gracias.'], { dir: 'left', cond: (f) => f.torre_clear }),
    ],
    items: [{ x: 24, y: 9, item: 'refuerzo_defensa', id: 'riv_item1' }],
  },

  ruta31: {
    name: 'Ruta 31', music: 'route', bg: 'field', tiles: R31.tiles,
    signs: sign(['RUTA 31\nTacuarembó →  ·  Salto ←\nRiego de arroz y cañaverales.'])(R31),
    exits: { e: { to: 'tacuarembo' }, w: { to: 'salto' } },
    enc: { rate: 0.12, list: wildList(['normal', 'volador', 'bicho', 'agua', 'psiquico'], 42, 44, 9, 'r31') },
    fish: fishList(42, 44, 31),
    npcs: [
      tr(R31.spots[0], 'boy', 'r31_a', 'Ezequiel', 'Pescador', ['agua'], [42, 43], ['Pesco desde antes del amanecer.', 'Se escapó.', 'Salto tiene las mejores termas del país.']),
      tr(R31.spots[1], 'girl', 'r31_b', 'Ana', 'Cañera', ['planta', 'tierra'], [42, 44], ['El cañaveral es mi oficina.', 'Buen combate.', 'Cuidado en Salto: los apagones son culpa de gente de gris.']),
      grunt(R31.spots[2], 'r31_g1', [43, 44], 'Cortamos la luz a propósito.', 'No debía pasar esto.', 'La Represa es nuestra desde la mañana.'),
      tr(R31.spots[3], 'oldman', 'r31_c', 'Ceferino', 'Veterano', ['normal', 'lucha'], [43, 44], ['Pasé mil batallas. Una más no hace diferencia.', 'Me jubilo.', 'Los jóvenes de ahora combaten mejor que nosotros.']),
      tr(R31.gateSpots[0], 'gaucho', 'r31_gate', 'Capataz Olivera', 'Capataz', ['tierra', 'planta'], [43, 44], ['Este camino es de la estancia. Para pasar, tenés que ganarme.', 'Pasá, nomás.', 'Más adelante empieza Salto.'], { gate: true, sight: 3, dir: 'right' }),
      grunt(R31.spots[4], 'r31_g2', [44, 44], 'Quedate quieto.', 'Pasá.', 'Qué mala suerte.'),
    ],
    items: [{ ...R31.itemSpots[0], item: 'alfajor_triple', id: 'r31_item1' }],
  },

  salto: {
    name: 'Salto', music: 'town', bg: 'field', tiles: SAL.tiles,
    doors: [...SAL.doors],
    signs: [
      'SALTO\nTermas, naranjas y el río Uruguay. La represa de Salto Grande abastece de luz a medio país.',
      'REPRESA DE SALTO GRANDE ←\nZona restringida. Solo personal autorizado.',
    ],
    exits: {
      e: { to: 'ruta31' },
      w: { to: 'represa_ext' }, // la Represa de Salto Grande es una zona al oeste de la ciudad, no un edificio
      s: { to: 'ruta3', req: (f) => f.badge7 && f.represa_clear, deny: ['Un camino sigue hacia el sur, a Paysandú.', 'Pero la Represa sigue en manos de la gente de gris, y el camino se abre recién cuando tengas la Medalla Salto y haya luz.'] },
    },
    enc: { rate: 0.1, list: wildList(['volador', 'psiquico', 'electrico', 'agua'], 44, 46, 8, 'sal') },
    fish: fishList(44, 46, 7),
    npcs: [
      wander(12, 9, 'swimmer', ['Las termas de Salto son buenas para el cuerpo y para la cabeza.', 'Si tenés algo de tipo Siniestro, el líder lo va a sufrir.']),
      npc(5, 16, 'clerk', ['Hace días que la radio de Salto no da el pronóstico real: la tomó el Equipo PP.', 'Si volvés a poner al aire a la gente de siempre, te lo van a agradecer.'], { dir: 'up', cond: (f) => !f.radio_clear }),
      npc(5, 16, 'clerk', ['La radio vuelve a dar el pronóstico de siempre.'], { dir: 'up', cond: (f) => f.radio_clear }),
      npc(22, 9, 'girl', ['El gimnasio es un observatorio con techo de vidrio.', 'Horacio Quiroga escribía cuentos oscuros en Salto. Dicen que adivina tus movimientos.'], { dir: 'left' }),
      tr({ x: 11, y: 9, dir: 'down' }, 'oldman', 'sal_a', 'Don Rufino', 'Astrónomo aficionado', ['psiquico', 'volador'], [44, 44], ['Anoche vi algo raro en el cielo.', 'Qué cielo más despejado.', 'Los de gris prenden luces fuertes en la Represa.']),
      grunt({ x: 18, y: 9, dir: 'left' }, 'sal_g1', [44, 45], 'Esta ciudad se queda a oscuras.', 'No tiene sentido.', 'Garúa está dentro de la Represa.', { cond: (f) => !f.represa_clear }),
      npc(15, 11, 'cop', ['La Represa está tomada. Si querés ayudar, el camino a la zona de la represa sale por el oeste de la ciudad.'], { dir: 'down', cond: (f) => !f.represa_clear }),
    ],
    items: [{ x: 5, y: 11, item: 'alfajor_triple', id: 'sal_item1' }],
  },

  ruta3: {
    name: 'Ruta 3', music: 'route', bg: 'field', tiles: R3.tiles,
    signs: sign(['RUTA 3\nSalto ↑  ·  Paysandú ↓\nSigue el río Uruguay.'])(R3),
    exits: { n: { to: 'salto' }, s: { to: 'paysandu' } },
    enc: { rate: 0.12, list: wildList(['normal', 'volador', 'siniestro', 'agua', 'tierra'], 46, 48, 9, 'r3') },
    fish: fishList(46, 48, 3),
    npcs: [
      tr(R3.spots[0], 'boy', 'r3_a', 'Facundo', 'Camionero', ['normal', 'tierra'], [46, 47], ['Voy y vengo por esta ruta todos los días.', 'Me quedé sin nafta.', 'En Paysandú hay una feria de artesanos.']),
      grunt(R3.spots[1], 'r3_g1', [47, 48], 'Sin la Represa, la niebla manda.', 'Imposible.', 'Dr. Díaz nos va a premiar igual.'),
      tr(R3.spots[2], 'girl', 'r3_b', 'Lorena', 'Navegante', ['agua', 'volador'], [47, 48], ['El río es más grande que el mar para mí.', 'Buen viento.', 'Paysandú es la heroica.']),
      grunt(R3.spots[3], 'r3_g2', [48, 48], 'Mejor volvé.', 'No era tan difícil.', 'Nos vemos en el frigorífico.'),
      tr(R3.gateSpots[0], 'oldman', 'r3_c', 'Aníbal', 'Veterano', ['tierra', 'roca'], [47, 48], ['El puente es angosto y yo ocupo todo el ancho.', 'Me rindo. Pasá.', 'Fray Bentos está al sur de Paysandú.'], { gate: true, sight: 4 }),
      grunt(R3.gateSpots[1], 'r3_g3', [48, 49], 'Nadie cruza el río sin pasar por mí.', 'Se acabó.', 'Del otro lado está Paysandú.', { gate: true, sight: 4, dir: 'up' }),
    ],
    items: [{ ...R3.itemSpots[0], item: 'pan_casero', id: 'r3_item1' }],
  },

  paysandu: {
    name: 'Paysandú', music: 'town', bg: 'field', locality: true, tiles: PAY.tiles,
    doors: [...PAY.doors],
    signs: ['PAYSANDÚ\nLa Heroica. En el puente Internacional se cruza hacia Argentina.'],
    exits: { n: { to: 'ruta3' }, s: { to: 'ruta24' } },
    enc: { rate: 0.1, list: wildList(['normal', 'volador', 'tierra', 'agua'], 47, 49, 8, 'pay') },
    npcs: [
      npc(20, 14, 'sailor', ['El muelle largo del puerto lo tomó el Equipo PP. Por ahí entra el material de las torres de niebla.', 'Está tomado de punta a punta: para llegar al capataz hay que recorrerlo entero, y nadie te va a dejar pasar.'], { dir: 'up', cond: (f) => !f.muelle_clear }),
      npc(20, 14, 'sailor', ['El muelle volvió a trabajar con normalidad.'], { dir: 'up', cond: (f) => f.muelle_clear }),
      wander(8, 9, 'girl', ['El Puente Internacional une dos países. Yo lo crucé de chica.', 'Después de la niebla, todo se ve distinto.']),
      npc(18, 9, 'gaucho', ['Más al sur está Fray Bentos. Allí se construyó el frigorífico que cambió el mundo.', 'Hoy lo usan para otra cosa.'], { dir: 'down' }),
      tr({ x: 20, y: 9, dir: 'left' }, 'sailor', 'pay_a', 'Marcelo', 'Marinero', ['agua', 'volador'], [47, 48], ['Navego el río hace treinta años.', 'Buen combate.', 'Los camiones de gris van al sur.']),
    ],
    items: [{ x: 3, y: 12, item: 'pan_casero', id: 'pay_item1' }],
  },

  ruta24: {
    name: 'Ruta 24', music: 'route', bg: 'field', tiles: R24.tiles,
    signs: sign(['RUTA 24\nPaysandú ↑  ·  Fray Bentos ↓\nEl frigorífico queda cerca del río.'])(R24),
    exits: { n: { to: 'paysandu' }, s: { to: 'fraybentos' } },
    enc: { rate: 0.12, list: wildList(['normal', 'siniestro', 'veneno', 'volador', 'tierra'], 48, 51, 9, 'r24') },
    fish: fishList(48, 51, 24),
    npcs: [
      tr(R24.spots[0], 'girl', 'r24_a', 'Valeria', 'Ingeniera', ['electrico', 'psiquico'], [48, 49], ['Estudio cómo funciona la niebla artificial.', 'Muy interesante.', 'Es una red de torres. Todas conectadas.']),
      grunt(R24.spots[1], 'r24_g1', [49, 50], 'El jefe no recibe visitas.', 'No.', 'Dr. Díaz está arriba del frigorífico.'),
      tr(R24.spots[2], 'boy', 'r24_b', 'Santiago', 'Obrero', ['tierra', 'roca'], [48, 50], ['Salí del turno y me topé con vos.', 'Qué cansancio.', 'En el frigorífico hay movimientos raros.']),
      tr(R24.gateSpots[0], 'boy', 'r24_gate', 'Capataz Rivas', 'Obrero', ['roca', 'tierra'], [49, 50], ['La cantera está cerrada. A menos que me ganes.', 'Pasá, pero con cuidado.', 'Fray Bentos queda al sur.'], { gate: true, sight: 3 }),
      grunt(R24.spots[3], 'r24_g2', [50, 51], 'Última advertencia.', 'No lo puedo creer.', 'Dr. Díaz es más fuerte que todos nosotros.'),
    ],
    items: [{ ...R24.itemSpots[0], item: 'alfajor_triple', id: 'r24_item1' }],
  },

  fraybentos: {
    name: 'Fray Bentos', music: 'town', bg: 'field', tiles: FRB.tiles,
    doors: [...FRB.doors],
    signs: [
      'FRAY BENTOS\nPatrimonio de la Humanidad. El Anglo exportó carne al mundo entero.',
      'FRIGORÍFICO ANGLO →\nVisitas suspendidas por mantenimiento.',
    ],
    exits: { n: { to: 'ruta24' } },
    enc: { rate: 0.1, list: wildList(['siniestro', 'veneno', 'electrico', 'normal'], 49, 51, 8, 'frb') },
    fish: fishList(49, 51, 8),
    npcs: [
      wander(10, 9, 'oldman', ['El Anglo tuvo su época de oro. Después quedó vacío.', 'Hace unas semanas volvieron a prender las luces.']),
      npc(21, 9, 'girl', ['El gimnasio de acá es de tipo Veneno. Zoraida dirige el Centro Toxicológico y atiende llamadas a cualquier hora.', 'Dicen que en el frigorífico se mueve gente de gris. Con cuidado.'], { dir: 'down' }),
      grunt({ x: 13, y: 11, dir: 'right' }, 'frb_g1', [50, 51], 'Acá nadie entra a la planta.', 'Increíble.', 'La entrada es la puerta grande del frigorífico.', { cond: (f) => !f.anglo_pp }),
      { x: 5, y: 3, look: 'grunt', dir: 'down', text: ['El frigorífico es propiedad privada.'], cond: (f) => !f.anglo_pp },
    ],
    items: [{ x: 24, y: 10, item: 'alfajor_triple', id: 'frb_item1' }],
  },
};

for (const m of Object.values(ACT2_OUTDOOR)) {
  const taken = new Set((m.npcs ?? []).filter((n) => n.script).map((n) => `${n.x},${n.y}`));
  fitToMap(m.tiles, (m.npcs ?? []).filter((n) => !n.script), taken);
  fitToMap(m.tiles, m.items ?? [], taken);
}

// ---------------------------------------------------------------- INTERIORS
const shopStock = (extra = []) => ['superesfera', 'ultraesfera', 'mate_dulce', 'dulce_de_leche', 'chivito', 'alfajor', 'ruda', 'linimento', 'aloe', 'despertador', 'repelente', ...extra];

// gym interiors share the 12x12 plan with a leader at the back and a couple of trainers
const gym = (name, theme, leaderLook, leaderKey, trainers) => room(GYM, {
  name, theme,
  npcs: [
    { x: 5, y: 2, look: leaderLook, dir: 'down', script: 'leader', leader: leaderKey },
    ...trainers,
  ],
});

// ---------------------------------------------------------------- Buquebus "China Zorrilla"
/** A ship room: windows along the north wall, floor everywhere else, a mat at the bottom; `set` paints the rest. */
const shipRows = (w, h, set: [number, number, string][] = []) => {
  const g: string[][] = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x): string => (y === 0 ? (x % 3 === 1 ? 'X' : 'x') : 'i')));
  const mx = (w >> 1) - 1;
  g[h - 1][mx] = 'm'; g[h - 1][mx + 1] = 'm';
  for (const [x, y, c] of set) g[y][x] = c;
  return g.map((r) => r.join(''));
};
const D = 'Ϫ'; // cabin door (solid; a `warps` entry on it takes you through)
const cabin = (n, door, name, extra: any[], itemSpec) => room(shipRows(9, 8, [[1, 1, 'E'], [1, 2, 'E'], [7, 1, 'B'], [6, 1, 'B'], [4, 3, 'T'], [5, 3, 'T'], [1, 5, 'N'], [7, 4, 'N']]), {
  name: `Buquebus China Zorrilla: ${name}`, music: 'town', exitTo: { map: 'ferry_2', x: door, y: 1 },
  npcs: extra, items: [].concat(itemSpec).map((it, k) => ({ ...it, id: k ? `fe_it_${n}_${k}` : `fe_it_${n}` })),
});
const FERRY: Record<string, any> = {
  // main deck, open air: the player comes up the gangway from the pier (north), the cabin block stands in the middle
  ferry_1: (() => {
    const W = 26, H = 14;
    const g: string[][] = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x): string => (x >= 3 && x <= 22 && y >= 3 && y <= 10 ? 'i' : '~')));
    const set = (x, y, c) => { g[y][x] = c; };
    for (let x = 2; x <= 23; x++) { set(x, 2, 'F'); set(x, 11, 'F'); }
    for (let y = 2; y <= 11; y++) { set(2, y, 'F'); set(23, y, 'F'); }
    set(11, 2, 'i'); set(12, 2, 'i'); set(11, 0, '}'); set(12, 0, '}'); set(11, 1, '}'); set(12, 1, '}');
    // caseta de cubierta: techo con dos chimeneas, frente con ventanales y las dos puertas a los camarotes
    for (let y = 5; y <= 8; y++) for (let x = 6; x <= 17; x++) set(x, y, y === 8 ? 'ԡ' : 'Ԣ');
    set(9, 8, D); set(14, 8, D); set(10, 6, 'ԣ'); set(13, 6, 'ԣ');
    for (const [x, y] of [[7, 3], [8, 3], [17, 3], [18, 3], [4, 9], [5, 9], [20, 9], [21, 9]]) set(x, y, 'Ϭ');
    for (const [x, y] of [[3, 3], [22, 3], [3, 10]]) set(x, y, 'ϭ');
    set(22, 10, 'm');
    return room(g.map((r) => r.join('')), {
      name: 'Buquebus China Zorrilla: cubierta principal', music: 'town', exitTo: { map: 'fraybentos', x: 3, y: 25 },
      warps: [{ x: 11, y: 0, to: 'fraybentos', tx: 3, ty: 25 }, { x: 12, y: 0, to: 'fraybentos', tx: 3, ty: 25 }, { x: 9, y: 8, to: 'ferry_2', tx: 13, ty: 5 }, { x: 14, y: 8, to: 'ferry_2', tx: 14, ty: 5 }],
      npcs: [
        tr({ x: 4, y: 5 }, 'sailor', 'fe_a', 'Marinero Gómez', 'Marinero', ['agua', 'volador'], [16, 17], ['Primer viaje del barco y ya tengo que defenderlo.', 'Zozobré.', 'Los camarotes están por el pasillo: las puertas del centro de la cubierta.'], { dir: 'down', sight: 4 }),
        tr({ x: 20, y: 6 }, 'girl', 'fe_b', 'Gimena', 'Turista', ['normal', 'volador'], [16, 18], ['Viajo a Buenos Aires por el día. Pero un combate no le hace mal a nadie.', 'Qué mala suerte.', 'Si buscás al capitán, subí hasta la cubierta de arriba.'], { dir: 'down', sight: 4 }),
        { x: 12, y: 10, look: 'biologo', dir: 'up', script: 'ferry_bio' },
        npc(5, 4, 'oldman', ['El barco se llama como la actriz China Zorrilla, una de las grandes de nuestro teatro.', 'Dicen que le hubiera gustado verlo navegar.'], { dir: 'down' }),
      ],
    });
  })(),
  // long corridor: five cabins to the north, the hold to the west, the dining room to the east
  ferry_2: room(shipRows(28, 7, [...[3, 8, 13, 18, 23].map((x) => [x, 0, D] as [number, number, string]), [0, 3, D], [27, 3, D], [1, 1, 'N'], [26, 1, 'N'], [1, 5, 'N'], [26, 5, 'N'], ...Array.from({ length: 26 }, (_, x) => [x + 1, 3, 'A'] as [number, number, string]), [6, 1, 'T'], [20, 1, 'T']]), {
    name: 'Buquebus China Zorrilla: pasillo de camarotes', music: 'town', exitTo: { map: 'ferry_1', x: 9, y: 9 },
    warps: [
      ...[3, 8, 13, 18, 23].map((x, k) => ({ x, y: 0, to: `ferry_c${k + 1}`, tx: 4, ty: 6, ...(k === 1 ? { needs: 'llave_c2', deny: 'La puerta del camarote 2 está cerrada con llave.' } : {}) })),
      { x: 0, y: 3, to: 'ferry_bodega', tx: 10, ty: 8, needs: 'llave_bodega', deny: 'La puerta de la bodega tiene un candado grande. Hace falta la llave.' }, { x: 27, y: 3, to: 'ferry_3', tx: 10, ty: 10 },
    ],
    npcs: [
      tr({ x: 7, y: 4 }, 'oldman', 'fe_e', 'Don Aníbal', 'Caballero', ['normal', 'fuego'], [18, 19], ['Viajo solo. ¡Mis criaturas son mis únicas amigas!', '¡Mis amigas!', 'Cuidá a tus compañeros: son lo único que tenés.'], { dir: 'right', sight: 4 }),
      tr({ x: 20, y: 2 }, 'girl', 'fe_f', 'Azafata Lorena', 'Azafata', ['normal', 'volador'], [17, 18], ['Los pasajeros no pueden pasear con criaturas armadas.', 'Qué vergüenza.', 'El comedor está al final del pasillo, y la bodega al otro lado.'], { dir: 'left', sight: 4 }),
      npc(15, 5, 'maestra', ['Cinco camarotes y alguno con candado de verdad. El del medio de la izquierda no se abre así nomás.', 'Y la bodega, ni hablar. Si querés la llave, andá a ver quién tiene las cosas del barco.'], { dir: 'up' }),
    ],
  }),
  ferry_c1: cabin(1, 3, 'camarote 1', [tr({ x: 4, y: 4 }, 'boy', 'fe_g', 'Joven Tilo', 'Joven', ['normal', 'veneno'], [18, 19], ['Viajo con mis criaturas desde Colonia hasta Fray Bentos. ¿Probamos un combate?', 'Qué nivel tenés.', 'Cuando cruzo el río Uruguay siempre aprovecho para entrenar.'], { dir: 'down', sight: 3 })], { x: 7, y: 5, item: 'superesfera' }),
  ferry_c2: cabin(2, 8, 'camarote 2', [npc(3, 5, 'oldman', ['Este camarote tiene vista al río. Dicen que de noche se ven las luces de Argentina.', 'Soy mecánico del barco. Dejé unas llaves de trabajo en el cajón, por si las necesita alguien de confianza.'], { dir: 'right' })], [{ x: 7, y: 6, item: 'mate_dulce' }, { x: 7, y: 5, item: 'llave_bodega' }]),
  ferry_c3: cabin(3, 13, 'camarote 3', [tr({ x: 4, y: 4 }, 'artesana', 'fe_h', 'Doña Elvira', 'Señora', ['normal', 'psiquico'], [19, 20], ['¿Se puede saber quién toca la puerta sin avisar en medio del viaje?', 'Qué falta de respeto.', 'Ya bastante ruido hacen las turbinas de este barco.'], { dir: 'down', sight: 3 })], { x: 7, y: 5, item: 'ruda' }),
  ferry_c4: cabin(4, 18, 'camarote 4', [tr({ x: 4, y: 4 }, 'girl', 'fe_i', 'Ada', 'Chica', ['veneno', 'volador'], [17, 18], ['Vengo recorriendo el litoral para completar mi equipo.', 'Con todo lo que caminé…', 'Acordate de curar a tus criaturas antes de bajar al puerto.'], { dir: 'down', sight: 3 })], { x: 7, y: 5, item: 'aloe' }),
  ferry_c5: cabin(5, 23, 'camarote 5', [tr({ x: 4, y: 4 }, 'sailor', 'fe_j', 'Pescador Beltrán', 'Pescador', ['agua'], [18, 19], ['Traigo criaturas pescadas frente a las barrancas de Río Negro. ¡Miralas!', 'Se me soltó el pique.', 'Con esta niebla rara en el río cuesta ver las boyas.'], { dir: 'down', sight: 3 })], { x: 7, y: 5, item: 'linimento' }),
  // dining room + kitchen
  ferry_3: room(shipRows(22, 12, [[10, 0, D], [21, 5, D], ...[2, 5, 8, 11, 14, 17].flatMap((x) => [[x, 3, 'T'], [x + 1, 3, 'T'], [x, 8, 'T'], [x + 1, 8, 'T']] as [number, number, string][]), [1, 1, 'N'], [20, 1, 'N'], [1, 10, 'N'], [18, 1, 'P']]), {
    name: 'Buquebus China Zorrilla: comedor', music: 'town', exitTo: { map: 'ferry_2', x: 26, y: 3 },
    warps: [{ x: 10, y: 0, to: 'ferry_deck', tx: 9, ty: 7, needs: 'llave_cubierta', deny: 'La puerta a la cubierta superior está con llave. Solo la tripulación tiene una.' }, { x: 21, y: 5, to: 'ferry_cocina', tx: 4, ty: 6 }],
    npcs: [
      tr({ x: 3, y: 5 }, 'clerk', 'fe_c', 'Maitre Ibarra', 'Maitre', ['normal'], [19, 20], ['Para subir hay que reservar. Y para pasar, ganarme.', 'Retiro lo dicho.', 'El capitán no se siente bien: hace días que no sale.'], { dir: 'right', sight: 4 }),
      tr({ x: 15, y: 5 }, 'oldman', 'fe_k', 'Don Celio', 'Caballero', ['electrico', 'normal'], [21, 22], ['Competir con los jóvenes me mantiene joven.', '¡Buen combate! Me siento como un chico.', 'Hace quince años te ganaba.'], { dir: 'left', sight: 4 }),
      tr({ x: 7, y: 10 }, 'artesana', 'fe_l', 'Dama Lener', 'Señora', ['fuego', 'normal'], [18, 19], ['¿Preferís una criatura fuerte o una rara?', 'Te felicito.', 'Me quedo con las fuertes y raras.'], { dir: 'right', sight: 4 }),
      tr({ x: 16, y: 10 }, 'boy', 'fe_m', 'Rodrigo', 'Tripulante', ['agua', 'normal'], [20, 21], ['Limpio las cubiertas, pero hoy hago una excepción.', 'Perdí el turno.', 'Arriba está la cubierta. Y el capitán.'], { dir: 'left', sight: 4 }),
      npc(12, 6, 'girl', ['El comedor tiene chivitos, milanesas y mate para todos.', 'Pero el chivito del barco no es como el de la rambla.'], { dir: 'left' }),
    ],
    items: [{ x: 1, y: 6, item: 'chivito', id: 'fe_it_com' }],
  }),
  ferry_cocina: room(shipRows(10, 8, [[1, 1, 'n'], [2, 1, 'n'], [3, 1, 'n'], [6, 1, 'n'], [7, 1, 'n'], [8, 1, 'n'], [5, 3, 'T'], [6, 3, 'T']]), {
    name: 'Buquebus China Zorrilla: cocina', music: 'town', exitTo: { map: 'ferry_3', x: 20, y: 5 },
    npcs: [npc(4, 2, 'clerk', ['La cocina del barco: chivitos, milanesas y mucho mate.', 'El capitán anda mareado; hace días que no prueba bocado.', 'Si buscás algo perdido, mirá en las mesadas: siempre se queda algo.'], { dir: 'down', name: 'Cocinero' }), npc(8, 5, 'girl', ['Si pelás papas para tres días, aprendés a pelear con cuchillo y todo.'], { dir: 'left' })],
    items: [{ x: 1, y: 5, item: 'torta_frita', id: 'fe_it_coc' }, { x: 8, y: 3, item: 'llave_c2', id: 'fe_key_c2' }],
  }),
  // the hold: sailors and fishermen among the cargo
  ferry_bodega: room(shipRows(22, 10, [[10, 0, 'x'], ...[3, 7, 13, 17].flatMap((x) => [[x, 2, 'B'], [x + 1, 2, 'B'], [x, 6, 'B'], [x + 1, 6, 'B']] as [number, number, string][]), [1, 1, 'N'], [20, 1, 'N']]), {
    name: 'Buquebus China Zorrilla: bodega', music: 'cave', exitTo: { map: 'ferry_2', x: 1, y: 3 },
    npcs: [
      tr({ x: 5, y: 4 }, 'sailor', 'fe_n', 'Marinero Dato', 'Marinero', ['agua'], [17, 18], ['En la bodega se acomoda la carga para cruzar a Buenos Aires. ¡Nadie pasa sin medirse!', 'Buen golpe.', 'En el muelle de Paysandú hay pescadores que conocen cada remanso del río.'], { dir: 'right', sight: 4 }),
      tr({ x: 9, y: 3 }, 'sailor', 'fe_o', 'Marinero Leonardo', 'Marinero', ['agua', 'veneno'], [18, 19], ['Llevo veinte años navegando el río Uruguay y nunca vi tanta niebla fuera de estación.', 'Peleaste firme.', 'Cuando sopla el pampero de verdad, ni la neblina más espesa aguanta.'], { dir: 'down', sight: 3 }),
      tr({ x: 12, y: 8 }, 'sailor', 'fe_p', 'Marinero Dan', 'Marinero', ['agua'], [17, 18], ['A ver si aguantás el ritmo de la cubierta baja.', 'Me superaste.', 'En lo hondo del río se mueven dorados y anguilas que no salen sin buena caña.'], { dir: 'up', sight: 3 }),
      tr({ x: 16, y: 4 }, 'sailor', 'fe_q', 'Pescador Gonzalo', 'Pescador', ['agua', 'veneno'], [18, 19], ['Frená un segundo. ¿Sos pasajero o venís por las llaves de la cubierta?', 'Tenés buen equipo.', 'El contramaestre dejó la llave de cubierta al fondo, entre las cajas.'], { dir: 'left', sight: 4 }),
      tr({ x: 19, y: 8 }, 'sailor', 'fe_r', 'Marinero Felipe', 'Marinero', ['lucha'], [19, 20], ['La carga no se toca mientras yo esté de guardia.', 'Me bajaste los humos.', 'Los de gris estuvieron rondando el muelle de Fray Bentos toda la semana.'], { dir: 'up', sight: 4 }),
    ],
    items: [{ x: 1, y: 7, item: 'ultraesfera', id: 'fe_it_b1' }, { x: 20, y: 4, item: 'dulce_de_leche', id: 'fe_it_b2' }, { x: 8, y: 8, item: 'repelente', id: 'fe_it_b3' }, { x: 20, y: 7, item: 'llave_cubierta', id: 'fe_key_deck' }],
  }),
  // upper deck: two sailors and, in front of the captain's door, the rival
  ferry_deck: room(shipRows(20, 9, [[9, 0, D], [1, 1, 'N'], [18, 1, 'N'], [3, 3, 'T'], [4, 3, 'T'], [15, 6, 'T'], [16, 6, 'T']]), {
    name: 'Buquebus China Zorrilla: cubierta', music: 'town', exitTo: { map: 'ferry_3', x: 10, y: 1 },
    warps: [{ x: 9, y: 0, to: 'ferry_cap', tx: 4, ty: 6 }],
    npcs: [
      tr({ x: 4, y: 5 }, 'sailor', 'fe_s', 'Marinero Toribio', 'Marinero', ['lucha', 'agua'], [17, 18], ['¡Eh, hola! ¿Tenés mareo?', '¡No estaba atento!', 'Mi padre decía que había cien tipos de criaturas. Yo creo que hay más.'], { dir: 'right', sight: 4 }),
      tr({ x: 15, y: 4 }, 'sailor', 'fe_t', 'Marinero Edmundo', 'Marinero', ['lucha', 'agua'], [18, 19], ['¡Eh, compañero! ¡Bailemos una jota!', '¡Sos impresionante!', '¿Cuántos tipos de criaturas creés que hay?'], { dir: 'left', sight: 4 }),
      { x: 9, y: 1, look: 'rival', dir: 'down', id: 'rival_ferry', cond: (f) => !f.rival3, script: 'rival_ferry' },
    ],
    items: [{ x: 1, y: 6, item: 'alfajor_triple', id: 'fe_it_deck' }],
  }),
  ferry_cap: room(shipRows(10, 8, [[4, 1, 'E'], [5, 1, 'E'], [8, 1, 'B'], [1, 1, 'B'], [1, 5, 'N'], [8, 5, 'N']]), {
    name: 'Buquebus China Zorrilla: camarote del capitán', music: 'town', exitTo: { map: 'ferry_deck', x: 9, y: 1 },
    npcs: [{ x: 4, y: 3, look: 'ferry_captain', dir: 'down', script: 'ferry_captain' }],
  }),
};
for (const m of Object.values(FERRY)) m.theme = 'barco';

// Frigorífico Anglo, planos de los pisos. Y piso, x muro, N estante, ӹ escritorio, Ӹ máquina de niebla, A alfombra, Ӻ escalera, ӻ puerta de la cámara.
const grid = (w: number, h: number, c = 'x') => Array.from({ length: h }, () => Array(w).fill(c));
const fill = (g: string[][], x1: number, y1: number, x2: number, y2: number, c: string) => { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) g[y][x] = c; };
/** Planta baja: un depósito en serpentina de estantes. La puerta de la cámara de frío está arriba. */
function depositoTiles() {
  const g = grid(24, 16);
  fill(g, 1, 1, 22, 14, 'Y');
  fill(g, 3, 12, 22, 12, 'N');  // estantes: se pasa por la izquierda (el pasillo de abajo tiene dos baldosas: el recluta no lo tapa)
  fill(g, 1, 8, 20, 9, 'N');    // se pasa por la derecha
  fill(g, 3, 4, 22, 5, 'N');    // se pasa por la izquierda
  for (const [x, y] of [[8, 12], [14, 8], [10, 4], [18, 12]]) g[y][x] = 'ϻ';
  g[0][11] = 'ӻ'; g[15][11] = 'm'; g[15][12] = 'm';
  return g.map((r) => r.join(''));
}
/** Primer piso: pasillo central con despachos arriba y abajo; escalera a la cámara (felpudo, abajo a la izquierda) y a la oficina de la jefa (arriba a la derecha). */
const OFICINAS = (() => {
  const g = grid(24, 12);
  for (const [x1, x2] of [[1, 5], [7, 11], [13, 17], [19, 22]]) fill(g, x1, 1, x2, 3, 'Y');
  fill(g, 1, 5, 22, 6, 'Y');
  for (const [x1, x2] of [[1, 4], [6, 11], [13, 18], [20, 22]]) fill(g, x1, 8, x2, 10, 'Y');
  for (const x of [3, 9, 15, 20]) g[4][x] = 'Y';
  for (const x of [2, 8, 15, 21]) g[7][x] = 'Y';
  for (const [x, y] of [[1, 1], [1, 2], [7, 1], [11, 1], [13, 1], [17, 1], [19, 1], [22, 1], [6, 8], [11, 9], [13, 8], [18, 8], [20, 8]]) g[y][x] = 'N';
  for (const [x, y] of [[2, 1], [3, 1], [8, 1], [9, 1], [14, 1], [4, 9], [8, 9], [16, 8], [21, 10]]) g[y][x] = 'ӹ';
  fill(g, 2, 9, 3, 10, 'Y');
  g[11][2] = 'm'; g[11][3] = 'm'; g[0][21] = 'Ӻ';
  return g.map((r) => r.join(''));
})();
/** Último piso: la sala de máquinas (derecha, donde se llega) y, pasando la puerta, la oficina de la jefa (izquierda). */
const JEFE = (() => {
  const g = grid(24, 12);
  fill(g, 12, 1, 22, 10, 'Y');
  fill(g, 1, 1, 10, 10, 'A');
  for (const y of [5, 6]) g[y][11] = 'Y';
  for (let x = 12; x <= 22; x++) g[1][x] = 'Ӹ';
  for (const [x, y] of [[13, 3], [15, 3], [19, 3], [21, 3], [13, 8], [14, 8], [21, 8], [22, 8], [16, 7], [18, 6]]) g[y][x] = 'Ӹ';
  for (let x = 3; x <= 7; x++) g[1][x] = 'ӹ';
  for (const [x, y] of [[1, 1], [10, 1], [1, 10], [10, 10]]) g[y][x] = 'N';
  g[11][20] = 'm'; g[11][21] = 'm';
  return g.map((r) => r.join(''));
})();


// dungeon floors (shared 12-wide plans)
const FLOOR_UP = [
  'xxxxXxxxxXxx',
  'iiiiiiiiiPAA',
  'iNiiiiiiiiAi',
  'iiiTTiiPiiii',
  'iiiiiiiiiiii',
  'iPiiiiiiiiNi',
  'iiiTTiiiiiii',
  'iiiiiiiiiiii',
  'iiiiimmiiiii',
];
const FLOOR_MID = [
  'xxxxXxxxxXxx',
  'AAiiiiiiiiAA',
  'AiiNiiiiPiiA',
  'iiiiTTiiiiii',
  'iPiiiiiiiiPi',
  'iiiiiTTiiiii',
  'iNiiiiiiiiNi',
  'iiiiiiiiiiii',
  'iiiiimmiiiii',
];
const FLOOR_TOP = [
  'xxxxXxxxxXxx',
  'iiiiiiiiiiii',
  'iPPiiiiiiPPi',
  'iiiiiiiiiiii',
  'iiiiAAAAiiii',
  'iiiiAAAAiiii',
  'iiiiiiiiiiii',
  'iiiiimmiiiii',
];

/**
 * A building taken over by the Equipo PP (see EVENTS in story.js): the recruits (gate trainers) vanish when
 * beaten, then the boss appears; afterwards the owner is back. Freeing it gives a TM.
 */
const eventRoom = (ev, name, prefix, levels, ownerLook) => {
  const ids = [`${prefix}_g1`, `${prefix}_g2`, `${prefix}_g3`];
  const done = (f) => ids.every((id) => f[`tr_${id}`]);
  const talk = [['No se puede pasar.', 'Qué mala suerte.', 'Hay más adentro.'], ['Este lugar es nuestro.', 'Perdí.', 'El capataz está al fondo.'], ['Dejá de meterte.', 'No lo esperaba.', 'Seguí, que el capataz te espera.']];
  const spots = [{ x: 2, y: 4, dir: 'right' }, { x: 8, y: 6, dir: 'left' }, { x: 9, y: 3, dir: 'down' }];
  return room(FLOOR_UP, {
    name, music: 'cave',
    npcs: [
      ...ids.map((id, i) => grunt(spots[i], id, levels[i], ...(talk[i] as [any, any, any]), { dir: spots[i].dir, sight: 4, gate: true })),
      { x: 5, y: 2, look: 'pp_capataz', dir: 'down', id: `boss_${ev}`, cond: (f) => done(f) && !f[`${ev}_clear`], script: 'event_boss', event: ev },
      { x: 5, y: 3, look: ownerLook, dir: 'down', cond: (f) => f[`${ev}_clear`], script: 'event_owner', event: ev },
    ],
  });
};

export const ACT2_INTERIOR: Record<string, MapDef> = {
  // --- Side missions: buildings taken over by the Equipo PP
  parrilla_tac: eventRoom('parrilla', 'Parrilla de la Patria Gaucha', 'pa', [[38, 39], [39, 40], [39, 40]], 'gaucho'),
  aduana_riv: eventRoom('aduana', 'Aduana de Rivera', 'ad', [[43, 44], [43, 44], [44, 45]], 'cop'),
  // (la Radio de Salto tiene plantas propias: radio.ts)
  refineria_dur: eventRoom('refineria', 'Depósito de la refinería', 're', [[47, 48], [48, 49], [48, 49]], 'clerk'),

  // --- gyms
  gym_dur: gym('Refinería de ANCAP (Durazno)', 'gym_fuego', 'leader_ancap', 'ancap', [
    tr({ x: 8, y: 6 }, 'gaucho', 'g4_a', 'Hernán', 'Herrero', ['fuego'], [32, 33], ['La fragua nunca se apaga.', 'Me quemé.', 'Candelaria es más dura que el hierro.'], { dir: 'left' }),
    tr({ x: 3, y: 9 }, 'girl', 'g4_b', 'Vero', 'Alfarera', ['fuego'], [33, 34], ['Mis piezas salen del horno hoy.', 'Se enfrió.', 'Candelaria usa tipo Fuego.'], { dir: 'right' }),
    npc(12, 17, 'oldman', ['Gimnasio de Durazno. La líder usa criaturas de tipo Fuego.', 'Las de Agua, Tierra y Roca le hacen frente.'], { dir: 'down' }),
  ]),
  gym_tac: gym('Ministerio de Ganadería (Tacuarembó)', 'gym_planta', 'leader_mgap', 'mgap', [
    tr({ x: 8, y: 6 }, 'boy', 'g5_a', 'Mateo', 'Guardabosque', ['planta', 'bicho'], [37, 38], ['El monte me enseñó a combatir.', 'Perdí en mi bosque.', 'El ministro conoce cada árbol.'], { dir: 'left' }),
    tr({ x: 3, y: 9 }, 'girl', 'g5_b', 'Inés', 'Botánica', ['planta', 'veneno'], [38, 39], ['Estudio las plantas, y también sus defensas.', 'Interesante.', 'Cuidado con el veneno de Ramón.'], { dir: 'right' }),
    npc(6, 10, 'oldman', ['Gimnasio de Tacuarembó. El líder usa criaturas de tipo Planta.', 'Fuego, Volador y Bicho tienen ventaja.'], { dir: 'down' }),
  ]),
  gym_riv: gym('Cuartel de la frontera (Rivera)', 'gym_lucha', 'leader_defensa', 'defensa', [
    tr({ x: 8, y: 6 }, 'boy', 'g6_a', 'Thiago', 'Capoeirista', ['lucha'], [40, 41], ['Ginga y golpe, esa es la clave en el ala oeste.', 'Caí.', 'La consola de acá abre la garita del norte y el paso al ala este. Conviene revisar la garita antes de cruzar.'], { dir: 'left', sight: 4 }),
    tr({ x: 3, y: 9 }, 'girl', 'g6_b', 'Paula', 'Karateka', ['lucha', 'normal'], [41, 42], ['Un cinturón negro no se regala. ¡Probá la guardia del ala este!', 'Respeto.', 'El puesto de este lado levanta la barrera central, pero vuelve a cerrar la garita oeste.'], { dir: 'right', sight: 4 }),
    tr({ x: 5, y: 5 }, 'cop', 'g6_c', 'Sargento Bruno', 'Instructor', ['lucha', 'acero'], [41, 42], ['Llegaste hasta la línea de formación. Nadie entra al despacho de la ministra sin medirse primero.', 'Firme y parejo.', 'Si las dos balizas están prendidas, la barrera de Mariela ya quedó arriba.'], { dir: 'right', sight: 4 }),
    npc(6, 10, 'oldman', ['Gimnasio de Rivera. La líder usa criaturas de tipo Lucha.', 'Las de tipo Psíquico y Volador la complican.'], { dir: 'down' }),
  ]),
  gym_sal: gym('Casa de Quiroga (Salto)', 'gym_psiquico', 'leader_quiroga', 'quiroga', [
    tr({ x: 8, y: 6 }, 'oldman', 'g7_a', 'Gabriel', 'Astrólogo', ['psiquico'], [43, 44], ['Las estrellas dicen que vas a perder.', 'No lo vi venir.', 'Quiroga ve el futuro.'], { dir: 'left' }),
    tr({ x: 3, y: 9 }, 'girl', 'g7_b', 'Noelia', 'Vidente', ['psiquico', 'volador'], [44, 44], ['Sé qué vas a elegir antes que vos.', 'Me equivoqué.', 'Quiroga usa tipo Psíquico.'], { dir: 'right' }),
    npc(6, 10, 'oldman', ['Gimnasio de Salto. El líder usa criaturas de tipo Psíquico.', 'Las de tipo Siniestro y Bicho tienen ventaja.'], { dir: 'down' }),
  ]),
  gym_frb: gym('Centro Toxicológico (Fray Bentos)', 'gym_siniestro', 'leader_dark', 'anglo', [
    tr({ x: 8, y: 6 }, 'boy', 'g8_a', 'Dante', 'Laboratorista', ['veneno'], [46, 46], ['Acá se estudia lo que envenena y lo que cura. Para pasar de sala, siempre la amarilla; después, la roja.', 'Me contaminaste el turno.', 'Zoraida cierra el camino a la Liga.'], { dir: 'left', team: [['yararita', 46], ['sapo', 46]] }),
    tr({ x: 3, y: 9 }, 'girl', 'g8_b', 'Alma', 'Toxicóloga', ['veneno'], [46, 47], ['Un descuido y el efecto no se frena. Dos azules seguidas y te perdés en las salas.', 'Mi antídoto no alcanzó.', 'La Liga está en Montevideo, en el Centenario.'], { dir: 'right', team: [['viuda', 46], ['ciempies', 47]] }),
    npc(6, 10, 'oldman', ['Gimnasio de Fray Bentos. La líder usa criaturas de tipo Veneno.', 'Las de tipo Psíquico y Tierra tienen ventaja.', 'Acá no hay puertas hacia la oficina: las cajas te llevan, o te devuelven al principio.', 'Dicen que el recorrido termina con amarilla y roja. Ojo con los guardias.'], { dir: 'down' }),
  ]),

  // --- Policlínicas, almacenes y casas
  poli_dur: poli('Policlínica de Durazno'),
  poli_tac: poli('Policlínica de Tacuarembó'),
  poli_riv: poli('Policlínica de Rivera'),
  poli_sal: poli('Policlínica de Salto'),
  poli_pay: poli('Policlínica de Paysandú'),
  poli_frb: poli('Policlínica de Fray Bentos'),
  shop_tac: shop('Almacén de Tacuarembó', shopStock(['mate', 'pan_casero', 'alfajor_triple', 'refuerzo_ataque', 'refuerzo_defensa', 'piedra_basalto'])),
  shop_riv: shop('Almacén de Rivera', shopStock(['pan_casero', 'alfajor_triple', 'refuerzo_especial', 'refuerzo_velocidad', 'piedra_amatista'])),
  shop_sal: shop('Almacén de Salto', shopStock(['pan_casero', 'alfajor_triple', 'refuerzo_especial', 'refuerzo_velocidad', 'torta_frita'])),
  shop_pay: shop('Almacén de Paysandú', shopStock(['pan_casero', 'alfajor_triple', 'torta_frita'])),
  shop_frb: shop('Almacén de Fray Bentos', shopStock(['pan_casero', 'alfajor_triple', 'refuerzo_ataque', 'refuerzo_defensa', 'refuerzo_especial', 'refuerzo_velocidad', 'torta_frita'])),
  casa_tac: house('Casa en Tacuarembó', casaNpc('gaucho', ['Acá se asa de todo. Menos prisa.', 'Dicen que la Patria Gaucha reúne a más de cien mil personas.'])),
  casa_riv: house('Casa en Rivera', casaNpc('boy', ['Mi tía vive del otro lado de la plaza. Ella es de Brasil, yo de Uruguay.', 'Para nosotros no hay frontera.'])),
  casa_riv2: house('Casa en Rivera', { x: 6, y: 3, look: 'oldman', dir: 'left', script: 'gift_riv' }),
  casa_sal: house('Casa en Salto', casaNpc('girl', ['Las naranjas de Salto son las mejores. Probá un gajo.', 'Los termas relajan hasta al más nervioso.'])),
  casa_sal2: house('Casa en Salto', { x: 6, y: 3, look: 'cop', dir: 'left', script: 'gift_sal' }),
  casa_pay: house('Casa en Paysandú', casaNpc('oldman', ['Paysandú resistió un sitio de varios meses.', 'Por eso le dicen la Heroica.'])),
  casa_pay2: house('Casa en Paysandú', { x: 6, y: 3, look: 'sailor', dir: 'left', script: 'gift_pay' }, { x: 3, y: 5, look: 'oldman', dir: 'right', script: 'gift_cana3' }),
  casa_frb: house('Casa en Fray Bentos', { x: 6, y: 3, look: 'gaucho', dir: 'left', script: 'gift_soga', name: 'Escalador' }, casaNpc('clerk', ['Mi abuelo trabajó en el Anglo. Decía que el olor del frigorífico se sentía a kilómetros.'], { x: 6, y: 3 })),
  casa_frb_faro: house('Casa del farero', { x: 6, y: 3, look: 'keeper', dir: 'left', script: 'keeper_colonia' }),
  casa_frb2: house('Casa en Fray Bentos', { x: 6, y: 3, look: 'girl', dir: 'left', script: 'gift_frb' }),

  terminal_frb: house('Terminal del Buquebus', { x: 6, y: 3, look: 'clerk', dir: 'left', name: 'Boletería', text: ['Boletería del Buquebus "China Zorrilla".', 'El empleado que despacha los pasajes no vino hoy. Dicen que quedó trabajando en el frigorífico, y no lo dejan salir.'] }, npc(3, 5, 'oldman', ['El barco está amarrado al final del muelle. Con la gente de la empresa nunca se sabe.'], { dir: 'right' })),

  // --- Buquebus "China Zorrilla" (Fray Bentos): a big ship, several views like a real ferry. Main hall, a corridor of
  // cabins, dining room + kitchen, the hold, the upper deck (where the rival waits) and the captain's cabin.
  ...FERRY,

  safari_gate: house('Mi Zoo: boletería', { x: 6, y: 3, look: 'clerk', dir: 'left', script: 'safari_clerk' }, npc(3, 2, 'cop', ['El parque tiene seguridad propia. Quien se pasa del tiempo contratado es acompañado a la salida.'], { dir: 'down' })),

  // --- Observatorio del Cerro (Piriápolis): old Proyecto Pampero lab, three floors; Almada guards the logbook
  obs_1: room(FLOOR_UP, {
    name: 'Observatorio del Cerro: planta baja', music: 'cave',
    warps: [{ x: 11, y: 1, to: 'obs_2', tx: 5, ty: 7 }],
    npcs: [
      tr({ x: 2, y: 4 }, 'grunt', 'ob_a', 'Recluta Neblina', 'Equipo PP', ['siniestro', 'veneno'], [33, 34], ['Este lugar lleva años cerrado. Nadie debería estar acá.', 'No se vio nada.', 'Los pasillos se vuelven fríos más arriba.'], { dir: 'right', sight: 4 }),
      tr({ x: 8, y: 6 }, 'oldman', 'ob_b', 'Sereno Facundo', 'Sereno', ['psiquico', 'siniestro'], [34, 35], ['Dicen que las luces del cerro se prenden solas de noche.', 'No me asusta perder, me asustan las luces.', 'Arriba están los instrumentos viejos.'], { dir: 'left', sight: 4 }),
      npc(6, 2, 'girl', ['Escuché pasos en el piso de arriba, pero hace años que el edificio está vacío.', 'Será el viento… o será otra cosa.'], { dir: 'down' }),
    ],
    items: [{ x: 1, y: 7, item: 'mate_dulce', id: 'ob_item1' }],
  }),
  obs_2: room(FLOOR_MID, {
    name: 'Observatorio del Cerro: sala de instrumentos', music: 'cave',
    exitTo: { map: 'obs_1', x: 11, y: 2 },
    warps: [{ x: 0, y: 1, to: 'obs_3', tx: 5, ty: 6 }, { x: 11, y: 1, to: 'obs_3', tx: 5, ty: 6 }],
    npcs: [
      tr({ x: 3, y: 5 }, 'clerk', 'ob_c', 'Técnica Moreira', 'Técnica PP', ['psiquico', 'veneno'], [35, 36], ['Estos instrumentos midieron el viento del Río de la Plata durante décadas.', 'Se desajustó todo.', 'Los registros originales están arriba.'], { dir: 'right', sight: 4 }),
      tr({ x: 8, y: 3 }, 'grunt', 'ob_d', 'Recluta Bruma Baja', 'Equipo PP', ['siniestro', 'psiquico'], [35, 36], ['Esto fue un laboratorio serio, antes de que lo usáramos nosotros.', 'Ahora sí me asusté.', 'El que manda acá arriba es Almada.'], { dir: 'down', sight: 3 }),
      npc(9, 5, 'biologo', ['Una placa dice: "Proyecto Pampero, estudio del clima rioplatense. Dir. Tabárez y Dr. Díaz".', 'Había dos nombres. Alguien raspó uno de los dos.'], { dir: 'left' }),
    ],
  }),
  obs_3: room(FLOOR_TOP, {
    name: 'Observatorio del Cerro: cúpula', music: 'cave',
    exitTo: { map: 'obs_2', x: 11, y: 2 },
    npcs: [
      { x: 5, y: 2, look: 'biologo', dir: 'down', id: 'almada', cond: (f) => !f.obs_clear, script: 'almada' },
      { x: 6, y: 2, look: 'calima', dir: 'down', id: 'calima_obs', cond: (f) => !f.obs_clear, script: 'almada' },
    ],
  }),

  // --- Torre de las Ánimas (Melo): the old watchtower of the Cabildo, three floors of Siniestro trainers; the Ánima of the Sereno rests at the top
  anima_1: room(FLOOR_UP, {
    name: 'Torre de las Ánimas: planta baja', music: 'cave',
    warps: [{ x: 11, y: 1, to: 'anima_2', tx: 5, ty: 7 }],
    npcs: [
      tr({ x: 2, y: 4 }, 'oldman', 'an_a', 'Sereno Ramiro', 'Sereno', ['siniestro'], [26, 27], ['Hace cuarenta años que cuido esta torre de noche.', 'Hasta el cuidador pierde alguna vez.', 'Arriba las luces se mueven solas.'], { dir: 'right', sight: 4 }),
      tr({ x: 8, y: 6 }, 'girl', 'an_b', 'Lorena', 'Curiosa', ['siniestro', 'veneno'], [26, 27], ['Subí a ver las luces y me quedé.', 'Qué susto.', 'El piso de arriba es más frío.'], { dir: 'left', sight: 4 }),
      npc(6, 2, 'boy', ['La torre era el vigía del Cabildo. De noche se ven luces en las ventanas.', 'Dicen que son las ánimas del pueblo: las Luces Malas de Cerro Largo.'], { dir: 'down' }),
    ],
    items: [{ x: 1, y: 7, item: 'mate_dulce', id: 'an_item1' }],
  }),
  anima_2: room(FLOOR_MID, {
    name: 'Torre de las Ánimas: sala del vigía', music: 'cave',
    exitTo: { map: 'anima_1', x: 11, y: 2 },
    warps: [{ x: 0, y: 1, to: 'anima_3', tx: 5, ty: 6 }, { x: 11, y: 1, to: 'anima_3', tx: 5, ty: 6 }],
    npcs: [
      tr({ x: 3, y: 5 }, 'clerk', 'an_c', 'Escribano Olivera', 'Archivista', ['siniestro', 'psiquico'], [27, 28], ['Acá guardaban las actas del Cabildo.', 'Se borró la tinta.', 'Más arriba hay algo que no es del pueblo.'], { dir: 'right', sight: 4 }),
      grunt({ x: 8, y: 3 }, 'an_g1', [27, 28], 'Esta torre nos sirve para esconder una pieza de la máquina de niebla.', 'Nadie me avisó que subía alguien.', 'El Ánima no nos deja subir. Pero vos vas a intentar, ¿no?', { dir: 'down', sight: 3 }),
      npc(9, 5, 'oldman', ['Cuando era chico, mi abuelo subía a prender el farol del vigía.', 'Una noche el farol no se prendió. Desde entonces las luces andan por su cuenta.'], { dir: 'left' }),
    ],
  }),
  anima_3: room(FLOOR_TOP, {
    name: 'Torre de las Ánimas: cúpula', music: 'cave',
    exitTo: { map: 'anima_2', x: 11, y: 2 },
    npcs: [{ x: 5, y: 2, look: 'anima', dir: 'down', id: 'anima', cond: (f) => !f.anima_clear, script: 'anima' }],
  }),

  // --- Torre de Niebla (Rivera): three floors, Bruma at the top
  torre_1: room(FLOOR_UP, {
    name: 'Torre de Niebla: planta baja', music: 'cave',
    warps: [{ x: 11, y: 1, to: 'torre_2', tx: 5, ty: 7 }],
    npcs: [
      grunt({ x: 2, y: 4 }, 'tw_g1', [40, 41], 'Esta torre es del Equipo PP.', 'Qué mala suerte.', 'Subí, pero cuidado con arriba.', { dir: 'right', sight: 4 }),
      grunt({ x: 8, y: 6 }, 'tw_g2', [41, 42], 'No podés subir.', 'Estoy acabado.', 'La niebla se genera arriba.', { dir: 'left', sight: 4 }),
      grunt({ x: 6, y: 2 }, 'tw_g3', [41, 42], 'Alto.', 'Pasá, pasá.', 'Bruma te espera.', { dir: 'down', sight: 3 }),
    ],
    items: [{ x: 1, y: 7, item: 'mate_dulce', id: 'tw_item1' }],
  }),
  torre_2: room(FLOOR_MID, {
    name: 'Torre de Niebla: transmisor', music: 'cave',
    exitTo: { map: 'torre_1', x: 11, y: 2 },
    warps: [{ x: 0, y: 1, to: 'torre_3', tx: 5, ty: 6 }, { x: 11, y: 1, to: 'torre_3', tx: 5, ty: 6 }],
    npcs: [
      grunt({ x: 3, y: 5 }, 'tw_g4', [42, 42], 'El transmisor no se toca.', 'No era tan difícil.', 'Es el corazón de la torre.', { dir: 'right', sight: 4 }),
      grunt({ x: 8, y: 3 }, 'tw_g5', [42, 42], 'Un metro más y te hago volar.', 'Me ganaste.', 'Seguí hasta Bruma.', { dir: 'down', sight: 3 }),
      tr({ x: 9, y: 5, dir: 'left' }, 'clerk', 'tw_t1', 'Dr. Salazar', 'Técnico PP', ['electrico', 'veneno'], [42, 43], ['Yo diseñé la red de niebla.', 'Mis cálculos fallaron.', 'Dr. Díaz nos dio los planos.'], { sight: 4 }),
    ],
    items: [{ x: 9, y: 6, item: 'alfajor_triple', id: 'tw_item2' }],
  }),
  torre_3: room(FLOOR_TOP, {
    name: 'Torre de Niebla: cima', music: 'cave',
    exitTo: { map: 'torre_2', x: 11, y: 2 },
    npcs: [{ x: 5, y: 2, look: 'bruma', dir: 'down', id: 'bruma2', cond: (f) => !f.torre_clear, script: 'bruma2' }],
  }),

  // --- Torre del puerto (Montevideo): sede final del Equipo PP, diseñada a medida (16x10 y cúpula de la Máquina Pampero).
  sede_1: room([
    'xxxxXxxxxxxXxxxx',
    'iPiiiiiiiiiPPPAA',
    'iNiiTTTTiiiiiiAi',
    'iiiiiiiiiiiiiiii',
    'iiPPiiAAAAiiPPii',
    'iiiiiiAAAAiiiiii',
    'iNiiiiAAAAiiiiNi',
    'iiTTiiAAAAiiTTii',
    'iiiiiiAAAAiiiiii',
    'xxxxxxxmmxxxxxxx',
  ], {
    name: 'Torre del puerto: planta baja', music: 'cave',
    warps: [{ x: 15, y: 1, to: 'sede_2', tx: 7, ty: 8 }],
    triggers: [{ x: 0, y: 1, w: 16, h: 1, script: 'sede_f1', cond: (f) => !f.ev_sede_1 }],
    npcs: [
      grunt({ x: 3, y: 5 }, 'sd_g1', [SEDE_LV - 4, SEDE_LV - 3], 'La torre es nuestra. Sofía nos cortó la red de UTE, pero los generadores aguantan.', 'Qué mala suerte.', 'Arriba trabajan con la última carga de combustible.', { dir: 'right', sight: 4 }),
      grunt({ x: 12, y: 5 }, 'sd_g2', [SEDE_LV - 4, SEDE_LV - 2], 'Mariela trabó los camiones en Rivera y Candelaria nos cerró la refinería. Igual no nos frenan.', 'Estoy acabado.', 'Bruma te espera en la escalera.', { dir: 'left', sight: 4 }),
      grunt({ x: 7, y: 3 }, 'sd_g3', [SEDE_LV - 3, SEDE_LV - 2], 'Esta es la última planta baja que vas a pisar.', 'Pasá, pasá.', 'Cada piso tiene a uno de los jefes.', { dir: 'down', sight: 3 }),
      { x: 13, y: 2, look: 'bruma', dir: 'down', id: 'sede_bruma', cond: (f) => !f.ev_sede_1, script: 'sede_f1' },
      npc(2, 8, 'biologo', ['La torre del puerto era un faro del siglo pasado.', 'Los de gris la tomaron hace meses y subieron la Máquina Pampero a la cúpula.'], { dir: 'right' }),
    ],
    items: [{ x: 1, y: 8, item: 'ultraesfera', id: 'sd_item1' }],
  }),
  sede_2: room([
    'xxxxXxxxxxxXxxxx',
    'AAiPPPiiiiPPPiAA',
    'iAiiiiiiiiiiiiAi',
    'iiiPPiAAAAiPPiii',
    'iiiiiiAAAAiiiiii',
    'iPiiTTAAAAiiTTPi',
    'iiiiiiAAAAiiiiii',
    'iNiiiiAAAAiiiiNi',
    'iiiiiiAAAAiiiiii',
    'xxxxxxxmmxxxxxxx',
  ], {
    name: 'Torre del puerto: sala de máquinas', music: 'cave',
    exitTo: { map: 'sede_1', x: 14, y: 2 },
    warps: [{ x: 0, y: 1, to: 'sede_3', tx: 7, ty: 8 }, { x: 15, y: 1, to: 'sede_3', tx: 7, ty: 8 }],
    triggers: [{ x: 0, y: 1, w: 16, h: 1, script: 'sede_f2', cond: (f) => !f.ev_sede_2 }],
    npcs: [
      grunt({ x: 3, y: 6 }, 'sd_g4', [SEDE_LV - 3, SEDE_LV - 2], 'Las máquinas de niebla se prenden desde acá, con lo que quedó de combustible de Durazno.', 'No era tan difícil.', 'Brumario y Garúa guardan la escalera.', { dir: 'right', sight: 4 }),
      tr({ x: 12, y: 6, dir: 'left' }, 'clerk', 'sd_t1', 'Dra. Rivas', 'Técnica PP', ['electrico', 'psiquico'], [SEDE_LV - 3, SEDE_LV - 2], ['Yo calibré la Máquina Pampero.', 'Mis cálculos fallaron.', 'Sin la red de UTE solo alcanza para una descarga. Dr. Díaz se juega todo arriba.'], { sight: 4 }),
      { x: 5, y: 3, look: 'brumario', dir: 'right', id: 'sede_brumario', cond: (f) => !f.ev_sede_2a, script: 'sede_f2' },
      { x: 10, y: 3, look: 'garua', dir: 'left', id: 'sede_garua', cond: (f) => !f.ev_sede_2, script: 'sede_f2b' },
      { x: 7, y: 7, look: 'rival', dir: 'up', id: 'rival_sede2', arrive: true },
    ],
    items: [{ x: 13, y: 8, item: 'alfajor_triple', id: 'sd_item2' }],
  }),
  sede_3: room([
    'xxxxXxxxxxxXxxxx',
    'iPPiiPAAAAAPiPPi',
    'iNiiiiAAAAiiiiNi',
    'iiPiiiAAAAiiiPii',
    'iiiiiiAAAAiiiiii',
    'iNiiiiAAAAiiiiNi',
    'iiTTiiAAAAiiTTii',
    'iiiiiiAAAAiiiiii',
    'iiiiiiAAAAiiiiii',
    'xxxxxxxmmxxxxxxx',
  ], {
    name: 'Torre del puerto: cúpula', music: 'cave',
    exitTo: { map: 'sede_2', x: 14, y: 2 },
    triggers: [{ x: 0, y: 4, w: 16, h: 1, script: 'calima', cond: (f) => !f.anglo_clear }],
    npcs: [
      { x: 7, y: 2, look: 'calima', dir: 'down', id: 'calima', cond: (f) => !f.anglo_clear, script: 'calima' },
      { x: 6, y: 8, look: 'rival', dir: 'up', id: 'rival_sede', arrive: true },
      { x: 9, y: 8, look: 'prof', dir: 'up', id: 'tabarez_sede', arrive: true },
      { x: 11, y: 4, look: 'animal:pamperon', dir: 'down', id: 'cardenal_sede', arrive: true },
    ],
  }),

  // --- Represa de Salto Grande: ver represa.ts (exterior, sala de turbinas y sala de control)

  // --- Frigorífico Anglo (Fray Bentos), cuatro pisos: depósito, cámara de frío (hielo que desliza), oficinas y, arriba,
  // la oficina de Bruma junto a la sala de máquinas de niebla. Bruma espera al final.
  anglo_1: room(depositoTiles(), {
    name: 'Frigorífico Anglo: depósito', music: 'cave', theme: 'frigorifico',
    warps: [{ x: 11, y: 0, to: 'anglo_2', tx: ICE_START.x, ty: ICE_START.y }],
    npcs: [
      grunt({ x: 5, y: 14 }, 'an_g1', [48, 48], 'Este frigorífico es del Equipo PP.', 'No pasa nada.', 'La cámara de frío está al fondo del depósito, arriba.', { dir: 'right', sight: 4 }),
      grunt({ x: 12, y: 10 }, 'an_g2', [48, 49], 'No pasás.', 'Qué mala suerte.', 'Subí por el pasillo de la izquierda.', { dir: 'left', sight: 4 }),
      grunt({ x: 9, y: 6 }, 'an_g3', [48, 49], 'Alto. Esto es mercadería del jefe.', 'Pasá.', 'En la cámara el piso es puro hielo. Una vez que arrancás, no frenás.', { dir: 'right', sight: 4 }),
      grunt({ x: 14, y: 1 }, 'an_g4', [49, 50], 'La cámara de frío es privada.', 'Me ganaste.', 'Empujá la puerta aislada y fijate dónde apoyás los pies.', { dir: 'left', sight: 3 }),
    ],
    items: [{ x: 22, y: 10, item: 'pan_casero', id: 'an_item1' }, { x: 22, y: 2, item: 'alfajor_triple', id: 'an_item2' }],
  }),
  anglo_2: (() => {
    const ic = iceRoom();
    return room(ic.tiles, {
      name: 'Frigorífico Anglo: cámara de frío', music: 'cave', theme: 'frigorifico',
      exitTo: { map: 'anglo_1', x: 11, y: 1 },
      warps: [{ x: ICE_STAIRS.x, y: ICE_STAIRS.y, to: 'anglo_3', tx: 2, ty: 9 }],
      npcs: [
        grunt({ x: 12, y: 14 }, 'an_g5', [49, 50], 'Nadie cruza la cámara sin patinar. Probá.', 'Qué frío.', 'El hielo no perdona: pensá dónde te vas a frenar.', { dir: 'left', sight: 3 }),
        grunt({ x: 12, y: 1 }, 'an_g6', [49, 50], 'Llegaste patinando, ¿eh?', 'Se me congeló la estrategia.', 'Las oficinas están arriba. Si te caés para atrás, volvé a intentarlo.', { dir: 'down', sight: 3 }),
      ],
      items: [{ x: 7, y: 1, item: 'credencial_anglo', id: 'an_cred' }],
    });
  })(),
  anglo_3: room(OFICINAS, {
    name: 'Frigorífico Anglo: oficinas', music: 'cave', theme: 'frigorifico',
    exitTo: { map: 'anglo_2', x: 9, y: 1 },
    warps: [{ x: 21, y: 0, to: 'anglo_4', tx: 20, ty: 10 }],
    npcs: [
      grunt({ x: 12, y: 6 }, 'an_g7', [49, 50], 'Las oficinas son del Equipo PP.', 'No puede ser.', 'La jefa está en el último piso.', { dir: 'left', sight: 4 }),
      grunt({ x: 15, y: 2 }, 'an_g8', [49, 50], 'Un paso más y llamo a seguridad.', 'Llamé tarde.', 'La escalera al último piso está al fondo a la derecha.', { dir: 'down', sight: 3 }),
      tr({ x: 16, y: 9, dir: 'up' }, 'clerk', 'an_t1', 'Contador Ferrán', 'Contador PP', ['veneno', 'siniestro'], [49, 50], ['Cada planilla de la banda pasa por mi escritorio.', 'Me quedé sin balance.', 'Hay un operario encerrado en la tercera oficina. Ni el PP lo deja salir.'], { sight: 3 }),
      grunt({ x: 20, y: 2 }, 'an_g9', [50, 50], 'La escalera es solo para personal.', 'Pasá.', 'Arriba están las máquinas de niebla.', { dir: 'down', sight: 1 }),
      { x: 8, y: 2, look: 'obrero', dir: 'down', script: 'obrero_anglo', cond: (f) => !f.ferry_done },
    ],
    items: [{ x: 21, y: 9, item: 'ultraesfera', id: 'an_item3' }],
  }),
  anglo_4: room(JEFE, {
    name: 'Frigorífico Anglo: sala de máquinas y oficina de la jefa', music: 'cave', theme: 'frigorifico',
    exitTo: { map: 'anglo_3', x: 21, y: 1 },
    triggers: [{ x: 1, y: 3, w: 8, h: 6, script: 'bruma_anglo', cond: (f) => !f.anglo_pp }],
    npcs: [
      tr({ x: 17, y: 5, dir: 'left' }, 'clerk', 'an_t2', 'Técnico Olmos', 'Técnico PP', ['veneno', 'acero'], [50, 51], ['Estas máquinas están prendidas día y noche.', 'Se me apagó el turno.', 'La niebla de toda Fray Bentos sale de acá. Al fondo está la oficina de la jefa.'], { sight: 3 }),
      { x: 3, y: 5, look: 'bruma', dir: 'right', id: 'bruma_anglo', cond: (f) => !f.anglo_pp, script: 'bruma_anglo' },
      { x: 4, y: 9, look: 'prof', dir: 'up', id: 'tabarez_anglo', arrive: true },
    ],
  }),

  // --- Liga: Alto Mando en cuatro salas, luego el Campeón
  liga_1: room([
    'ZZZZZzzZZZZZ',
    'ZYYYYYYYYYYZ',
    'ZYYYYAAYYYYZ',
    'ZYYYYAAYYYYZ',
    'ZZZZZAAZZZZZ',
    'ZYYYYAAYYYYZ',
    'ZNYYYAAYYYNZ',
    'ZYYYYAAYYYYZ',
    'YYYYYmmYYYYY',
  ], {
    name: 'Estadio Centenario: vestuario', music: 'title',
    warps: [{ x: 5, y: 0, to: 'liga_2', tx: 5, ty: 7 }],
    npcs: [
      { x: 5, y: 3, look: 'nurse', dir: 'down', script: 'nurse' },
      { x: 9, y: 6, look: 'vendedor', dir: 'left', script: 'shop', stock: ['ultraesfera', 'mate_dulce', 'dulce_de_leche', 'chivito', 'alfajor_triple', 'pan_casero', 'torta_frita'] },
      { x: 5, y: 1, look: 'elite1', dir: 'down', cond: (f) => !f.elite1, script: 'elite', elite: 1 },
      { x: 3, y: 5, look: 'cop', dir: 'right', text: ['La Liga de Uruguay: cuatro miembros del Alto Mando y el Campeón.', 'No podés volver atrás una vez que empezás.'] },
    ],
  }),
  liga_2: room([
    'ZZZZZzzZZZZZ',
    'ZYYYYAAYYYYZ',
    'ZYYYYAAYYYYZ',
    'ZYYYYAAYYYYZ',
    'ZZZZZAAZZZZZ',
    'ZYYYYAAYYYYZ',
    'ZYYYYAAYYYYZ',
    'ZYYYYAAYYYYZ',
    'YYYYYmmYYYYY',
  ], {
    name: 'Estadio Centenario: túnel olímpico', music: 'title',
    exitTo: { map: 'liga_1', x: 5, y: 1 },
    warps: [{ x: 5, y: 0, to: 'liga_3', tx: 5, ty: 7 }],
    npcs: [{ x: 5, y: 1, look: 'elite2', dir: 'down', cond: (f) => !f.elite2, script: 'elite', elite: 2 }],
  }),
  liga_3: room([
    'ZZZZZzzZZZZZ',
    'ZYYYYAAYYYYZ',
    'ZYYYYAAYYYYZ',
    'ZYYYYAAYYYYZ',
    'ZZZZZAAZZZZZ',
    'ZYYYYAAYYYYZ',
    'ZYYYYAAYYYYZ',
    'ZYYYYAAYYYYZ',
    'YYYYYmmYYYYY',
  ], {
    name: 'Estadio Centenario: palco', music: 'title',
    exitTo: { map: 'liga_2', x: 5, y: 1 },
    warps: [{ x: 5, y: 0, to: 'liga_4', tx: 5, ty: 7 }],
    npcs: [{ x: 5, y: 1, look: 'elite3', dir: 'down', cond: (f) => !f.elite3, script: 'elite', elite: 3 }],
  }),
  liga_4: room([
    'ZZZZZzzZZZZZ',
    'ZYYYYAAYYYYZ',
    'ZYYYYAAYYYYZ',
    'ZYYYYAAYYYYZ',
    'ZZZZZAAZZZZZ',
    'ZYYYYAAYYYYZ',
    'ZYYYYAAYYYYZ',
    'ZYYYYAAYYYYZ',
    'YYYYYmmYYYYY',
  ], {
    name: 'Estadio Centenario: la cancha', music: 'title',
    exitTo: { map: 'liga_3', x: 5, y: 1 },
    warps: [{ x: 5, y: 0, to: 'estadio', tx: 5, ty: 11 }],
    npcs: [{ x: 5, y: 1, look: 'elite4', dir: 'down', cond: (f) => !f.elite4, script: 'elite', elite: 4 }],
  }),
};
