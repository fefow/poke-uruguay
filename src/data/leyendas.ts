// The five legends and the Maestro Tabárez as a mentor.
//
// During the journey, one storyteller per legend tells what the old people say about it (ev_ley_<species>), and four of
// them are caught in their own place, each with its own mini story (mini-stories.ts). Only the Cardenal Azul waits for
// the Liga: Tabárez opens the last chapter in his laboratorio («El regreso del pampero», mini story `cardenal`), and when
// the bird is caught he closes the record of the Proyecto Pampero. He also listens to every other legend the player
// brings and rewards it, in any order, and says a word more when the five are together.
//
// Before that, every time the player comes back to Carmelo, Tabárez has something to say about the latest thing that
// happened on the road (ev_tab_<n>), and the people who left the Equipo PP turn up again once it is dissolved.
import { TILE_INFO } from '../gfx/tiles.ts';
import { spot } from './mini-stories.ts';

type Legend = {
  key: string; name: string;
  teller: { map: string; near: [number, number]; look: string; name: string };
  tale: string[];            // what the storyteller says
  lead: string[];            // Tabárez's partial lead, once the legend can be found
  told: string[];            // Tabárez, when the player comes back with it
  prize: [string, number];
  needs: string[];           // flags that must be set before it shows up (besides `champion`)
  story?: string;            // set by the legend's own mini story (mini-stories.ts), the last step before it shows up
};

/** In the order they can be found. */
export const LEYENDAS: Legend[] = [
  {
    key: 'pamperon', name: 'Cardenal Azul', needs: ['got_pluma'], story: 'ev_ms_cardenal_3',
    teller: { map: 'ecilda', near: [15, 13], look: 'abuela', name: 'Abuela' },
    tale: ['Mi madre tendía la ropa mirando el cielo. Si pasaba el cardenal azul, la dejaba colgada toda la noche.', 'Decía que detrás de él venía el pampero, y que al otro día amanecía limpio y frío.', 'Hace años que no lo veo pasar. Y hace años que la niebla no se va del todo.'],
    lead: ['Las dos antenas están apagadas. Martín te espera al pie de la Quebrada de los Cuervos.', 'Todo pájaro vuelve a su nido. Llevá la pluma: sin ella no baja.'],
    told: ['Lo trajiste. No encerrado: con vos, que es otra cosa.', 'Díaz quiso una jaula. Vos le ofreciste compañía, y él eligió. Esa es toda la diferencia entre su proyecto y el nuestro.'],
    prize: ['ultraesfera', 5],
  },
  {
    key: 'ballenaplata', name: 'Ballenaplata', needs: [],
    teller: { map: 'paloma', near: [18, 6], look: 'pescador', name: 'Pescador viejo' },
    tale: ['En invierno, frente a Maldonado, canta una ballena del color de la plata.', 'Cuando canta, los pescadores apagamos el motor. No es por respeto: es que el mar se queda quieto y da miedo hacer ruido.', 'Nadie la vio desde la playa. Hay que estar en el agua.'],
    lead: ['Una bióloga marina pasa los inviernos en Isla Gorriti, frente a Maldonado. Grabó un canto que dura horas y calma el oleaje.', 'Este año me escribió preocupada: el canto no volvió. Desde la playa no se la ve; los que la oyeron estaban en el agua.'],
    story: 'ev_ms_ballena_3',
    told: ['Ballenaplata. La oí una sola vez, de joven, desde un bote prestado.', 'El Cardenal ordena el viento y ella ordena el mar. Empiezo a creer que cada parte del país tiene quien la cuide.'],
    prize: ['dulce_de_leche', 2],
  },
  {
    key: 'soldemayo', name: 'Soldemayo', needs: [],
    teller: { map: 'quebrada', near: [20, 20], look: 'oldman', name: 'Profesor jubilado' },
    tale: ['Esta ciudad lleva el número de los que cruzaron el río en 1825 para empezar la independencia.', 'Mi maestra decía que el sol de la bandera tiene cara porque alguien lo vio así: un sol que mira.', 'Según ella, baja a mirar cuando un pueblo entero iza su bandera. La última vez fue sobre la Piedra Alta, en Florida, y de eso hace mucho.'],
    lead: ['En Florida, una maestra quiere que su escuela jure la bandera sobre la Piedra Alta, como se hizo en 1825.', 'Me escribió que este año le faltan cosas para hacerlo. Los viejos de Florida dicen que ese día el sol bajó a mirar.'],
    story: 'ev_ms_sol_3',
    told: ['El sol de la bandera. Pensé que era una figura, no una criatura.', 'Bajó a mirar una escuela entera izando su bandera. Hay leyendas que se cuidan solas, mientras alguien se acuerde de izarla.'],
    prize: ['chivito', 2],
  },
  {
    key: 'yaguarete', name: 'Yaguareté', needs: [],
    teller: { map: 'casupa', near: [14, 12], look: 'gaucho', name: 'Tropero' },
    tale: ['Mi bisabuelo decía que al último yaguareté lo mataron hace más de cien años.', 'Yo arreo ganado por estas cuchillas desde gurí. Hay noches, cerca de Minas, en que la tropa entera se queda quieta mirando los cerros.', 'A un animal que no existe no se lo mira así.'],
    lead: ['Almada midió algo raro en las sierras de Minas: noches enteras sin un solo grillo.', 'Un investigador de fauna puso cámaras en esos cerros. Si alguien sabe qué anda por ahí, es él.'],
    story: 'ev_ms_yaguarete_4',
    told: ['El Yaguareté. Lo dimos por extinto y nos estuvo mirando todo este tiempo.', 'No lo trates como un trofeo. Es lo más antiguo que camina por este país. O casi.'],
    prize: ['garrapinada', 2],
  },
  {
    key: 'ombu', name: 'Ombú', needs: [],
    teller: { map: 'sarandi', near: [16, 12], look: 'oldman', name: 'Paisano' },
    tale: ['En la llanura un ombú solo se ve desde una legua. Por eso los viejos se guiaban por ellos.', 'Mi abuelo hablaba de uno que no estaba nunca dos veces en el mismo lugar. Decía que toda criatura bajó alguna vez de su sombra.', 'Según él, solo se queda quieto donde las criaturas del campo vuelven a su sombra. Yo nunca lo vi.'],
    lead: ['Queda una leyenda, la más vieja. Dicen que toda criatura descendió de su sombra.', 'La maestra de Sarandí Grande me escribió: sus alumnos vieron un ombú enorme en el potrero, y al otro día no estaba. Desde entonces el campo está callado.'],
    story: 'ev_ms_ombu_3',
    told: ['El Ombú. Entonces era cierto: hay un árbol del que bajó todo lo demás.', 'Guardalo bien. No hay otro.'],
    prize: ['pan_casero', 3],
  },
];

