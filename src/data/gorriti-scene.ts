// «El canto de Gorriti», the island in full (mini story `ballena` in mini-stories.ts).
//
// Isla Gorriti is busy: tourists who came over in the canoe tour, a family on the beach, the biologist Inés with her two
// assistants (Joaquín and Valeria) at their camp on the south beach, and the Equipo PP, which moored a launch at the north
// landing. Its recruits patrol the island and two of them hassle the biologists at their camp: they want the song too.
//
// When the hydrophone is back and the coast has no nets, Inés calls the whale from the Piedra Alta, a rock that stands up
// out of the south beach. The recruits step in first; once they are driven off, she climbs the rock, lowers the
// hydrophone and plays the song back. The sky closes, the sea turns murky and a storm breaks, and Ballenaplata comes up
// through the water at the foot of the rock (half of it above the surface, the rest seen through the water; see
// gfx/sea-legend.ts). Then Capitán Salinas, the PP's fleet boss, walks down from the launch with two more recruits and
// takes on the player. Once beaten the PP leaves the island; the storm lasts while the whale waits to be caught.
//
// Flags: ev_ms_ballena_pp (the two recruits at the camp were driven off; a retry skips that part), then the story's own
// ev_ms_ballena_3 (the whale is up) and caught_ballenaplata.
import { gymAce } from './route.ts';
import { teamOf } from './map-gen.ts';
import { grunt } from './maps-act2.ts';
import { SCENES } from './mini-stories.ts';
import { TILE_INFO } from '../gfx/tiles.ts';

const INES = 'ms_ballena_biologa';
const up = (f: Record<string, boolean>) => !!f.ev_ms_ballena_3; // the whale is up: the PP is gone
/** Where the scene happens (set by addGorritiScene from the island as the editor left it). */
const S = {
  top: [32, 44] as [number, number],    // where Inés stands on the Piedra Alta
  foot: [31, 42] as [number, number],   // at the foot of the rock's steps
  beside: [31, 44] as [number, number], // the player watches from the top of the rock, beside Inés
  whale: [32, 47] as [number, number],
  joaquin: [29, 44] as [number, number], valeria: [34, 44] as [number, number],
  jefe: [31, 43] as [number, number], r3: [32, 42] as [number, number], r4: [30, 41] as [number, number],
};

const who = (name: string) => ({ name });
const INS = who('Bióloga Inés'), TOM = who('Joaquín'), SOF = who('Valeria'), REC = who('Recluta PP'), SAL = who('Capitán Salinas');

