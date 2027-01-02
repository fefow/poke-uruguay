// World definition: outdoor maps (ASCII tiles, legend in gfx/tiles.js) and
// generated interiors. Doors ('D') link to `doors` entries in row-major
// order; interior mats ('m') lead back to the door you entered from.
// Scripts receive the game `api` (see game/script-api.js).


import type { MapDef } from '../types.ts';
import { TR, room, HOUSE, POLI, SHOP, GYM, nurse, pc, poli, shop, furnishHouses } from './map-kit.ts';

// ---------------------------------------------------------------- OUTDOORS
const BASE_OUTDOOR: Record<string, MapDef> = {
  carmelo: {
    name: 'Carmelo',
    music: 'town',
    bg: 'field',
    tiles: [
      '##########################',
      '#~~~~s...q.......q.....q.#',
      '#~~~~s..rrrrr...rrrrr....#',
      '#~~~~s..rrrrr...rrrrr....#',
      '#~~~~L..HwDwH...HwDwH....#',
      '#~~~~l....c.......c......#',
      '#~~~~s....ccccccccccccccc=',
      '#~~~~s....c....S.......c==',
      '#~~~~s..f.c.vvvvvvv....c.=',
      '#~~~~s....c.vvvvvvv....c.=',
      '#~~~~s....c.HwwDwwH..f.c.#',
      '#~~~~ss...c....c.......c.#',
      '#~~~~~s...cccccccccccccc.#',
      '#~~~~~s..f.....f...q.....#',
      '#~~~~~ss..f..f..f..f.....#',
      '#~~~~~~s..q..........q...#',
      '#~~~~~~ss.......S........#',
      '##########################',
    ],
    doors: ['casa_jugador', 'casa_rival', 'lab'],
    signs: [
      'CARMELO\nPueblo de bodegas y astilleros sobre el arroyo de las Vacas. Acá vive el Maestro Tabárez.',
      'RAMBLA DE CARMELO\nDesde la costa se ve la orilla argentina, al otro lado del río.',
    ],
    fish: [['pejerrey', 3, 6, 60], ['camalote', 3, 5, 30], ['aguaviva', 4, 6, 10]],
    exits: { e: { to: 'ruta1', req: 'has_starter', deny: ['¡Esperá, {player}!', 'Afuera del pueblo hay criaturas salvajes en los pastizales.', 'No podés irte sin hablar con el Maestro Tabárez. Pasá primero por su laboratorio.'] } },
    npcs: [
      { x: 20, y: 13, look: 'girl', wander: true, text: ['Los turistas vienen desde Buenos Aires en lancha, a ver los astilleros.', 'Dicen que en las noches de niebla el río se ve más ancho que el mar.'] },
      { x: 8, y: 11, look: 'oldman', text: ['Cuando yo era joven, había Ceibos en todas las orillas.', 'Ahora casi solo los cuida el Maestro Tabárez.'] },
      { x: 14, y: 12, look: 'boy', cond: (f) => !f.has_starter, text: ['¿Vas al laboratorio? Hoy entregan criaturas.'] },
      { x: 14, y: 12, look: 'boy', cond: (f) => f.has_starter, text: ['Buen compañero te tocó. Cuidalo.', 'Si se debilita, pasá por tu casa: tu madre siempre tiene el mate listo.'] },
    ],
  },

  ruta1: {
    name: 'Ruta 21',
    music: 'route',
    bg: 'field',
    tiles: [
      '##########################',
      '#....,,,,,....###....,,,,#',
      '#....,,,,,....###....,,,,#',
      '#..F.,,,,,..........R,,,,#',
      '#..F......====....=......#',
      '#..F...====..=....=..f...#',
      '=====..=.....=....=......#',
      '=....===.....=....======.=',
      '=..........,,=,,,.......==',
      '=.....S....,,=,,,.....,,.=',
      '#..........,,====....,,,.#',
      '#..R.......,,,,,=....,,,.#',
      '#.....###.......=........#',
      '#..,,,###..f....=====....#',
      '#..,,,....q.........=....#',
      '#..,,,,...........#####..#',
      '#..........R.............#',
      '##########################',
    ],
    signs: ['RUTA 21\n← Carmelo   Colonia del Sacramento →'],
    exits: { w: { to: 'carmelo' }, e: { to: 'colonia' } },
    enc: { rate: 0.12, list: [['teruterito', 2, 3, 28], ['hornerito', 2, 3, 22], ['nandulin', 3, 4, 14], ['hormiga', 2, 4, 14], ['ternero', 2, 4, 14], ['oruga', 2, 4, 14], ['tuco', 3, 4, 14], ['venadito', 4, 4, 4]] },
    fish: [['pejerrey', 3, 5, 70], ['camalote', 3, 5, 30]],
    npcs: [
      { x: 9, y: 5, look: 'boy', dir: 'down', sight: 4, trainer: TR('r1_a', 'Mateo', 'Aprendiz', [['oruga', 3], ['tuco', 3]], 80, 'Tenés una criatura. Veamos qué tal te va.', 'Me ganaste.', 'Voy a entrenar más en el pastizal.') },
      { x: 18, y: 9, look: 'girl', dir: 'left', sight: 4, trainer: TR('r1_b', 'Agustina', 'Estudiante', [['nandulin', 4]], 100, 'Mi Ñandú corre más rápido que el ómnibus.', 'Fuerte. Muy fuerte.', 'Colonia del Sacramento está cerca. Ahí conseguís todo para empezar el viaje.', 'girl') },
      { x: 22, y: 13, look: 'gaucho', dir: 'up', text: ['Buen día.', 'Si tus criaturas están debilitadas, en Colonia está la Policlínica. Las atienden gratis.'] },
      { x: 13, y: 15, look: 'oldman', script: 'gift_te_marcela' },
    ],
  },

  // Montevideo, the capital and the end of the trip (96x64, v403): all city, no parks. The avenue from the Camino Maldonado
  // comes in from the west; a grid of asphalt streets with sidewalks, street trees and lamps, and blocks of brick and
  // concrete high-rises with shops on the ground floor. North-east: the Estadio Centenario on its paved esplanade (the Liga).
  // Centre: Avenida 18 de Julio with the Policlínica and the Shopping, the Plaza Independencia with Artigas and the Puerta de
  // la Ciudadela, the Palacio Salvo beside it and the Palacio de la Luz (gym) further east. South-west: the Ciudad Vieja on
  // cobbles (Mercado del Puerto, Plaza Matriz, the tower of the Equipo PP) and, on the bay, the port with its quay, cranes,
  // containers and the pier. Across the bay, the Cerro and its fortress. South: the Rambla, and Playa Pocitos to the east.
  montevideo: {
    name: 'Montevideo',
    music: 'town',
    bg: 'city',
    theme: 'ciudad',
    tiles: [
      '{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{"{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{',
      '{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{{_ⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁⰁ',
      'ⰁⰁⰁ{{{{{{ⰁⰁⰁⰁ{{{{{{{{{{ⰀⰀⰀ{{{{]]]]{{{ⰁⰁⰁ{{{ⰀⰀⰀ{{{{{{{{{{ⰀⰀⰀⰀ{{_Ⰵ"ⰅⰅⰅ"ⰅⰅⰅ"ⰅⰅⰅ"ⰅⰅⰅ"ⰅⰅⰅ"ⰅⰅⰅ"ⰅⰅⰅ"ⰅⰅ"',
      'ⰁⰁⰁ{{{{{{ⰁⰁⰁⰁ{{{{{{{ⰁⰁⰁⰀⰀⰀⰀⰀⰀⰀ]]]]{{{ⰁⰁⰁ{{{ⰀⰀⰀⰀⰀ{{{{ⰁⰁⰁⰁⰀⰀⰀⰀ{{_ⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅ"',
      'ⰁⰁⰁⰁⰁⰀⰀⰀⰀⰁⰁⰁⰁⰀⰀⰀⰀⰁⰁⰁⰁⰁⰁⰀⰀⰀⰀⰀⰀⰀ]]]]ⰀⰀⰀⰁⰁⰁⰁⰁⰁⰀⰀⰀⰀⰀⰀⰀⰀⰀⰁⰁⰁⰁⰀⰀⰀⰀⰀⰀ_Ⰵ"ⰅⰅⰅⰅⰅⰅⰅⰅⰆⰆⰆⰆⰆⰆⰆⰆⰆⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅ"Ⰵ"',
      'ⰂⰃⰂⰂⰃⰂⰃⰂⰂⰂⰃⰂⰂⰂⰃⰂⰂⰂⰃⰂⰂⰃⰂⰂⰃⰂⰂⰃⰂⰂⰂⰃⰂⰂⰂⰃⰂⰂⰃⰂⰂⰃⰂⰂⰃⰂⰂⰃⰂⰃⰂⰂⰂⰃⰂⰂⰂⰃⰂⰂⰂⰃ_ⰅⰅⰅⰅⰅⰅⰅⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅ"',
      '________________|_____|_____|_____|_____|_____|_____|_____|___"ⰅⰅⰅⰅⰅⰅⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰅⰅⰅⰅⰅⰅⰅⰅⰅ"',
      '00000000000/000/00000000000/000/00000000000/000/00000000000/000ⰅⰅⰅⰅⰅⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰅⰅⰅⰅⰅⰅⰅⰅ"',
      '-----------/000/-----------/000/-----------/000/-----------/000Ⰵ"ⰅⰅⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰅⰅⰅⰅⰅ"Ⰵ"',
      '00000000000/000/00000000000/000/00000000000/000/00000000000/000ⰅⰅⰅⰅⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰅⰅⰅⰅⰅⰅⰅ"',
      '___S________///"_____"_____"///"_____"_____"///"_____"_____"///ⰅⰅⰅⰅⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰅⰅⰅⰅⰅⰅⰅ"',
      '{{{{{{{{{{{_0:0_{{{{{{{{{{{_0:0_{{{{{{{{{{{_0:0_{{{{{{{{{{{_0:0ⰅⰅⰅⰅⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰅⰅⰅⰅⰅⰅⰅ"',
      'ⰀⰀⰀ{{{]]]]]_0:0_{{{{{{{{{{{_0:0_{{{{{{{{{{{_0:0_{{{{{{{{{{{_0:0Ⰵ"ⰅⰅⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰅⰅⰅⰅⰅ"Ⰵ"',
      'ⰀⰀⰀⰁⰁⰁ]]]]]_0:0_{{{{{{{{{{{_0:0_{{{{{{{{{{{_0:0_]]]]]{ԎԎԎԎԎ_0:0ⰅⰅⰅⰅⰅⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰅⰅⰅⰅⰅⰅⰅⰅ"',
      'ⰂⰃⰂⰂⰃⰂⰂⰃⰂⰂⰃ_0:0_ⰁⰁ{{{{{{{{{_0:0_{{{{{{{{{ⰀⰀ_0:0_]]]]]{ԎԎԎԎԎ_0:0ⰅⰅⰅⰅⰅⰅⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰅⰅⰅⰅⰅⰅⰅⰅⰅ"',
      '"___|______"0:0_ⰁⰁ{{{{{{{{{_0:0_{{{{{{{{{ⰀⰀ_0:0_]]]]]{ԎԎԎԎԎ_0:0ⰅⰅⰅⰅⰅⰅⰅⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰆⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅ"',
      '~~~~~~~~~~ⰈⰉⰉⰉⰉ_ⰁⰁⰁⰁⰁ]]]{{{_0:0_{{{ⰁⰁⰁⰀⰀⰀⰀⰀ_0:0_ⰂⰂⰂⰂⰂⰁԎԎԎԎԎ_0:0Ⰵ"ⰅⰅⰅⰅⰅⰅⰅⰅⰆⰆⰆⰆDⰆⰆⰆⰆⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅ"Ⰵ"',
      '~~~~~~~~~~ⰉⰉⰉⰉⰉ_ⰁⰁⰁⰁⰁ]]]ⰀⰀⰀ_0:0_ⰁⰁⰁⰁⰁⰁⰀⰀⰀⰀⰀ_0:0_CCCCCⰁԎԎԎԎԎ_0:0ⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅ"',
      '~~~~~~~~~~ⰉⰉⰉⰉⰉ_ⰁⰁⰁⰁⰁ]]]ⰀⰀⰀ_0:0_ⰁⰁⰁⰁⰁⰁⰀⰀⰀⰀⰀ_0:0_CCQCCⰁUUUUU_0:0ⰅⰅⰅⰋⰅⰅⰅΣⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅΣⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅ"',
      '~~~~~~~~~~ⰈⰊⰉⰉⰉ_ⰂⰃⰂⰃⰂⰂⰃⰂⰂⰃⰂ_0:0_ⰂⰃⰂⰂⰃⰂⰂⰃⰂⰂⰃ_0:0_IIDIIⰂttDtt_0:0Ⰵ"ⰅⰅⰅ"ⰅⰅⰅΔⰅⰅⰅ"ⰅⰅⰅ"ⰅΔⰅ"ⰅⰅⰅ"ⰅⰅⰅ"ⰅⰅ"',
      '~~~~~~~~~~ⰉⰉⰉⰉⰉ"___|Ⰷ______"///"___|Ⰷ______"///"___|_______"///ⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅ"',
      '~ԏ~~~~~~~~ⰉⰉⰉⰉⰉ/00000000000/000/00000000000/000/00000000000/000/00000000000/000/000000000000000"',
      'μμμ~~~~~~~ⰈⰉⰉⰉⰉ/-----------/000/-----------/000/-----------/000/-----------/000/---------------"',
      'μμμμ~~~~~~ⰉⰉⰉⰉⰉ/00000000000/000/00000000000/000/00000000000/000/00000000000/000/000000000000000"',
      'μμμ~~~~~~~ⰉⰉⰉγγ"_____"_____"ccc"_____"__Ⰻ__"///"ⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅ"///"_____"_____"///"_____"_____"___"',
      'μμ~~~~~~~~ⰈⰉⰉγⰉ_HԂԂԂԂԂԂԂԂԂH_ccc_HwHwcccccHw_0:0ⰅԀⰅΣⰅⰅⰅ"ⰅⰅⰅΣⰅ0:0_{{{Ԋ{{{{{{{_0:0_{{{JJJJJJJ{{{{{{',
      '~~~~~~~~~~ⰉⰉⰉⰉⰉ_rԂԂԂԂԂԂԂԂԂr_ccc_rrrrcccccrr_0:0ⰅԀⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅ0:0_{{ԉԉԉ{{{{{{_0:0_{{{JJJJJJJ{{{{{{',
      '~~~~~~~~~~ⰉⰊⰉⰉⰉ_rԂԂԂԂԂԂԂԂԂr_ccc_rrrrcccccrr_0:0ⰅԀⰅⰅⰅΔⰅⰅⰅΔⰅⰅⰅ0:0_ԌԋԋԋԋԋԌ{{{{_0:0_{{{JJJJJJJ{{{{{{',
      '~~~~~~~~~~ⰈⰉⰉⰉⰉ_wԂԂԂԂԃԂԂԂԂw_ccc_wHwHcccccwH_0:0ⰅԀⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅ0:0_ԌԋԋԋԋԋԌԎԎԎԎ_0:0_{{{JJJJJJJ{{{{{{',
      '~~~~~~~~~~ⰉⰉⰉⰉⰉ_HԂԂԂԂԂԂԂԂԂH_ccc_HwHwcccccHw_0:0ⰅԁⰅⰅⰅⰅⰅΓⰅⰅⰅⰅⰅ0:0_ԌԋԋԋԋԋԌԎԎԎԎ_0:0_{{{ԎԎԎdԎԎԎ{{{{{{',
      '~~~~~~β~~~ⰉⰉⰉγγ_uԂԂԂԂԂԂԂԂԂu_ccc_uurrcccccoo_0:0ⰅԀⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅ0:0_ԌԋԋԋԋԋԌԎԎԎԎ_0:0_ⰀⰀⰀԎԎԎԎԎԎԎ]]]{{{',
      '~~~~~~~~~~ⰈⰉⰉⰉγ_uԄԄԄԄԄԄԄԄԄu_ccc_uurr_____oo_0:0ⰅԀⰅⰅⰅΔⰅⰅⰅΔⰅⰅⰅ0:0_ԌԋԋԋԋԋԌԎԎԎԎ_0:0_ⰀⰀⰀԎԎԎԎԎԎԎ]]]ⰀⰀⰀ',
      '~~~~~~~~~~ⰉⰉⰉⰉⰉ_wԄԄԅԄԄԄԅԄԄw_ccc_wHwH_____wH_0:0ⰅԀⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅ0:0_ԌԋԋԋԋԋԌԎԎԎԎ_0:0_ⰀⰀⰀԎԎԎԎԎԎԎ]]]ⰀⰀⰀ',
      '~~~~~~~~~~ⰉⰉⰉⰉⰉ_H_________H_ccc_HwHw_____Hw_0:0ⰅԀⰅΣⰅⰅⰅ"ⰅⰅⰅΣⰅ0:0_ԌԋԋDԋԋԌⰂⰂⰂⰂ_0:0_ⰂⰃⰂιjιDιjιⰂⰃⰂⰂⰃⰂ',
      '~~~~~~~~~~ⰈⰉⰉⰉⰉ"___|_______"ccc"___|_______"///"ⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅ"///"______Ⰻ____"///"___|_____|_____"',
      '~~~~~~~~~~ⰉⰉⰉⰉⰉccccccccccccccccccccccccccccc000/00000000000/000/00000000000/000/000000000000000"',
      '~~ѱѱѴѱѱѱ~~ⰉⰉⰉⰉⰉccccccccccccccccccccccccccccc000/-----------/000/-----------/000/---------------"',
      '~~ѵѵѵѵѵѵ~~ⰈⰉⰉⰉⰉccccccccccccccccccccccccccccc000/00000000000/000/00000000000/000/000000000000000"',
      '~~~~~~~~~~ⰉⰉⰉγγ"_____"_____"ccc"ccccccccccc"///"_____"_____"///"_____"_____"///"_____"_____"___"',
      '~~~~~~~~~~ⰉⰉⰉⰉⰉ_HwHⰅⰅⰅⰅⰅHwH_cccⰅ{{{{{{{{{{{Ⰵ0:0_{ⰅⰅⰅⰅⰅⰅⰅⰅⰅ{_0:0_{{{{{{{{{{{_0:0_{{{{{{{{{{{{{{{{',
      '~~~}}}}}}}ⰉⰉⰉⰉⰉ_rrrⰅⰅⰅⰅⰅuuu_cccⰅ{{{{{{{{{{{Ⰵ0:0_{ⰅⰅⰅⰅⰅⰅⰅⰅⰅ{_0:0_{{{{{{{{{{{_0:0_{{{{{{{{{{{{{{{{',
      '~~~}Ⰸ}}Ⰸ}}ⰉⰉⰉⰉⰉ_rrrⰅⰅⰅⰅⰅuuu_cccⰅHwHwHwHwHwHⰅ0:0_{ⰅԆԆԆԆԆԆԆⰅ{_0:0_{{{{{{{{{{{_0:0_{{{{{{{{{{{{{{{{',
      '~~~~~~~~~~ⰉⰉⰉⰉⰉ_wHwⰅⰅⰅⰅⰅwHw_cccⰅⰅⰅⰅⰅⰅΣⰅⰅⰅⰅⰅⰅ0:0_{ⰅԆԆԆԇԆԆԆⰅ{_0:0_{{{{{{{{{{{_0:0_{{{ⰀⰀⰀ{{{{{{{{{{',
      '~~~~~~~~~~ⰈⰊⰉⰉⰉ_HwHⰅⰅⰅⰅⰅHwH_cccⰅⰅ"ⰅⰅⰅⰅⰅⰅⰅ"ⰅⰅ0:0_ⰀⰅԆԆԆԆԆԆԆⰅ{_0:0_{{{{{{{{{{{_0:0_{{{ⰀⰀⰀ{{{{{{ⰀⰀⰀⰀ',
      '~~~~~~~~~~ⰉⰉⰉⰉⰉ_oooⰅⰅⰅⰅⰅrrr_cccⰅⰅⰅⰅΔⰅⰌⰅΔⰅⰅⰅⰅ0:0_ⰀⰅԈԈԈԈԈԈԈⰅⰀ_0:0_ⰁⰁⰀⰀⰀⰁⰁⰁⰁⰀⰀ_0:0_]]]ⰀⰀⰀⰁⰁⰁⰁ{{ⰀⰀⰀⰀ',
      '~~~~~~~~~~ⰉⰉⰉⰉⰉ_ooorrrrrrrr_cccⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅ0:0_ⰀⰅԈԈԈԈԈԈԈⰅⰀ_0:0_ⰁⰁⰀⰀⰀⰁⰁⰁⰁⰀⰀ_0:0_]]]ⰀⰀⰀⰁⰁⰁⰁⰁⰁⰀⰀⰀⰀ',
      '~~~~β~~~~~ⰈⰉⰉⰉⰉ_wHwrrrrrwHw_cccⰅⰅ"ⰅⰅⰅⰅⰅⰅⰅ"ⰅⰅ0:0_ⰀⰅΔⰅⰅΣⰅⰅΔⰅⰀ_0:0_ⰁⰁⰀⰀⰀⰁⰁⰁⰁⰀⰀ_0:0_]]]ⰀⰀⰀⰁⰁⰁⰁⰁⰁⰀⰀⰀⰀ',
      '~~~~~~~~~~ⰉⰉⰉⰉⰉ_HwHHwDwHHwH_cccⰅⰅⰅⰅⰅⰅΣⰅⰅⰅⰅⰅⰅ0:0_ⰂⰅⰅⰅⰅⰅⰅⰅⰅⰅⰂ_0:0_ⰂⰃⰂⰃⰂⰂⰃⰂⰂⰂⰃ_0:0_ⰂⰃⰂⰂⰃⰂⰂⰃⰂⰂⰂⰃⰂⰃⰂⰂ',
      '~~~~~~~~~~ⰉⰉⰉⰉⰉ"___|_______"ccc"ⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅⰅ"///"___|_______"///"___|_______"///"___|_____|_____"',
      '~~~~~~~~~~0/000/00000000000/000/00000000000/000/00000000000/000/00000000000/000/000000000000000"',
      '~~~~~~~~~~-/000/-----------/000/-----------/000/-----------/000/-----------/000/---------------"',
      '~~~~~~~~~~0/000/00000000000/000/00000000000/000/00000000000/000/00000000000/000/000000000000000"',
      '~~~~~~~~~~____|______|______|_S____|______|______|______|______|______|______|______|______|___"',
      '~~~~~~~~~~????????Δ??????????Δ??????????Ɖ??????????Δ??????????Δ??????????Δ??????????Δ??????????"',
      '~~~~~~~~~~?????????????????????????????????????????????????????????????????????????????????????"',
      '~~~~~~~~~~[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[[??[[[[[[[[[[[[[[??[[[[[[[[',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ssssssssssssssssssssssssssssssss~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ssssssssssssssssssssssssssssssss~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ssssssssssssssssssssssssssssssss~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ssssssssssssssssssssssssssssssss~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
    ],
    // Row-major order of the door tiles: Estadio, Policlínica, Shopping, Palacio Salvo, Palacio de la Luz (gimnasio), casa.
    // The tower of the Equipo PP is stamped later (placeSede) and its door is spliced in at its place.
    doors: [
      { to: 'liga_1', req: (f) => f.badge12 && f.anglo_clear, deny: ['El Estadio Centenario está cerrado.', 'Solo entran quienes tengan las 12 medallas y hayan detenido al Dr. Díaz, el fundador del Equipo PP.'] },
      'poli_mvd', 'shop_mvd', 'palacio', 'gym_mvd', 'casa_mvd',
    ],
    fish: [['pejerrey', 8, 10, 55], ['aguaviva', 8, 10, 30], ['anguila', 9, 11, 15]],
    signs: [
      'MONTEVIDEO\nCapital de la República.\n→ Avenida 18 de Julio · Plaza Independencia · Estadio Centenario',
      'RAMBLA DE MONTEVIDEO\n22 km de costa para caminar con el mate bajo el brazo.\n← Ciudad Vieja y puerto   Playa Pocitos →',
    ],
    exits: {
      w: { to: 'r_laspiedras_montevideo' },
    },
    items: [{ x: 3, y: 41, item: 'superesfera', id: 'mvd_item1' }],
    npcs: [
      { x: 5, y: 6, look: 'cop', dir: 'left', name: 'Policía de tránsito', text: ['Bienvenido a Montevideo.', 'Esta avenida entra derecho a la ciudad. La Avenida 18 de Julio la cruza de punta a punta y la Rambla bordea toda la costa.', 'La Policlínica y el Shopping quedan sobre 18 de Julio.'] },
      { x: 74, y: 18, look: 'hincha', dir: 'up', name: 'Hincha', text: ['El Centenario se construyó para el primer Mundial, en 1930. Y la copa se quedó acá.', 'La torre blanca de la tribuna es la Torre de los Homenajes.'] },
      { x: 82, y: 17, look: 'hincha', wander: true, name: 'Hincha', text: ['Los días de clásico no se consigue lugar ni en el ómnibus.', 'Dicen que la Liga se juega adentro del estadio. Solo entran los que juntaron las doce medallas.'] },
      { x: 65, y: 14, look: 'girl', wander: true, name: 'Corredora', text: ['Doy la vuelta al Estadio todas las mañanas. Alrededor del óvalo son casi dos kilómetros.'] },
      { x: 66, y: 34, look: 'oldman', text: ['El Palacio Salvo fue el edificio más alto de Sudamérica.', 'Adentro hay oficinas, departamentos y, arriba de todo, un mirador. Se sube por la escalera.'] },
      { x: 84, y: 34, look: 'boy', text: ['El gimnasio de Montevideo es el Palacio de la Luz, la sede de UTE.', 'La presidenta, Sofía, usa criaturas de tipo Eléctrico. Las de Tierra no reciben su electricidad.'] },
      { x: 11, y: 36, look: 'sailor', dir: 'left', name: 'Marinero', text: ['Ese es el Buquebus de la carrera a Buenos Aires. La terminal de acá está cerrada por reformas.', 'Los barcos a Buenos Aires salen desde Colonia del Sacramento.'] },
      { x: 31, y: 54, look: 'girl', wander: true, text: ['En la Rambla, la gente toma mate y mira el río.', 'El Río de la Plata es marrón por los sedimentos, aunque parezca un mar.'] },
      { x: 14, y: 53, look: 'abuela', dir: 'down', name: 'Vecina', text: ['Todas las tardes bajo a la Rambla con el termo. El atardecer sobre el río no se paga.'] },
      { x: 3, y: 40, look: 'pescador', dir: 'left', name: 'Pescador', text: ['Desde la punta del muelle salen pejerreyes cuando sopla del sur.', 'Con una buena caña, hasta una anguila.'] },
      { x: 76, y: 58, look: 'turista', wander: true, name: 'Turista', text: ['En verano en la playa Pocitos no queda un metro libre. Hoy se puede caminar.'] },
      { x: 60, y: 54, look: 'ciclista', wander: true, name: 'Ciclista', text: ['Pedaleo la Rambla de punta a punta. A la ida, viento a favor; a la vuelta, en contra. Siempre.'] },
      { x: 52, y: 47, look: 'maestra', dir: 'up', name: 'Actriz', text: ['Esta noche hay función en el Teatro Solís. Tiene más de ciento cincuenta años y la sala se sigue llenando.'] },
      { x: 54, y: 30, look: 'oldman', dir: 'up', name: 'Guía', text: ['Bajo el monumento a Artigas está su mausoleo. Hay guardia de honor día y noche.', 'La puerta de piedra del oeste es lo que queda de la Ciudadela, la muralla de la ciudad colonial.'] },
      { x: 51, y: 28, look: 'turista', wander: true, name: 'Turista', text: ['Saqué cien fotos del Palacio Salvo y en ninguna entra entero.'] },
      { x: 47, y: 30, look: 'artesana', dir: 'down', name: 'Artesana', text: ['Del otro lado de la puerta empieza la Ciudad Vieja. Los fines de semana la peatonal se llena de artesanos y músicos.'] },
      { x: 19, y: 33, look: 'cocinero', dir: 'up', name: 'Parrillero', text: ['En el Mercado del Puerto la parrilla no se apaga nunca. Pasá con hambre.', 'Adentro no entra nadie más: está lleno desde el mediodía.'] },
      { x: 23, y: 33, look: 'turista', dir: 'up', name: 'Turista', text: ['Pedí un chivito y me trajeron comida para tres.'] },
      { x: 36, y: 46, look: 'nino', wander: true, name: 'Botija', text: ['La fuente de la Plaza Matriz tiene más monedas que agua.'] },
      { x: 12, y: 26, look: 'obrero', dir: 'left', name: 'Estibador', text: ['Los contenedores bajan de los barcos y suben a los camiones. En el puerto no se para nunca.'] },
      { x: 12, y: 28, look: 'obrero', dir: 'left', name: 'Gruista', text: ['Desde la cabina de la grúa se ve toda la bahía. Con viento fuerte, la pluma se mueve como una caña.'] },
      { x: 41, y: 24, look: 'oldman', dir: 'left', name: 'Canillita', text: ['¡Diario, diario! Hoy en tapa: la niebla ya no deja ver el Cerro desde la Rambla.', 'Dicen que sale de la torre del puerto. Yo vendo diarios: de eso no sé nada.'] },
      { x: 21, y: 20, look: 'maestra', dir: 'down', name: 'Pasajera', text: ['El ómnibus tendría que haber pasado hace veinte minutos. En Montevideo se espera mirando la esquina.'] },
      { x: 24, y: 53, look: 'champion', dir: 'down', name: 'Obdulio', cond: (f) => !f.champion, script: 'obdulio_rambla' },
    ],
  },


  punta: {
    name: 'Maldonado',
    music: 'town',
    bg: 'beach',
    tiles: [
      '############################',
      '#..p...p...WWW..GGGGGGG.p..#',
      '#..........WWW..GGGaGGG....#',
      '#..CCCCC...WWW..hhhDhhh....#',
      '#..CCQCC....c......c.......#',
      '#..IIDII....cccccccc..gUUUUU',
      '#....c......c......c..gUUUUU',
      '======cccccccccccccccc.ttDtt',
      '=.........,,,c.......c...c.=',
      '=....p....,,,ccccccccccccc==',
      '=.........,,,......S.......=',
      '#ssssssssssssssssssssssssss#',
      '#ssssMsssssssssssssssssbbbs#',
      '#ssssssssssssssssssssss~~~s#',
      '#~~~~~~~~~~~~~~~~~~~~~~~~~~#',
      '#~~~~~~~~~~~~~~~~~~~~~~~~~~#',
      '############################',
    ],
    doors: ['gym_pde', 'poli_pde', 'shop_pde'],
    signs: ['MALDONADO\nPlaya Brava ↓ — Puerto ↘\n"Los Dedos" esperan en la arena.'],
    exits: { w: { to: 'piriapolis' }, e: { to: 'paloma' } },
    enc: { rate: 0.1, list: [['mbigua', 14, 16, 30], ['benteve', 14, 16, 25], ['lobito', 14, 16, 15], ['cotorrayo', 15, 16, 15], ['teruterazo', 16, 17, 5], ['flamenco', 15, 17, 6], ['tarantula', 15, 17, 8], ['gaviota', 15, 17, 8], ['hormiguero', 14, 16, 8]] },
    fish: [['aguaviva', 15, 17, 40], ['pejerrey', 15, 17, 30], ['franciscana', 16, 17, 15], ['anguila', 15, 17, 15]],
    npcs: [
      { x: 6, y: 12, look: 'girl', text: ['La Mano es una escultura de dedos que emergen de la arena.', 'Es un recordatorio para los bañistas: la playa Brava es peligrosa.'] },
      { x: 23, y: 12, look: 'sailor', dir: 'down', text: ['Desde el puerto se ve la Isla de Lobos.', 'A veces, en invierno, aparece una ballena cuyo canto se oye desde la costa.'] },
      { x: 14, y: 10, look: 'swimmer', wander: true, text: ['Con este calor, lo que más apetece es un chivito en la playa.'] },
      { x: 18, y: 9, look: 'grunt', dir: 'left', sight: 3, trainer: TR('pde_g1', 'Recluta PP', 'Equipo PP', [['yararita', 16], ['zorrigris', 16]], 320, 'Nadie tiene que saber lo del faro.', 'Igual ya es tarde.', 'La jefa Bruma está en Cabo Polonio. Hablé de más.', 'grunt') },
      { x: 25, y: 10, look: 'boy', text: ['El gimnasio de acá es la planta potabilizadora de OSE. Su presidenta, Lucía, usa tipo Agua.', 'Planta y Eléctrico le hacen daño.'] },
    ],
    items: [{ x: 1, y: 13, item: 'alfajor', id: 'pde_item1' }],
  },

  cabo: {
    name: 'Cabo Polonio',
    music: 'route',
    bg: 'beach',
    tiles: [
      '##########################',
      '#sss,,,,sssss,,,,,ssss~~~#',
      '#sss,,,,sssss,,,,,sssss~~#',
      '#ssssssssLssssssssssRRs~~#',
      '#ssssssssl.ssssssssRRRs~~#',
      '#sss,,,,s=sssss,,,ssss~~~#',
      '=sss,,,,s=sssss,,,ssss~~~#',
      '=sssssssss==========sss~~#',
      '=ssss,,,,,,,ssssss=ss~~~~#',
      '=ssss,,,,,,,ssssss=ssRR~~#',
      '#ssss,,,,,,,ssssss=sRRR~~#',
      '#sssssssssssssss,,,,s~~~~#',
      '#ssRRssssssssss,,,,ss~~~~#',
      '#~~~~~~~~~~~~~~~~~~~~~~~~#',
      '##########################',
    ],
    signs: [],
    exits: { w: { to: 'paloma' } },
    warps: [{ x: 9, y: 4, to: 'faro_cabo', tx: 4, ty: 6 }],
    triggers: [{ x: 5, y: 0, w: 1, h: 15, script: 'scene_cabo', cond: (f) => !f.cabo_clear && !f.ev_cabo_intro }],
    enc: { rate: 0.12, list: [['lobito', 17, 20, 30], ['tortugal', 18, 20, 12], ['mbigua', 17, 19, 20], ['cotorrayo', 17, 19, 18], ['tatu', 17, 19, 20], ['pejerrey', 18, 20, 10], ['hormiguero', 18, 20, 6], ['chimango', 18, 20, 10]] },
    fish: [['franciscana', 18, 20, 30], ['aguaviva', 18, 20, 40], ['anguila', 18, 20, 30]],
    npcs: [
      { x: 2, y: 7, look: 'keeper', id: 'farero_cabo', cond: (f) => !f.cabo_clear, text: ['El Equipo PP se llevó la lámpara del faro.', 'Sin luz, los barcos pueden chocar contra las rocas.'] },
      { x: 12, y: 7, look: 'grunt', dir: 'left', sight: 4, cond: (f) => !f.cabo_clear, trainer: TR('cp_g1', 'Recluta PP', 'Equipo PP', [['zorrigris', 19], ['yararita', 19]], 380, 'Alto. El faro es nuestro.', 'No es posible.', 'La jefa Bruma no será tan fácil.', 'grunt') },
      { x: 18, y: 9, look: 'grunt', dir: 'up', sight: 3, cond: (f) => !f.cabo_clear, trainer: TR('cp_g2', 'Recluta PP', 'Equipo PP', [['cuervon', 20], ['mulitin', 19]], 380, 'Más niebla, menos luz.', 'Me superaste.', 'No tengo más que decir.', 'grunt') },
      { x: 10, y: 4, look: 'bruma', dir: 'left', id: 'bruma', cond: (f) => !f.cabo_clear, script: 'bruma', arrive: (f) => !f.ev_cabo_intro },
      { x: 20, y: 6, look: 'boy', text: ['Acá no hay red eléctrica ni calles asfaltadas.', 'Los lobos marinos descansan al sol sobre las rocas.'] },
      { x: 3, y: 11, look: 'girl', wander: true, text: ['Las dunas se mueven con el viento. El pueblo entero cambia cada año.'] },
    ],
    items: [{ x: 21, y: 1, item: 'ultraesfera', id: 'cp_item1' }],
  },


  quebrada: {
    name: 'Treinta y Tres',
    music: 'route',
    bg: 'canyon',
    tiles: [
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KKK....kkkk......kkkk....KKK',
      'KK...,,,......R......,,,..KK',
      'KK...,,,...........,,,,,..KK',
      'KKK....kkk...##..kkk.....KKK',
      'KKKK......=========.....KKKK',
      'KKKKK..q..=..~~~..=..#..KKKK',
      'KKKK......=..~~~..=.....KKKK',
      'KK...,,,,,=..~b~..=,,,,,..KK',
      'KK...,,,,,....b...=,,,,,..KK',
      'KK...........~b~..=.......KK',
      'K..rrrrr.....~~~..=..CCCCC.K',
      'K..rrrrr.VVVVVVV..=..CCQCC.K',
      'K..HwDwH.VVVeVVV..=..IIDII.K',
      'K....c...yyyDyyy..=....c...K',
      'K....cccccccc=c========c...K',
      'K...........S=.....UUUUU...K',
      'K.....#......=.....ttDtt...K',
      'K............=.............K',
      'KKKKKKKKKKKKK===KKKKKKKKKKKK',
    ],
    doors: ['casa_tyt', 'poli_tyt', 'gym_tyt', 'shop_tyt'],
    signs: ['TREINTA Y TRES\n→ Quebrada de los Cuervos, primer Área Protegida del Uruguay.'],
    exits: {
      s: { to: 'minas' },
      // The real Quebrada de los Cuervos is a valley in the sierras outside the town (map quebrada_cuervos).
      e: { to: 'quebrada_cuervos', req: (f) => !!f[badgeOf('quebrada')], deny: ['El camino a la Quebrada de los Cuervos está cerrado.', 'Hay gente de gris acampando en el valle. No dejan pasar a nadie.'] },
    },
    enc: { rate: 0.13, list: [['cuervon', 26, 29, 25], ['mulitin', 26, 28, 15], ['picaflorin', 27, 29, 12], ['oruga', 27, 29, 15], ['butia', 26, 28, 13], ['gatomontes', 27, 29, 12], ['mulitron', 29, 30, 8], ['curupi', 27, 29, 6], ['sapo', 27, 29, 6], ['ciempies', 27, 29, 6]] },
    fish: [['camalote', 26, 29, 50], ['anguila', 26, 29, 40], ['pejerrey', 26, 28, 10]],
    npcs: [
      { x: 7, y: 9, look: 'gaucho', dir: 'right', sight: 4, trainer: TR('qb_a', 'Doña Ofelia', 'Paisana', [['gatomontes', 28], ['venadalto', 29]], 560, 'En la Quebrada se combate con respeto.', 'Bien jugado.', 'Don Aparicio es duro como la piedra de la quebrada.', 'gaucho') },
      { x: 22, y: 9, look: 'boy', text: ['En el fondo de la quebrada hay un arroyo.', 'Los cuervos de cabeza roja vuelan en círculos por arriba.'] },
      { x: 4, y: 18, look: 'girl', wander: true, text: ['Treinta y Tres se llama así por los 33 Orientales.', 'Acá la historia está en cada rincón.'] },
    ],
    items: [{ x: 3, y: 2, item: 'ultraesfera', id: 'qb_item1' }],
  },
  // The real Quebrada de los Cuervos: a valley between the sierras of Treinta y Tres with the arroyo Yerbal in the middle.
  // Brumario climbs it to trap the Cardenal Azul; the road on to Lascano stays closed until the valley is clear.
  quebrada_cuervos: {
    name: 'Quebrada de los Cuervos',
    music: 'route',
    bg: 'canyon',
    tiles: [
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KKKKKKKR.....,.....RKKKϠϠKKKKK',
      'KKKKKK...............KK~~KKKKK',
      'KKKKK...,,,......,,,..K~~KKKKK',
      'KKKKK..R...........R..K~~KKKKK',
      'KKKKKK......===.......K~~KKKKK',
      'KKKKKKKKKKK...=..KKKKKK~~KKKKK',
      'KKKKKKKKKKK...=..KKKKKK~~KKKKK',
      'KKK......,,,..=..,,,..K~~KKKKK',
      'KKK.R....,,,..=..,,,..K~~KKKKK',
      'KKK.....=======.......K~~KKKKK',
      'KKK.....=....R.....R..K~~KKKKK',
      'KKKKK...=...KKKKKKKKKKK~~KKKKK',
      'KKKKK...=...KKKKKKKKKKK~~KKKKK',
      'KKK.,,,.=.,,,..........~~...KK',
      'KKK.,,,.==============bbbb=.KK',
      'KKK......,,,.....R.....~~.=.KK',
      'KKKKKKKKKKKKKKKKKKKKKKK~~.=,KK',
      'KKKKKKKKKKKKKKKKKKKKKKK~~,=,KK',
      'KKKKKKKKKKKKKKKKKKKKKKK~~,=,KK',
      'KKKKKKKKKKKKKKKKKKKKKKK~~.=.KK',
      'KKKKKKKKKKKKKKKKKKKKKKK~~.=.KK',
      'KKKKKKKKKKKKKKKKKKKKKKK~~R=.KK',
      'KKKKKKKKKKKKKKKKKKKKKKK~~.=,KK',
      'KKKKKKKKKKKKKKKKKKKKKKK~~,=,KK',
      'KK.....,,,,......R.....~~.=.KK',
      'KK.R...,,,,............~~.=.KK',
      'KK.........,,,,....R...~~.=.KK',
      'KK....R....,,,,........~~.=.KK',
      'KK.....................~~.=.KK',
      'KK....,,,..............~~.=.KK',
      '======================bbbb=.KK',
      'KK....,,,.....R........~~...KK',
      'KK..........,,,,.......~~.R.KK',
      'KKKKKKKKKKKKKKKKKKKKKKK~~KKKKK',
      'KKKKKKKKKKKKKKKKKKKKKKK~~KKKKK',
    ],
    signs: [],
    exits: { w: { to: 'quebrada' } },
    triggers: [{ x: 25, y: 18, w: 3, h: 1, script: 'scene_qb_ayudante', cond: (f) => !f.ev_qb_ayudante && !f.quebrada_clear }],
    enc: { rate: 0.13, list: [['cuervon', 35, 38, 30], ['gatomontes', 35, 38, 20], ['venadalto', 36, 39, 15], ['mulitron', 36, 39, 15]] },
    fish: [['camalote', 35, 38, 50], ['anguila', 35, 38, 50]],
    npcs: [
      { x: 3, y: 30, look: 'biologo', dir: 'right', text: ['Por el fondo de la quebrada corre el arroyo Yerbal.', 'Los cuervos de cabeza roja hacen nido en los paredones. Este año casi no se ven.'] },
      { x: 12, y: 29, look: 'girl', dir: 'down', sight: 3, trainer: TR('qb_av', 'Valeria', 'Observadora de aves', [['picaflorin', 36], ['cuervon', 37]], 700, 'Subo todos los años a contar cuervos. Hoy conté tres.', 'Me ganaste limpio.', 'Arriba se ve una luz azul entre la niebla. No sé qué es.', 'girl') },
      { x: 21, y: 30, look: 'grunt', dir: 'down', sight: 2, cond: (f) => !f.quebrada_clear, trainer: TR('qb_g1', 'Recluta PP', 'Equipo PP', [['zorromonte', 37], ['yararita', 36]], 740, 'El valle está cerrado. Órdenes de Brumario.', 'No.', 'Arriba ya tenemos lo que vinimos a buscar.', 'grunt') },
      { x: 27, y: 20, look: 'grunt', dir: 'left', sight: 2, cond: (f) => !f.quebrada_clear, trainer: TR('qb_g2', 'Recluta PP', 'Equipo PP', [['cuervon', 37], ['mulitron', 37]], 740, 'Más niebla para todos.', 'Me superaste.', 'Las máquinas no se apagan solas.', 'grunt') },
      { x: 26, y: 16, look: 'biologo', dir: 'down', id: 'ayudante_qb', name: 'Martín', arrive: true, cond: (f) => !f.ev_qb_ayudante },
      { x: 9, y: 13, look: 'grunt', dir: 'left', sight: 3, cond: (f) => !f.quebrada_clear, trainer: TR('qb_g3', 'Recluta PP', 'Equipo PP', [['yarara', 38], ['cuervon', 37]], 760, 'Ese pájaro vale más que todo Treinta y Tres.', 'Qué problema.', 'Brumario no va a soltarlo.', 'grunt') },
      { x: 15, y: 7, look: 'grunt', dir: 'left', sight: 2, cond: (f) => !f.quebrada_clear, trainer: TR('qb_g4', 'Recluta PP', 'Equipo PP', [['zorromonte', 38], ['yarara', 38]], 760, 'Nadie sube. El jefe está trabajando.', 'Informo que perdí.', 'Hacé lo que quieras, ya es tarde.', 'grunt') },
      { x: 14, y: 3, look: 'brumario', dir: 'down', id: 'brumario', cond: (f) => !f.quebrada_clear, script: 'brumario' },
      { x: 14, y: 1, look: 'animal:pamperon', dir: 'down', id: 'cardenal_qb', cond: (f) => !f.quebrada_clear, text: ['Un pájaro azul enorme, quieto entre dos máquinas.', 'La niebla le pesa en las alas. Chispea, pero no puede levantar vuelo.'] },
      { x: 12, y: 2, look: 'machine', dir: 'down', id: 'maq_qb1', cond: (f) => !f.quebrada_clear, text: ['Una máquina de niebla del PP. Larga un humo gris hacia el pájaro.'] },
      { x: 16, y: 2, look: 'machine', dir: 'down', id: 'maq_qb2', cond: (f) => !f.quebrada_clear, text: ['Una máquina de niebla del PP. Larga un humo gris hacia el pájaro.'] },
      { x: 14, y: 8, look: 'prof', dir: 'up', id: 'tabarez_qb', arrive: true, cond: (f) => !f.quebrada_clear },
    ],
    items: [{ x: 3, y: 8, item: 'ultraesfera', id: 'qbc_item1' }, { x: 27, y: 32, item: 'mate_dulce', id: 'qbc_item2' }],
    // After the Liga, once the PP relays are off and Brumario steps aside (mini story `cardenal`), the Cardenal comes back to
    // rest where it was freed; the feather Tabárez gave you is the sign.
    legend: { x: 14, y: 1, species: 'pamperon', level: 70, flag: 'caught_pamperon', cond: (f) => !!(f.champion && f.got_pluma && f.ev_ms_cardenal_3), text: ['La Pluma Azul se pone tibia en tu bolsillo y vuelve a chispear.', 'Un viento helado baja desde el cielo. El Cardenal Azul se posa en el nido y te mira.'] },
  },
  // ------------------------------------------------------------ localidades (sin gimnasio)
  rosario: {
    name: 'Rosario',
    music: 'town',
    bg: 'field',
    locality: true,
    tiles: [
      '##########################',
      '#..f.,,,,,,....f.......q.#',
      '#..UUUUU...,,,,..uuuuu...#',
      '#..UUUUU...,,,,..uuuuu...#',
      '#..ttDtt.........HwDwH...#',
      '#....c.............c.....#',
      '#....c....S........c.....#',
      'cccccccccccccccccccccccccc',
      '#...............f........#',
      '#..,,,,,,.....~~~~.......#',
      '#..,,,,,,.....~~~~..,,,,.#',
      '#..,,,,,,.....~~~~..,,,,.#',
      '#.q...............f......#',
      '#........F..F.......q....#',
      '##########################',
    ],
    doors: ['shop_ros', 'casa_ros'],
    signs: ['ROSARIO\nLocalidad del departamento de Colonia. Pueblo de paso en el camino al centro del país.'],
    exits: { w: { to: 'ruta1' }, e: { to: 'montevideo' } },
    enc: { rate: 0.1, list: [['tuco', 6, 8, 16], ['gaviota', 6, 8, 16], ['tatu', 7, 9, 14], ['chimango', 7, 9, 14], ['hormiga', 6, 8, 14], ['yacarito', 7, 9, 12], ['lobito', 7, 9, 10], ['cascarudo', 7, 9, 10]] },
    fish: [['pejerrey', 6, 9, 60], ['camalote', 6, 8, 30], ['aguaviva', 7, 9, 10]],
    npcs: [
      { x: 8, y: 8, look: 'boy', dir: 'right', sight: 4, trainer: TR('ros_a', 'Beto', 'Pescador', [['pejerrey', 7], ['sapo', 7]], 160, 'Hoy no pican. Mejor combatamos.', 'Me ganaste.', 'Con una caña de pescar vas a poder sacar criaturas del agua.', 'boy') },
      { x: 22, y: 6, look: 'girl', dir: 'down', sight: 3, trainer: TR('ros_b', 'Clara', 'Veterinaria', [['oveja', 8], ['ternero', 8]], 170, 'Cuido a los animales de la zona. Veamos cómo cuidás a los tuyos.', 'Se nota que los tratás bien.', 'En una casa del puerto de Colonia regalan un mapa de todo el país.', 'girl') },
      { x: 12, y: 8, look: 'oldman', text: ['Rosario es un pueblo de paso, pero bien tranquilo.', 'Si te cansás, comprá mate en el almacén.'] },
      { x: 4, y: 6, look: 'gaucho', wander: true, text: ['Acá se cría ganado de todos los tipos. Cada criatura tiene su lugar en el campo.'] },
    ],
    items: [{ x: 22, y: 1, item: 'mate', id: 'ros_item1' }],
  },

  piriapolis: {
    name: 'Piriápolis',
    music: 'town',
    bg: 'beach',
    locality: true,
    tiles: [
      '############################',
      '#uuuuu..,,,,,.....uuuuu....#',
      '#uuuuu..,,,,,.....uuuuu.f..#',
      '#HwDwH...,,,,.....HwDwH...%#',
      '#........f..........c....%.#',
      '#..UUUUU............c..S..%#',
      '#..UUUUU............c......#',
      '#..ttDtt............c......#',
      '============================',
      '#.....................,,,..#',
      '#ssssssssssssssssssssssssss#',
      '#ssssssssssssssssssssssssss#',
      '#~~~~~~~~~~~~~~~~~~~~~~~~~~#',
      '#~~~~~~~~~~~sss~~~~~~~~~~~~#',
      '############################',
    ],
    doors: [{ to: 'obs_1', req: 'quebrada_clear', deny: ['El viejo Observatorio del Cerro tiene la puerta clausurada con candados.', 'Un cartel dice: "Cerrado por seguridad. Proyecto Pampero".'] }, 'casa_pir', 'shop_pir'],
    signs: ['PIRIÁPOLIS\nBalneario fundado a principios del siglo XX. Al fondo se ve el Cerro San Antonio.'],
    exits: { e: { to: 'punta' } },
    enc: { rate: 0.1, list: [['pejerrey', 12, 14, 14], ['gaviota', 12, 14, 12], ['avispa', 12, 14, 14], ['chimango', 13, 15, 10], ['murcielago', 12, 14, 12], ['tatu', 12, 14, 12], ['carpintero', 13, 15, 12], ['tuco', 13, 15, 10]] },
    fish: [['pejerrey', 12, 15, 50], ['aguaviva', 12, 15, 30], ['anguila', 13, 15, 20]],
    npcs: [
      { x: 14, y: 9, look: 'swimmer', dir: 'down', sight: 3, trainer: TR('pir_a', 'Mauro', 'Guardavidas', [['gaviota', 13], ['aguaviva', 13]], 260, 'Estoy de guardia, pero un combate no le hace mal a nadie.', 'Buen combate.', 'Cuidado con las aguavivas: dejan ronchas.', 'swimmer') },
      { x: 10, y: 6, look: 'girl', dir: 'right', sight: 4, trainer: TR('pir_b', 'Elena', 'Turista', [['flamenco', 14]], 280, 'Vine a ver el atardecer y encontré un rival.', 'Qué lástima.', 'Dicen que en La Paloma las olas son excelentes.', 'girl') },
      { x: 24, y: 4, look: 'oldman', wander: true, text: ['Desde la cima del cerro se ve toda la costa.', 'El mar acá es más calmo que en Maldonado.'] },
      { x: 6, y: 9, look: 'boy', text: ['Mi abuelo dice que en el mar de Piriápolis se ven toninas en verano.'] },
    ],
    items: [{ x: 15, y: 2, item: 'superesfera', id: 'pir_item1' }],
  },

  paloma: {
    name: 'La Paloma',
    music: 'town',
    bg: 'beach',
    locality: true,
    tiles: [
      '############################',
      '#sss,,,,sssssssssss,,,,ssss#',
      '#ssssssssssssLsssssssssssss#',
      '#sssssssssssslsssssssssssss#',
      '#..UUUUU...........vvvvv...#',
      '#..UUUUU...........vvvvv...#',
      '#..ttDtt...........HwDwH...#',
      '#....c...............c.....#',
      '============================',
      '#........S.................#',
      '#ss,,,,,,sssssssssssss,,,,s#',
      '#ssssssssssssssssssssssssss#',
      '#~~~~~~~~~~~~~~~~~~~~~~~~~~#',
      '#~~~~~~~~~~~~~~~~~~sss~~~~~#',
      '############################',
    ],
    doors: ['shop_pal', 'casa_pal'],
    signs: ['LA PALOMA\nBalneario del departamento de Rocha. Faro de 1874 sobre la Punta del Diablo, más al este.'],
    exits: { w: { to: 'punta' }, e: { to: 'cabo' } },
    enc: { rate: 0.1, list: [['tatu', 16, 18, 14], ['pejerrey', 16, 18, 12], ['garza', 16, 18, 14], ['chimango', 17, 19, 10], ['hormiguero', 17, 19, 10], ['tuco', 16, 18, 12], ['gaviota', 16, 18, 14], ['cangrejo', 16, 18, 14]] },
    fish: [['pejerrey', 16, 19, 40], ['aguaviva', 16, 19, 30], ['franciscana', 17, 19, 15], ['anguila', 17, 19, 15]],
    npcs: [
      { x: 12, y: 9, look: 'swimmer', dir: 'down', sight: 3, trainer: TR('pal_a', 'Gonzalo', 'Surfista', [['gaviota', 17], ['cangrejo', 17]], 340, 'Las olas están perfectas. Después de este combate, voy al agua.', 'Me revolcaste.', 'La corriente de Rocha es fuerte. Cuidado al meterse.', 'swimmer') },
      { x: 22, y: 9, look: 'girl', dir: 'left', sight: 4, trainer: TR('pal_b', 'Lorena', 'Pescadora', [['garza', 18], ['pejerrey', 17]], 360, 'Si pescás tan bien como peleás, te va a ir de maravilla.', 'Pescás mejor que yo.', 'Las toninas se acercan cuando hay cardumen.', 'girl') },
      { x: 14, y: 7, look: 'oldman', text: ['El faro de La Paloma guía a los barcos desde hace casi siglo y medio.'] },
      { x: 26, y: 8, look: 'gaucho', dir: 'left', text: ['Más al este, en Cabo Polonio, no hay luz eléctrica.', 'Se vive con velas y con lo que da el mar.'] },
    ],
    items: [{ x: 25, y: 1, item: 'mate_dulce', id: 'pal_item1' }],
  },

  minas: {
    name: 'Minas',
    music: 'town',
    bg: 'canyon',
    locality: true,
    tiles: [
      '###########...############',
      '#KKKKK......=.......KKKKK#',
      '#KKKKK......=.......KKKKK#',
      '#KKKKK,,,,..=...q.....KKK#',
      '#KKK..,,,,..=............#',
      '......,,,,..=..,,,,,.....#',
      '#...........=..,,,,,.....#',
      '#...f.......=..,,,,,..f..#',
      '#..........S=............#',
      '#........====.....F......#',
      '#..UUUUU.=............q..#',
      '#..UUUUU.=.....oooooWWWWW#',
      '#..ttDtt.=.....oooooWWWWW#',
      '#....c...=.....HwDwHHwDwH#',
      '#....c...=.......c...%.%.#',
      '#....cccccccccccccc..%%%.#',
      '#..f.....=..........q....#',
      '######.......#############',
    ],
    doors: ['poli_min', 'shop_min', 'casa_min', { to: 'pp_1', req: (f) => f.quebrada_clear && f[badgeOf('punta')], deny: 'La puerta de la fábrica está sellada con candados. Hay mucha niebla en las sierras, y alguien adentro. Primero hay que despejar la niebla del este.' }],
    signs: ['MINAS\nCapital del departamento de Lavalleja. Entre sierras, cerros y el agua más pura del país.'],
    exits: { n: { to: 'quebrada' }, w: { to: 'durazno', req: 'badge3', deny: 'Un camino de ceniza baja hacia el oeste. El aire quema: todavía no estás listo para ese calor.' } },
    enc: { rate: 0.1, list: [['tatadios', 24, 26, 14], ['pararrayo', 25, 27, 10], ['cuchilla', 25, 27, 10], ['cerro', 25, 27, 10], ['pombero', 25, 27, 8], ['lobomarino', 26, 27, 6], ['gatomontes', 24, 26, 14], ['cotorrayo', 24, 26, 14], ['criollo', 25, 27, 6], ['candil', 25, 27, 6], ['tapir', 25, 27, 6], ['fosil', 25, 27, 6], ['guijarro', 24, 26, 8], ['geoda', 25, 27, 8], ['arenisca', 25, 27, 8]] },
    npcs: [
      { x: 7, y: 9, look: 'boy', dir: 'right', sight: 4, trainer: TR('min_a', 'Ramiro', 'Serrano', [['tatadios', 25], ['cerro', 26]], 520, 'Crecí entre estas sierras. Las conozco mejor que nadie.', 'Se nota que estás hecho para el camino.', 'Más adelante está la Quebrada de los Cuervos. El aire es distinto.', 'boy') },
      { x: 18, y: 6, look: 'girl', dir: 'left', sight: 3, trainer: TR('min_b', 'Marina', 'Guía de sierra', [['cuchilla', 26], ['pararrayo', 26]], 540, 'Si querés subir al cerro, antes demostrame que podés.', 'Podés subir.', 'La Virgen del Verdún se ve desde muchos puntos de la ciudad.', 'girl') },
      { x: 14, y: 16, look: 'oldman', text: ['Minas es famosa por el agua de manantial y los cerros.', 'Dicen que en las noches de luna llena aparece un felino enorme en las sierras.'] },
      { x: 18, y: 14, look: 'oldman', cond: (f) => !f.pp_clear, text: ['En la vieja fábrica del este se mueve gente de gris, y de noche se oyen máquinas.', 'Un zarzal tapa la entrada. Con un machete se podría pasar.'] },
      { x: 21, y: 10, look: 'gaucho', wander: true, text: ['Mi abuelo contaba que el yaguareté vivió por acá, antes de que se lo creyera extinto.'] },
    ],
    items: [{ x: 23, y: 5, item: 'alfajor', id: 'min_item1' }],
    legend: { x: 21, y: 4, species: 'yaguarete', level: 50, flag: 'caught_yaguarete', cond: (f) => !!f.ev_ms_yaguarete_4, text: ['La sierra está en silencio. Ni un grillo.', 'Entre los cerros, unos ojos dorados te observan. El Yaguareté baja de las piedras sin hacer ruido.'] },
  },
};