const tellFlag = (k: string) => `ev_ley_${k}`;
const toldFlag = (k: string) => `ev_ley_ok_${k}`;

/** What Tabárez says about the road so far: the latest thing that happened and that he has not commented yet. */
const NEWS: [string, string[]][] = [
  ['badge1', ['Elena me escribió desde Trinidad. Dice que tu equipo pisa firme.', 'El huevo que te llevó Gonzalo apareció entre los pajonales de Palmitas. Cuando nazca, contame qué salió.']],
  ['marta_help', ['Marta me mandó copia de los planos que le quisieron sacar en la cueva. Son máquinas de niebla, {player}.', 'Conozco la letra de los márgenes. Ojalá me equivoque.']],
  ['anglo_pp', ['Desde Fray Bentos duermo mal. Te debía esa verdad desde el primer día.', 'El Medidor de Niebla lo armamos Díaz y yo para estudiar el cielo. Ahora sirve para saber cuánto le falta a él para taparlo.']],
  ['represa_clear', ['Vi desde acá cómo volvía la luz al litoral. Fue la Represa, ¿no?', 'Garúa es ingeniera. Díaz siempre supo rodearse de gente capaz y convencerla de que hacía un bien.']],
  ['torre_clear', ['Me llamaron de la cooperativa de Artigas: la Torre de Niebla está apagada y el Cuareim volvió a verse.', 'Bruma cree de verdad que cuida el clima. Díaz le dice a cada uno lo que quiere oír.']],
  ['quebrada_clear', ['Veinte años esperé para verlo volar otra vez. Todavía me tiemblan las manos.', 'Guardá bien esa pluma. El Cardenal no se la deja a cualquiera.']],
  ['lamp_returned', ['El farero de Cabo Polonio me mandó saludos. Dice que la luz gira como antes y que los barcos volvieron a pasar cerca.']],
  ['obs_clear', ['Almada volvió. Trajo el registro del Observatorio y pidió trabajo, de lo que fuera.', 'Le dije que acá siempre hay viento para medir. Está ahí, con los instrumentos.']],
  ['pp_clear', ['La fábrica de Minas está parada. Queda Díaz, y lo conozco: no va a esperar sentado.', 'Cuando tengas las doce medallas, buscalo en el puerto de Montevideo. Yo voy a estar cerca.']],
  ['anglo_clear', ['Díaz declaró dos días seguidos. Entregó los planos de todas las torres.', '{rival} está revisando conmigo lo que le mandó al PP. No fue culpa suya, pero quiere repararlo.', 'A vos te queda lo tuyo: el Estadio Centenario.']],
];

