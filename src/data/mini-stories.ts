// Mini stories: a chain of things to do in and around a city (sometimes farther away) that ends by unlocking something
// the adventure needs: a key item that opens a way (Soga, Canoa, Bicicleta, Guantes) or a gym whose leader is away.
// Each story has a beginning (someone tells what happened), a mission in several steps spread over nearby places, and an
// ending. No riddles. People who block only describe the situation; the clues are partial and spread among several
// people. Characters leave walking, never vanish in front of the player.
//
// Progress is a number per story, the "stage": flag ev_ms_<id>_<n> is set when stage n is reached. Steps that can be done
// in any order are "parts" (ev_ms_<id>_p_<part>); when every part is done the story moves to the next stage.
// A story whose prize the player already owns (older saves, or the debug jump) counts as finished.
import { TILE_INFO } from '../gfx/tiles.ts';
import { mapBand, badgeOf, gymAce } from './route.ts';
import { teamOf } from './map-gen.ts';
import { placeScene, TRUCK, type SceneProp } from './quest-props.ts';

type Place = {
  map: string;
  near?: [number, number];      // the closest reachable free tile to this point
  from?: string;                // or: on the way in from this neighbour map, `frac` of the walk across
  frac?: number;
  grass?: boolean;              // prefer tall grass (something lost in the pastizal)
  door?: string;                // or: beside the door that leads to this interior
  replace?: string;             // or: the person with this script in an interior takes the role
};
type Act = {
  at: number;                   // stage at which this person moves the story on
  part?: string;                // a step that can be done in any order with the other parts
  early?: boolean;              // allows completing this part even at stage 0 (before talking to the owner)
  earlySay?: string[];          // alternative lines when this part is triggered at stage 0
  blueprint?: string;           // blueprint id unlocked in the Diario when this step completes
  say: string[];
  fight?: string;               // a wild creature to beat first (level: top of the map's band)
  fled?: string[];              // said when the fight was not won
  trainer?: { name: string; cls: string; types: string[]; n: number; lose: string; team?: [string, number][]; ai?: string }; // team: their own creatures, instead of picked by type // or a person to beat first (levels: top of the map's band)
  prize?: [string, number][];   // ordinary items handed over as thanks (festivals and optional stories)
  sfx?: string;                 // a sound that plays when the step is done
  take?: string[];              // key items handed over
  give?: string;                // key item received
  grant?: [string, string];     // the prize: [item, flag that says it was received]
  then?: string[];              // said after giving or taking
  leave?: boolean;              // walks away when done
  need?: string;                // only once this flag is set (e.g. the legend was caught); before that, the usual lines
  lv?: number;                  // level of the fight or the trainer's top creature, instead of the map's band (post-game)
  shoo?: [string, string[]];    // after the fight: another person of the story (by key) walks off, with what is said
  off?: [string, string[]];     // when done: a thing of the story (by key, e.g. a machine) is switched off and goes, with what is said
  heal?: boolean;               // heals the player's team before the step is done
  scene?: string;               // a scripted scene (SCENES) runs after `say`; the step is done only if it returns true
};
type Person = {
  key: string; at: Place; look: string; name?: string; dir?: string; animal?: boolean;
  flies?: boolean;              // a bird: when shooed it takes off instead of walking away
  show?: [number, number?];     // visible while lo <= stage < hi
  part?: string;                // hidden once this part of the story is done (someone who goes away for good)
  closed?: string[];            // said while the story is not open yet (see Story.opens)
  after?: string;               // only on the map once this flag is set (someone who comes back once the PP is gone)
  scene?: SceneProp[];          // what is going on with them, drawn beside them (quest-props.ts)
  lines: [number, string[]][];  // what they say from a stage on (the last one that applies)
  acts?: Act[];
};
type Story = {
  id: string; title: string; done: number; parts?: string[];
  owned?: (f: Record<string, boolean>) => boolean; // the prize is already the player's
  festival?: boolean;           // an optional town festival: its prize is ordinary items, it opens nothing
  gym?: { map: string; to: string; deny: string[] }; // a gym door that stays closed until the story ends
  opens?: string;               // the story only starts once this flag is set (post-game stories: `champion`)
  people: Person[];
};