// ---------------------------------------------------------------- INTERIORS
const BASE_INTERIOR: Record<string, MapDef> = {
  casa_jugador: room(HOUSE, {
    name: 'Tu casa',
    heal: true,
    npcs: [{ x: 4, y: 2, look: 'mom', dir: 'down', script: 'mom' }],
  }),
  casa_rival: room(HOUSE, {
    name: 'Casa de {rival}',
    npcs: [
      { x: 6, y: 4, look: 'girl', dir: 'left', name: 'Magdalena', script: 'rival_sister' },
      { x: 1, y: 2, look: 'rival', dir: 'down', cond: (f) => f.champion, text: ['Campeón. Volví a casa a entrenar.', 'La próxima vez en el Centenario te gano yo.'] },
    ],
  }),
  lab: room([
    'xBBBԽxXxԼBBB',
    'ԵiiiiiiiiiՏՍ',
    'iiiiiiiiiiPi',
    'iiiiTTTiiiii',
    'iiiiiiiiiiii',
    'BBiiiiiiiiBB',
    'Ղiiiiiiiiiii',
    'NiiiiiiiiiiN',
    'iiiiimmiiiii',
  ], {
    name: 'Laboratorio Tabárez',
    npcs: [
      { x: 5, y: 2, look: 'prof', dir: 'down', id: 'prof', script: 'prof' },
      { x: 4, y: 3, look: 'ball', species: 'ceibito', cond: (f) => !f.has_starter, script: 'starter' },
      { x: 5, y: 3, look: 'ball', species: 'tejuchispa', cond: (f) => !f.has_starter, script: 'starter' },
      { x: 6, y: 3, look: 'ball', species: 'carpinchito', cond: (f) => !f.has_starter, script: 'starter' },
      { x: 9, y: 6, look: 'clerk', dir: 'left', id: 'gonzalo_lab', name: 'Gonzalo', text: ['Soy Gonzalo, ayudante del Maestro Tabárez.', 'Estudiamos cómo las criaturas se adaptan al clima del Río de la Plata.'] },
      { x: 2, y: 6, look: 'biologo', dir: 'right', name: 'Martín', text: ['Soy Martín, ayudante del Maestro Tabárez.', 'Medimos el viento del Río de la Plata. El Maestro dice que el pampero tiene un ciclo, como si alguien lo trajera.'] },
      { x: 7, y: 1, look: 'rival', dir: 'down', id: 'rival_lab', name: '{rival}', text: 'Que miras bobeta', cond: (f) => !f.rival1 },
      // Almada comes back to work with his old teacher once he leaves the PP; Paolo helps his uncle after the Liga
      { x: 8, y: 4, look: 'biologo', dir: 'left', name: 'Almada', cond: (f) => !!f.obs_clear, text: ['Soy Almada. Fui alumno del Maestro, me fui con Díaz y volví con el registro bajo el brazo.', 'El Maestro no me preguntó nada. Me señaló los instrumentos y dijo: "Hay viento para medir".', 'Si ves sierras donde de noche no canta ni un grillo, avisame. Tengo una medición que no logro explicar.'] },
      { x: 3, y: 4, look: 'rival', dir: 'right', name: '{rival}', cond: (f) => !!f.champion, script: 'rival_lab_post' },
    ],
  }),
  casa_mvd: room(HOUSE, {
    name: 'Casa en Montevideo',
    npcs: [
      { x: 6, y: 3, look: 'oldman', dir: 'left', text: ['El candombe nació en los barrios Sur y Palermo.', 'Cuando suenan los tambores, hasta las criaturas siguen el ritmo.', 'Existe un movimiento llamado Danza Candombe que sube Ataque y Velocidad.'] },
      { x: 2, y: 5, look: 'girl', script: 'gift_garrapinada' },
    ],
  }),
  casa_tyt: room(HOUSE, {
    name: 'Casa en Treinta y Tres',
    npcs: [{ x: 6, y: 3, look: 'gaucho', dir: 'left', text: ['Los Treinta y Tres Orientales cruzaron el río en 1825.', 'Coraje como ese se llama "garra charrúa".'] }],
  }),
  faro_cabo: room([
    'xԽxXXxԾx',
    'iiiiiiii',
    'ԷiԹTiiNi',
    'iiiiiiii',
    'NiiiiiiԶ',
    'iiiiiiii',
    'iiiimmii',
  ], {
    name: 'Faro de Cabo Polonio',
    exitTo: { map: 'cabo', x: 9, y: 5 },
    npcs: [{ x: 5, y: 1, look: 'keeper', dir: 'down', script: 'keeper' }],
  }),
  // la escalera de la fábrica sube por la derecha del medio; arriba se aparece junto a esa bajada
  pp_1: room([
    'xxxxXxxxӺXxx',
    'iPiiiiiiAiii',
    'iNiiiiiiAiNi',
    'iiiTTiiPiiii',
    'iiiiiiiiiiii',
    'iPiiiiiiiiNi',
    'iiiTTiiiiiii',
    'iiiiiiiiiiii',
    'iiiiimmiiiii',
  ], {
    name: 'Fábrica abandonada',
    music: 'cave',
    warps: [{ x: 8, y: 0, to: 'pp_2', tx: 8, ty: 6 }],
    npcs: [
      { x: 2, y: 4, look: 'grunt', dir: 'right', sight: 4, trainer: TR('pp_g1', 'Recluta PP', 'Equipo PP', [['yarara', 31], ['cuervon', 31]], 520, 'Esta fábrica es propiedad privada.', 'Qué mala suerte.', 'Garúa está arriba. No la subestimes.', 'grunt') },
      { x: 8, y: 6, look: 'grunt', dir: 'left', sight: 4, trainer: TR('pp_g2', 'Recluta PP', 'Equipo PP', [['zorromonte', 32], ['pombero', 32]], 540, 'Las máquinas no se tocan.', 'Las apagaste todas…', 'Subí por la escalera del fondo.', 'grunt') },
      { x: 6, y: 2, look: 'grunt', dir: 'down', sight: 3, trainer: TR('pp_g3', 'Recluta PP', 'Equipo PP', [['lobomarino', 33], ['yarara', 33]], 560, 'Alto. Nadie pasa de este piso.', 'Está bien, pasá.', 'Soy de los que quedaron después de Brumario.', 'grunt') },
      { x: 10, y: 1, look: 'grunt', dir: 'left', sight: 3, trainer: TR('pp_g4', 'Recluta PP', 'Equipo PP', [['caudillo', 34], ['cuervon', 34]], 600, 'Me dieron la orden de vigilar la escalera.', 'Subí, nomás.', 'Garúa cree que puede controlar el clima del país.', 'grunt') },
    ],
  }),
  pp_2: room([
    'xxxxXxxxxXxx',
    'iiiiiiiiiiii',
    'iPPiiiiiiPPi',
    'iiiiiiiiiiii',
    'iiiiAAAAiiii',
    'iiiiAAAAiiii',
    'NiiiiiiiiiiN',
    'iiiiiiiimmii',
  ], {
    name: 'Fábrica: sala de máquinas',
    music: 'cave',
    exitTo: { map: 'pp_1', x: 8, y: 1 },
    npcs: [
      { x: 5, y: 3, look: 'garua', dir: 'down', id: 'garua', cond: (f) => !f.pp_clear, script: 'garua' },
      { x: 3, y: 6, look: 'obrero', dir: 'up', id: 'obrero_fab', arrive: true },
    ],
    triggers: [{ x: 0, y: 5, w: 12, h: 1, script: 'scene_garua', cond: (f) => !f.pp_clear && !f.ev_garua_intro }],
  }),
  shop_min: shop('Almacén de Minas', ['superesfera', 'ultraesfera', 'mate_dulce', 'dulce_de_leche', 'alfajor', 'torta_frita', 'chivito', 'refuerzo_ataque', 'refuerzo_defensa', 'refuerzo_especial', 'refuerzo_velocidad', 'piedra_agata', 'piedra_amatista', 'piedra_basalto', 'mt_parrillada', 'mt_tormenta_ceibo', 'mt_punio_gaucho']),
  casa_ros: room(HOUSE, {
    name: 'Casa en Rosario',
    npcs: [{ x: 6, y: 3, look: 'oldman', dir: 'left', script: 'gift_ros' }],
  }),
  casa_pir: room(HOUSE, {
    name: 'Casa en Piriápolis',
    npcs: [{ x: 6, y: 3, look: 'girl', dir: 'left', script: 'gift_pir' }],
  }),
  casa_pal: room(HOUSE, {
    name: 'Guardería de La Paloma',
    npcs: [{ x: 6, y: 3, look: 'swimmer', dir: 'left', script: 'gift_pal' }, { x: 2, y: 2, look: 'oldman', dir: 'down', script: 'guarderia' }],
  }),
  shop_dur: shop('Almacén de Durazno', ['superesfera', 'ultraesfera', 'mate_dulce', 'dulce_de_leche', 'alfajor', 'aloe', 'refuerzo_ataque', 'refuerzo_especial', 'piedra_agata', 'mt_parrillada']),
  casa_dur: room(HOUSE, {
    name: 'Casa en Durazno',
    npcs: [{ x: 6, y: 3, look: 'oldman', dir: 'left', script: 'gift_dur' }],
  }),
  casa_min: room(HOUSE, {
    name: 'Casa en Minas',
    npcs: [{ x: 6, y: 3, look: 'gaucho', dir: 'left', script: 'gift_min' }, { x: 3, y: 5, look: 'pescador', dir: 'right', script: 'gift_cana2' }],
  }),
  poli_mvd: poli('Policlínica de Montevideo'),
  poli_min: poli('Policlínica de Minas'),
  poli_pde: poli('Policlínica de Maldonado'),
  casino_pde: room(['xXxXxxXxXx', 'BBiiiiiiBB', 'iiiiiiiiii', 'nnniTTinnn', 'iiiiiiiiii', 'iPiPiiPiPi', 'iiiiiiiiii', 'iiiimmiiii'], {
    name: 'Casino Peninsula',
    theme: 'casino',
    npcs: [
      { x: 1, y: 2, look: 'clerk', dir: 'down', script: 'casino_cashier' },
      { x: 8, y: 2, look: 'clerk', dir: 'down', script: 'casino_prizes' },
      ...[1, 3, 8].map((x) => ({ x, y: 5, look: null, script: 'casino_slots' })),
      { x: 6, y: 5, look: null, text: ['La máquina está ocupada: el señor de al lado la está usando.'] },
      { x: 6, y: 6, look: 'turista', dir: 'up', text: ['Tres líneas, las diagonales y un poco de suerte.', 'Hace rato que me debe un Siete. No me muevo de esta máquina.'] },
      { x: 4, y: 4, look: 'oldman', wander: true, text: ['Siete años sin ganar un Siete. Hoy es mi día.'] },
    ],
  }),
  poli_tyt: poli('Policlínica de Treinta y Tres'),
  shop_mvd: shop('Almacén de Montevideo', ['esfera', 'te_marcela', 'mate', 'ruda', 'linimento', 'aloe', 'despertador', 'repelente']),
  shop_pde: shop('Almacén de Maldonado', ['esfera', 'superesfera', 'te_marcela', 'mate', 'mate_dulce', 'ruda', 'linimento', 'aloe', 'despertador', 'alfajor', 'repelente', 'refuerzo_ataque', 'refuerzo_defensa']),
  shop_tyt: shop('Almacén de Treinta y Tres', ['superesfera', 'ultraesfera', 'mate', 'mate_dulce', 'dulce_de_leche', 'chivito', 'alfajor', 'torta_frita', 'ruda', 'linimento', 'aloe', 'despertador', 'repelente', 'refuerzo_ataque', 'refuerzo_defensa', 'refuerzo_especial', 'refuerzo_velocidad', 'piedra_agata', 'piedra_amatista', 'piedra_basalto', 'mt_terremoto', 'mt_zumbido']),
  gym_mvd: room(GYM, {
    name: 'Palacio de la Luz (UTE)',
    theme: 'gym_elec',
    npcs: [
      { x: 5, y: 2, look: 'leader_ute', dir: 'down', script: 'leader', leader: 'ute' },
      { x: 8, y: 6, look: 'boy', dir: 'left', sight: 4, trainer: TR('g1_a', 'Nico', 'Electricista', [['luciernito', 8], ['nimbo', 8]], 200, 'Trabajo en la usina de UTE.', 'Se cortó la luz.', 'La presidenta Sofía usa tipo Eléctrico. ¿Tenés algo de tipo Tierra?', 'boy') },
      { x: 3, y: 9, look: 'girl', dir: 'right', sight: 4, trainer: TR('g1_b', 'Flor', 'Técnica de UTE', [['cotorrayo', 9]], 220, 'Mido cada kilovatio de la ciudad.', 'Corto circuito.', 'Sofía es muy buena. Suerte.', 'girl') },
      { x: 6, y: 10, look: 'oldman', dir: 'down', text: ['Bienvenido al Palacio de la Luz, sede de UTE.', 'La presidenta Sofía usa criaturas de tipo Eléctrico.', 'Las de tipo Tierra no reciben daño eléctrico.'] },
    ],
  }),
  gym_pde: room(GYM, {
    name: 'Planta de OSE (Maldonado)',
    theme: 'gym_agua',
    npcs: [
      { x: 5, y: 2, look: 'leader_ose', dir: 'down', script: 'leader', leader: 'ose' },
      { x: 8, y: 6, look: 'swimmer', dir: 'left', sight: 4, trainer: TR('g2_a', 'Bruno', 'Operario de OSE', [['lobito', 14], ['lobito', 14]], 340, 'Cuido que el agua llegue limpia a cada canilla.', 'Se me rompió la cañería.', 'Lucía conoce cada cañería del país.', 'swimmer') },
      { x: 3, y: 9, look: 'girl', dir: 'right', sight: 4, trainer: TR('g2_b', 'Romina', 'Técnica de OSE', [['mbigua', 15]], 360, 'Analizo el agua todos los días.', 'Perdí.', 'Las criaturas de tipo Planta o Eléctrico le hacen daño al agua.', 'girl') },
      { x: 6, y: 10, look: 'oldman', dir: 'down', text: ['Planta de OSE de Maldonado.', 'Lucía usa tipo Agua. Planta y Eléctrico tienen ventaja.'] },
    ],
  }),
  gym_tyt: room(GYM, {
    name: 'Gimnasio de Treinta y Tres',
    theme: 'gym_roca',
    npcs: [
      { x: 5, y: 2, look: 'leader_lavalleja', dir: 'down', script: 'leader', leader: 'lavalleja' },
      { x: 8, y: 6, look: 'gaucho', dir: 'left', sight: 4, trainer: TR('g3_a', 'Peón Ramiro', 'Peón', [['mulitin', 24], ['hornerazo', 24]], 540, 'La piedra no se quiebra.', 'Se quebró.', 'El agua y la planta le hacen daño a la roca.', 'gaucho') },
      { x: 3, y: 9, look: 'boy', dir: 'right', sight: 4, trainer: TR('g3_b', 'Tropero Lalo', 'Tropero', [['nanduro', 25]], 560, 'Ninguna tropa me detiene.', 'Perdí.', 'El general Lavalleja combate desde antes de que vos nacieras.', 'boy') },
      { x: 6, y: 10, look: 'oldman', dir: 'down', text: ['Gimnasio de Treinta y Tres.', 'El general Lavalleja usa tipo Roca y Tierra. Agua y Planta son tus mejores aliados.'] },
    ],
  }),
  estadio: room([
    'ZZZZZzzZZZZZ',
    'ZYYYYYYYYYYZ',
    'ZYYYYAAYYYYZ',
    'ZYYYYAAYYYYZ',
    'ZZZZZAAZZZZZ',
    'ZZZZZAAZZZZZ',
    'ZZZZZAAZZZZZ',
    'ZZZZZAAZZZZZ',
    'ZYYYYAAYYYYZ',
    'ZNYYYAAYYYNZ',
    'ZYYYYAAYYYYZ',
    'ZYYYYYYYYYYZ',
    'YYYYYmmYYYYY',
  ], {
    name: 'Estadio Centenario: la final',
    music: 'title',
    exitTo: { map: 'liga_4', x: 5, y: 1 },
    npcs: [
      { x: 5, y: 2, look: 'champion', dir: 'down', script: 'champion' },
      { x: 5, y: 7, look: 'rival', dir: 'down', id: 'rival_final', cond: (f) => !f.rival4, script: 'rival_final' },
      { x: 6, y: 7, look: 'cop', dir: 'down', cond: (f) => !f.rival4, text: ['Primero tenés que vencer a {rival}.'] },
      { x: 2, y: 10, look: 'nurse', dir: 'right', script: 'nurse' },
      { x: 9, y: 10, look: 'vendedor', dir: 'left', script: 'shop', stock: ['ultraesfera', 'mate_dulce', 'dulce_de_leche', 'chivito', 'alfajor', 'torta_frita'] },
      { x: 9, y: 8, look: 'clerk', dir: 'down', cond: (f) => !!f.champion, script: 'copa_centenario', name: 'Comisionado de la Copa' },
    ],
  }),
};