/** People and things of the island; runs after the editor's patches (they redraw the island). */
export function addGorritiScene(outdoor: Record<string, any>) {
  const m = outdoor.gorriti;
  if (!m) return;
  const g: string[][] = m.tiles.map((r: string) => [...r]);
  const H = g.length, W = g[0].length;
  const ground = (c: string | undefined) => c === '.' || c === 's' || c === ',';
  // the Piedra Alta: a block of rock one level up on the south beach (rows 43-45, columns 30-33), with steps on its
  // north side; the two cells in the middle of the top are where Inés stands
  const [rx0, ry0] = [S.top[0] - 2, S.top[1] - 1];
  const block: [number, number][] = [];
  for (let y = ry0; y < ry0 + 3; y++) for (let x = rx0; x < rx0 + 4; x++) block.push([x, y]);
  if (block.every(([x, y]) => ground(g[y]?.[x])) && ground(g[S.foot[1]]?.[S.foot[0]])) {
    const elev = (m.elev as string[] | undefined)?.map((r) => [...r]) ?? Array.from({ length: H }, () => Array(W).fill(' '));
    for (const [x, y] of block) { elev[y][x] = '1'; g[y][x] = 's'; }
    g[ry0][S.foot[0]] = 'ʎ';
    m.elev = elev.map((r) => r.join(''));
    m.elevRock = true; // grey stone, not an earth bank (tiles.ts drawElevation)
  }
  // the biologists' camp (fire and firewood) and their boat; the PP launch at the north landing, gone with the PP
  const put = (x: number, y: number, ch: string, only: (c: string) => boolean) => { if (only(g[y]?.[x])) { g[y][x] = ch; return true; } return false; };
  put(23, 43, 'П', ground); put(23, 42, 'τ', ground);
  put(20, 44, 'β', (c) => c === '~');
  const flagTiles: any[] = [];
  for (const [x, y] of [[28, 16], [36, 16]] as [number, number][]) if (put(x, y, 'β', (c) => c === '~')) flagTiles.push({ flag: 'ev_ms_ballena_3', x, y, ch: '~' });
  m.tiles = g.map((r) => r.join(''));
  m.flagTiles = [...(m.flagTiles ?? []), ...flagTiles];
  // Ballenaplata comes up at the foot of the rock (only by canoe) and the sea stays rough while it waits
  m.legend = { x: S.whale[0], y: S.whale[1], species: 'ballenaplata', level: 50, flag: 'caught_ballenaplata', sea: true, cond: up,
    text: ['La ballena del color de la plata sigue al pie de la piedra, con medio cuerpo afuera. Las olas le rompen encima y no se mueve.', 'Cuando la canoa se acerca, canta.'] };
  m.weatherIf = (f: Record<string, boolean>) => (f.ev_ms_ballena_3 && !f.caught_ballenaplata ? 'storm' : null);
  m.murkIf = (f: Record<string, boolean>) => !!f.ev_ms_ballena_3 && !f.caught_ballenaplata;

  const ace = gymAce('punta');
  const taken = new Set<string>([...(m.npcs ?? []), ...(m.items ?? [])].map((o: any) => `${o.x},${o.y}`));
  const solid = (c: string | undefined) => c === undefined || !!TILE_INFO[c]?.solid;
  const elevated = (x: number, y: number) => (m.elev?.[y]?.[x] ?? ' ') !== ' ';
  /** The closest free open tile to (x, y), so an edited island never puts anyone in a tree. */
  const free = (x: number, y: number): [number, number] => {
    for (let r = 0; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const nx = x + dx, ny = y + dy;
      if (ground(m.tiles[ny]?.[nx]) && !taken.has(`${nx},${ny}`) && !elevated(nx, ny) && !solid(m.tiles[ny][nx])) { taken.add(`${nx},${ny}`); return [nx, ny]; }
    }
    taken.add(`${x},${y}`);
    return [x, y];
  };
  const npcs: any[] = [];
  const add = (at: [number, number], o: any) => { const [x, y] = free(...at); npcs.push({ x, y, dir: 'down', ...o }); };
  for (const k of [S.top, S.foot, S.beside, S.whale, S.jefe, S.r3, S.r4]) taken.add(`${k[0]},${k[1]}`);
  // Inés's assistants at the camp
  add([25, 45], { id: 'gor_joaquin', look: 'biologo', name: 'Joaquín', dir: 'right', script: 'gor_charla', chats: [
    [null, [[TOM, 'Soy Joaquín, ayudante de Inés. Medimos el agua, contamos lobos marinos y, en invierno, escuchamos.'], [SOF, 'Y este invierno no hay nada que escuchar. Con el hidrófono roto, somos dos personas mirando el mar.']]],
    ['ev_ms_ballena_1', [[TOM, 'Esos dos de gris llegaron en una lancha con una red de captura enrollada en la popa.'], [TOM, 'Dicen que vienen a "estudiar". Nadie estudia con un arpón de red.']]],
    ['ev_ms_ballena_2', [[TOM, 'Con el hidrófono y la costa limpia, Inés puede llamarla. Hablale.'], [SOF, 'Desde la piedra alta, como siempre. Desde ahí el aparato baja derecho al canal hondo.']]],
    ['ev_ms_ballena_3', [[TOM, '¡Está ahí, al pie de la piedra! Nunca la habíamos visto, solo oído.'], [SOF, 'Desde la orilla no se llega. Hay que ir en canoa, despacio, con este mar.']]],
    ['caught_ballenaplata', [[TOM, 'Inés no para de escuchar la grabación. Dice que al final se oye tu canoa.'], [SOF, 'Y el mar se calmó apenas te la llevaste. Como si se hubiera quedado tranquilo.']]],
  ] });
  add([27, 45], { id: 'gor_valeria', look: 'girl', name: 'Valeria', dir: 'up', script: 'gor_charla', chats: [
    [null, [[SOF, 'Soy Valeria. Inés nos enseñó a distinguir el canto de una ballena del ruido de un motor. Parece fácil hasta que lo intentás.']]],
    ['ev_ms_ballena_1', [[SOF, 'Los del PP no se van. Uno ronda el fuerte, otro la costa, y estos dos no nos sacan los ojos de encima.'], [REC, 'Es una playa pública, piba. Estudiamos el paisaje.']]],
    ['ev_ms_ballena_3', [[SOF, 'Mi Lobo Fino no quiere ni asomarse al agua. Siente que ahí abajo hay algo mucho más grande.']]],
    ['caught_ballenaplata', [[SOF, 'Inés dice que el año que viene volvemos. A escuchar, nada más.']]],
  ] });
  // the two recruits who hassle the camp (until they are driven off in the scene)
  const camp = (f: Record<string, boolean>) => !f.ev_ms_ballena_pp && !up(f);
  add([28, 44], { id: 'gor_r1', look: 'grunt', name: 'Recluta PP', dir: 'left', cond: camp, script: 'gor_charla', chats: [
    [null, [[REC, 'Circulá. Acá estamos trabajando.'], [TOM, '¿Trabajando de qué? Llegaron con una red de captura y no sacaron un solo instrumento.'], [REC, 'El instrumento es la red, pibe. El capitán dice que lo que canta en esta bahía vale más que todo Maldonado.']]],
  ] });
  add([27, 43], { id: 'gor_r2', look: 'grunt', name: 'Recluta PP', dir: 'down', cond: camp, script: 'gor_charla', chats: [
    [null, [[REC, 'La doctora sabe llamar a la ballena. Nosotros sabemos atraparla. Somos un buen equipo, ¿no?'], [SOF, 'No somos ningún equipo. Váyanse de la isla.'], [REC, 'Cuando llegue el capitán, la que se va sos vos.']]],
  ] });
  // the captain and two more recruits: out of sight until they walk down from the launch during the scene
  for (const [id, look, name] of [['gor_jefe', 'pp_capataz', 'Capitán Salinas'], ['gor_r3', 'grunt', 'Recluta PP'], ['gor_r4', 'grunt', 'Recluta PP']] as [string, string, string][]) {
    const at = id === 'gor_jefe' ? S.jefe : id === 'gor_r3' ? S.r3 : S.r4;
    npcs.push({ x: at[0], y: at[1], id, look, name, dir: 'down', arrive: true, cond: (f: Record<string, boolean>) => !up(f), text: ['…'] });
  }
  // recruits patrolling the island (trainers), gone with the PP
  const ppLv = (k: number) => [ace - 4 + k, ace - 3 + k, ace - 2 + k].slice(k % 2);
  const PATROLS: [[number, number], [number, number, number], string, string, string, string][] = [
    [[30, 20], [1, 0, 3], 'down', 'La lancha es del Equipo PP. Si querés pasear, nadá.', 'Bueno, pasá. Pero no toques la lancha.', 'El capitán Salinas maneja la flota. Cuando él habla, hasta el mar se calla.'],
    [[20, 26], [0, 1, 3], 'right', '¿Turista? Este lado de la isla está cerrado por el Equipo PP.', 'Está bien, está abierto.', 'Nos mandaron a vigilar la costa. Dicen que hay algo grande ahí abajo.'],
    [[44, 26], [0, 1, 3], 'left', 'Prohibido acercarse a la costa este. Órdenes del capitán.', 'El capitán no se va a enterar de esto, ¿no?', 'Ese pescador sacó la red que pusimos. Media semana de trabajo.'],
    [[40, 40], [1, 0, 3], 'up', 'La bióloga esa nos tiene que llamar a la ballena. Mientras tanto, vos te vas.', 'Ufa. Volvé cuando quieras, pero sin canoa.', 'Si la ballena sube, la red de la lancha la saca entera.'],
  ];
  PATROLS.forEach(([at, patrol, dir, intro, lose, after], k) => {
    const [x, y] = free(...at);
    const n: any = grunt({ x, y, dir }, `gor_p${k + 1}`, ppLv(k), intro, lose, after, { dir, sight: 4, cond: (f: Record<string, boolean>) => !up(f) });
    n.patrol = patrol;
    npcs.push(n);
  });
  // tourists from the canoe tour, a family on the beach and the guide: they move about and talk to each other
  add([31, 37], { id: 'gor_tur1', look: 'turista', name: 'Turista', wander: true, script: 'gor_charla', chats: [
    [null, [[who('Turista'), 'Remamos dos horas para ver unas piedras. Lindas piedras, eso sí.'], [who('Turista'), '¿Viste los de gris en la lancha? Le preguntaron a la guía a qué hora canta la ballena. Como si fuera un show.']]],
    ['ev_ms_ballena_3', [[who('Turista'), '¡Yo la vi salir! Con la tormenta, y todo el mar negro alrededor.'], [who('Turista'), 'Nadie me va a creer. Ni yo me lo creo.']]],
    ['caught_ballenaplata', [[who('Turista'), 'Volvió el sol. Si no fuera por las fotos, diría que lo soñé.']]],
  ] });
  add([34, 37], { id: 'gor_tur2', look: 'campesina', name: 'Turista', wander: true, script: 'gor_charla', chats: [
    [null, [[who('Turista'), 'La guía dice que en este fuerte había cañones apuntando al canal. Yo no le encuentro ni un tornillo.']]],
    ['ev_ms_ballena_3', [[who('Turista'), 'Mi marido sacó cuarenta fotos y todas salieron movidas. Con este viento no hay pulso que aguante.']]],
  ] });
  add([38, 44], { id: 'gor_guia', look: 'sailor', name: 'Guía de canoas', script: 'gor_charla', chats: [
    [null, [[who('Guía de canoas'), 'Traigo turistas a la isla todos los días. Este invierno, además de los lobos marinos, hay gente de gris.'], [who('Guía de canoas'), 'Me preguntaron cuánto pesa una ballena. Les dije que no sé, y que no se la van a llevar en esa lancha.']]],
    ['ev_ms_ballena_3', [[who('Guía de canoas'), 'Con esta tormenta no saco a nadie al agua. Vos, si vas, vas por tu cuenta.']]],
    ['caught_ballenaplata', [[who('Guía de canoas'), 'El mar quedó planchado. Los de gris se fueron a toda máquina, sin la red.']]],
  ] });
  add([24, 39], { id: 'gor_nino', look: 'nino', name: 'Nene', wander: true, script: 'gor_charla', chats: [
    [null, [[who('Nene'), '¡Mamá, los lobos marinos tienen bigotes!'], [who('Turista'), 'Sí. Y dientes. No te acerques.']]],
    ['ev_ms_ballena_3', [[who('Nene'), '¡Una ballena de plata! ¡Mamá, la vi!'], [who('Turista'), 'Yo también. Ahora vení acá, que llueve.']]],
  ] });
  add([22, 38], { id: 'gor_madre', look: 'turista', name: 'Turista', script: 'gor_charla', chats: [
    [null, [[who('Turista'), 'Vinimos por el día. Ojalá no nos agarre el mal tiempo a mitad del canal.']]],
    ['ev_ms_ballena_3', [[who('Turista'), 'El cielo se puso negro en un minuto. Nunca vi una tormenta llegar así.']]],
  ] });
  (m.npcs ??= []).push(...npcs);
}