export const MINI_STORIES: Story[] = [
  {
    id: 'soga', title: 'La soga del escalador', done: 5, owned: (f) => !!f.got_soga,
    people: [
      {
        key: 'escalador', at: { map: 'casa_frb', replace: 'gift_soga' }, look: 'gaucho', name: 'Escalador',
        lines: [[1, ['La soga quedó colgada en la boca de la cueva. Con este tobillo no vuelvo a buscarla.']], [5, ['En las cuevas, las cascadas esconden cornisas. Subí con la soga y fijate qué guardan.']]],
        acts: [
          { at: 0, blueprint: 'soga', say: ['Trepé cuanta pared hay entre Fray Bentos y Rivera. En la Cueva de Palmitas me torcí el tobillo y salí como pude.', 'La soga quedó colgada en la entrada. Sin ella no subo ni una escalera.'] },
          {
            at: 4, take: ['soga_mojada'], say: ['¡Mi soga! Está mojada y con olor a río, pero entera.'],
            grant: ['soga', 'got_soga'], then: ['Yo ya no tengo fuerzas para más. Llevátela vos.', 'En las cuevas hay cascadas que caen sobre cornisas escondidas. Caminá contra la cascada y subís; para bajar, caminá hacia abajo desde la cornisa.'],
          },
        ],
      },
      {
        key: 'pescadora', at: { map: 'villasoriano', near: [18, 19] }, look: 'girl', name: 'Pescadora', scene: [{ rows: ['β'] }],
        lines: [[0, ['El río trae de todo. Hace unos días me encontré una soga de colores colgando de una piedra, río arriba.']], [2, ['Con la soga atada al bote no me animo a soltarla. Los cabos viejos se deshacen en la mano.']], [4, ['Los cabos nuevos aguantan cualquier correntada. Gracias.']]],
        acts: [
          { at: 1, say: ['¿Una soga de escalador? Sí, la tengo. La encontré colgando en la boca de una cueva.', 'Ahora es lo único que tengo para amarrar el bote: los cabos viejos se pudrieron con el agua.'] },
          { at: 3, take: ['cabos'], say: ['¡Cabos nuevos! Con esto el bote queda firme.', 'Tomá la soga. Que vuelva a su dueño.'], give: 'soga_mojada' },
        ],
      },
      {
        key: 'encargado', at: { map: 'shop_mercedes', near: [3, 5] }, look: 'almacenero', name: 'Encargado del depósito',
        lines: [[0, ['Ordeno el depósito. Hay de todo, hasta lo que nadie pide.']], [3, ['Si se termina el rollo, en un mes llega otro.']]],
        acts: [{ at: 2, say: ['¿Cabos de amarre para una pescadora de Villa Soriano? Me quedan unos rollos en el fondo.', 'A la gente del río no se le cobra. Llevalos.'], give: 'cabos' }],
      },
      { key: 'vecina_frb', at: { map: 'fraybentos', near: [30, 14] }, look: 'maestra', name: 'Vecina', show: [1, 5], lines: [[1, ['Al escalador lo vi volver rengo del lado de Palmitas, sin nada al hombro.', 'Lo que se pierde por allá, el río lo baja hasta Villa Soriano.']]] },
      { key: 'vecino_vs', at: { map: 'villasoriano', near: [28, 15] }, look: 'oldman', name: 'Vecino', lines: [[0, ['Acá vivimos del río. Lo que no llega por agua, llega desde Mercedes.']], [2, ['Para los botes, todo se compra en Mercedes. El almacén tiene un depósito enorme.']]] },
    ],
  },
  {
    id: 'quiroga', title: 'El cuaderno de Quiroga', done: 3, owned: (f) => !!f[badgeOf('salto')],
    gym: { map: 'salto', to: 'gym_sal', deny: ['La puerta del gimnasio está cerrada.', 'Un cartel escrito a mano dice: "Salí a escribir. H. Q."'] },
    people: [
      {
        key: 'quiroga', at: { map: 'guichon', near: [30, 15] }, look: 'leader_quiroga', name: 'Horacio Quiroga', show: [0, 3],
        lines: [[1, ['Sin ese cuaderno no vuelvo. Ahí está el cuento entero, y no me lo acuerdo de memoria.']]],
        acts: [
          { at: 0, say: ['Vine a las termas a terminar un cuento, lejos del ruido de la ciudad.', 'En la ruta se levantó un viento de los que arrancan sombreros, y el cuaderno salió volando de la valija.'] },
          { at: 2, take: ['cuaderno_quiroga'], say: ['¡El cuaderno! Mojado, pero se lee todo.', 'El gimnasio estuvo cerrado demasiado tiempo. Vuelvo a Salto ya mismo; te espero allá.'], leave: true },
        ],
      },
      {
        key: 'cuaderno', at: { map: 'ruta3', from: 'guichon', frac: 0.45, grass: true }, look: 'ball', show: [0, 2],
        lines: [[0, ['Entre el pastizal hay un cuaderno empapado, lleno de letra apretada. En la tapa dice "H. Q.".', 'No es tuyo. Lo dejás donde estaba.']]],
        acts: [{ at: 1, say: ['Entre el pastizal hay un cuaderno empapado, lleno de letra apretada. En la tapa dice "H. Q.".'], give: 'cuaderno_quiroga' }],
      },
      { key: 'gurisa', at: { map: 'ruta3', from: 'salto', frac: 0.3 }, look: 'girl', name: 'Caminante', lines: [[0, ['Hace unos días el viento soplaba tan fuerte que volaban hojas escritas sobre el pastizal.', 'Iban para el lado de las termas.']]] },
      { key: 'vecino_sal', at: { map: 'salto', near: [22, 20] }, look: 'oldman', name: 'Vecino', lines: [[0, ['El escritor del gimnasio salió hacia el sur con una valija llena de papeles.']], [3, ['El escritor volvió y abrió el gimnasio. Dicen que terminó el cuento.']]] },
      { key: 'vecina_sal', at: { map: 'salto', near: [44, 30] }, look: 'maestra', name: 'Maestra', lines: [[0, ['Quiroga dice que el agua caliente le aclara las ideas. Cuando se traba con un cuento, desaparece unos días.']]] },
    ],
  },
  {
    id: 'canoa', title: 'La canoa del Cuareim', done: 3, parts: ['brea', 'remos', 'tablas', 'clavos'], owned: (f) => !!f.got_canoa,
    people: [
      {
        key: 'pescador', at: { map: 'casa_artigas', replace: 'gift_surf' }, look: 'pescador', name: 'Pescador',
        lines: [
          [1, ['Sin tablas de ceibo, clavos de bronce, brea y los remos, la canoa no sale al agua.', 'Podés ver lo que falta en el plano del Diario.']],
          [2, ['Ya juntaste todo para la canoa. Entregame las piezas y la armamos enseguida.']],
          [3, ['El Cuareim es manso, pero hay que respetarlo. La Canoa solo resiste con la Medalla Rivera.']],
        ],
        acts: [
          { at: 0, blueprint: 'canoa', say: ['Vivo a orillas del río desde que nací. Tengo una canoa para el Cuareim, pero quedó hecha pedazos.', 'La semana pasada se rajó contra una piedra y la correntada se llevó los remos. Para recomponerla entera hacen falta tablas de ceibo, clavos de bronce que no se oxiden, brea para calafatear y un par de remos.', 'Anotate el plano en el Diario así vas viendo qué falta.'] },
          {
            at: 2, take: ['brea', 'remos', 'tablas_ceibo', 'clavos_bronce'], say: ['¡Las tablas, los clavos, la brea y mis remos! Dame un rato.', '… Listo. El casco quedó como nuevo.'],
            grant: ['canoa', 'got_canoa'], then: ['La canoa es tuya. Parate frente al agua y apretá A (Z) para subirte.', 'Ojo: las corrientes de más al este son fuertes. Hace falta la Medalla Rivera para animarse.'],
          },
        ],
      },
      {
        key: 'carpintero', at: { map: 'baltasar', near: [28, 14] }, look: 'obrero', name: 'Carpintero de ribera', scene: [{ rows: ['β'] }],
        lines: [[0, ['Calafateo cascos desde chico. Brea nunca me falta.']], [1, ['Calafateo cascos desde chico. Brea nunca me falta.']]],
        acts: [{ at: 1, part: 'brea', early: true, earlySay: ['Calafateo cascos desde chico y me sobra un tarro de brea caliente.', 'Llevátelo: si alguien anda arreglando un bote por el norte, le va a hacer falta.'], say: ['¿Un casco rajado en Artigas? Eso se arregla con brea caliente.', 'Llevate este tarro. Que no se enfríe en el camino.'], give: 'brea' }],
      },
      {
        key: 'remera', at: { map: 'belen', near: [18, 20] }, look: 'girl', name: 'Muchacha de la costa',
        lines: [[0, ['Esta mañana la corriente trajo unos remos hasta la orilla. Los guardé por si aparece el dueño.']]],
        acts: [{ at: 1, part: 'remos', early: true, earlySay: ['Esta mañana la corriente trajo unos remos con iniciales talladas en el mango.', 'Llevátelos por si encontrás al dueño río arriba. Acá no los usa nadie.'], say: ['¿Son de un pescador de Artigas? Tienen las iniciales talladas en el mango.', 'Llevaselos. Acá no los usa nadie.'], give: 'remos' }],
      },
      {
        key: 'aserrador', at: { map: 'r_belen_artigas', from: 'artigas', frac: 0.35 }, look: 'obrero', name: 'Aserrador', scene: [{ rows: ['τ'] }],
        lines: [[0, ['Corto madera de ceibo curado para botes y tranqueras de toda la zona.']]],
        acts: [{ at: 1, part: 'tablas', early: true, earlySay: ['¿Tablas de ceibo curado? Justo saqué un par livianas para cascos de río.', 'Llevátelas, seguro te sirven si armás una embarcación.'], say: ['¿Tablas livianas para recomponer una canoa en Artigas? Tengo estas de ceibo curado.', 'Con dos de estas el casco queda firme. Llevátelas.'], give: 'tablas_ceibo' }],
      },
      {
        key: 'herrero', at: { map: 'rivera', near: [18, 22] }, look: 'obrero', name: 'Herrero fronterizo', scene: [{ rows: ['ᚧ'] }],
        lines: [[0, ['Forjo herrajes y clavos de bronce para los botes del norte. El bronce no se pudre en el río.']]],
        acts: [{ at: 1, part: 'clavos', early: true, earlySay: ['¿Clavos de bronce? Son los mejores para madera que va al agua, no se oxidan nunca.', 'Tomá este puñado por si te toca armar algo más adelante.'], say: ['¿Clavos para el casco de una canoa en Artigas? Para el agua solo sirve el bronce.', 'Llevate estos, están recién templados.'], give: 'clavos_bronce' }],
      },
      { key: 'vecino_art', at: { map: 'artigas', near: [20, 20] }, look: 'gaucho', name: 'Vecino', lines: [[0, ['Lo que se lleva el río aparece días después en la costa de Belén. Y la madera buena la aserran en el camino hacia allá.']]] },
      { key: 'vecina_art', at: { map: 'artigas', near: [40, 14] }, look: 'campesina', name: 'Vecina', lines: [[0, ['Los cascos de madera se tapan con brea de Tranqueras y se clavan con bronce del herrero de Rivera.']]] },
    ],
  },
  {
    id: 'bici', title: 'Las bicicletas que no llegan', done: 5, owned: (f) => !!f.got_bici,
    people: [
      {
        key: 'duena', at: { map: 'bici_tac', replace: 'gift_tac' }, look: 'artesana', name: 'Dueña',
        lines: [[1, ['El local sin bicicletas parece un galpón. Ojalá aparezca ese camión.']], [5, ['Al sur de la ciudad empieza la Ciclovía. Solo se entra en bicicleta. Usala desde el menú.']]],
        acts: [
          { at: 0, blueprint: 'bici', say: ['Bienvenido a El Pedal. Hace veinte años que armo bicicletas para el norte.', 'El camión que trae las bicicletas desde Rivera tenía que llegar ayer, y no apareció. No tengo una sola para mostrar.'] },
          {
            at: 4, say: ['¡Llegó el camión! El chofer me contó lo que hiciste.', 'Esta quedó para vos: va cuatro veces más rápido que caminando.'],
            grant: ['bici', 'got_bici'], then: ['Se usa desde el menú. Bajo techo no se puede, y en combate no cambia nada.', 'Al sur de la ciudad hay una Ciclovía. Solo se entra en bicicleta.'],
          },
        ],
      },
      {
        key: 'camionero', at: { map: 'tranqueras', near: [20, 15] }, look: 'camionero', name: 'Camionero', show: [0, 4], scene: TRUCK.map((q) => ({ ...q, gone: 'ev_ms_bici_4' })),
        lines: [[0, ['Llevo bicicletas para Tacuarembó, y el camión no arranca.']], [2, ['Una correa así no la tiene cualquiera. Hace falta un taller grande.']]],
        acts: [
          { at: 1, say: ['¿Te manda la de El Pedal? Decile que no me olvidé de ella.', 'Se cortó la correa del motor justo al cruzar el paso. Una correa así no se consigue en un pueblo.'] },
          { at: 3, take: ['correa'], say: ['¡La correa! Es justo la medida.', 'Listo, arranca. Me voy derecho a Tacuarembó, que la dueña debe estar furiosa.'], leave: true },
        ],
      },
      {
        key: 'mecanico', at: { map: 'rivera', near: [40, 24] }, look: 'obrero', name: 'Mecánico de la frontera', scene: [{ rows: ['ᚨ'] }],
        lines: [[0, ['Arreglo camiones de los dos lados de la frontera. Repuestos tengo de todo.']]],
        acts: [{ at: 2, say: ['¿Una correa para el camión de las bicicletas? Lo conozco, pasa todas las semanas.', 'Tomá, es la medida justa. Ya me la pagará cuando vuelva.'], give: 'correa' }],
      },
      { key: 'vecino_tac', at: { map: 'tacuarembo', near: [30, 20] }, look: 'gaucho', name: 'Vecino', lines: [[0, ['Los camiones que vienen de Rivera cruzan por el Paso del Río Tacuarembó.']]] },
      { key: 'vecina_riv', at: { map: 'rivera', near: [24, 30] }, look: 'girl', name: 'Vecina', lines: [[0, ['El taller de la frontera tiene repuestos que no hay en ningún otro lado del país.']]] },
    ],
  },
  {
    id: 'potro', title: 'El potro del domador', done: 3, owned: (f) => !!f.got_guantes,
    people: [
      {
        key: 'domador', at: { map: 'casa_tac', replace: 'gift_fuerza' }, look: 'gaucho', name: 'Domador',
        lines: [[1, ['Sin el moro no me puedo ir a la doma de Melo.']], [3, ['Con esos guantes movés lo que quieras. Pero la Medalla Tacuarembó es la que te da el derecho.']]],
        acts: [
          { at: 0, blueprint: 'guantes', say: ['Domo potros hace años y no hay animal que me gane de fuerza. Salvo el moro.', 'Anoche rompió el palenque y salió al galope. Este es su cabestro: sin él no se deja tocar por nadie.'], give: 'cabestro' },
          {
            at: 2, say: ['¡Volvió el moro! Llegó solo al trote, con el cabestro puesto.', 'Tomá: estos guantes son los que uso para la doma. Con ellos podés empujar rocas pesadas, caminando contra ellas.'],
            grant: ['guantes', 'got_guantes'], then: ['Solo te van a servir si ganás la Medalla Tacuarembó.'],
          },
        ],
      },
      {
        key: 'potro', at: { map: 'r_tupambae_melo', from: 'tupambae', frac: 0.25 }, look: 'animal:alazan', animal: true, show: [0, 2],
        lines: [[0, ['Un potro moro pasta tranquilo. Cuando te acercás, resopla y da un paso atrás.']]],
        acts: [{ at: 1, take: ['cabestro'], say: ['El potro moro huele el cabestro y se queda quieto.', 'Le pasás el cabestro por la cabeza. Apenas lo soltás, sale al trote hacia Tacuarembó.'], leave: true }],
      },
      { key: 'moro', at: { map: 'tacuarembo', door: 'casa_tac' }, look: 'animal:alazan', animal: true, show: [2], lines: [[2, ['El potro moro come pasto junto a la casa del domador. Esta vez está bien atado.']]] },
      { key: 'peon_tac', at: { map: 'tacuarembo', near: [44, 20] }, look: 'gaucho', name: 'Peón', lines: [[0, ['Anoche pasó un caballo al galope por la calle. Iba para el sur.']]] },
      { key: 'vecina_tup', at: { map: 'tupambae', near: [24, 15] }, look: 'campesina', name: 'Vecina', show: [0, 2], lines: [[0, ['Algo se comió la mitad de mi huerta. Las huellas son de herradura y siguen hacia el camino a Melo.']]] },
    ],
  },
  {
    id: 'vendimia', title: 'La vendimia', done: 3, parts: ['e1', 'e2', 'e3'], owned: (f) => !!f[badgeOf('canelones')],
    gym: { map: 'canelones', to: 'gym_canelones', deny: ['La puerta del gimnasio del INAVI está cerrada.', 'Una nota pegada en el vidrio dice: "Estoy en la vendimia. Tomás."'] },
    people: [
      {
        key: 'tomas', at: { map: 'sanramon', near: [23, 15] }, look: 'leader_inavi', name: 'Tomás', show: [0, 3],
        lines: [[1, ['Mientras los enjambres sigan en las parras, no me muevo de acá.']]],
        acts: [
          { at: 0, say: ['Soy Tomás, el del gimnasio de Canelones. Este año la vendimia viene mal.', 'Tres enjambres se instalaron en las parras de San Ramón. Si no se van, se pierde la cosecha entera.'] },
          { at: 2, say: ['Las parras están libres. Ya se puede cosechar.', 'El gimnasio estuvo cerrado demasiado tiempo. Vuelvo a Canelones; te espero allá.'], leave: true },
        ],
      },
      ...([['e1', 'sanramon', [17, 12], 'avispa'], ['e2', 'sanramon', [31, 18], 'camoati'], ['e3', 'r_sanramon_canelones', [36, 19], 'cortadora']] as [string, string, [number, number] | null, string][]).map(([part, map, near, sp]) => ({
        key: part, at: near ? { map, near } : { map, from: 'sanramon', frac: 0.15 }, look: `animal:${sp}`, animal: true, part,
        lines: [[0, ['Un enjambre zumba sobre las parras. Mejor no molestarlo sin motivo.']]] as [number, string[]][],
        acts: [{ at: 1, part, fight: sp, say: ['Un enjambre zumba sobre las parras, comiéndose la uva.'], fled: ['El enjambre sigue sobre las parras.'], then: ['El enjambre se dispersa y las parras quedan tranquilas.'] }],
      })),
      { key: 'vecino_can', at: { map: 'canelones', near: [32, 24] }, look: 'oldman', name: 'Vecino', lines: [[0, ['Este año la uva se pierde en la planta. Dicen que hay plaga en los viñedos de San Ramón.']], [3, ['Tomás volvió de la vendimia. El gimnasio abrió otra vez.']]] },
    ],
  },
  // ---------------------------------------------------------------- town festivals (optional: the prize is ordinary items)
  {
    id: 'mate', title: 'La Fiesta del Mate', done: 3, parts: ['yerba', 'calabaza'], festival: true,
    people: [
      {
        key: 'organizadora', at: { map: 'sanjose', near: [26, 18] }, look: 'campesina', name: 'Organizadora de la fiesta',
        lines: [[1, ['Sin yerba y sin el mate grande no hay rueda. Y sin rueda, la Fiesta del Mate es una feria más.']], [3, ['La rueda de este año va a durar hasta la madrugada. Volvé a tomar uno cuando quieras.']]],
        acts: [
          { at: 0, say: ['Este fin de semana San José festeja la Fiesta del Mate. Viene gente de todo el país a compartir la rueda de la plaza.', 'Este año falta lo principal: la yerba y el mate grande, el de calabaza. Los dos venían de afuera y ninguno llegó.'] },
          {
            at: 2, take: ['yerba_fiesta', 'calabaza_fiesta'], say: ['¡La yerba y la calabaza! Ya mismo pongo el agua.', 'El primer mate de la fiesta es para quien la salvó.'], sfx: 'heal',
            prize: [['mate', 3], ['superesfera', 2]], then: ['En la rueda no se pregunta de dónde viene cada uno. Se ceba y se pasa. Buen viaje, {player}.'],
          },
        ],
      },
      {
        key: 'yerbatero', at: { map: 'rosario', near: [14, 10] }, look: 'gaucho', name: 'Yerbatero',
        lines: [[0, ['Seco y muelo la yerba como la molía mi padre: despacio y con leña de monte.']], [2, ['La bolsa de la fiesta ya va en camino. Este año salió pareja.']]],
        acts: [{ at: 1, part: 'yerba', say: ['¿La yerba de la fiesta? Está embolsada desde el lunes. El que la llevaba a San José se quedó sin carro.', 'Llevala vos. Que no se moje.'], give: 'yerba_fiesta' }],
      },
      {
        key: 'artesano', at: { map: 'ecilda', near: [23, 15] }, look: 'oldman', name: 'Artesano',
        lines: [[0, ['Curo mates de calabaza. Cada uno lleva un mes de trabajo y no hay dos iguales.']], [2, ['El mate grande ya salió para la fiesta. El año que viene hago uno más grande todavía.']]],
        acts: [{ at: 1, part: 'calabaza', fight: 'comadreja', say: ['El mate grande de la fiesta está listo, pero no puedo sacarlo del galpón.', 'Una comadreja hizo nido entre las calabazas y muerde al que se arrima.'], fled: ['La comadreja sigue en el galpón, entre las calabazas.'], then: ['Se fue al monte. Tomá el mate grande: llevalo a San José, que lo esperan.'], give: 'calabaza_fiesta' }],
      },
      { key: 'vecino_sj', at: { map: 'sanjose', near: [14, 22] }, look: 'oldman', name: 'Vecino', lines: [[0, ['La yerba de la fiesta la seca siempre la misma familia, en Rosario. Nunca falló un año.']], [3, ['Qué rueda. Hacía años que la plaza no se llenaba así.']]] },
      { key: 'vecina_sj', at: { map: 'sanjose', near: [34, 12] }, look: 'abuela', name: 'Vecina', lines: [[0, ['El mate grande lo cura un artesano de Ecilda Paullier. Pasan cien manos por esa calabaza en una sola tarde.']], [3, ['Me tocó el mate veinte. Estaba mejor que el primero.']]] },
      { key: 'cebador_fiesta', at: { map: 'sanjose', near: [22, 15] }, look: 'gaucho', name: 'Cebador de la rueda', show: [3], lines: [[3, ['La calabaza ya dio tres vueltas enteras a la plaza y el agua sigue a punto.', 'Cuando pasés por San José, sabés que tenés mate servido.']]] },
    ],
  },
  {
    id: 'carnaval', title: 'El carnaval de Artigas', done: 3, parts: ['traje', 'surdo'], festival: true,
    people: [
      {
        key: 'directora', at: { map: 'artigas', near: [30, 22] }, look: 'murguero', name: 'Directora de la escuela de samba',
        lines: [[1, ['Sin el traje no hay portabandera, y sin el surdo no hay batería. Así no salimos.']], [3, ['Este año la avenida fue nuestra. El que viene, te guardo un lugar en la batería.']]],
        acts: [
          { at: 0, say: ['Esta noche desfila el carnaval por la avenida. Es el más grande del país y mi escuela sale última.', 'No estamos listos. El traje de la portabandera no volvió de la costurera, y el surdo, el tambor más grave, quedó donde ensayamos.'] },
          {
            at: 2, take: ['traje_carnaval', 'surdo'], say: ['¡El traje y el surdo! Formen, que salimos.'], sfx: 'candombe',
            prize: [['ultraesfera', 2], ['alfajor_triple', 2]], then: ['La batería arranca y la escuela entera avanza por la avenida. Los vecinos aplauden desde las veredas.', 'En Artigas, el que ayuda a una escuela desfila con ella. Esto es tuyo.'],
          },
        ],
      },
      {
        key: 'costurera', at: { map: 'baltasar', near: [18, 18] }, look: 'artesana', name: 'Costurera',
        lines: [[0, ['Coso para el carnaval todo el año. En febrero no duermo.']], [2, ['Ese traje lleva tres meses de aguja. Que lo luzcan bien.']]],
        acts: [{ at: 1, part: 'traje', say: ['¿El traje de la portabandera? Lo terminé anoche. Le cosí amatistas de la cantera en todo el tocado.', 'No tenía quién lo llevara. Cuidalo: pesa más de lo que parece.'], give: 'traje_carnaval' }],
      },
      {
        key: 'baterista', at: { map: 'belen', near: [26, 14] }, look: 'murguero', name: 'Músico de la batería',
        lines: [[0, ['Ensayamos acá, lejos de la ciudad, para no despertar a nadie.']], [2, ['El surdo ya va para la avenida. Yo salgo detrás.']]],
        acts: [{ at: 1, part: 'surdo', fight: 'mulitin', say: ['El surdo quedó acá después del ensayo, boca abajo en el pasto.', 'Una mulita se metió adentro y lo usa de cueva. Cada vez que lo levanto, se pone a pelear.'], fled: ['La mulita sigue adentro del surdo.'], then: ['Salió disparada para el campo. Llevate el surdo: la directora debe estar contando los minutos.'], give: 'surdo' }],
      },
      { key: 'vecino_art2', at: { map: 'artigas', near: [14, 14] }, look: 'hincha', name: 'Vecino', lines: [[0, ['Las costureras del carnaval trabajan en Tranqueras. Ahí la tela de la frontera llega más barata.']], [3, ['Todavía me zumban los oídos. Qué batería.']]] },
      { key: 'vecina_art2', at: { map: 'artigas', near: [44, 26] }, look: 'girl', name: 'Vecina', lines: [[0, ['Las escuelas ensayan en la costa de Belén. De noche se oyen los tambores desde el río.']], [3, ['La portabandera brillaba entera. Dicen que el tocado lleva amatistas de acá.']]] },
      { key: 'pasista_art', at: { map: 'artigas', near: [34, 24] }, look: 'artesana', name: 'Pasista de la carroza', show: [3], lines: [[3, ['Con la carroza armada y el surdo afinado, la avenida parece otra.', 'Si volvés en febrero, vas a oír la batería desde la frontera.']]] },
    ],
  },
  {
    id: 'olimar', title: 'El Festival del Olimar', done: 3, parts: ['g1', 'g2', 'g3'], festival: true,
    people: [
      {
        key: 'organizador', at: { map: 'quebrada', near: [24, 22] }, look: 'gaucho', name: 'Organizador del festival',
        lines: [[1, ['Los tres guitarreros andan por la ciudad, afinando. Mientras nadie les gane, el festival no arranca.']], [3, ['El festival de este año se abrió con tu nombre. Acá no se olvida.']]],
        acts: [
          { at: 0, say: ['Esta semana Treinta y Tres vive el Festival del Olimar: canto y guitarra hasta que amanece.', 'La costumbre manda que antes de cantar se combate. Hay tres guitarreros anotados y este año nadie se animó con ellos.'] },
          {
            at: 2, say: ['¿Les ganaste a los tres? Entonces el festival queda abierto.'], sfx: 'catch',
            prize: [['ultraesfera', 3], ['mate_dulce', 2], ['garrapinada', 1]], then: ['Esta noche cantan los tres juntos. El premio de la rueda es tuyo.'],
          },
        ],
      },
      ...([['g1', [14, 14], 'Guitarrero Anselmo', ['planta', 'normal'], 'Me desafinaste el equipo.', 'Cantarle al río es fácil. Lo difícil es que te conteste.'],
        ['g2', [36, 16], 'Guitarrero Rufino', ['agua', 'volador'], 'Perdí el compás.', 'Mi milonga es lenta, pero llega.'],
        ['g3', [28, 30], 'Guitarrera Zulma', ['roca', 'tierra'], 'Esa no me la sabía.', 'Vengo de la sierra. Allá se canta fuerte para que se oiga del otro lado.']] as [string, [number, number], string, string[], string, string][]).map(([part, near, who, types, lose, line]) => ({
        key: part, at: { map: 'quebrada', near }, look: who.startsWith('Guitarrera ') ? 'campesina' : 'gaucho', name: who, // the look follows the person: Zulma is a woman
        lines: [[0, [line]], [2, ['Buen combate. Esta noche canto por vos.']]] as [number, string[]][],
        acts: [{ at: 1, part, trainer: { name: who.split(' ').slice(1).join(' '), cls: who.split(' ')[0], types, n: 3, lose }, say: ['¿Venís por la rueda del festival? Entonces dejo la guitarra un momento.'], fled: ['Volvé cuando quieras. El festival espera.'], then: ['Me ganaste limpio. Decile al organizador que conmigo ya cumpliste.'] }],
      })),
      { key: 'publico_olimar', at: { map: 'quebrada', near: [28, 11] }, look: 'girl', name: 'Espectadora del Olimar', show: [3], lines: [[3, ['Desde el escenario junto al puente se oye cantar hasta la costa del Olimar.', 'Anselmo, Rufino y Zulma cerraron la noche con tres milongas seguidas.']]] },
    ],
  },
  // ---------------------------------------------------------------- legends (each one caught in its own place, during the journey)
  {
    // Isla Gorriti: the marine biologist records the song of Ballenaplata, but this winter it does not come. Her hydrophone
    // is under a sea lion at the marina of Punta del Este, and the Equipo PP stretched a net across the island's east rocks
    // (a fisherman pulls it out). With both sorted out she calls the whale from the Piedra Alta: the scene with the PP,
    // the storm, the whale coming up and the PP's captain is in gorriti-scene.ts. It is caught by canoe.
    id: 'ballena', title: 'El canto de Gorriti', done: 4, parts: ['hidrofono', 'red'],
    owned: (f) => !!f.caught_ballenaplata && !f.ev_ms_ballena_1, // caught before this story existed
    people: [
      {
        key: 'biologa', at: { map: 'gorriti', near: [26, 44] }, look: 'exploradora', name: 'Bióloga Inés',
        lines: [
          [1, ['Sin el hidrófono no oigo nada, y con la red del PP en el agua no se acerca. Hacen falta las dos cosas.']],
          [3, ['Está ahí, al pie de la piedra alta. Andá en canoa, despacio: con este mar no la apures.']],
          [4, ['Cada tanto el mar de la bahía se queda quieto. Ahora sé por qué, y ya no me da miedo.']],
        ],
        acts: [
          { at: 0, say: ['Soy bióloga marina. Hace tres inviernos que grabo un canto que llega a la bahía por el sur de la isla. Dura horas, y mientras suena el mar se aquieta.', 'Este invierno no se oye nada. Mi hidrófono, el micrófono que va bajo el agua, se rompió y lo dejé en el taller del puerto de yates.', 'Y no estamos solos: el Equipo PP amarró una lancha en el desembarcadero y tendió una red en las rocas del este. Las ballenas no se acercan a una costa con redes.', 'Si alguien saca esa red y me trae el hidrófono, la llamo desde la piedra alta. Pero con estos dos mirando…'] },
          {
            at: 2, scene: 'gorriti_canto', take: ['hidrofono'], say: ['¡El hidrófono! Y Rubén ya sacó la red de las rocas.'],
          },
          {
            at: 3, need: 'caught_ballenaplata', say: ['La grabación salió entera: el canto, la tormenta, el capitán gritando y después tu canoa.', 'Nunca pensé que alguien la iba a ver de cerca. Cuidala: el mar la va a extrañar.'],
            then: ['Voy a seguir grabando. Ahora sé qué escuchar.'],
          },
        ],
      },
      {
        key: 'tecnico', at: { map: 'punta', near: [25, 39] }, look: 'obrero', name: 'Técnico del puerto',
        lines: [[0, ['Arreglo motores, radios y todo lo que se moje en este puerto.']], [2, ['Que la bióloga cuide ese aparato. Bajo el agua no hay taller.']]],
        acts: [{
          at: 1, part: 'hidrofono', say: ['¿Venís por el hidrófono de la bióloga? Está reparado, en la caja del muelle.', 'El problema es que un Lobo Fino se echó a dormir encima y no hay quien lo mueva. Si lo despertás vos, es tuyo.'],
          fight: 'lobito', lv: gymAce('punta') - 2, fled: ['El Lobo Fino vuelve a echarse sobre la caja.'],
          shoo: ['lobo', ['El Lobo Fino se sacude, se tira al agua y se aleja nadando hacia las rocas.']], give: 'hidrofono',
        }],
      },
      { key: 'lobo', at: { map: 'punta', near: [23, 39] }, look: 'animal:lobito', animal: true, part: 'hidrofono', lines: [[0, ['Un Lobo Fino duerme panza arriba sobre una caja de madera. La caja tiene una etiqueta del taller del puerto.']]] },
      {
        key: 'pescador', at: { map: 'gorriti', near: [53, 32] }, look: 'pescador', name: 'Pescador Rubén',
        lines: [[0, ['Pesco en esta bahía desde gurí. La isla la conozco piedra por piedra.']], [2, ['La red de los de gris quedó en la arena. Que vengan a buscarla, si se animan.']]],
        acts: [{
          at: 1, part: 'red', say: ['¿La red de las rocas? No es mía: la tendieron los de gris, de punta a punta, para cerrarle el paso a lo que canta.', 'Yo sé desengancharla sin romperla, pero hay que meterse al agua fría y que los de la lancha no me vean. Si querés que la saque, ganame primero: quiero saber si estás para lo que viene.'],
          trainer: { name: 'Rubén', cls: 'Pescador', types: ['agua', 'normal'], n: 3, lose: 'Bien. Palabra es palabra.' }, lv: gymAce('punta'),
          fled: ['La red se queda donde está. El agua está demasiado fría.'],
          then: ['Rubén se mete al agua hasta la cintura, desengancha la red de las rocas y la arrastra hasta la arena.', 'Listo. La costa quedó limpia. Los de la lancha se van a enojar, pero que se enojen.'],
        }],
      },
      { key: 'guardaparque', at: { map: 'gorriti', near: [36, 40] }, look: 'guardaparque', name: 'Guardaparque', lines: [[0, ['La isla es reserva. Acá los lobos marinos tienen prioridad, y las personas esperan.', 'Este invierno llegó una lancha del Equipo PP. No tengo cómo sacarlos: dicen que la playa es de todos.']], [1, ['La bióloga viene todos los inviernos. Este año está preocupada: dice que el mar está callado.', 'Su aparato lo arreglan en el puerto de Punta del Este. Rubén, el pescador, anda por la costa del este, cerca de la red.']], [3, ['Nunca vi una tormenta así. Y nunca vi irse tan rápido a esa lancha.']]] },
    ],
  },
  {
    // Florida: a school wants to raise its flag on the Piedra Alta, as the town did in 1825. The flag is mended but a
    // Hornero took its cord for a nest, and the school's bugle ended up at the aeroclub. With both back, the whole school
    // raises the flag, and the sun of the flag, Soldemayo, comes down to look at it from above the stone.
    id: 'sol', title: 'El sol de Piedra Alta', done: 4, parts: ['bandera', 'clarin'],
    owned: (f) => !!f.caught_soldemayo && !f.ev_ms_sol_1, // caught after the Liga, before this story existed
    people: [
      {
        key: 'maestra', at: { map: 'florida', near: [31, 21] }, look: 'maestra', name: 'Maestra Graciela',
        lines: [
          [1, ['Sin bandera no hay jura, y sin clarín los chicos no saben cuándo empezar. Hacen falta las dos cosas.']],
          [3, ['El sol sigue ahí arriba, sobre la piedra. Mirando la bandera.']],
          [4, ['Cada mañana izamos la bandera acá. Ya no esperamos que baje nadie: alcanza con saber que puede.']],
        ],
        acts: [
          { at: 0, say: ['Soy maestra de la escuela de la plaza. Todos los años mis alumnos juran la bandera acá, sobre la Piedra Alta, donde en 1825 se declaró la independencia.', 'Los viejos de Florida dicen que aquella mañana el sol bajó a mirar, y que tenía cara. Por eso el sol de la bandera la tiene.', 'Este año no podemos. La bandera de la escuela se rasgó con el viento y está en lo de Doña Elvira, la costurera. Y el clarín de la escuela lo prestamos al aeroclub y no volvió.'] },
          {
            at: 2, take: ['bandera_escuela', 'clarin'], say: ['¡La bandera, remendada, y el clarín! Chicos, en fila frente a la piedra.'], sfx: 'select',
            then: ['Los alumnos forman frente a la Piedra Alta. Uno toca el clarín y la maestra iza la bandera de la escuela.', 'Cuando la bandera llega arriba, el sol se queda quieto sobre la piedra. Es más grande y está más cerca. Tiene cara, y mira la bandera.', 'Despacio. Está justo encima de la Piedra Alta.'],
          },
          {
            at: 3, need: 'caught_soldemayo', say: ['Mis alumnos lo vieron bajar. Lo van a contar toda la vida, y nadie les va a creer.', 'Que se quede con vos. Una leyenda cuidada por alguien que recorrió el país está bien cuidada.'],
            then: ['Nosotros vamos a seguir izando la bandera todas las mañanas.'],
          },
        ],
      },
      { key: 'alumno', at: { map: 'florida', near: [29, 20] }, look: 'nino', name: 'Alumno', lines: [[0, ['La maestra dice que sin la bandera no hay jura. Yo ya me sé el juramento de memoria.']], [3, ['¡Bajó el sol! ¡Tiene cara de verdad!']], [4, ['Cuando sea grande quiero recorrer el país como vos.']]] },
      { key: 'alumna', at: { map: 'florida', near: [33, 20] }, look: 'girl', name: 'Alumna', lines: [[0, ['El clarín lo toco yo. Bueno, lo tocaba, cuando lo teníamos.']], [3, ['No me tiembla la mano. Bueno, un poco.']], [4, ['Ahora toco el clarín todas las mañanas, aunque no baje nadie.']]] },
      {
        key: 'costurera', at: { map: 'florida', door: 'casa_florida' }, look: 'abuela', name: 'Doña Elvira',
        lines: [[0, ['Coso para medio Florida. Si algo se rompe, termina en esta mesa.']], [2, ['Que la icen bien alto. Esa bandera tiene más remiendos que tela, pero aguanta.']]],
        acts: [{
          at: 1, part: 'bandera', say: ['¿La bandera de la escuela? Ya la remendé. Me falta la driza, el cordón para izarla.', 'La dejé en la vereda y un Hornero se la llevó para su nido. Ahí está, mirá, con el cordón en el pico. Si lo espantás, la coso en un minuto.'],
          fight: 'hornerito', lv: gymAce('florida') - 2, fled: ['El Hornero vuelve a la vereda con el cordón en el pico.'],
          shoo: ['hornero', ['El Hornero suelta el cordón y se va volando hacia los árboles de la plaza.']], give: 'bandera_escuela',
          then: ['Doña Elvira cose la driza al borde de la bandera y la dobla en triángulo.', 'Llevásela a la maestra. Y que no la dejen en la vereda.'],
        }],
      },
      { key: 'hornero', at: { map: 'florida', near: [18, 25] }, look: 'animal:hornerito', animal: true, flies: true, part: 'bandera', lines: [[0, ['Un Hornero tironea de un cordón blanco y celeste más largo que él. Lo quiere llevar hasta un farol.']]] },
      {
        key: 'mecanico', at: { map: 'florida', near: [56, 22] }, look: 'obrero', name: 'Mecánico Sosa',
        lines: [[0, ['Atiendo las avionetas del aeroclub. Las de práctica y las viejas, que ya no vuelan pero se cuidan igual.']], [2, ['Sin clarín aviso los despegues a los gritos. Funciona igual.']]],
        acts: [{
          at: 1, part: 'clarin', say: ['¿El clarín de la escuela? Lo usamos para avisar a los pilotos cuando la pista está libre, desde que se rompió la sirena.', 'Me lo pidieron hace un mes y lo sigo teniendo, ya sé. Hagamos así: si me ganás, lo devuelvo y aviso a los gritos.'],
          trainer: { name: 'Sosa', cls: 'Mecánico', types: ['volador', 'normal'], n: 3, lose: 'Ganaste. Tomá el clarín, y saludame a la maestra.' }, lv: gymAce('florida'),
          fled: ['Sosa se guarda el clarín en el bolsillo del mameluco.'], give: 'clarin',
        }],
      },
    ],
  },
  {
    // Sierras de Minas: noches sin un grillo y huellas enormes en el barro. Un investigador ató una cámara trampa a un
    // eucalipto, pero un Gatomontés no deja tocarla; y unos cazadores de Casupá acampan en la sierra para matar al
    // «tigre» que creen que les mató un ternero. Las fotos muestran un yaguareté tomando agua y a perros cimarrones con
    // el ternero: con eso los cazadores levantan el campamento y el Yaguareté baja de los cerros.
    id: 'yaguarete', title: 'Las huellas de la sierra', done: 5,
    owned: (f) => !!f.caught_yaguarete && !f.ev_ms_yaguarete_1, // caught before this story existed
    people: [
      {
        key: 'investigador', at: { map: 'minas', near: [47, 28] }, look: 'biologo', name: 'Investigador Matías',
        lines: [
          [0, ['Estudio la fauna de las sierras. Este año las noches están raras.']],
          [1, ['La cámara está atada a un eucalipto en los cerros del sureste. Sin esas fotos nadie me va a creer.']],
          [3, ['Los cazadores acampan en la sierra del suroeste. Esperan que baje el sol para subir.']],
          [4, ['La sierra está callada otra vez, pero es otro silencio. Algo baja de los cerros del norte.']],
          [5, ['Ya no necesito la cámara para saberlo: cuando la sierra se calla, sé quién anda.']],
        ],
        acts: [
          {
            at: 0, say: ['Hace un mes que en las sierras de Minas hay noches enteras sin un grillo. Y en el barro del arroyo aparecieron huellas del tamaño de una mano abierta.', 'Até una cámara trampa a un eucalipto de los cerros del sureste. Saca una foto cada vez que algo pasa por delante.', 'Ahora no puedo acercarme: un Gatomontés hizo de ese árbol su rascadero y no deja que nadie toque la cámara.', 'Y hay algo peor. Unos cazadores de Casupá dicen que un tigre les mató un ternero, y acamparon en la sierra del suroeste. Si me traés la tarjeta de la cámara, vamos a saber qué anda ahí arriba.'],
          },
          {
            at: 2, take: ['tarjeta_camara'], sfx: 'select',
            say: ['La tarjeta de la cámara. A ver qué pasó por ahí.', 'Mirá esta: un felino manchado, más grande que un ternero, tomando agua en el arroyo. Es un yaguareté. En el país se lo daba por extinto hace más de cien años.', 'Y esta otra, de la misma noche: tres perros cimarrones arrastrando algo hacia el bajo. Al ternero no lo mató el yaguareté.'],
            give: 'fotos_sierra', then: ['Llevale las fotos a los cazadores antes de que se haga de noche. A mí no me escuchan.'],
          },
          {
            at: 4, need: 'caught_yaguarete', say: ['Lo atrapaste. Vi el destello de la Pokeball desde acá abajo.', 'Pensé que lo mejor era no tocarlo nunca. Pero con gente buscándolo en la sierra, con vos está más seguro que solo.'],
            then: ['Voy a dejar la cámara en el eucalipto. Los grillos volvieron, y eso también quiero registrarlo.'],
          },
        ],
      },
      {
        key: 'gato', at: { map: 'minas', near: [58, 39] }, dir: 'up', look: 'animal:gatomontes', animal: true, show: [0, 2],
        lines: [[0, ['Un Gatomontés se frota contra el tronco de un eucalipto. Atada al tronco hay una caja verde con un lente.']]],
        acts: [{
          at: 1, say: ['El Gatomontés arquea el lomo y bufa. No piensa dejar su rascadero.'],
          fight: 'gatomontes', lv: gymAce('minas') - 2, fled: ['El Gatomontés vuelve a frotarse contra el eucalipto.'],
          shoo: ['gato', ['El Gatomontés salta entre las piedras y se pierde en la sierra.', 'Abrís la caja verde del eucalipto y sacás la tarjeta de la cámara.']], give: 'tarjeta_camara',
        }],
      },
      {
        key: 'cazador', at: { map: 'minas', near: [15, 37] }, look: 'gaucho', name: 'Ramírez', show: [0, 4],
        lines: [[0, ['Cuando baje el sol subimos a la sierra. Ese tigre no me mata otro ternero.']]],
        acts: [{
          at: 3, say: ['¿Fotos? Fotos saca cualquiera. Yo perdí un ternero y vi las huellas con mis propios ojos.', 'Si querés que te escuche, primero mostrame que sabés andar por el monte.'],
          trainer: { name: 'Ramírez', cls: 'Cazador', types: ['siniestro', 'tierra'], n: 3, lose: 'Está bien. Te escucho.' }, lv: gymAce('minas'),
          fled: ['Ramírez vuelve a sentarse junto al fogón.'],
          take: ['fotos_sierra'],
          shoo: ['peon', ['Ramírez mira las fotos un largo rato y se las pasa al peón.', 'El peón apaga el fogón con tierra, junta la leña y baja hacia el camino.']],
          then: ['Perros cimarrones… Y el otro, tomando agua como si nada.', 'Mi abuelo decía que el yaguareté no tocaba el ganado mientras tuviera monte. Pensé que eran cuentos.', 'Nos volvemos a Casupá. A los perros los vamos a buscar de día, que es lo que había que hacer.'],
          leave: true,
        }],
      },
      { key: 'peon', at: { map: 'minas', near: [14, 36] }, look: 'obrero', name: 'Peón', show: [0, 4], lines: [[0, ['El patrón dice que esta noche subimos. Yo tigre no vi: vi huellas, nada más.']]] },
    ],
  },
  {
    id: 'ombu', title: 'La sombra del ombú', done: 4, parts: ['carancho', 'tropa'],
    owned: (f) => !!f.caught_ombu && !f.ev_ms_ombu_1, // caught before this story existed
    people: [
      {
        key: 'maestra', at: { map: 'sarandi', near: [20, 19] }, look: 'maestra', name: 'Maestra Rosa',
        lines: [
          [1, ['Mientras el campo siga callado, el ombú no se queda. Los gurises lo vieron una sola mañana.']],
          [3, ['Está al este del pueblo, donde termina la plaza y empieza el potrero. Andá despacio: los teros lo cuidan.']],
          [4, ['Los gurises ya no dibujan otra cosa. Mañana salimos todos a sentarnos a su sombra.']],
        ],
        acts: [
          { at: 0, say: ['Soy la maestra de la escuela. La semana pasada saqué a los gurises al potrero del este, y volvieron gritando que habían visto un ombú enorme, solo en el medio del campo.', 'Fui a la tarde y no había nada. Solo un círculo de pasto aplastado, del tamaño de una casa.', 'Y otra cosa: el campo se quedó callado. Los teros, los horneros, las mulitas: se fueron todos. El Paisano de la plaza dice que el ombú solo se queda donde las criaturas vuelven a su sombra.'] },
          {
            at: 2, say: ['¿Escuchás? Los teros volvieron al potrero. Y los horneros están otra vez en los postes.'], sfx: 'select',
            then: ['…', 'Mirá hacia el este. Donde termina el pueblo hay una copa enorme que esta mañana no estaba.', 'Esta vez se queda. Andá vos primero: a mí todavía me tiemblan las piernas.'],
          },
          {
            at: 3, need: 'caught_ombu', say: ['Los gurises te vieron desde la ventana de la escuela. Dicen que el ombú se fue con vos caminando, despacito.', 'Toda criatura bajó de su sombra, decía el abuelo del Paisano. Ahora entiendo por qué los animales se fueron cuando el campo dejó de ser de ellos.'],
            then: ['Le voy a contar esta historia a cada clase que pase por la escuela.'],
          },
        ],
      },
      {
        key: 'alumna', at: { map: 'sarandi', near: [23, 20] }, look: 'girl', name: 'Alumna', show: [0, 3],
        lines: [[0, ['Yo vi el ombú. Era más grande que la escuela, y debajo había teros durmiendo.']], [1, ['Desde que llegó el Carancho a la Ruta 5 no baja ni un pájaro al potrero. Se para en el alambrado, apenas salís del pueblo por la ruta, y los caza a todos.']]],
      },
      {
        key: 'vecina', at: { map: 'sarandi', near: [31, 19] }, look: 'campesina', name: 'Vecina', show: [0, 3],
        lines: [[0, ['El campo está raro. A la tarde no se oye ni un grillo.']], [1, ['Hay una tropa acampada en la Ruta 5, pasando el primer puente, a la orilla de la cañada. Los novillos pisotean el barro y corren a cuanta mulita asoma.', 'Mientras esté ahí, ningún bicho baja a tomar agua.']]],
      },
      {
        key: 'peon', at: { map: 'r_sarandi_durazno', near: [26, 97] }, look: 'boy', name: 'Peón de estancia',
        lines: [[0, ['Cuido el alambrado de la estancia. Este año hay más caranchos que teros.']], [2, ['Desde que se fue el Carancho, los teros volvieron a gritar a cualquier hora. Da gusto.']]],
        acts: [{
          at: 1, part: 'carancho', say: ['¿El Carancho? Está ahí, en el poste del alambrado. Hace dos semanas que no se mueve.', 'Los pájaros chicos no se animan a bajar al potrero de Sarandí con él vigilando. Yo le tiro piedras y ni se inmuta.'],
          fight: 'carancho', lv: gymAce('florida') - 2, fled: ['El Carancho vuelve a pararse en el poste y no te saca los ojos de encima.'],
          shoo: ['carancho', ['El Carancho abre las alas, da dos vueltas sobre el alambrado y se va volando hacia el norte, lejos del pueblo.']],
          then: ['Se fue. Ahora los teros van a volver a bajar.'],
        }],
      },
      { key: 'carancho', at: { map: 'r_sarandi_durazno', near: [27, 95] }, look: 'animal:carancho', animal: true, part: 'carancho', lines: [[0, ['Un Carancho grande, parado en un poste del alambrado, vigila el campo. Los pájaros chicos pasan lejos.']]] },
      {
        key: 'tropero', at: { map: 'r_sarandi_durazno', near: [23, 74] }, look: 'gaucho', name: 'Tropero Ciriaco',
        lines: [[0, ['Llevo la tropa a la feria de Durazno. Acá hay agua y pasto, y no tengo apuro.']]],
        acts: [{
          at: 1, part: 'tropa', say: ['¿Que mi tropa espanta a los bichos de la cañada? Los novillos tienen sed, y los bichos que esperen.', 'Este lugar es cómodo y no me pienso mover. Salvo que me ganes. Ahí sí me apuro.'],
          trainer: { name: 'Ciriaco', cls: 'Tropero', types: ['normal', 'lucha'], n: 3, lose: 'Bueno, bueno. Palabra de tropero.' },
          fled: ['La tropa sigue tomando agua en la cañada.'],
          shoo: ['novillo', ['Ciriaco silba y revolea el rebenque. Los novillos dejan la cañada y arrancan por la ruta hacia Durazno.']],
          then: ['La cañada queda para los bichos. Yo sigo viaje.'], leave: true,
        }],
      },
      { key: 'novillo', at: { map: 'r_sarandi_durazno', near: [21, 73] }, look: 'animal:novillo', animal: true, part: 'tropa', lines: [[0, ['Un novillo de la tropa toma agua en la cañada y pisotea la orilla hasta hacerla barro.']]] },
    ],
  },
  // ---------------------------------------------------------------- the last chapter, after the Liga: El regreso del pampero
  {
    // The Máquina Pampero called the Cardenal with the echo of the player's partner, and two PP relays on high ground still
    // repeat that call: the bird circles over the sierras and never comes down to rest, so the pampero blows weaker every
    // time. Tabárez tells it in the laboratorio after the Liga (ev_ley_pampero, leyendas.ts). Bruma (Cabo Polonio) and Garúa
    // (Minas) switch off the relays they built; Martín waits at the foot of the Quebrada; Brumario sits at the nest, alone,
    // and wants to see for himself who the bird chooses. Then the Cardenal Azul comes down (Lv 70) and Tabárez closes the
    // record of the Proyecto Pampero (ev_ley_fin).
    id: 'cardenal', title: 'El regreso del pampero', done: 4, parts: ['faro', 'fabrica'], opens: 'ev_ley_pampero',
    owned: (f) => !!f.caught_pamperon && !f.ev_ms_cardenal_3, // caught before this chapter existed
    people: [
      {
        key: 'bruma', at: { map: 'cabo', near: [8, 9] }, look: 'bruma', name: 'Bruma', after: 'anglo_clear',
        closed: ['Vine a devolver lo que debía. El farero todavía no me habla, pero me deja limpiar la lámpara.', 'Díaz me dijo que cuidábamos el clima, y le creí porque quería creerle.', 'Desde acá se ve pasar al Cardenal Azul. Con eso me alcanza.'],
        lines: [
          [0, ['La antena de las rocas la instalé yo. Repite la llamada de la Máquina Pampero hacia el este.']],
          [1, ['El faro gira, la antena calla y el cielo de la costa está limpio. Por primera vez, algo que hice sirve.']],
        ],
        acts: [{
          at: 0, part: 'faro',
          say: ['Tabárez te mandó. Sí, esa antena es del PP: una repetidora. Copia la llamada de la máquina de Díaz y la tira al cielo, día y noche.', 'El Cardenal la oye, da vueltas sobre el país y no encuentra dónde bajar.', 'La apago yo, que sé cómo. Pero antes quiero saber una cosa: si el pájaro baja, ¿va a bajar ante alguien que lo merezca?', 'Peleá conmigo. Sin máquinas, sin niebla.'],
          trainer: { name: 'Bruma', cls: 'Ex admin. PP', types: ['veneno', 'siniestro'], n: 5, lose: 'Está bien. Ahora sí.', team: [['yarara', 63], ['vespertino', 64], ['viudanegra', 64], ['zarigueya', 65], ['buho', 66]], ai: 'smart' },
          fled: ['La repetidora sigue parpadeando. Bruma espera, con los brazos cruzados.'],
          then: ['Bruma sube a las rocas, abre la caja de la antena y corta los cables uno por uno.'],
          off: ['antena', ['La luz azul de la repetidora se apaga. El zumbido que se oía bajo las olas se termina.']],
        }],
      },
      {
        key: 'antena', at: { map: 'cabo', near: [10, 8] }, look: 'repetidora', after: 'anglo_clear', part: 'faro',
        closed: ['Una antena gris sobre una caja con el logo del PP tachado. Una luz azul parpadea, aunque nadie la mira.'],
        lines: [[0, ['Una repetidora del PP: una antena sobre una caja de chapa. La luz azul parpadea al ritmo de un zumbido grave.', 'La caja tiene un candado. Bruma, la que limpia la lámpara del faro, la mira cada tanto.']]],
      },
      {
        key: 'garua', at: { map: 'minas', near: [14, 20] }, look: 'garua', name: 'Garúa', after: 'anglo_clear',
        closed: ['Estoy desarmando la fábrica pieza por pieza, con una orden del juzgado en el bolsillo.', 'La armé yo, así que sé por dónde empezar.', 'Seguí a Díaz porque sus números cerraban. Nunca me pregunté para quién.'],
        lines: [
          [0, ['La repetidora del oeste es esa antena. La diseñé yo, y la apago yo, pero no con un Cuervo encima.']],
          [1, ['La fábrica queda vacía para fin de mes. Después voy a plantar algo en el patio. No sé qué todavía.']],
        ],
        acts: [{
          at: 0, part: 'fabrica',
          say: ['¿La llamada? Claro que sigue. Díaz pidió dos repetidoras para que llegara a todo el país: una en Cabo Polonio y esta.', 'Tengo la llave del tablero, pero un Cuervo hizo nido arriba de la antena. Le gusta el zumbido, y no deja que nadie se acerque.', 'Si lo espantás, la desconecto.'],
          fight: 'cuervon', lv: 65, fled: ['El Cuervo vuelve a posarse sobre la antena y grazna.'],
          shoo: ['cuervo', ['El Cuervo grazna, se sacude y se aleja hacia las sierras.']],
          then: ['Garúa abre el tablero, gira una llave y baja una palanca.', 'Listo. Es la última máquina del PP que apago. Me queda raro.'],
          off: ['antena_m', ['La antena deja de zumbar y la luz azul se apaga.']],
        }],
      },
      {
        key: 'antena_m', at: { map: 'minas', near: [16, 19] }, look: 'repetidora', after: 'anglo_clear', part: 'fabrica',
        closed: ['Una antena del PP sobre una caja de chapa. Una luz azul parpadea. Nadie sabe para qué sigue prendida.'],
        lines: [[0, ['Una repetidora del PP. Zumba bajo, y la luz azul parpadea sin parar.', 'Arriba de la antena hay un Cuervo que no le saca el ojo a nadie.']]],
      },
      { key: 'cuervo', at: { map: 'minas', near: [17, 19] }, look: 'animal:cuervon', animal: true, after: 'anglo_clear', part: 'fabrica', lines: [[0, ['Un Cuervo grande, posado junto a la antena. Infla las plumas y grazna cuando alguien se acerca.']]] },
      {
        key: 'martin', at: { map: 'quebrada_cuervos', from: 'quebrada', frac: 0.12 }, look: 'biologo', name: 'Martín', show: [1, 2],
        lines: [[1, ['Las dos repetidoras callaron. Lo medí: el viento volvió a moverse en el valle.']]],
        acts: [{
          at: 1,
          say: ['¡{player}! El Maestro me mandó a esperarte acá. Las dos antenas están apagadas: lo vimos en los instrumentos.', 'El Cardenal bajó hasta las sierras esta mañana, dio una vuelta sobre el nido y volvió a subir.', 'No es la llamada. Arriba hay alguien sentado junto al nido, y no se mueve. No me animé a subir.'],
          heal: true,
          then: ['Tus criaturas quedan listas. Yo vuelvo al laboratorio a contarle al Maestro.'],
          leave: true,
        }],
      },
      {
        key: 'brumario', at: { map: 'quebrada_cuervos', near: [14, 4] }, look: 'brumario', name: 'Brumario', show: [2, 4],
        lines: [[3, ['Andá. Te está esperando arriba, donde estaban las máquinas.']]],
        acts: [
          {
            at: 2,
            say: ['Sabía que ibas a subir. Las antenas se apagaron una después de la otra, y el viento cambió.', 'Vine a ver al pájaro que quise encerrar. No a llevármelo: a verlo. Llevo días acá y no baja.', 'Tabárez dice que el Cardenal elige. Yo quiero ver a quién elige, y por qué.', 'Mostrame qué tiene tu equipo que no tenía el mío.'],
            trainer: { name: 'Brumario', cls: 'Ex jefe PP', types: ['veneno', 'siniestro'], n: 5, lose: 'Eso. Eso es lo que no tenía.', team: [['yarara', 64], ['zorromonte', 65], ['cuervon', 66], ['lobomarino', 67], ['caudillo', 68]], ai: 'smart' },
            fled: ['Brumario se vuelve a sentar junto al nido. No dice nada.'],
            then: ['Un viento helado baja por la quebrada. Brumario se corre del nido, despacio.', 'Mirá arriba. Ahí viene.'],
          },
          {
            at: 3, need: 'caught_pamperon',
            say: ['Lo vi bajar. Se posó al lado tuyo como si te conociera de siempre.', 'Yo le puse dos máquinas alrededor. Vos le apagaste las antenas y subiste a pedirle permiso.', 'Me voy al pueblo. Hay un vivero en Treinta y Tres que busca gente. Quiero hacer algo que crezca.'],
            leave: true,
          },
        ],
      },
    ],
  },
];