import { ACT2_OUTDOOR, ACT2_INTERIOR } from './maps-act2.ts';
import { RADIO } from './radio.ts';
import { ADUANA } from './aduana.ts';
import { TORRE } from './torre.ts';
import { PALACIO } from './palacio.ts';
import { SAFARI_MAPS, SAFARI_GATE_MAP } from './safari.ts';
import { SPECIES, STARTERS } from './species.ts';
import { MAP_BIOME, BIOMES } from './atlas.ts';
import { ROUTE_OUTDOOR, ROUTE_INTERIOR, rewire, tuneGymTrainer } from './maps-route.ts';
import { CHAIN, STOPS, GYM_STOPS, mapBand, STOP_INDEX, stopBand, gymAce, badgeOf, openFlag } from './route.ts';
import { fitDown, fitSpecies } from './levels.ts';
import { fitToMap, wildList, teamOf, rng, block, keepsGeneration } from './map-gen.ts';
import { guideMap, tidyMap, terraceMap, plateauMap, openMap, grassBlocks, offCliffs, townMap } from './guide.ts';
import { CITY_SETS } from '../gfx/tiles.ts';
import { signRoute, signCity } from './signs.ts';
import { LEADERS } from './story.ts';
import { mazeMap } from './maze.ts';
import { addRouteStory } from './route-stories.ts';
import { flavorRoute, ROUTE_FLAVOR } from './route-flavor.ts';
import { addRumors } from './rumors.ts';
import { CUSTOM } from './custom-content.js';
import { layoutGym } from './gym-layouts.ts';
import { addFrayBentosStory } from './fraybentos.ts';
import { addMuelleStory, clearPierFolk } from './muelle.ts';
import { addCityEvents } from './events.ts';
import { addFavors } from './favors.ts';
import { addMiniStories, addYaguareteCamp } from './mini-stories.ts';
import { addAmistad } from './amistad.ts';
import { addFiesta } from './fiesta.ts';
import { addLeyendas } from './leyendas.ts';
import { SHIP_W, SHIP_H, shipChar } from '../gfx/tiles.ts';
import { WALL_CAPS, TILE_INFO } from '../gfx/tiles.ts';
import { MAP_OVERRIDES } from './map-overrides.js';
import { effectiveOverrides } from './map-probe.ts';
import { varyDoors, setDoorSides } from './door-variety.ts';
import { applyMapEdits, npcKeys, snapAfterEdits, gameExtras, applyGameEdits, type EditedSnap, type GameExtras } from './map-edits.ts';
import { scatterDecor } from './decor.ts';
import { REPRESA_OUTDOOR, REPRESA_INTERIOR } from './represa.ts';