/** Where the last chapter stands, as Tabárez sees it from the laboratorio (stages of the mini story `cardenal`). */
const chapter = (api: any) => (api.flag('caught_pamperon') ? 4 : [3, 2, 1].find((n) => api.flag(`ev_ms_cardenal_${n}`)) ?? 0);

/**
 * Tabárez in his laboratory, once the player has the PokeDex. Says the news of the road, then (after the Liga) opens and
 * follows the last chapter, the Cardenal Azul, and rewards every legend the player brings. Returns true when he said
 * something, so the caller can keep the PokeDex review short.
 */
export async function tabarezTalk(api: any): Promise<boolean> {
  const who = { name: 'Maestro Tabárez' };
  let spoke = false;
  let last = -1;
  NEWS.forEach(([flag], i) => { if (api.flag(flag) && !api.flag(`ev_tab_${i}`)) last = i; });
  if (last >= 0 && !api.flag('champion')) {
    await api.say(NEWS[last][1], who);
    spoke = true;
  }
  NEWS.forEach(([flag], i) => { if (api.flag(flag)) api.setFlag(`ev_tab_${i}`); });

  // the legends caught on the road (and, at the end, the Cardenal): each one is heard and rewarded once, in any order
  const thanks = async (l: Legend) => {
    api.setFlag(toldFlag(l.key));
    await api.say(l.told, who);
    await api.say('Esto es para el camino que falta.', who);
    await api.give(l.prize[0], l.prize[1]);
    spoke = true;
  };
  for (const l of LEYENDAS) if (l.key !== 'pamperon' && api.flag(`caught_${l.key}`) && !api.flag(toldFlag(l.key))) await thanks(l);
  if (!api.flag('champion')) return spoke;

  if (!api.flag('ev_ley_pampero')) { // the chapter opens (also for saves that heard the older post-Liga talk, ev_ley_intro)
    api.setFlag('ev_ley_pampero');
    api.setFlag('ev_ley_intro');
    await api.say(['Campeón de la Liga Oriental. Saliste de este laboratorio con una Pokeball y una carta por entregar.', 'Sentate, {player}. Tengo una noticia buena y una mala.'], who);
    await api.say(['La buena: Díaz habló. Entregó los planos de la Máquina Pampero, hoja por hoja.', 'La mala está en la última hoja. Para que la llamada de la máquina llegara a todo el país, el PP instaló dos repetidoras en lugares altos: una en Cabo Polonio y otra en Minas.', 'Siguen prendidas. Repiten el eco del viento de tu compañero, día y noche.'], who);
    await api.say(['El Cardenal oye esa llamada, da vueltas sobre el país y no baja a descansar. Si no descansa, el pampero llega cada vez más débil.', 'Mirá tu Pluma Azul. Ya no chispea.'], who);
    if (!api.flag('caught_pamperon')) await api.say(['Las antenas las armaron dos personas que hoy están del otro lado. Si alguien sabe apagarlas sin romper nada, son ellas.', 'Cuando estén las dos en silencio, Martín te va a esperar en la Quebrada de los Cuervos.'], who);
    const others = LEYENDAS.filter((l) => l.key !== 'pamperon');
    const caught = others.filter((l) => api.flag(`caught_${l.key}`)).length;
    await api.say(caught === others.length ? ['Las otras cuatro leyendas ya las encontraste vos. Falta el viento, que fue el primero.']
      : caught ? ['De las otras cuatro leyendas ya trajiste alguna. Las que faltan siguen en su lugar, esperando a quien escuche a la gente.']
      : ['Revisando los registros con Almada y con {rival} encontramos otras cuatro leyendas: el mar, el sol, el monte y un árbol.', 'Cada una vive en su lugar, y en cada rincón hay alguien que la cuenta. Ninguna tiene apuro. El Cardenal, sí.'], who);
    return true;
  }

  const st = chapter(api);
  if (st === 4 && !api.flag('ev_ley_fin')) {
    if (!api.flag(toldFlag('pamperon'))) await thanks(LEYENDAS[0]);
    api.setFlag('ev_ley_fin');
    await api.say(['Martín me contó que Brumario se fue al pueblo, a trabajar en un vivero. Bruma limpia la lámpara del faro y Garúa termina de vaciar la fábrica.', 'Todos los que estuvieron con Díaz encontraron algo que hacer con las manos. Eso también lo trajo el viento.'], who);
    await api.say(['Hace veinte años firmé un proyecto para entender el clima y casi termino ayudando a venderlo.', 'Vos hiciste lo contrario: recorriste el país, lo escuchaste y te ganaste su confianza. Eso no lo mide ningún instrumento.'], who);
    await api.say(['El registro del Proyecto Pampero se cierra hoy, con tu nombre en la última página.', 'Gracias, {player}. De parte mía, y de un cielo que vuelve a ser de nadie.'], who);
    await api.give('garrapinada', 3);
    await api.give('dulce_de_leche', 3);
    spoke = true;
  } else if (st < 4) {
    const lead = st === 0 ? (api.flag('ev_ms_cardenal_p_faro') ? ['Una antena calla. Falta la de Minas: Garúa está desarmando la fábrica.']
        : api.flag('ev_ms_cardenal_p_fabrica') ? ['Una antena calla. Falta la de Cabo Polonio: Bruma limpia la lámpara del faro.']
        : ['Las repetidoras siguen prendidas: una en Cabo Polonio, otra en Minas. La Pluma Azul sigue apagada.'])
      : st === 1 ? LEYENDAS[0].lead
      : st === 2 ? ['Martín dice que hay alguien sentado junto al nido. Andá con cuidado.', 'Llevá la pluma: sin ella no baja.']
      : ['Martín vio al Cardenal posado en el nido de la Quebrada. Te está esperando.'];
    await api.say(lead, who);
    return true;
  }
  if (st === 4 && LEYENDAS.every((l) => api.flag(`caught_${l.key}`)) && !api.flag('ev_ley_cinco')) {
    api.setFlag('ev_ley_cinco');
    await api.say(['Las cinco. El viento, el mar, el sol, el monte y el árbol, todas con la misma persona.', 'Díaz y yo creímos que el Cardenal era único. Vos encontraste a toda la familia.'], who);
    await api.give('ultraesfera', 3);
    spoke = true;
  }
  // a partial lead to one legend still out there, when there is nothing else to say
  const next = LEYENDAS.find((l) => !api.flag(`caught_${l.key}`) && l.needs.every((f) => api.flag(f)));
  if (!spoke && next) { await api.say(next.lead, who); spoke = true; }
  return spoke;
}