const stageFlag = (s: Story, n: number) => `ev_ms_${s.id}_${n}`;
const partFlag = (s: Story, p: string) => `ev_ms_${s.id}_p_${p}`;
/** How far the player got in a story (0 = nobody talked yet; s.done = finished). */
export function stageOf(s: Story, has: (k: string) => boolean): number {
  const f = new Proxy({}, { get: (_, k) => has(String(k)) }) as Record<string, boolean>;
  if (s.owned?.(f)) return s.done;
  for (let n = s.done; n > 0; n--) if (has(stageFlag(s, n))) return n;
  return 0;
}
const byId = (id: string) => MINI_STORIES.find((m) => m.id === id)!;
/** Big scripted moments of a story (registered by their own modules, e.g. gorriti-scene.ts). */
export const SCENES: Record<string, (api: any, npc?: any) => Promise<boolean>> = {};

export const MS_SCRIPTS: Record<string, (api: any, npc?: any) => Promise<void>> = {
  async ms_step(api, npc) {
    const s = byId(npc.ms);
    const p = s.people.find((o) => o.key === npc.msKey)!;
    const st = stageOf(s, (k) => api.flag(k));
    const name = p.name ? { name: p.name } : {};
    if (s.opens && !api.flag(s.opens)) { await api.say(p.closed ?? p.lines[0]?.[1] ?? [], name); return; }
    const act = (p.acts ?? []).find((a) => (a.at === st || (a.early && st === 0)) && !(a.part && api.flag(partFlag(s, a.part))) && (!a.need || api.flag(a.need)));
    if (!act) {
      const line = [...p.lines].reverse().find(([from]) => from <= st);
      if (line) await api.say(line[1], name);
      return;
    }
    await api.say(st === 0 && act.earlySay ? act.earlySay : act.say, name);
    if (act.scene && !(await SCENES[act.scene]?.(api, npc))) return;
    if (act.fight) {
      const hi = act.lv ?? (mapBand(npc.map) ?? [20, 24])[1];
      const res = await api.wildBattle(act.fight, hi);
      if (res !== 'win' && res !== 'caught') { if (res !== 'lose' && act.fled) await api.say(act.fled); return; }
    }
    if (act.trainer) {
      const hi = act.lv ?? (mapBand(npc.map) ?? [20, 24])[1];
      const T = act.trainer;
      const team = T.team ?? teamOf(T.types, Array.from({ length: T.n }, (_, i) => hi - (T.n - 1 - i)), `ms_${s.id}_${p.key}`);
      const res = await api.battle({ id: `ms_${s.id}_${p.key}`, name: T.name, cls: T.cls, look: p.look, team, prize: hi * 40, intro: null, lose: T.lose, after: null, ai: T.ai ?? 'basic' }, { canLose: true });
      if (res !== 'win') { api.healParty({ silent: true }); if (act.fled) await api.say(act.fled, name); return; }
    }
    if (act.shoo) {
      await api.say(act.shoo[1]);
      const away = s.people.find((o) => o.key === act.shoo![0])?.flies ? api.npcFlyOff : api.npcWalkOff;
      await away(`ms_${s.id}_${act.shoo[0]}`);
    }
    if (act.heal) api.healParty();
    for (const k of act.take ?? []) if (!api.hasItem || api.hasItem(k)) api.takeItem(k, 1);
    if (act.give) await api.give(act.give, 1);
    if (act.grant) { await api.give(act.grant[0], 1); api.setFlag(act.grant[1]); }
    if (act.sfx) api.sfx(act.sfx);
    for (const [k, n] of act.prize ?? []) await api.give(k, n);
    if (act.part) {
      api.setFlag(partFlag(s, act.part));
      if (st >= act.at && (s.parts ?? []).every((q) => api.flag(partFlag(s, q)))) api.setFlag(stageFlag(s, st + 1));
    } else {
      api.setFlag(stageFlag(s, st + 1));
      if (s.parts && st === 0 && s.parts.every((q) => api.flag(partFlag(s, q)))) api.setFlag(stageFlag(s, st + 2));
    }
    if (act.off) { api.sfx('cancel'); api.npcHide?.(`ms_${s.id}_${act.off[0]}`); await api.say(act.off[1]); }
    api.applyFlagTiles?.(); // scenery that changes with this step (a net pulled out of the water)
    if (act.then) await api.say(act.then, name);
    if (act.blueprint) { api.setFlag(`ev_bp_${act.blueprint}`); await api.unlockBlueprint?.(act.blueprint); }
    if (act.leave) await api.npcWalkOff(npc.id);
  },
};