export const OUTDOOR: Record<string, MapDef> = { ...BASE_OUTDOOR, ...ACT2_OUTDOOR, ...SAFARI_MAPS, ...ROUTE_OUTDOOR, ...REPRESA_OUTDOOR };
export const INTERIOR: Record<string, MapDef> = { ...BASE_INTERIOR, ...ACT2_INTERIOR, ...RADIO, ...ADUANA, ...TORRE, ...PALACIO, ...SAFARI_GATE_MAP, ...ROUTE_INTERIOR, ...REPRESA_INTERIOR };
rewire(OUTDOOR);
export const MAPS: Record<string, MapDef> = { ...OUTDOOR, ...INTERIOR };
import { addMaldonado, addGorritiNet } from './gorriti.ts';
import { addGorritiScene } from './gorriti-scene.ts';
addMaldonado(OUTDOOR, MAPS);

/**
 * Fewer species per zone so the 151 creatures spread over every map. Each wild table keeps its
 * most common species; species left without any table (grass or fishing) are moved to a nearby
 * table with room, preferring one whose biome matches the creature's type, with levels shifted
 * to that table's range.
 */
const MAX_WILD = 4;
const CAP = 6;
(function trimWild() {
  const maps = Object.values(OUTDOOR).filter((m) => m.enc?.list && !m.fullWild);
  const kept = new Map(maps.map((m) => [m, [...m.enc.list].sort((x, y) => y[3] - x[3]).slice(0, MAX_WILD)]));
  const covered = new Set([...maps.flatMap((m) => kept.get(m).map((e) => e[0])), ...Object.values(OUTDOOR).flatMap((m) => (m.fish ?? []).map((e) => e[0]))]);
  const mid = (list) => list.reduce((a, e) => a + (e[1] + e[2]) / 2, 0) / list.length;
  const range = (m) => [Math.min(...m.enc.list.map((e) => e[1])), Math.max(...m.enc.list.map((e) => e[2]))];
  const biomeTypes = (m) => new Set((MAP_BIOME[m.id] ?? []).flatMap((b) => BIOMES[b]?.types ?? []));
  const lost = maps.flatMap((m) => m.enc.list.filter((e) => !covered.has(e[0])).map((e) => [m, e]));
  lost.sort((x, y) => x[1][1] - y[1][1]);
  for (const [from, e] of lost) {
    if (covered.has(e[0])) continue;
    const lvl = (e[1] + e[2]) / 2;
    const types = SPECIES[e[0]].types;
    const score = (m) => Math.abs(mid(m.enc.list) - lvl) + kept.get(m).length * 3 + (types.some((t) => biomeTypes(m).has(t)) ? 0 : 12) + (kept.get(m).length >= CAP ? 100 : 0);
    const target = maps.reduce((best, m) => (score(m) < score(best) ? m : best), from);
    const [lo, hi] = range(target);
    const span = e[2] - e[1];
    const nlo = Math.max(lo, Math.min(hi - span, Math.round(mid(target.enc.list) - span / 2)));
    kept.get(target).push([e[0], nlo, nlo + span, Math.min(e[3], 10)]);
    covered.add(e[0]);
  }
  // Ensure every non-legendary, non-starter base species appears in a biome-appropriate outdoor map.
  const evolved = new Set(Object.values(SPECIES).map((s) => s.evo?.to).filter(Boolean));
  const starters = new Set(STARTERS);
  for (const [key, sp] of Object.entries(SPECIES)) {
    if (sp.legendary || evolved.has(key) || starters.has(key) || covered.has(key)) continue;
    if (sp.types.includes('agua')) continue;
    const score = (m) => kept.get(m).length * 4 + (sp.types.some((t) => biomeTypes(m).has(t)) ? 0 : 12) + (kept.get(m).length >= CAP ? 100 : 0);
    const target = maps.reduce((best, m) => (score(m) < score(best) ? m : best), maps[0]);
    const [lo, hi] = range(target);
    const nlo = Math.max(lo, Math.round(mid(target.enc.list) - 1));
    kept.get(target).push([key, nlo, Math.min(hi, nlo + 2), 10]);
    covered.add(key);
  }
  for (const m of maps) m.enc.list = kept.get(m);
})();

/**
 * Level curve along the story. Each outdoor zone gets the band the player should have by the time
 * they get there (about the ace of the previous gym, never above the next one), so wild creatures
 * and route trainers only ever step up from one zone to the next. Levels written in the maps are
 * rescaled into these bands.
 */