/** Two people of the island talk: each one turns to the other, and the lines alternate with their names. */
export const GORRITI_SCRIPTS: Record<string, (api: any, npc?: any) => Promise<void>> = {
  async gor_charla(api, npc) {
    const chats: [string | null, [{ name: string }, string][]][] = npc.chats ?? [];
    const pick = [...chats].reverse().find(([f]) => !f || api.flag(f));
    if (!pick) return;
    for (const [w, line] of pick[1]) await api.say(line, w);
  },
};

const T_ = (api: any, id: string, name: string, cls: string, types: string[], lv: number[], lose: string, look = 'grunt') =>
  api.battle({ id, name, cls, look, team: teamOf(types, lv, id), prize: lv[lv.length - 1] * 40, intro: null, lose, after: null, ai: 'smart', items: ['mate_dulce'] }, { canLose: true });

/**
 * The call from the Piedra Alta (stage 2 of the story, talking to Inés with the hydrophone and the coast clear).
 * Returns true once the whale is up and the PP is beaten; a lost fight stops it (talking to Inés starts it again,
 * without the recruits at the camp if they were already driven off).
 */
async function gorritiCanto(api: any): Promise<boolean> {
  const ace = gymAce('punta');
  const fail = async (lines: string[]) => { api.seaMood(null, null); api.seaClear(); await api.say(lines, INS); return false; };
  if (!api.flag('ev_ms_ballena_pp')) {
    await api.npcWalkNextTo('gor_r1', INES);
    await api.say(['Llamala nomás, doctora. La red de la lancha está lista.', 'Usted la hace subir y nosotros nos encargamos del resto.'], REC);
    api.npcFaceNpc(INES, 'gor_r1');
    await api.say('Si sube con ustedes en la playa, la van a enredar. No la llamo.', INS);
    await api.npcWalkNextTo('gor_joaquin', 'gor_r1');
    await api.say('¡Váyanse de la isla! Esto es una reserva, no un puerto de pesca.', TOM);
    await api.npcWalkNextTo('gor_r2', 'gor_joaquin');
    await api.say('Correte, flaco. ¿O querés que te corra yo?', REC);
    await api.npcWalkNextTo('gor_valeria', 'gor_r2');
    await api.say(['¡{player}! Son dos y no se van a ir por las buenas. Ayudanos.', 'Yo me encargo de este. Vos del otro.'], SOF);
    api.npcFacePlayer('gor_r1');
    api.playerFaceNpc('gor_r1');
    await api.say('¿Vos también? Dale. Así el capitán ve que no nos quedamos quietos.', REC);
    const res = await T_(api, 'gor_r1', 'Recluta PP', 'Equipo PP', ['veneno', 'siniestro'], [ace - 4, ace - 3, ace - 2], 'Esto no estaba en el plan…');
    if (res !== 'win') return fail(['Así no puedo llamarla. Con ellos acá, ni lo intento.']);
    await api.showCreature('lobito');
    await api.say('¡Lobo, adelante!', SOF);
    api.sfx('hit');
    await api.flash();
    api.hideCreature();
    await api.say('El Lobo Fino de Valeria se planta delante del otro recluta y le ladra de frente. El recluta da dos pasos atrás.');
    await api.say(['¡Está bien, está bien! Pero el capitán está en la lancha.', 'Cuando suba la ballena, la que se va de la isla es la doctora.'], REC);
    await Promise.all([api.npcWalkOff('gor_r1', 18), api.npcWalkOff('gor_r2', 18)]);
    api.setFlag('ev_ms_ballena_pp');
  }
  // to the Piedra Alta
  api.npcFacePlayer(INES);
  await api.say(['Gracias. Ahora sí.', 'Vamos a la piedra alta. Desde arriba el hidrófono baja derecho al canal hondo, por donde ella pasa.'], INS);
  await api.npcWalkTo(INES, S.top[0], S.top[1]);
  await Promise.all([api.npcWalkTo('gor_joaquin', ...S.joaquin), api.npcWalkTo('gor_valeria', ...S.valeria), api.playerWalkTo(...S.beside)]);
  api.npcFaceNpc('gor_joaquin', INES); api.npcFaceNpc('gor_valeria', INES);
  api.playerFace('down');
  await api.say('Inés sube a la piedra, desenrolla el cable y baja el hidrófono al agua.');
  api.sfx('splash');
  await api.pause(700);
  await api.say(['Primero escucho.', '…Nada. Entonces le hago oír su propio canto, el que grabé hace tres inviernos. Si está cerca, contesta.'], INS);
  api.sfx('whale');
  await api.pause(2600);
  await api.say('Desde el fondo de la bahía llega una respuesta, más grave y más larga. La piedra vibra bajo los pies.');
  api.sfx('whale');
  api.seaMood('rain', 0.5);
  await api.pause(1800);
  api.thunder();
  api.seaMood('storm', 1);
  await api.pause(1200);
  await api.say('El cielo se cierra de golpe sobre la bahía. El mar se pone turbio, casi negro, y las olas empiezan a romper contra la piedra.');
  await api.say('¡Inés, bajá de ahí!', TOM);
  await api.say('Todavía no. Está subiendo. Miren el agua.', INS);
  // the whale comes up through the water at the foot of the rock
  api.sfx('splash');
  const rising = api.seaRise('ballenaplata', S.whale[0], S.whale[1], 3600);
  await api.pause(1400);
  api.thunder();
  await rising;
  api.sfx('whale');
  await api.pause(1200);
  await api.say(['Una ballena del color de la plata rompe la superficie al pie de la piedra.', 'Medio cuerpo afuera, brillando bajo la lluvia; el resto se adivina debajo del agua turbia, mucho más grande.']);
  await api.say(['Ballenaplata…', 'Tres inviernos grabándola, y es la primera vez que la veo.'], INS);
  // the PP's captain walks down from the launch
  await api.say('¡Quietos todos!', SAL);
  await Promise.all([api.npcWalkIn('gor_jefe', S.jefe[0], S.jefe[1], 14), api.npcWalkIn('gor_r3', S.r3[0], S.r3[1], 14), api.npcWalkIn('gor_r4', S.r4[0], S.r4[1], 14)]);
  api.npcFacePlayer('gor_jefe');
  api.playerFaceNpc('gor_jefe');
  await api.say(['Capitán Salinas, flota del Equipo PP. Lindo trabajo, doctora: la llamó mejor que nadie.', 'El doctor Díaz ya tiene en la mira al que manda el viento. Le falta la que manda el mar.', 'La que calma las olas también sabe empujar la niebla hacia la costa. Imaginate Punta del Este tapada todo el verano, y nosotros vendiendo la única máquina que la despeja.'], SAL);
  await api.say('¡Es un ser vivo, no una máquina de niebla!', INS);
  await api.say(['Todo es una máquina si la usás bien.', 'Y vos, el de la canoa: ya me contaron de vos. Correte, o te corro.'], SAL);
  const team = teamOf(['agua', 'siniestro'], [ace - 2, ace - 1, ace - 1, ace, ace + 1], 'gor_jefe');
  const res = await api.battle({ id: 'gor_jefe', name: 'Salinas', cls: 'Capitán PP', look: 'pp_capataz', team, prize: (ace + 1) * 60, intro: null, lose: 'Se me escapó la pesca de mi vida.', after: null, ai: 'smart', items: ['mate_dulce', 'mate_dulce'] }, { canLose: true });
  if (res !== 'win') return fail(['Se la llevan… No. Todavía no: la red no la alcanza desde la playa.', 'Recuperate y volvé. Ella no se va a ir lejos con este mar.']);
  await api.say(['Con este mar, la lancha no se acerca ni a diez metros de ese bicho.', 'Tomá. Con la tormenta que se armó, lo vas a necesitar más que yo.'], SAL);
  await api.give('poncho_lluvia', 1);
  await api.say('¡Retirada! A la lancha, antes de que el canal se ponga peor.', SAL);
  await Promise.all([api.npcWalkOff('gor_jefe', 22), api.npcWalkOff('gor_r3', 22), api.npcWalkOff('gor_r4', 22)]);
  api.seaMood(null, null);
  api.npcFacePlayer(INES);
  await api.say(['Se fueron. Y ella sigue ahí, esperando.', 'Desde la piedra no la alcanzo, y no quiero. Vos tenés la canoa: acercate despacio, por el agua.', 'Si te elige, va a ir con vos. Yo me quedo acá grabando.'], INS);
  return true;
}

SCENES.gorriti_canto = gorritiCanto;