// ---------------------------------------------------------------- placing people on the maps

const solid = (c: string | undefined) => c === undefined || !!TILE_INFO[c]?.solid;
const GROUND = new Set(['.', ',', '`', ';', 'f', 's', 'i', 'Y', 'A', 'Ժ', 'Ի', 'c', '=', 'b']);
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** A free tile the player can reach, as close as possible to what `at` asks for. */
export function spot(m: any, at: Place): [number, number] | null {
  const rows: string[] = m.tiles;
  const h = rows.length, w = rows[0].length;
  const tile = (x: number, y: number) => rows[y]?.[x];
  const taken = new Set<string>([...(m.npcs ?? []), ...(m.items ?? []), ...(m.legend ? [m.legend] : [])].map((o) => `${o.x},${o.y}`));
  const seeds: [number, number][] = [];
  if (m.indoor) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (tile(x, y) === 'm') seeds.push([x, y]);
  } else {
    const sides = at.from ? Object.entries(m.exits ?? {}).filter(([, e]: any) => e.to === at.from).map(([k]) => k) : Object.keys(m.exits ?? {});
    for (const side of sides) {
      const cells = side === 'n' ? [...Array(w).keys()].map((x) => [x, 0]) : side === 's' ? [...Array(w).keys()].map((x) => [x, h - 1]) : side === 'w' ? [...Array(h).keys()].map((y) => [0, y]) : [...Array(h).keys()].map((y) => [w - 1, y]);
      for (const [x, y] of cells) if (!solid(tile(x, y))) seeds.push([x, y]);
    }
  }
  // an island, reached only by water: every piece of open ground is a way in
  if (!seeds.length) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (GROUND.has(tile(x, y))) seeds.push([x, y]);
  // walk the map from the way in
  const dist = new Map<string, number>();
  const q: [number, number][] = [];
  for (const [x, y] of seeds) { dist.set(`${x},${y}`, 0); q.push([x, y]); }
  while (q.length) {
    const [x, y] = q.shift()!;
    for (const [dx, dy] of D4) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (dist.has(k) || solid(tile(nx, ny))) continue;
      dist.set(k, dist.get(`${x},${y}`)! + 1);
      q.push([nx, ny]);
    }
  }
  const far = Math.max(0, ...dist.values());
  let target = at.near;
  if (at.door) {
    const i = (m.doors ?? []).findIndex((d: any) => (typeof d === 'string' ? d : d.to) === at.door);
    let n = -1;
    for (let y = 0; y < h && !target; y++) for (let x = 0; x < w; x++) if (tile(x, y) === 'D' && ++n === i) { target = [x + 2, y + 2]; break; }
  }
  // a spot whose person would split the map in two (the only tile between a bridge and the road) is never used
  const parts = (bx: number, by: number) => {
    const seen = new Set<string>([`${bx},${by}`]);
    let n = 0;
    for (const k0 of dist.keys()) {
      if (seen.has(k0)) continue;
      n++;
      seen.add(k0);
      const st = [k0.split(',').map(Number)];
      while (st.length) {
        const [x, y] = st.pop()!;
        for (const [dx, dy] of D4) {
          const k = `${x + dx},${y + dy}`;
          if (seen.has(k) || !dist.has(k)) continue;
          seen.add(k);
          st.push([x + dx, y + dy]);
        }
      }
    }
    return n;
  };
  const whole = parts(-1, -1);
  const splits = (x: number, y: number) => parts(x, y) > whole;
  const options: [number, number, number][] = [];
  for (const [k, d] of dist) {
    const [x, y] = k.split(',').map(Number);
    const c = tile(x, y);
    if (!GROUND.has(c) || taken.has(k) || x < 1 || y < 1 || x > w - 2 || y > h - 2) continue;
    if (tile(x, y - 1) === 'D' || tile(x, y - 1) === 'm' || c === 'm') continue; // never in front of a door
    if (D4.filter(([dx, dy]) => !solid(tile(x + dx, y + dy))).length < 3) continue; // never plugs a narrow pass
    let score = target ? Math.abs(x - target[0]) + Math.abs(y - target[1]) : Math.abs(d - far * (at.frac ?? 0.5));
    if (c === '=' || c === 'c') score += 2;
    if (at.grass && c !== ',') score += 6;
    options.push([score, x, y]);
  }
  options.sort((a, b) => a[0] - b[0]);
  const best = options.find(([, x, y]) => !splits(x, y));
  return best ? [best[1], best[2]] : null;
}