export const ZONE_LEVELS = Object.fromEntries(CHAIN.map((id) => [id, mapBand(id)]));
(function retuneLevels() {
  const scale = (lv, [a, b]: number[], [lo, hi]: number[]) => (b === a ? lo : Math.round(lo + ((lv - a) * (hi - lo)) / (b - a)));
  for (const [id, band] of Object.entries(ZONE_LEVELS) as [string, number[]][]) {
    const m = OUTDOOR[id];
    if (!m || m.fullWild) continue;
    const lists = [m.enc?.list, m.fish].filter(Boolean);
    const all: number[] = lists.flatMap((l: any[]) => l.flatMap((e) => [e[1], e[2]]));
    if (!all.length) continue;
    const old = [Math.min(...all), Math.max(...all)];
    for (const l of lists as any[][]) for (const e of l) { e[1] = scale(e[1], old, band); e[2] = Math.max(e[1], scale(e[2], old, band)); e[0] = fitDown(e[0], e[1]); }
    for (const n of m.npcs ?? []) {
      if (!n.trainer) continue;
      n.trainer.team = n.trainer.team.map(([sp, lv]) => { const n2 = Math.min(band[1] + 2, Math.max(band[0], scale(lv, old, band))); return [fitSpecies(sp, n2), n2]; });
    }
  }
})();

/**
 * Buildings and dungeons were written for the old order of the story. Each belongs to a stop of the route and
 * its trainers are rescaled to that stop's curve: gym trainers sit just under the leader's ace, the rest of the
 * dungeons between the wild band and the ace.
 */
const PLACES = {
  fraybentos: ['gym_frb', 'anglo_1', 'anglo_2', 'anglo_3', 'anglo_4', 'casa_frb_faro', 'ferry_1', 'ferry_2', 'ferry_c1', 'ferry_c2', 'ferry_c3', 'ferry_c4', 'ferry_c5', 'terminal_frb', 'ferry_3', 'ferry_cocina', 'ferry_bodega', 'ferry_deck', 'ferry_cap'],
  paysandu: [],
  salto: ['gym_sal', 'radio_sal', 'radio_sal2', 'radio_sal3', 'radio_sal4', 'represa_ext', 'represa_1', 'represa_2'],
  artigas: ['torre_1', 'torre_2', 'torre_3'],
  rivera: ['gym_riv', 'aduana_riv', 'aduana_riv2', 'safari'],
  tacuarembo: ['gym_tac', 'ciclovia'],
  quebrada: ['gym_tyt', 'quebrada_cuervos'],
  paloma: ['cabo'],
  punta: ['gym_pde'],
  piriapolis: ['obs_1', 'obs_2', 'obs_3'],
  minas: ['pp_1', 'pp_2'],
  melo: ['anima_1', 'anima_2', 'anima_3'],
  durazno: ['gym_dur', 'refineria_dur'],
  montevideo: ['gym_mvd', 'palacio', 'palacio_2', 'palacio_3', 'palacio_4'],
  trinidad: ['gym_trinidad'],
  mercedes: ['gym_mercedes'],
  florida: ['gym_florida'],
  canelones: ['gym_canelones'],
};
/**
 * The gym a map "belongs to" for rematches: the first gym at or after the map on the story route
 * (everything before Trinidad belongs to Trinidad's medal). Returns the medal order, 1-based.
 * Maps off the route fall back on their trainers' level against each gym's ace.
 */
const ABBR = { mvd: 'montevideo', pde: 'punta', tyt: 'quebrada', tac: 'tacuarembo', riv: 'rivera', sal: 'salto', pay: 'paysandu', frb: 'fraybentos', dur: 'durazno', min: 'minas', ros: 'rosario', pir: 'piriapolis', pal: 'paloma' };
function stopOfMap(id) {
  if (STOP_INDEX[id] !== undefined) return STOP_INDEX[id];
  const ci = CHAIN.indexOf(id);
  if (ci >= 0) { let b = ci; while (STOP_INDEX[CHAIN[b]] === undefined) b++; return STOP_INDEX[CHAIN[b]]; }
  for (const [stop, ids] of Object.entries(PLACES)) if (ids.includes(id)) return STOP_INDEX[stop];
  const tail = id.replace(/^(gym|poli|shop|casa|anglo|ferry|torre|anima|represa|obs|liga|pp)_/, '').replace(/\d+$/, '');
  const key = ABBR[tail] ?? tail;
  return STOP_INDEX[key];
}
export function refGymOrder(mapId, maxLevel = 0) {
  const gyms = GYM_STOPS.map((g) => STOP_INDEX[g.id]);
  const i = stopOfMap(mapId);
  if (i !== undefined) {
    const k = gyms.findIndex((g) => g >= i);
    return k < 0 ? gyms.length : k + 1;
  }
  const k = GYM_STOPS.findIndex((g) => gymAce(g.id) + 1 >= maxLevel);
  return k < 0 ? GYM_STOPS.length : k + 1;
}

addMuelleStory(OUTDOOR.paysandu);
(function retuneBuildings() {
  for (const [stop, ids] of Object.entries(PLACES)) {
    const [lo, hi] = stopBand(STOP_INDEX[stop]);
    const ace = gymAce(stop);
    for (const id of ids) {
      const m = INTERIOR[id] ?? OUTDOOR[id];
      const gym = id.startsWith('gym_');
      let target = gym ? [Math.max(lo, ace - 4), ace - 1] : [hi, Math.max(hi + 1, ace - 1)];
      if (/^ferry_/.test(id)) { // the ship climbs from the main deck to the upper deck, in steps
        const t = ({ ferry_1: [0, 1], ferry_2: [1, 1], ferry_3: [2, 3], ferry_bodega: [2, 4], ferry_deck: [4, 5] } as any)[id] ?? [1, 2];
        target = [Math.min(lo + t[0], ace - 1), Math.min(lo + t[1], ace - 1)];
      }
      const lists = [m.enc?.list, m.fish].filter(Boolean);
      const wild = lists.flatMap((l) => l.flatMap((e) => [e[1], e[2]]));
      if (wild.length) {
        const wa = Math.min(...wild), wb = Math.max(...wild);
        const sc = (v) => (wb === wa ? lo : Math.round(lo + ((v - wa) * (hi - lo)) / (wb - wa)));
        for (const l of lists) for (const e of l) { e[1] = sc(e[1]); e[2] = Math.max(e[1], sc(e[2])); e[0] = fitDown(e[0], e[1]); }
      }
      const trainers = (m.npcs ?? []).filter((n) => n.trainer).map((n) => n.trainer);
      if (gym) for (const t of trainers) tuneGymTrainer(t, ace);
      const teams = trainers.map((t) => t.team);
      const all = teams.flat().map((t) => t[1]);
      if (!all.length) continue;
      const a = Math.min(...all), b = Math.max(...all);
      for (const team of teams) {
        for (const t of team) {
          t[1] = b === a ? target[1] : Math.round(target[0] + ((t[1] - a) * (target[1] - target[0])) / (b - a));
          t[0] = fitSpecies(t[0], t[1]);
        }
      }
    }
  }
})();

/**
 * Rival encounters, placed on the route maps where the story needs them (stage = index in rivalTeamFor).
 * The rival stands on the road, so the player cannot walk past without meeting them.
 */
const RIVAL_AT = [
  ['r_rosario_sanjose', 'rival_bosque', 'rival_bosque'],
  ['ruta3', 'rival_mvd', 'rival2'],
  ['r_baltasar_rivera', 'rival_rivera', 'rival7'],
  ['r_lascano_rocha', 'rival_r5', 'rival5'],
  ['r_sarandi_durazno', 'rival_r24', 'rival6'],
];
for (const [mapId, script, flag] of RIVAL_AT) {
  const m = OUTDOOR[mapId];
  const rows = m.tiles;
  const mid = Math.floor(rows[0].length / 2);
  let spot = null;
  for (let d = 0; d < mid && !spot; d++) for (const x of [mid + d, mid - d]) { const y = rows.findIndex((r) => r[x] === '='); if (y >= 0) { spot = { x, y }; break; } }
  // Out of sight until the player walks a few steps into the route from either end: then the rival walks up to them.
  const npc = { ...(spot ?? { x: mid, y: 8 }), look: 'rival', dir: 'up', id: script, cond: (f) => !f[flag], script, arrive: true };
  fitToMap(rows, [npc]);
  (m.npcs ??= []).push(npc);
  const w = rows[0].length, h = rows.length, long = w >= h, k = 6;
  const bands = long ? [{ x: k, y: 0, w: 1, h }, { x: w - 1 - k, y: 0, w: 1, h }] : [{ x: 0, y: k, w, h: 1 }, { x: 0, y: h - 1 - k, w, h: 1 }];
  for (const b of bands) (m.triggers ??= []).push({ ...b, script, cond: (f) => !f[flag] });
}

// The Equipo PP's head office: a tall tower at the Montevideo port (Torre del puerto, interiors sede_1..3 in maps-act2.ts). It is
// stamped onto the cobbles of the Ciudad Vieja, beside the quay, after any hand edits; its door goes into the door list at its
// row-major place.
(function placeSede() {
  const m = OUTDOOR.montevideo;
  const x0 = 36, y0 = 31;
  const before = (x, y) => m.tiles.slice(0, y).join('').split('D').length - 1 + (m.tiles[y].slice(0, x).split('D').length - 1);
  const pat = block('radio');
  pat.forEach((row, dy) => {
    const r = [...m.tiles[y0 + dy]];
    [...row].forEach((c, dx) => { r[x0 + dx] = c; });
    m.tiles[y0 + dy] = r.join('');
  });
  const dx = pat[pat.length - 1].indexOf('D'), dy = pat.length - 1;
  const front = [...m.tiles[y0 + dy + 1]];
  if (TILE_INFO[front[x0 + dx]]?.solid) { front[x0 + dx] = 'c'; m.tiles[y0 + dy + 1] = front.join(''); }
  m.doors.splice(before(x0 + dx, y0 + dy), 0, { to: 'sede_1', req: (f) => f.badge12 && f.pp_clear, deny: ['La torre del puerto está cerrada con candado.', 'Hay gente de gris custodiando la puerta y la antena de la cima no para de emitir.'] });
  // The Estadio stays shut until the head of the Equipo PP is beaten.
  const est = m.doors.find((d) => typeof d !== 'string' && d.to === 'liga_1');
  if (est && typeof est !== 'string') est.deny = ['El Estadio Centenario está cerrado.', 'Solo entran quienes tengan las 12 medallas y hayan detenido al Dr. Díaz, el fundador del Equipo PP.', 'Dicen que se atrincheró en la torre del puerto, en la Ciudad Vieja.'];
})();

// The Silbato del Hornero (Vuelo) comes from Florida, the windy city of the route.
Object.assign(INTERIOR.casa_florida.npcs[0], { script: 'gift_vuelo', text: undefined });

// The people who hand over the Canoa and the Guantes de Domador (the Machete comes from the Buquebus captain). What they
// ask first is a mini story (mini-stories.ts), which takes over these two people by their script name.
for (const [house, script] of [['casa_artigas', 'gift_surf'], ['casa_tac', 'gift_fuerza']]) {
  Object.assign(INTERIOR[house].npcs[0], { script, text: undefined });
}

/**
 * Field-move obstacles on the main road. Each one sits on the route right after the city where the player
 * receives the move and wins the medal that lets them use it:
 *   Corte (Machete, Medalla Salto): a thicket across the road after Belén.
 *   Surf (Canoa, Medalla Rivera): a river across Paso del Río Tacuarembó (map tranqueras).
 *   Fuerza (Guantes, Medalla Tacuarembó): a boulder in a gap in a wall of trees after Tupambaé.
 *   Destello (Farol, Medalla Maldonado): the dark mountain road between Piriápolis and Minas.
 */
/** Turns the generated road between Piriápolis and Minas into a dark cave of Roca and Bicho creatures. */
function makeCave(m) {
  m.dark = true;
  m.theme = 'cueva';
  m.music = 'cave';
  m.name = 'Cueva de las Sierras';
  m.signs = ['CUEVA DE LAS SIERRAS\nPiriápolis ←  ·  → Minas\nSin luz no se ve el camino. El Farol de Gaucho ayuda.'];
  const levels = m.enc.list.flatMap((e) => [e[1], e[2]]);
  const lo = Math.min(...levels), hi = Math.max(...levels);
  // The old road's creatures stay as rare visitors, so none of them becomes impossible to find.
  const fresh = wildList(['roca', 'bicho'], lo, hi, 8, 'cueva');
  m.enc.list = [...fresh, ...m.enc.list.filter((e) => !fresh.some((f) => f[0] === e[0])).map((e) => [e[0], e[1], e[2], 2])];
  const folk = [
    ['Minero Evaristo', 'Minero', ['roca'], ['El ruido de la roca se aprende con los años.', 'Se me derrumbó el túnel.', 'Seguí por el camino más claro.']],
    ['Espeleóloga Bianca', 'Espeleóloga', ['bicho', 'roca'], ['Estudio lo que vive donde no llega el sol.', 'No esperaba perder.', 'Los cristales marcan el camino.']],
    ['Entomólogo Ramiro', 'Entomólogo', ['bicho'], ['¿Sabías que acá hay escarabajos sin ojos?', 'Hoy me tocó a mí.', 'No pises los hongos.']],
  ];
  (m.npcs ?? []).filter((n) => n.trainer && !n.hideout).forEach((n, k) => {
    const [name, cls, types, [intro, lose, after]] = folk[k % folk.length];
    n.trainer.name = name;
    n.trainer.cls = cls;
    n.trainer.intro = intro; n.trainer.lose = lose; n.trainer.after = after;
    n.trainer.team = teamOf(types, n.trainer.team.map((t) => t[1]), `cueva${k}`);
  });
}

/** The last road before the capital becomes the "Camino Maldonado": a cave full of veterans on the way to the Liga. */
function makeVictory(m) {
  m.theme = 'cueva';
  m.music = 'cave';
  m.name = 'Camino Maldonado';
  m.signs = ['CAMINO MALDONADO\nLas Piedras ←  ·  → Montevideo\nSolo siguen los entrenadores que ya ganaron muchas medallas.'].slice(0, m.signs?.length ?? 1);
  const levels = m.enc.list.flatMap((e) => [e[1], e[2]]);
  const lo = Math.min(...levels), hi = Math.max(...levels);
  const fresh = wildList(['roca', 'lucha', 'siniestro', 'tierra'], lo, hi, 8, 'victoria');
  m.enc.list = [...fresh, ...m.enc.list.filter((e) => !fresh.some((f) => f[0] === e[0])).map((e) => [e[0], e[1], e[2], 2])];
  const folk = [
    ['Veterano Aníbal', 'Veterano de la Liga', ['lucha', 'roca'], ['Pasé por acá hace veinte años y todavía me acuerdo de cada piedra.', 'Se nota que viniste a ganar.', 'Faltan pocos metros para el Estadio.']],
    ['Capitana Soledad', 'Ex finalista', ['normal', 'tierra'], ['Perdí la final por un solo punto. No pienso perder otra vez.', 'Merecías pasar.', 'Que el Campeón te encuentre en forma.']],
    ['Aspirante Néstor', 'Aspirante', ['siniestro', 'roca'], ['Llevo tres intentos a la Liga. Hoy no me frenás.', 'Quizás el cuarto sí.', 'La capital se ve desde la salida.']],
  ];
  (m.npcs ?? []).filter((n) => n.trainer).forEach((n, k) => {
    const [name, cls, types, [intro, lose, after]] = folk[k % folk.length];
    n.trainer.name = name; n.trainer.cls = cls; n.trainer.intro = intro; n.trainer.lose = lose; n.trainer.after = after;
    n.trainer.team = teamOf(types, n.trainer.team.map((t) => t[1] + 2), `victoria${k}`);
  });
}
makeVictory(OUTDOOR.r_laspiedras_montevideo);
// A field nurse sets up camp in a side chamber, and a Liga guard keeps the Montevideo end closed until the three veterans are beaten.
OUTDOOR.r_laspiedras_montevideo.npcs.push({ x: 0, y: 0, look: 'nurse', dir: 'down', name: 'Enfermera de campaña', script: 'camp_nurse' });
mazeMap(OUTDOOR.r_laspiedras_montevideo, 'r_laspiedras_montevideo', { kind: 'cave', extraItems: ['mate_dulce', 'superesfera'], fall: 'dulce_de_leche' });
{
  const m = OUTDOOR.r_laspiedras_montevideo;
  const ids = m.npcs.filter((n) => n.trainer).map((n) => n.trainer.id);
  const w = m.tiles[0].length;
  m.tiles.forEach((row, y) => {
    if (row[w - 1] !== '=') return;
    m.npcs.push({ x: w - 1, y, look: 'cop', dir: 'left', blocker: true, name: 'Guardia de la Liga', text: ['Camino Maldonado: solo pasa quien venció a los tres veteranos del camino.', 'Es la regla de la Liga. Todavía te falta alguno.'], cond: (f) => !ids.every((id) => f[`tr_${id}`]) });
  });
}

/** The first long forest of the trip (Bosque Grande): thick trees, lots of bichos, plantas and voladores before the first gym. */
function makeForest(m, name, sign, seed, folk) {
  m.name = name;
  m.signs = [sign].slice(0, m.signs?.length ?? 1);
  const levels = m.enc.list.flatMap((e) => [e[1], e[2]]);
  const lo = Math.min(...levels), hi = Math.max(...levels);
  const fresh = wildList(['bicho', 'planta', 'volador'], lo, hi, 8, seed);
  m.enc.list = [...fresh, ...m.enc.list.filter((e) => !fresh.some((f) => f[0] === e[0])).map((e) => [e[0], e[1], e[2], 2])];
  (m.npcs ?? []).filter((n) => n.trainer).forEach((n, k) => {
    const [tname, cls, types, [intro, lose, after]] = folk[k % folk.length];
    n.trainer.name = tname; n.trainer.cls = cls; n.trainer.intro = intro; n.trainer.lose = lose; n.trainer.after = after;
    n.trainer.team = teamOf(types, n.trainer.team.map((t) => t[1]), `${seed}${k}`);
  });
}
makeForest(OUTDOOR.r_rosario_sanjose, 'Bosque Grande', 'BOSQUE GRANDE\nRosario ←  ·  → San José de Mayo\nHay más bichos que árboles. Cuidado con las telarañas.', 'bosque1', [
  ['Cazabichos Lautaro', 'Cazabichos', ['bicho'], ['Con la red no se me escapa nadie. Con vos, veremos.', 'Se me fue el más grande.', 'Los bichos de acá no pican, casi.']],
  ['Botánica Irene', 'Botánica', ['planta', 'bicho'], ['Estudio cada hoja de este monte.', 'Hasta las plantas pierden.', 'Seguí por el camino de tierra.']],
  ['Ornitólogo Matías', 'Ornitólogo', ['volador'], ['Desde las copas se oye de todo.', 'Se me voló la ventaja.', 'Mirá para arriba de vez en cuando.']],
]);
makeForest(OUTDOOR.r_ecilda_trinidad, 'Monte Espeso', 'MONTE ESPESO\nEcilda Paullier ↓  ·  ↑ Trinidad\nEl bosque sigue hasta Flores. No te salgas del camino.', 'bosque2', [
  ['Guardabosques Elías', 'Guardabosques', ['planta', 'volador'], ['Este monte tiene dueño: el que lo cuida.', 'Tenés buen paso.', 'Trinidad está al final del monte.']],
  ['Apicultor Ramón', 'Apicultor', ['bicho', 'volador'], ['Las abejas ya te vieron.', 'Me picó la derrota.', 'Dejá algo de miel.']],
  ['Cazabichos Delfina', 'Cazabichos', ['bicho', 'planta'], ['Un buen cazabichos nunca sale sin red.', 'Me ganaste limpio.', 'Seguí, el gimnasio te espera.']],
]);

mazeMap(OUTDOOR.r_rosario_sanjose, 'r_rosario_sanjose', { kind: 'forest', extraItems: ['te_marcela', 'esfera'] });
mazeMap(OUTDOOR.r_ecilda_trinidad, 'r_ecilda_trinidad', { kind: 'forest', extraItems: ['esfera', 'te_marcela'] });