export const LEYENDA_SCRIPTS: Record<string, (api: any, npc?: any) => Promise<void>> = {
  /** A storyteller: tells the legend; the first time it is remembered, so Tabárez knows the player heard it. */
  async ley_cuento(api, npc) {
    const l = LEYENDAS.find((o) => o.key === npc.ley)!;
    await api.say(l.tale, { name: l.teller.name });
    api.setFlag(tellFlag(l.key));
  },
};

/** People who left the Equipo PP, back in the places where the player met them, once the PP is dissolved. */
const AFTER_PP: { map: string; near: [number, number]; look: string; name: string; text: string[] }[] = [
  { map: 'rocha', near: [10, 20], look: 'obrero', name: 'Olivera', text: ['Me llamo Olivera. Fui recluta: el alambre de San José, las geodas de Artigas, la máquina de esta laguna.', 'Tres veces me cruzaste y tres veces perdí. A la tercera entendí que estaba del lado equivocado.', 'Ahora cuento flamencos para el guardaparque. Pagan menos, pero duermo.'] },
];

const solid = (c: string | undefined) => c === undefined || !!TILE_INFO[c]?.solid;

/** Open ground for a legend to stand on: every tile around it is free, so it never plugs a street. */
function clearing(m: any, near: [number, number]): [number, number] | null {
  const rows: string[] = m.tiles;
  const taken = new Set<string>([...(m.npcs ?? []), ...(m.items ?? [])].map((o) => `${o.x},${o.y}`));
  let best: [number, number] | null = null, bestD = Infinity;
  for (let y = 2; y < rows.length - 2; y++) for (let x = 2; x < rows[0].length - 2; x++) {
    if (!'.,`;f'.includes(rows[y][x])) continue;
    let open = true, roads = 0;
    for (let dy = -1; dy <= 1 && open; dy++) for (let dx = -1; dx <= 1; dx++) { if (solid(rows[y + dy]?.[x + dx]) || taken.has(`${x + dx},${y + dy}`)) { open = false; break; } if ('=c'.includes(rows[y + dy][x + dx])) roads++; }
    if (!open) continue;
    const d = Math.abs(x - near[0]) + Math.abs(y - near[1]) + roads * 4; // away from the streets when there is room
    if (d < bestD) { best = [x, y]; bestD = d; }
  }
  return best;
}