/** Puts every person of every story on its map, and closes the gyms whose leader is away. */
export function addMiniStories(OUTDOOR: Record<string, any>, INTERIOR: Record<string, any>) {
  const mapOf = (id: string) => OUTDOOR[id] ?? INTERIOR[id];
  for (const s of MINI_STORIES) {
    const has = (f: Record<string, boolean>) => (k: string) => !!f[k];
    for (const p of s.people) {
      const m = mapOf(p.at.map);
      if (!m) continue;
      const [lo, hi] = [p.show?.[0] ?? 0, p.show?.[1] ?? Infinity];
      const partDone = (f) => !!(p as any).part && !!f[partFlag(s, (p as any).part)];
      const cond = (f: Record<string, boolean>) => { const st = stageOf(s, has(f)); return st >= lo && st < hi && !partDone(f) && (!p.after || !!f[p.after]); };
      const role = { script: 'ms_step', ms: s.id, msKey: p.key, id: `ms_${s.id}_${p.key}`, name: p.name, map: p.at.map };
      if (p.at.replace) {
        const n = (m.npcs ?? []).find((o) => o.script === p.at.replace);
        if (n) { Object.assign(n, role, { look: p.look, text: undefined, cond: p.show ? cond : n.cond }); continue; } // the story's look: map sprite and dialog face are one person
      }
      const at = spot(m, p.at);
      if (!at) continue;
      const def = { x: at[0], y: at[1], look: p.look, dir: p.dir ?? 'down', ...role, cond, ...(p.animal ? { critter: true } : {}) };
      (m.npcs ??= []).push(def);
      if (p.scene) placeScene(m, def, p.scene);
    }
    if (s.gym) {
      const m = OUTDOOR[s.gym.map];
      const i = (m?.doors ?? []).findIndex((d) => (typeof d === 'string' ? d : d.to) === s.gym!.to);
      if (i >= 0) m.doors[i] = { to: s.gym.to, req: (f: Record<string, boolean>) => stageOf(s, has(f)) >= s.done, deny: s.gym.deny };
    }
  }
}

/**
 * «Las huellas de la sierra»: the hunters' camp (a fogón and its firewood) in a pocket of the sierra southwest of
 * Minas, gone once they leave, and the eucalipto with the camera trap in the cerros of the southeast. Runs after the editor's patches (they redraw the town) and before the people are placed.
 */
export function addYaguareteCamp(m: any) {
  if (!m) return;
  const g: string[][] = m.tiles.map((r: string) => [...r]);
  const camp: { flag: string; x: number; y: number; ch: string }[] = [];
  for (const [x, y, ch] of [[16, 36, 'П'], [18, 36, 'τ']] as [number, number, string][]) {
    if (g[y]?.[x] !== '.') continue; // the editor moved the sierra: no camp rather than a fire in the way
    g[y][x] = ch;
    for (const flag of ['ev_ms_yaguarete_4', 'caught_yaguarete']) camp.push({ flag, x, y, ch: '.' });
  }
  // the eucalipto with the camera trap, among the cerros of the southeast (the Gatomontés stands under it)
  if ('μ.'.includes(g[38]?.[58])) g[38][58] = 'Ö';
  m.tiles = g.map((r) => r.join(''));
  m.flagTiles = [...(m.flagTiles ?? []), ...camp];
}