/** First cave of the trip, between the first and second gym: miners, and the first PP grunts guarding the way out. */
function makePPCave(m) {
  m.theme = 'cueva';
  m.music = 'cave';
  m.name = 'Cueva de Palmitas';
  m.signs = ['CUEVA DE PALMITAS\nPalmitas ←  ·  → Mercedes\nHay luces de máquinas al fondo. Mejor no hacer ruido.'].slice(0, m.signs?.length ?? 1);
  const levels = m.enc.list.flatMap((e) => [e[1], e[2]]);
  const lo = Math.min(...levels), hi = Math.max(...levels);
  const fresh = wildList(['roca', 'bicho', 'tierra'], lo, hi, 8, 'cuevapalmitas');
  m.enc.list = [...fresh, ...m.enc.list.filter((e) => !fresh.some((f) => f[0] === e[0])).map((e) => [e[0], e[1], e[2], 2])];
  const folk = [
    ['Minero Wilson', 'Minero', ['roca'], ['Hace años que pico acá y nunca vi tanta gente rara.', 'Se me cayó el casco.', 'Los de gris pasaron por el fondo con cajas.'], 'boy'],
    ['Recluta PP', 'Equipo PP', ['siniestro', 'bicho'], ['Esta cueva es del Proyecto Pampero. Seguí de largo.', 'Informo que perdí.', 'No digas que nos viste.'], 'grunt'],
    ['Recluta PP', 'Equipo PP', ['siniestro', 'roca'], ['Instalamos una máquina de niebla acá. No la toques.', 'Qué problema.', 'Cuando la niebla se venda, vas a entender.'], 'grunt'],
  ];
  // two more people of the mountain, so the way through is not empty before anyone has heard of Marta
  const base = (m.npcs ?? []).find((n) => n.trainer);
  if (base) for (const [k, look] of [[3, 'girl'], [4, 'boy']] as const) m.npcs.push({ ...base, look, trainer: { ...base.trainer, id: `${base.trainer.id}_x${k}` } });
  folk.splice(1, 0,
    ['Espeleóloga Rosario', 'Espeleóloga', ['bicho', 'roca'], ['Bajo cada fin de semana a mirar la roca. Hoy te toca a vos.', 'Buen ojo.', 'Hay algo raro al fondo: se oyen voces.'], 'girl'],
    ['Minero Gastón', 'Minero', ['tierra', 'roca'], ['Acá abajo no se pasa sin pelear.', 'Me ganaste. Seguí.', 'Si ves a los de gris, no los sigas.'], 'boy'],
  );
  (m.npcs ?? []).filter((n) => n.trainer).forEach((n, k) => {
    const [tname, cls, types, [intro, lose, after], look] = folk[k % folk.length];
    n.trainer.name = tname; n.trainer.cls = cls; n.trainer.intro = intro; n.trainer.lose = lose; n.trainer.after = after;
    n.trainer.team = teamOf(types, n.trainer.team.map((t) => t[1]), `cuevap${k}`);
    n.look = look;
    if (cls === 'Equipo PP') { n.hideout = true; n.cond = (f) => !!f.marta_lost && !f.marta_help; }
  });
}
makePPCave(OUTDOOR.r_palmitas_mercedes);
// Mercedes' gym is closed: Marta, the Correo leader, is trapped at the end of the cave by two PP recruits.
{
  const cave = OUTDOOR.r_palmitas_mercedes;
  const ppIds = cave.npcs.filter((n) => n.trainer?.cls === 'Equipo PP').map((n) => n.trainer.id);
  // Marta is only in the cave once the player has heard she is missing (the Mercedes mail carrier tells them).
  cave.npcs.push({ x: 0, y: 0, look: 'leader_correo', dir: 'down', script: 'marta_cave', ppIds, hideout: true, cond: (f) => !!f.marta_lost && !f.marta_help });
  mazeMap(cave, 'r_palmitas_mercedes', { kind: 'cave', extraItems: ['esfera', 'te_marcela'], fall: 'mate_dulce' });
  const gymDoor = OUTDOOR.mercedes.doors.findIndex((d) => (typeof d === 'string' ? d : d.to) === 'gym_mercedes');
  OUTDOOR.mercedes.doors[gymDoor] = { to: 'gym_mercedes', req: 'marta_help', deny: ['El gimnasio del Correo está cerrado.', 'Un cartel en la puerta dice: "Volvemos pronto".'] };
  // Someone in town knows where Marta went (the gym only says it is closed).
  const mer = OUTDOOR.mercedes;
  let dx = 0, dy = 0;
  mer.tiles.forEach((r, y) => { let k = 0; [...r].forEach((c, x) => { if (c === 'D') { if (k++ === gymDoor) { dx = x; dy = y; } } }); });
  const cartero = { x: dx + 2, y: dy + 2, look: 'clerk', dir: 'left', id: 'mer_cartero', script: 'cartero_marta', text: ['Soy cartero del Correo y hoy no tengo a quién entregarle nada: la presidenta no está.', 'Marta salió ayer a llevar un paquete por la cueva de Palmitas, al oeste, y no volvió.', 'Unos tipos de gris la seguían. Si vas para allá, andá con cuidado.'], cond: (f) => !f.marta_help };
  const carteroAfter: any = { ...cartero, id: 'mer_cartero2', text: ['¡Marta volvió! Llegó con un paquete de planos y abrió el gimnasio.', 'Gracias por ir a buscarla.'], cond: (f) => !!f.marta_help };
  fitToMap(mer.tiles, [cartero]);
  carteroAfter.x = cartero.x; carteroAfter.y = cartero.y; // the same man, once Marta is back
  mer.npcs.push(cartero as any, carteroAfter);
}

// Tacuarembó's second house is the Criadero Los Teros: pens where creatures grow while you travel (api.criadero).
{
  const W = 24, H = 14;
  const g: string[][] = Array.from({ length: H }, () => Array(W).fill('i'));
  for (let x = 0; x < W; x++) g[0][x] = 'x';
  g[0][4] = 'X'; g[0][19] = 'X';
  for (let x = 9; x <= 14; x++) g[2][x] = 'T';
  g[1][0] = 'N'; g[1][23] = 'N'; g[12][0] = 'N'; g[12][23] = 'N';
  g[0][8] = 'Լ'; g[0][15] = 'Խ'; g[1][2] = 'Է'; g[1][20] = 'Գ'; g[1][21] = 'Դ'; g[1][22] = 'Ե'; g[2][10] = 'Թ'; // the breeders' kitchen
  const pens = [1, 9, 17];
  for (const px of pens) for (let y = 5; y <= 10; y++) for (let x = px; x <= px + 5; x++) g[y][x] = (y === 5 || y === 10 || x === px || x === px + 5) ? 'F' : '.';
  g[13][11] = 'm'; g[13][12] = 'm';
  const beasts = [['alazan', 'corcel'], ['carpincho', 'carpincho'], ['gatomontes', 'pibe']];
  const critters = pens.flatMap((px, k) => beasts[k].map((sp, j) => ({ x: px + 1 + j * 3, y: 7 + j, look: `animal:${sp}`, wander: true, critter: true, dir: 'down', text: [`${SPECIES[sp].name} come tranquilo y no te hace caso.`] })));
  INTERIOR.casa_tac2 = MAPS.casa_tac2 = room(g.map((r) => r.join('')), {
    name: 'Criadero Los Teros',
    npcs: [
      { x: 11, y: 3, look: 'campesina', dir: 'down', script: 'criadero', name: 'Criadora' },
      { x: 4, y: 3, look: 'gaucho', dir: 'right', text: ['Mi yegua lleva una semana acá y volvió más mansa que nunca.', 'Se nota quién camina mucho: acá se les paga el tiempo en kilómetros.'] },
      { x: 20, y: 12, look: 'boy', dir: 'left', text: ['Dejé a mi bicho de compañero y ya cambió de forma. ¡Ni lo reconocí!', 'Si dejás a uno que está por evolucionar, lo hace acá solo.'] },
      ...critters,
    ] as any,
  });
}

// Tacuarembó's bicycle shop, Bicicletería El Pedal (tema «bicicleteria»): a la izquierda el salón con los exhibidores
// y el estante de repuestos, en el medio el mostrador con la caja y la dueña atrás (script gift_tac), a la derecha el
// taller con el banco de trabajo, el soporte con la bicicleta de un cliente y la pila de cubiertas. En las paredes,
// ruedas y cámaras colgadas, el tablero de herramientas y el afiche de la vuelta ciclista. Los exhibidores están vacíos
// hasta que llega el camión de Rivera (mini historia «Las bicicletas que no llegan», etapa 4): entonces se llenan.
{
  const W = 16, H = 10;
  const RACK = '\u13BB', BIKE_R = '\u13BC', BIKE_B = '\u13C7';
  const rows = [
    'x\u13B8\u13B8xXx\u13BAԽxxXx\u13B9\u13B9\u13B9x',
    '\u13C6\u13C6\u13C6iiiiiiiii\u13BD\u13BD\u13BDN',
    'iiiiiiiiiiiiiiii',
    `i${RACK}${RACK}${RACK}${RACK}iiiiiiiii\u13BFi`,
    'iiiiiiiiiiii\u13BEiii',
    `i${RACK}${RACK}${RACK}${RACK}inn\u054Aniiii\u13BFi`,
    'iiiiiiiiiiiiiiii',
    'iiiiiiiiiiiiiiii',
    'NiiiiiiiiiiiiiiN',
    'iiiiiiimmiiiiiii',
  ];
  // bicicletas nuevas en los exhibidores, rojas y azules alternadas, cuando el camión ya llegó (o en partidas viejas que ya tienen la bici)
  const flagTiles: any[] = [];
  for (const y of [3, 5]) for (let x = 1; x <= 4; x++) for (const flag of ['ev_ms_bici_4', 'got_bici']) flagTiles.push({ flag, x, y, ch: (x + y) % 2 ? BIKE_R : BIKE_B });
  INTERIOR.bici_tac = MAPS.bici_tac = room(rows, {
    name: 'Bicicletería El Pedal', theme: 'bicicleteria', flagTiles,
    npcs: [
      { x: 7, y: 4, look: 'campesina', dir: 'down', script: 'gift_tac', name: 'Dueña' },
      { x: 3, y: 7, look: 'boy', dir: 'up', text: ['Mi bici tiene dieciocho cambios. Con eso subo cualquier cuesta del norte.', 'Dicen que la Ciclovía tiene tramos tan largos que ni se ve el final.'] },
      { x: 12, y: 5, look: 'gaucho', dir: 'up', text: ['Vine a arreglar una goma. Siempre se pincha en el peor momento.', 'A caballo no se pincha, pero tampoco se va al supermercado.'] },
    ] as any,
  });
}

// Montevideo's shop is the Shopping: three floors of shops joined by a lift ('Ͽ' in the wall walks you to the next floor up).
{
  const W = 22, H = 14;
  type Store = [string[], string, string, string]; // stock, clerk look, clerk name, greeting
  const floors: { id: string; name: string; stores: [Store, Store]; folk: [string, string[]] }[] = [
    { id: 'shop_mvd', name: 'Shopping de Montevideo · Planta baja', folk: ['abuela', ['Vengo todos los sábados a mirar vidrieras. Comprar, casi nunca.', 'El ascensor sube hasta la confitería.']], stores: [
      [['esfera', 'superesfera', 'ultraesfera', 'mate', 'mate_dulce', 'dulce_de_leche'], 'vendedor', 'Vendedor', 'Almacén Central. ¿Qué se lleva?'],
      [['aloe', 'ruda', 'linimento', 'despertador', 'repelente'], 'vendedor', 'Vendedor', 'Farmacia del Shopping. Pase, pase.'],
    ] },
    { id: 'shopping_2', name: 'Shopping de Montevideo · Primer piso', folk: ['hincha', ['Entrené tres meses con los suplementos de arriba y ni así le gané a mi primo.', 'Arriba hay una confitería que es una locura.']], stores: [
      [['refuerzo_ataque', 'refuerzo_defensa', 'refuerzo_especial', 'refuerzo_velocidad', 'refuerzo_precision', 'refuerzo_resistencia', 'concentracion'], 'vendedor', 'Vendedor', 'Suplementos para entrenadores. Todo con boleta.'],
      [['repelente', 'repelente_super', 'repelente_max', 'cuerda_huida'], 'vendedor', 'Vendedor', 'Casa del Campo. Repelentes de todo tipo, y cuerdas.'],
    ] },
    { id: 'shopping_3', name: 'Shopping de Montevideo · Confitería y joyas', folk: ['boy', ['Me gasté la mesada en una torta frita. Valió la pena.', 'El ascensor de este piso baja directo a la planta baja.']], stores: [
      [['alfajor', 'torta_frita', 'chivito', 'pan_casero', 'alfajor_triple'], 'vendedor', 'Vendedor', 'Confitería. Lo que cura, cura rico.'],
      [['piedra_agata', 'piedra_amatista', 'piedra_basalto'], 'vendedor', 'Vendedor', 'Piedras de las sierras. Cada una despierta algo distinto.'],
    ] },
  ];
  floors.forEach((f, k) => {
    const g: string[][] = Array.from({ length: H }, () => Array(W).fill('i'));
    for (let x = 0; x < W; x++) g[0][x] = 'x';
    for (const x of [3, 7, 14, 18]) g[0][x] = 'X';
    g[0][10] = 'Ͽ'; g[0][11] = 'Ͽ';
    for (const x of [1, 2, 3, 4, 5, 6, 15, 16, 17, 18, 19, 20]) g[1][x] = 'B';
    for (const x of [1, 2, 3, 4, 5, 6]) g[1][x] = 'Ն'; // the left store is a grocery: shelves of yerba, jars and tins
    for (const x of [2, 3, 4, 17, 18, 19]) g[3][x] = 'n';
    g[3][2] = 'Պ'; g[3][19] = 'Պ';
    for (const x of [6, 7, 14, 15]) g[12][x] = 'Ռ'; // benches for the ones who only look at shop windows
    for (const [x, y] of [[0, 1], [21, 1], [8, 6], [13, 6], [0, 12], [21, 12], [4, 9], [17, 9]]) g[y][x] = 'N';
    for (const x of [7, 8, 13, 14]) g[9][x] = 'T';
    g[13][10] = 'm'; g[13][11] = 'm';
    const [[stockL, lookL, nameL, greetL], [stockR, lookR, nameR, greetR]] = f.stores;
    const next = floors[(k + 1) % floors.length].id;
    INTERIOR[f.id] = MAPS[f.id] = room(g.map((r) => r.join('')), {
      name: f.name,
      npcs: [
        { x: 3, y: 2, look: lookL, dir: 'down', script: 'shop', fixedStock: true, stock: stockL, greeting: greetL, clerkName: nameL },
        { x: 18, y: 2, look: lookR, dir: 'down', script: 'shop', fixedStock: true, stock: stockR, greeting: greetR, clerkName: nameR },
        { x: 10, y: 7, look: f.folk[0], dir: 'down', wander: true, text: f.folk[1] },
      ] as any,
      warps: [{ x: 10, y: 0, to: next, tx: 10, ty: 1 }, { x: 11, y: 0, to: next, tx: 11, ty: 1 }],
      ...(k ? { exitTo: { map: floors[k - 1].id, x: 10, y: 1 } } : {}),
    });
  });
}

// Every gym has its own floor plan.
GYM_STOPS.forEach((stop, i) => {
  const door = (OUTDOOR[stop.id]?.doors ?? []).map((d) => (typeof d === 'string' ? d : d.to)).find((to) => to.startsWith('gym_'));
  if (door && INTERIOR[door]) layoutGym(INTERIOR[door], i, door);
});

/** A cave mouth: a wall of rock runs along the edge of the map beside the trail, and the trail ends in a dark opening in it. */
const MOUTH = { w: 'ϗ', e: 'ϙ', n: 'ϛ', s: 'ϝ' };
const WALL = { w: 'k', e: 'ϰ', n: 'ϱ', s: 'ϲ' };
function caveMouth(m, side) {
  const rows = m.tiles.map((r) => [...r]);
  const h = rows.length, w = rows[0].length;
  const cell = (d, k) => (side === 'e' ? [w - 1 - d, k] : side === 'w' ? [d, k] : side === 'n' ? [k, d] : [k, h - 1 - d]);
  const span = side === 'e' || side === 'w' ? h : w;
  const busy = new Set([...(m.npcs ?? []), ...(m.items ?? [])].map((o) => `${o.x},${o.y}`));
  const pathAt = (d, k) => { const [x, y] = cell(d, k); return rows[y]?.[x] === '=' || rows[y]?.[x] === 'c' || rows[y]?.[x] === 'b'; };
  const trail = [];
  for (let k = 0; k < span; k++) if (pathAt(0, k)) trail.push(k);
  if (!trail.length) return;
  const mid = trail[Math.floor(trail.length / 2)];
  for (let k = 1; k < span - 1; k++) {
    const [x, y] = cell(0, k);
    if (busy.has(`${x},${y}`)) continue;
    if (trail.includes(k)) { rows[y][x] = k === mid ? MOUTH[side] : WALL[side]; continue; }
    if (k < trail[0] - 5 || k > trail[trail.length - 1] + 5) continue;
    rows[y][x] = WALL[side];
  }
  // the two ends of the wall are rounded off
  const placed = [];
  for (let k = 0; k < span; k++) { const [x, y] = cell(0, k); if ([WALL[side], MOUTH[side]].includes(rows[y][x])) placed.push(k); }
  if (placed.length > 1) {
    const [a, b] = placed.filter((k) => { const [x, y] = cell(0, k); return rows[y][x] === WALL[side]; }).length ? [placed[0], placed[placed.length - 1]] : [null, null];
    for (const [k, c] of [[a, WALL_CAPS[side][0]], [b, WALL_CAPS[side][1]]]) { const [x, y] = cell(0, k); if (rows[y][x] === WALL[side]) rows[y][x] = c; }
  }
  // keep one clear way to the mouth: the tiles in front of it stay walkable
  const [fx, fy] = cell(1, mid);
  if (TILE_INFO[rows[fy][fx]]?.solid) rows[fy][fx] = '=';
  m.tiles = rows.map((r) => r.join(''));
}
// PP built a fog machine deep inside the Cueva de las Sierras; two recruits guard it. It is lit from the moment you arrive.
{
  const m = OUTDOOR.r_piriapolis_minas;
  const base = m.npcs.find((n) => n.trainer);
  const lv = base.trainer.team.map((t) => t[1]);
  const pp = (k, types, intro, lose, after) => ({ ...base, look: 'grunt', hideout: true, trainer: { ...base.trainer, id: `${base.trainer.id}_pp${k}`, name: 'Recluta PP', cls: 'Equipo PP', intro, lose, after, team: teamOf(types, lv.map((l) => l + 1), `sierraspp${k}`) as any } as any });
  m.npcs.push(
    pp(0, ['siniestro', 'roca'], 'La máquina funciona mejor sin luz. Nos gusta la oscuridad.', 'Se apagó todo.', 'Hacé lo que quieras con la máquina, yo no vi nada.'),
    pp(1, ['siniestro', 'bicho'], 'Este túnel va a dejar pasar niebla hasta Minas. Vos no la vas a frenar.', 'Se nos arruina el negocio.', 'El jefe se va a enterar de esto.'),
    { x: 0, y: 0, look: 'machine', dir: 'down', name: 'Máquina de niebla', script: 'route_fog', hideout: true, doneFlag: 'rf_r_piriapolis_minas', reward: 'mate_dulce', clue: 'Una máquina de la PP escondida entre los cristales. Sus luces rojas son lo único que se ve en la oscuridad. Echa niebla por el túnel hacia Minas.' },
  );
}
mazeMap(OUTDOOR.r_piriapolis_minas, 'r_piriapolis_minas', { kind: 'cave', extraItems: ['mate_dulce', 'superesfera'], fall: 'ultraesfera' });
for (const caveId of ['r_palmitas_mercedes', 'r_piriapolis_minas']) {
  const cave = OUTDOOR[caveId];
  for (const [side, ex] of Object.entries(cave.exits ?? {})) {
    caveMouth(cave, side);
    const opp = { e: 'w', w: 'e', n: 's', s: 'n' }[side];
    if (OUTDOOR[ex.to]) caveMouth(OUTDOOR[ex.to], opp);
  }
}