/** Puts the storytellers and the former PP people on their maps, and the Ombú on the plain of Sarandí Grande (it shows up
 * once «La sombra del ombú» brings the creatures back to the field). */
export function addLeyendas(OUTDOOR: Record<string, any>) {
  for (const l of LEYENDAS) {
    const m = OUTDOOR[l.teller.map];
    const at = m && spot(m, { map: l.teller.map, near: l.teller.near });
    if (at) (m.npcs ??= []).push({ x: at[0], y: at[1], look: l.teller.look, dir: 'down', name: l.teller.name, script: 'ley_cuento', ley: l.key, id: `ley_${l.key}` });
  }
  for (const p of AFTER_PP) {
    const m = OUTDOOR[p.map];
    const at = m && spot(m, { map: p.map, near: p.near });
    if (at) (m.npcs ??= []).push({ x: at[0], y: at[1], look: p.look, dir: 'down', name: p.name, text: p.text, cond: (f) => !!f.anglo_clear });
  }
  placeSoldemayo(OUTDOOR);
  const sar = OUTDOOR.sarandi;
  if (sar && !sar.legend) {
    const at = clearing(sar, [Math.round(sar.tiles[0].length * 0.7), Math.round(sar.tiles.length * 0.35)]);
    const ombu = LEYENDAS.find((l) => l.key === 'ombu')!;
    if (at) sar.legend = { x: at[0], y: at[1], species: 'ombu', level: 50, flag: 'caught_ombu', cond: (f) => !!f[ombu.story!], text: ['Donde termina el pueblo y empieza el campo hay un ombú enorme que ayer no estaba.', 'Bajo su copa duermen teros y mulitas. Las ramas se mueven sin viento.'] };
  }
}

/**
 * «El sol de Piedra Alta» (mini-stories.ts): once the school raises its flag, Soldemayo floats just above the Piedra Alta
 * of Florida's square (the stone with the most paving around it, on the free side closest to the school's teacher).
 */
function placeSoldemayo(OUTDOOR: Record<string, any>) {
  const m = OUTDOOR.florida;
  if (!m || m.legend) return;
  const rows: string[] = m.tiles;
  const taken = new Set<string>([...(m.npcs ?? []), ...(m.items ?? [])].map((o) => `${o.x},${o.y}`));
  let stone: [number, number] | null = null, paved = -1;
  rows.forEach((r, y) => [...r].forEach((c, x) => {
    if (c !== 'ƅ') return;
    let n = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if ('c='.includes(rows[y + dy]?.[x + dx] ?? '#')) n++;
    if (n > paved) { paved = n; stone = [x, y]; }
  }));
  const s = stone as [number, number] | null;
  const at = s && ([[0, -1], [-1, 0], [1, 0], [0, 1]] as const).map(([dx, dy]) => [s[0] + dx, s[1] + dy] as [number, number])
    .find(([x, y]) => !solid(rows[y]?.[x]) && !taken.has(`${x},${y}`));
  const spot2 = at ?? clearing(m, s ?? [32, 20]);
  if (spot2) m.legend = { x: spot2[0], y: spot2[1], species: 'soldemayo', level: 50, flag: 'caught_soldemayo', cond: (f) => !!f.ev_ms_sol_3, text: ['Sobre la Piedra Alta el aire brilla como al mediodía.', 'Un sol con cara baja hasta la altura de la bandera y te mira.'] };
}