// Treinta y Tres: after the medal the road on to Lascano stays shut until the Quebrada de los Cuervos is clear,
// because the PP fog comes down from the valley over the road.
{
  const m = OUTDOOR.quebrada;
  const side = Object.keys(m.exits).find((k) => m.exits[k].to === 'lascano');
  if (side) m.exits[side] = { ...m.exits[side], req: (f) => !!f[openFlag('quebrada')] && !!f.quebrada_clear, deny: ['El camino a Lascano está cerrado.', 'Desde la Quebrada de los Cuervos bajó una niebla espesa y tapó la ruta. No se ve ni la banquina.'] };
}
// Tacuarembó sur: la ruta a Tupambaé es la Ciclovía. Al borde sur de la ciudad, sobre la calle que baja, está la
// casilla del Control de la Ciclovía y un policía de tránsito que solo deja pasar en bicicleta (sin bici, se para en
// el medio de la calle; con bici, se corre a la vereda y saluda). La Ciclovía baja de norte a sur hasta Tupambaé.
{
  const tac = OUTDOOR.tacuarembo;
  const cic = OUTDOOR.ciclovia;
  const sSide = Object.keys(tac?.exits ?? {}).find((k) => tac.exits[k].to === 'ciclovia');
  if (tac && cic && sSide === 's') {
    const h = tac.tiles.length;
    const roadX = [...tac.tiles[h - 1]].findIndex((c) => !TILE_INFO[c]?.solid);
    const g = tac.tiles.map((r) => [...r]);
    // the booth: roof with the beacon, emblem and a white cabin with windows, east of the road, against the border
    const pat = ['ҪҪҫҪҪ', 'ҪҪҬҪҪ', 'ҭҮҮҮҭ'];
    const gx = roadX + 2, gy = h - 4;
    for (let dy = 0; dy < pat.length; dy++) for (let dx = 0; dx < pat[dy].length; dx++) g[gy + dy][gx + dx] = pat[dy][dx];
    const signAt = [roadX - 1, h - 3];
    const before = (x: number, y: number) => { let k = 0; for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < g[yy].length; xx++) { if (yy === y && xx === x) return k; if (g[yy][xx] === 'S') k++; } return k; };
    const signOk = g[signAt[1]][signAt[0]] === '.';
    if (signOk) {
      const k = before(signAt[0], signAt[1]);
      g[signAt[1]][signAt[0]] = 'S';
      tac.signs.splice(k, 0, 'CONTROL DE LA CICLOVÍA\nAcceso exclusivo para bicicletas.\nSur ↓ Ciclovía de Tacuarembó, hasta Tupambaé');
    }
    tac.tiles = g.map((r) => r.join(''));
    tac.exits[sSide] = { to: 'ciclovia', req: 'got_bici', deny: ['Por la Ciclovía solo se circula en bicicleta.'] };
    (tac.npcs ??= []).push(
      { x: roadX, y: h - 1, look: 'cop', dir: 'up', blocker: true, name: 'Policía de tránsito', script: 'ciclovia_check', cond: (f) => !f.got_bici },
      { x: roadX + 1, y: h - 2, look: 'cop', dir: 'left', name: 'Policía de tránsito', script: 'ciclovia_guard', cond: (f) => !!f.got_bici },
    );
    // the Ciclovía is the road to Tupambaé: the medal of Tacuarembó opens it at the far end, where someone waits
    const end = Object.keys(cic.exits ?? {}).find((k) => cic.exits[k].to === 'tupambae');
    if (end) cic.exits[end] = { ...cic.exits[end], req: openFlag('tacuarembo'), deny: ['El camino a Tupambaé está cerrado.', 'Dicen que en Tacuarembó alguien sabe cuándo se abre. Más no sé.'] };
  }
}

// Bicicletería El Pedal por fuera: cuando llega el camión de Rivera, dos bicicletas nuevas quedan apoyadas a los lados
// de la vereda (sobre el pasto libre al costado de las cubiertas colgadas), como muestra de que el local abrió de nuevo.
{
  const tac = OUTDOOR.tacuarembo;
  const doors: [number, number][] = [];
  tac?.tiles.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'D') doors.push([x, y]); }));
  const k = (tac?.doors ?? []).findIndex((d: any) => (typeof d === 'string' ? d : d.to) === 'bici_tac');
  if (tac && k >= 0 && doors[k]) {
    const [dx, dy] = doors[k];
    const spots = [[dx - 3, dy], [dx + 3, dy]].filter(([x, y]) => tac.tiles[y]?.[x] === '.');
    tac.flagTiles = [...(tac.flagTiles ?? []), ...spots.flatMap(([x, y]) => ['ev_ms_bici_4', 'got_bici'].map((flag) => ({ flag, x, y, ch: 'Й' })))];
  }
}

// A road that is closed has someone standing in it (a police officer, or PP once they are around) who says why.
for (const [mapId, m] of Object.entries(OUTDOOR)) {
  for (const [side, ex] of Object.entries(m.exits ?? {})) {
    if (!ex.req || !Array.isArray(ex.deny)) continue;
    const w = m.tiles[0].length, h = m.tiles.length;
    const cells = side === 'e' ? m.tiles.map((_, y) => [w - 1, y]) : side === 'w' ? m.tiles.map((_, y) => [0, y]) : side === 'n' ? [...m.tiles[0]].map((_, x) => [x, 0]) : [...m.tiles[h - 1]].map((_, x) => [x, h - 1]);
    let open = cells.filter(([x, y]) => !TILE_INFO[m.tiles[y][x]]?.solid);
    if (!open.length || open.length > 5) continue;
    if (mapId === 'carmelo') { // at home a neighbour stops you, not a row of officers: one gap in the fence, one person in it
      const keep = open[Math.floor(open.length / 2)];
      for (const [x, y] of open) if (y !== keep[1]) m.tiles[y] = m.tiles[y].slice(0, x) + '#' + m.tiles[y].slice(x + 1);
      open = [keep];
    }
    if (mapId === 'fraybentos' && side === 'n') { // the road to Young is overgrown: real thickets that only the Machete opens
      for (const [x] of open) for (const [tx, ty] of [[x, 0], [x - 1, 1], [x, 1], [x + 1, 1]]) if (m.tiles[ty][tx] !== '#') m.tiles[ty] = m.tiles[ty].slice(0, tx) + '%' + m.tiles[ty].slice(tx + 1);
      continue;
    }
    const pp = STOP_INDEX[mapId] >= STOP_INDEX.fraybentos;
    const done = (f) => (typeof ex.req === 'string' ? f[ex.req] : ex.req(f));
    // Who stands in the way, and why, varies from road to road: a fallen tree, works, a flood, a herd, a stranded truck.
    // Only roads that wait for a medal or a favour get a cover story; special ones (the bike path, the Machete) keep their own text.
    const dest = String(ex.deny[0] ?? '').match(/^El camino a (.+?) está cerrado\.?$/)?.[1];
    const why = String(ex.deny[1] ?? '');
    const hint = why || null; // already vague (see FWD_DENY); the real clues are the rumours (rumors.ts)
    let who: any = null;
    if (mapId !== 'carmelo' && dest && hint) {
      const civil = [
        ['obrero', 'Bombero', `Se cayó un árbol sobre el camino a ${dest} y ya están los bomberos cortándolo. No se puede pasar.`],
        ['obrero', 'Obrero vial', `Estamos reparando el asfalto del camino a ${dest}. Está cortado hasta nuevo aviso.`],
        ['campesina', 'Vecina', `Se desbordó el arroyo y el camino a ${dest} quedó bajo agua. Esperá a que baje.`],
        ['camionero', 'Camionero', `Mi camión quedó varado en el camino a ${dest}, atravesado en la ruta. Estamos esperando la grúa.`],
        ['gaucho', 'Arriero', `Hay una tropa de vacas cruzando el camino a ${dest}. Va a tardar un rato.`],
        ['clerk', 'Funcionario', `La Intendencia cortó el camino a ${dest} por una obra. El desvío también está cerrado.`],
        ['cop', 'Guardia', `Estamos trabajando en una situación en el camino a ${dest}. Le pido que espere un poco y vuelva en un rato.`],
      ];
      const list = pp ? [...civil.slice(0, 6), ['grunt', 'Equipo PP', `El camino a ${dest} está cerrado por orden del PP.`]] : civil;
      const [look, name, intro] = mapId === 'fraybentos' ? ['gaucho', 'Arriero', `Los zarzales se cerraron sobre el camino a ${dest}.`] : list[(STOP_INDEX[mapId] ?? 0) % list.length];
      who = { look, name, text: look === 'grunt' ? ex.deny : [intro, hint] };
    }
    for (const [x, y] of open) {
      if ((m.npcs ?? []).some((n) => n.x === x && n.y === y)) continue;
      (m.npcs ??= []).push({ x, y, look: who?.look ?? (mapId === 'carmelo' ? 'oldman' : pp ? 'grunt' : 'cop'), dir: side === 'e' ? 'left' : side === 'w' ? 'right' : side === 'n' ? 'down' : 'up', blocker: true, name: who?.name ?? (mapId === 'carmelo' ? 'Vecino' : pp ? 'Equipo PP' : 'Guardia'), text: who?.text ?? ex.deny, cond: (f) => !done(f) });
    }
  }
}

// The people who keep both roads of Treinta y Tres closed are park rangers of the Quebrada: they only say what they see.
for (const n of OUTDOOR.quebrada.npcs ?? []) {
  if (!n.blocker) continue;
  const ex = Object.values(OUTDOOR.quebrada.exits).find((e: any) => e.deny && n.text === e.deny || (Array.isArray(n.text) && e.deny && n.text.includes(e.deny[1]))) as any;
  if (!ex) continue;
  Object.assign(n, { look: 'guardaparque', name: 'Guardaparque', text: ex.deny });
}
// The gossip that explains, a little at a time, why the roads are closed.
addRumors(OUTDOOR);

// Generated routes and localities that get a last tidy pass (see tidyMap) once every obstacle is in place.
const TIDY = new Set<string>();
const LOCALITY_IDS = new Set(STOPS.filter((st) => st.kind === 'loc').map((st) => st.id));
// Routes are guided, not open fields: a trail between tree walls, grass clusters, side pockets and one-way ledges.
for (const [id, m] of Object.entries(OUTDOOR)) {
  if (!(id.startsWith('r_') || id.startsWith('ruta')) || m.theme === 'cueva' || m.dark || m.safari) continue;
  if (m.maze) { addRouteStory(m, id); continue; }
  const tidy = keepsGeneration(id); // maps the editor redrew keep their old generation, so the edits still fit
  if (tidy) TIDY.add(id);
  guideMap(m, id, { width: (id === 'r_rosario_sanjose' || id === 'r_ecilda_trinidad' ? 2 : 3) + (tidy ? 2 : 0) });
  flavorRoute(m, id);
  addRouteStory(m, id);
}

// Localities get the same treatment, more gently: the open fields around the streets close into tree walls.
for (const stop of STOPS) {
  if (stop.kind !== 'loc' || !OUTDOOR[stop.id]) continue;
  // Tranqueras ya trae su plano cerrado (cerros, campos cercados): sin muros de árboles ni desniveles sueltos
  if (stop.id !== 'baltasar') guideMap(OUTDOOR[stop.id], stop.id, { width: 4, town: true });
  if (keepsGeneration(stop.id)) TIDY.add(stop.id);
}

// Creatures made in the sprite editor join the wild lists of the maps they were given.
for (const c of CUSTOM.creatures) {
  for (const id of c.habitats ?? []) {
    const lst = OUTDOOR[id]?.enc?.list;
    if (!lst?.length) continue;
    const lo = Math.min(...lst.map((e) => e[1])), hi = Math.max(...lst.map((e) => e[2]));
    if (!lst.some((e) => e[0] === c.key)) lst.push([c.key, lo, hi, 8]);
  }
}

// Battle backdrops follow the land: caves, forests, wetlands and sierras get their own, coastal routes the beach.
{
  const BG_OF_FLAVOR = { coast: 'beach', wetland: 'wetland', sierra: 'sierra', farm: 'field', suburb: 'city' };
  for (const [id, m] of Object.entries(OUTDOOR)) {
    if (m.theme === 'cueva') m.bg = 'cave';
    else if (id === 'r_rosario_sanjose' || id === 'r_ecilda_trinidad') m.bg = 'forest';
    else if (ROUTE_FLAVOR[id]) m.bg = BG_OF_FLAVOR[ROUTE_FLAVOR[id]];
  }
}

// The things lying on the ground are varied: remedies, repellent and mates as well as balls and food, by stage of the route.
{
  const COMMON = new Set(['esfera', 'superesfera', 'ultraesfera', 'alfajor', 'alfajor_triple', 'pan_casero', 'torta_frita']);
  const POOLS = [
    ['ruda', 'aloe', 'linimento', 'repelente', 'te_marcela', 'mate', 'esfera', 'alfajor'],
    ['ruda', 'aloe', 'linimento', 'repelente', 'mate', 'mate_dulce', 'superesfera', 'alfajor_triple', 'repelente_super'],
    ['aloe', 'linimento', 'repelente_super', 'repelente_max', 'mate_dulce', 'dulce_de_leche', 'ultraesfera', 'alfajor_triple', 'pan_casero'],
  ];
  const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  for (const [id, m] of Object.entries(OUTDOOR)) {
    for (const it of m.items ?? []) {
      if (!COMMON.has(it.item) || String(it.id).endsWith('_fall')) continue;
      const hi = mapBand(id)?.[1] ?? 0;
      const pool = POOLS[hi <= 12 ? 0 : hi <= 36 ? 1 : 2];
      it.item = pool[hash(String(it.id)) % pool.length];
    }
  }
}

// What the player finds and can buy follows the story: mates and shops scale with how far along the route the place is.
const MATES = ['te_marcela', 'mate', 'mate_dulce', 'dulce_de_leche'];
const mateAt = (id) => {
  const hi = mapBand(id)?.[1];
  return hi === undefined ? null : MATES[hi <= 12 ? 0 : hi <= 30 ? 1 : hi <= 48 ? 2 : 3];
};
const capMate = (item, id) => {
  const k = MATES.indexOf(item), cap = mateAt(id);
  return k < 0 || cap === null ? item : MATES[Math.min(k, MATES.indexOf(cap))];
};
for (const [id, m] of Object.entries(OUTDOOR)) {
  for (const it of m.items ?? []) it.item = capMate(it.item, id);
  for (const n of m.npcs ?? []) {
    if (n.script === 'route_quest') n.reward = capMate(n.reward, id);
    if (n.script === 'route_fog') n.reward = mateAt(id) ?? 'mate';
  }
}

const SHOP_TIERS = [
  [4, ['esfera', 'te_marcela', 'ruda', 'repelente']],
  [9, ['esfera', 'te_marcela', 'ruda', 'aloe', 'repelente', 'alfajor']],
  [16, ['esfera', 'superesfera', 'te_marcela', 'mate', 'ruda', 'aloe', 'linimento', 'despertador', 'alfajor', 'repelente', 'cuerda_huida', 'refuerzo_ataque', 'refuerzo_defensa']],
  [24, ['superesfera', 'mate', 'ruda', 'aloe', 'linimento', 'despertador', 'alfajor', 'repelente', 'repelente_super', 'cuerda_huida', 'refuerzo_ataque', 'refuerzo_defensa', 'refuerzo_especial', 'refuerzo_velocidad']],
  [30, ['superesfera', 'ultraesfera', 'mate', 'mate_dulce', 'aloe', 'despertador', 'alfajor', 'torta_frita', 'repelente_super', 'cuerda_huida', 'refuerzo_precision', 'refuerzo_resistencia']],
  [99, ['ultraesfera', 'mate_dulce', 'dulce_de_leche', 'aloe', 'despertador', 'torta_frita', 'chivito', 'repelente_max', 'cuerda_huida', 'concentracion', 'refuerzo_precision']],
];
for (const stop of STOPS) {
  if (stop.kind !== 'city') continue;
  const i = STOP_INDEX[stop.id];
  const tier = (SHOP_TIERS as any[]).find(([lim]) => i < lim)[1];
  for (const d of OUTDOOR[stop.id]?.doors ?? []) {
    const to = typeof d === 'string' ? d : d.to;
    if (!/^shop_/.test(to) || !INTERIOR[to]) continue;
    for (const n of INTERIOR[to].npcs) {
      if ((n.script !== 'shop' && n.script !== 'shop_carta') || n.fixedStock) continue;
      const keep = (n.stock ?? []).filter((x) => /^(piedra_|mt_)/.test(x) && i >= 12);
      n.stock = [...tier, ...keep];
    }
  }
}

const MO_BLOCKS = [
  ['r_belen_artigas', 'corte'],
  ['ruta30', 'surf'],
  ['r_tupambae_melo', 'fuerza'],
  ['r_piriapolis_minas', 'destello'],
];
(function placeFieldMoveBlocks() {
  const solid = (c) => !!TILE_INFO[c]?.solid;
  for (const [id, kind] of MO_BLOCKS) {
    const m = OUTDOOR[id];
    if (kind === 'destello') { makeCave(m); continue; }
    const npcCols = new Set((m.npcs ?? []).flatMap((n) => [n.x - 1, n.x, n.x + 1]));
    const rows = m.tiles;
    const mid = Math.floor(rows[0].length / 2) + (kind === 'surf' ? 0 : 3);
    // First column near the middle with no NPC around it and a road tile to anchor on.
    let x = mid;
    for (let d = 0; d < 30; d++) {
      const c = [mid + d, mid - d].find((cx) => !npcCols.has(cx) && !npcCols.has(cx + 1) && !npcCols.has(cx + 2) && rows.filter((r) => r[cx] === '=').length === (kind === 'fuerza' ? 1 : rows.filter((r) => r[cx] === '=').length || -1));
      if (c !== undefined) { x = c; break; }
    }
    const set = (cx, y, ch) => { rows[y] = rows[y].slice(0, cx) + ch + rows[y].slice(cx + 1); };
    const gap = rows.findIndex((r) => r[x] === '=');
    for (let y = 0; y < rows.length; y++) {
      const ch = rows[y][x];
      if (solid(ch) && ch !== '%') continue;
      if (kind === 'corte') set(x, y, '%');
      else if (kind === 'surf') { set(x, y, '~'); set(x + 1, y, solid(rows[y][x + 1]) ? rows[y][x + 1] : '~'); }
      else if (y === gap) set(x, y, '\\');
      else set(x, y, 'q');
    }
    const blocked = [...(m.items ?? []), ...(m.npcs ?? [])].filter((o) => solid(rows[o.y][o.x]) || rows[o.y][o.x] === '~' || rows[o.y][o.x] === '%');
    if (blocked.length) fitToMap(rows, blocked, new Set([...(m.items ?? []), ...(m.npcs ?? [])].filter((o) => !blocked.includes(o)).map((o) => `${o.x},${o.y}`)));
    if (kind === 'fuerza') for (const cx of [x + 1, x + 2, x - 1, x - 2]) if (solid(rows[gap][cx])) set(cx, gap, '.');
  }
})();

for (const id of TIDY) {
  tidyMap(OUTDOOR[id]);
  openMap(OUTDOOR[id]);
  grassBlocks(OUTDOOR[id]);
  signRoute(OUTDOOR[id], id, MAPS);
  // height comes last, once signs and hidden items are in place: terraces across the long routes, plateaus off the way
  if (!LOCALITY_IDS.has(id)) { terraceMap(OUTDOOR[id]); plateauMap(OUTDOOR[id], id); }
}
// Towns (hand-drawn ones too): doors open onto the streets, cities get a plaza and localities lose stray wall
// tiles; each city is paved with its own set (CITY_SETS, drawn through drawTheme).
for (const stop of STOPS) {
  const m = OUTDOOR[stop.id];
  if (!m || (stop.kind !== 'city' && stop.kind !== 'loc')) continue;
  const city = stop.kind === 'city';
  townMap(m, { city, plaza: city && stop.id !== 'fraybentos' && stop.id !== 'montevideo' });
  if (CITY_SETS[stop.id]) m.set = stop.id;
}
// Cities the editor has not redrawn get a sign beside the gym, the Policlínica and the almacén.
for (const stop of STOPS) {
  if (stop.kind !== 'city' || !OUTDOOR[stop.id] || MAP_OVERRIDES[stop.id]?.tiles) continue;
  signCity(OUTDOOR[stop.id], stop.gym ? LEADERS[stop.gym] : undefined);
}

// What the map editor sees as "the original" (before its own changes), then the editor's changes on top.
// Scenery over open grass on routes and in localities (before the editor baseline below, so it is not an "edit").
const LOCALITIES = new Set(STOPS.filter((st) => st.kind === 'loc').map((st) => st.id));
scatterDecor(MAPS, (id) => id.startsWith('r_') || id.startsWith('ruta') || LOCALITIES.has(id));

// Houses get their furniture once every resident is in place (the player wakes up at 6,5 in their own house).
furnishHouses(INTERIOR, { casa_jugador: [[6, 5]] });
// Each house, almacén and Policlínica gets its door on a side of its own (outside and inside, same side): door-variety.ts.
const EDITS = effectiveOverrides(MAP_OVERRIDES); // en «Probar en el juego» incluye los borradores del editor
setDoorSides(EDITS); // el lado de la puerta elegido a mano en el editor
varyDoors(OUTDOOR, INTERIOR);

for (const m of Object.values(OUTDOOR)) offCliffs(m);

export const MAP_ORIGINALS = Object.fromEntries(Object.entries(MAPS).map(([id, m]) => {
  const keys = npcKeys(m.npcs);
  return [id, {
    tiles: [...m.tiles],
    npcs: (m.npcs ?? []).map((n, i) => ({ key: keys[i], x: n.x, y: n.y, look: n.look, dir: n.dir, text: n.text && !n.script && !n.trainer ? [].concat(n.text) : null, kind: n.trainer ? 'trainer' : n.script ? 'script' : n.critter ? 'critter' : n.blocker ? 'blocker' : 'npc', name: n.name ?? n.trainer?.name ?? null, wander: !!n.wander })),
    items: (m.items ?? []).map((it) => ({ id: it.id, x: it.x, y: it.y, item: it.item, ...(it.hidden ? { hidden: true } : {}) })),
    doors: (m.doors ?? []).map((d) => (typeof d === 'string' ? d : { ...d })),
    signs: [...(m.signs ?? [])],
    warps: (m.warps ?? []).map((w) => ({ x: w.x, y: w.y, to: w.to, tx: w.tx, ty: w.ty })),
    top: m.top ? [...m.top] : undefined as string[] | undefined,
    coll: m.coll ? [...m.coll] : undefined as string[] | undefined,
    elev: m.elev ? [...m.elev] : undefined as string[] | undefined,
  }];
}));
applyMapEdits(MAPS, EDITS);
// Foto del mapa con los cambios del editor y antes de lo que el juego agrega solo (lo que sigue): el editor muestra la diferencia.
export const MAP_EDITED: Record<string, EditedSnap> = Object.fromEntries(Object.entries(MAPS).map(([id, m]) => [id, snapAfterEdits(m)]));
addGorritiNet(OUTDOOR); // la red del PP en la costa este de Isla Gorriti
addGorritiScene(OUTDOOR); // «El canto de Gorriti»: la piedra alta, el campamento, el PP y la gente de la isla
varyDoors(OUTDOOR, INTERIOR); // again for the towns the editor redrew (same result where it already ran)
// Limpieza de tiles heredados en overrides e identidad uruguaya en ciudades con edición manual.
(function polishOverriddenMaps() {
  const replaceChar = (id: string, from: string, to: string, limit = Infinity) => {
    const m = OUTDOOR[id];
    if (!m) return;
    let n = 0;
    m.tiles = m.tiles.map((row) => [...row].map((c) => (c === from && n < limit ? (n++, to) : c)).join(''));
  };
  // Tiles sueltos de Puente Carmelo que quedaron fuera de Carmelo
  replaceChar('rivera', '\ue201', 'c');
  replaceChar('r_rosario_sanjose', '\ue201', '=');
  replaceChar('r_rosario_sanjose', '\ue200', '=');
  // Fray Bentos: las torres genéricas junto al Anglo pasan a ser las chimeneas históricas de ladrillo
  replaceChar('fraybentos', 'z', 'Ɗ', 2);
  // Rivera: Obelisco de la Plaza Internacional en la frontera seca
  replaceChar('rivera', 'Γ', 'Ɔ', 1);
  // Helper seguro: coloca un adorno solo en una casilla caminable libre (pasto, flores o plaza empedrada, sin NPC, ítem ni bloqueo de paso)
  const placeSafe = (id: string, ch: string, candidates: [number, number][]) => {
    const m = OUTDOOR[id];
    if (!m) return;
    const busy = new Set([...(m.npcs ?? []).map((n) => `${n.x},${n.y}`), ...(m.items ?? []).map((i) => `${i.x},${i.y}`)]);
    for (const [x, y] of candidates) {
      if (y <= 1 || y >= m.tiles.length - 2 || x <= 1 || x >= m.tiles[0].length - 2) continue;
      if (busy.has(`${x},${y}`)) continue;
      const cur = m.tiles[y][x];
      if (cur !== '.' && cur !== 'f' && cur !== 'c') continue;
      // Asegura que sus 8 vecinos no queden encerrados: al menos 6 vecinos caminables o borde
      let open = 0;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nc = m.tiles[y + dy]?.[x + dx];
        if (nc && !TILE_INFO[nc]?.solid) open++;
      }
      if (open < 3) continue;
      m.tiles[y] = m.tiles[y].slice(0, x) + ch + m.tiles[y].slice(x + 1);
      return;
    }
  };
  // Carmelo: parral con uvas y barricas de bodega en la orilla + bote en el arroyo de las Vacas
  placeSafe('carmelo', 'ƃ', [[19, 14], [20, 14], [18, 15], [21, 14]]);
  placeSafe('carmelo', 'ƌ', [[21, 15], [20, 15], [17, 15], [22, 15]]);
  const car = OUTDOOR.carmelo;
  if (car && car.tiles[14]?.[2] === '~') car.tiles[14] = car.tiles[14].slice(0, 2) + 'β' + car.tiles[14].slice(3);
  // San José de Mayo: rueda de mate en la plaza y puesto regional (sustituye el tablado genérico si estaba)
  replaceChar('sanjose', 'ƍ', 'Ɣ', 1);
  if (!OUTDOOR.sanjose?.tiles.some((r) => r.includes('Ɣ'))) placeSafe('sanjose', 'Ɣ', [[22, 15], [21, 14], [23, 14], [21, 11], [23, 11]]);
  placeSafe('sanjose', 'ƈ', [[18, 11], [26, 11], [19, 16], [25, 16]]);
  // Artigas: carroza de carnaval propia sobre la avenida; Treinta y Tres: escenario del Festival del Olimar
  replaceChar('artigas', 'ƍ', 'ƕ', 1);
  replaceChar('quebrada', 'ƍ', 'Ɩ', 1);
  // Colonia del Sacramento: puesto artesanal del Barrio Histórico
  placeSafe('colonia', 'ƈ', [[18, 27], [15, 27], [18, 21]]);
  // Mercedes: aparición temprana del Campeón Obdulio mirando el río Negro en la costanera
  const mer = OUTDOOR.mercedes;
  if (mer) {
    const ob: any = { x: 18, y: 9, look: 'champion', dir: 'up', name: 'Hombre de la rambla', cond: (f) => !f.badge6, script: 'obdulio_mercedes' };
    fitToMap(mer.tiles, [ob]);
    mer.npcs.push(ob);
  }
})();
// Enriquecimiento de rutas y secretos con MO (Canoa, exploración de senderos, estancias y lagunas).
(function enrichRoutesAndPOIs() {
  const addNpc = (id: string, npc: any) => {
    const m = OUTDOOR[id];
    if (!m) return;
    const busy = new Set<string>([...(m.npcs ?? []).map((n: any) => `${n.x},${n.y}`), ...(m.items ?? []).map((it: any) => `${it.x},${it.y}`)]);
    const taken = new Set(busy);
    fitToMap(m.tiles, [npc], taken);
    const ch = m.tiles[npc.y]?.[npc.x];
    if (ch && !TILE_INFO[ch]?.solid && !busy.has(`${npc.x},${npc.y}`)) (m.npcs ??= []).push(npc);
  };
  const addItem = (id: string, it: any) => {
    const m = OUTDOOR[id];
    if (!m) return;
    const ch = m.tiles[it.y]?.[it.x];
    if (!ch || TILE_INFO[ch]?.solid) return;
    const taken = new Set<string>([...(m.npcs ?? []).map((n: any) => `${n.x},${n.y}`), ...(m.items ?? []).map((o: any) => `${o.x},${o.y}`)]);
    if (!taken.has(`${it.x},${it.y}`)) (m.items ??= []).push(it);
  };
  // Ruta 21 (Carmelo - Colonia): flora ribereña y frasco olvidado en el claro norte
  addNpc('ruta1', { x: 37, y: 43, look: 'campesina', dir: 'left', name: 'Botánica Rosa', text: ['A orillas del arroyo San Juan crecen ceibos jóvenes y yuyos medicinales que poca gente reconoce.', 'Entre el pasto alto cerca del bosque siempre queda algún frasco olvidado por los viajantes.'] });
  addItem('ruta1', { x: 5, y: 21, item: 'te_marcela', id: 'ruta1_hid_flora', hidden: true });
  // Ruta 21 grande (piloto de mapas): un entrenador por zona (viñedos, costa, cantera) y algo para encontrar en cada rincón
  addNpc('ruta1', { x: 25, y: 7, look: 'campesina', dir: 'down', sight: 4, trainer: TR('r1_vina', 'Lucía', 'Viñatera', [['hormiga', 3], ['oruga', 3]], 90, 'Estas parras son de mi familia. Si querés pasar entre ellas, primero una batalla.', 'Bueno, me ganaste limpio.', 'La bodega del fondo hace el tannat más fuerte del departamento.', 'campesina') });
  addNpc('ruta1', { x: 13, y: 30, look: 'estudiante', dir: 'left', sight: 4, trainer: TR('r1_costa', 'Bruno', 'Estudiante', [['teruterito', 3], ['hornerito', 3]], 90, 'Vine a estudiar las aves de la costa. ¿Probamos?', 'Anotado: perdí.', 'Por la playa se llega igual a Colonia, pero el camino del campo es más corto.') });
  addNpc('ruta1', { x: 7, y: 36, look: 'pescador', dir: 'right', sight: 3, trainer: TR('r1_pesca', 'Héctor', 'Pescador', [['pejerrey', 4]], 100, 'Shh, que se espantan los pejerreyes. Bueno, ya se espantaron. Peleemos.', 'Hoy no es mi día.', 'Con una caña se pesca en cualquier orilla de la ruta.') });
  addNpc('ruta1', { x: 36, y: 56, fixed: true, look: 'obrero', dir: 'right', sight: 4, trainer: TR('r1_cantera', 'Walter', 'Obrero', [['tatu', 4], ['hormiga', 4]], 110, 'La cantera está cerrada, pero yo sigo viniendo. Es la costumbre.', 'Piedra dura, criatura blanda.', 'Arriba de la piedra grande hay algo que dejó un compañero. Se sube por la escalera del sur.') });
  addItem('ruta1', { x: 24, y: 37, item: 'superesfera', id: 'ruta1_claro' });
  addItem('ruta1', { x: 41, y: 54, item: 'piedra_basalto', id: 'ruta1_cantera' });
  addItem('ruta1', { x: 11, y: 50, item: 'mate', id: 'ruta1_playa', hidden: true });
  addItem('ruta1', { x: 31, y: 15, item: 'repelente', id: 'ruta1_vina', hidden: true });
  addItem('ruta1', { x: 39, y: 30, item: 'pan_casero', id: 'ruta1_estancia' });
  // Colonia grande: algo para encontrar en el Barrio Histórico, la rambla y la playa
  addItem('colonia', { x: 11, y: 31, item: 'esfera', id: 'colonia_ruinas', hidden: true });
  addItem('colonia', { x: 16, y: 40, item: 'mate', id: 'colonia_rambla', hidden: true });
  addItem('colonia', { x: 69, y: 40, item: 'alfajor', id: 'colonia_playa' });
  // Ruta 30 (Tacuarembó - Rivera): orilla oeste accesible con Canoa + tropero fronterizo
  addItem('ruta30', { x: 26, y: 21, item: 'piedra_agata', id: 'ruta30_canoa0' });
  addNpc('ruta30', { x: 31, y: 21, look: 'gaucho', dir: 'left', name: 'Tropero Leandro', text: ['Esta senda fronteriza cruza montes cerrados y pasos de arroyo que pocos mapas dibujan.', 'Del otro lado del agua, en la costa oeste, dicen que los antiguos troperos dejaron piedras brillantes.'] });
  // Camino Casupá - Florida: casco viejo del potrero sur y laguna reflejando las sierras
  addNpc('r_casupa_florida', { x: 45, y: 28, look: 'gaucho', dir: 'down', name: 'Capataz Néstor', text: ['Estos potreros de piedra tienen más de un siglo. Por el sur todavía quedan galpones y pasadas viejas.', 'Adentro del corral sur siempre queda algo útil para el caminante que se anima a revisar.'] });
  addItem('r_casupa_florida', { x: 46, y: 30, item: 'pan_casero', id: 'rcf_estancia0' });
  addNpc('r_casupa_florida', { x: 71, y: 22, look: 'pescador', dir: 'up', name: 'Pescador Fermín', text: ['Las mañanas despejadas esta laguna refleja las sierras como un espejo.', 'Siempre se oye el chapoteo de los sapos y algún yacaré joven en la orilla.'] });
})();
// The egg: after the first medal, Tabárez's assistant comes walking up to the player as they leave the Trinidad gym
// (placed after the editor's patches so the gym door is where the player sees it).
(function placeEggAssistant() {
  const m = OUTDOOR.trinidad;
  const k = (m?.doors ?? []).findIndex((d) => (typeof d === 'string' ? d : d.to) === 'gym_trinidad');
  if (k < 0) return;
  let n = 0, door = null;
  m.tiles.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'D' && n++ === k) door = { x, y }; }));
  if (!door) return;
  const cond = (f) => f.badge1 && !f.got_huevo;
  const npc: any = { x: door.x, y: door.y + 4, look: 'clerk', dir: 'up', id: 'ayudante_huevo', name: 'Gonzalo', arrive: true, cond, script: 'huevo_ayudante' };
  fitToMap(m.tiles, [npc]);
  m.npcs.push(npc);
  (m.triggers ??= []).push({ x: door.x - 6, y: door.y + 1, w: 13, h: 2, script: 'huevo_ayudante', cond });
})();

// Fray Bentos harbour: the Buquebus is moored at the end of the pier (the pier is drawn in the map editor, the ship is
// added here, after the editor's patches). A sailor stands at the end of the pier and does not let anyone board without
// the ticket; the hull tile in front of the pier is the gangway to the ship's main deck. When the ferry quest is done the
// ship and the pier extension vanish for good.
{
  const fb: any = OUTDOOR.fraybentos;
  const put = (x, y, c) => { fb.tiles[y] = fb.tiles[y].slice(0, x) + c + fb.tiles[y].slice(x + 1); };
  const flagTiles: any[] = [];
  const X0 = 1, Y0 = 26;
  for (let iy = 0; iy < SHIP_H; iy++) for (let ix = 0; ix < SHIP_W; ix++) { put(X0 + ix, Y0 + iy, shipChar(ix, iy)); flagTiles.push({ flag: 'ferry_done', x: X0 + ix, y: Y0 + iy, ch: '~' }); }
  for (const y of [25, 26]) { put(3, y, 'b'); flagTiles.push({ flag: 'ferry_done', x: 3, y, ch: '~' }); }
  // the ship hull's gangway tile sits just below the pier end, at (3, 27)
  fb.flagTiles = flagTiles;
  (fb.warps ??= []).push({ x: 3, y: 27, to: 'ferry_1', tx: 11, ty: 4 });
  // the road north (to Young) is overgrown: real thickets, opened with the Machete (after the editor's patches, which redraw the tiles)
  for (let x = 0; x < fb.tiles[0].length; x++) {
    if (fb.tiles[0][x] === '#') continue;
    for (const [tx, ty] of [[x, 0], [x - 1, 1], [x, 1], [x + 1, 1]]) if (fb.tiles[ty][tx] !== '#') put(tx, ty, '%');
  }
  addFrayBentosStory(fb);
  // On the ferry every trainer notices the player from far away: the rooms are big and they must not be dodged.
  for (const [id, m] of Object.entries(INTERIOR) as [string, any][]) if (id.startsWith('ferry')) for (const n of m.npcs ?? []) if (n.trainer && !n.adjacent) n.sight = Math.max(n.sight ?? 3, 14);
  addCityEvents(OUTDOOR);
  addFavors(OUTDOOR);
  addYaguareteCamp(OUTDOOR.minas); // el campamento de los cazadores de «Las huellas de la sierra»
  addMiniStories(OUTDOOR, INTERIOR);
  addAmistad(OUTDOOR);
  addFiesta(OUTDOOR);
  addLeyendas(OUTDOOR);
  clearPierFolk(OUTDOOR.paysandu);
  (fb.npcs ??= []).push({ x: 3, y: 25, look: 'sailor', dir: 'down', blocker: true, name: 'Marinero del muelle', text: ['El Buquebus "China Zorrilla" zarpa pronto. Sin ticket no sube nadie.', 'Los pasajes los despachan en la empresa. Preguntá por el pueblo.'], cond: (f) => !f.got_ticket });
}

import { addSwimmers, gateSwimmers } from './swimmers.ts';
addSwimmers(MAPS, ['paysandu', 'fraybentos', 'gorriti_mar', 'gorriti', 'punta']);
gateSwimmers(MAPS);
import { addTolls } from './toll.ts';
addTolls(OUTDOOR);
import { addCheckpoints } from './checkpoints.ts';
addCheckpoints(OUTDOOR);
// Postes indicadores con flechas en los cruces de camino de todos los mapas de afuera (fingerposts.ts).
import { addFingerposts } from './fingerposts.ts';
export const FINGERPOSTS = addFingerposts(OUTDOOR, MAPS);
import { aimRouteTrainers } from './route-folk.ts';
aimRouteTrainers(OUTDOOR);
import { registerPlaces } from './quest-marks.ts';
registerPlaces(MAPS);

// A trainer's class decides how the person looks (a Ciclista is drawn as a cyclist, not as an old man), and the person
// shown in battle is the one met in the world: same look, whatever was written when the trainer was built.
const CLASS_LOOK: [RegExp, string[]][] = [
  [/ciclista/i, ['ciclista']], [/camionero/i, ['camionero']], [/cartero|telegrafista|ferroviari/i, ['cartero']],
  [/almacener|pulper/i, ['almacenero']], [/maitre|cociner/i, ['cocinero']], [/hincha|futbolista|finalista/i, ['hincha']],
  [/surfista|bañista|guardavidas|nadador/i, ['swimmer']], [/^pescador/i, ['pescador']], [/marinero|navegante|tripulante|remero/i, ['sailor']],
  [/estudiante|aprendiz|aspirante/i, ['estudiante']], [/bi[oó]log|naturalista|ornit[oó]log|entom[oó]log|espele|apicult|geólog|botánic/i, ['biologo']],
  [/obrero|estibador|minero|electricista|operario|herrero|ingenier/i, ['obrero']], [/turista|viajero|azafata|caminante|campista|montañista/i, ['turista']],
  [/maestra|docente|archivista/i, ['maestra']], [/cañera|sandiera|viñatera|alfarera|agrónoma|paisana|campesin/i, ['campesina']],
  [/viñatero|colono|tambero|tropero|arriero|ganadero|esquilador|domador/i, ['gaucho']],
];
for (const m of Object.values(MAPS) as any[]) {
  for (const n of m.npcs ?? []) {
    if (!n.trainer || !n.look || n.look === 'ball') continue;
    const cls: string = n.trainer.cls ?? '';
    if (!/PP|Líder|Comandante|Capataz PP/.test(cls)) {
      const rule = CLASS_LOOK.find(([re]) => re.test(cls));
      if (rule && !rule[1].includes(n.look)) n.look = rule[1][0];
    }
    n.trainer.look = n.look;
  }
}
// The swimmer sprite is a person in the water: anyone standing on land or indoors (a beach-goer, a lifeguard, a
// neighbour in a house) is drawn as a tourist (a girl in a pink swim ring) instead, in the world and in battle.
for (const m of Object.values(MAPS) as any[]) {
  for (const n of m.npcs ?? []) {
    if (n.look !== 'swimmer' || m.tiles?.[n.y]?.[n.x] === '~') continue;
    n.look = 'turista';
    if (n.trainer) { n.trainer.look = 'turista'; n.trainer.beachGirl = true; } // the tourist is drawn as a girl in a pink ring: she gets a girl's name
  }
}

// One local in each city talks the way people talk there (border portuñol, the eastern "tú", country speech...).
import { addRegionalSpeech } from './regional-speech.ts';
addRegionalSpeech(OUTDOOR);

// Plain, everyday Uruguayan first names for the trainers on the road (after the looks above are final: the name follows the person drawn).
import { nameTrainers } from './trainer-names.ts';
nameTrainers(MAPS);

// Avoid a generic exit blocker stacked onto the exact tile of a story gate NPC (e.g. Colonia after map-overrides).
for (const m of Object.values(OUTDOOR) as any[]) {
  const gates = new Set((m.npcs ?? []).filter((n: any) => n.script === 'town_gate').map((n: any) => `${n.x},${n.y}`));
  if (gates.size) m.npcs = (m.npcs ?? []).filter((n: any) => !(n.blocker && gates.has(`${n.x},${n.y}`)));
}

// Last of all: nobody added along the way (stories, festivals, swimmers...) stands on the edge of a plateau.
for (const m of Object.values(OUTDOOR)) offCliffs(m);

// What the game placed by itself, moved or taken out in the map editor (the `game` part of a patch). GAME_PLACED keeps
// what the game had put in those maps before that, so the editor can show it and put it back.
export const GAME_PLACED: Record<string, GameExtras> = {};
for (const [id, e] of Object.entries(EDITS as Record<string, any>)) {
  if (!e?.game || !MAPS[id]) continue;
  const X = gameExtras(MAPS[id], MAP_EDITED[id]);
  GAME_PLACED[id] = { ...X, tiles: X.tiles.map((t) => ({ ...t })), top: X.top.map((t) => ({ ...t })), npcs: X.npcs.map((n) => ({ ...n })), items: X.items.map((it) => ({ ...it })) };
  applyGameEdits(MAPS[id], MAP_EDITED[id], e.game);
}
/** What the game places by itself in a map, as it does before the editor's `game` changes. */
export const gamePlaced = (id: string): GameExtras => GAME_PLACED[id] ?? gameExtras(MAPS[id], MAP_EDITED[id]);
