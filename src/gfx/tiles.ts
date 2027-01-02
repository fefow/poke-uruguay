// Procedural 16x16 pixel tileset (no external images).
import { CUSTOM } from '../data/custom-content.js';
import { Rng } from '../core/rng.ts';
import { override, overrideEntry, overrideHasHoles, generated } from './overrides.ts';
import { decodeSprite } from './sprite-codec.ts';
import { TOLL_H, TOLL_V, TOLL_WARN, TOLL_BOARD } from '../data/toll-chars.ts';
import { POST_CHARS, POST_DIRS, POST_BITS, postMask } from '../data/fingerpost-chars.ts';

export const T = 16;

// Tile legend. solid = blocks movement; enc = wild encounters; anim = animated.
/** Rounded ends of a rock wall: [start, end] for the wall of each side. */
export const WALL_CAPS = { w: ['а', 'б'], e: ['в', 'г'], n: ['д', 'е'], s: ['ж', 'з'] };

export const TILE_INFO = {
  '.': { name: 'pasto' },
  ',': { name: 'pastizal', enc: true },
  f: { name: 'flores' },
  '=': { name: 'camino' },
  c: { name: 'adoquines' },
  s: { name: 'arena' },
  b: { name: 'puente' },
  '~': { name: 'agua', solid: true, anim: true },
  '#': { name: 'árbol', solid: true },
  q: { name: 'ceibo', solid: true },
  p: { name: 'palmera', solid: true },
  R: { name: 'roca', solid: true },
  K: { name: 'acantilado', solid: true },
  ι: { name: 'pilar', solid: true },
  ϗ: { name: 'boca de cueva' },
  ϙ: { name: 'boca de cueva' },
  ϛ: { name: 'boca de cueva' },
  ϝ: { name: 'boca de cueva' },
  ϰ: { name: 'pared de roca', solid: true },
  ϱ: { name: 'pared de roca', solid: true },
  ϳ: { name: 'pared de roca', solid: true },
  ϴ: { name: 'roca', solid: true },
  ϵ: { name: 'suelo de cueva' },
  ϊ: { name: 'casilleros de correo', solid: true },
  ϋ: { name: 'encomiendas', solid: true },
  ΐ: { name: 'cinta transportadora' },
  Ͽ: { name: 'ascensor', solid: true },
  // Maldonado: Casapueblo (white stucco terraces), the lighthouse, and the sea route (reef rocks and buoys on water)
  'ӟ': { name: 'fachada de Casapueblo', solid: true },
  'Ӡ': { name: 'techo de Casapueblo', solid: true },
  'ӡ': { name: 'fachada de Casapueblo (arco)', solid: true },
  'Ӧ': { name: 'faro (base)', solid: true, over: true },
  'ӧ': { name: 'faro (linterna)', solid: true, over: true },
  'Ӥ': { name: 'arrecife', solid: true, anim: true },
  'Ӣ': { name: 'boya', solid: true, anim: true },
  'ӫ': { name: 'mar profundo', solid: true, anim: true },
  Ϡ: { name: 'cascada', solid: true, anim: true },
  ϸ: { name: 'piscina de la sala', solid: true },
  Ϲ: { name: 'pasarela' },
  ϻ: { name: 'instalación', solid: true },
  ϼ: { name: 'equipo de la sala', solid: true },
  'Ұ': { name: 'seto con uvas', solid: true },
  'ұ': { name: 'seto con flores', solid: true },
  'Ҳ': { name: 'seto con telaraña', solid: true },
  'ҳ': { name: 'colmena', solid: true },
  'Ҵ': { name: 'hongos gigantes', solid: true },
  Ϯ: { name: 'vitrina del museo', solid: true },
  ϯ: { name: 'busto del museo', solid: true },
  Ϫ: { name: 'puerta de camarote', solid: true },
  Ϭ: { name: 'bote salvavidas', solid: true },
  'ԡ': { name: 'frente de la caseta del barco', solid: true },
  'Ԣ': { name: 'cubierta de la caseta del barco', solid: true },
  'ԣ': { name: 'chimenea del barco', solid: true },
  // Radio de Salto (tema radio): consolas, estudios con vidrio y puertas con luz de «al aire», discoteca y dirección
  'Ԥ': { name: 'consola del control (selector abajo)', solid: true },
  'ԥ': { name: 'consola del control (selector arriba)', solid: true },
  'Ԧ': { name: 'mesa de mezcla', solid: true },
  'ԧ': { name: 'mesa de estudio con micrófonos', solid: true },
  'Ԩ': { name: 'vidrio del estudio', solid: true },
  'ԩ': { name: 'puerta del estudio (al aire)', solid: true },
  'Ԫ': { name: 'puerta del estudio (abierta)' },
  'ԫ': { name: 'estante de discos', solid: true },
  'Ԭ': { name: 'pared con cartel de al aire', solid: true },
  'ԭ': { name: 'pared con paneles acústicos', solid: true },
  'Ԯ': { name: 'rack del transmisor', solid: true },
  'ԯ': { name: 'puerta de la dirección', solid: true },
  // Aduana de Rivera (tema aduana): carriles con pórtico escáner, rayos X, fila, monitoreo, cabinas y depósito de decomisos
  'Ⴀ': { name: 'pórtico escáner (encendido)' },
  'Ⴁ': { name: 'pórtico escáner (apagado)' },
  'Ⴂ': { name: 'máquina de rayos X', solid: true },
  'Ⴃ': { name: 'postes con cinta de la fila', solid: true },
  'Ⴄ': { name: 'panel de monitoreo (escáner encendido)', solid: true },
  'Ⴅ': { name: 'panel de monitoreo (escáner apagado)', solid: true },
  'Ⴆ': { name: 'cabina de control', solid: true },
  'Ⴇ': { name: 'estante de decomisos', solid: true },
  'Ⴈ': { name: 'pallet de decomisos', solid: true },
  'Ⴉ': { name: 'pared con el escudo de la aduana', solid: true },
  // Mi Zoo (Rivera): la entrada del parque (quincho de paja, troncos, cartel, ventanilla) y la boletería por dentro (tema zoo)
  'Ꭰ': { name: 'techo zoo de paja', solid: true },
  'Ꭱ': { name: 'techo zoo con emblema', solid: true },
  'Ꭲ': { name: 'fachada zoo de troncos', solid: true },
  'Ꭳ': { name: 'fachada zoo con cartel (izquierda)', solid: true },
  'Ꭴ': { name: 'fachada zoo con cartel (centro)', solid: true },
  'Ꭵ': { name: 'fachada zoo con cartel (derecha)', solid: true },
  'Ꭶ': { name: 'fachada zoo con mural', solid: true },
  'Ꭷ': { name: 'fachada zoo con ventanilla de boletería', solid: true },
  'Ꭸ': { name: 'muro con el mapa del parque (izquierda)', solid: true },
  'Ꭹ': { name: 'muro con el mapa del parque (derecha)', solid: true },
  'Ꭺ': { name: 'muro con afiche de fauna', solid: true },
  'Ꭻ': { name: 'muro con portón al parque', solid: true },
  'Ꭼ': { name: 'molinete', solid: true },
  'Ꭽ': { name: 'barra de los molinetes', solid: true },
  'Ꭾ': { name: 'ventanilla de la boletería', solid: true },
  'Ꭿ': { name: 'exhibidor de folletos', solid: true },
  // Bicicletería El Pedal (Tacuarembó): techo de chapa, cartel con toldo a rayas, vidrieras y, adentro, el taller
  '\u13B0': { name: 'techo de chapa de la bicicletería', solid: true },
  '\u13B1': { name: 'techo de chapa con el emblema de la bicicletería', solid: true },
  '\u13B2': { name: 'fachada de ladrillo con toldo y cartelito de la bicicletería', solid: true },
  '\u13B3': { name: 'fachada con el cartel EL PEDAL (izquierda)', solid: true },
  '\u13B4': { name: 'fachada con el cartel EL PEDAL (centro)', solid: true },
  '\u13B5': { name: 'fachada con el cartel EL PEDAL (derecha)', solid: true },
  '\u13B6': { name: 'fachada de ladrillo con una cubierta colgada', solid: true },
  '\u13B7': { name: 'fachada con vidriera de la bicicletería', solid: true },
  '\u13B8': { name: 'muro con ruedas y cámaras colgadas', solid: true },
  '\u13B9': { name: 'muro con tablero de herramientas', solid: true },
  '\u13BA': { name: 'muro con afiche de la vuelta ciclista', solid: true },
  '\u13BB': { name: 'exhibidor de bicicletas vacío', solid: true },
  '\u13BC': { name: 'exhibidor con bicicleta', solid: true },
  '\u13BD': { name: 'banco de trabajo del taller', solid: true },
  '\u13BE': { name: 'soporte de taller con bicicleta', solid: true },
  '\u13BF': { name: 'pila de cubiertas', solid: true },
  '\u13C6': { name: 'estante de repuestos', solid: true },
  '\u13C7': { name: 'exhibidor con bicicleta azul', solid: true },
  // Catedral de San Fernando (Maldonado), vista desde la plaza
  'Ꮐ': { name: 'techo de la catedral con campanario', solid: true },
  'Ꮑ': { name: 'techo de la catedral', solid: true },
  'Ꮒ': { name: 'techo de la catedral con cúpula', solid: true },
  'Ꮓ': { name: 'fachada de la catedral (campanario)', solid: true },
  'Ꮔ': { name: 'fachada de la catedral', solid: true },
  'Ꮕ': { name: 'fachada de la catedral con portón', solid: true },
  // Torre de Niebla (tema torre): difusores, cortina de niebla, tanques, caños y el núcleo del transmisor
  'Ⴊ': { name: 'difusor de niebla (soplando)', solid: true, anim: true },
  'Ⴋ': { name: 'difusor de niebla (cerrado)', solid: true },
  'Ⴌ': { name: 'cortina de niebla espesa', solid: true, anim: true },
  'Ⴍ': { name: 'tanque de niebla', solid: true },
  'Ⴎ': { name: 'pared de caños', solid: true },
  'Ⴏ': { name: 'núcleo del transmisor (baliza encendida)', solid: true },
  'Ⴐ': { name: 'núcleo del transmisor (baliza apagada)', solid: true },
  // Escaleras de varios tramos (data/stairs.ts): se suben caminando; la boca de arriba y la bajada llevan al otro piso
  'Ⴑ': { name: 'tramo de escalera (sube al norte)' },
  'Ⴘ': { name: 'tramo de escalera (sube al sur)' },
  'Ⴒ': { name: 'tramo de escalera (sube al este)' },
  'Ⴓ': { name: 'tramo de escalera (sube al oeste)' },
  'Ⴔ': { name: 'descanso de la escalera' },
  'Ⴖ': { name: 'boca de la escalera (sube de piso)', solid: true },
  'Ⴗ': { name: 'bajada de la escalera (baja de piso)' },
  'Ⴕ': { name: 'borde del hueco de la escalera', solid: true },
  ϭ: { name: 'salvavidas', solid: true },
  Ϣ: { name: 'flecha lanzadora' },
  Ϥ: { name: 'flecha lanzadora' },
  Ϧ: { name: 'flecha lanzadora' },
  Ϩ: { name: 'flecha lanzadora' },
  'ӵ': { name: 'hielo (desliza)' },
  'ӷ': { name: 'cajón congelado', solid: true },
  'Ӻ': { name: 'escalera' },
  'ӻ': { name: 'puerta de la cámara de frío' },
  'Ӹ': { name: 'máquina de niebla', solid: true },
  'ӹ': { name: 'escritorio de oficina', solid: true },
  // Mecanismos de los gimnasios (ver gym-puzzles.ts)
  'Ӽ': { name: 'compuerta cerrada', solid: true },
  'ӽ': { name: 'carro de libros (se empuja)', solid: true },
  'Ӿ': { name: 'bloque de granito (se empuja)', solid: true },
  'ӿ': { name: 'chorro de fuego', solid: true },
  'ԑ': { name: 'válvula (apagada)', solid: true },
  'Ԓ': { name: 'válvula (abierta)', solid: true },
  'ԓ': { name: 'luz apagada', solid: true },
  'Ԕ': { name: 'luz encendida', solid: true },
  'ԕ': { name: 'enjambre', solid: true },
  'Ԗ': { name: 'hélice', solid: true },
  'ԗ': { name: 'enredadera seca', solid: true },
  'Ԙ': { name: 'barrera del puesto', solid: true },
  'Ԛ': { name: 'tierra sin arar' },
  'ԛ': { name: 'surco arado' },
  'Ԝ': { name: 'cerco de alambre', solid: true },
  'ԝ': { name: 'tranquera cerrada', solid: true },
  'Ԟ': { name: 'tranquera abierta' },
  'ԟ': { name: 'tacurú', solid: true },
  'Ԡ': { name: 'chacra sembrada', solid: true },
  'Ӂ': { name: 'sandial', solid: true },
  // Vivero del MGAP (gimnasio de Tacuarembó, ver gym-layouts.ts mgapPlan)
  'ᐔ': { name: 'agua de la acequia', solid: true },
  'ᐕ': { name: 'estacas para el camalote', solid: true },
  'ᐖ': { name: 'camalotal' },
  'ᐗ': { name: 'tina de camalotes', solid: true },
  'ᐘ': { name: 'ombú', solid: true },
  'ᐙ': { name: 'ombú', solid: true },
  'ᐚ': { name: 'ombú', solid: true },
  'ᐛ': { name: 'ombú', solid: true },
  'ᐜ': { name: 'pasto de la isla' },
  'ᐝ': { name: 'cantero de plantas nativas', solid: true },
  'ᐞ': { name: 'mesa de almácigos', solid: true },
  ϲ: { name: 'pared de roca', solid: true },
  ...Object.fromEntries(Object.values(WALL_CAPS).flat().map((c) => [c, { name: 'extremo de pared de roca', solid: true }])),
  λ: { name: 'desnivel', solid: true, ledge: true },
  ʎ: { name: 'escalera de desnivel' },
  'ӝ': { name: 'pasto verde (siempre pasto, también en mapas de arena)' },
  k: { name: 'pared de roca', solid: true },
  F: { name: 'cerco', solid: true },
  S: { name: 'cartel', solid: true },
  H: { name: 'pared', solid: true },
  w: { name: 'ventana', solid: true },
  D: { name: 'puerta' },
  r: { name: 'techo rojo', solid: true },
  u: { name: 'techo azul', solid: true },
  g: { name: 'techo verde', solid: true },
  o: { name: 'techo naranja', solid: true },
  v: { name: 'techo violeta', solid: true },
  W: { name: 'edificio', solid: true },
  L: { name: 'faro', solid: true },
  l: { name: 'base faro', solid: true },
  M: { name: 'La Mano', solid: true },
  Z: { name: 'tribuna', solid: true },
  // gym facades, one family per city: water, electric, rock
  C: { name: 'techo policlínica', solid: true },
  Q: { name: 'cruz policlínica', solid: true },
  I: { name: 'fachada policlínica', solid: true },
  U: { name: 'toldo tienda', solid: true },
  t: { name: 'fachada tienda', solid: true },
  G: { name: 'techo gimnasio agua', solid: true },
  h: { name: 'fachada gimnasio agua', solid: true },
  a: { name: 'emblema agua', solid: true },
  J: { name: 'techo gimnasio eléctrico', solid: true },
  j: { name: 'fachada gimnasio eléctrico', solid: true },
  d: { name: 'emblema eléctrico', solid: true },
  V: { name: 'techo gimnasio roca', solid: true },
  y: { name: 'fachada gimnasio roca', solid: true },
  e: { name: 'emblema roca', solid: true },
  z: { name: 'torre', solid: true },
  'Ѫ': { name: 'techo almenas torre', solid: true },
  'ѫ': { name: 'techo guarida con chimenea', solid: true },
  'ѭ': { name: 'techo guarida', solid: true },
  'Ѭ': { name: 'emblema PP', solid: true },
  'Ѯ': { name: 'fachada guarida', solid: true },
  'Ґ': { name: 'techo depósito', solid: true },
  'ґ': { name: 'techo tanque depósito', solid: true },
  'Ғ': { name: 'emblema depósito', solid: true },
  'ғ': { name: 'fachada depósito', solid: true },
  'Ҕ': { name: 'fachada depósito con respiradero', solid: true },
  'ҕ': { name: 'techo parrilla', solid: true },
  'Җ': { name: 'techo parrilla con chimenea', solid: true },
  'җ': { name: 'emblema parrilla', solid: true },
  'Ҙ': { name: 'fachada parrilla', solid: true },
  'ҙ': { name: 'fachada parrilla con ventana', solid: true },
  'Қ': { name: 'techo aduana', solid: true },
  'қ': { name: 'techo aduana con bandera', solid: true },
  'Ҝ': { name: 'emblema aduana', solid: true },
  'ҝ': { name: 'fachada aduana', solid: true },
  'Ҟ': { name: 'fachada aduana con ventana', solid: true },
  'ҟ': { name: 'techo radio', solid: true },
  'Ҡ': { name: 'techo radio con antena', solid: true },
  'ҡ': { name: 'emblema radio', solid: true },
  'Ң': { name: 'fachada radio', solid: true },
  'ң': { name: 'fachada radio con ventana', solid: true },
  'Ҫ': { name: 'techo control ciclovía', solid: true },
  'ҫ': { name: 'techo control ciclovía con baliza', solid: true },
  'Ҭ': { name: 'emblema control ciclovía', solid: true },
  'ҭ': { name: 'fachada control ciclovía', solid: true },
  'Ү': { name: 'fachada control ciclovía con ventanilla', solid: true },
  'ѱ': { name: 'techo cubierta ferry', solid: true },
  'Ѵ': { name: 'techo chimenea ferry', solid: true },
  'ѵ': { name: 'fachada casco ferry', solid: true },
  'Ҁ': { name: 'techo estadio', solid: true },
  'ҁ': { name: 'fachada estadio', solid: true },
  '҂': { name: 'emblema estadio', solid: true },
  '%': { name: 'zarzal', solid: true },
  '\\': { name: 'roca de fuerza', solid: true },
  '`': { name: 'ceniza' },
  ';': { name: 'brasas', enc: true },
  '^': { name: 'magma', solid: true, anim: true },
  '¤': { name: 'agua con valla', solid: true, anim: true },
  // big city (Montevideo): asphalt, sidewalks, promenade, high-rises and the Buquebus terminal
  '0': { name: 'asfalto' },
  '-': { name: 'asfalto con línea' },
  ':': { name: 'asfalto con línea vertical' },
  '/': { name: 'cebra' },
  '_': { name: 'vereda' },
  '?': { name: 'rambla' },
  '[': { name: 'baranda', solid: true },
  ']': { name: 'edificio alto', solid: true },
  '{': { name: 'azotea', solid: true },
  '}': { name: 'muelle' },
  '(': { name: 'vidrio terminal', solid: true },
  ')': { name: 'techo terminal', solid: true },
  '<': { name: 'cartel Buquebus (1)', solid: true },
  '>': { name: 'cartel Buquebus (2)', solid: true },
  '|': { name: 'farola', solid: true },
  '"': { name: 'árbol de vereda', solid: true },
  // overworld scenery that sits on the map's ground (grass, sand, dry grass...), see OVER below
  'Ñ': { name: 'pino', solid: true, over: true },
  'Ö': { name: 'eucalipto', solid: true, over: true },
  'ñ': { name: 'sauce', solid: true, over: true },
  'ö': { name: 'ombú', solid: true, over: true },
  'ξ': { name: 'arbusto', solid: true, over: true },
  'Σ': { name: 'farola de plaza', solid: true, over: true },
  'Δ': { name: 'banco', solid: true, over: true },
  'Ω': { name: 'macizo de flores', solid: true, over: true },
  'Γ': { name: 'monumento', solid: true, over: true },
  'Θ': { name: 'pozo', solid: true, over: true },
  'Λ': { name: 'molino de viento', solid: true, over: true },
  'Ξ': { name: 'rollo de pasto', solid: true, over: true },
  'Π': { name: 'buzón', solid: true, over: true },
  'μ': { name: 'cerro', solid: true, over: true },
  'ρ': { name: 'tapia de piedra', solid: true, over: true },
  'τ': { name: 'leña', solid: true, over: true },
  'Д': { name: 'tronco caído', solid: true, over: true },
  'Ф': { name: 'hongos', over: true },
  'Ц': { name: 'piedritas', over: true },
  'Ш': { name: 'barril', solid: true, over: true },
  'Щ': { name: 'mojón de ruta', solid: true, over: true },
  // peaje visto de arriba (ver data/toll.ts): H cruza una ruta norte-sur, V una este-oeste
  'Ѣ': { name: 'isla de peaje con cabina', solid: true },
  'Ѳ': { name: 'carril de peaje abierto (luz verde)' },
  'Ѷ': { name: 'carril de peaje cerrado (luz roja)', solid: true },
  'Ѹ': { name: 'valla de hormigón del peaje', solid: true, over: true },
  'Ҏ': { name: 'punta de isla de peaje', solid: true },
  'Ҩ': { name: 'pavimento del peaje' },
  'ѹ': { name: 'isla de peaje con cabina (ruta este-oeste)', solid: true },
  'Ѻ': { name: 'carril de peaje abierto (luz verde, ruta este-oeste)' },
  'ѻ': { name: 'carril de peaje cerrado (luz roja, ruta este-oeste)', solid: true },
  'Ѽ': { name: 'valla de hormigón del peaje (ruta este-oeste)', solid: true, over: true },
  'ҏ': { name: 'punta de isla de peaje (ruta este-oeste)', solid: true },
  'ҩ': { name: 'pavimento del peaje (ruta este-oeste)' },
  'ѽ': { name: 'techo del peaje' },
  'Ѿ': { name: 'techo del peaje con luz verde' },
  'ѿ': { name: 'techo del peaje con luz roja' },
  'Ҥ': { name: 'techo del peaje (ruta este-oeste)' },
  'ҥ': { name: 'techo del peaje con luz verde (ruta este-oeste)' },
  'Ҧ': { name: 'techo del peaje con luz roja (ruta este-oeste)' },
  'Ҋ': { name: 'cartel: peaje próximo', solid: true, over: true },
  'ҋ': { name: 'cartel del peaje (pata izquierda)', solid: true, over: true },
  'Ҍ': { name: 'cartel del peaje (centro)', solid: true, over: true },
  'ҍ': { name: 'cartel del peaje (pata derecha)', solid: true, over: true },
  'Э': { name: 'cajón', solid: true, over: true },
  'Ю': { name: 'totoras', over: true },
  'Я': { name: 'girasoles', over: true },
  'И': { name: 'tuna', solid: true, over: true },
  'Л': { name: 'mojón', solid: true, over: true },
  'П': { name: 'fogón', solid: true, over: true },
  'Ч': { name: 'paja brava', over: true },
  'Б': { name: 'ancla', solid: true, over: true },
  'Г': { name: 'redes de pesca', solid: true, over: true },
  'Ж': { name: 'sombrilla', solid: true, over: true },
  'З': { name: 'mesa con sillas', solid: true, over: true },
  'Й': { name: 'bicicleta apoyada', solid: true, over: true },
  'Н': { name: 'tanque australiano', solid: true, over: true },
  'Р': { name: 'poste con nido de hornero', solid: true, over: true },
  'С': { name: 'cesto de basura', solid: true, over: true },
  'Ь': { name: 'maceta grande', solid: true, over: true },
  'Ъ': { name: 'bebedero de campo', solid: true, over: true },
  'א': { name: 'fardo de pasto', solid: true, over: true },
  'ב': { name: 'carreta', solid: true, over: true },
  'ג': { name: 'espantapájaros', solid: true, over: true },
  'ד': { name: 'banco de plaza', solid: true, over: true },
  'ה': { name: 'colmenas', solid: true, over: true },
  'ו': { name: 'piedra con musgo', solid: true, over: true },
  'ז': { name: 'charco', over: true },
  'ח': { name: 'cartel de chacra', solid: true, over: true },
  'β': { name: 'bote', solid: true, over: true },
  'γ': { name: 'contenedor', solid: true, over: true },
  'ψ': { name: 'tendedero', solid: true, over: true },
  // Fiesta de la Patria Gaucha (Tacuarembó): only on the map while the fiesta lasts (see data/fiesta.ts)
  'ϐ': { name: 'banderines', over: true },
  'ϑ': { name: 'poste de banderines', solid: true, over: true },
  'ϒ': { name: 'puesto de feria (rojo)', solid: true, over: true },
  'ϓ': { name: 'puesto de feria (celeste)', solid: true, over: true },
  'ϔ': { name: 'tablado', solid: true, over: true },
  'ϕ': { name: 'poste de la sortija (izquierdo)', solid: true, over: true },
  'Ϸ': { name: 'poste de la sortija (derecho)', solid: true, over: true },
  'ϖ': { name: 'travesaño con sortija', over: true },
  'ζ': { name: 'pasto seco' },
  'η': { name: 'tierra colorada' },
  'ß': { name: 'duna' },
  'ν': { name: 'piedras sueltas' },
  // interiors
  i: { name: 'piso' },
  Y: { name: 'piso gimnasio' },
  m: { name: 'felpudo' },
  x: { name: 'muro', solid: true },
  X: { name: 'muro ventana', solid: true },
  n: { name: 'mostrador', solid: true },
  B: { name: 'biblioteca', solid: true },
  T: { name: 'mesa', solid: true },
  P: { name: 'máquina', solid: true },
  E: { name: 'cama', solid: true },
  N: { name: 'maceta', solid: true },
  O: { name: 'vacío', solid: true },
  A: { name: 'alfombra' },
  // house furniture, wall decorations, shop and clinic fittings (drawn in "house interiors" below)
  'Ա': { name: 'sofá (izquierda)', solid: true },
  'Բ': { name: 'sofá (derecha)', solid: true },
  'Գ': { name: 'cocina con pava', solid: true },
  'Դ': { name: 'mesada con pileta', solid: true },
  'Ե': { name: 'heladera', solid: true },
  'Զ': { name: 'ropero', solid: true },
  'Է': { name: 'estufa a leña', solid: true, anim: true },
  'Ը': { name: 'silla', solid: true },
  'Թ': { name: 'mesa con mate', solid: true },
  'Ժ': { name: 'alfombra tejida (izquierda)' },
  'Ի': { name: 'alfombra tejida (derecha)' },
  'Լ': { name: 'muro con cuadro', solid: true },
  'Խ': { name: 'muro con reloj', solid: true },
  'Ծ': { name: 'muro con repisa', solid: true },
  'Կ': { name: 'mesita con radio', solid: true },
  'Ղ': { name: 'lámpara de pie', solid: true },
  'Ճ': { name: 'cómoda', solid: true },
  'Ն': { name: 'góndola', solid: true },
  'Շ': { name: 'heladera de bebidas', solid: true },
  'Ո': { name: 'cajón de frutas', solid: true },
  'Պ': { name: 'mostrador con caja', solid: true },
  'Ջ': { name: 'bolsas de yerba', solid: true },
  'Ռ': { name: 'banco de espera', solid: true },
  'Ս': { name: 'camilla', solid: true },
  'Վ': { name: 'muro con cartel', solid: true },
  'Տ': { name: 'bidón de agua', solid: true },
};
// postes indicadores de los cruces (data/fingerposts.ts): uno por cada combinación de rumbos de sus tablitas
for (const c of POST_CHARS) {
  const m = postMask(c);
  (TILE_INFO as any)[c] = { name: `poste indicador (${POST_DIRS.filter((d) => m & POST_BITS[d]).map((d) => ({ n: 'norte', e: 'este', s: 'sur', w: 'oeste' })[d]).join(', ')})`, solid: true, over: true };
}

function mk() {
  const c = document.createElement('canvas');
  c.width = c.height = T;
  return c;
}

const px = (g, x, y, col, w = 1, h = 1) => {
  g.fillStyle = col;
  g.fillRect(x, y, w, h);
};
/** Crisp filled ellipse (no anti-aliasing), so trees and rocks keep hard pixel edges. */
function blob(g, cx: number, cy: number, rx: number, ry: number, col: string) {
  g.fillStyle = col;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1 && x >= 0 && x < T && y >= 0 && y < T) g.fillRect(x, y, 1, 1);
    }
  }
}
/** Round leafy crown with an outline, a lit upper-left, a shaded lower-right and leaf clumps. */
function crown(g, pal: [string, string, string, string, string]) {
  const [ol, dk, ba, li, hi] = pal;
  blob(g, 8, 7.5, 7.9, 7.4, ol);
  blob(g, 8, 7.5, 6.9, 6.4, dk);
  blob(g, 7.2, 6.6, 6.0, 5.4, ba);
  blob(g, 5.6, 4.6, 3.6, 2.8, li);
  blob(g, 10.4, 8.4, 2.6, 2.0, li);
  blob(g, 4.8, 3.8, 1.8, 1.2, hi);
  px(g, 10, 4, hi, 2, 1); px(g, 3, 8, li, 2, 1);
  px(g, 9, 11, dk, 4, 1); px(g, 5, 11, dk, 2, 1); // shade under the crown
}

/** The trunk and ground shadow of the common tree '#' (also used by the joined tree masses, see edges.ts). */
export function treeTrunk(g) {
  g.fillStyle = 'rgba(20,40,20,0.28)'; g.fillRect(3, 14, 11, 2);
  px(g, 6, 11, '#2a1a10', 5, 5); px(g, 7, 11, '#8a5a34', 3, 5); px(g, 7, 11, '#b07a48', 1, 5); px(g, 9, 12, '#5a3a20', 1, 4);
}
/** The round crown of the common tree '#'. */
export const TREE_PAL: [string, string, string, string, string] = ['#173f20', '#1f6a2c', '#35a03a', '#62c846', '#a4ec74'];
export function treeCrown(g) { crown(g, TREE_PAL); }

function speckle(g, rng, base, dots, n) {
  px(g, 0, 0, base, T, T);
  for (let i = 0; i < n; i++) px(g, rng.int(0, 15), rng.int(0, 15), rng.pick(dots));
}

let GROUND = null; // the map theme's ground while a themed tile is drawn, so trees, rocks and signs sit on it
let WALLP: ((g) => void) | null = null; // the room theme's wall while a themed tile is drawn, so pictures and clocks hang on it
function grass(g, rng) {
  if (GROUND) GROUND(g, rng);
  else speckle(g, rng, '#78c850', ['#68b040', '#88d860', '#60a83c'], 14);
}

/**
 * A wall of rock one tile wide that runs along the edge of the map, with the lit side towards the player:
 * a lumpy outline, darker veins, a mossy strip on the ground next to it and, when `mouth`, a black cave opening.
 * It is drawn with the rock on the left and then turned to face `side` ('w' keeps it, 'e' mirrors, 'n' and 's' turn it).
 */
function rockWall(g, r, side, mouth, cap = 0) {
  grass(g, r);
  g.save();
  if (side === 'e') g.transform(-1, 0, 0, 1, T, 0);
  else if (side === 'n') g.transform(0, 1, 1, 0, 0, 0);
  else if (side === 's') g.transform(0, -1, 1, 0, 0, T);
  const edge = [];
  for (let y = 0; y < T; y++) edge.push(13 + Math.round(Math.sin(y * 0.55 + 1) * 1.2));
  if (cap) for (let y = 0; y < T; y++) { // the end of the wall rounds off
    const e = cap < 0 ? y : T - 1 - y;
    if (e < 6) edge[y] = Math.max(3, edge[y] - Math.round(((6 - e) * (6 - e)) / 5));
  }
  for (let y = 0; y < T; y++) px(g, edge[y] + 1, y, 'rgba(200,176,72,0.4)', 2, 1); // mossy strip beside the rock
  for (let y = 0; y < T; y++) {
    px(g, 0, y, '#85756a', edge[y], 1);
    px(g, edge[y] - 1, y, '#6a5a50', 2, 1); // shaded lip
    px(g, edge[y] + 1, y, '#4a3e38', 1, 1); // outline
  }
  if (cap) { const ey = cap < 0 ? 0 : T - 1; px(g, 0, ey, '#4a3e38', edge[ey] + 2, 1); px(g, 0, cap < 0 ? 1 : T - 2, '#a89a8c', edge[ey] + 1, 1); }
  for (let i = 0; i < 9; i++) px(g, r.int(0, 10), r.int(0, 15), r.pick(['#948476', '#6a5a50', '#756558']), r.int(2, 5), 1);
  for (let i = 0; i < 3; i++) { const x = r.int(0, 8), y = r.int(1, 13); px(g, x, y, '#4e423a', 3, 1); px(g, x + 3, y + 1, '#4e423a', 2, 1); }
  px(g, r.int(0, 8), r.int(0, 15), '#b0785a'); // a mineral fleck
  if (mouth) {
    g.fillStyle = '#4a3e38'; g.beginPath(); g.ellipse(15.5, 8, 8, 8, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#b0a294'; g.beginPath(); g.ellipse(15.5, 8, 7.2, 7.3, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#050408'; g.beginPath(); g.ellipse(16, 8, 6, 6.6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#16111c'; g.beginPath(); g.ellipse(16.5, 8, 3.2, 4.4, 0, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

function roof(g, base, dark, light) {
  px(g, 0, 0, base, T, T);
  for (let y = 0; y < T; y += 4) {
    px(g, 0, y + 3, dark, T, 1);
    for (let x = (y / 4) % 2 ? 0 : 4; x < T; x += 8) px(g, x, y, dark, 1, 3);
  }
  px(g, 0, 0, light, T, 1);
}

// ---- buildings, in the style of the PixelLab references: bold dark outline, saturated colours, shingles
// with a lit top and a shaded bottom, timber-framed plaster walls on a stone base, framed windows with
// flower boxes. The outline around the whole building and the eave shadows come from drawBuildingTrim.
export const OUTLINE = '#23162e';
/** Shingle roof: rows of 8x4 shingles, each lit on top and shaded on its right and lower edge. pal = [light, base, mid, dark]. */
function shingles(g, pal, seed = 0) {
  const [li, ba, mi, dk] = pal;
  px(g, 0, 0, ba, T, T);
  for (let row = 0; row < 4; row++) {
    const y = row * 4, off = row % 2 ? 4 : 0;
    for (let x = off - 8; x < T; x += 8) {
      px(g, x + 1, y, li, 5, 1); px(g, x + 1, y + 1, li, 1, 1); // lit top-left of the shingle
      px(g, x + 5, y + 1, mi, 2, 2); // shaded right side
      if (((x + 8) * 7 + row * 13 + seed) % 5 === 0) px(g, x + 2, y + 1, mi, 2, 1); // a worn shingle here and there
      px(g, x + 7, y, mi, 1, 3); // joint
      px(g, x + 1, y + 3, mi, 6, 1); px(g, x, y + 3, dk, 1, 1); px(g, x + 7, y + 3, dk, 1, 1); // rounded lower edge
    }
  }
}
const ROOF_PAL = {
  r: ['#f58a68', '#d9472f', '#b0301f', '#721a1a'],
  u: ['#8ecef4', '#5f97cb', '#3f74b8', '#28396b'],
  g: ['#9ad888', '#63a35c', '#477d4a', '#2c5e3a'],
  o: ['#f6bc6c', '#e0783a', '#c25a2e', '#8c3124'],
  v: ['#d0a8f4', '#9c6cd8', '#7650b4', '#4a2a7a'],
};
const PLASTER = '#efe4c8', PLASTER_SH = '#d9c8a4', TIMBER = '#8a4e2c', TIMBER_LI = '#c0803e';
const STONE = '#a49c8a', STONE_LI = '#c8c0ac', STONE_DK = '#6e6660';
/** Stone base course along the bottom of a wall (rows 12-15). */
function stoneBase(g) {
  px(g, 0, 12, STONE, T, 4); px(g, 0, 12, STONE_DK, T, 1); px(g, 0, 13, STONE_LI, T, 1);
  for (const [x, y] of [[3, 13], [10, 13], [6, 14], [13, 14]]) px(g, x, y, STONE_DK, 1, 2);
  px(g, 0, 15, STONE_DK, T, 1);
}
/** Half-timbered plaster wall: beam under the eave, posts at both sides, stone base. */
function plasterWall(g) {
  px(g, 0, 0, PLASTER, T, 12);
  px(g, 0, 0, TIMBER, T, 2); px(g, 0, 1, TIMBER_LI, T, 1);
  px(g, 0, 2, TIMBER, 2, 10); px(g, 1, 2, TIMBER_LI, 1, 10);
  px(g, 14, 2, TIMBER, 2, 10); px(g, 14, 2, TIMBER_LI, 1, 10);
  px(g, 2, 2, PLASTER_SH, 12, 1); px(g, 12, 3, PLASTER_SH, 2, 9);
  stoneBase(g);
}
/** A framed window with a glint and, if `box`, a flower box under it. Glass colours [glass, light, glint]. */
function framedWindow(g, x, y, w, h, glass = ['#5aa8e8', '#9ad4f8', '#e6f6ff'], frame = '#b8843a', box = true) {
  px(g, x, y, OUTLINE, w, h);
  px(g, x + 1, y + 1, frame, w - 2, h - 2);
  px(g, x + 2, y + 2, glass[0], w - 4, h - 4);
  px(g, x + 2, y + 2, glass[1], w - 4, 1);
  px(g, x + 3, y + 3, glass[2], 2, 1); px(g, x + 3, y + 4, glass[2], 1, 1);
  px(g, x + (w >> 1), y + 2, frame, 1, h - 4); // mullion
  if (box) {
    px(g, x - 1, y + h, OUTLINE, w + 2, 3); px(g, x, y + h, '#a0502c', w, 2); px(g, x, y + h, '#c87040', w, 1);
    for (let i = 0; i < w - 1; i += 2) px(g, x + i + 1, y + h - 1, ['#f0485a', '#ffd84a', '#ff8ad0'][(i >> 1) % 3], 1, 1);
    for (let i = 0; i < w - 1; i += 2) px(g, x + i, y + h - 1, '#3a9a3a', 1, 1);
  }
}

/** Rock face of a one-tile drop: grass lip, lit edge, stone blocks, dark underside and a shadow on the ground. */
function ledgeFace(g, r) {
  px(g, 0, 5, '#2a4a1e', T, 1);
  px(g, 0, 6, '#8ad060', T, 1); // grass lip
  px(g, 0, 7, '#e2b886', T, 1); px(g, 0, 8, '#c8986a', T, 3);
  px(g, 0, 11, '#8a6038', T, 1); px(g, 0, 12, '#5a3a22', T, 1); px(g, 0, 13, '#3a2418', T, 1);
  for (const x of [2, 7, 12]) { px(g, x, 8, '#9a7044', 1, 3); px(g, x + 2, 9, '#e2b886', 2, 1); }
  for (let i = 0; i < 3; i++) px(g, r.int(1, 13), r.int(8, 10), '#a87a50', 2, 1);
  g.fillStyle = 'rgba(20,30,20,0.3)'; g.fillRect(0, 14, T, 2);
}

const DRAW: Record<string, any> = {
  '.': (g, r) => grass(g, r),
  // always green, whatever the map's ground theme is: grass patches inside a beach or dry map
  'ӝ': (g, r) => speckle(g, r, '#78c850', ['#68b040', '#88d860', '#60a83c'], 14),
  ',': (g, r) => {
    px(g, 0, 0, '#4a9a34', T, T);
    for (let i = 0; i < 9; i++) {
      const x = (i % 3) * 5 + r.int(0, 2);
      const y = Math.floor(i / 3) * 5 + 4;
      px(g, x, y, '#2e7a2a', 1, 3); px(g, x + 1, y - 2, '#3a8a30', 1, 5); px(g, x + 2, y, '#2e7a2a', 1, 3);
      px(g, x + 1, y - 2, '#8ad860');
    }
  },
  f: (g, r) => {
    grass(g, r);
    const cols = ['#f04a4a', '#f2e05c', '#ffffff', '#c86ae0'];
    for (let i = 0; i < 4; i++) {
      const x = r.int(1, 13), y = r.int(1, 13);
      const c = r.pick(cols);
      px(g, x, y - 1, c); px(g, x - 1, y, c); px(g, x + 1, y, c); px(g, x, y + 1, c); px(g, x, y, '#f2c02a');
    }
  },
  '=': (g, r) => speckle(g, r, '#d8bc84', ['#c8a870', '#e6cc98', '#bca06a'], 20),
  c: (g, r) => {
    px(g, 0, 0, '#9a948a', T, T);
    for (let y = 0; y < T; y += 4) for (let x = (y / 4) % 2 ? -2 : 0; x < T; x += 4) {
      px(g, x, y, r.pick(['#b4aea2', '#a8a296', '#bcb6aa']), 3, 3);
    }
  },
  s: (g, r) => speckle(g, r, '#f0dca0', ['#e4cc8a', '#f8ecc0', '#dcc080'], 18),
  b: (g) => {
    px(g, 0, 0, '#3a8fd8', T, T);
    for (let x = 0; x < T; x += 4) { px(g, x, 0, '#a87a4a', 3, T); px(g, x + 3, 0, '#6a4a2a', 1, T); }
    px(g, 0, 1, '#5a3a1a', T, 1); px(g, 0, 14, '#5a3a1a', T, 1);
  },
  '~': (g, r, frame) => {
    px(g, 0, 0, '#3a8fd8', T, T);
    for (let y = 2; y < T; y += 5) {
      const off = (frame * 2 + y) % 8;
      px(g, (off + 1) % T, y, '#7ab8f0', 4, 1);
      px(g, (off + 9) % T, y + 2, '#5aa4e8', 3, 1);
    }
  },
  '`': (g, r) => speckle(g, r, '#4a4650', ['#5a5660', '#3a363e', '#403c46', '#e8672c55'], 18),
  ';': (g, r) => {
    speckle(g, r, '#4a4650', ['#5a5660', '#3a363e'], 10);
    for (let i = 0; i < 7; i++) {
      const x = r.int(1, 14), y = r.int(4, 14);
      px(g, x, y, '#a82a1a', 1, 3); px(g, x + 1, y + 1, '#e8672c', 1, 2); px(g, x - 1, y + 1, '#f2c02a', 1, 1);
    }
  },
  // Decorative water inside a town: a stone basin with a low fence. It is not '~', so no canoe and no fishing.
  '¤': (g, r, frame) => {
    DRAW['~'](g, r, frame);
    px(g, 0, 0, '#cfcabc', T, 2); px(g, 0, T - 2, '#cfcabc', T, 2); px(g, 0, 0, '#cfcabc', 2, T); px(g, T - 2, 0, '#cfcabc', 2, T);
    px(g, 2, 2, '#8d887a', T - 4, 1); px(g, 2, 2, '#8d887a', 1, T - 4);
    px(g, 0, T - 1, '#5e5a4e', T, 1); px(g, T - 1, 0, '#5e5a4e', 1, T);
    for (const [x, y] of [[0, 0], [T - 3, 0], [0, T - 3], [T - 3, T - 3]]) { px(g, x, y, '#6f6a5c', 3, 3); px(g, x + 1, y, '#a8a395', 1, 1); }
    for (const x of [5, 8, 11]) { px(g, x, 0, '#7a7566', 1, 2); px(g, x, T - 2, '#7a7566', 1, 2); }
    for (const y of [5, 8, 11]) { px(g, 0, y, '#7a7566', 2, 1); px(g, T - 2, y, '#7a7566', 2, 1); }
  },
  '^': (g, r, frame) => {
    px(g, 0, 0, '#9a2a14', T, T);
    for (let i = 0; i < 6; i++) {
      const x = (r.int(0, 12) + frame * 3 + i * 5) % 14, y = (r.int(0, 12) + frame * 2) % 14;
      px(g, x, y, '#e8672c', 4, 3); px(g, x + 1, y, '#ffb43a', 2, 1);
    }
    px(g, 0, 0, '#3a1a14', T, 1); px(g, 0, 15, '#3a1a14', T, 1);
  },
  '%': (g, r) => {
    grass(g, r);
    g.fillStyle = '#3a5a22'; g.beginPath(); g.arc(8, 9, 7, 0, 7); g.fill();
    g.fillStyle = '#4e7a2e'; g.beginPath(); g.arc(6, 7, 4.5, 0, 7); g.fill(); g.beginPath(); g.arc(11, 9, 4, 0, 7); g.fill();
    for (let i = 0; i < 9; i++) px(g, r.int(2, 13), r.int(3, 13), '#2a3a14', 1, 3);
    px(g, 4, 5, '#8a5a3a', 1, 1); px(g, 10, 11, '#8a5a3a', 1, 1); px(g, 12, 6, '#8a5a3a', 1, 1);
  },
  '#': (g, r) => {
    grass(g, r);
    treeTrunk(g);
    treeCrown(g);
  },
  q: (g, r) => {
    grass(g, r);
    g.fillStyle = 'rgba(20,40,20,0.28)'; g.fillRect(3, 14, 11, 2);
    px(g, 6, 11, '#2a1a10', 5, 5); px(g, 7, 11, '#7a4c2e', 3, 5); px(g, 7, 11, '#a8703e', 1, 5);
    crown(g, ['#173f20', '#1f6a2c', '#2f9a3c', '#58bf48', '#98e070']);
    for (const [x, y] of [[4, 4], [9, 3], [6, 7], [11, 7], [3, 9], [8, 10]]) { px(g, x, y, '#a8102a', 2, 2); px(g, x, y, '#f04a5a', 1, 1); px(g, x + 1, y + 1, '#ff9aa8', 1, 1); }
  },
  // Palm on grass (the sand background looked wrong on inland routes).
  p: (g, r) => {
    grass(g, r);
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(8, 14, 5, 1.6, 0, 0, 7); g.fill();
    // slightly curved trunk with rings
    const trunk = [[7, 15], [7, 13], [7, 11], [8, 9], [8, 7], [8, 5]];
    for (const [tx, ty] of trunk) px(g, tx, ty, '#8a6a3a', 2, 2);
    for (const [tx, ty] of trunk) px(g, tx + 1, ty, '#6a4a2a', 1, 2);
    for (let y = 6; y < 15; y += 2) px(g, y > 10 ? 7 : 8, y, '#5a3e22', 2, 1);
    // fronds
    const leaf = (x, y, w, h, c) => px(g, x, y, c, w, h);
    leaf(3, 3, 5, 2, '#2f7a34'); leaf(9, 3, 5, 2, '#2f7a34');
    leaf(1, 4, 4, 2, '#3a8a34'); leaf(11, 4, 4, 2, '#3a8a34');
    leaf(2, 6, 3, 1, '#2f7a34'); leaf(11, 6, 3, 1, '#2f7a34');
    leaf(6, 1, 4, 3, '#4aa03c'); leaf(5, 2, 6, 2, '#4aa03c');
    leaf(4, 2, 2, 1, '#6cc04c'); leaf(10, 2, 2, 1, '#6cc04c');
    // coconuts
    px(g, 7, 5, '#5a3a1a', 2, 2); px(g, 9, 5, '#6a4a2a', 1, 1);
  },
  R: (g, r) => {
    grass(g, r);
    g.fillStyle = '#6a6a72'; g.beginPath(); g.ellipse(8, 10, 7, 5, 0, 0, 7); g.fill();
    g.fillStyle = '#9a9aa2'; g.beginPath(); g.ellipse(7, 9, 5, 3, 0, 0, 7); g.fill();
    px(g, 5, 7, '#c0c0c8', 3, 1);
  },
  '\\': (g, r) => {
    grass(g, r);
    g.fillStyle = '#16141e'; g.beginPath(); g.ellipse(8, 9.5, 8, 6.5, 0, 0, 7); g.fill();
    g.fillStyle = '#7a6a62'; g.beginPath(); g.ellipse(8, 9, 7, 5.5, 0, 0, 7); g.fill();
    g.fillStyle = '#a89a90'; g.beginPath(); g.ellipse(6.5, 7.5, 4.5, 3, 0, 0, 7); g.fill();
    px(g, 4, 6, '#d0c4ba', 3, 1); px(g, 9, 10, '#4e423c', 4, 1); px(g, 7, 12, '#4e423c', 2, 1); px(g, 11, 8, '#4e423c', 1, 3);
  },
  ϗ: (g, r) => rockWall(g, r, 'w', true),
  ϙ: (g, r) => rockWall(g, r, 'e', true),
  ϛ: (g, r) => rockWall(g, r, 'n', true),
  ϝ: (g, r) => rockWall(g, r, 's', true),
  ι: (g) => {
    px(g, 0, 0, '#8a8a92', T, T);
    px(g, 3, 0, '#d8d8e0', 10, T);
    px(g, 4, 0, '#f2f2f6', 3, T);
    px(g, 11, 0, '#a8a8b2', 2, T);
    px(g, 2, 0, '#c8c8d2', 12, 2);
    px(g, 2, 14, '#c8c8d2', 12, 2);
    px(g, 3, 6, '#b8b8c4', 10, 1);
    px(g, 2, 0, '#f2c02a', 12, 1); px(g, 2, 15, '#c8921a', 12, 1);
  },
  λ: (g, r) => { grass(g, r); ledgeFace(g, r); },
  ʎ: (g, r) => {
    grass(g, r); ledgeFace(g, r);
    // four wooden-edged stone steps cut into the face
    px(g, 3, 5, '#3a2418', 10, 9);
    for (let i = 0; i < 4; i++) {
      const y = 6 + i * 2;
      px(g, 4, y, '#ecd6a4', 8, 1); // tread, lit
      px(g, 4, y + 1, i % 2 ? '#9a7248' : '#b88a58', 8, 1); // riser
    }
    px(g, 3, 13, '#3a2418', 10, 1);
  },
  K: (g, r) => {
    px(g, 0, 0, '#a87a50', T, T);
    for (let y = 0; y < T; y += 5) {
      px(g, 0, y, y ? '#d0a070' : '#e2b886', T, 1); // lit top edge of each course
      px(g, 0, y + 4, '#5a3a22', T, 1); // dark joint
      const off = (y / 5) % 2 ? 4 : 0;
      for (let x = off; x < T + 8; x += 8) { px(g, x - 1, y + 1, '#6e4a2c', 1, 3); px(g, x + 1, y + 1, '#c8986a', 3, 1); px(g, x + 5, y + 2, '#8a6038', 2, 2); }
    }
    for (let i = 0; i < 4; i++) px(g, r.int(0, 13), r.int(1, 13), '#7a5232', 2, 1);
  },
  k: (g, r) => rockWall(g, r, 'w', false),
  ϰ: (g, r) => rockWall(g, r, 'e', false),
  ϱ: (g, r) => rockWall(g, r, 'n', false),
  ϲ: (g, r) => rockWall(g, r, 's', false),
  ...Object.fromEntries(Object.entries(WALL_CAPS).flatMap(([side, [a, b]]) => [[a, (g, r) => rockWall(g, r, side, false, -1)], [b, (g, r) => rockWall(g, r, side, false, 1)]])),
  F: (g, r) => {
    grass(g, r);
    px(g, 0, 6, '#8a5a2a', T, 2); px(g, 0, 11, '#8a5a2a', T, 2);
    px(g, 2, 3, '#6a4020', 2, 12); px(g, 11, 3, '#6a4020', 2, 12);
  },
  S: (g, r) => {
    grass(g, r);
    px(g, 7, 9, '#6a4020', 2, 6);
    px(g, 2, 3, '#8a5a2a', 12, 7); px(g, 3, 4, '#c8945a', 10, 5);
    px(g, 4, 5, '#6a4020', 8, 1); px(g, 4, 7, '#6a4020', 6, 1);
  },
  H: (g) => plasterWall(g),
  w: (g) => {
    DRAW.H(g);
    framedWindow(g, 3, 3, 10, 7);
  },
  D: (g) => {
    DRAW.H(g);
    px(g, 3, 2, OUTLINE, 10, 14);
    px(g, 4, 3, '#6a3a1e', 8, 13); // frame
    px(g, 5, 4, '#b8843a', 6, 11); px(g, 5, 4, '#d8a456', 6, 1); // wooden door, lit top
    px(g, 5, 5, '#5aa8e8', 6, 2); px(g, 6, 5, '#e6f6ff', 1, 1); px(g, 8, 5, '#6a3a1e', 1, 2); // little window
    px(g, 6, 8, '#8b652f', 1, 6); px(g, 9, 8, '#8b652f', 1, 6); px(g, 5, 8, '#8b652f', 6, 1); // panels
    px(g, 10, 10, '#ffe46a', 1, 1); px(g, 10, 11, '#a87a1a', 1, 1); // knob
    px(g, 2, 15, STONE_LI, 12, 1); px(g, 3, 14, OUTLINE, 10, 1); // doorstep
  },
  r: (g) => shingles(g, ROOF_PAL.r, 1),
  u: (g) => shingles(g, ROOF_PAL.u, 2),
  g: (g) => shingles(g, ROOF_PAL.g, 3),
  o: (g) => shingles(g, ROOF_PAL.o, 4),
  v: (g) => shingles(g, ROOF_PAL.v, 5),
  W: (g) => {
    px(g, 0, 0, '#c8c4bc', T, T);
    px(g, 2, 2, '#4a6a8a', 5, 5); px(g, 9, 2, '#4a6a8a', 5, 5); px(g, 2, 9, '#4a6a8a', 5, 5); px(g, 9, 9, '#4a6a8a', 5, 5);
    px(g, 2, 2, '#8ab0d0', 2, 1); px(g, 9, 9, '#8ab0d0', 2, 1);
  },
  L: (g, r) => {
    speckle(g, r, '#f0dca0', ['#e4cc8a'], 4);
    px(g, 4, 0, '#f2f2f2', 8, T); px(g, 4, 4, '#d83a3a', 8, 4); px(g, 4, 12, '#d83a3a', 8, 4);
    px(g, 3, 0, '#3a3a3a', 10, 2); px(g, 6, 1, '#fff27a', 4, 2);
  },
  l: (g, r) => {
    speckle(g, r, '#f0dca0', ['#e4cc8a'], 4);
    px(g, 3, 0, '#f2f2f2', 10, 14); px(g, 3, 4, '#d83a3a', 10, 4); px(g, 6, 9, '#5a3a1a', 4, 5); px(g, 2, 13, '#a89878', 12, 3);
  },
  M: (g, r) => {
    speckle(g, r, '#f0dca0', ['#e4cc8a'], 8);
    for (const [x, hgt] of [[1, 9], [4, 13], [7, 14], [10, 12], [13, 7]]) {
      px(g, x, 16 - hgt, '#e8e2d2', 2, hgt); px(g, x, 16 - hgt, '#ffffff', 1, 2);
    }
  },
  Z: (g) => {
    px(g, 0, 0, '#e8e4dc', T, T);
    for (let y = 2; y < T; y += 4) px(g, 0, y, '#a8a49c', T, 1);
    px(g, 0, 0, '#3a7ad8', T, 2);
  },
  z: (g) => {
    // dark stone tower wall with an arrow slit
    px(g, 0, 0, '#5a5870', T, T); px(g, 0, 0, '#7a789a', T, 1); px(g, 0, 15, '#2e2c42', T, 1);
    for (let y = 3; y < T; y += 4) { px(g, 0, y, '#4a4860', T, 1); for (let x = ((y - 3) / 4) % 2 ? 2 : 6; x < T; x += 8) px(g, x, y - 3, '#4a4860', 1, 3); }
    px(g, 6, 3, OUTLINE, 4, 9); px(g, 7, 4, '#ffd76a', 2, 7); px(g, 7, 4, '#fff2b0', 2, 2);
    px(g, 0, 0, '#2e2c42', 1, T); px(g, 15, 0, '#2e2c42', 1, T);
  },
  'Ѫ': (g) => {
    // battlements: merlons over a shadowed gap, red pennant in the middle
    px(g, 0, 0, '#2e2c42', T, T);
    for (const x of [0, 6, 12]) { px(g, x, 0, '#7a789a', 4, 7); px(g, x, 0, '#a8a6c8', 4, 1); px(g, x + 3, 1, '#4a4860', 1, 6); }
    px(g, 0, 7, '#5a5870', T, 9); px(g, 0, 7, '#a8a6c8', T, 1); px(g, 0, 8, '#3a3850', T, 1);
    px(g, 7, 0, '#d8302e', 3, 4); px(g, 7, 0, '#ff7a6a', 3, 1);
  },
  'ѭ': (g) => {
    px(g, 0, 0, '#3a2a3a', T, T);
    for (let x = 0; x < T; x += 8) { g.fillStyle = '#5a3a52'; g.beginPath(); g.moveTo(x, 15); g.lineTo(x, 4); g.lineTo(x + 8, 15); g.fill(); px(g, x, 4, '#8a5a78', 1, 1); }
    px(g, 0, 15, OUTLINE, T, 1); px(g, 0, 0, '#c8302e', T, 1);
  },
  'ѫ': (g) => {
    DRAW['ѭ'](g);
    px(g, 6, 0, OUTLINE, 6, 12); px(g, 7, 0, '#6a6a7a', 4, 11); px(g, 7, 0, '#9a9aaa', 1, 11); px(g, 6, 0, '#d8302e', 6, 2);
    px(g, 8, 4, '#4a4a5a', 2, 1); px(g, 8, 7, '#4a4a5a', 2, 1);
  },
  'Ѭ': (g) => {
    DRAW['ѭ'](g);
    g.fillStyle = OUTLINE; g.beginPath(); g.arc(8, 8, 7.5, 0, 7); g.fill();
    g.fillStyle = '#d8302e'; g.beginPath(); g.arc(8, 8, 6.2, 0, 7); g.fill();
    g.fillStyle = '#fff6e6'; g.beginPath(); g.arc(8, 8, 4.6, 0, 7); g.fill();
    px(g, 6, 5, '#d8302e', 1, 7); px(g, 7, 5, '#d8302e', 3, 1); px(g, 9, 6, '#d8302e', 1, 2); px(g, 7, 8, '#d8302e', 3, 1);
  },
  'Ѯ': (g) => {
    px(g, 0, 0, '#4a4a5c', T, T); px(g, 0, 0, '#7a7a8e', T, 1); px(g, 0, 15, '#22222e', T, 1);
    for (let x = 3; x < T; x += 4) px(g, x, 1, '#3a3a4a', 1, 14);
    px(g, 1, 4, OUTLINE, 14, 4); px(g, 2, 5, '#c82a2a', 3, 2); px(g, 6, 5, '#2a2a38', 8, 2); px(g, 2, 5, '#ff7a6a', 1, 1);
    hazard(g, 11);
  },
  'ѱ': (g) => {
    px(g, 0, 0, '#f4f8fc', T, T); px(g, 0, 0, '#ffffff', T, 1);
    px(g, 0, 10, '#2a6ab0', T, 3); px(g, 0, 13, '#143a68', T, 3);
    for (let x = 1; x < T; x += 5) px(g, x, 3, '#c8d8e8', 3, 4);
  },
  'Ѵ': (g) => {
    DRAW['ѱ'](g);
    px(g, 3, 0, OUTLINE, 10, 10); px(g, 4, 0, '#f2f2f6', 8, 9); px(g, 4, 2, '#e2362e', 8, 3); px(g, 4, 5, '#f2f2f6', 8, 1); px(g, 4, 0, '#23232e', 8, 2);
  },
  'ѵ': (g) => {
    px(g, 0, 0, '#1d4f8a', T, T); px(g, 0, 0, '#e2362e', T, 2); px(g, 0, 2, '#ffffff', T, 1); px(g, 0, 15, '#0e2a50', T, 1);
    for (const x of [2, 8]) { g.fillStyle = OUTLINE; g.beginPath(); g.arc(x + 2.5, 7, 3, 0, 7); g.fill(); g.fillStyle = '#9ad8f8'; g.beginPath(); g.arc(x + 2.5, 7, 2, 0, 7); g.fill(); px(g, x + 2, 5, '#e6f6ff', 1, 1); }
  },
  'Ҁ': (g) => {
    // stadium roof: celeste ribs over a white membrane
    px(g, 0, 0, '#e8f2fa', T, T); px(g, 0, 0, '#6cc8f0', T, 2); px(g, 0, 14, '#2a78b0', T, 2);
    for (let x = 0; x < T; x += 5) { px(g, x, 2, '#6cc8f0', 1, 12); px(g, x + 1, 2, '#bce8fa', 1, 12); }
    px(g, 0, 13, '#143a68', T, 1);
  },
  'ҁ': (g) => {
    px(g, 0, 0, '#d8d4c8', T, T); px(g, 0, 0, '#f4f0e4', T, 1);
    for (const x of [0, 6, 12]) { px(g, x, 1, '#f4f0e4', 3, 15); px(g, x + 2, 1, '#a8a498', 1, 15); }
    px(g, 3, 4, '#143a68', 3, 8); px(g, 9, 4, '#143a68', 3, 8); px(g, 3, 4, '#6cc8f0', 3, 1); px(g, 9, 4, '#6cc8f0', 3, 1);
    px(g, 0, 14, '#a8a498', T, 2);
  },
  '҂': (g) => {
    DRAW['ҁ'](g);
    g.fillStyle = '#143a68'; g.beginPath(); g.arc(8, 8, 7.5, 0, 7); g.fill();
    g.fillStyle = '#f2c02a'; g.beginPath(); g.arc(8, 8, 6.2, 0, 7); g.fill();
    g.fillStyle = '#6cc8f0'; g.beginPath(); g.arc(8, 8, 5, 0, 7); g.fill();
    g.fillStyle = '#fff6c8'; g.beginPath(); g.moveTo(8, 3.5); g.lineTo(9.3, 6.8); g.lineTo(12.8, 7); g.lineTo(10, 9.2); g.lineTo(11, 12.6); g.lineTo(8, 10.6); g.lineTo(5, 12.6); g.lineTo(6, 9.2); g.lineTo(3.2, 7); g.lineTo(6.7, 6.8); g.fill();
  },
  // ---- policlínicas y tiendas (iguales en todas las ciudades) ----
  C: (g) => {
    shingles(g, ['#a6eee0', '#3eb4a4', '#2a9486', '#16615a'], 6);
    px(g, 0, 7, '#f4fbfa', T, 2); px(g, 0, 9, '#16615a', T, 1); // white band round the roof
  },
  Q: (g) => {
    DRAW.C(g);
    g.fillStyle = OUTLINE; g.beginPath(); g.arc(8, 8, 7, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(8, 8, 6, 0, 7); g.fill();
    g.fillStyle = '#d8eeea'; g.beginPath(); g.arc(8.5, 8.5, 5.2, 0, Math.PI); g.fill();
    px(g, 6, 3, OUTLINE, 4, 10); px(g, 3, 6, OUTLINE, 10, 4);
    px(g, 7, 4, '#ef2e45', 2, 8); px(g, 4, 7, '#ef2e45', 8, 2); px(g, 7, 4, '#ff7a88', 1, 3);
  },
  I: (g) => {
    px(g, 0, 0, '#f4f8f7', T, 12); px(g, 0, 0, '#2a9486', T, 2); px(g, 0, 1, '#3eb4a4', T, 1);
    px(g, 13, 2, '#d8e6e4', 3, 10);
    px(g, 0, 12, '#b4cae0', T, 4); px(g, 0, 12, '#818d9f', T, 1); px(g, 0, 15, '#818d9f', T, 1); px(g, 5, 13, '#818d9f', 1, 2); px(g, 11, 13, '#818d9f', 1, 2);
    framedWindow(g, 2, 3, 12, 8, ['#5aa8e8', '#9ad4f8', '#e6f6ff'], '#e6f0fa', false);
  },
  U: (g) => {
    for (let x = 0; x < T; x += 4) { px(g, x, 0, '#e2362e', 2, 13); px(g, x + 2, 0, '#fff6e6', 2, 13); px(g, x + 1, 0, '#b01e1e', 1, 13); px(g, x + 3, 0, '#e2d6c0', 1, 13); }
    px(g, 0, 0, '#ff7a6a', T, 1); px(g, 0, 4, 'rgba(255,255,255,0.18)', T, 1);
    // scalloped hem
    for (let x = 0; x < T; x += 4) { px(g, x, 13, '#e2362e', 2, 2); px(g, x + 2, 13, '#fff6e6', 2, 2); px(g, x + 1, 15, OUTLINE, 2, 1); px(g, x, 14, OUTLINE, 1, 1); px(g, x + 3, 14, OUTLINE, 1, 1); }
    px(g, 0, 12, '#8a1414', T, 1);
  },
  t: (g) => {
    px(g, 0, 0, '#f6e6c0', T, 12); px(g, 0, 0, '#c8a070', T, 1); px(g, 13, 1, '#e0cc9e', 3, 11);
    stoneBase(g);
    px(g, 1, 2, OUTLINE, 14, 10); px(g, 2, 3, '#7a4a24', 12, 8); px(g, 3, 4, '#a8dcf0', 10, 6); px(g, 3, 4, '#e6f6ff', 10, 1);
    px(g, 3, 7, '#7a4a24', 10, 1); // shelf
    for (const [x, col] of [[3, '#ef2e45'], [5, '#ffd84a'], [7, '#4aae3c'], [9, '#3f86e0'], [11, '#ff8a3a']]) { px(g, x, 5, col, 2, 2); px(g, x, 5, 'rgba(255,255,255,0.45)', 1, 1); }
    px(g, 3, 8, '#e8c070', 3, 2); px(g, 8, 8, '#c8a060', 4, 2); px(g, 3, 8, '#fff0b8', 1, 1);
  },
  // ---- gym facades (outdoor) ----
  G: (g) => {
    shingles(g, ['#8fd0f8', '#3f86d0', '#2a62a8', '#143a68'], 11); px(g, 0, 0, '#f2c02a', T, 1);
  },
  h: (g) => {
    px(g, 0, 0, '#e8f2fa', T, T); px(g, 0, 0, '#f2c02a', T, 1); px(g, 0, 1, '#1d4f8a', T, 2);
    px(g, 0, 1, '#bcd8ee', 3, 15); px(g, 0, 1, '#ffffff', 1, 15); px(g, 13, 1, '#bcd8ee', 3, 15); px(g, 15, 1, '#8fb4d4', 1, 15);
    px(g, 4, 3, '#1d4f8a', 8, 10); px(g, 5, 2, '#1d4f8a', 6, 1); px(g, 5, 3, '#3f9ae0', 6, 9); px(g, 5, 3, '#a8dcff', 6, 1); px(g, 5, 7, '#7ac0f8', 6, 1);
    px(g, 0, 14, '#8fb4d4', T, 2);
  },
  a: (g) => {
    DRAW.G(g);
    g.fillStyle = '#143a68'; g.beginPath(); g.arc(8, 8, 7.5, 0, 7); g.fill();
    g.fillStyle = '#e8f6ff'; g.beginPath(); g.arc(8, 8, 6.2, 0, 7); g.fill();
    g.fillStyle = '#2a6ab0'; g.beginPath(); g.arc(8, 8, 5, 0, 7); g.fill();
    g.fillStyle = '#e8f6ff'; g.beginPath(); g.moveTo(8, 3); g.bezierCurveTo(11.5, 7, 12, 8, 12, 9.2); g.arc(8, 9.2, 4, 0, Math.PI); g.bezierCurveTo(4, 8, 4.5, 7, 8, 3); g.fill();
    g.fillStyle = '#7ac0f8'; g.fillRect(6, 9, 2, 2);
  },
  J: (g) => {
    shingles(g, ['#7a7c98', '#454656', '#34354a', '#1a1a24'], 12); px(g, 0, 0, '#f2c02a', T, 1);
    px(g, 0, 11, '#f2c02a', T, 1); px(g, 0, 12, '#1a1a24', T, 1);
  },
  j: (g) => {
    px(g, 0, 0, '#454656', T, T); px(g, 0, 0, '#f2c02a', T, 1); px(g, 0, 1, '#1a1a24', T, 2);
    px(g, 0, 1, '#2c2d3a', 3, 15); px(g, 13, 1, '#2c2d3a', 3, 15); px(g, 1, 3, '#f2c02a', 1, 9); px(g, 14, 3, '#f2c02a', 1, 9);
    px(g, 4, 3, '#1a1a24', 8, 9); px(g, 5, 4, '#5ae0ff', 6, 7); px(g, 5, 4, '#c8f8ff', 6, 1); px(g, 7, 4, '#23232e', 2, 7);
    hazard(g, 12);
  },
  d: (g) => {
    DRAW.J(g);
    g.fillStyle = '#1a1a24'; g.beginPath(); g.arc(8, 8, 7.5, 0, 7); g.fill();
    g.fillStyle = '#f2c02a'; g.beginPath(); g.arc(8, 8, 6.2, 0, 7); g.fill();
    g.fillStyle = '#23232e'; g.beginPath(); g.arc(8, 8, 5, 0, 7); g.fill();
    g.fillStyle = '#ffe44a'; g.beginPath(); g.moveTo(9.5, 3); g.lineTo(5, 8.6); g.lineTo(7.8, 8.6); g.lineTo(6.5, 13); g.lineTo(11.5, 7); g.lineTo(8.8, 7); g.closePath(); g.fill();
  },
  V: (g) => {
    shingles(g, ['#d8b070', '#a87a44', '#80582e', '#4a3018'], 13); px(g, 0, 0, '#f2c02a', T, 1);
  },
  y: (g) => {
    px(g, 0, 0, '#cdb48a', T, T); px(g, 0, 0, '#f2c02a', T, 1); px(g, 0, 1, '#4a3018', T, 2);
    px(g, 0, 7, '#a98f66', T, 1); px(g, 0, 14, '#a98f66', T, 2); px(g, 4, 2, '#a98f66', 1, 5); px(g, 11, 8, '#a98f66', 1, 6);
    px(g, 0, 2, '#a98f66', 3, 12); px(g, 13, 2, '#a98f66', 3, 12); px(g, 0, 2, '#e6d4ac', 1, 12);
    px(g, 5, 8, '#3a2814', 6, 5); px(g, 5, 8, '#1a1008', 6, 1);
  },
  e: (g) => {
    DRAW.V(g);
    g.fillStyle = '#3a2814'; g.beginPath(); g.arc(8, 8, 7.5, 0, 7); g.fill();
    g.fillStyle = '#c49a4c'; g.beginPath(); g.arc(8, 8, 6.2, 0, 7); g.fill();
    g.fillStyle = '#6a4a2a'; g.beginPath(); g.arc(8, 8, 5, 0, 7); g.fill();
    g.fillStyle = '#a8a8a0'; g.beginPath(); g.moveTo(3.5, 12); g.lineTo(6.5, 6); g.lineTo(8.3, 8.4); g.lineTo(10, 4); g.lineTo(12.6, 12); g.closePath(); g.fill();
    g.fillStyle = '#d0d0c8'; g.fillRect(9, 4, 2, 2);
  },
  Y: (g) => {
    px(g, 0, 0, '#d8d0c0', T, T);
    px(g, 0, 0, '#c8c0b0', 8, 8); px(g, 8, 8, '#c8c0b0', 8, 8);
  },
  A: (g) => {
    px(g, 0, 0, '#c83a3a', T, T);
    px(g, 1, 0, '#f2c02a', 1, T); px(g, 14, 0, '#f2c02a', 1, T);
  },
  P: (g) => {
    px(g, 0, 0, '#e6d8b8', T, T);
    px(g, 2, 2, '#7a8aa0', 12, 13); px(g, 4, 4, '#2a3a4a', 8, 5); px(g, 5, 5, '#5ae0a0', 3, 1);
    px(g, 4, 11, '#e0263a', 2, 2); px(g, 8, 11, '#f2c02a', 2, 2);
  },
  E: (g) => {
    DRAW.i(g, new Rng(4));
    px(g, 1, 1, '#6a4020', 14, 15); px(g, 2, 2, '#f2f2f2', 12, 4); px(g, 2, 6, '#3a7ad8', 12, 9);
  },
  O: (g) => px(g, 0, 0, '#141018', T, T),
};


// ---------------------------------------------------------------- themed interiors
// A map with `theme: 'x'` redraws the interior tile characters (floor, wall, counter…)
// with its own look, so clinics and each city's gym are recognisable at a glance.
const bannerCache = new Map();
/** Two 16x16 halves of a 32x16 banner whose emblem is painted by `paint(g)`. */
function banner(name, paint) {
  const whole = () => {
    if (!bannerCache.has(name)) {
      const c = document.createElement('canvas');
      c.width = 32;
      c.height = 16;
      paint(c.getContext('2d'));
      bannerCache.set(name, c);
    }
    return bannerCache.get(name);
  };
  return [(g) => g.drawImage(whole(), 0, 0, 16, 16, 0, 0, 16, 16), (g) => g.drawImage(whole(), 16, 0, 16, 16, 0, 0, 16, 16)];
}

const clinicFloor = (g) => {
  px(g, 0, 0, '#e9f5f1', T, T);
  px(g, 0, 0, '#d4e8e2', 8, 8); px(g, 8, 8, '#d4e8e2', 8, 8);
  px(g, 0, 15, '#bcd8d0', T, 1); px(g, 15, 0, '#bcd8d0', 1, T);
};
const clinicWall = (g) => {
  px(g, 0, 0, '#d9efe9', T, T);
  px(g, 0, 11, '#ffffff', T, 5); px(g, 0, 10, '#3aa89a', T, 1); px(g, 0, 15, '#2a8a7e', T, 1);
};

const POLI_T = {
  i: clinicFloor,
  x: clinicWall,
  X: (g) => {
    clinicWall(g);
    px(g, 2, 1, '#ffffff', 12, 9); px(g, 2, 1, '#2a8a7e', 12, 1); px(g, 2, 9, '#2a8a7e', 12, 1); px(g, 2, 1, '#2a8a7e', 1, 9); px(g, 13, 1, '#2a8a7e', 1, 9);
    px(g, 6, 2, '#e0263a', 4, 7); px(g, 4, 4, '#e0263a', 8, 3);
  },
  n: (g) => {
    clinicFloor(g);
    px(g, 0, 3, '#3aa89a', T, 11); px(g, 0, 2, '#ffffff', T, 4); px(g, 0, 6, '#2a8a7e', T, 1); px(g, 0, 13, '#2a8a7e', T, 1);
  },
  A: (g) => { px(g, 0, 0, '#7ec8c0', T, T); px(g, 0, 0, '#5ab0a6', T, 1); px(g, 0, 15, '#5ab0a6', T, 1); },
  P: (g) => {
    clinicFloor(g);
    px(g, 2, 2, '#f4f4f4', 12, 13); px(g, 2, 2, '#bfc8cc', 12, 1); px(g, 4, 4, '#2a3a4a', 8, 5); px(g, 5, 5, '#5ae0a0', 3, 1);
    px(g, 4, 11, '#e0263a', 2, 2); px(g, 8, 11, '#3aa89a', 2, 2);
  },
  N: (g) => {
    clinicFloor(g);
    px(g, 5, 10, '#e8e8e8', 6, 5); px(g, 5, 10, '#bfc8cc', 6, 1);
    g.fillStyle = '#3a9a44'; g.beginPath(); g.arc(8, 7, 5, 0, 7); g.fill();
  },
  m: (g) => { clinicFloor(g); px(g, 1, 3, '#2a8a7e', 14, 10); px(g, 2, 4, '#3aa89a', 12, 8); px(g, 7, 5, '#ffffff', 2, 6); px(g, 5, 7, '#ffffff', 6, 2); },
  E: (g) => {
    clinicFloor(g);
    px(g, 1, 2, '#9aa8ac', 14, 13); px(g, 2, 3, '#ffffff', 12, 4); px(g, 2, 7, '#3aa89a', 12, 7); px(g, 2, 7, '#2a8a7e', 12, 1);
  },
};

const GYM_FLOOR_LINES = (g, base, line, accent?) => { px(g, 0, 0, base, T, T); px(g, 0, 15, line, T, 1); px(g, 15, 0, line, 1, T); if (accent) px(g, 7, 7, accent, 2, 2); };

const [DROP_L, DROP_R] = banner('drop', (g) => {
  px(g, 0, 0, '#1d4f8a', 32, 16); px(g, 0, 0, '#3f86e0', 32, 1); px(g, 0, 15, '#143a68', 32, 1);
  g.fillStyle = '#e8f6ff'; g.beginPath(); g.moveTo(16, 1.5); g.bezierCurveTo(21, 7, 22, 9, 22, 10.5); g.arc(16, 10.5, 6, 0, Math.PI); g.bezierCurveTo(10, 9, 11, 7, 16, 1.5); g.fill();
  g.fillStyle = '#7ac0f8'; g.beginPath(); g.arc(14, 11, 2, 0, 7); g.fill();
});
const GYM_AGUA = {
  Y: (g) => { GYM_FLOOR_LINES(g, '#cfe6f6', '#a9cfe8'); px(g, 2, 4, '#8fc0e4', 5, 1); px(g, 9, 11, '#8fc0e4', 5, 1); },
  x: (g) => { px(g, 0, 0, '#2a6ab0', T, T); px(g, 0, 11, '#1d4f8a', T, 5); px(g, 0, 10, '#7ac0f8', T, 1); px(g, 2, 4, '#5a9ad8', 5, 1); px(g, 9, 6, '#5a9ad8', 5, 1); },
  X: DROP_L,
  Z: DROP_R,
  N: (g) => { GYM_FLOOR_LINES(g, '#cfe6f6', '#a9cfe8'); px(g, 1, 3, '#2a4a6a', 14, 12); px(g, 2, 4, '#3f9ae0', 12, 9); px(g, 4, 6, '#f2c02a', 3, 1); px(g, 5, 7, '#f2c02a', 1, 1); px(g, 9, 9, '#e8672c', 3, 1); px(g, 11, 8, '#e8672c', 1, 1); px(g, 2, 4, '#a8dcff', 12, 1); },
  A: (g) => { px(g, 0, 0, '#2a6ab0', T, T); px(g, 1, 0, '#e8f6ff', 1, T); px(g, 14, 0, '#e8f6ff', 1, T); px(g, 4, 6, '#5a9ad8', 8, 1); px(g, 4, 11, '#5a9ad8', 8, 1); },
  m: (g) => { GYM_FLOOR_LINES(g, '#cfe6f6', '#a9cfe8'); px(g, 1, 3, '#1d4f8a', 14, 10); px(g, 2, 4, '#3f86e0', 12, 8); },
  T: (g) => { GYM_FLOOR_LINES(g, '#cfe6f6', '#a9cfe8'); px(g, 1, 3, '#2a6ab0', 14, 9); px(g, 1, 3, '#5a9ad8', 14, 3); },
};

const [BOLT_L, BOLT_R] = banner('bolt', (g) => {
  px(g, 0, 0, '#23232e', 32, 16); px(g, 0, 0, '#f2c02a', 32, 1); px(g, 0, 15, '#f2c02a', 32, 1);
  g.fillStyle = '#ffe44a'; g.beginPath(); g.moveTo(18, 1); g.lineTo(11, 9); g.lineTo(15.5, 9); g.lineTo(13, 15); g.lineTo(21, 6.5); g.lineTo(16.5, 6.5); g.closePath(); g.fill();
  g.fillStyle = '#fff6a8'; g.fillRect(16, 3, 1, 3);
});
const hazard = (g, y) => { for (let x = -16; x < 32; x += 8) { g.fillStyle = '#f2c02a'; g.beginPath(); g.moveTo(x, y + 4); g.lineTo(x + 4, y); g.lineTo(x + 8, y); g.lineTo(x + 4, y + 4); g.fill(); } };

// ---- Sites held by the PP (Depósito de la refinería, parrilla, aduana, radio): each building has its own look ----
const SITE = { dep: ['Ґ', 'ґ', 'Ғ', 'ғ', 'Ҕ'], par: ['ҕ', 'Җ', 'җ', 'Ҙ', 'ҙ'], adu: ['Қ', 'қ', 'Ҝ', 'ҝ', 'Ҟ'], rad: ['ҟ', 'Ҡ', 'ҡ', 'Ң', 'ң'], cic: ['Ҫ', 'ҫ', 'Ҭ', 'ҭ', 'Ү'] };
(() => {
  const [dR, dT, dE, dW, dV] = SITE.dep;
  // Depósito: a row of storage silos over a pipework roof, concrete wall with an orange band and vents
  DRAW[dR] = (g) => {
    px(g, 0, 0, '#3a424e', T, T); px(g, 0, 0, '#5a6472', T, 1);
    px(g, 0, 4, '#c8d0d8', T, 2); px(g, 0, 4, '#ffffff', T, 1); px(g, 0, 6, '#6a7480', T, 1);
    px(g, 4, 3, '#e8702a', 2, 4); px(g, 11, 3, '#e8702a', 2, 4);
    hazard(g, 11);
  };
  DRAW[dT] = (g) => {
    px(g, 0, 0, '#5a6472', T, T);
    px(g, 1, 3, '#dfe8f0', 14, 13); px(g, 1, 3, '#a8b4c4', 14, 1);
    px(g, 2, 0, '#f4f8fc', 12, 3); px(g, 4, 0, '#ffffff', 8, 1); px(g, 1, 2, '#c8d4e0', 14, 1);
    px(g, 3, 3, '#ffffff', 2, 13); px(g, 11, 3, '#a8b4c4', 4, 13); px(g, 13, 3, '#7a8898', 2, 13);
    px(g, 1, 6, '#e8702a', 14, 2); px(g, 1, 6, '#ffa050', 14, 1); px(g, 1, 11, '#e8702a', 14, 2); px(g, 1, 11, '#ffa050', 14, 1);
    px(g, 1, 15, '#6a7480', 14, 1);
  };
  DRAW[dE] = (g) => {
    DRAW[dR](g);
    g.fillStyle = OUTLINE; g.beginPath(); g.arc(8, 8, 7.4, 0, 7); g.fill();
    g.fillStyle = '#f2f2f6'; g.beginPath(); g.arc(8, 8, 6.2, 0, 7); g.fill();
    g.fillStyle = '#e8702a'; g.beginPath(); g.moveTo(8, 2.5); g.bezierCurveTo(12, 6.5, 12.5, 9, 10.8, 11.4); g.bezierCurveTo(9.4, 13, 6.6, 13, 5.2, 11.4); g.bezierCurveTo(3.5, 9, 4.6, 7, 6, 6); g.bezierCurveTo(6.4, 7.6, 7.2, 7.6, 8, 2.5); g.fill();
    g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(8, 10.4, 1.9, 0, 7); g.fill();
  };
  DRAW[dW] = (g) => {
    px(g, 0, 0, '#b8c0ca', T, 12); px(g, 0, 0, '#dfe6ee', T, 1);
    px(g, 5, 1, '#9aa4b0', 1, 11); px(g, 10, 1, '#9aa4b0', 1, 11);
    px(g, 0, 7, '#e8702a', T, 2); px(g, 0, 7, '#ffa050', T, 1);
    px(g, 0, 12, '#6a7480', T, 4); px(g, 0, 12, '#a8b0bc', T, 1);
    for (const x of [3, 9, 13]) px(g, x, 14, '#3a424e', 1, 2);
  };
  DRAW[dV] = (g) => {
    DRAW[dW](g);
    px(g, 2, 2, OUTLINE, 12, 5); for (let y = 3; y < 7; y += 2) px(g, 3, y, '#7a8898', 10, 1); px(g, 3, 4, '#3a424e', 10, 1);
    px(g, 2, 9, '#f2c02a', 3, 3); px(g, 2, 9, '#2a2a30', 1, 3); px(g, 4, 9, '#2a2a30', 1, 3); // warning lamp
  };

  const [pR, pK, pE, pW, pV] = SITE.par;
  // Parrilla: terracotta roof with a smoking chimney, a flame-and-grill sign, brick wall and arched windows under a striped awning
  const parRoof = (g) => shingles(g, ['#f6a878', '#d8603a', '#b04426', '#74271a'], 7);
  DRAW[pR] = parRoof;
  DRAW[pK] = (g) => {
    parRoof(g);
    px(g, 9, 0, OUTLINE, 6, 11); px(g, 10, 0, '#b0452e', 4, 10); px(g, 10, 0, '#d8684a', 1, 10); px(g, 10, 3, '#e0c8a8', 4, 1); px(g, 10, 6, '#e0c8a8', 4, 1);
    px(g, 9, 0, '#3a2018', 6, 2);
    px(g, 11, 0, '#ff8a2a', 2, 1);
  };
  DRAW[pE] = (g) => {
    parRoof(g);
    px(g, 1, 2, OUTLINE, 14, 11); px(g, 2, 3, '#7a4a24', 12, 9); px(g, 2, 3, '#a8703a', 12, 1);
    g.fillStyle = '#ff9a2a'; g.beginPath(); g.moveTo(8, 3.5); g.bezierCurveTo(10.6, 6, 10.8, 7.6, 9.6, 8.8); g.bezierCurveTo(8.8, 9.6, 7.2, 9.6, 6.4, 8.8); g.bezierCurveTo(5.2, 7.6, 5.8, 6.4, 6.4, 5.8); g.bezierCurveTo(6.8, 6.8, 7.2, 6.8, 8, 3.5); g.fill();
    g.fillStyle = '#ffe44a'; g.beginPath(); g.arc(8, 8, 1.1, 0, 7); g.fill();
    px(g, 3, 10, '#2a2a2a', 10, 1); for (const x of [4, 7, 10]) px(g, x, 9, '#2a2a2a', 1, 2);
  };
  DRAW[pW] = (g) => {
    px(g, 0, 0, '#b0452e', T, 12);
    for (let y = 0; y < 12; y += 3) { px(g, 0, y + 2, '#e0c8a8', T, 1); for (let x = (y / 3) % 2 ? 2 : 6; x < T; x += 8) px(g, x, y, '#e0c8a8', 1, 3); }
    px(g, 0, 0, '#d8684a', T, 1);
    px(g, 13, 1, '#8a3320', 3, 11);
    px(g, 0, 12, STONE, T, 4); px(g, 0, 12, STONE_DK, T, 1); px(g, 0, 15, STONE_DK, T, 1);
  };
  DRAW[pV] = (g) => {
    DRAW[pW](g);
    px(g, 2, 1, OUTLINE, 12, 3); for (let x = 2; x < 14; x += 4) { px(g, x + 1, 1, '#e2362e', 2, 2); px(g, x + 3, 1, '#fff6e6', 2, 2); } // awning
    px(g, 3, 4, OUTLINE, 10, 8); px(g, 4, 5, '#ffd870', 8, 6); px(g, 4, 5, '#fff2b8', 8, 1); px(g, 8, 5, '#a8703a', 1, 6); px(g, 5, 7, '#e08a2a', 2, 2); px(g, 9, 8, '#e08a2a', 2, 2);
  };

  const [aR, aF, aE, aW, aV] = SITE.adu;
  // Aduana: slate roof with the flag on a pole, a customs shield, ashlar stone walls with barred windows
  const aduRoof = (g) => shingles(g, ['#b8c8dc', '#7a8aa4', '#5a6a88', '#3a4660'], 8);
  DRAW[aR] = aduRoof;
  DRAW[aF] = (g) => {
    aduRoof(g);
    px(g, 7, 0, OUTLINE, 3, 12); px(g, 8, 0, '#d8d8e0', 1, 11);
    px(g, 9, 1, OUTLINE, 7, 7); px(g, 10, 2, '#ffffff', 5, 5);
    for (const y of [3, 5]) px(g, 10, y, '#3a74d8', 5, 1); px(g, 10, 2, '#f2c02a', 2, 2);
  };
  DRAW[aE] = (g) => {
    aduRoof(g);
    g.fillStyle = OUTLINE; g.beginPath(); g.arc(8, 8, 7.2, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(8, 8, 6, 0, 7); g.fill();
    for (const y of [4, 7, 10]) px(g, 3, y, '#3a74d8', 10, 2);
    g.fillStyle = '#f2c02a'; g.beginPath(); g.arc(8, 8, 3, 0, 7); g.fill(); g.fillStyle = '#c08a14'; g.beginPath(); g.arc(8, 8, 1.5, 0, 7); g.fill();
  };
  DRAW[aW] = (g) => {
    px(g, 0, 0, '#cdc5b4', 16, 12); px(g, 0, 0, '#e6dfd0', T, 1);
    for (const y of [4, 8]) px(g, 0, y, '#a89f8c', T, 1);
    for (const [x, y] of [[5, 1], [11, 5], [3, 9]]) px(g, x, y, '#a89f8c', 1, 3);
    stoneBase(g);
  };
  DRAW[aV] = (g) => {
    DRAW[aW](g);
    px(g, 3, 1, OUTLINE, 10, 10); px(g, 4, 2, '#4a6a8a', 8, 8); px(g, 4, 2, '#8ab0d0', 8, 1);
    for (const x of [6, 8, 10]) px(g, x, 2, '#d8d8e0', 1, 8); px(g, 4, 5, '#d8d8e0', 8, 1);
  };

  const [rR, rA, rE, rW, rV] = SITE.rad;
  // Radio: teal roof with a lattice mast and a red beacon, an "al aire" lamp, blue siding and speaker windows
  const radRoof = (g) => shingles(g, ['#8ad8e0', '#3a9aa8', '#2a7888', '#16505e'], 9);
  DRAW[rR] = radRoof;
  DRAW[rA] = (g) => {
    radRoof(g);
    px(g, 7, 1, OUTLINE, 3, 14); px(g, 8, 1, '#d8d8e0', 1, 13);
    for (let y = 4; y < 14; y += 3) { px(g, 5, y + 2, '#d8d8e0', 1, 1); px(g, 10, y + 2, '#d8d8e0', 1, 1); px(g, 6, y + 1, '#a8a8b8', 4, 1); }
    px(g, 7, 0, '#ff3a3a', 3, 2); px(g, 6, 0, 'rgba(255,90,90,0.55)', 5, 1);
    px(g, 3, 2, 'rgba(255,255,255,0.6)', 1, 3); px(g, 12, 2, 'rgba(255,255,255,0.6)', 1, 3);
  };
  DRAW[rE] = (g) => {
    radRoof(g);
    px(g, 1, 2, OUTLINE, 14, 11); px(g, 2, 3, '#2a1a2e', 12, 9); px(g, 2, 3, '#4a3a4e', 12, 1);
    g.fillStyle = '#e2362e'; g.beginPath(); g.arc(5.5, 7.5, 2.6, 0, 7); g.fill(); g.fillStyle = '#ff8a8a'; g.beginPath(); g.arc(4.8, 6.8, 0.9, 0, 7); g.fill();
    g.strokeStyle = '#ffd0d0'; g.lineWidth = 1; for (const r of [4, 6]) { g.beginPath(); g.arc(5.5, 7.5, r, -0.7, 0.7); g.stroke(); }
    px(g, 10, 5, '#ffcfcf', 3, 1); px(g, 10, 7, '#ffcfcf', 4, 1); px(g, 10, 9, '#ffcfcf', 2, 1);
  };
  DRAW[rW] = (g) => {
    px(g, 0, 0, '#8ea4c0', T, 12); px(g, 0, 0, '#b4c8e0', T, 1);
    for (let y = 3; y < 12; y += 3) px(g, 0, y, '#6a82a4', T, 1);
    px(g, 13, 1, '#7690b0', 3, 11);
    px(g, 0, 12, '#4a5a74', T, 4); px(g, 0, 12, '#6a7a94', T, 1); px(g, 0, 15, OUTLINE, T, 1);
  };
  DRAW[rV] = (g) => {
    DRAW[rW](g);
    px(g, 2, 2, OUTLINE, 12, 9); px(g, 3, 3, '#2a3a54', 10, 7);
    g.fillStyle = '#5a7aa8'; g.beginPath(); g.arc(8, 6.5, 2.6, 0, 7); g.fill(); g.fillStyle = '#2a3a54'; g.beginPath(); g.arc(8, 6.5, 1.2, 0, 7); g.fill();
    px(g, 4, 4, '#8ab0e0', 1, 1); px(g, 11, 4, '#8ab0e0', 1, 1); px(g, 4, 9, '#8ab0e0', 1, 1); px(g, 11, 9, '#8ab0e0', 1, 1);
  };

  const [cR, cB, cE, cW, cV] = SITE.cic;
  // Control de la Ciclovía: techo metálico celeste/azul vial, baliza de tránsito, señal circular de bicicleta y cabina blanca con franja azul-amarilla
  const cicRoof = (g) => shingles(g, ['#8fd4f8', '#4a98d8', '#2c6eaa', '#1b4876'], 8);
  DRAW[cR] = cicRoof;
  DRAW[cB] = (g) => {
    cicRoof(g);
    px(g, 5, 11, OUTLINE, 6, 3); px(g, 6, 11, '#788494', 4, 2);
    px(g, 6, 2, OUTLINE, 4, 9); px(g, 7, 3, '#d8dee8', 2, 7);
    px(g, 5, 1, OUTLINE, 6, 5); px(g, 6, 2, '#f2c02a', 2, 3); px(g, 8, 2, '#3a86e0', 2, 3);
    px(g, 6, 2, '#fff6a8', 1, 1);
  };
  DRAW[cE] = (g) => {
    cicRoof(g);
    g.fillStyle = OUTLINE; g.beginPath(); g.arc(8, 8, 7.2, 0, 7); g.fill();
    g.fillStyle = '#2d76c8'; g.beginPath(); g.arc(8, 8, 6, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(8, 8, 5.2, 0, 7); g.fill();
    g.fillStyle = '#2d76c8'; g.beginPath(); g.arc(8, 8, 4.4, 0, 7); g.fill();
    // bicicleta blanca pixel art (dos ruedas, cuadro y manubrio)
    g.strokeStyle = '#ffffff'; g.lineWidth = 1.2;
    g.beginPath(); g.arc(5.2, 9.6, 1.6, 0, 7); g.stroke();
    g.beginPath(); g.arc(10.8, 9.6, 1.6, 0, 7); g.stroke();
    px(g, 5, 8, '#ffffff', 4, 1); px(g, 7, 6, '#ffffff', 2, 3); px(g, 9, 6, '#ffffff', 2, 1); px(g, 10, 7, '#ffffff', 1, 2);
  };
  DRAW[cW] = (g) => {
    px(g, 0, 0, '#f2f0e8', T, 12); px(g, 0, 0, '#ffffff', T, 1);
    px(g, 0, 7, '#2d76c8', T, 2); px(g, 0, 9, '#f2c02a', T, 1);
    px(g, 0, 12, '#4a525e', T, 4); px(g, 0, 12, '#788290', T, 1); px(g, 0, 15, OUTLINE, T, 1);
  };
  DRAW[cV] = (g) => {
    DRAW[cW](g);
    px(g, 1, 2, OUTLINE, 10, 7); px(g, 2, 3, '#5cb8e8', 8, 5); px(g, 2, 3, '#aee4ff', 8, 1);
    px(g, 1, 9, '#2e343e', 10, 2); px(g, 2, 9, '#d8d4c8', 8, 1);
    // semáforo compacto al costado derecho de la ventanilla
    px(g, 12, 2, OUTLINE, 3, 7); px(g, 13, 3, '#e23a3a', 1, 2); px(g, 13, 6, '#5ae08a', 1, 2);
  };
})();
const GYM_ELEC = {
  Y: (g) => { px(g, 0, 0, '#454656', T, T); px(g, 0, 15, '#2c2d3a', T, 1); px(g, 15, 0, '#2c2d3a', 1, T); px(g, 3, 3, '#5a5c70', 10, 1); px(g, 3, 3, '#5a5c70', 1, 6); px(g, 3, 8, '#f2c02a', 2, 1); },
  x: (g) => { px(g, 0, 0, '#2c2d3a', T, T); px(g, 0, 11, '#1a1a24', T, 5); hazard(g, 10); px(g, 3, 3, '#f2c02a', 1, 4); px(g, 8, 2, '#5ae0ff', 3, 1); px(g, 10, 3, '#5ae0ff', 1, 3); },
  X: BOLT_L,
  Z: BOLT_R,
  N: (g) => { px(g, 0, 0, '#454656', T, T); px(g, 0, 15, '#2c2d3a', T, 1); px(g, 4, 11, '#23232e', 8, 4); px(g, 7, 6, '#7a7c90', 2, 6); g.fillStyle = '#8af0ff'; g.beginPath(); g.arc(8, 5, 4, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(8, 5, 1.8, 0, 7); g.fill(); },
  A: (g) => { px(g, 0, 0, '#23232e', T, T); hazard(g, 0); hazard(g, 12); px(g, 6, 7, '#f2c02a', 4, 2); },
  m: (g) => { px(g, 0, 0, '#454656', T, T); px(g, 1, 3, '#23232e', 14, 10); px(g, 2, 4, '#f2c02a', 12, 8); px(g, 3, 5, '#23232e', 10, 6); },
  T: (g) => { px(g, 0, 0, '#454656', T, T); px(g, 1, 3, '#23232e', 14, 9); px(g, 1, 3, '#7a7c90', 14, 3); },
};

const [ROCK_L, ROCK_R] = banner('rock', (g) => {
  px(g, 0, 0, '#6a4a2a', 32, 16); px(g, 0, 0, '#c49a4c', 32, 1); px(g, 0, 15, '#4a3018', 32, 1);
  g.fillStyle = '#a8a8a0'; g.beginPath(); g.moveTo(7, 14); g.lineTo(13, 5); g.lineTo(17, 9); g.lineTo(21, 3); g.lineTo(26, 14); g.closePath(); g.fill();
  g.fillStyle = '#d0d0c8'; g.beginPath(); g.moveTo(21, 3); g.lineTo(18.5, 7.5); g.lineTo(21, 7); g.lineTo(23, 7.5); g.closePath(); g.fill();
  g.fillStyle = '#5a5a54'; g.fillRect(14, 10, 1, 4); g.fillRect(21, 9, 1, 5);
});
const stoneFloor = (g) => { px(g, 0, 0, '#cdb48a', T, T); px(g, 0, 7, '#a98f66', T, 1); px(g, 0, 15, '#a98f66', T, 1); px(g, 4, 0, '#a98f66', 1, 7); px(g, 11, 8, '#a98f66', 1, 7); px(g, 8, 3, '#b89e74', 2, 1); };
const GYM_ROCA = {
  Y: stoneFloor,
  x: (g) => { px(g, 0, 0, '#7a5a38', T, T); px(g, 0, 5, '#5a3e22', T, 1); px(g, 0, 10, '#5a3e22', T, 1); px(g, 4, 0, '#5a3e22', 1, 5); px(g, 11, 5, '#5a3e22', 1, 5); px(g, 6, 10, '#5a3e22', 1, 6); px(g, 0, 15, '#4a3018', T, 1); },
  X: ROCK_L,
  Z: ROCK_R,
  N: (g) => { stoneFloor(g); g.fillStyle = '#8c8c84'; g.beginPath(); g.moveTo(2, 14); g.lineTo(4, 5); g.lineTo(9, 2); g.lineTo(13, 6); g.lineTo(14, 14); g.closePath(); g.fill(); g.fillStyle = '#b4b4ac'; g.fillRect(5, 5, 4, 2); g.fillStyle = '#5a5a54'; g.fillRect(9, 8, 1, 5); },
  A: (g) => { px(g, 0, 0, '#a8552a', T, T); px(g, 1, 0, '#e8c070', 1, T); px(g, 14, 0, '#e8c070', 1, T); px(g, 5, 4, '#7a3a1a', 6, 2); px(g, 5, 10, '#7a3a1a', 6, 2); },
  m: (g) => { stoneFloor(g); px(g, 1, 3, '#5a3e22', 14, 10); px(g, 2, 4, '#a8552a', 12, 8); },
  T: (g) => { stoneFloor(g); px(g, 1, 3, '#7a5a38', 14, 9); px(g, 1, 3, '#a98f66', 14, 3); },
};


// ---- overworld scenery drawn on top of the map's ground (the ground comes from the theme's '.' tile) ----
const shade = (g, cx, cy, rx, ry) => { g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.fill(); };
const OVER = {
  'Ñ': (g) => {
    shade(g, 8, 14, 5, 1.6);
    px(g, 7, 11, '#5a3a1e', 2, 4);
    g.fillStyle = '#1f6a3a'; g.beginPath(); g.moveTo(8, 0); g.lineTo(14, 6); g.lineTo(2, 6); g.fill();
    g.fillStyle = '#25803f'; g.beginPath(); g.moveTo(8, 3); g.lineTo(15, 10); g.lineTo(1, 10); g.fill();
    g.fillStyle = '#2f9a4a'; g.beginPath(); g.moveTo(8, 6); g.lineTo(15, 13); g.lineTo(1, 13); g.fill();
    px(g, 6, 3, '#5ab86a', 2, 1); px(g, 5, 7, '#5ab86a', 2, 1); px(g, 9, 10, '#5ab86a', 2, 1);
  },
  'Ö': (g) => {
    shade(g, 8, 14, 4, 1.4);
    px(g, 7, 5, '#d8d0bc', 2, 10); px(g, 8, 5, '#b8a888', 1, 10); px(g, 7, 9, '#8a7a5a', 1, 1); px(g, 8, 12, '#8a7a5a', 1, 1);
    g.fillStyle = '#6a9a82';
    for (const [x, y, r] of [[8, 3, 3.2], [4, 5, 2.4], [12, 5, 2.4], [6, 1.5, 2], [10, 1.5, 2]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.fillStyle = '#9ac2a6'; g.fillRect(5, 2, 2, 1); g.fillRect(9, 4, 2, 1);
  },
  'ñ': (g) => {
    shade(g, 8, 14, 5, 1.5);
    px(g, 7, 6, '#6a4a2a', 2, 9);
    g.fillStyle = '#7ab04a'; g.beginPath(); g.arc(8, 5, 6, 0, 7); g.fill();
    g.fillStyle = '#5a9a3a';
    for (let x = 2; x < 14; x += 2) px(g, x, 7, '#5a9a3a', 1, 7 - Math.abs(8 - x) / 2);
    px(g, 5, 2, '#a4d060', 3, 1);
  },
  'ö': (g) => {
    shade(g, 8, 14, 7, 1.8);
    g.fillStyle = '#6a4a2a'; g.beginPath(); g.moveTo(4, 15); g.lineTo(6, 8); g.lineTo(10, 8); g.lineTo(12, 15); g.fill();
    px(g, 7, 9, '#8a6a3a', 1, 5);
    g.fillStyle = '#2a7a30'; g.beginPath(); g.ellipse(8, 5, 8, 5.5, 0, 0, 7); g.fill();
    g.fillStyle = '#3a9a40'; g.beginPath(); g.ellipse(6.5, 4, 5, 3, 0, 0, 7); g.fill();
    px(g, 4, 2, '#5ac060', 3, 1);
  },
  'ξ': (g) => {
    shade(g, 8, 13, 5, 1.3);
    g.fillStyle = '#2f7a34'; g.beginPath(); g.arc(8, 10, 5, 0, 7); g.fill();
    g.fillStyle = '#4aa044'; g.beginPath(); g.arc(7, 9, 3, 0, 7); g.fill();
    px(g, 10, 8, '#f2e05c', 1, 1); px(g, 5, 11, '#f2e05c', 1, 1);
  },
  'Σ': (g) => {
    shade(g, 8, 15, 3, 1);
    px(g, 7, 4, '#33333c', 2, 11); px(g, 6, 14, '#33333c', 4, 1);
    px(g, 5, 1, '#33333c', 6, 1); px(g, 5, 2, '#fff2a0', 6, 3); px(g, 6, 2, '#ffe060', 4, 2); px(g, 5, 5, '#33333c', 6, 1);
    px(g, 7, 0, '#33333c', 2, 1);
  },
  'Δ': (g) => {
    shade(g, 8, 14, 7, 1.4);
    px(g, 1, 7, '#8a5a2a', 14, 2); px(g, 1, 9, '#6a4020', 14, 1); px(g, 1, 4, '#a87038', 14, 2);
    px(g, 2, 10, '#33333c', 2, 4); px(g, 12, 10, '#33333c', 2, 4);
  },
  'Ω': (g) => {
    px(g, 1, 4, '#9a9a9a', 14, 11); px(g, 2, 5, '#4a3020', 12, 9);
    const cols = ['#f04a4a', '#f2e05c', '#ffffff', '#c86ae0', '#ff8ac0'];
    for (let i = 0; i < 12; i++) { const x = 3 + (i % 4) * 3; const y = 6 + Math.floor(i / 4) * 3; px(g, x, y, cols[(i * 2) % 5], 2, 2); px(g, x, y + 2, '#3a8a30', 1, 1); }
  },
  'Γ': (g) => {
    shade(g, 8, 15, 6, 1.4);
    px(g, 3, 11, '#a8a4a0', 10, 4); px(g, 4, 9, '#c4c0bc', 8, 2); px(g, 3, 14, '#7e7a76', 10, 1);
    g.fillStyle = '#7a8a7a'; g.fillRect(7, 2, 2, 2); g.fillRect(6, 4, 4, 5); g.fillRect(5, 5, 1, 3); g.fillRect(10, 5, 1, 3);
    px(g, 7, 2, '#a4b4a4', 1, 1);
  },
  'Θ': (g) => {
    shade(g, 8, 14, 6, 1.4);
    px(g, 3, 8, '#8a8a92', 10, 6); px(g, 4, 9, '#2a5a8a', 8, 3); px(g, 4, 9, '#5a9ad0', 8, 1);
    px(g, 3, 3, '#6a4020', 1, 5); px(g, 12, 3, '#6a4020', 1, 5); px(g, 3, 3, '#6a4020', 10, 1); px(g, 5, 2, '#a85a30', 6, 2);
  },
  'Λ': (g) => {
    shade(g, 8, 15, 5, 1.4);
    g.fillStyle = '#7a7a82'; g.beginPath(); g.moveTo(5, 15); g.lineTo(7, 5); g.lineTo(9, 5); g.lineTo(11, 15); g.fill();
    px(g, 6, 10, '#5a5a62', 4, 1); px(g, 7, 7, '#5a5a62', 2, 1);
    g.fillStyle = '#d8d8e0';
    g.beginPath(); g.moveTo(8, 4); g.lineTo(2, 1); g.lineTo(3, 4); g.fill();
    g.beginPath(); g.moveTo(8, 4); g.lineTo(14, 1); g.lineTo(13, 4); g.fill();
    g.beginPath(); g.moveTo(8, 4); g.lineTo(6, 0); g.lineTo(9, 0); g.fill();
    g.beginPath(); g.moveTo(8, 4); g.lineTo(5, 7); g.lineTo(11, 7); g.fill();
    px(g, 7, 3, '#c84a2a', 2, 2);
  },
  'Ξ': (g) => {
    shade(g, 8, 14, 6, 1.5);
    g.fillStyle = '#c8a038'; g.beginPath(); g.arc(8, 9, 6, 0, 7); g.fill();
    g.fillStyle = '#e0bc50'; g.beginPath(); g.arc(8, 9, 4, 0, 7); g.fill();
    g.fillStyle = '#a88028'; g.beginPath(); g.arc(8, 9, 2, 0, 7); g.fill();
    px(g, 5, 5, '#f0d878', 2, 1);
  },
  'Д': (g) => {
    shade(g, 8, 13, 7, 1.5);
    px(g, 1, 7, '#6a4426', 14, 6); px(g, 2, 6, '#7e5430', 12, 1); px(g, 2, 13, '#4a2e18', 12, 1);
    px(g, 1, 8, '#5a3a20', 14, 1); px(g, 4, 9, '#5a3a20', 8, 1); px(g, 3, 11, '#5a3a20', 9, 1);
    px(g, 0, 7, '#c89a62', 2, 6); px(g, 1, 9, '#a87a44', 1, 2); px(g, 14, 7, '#c89a62', 2, 6); px(g, 14, 9, '#a87a44', 1, 2);
    px(g, 6, 5, '#4a9a3a', 3, 1); px(g, 7, 4, '#6ac04a', 1, 1);
  },
  'Ф': (g) => {
    shade(g, 8, 13, 5, 1);
    for (const [x, y, c] of [[4, 9, '#d84a3a'], [9, 7, '#d84a3a'], [11, 10, '#e8a048']] as [number, number, string][]) {
      px(g, x, y + 2, '#f0e6cc', 2, 3); px(g, x - 1, y, c, 4, 2); px(g, x, y - 1, c, 2, 1);
      px(g, x, y, '#fff', 1, 1);
    }
  },
  'Ц': (g) => {
    for (const [x, y, w, h] of [[3, 9, 4, 3], [8, 7, 5, 4], [10, 12, 3, 2], [2, 13, 3, 2]]) {
      px(g, x, y + h, 'rgba(0,0,0,0.18)', w, 1); px(g, x, y, '#8a8a92', w, h); px(g, x, y, '#b4b4bc', w - 1, 1); px(g, x + w - 1, y + 1, '#6a6a72', 1, h - 1);
    }
  },
  // Route marker: a white concrete post with a red band; passing next to it saves a respawn point (no healing).
  'Щ': (g) => {
    shade(g, 8, 14, 6, 1.4);
    px(g, 5, 3, '#e8e6de', 6, 11); px(g, 5, 3, '#c2beb0', 1, 11); px(g, 10, 3, '#a8a496', 1, 11);
    px(g, 4, 2, '#f4f2ea', 8, 2); px(g, 4, 4, '#a8a496', 8, 1);
    px(g, 5, 6, '#c8302a', 6, 3); px(g, 5, 6, '#e0463a', 6, 1);
    px(g, 7, 10, '#3a4a6a', 2, 1); px(g, 6, 11, '#3a4a6a', 4, 1);
    px(g, 4, 14, '#7a766a', 8, 1);
  },
  'Ш': (g) => {
    shade(g, 8, 14, 6, 1.4);
    px(g, 3, 4, '#7a4a22', 10, 10); px(g, 2, 6, '#7a4a22', 12, 6); px(g, 4, 3, '#94602e', 8, 1);
    px(g, 3, 5, '#4a4a54', 10, 1); px(g, 2, 11, '#4a4a54', 12, 1); px(g, 3, 13, '#4a4a54', 10, 1);
    px(g, 5, 7, '#94602e', 1, 4); px(g, 8, 7, '#94602e', 1, 4); px(g, 11, 7, '#5a3418', 1, 4);
    px(g, 4, 4, '#2a2018', 8, 1);
  },
  'Э': (g) => {
    shade(g, 8, 14, 7, 1.4);
    px(g, 2, 4, '#b88a4e', 12, 10); px(g, 2, 4, '#d8a864', 12, 1); px(g, 2, 13, '#7a5a30', 12, 1);
    px(g, 2, 4, '#7a5a30', 1, 10); px(g, 13, 4, '#7a5a30', 1, 10);
    for (let i = 0; i < 10; i++) { px(g, 3 + i, 5 + i * 0.8 | 0, '#8a6a38', 1, 1); }
    px(g, 3, 8, '#9a7240', 10, 1); px(g, 7, 4, '#7a5a30', 2, 10);
  },
  'Ю': (g, r) => {
    for (const [x, h] of [[3, 9], [6, 12], [9, 10], [12, 11]]) {
      px(g, x, 15 - h, '#5a8a3a', 1, h); px(g, x, 13 - h + 3, '#4a7a2e', 1, 2);
      px(g, x - 1, 15 - h - 3, '#6a3a1e', 3, 4); px(g, x, 15 - h - 3, '#8a5a30', 1, 2);
    }
    px(g, 1, 14, '#4a7a2e', 14, 1);
  },
  'Я': (g) => {
    shade(g, 8, 14, 6, 1);
    for (const [x, y] of [[4, 5], [9, 3], [12, 7]]) {
      px(g, x, y + 3, '#3a8a30', 1, 11 - y); px(g, x - 1, y + 8, '#4aa040', 1, 1);
      px(g, x - 2, y, '#f4c020', 5, 3); px(g, x - 1, y - 1, '#f4c020', 3, 5); px(g, x - 1, y, '#6a4018', 3, 3);
    }
  },
  'И': (g) => {
    shade(g, 8, 14, 6, 1.4);
    for (const [x, y, w, h] of [[5, 8, 6, 6], [2, 5, 5, 5], [9, 2, 5, 6]]) {
      g.fillStyle = '#4a9a4a'; g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 7); g.fill();
      px(g, x + 1, y + 1, '#6ac06a', 2, 1);
      px(g, x + 1, y + 3, '#f0f0c0', 1, 1); px(g, x + 3, y + 2, '#f0f0c0', 1, 1);
    }
    px(g, 11, 2, '#e8486a', 2, 2);
  },
  'Л': (g) => {
    shade(g, 8, 15, 5, 1.2);
    px(g, 4, 7, '#c8c8d0', 8, 8); px(g, 5, 5, '#c8c8d0', 6, 2); px(g, 6, 4, '#c8c8d0', 4, 1);
    px(g, 4, 7, '#e8e8ee', 1, 8); px(g, 11, 7, '#9a9aa6', 1, 8); px(g, 5, 14, '#9a9aa6', 6, 1);
    px(g, 6, 8, '#3a3a44', 4, 1); px(g, 6, 10, '#3a3a44', 4, 1); px(g, 7, 12, '#3a3a44', 2, 1);
  },
  'П': (g, r, f) => {
    shade(g, 8, 14, 6, 1.3);
    px(g, 3, 12, '#6a4426', 10, 2); px(g, 4, 11, '#8a5a30', 8, 1);
    g.fillStyle = '#f08020'; g.beginPath(); g.moveTo(8, 2); g.lineTo(12, 11); g.lineTo(4, 11); g.fill();
    g.fillStyle = '#ffd040'; g.beginPath(); g.moveTo(8, 5); g.lineTo(10.5, 11); g.lineTo(5.5, 11); g.fill();
    px(g, 7, 8, '#fff6b0', 2, 3);
  },
  'Ч': (g) => {
    for (const [x, h, c] of [[3, 11, '#9ab04a'], [6, 13, '#b8c860'], [9, 12, '#9ab04a'], [12, 10, '#b8c860']] as [number, number, string][]) {
      for (let i = 0; i < h; i++) px(g, x + (i > h - 4 ? (x < 8 ? -1 : 1) * ((i - (h - 4)) >> 1) : 0), 15 - i, i % 3 ? c : '#7a9a3a', 1, 1);
      px(g, x - 1, 15 - h, '#e8e0a8', 3, 2); px(g, x, 14 - h, '#e8e0a8', 1, 1);
    }
  },
  'Б': (g) => {
    shade(g, 8, 14, 5, 1.2);
    px(g, 7, 2, '#3a3a46', 2, 11); px(g, 5, 4, '#3a3a46', 6, 1); px(g, 6, 1, '#3a3a46', 4, 2); px(g, 7, 0, '#5a5a68', 2, 1);
    px(g, 3, 10, '#3a3a46', 2, 2); px(g, 11, 10, '#3a3a46', 2, 2); px(g, 4, 12, '#3a3a46', 8, 2); px(g, 3, 9, '#3a3a46', 1, 1); px(g, 12, 9, '#3a3a46', 1, 1);
    px(g, 7, 3, '#6a6a78', 1, 8); px(g, 6, 12, '#6a6a78', 3, 1);
  },
  'Г': (g) => {
    px(g, 1, 3, '#6a4426', 1, 12); px(g, 14, 3, '#6a4426', 1, 12); px(g, 1, 3, '#6a4426', 14, 1);
    for (let y = 4; y < 14; y += 2) for (let x = 2; x < 14; x += 2) { px(g, x, y, '#c8a860', 2, 1); px(g, x + 1, y + 1, '#a88840', 1, 1); }
    px(g, 3, 12, '#4a8ab0', 2, 2); px(g, 9, 11, '#4a8ab0', 2, 3);
  },
  'Ж': (g) => {
    shade(g, 8, 15, 5, 1);
    px(g, 7, 6, '#8a6a3a', 2, 9);
    g.fillStyle = '#e8486a'; g.beginPath(); g.moveTo(1, 7); g.quadraticCurveTo(8, -3, 15, 7); g.lineTo(1, 7); g.fill();
    px(g, 4, 5, '#f4f4f4', 2, 2); px(g, 8, 3, '#f4f4f4', 3, 3); px(g, 12, 5, '#f4f4f4', 2, 2);
    px(g, 1, 7, '#b8284a', 14, 1);
  },
  'З': (g) => {
    shade(g, 8, 14, 7, 1.4);
    px(g, 4, 6, '#d8c8a0', 8, 2); px(g, 5, 8, '#a8885a', 1, 5); px(g, 10, 8, '#a8885a', 1, 5); px(g, 4, 6, '#f0e0b8', 8, 1);
    px(g, 0, 8, '#6a4a2a', 3, 1); px(g, 0, 9, '#6a4a2a', 1, 5); px(g, 2, 9, '#6a4a2a', 1, 5); px(g, 13, 8, '#6a4a2a', 3, 1); px(g, 13, 9, '#6a4a2a', 1, 5); px(g, 15, 9, '#6a4a2a', 1, 5);
    px(g, 7, 4, '#e8e8e8', 2, 2); px(g, 7, 3, '#c83a3a', 2, 1);
  },
  'Й': (g) => {
    shade(g, 8, 14, 6, 1);
    for (const cx of [4, 12]) { g.strokeStyle = '#2a2a34'; g.lineWidth = 1; g.beginPath(); g.arc(cx, 11, 3, 0, 7); g.stroke(); px(g, cx, 11, '#8a8a98', 1, 1); }
    g.fillStyle = '#e0263a'; g.fillRect(4, 8, 5, 1); g.fillRect(8, 6, 1, 3); g.fillRect(8, 8, 4, 1); g.fillRect(4, 8, 1, 3); g.fillRect(11, 8, 1, 3);
    px(g, 7, 5, '#2a2a34', 3, 1); px(g, 11, 6, '#2a2a34', 3, 1); px(g, 12, 7, '#2a2a34', 1, 1);
  },
  'Н': (g) => {
    shade(g, 8, 14, 6, 1.4);
    px(g, 2, 4, '#8a9aa8', 12, 10); px(g, 3, 3, '#a8b8c4', 10, 1); px(g, 2, 4, '#c0ccd6', 2, 10); px(g, 12, 4, '#6a7a88', 2, 10);
    for (const y of [6, 9, 12]) px(g, 2, y, '#5a6a78', 12, 1);
    px(g, 6, 10, '#3a4a58', 4, 4); px(g, 7, 11, '#8a9aa8', 2, 1);
  },
  'Р': (g) => {
    shade(g, 8, 15, 3, 1);
    px(g, 7, 6, '#7a5230', 2, 9); px(g, 7, 6, '#9a6a3a', 1, 9);
    g.fillStyle = '#b88a58'; g.beginPath(); g.ellipse(8, 4, 5, 3.5, 0, 0, 7); g.fill();
    g.fillStyle = '#d8aa78'; g.beginPath(); g.ellipse(7, 3, 3, 1.6, 0, 0, 7); g.fill();
    px(g, 11, 4, '#1a1008', 2, 2); px(g, 4, 6, '#8a6238', 8, 1);
  },
  'С': (g) => {
    shade(g, 8, 14, 4, 1.1);
    px(g, 4, 4, '#4a8a5a', 8, 10); px(g, 3, 3, '#5aa06a', 10, 2); px(g, 4, 4, '#6ab87a', 1, 10);
    for (const x of [6, 8, 10]) px(g, x, 6, '#2a5a3a', 1, 6);
    px(g, 5, 13, '#2a5a3a', 6, 1);
  },
  'Ь': (g) => {
    shade(g, 8, 14, 6, 1.2);
    g.fillStyle = '#2f9a4a'; g.beginPath(); g.arc(8, 5, 5, 0, 7); g.fill(); g.fillStyle = '#4ab860'; g.beginPath(); g.arc(7, 4, 3, 0, 7); g.fill();
    px(g, 4, 3, '#e84a6a', 2, 2); px(g, 10, 5, '#f4c030', 2, 2); px(g, 7, 7, '#f4f4f4', 2, 1);
    px(g, 4, 9, '#c8643a', 8, 5); px(g, 3, 9, '#d8744a', 10, 2); px(g, 4, 9, '#e89060', 8, 1); px(g, 5, 13, '#a8482a', 6, 1);
  },
  'א': (g) => {
    shade(g, 8, 14, 7, 1.3);
    px(g, 2, 6, '#c9a53a', 12, 8); px(g, 3, 4, '#d8b848', 10, 3); px(g, 2, 6, '#e6c95a', 12, 1);
    for (const x of [4, 7, 10]) px(g, x, 5, '#a8842a', 1, 9);
    px(g, 2, 9, '#8a6a22', 12, 1); px(g, 2, 12, '#8a6a22', 12, 1);
  },
  'ב': (g) => {
    shade(g, 8, 14, 7, 1.3);
    px(g, 1, 7, '#7a5230', 14, 4); px(g, 1, 7, '#9a6c40', 14, 1); px(g, 2, 5, '#7a5230', 1, 2); px(g, 13, 5, '#7a5230', 1, 2);
    g.fillStyle = '#3a2a1a'; g.beginPath(); g.arc(5, 12, 3, 0, 7); g.fill(); g.beginPath(); g.arc(11, 12, 3, 0, 7); g.fill();
    g.fillStyle = '#a88858'; g.beginPath(); g.arc(5, 12, 1, 0, 7); g.fill(); g.beginPath(); g.arc(11, 12, 1, 0, 7); g.fill();
    px(g, 3, 3, '#d8b848', 10, 3);
  },
  'ג': (g) => {
    shade(g, 8, 14, 4, 1);
    px(g, 7, 6, '#6a4a2a', 2, 9); px(g, 2, 7, '#6a4a2a', 12, 1);
    px(g, 5, 2, '#d8b070', 6, 5); px(g, 4, 1, '#6a4a2a', 8, 2); px(g, 6, 3, '#1a1a1a', 1, 1); px(g, 9, 3, '#1a1a1a', 1, 1);
    px(g, 4, 8, '#a83a3a', 3, 4); px(g, 9, 8, '#a83a3a', 3, 4); px(g, 7, 7, '#3a5aa8', 2, 5);
  },
  'ד': (g) => {
    shade(g, 8, 14, 7, 1.2);
    px(g, 2, 8, '#8a5a2e', 12, 2); px(g, 2, 5, '#9a6a38', 12, 2); px(g, 2, 5, '#b88650', 12, 1);
    px(g, 3, 10, '#4a3018', 2, 4); px(g, 11, 10, '#4a3018', 2, 4); px(g, 3, 7, '#4a3018', 1, 3); px(g, 12, 7, '#4a3018', 1, 3);
  },
  'ה': (g) => {
    shade(g, 8, 14, 7, 1.3);
    for (const [x, y] of [[2, 8], [9, 8], [5, 3]]) { px(g, x, y, '#e8d05a', 5, 5); px(g, x, y, '#f4e27a', 5, 1); px(g, x, y + 2, '#8a6a22', 5, 1); px(g, x + 1, y + 3, '#2a1a0a', 3, 1); }
    px(g, 2, 13, '#6a4a2a', 3, 1); px(g, 9, 13, '#6a4a2a', 3, 1);
  },
  'ו': (g) => {
    shade(g, 8, 14, 6, 1.3);
    g.fillStyle = '#8a8a90'; g.beginPath(); g.ellipse(8, 9, 6, 5, 0, 0, 7); g.fill();
    g.fillStyle = '#a8a8b0'; g.beginPath(); g.ellipse(7, 7, 4, 3, 0, 0, 7); g.fill();
    px(g, 4, 5, '#4ab860', 4, 2); px(g, 9, 7, '#3a9a50', 3, 2); px(g, 5, 11, '#4ab860', 3, 1);
  },
  'ז': (g) => {
    g.fillStyle = 'rgba(70,120,170,0.75)'; g.beginPath(); g.ellipse(8, 9, 6, 3.2, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(170,210,240,0.7)'; g.beginPath(); g.ellipse(7, 8, 3, 1.2, 0, 0, 7); g.fill();
  },
  'ח': (g) => {
    shade(g, 8, 14, 5, 1);
    px(g, 7, 8, '#6a4a2a', 2, 7); px(g, 2, 3, '#8a5a2e', 12, 6); px(g, 2, 3, '#b88650', 12, 1);
    px(g, 4, 5, '#f4f0e0', 8, 1); px(g, 4, 7, '#f4f0e0', 6, 1);
  },
  'Ъ': (g) => {
    shade(g, 8, 14, 7, 1.3);
    px(g, 1, 8, '#8a8a94', 14, 5); px(g, 1, 7, '#b8b8c2', 14, 1); px(g, 1, 13, '#5a5a64', 14, 1);
    px(g, 2, 8, '#4a8ab0', 12, 3); px(g, 3, 8, '#7ab8e0', 4, 1);
    px(g, 1, 8, '#5a5a64', 1, 5); px(g, 14, 8, '#5a5a64', 1, 5);
  },
  'Π': (g) => {
    shade(g, 8, 15, 3, 1);
    px(g, 7, 8, '#6a4020', 2, 7); px(g, 4, 3, '#c83a3a', 8, 5); px(g, 5, 4, '#e86a6a', 6, 1); px(g, 10, 5, '#f2e05c', 1, 3);
  },
  'μ': (g) => {
    px(g, 0, 11, '#7a7a82', T, 5);
    g.fillStyle = '#8c8c96'; g.beginPath(); g.moveTo(0, 14); g.lineTo(5, 3); g.lineTo(9, 9); g.lineTo(12, 5); g.lineTo(16, 14); g.fill();
    g.fillStyle = '#b4b4be'; g.beginPath(); g.moveTo(5, 3); g.lineTo(9, 9); g.lineTo(6, 9); g.fill();
    px(g, 4, 4, '#f2f2f8', 2, 1); px(g, 11, 6, '#f2f2f8', 2, 1);
    px(g, 0, 14, '#5e5e66', T, 2);
  },
  'ρ': (g) => {
    px(g, 0, 6, '#9a9488', T, 8); px(g, 0, 6, '#b4aea2', T, 2); px(g, 0, 13, '#6e695f', T, 1);
    for (let x = 0; x < T; x += 5) px(g, x, 8, '#7e786c', 1, 5);
    px(g, 3, 10, '#7e786c', 4, 1); px(g, 9, 11, '#7e786c', 5, 1);
  },
  'τ': (g) => {
    shade(g, 8, 14, 6, 1.4);
    for (const [x, y] of [[2, 9], [7, 9], [4, 4], [9, 4]]) { px(g, x, y, '#8a5a30', 5, 5); px(g, x + 1, y + 1, '#c89a5a', 3, 3); px(g, x + 2, y + 2, '#8a5a30', 1, 1); }
  },
  'β': (g) => {
    shade(g, 8, 13, 7, 1.5);
    g.fillStyle = '#c84a3a'; g.beginPath(); g.moveTo(1, 7); g.lineTo(15, 7); g.lineTo(12, 13); g.lineTo(4, 13); g.fill();
    px(g, 1, 6, '#f2f2f2', 14, 1); px(g, 4, 9, '#2a6ab0', 8, 1); px(g, 7, 1, '#6a4020', 1, 6); px(g, 8, 2, '#f2e6c8', 4, 4);
  },
  'γ': (g) => {
    px(g, 1, 3, '#2a5a9a', 14, 11); px(g, 1, 3, '#4a7aba', 14, 1);
    for (let x = 3; x < 15; x += 3) px(g, x, 4, '#1e4a82', 1, 9);
    px(g, 1, 13, '#1a3a6a', 14, 1);
  },
  'ψ': (g) => {
    px(g, 1, 2, '#6a4020', 1, 13); px(g, 14, 2, '#6a4020', 1, 13); px(g, 1, 3, '#cfcfd6', 14, 1);
    px(g, 3, 4, '#f2f2f8', 4, 5); px(g, 9, 4, '#e86a6a', 4, 6); px(g, 4, 5, '#d8d8e8', 1, 3);
  },
  // ---- Fiesta de la Patria Gaucha
  'ϐ': (g) => { // a string of little flags across the tile, sagging in the middle
    const sag = [2, 2, 3, 3, 3, 4, 4, 4, 4, 4, 4, 3, 3, 3, 2, 2];
    for (let x = 0; x < T; x++) px(g, x, sag[x], '#3a2a1a');
    const cols = ['#5aa8e8', '#f4f4f4', '#e0263a', '#f2c02a'];
    for (let i = 0; i < 4; i++) {
      const x0 = i * 4, y0 = sag[x0] + 1;
      px(g, x0, y0, '#2a1a10', 4, 1);
      px(g, x0, y0 + 1, cols[i], 3, 1); px(g, x0, y0 + 2, cols[i], 3, 1); px(g, x0 + 1, y0 + 3, cols[i], 1, 1);
      px(g, x0 + 2, y0 + 1, 'rgba(0,0,0,0.18)', 1, 2);
    }
  },
  'ϑ': (g) => { // the pole that holds the string of flags, with a little Uruguayan flag on top
    shade(g, 8, 14, 3, 1);
    px(g, 7, 2, '#2a1a10', 3, 13); px(g, 8, 2, '#8a5a2e', 1, 13); px(g, 7, 2, '#b88650', 1, 13);
    px(g, 10, 1, '#2a1a10', 6, 6); px(g, 11, 2, '#f4f4f4', 4, 4); px(g, 11, 3, '#5aa8e8', 4, 1); px(g, 11, 5, '#5aa8e8', 4, 1); px(g, 11, 2, '#f2c02a', 1, 1);
    px(g, 0, 3, '#3a2a1a', 7, 1); px(g, 10, 7, '#3a2a1a', 6, 1);
  },
  'ϒ': (g) => fairStall(g, '#e0263a', '#a8182a'),
  'ϓ': (g) => fairStall(g, '#5aa8e8', '#2a6aae'),
  'ϔ': (g) => { // wooden stage: planks on top, a skirt in the national colours at the front
    px(g, 0, 2, '#2a1a10', T, 13);
    px(g, 0, 3, '#b88650', T, 6); for (let x = 1; x < T; x += 4) px(g, x, 3, '#8a5a2e', 1, 6); px(g, 0, 3, '#d8a868', T, 1);
    px(g, 0, 9, '#f4f4f4', T, 5); for (let x = 0; x < T; x += 4) px(g, x, 9, '#5aa8e8', 2, 5);
    px(g, 0, 14, '#2a1a10', T, 1); px(g, 0, 9, '#2a1a10', T, 1);
  },
  'ϕ': (g) => sortijaPost(g, 1),
  'Ϸ': (g) => sortijaPost(g, -1),
  'ϖ': (g) => { // the crossbar with the ring (sortija) hanging from a ribbon
    px(g, 0, 1, '#2a1a10', T, 3); px(g, 0, 2, '#9a6c40', T, 1);
    px(g, 8, 4, '#e0263a', 1, 4);
    g.strokeStyle = '#2a1a10'; g.lineWidth = 2; g.beginPath(); g.arc(8.5, 10, 2.4, 0, 7); g.stroke();
    g.strokeStyle = '#f2c02a'; g.lineWidth = 1; g.beginPath(); g.arc(8.5, 10, 2.4, 0, 7); g.stroke();
    px(g, 6, 8, '#fff4b0', 1, 1);
  },
};
/** A tall post of the sortija arch; the crossbar starts at the post and runs towards the middle (side 1: to the right). */
function sortijaPost(g, side) {
  shade(g, 8, 14, 3, 1);
  px(g, 6, 1, '#2a1a10', 4, 14); px(g, 7, 1, '#8a5a2e', 2, 14); px(g, 7, 1, '#b88650', 1, 14);
  const x0 = side > 0 ? 6 : 0, w = side > 0 ? T - 6 : 10;
  px(g, x0, 1, '#2a1a10', w, 3); px(g, x0, 2, '#9a6c40', w, 1);
  px(g, 5, 4, '#e0263a', 1, 4); px(g, 10, 4, '#5aa8e8', 1, 4);
}
/** A fair stall: striped awning on two posts over a wooden counter with goods. */
function fairStall(g, a, dark) {
  shade(g, 8, 15, 7, 1.2);
  px(g, 1, 4, '#2a1a10', 2, 11); px(g, 13, 4, '#2a1a10', 2, 11); px(g, 2, 4, '#8a5a2e', 1, 11); px(g, 13, 4, '#8a5a2e', 1, 11);
  px(g, 0, 1, '#2a1a10', T, 5);
  for (let x = 1; x < T - 1; x += 2) px(g, x, 2, (x >> 1) % 2 ? '#f4f4f4' : a, 2, 3);
  for (let x = 1; x < T - 1; x += 3) px(g, x, 5, dark, 2, 1);
  px(g, 1, 9, '#2a1a10', 14, 6); px(g, 2, 10, '#b88650', 12, 4); px(g, 2, 10, '#d8a868', 12, 1);
  px(g, 3, 8, '#c8802a', 2, 2); px(g, 6, 8, '#f2c02a', 2, 2); px(g, 9, 8, '#e8d8b0', 2, 2); px(g, 12, 8, '#c8802a', 1, 2);
}
// Ground variants: what '.' looks like on each kind of map (and the plain tiles that belong to it).
const dryGrass = (g, r) => speckle(g, r, '#c8b868', ['#b8a858', '#d8c878', '#a89a4c'], 16);
const sandGround = (g, r) => speckle(g, r, '#f0dca0', ['#e4cc8a', '#f8e8b4', '#d8bc78'], 12);
const redGround = (g, r) => speckle(g, r, '#b8684a', ['#a85a3e', '#c87858', '#985034'], 16);
const stoneGround = (g, r) => speckle(g, r, '#9a9a8c', ['#8a8a7c', '#aaaa9c', '#7a7a6e'], 16);
const GROUND_DRAW = {
  'ζ': dryGrass,
  'ß': (g, r) => { sandGround(g, r); for (let i = 0; i < 3; i++) { const x = r.int(2, 12), y = r.int(4, 12); px(g, x, y, '#6a9a3a', 1, 3); px(g, x + 1, y + 1, '#7aaa4a', 1, 2); px(g, x - 1, y + 1, '#7aaa4a', 1, 2); } },
  'η': redGround,
  'ν': (g, r) => { stoneGround(g, r); for (let i = 0; i < 4; i++) { const x = r.int(1, 12), y = r.int(1, 12); px(g, x, y, '#6a6a60', 3, 2); px(g, x, y, '#b8b8aa', 2, 1); } },
};

export const THEMES = {
  poli: POLI_T, gym_agua: GYM_AGUA, gym_elec: GYM_ELEC, gym_roca: GYM_ROCA,
  // ground themes: the map's '.' changes and everything drawn on grass follows it
  arena: { '.': sandGround }, seca: { '.': dryGrass }, colorada: { '.': redGround }, sierra: { '.': stoneGround },
};
Object.assign(DRAW, GROUND_DRAW);

// ---------------------------------------------------------------- house interiors
// Floors, walls and furniture for houses, shops and clinics. Furniture is drawn over `floorUnder` and wall
// decorations over `wallUnder`, so a room theme (see roomTheme) only changes the floor and the wallpaper and every
// piece of furniture follows it. All pieces keep the bold outline and bright colours of the outdoor tiles.
const SHADOW = 'rgba(35,22,46,0.22)';
function planks(g, base: string, li: string, dk: string) {
  px(g, 0, 0, base, T, T);
  for (let y = 0; y < T; y += 4) {
    px(g, 0, y, li, T, 1); px(g, 0, y + 3, dk, T, 1);
    const j = (y >> 2) % 2 ? 5 : 13;
    px(g, j, y, dk, 1, 3);
    px(g, (j + 6) % T, y + 1, mix(base, dk), 3, 1);
  }
}
/** Patterned cement tile, as in old Uruguayan houses: a rosette in the middle and quarter discs that join at the corners. */
function baldosa(g, cream: string, red: string, green: string, grout: string) {
  px(g, 0, 0, cream, T, T);
  for (const [cx, cy] of [[0, 0], [16, 0], [0, 16], [16, 16]]) blob(g, cx, cy, 3, 3, green);
  blob(g, 8, 8, 3.5, 3.5, red); blob(g, 8, 8, 1.6, 1.6, cream);
  px(g, 0, 15, grout, T, 1); px(g, 15, 0, grout, 1, T);
}
function checker(g, a: string, b: string, aLi: string, bLi: string) {
  for (let y = 0; y < T; y += 8) for (let x = 0; x < T; x += 8) {
    const odd = ((x + y) >> 3) % 2;
    px(g, x, y, odd ? b : a, 8, 8); px(g, x, y, odd ? bLi : aLi, 8, 1);
  }
}
function parquet(g, base: string, li: string, dk: string) {
  px(g, 0, 0, base, T, T);
  for (let by = 0; by < 2; by++) for (let bx = 0; bx < 2; bx++) {
    const x0 = bx * 8, y0 = by * 8;
    for (let k = 0; k < 8; k += 2) { if ((bx + by) % 2) px(g, x0, y0 + k, li, 8, 1); else px(g, x0 + k, y0, li, 1, 8); }
    px(g, x0, y0 + 7, dk, 8, 1); px(g, x0 + 7, y0, dk, 1, 8);
  }
}
type WallPal = { paper: string; motif: (g) => void; crown: string; crownDk: string; wain: string; wainLi: string; wainDk: string };
/** Wallpaper over a wooden or painted wainscot, with a moulding at the top and a dark skirting board. */
function wallpaper(g, p: WallPal) {
  px(g, 0, 0, p.paper, T, 11);
  p.motif(g);
  px(g, 0, 0, p.crown, T, 2); px(g, 0, 2, p.crownDk, T, 1);
  px(g, 0, 10, p.wainDk, T, 1);
  px(g, 0, 11, p.wain, T, 4); px(g, 0, 11, p.wainLi, T, 1);
  for (const x of [3, 11]) { px(g, x, 12, p.wainDk, 1, 2); px(g, x + 1, 12, p.wainLi, 1, 2); }
  px(g, 0, 14, p.wainDk, T, 1); px(g, 0, 15, OUTLINE, T, 1);
}
const flowers = (col: string, dot: string) => (g) => {
  for (const [x, y] of [[3, 5], [11, 8]]) { px(g, x, y - 1, col); px(g, x - 1, y, col); px(g, x + 1, y, col); px(g, x, y + 1, col); px(g, x, y, dot); }
};
const stripes = (col: string, li: string) => (g) => { for (let x = 1; x < T; x += 4) { px(g, x, 3, col, 1, 7); px(g, x + 1, 3, li, 1, 7); } };
const diamonds = (col: string) => (g) => { for (const [x, y] of [[4, 5], [12, 8]]) { px(g, x, y - 1, col); px(g, x - 1, y, col, 3, 1); px(g, x, y + 1, col); } };
const leaves = (col: string, dk: string) => (g) => { for (const [x, y] of [[2, 4], [10, 7]]) { px(g, x, y, col, 2, 1); px(g, x + 1, y + 1, col, 2, 1); px(g, x + 3, y + 2, dk); } };
const tiles2 = (col: string) => (g) => { for (let x = 0; x < T; x += 4) px(g, x, 3, col, 1, 7); px(g, 0, 6, col, T, 1); };

/** Floor and wall of each room look. 'a' is the default one (rooms without a theme). */
const ROOM_PAL: Record<string, { floor: (g) => void; wall: (g) => void; name: string }> = {
  a: { name: 'Casa (crema)', floor: (g) => planks(g, '#d69a5a', '#eab676', '#a86c36'), wall: (g) => wallpaper(g, { paper: '#f7e7c4', motif: flowers('#eab27a', '#d0703a'), crown: '#fff6e0', crownDk: '#c8a878', wain: '#8a5430', wainLi: '#b07444', wainDk: '#5e3418' }) },
  b: { name: 'Casa (celeste)', floor: (g) => planks(g, '#a8683c', '#c4844e', '#7a4424'), wall: (g) => wallpaper(g, { paper: '#cfe6f2', motif: stripes('#b4d4e8', '#e6f4fa'), crown: '#ffffff', crownDk: '#9ab8cc', wain: '#f2f2ee', wainLi: '#ffffff', wainDk: '#a8aeb8' }) },
  c: { name: 'Casa (baldosas)', floor: (g) => baldosa(g, '#f2e6cc', '#d49a84', '#9cc4a4', '#ddcca8'), wall: (g) => wallpaper(g, { paper: '#f4d6cc', motif: diamonds('#e0a89a'), crown: '#fff0ea', crownDk: '#c89a8c', wain: '#7a2a34', wainLi: '#a84450', wainDk: '#4e1820' }) },
  d: { name: 'Casa (verde)', floor: (g) => parquet(g, '#c88a50', '#e0a668', '#94602e'), wall: (g) => wallpaper(g, { paper: '#d4ecdc', motif: leaves('#9ccaa8', '#6aa07a'), crown: '#f4fff6', crownDk: '#90b49a', wain: '#3e7a5a', wainLi: '#5a9a76', wainDk: '#24503a' }) },
  almacen: { name: 'Almacén', floor: (g) => checker(g, '#f6eedc', '#d6c8ae', '#ffffff', '#e4d8c0'), wall: (g) => wallpaper(g, { paper: '#f6eed6', motif: tiles2('#e6dcbc'), crown: '#ffffff', crownDk: '#c8b890', wain: '#3f9468', wainLi: '#6ac492', wainDk: '#246a44' }) },
};
const floorUnder = (g) => (GROUND ? GROUND(g, new Rng(1)) : ROOM_PAL.a.floor(g));
const wallUnder = (g) => (WALLP ?? ROOM_PAL.a.wall)(g);
/** A room theme: its own floor and wallpaper; furniture is drawn over them (hidden `floor` and `wall` painters). */
function roomTheme(set: Record<string, any>, floor, wall) {
  Object.defineProperty(set, 'floor', { value: floor, enumerable: false });
  Object.defineProperty(set, 'wall', { value: wall, enumerable: false });
  return set;
}
/** The room looks a house can get (picked per house in map-kit.ts). */
export const HOUSE_THEMES = ['casa_b', 'casa_c', 'casa_d'];
for (const k of ['b', 'c', 'd', 'almacen']) {
  const p = ROOM_PAL[k];
  (THEMES as any)[k === 'almacen' ? k : `casa_${k}`] = roomTheme({ i: p.floor, x: p.wall }, p.floor, p.wall);
}
roomTheme(THEMES.poli, clinicFloor, clinicWall);
export const ROOM_THEME_NAMES = Object.fromEntries(['b', 'c', 'd', 'almacen'].map((k) => [k === 'almacen' ? k : `casa_${k}`, ROOM_PAL[k].name]));

function sofaHalf(g, right: boolean) {
  floorUnder(g);
  g.save();
  if (right) { g.translate(T, 0); g.scale(-1, 1); }
  const [body, li, dk, back] = ['#3f7a5a', '#62a07c', '#2a5640', '#4e8a68'];
  px(g, 1, 14, SHADOW, 15, 1);
  px(g, 1, 2, OUTLINE, 15, 12);
  px(g, 2, 3, back, 14, 5); px(g, 2, 3, li, 14, 1); px(g, 2, 7, dk, 14, 1);
  px(g, 2, 8, body, 14, 4); px(g, 2, 8, li, 14, 1); px(g, 2, 12, dk, 14, 1);
  px(g, 15, 8, dk, 1, 4); // seam between the two seat cushions
  px(g, 1, 5, OUTLINE, 4, 9); px(g, 2, 6, body, 2, 7); px(g, 2, 6, li, 2, 1); px(g, 2, 12, dk, 2, 1);
  px(g, 3, 14, '#4a2a14', 2, 1);
  g.restore();
  if (!right) { px(g, 6, 4, OUTLINE, 5, 5); px(g, 7, 5, '#f2c02a', 3, 3); px(g, 7, 5, '#fff2a0', 3, 1); }
}
function rugHalf(g, right: boolean) {
  floorUnder(g);
  g.save();
  if (right) { g.translate(T, 0); g.scale(-1, 1); }
  for (let y = 0; y < T; y += 2) px(g, 0, y, '#efe0c4', 2, 1); // fringe
  px(g, 2, 0, '#9a2a3a', 14, T);
  px(g, 3, 0, '#f2c02a', 1, T); px(g, 5, 0, '#efe0c4', 1, T);
  for (let y = 0; y < T; y += 8) {
    px(g, 7, y + 1, '#c84a4a', 5, 1); px(g, 7, y + 6, '#c84a4a', 5, 1);
    for (let k = 0; k < 4; k++) px(g, 15 - k, y + 1 + k, '#efe0c4', k + 1, 1), px(g, 15 - k, y + 6 - k, '#efe0c4', k + 1, 1);
    px(g, 14, y + 3, '#f2c02a', 2, 2);
  }
  g.restore();
}
function tableTop(g) {
  floorUnder(g);
  px(g, 0, 13, SHADOW, T, 1);
  px(g, 0, 3, OUTLINE, T, 1);
  px(g, 0, 4, '#c4864c', T, 6); px(g, 0, 4, '#e0a868', T, 1);
  for (const [x, y] of [[2, 6], [9, 8], [12, 5]]) px(g, x, y, '#a86c38', 3, 1);
  px(g, 0, 10, '#8a5430', T, 2); px(g, 0, 12, OUTLINE, T, 1);
  for (const x of [2, 12]) { px(g, x, 13, OUTLINE, 3, 3); px(g, x + 1, 13, '#6a3a1c', 1, 2); }
}
function counterTop(g) {
  floorUnder(g);
  px(g, 0, 15, SHADOW, T, 1);
  px(g, 0, 2, OUTLINE, T, 13);
  px(g, 0, 3, '#d8a868', T, 3); px(g, 0, 3, '#f0c890', T, 1);
  px(g, 0, 7, '#9a5a30', T, 7);
  for (const x of [2, 9]) { px(g, x, 8, '#b07444', 5, 5); px(g, x, 8, '#c88a50', 5, 1); px(g, x, 12, '#7a4424', 5, 1); }
}
const BOOKS = ['#d8463a', '#3f86e0', '#f2c02a', '#4aae3c', '#8a4ad8', '#ff8a3a', '#efe0c4'];

Object.assign(DRAW, {
  i: (g) => floorUnder(g),
  x: (g) => wallUnder(g),
  X: (g) => {
    wallUnder(g);
    px(g, 2, 2, OUTLINE, 12, 9);
    px(g, 3, 3, '#7ac8f0', 10, 7); px(g, 3, 3, '#b8e6fa', 10, 2);
    px(g, 4, 4, '#ffffff', 3, 1); px(g, 10, 5, '#ffffff', 2, 1);
    px(g, 3, 8, '#6ab84a', 10, 2); px(g, 3, 8, '#8ad86a', 10, 1);
    px(g, 8, 3, '#f4f0e6', 1, 7); px(g, 3, 6, '#f4f0e6', 10, 1);
    px(g, 1, 1, '#6a3a1c', 14, 1); // curtain rod
    for (const x of [2, 11]) { // curtains tied back halfway down
      px(g, x, 2, '#d8463a', 3, 5); px(g, x + (x < 8 ? 0 : 1), 7, '#d8463a', 2, 3);
      px(g, x + 1, 2, '#a82a26', 1, 5); px(g, x, 2, '#f07a64', 3, 1); px(g, x, 7, '#f2c02a', 3, 1);
    }
    px(g, 1, 10, OUTLINE, 14, 1); px(g, 2, 10, '#fff6e0', 12, 1); // sill
  },
  m: (g) => {
    floorUnder(g);
    px(g, 0, 3, OUTLINE, T, 10);
    px(g, 0, 4, '#b88a4a', T, 8);
    px(g, 0, 5, '#8a5a2a', T, 1); px(g, 0, 10, '#8a5a2a', T, 1);
    for (let x = 1; x < T; x += 3) px(g, x, 7, '#d8aa6a', 1, 2);
  },
  B: (g) => {
    floorUnder(g);
    px(g, 1, 15, SHADOW, 14, 1);
    px(g, 1, 0, OUTLINE, 14, 15); px(g, 2, 1, '#6a3a1c', 12, 13); px(g, 2, 1, '#a86c38', 12, 1);
    let k = 0;
    for (const sy of [2, 7, 11]) {
      for (let x = 3; x < 13; k++) {
        const w = k % 3 === 1 ? 2 : 1, h = 3 + ((k * 7) % 3 === 0 ? 0 : 1) - (sy === 11 ? 1 : 0);
        px(g, x, sy + (4 - h), BOOKS[k % BOOKS.length], w, h); px(g, x, sy + (4 - h), 'rgba(255,255,255,0.35)', 1, 1);
        x += w + (k % 5 === 4 ? 1 : 0);
      }
      px(g, 2, sy + 4, '#a86c38', 12, 1);
    }
  },
  T: tableTop,
  'Թ': (g) => {
    tableTop(g);
    blob(g, 4.5, 6.5, 2.4, 2.4, OUTLINE); blob(g, 4.5, 6.5, 1.5, 1.5, '#8a5a2a'); px(g, 4, 5, '#6aa83a', 2, 1); // mate
    px(g, 5, 2, '#a8a8b8', 1, 4); px(g, 5, 2, '#e8e8f0', 1, 1); // bombilla
    px(g, 9, 0, OUTLINE, 4, 10); px(g, 10, 2, '#c8ccd4', 2, 7); px(g, 10, 2, '#ffffff', 1, 5); px(g, 10, 1, '#2f6a4a', 2, 1); // termo
    blob(g, 13.5, 7.5, 2, 1.4, OUTLINE); blob(g, 13.5, 7.5, 1.2, 0.8, '#ffffff'); px(g, 13, 7, '#e0a040', 2, 1); // bizcochos
  },
  'Ը': (g) => {
    floorUnder(g);
    px(g, 3, 15, SHADOW, 10, 1);
    px(g, 4, 1, OUTLINE, 8, 7); px(g, 5, 2, '#a86c38', 6, 5); px(g, 5, 2, '#c88a50', 6, 1); px(g, 7, 3, '#7a4a24', 2, 4);
    px(g, 3, 8, OUTLINE, 10, 5); px(g, 4, 9, '#c8463a', 8, 2); px(g, 4, 9, '#f07a64', 8, 1); px(g, 4, 11, '#7a4a24', 8, 1);
    px(g, 4, 13, OUTLINE, 2, 2); px(g, 10, 13, OUTLINE, 2, 2);
  },
  'Ա': (g) => sofaHalf(g, false),
  'Բ': (g) => sofaHalf(g, true),
  'Ժ': (g) => rugHalf(g, false),
  'Ի': (g) => rugHalf(g, true),
  'Գ': (g) => {
    floorUnder(g);
    px(g, 1, 15, SHADOW, 14, 1);
    px(g, 1, 2, OUTLINE, 14, 13); px(g, 2, 3, '#f2f2ee', 12, 11); px(g, 2, 13, '#c8c8c4', 12, 1);
    px(g, 2, 3, '#3a3a44', 12, 4);
    blob(g, 5, 5, 2, 1.4, '#1a1a22'); px(g, 4, 5, '#ff7a2a', 2, 1);
    blob(g, 10.5, 4, 2.8, 2.6, OUTLINE); blob(g, 10.5, 4, 1.9, 1.7, '#c8ccd4'); px(g, 9, 3, '#ffffff', 2, 1); // pava
    px(g, 13, 3, OUTLINE, 2, 1); px(g, 9, 1, OUTLINE, 4, 1); px(g, 9, 1, OUTLINE, 1, 2); px(g, 12, 1, OUTLINE, 1, 2);
    for (const x of [3, 6, 9, 12]) px(g, x, 7, OUTLINE, 1, 1);
    px(g, 3, 8, OUTLINE, 10, 5); px(g, 4, 9, '#3a3a44', 8, 3); px(g, 4, 9, '#6a6a7a', 8, 1); px(g, 5, 10, '#ff9a4a', 2, 1);
  },
  'Դ': (g) => {
    floorUnder(g);
    px(g, 0, 15, SHADOW, T, 1);
    px(g, 0, 2, OUTLINE, T, 13);
    px(g, 0, 3, '#e8e8e4', T, 3); px(g, 0, 3, '#ffffff', T, 1);
    px(g, 3, 3, OUTLINE, 9, 3); px(g, 4, 4, '#a8b8c4', 7, 1); px(g, 4, 4, '#d8e6ee', 2, 1);
    px(g, 7, 0, '#c8ccd4', 1, 3); px(g, 7, 0, '#c8ccd4', 3, 1); px(g, 9, 0, '#8a94a4', 1, 2);
    px(g, 0, 6, OUTLINE, T, 1);
    px(g, 0, 7, '#b07444', T, 7); px(g, 0, 7, '#c88a50', T, 1); px(g, 7, 7, OUTLINE, 1, 7);
    px(g, 5, 10, '#f2c02a', 1, 1); px(g, 9, 10, '#f2c02a', 1, 1);
  },
  'Ե': (g) => {
    floorUnder(g);
    px(g, 2, 15, SHADOW, 12, 1);
    px(g, 2, 0, OUTLINE, 12, 15); px(g, 3, 1, '#f4f6f8', 10, 13); px(g, 3, 1, '#ffffff', 10, 1); px(g, 12, 1, '#c8d0d8', 1, 13);
    px(g, 3, 5, OUTLINE, 10, 1);
    px(g, 4, 2, '#8a94a4', 1, 2); px(g, 4, 7, '#8a94a4', 1, 4);
    px(g, 8, 8, '#e0263a', 2, 2); px(g, 10, 10, '#3f86e0', 1, 2); px(g, 7, 11, '#f2c02a', 2, 1); px(g, 9, 2, '#4aae3c', 2, 1);
  },
  'Զ': (g) => {
    floorUnder(g);
    px(g, 1, 15, SHADOW, 14, 1);
    px(g, 1, 0, OUTLINE, 14, 15); px(g, 2, 1, '#9a5a30', 12, 13); px(g, 2, 1, '#c07a44', 12, 1); px(g, 2, 2, '#6a3a1c', 12, 1);
    px(g, 7, 3, OUTLINE, 2, 11);
    for (const x of [3, 9]) { px(g, x, 4, '#b06a3a', 4, 8); px(g, x, 4, '#c88a50', 4, 1); px(g, x, 11, '#7a4424', 4, 1); }
    px(g, 6, 8, '#f2c02a', 1, 1); px(g, 9, 8, '#f2c02a', 1, 1);
  },
  'Է': (g, _r, f = 0) => {
    floorUnder(g);
    px(g, 3, 15, 'rgba(255,140,40,0.3)', 10, 1);
    px(g, 6, 0, OUTLINE, 4, 5); px(g, 7, 0, '#4a4a56', 2, 5); px(g, 7, 0, '#6a6a7a', 1, 5);
    px(g, 2, 4, OUTLINE, 12, 11); px(g, 3, 5, '#2e2e38', 10, 9); px(g, 3, 5, '#5a5a66', 10, 1);
    px(g, 4, 7, OUTLINE, 8, 5); px(g, 5, 8, '#3a1a10', 6, 3);
    for (let k = 0; k < 3; k++) {
      const h = [2, 3, 1, 3][(f + k) % 4];
      px(g, 5 + k * 2, 11 - h, '#ff8a2a', 2, h); px(g, 5 + k * 2, 11 - h, '#ffe44a', 1, 1);
    }
    px(g, 5, 10, '#6a3a1c', 6, 1);
    px(g, 3, 14, OUTLINE, 2, 1); px(g, 11, 14, OUTLINE, 2, 1);
  },
  'Կ': (g) => {
    floorUnder(g);
    px(g, 2, 15, SHADOW, 12, 1);
    px(g, 3, 1, OUTLINE, 10, 8); px(g, 4, 2, '#8a5430', 8, 6); px(g, 4, 2, '#b07444', 8, 1);
    px(g, 5, 3, '#e8d8b0', 3, 4); px(g, 5, 4, '#c8b890', 3, 1); px(g, 5, 6, '#c8b890', 3, 1);
    px(g, 9, 3, '#fff6c8', 2, 2); px(g, 9, 3, '#e0263a', 1, 1); px(g, 9, 6, '#2a1a10', 1, 1); px(g, 10, 6, '#2a1a10', 1, 1);
    px(g, 1, 9, OUTLINE, 14, 3); px(g, 2, 10, '#c4864c', 12, 1);
    px(g, 2, 12, OUTLINE, 2, 4); px(g, 12, 12, OUTLINE, 2, 4);
  },
  'Ղ': (g) => {
    floorUnder(g);
    px(g, 5, 15, SHADOW, 6, 1);
    px(g, 5, 14, OUTLINE, 6, 1);
    px(g, 7, 7, OUTLINE, 2, 7); px(g, 7, 7, '#c8a040', 1, 7);
    px(g, 4, 1, OUTLINE, 8, 3); px(g, 3, 3, OUTLINE, 10, 4); px(g, 5, 2, '#f6e2a0', 6, 1); px(g, 4, 3, '#f6e2a0', 8, 3); px(g, 4, 3, '#fff6d0', 8, 1); px(g, 4, 5, '#d8b860', 8, 1);
  },
  'Ճ': (g) => {
    floorUnder(g);
    px(g, 1, 15, SHADOW, 14, 1);
    px(g, 1, 4, OUTLINE, 14, 11); px(g, 2, 5, '#a86c38', 12, 9); px(g, 2, 5, '#d0945a', 12, 1);
    for (const y of [8, 11]) px(g, 2, y, OUTLINE, 12, 1);
    for (const y of [6, 9, 12]) px(g, 7, y, '#f2c02a', 2, 1);
    px(g, 3, 0, OUTLINE, 4, 5); px(g, 4, 1, '#9ad4f4', 2, 3); px(g, 4, 3, '#5aa848', 2, 1); // photo
    px(g, 10, 1, OUTLINE, 3, 4); px(g, 11, 2, '#3f86e0', 1, 2); px(g, 11, 0, '#e0263a', 1, 1); // vase with a flower
  },
  N: (g) => {
    floorUnder(g);
    px(g, 4, 15, SHADOW, 8, 1);
    blob(g, 8, 5.5, 6, 5.5, OUTLINE); blob(g, 8, 5.5, 5, 4.5, '#3a9a44');
    blob(g, 6, 4, 2.2, 1.8, '#5ac85a'); blob(g, 10.5, 6.5, 1.8, 1.4, '#5ac85a'); px(g, 6, 3, '#9ae88a', 2, 1);
    px(g, 3, 9, OUTLINE, 10, 2); px(g, 4, 9, '#d8744a', 8, 1);
    px(g, 4, 11, OUTLINE, 8, 4); px(g, 5, 11, '#c8643a', 6, 3); px(g, 5, 11, '#e88a5a', 2, 3);
  },
  n: counterTop,
  'Պ': (g) => {
    counterTop(g);
    px(g, 3, 0, OUTLINE, 9, 6); px(g, 4, 1, '#8a94a4', 7, 4); px(g, 4, 1, '#c8ccd4', 7, 1);
    px(g, 5, 2, '#5ae0a0', 3, 1); for (const x of [5, 7, 9]) px(g, x, 4, '#f4f4f4', 1, 1);
    px(g, 12, 1, OUTLINE, 3, 4); px(g, 13, 2, '#f0485a', 1, 1); px(g, 13, 3, '#ffd84a', 1, 1); // jar of caramelos
  },
  'Լ': (g) => {
    wallUnder(g);
    px(g, 7, 2, OUTLINE, 2, 1);
    px(g, 2, 3, OUTLINE, 12, 8); px(g, 3, 4, '#d8a838', 10, 6); px(g, 3, 4, '#f6d870', 10, 1);
    px(g, 4, 5, '#9ad4f4', 8, 2); px(g, 4, 7, '#5aa848', 8, 2); px(g, 4, 7, '#7ac85a', 4, 1);
    px(g, 9, 6, '#6a4020', 1, 2); px(g, 8, 5, '#2f7a34', 3, 2); px(g, 5, 5, '#ffe44a', 1, 1); // an ombú in the field
  },
  'Խ': (g) => {
    wallUnder(g);
    blob(g, 8.5, 6.5, 5, 5, OUTLINE); blob(g, 8.5, 6.5, 4, 4, '#a8703c'); blob(g, 8.5, 6.5, 3, 3, '#fff6e0');
    for (const [x, y] of [[8, 3], [8, 9], [5, 6], [11, 6]]) px(g, x, y, '#a8703c', 1, 1);
    px(g, 8, 4, OUTLINE, 1, 3); px(g, 8, 6, OUTLINE, 2, 1); px(g, 8, 6, '#e0263a', 1, 1);
  },
  'Ծ': (g) => {
    wallUnder(g);
    blob(g, 5, 6, 2.2, 2.2, OUTLINE); blob(g, 5, 6, 1.4, 1.4, '#8a5a2a'); px(g, 6, 3, '#d8d8e0', 1, 3); // mate
    px(g, 8, 2, OUTLINE, 3, 6); px(g, 9, 3, '#3a8a6a', 1, 4); // termo
    blob(g, 12.5, 5.5, 2, 2.5, OUTLINE); blob(g, 12.5, 5.5, 1.2, 1.6, '#ffffff'); px(g, 12, 5, '#3f86e0', 1, 1); // plate
    px(g, 2, 8, OUTLINE, 12, 2); px(g, 3, 8, '#b07444', 10, 1);
    px(g, 4, 10, OUTLINE, 1, 1); px(g, 11, 10, OUTLINE, 1, 1);
  },
  'Ն': (g) => {
    floorUnder(g);
    px(g, 0, 15, SHADOW, T, 1);
    px(g, 0, 0, OUTLINE, T, 15); px(g, 0, 1, '#d8dce4', T, 13);
    for (const y of [5, 10]) { px(g, 0, y, '#8a94a4', T, 1); px(g, 0, y - 1, '#b8bec8', T, 1); }
    for (const x of [1, 5, 9, 13]) { px(g, x, 1, OUTLINE, 3, 3); px(g, x, 1, x % 8 === 1 ? '#3a9a44' : '#4a7ad8', 3, 3); px(g, x, 2, '#f2c02a', 3, 1); } // yerba packs
    for (const x of [1, 5, 9, 13]) { px(g, x, 6, '#8a4a1a', 2, 3); px(g, x, 6, '#f4f4f4', 2, 1); px(g, x + 2, 7, '#e0263a', 1, 2); } // dulce de leche and tomato
    for (const x of [1, 4, 7, 10, 13]) { px(g, x, 11, ['#e0263a', '#f2c02a', '#4aae3c', '#3f86e0', '#ff8a3a'][x % 5], 2, 3); px(g, x, 11, '#ffffff', 1, 1); }
    px(g, 0, 14, '#6a7480', T, 1);
  },
  'Շ': (g) => {
    floorUnder(g);
    px(g, 1, 15, SHADOW, 14, 1);
    px(g, 1, 0, OUTLINE, 14, 15); px(g, 2, 1, '#e8eef4', 12, 13); px(g, 2, 1, '#3f86e0', 12, 2);
    px(g, 3, 3, '#a8dcf0', 10, 10);
    for (const y of [4, 8]) {
      for (const [x, c] of [[4, '#4aae3c'], [6, '#e0263a'], [8, '#f2c02a'], [10, '#8a4a1a']] as const) { px(g, x, y + 1, c, 1, 3); px(g, x, y, '#ffffff', 1, 1); }
      px(g, 3, y + 4, '#8a94a4', 10, 1);
    }
    px(g, 4, 3, '#ffffff', 1, 9); px(g, 12, 5, OUTLINE, 1, 4);
  },
  'Ո': (g) => {
    floorUnder(g);
    px(g, 1, 15, SHADOW, 14, 1);
    for (const [x, y, c] of [[3, 6, '#ff9a2a'], [7, 5, '#ff9a2a'], [11, 6, '#ffd84a'], [5, 8, '#4aae3c'], [9, 8, '#e0263a']] as const) { blob(g, x + 0.5, y + 0.5, 2.5, 2.5, OUTLINE); blob(g, x + 0.5, y + 0.5, 1.6, 1.6, c); px(g, x - 1, y - 1, 'rgba(255,255,255,0.6)', 1, 1); }
    px(g, 1, 9, OUTLINE, 14, 6); px(g, 2, 10, '#c8945a', 12, 4);
    px(g, 2, 10, '#e0b070', 12, 1); px(g, 2, 12, '#a87a4a', 12, 1); px(g, 7, 10, '#a87a4a', 1, 4);
  },
  'Ջ': (g) => {
    floorUnder(g);
    px(g, 1, 15, SHADOW, 14, 1);
    const sack = (x, y) => { px(g, x, y, OUTLINE, 7, 7); px(g, x + 1, y + 1, '#d8bc84', 5, 5); px(g, x + 1, y + 1, '#ecd6a8', 5, 1); px(g, x + 1, y + 3, '#3a9a44', 5, 1); px(g, x + 3, y - 1, OUTLINE, 1, 1); };
    sack(1, 8); sack(8, 8); sack(4, 2);
  },
  'Ռ': (g) => {
    floorUnder(g);
    px(g, 0, 15, SHADOW, T, 1);
    px(g, 0, 11, OUTLINE, T, 2); px(g, 0, 11, '#a8b0bc', T, 1);
    for (const x of [1, 9]) {
      px(g, x, 2, OUTLINE, 6, 10); px(g, x + 1, 3, '#3aa89a', 4, 4); px(g, x + 1, 3, '#7ad8c8', 4, 1);
      px(g, x + 1, 8, '#2a8a7e', 4, 2); px(g, x + 1, 8, '#5ac0b0', 4, 1);
    }
    px(g, 3, 13, OUTLINE, 1, 2); px(g, 12, 13, OUTLINE, 1, 2);
  },
  'Ս': (g) => {
    floorUnder(g);
    px(g, 2, 15, SHADOW, 12, 1);
    px(g, 2, 0, OUTLINE, 12, 15); px(g, 3, 1, '#ffffff', 10, 12);
    px(g, 4, 1, OUTLINE, 8, 4); px(g, 5, 2, '#e6f4f8', 6, 2);
    px(g, 3, 7, '#8ad0c0', 10, 6); px(g, 3, 7, '#c8f0e6', 10, 1); px(g, 3, 13, '#5aa898', 10, 1);
    px(g, 3, 14, '#8a94a4', 2, 1); px(g, 11, 14, '#8a94a4', 2, 1);
  },
  'Տ': (g) => {
    floorUnder(g);
    px(g, 4, 15, SHADOW, 8, 1);
    px(g, 4, 8, OUTLINE, 8, 7); px(g, 5, 9, '#f4f4f4', 6, 5); px(g, 5, 9, '#ffffff', 6, 1);
    px(g, 6, 10, '#e0263a', 1, 2); px(g, 9, 10, '#3f86e0', 1, 2);
    px(g, 5, 1, OUTLINE, 6, 8); px(g, 6, 2, '#7ac8f0', 4, 6); px(g, 6, 2, '#c8ecff', 1, 5); px(g, 7, 0, OUTLINE, 2, 1);
  },
  'Վ': (g) => {
    wallUnder(g);
    px(g, 3, 2, OUTLINE, 10, 9); px(g, 4, 3, '#ffffff', 8, 7); px(g, 4, 3, '#3a7ad8', 8, 2);
    px(g, 7, 6, '#e0263a', 2, 3); px(g, 6, 7, '#e0263a', 4, 1);
    px(g, 5, 9, '#8a94a4', 6, 1);
  },
});


// ---- gym families for the later cities: roof, facade and emblem tiles plus an interior theme ----
const disc = (g, cx, cy, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); };
const EMBLEMS = {
  fuego: (g) => { g.fillStyle = '#ff9a2a'; g.beginPath(); g.moveTo(8, 2.5); g.bezierCurveTo(12, 6, 12.5, 9, 11, 11.5); g.bezierCurveTo(10, 13, 6, 13, 5, 11.5); g.bezierCurveTo(3.5, 9, 5, 7, 6, 6); g.bezierCurveTo(6.5, 7.5, 7, 7.5, 8, 2.5); g.fill(); g.fillStyle = '#ffe44a'; g.beginPath(); g.arc(8, 10.5, 2, 0, 7); g.fill(); },
  planta: (g) => { g.fillStyle = '#7ed858'; g.beginPath(); g.moveTo(3.5, 12.5); g.bezierCurveTo(3, 6, 8, 3, 12.5, 3.5); g.bezierCurveTo(13, 9, 9, 12.5, 3.5, 12.5); g.fill(); px(g, 3, 12, '#2f7a34', 6, 1); g.strokeStyle = '#2f7a34'; g.lineWidth = 1; g.beginPath(); g.moveTo(4, 12); g.lineTo(10, 6); g.stroke(); },
  lucha: (g) => { px(g, 4, 5, '#f2e0c0', 8, 6); px(g, 4, 5, '#d8b890', 8, 1); for (let i = 0; i < 4; i++) px(g, 4 + i * 2, 3, '#f2e0c0', 2, 2); px(g, 4, 11, '#d8b890', 8, 1); px(g, 5, 12, '#e0263a', 6, 1); },
  psiquico: (g) => { disc(g, 8, 8, 4.2, '#f4f0ff'); disc(g, 8, 8, 2.4, '#8a4ad8'); disc(g, 8, 8, 1, '#1a1a2a'); px(g, 3, 8, '#f4f0ff', 1, 1); px(g, 12, 8, '#f4f0ff', 1, 1); },
  siniestro: (g) => { disc(g, 8, 8, 4.8, '#e8e0f0'); disc(g, 10, 7, 4.3, '#2a2a3a'); },
  tierra: (g) => { g.fillStyle = '#e8d098'; g.beginPath(); g.moveTo(2.5, 12); g.lineTo(8, 3.5); g.lineTo(13.5, 12); g.fill(); g.fillStyle = '#8a5a30'; g.beginPath(); g.moveTo(5.5, 12); g.lineTo(8, 8); g.lineTo(10.5, 12); g.fill(); px(g, 3, 12, '#7ac04a', 10, 1); },
  normal: (g) => { g.fillStyle = '#ffffff'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const r = i % 2 ? 2.2 : 5; g.lineTo(8 + Math.cos(a) * r, 8.5 + Math.sin(a) * r); } g.closePath(); g.fill(); },
  bicho: (g) => { disc(g, 8, 9, 4.2, '#d83a2a'); disc(g, 8, 4.8, 2.1, '#1a2a0a'); px(g, 7.5, 5, '#1a2a0a', 1, 8); disc(g, 6, 8, 0.9, '#1a2a0a'); disc(g, 10, 10, 0.9, '#1a2a0a'); disc(g, 6, 11, 0.8, '#1a2a0a'); },
  volador: (g) => { g.fillStyle = '#f4faff'; g.beginPath(); g.moveTo(3, 11.5); g.bezierCurveTo(4, 6, 9, 3.5, 13.5, 4); g.bezierCurveTo(12, 6, 11.5, 7, 12.5, 8); g.bezierCurveTo(10, 8.5, 9, 9.5, 9.5, 11); g.bezierCurveTo(7.5, 10.5, 5.5, 11.5, 3, 11.5); g.fill(); px(g, 5, 10, '#8ac8f0', 5, 1); },
};
/** Halfway between two #rrggbb colours. */
function mix(a: string, b: string) {
  const n = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round((n(a, i) + n(b, i)) / 2).toString(16).padStart(2, '0')).join('');
}
function gymFamily(ids, k) {
  const [R, F, E] = ids;
  DRAW[R] = (g) => {
    shingles(g, [k.roofLight, k.roof, mix(k.roof, k.roofDark), k.roofDark], R.charCodeAt(0));
    px(g, 0, 0, k.rim, T, 1);
  };
  DRAW[F] = (g) => {
    px(g, 0, 0, k.wall, T, T); px(g, 0, 0, '#f2c02a', T, 1); px(g, 0, 1, k.roofDark, T, 2);
    px(g, 0, 3, k.wallDark, 3, 13); px(g, 13, 3, k.wallDark, 3, 13); px(g, 0, 3, k.wallLight, 1, 13);
    px(g, 4, 4, k.trim, 8, 10); px(g, 5, 3, k.trim, 6, 1); px(g, 5, 4, '#f2c02a', 6, 1); px(g, 5, 5, k.door, 6, 8); px(g, 5, 5, k.doorLight, 6, 1); px(g, 5, 8, k.doorLight, 6, 1);
    px(g, 0, 14, k.wallDark, T, 2); px(g, 0, 14, '#f2c02a', T, 1);
  };
  DRAW[E] = (g) => {
    DRAW[R](g);
    disc(g, 8, 8, 7.6, OUTLINE); disc(g, 8, 8, 6.6, k.rim); disc(g, 8, 8, 5.2, k.roofDark); disc(g, 8, 8, 4.8, k.roof);
    EMBLEMS[k.type](g);
  };
  TILE_INFO[R] = { name: `techo gimnasio ${k.type}`, solid: true };
  TILE_INFO[F] = { name: `fachada gimnasio ${k.type}`, solid: true };
  TILE_INFO[E] = { name: `emblema ${k.type}`, solid: true };
  const [BL, BR] = banner(`gym_${k.type}`, (g) => {
    px(g, 0, 0, k.wallIn, 32, 16); px(g, 0, 0, k.rim, 32, 1); px(g, 0, 15, k.roofDark, 32, 1);
    disc(g, 16, 8, 6.4, k.roofDark); disc(g, 16, 8, 5.4, k.roof);
    g.save(); g.translate(8, 0); EMBLEMS[k.type](g); g.restore();
  });
  const floor = (g) => { px(g, 0, 0, k.floorA, T, T); px(g, 0, 15, k.floorB, T, 1); px(g, 15, 0, k.floorB, 1, T); px(g, 3, 3, k.floorB, 2, 2); px(g, 10, 9, k.floorB, 3, 1); };
  THEMES[`gym_${k.type}`] = {
    Y: floor,
    x: (g) => { px(g, 0, 0, k.wallIn, T, T); px(g, 0, 11, k.roofDark, T, 5); px(g, 0, 10, k.rim, T, 1); px(g, 2, 4, k.wallInLight, 5, 1); px(g, 9, 6, k.wallInLight, 5, 1); },
    X: BL,
    Z: BR,
    N: (g) => { floor(g); px(g, 4, 11, k.roofDark, 8, 4); disc(g, 8, 7, 4.5, k.accent); disc(g, 8, 7, 2.5, k.roofLight); },
    A: (g) => { px(g, 0, 0, k.roof, T, T); px(g, 1, 0, k.rim, 1, T); px(g, 14, 0, k.rim, 1, T); px(g, 5, 6, k.roofLight, 6, 1); px(g, 5, 11, k.roofLight, 6, 1); },
    m: (g) => { floor(g); px(g, 1, 3, k.roofDark, 14, 10); px(g, 2, 4, k.roof, 12, 8); px(g, 3, 5, k.rim, 10, 1); },
    T: (g) => { floor(g); px(g, 1, 3, k.roofDark, 14, 9); px(g, 1, 3, k.rim, 14, 3); },
  };
}
gymFamily(['1', '2', '3'], { type: 'fuego', roof: '#a83a1a', roofLight: '#e8702a', roofDark: '#5a1a0a', rim: '#ffb040', wall: '#d8b898', wallDark: '#a87a58', wallLight: '#f2dcc0', trim: '#5a1a0a', door: '#e8602a', doorLight: '#ffb040', wallIn: '#6a2a1a', wallInLight: '#a8502a', floorA: '#3a2a2a', floorB: '#e8602a', accent: '#e8702a' });
gymFamily(['4', '5', '6'], { type: 'planta', roof: '#2f7a34', roofLight: '#6cc04c', roofDark: '#1a4a1e', rim: '#b8f090', wall: '#e8e0b8', wallDark: '#b8a878', wallLight: '#fff8d8', trim: '#1a4a1e', door: '#4aa03c', doorLight: '#b8f090', wallIn: '#2a5a2a', wallInLight: '#4a8a3a', floorA: '#9ac870', floorB: '#78a858', accent: '#4aa03c' });
gymFamily(['7', '8', '9'], { type: 'lucha', roof: '#a82a2a', roofLight: '#e86a5a', roofDark: '#5a1414', rim: '#f8e0c0', wall: '#f4ecdc', wallDark: '#c8b898', wallLight: '#ffffff', trim: '#5a1414', door: '#c8402a', doorLight: '#f8e0c0', wallIn: '#7a2a2a', wallInLight: '#b04a3a', floorA: '#d8c898', floorB: '#b8a468', accent: '#c8402a' });
gymFamily(['!', '@', '$'], { type: 'psiquico', roof: '#6a3a9a', roofLight: '#a878e0', roofDark: '#2e1a4e', rim: '#e8d8ff', wall: '#d8ccee', wallDark: '#a898c8', wallLight: '#f4eeff', trim: '#2e1a4e', door: '#8a5ad0', doorLight: '#e8d8ff', wallIn: '#3a2a6a', wallInLight: '#6a4aa8', floorA: '#2a2a4a', floorB: '#5a4a8a', accent: '#8a5ad0' });
gymFamily(['À', 'Á', 'Â'], { type: 'tierra', roof: '#8a5a30', roofLight: '#c89058', roofDark: '#4a2a14', rim: '#f0d8a0', wall: '#d8c098', wallDark: '#a8885a', wallLight: '#f0e0c0', trim: '#4a2a14', door: '#a8703a', doorLight: '#f0d8a0', wallIn: '#6a4a2a', wallInLight: '#a8784a', floorA: '#b89860', floorB: '#8a6a3a', accent: '#c89058' });
gymFamily(['Ã', 'Ä', 'Å'], { type: 'normal', roof: '#9a8a78', roofLight: '#c8bcaa', roofDark: '#4a4238', rim: '#f4ecd8', wall: '#e8e0cc', wallDark: '#b8ae98', wallLight: '#fffaec', trim: '#4a4238', door: '#8a7a68', doorLight: '#f4ecd8', wallIn: '#6a6254', wallInLight: '#a89c88', floorA: '#d8d0bc', floorB: '#b8ae98', accent: '#c8bcaa' });
gymFamily(['È', 'É', 'Ê'], { type: 'bicho', roof: '#5a8a1a', roofLight: '#9ac83a', roofDark: '#2a4a0a', rim: '#e8f090', wall: '#d8e0a8', wallDark: '#a8b878', wallLight: '#f2f8d0', trim: '#2a4a0a', door: '#6a9a2a', doorLight: '#e8f090', wallIn: '#3a5a1a', wallInLight: '#6a9a2a', floorA: '#a8c868', floorB: '#7aa03a', accent: '#9ac83a' });
gymFamily(['Ì', 'Í', 'Î'], { type: 'volador', roof: '#4a88c8', roofLight: '#8ac8f0', roofDark: '#1a3a6a', rim: '#f4faff', wall: '#e0eef8', wallDark: '#a8c0d8', wallLight: '#ffffff', trim: '#1a3a6a', door: '#5a98d8', doorLight: '#f4faff', wallIn: '#2a5a9a', wallInLight: '#5a98d8', floorA: '#b8d8f0', floorB: '#88b0d8', accent: '#8ac8f0' });
gymFamily(['&', '*', '+'], { type: 'siniestro', roof: '#2e2e42', roofLight: '#5a5a78', roofDark: '#12121c', rim: '#c8506a', wall: '#585870', wallDark: '#3a3a4e', wallLight: '#7a7a94', trim: '#12121c', door: '#2a2a3a', doorLight: '#c8506a', wallIn: '#1e1e2c', wallInLight: '#3a3a52', floorA: '#2a2a34', floorB: '#3e3e4c', accent: '#c8506a' });

// ---- Casino Peninsula: purple roof with a gold medallion, burgundy facade with a blinking sign, gold columns; inside, a red carpet room ----
{
  const GOLD = '#f2c02a', GOLD_LI = '#fff0a0', GOLD_DK = '#a87a1a', WINE = '#8a1a3a', WINE_DK = '#4a0a1c', WINE_LI = '#b02848';
  const roofBase = (g) => {
    shingles(g, ['#b27ae0', '#7a3aa8', '#5a2a88', '#2e1450'], 9);
    px(g, 0, 0, GOLD, T, 1);
  };
  const wall = (g) => {
    px(g, 0, 0, WINE, T, T);
    for (let x = 0; x < T; x += 8) { px(g, x, 3, WINE_DK, 1, 9); px(g, x + 1, 3, WINE_LI, 1, 9); }
    px(g, 0, 0, GOLD, T, 1); px(g, 0, 1, GOLD_DK, T, 1);
    for (let x = 1; x < T; x += 4) { px(g, x, 2, '#2a0a14', 2, 2); px(g, x, 2, GOLD_LI, 2, 1); } // bulbs under the eave
    px(g, 0, 12, GOLD_DK, T, 1); px(g, 0, 13, '#3a1020', T, 3); px(g, 0, 13, '#5a1a30', T, 1);
  };
  DRAW['Ӑ'] = (g) => {
    roofBase(g);
    for (let x = 1; x < T; x += 4) { px(g, x, 13, '#2a1404', 2, 2); px(g, x, 13, GOLD_LI, 2, 1); } // string of lights on the eave
  };
  DRAW['ӑ'] = (g, r, f) => {
    roofBase(g);
    disc(g, 8, 8, 7.6, OUTLINE); disc(g, 8, 8, 6.6, GOLD); disc(g, 7.4, 7.2, 5.4, GOLD_LI); disc(g, 8, 8, 4.8, '#c8102a'); disc(g, 8, 8, 4.2, '#e0263a');
    ['11111', '00010', '00100', '00100', '01000'].forEach((row, ry) => [...row].forEach((v, rx) => { if (v === '1') px(g, 5 + rx, 5 + ry, '#fff6d0'); }));
    const sparks = [[2, 2], [13, 3], [3, 12], [12, 12]]; // the medallion glints, one corner at a time
    const [sx, sy] = sparks[f % 4]; px(g, sx, sy, '#ffffff'); px(g, sx - 1, sy, GOLD_LI); px(g, sx + 1, sy, GOLD_LI); px(g, sx, sy - 1, GOLD_LI); px(g, sx, sy + 1, GOLD_LI);
  };
  DRAW['Ӓ'] = (g) => wall(g);
  DRAW['ӓ'] = (g) => {
    wall(g);
    px(g, 3, 4, OUTLINE, 10, 9); px(g, 4, 5, GOLD, 8, 8); px(g, 5, 6, '#ffd870', 6, 6); px(g, 5, 6, '#fff0b0', 6, 2);
    px(g, 4, 5, OUTLINE, 1, 1); px(g, 11, 5, OUTLINE, 1, 1); // arched corners
    px(g, 8, 6, GOLD, 1, 6); px(g, 5, 10, '#c8921a', 6, 1);
    px(g, 7, 8, '#7a3a14', 2, 1); px(g, 6, 9, '#7a3a14', 1, 1); px(g, 9, 9, '#7a3a14', 1, 1); // a chandelier seen through the glass
  };
  DRAW['Ӕ'] = (g, r, f) => {
    wall(g);
    px(g, 0, 4, OUTLINE, T, 9); px(g, 1, 5, '#14081a', 14, 7);
    for (let i = 0; i < 8; i++) { // chasing bulbs around the sign
      const on = (i + f) % 2 === 0, c = on ? GOLD_LI : '#8a6a20';
      px(g, 1 + i * 2, 5, c, 1, 1); px(g, 1 + i * 2, 11, c, 1, 1);
    }
    for (const [x, y] of [[1, 7], [1, 9], [14, 7], [14, 9]]) px(g, x, y, (x + y + f) % 2 ? GOLD_LI : '#8a6a20');
    disc(g, 8, 8, 2.6, GOLD); disc(g, 8, 8, 1.6, GOLD_LI);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; px(g, Math.round(8 + Math.cos(a) * 4), Math.round(8 + Math.sin(a) * 4), GOLD); }
    px(g, 3, 7, '#e0263a', 2, 3); px(g, 11, 7, '#e0263a', 2, 3);
  };
  DRAW['ӕ'] = (g) => {
    wall(g);
    px(g, 0, 0, WINE, T, 13);
    px(g, 2, 0, GOLD_DK, 12, 3); px(g, 2, 0, GOLD_LI, 12, 1); // capital
    px(g, 4, 3, GOLD, 8, 10); px(g, 4, 3, GOLD_LI, 2, 10); px(g, 10, 3, GOLD_DK, 2, 10); px(g, 7, 3, GOLD_DK, 1, 10); // fluted shaft
    px(g, 2, 13, GOLD_DK, 12, 3); px(g, 2, 13, GOLD_LI, 12, 1); // plinth
    px(g, 2, 3, OUTLINE, 1, 0); px(g, 3, 3, OUTLINE, 1, 10); px(g, 12, 3, OUTLINE, 1, 10);
  };
  DRAW['ӗ'] = (g) => {
    wall(g);
    px(g, 2, 2, OUTLINE, 12, 12); px(g, 3, 3, GOLD, 10, 10); px(g, 4, 4, '#1a0a24', 8, 8);
    px(g, 4, 10, GOLD_DK, 8, 2); for (const [x, y] of [[5, 9], [8, 9], [10, 9], [6, 8], [9, 8], [7, 7]]) { px(g, x, y, GOLD, 2, 2); px(g, x, y, GOLD_LI, 1, 1); }
    px(g, 5, 5, '#ffffff'); px(g, 10, 6, '#ffffff');
  };
  const info: [string, string][] = [['Ӑ', 'techo casino'], ['ӑ', 'emblema casino'], ['Ӓ', 'fachada casino'], ['ӓ', 'fachada casino con ventana'], ['Ӕ', 'fachada casino con letrero'], ['ӕ', 'fachada casino con columna'], ['ӗ', 'fachada casino con vitrina']];
  for (const [ch, name] of info) TILE_INFO[ch] = { name, solid: true, ...(ch === 'ӑ' || ch === 'Ӕ' ? { anim: true } : {}) };

  // interior
  const carpet = (g) => {
    px(g, 0, 0, '#7a1230', T, T);
    px(g, 7, 5, GOLD_DK, 2, 6); px(g, 5, 7, GOLD_DK, 6, 2); px(g, 6, 6, GOLD, 4, 4); px(g, 7, 7, '#7a1230', 2, 2); // diamond
    for (const [x, y] of [[0, 0], [15, 0], [0, 15], [15, 15]]) px(g, x === 0 ? 0 : 14, y === 0 ? 0 : 14, GOLD_DK, 2, 2);
    px(g, 0, 0, '#8e1a3a', T, 1); px(g, 0, 0, '#8e1a3a', 1, T);
  };
  const dado = (g) => { px(g, 0, 12, '#3a1020', T, 4); px(g, 0, 11, GOLD, T, 1); px(g, 0, 12, GOLD_DK, T, 1); };
  const cwall = (g) => {
    px(g, 0, 0, '#6a1230', T, T);
    for (let x = 0; x < T; x += 8) { px(g, x + 3, 2, '#8a1a3a', 2, 3); px(g, x + 2, 5, '#8a1a3a', 4, 2); px(g, x + 3, 7, GOLD_DK, 2, 1); }
    px(g, 0, 0, GOLD_DK, T, 1); dado(g);
  };
  (THEMES as any).casino = {
    i: carpet,
    x: cwall,
    X: (g) => {
      cwall(g);
      px(g, 2, 0, GOLD_DK, 12, 11); px(g, 3, 1, '#14226a', 10, 9); px(g, 3, 1, '#2a3a9a', 10, 3);
      px(g, 5, 3, '#fff0a0'); px(g, 10, 2, '#ffffff'); px(g, 8, 6, '#ffffff'); px(g, 11, 5, GOLD_LI, 2, 2); // a window onto the night
      px(g, 3, 8, '#0a0a2a', 10, 2);
    },
    n: (g) => {
      carpet(g);
      px(g, 0, 2, '#3a1020', T, 13); px(g, 0, 2, '#f4ecd8', T, 4); px(g, 0, 2, '#ffffff', T, 1); px(g, 0, 6, GOLD, T, 1);
      px(g, 0, 7, '#6a1028', T, 7); px(g, 3, 9, GOLD_DK, 10, 1); px(g, 3, 12, GOLD_DK, 10, 1);
    },
    P: (g) => {
      carpet(g);
      px(g, 1, 0, OUTLINE, 14, 16); px(g, 2, 1, '#c8283e', 12, 14); px(g, 2, 1, '#e8586a', 12, 1);
      for (let i = 0; i < 5; i++) { px(g, 3 + i * 2 + (i > 1 ? 1 : 0) - 0, 2, i % 2 ? '#fff0a0' : GOLD_DK, 1, 1); } // marquee bulbs
      px(g, 3, 4, OUTLINE, 10, 6); px(g, 4, 5, '#f4f0e0', 8, 4);
      px(g, 4, 5, '#e0263a', 2, 4); px(g, 7, 5, GOLD, 2, 4); px(g, 10, 5, '#3aa84a', 2, 4); // the three reels
      px(g, 3, 10, GOLD_DK, 10, 1); px(g, 4, 11, '#6a0a1c', 4, 2); px(g, 5, 11, '#ff6a6a', 2, 1); px(g, 10, 11, '#14081a', 2, 3); // button and coin slot
      px(g, 2, 14, '#14081a', 12, 2); px(g, 14, 3, '#aeb4c4', 1, 5); px(g, 15, 2, '#e0263a', 1, 2); // tray and lever
    },
    B: (g) => {
      px(g, 0, 0, '#2a0a1a', T, T); px(g, 0, 0, GOLD_DK, T, 1);
      for (const y of [1, 6, 11]) { px(g, 0, y + 4, GOLD, T, 1); px(g, 0, y + 5, GOLD_DK, T, 1); }
      const items: [number, number, string][] = [[2, 3, '#e0263a'], [6, 3, '#f4f4f4'], [10, 3, '#7a5ad8'], [3, 8, '#3aa84a'], [8, 8, '#ffc82a'], [12, 8, '#e0263a'], [2, 13, '#5ab0f0'], [7, 13, '#ffffff'], [11, 13, '#c88a3a']];
      for (const [x, y, c] of items) { px(g, x, y, c, 3, 2); px(g, x, y, '#ffffff', 1, 1); }
    },
    T: (g) => {
      carpet(g);
      px(g, 0, 2, OUTLINE, T, 12); px(g, 0, 3, GOLD, T, 10); px(g, 0, 4, '#1f7a46', T, 8); px(g, 0, 4, '#2a9a5a', T, 1);
      px(g, 3, 6, '#e0263a', 3, 3); px(g, 3, 6, '#ff9a9a', 3, 1); px(g, 9, 7, '#14081a', 3, 3); px(g, 9, 7, '#6a6a7a', 3, 1); px(g, 7, 9, '#f4f4f4', 2, 2);
    },
    N: (g) => {
      carpet(g);
      px(g, 4, 10, GOLD_DK, 8, 6); px(g, 4, 10, GOLD, 8, 2); px(g, 5, 10, GOLD_LI, 2, 1);
      g.fillStyle = '#2a8a3a'; g.beginPath(); g.arc(8, 6, 5, 0, 7); g.fill(); g.fillStyle = '#4ac05a'; g.beginPath(); g.arc(7, 5, 3, 0, 7); g.fill();
    },
    m: (g) => { carpet(g); px(g, 1, 3, GOLD_DK, 14, 10); px(g, 2, 4, '#c8102a', 12, 8); px(g, 2, 4, '#e0263a', 12, 1); px(g, 3, 5, GOLD, 10, 1); px(g, 3, 10, GOLD, 10, 1); },
  };
}

// Correo Uruguayo gym: pigeonhole shelves, parcel stacks and belts (all drawn on the plain gym floor).
{
  const floorN = (g) => { px(g, 0, 0, '#d8d0bc', T, T); px(g, 0, 15, '#b8ae98', T, 1); px(g, 15, 0, '#b8ae98', 1, T); px(g, 3, 3, '#b8ae98', 2, 2); px(g, 10, 9, '#b8ae98', 3, 1); };
  const t = (THEMES as any).gym_normal;
  t['ϊ'] = (g) => {
    px(g, 0, 0, '#4a4238', T, T);
    for (let y = 1; y < 15; y += 4) for (let x = 1; x < 15; x += 5) { px(g, x, y, '#2a2620', 4, 3); px(g, x, y + 3, '#8a7a60', 4, 1); if ((x + y) % 3 === 0) px(g, x + 1, y + 1, '#f4ecd8', 2, 2); }
    px(g, 0, 0, '#6a6254', T, 1);
  };
  t['ϋ'] = (g) => {
    floorN(g);
    px(g, 1, 7, '#8a5a30', 14, 8); px(g, 1, 7, '#c89058', 14, 2); px(g, 7, 7, '#e8d8a8', 2, 8);
    px(g, 3, 1, '#a8703a', 10, 6); px(g, 3, 1, '#d8a868', 10, 1); px(g, 7, 1, '#e8d8a8', 2, 6); px(g, 10, 4, '#f4ecd8', 2, 2);
    px(g, 1, 15, '#4a2a14', 14, 1);
  };
  t['ΐ'] = (g) => {
    px(g, 0, 0, '#d8d0bc', T, T);
    px(g, 0, 3, '#3a3a44', T, 10); px(g, 0, 3, '#5a5a66', T, 1); px(g, 0, 12, '#26262e', T, 1);
    for (let x = 0; x < T; x += 4) px(g, x, 5, '#6a6a78', 1, 6);
    for (let x = 1; x < T; x += 8) { px(g, x, 7, '#e8c040', 2, 1); px(g, x + 1, 8, '#e8c040', 2, 1); px(g, x, 9, '#e8c040', 2, 1); }
  };
}


// OSE gym (agua): treatment-plant tank with a catwalk across it, pipe walls and valves.
{
  const t = (THEMES as any).gym_agua;
  const floor = t.Y;
  t['ϸ'] = (g, r) => {
    px(g, 0, 0, '#2a6aa8', T, T);
    for (let i = 0; i < 5; i++) px(g, r.int(0, 12), r.int(1, 14), '#4a8ac8', r.int(3, 6), 1);
    for (let i = 0; i < 3; i++) px(g, r.int(0, 13), r.int(1, 14), '#8ac0f0', 2, 1);
    px(g, 0, 0, '#1d4f8a', T, 1); px(g, 0, 0, '#1d4f8a', 1, T);
  };
  t['Ϲ'] = (g) => {
    px(g, 0, 0, '#2a6aa8', T, T); px(g, 0, 0, '#1d4f8a', T, 1);
    px(g, 0, 1, '#8a98a8', T, 14);
    for (let x = 0; x < T; x += 4) px(g, x, 1, '#4a5868', 1, 14);
    for (let y = 3; y < 15; y += 4) px(g, 0, y, '#4a5868', T, 1);
    px(g, 0, 1, '#c8d4e0', T, 1); px(g, 0, 14, '#5a6878', T, 1);
  };
  t['ϻ'] = (g) => {
    px(g, 0, 0, '#2a6ab0', T, T); px(g, 0, 11, '#1d4f8a', T, 5);
    px(g, 0, 3, '#7a8aa0', T, 4); px(g, 0, 3, '#c8d8e8', T, 1); px(g, 0, 6, '#4a5a70', T, 1);
    px(g, 5, 2, '#4a5a70', 2, 6); px(g, 12, 2, '#4a5a70', 2, 6);
    px(g, 0, 11, '#7a8aa0', T, 2); px(g, 0, 11, '#c8d8e8', T, 1);
  };
  t['ϼ'] = (g) => {
    floor(g);
    px(g, 6, 8, '#7a8aa0', 4, 7); px(g, 6, 8, '#c8d8e8', 1, 7);
    px(g, 3, 4, '#d83a3a', 10, 2); px(g, 7, 2, '#d83a3a', 2, 8); px(g, 4, 4, '#ff8a7a', 3, 1);
    px(g, 5, 14, '#4a5a70', 6, 1);
  };
}


// Generic gym kit: every gym theme gets the same four extra chars drawn in its own colours.
//   ϸ hazard (solid): liquid, hedge or planting bed   Ϲ walkway (walkable)   ϻ decorated wall (solid)   ϼ object (solid)
{
  type Kit = { haz: [string, string, string, string]; walk: [string, string, string, string]; wall: [string, string, string, string]; obj: [string, string, string, string] };
  const rim = (g, c) => { px(g, 0, 0, c, T, 1); px(g, 0, 0, c, 1, T); };
  const KITS: Record<string, Kit> = {
    gym_siniestro: { haz: ['liquid', '#1a1a26', '#2e2e42', '#c8506a'], walk: ['stone', '#3e3e4c', '#2a2a34', ''], wall: ['hooks', '#585870', '#8a8aa0', '#c8506a'], obj: ['crate', '#5a5a74', '#3a3a4e', '#c8506a'] },
    gym_psiquico: { haz: ['liquid', '#2a1a4a', '#4a3a7a', '#e8d8ff'], walk: ['stone', '#5a4a8a', '#3a2a6a', ''], wall: ['shelf', '#3a2a6a', '#c8506a', '#e8d8ff'], obj: ['barrel', '#6a3a9a', '#a878e0', '#e8d8ff'] },
    gym_lucha: { haz: ['liquid', '#7a2a2a', '#a84a3a', '#f8e0c0'], walk: ['stone', '#c8b070', '#a89050', ''], wall: ['pipe', '#7a2a2a', '#c8402a', '#f8e0c0'], obj: ['sandbag', '#c8b070', '#8a6a3a', '#f8e0c0'] },
    gym_planta: { haz: ['bed', '#6a4a2a', '#4aa03c', '#b8f090'], walk: ['stone', '#b8a878', '#8a7a58', ''], wall: ['shelf', '#2a5a2a', '#4aa03c', '#b8f090'], obj: ['barrel', '#8a5a30', '#c89058', '#f0d8a0'] },
    gym_roca: { haz: ['liquid', '#3f86c8', '#5aa0e0', '#bfe4ff'], walk: ['stone', '#9a9488', '#6a645a', ''], wall: ['pipe', '#4a4640', '#8a8478', '#bdb5a6'], obj: ['sandbag', '#8a8478', '#5a554c', '#bdb5a6'] },
    gym_volador: { haz: ['liquid', '#6aa0d8', '#8ac8f0', '#ffffff'], walk: ['stone', '#8a96a8', '#5a6678', '#f4faff'], wall: ['pipe', '#2a5a9a', '#8ac8f0', '#f4faff'], obj: ['engine', '#8aa0b8', '#4a6888', '#f4faff'] },
    gym_fuego: { haz: ['liquid', '#a83a1a', '#e8702a', '#ffd070'], walk: ['grate', '#4a3a3a', '#2a1a1a', '#8a6a5a'], wall: ['pipe', '#6a2a1a', '#a8502a', '#ffb040'], obj: ['barrel', '#a83a1a', '#e8702a', '#ffb040'] },
    gym_bicho: { haz: ['hedge', '#2f6a1a', '#4a8a2a', '#8ac83a'], walk: ['stone', '#b8a878', '#8a7a58', ''], wall: ['shelf', '#3a5a1a', '#6a9a2a', '#e8f090'], obj: ['barrel', '#7a5a2a', '#b88a4a', '#e8f090'] },
    gym_elec: { haz: ['liquid', '#23232e', '#3a4a6a', '#5ae0ff'], walk: ['grate', '#f2c02a', '#23232e', '#fff6a8'], wall: ['pipe', '#2c2d3a', '#5a5c70', '#5ae0ff'], obj: ['engine', '#454656', '#23232e', '#5ae0ff'] },
  };
  for (const [theme, k] of Object.entries(KITS)) {
    const t = (THEMES as any)[theme];
    if (!t) continue;
    const floor = t.Y;
    const [hk, ha, hb, hc] = k.haz, [wk, wa, wb, wc] = k.walk, [dk, da, db, dc] = k.wall, [ok, oa, ob, oc] = k.obj;
    t['ϸ'] = (g, r) => {
      px(g, 0, 0, ha, T, T);
      if (hk === 'liquid') { for (let i = 0; i < 5; i++) px(g, r.int(0, 12), r.int(1, 14), hb, r.int(3, 6), 1); for (let i = 0; i < 3; i++) px(g, r.int(0, 13), r.int(1, 14), hc, 2, 1); rim(g, '#00000040'); }
      else if (hk === 'hedge') { for (let i = 0; i < 9; i++) { const x = r.int(0, 12), y = r.int(0, 12); px(g, x, y, hb, 4, 3); px(g, x, y, hc, 2, 1); } px(g, 0, 14, '#00000050', T, 2); }
      else { px(g, 0, 0, '#3a2a18', T, T); px(g, 0, 0, ha, T, 14); for (let x = 1; x < 15; x += 4) { px(g, x, 4, hb, 3, 6); px(g, x + 1, 2, hc, 1, 3); } px(g, 0, 14, '#00000050', T, 2); }
    };
    t['Ϲ'] = (g, r) => {
      px(g, 0, 0, wa, T, T);
      if (wk === 'grate') { for (let x = 0; x < T; x += 4) px(g, x, 0, wb, 1, T); for (let y = 3; y < T; y += 4) px(g, 0, y, wb, T, 1); px(g, 0, 0, wc, T, 1); }
      else { for (let i = 0; i < 6; i++) px(g, r.int(0, 13), r.int(0, 13), wb, 3, 2); px(g, 0, 15, wb, T, 1); px(g, 15, 0, wb, 1, T); if (wc) { px(g, 2, 7, wc, 4, 1); px(g, 10, 7, wc, 4, 1); } }
    };
    t['ϻ'] = (g, r) => {
      if (t.x) t.x(g, r);
      if (dk === 'pipe') { px(g, 0, 3, da, T, 4); px(g, 0, 3, db, T, 1); px(g, 5, 2, dc, 2, 6); px(g, 12, 2, dc, 2, 6); px(g, 0, 11, da, T, 2); px(g, 0, 11, db, T, 1); }
      else if (dk === 'shelf') { px(g, 1, 1, da, 14, 9); for (let y = 1; y < 9; y += 4) { px(g, 1, y + 3, '#00000060', 14, 1); for (let x = 2; x < 14; x += 2) px(g, x, y + (x % 3), (x % 4 ? db : dc), 1, 3 - (x % 3)); } }
      else { px(g, 0, 2, db, T, 1); for (const x of [3, 8, 13]) { px(g, x, 3, db, 1, 4); px(g, x, 7, dc, 2, 1); px(g, x, 6, dc, 1, 3); } px(g, 0, 11, da, T, 2); }
    };
    t['ϼ'] = (g, r) => {
      floor(g, r);
      if (ok === 'crate') { px(g, 1, 3, ob, 14, 11); px(g, 2, 4, oa, 12, 9); px(g, 2, 8, ob, 12, 1); px(g, 7, 4, ob, 2, 9); px(g, 2, 4, oc, 3, 1); }
      else if (ok === 'barrel') { px(g, 3, 2, ob, 10, 13); px(g, 4, 3, oa, 8, 11); px(g, 3, 5, oc, 10, 1); px(g, 3, 11, oc, 10, 1); px(g, 5, 3, ob, 1, 11); }
      else if (ok === 'sandbag') { px(g, 1, 8, ob, 14, 6); px(g, 2, 9, oa, 12, 4); px(g, 3, 3, ob, 10, 6); px(g, 4, 4, oa, 8, 4); px(g, 7, 3, oc, 2, 1); }
      else { px(g, 2, 4, ob, 12, 9); px(g, 3, 5, oa, 10, 7); px(g, 1, 8, ob, 14, 2); px(g, 6, 2, oc, 4, 3); px(g, 7, 13, ob, 2, 2); }
      px(g, 2, 14, '#00000050', 12, 1);
    };
  }
}


// Instituto de Vitivinicultura (Canelones, bicho): a vineyard and insect habitat. Grass floor, trees for walls, hedges with
// grapes, flowers and cobwebs, bee hives and giant mushrooms. All drawn on the bug gym theme.
{
  const t = (THEMES as any).gym_bicho;
  const grass = (g, r) => {
    px(g, 0, 0, '#74b038', T, T);
    for (let i = 0; i < 14; i++) px(g, r.int(0, 15), r.int(0, 15), r.pick(['#62a02c', '#86c444', '#58922a']), r.int(1, 2), 1);
    if (r.int(0, 3) === 0) { const x = r.int(1, 13), y = r.int(1, 13); px(g, x, y, r.pick(['#f6e64a', '#fff8f0', '#f08ab0']), 2, 2); px(g, x, y, '#f0a020', 1, 1); }
  };
  const leaves = (g, r, base, mid, light, n = 16) => {
    px(g, 0, 0, base, T, T);
    for (let i = 0; i < n; i++) { const x = r.int(0, 12), y = r.int(0, 12); px(g, x, y, mid, 4, 3); px(g, x + 1, y, light, 2, 1); }
    px(g, 0, 14, '#10260a80', T, 2);
  };
  t.Y = grass;
  t.x = (g, r) => { leaves(g, r, '#245016', '#3a7a24', '#7cc040', 20); px(g, 0, 11, '#183a0e', T, 5); px(g, 0, 10, '#8ac83a', T, 1); for (const x of [3, 11]) { px(g, x, 4, '#d8f060', 1, 1); } };
  t.N = (g, r) => {
    grass(g, r);
    px(g, 6, 8, '#6a4524', 4, 7); px(g, 6, 8, '#8a5e34', 1, 7); px(g, 3, 14, '#00000040', 10, 2);
    disc(g, 8, 6, 6.2, '#1f4a14'); disc(g, 8, 6, 5.4, '#357a22'); disc(g, 6, 5, 3, '#5ea636'); disc(g, 10, 4, 2, '#9ad448');
    px(g, 11, 7, '#f0709a', 2, 2); px(g, 4, 8, '#f6e64a', 2, 2);
  };
  t.A = (g, r) => {
    px(g, 0, 0, '#c9a266', T, T);
    for (let i = 0; i < 10; i++) px(g, r.int(1, 13), r.int(0, 15), r.pick(['#b08a50', '#dcc088']), 2, 1);
    px(g, 0, 0, '#74b038', 2, T); px(g, 14, 0, '#74b038', 2, T);
    for (const [x, y, c] of [[1, 3, '#f0709a'], [14, 9, '#f6e64a'], [1, 11, '#fff8f0'], [14, 2, '#c070e0']] as [number, number, string][]) px(g, x, y, c, 1, 1);
  };
  const hedge = (g, r) => leaves(g, r, '#1f4a12', '#2f6a1a', '#58a02c', 12);
  t['ϸ'] = (g, r) => { hedge(g, r); px(g, 0, 0, '#9ad448', T, 1); };
  t['Ұ'] = (g, r) => { hedge(g, r); for (const [x, y] of [[3, 3], [9, 6], [5, 9]]) { for (let k = 0; k < 5; k++) disc(g, x + (k % 3) * 1.6, y + (k >> 1) * 1.7, 1.4, k % 2 ? '#7a2a9a' : '#5a1a7a'); px(g, x + 1, y - 1, '#c8a0e0', 1, 1); } px(g, 2, 1, '#2a6a1a', 3, 2); };
  t['ұ'] = (g, r) => { hedge(g, r); for (const [x, y, c] of [[2, 3, '#f0709a'], [8, 2, '#fff8f0'], [11, 7, '#f6e64a'], [4, 9, '#c070e0'], [9, 11, '#f0709a']] as [number, number, string][]) { px(g, x, y, c, 3, 3); px(g, x + 1, y + 1, '#f0a020', 1, 1); } };
  t['Ҳ'] = (g, r) => {
    hedge(g, r);
    for (let i = 0; i < 7; i++) { px(g, 1 + i * 2, 1 + (i % 2), '#f4f4f0', 1, 1); px(g, 1 + i * 2, 5, '#f4f4f0', 1, 1); }
    px(g, 8, 0, '#f4f4f0', 1, 12); px(g, 2, 6, '#f4f4f0', 12, 1); px(g, 3, 3, '#f4f4f0', 1, 1); px(g, 12, 9, '#f4f4f0', 1, 1);
    disc(g, 11, 11, 2.6, '#2a1a1a'); disc(g, 11, 11, 2.2, '#d82a2a'); px(g, 11, 9, '#2a1a1a', 1, 5); px(g, 10, 10, '#2a1a1a', 1, 1); px(g, 12, 12, '#2a1a1a', 1, 1);
  };
  t['ҳ'] = (g, r) => {
    grass(g, r);
    px(g, 3, 13, '#00000040', 11, 2);
    px(g, 4, 11, '#6a4524', 2, 3); px(g, 11, 11, '#6a4524', 2, 3);
    for (let k = 0; k < 4; k++) { px(g, 3 + k, 8 - k * 2 + 2, '#e8b830', 10 - k * 2, 3); px(g, 3 + k, 8 - k * 2 + 4, '#a87a18', 10 - k * 2, 1); }
    px(g, 6, 5, '#7a4a10', 4, 3); px(g, 7, 6, '#2a1a08', 2, 1);
    px(g, 12, 3, '#2a2a1a', 2, 1); px(g, 12, 3, '#f4d020', 1, 1); px(g, 1, 6, '#2a2a1a', 2, 1); px(g, 2, 6, '#f4d020', 1, 1);
  };
  t['Ҵ'] = (g, r) => {
    grass(g, r);
    px(g, 2, 13, '#00000040', 12, 2);
    for (const [x, y, w, c] of [[2, 6, 6, '#d83a3a'], [9, 4, 5, '#e86a2a'], [6, 9, 4, '#c82a6a']] as [number, number, number, string][]) { px(g, x + (w >> 1) - 1, y + 3, '#f4ecd8', 2, 11 - y); disc(g, x + w / 2, y + 2, w / 2, c); px(g, x + 1, y + 1, '#fff8f0', 1, 1); px(g, x + w - 2, y + 2, '#fff8f0', 1, 1); }
  };
  t['ϼ'] = t['ҳ'];
  t['ϻ'] = (g, r) => { t.x(g, r); px(g, 2, 2, '#6a4524', 12, 6); px(g, 2, 2, '#8a5e34', 12, 1); for (const x of [4, 8, 11]) px(g, x, 4, '#d8b070', 2, 2); };
  t['Ϲ'] = t.A;
}

// Museo del Anglo (gym): display cases with old tins and a bust on a pedestal, on the dark gym floor.
{
  const t = (THEMES as any).gym_siniestro;
  t['Ϯ'] = (g, r) => {
    t.Y(g, r);
    px(g, 2, 6, '#3a3a4e', 12, 9); px(g, 3, 4, '#8ac8f0', 10, 8); px(g, 3, 4, '#d8f0ff', 10, 1); px(g, 3, 4, '#d8f0ff', 1, 8);
    px(g, 6, 7, '#c8506a', 4, 4); px(g, 6, 6, '#e8e0f0', 4, 1); px(g, 7, 8, '#f2c02a', 2, 1); px(g, 2, 14, '#00000050', 12, 1);
  };
  t['ϯ'] = (g, r) => {
    t.Y(g, r);
    px(g, 3, 11, '#5a5a74', 10, 4); px(g, 3, 11, '#8a8aa0', 10, 1); px(g, 5, 10, '#3a3a4e', 6, 1);
    px(g, 6, 2, '#c8c8d8', 4, 6); px(g, 5, 8, '#c8c8d8', 6, 3); px(g, 6, 2, '#e8e8f4', 1, 6); px(g, 7, 4, '#3a3a4e', 1, 1); px(g, 9, 4, '#3a3a4e', 1, 1);
    px(g, 3, 14, '#00000050', 10, 1);
  };
}

// Escalera de madera en la pared del fondo (edificios sin tema propio: fábrica, observatorio, torres): sube hacia el fondo.
DRAW['Ӻ'] = (g) => {
  px(g, 0, 0, '#5a3e28', T, T);
  for (let i = 0; i < 4; i++) { px(g, 1, 2 + i * 3, '#c8a47a', 14, 2); px(g, 1, 2 + i * 3, '#e0c094', 14, 1); px(g, 1, 4 + i * 3, '#6a4a32', 14, 1); }
  px(g, 0, 0, '#2a1c14', 1, T); px(g, 15, 0, '#2a1c14', 1, T); px(g, 1, 0, '#3a2818', 14, 1);
};

// Frigorífico Anglo: a cold-storage plant (pale tiled floor, riveted steel walls, meat hooks) crossed by conveyor belts.
{
  const floor = (g) => { px(g, 0, 0, '#d4e0ea', T, T); px(g, 0, 15, '#aebfce', T, 1); px(g, 15, 0, '#aebfce', 1, T); px(g, 7, 0, '#c2d0dc', 1, T); px(g, 0, 7, '#c2d0dc', T, 1); px(g, 3, 3, '#e8f0f6', 2, 1); px(g, 10, 11, '#e8f0f6', 3, 1); };
  const wall = (g) => { px(g, 0, 0, '#6f8aa2', T, T); px(g, 0, 0, '#9cb6cc', T, 2); px(g, 0, 12, '#3e5468', T, 4); px(g, 0, 11, '#8aa6bc', T, 1); for (const x of [2, 7, 12]) { px(g, x, 4, '#4e667c', 2, 2); px(g, x, 8, '#4e667c', 2, 2); } px(g, 4, 2, '#e8f4fc', 3, 1); px(g, 10, 6, '#e8f4fc', 4, 1); };
  const A = ['...##...', '..####..', '.######.', '...##...', '...##...', '...##...', '...##...', '........'];
  const rot = { up: (x, y) => [x, y], right: (x, y) => [7 - y, x], down: (x, y) => [7 - x, 7 - y], left: (x, y) => [y, 7 - x] };
  const T_: any = (THEMES as any).frigorifico = {
    Y: floor,
    x: wall,
    X: (g) => { wall(g); px(g, 1, 2, '#2a6ab0', 15, 8); px(g, 1, 2, '#8ac8f0', 15, 1); px(g, 3, 5, '#f4faff', 2, 2); px(g, 6, 4, '#f4faff', 6, 1); px(g, 6, 7, '#f4faff', 6, 1); },
    Z: (g) => { wall(g); px(g, 0, 2, '#2a6ab0', 15, 8); px(g, 0, 2, '#8ac8f0', 15, 1); px(g, 3, 4, '#f4faff', 6, 1); px(g, 3, 7, '#f4faff', 6, 1); px(g, 11, 5, '#f4faff', 2, 2); },
    N: (g) => { floor(g); px(g, 2, 2, '#3e5468', 12, 13); px(g, 3, 3, '#8aa6bc', 10, 11); for (let y = 5; y < 13; y += 2) px(g, 4, y, '#3e5468', 8, 1); px(g, 11, 4, '#6ae0a0', 1, 1); },
    A: (g) => { px(g, 0, 0, '#8a3a3a', T, T); px(g, 1, 0, '#b85a5a', 1, T); px(g, 14, 0, '#b85a5a', 1, T); px(g, 5, 6, '#b85a5a', 6, 1); px(g, 5, 11, '#b85a5a', 6, 1); },
    m: (g) => { floor(g); px(g, 1, 3, '#2a2a32', 14, 10); px(g, 2, 4, '#3e3e48', 12, 8); for (let x = 3; x < 13; x += 2) px(g, x, 6, '#2a2a32', 1, 4); },
    'Ϲ': (g) => { px(g, 0, 0, '#8a96a4', T, T); px(g, 0, 0, '#f2c02a', T, 1); px(g, 0, 15, '#f2c02a', T, 1); px(g, 0, 0, '#f2c02a', 1, T); px(g, 15, 0, '#f2c02a', 1, T); for (let i = 3; i < 13; i += 4) { px(g, i, 4, '#aab4c0', 2, 2); px(g, i + 2, 9, '#aab4c0', 2, 2); } },
    'ϻ': (g) => { wall(g); px(g, 0, 1, '#1e2a36', T, 2); for (const x of [2, 9]) { px(g, x + 1, 3, '#aab4c0', 1, 2); px(g, x, 5, '#c85a5a', 4, 8); px(g, x + 1, 5, '#e8908a', 1, 6); px(g, x + 2, 9, '#a03a3a', 2, 4); } },
  };
  // Cámara de frío (hielo que desliza), escaleras, puerta aislada, máquina de niebla y escritorio
  T_['ӵ'] = (g) => { px(g, 0, 0, '#bfe6f8', T, T); px(g, 0, 0, '#e4f6ff', T, 2); px(g, 0, 14, '#8cc4e4', T, 2); px(g, 2, 4, '#f4fcff', 5, 1); px(g, 3, 5, '#f4fcff', 1, 3); px(g, 9, 9, '#f4fcff', 4, 1); px(g, 12, 3, '#9ccfec', 1, 4); px(g, 5, 11, '#9ccfec', 4, 1); };
  T_['ӷ'] = (g) => { floor(g); px(g, 1, 2, '#3e5468', 14, 13); px(g, 2, 3, '#b9dcf0', 12, 11); px(g, 2, 3, '#f4fcff', 12, 2); px(g, 2, 7, '#8cc4e4', 12, 1); px(g, 7, 3, '#8cc4e4', 1, 11); px(g, 3, 9, '#f4fcff', 3, 1); px(g, 10, 11, '#f4fcff', 3, 1); };
  T_['Ӻ'] = (g) => { px(g, 0, 0, '#6f8aa2', T, T); for (let i = 0; i < 4; i++) { px(g, 1, 2 + i * 3, '#d4e0ea', 14, 2); px(g, 1, 4 + i * 3, '#7e92a6', 14, 1); } px(g, 0, 0, '#3e5468', 1, T); px(g, 15, 0, '#3e5468', 1, T); px(g, 0, 0, '#f2c02a', 1, 3); px(g, 15, 0, '#f2c02a', 1, 3); };
  T_['ӻ'] = (g) => { wall(g); px(g, 2, 1, '#3e5468', 12, 15); px(g, 3, 2, '#dce8f2', 10, 14); px(g, 3, 2, '#ffffff', 10, 1); px(g, 3, 9, '#9cb6cc', 10, 1); px(g, 10, 7, '#2a2a32', 2, 5); px(g, 10, 6, '#c8d4de', 2, 1); px(g, 4, 4, '#8ac8f0', 3, 2); px(g, 4, 12, '#8ac8f0', 5, 1); };
  T_['Ӹ'] = (g) => { floor(g); px(g, 1, 1, '#3e4856', 14, 14); px(g, 2, 2, '#8a96a4', 12, 11); px(g, 2, 2, '#c8d4de', 12, 1); for (let y = 5; y < 11; y += 2) px(g, 3, y, '#4e5868', 10, 1); px(g, 11, 3, '#6ae0a0', 2, 1); px(g, 3, 11, '#e8f4fc', 3, 2); px(g, 6, 11, '#d8e8f4', 5, 2); px(g, 8, 12, '#f4faff', 4, 2); };
  T_['ӹ'] = (g) => { floor(g); px(g, 0, 3, '#5a3e22', T, 11); px(g, 0, 3, '#a98f66', T, 3); px(g, 1, 14, '#3e2a16', 14, 2); px(g, 3, 5, '#f4f4f0', 4, 3); px(g, 9, 5, '#2a4a6a', 4, 2); px(g, 4, 6, '#9aa8b8', 2, 1); };
  for (const [dir, ch] of [['up', 'Ϣ'], ['down', 'Ϥ'], ['left', 'Ϧ'], ['right', 'Ϩ']]) {
    T_[ch] = (g) => {
      px(g, 0, 0, '#454a54', T, T); px(g, 0, 0, '#6a707c', T, 1); px(g, 0, 15, '#2a2e36', T, 1);
      const horiz = dir === 'left' || dir === 'right';
      for (let i = 2; i < T; i += 4) horiz ? px(g, i, 1, '#5a606c', 1, 14) : px(g, 1, i, '#5a606c', 14, 1); // rollers
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (A[y][x] === '#') { const [rx, ry] = (rot as any)[dir](x, y); px(g, rx * 2, ry * 2, '#f2c02a', 2, 2); px(g, rx * 2, ry * 2 + 1, '#b88a10', 2, 1); }
    };
  }
}

// Mecanismos de los gimnasios: compuerta, carro, bloque de granito, chorro de fuego, válvula, luces, enjambre, hélice, enredadera y barrera.
// Cada tile trae su propio fondo para verse igual en cualquier gimnasio; abiertos, la casilla vuelve a ser el piso del gimnasio.
{
  const base = (g, c = '#5a6270') => { px(g, 0, 0, c, T, T); px(g, 0, 15, '#00000040', T, 1); };
  DRAW['Ӽ'] = (g) => { base(g, '#3e4856'); for (let x = 1; x < T; x += 3) px(g, x, 1, '#aab4c0', 2, 14); px(g, 0, 0, '#f2c02a', T, 2); px(g, 0, 14, '#f2c02a', T, 2); for (let i = 0; i < 4; i++) px(g, 2 + i * 4, 6, '#2a303a', 1, 4); };
  DRAW['ӽ'] = (g) => { base(g, '#8a6a46'); px(g, 1, 1, '#5a3e22', 14, 12); px(g, 2, 2, '#a98f66', 12, 10); for (const y of [3, 7]) { px(g, 2, y, '#5a3e22', 12, 1); for (let x = 3; x < 13; x += 2) px(g, x, y + 1, ['#c85a5a', '#5a8ac8', '#6ab070', '#e8c04a'][(x >> 1) % 4], 1, 3); } px(g, 2, 13, '#2a2a32', 3, 3); px(g, 11, 13, '#2a2a32', 3, 3); };
  DRAW['Ӿ'] = (g) => { base(g, '#8c8c84'); px(g, 1, 2, '#6a6a64', 14, 13); px(g, 2, 3, '#b4b4ac', 12, 3); px(g, 2, 6, '#9a9a92', 12, 8); px(g, 5, 7, '#6a6a64', 1, 5); px(g, 10, 9, '#6a6a64', 3, 1); px(g, 3, 4, '#d8d8d0', 4, 1); };
  DRAW['ӿ'] = (g) => { base(g, '#2a2a32'); px(g, 4, 10, '#5a606c', 8, 5); px(g, 6, 8, '#7a8090', 4, 3); g.fillStyle = '#e8672c'; g.beginPath(); g.moveTo(8, 0); g.lineTo(13, 8); g.lineTo(3, 8); g.closePath(); g.fill(); g.fillStyle = '#f2c02a'; g.beginPath(); g.moveTo(8, 3); g.lineTo(11, 8); g.lineTo(5, 8); g.closePath(); g.fill(); };
  const lever = (on) => (g) => { base(g, '#4e5868'); px(g, 2, 2, '#2a303a', 12, 12); px(g, 3, 3, '#6a7280', 10, 10); px(g, 7, 3, on ? '#5ae08a' : '#e84a3a', 2, 10); px(g, 3, 7, on ? '#5ae08a' : '#e84a3a', 10, 2); px(g, 7, 7, '#f4f4f0', 2, 2); px(g, 2, 13, on ? '#5ae08a' : '#e84a3a', 12, 1); };
  DRAW['ԑ'] = lever(false); DRAW['Ԓ'] = lever(true);
  DRAW['ԓ'] = (g) => { base(g, '#3e4856'); px(g, 4, 3, '#1a1e26', 8, 10); px(g, 5, 4, '#2a303a', 6, 8); px(g, 7, 13, '#7a8090', 2, 2); };
  DRAW['Ԕ'] = (g) => { base(g, '#3e4856'); px(g, 3, 2, '#ffe88a40', 10, 12); px(g, 4, 3, '#f2c02a', 8, 10); px(g, 5, 4, '#fff6b0', 6, 7); px(g, 7, 13, '#7a8090', 2, 2); };
  DRAW['ԕ'] = (g) => { base(g, '#3e6a34'); for (const [x, y] of [[3, 3], [7, 2], [11, 4], [5, 7], [9, 8], [12, 10], [3, 11], [7, 12], [10, 6]]) { px(g, x, y, '#f2c02a', 2, 2); px(g, x, y + 1, '#2a2a32', 2, 1); px(g, x - 1, y, '#ffffff80', 1, 1); } px(g, 6, 5, '#2a2a32', 4, 1); };
  DRAW['Ԗ'] = (g) => { base(g, '#4a5160'); px(g, 7, 1, '#c8d0da', 2, 14); px(g, 1, 7, '#c8d0da', 14, 2); px(g, 3, 3, '#aab4c0', 2, 2); px(g, 11, 3, '#aab4c0', 2, 2); px(g, 3, 11, '#aab4c0', 2, 2); px(g, 11, 11, '#aab4c0', 2, 2); px(g, 6, 6, '#e84a3a', 4, 4); px(g, 7, 7, '#f4f4f0', 2, 2); };
  DRAW['ԗ'] = (g) => { base(g, '#3e5a2a'); for (const [x, y, w, h] of [[1, 2, 14, 2], [1, 7, 14, 2], [1, 12, 14, 2], [3, 0, 2, 16], [10, 0, 2, 16]]) px(g, x, y, '#6a4a22', w, h); for (const [x, y] of [[2, 1], [6, 6], [11, 8], [4, 11], [13, 3]]) { px(g, x, y, '#c8d0a0', 1, 3); px(g, x - 1, y + 1, '#c8d0a0', 3, 1); } for (const [x, y] of [[8, 4], [5, 9], [12, 13]]) px(g, x, y, '#c83a3a', 2, 2); };
  DRAW['Ԙ'] = (g) => { base(g, '#6a707c'); px(g, 0, 5, '#2a303a', T, 6); for (let x = 0; x < T; x += 4) { px(g, x, 6, '#f4f4f0', 2, 4); px(g, x + 2, 6, '#d83a3a', 2, 4); } px(g, 1, 3, '#2a303a', 2, 12); px(g, 13, 3, '#2a303a', 2, 12); px(g, 1, 1, '#f2c02a', 2, 2); };
}

// Instituto de Colonización (Trinidad, tierra): un galpón de campo con parcelas para arar. La tierra sin arar se vuelve
// surco al pisarla; cada parcela está cercada con alambre y se sale por su tranquera. Tacurús adentro de las parcelas,
// chacras ya sembradas donde no se llega.
{
  const soil = (g, r) => {
    px(g, 0, 0, '#c29a5e', T, T);
    for (let i = 0; i < 7; i++) px(g, r ? r.int(0, 14) : (i * 5) % 14, r ? r.int(0, 14) : (i * 7) % 14, '#d4b074', 2, 1);
    // grietas de tierra seca
    px(g, 2, 4, '#8e6a3a', 4, 1); px(g, 5, 5, '#8e6a3a', 1, 3); px(g, 6, 8, '#8e6a3a', 3, 1);
    px(g, 10, 2, '#8e6a3a', 1, 3); px(g, 11, 5, '#8e6a3a', 3, 1); px(g, 9, 11, '#8e6a3a', 4, 1); px(g, 12, 12, '#8e6a3a', 1, 2);
    px(g, 2, 12, '#7aa040', 1, 2); px(g, 3, 11, '#9ac858', 1, 2); px(g, 13, 8, '#7aa040', 1, 2);
    px(g, 0, 15, '#a8824a', T, 1); px(g, 15, 0, '#a8824a', 1, T);
  };
  DRAW['Ԛ'] = soil;
  DRAW['ԛ'] = (g) => {
    px(g, 0, 0, '#5a3a1e', T, T);
    for (let y = 1; y < T; y += 5) {
      px(g, 0, y, '#8a5a30', T, 2); px(g, 0, y, '#a8723c', T, 1); px(g, 0, y + 2, '#4a2e16', T, 1);
      for (let x = 2 + ((y >> 2) % 2) * 3; x < T; x += 6) { px(g, x, y - 1, '#6cc04c', 1, 2); px(g, x + 1, y - 1, '#9ae070', 1, 1); }
    }
  };
  const post = (g, x) => { px(g, x, 2, '#3e2a16', 3, 13); px(g, x + 1, 2, '#8a5e34', 1, 12); px(g, x, 1, '#a8784a', 3, 1); };
  DRAW['Ԝ'] = (g, r) => {
    soil(g, r);
    for (const y of [5, 8, 11]) { px(g, 0, y, '#4a4a52', T, 1); px(g, 0, y - 1, '#c8c8d0', T, 1); }
    post(g, 6); px(g, 5, 14, '#00000040', 5, 1);
  };
  DRAW['ԝ'] = (g, r) => {
    soil(g, r);
    post(g, 0); post(g, 13);
    for (const y of [4, 8, 12]) { px(g, 2, y, '#d8b070', 12, 2); px(g, 2, y + 1, '#8a6034', 12, 1); }
    for (let i = 0; i < 9; i++) px(g, 3 + i, 12 - i, '#c89a5a', 2, 1); // la diagonal de la tranquera
    px(g, 7, 7, '#f2c02a', 2, 2); // el candado del alambre
  };
  DRAW['Ԟ'] = (g, r) => {
    soil(g, r);
    post(g, 0); post(g, 13);
    px(g, 3, 1, '#d8b070', 2, 13); px(g, 3, 1, '#8a6034', 1, 13); // la tranquera abierta, contra el poste
  };
  DRAW['ԟ'] = (g, r) => {
    soil(g, r);
    px(g, 2, 14, '#00000040', 12, 1);
    px(g, 3, 8, '#7a4e28', 10, 7); px(g, 4, 5, '#8e5c30', 8, 4); px(g, 5, 3, '#a06a38', 6, 3); px(g, 6, 1, '#b07a44', 4, 3);
    px(g, 6, 2, '#c8925a', 1, 4); px(g, 5, 7, '#c8925a', 1, 5); px(g, 10, 9, '#5a3618', 1, 4); px(g, 8, 6, '#5a3618', 2, 1);
    px(g, 3, 13, '#9ac858', 1, 2); px(g, 12, 12, '#9ac858', 1, 3);
  };
  DRAW['Ԡ'] = (g) => {
    px(g, 0, 0, '#6a4424', T, T);
    for (let y = 0; y < T; y += 4) { px(g, 0, y + 3, '#4a2e16', T, 1); for (let x = 1; x < T; x += 3) { px(g, x, y, '#3f8a34', 2, 3); px(g, x, y, '#7ed858', 1, 1); px(g, x + 1, y + 1, '#c8e060', 1, 1); } }
  };
  // Sandial (Tranqueras): tierra colorada con la guía de hojas y dos sandías rayadas por casillero.
  DRAW['Ӂ'] = (g, r) => {
    px(g, 0, 0, '#9a4a26', T, T);
    for (let i = 0; i < 10; i++) px(g, r ? r.int(0, 14) : (i * 5) % 14, r ? r.int(0, 14) : (i * 7) % 14, '#b85e30', 2, 1);
    px(g, 0, 7, '#3f8a34', T, 2); // la guía
    for (const [x, y] of [[1, 5], [6, 9], [12, 5], [9, 3], [3, 10], [14, 10]] as [number, number][]) { px(g, x, y, '#4ea83c', 3, 2); px(g, x, y, '#86d860', 1, 1); }
    for (const [x, y, w] of [[2, 6, 6], [9, 8, 5]] as [number, number, number][]) {
      px(g, x, y + 4, 'rgba(0,0,0,0.25)', w, 1);
      px(g, x, y, '#2e7a2a', w, 4); px(g, x + 1, y - 1, '#2e7a2a', w - 2, 6);
      for (let k = x + 1; k < x + w - 1; k += 2) px(g, k, y - 1, '#1a4a1a', 1, 6); // las rayas
      px(g, x + 1, y, '#9ae070', 2, 1); // el brillo
    }
  };
  // el galpón: piso de tablones, paredes de chapa y madera con planos de las colonias y bolsas de semilla
  const t = (THEMES as any).gym_tierra;
  const planks = (g, r) => {
    px(g, 0, 0, '#c8a070', T, T);
    for (let y = 0; y < T; y += 4) { px(g, 0, y + 3, '#9a7448', T, 1); px(g, ((y * 5) % 13) + 1, y, '#9a7448', 1, 3); }
    px(g, 3, 1, '#dcb888', 3, 1); px(g, 10, 9, '#dcb888', 3, 1);
  };
  const wall = (g) => {
    px(g, 0, 0, '#7a4e2c', T, T);
    for (let x = 0; x < T; x += 4) { px(g, x, 0, '#5a3618', 1, 11); px(g, x + 1, 0, '#946238', 1, 11); }
    px(g, 0, 11, '#3e2a16', T, 5); px(g, 0, 10, '#c89a5a', T, 1); px(g, 0, 12, '#5a3a20', T, 1);
  };
  t.Y = planks;
  t.x = wall;
  t.N = (g, r) => { planks(g, r); px(g, 3, 14, '#00000040', 10, 1); px(g, 4, 1, '#3e2a16', 8, 14); px(g, 5, 1, '#946238', 6, 13); px(g, 5, 1, '#b07a44', 2, 13); px(g, 3, 3, '#5a3618', 10, 2); px(g, 3, 3, '#c89a5a', 10, 1); };
  t.m = (g, r) => { planks(g, r); px(g, 1, 3, '#4a2a14', 14, 10); px(g, 2, 4, '#8a5a30', 12, 8); for (let x = 3; x < 13; x += 2) px(g, x, 5, '#c89058', 1, 6); };
  t['ϻ'] = (g) => { // un plano de las colonias clavado en la pared
    wall(g);
    px(g, 2, 1, '#3e2a16', 12, 9); px(g, 3, 2, '#f0e0b8', 10, 7);
    px(g, 4, 3, '#9ac858', 3, 2); px(g, 8, 3, '#e8c070', 4, 2); px(g, 4, 6, '#e8c070', 2, 2); px(g, 7, 6, '#9ac858', 5, 2);
    px(g, 7, 3, '#6a4a2a', 1, 5); px(g, 4, 5, '#6a4a2a', 8, 1); px(g, 10, 6, '#d83a3a', 1, 1);
  };
  t['ϼ'] = (g, r) => { // bolsas de semilla apiladas
    planks(g, r);
    px(g, 1, 7, '#8a7a5a', 7, 8); px(g, 2, 8, '#e8dcc0', 5, 6); px(g, 8, 7, '#8a7a5a', 7, 8); px(g, 9, 8, '#e0d0a8', 5, 6);
    px(g, 4, 2, '#8a7a5a', 8, 7); px(g, 5, 3, '#f0e6cc', 6, 5); px(g, 6, 4, '#3f8a34', 4, 2); px(g, 7, 4, '#f2c02a', 1, 1);
    px(g, 3, 10, '#c83a2a', 3, 1); px(g, 10, 10, '#2a6ab0', 3, 1); px(g, 1, 15, '#00000050', 14, 1);
  };
}

// Interior cabin / ship door: a wooden door set in the panelled wall.
DRAW['Ϫ'] = (g) => {
  px(g, 0, 0, '#7a5a3a', T, T); px(g, 0, 0, '#9a7a56', T, 1);
  px(g, 2, 1, '#3e2a18', 12, 15); px(g, 3, 2, '#8a5a30', 10, 14); px(g, 3, 2, '#a8723c', 10, 1);
  px(g, 5, 4, '#bfe4ff', 6, 4); px(g, 5, 4, '#e8f6ff', 6, 1); px(g, 8, 4, '#3e2a18', 1, 4);
  px(g, 10, 10, '#f2c02a', 2, 2); px(g, 0, 15, '#4a3220', T, 1);
};

// Ship interiors and decks ("barco" theme): teak planking, white painted steel with portholes. Furniture keeps its default
// drawing but stands on teak (the default floor is swapped while it is drawn).
{
  const teak = (g, r) => { px(g, 0, 0, '#c4925a', T, T); for (let y = 0; y < T; y += 5) px(g, 0, y, '#8a6238', T, 1); px(g, 0, 1, '#d8a870', T, 1); px(g, r ? r.int(2, 13) : 6, 2, '#8a6238', 1, 3); };
  const steel = (g) => { px(g, 0, 0, '#eef3f7', T, T); px(g, 0, 11, '#2a5a9a', T, 2); px(g, 0, 13, '#c8d4de', T, 3); px(g, 0, 10, '#9aa8b8', T, 1); for (const x of [2, 7, 12]) px(g, x, 4, '#c0ccd8', 2, 1); };
  const on = (ch) => (g, r, f) => { const i0 = DRAW.i, x0 = DRAW.x; DRAW.i = teak; DRAW.x = steel; try { DRAW[ch](g, r, f); } finally { DRAW.i = i0; DRAW.x = x0; } };
  const B_: any = (THEMES as any).barco = roomTheme({ i: teak, x: steel }, (g) => teak(g, null), steel);
  for (const ch of ['T', 'n', 'm', 'E', 'N', 'B', 'P', 'X']) B_[ch] = on(ch);
  B_.X = (g) => { steel(g); px(g, 3, 1, '#8a96a4', 10, 10); px(g, 4, 2, '#2a3a5a', 8, 8); px(g, 5, 3, '#8ac8f0', 6, 6); px(g, 5, 3, '#d8f0ff', 6, 1); px(g, 3, 1, '#c8d4de', 10, 1); };
  B_.F = (g, r, f) => { DRAW['~'](g, r, f); px(g, 0, 7, '#f4f8fc', T, 2); px(g, 0, 9, '#9aa8b8', T, 1); for (const x of [1, 7, 13]) { px(g, x, 3, '#f4f8fc', 2, 10); px(g, x, 3, '#ffffff', 1, 10); } };
}
// Barco: la puerta va en acero blanco, con marco azul oscuro, ojo de buey, manija y la luz verde de salida encima,
// para que se lea como puerta entre las paredes con ventanas.
(THEMES as any).barco['Ϫ'] = (g) => {
  px(g, 0, 0, '#eef3f7', T, T); px(g, 0, 15, '#c8d4de', T, 1);
  px(g, 5, 0, '#2a8a4a', 6, 2); px(g, 6, 0, '#5af08a', 4, 1);
  px(g, 2, 2, '#1e2a40', 12, 14); px(g, 3, 3, '#a86a32', 10, 13); px(g, 3, 3, '#c8864a', 10, 1);
  px(g, 6, 4, '#1e2a40', 4, 4); px(g, 7, 5, '#9ad4ff', 2, 2); px(g, 7, 5, '#e8f6ff', 1, 1);
  px(g, 4, 10, '#8a5428', 8, 1); px(g, 4, 13, '#8a5428', 8, 1); px(g, 11, 9, '#f2c02a', 2, 2);
};
// Caseta de la cubierta del Buquebus: frente de acero con ventanal, techo gris con remaches y la chimenea vista de arriba.
DRAW['ԡ'] = (g) => {
  px(g, 0, 0, '#f2f5f8', T, T); px(g, 0, 12, '#2a5a9a', T, 2); px(g, 0, 14, '#c8d4de', T, 2);
  px(g, 1, 3, '#1e2a40', 14, 6); px(g, 2, 4, '#2a3550', 12, 4); px(g, 2, 4, '#5a9ad8', 12, 1); px(g, 8, 4, '#1e2a40', 1, 4);
};
DRAW['Ԣ'] = (g) => {
  px(g, 0, 0, '#c8d4de', T, T); px(g, 0, 0, '#dce4ec', T, 1);
  for (const y of [5, 11]) px(g, 0, y, '#aab6c4', T, 1);
  for (const x of [3, 11]) px(g, x, 2, '#8a96a4', 1, 1);
};
DRAW['ԣ'] = (g) => {
  DRAW['Ԣ'](g);
  px(g, 2, 2, '#1e2a40', 12, 12); px(g, 3, 3, '#f4f8fc', 10, 10); px(g, 3, 6, '#2a5a9a', 10, 2);
  px(g, 5, 5, '#1a1a24', 6, 6); px(g, 6, 6, '#3a3a46', 4, 4);
};
DRAW['Ϭ'] = (g, r) => {
  const t = (THEMES as any).barco.i; t(g, r);
  px(g, 1, 5, '#2a3a5a', 14, 8); px(g, 2, 4, '#f08a2a', 12, 8); px(g, 2, 4, '#ffb060', 12, 2); px(g, 2, 9, '#c86a1a', 12, 3);
  px(g, 3, 6, '#f4f8fc', 3, 2); px(g, 10, 6, '#f4f8fc', 3, 2); px(g, 1, 12, '#00000040', 14, 2);
};
DRAW['ϭ'] = (g, r) => {
  (THEMES as any).barco.i(g, r);
  px(g, 3, 3, '#2a3a5a', 10, 10); px(g, 4, 2, '#d83a3a', 8, 12); px(g, 3, 4, '#d83a3a', 10, 8);
  px(g, 6, 5, '#eef3f7', 4, 6); px(g, 5, 6, '#eef3f7', 6, 4); px(g, 7, 7, '#2a3a5a', 2, 2);
  px(g, 4, 6, '#f4f8fc', 2, 2); px(g, 10, 8, '#f4f8fc', 2, 2);
};

// Radio de Salto (tema «radio»): alfombra gris azulada, paredes con listones claros y zócalo de madera, la alfombra roja de
// la entrada, escritorios de la redacción y, como piezas propias, consolas, mesas con micrófonos, vidrios de estudio, puertas
// acolchadas con la luz de «al aire», estantes de discos, el rack del transmisor y la puerta de la dirección.
{
  const carpet = (g, r?) => {
    px(g, 0, 0, '#4c566c', T, T);
    for (let i = 0; i < 9; i++) px(g, r ? r.int(0, 15) : (i * 7) % 15, r ? r.int(0, 15) : (i * 5) % 15, i % 2 ? '#56627a' : '#434c60', 1, 1);
    px(g, 0, 15, '#3e4658', T, 1); px(g, 15, 0, '#3e4658', 1, T);
  };
  const wall = (g) => {
    px(g, 0, 0, '#d4c8ae', T, 11);
    for (const x of [1, 5, 9, 13]) { px(g, x, 2, '#bcae90', 1, 8); px(g, x + 1, 2, '#e4dac4', 1, 8); }
    px(g, 0, 0, '#ece4d2', T, 2); px(g, 0, 2, '#a8987a', T, 1);
    px(g, 0, 10, '#4a3222', T, 1); px(g, 0, 11, '#7a5438', T, 4); px(g, 0, 11, '#9a6e4a', T, 1); px(g, 0, 15, '#2a1c14', T, 1);
  };
  const R_: any = (THEMES as any).radio = roomTheme({}, (g) => carpet(g), wall);
  R_.Y = carpet; R_.i = carpet; R_.x = wall;
  R_.X = (g) => { wall(g); px(g, 2, 2, '#3e2a1c', 12, 8); px(g, 3, 3, '#7ab8e0', 10, 6); px(g, 3, 3, '#c4e4f6', 10, 1); px(g, 8, 3, '#3e2a1c', 1, 6); px(g, 4, 6, '#a8d4ee', 2, 1); };
  R_.A = (g) => { px(g, 0, 0, '#a8303a', T, T); px(g, 1, 0, '#e0b040', 1, T); px(g, 14, 0, '#e0b040', 1, T); px(g, 0, 0, '#c04450', T, 1); px(g, 5, 7, '#c04450', 6, 1); };
  R_.m = (g) => { carpet(g); px(g, 1, 3, '#2a1c14', 14, 10); px(g, 2, 4, '#6a4a30', 12, 8); for (let x = 3; x < 13; x += 2) px(g, x, 5, '#8a6446', 1, 6); };
  R_['Ӻ'] = (g) => { px(g, 0, 0, '#6a4a32', T, T); for (let i = 0; i < 4; i++) { px(g, 1, 2 + i * 3, '#c8a47a', 14, 2); px(g, 1, 4 + i * 3, '#5a3e28', 14, 1); } px(g, 0, 0, '#2a1c14', 1, T); px(g, 15, 0, '#2a1c14', 1, T); px(g, 1, 1, '#a8303a', 14, 1); };
  R_['ӹ'] = (g) => { carpet(g); px(g, 0, 3, '#3e2a1c', T, 11); px(g, 0, 3, '#8a6446', T, 3); px(g, 1, 14, '#2a1c14', 14, 2); px(g, 2, 4, '#f4f4f0', 4, 3); px(g, 9, 3, '#23283c', 5, 3); px(g, 10, 4, '#5ab0e8', 3, 1); };

  // Consola del control: cuerpo oscuro, filas de perillas, faders y un selector grande que dice qué estudio sale al aire.
  const console_ = (sel: 'A' | 'B' | null) => (g) => {
    carpet(g);
    px(g, 0, 4, '#1e2029', T, 11); px(g, 1, 5, '#3a3e4c', 14, 8); px(g, 0, 4, '#5a6070', T, 1);
    for (let x = 2; x < 14; x += 3) { px(g, x, 6, '#e8c040', 1, 1); px(g, x + 1, 6, '#e84a3a', 1, 1); px(g, x, 8, '#1e2029', 1, 4); px(g, x, 9 + (x % 3), '#f4f4f0', 2, 1); }
    px(g, 1, 14, '#111218', 14, 1);
    if (sel) { px(g, 11, 0, '#1e2029', 5, 5); px(g, 12, 1, sel === 'A' ? '#ff4a3a' : '#5ae08a', 3, 3); px(g, 13, 2, '#ffffff', 1, 1); }
    else { px(g, 2, 1, '#1e2029', 12, 4); for (let x = 3; x < 13; x++) px(g, x, 2 + (x % 3 ? 1 : 0), x < 10 ? '#5ae08a' : '#ffb040', 1, 3 - (x % 3 ? 1 : 0)); }
  };
  DRAW['Ԥ'] = console_('A'); DRAW['ԥ'] = console_('B'); DRAW['Ԧ'] = console_(null);
  // Mesa redonda del estudio: tapa de madera, dos micrófonos con su brazo y filtro, auriculares.
  DRAW['ԧ'] = (g) => {
    carpet(g);
    blob(g, 8, 8, 7, 6, '#3e2a1c'); blob(g, 8, 8, 6, 5, '#a8784e'); px(g, 4, 4, '#c8966a', 6, 1);
    // dos micrófonos en diagonal (uno de cada lado de la mesa), con su brazo y la rejilla plateada
    px(g, 3, 6, '#2a2a32', 4, 1); blob(g, 7, 6, 1.6, 1.6, '#c8ccd8'); px(g, 7, 6, '#ffffff', 1, 1);
    px(g, 9, 10, '#2a2a32', 4, 1); blob(g, 9, 10, 1.6, 1.6, '#c8ccd8'); px(g, 9, 10, '#ffffff', 1, 1);
    // auriculares y el guion
    px(g, 3, 10, '#14141a', 3, 1); px(g, 3, 11, '#c83a3a', 1, 1); px(g, 5, 11, '#c83a3a', 1, 1);
    px(g, 10, 4, '#f4f4f0', 3, 3); px(g, 10, 5, '#9aa0ac', 3, 1);
  };
  // Vidrio entre el control y el estudio: antepecho de madera, el vidrio celeste con reflejos y el marco oscuro.
  DRAW['Ԩ'] = (g) => {
    px(g, 0, 0, '#2a2e38', T, T); px(g, 1, 1, '#9ad0ec', 14, 9); px(g, 1, 1, '#d4eefa', 14, 1); px(g, 3, 3, '#e8f8ff', 1, 4); px(g, 4, 2, '#e8f8ff', 1, 2); px(g, 10, 6, '#c4e6f6', 3, 1);
    px(g, 0, 10, '#7a5438', T, 5); px(g, 0, 10, '#9a6e4a', T, 1); px(g, 0, 15, '#2a1c14', T, 1);
  };
  // Puerta acolchada del estudio: cerrada con la luz roja encendida arriba; abierta, el vano con la luz apagada.
  DRAW['ԩ'] = (g) => {
    wall(g);
    px(g, 2, 3, '#2a1c14', 12, 13); px(g, 3, 4, '#7a2a34', 10, 12);
    for (const [x, y] of [[5, 6], [10, 6], [5, 10], [10, 10], [7, 8]]) px(g, x, y, '#a8404c', 1, 1);
    px(g, 11, 9, '#e0b040', 2, 1);
    px(g, 4, 0, '#2a1c14', 8, 3); px(g, 5, 0, '#ff3a2a', 6, 2); px(g, 6, 0, '#ffd0c8', 4, 1);
  };
  DRAW['Ԫ'] = (g) => {
    carpet(g);
    px(g, 0, 0, '#2a1c14', 2, T); px(g, 14, 0, '#2a1c14', 2, T); px(g, 2, 0, '#7a2a34', 2, 14); px(g, 2, 0, '#a8404c', 1, 14);
    px(g, 5, 0, '#2a1c14', 6, 2); px(g, 6, 0, '#5a2a24', 4, 1);
  };
  // Estante de la discoteca: lomos de discos de colores en dos repisas.
  DRAW['ԫ'] = (g) => {
    carpet(g);
    px(g, 0, 1, '#3e2a1c', T, 14); px(g, 1, 2, '#6a4a30', 14, 12);
    const cols = ['#e84a3a', '#2a2a2a', '#f2c040', '#3a7ad8', '#f4f4f0', '#5ab05a', '#a84ad8', '#2a2a2a'];
    for (const y0 of [2, 8]) { for (let x = 1; x < 15; x++) px(g, x, y0, cols[(x * 3 + y0) % cols.length], 1, 5); px(g, 0, y0 + 5, '#3e2a1c', T, 1); }
    px(g, 1, 15, '#00000050', 14, 1);
  };
  // Cartel de «al aire» en la pared: la caja roja encendida con letras blancas.
  DRAW['Ԭ'] = (g) => {
    wall(g);
    px(g, 1, 3, '#2a1c14', 14, 7); px(g, 2, 4, '#e83a2a', 12, 5); px(g, 2, 4, '#ff7a6a', 12, 1);
    for (const x of [3, 5, 9, 11]) px(g, x, 5, '#ffffff', 1, 3);
    px(g, 3, 5, '#ffffff', 2, 1); px(g, 3, 6, '#ffffff', 2, 1); px(g, 9, 5, '#ffffff', 2, 1); px(g, 9, 6, '#ffffff', 2, 1); px(g, 7, 5, '#ffffff', 1, 3);
  };
  // Pared del estudio: paneles acústicos de espuma en damero.
  DRAW['ԭ'] = (g) => {
    wall(g);
    for (let y = 2; y < 10; y += 4) for (let x = 0; x < T; x += 4) { const odd = ((x + y) >> 2) % 2; px(g, x, y, odd ? '#3a3e4c' : '#4a5060', 4, 4); for (let k = 0; k < 4; k += 2) odd ? px(g, x, y + k, '#2a2e38', 4, 1) : px(g, x + k, y, '#3a3e4c', 1, 4); }
  };
  // Rack del transmisor: gabinete negro con equipos, lucecitas y un medidor.
  DRAW['Ԯ'] = (g) => {
    carpet(g);
    px(g, 2, 0, '#111218', 12, 15); px(g, 3, 1, '#2a2e38', 10, 13);
    for (let y = 2; y < 13; y += 3) { px(g, 3, y, '#4a5060', 10, 2); px(g, 4, y, y % 2 ? '#5ae08a' : '#ffb040', 1, 1); px(g, 6, y, '#ff3a2a', 1, 1); px(g, 9, y, '#7ab8e0', 3, 1); }
    px(g, 2, 15, '#00000050', 12, 1);
  };
  // Puerta de la dirección: madera lustrada con la chapa dorada y la cerradura.
  DRAW['ԯ'] = (g) => {
    wall(g);
    px(g, 2, 1, '#2a1c14', 12, 15); px(g, 3, 2, '#8a5a34', 10, 14); px(g, 3, 2, '#a8723c', 10, 1);
    px(g, 4, 5, '#6a4426', 3, 9); px(g, 9, 5, '#6a4426', 3, 9);
    px(g, 5, 3, '#e0b040', 6, 2); px(g, 6, 3, '#fff0a0', 4, 1);
    px(g, 11, 9, '#e0b040', 2, 2); px(g, 11, 11, '#2a1c14', 1, 1);
  };
}

// Aduana de Rivera (tema «aduana»): piso de granito claro, paredes verde institucional con franja azul, y piezas propias:
// los pórticos escáner de cada carril (luz roja: suena la alarma al pasar; verde: apagado), la máquina de rayos X del
// equipaje, los postes con cinta de la fila, los paneles de monitoreo que prenden y apagan los escáneres, las cabinas
// de control con vidrio, los estantes y pallets del depósito de decomisos, y la pared con el escudo.
{
  const floor = (g, r?) => {
    px(g, 0, 0, '#d8d4cc', T, T);
    for (let i = 0; i < 10; i++) px(g, r ? r.int(0, 15) : (i * 7) % 15, r ? r.int(0, 15) : (i * 11) % 15, i % 3 ? '#c4beb4' : '#ece8e0', 1, 1);
    px(g, 0, 15, '#b8b2a8', T, 1); px(g, 15, 0, '#b8b2a8', 1, T);
  };
  const wall = (g) => {
    px(g, 0, 0, '#cfe0d0', T, 11);
    px(g, 0, 0, '#e8f2e8', T, 2); px(g, 0, 2, '#a8c0aa', T, 1);
    px(g, 0, 6, '#2a5a9a', T, 2); px(g, 0, 6, '#4a7ac0', T, 1);
    px(g, 0, 10, '#3e5a44', T, 1); px(g, 0, 11, '#6a8a70', T, 4); px(g, 0, 11, '#8aa890', T, 1); px(g, 0, 15, '#24382a', T, 1);
  };
  const A_: any = (THEMES as any).aduana = roomTheme({}, (g) => floor(g), wall);
  A_.Y = floor; A_.i = floor; A_.x = wall;
  A_.X = (g) => { wall(g); px(g, 2, 2, '#3e5a44', 12, 8); px(g, 3, 3, '#9ad0ec', 10, 6); px(g, 3, 3, '#d4eefa', 10, 1); px(g, 8, 3, '#3e5a44', 1, 6); px(g, 4, 6, '#c4e6f6', 2, 1); };
  // franja de piso que marca el recorrido (amarilla y negra en el borde de cada carril)
  A_.A = (g) => { floor(g); px(g, 0, 0, '#f2c02a', T, T); for (let x = -16; x < T; x += 6) for (let y = 0; y < T; y++) { const xx = x + y; if (xx >= 0 && xx < T) px(g, xx, y, '#2a2a32', 2, 1); } px(g, 0, 0, '#ffe070', T, 1); };
  A_.m = (g) => { floor(g); px(g, 1, 3, '#24382a', 14, 10); px(g, 2, 4, '#3e5a44', 12, 8); for (let x = 3; x < 13; x += 2) px(g, x, 5, '#5a7a60', 1, 6); };
  A_['Ӻ'] = (g) => { px(g, 0, 0, '#8a9488', T, T); for (let i = 0; i < 4; i++) { px(g, 1, 2 + i * 3, '#d8d4cc', 14, 2); px(g, 1, 4 + i * 3, '#6a7468', 14, 1); } px(g, 0, 0, '#24382a', 1, T); px(g, 15, 0, '#24382a', 1, T); px(g, 1, 0, '#f2c02a', 14, 1); };
  // archivo de la jefatura: gabinetes metálicos de cuatro cajones con su tarjetero
  A_.B = (g) => { floor(g); px(g, 1, 0, '#3a4a56', 14, 15); for (let y = 1; y < 14; y += 3) { px(g, 2, y, '#9aaab6', 5, 2); px(g, 9, y, '#9aaab6', 5, 2); px(g, 4, y + 1, '#2a3440', 1, 1); px(g, 11, y + 1, '#2a3440', 1, 1); px(g, 3, y, '#f4f4f0', 2, 1); px(g, 10, y, '#f4f4f0', 2, 1); } px(g, 1, 15, '#00000050', 14, 1); };
  A_['ӹ'] = (g) => { floor(g); px(g, 0, 3, '#2a3440', T, 11); px(g, 0, 3, '#8a7050', T, 3); px(g, 1, 14, '#1a2028', 14, 2); px(g, 2, 4, '#f4f4f0', 4, 3); px(g, 3, 5, '#2a5a9a', 2, 1); px(g, 9, 3, '#23283c', 5, 3); px(g, 10, 4, '#7ab8e0', 3, 1); px(g, 7, 4, '#c83a3a', 1, 2); };

  // Pórtico escáner de un carril, de frente: dos columnas grises, el dintel con la luz y la línea de espera en el piso.
  const arch = (on: boolean) => (g) => {
    floor(g);
    px(g, 0, 13, '#f2c02a', T, 2); for (let x = 0; x < T; x += 4) px(g, x, 13, '#2a2a32', 2, 2);
    for (const x of [0, 13]) { px(g, x, 2, OUTLINE, 3, 13); px(g, x + 1, 3, '#b8c0c8', 1, 11); px(g, x, 14, '#5a626c', 3, 2); }
    px(g, 0, 0, OUTLINE, T, 4); px(g, 1, 1, '#8a96a4', 14, 2); px(g, 1, 1, '#c8d0d8', 14, 1);
    px(g, 6, 1, on ? '#ff3a2a' : '#3ae07a', 4, 2); px(g, 7, 1, on ? '#ffc0b0' : '#c0ffd8', 2, 1);
    if (on) { px(g, 3, 4, '#ff3a2a40', 10, 9); for (let y = 5; y < 13; y += 3) px(g, 3, y, '#ff6a5a90', 10, 1); }
  };
  DRAW['Ⴀ'] = arch(true); DRAW['Ⴁ'] = arch(false);
  // Máquina de rayos X: el túnel con sus cortinas de goma, la cinta y el monitor arriba.
  DRAW['Ⴂ'] = (g) => {
    floor(g);
    px(g, 0, 3, OUTLINE, T, 12); px(g, 1, 4, '#c8ccd4', 14, 10); px(g, 1, 4, '#e8ecf2', 14, 1);
    px(g, 4, 6, '#14141a', 8, 6); for (let x = 5; x < 12; x += 2) px(g, x, 6, '#3a3a44', 1, 5);
    px(g, 0, 12, '#3a3e48', T, 2); for (let x = 1; x < T; x += 3) px(g, x, 12, '#6a707c', 1, 1);
    px(g, 10, 0, OUTLINE, 6, 4); px(g, 11, 1, '#4a8ad8', 4, 2); px(g, 12, 1, '#f2c02a', 1, 1); px(g, 2, 5, '#2a5a9a', 1, 1);
  };
  // Postes cromados con la cinta roja de la fila (se unen con el vecino).
  DRAW['Ⴃ'] = (g) => {
    floor(g);
    for (const x of [1, 13]) { px(g, x, 4, OUTLINE, 2, 10); px(g, x, 5, '#d8dce4', 1, 8); px(g, x - 1, 13, '#5a606c', 4, 2); px(g, x, 3, '#8a929c', 2, 2); }
    px(g, 0, 6, '#c8302a', T, 2); px(g, 3, 8, '#c8302a', 10, 1); px(g, 0, 6, '#e8604a', T, 1);
    px(g, 0, 15, '#00000030', T, 1);
  };
  // Panel de monitoreo de un carril: dos pantallas que muestran el pórtico; la perilla dice si el escáner está prendido.
  const panel = (on: boolean) => (g) => {
    floor(g);
    px(g, 0, 5, OUTLINE, T, 10); px(g, 1, 6, '#4a5260', 14, 7); px(g, 0, 5, '#6a7480', T, 1);
    for (const x of [1, 9]) { px(g, x, 0, OUTLINE, 6, 6); px(g, x + 1, 1, '#1a2430', 4, 4); px(g, x + 2, 2, on ? '#3ae07a' : '#ff3a2a', 2, 2); }
    px(g, 3, 8, '#1e2029', 10, 3); for (let x = 4; x < 12; x += 2) px(g, x, 9, x % 4 ? '#f2c02a' : '#7ab8e0', 1, 1);
    px(g, 12, 11, on ? '#3ae07a' : '#ff3a2a', 2, 2); px(g, 1, 14, '#111218', 14, 1);
  };
  DRAW['Ⴄ'] = panel(false); DRAW['Ⴅ'] = panel(true);
  // Cabina de control: mostrador de madera con el vidrio arriba, el sello y la ranura de los documentos.
  DRAW['Ⴆ'] = (g) => {
    floor(g);
    px(g, 0, 1, OUTLINE, T, 14); px(g, 1, 2, '#a8d8f0', 14, 6); px(g, 1, 2, '#e0f4ff', 14, 1); px(g, 3, 3, '#ffffff', 1, 3); px(g, 0, 1, '#5a626c', 1, 8); px(g, 15, 1, '#5a626c', 1, 8);
    px(g, 0, 8, '#2a5a9a', T, 2); px(g, 5, 8, '#14141a', 6, 1);
    px(g, 1, 10, '#a8784e', 14, 4); px(g, 1, 10, '#c8966a', 14, 1); px(g, 3, 11, '#c83a3a', 2, 2); px(g, 3, 10, '#6a4426', 2, 1);
    px(g, 0, 15, '#00000050', T, 1);
  };
  // Estante del depósito: cajas selladas, botellas, una cubierta y bolsas, con su etiqueta de decomiso.
  DRAW['Ⴇ'] = (g) => {
    floor(g);
    px(g, 0, 0, '#3a4048', T, 15); px(g, 1, 1, '#6a7078', 14, 13);
    px(g, 0, 7, '#3a4048', T, 1); px(g, 0, 14, '#3a4048', T, 1);
    px(g, 1, 2, '#c8904a', 5, 5); px(g, 1, 2, '#e0a868', 5, 1); px(g, 2, 4, '#c8302a', 3, 1);
    for (const x of [8, 10, 12]) { px(g, x, 3, '#3a8a4a', 1, 4); px(g, x, 2, '#2a2a32', 1, 1); }
    blob(g, 4.5, 11, 3, 2.6, '#1e1e24'); blob(g, 4.5, 11, 1.4, 1.1, '#5a5a64');
    px(g, 9, 9, '#e8e0c8', 5, 5); px(g, 9, 9, '#f4f0e0', 5, 1); px(g, 10, 11, '#c8302a', 3, 1);
    px(g, 0, 15, '#00000050', T, 1);
  };
  // Pallet con cajas envueltas en film y la cinta roja de «decomiso».
  DRAW['Ⴈ'] = (g) => {
    floor(g);
    px(g, 1, 13, '#8a5a2e', 14, 2); for (const x of [2, 7, 12]) px(g, x, 14, '#5a3a1c', 2, 1);
    px(g, 1, 2, OUTLINE, 14, 11); px(g, 2, 3, '#c8904a', 6, 4); px(g, 8, 3, '#d8a060', 6, 4); px(g, 2, 7, '#d8a060', 6, 5); px(g, 8, 7, '#c8904a', 6, 5);
    px(g, 2, 3, '#ffffff40', 12, 9); px(g, 3, 4, '#ffffff90', 1, 6);
    px(g, 1, 6, '#c8302a', 14, 2); px(g, 4, 6, '#ffffff', 1, 1); px(g, 7, 6, '#ffffff', 2, 1); px(g, 11, 6, '#ffffff', 1, 1);
  };
  // Pared con el escudo de la aduana y las dos banderas.
  DRAW['Ⴉ'] = (g) => {
    wall(g);
    px(g, 1, 1, '#f4f4f0', 6, 4); for (let y = 1; y < 5; y += 2) px(g, 1, y, '#4a8ad8', 6, 1); px(g, 1, 1, '#f4f4f0', 2, 2); px(g, 1, 1, '#f2c02a', 1, 1);
    px(g, 9, 1, '#2a9a4a', 6, 4); px(g, 11, 2, '#f2c02a', 2, 2); px(g, 12, 2, '#2a5a9a', 1, 1);
    px(g, 5, 5, OUTLINE, 6, 6); px(g, 6, 6, '#2a5a9a', 4, 4); px(g, 7, 7, '#f2c02a', 2, 2);
  };
}

// Mi Zoo (Rivera). Afuera, la entrada del parque: quincho de paja con el emblema del ñandú, paredes de troncos con
// enredadera, el cartel «MI ZOO» de madera pintada, un mural de fauna y la ventanilla de la boletería. Adentro (tema
// «zoo»): piso de baldosas de barro, paredes de madera con zócalo verde, el mapa del parque, afiches, el portón que da
// al parque, los molinetes con su barra, la ventanilla de venta de entradas y el exhibidor de folletos.
{
  const STRAW = ['#f8dc84', '#e0b04a', '#b8862e', '#7a5418'];
  const thatch = (g) => {
    const [li, ba, mi, dk] = STRAW;
    px(g, 0, 0, ba, T, T);
    for (let y = 0; y < T; y += 4) {
      px(g, 0, y + 3, dk, T, 1);
      for (let x = (y / 4) % 2 ? 1 : 3; x < T; x += 4) { px(g, x, y, li, 1, 2); px(g, x + 1, y + 1, mi, 1, 2); }
    }
    px(g, 0, 0, li, T, 1);
  };
  const logs = (g) => {
    px(g, 0, 0, '#8a5630', T, T);
    for (let y = 0; y < T; y += 4) { px(g, 0, y, '#b07846', T, 1); px(g, 0, y + 3, '#5a361c', T, 1); px(g, (y * 5) % 13, y + 1, '#6a4024', 2, 1); }
  };
  const ivy = (g, x0: number) => { for (const [x, y] of [[0, 1], [1, 3], [0, 5], [2, 6], [1, 8]]) { px(g, x0 + x, y, '#2f8a3a', 2, 2); px(g, x0 + x, y, '#5ac85a', 1, 1); } };
  DRAW['Ꭰ'] = thatch;
  // Emblema: un escudo redondo de madera con la cabeza del ñandú.
  DRAW['Ꭱ'] = (g) => {
    thatch(g);
    blob(g, 8, 8, 7.4, 7.4, OUTLINE); blob(g, 8, 8, 6.3, 6.3, '#2f7a3a'); blob(g, 8, 8, 5, 5, '#f4ecd0');
    px(g, 7, 4, '#6a5a4a', 2, 7); px(g, 8, 3, '#6a5a4a', 3, 2); px(g, 11, 4, '#e8a02a', 2, 1); px(g, 9, 3, '#111', 1, 1);
    px(g, 5, 10, '#6a5a4a', 6, 2); px(g, 6, 12, '#3a3028', 1, 1); px(g, 9, 12, '#3a3028', 1, 1);
  };
  DRAW['Ꭲ'] = (g) => { logs(g); ivy(g, 1); ivy(g, 12); px(g, 0, 12, STONE, T, 4); px(g, 0, 12, STONE_LI, T, 1); px(g, 0, 15, STONE_DK, T, 1); };
  // Cartel «MI ZOO» en tres piezas: tabla verde con letras amarillas y un borde de troncos.
  const FONT: Record<string, string[]> = {
    M: ['1.1', '111', '111', '1.1', '1.1'], I: ['111', '.1.', '.1.', '.1.', '111'], Z: ['111', '..1', '.1.', '1..', '111'], O: ['111', '1.1', '1.1', '1.1', '111'],
  };
  const sign = (part: number) => (g) => {
    logs(g);
    g.save(); g.translate(-part * T, 0);
    px(g, 1, 2, OUTLINE, 46, 11); px(g, 2, 3, '#2f7a3a', 44, 9); px(g, 2, 3, '#4a9a4a', 44, 1); px(g, 2, 11, '#1f5a28', 44, 1);
    let x = 6;
    for (const ch of 'MI ZOO') {
      if (ch === ' ') { x += 3; continue; }
      FONT[ch].forEach((row, y) => [...row].forEach((b, dx) => { if (b === '1') { px(g, x + dx * 2, 5 + y, '#1f4a1c', 2, 1); px(g, x + dx * 2, 4 + y, '#ffd84a', 2, 1); } }));
      x += 7;
    }
    g.restore();
    px(g, 0, 13, STONE, T, 3); px(g, 0, 13, STONE_LI, T, 1); px(g, 0, 15, STONE_DK, T, 1);
  };
  DRAW['Ꭳ'] = sign(0); DRAW['Ꭴ'] = sign(1); DRAW['Ꭵ'] = sign(2);
  // Mural: un carpincho y unas hojas pintados sobre los troncos.
  DRAW['Ꭶ'] = (g) => {
    logs(g);
    px(g, 1, 1, '#f4ecd0', 14, 10); px(g, 1, 1, '#ffffff', 14, 1);
    blob(g, 4, 3, 2, 1.5, '#5ac85a'); blob(g, 12, 2.5, 2, 1.5, '#3a9a44'); px(g, 1, 9, '#7ac860', 14, 2);
    blob(g, 8, 7, 4.2, 2.6, '#8a5a30'); px(g, 11, 5, '#8a5a30', 3, 3); px(g, 13, 5, '#111', 1, 1); px(g, 5, 9, '#5a3a1c', 1, 2); px(g, 10, 9, '#5a3a1c', 1, 2);
    px(g, 0, 11, '#5a361c', T, 1);
    px(g, 0, 12, STONE, T, 4); px(g, 0, 12, STONE_LI, T, 1); px(g, 0, 15, STONE_DK, T, 1);
  };
  // Ventanilla de la boletería: marco verde, vidrio con la rejilla para hablar, el repisa de madera y el cartelito.
  DRAW['Ꭷ'] = (g) => {
    logs(g);
    px(g, 2, 0, OUTLINE, 12, 3); px(g, 3, 1, '#ffd84a', 10, 1); px(g, 5, 1, '#2f7a3a', 1, 1); px(g, 7, 1, '#2f7a3a', 2, 1); px(g, 10, 1, '#2f7a3a', 1, 1);
    px(g, 2, 3, OUTLINE, 12, 9); px(g, 3, 4, '#2f7a3a', 10, 7); px(g, 4, 5, '#a8d8f0', 8, 5); px(g, 4, 5, '#e0f4ff', 8, 1);
    blob(g, 8, 8, 1.6, 1.6, '#5a6a78'); px(g, 7, 8, '#a8b4c0', 2, 1);
    px(g, 1, 11, '#c8966a', 14, 2); px(g, 1, 11, '#e0b480', 14, 1);
    px(g, 0, 13, STONE, T, 3); px(g, 0, 13, STONE_LI, T, 1); px(g, 0, 15, STONE_DK, T, 1);
  };

  // --- adentro
  const floor = (g, r?) => {
    px(g, 0, 0, '#d89a6a', T, T);
    px(g, 0, 7, '#b8784a', T, 1); px(g, 0, 15, '#b8784a', T, 1); px(g, 7, 0, '#b8784a', 1, 7); px(g, 15, 8, '#b8784a', 1, 7);
    px(g, 1, 1, '#e8b080', 5, 1); px(g, 9, 9, '#e8b080', 5, 1);
    if (r) for (let i = 0; i < 3; i++) px(g, r.int(0, 15), r.int(0, 15), '#c8885a', 1, 1);
  };
  const wall = (g) => {
    px(g, 0, 0, '#b07846', T, 11);
    for (let x = 0; x < T; x += 4) { px(g, x, 0, '#c8905a', 1, 11); px(g, x + 3, 0, '#8a5630', 1, 11); }
    px(g, 0, 0, '#d8a870', T, 1);
    px(g, 0, 11, '#2f7a3a', T, 4); px(g, 0, 11, '#4a9a4a', T, 1); px(g, 0, 15, '#1f4a24', T, 1);
  };
  const Z: any = (THEMES as any).zoo = roomTheme({}, (g) => floor(g), wall);
  Z.i = floor; Z.Y = floor; Z.x = wall;
  Z.X = (g) => { wall(g); px(g, 2, 1, '#5a361c', 12, 9); px(g, 3, 2, '#9ad0ec', 10, 7); px(g, 3, 2, '#d4eefa', 10, 1); blob(g, 5, 7, 2.2, 1.4, '#5ac85a'); blob(g, 11, 6.5, 2.4, 1.8, '#3a9a44'); px(g, 8, 2, '#5a361c', 1, 7); };
  // sendero de pasto sintético que lleva a los molinetes
  Z.A = (g) => { floor(g); px(g, 0, 0, '#4a9a4a', T, T); for (let i = 0; i < 12; i++) px(g, (i * 7) % 16, (i * 5) % 16, i % 2 ? '#6ac060' : '#3a8a3a', 1, 2); };
  Z.m = (g) => { floor(g); px(g, 1, 3, '#1f4a24', 14, 10); px(g, 2, 4, '#2f7a3a', 12, 8); px(g, 6, 6, '#f4ecd0', 4, 4); px(g, 7, 7, '#8a5a30', 2, 2); };
  // Mapa del parque en dos piezas: los cuatro sectores con su color y el «usted está aquí».
  const map = (part: number) => (g) => {
    wall(g);
    g.save(); g.translate(-part * T, 0);
    px(g, 2, 1, OUTLINE, 28, 11); px(g, 3, 2, '#f4ecd0', 26, 9);
    px(g, 4, 3, '#2f7a3a', 11, 3); px(g, 17, 3, '#a89a8a', 11, 3); px(g, 4, 7, '#d8c060', 11, 3); px(g, 17, 7, '#5aa8d8', 11, 3);
    for (const [x, y] of [[6, 4], [9, 3], [12, 5]]) px(g, x, y, '#1f5a28', 2, 1);
    for (const [x, y] of [[19, 4], [23, 3], [26, 5]]) px(g, x, y, '#7a6a5a', 2, 1);
    px(g, 20, 8, '#3a7ab0', 5, 1); px(g, 7, 8, '#b89a30', 4, 1);
    px(g, 15, 2, '#e8d8b0', 2, 9); px(g, 15, 9, '#e0263a', 2, 2);
    g.restore();
  };
  DRAW['Ꭸ'] = map(0); DRAW['Ꭹ'] = map(1);
  // Afiche de fauna: un yacaré sobre fondo celeste.
  DRAW['Ꭺ'] = (g) => {
    wall(g);
    px(g, 3, 1, OUTLINE, 10, 10); px(g, 4, 2, '#8ac8e8', 8, 8); px(g, 4, 7, '#3a8a4a', 8, 3);
    px(g, 5, 5, '#5a7a3a', 6, 2); px(g, 10, 5, '#5a7a3a', 2, 1); px(g, 6, 4, '#4a6a2a', 1, 1); px(g, 8, 4, '#4a6a2a', 1, 1); px(g, 10, 4, '#ffd84a', 1, 1);
  };
  // Portón al parque: reja verde con el pasto y los árboles del otro lado.
  DRAW['Ꭻ'] = (g) => {
    px(g, 0, 0, '#8ac8e8', T, 6); px(g, 0, 6, '#4a9a4a', T, 9); blob(g, 4, 5, 4, 3, '#2f7a3a'); blob(g, 12, 4, 4, 3.5, '#3a8a3a');
    px(g, 0, 0, '#1f4a24', T, 2);
    for (let x = 1; x < T; x += 3) px(g, x, 2, '#1f4a24', 1, 13);
    px(g, 0, 8, '#1f4a24', T, 1); px(g, 0, 15, '#1f4a24', T, 1);
  };
  // Molinete: poste de acero con los tres brazos y la lucecita verde.
  DRAW['Ꭼ'] = (g) => {
    floorUnder(g);
    px(g, 3, 14, SHADOW, 10, 2);
    px(g, 5, 3, OUTLINE, 6, 12); px(g, 6, 4, '#c8d0d8', 4, 10); px(g, 6, 4, '#eef2f6', 1, 10);
    px(g, 1, 7, OUTLINE, 14, 3); px(g, 2, 8, '#8a96a4', 12, 1);
    px(g, 7, 1, OUTLINE, 2, 3); px(g, 7, 2, '#3ae07a', 2, 1);
  };
  // Barra de los molinetes: baranda de caño que corta el paso (se une con la vecina).
  DRAW['Ꭽ'] = (g) => {
    floorUnder(g);
    px(g, 0, 13, SHADOW, T, 2);
    px(g, 0, 5, OUTLINE, T, 3); px(g, 0, 6, '#c8d0d8', T, 1);
    px(g, 0, 10, OUTLINE, T, 2); px(g, 0, 10, '#a8b0bc', T, 1);
    px(g, 7, 5, OUTLINE, 2, 10); px(g, 7, 6, '#eef2f6', 1, 8);
  };
  // Ventanilla de la boletería por dentro: mostrador de madera con el vidrio, la caja y los talonarios de entradas.
  DRAW['Ꭾ'] = (g) => {
    floorUnder(g);
    px(g, 0, 1, OUTLINE, T, 14); px(g, 0, 2, '#a8d8f0', T, 5); px(g, 0, 2, '#e0f4ff', T, 1); px(g, 3, 3, '#ffffff', 1, 3);
    px(g, 0, 7, '#2f7a3a', T, 2); px(g, 0, 9, '#a8784e', T, 5); px(g, 0, 9, '#c8966a', T, 1);
    px(g, 2, 10, '#f4ecd0', 3, 2); px(g, 3, 10, '#e0263a', 1, 2); px(g, 10, 10, '#3a3e48', 4, 3); px(g, 11, 10, '#7ab8e0', 2, 1);
    px(g, 0, 15, '#00000040', T, 1);
  };
  // Exhibidor de folletos: estante con folletos de colores.
  DRAW['Ꭿ'] = (g) => {
    floorUnder(g);
    px(g, 3, 15, SHADOW, 10, 1);
    px(g, 2, 1, OUTLINE, 12, 14); px(g, 3, 2, '#8a5630', 10, 12);
    const cols = ['#e0263a', '#3a9a44', '#3f86e0', '#f2c02a', '#e88a2a', '#8a5ac8'];
    for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) { const c = cols[r * 2 + k]; px(g, 4 + k * 4, 3 + r * 4, c, 3, 3); px(g, 4 + k * 4, 3 + r * 4, '#ffffff', 3, 1); }
  };
}

// Bicicletería El Pedal (Tacuarembó). Afuera: techo de chapa acanalada verde con el emblema (rueda y piñón), una
// franja de ladrillo con el cartel «EL PEDAL» azul de letras amarillas, el toldo a rayas rojas y blancas y, abajo, las
// dos vidrieras con un casco y una rueda, y cubiertas colgadas en los costados. Adentro (tema «bicicleteria»): piso de
// cemento alisado, pared crema con franja azul sobre zócalo de ladrillo, ruedas y cámaras colgadas, el tablero de
// herramientas, el afiche de la vuelta ciclista, los exhibidores (vacíos hasta que llega el camión de Rivera), el banco
// de trabajo, el soporte con la bicicleta de un cliente, la pila de cubiertas y el estante de repuestos.
{
  const CH = ['#7ae0c4', '#3aa88e', '#26806c', '#175a4c']; // chapa: brillo, base, sombra, canaleta
  const BRICK = '#c4603a', BRICK_LI = '#e08a5a', BRICK_DK = '#8a3a22', MORTAR = '#e8c09a';
  const NAVY = '#1f3a7a', NAVY_LI = '#3a5aa8', GOLD = '#ffd84a', GOLD_DK = '#b88a1a';
  const RED = '#e0263a', RED_DK = '#a01a2a', WHITE = '#f6f2ea';
  const TIRE = '#2a2630', TIRE_LI = '#4a4652', RIM = '#c8ccd4', RIM_LI = '#f0f2f6';
  const chapa = (g) => {
    px(g, 0, 0, CH[1], T, T);
    for (let x = 0; x < T; x += 4) { px(g, x, 0, CH[0], 1, T); px(g, x + 2, 0, CH[2], 1, T); px(g, x + 3, 0, CH[3], 1, T); }
    // tornillos y el solape de las chapas
    px(g, 0, 7, CH[3], T, 1); px(g, 0, 8, CH[0], T, 1);
    for (let x = 1; x < T; x += 8) { px(g, x, 3, '#e8f4f0', 1, 1); px(g, x + 4, 11, '#e8f4f0', 1, 1); }
    px(g, 0, 15, CH[3], T, 1);
  };
  const brick = (g, h = T) => {
    px(g, 0, 0, MORTAR, T, h);
    for (let y = 0; y + 3 <= h; y += 4) {
      for (let x = (y >> 2) % 2 ? -4 : 0; x < T; x += 8) {
        const x0 = Math.max(0, x), w = Math.min(T, x + 7) - x0;
        px(g, x0, y, BRICK, w, 3); px(g, x0, y, BRICK_LI, w, 1); px(g, x0, y + 2, BRICK_DK, w, 1);
      }
    }
  };
  /** Rueda de bici vista de frente: cubierta negra, llanta plateada, rayos y la maza. */
  const wheel = (g, cx: number, cy: number, r: number) => {
    blob(g, cx, cy, r + 1, r + 1, OUTLINE); blob(g, cx, cy, r, r, TIRE); blob(g, cx, cy, r - 1, r - 1, RIM);
    blob(g, cx, cy, r - 1.8, r - 1.8, '#5a6470');
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) for (let k = 1; k < r - 1; k++) px(g, Math.round(cx - 0.5 + dx * k), Math.round(cy - 0.5 + dy * k), RIM_LI, 1, 1);
    px(g, Math.round(cx - 1), Math.round(cy - 1), OUTLINE, 2, 2);
  };
  /** Bicicleta de costado (ruedas de radio 3): cuadro de color, asiento, manubrio. */
  const bike = (g, col: string, colDk: string, dy = 0) => {
    for (const cx of [4, 12]) { blob(g, cx, 10 + dy, 3.6, 3.6, OUTLINE); blob(g, cx, 10 + dy, 2.7, 2.7, TIRE); blob(g, cx, 10 + dy, 1.7, 1.7, RIM); px(g, cx - 1, 9 + dy, '#5a6470', 1, 1); }
    // cuadro: caño inferior, superior, del asiento y horquilla
    for (let k = 0; k < 5; k++) px(g, 5 + k, 9 - Math.floor(k / 2) + dy, col, 1, 2);
    px(g, 6, 6 + dy, col, 5, 1); px(g, 6, 7 + dy, colDk, 5, 1);
    px(g, 6, 6 + dy, col, 1, 4); px(g, 11, 6 + dy, col, 1, 4); px(g, 12, 9 + dy, colDk, 1, 1);
    px(g, 4, 9 + dy, colDk, 3, 1);
    px(g, 5, 4 + dy, OUTLINE, 3, 2); px(g, 5, 4 + dy, '#3a3640', 3, 1); // asiento
    px(g, 11, 4 + dy, OUTLINE, 1, 2); px(g, 10, 3 + dy, OUTLINE, 3, 1); px(g, 12, 3 + dy, TIRE_LI, 1, 1); // manubrio
    px(g, 7, 10 + dy, '#8a8e98', 2, 1); // plato
  };
  const SHADE = 'rgba(35,22,46,0.22)';

  // --- afuera
  DRAW['\u13B0'] = chapa;
  DRAW['\u13B1'] = (g) => {
    chapa(g);
    blob(g, 8, 8, 7.4, 7.4, OUTLINE); blob(g, 8, 8, 6.4, 6.4, GOLD); blob(g, 7.3, 7.2, 5, 5, '#ffe88a');
    // piñón: dientes alrededor de la rueda
    for (const [x, y] of [[7, 1], [7, 14], [1, 7], [14, 7], [3, 3], [12, 3], [3, 12], [12, 12]]) px(g, x, y, GOLD_DK, 2, 2);
    blob(g, 8, 8, 4.4, 4.4, OUTLINE); blob(g, 8, 8, 3.4, 3.4, '#5a6470');
    for (let k = -3; k <= 3; k++) { px(g, 8 + k, 8, RIM_LI, 1, 1); px(g, 8, 8 + k, RIM_LI, 1, 1); }
    px(g, 7, 7, RED, 2, 2);
  };
  const awning = (g, x0: number) => {
    // toldo: rayas rojas y blancas de dos píxeles con el borde festoneado abajo
    for (let x = 0; x < T; x++) px(g, x, 12, ((x + x0) >> 1) % 2 ? WHITE : RED, 1, 3);
    px(g, 0, 12, OUTLINE, T, 1); px(g, 0, 13, 'rgba(255,255,255,0.25)', T, 1);
    for (let x = 0; x < T; x++) if ((x + x0) % 4 !== 3) px(g, x, 15, ((x + x0) >> 1) % 2 ? '#d8d0c4' : RED_DK, 1, 1);
  };
  DRAW['\u13B2'] = (g) => {
    brick(g, 12); awning(g, 0);
    // cartelito colgante redondo con una bicicleta
    px(g, 7, 1, OUTLINE, 3, 1); px(g, 8, 2, OUTLINE, 1, 1);
    blob(g, 8.5, 7, 4.4, 4.4, OUTLINE); blob(g, 8.5, 7, 3.5, 3.5, WHITE);
    blob(g, 6.5, 8, 1.4, 1.4, RED); blob(g, 10.5, 8, 1.4, 1.4, RED); blob(g, 6.5, 8, 0.6, 0.6, WHITE); blob(g, 10.5, 8, 0.6, 0.6, WHITE);
    px(g, 7, 6, RED, 3, 1); px(g, 8, 7, RED, 1, 1); px(g, 9, 5, OUTLINE, 2, 1);
  };
  // Cartel en tres piezas: tabla azul con borde dorado y «EL PEDAL» en letras amarillas con sombra.
  const FONT: Record<string, string[]> = {
    E: ['1111', '1...', '111.', '1...', '1...', '1111'], L: ['1...', '1...', '1...', '1...', '1...', '1111'],
    P: ['111.', '1..1', '1..1', '111.', '1...', '1...'], D: ['111.', '1..1', '1..1', '1..1', '1..1', '111.'],
    A: ['.11.', '1..1', '1..1', '1111', '1..1', '1..1'],
  };
  const sign = (part: number) => (g) => {
    brick(g, 12);
    g.save(); g.translate(-part * T, 0);
    px(g, 1, 1, OUTLINE, 46, 11); px(g, 2, 2, GOLD_DK, 44, 9); px(g, 3, 3, NAVY, 42, 7); px(g, 3, 3, NAVY_LI, 42, 1);
    let x = 6;
    for (const ch of 'EL PEDAL') {
      if (ch === ' ') { x += 3; continue; }
      FONT[ch].forEach((row, y) => [...row].forEach((b, dx) => { if (b === '1') { px(g, x + dx + 1, 4 + y, '#0c1a3a', 1, 1); px(g, x + dx, 3 + y, GOLD, 1, 1); } }));
      x += 5;
    }
    g.restore();
    awning(g, part * T);
  };
  DRAW['\u13B3'] = sign(0); DRAW['\u13B4'] = sign(1); DRAW['\u13B5'] = sign(2);
  const plinth = (g) => { px(g, 0, 13, STONE, T, 3); px(g, 0, 13, STONE_LI, T, 1); px(g, 0, 15, STONE_DK, T, 1); };
  DRAW['\u13B6'] = (g) => {
    brick(g); plinth(g);
    // gancho y una cubierta colgada
    px(g, 7, 0, '#5a6470', 2, 2);
    blob(g, 8, 6.5, 5.2, 5.2, OUTLINE); blob(g, 8, 6.5, 4.3, 4.3, TIRE); blob(g, 7.4, 5.8, 3.3, 3.3, TIRE_LI); blob(g, 8, 6.5, 2.6, 2.6, OUTLINE); blob(g, 8, 6.5, 1.8, 1.8, MORTAR);
    for (const [x, y] of [[4, 4], [11, 4], [4, 9], [11, 9]]) px(g, x, y, '#1a1620', 1, 1);
  };
  DRAW['\u13B7'] = (g) => {
    brick(g); plinth(g);
    // vidriera: marco verde de chapa, vidrio celeste con reflejo, un casco rojo y una rueda en exhibición
    px(g, 1, 0, OUTLINE, 14, 13); px(g, 2, 1, CH[2], 12, 11); px(g, 3, 2, '#a8d8f0', 10, 9); px(g, 3, 2, '#d8f0ff', 10, 1);
    blob(g, 10, 7.5, 3.2, 3.2, OUTLINE); blob(g, 10, 7.5, 2.4, 2.4, TIRE); blob(g, 10, 7.5, 1.5, 1.5, RIM); px(g, 10, 7, '#5a6470', 1, 1);
    blob(g, 5.5, 8, 2.4, 1.8, OUTLINE); blob(g, 5.5, 7.6, 1.8, 1.3, RED); px(g, 4, 7, '#ff7a8a', 2, 1); px(g, 3, 9, OUTLINE, 6, 1);
    px(g, 3, 10, '#c8a070', 10, 1); // repisa
    for (const [x, y] of [[4, 3], [5, 4], [12, 3]]) px(g, x, y, '#ffffff', 1, 1);
    px(g, 2, 12, CH[3], 12, 1);
  };

  // --- adentro
  const floor = (g, r?) => {
    px(g, 0, 0, '#b4b0a8', T, T);
    px(g, 0, 0, '#c8c4bc', T, 1); px(g, 0, 15, '#94908a', T, 1); px(g, 15, 0, '#94908a', 1, T); px(g, 0, 0, '#c8c4bc', 1, T);
    for (const [x, y] of [[3, 4], [10, 2], [6, 11], [12, 9]]) px(g, x, y, '#a4a098', 2, 1);
    if (r && r.int(0, 9) === 0) blob(g, r.int(4, 11), r.int(4, 11), 2.4, 1.4, 'rgba(40,40,50,0.18)'); // mancha de grasa
  };
  const wall = (g) => {
    px(g, 0, 0, '#f4e2b0', T, 11);
    px(g, 0, 0, '#fff2cc', T, 2); px(g, 0, 2, '#d8c088', T, 1);
    px(g, 0, 6, NAVY_LI, T, 2); px(g, 0, 6, '#5a7ac8', T, 1);
    px(g, 0, 10, BRICK_DK, T, 1);
    for (let y = 11; y < 15; y += 2) { px(g, 0, y, BRICK, T, 1); px(g, 0, y + 1, MORTAR, T, 1); for (let x = (y >> 1) % 2 ? 2 : 6; x < T; x += 8) px(g, x, y, MORTAR, 1, 1); }
    px(g, 0, 15, OUTLINE, T, 1);
  };
  const B: any = (THEMES as any).bicicleteria = roomTheme({}, (g) => floor(g), wall);
  B.i = floor; B.x = wall;
  B.X = (g) => { wall(g); px(g, 2, 1, OUTLINE, 12, 9); px(g, 3, 2, '#9ad0ec', 10, 7); px(g, 3, 2, '#d4eefa', 10, 1); px(g, 8, 2, OUTLINE, 1, 7); px(g, 3, 9, '#d8c088', 10, 1); };
  B.m = (g) => { floor(g); px(g, 1, 3, OUTLINE, 14, 10); px(g, 2, 4, NAVY, 12, 8); px(g, 3, 5, GOLD, 10, 1); px(g, 3, 10, GOLD, 10, 1); };
  // ruedas y cámaras colgadas de ganchos
  DRAW['\u13B8'] = (g) => {
    wallUnder(g);
    px(g, 4, 0, '#5a6470', 1, 2); px(g, 11, 0, '#5a6470', 1, 2);
    wheel(g, 4.5, 6, 4);
    blob(g, 11.5, 5.5, 3.6, 4.2, OUTLINE); blob(g, 11.5, 5.5, 2.7, 3.3, '#3a3640'); blob(g, 11.5, 5.5, 1.6, 2.2, '#f4e2b0'); // cámara enrollada
    px(g, 10, 9, OUTLINE, 1, 2); px(g, 10, 10, '#c8ccd4', 1, 1);
  };
  // tablero perforado con llaves, destornillador, inflador y un rollo de cinta
  DRAW['\u13B9'] = (g) => {
    wallUnder(g);
    px(g, 1, 1, OUTLINE, 14, 10); px(g, 2, 2, '#c89860', 12, 8);
    for (let y = 3; y < 10; y += 2) for (let x = 3; x < 14; x += 2) px(g, x, y, '#9a7040', 1, 1);
    px(g, 3, 3, '#c8ccd4', 1, 6); px(g, 2, 3, '#c8ccd4', 3, 1); px(g, 2, 8, '#c8ccd4', 3, 1); // llave
    px(g, 6, 3, RED, 2, 3); px(g, 6, 6, '#c8ccd4', 1, 3); px(g, 7, 6, '#c8ccd4', 1, 3); // destornillador
    px(g, 9, 3, '#3a3640', 2, 6); px(g, 9, 3, '#5a5660', 1, 6); px(g, 8, 3, '#3a3640', 4, 1); // inflador
    blob(g, 12.5, 6.5, 1.8, 1.8, GOLD); blob(g, 12.5, 6.5, 0.8, 0.8, '#c89860');
  };
  // afiche de la vuelta ciclista: sol amarillo, cerros verdes y un ciclista de perfil
  DRAW['\u13BA'] = (g) => {
    wallUnder(g);
    px(g, 2, 0, OUTLINE, 12, 11); px(g, 3, 1, '#8ac8f0', 10, 9);
    blob(g, 10, 3.5, 2, 2, GOLD);
    px(g, 3, 7, '#4a9a4a', 10, 3); blob(g, 5, 7.5, 3, 1.6, '#3a8a3a');
    px(g, 4, 8, OUTLINE, 2, 2); px(g, 9, 8, OUTLINE, 2, 2); px(g, 5, 7, RED, 5, 1); px(g, 6, 5, RED, 2, 2); px(g, 7, 4, '#f2c8a0', 1, 1);
    px(g, 3, 1, RED, 10, 1); px(g, 3, 9, WHITE, 10, 1); for (const x of [4, 7, 10]) px(g, x, 9, NAVY, 2, 1);
  };
  /** Exhibidor de piso: dos caños con las ranuras para la rueda. */
  const rack = (g) => {
    floorUnder(g);
    px(g, 0, 14, SHADE, T, 2);
    px(g, 0, 12, OUTLINE, T, 3); px(g, 0, 12, '#8a96a4', T, 1); px(g, 0, 13, '#5a6470', T, 1);
    for (const x of [2, 9]) { px(g, x, 8, OUTLINE, 5, 5); px(g, x + 1, 9, '#c8d0d8', 3, 3); px(g, x + 2, 9, '#5a6470', 1, 3); }
  };
  DRAW['\u13BB'] = rack;
  DRAW['\u13BC'] = (g) => {
    rack(g);
    bike(g, RED, RED_DK, -1);
  };
  DRAW['\u13C7'] = (g) => { rack(g); bike(g, '#3a8ae0', '#1f5aa8', -1); };
  // banco de trabajo: tapa de madera con morsa, llaves y un balde de piezas; cajones abajo
  DRAW['\u13BD'] = (g) => {
    floorUnder(g);
    px(g, 0, 14, SHADE, T, 2);
    px(g, 0, 2, OUTLINE, T, 13); px(g, 0, 3, '#c8905a', T, 3); px(g, 0, 3, '#e0aa70', T, 1); px(g, 0, 6, '#8a5630', T, 1);
    px(g, 0, 7, '#7a4a28', T, 7); for (const x of [1, 9]) { px(g, x, 8, '#a86a3a', 6, 5); px(g, x + 2, 10, GOLD, 2, 1); }
    px(g, 2, 0, OUTLINE, 5, 4); px(g, 3, 1, '#3a6ac0', 3, 2); px(g, 4, 0, '#c8ccd4', 1, 1); // morsa azul
    px(g, 9, 2, '#c8ccd4', 4, 1); px(g, 12, 1, '#c8ccd4', 1, 3); // llave
    px(g, 13, 3, OUTLINE, 2, 2); px(g, 13, 3, RED, 2, 1);
  };
  // soporte de taller: pie de tres patas, el brazo con la pinza y la bicicleta del cliente levantada
  DRAW['\u13BE'] = (g) => {
    floorUnder(g);
    px(g, 2, 14, SHADE, 12, 2);
    px(g, 7, 7, OUTLINE, 2, 8); px(g, 7, 7, '#5a6470', 1, 8); px(g, 4, 14, OUTLINE, 8, 1); px(g, 5, 14, '#5a6470', 6, 1);
    bike(g, '#8a4ac8', '#5a2a8a', -4);
    px(g, 6, 3, OUTLINE, 4, 2); px(g, 7, 3, '#e0263a', 2, 1); // pinza
  };
  // pila de cubiertas nuevas: cada una con el costado redondeado, la banda de rodamiento y la etiqueta amarilla arriba
  DRAW['\u13BF'] = (g) => {
    floorUnder(g);
    px(g, 1, 14, SHADE, 14, 2);
    for (let k = 0; k < 4; k++) {
      const y = 11 - k * 3;
      px(g, 2, y, OUTLINE, 12, 4); px(g, 1, y + 1, OUTLINE, 14, 2);
      px(g, 2, y + 1, TIRE, 12, 2); px(g, 3, y + 1, TIRE_LI, 10, 1);
      for (let x = 4; x < 12; x += 3) px(g, x, y + 2, '#6a6672', 2, 1);
    }
    // la de arriba, vista desde arriba: el agujero del centro
    blob(g, 8, 2.5, 6, 2.5, OUTLINE); blob(g, 8, 2.5, 5, 1.6, TIRE_LI); blob(g, 8, 2.5, 2.4, 0.9, '#1a1620');
    px(g, 11, 6, GOLD, 3, 2); px(g, 11, 6, '#fff0a0', 1, 1);
  };
  // estante de repuestos: cajitas de colores, rollos de cadena, asientos y cámaras en caja
  DRAW['\u13C6'] = (g) => {
    floorUnder(g);
    px(g, 0, 15, SHADE, T, 1);
    px(g, 0, 0, OUTLINE, T, 15); px(g, 1, 1, '#8a5630', 14, 13);
    for (const y of [5, 10]) { px(g, 1, y, '#5a361c', 14, 1); px(g, 1, y - 1, '#a86a3a', 14, 1); }
    const box = ['#e0263a', '#3a8ae0', '#f2c02a', '#3aa84a', '#f2a02a'];
    for (let k = 0; k < 4; k++) { px(g, 2 + k * 3, 1, box[k], 3, 3); px(g, 2 + k * 3, 1, '#ffffff', 1, 1); }
    px(g, 2, 6, '#3a3640', 4, 3); px(g, 3, 7, '#c8ccd4', 2, 1); px(g, 7, 6, '#3a3640', 3, 3); px(g, 11, 6, box[4], 3, 3); // asiento, cadena
    for (let k = 0; k < 3; k++) { blob(g, 3.5 + k * 4.5, 12.5, 1.8, 1.8, TIRE); blob(g, 3.5 + k * 4.5, 12.5, 0.8, 0.8, '#8a5630'); }
  };
}

// Catedral de San Fernando (Maldonado): fachada neoclásica blanca con pilastras, dos campanarios con cúpula y cruz, el
// portón de madera bajo el frontón y, en el techo, la cúpula del crucero. No se entra: es parte del paisaje de la plaza.
{
  const CREAM = '#f4ecd8', CREAM_LI = '#fffaf0', CREAM_DK = '#cfc2a4', CREAM_SH = '#a89a7c';
  const SLATE = ['#a8b4c4', '#7a8aa0', '#5a6a80', '#2e3a4c'];
  const roof = (g) => { shingles(g, SLATE, 4); px(g, 0, 0, '#c8d2de', T, 1); };
  const tower = (g) => {
    px(g, 0, 0, CREAM, T, T); px(g, 0, 0, CREAM_LI, 2, T); px(g, 14, 0, CREAM_DK, 2, T);
    px(g, 0, 7, CREAM_DK, T, 1); px(g, 0, 15, CREAM_SH, T, 1);
  };
  const cross = (g, x: number, y: number) => { px(g, x, y, '#c89a2a', 1, 4); px(g, x - 1, y + 1, '#c89a2a', 3, 1); px(g, x, y, '#ffe07a', 1, 1); };
  // cúpula del campanario: tambor blanco y media naranja gris azulada con la cruz
  DRAW['Ꮐ'] = (g) => {
    roof(g);
    px(g, 2, 9, OUTLINE, 12, 7); px(g, 3, 10, CREAM, 10, 6); px(g, 3, 10, CREAM_LI, 10, 1);
    for (const x of [4, 8, 11]) px(g, x, 12, '#3a3428', 1, 3);
    blob(g, 8, 9, 5.5, 5, OUTLINE); blob(g, 8, 9, 4.6, 4.2, SLATE[1]); blob(g, 7, 8, 3, 2.6, SLATE[0]); px(g, 3, 9, OUTLINE, 10, 1);
    cross(g, 8, 1);
  };
  DRAW['Ꮑ'] = (g) => roof(g);
  // techo con la cúpula del crucero (más grande, con linterna)
  DRAW['Ꮒ'] = (g) => {
    roof(g);
    blob(g, 8, 10, 7, 6, OUTLINE); blob(g, 8, 10, 6, 5, SLATE[1]); blob(g, 6.5, 8.5, 3.6, 2.8, SLATE[0]);
    for (const x of [4, 8, 12]) px(g, x, 6, SLATE[2], 1, 8);
    px(g, 6, 2, OUTLINE, 4, 4); px(g, 7, 3, CREAM, 2, 3); cross(g, 8, 0);
  };
  // campanario: ventana en arco con la campana
  DRAW['Ꮓ'] = (g) => {
    tower(g);
    px(g, 4, 1, OUTLINE, 8, 6); px(g, 5, 2, '#3a3428', 6, 5); px(g, 5, 1, OUTLINE, 6, 1); px(g, 4, 1, CREAM, 1, 1); px(g, 11, 1, CREAM, 1, 1);
    blob(g, 8, 4.5, 1.6, 1.6, '#e0b040'); px(g, 7, 5, '#ffe07a', 1, 1);
    px(g, 5, 9, OUTLINE, 6, 5); px(g, 6, 10, '#6a8ab0', 4, 4); px(g, 6, 10, '#a8c8e8', 4, 1);
  };
  // fachada: pilastras y ventanas altas
  DRAW['Ꮔ'] = (g) => {
    px(g, 0, 0, CREAM, T, T);
    px(g, 0, 0, CREAM_DK, T, 2); px(g, 0, 0, CREAM_LI, T, 1);
    px(g, 0, 2, CREAM_LI, 2, 12); px(g, 1, 2, CREAM_SH, 1, 12); px(g, 14, 2, CREAM_LI, 2, 12); px(g, 15, 2, CREAM_SH, 1, 12);
    px(g, 5, 4, OUTLINE, 6, 8); px(g, 6, 5, '#6a8ab0', 4, 7); px(g, 6, 5, '#a8c8e8', 4, 1); px(g, 5, 4, CREAM, 1, 1); px(g, 10, 4, CREAM, 1, 1);
    px(g, 0, 13, CREAM_DK, T, 3); px(g, 0, 15, CREAM_SH, T, 1);
  };
  // portón de madera con el frontón triangular
  DRAW['Ꮕ'] = (g) => {
    px(g, 0, 0, CREAM, T, T); px(g, 0, 0, CREAM_LI, T, 1);
    for (let i = 0; i < 4; i++) px(g, 4 - i, 0 + i, CREAM_SH, 8 + i * 2, 1);
    px(g, 3, 5, OUTLINE, 10, 11); px(g, 4, 6, '#7a4a24', 8, 10); px(g, 4, 6, '#9a6a3a', 8, 1); px(g, 7, 6, '#4a2a14', 2, 10);
    px(g, 3, 5, CREAM, 1, 1); px(g, 12, 5, CREAM, 1, 1); px(g, 6, 11, '#e0b040', 1, 1); px(g, 9, 11, '#e0b040', 1, 1);
  };
}

// Torre de Niebla (tema «torre»): piso de rejilla de acero, paredes de hormigón manchadas por la niebla, y piezas propias:
// los difusores (soplando con la válvula roja, cerrados con la verde), la cortina de niebla espesa que tapa el paso,
// los tanques de niebla, la pared de caños y el núcleo del transmisor con su baliza.
{
  const floor = (g, r?) => {
    px(g, 0, 0, '#4a525e', T, T);
    for (let y = 0; y < T; y += 4) for (let x = (y >> 2) % 2 ? 2 : 0; x < T; x += 4) { px(g, x, y, '#5e6874', 2, 1); px(g, x + 1, y + 1, '#3a4048', 1, 1); }
    px(g, 0, 15, '#2e343c', T, 1); px(g, 15, 0, '#2e343c', 1, T);
  };
  const wall = (g) => {
    px(g, 0, 0, '#8a8e96', T, 12);
    for (const [x, y] of [[2, 3], [9, 5], [5, 8], [12, 2]]) px(g, x, y, '#7a7e86', 3, 1);
    px(g, 0, 0, '#a8acb4', T, 1); px(g, 0, 3, '#c8ccd4a0', T, 2); px(g, 3, 5, '#d8dce490', 6, 1);
    px(g, 0, 12, '#5a3e8a', T, 1); px(g, 0, 13, '#4a4e56', T, 2); px(g, 0, 15, '#22262c', T, 1);
  };
  const W_: any = (THEMES as any).torre = roomTheme({}, (g) => floor(g), wall);
  W_.Y = floor; W_.i = floor; W_.x = wall;
  W_.X = (g) => { wall(g); px(g, 2, 2, '#2e343c', 12, 9); px(g, 3, 3, '#c8d0dc', 10, 7); px(g, 3, 3, '#eef2f8', 10, 2); px(g, 5, 6, '#f4f6fa', 6, 2); px(g, 8, 3, '#2e343c', 1, 7); };
  W_.A = (g) => { px(g, 0, 0, '#5a3e8a', T, T); px(g, 1, 0, '#8a6ac8', 1, T); px(g, 14, 0, '#8a6ac8', 1, T); px(g, 5, 7, '#7a5ab0', 6, 1); };
  W_.m = (g) => { floor(g); px(g, 1, 3, '#22262c', 14, 10); px(g, 2, 4, '#3a3e46', 12, 8); for (let x = 3; x < 13; x += 2) px(g, x, 5, '#22262c', 1, 6); };
  W_['Ӻ'] = (g) => { px(g, 0, 0, '#3a4048', T, T); for (let i = 0; i < 4; i++) { px(g, 1, 2 + i * 3, '#8a929c', 14, 2); px(g, 1, 4 + i * 3, '#2e343c', 14, 1); } px(g, 0, 0, '#f2c02a', 1, T); px(g, 15, 0, '#f2c02a', 1, T); };
  W_['ӹ'] = (g) => { floor(g); px(g, 0, 3, '#22262c', T, 11); px(g, 0, 3, '#6a5a8a', T, 3); px(g, 1, 14, '#14161a', 14, 2); px(g, 2, 4, '#f4f4f0', 4, 3); px(g, 9, 3, '#14141a', 5, 3); px(g, 10, 4, '#8a6ac8', 3, 1); };
  W_['Ӹ'] = (g) => { floor(g); px(g, 1, 1, '#2e343c', 14, 14); px(g, 2, 2, '#6a707c', 12, 11); px(g, 2, 2, '#9aa2ac', 12, 1); for (let y = 5; y < 11; y += 2) px(g, 3, y, '#3e4450', 10, 1); px(g, 11, 3, '#c86af2', 2, 1); px(g, 3, 11, '#e8f4fc', 3, 2); px(g, 6, 11, '#d8e8f4', 5, 2); };
  W_['Э'] = (g) => { floor(g); px(g, 2, 3, OUTLINE, 12, 12); px(g, 3, 4, '#a8784e', 10, 10); px(g, 3, 4, '#c8966a', 10, 1); px(g, 3, 8, '#6a4426', 10, 1); for (const [x, y] of [[5, 5], [9, 6], [7, 10]]) { px(g, x, y, '#a86ae0', 2, 2); px(g, x, y, '#e0c0ff', 1, 1); } };
  W_['Ԯ'] = (g) => { floor(g); px(g, 2, 0, '#111218', 12, 15); px(g, 3, 1, '#2a2e38', 10, 13); for (let y = 2; y < 13; y += 3) { px(g, 3, y, '#4a5060', 10, 2); px(g, 4, y, y % 2 ? '#c86af2' : '#ffb040', 1, 1); px(g, 6, y, '#ff3a2a', 1, 1); px(g, 9, y, '#7ab8e0', 3, 1); } px(g, 2, 15, '#00000050', 12, 1); };

  // Difusor de niebla: un caño que sube del piso, la boquilla y la válvula. Soplando, larga bocanadas que se mueven.
  const emitter = (on: boolean) => (g, _r, f = 0) => {
    floor(g);
    px(g, 5, 9, OUTLINE, 6, 6); px(g, 6, 10, '#8a929c', 4, 5); px(g, 6, 10, '#b8c0c8', 1, 5);
    px(g, 3, 6, OUTLINE, 10, 4); px(g, 4, 7, '#6a707c', 8, 2); px(g, 4, 7, '#9aa2ac', 8, 1);
    blob(g, 12.5, 12, 2.2, 2.2, OUTLINE); blob(g, 12.5, 12, 1.5, 1.5, on ? '#e83a2a' : '#3ac86a'); px(g, 12, 11, '#ffffff', 1, 1);
    if (on) {
      const k = f % 4;
      for (const [x, y, s] of [[4, 3, 2.6], [9, 2, 2.4], [6, 0, 2]] as [number, number, number][]) blob(g, x + ((k + x) % 3) - 1, y - (k % 2), s, s * 0.8, '#e8eef4e0');
      px(g, 5, 5, '#f4f8fcc0', 6, 1);
    } else { px(g, 6, 5, '#2e343c', 4, 1); }
  };
  DRAW['Ⴊ'] = emitter(true); DRAW['Ⴋ'] = emitter(false);
  // Cortina de niebla: niebla espesa que no deja pasar. Se arremolina.
  DRAW['Ⴌ'] = (g, _r, f = 0) => {
    px(g, 0, 0, '#c4cad4', T, T);
    for (let i = 0; i < 7; i++) blob(g, (i * 5 + f * 2) % 18 - 1, (i * 7) % 16, 4, 3, i % 2 ? '#e4e8ee' : '#d4d9e1');
    px(g, 0, 0, '#f4f6fa80', T, 2); px(g, 0, 14, '#a8b0bc', T, 2);
  };
  // Tanque de niebla: cilindro con zunchos, la franja violeta del PP y un manómetro.
  DRAW['Ⴍ'] = (g) => {
    floor(g);
    px(g, 2, 0, OUTLINE, 12, 16); px(g, 3, 1, '#8a96a4', 10, 14); px(g, 4, 1, '#b8c4d0', 2, 14); px(g, 11, 1, '#6a7480', 2, 14);
    px(g, 3, 4, '#5a3e8a', 10, 2); px(g, 3, 11, '#4a5260', 10, 1);
    blob(g, 8, 8.5, 2.2, 2.2, OUTLINE); blob(g, 8, 8.5, 1.5, 1.5, '#f4f4f0'); px(g, 8, 8, '#c8302a', 1, 1);
  };
  // Pared de caños: dos caños gruesos con bridas y una llave.
  DRAW['Ⴎ'] = (g) => {
    wall(g);
    for (const y of [3, 8]) { px(g, 0, y, OUTLINE, T, 4); px(g, 0, y + 1, '#8a96a4', T, 2); px(g, 0, y + 1, '#b8c4d0', T, 1); for (const x of [4, 12]) px(g, x, y, '#5a626c', 2, 4); }
    blob(g, 8, 5, 1.8, 1.8, '#c8302a'); px(g, 8, 5, '#ffffff', 1, 1);
  };
  // Núcleo del transmisor: gabinete con la bobina, cables y la baliza (encendida, roja; apagada, gris).
  const core = (on: boolean) => (g) => {
    floor(g);
    px(g, 1, 3, OUTLINE, 14, 12); px(g, 2, 4, '#2a2e38', 12, 10); for (let y = 5; y < 13; y += 2) px(g, 4, y, '#c88a3a', 8, 1);
    px(g, 6, 0, OUTLINE, 4, 4); px(g, 7, 1, on ? '#ff3a2a' : '#5a5e66', 2, 2); if (on) px(g, 7, 1, '#ffd0c8', 1, 1);
    px(g, 2, 13, '#5a3e8a', 12, 1); px(g, 1, 15, '#00000050', 14, 1);
  };
  DRAW['Ⴏ'] = core(true); DRAW['Ⴐ'] = core(false);

  // Escaleras de la torre (ver data/stairs.ts): tramos de chapa con escalones que se aclaran hacia arriba, baranda negra
  // con pasamanos amarillo a los costados; el descanso de chapa estriada; la boca de arriba (caja de hormigón con la
  // puerta oscura y los últimos escalones que se pierden adentro) y la bajada del piso de arriba (el hueco con escalones
  // que se hunden en la oscuridad), con su baranda.
  const STEP = ['#4a525e', '#66707c', '#828c98', '#a0aab4'];
  const flight = (dir: 'n' | 's' | 'e' | 'w') => (g) => {
    const vert = dir === 'n' || dir === 's';
    px(g, 0, 0, '#2e343c', T, T);
    for (let i = 0; i < 4; i++) {
      const k = dir === 'n' || dir === 'w' ? 3 - i : i; // el escalón más alto, el más claro
      if (vert) { px(g, 2, i * 4, STEP[k], 12, 3); px(g, 2, i * 4 + (dir === 'n' ? 3 : 0), '#1e2228', 12, 1); px(g, 2, i * 4 + (dir === 'n' ? 0 : 2), '#f2c02a', 12, 1); }
      else { px(g, i * 4, 2, STEP[k], 3, 12); px(g, i * 4 + (dir === 'w' ? 3 : 0), 2, '#1e2228', 1, 12); px(g, i * 4 + (dir === 'w' ? 0 : 2), 2, '#f2c02a', 1, 12); }
    }
    if (vert) for (const x of [0, 14]) { px(g, x, 0, '#14161a', 2, T); px(g, x, 0, '#f2c02a', 1, T); for (let y = 1; y < T; y += 5) px(g, x, y, '#3a4048', 2, 1); }
    else for (const y of [0, 14]) { px(g, 0, y, '#14161a', T, 2); px(g, 0, y, '#f2c02a', T, 1); for (let x = 1; x < T; x += 5) px(g, x, y, '#3a4048', 1, 2); }
  };
  DRAW['Ⴑ'] = flight('n'); DRAW['Ⴘ'] = flight('s'); DRAW['Ⴒ'] = flight('e'); DRAW['Ⴓ'] = flight('w');
  DRAW['Ⴔ'] = (g) => {
    px(g, 0, 0, '#8a949e', T, T);
    for (let y = 1; y < T; y += 4) for (let x = (y >> 2) % 2 ? 1 : 3; x < T; x += 4) { px(g, x, y, '#b4bec8', 2, 1); px(g, x + 1, y + 1, '#5e6874', 1, 1); }
    px(g, 0, 0, '#f2c02a', T, 1); px(g, 0, 0, '#f2c02a', 1, T); px(g, 0, 15, '#3a4048', T, 1); px(g, 15, 0, '#3a4048', 1, T);
  };
  DRAW['Ⴖ'] = (g) => {
    px(g, 0, 0, '#8a8e96', T, T); px(g, 0, 0, '#a8acb4', T, 1);
    px(g, 2, 2, OUTLINE, 12, 14); px(g, 3, 3, '#0c0e12', 10, 13);
    for (let i = 0; i < 3; i++) px(g, 3, 13 - i * 3, ['#6a7480', '#3e4650', '#22262c'][i], 10, 2);
    px(g, 2, 1, '#f2c02a', 12, 1); px(g, 4, 4, '#5a3e8a', 8, 1);
  };
  DRAW['Ⴗ'] = (g) => {
    floor(g);
    px(g, 1, 1, OUTLINE, 14, 14);
    for (let i = 0; i < 4; i++) px(g, 2, 2 + i * 3, ['#7a848e', '#545c66', '#363c44', '#1a1d22'][i], 12, 3);
    px(g, 2, 2, '#f2c02a', 12, 1); px(g, 1, 14, '#0a0b0e', 14, 1);
  };
  DRAW['Ⴕ'] = (g) => {
    floor(g);
    for (const x of [2, 7, 12]) { px(g, x, 4, '#14161a', 2, 10); px(g, x, 13, '#00000050', 2, 1); }
    px(g, 0, 3, '#14161a', T, 3); px(g, 0, 3, '#f2c02a', T, 1); px(g, 0, 9, '#3a4048', T, 1);
  };
}

// The Buquebus "China Zorrilla": a 12x3-tile ship (bow to the left) drawn once and sliced into tiles over animated water.
export const SHIP_W = 12, SHIP_H = 3, SHIP_BASE = 0xe400;
export const shipChar = (ix: number, iy: number) => String.fromCharCode(SHIP_BASE + iy * SHIP_W + ix);
let shipArt: HTMLCanvasElement | null = null;
function drawShip() {
  const c = document.createElement('canvas');
  c.width = SHIP_W * T; c.height = SHIP_H * T;
  const g = c.getContext('2d')!;
  const top = (x) => (x < 30 ? 28 - Math.floor((30 - x) * 0.25) : 28);
  const bot = (x) => (x < 30 ? 42 - Math.floor((30 - x) * 0.5) : x > 182 ? 42 - (x - 182) : 42);
  for (let x = 4; x < 190; x++) {
    px(g, x, top(x), '#e8eef4', 1, bot(x) - top(x));
    px(g, x, bot(x) - 5, '#2a3a5a', 1, 5);                // dark lower hull
    px(g, x, bot(x) - 6, '#c83a3a', 1, 1);                // waterline stripe
    px(g, x, top(x), '#c8a060', 1, 3);                    // wooden rail along the deck
    if (x % 9 === 0) px(g, x, top(x) + 5, '#2a3550', 3, 2); // portholes
  }
  px(g, 4, top(4) + 1, '#1a1a2a', 2, 8);
  const tier = (x1, x2, y1, y2, glass) => { px(g, x1, y1, '#f4f8fc', x2 - x1, y2 - y1); px(g, x1, y1, '#9aa8bc', x2 - x1, 1); px(g, x1, y2 - 1, '#b8c4d4', x2 - x1, 1); for (let x = x1 + 3; x < x2 - 4; x += 7) px(g, x, y1 + 3, glass, 4, 3); };
  tier(40, 172, 18, 28, '#2a3550');
  tier(58, 150, 10, 18, '#2a3550');
  tier(82, 128, 4, 10, '#5a9ad8');
  for (const x of [128, 140]) { px(g, x, 0, '#1a1a24', 10, 3); px(g, x, 3, '#e89a20', 10, 7); px(g, x + 1, 3, '#f8c050', 2, 7); px(g, x, 9, '#b06a10', 10, 1); }  // funnels sit on the middle superstructure
  px(g, 62, 7, '#d8dce8', 10, 3); px(g, 64, 8, '#5a9ad8', 6, 1);  // lifeboat / radar plate on the bridge deck
  px(g, 92, 0, '#9aa8bc', 1, 4); px(g, 90, 1, '#d8dce8', 5, 1);   // mast
  return c;
}
for (let iy = 0; iy < SHIP_H; iy++) for (let ix = 0; ix < SHIP_W; ix++) {
  const ch = shipChar(ix, iy);
  TILE_INFO[ch] = { name: 'Buquebus China Zorrilla', solid: true, anim: true };
  DRAW[ch] = (g, r, f) => {
    DRAW['~'](g, r, f);
    shipArt ??= drawShip();
    g.drawImage(shipArt, ix * T, iy * T, T, T, 0, 0, T, T);
  };
}

// Shopping mall lift: steel double doors with a floor indicator, set in the wall.
Object.assign(DRAW, {
  'Ͽ': (g) => {
    px(g, 0, 0, '#6a6662', T, T); px(g, 0, 0, '#8a8680', T, 1);
    px(g, 1, 3, '#3a3a44', 14, 13); px(g, 2, 4, '#9aa6b4', 6, 12); px(g, 8, 4, '#8a96a4', 6, 12); px(g, 8, 4, '#3a3a44', 1, 12);
    px(g, 3, 5, '#c8d4e0', 1, 9); px(g, 9, 5, '#b8c4d0', 1, 9);
    px(g, 5, 1, '#1a1a24', 6, 2); px(g, 7, 1, '#ff8a3a', 2, 1);
  },
});

const cache = new Map();

// ---- big city tiles ----
const sidewalk = (g) => {
  px(g, 0, 0, '#c9c5be', T, T);
  px(g, 0, 7, '#aeaaa3', T, 1); px(g, 7, 0, '#aeaaa3', 1, T);
  px(g, 0, 15, '#aeaaa3', T, 1); px(g, 15, 0, '#aeaaa3', 1, T);
  px(g, 1, 1, '#dad7d0', 5, 1); px(g, 9, 9, '#dad7d0', 5, 1);
};
const asphalt = (g, r) => speckle(g, r, '#4c4c56', ['#44444e', '#54545e', '#3e3e48'], 16);
const GLYPH = {
  B: ['110', '101', '110', '101', '110'], U: ['101', '101', '101', '101', '111'], Q: ['111', '101', '101', '111', '001'],
  E: ['111', '100', '110', '100', '111'], S: ['011', '100', '010', '001', '110'],
};
const signBand = (g, text) => {
  px(g, 0, 0, '#2a3a7a', T, T);
  px(g, 0, 0, '#e8eef8', T, 1); px(g, 0, 15, '#e8eef8', T, 1);
  [...text].forEach((ch, i) => GLYPH[ch].forEach((row, y) => [...row].forEach((b, x) => b === '1' && px(g, i * 4 + x, 5 + y, '#f2f6ff'))));
};
Object.assign(DRAW, {
  '0': (g, r) => asphalt(g, r),
  '-': (g, r) => { asphalt(g, r); px(g, 1, 7, '#f2d23c', 5, 2); px(g, 10, 7, '#f2d23c', 5, 2); },
  ':': (g, r) => { asphalt(g, r); px(g, 7, 1, '#f2d23c', 2, 5); px(g, 7, 10, '#f2d23c', 2, 5); },
  '/': (g, r) => { asphalt(g, r); for (let x = 1; x < T; x += 4) px(g, x, 1, '#eeeeee', 2, 14); },
  '_': (g) => sidewalk(g),
  '?': (g) => {
    px(g, 0, 0, '#d9cfba', T, T);
    for (let y = 0; y < T; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < T; x += 4) px(g, x, y, '#c4b89e', 2, 2);
    px(g, 0, 15, '#b8ac92', T, 1);
  },
  '[': (g) => {
    px(g, 0, 0, '#d9cfba', T, T);
    px(g, 0, 5, '#3a3e4a', T, 2); px(g, 0, 9, '#3a3e4a', T, 1);
    for (let x = 1; x < T; x += 5) px(g, x, 4, '#3a3e4a', 2, 8);
    px(g, 0, 5, '#7a8090', T, 1);
  },
  ']': (g) => {
    px(g, 0, 0, '#bfae94', T, T);
    px(g, 0, 15, '#8a7a64', T, 1); px(g, 0, 0, '#d4c6ae', T, 1);
    for (const [x, y] of [[2, 2], [9, 2], [2, 9], [9, 9]]) {
      px(g, x, y, '#2e4468', 5, 4); px(g, x + 1, y + 1, '#7ab0e0', 3, 2); px(g, x + 1, y + 1, '#c8e4f8', 1, 1);
      px(g, x - 1, y + 4, '#9a8a74', 7, 1);
    }
  },
  '{': (g, r) => {
    px(g, 0, 0, '#6c6c78', T, T);
    px(g, 0, 0, '#8e8e9a', T, 2); px(g, 0, 14, '#4a4a56', T, 2);
    px(g, 2, 5, '#b8bcc8', 5, 4); px(g, 2, 5, '#d8dce8', 5, 1); px(g, 10, 6, '#8a6a4a', 4, 6); px(g, 10, 6, '#aa8a6a', 4, 1);
    for (let i = 0; i < 4; i++) px(g, r.int(0, 15), r.int(2, 13), '#5c5c68');
  },
  '}': (g) => {
    px(g, 0, 0, '#a87a4a', T, T);
    for (let y = 0; y < T; y += 4) px(g, 0, y + 3, '#6a4a2a', T, 1);
    for (let y = 0; y < T; y += 8) px(g, 5, y, '#6a4a2a', 1, 3);
    px(g, 0, 0, '#c8966a', T, 1);
  },
  '(': (g) => {
    px(g, 0, 0, '#4a9ac8', T, T);
    px(g, 0, 0, '#d8e8f0', T, 1); px(g, 0, 15, '#d8e8f0', T, 1);
    px(g, 7, 0, '#d8e8f0', 2, T);
    px(g, 2, 3, '#8ad0f0', 3, 1); px(g, 3, 4, '#8ad0f0', 2, 1); px(g, 10, 7, '#8ad0f0', 3, 1); px(g, 11, 8, '#8ad0f0', 2, 1);
  },
  ')': (g) => {
    px(g, 0, 0, '#e4ecf0', T, T);
    px(g, 0, 0, '#2a5ab8', T, 3); px(g, 0, 3, '#8ab0d8', T, 1);
    px(g, 0, 14, '#9aa8b4', T, 2);
  },
  '<': (g) => signBand(g, 'BUQU'),
  '>': (g) => signBand(g, 'EBUS'),
  '|': (g) => {
    sidewalk(g);
    px(g, 7, 4, '#2e3240', 2, 11); px(g, 5, 14, '#2e3240', 6, 2);
    px(g, 4, 2, '#2e3240', 8, 2); px(g, 5, 4, '#fff2a0', 6, 2); px(g, 6, 5, '#ffe060', 4, 1);
  },
  '"': (g, r) => {
    sidewalk(g);
    px(g, 7, 9, '#6a4a2a', 2, 5); px(g, 4, 13, '#8a8a92', 8, 3);
    for (let i = 0; i < 26; i++) { const x = 2 + r.int(0, 11), y = 1 + r.int(0, 9); if ((x - 8) ** 2 + (y - 5) ** 2 < 30) px(g, x, y, r.pick(['#3a8a34', '#4a9a3c', '#2e7a2c']), 2, 2); }
  },
});

// Montevideo redraws the street sign on a sidewalk instead of grass.
(THEMES as any).ciudad = {
  S: (g) => {
    sidewalk(g);
    px(g, 7, 7, '#5a3a1a', 2, 8); px(g, 2, 2, '#5a3a1a', 12, 7); px(g, 3, 3, '#c8905a', 10, 5);
    px(g, 4, 4, '#7a4a2a', 8, 1); px(g, 4, 6, '#7a4a2a', 6, 1);
  },
};

// ---- Montevideo landmarks: the Ciudadela gate and wall, Mercado del Puerto, Teatro Solís, Palacio Salvo, the
// Torre de los Homenajes of the Estadio Centenario, the glass tower of the Palacio de la Luz, the Fortaleza del Cerro
// and the candombe drums. Full tiles draw their own ground; the ones in OVER stand on whatever ground is around them.
Object.assign(TILE_INFO, {
  'Ԁ': { name: 'muralla de la Ciudadela', solid: true },
  'ԁ': { name: 'puerta de la Ciudadela' },
  'Ԃ': { name: 'techo Mercado del Puerto', solid: true },
  'ԃ': { name: 'techo Mercado del Puerto con reloj', solid: true },
  'Ԅ': { name: 'fachada Mercado del Puerto', solid: true },
  'ԅ': { name: 'fachada Mercado del Puerto con portón', solid: true },
  'Ԇ': { name: 'techo Teatro Solís', solid: true },
  'ԇ': { name: 'techo Teatro Solís con frontón', solid: true },
  'Ԉ': { name: 'fachada Teatro Solís', solid: true },
  'ԉ': { name: 'cúpula del Palacio Salvo', solid: true },
  'Ԋ': { name: 'aguja del Palacio Salvo', solid: true, over: true },
  'ԋ': { name: 'fachada Palacio Salvo', solid: true },
  'Ԍ': { name: 'fachada Palacio Salvo (ala)', solid: true },
  'ԍ': { name: 'Torre de los Homenajes', solid: true, over: true },
  'Ԏ': { name: 'fachada vidriada', solid: true },
  'ԏ': { name: 'Fortaleza del Cerro', solid: true, over: true },
  'Ԑ': { name: 'tamboril', solid: true, over: true },
});
const GRANITE = ['#d6c4a0', '#b8a47e', '#94805e', '#6a5a42'];
/** Rows of dressed granite blocks (the wall of the old Ciudadela). */
function granite(g, y0 = 0, y1 = T) {
  const [li, ba, mi, dk] = GRANITE;
  px(g, 0, y0, ba, T, y1 - y0);
  for (let y = y0; y < y1; y += 4) {
    const off = ((y - y0) / 4) % 2 ? 4 : 0;
    px(g, 0, y + 3, mi, T, 1);
    for (let x = off - 8; x < T; x += 8) { px(g, x + 7, y, mi, 1, 3); px(g, x + 1, y, li, 5, 1); px(g, x + 6, y + 1, dk, 1, 2); }
  }
}
Object.assign(DRAW, {
  'Ԁ': (g) => {
    granite(g, 0, T);
    px(g, 0, 0, '#efe2c2', T, 2); px(g, 0, 2, '#6a5a42', T, 1); // coping along the top of the wall
    px(g, 0, 14, 'rgba(35,22,46,0.3)', T, 2);
    px(g, 0, 0, OUTLINE, 1, T); px(g, 15, 0, OUTLINE, 1, T);
  },
  'ԁ': (g, r) => {
    // the gate seen from the plaza: an arch through the wall onto the cobbles of the Ciudad Vieja
    px(g, 0, 0, '#8a8478', T, T);
    for (let i = 0; i < 10; i++) px(g, r.int(0, 14), r.int(8, 15), '#a29c90', 2, 1);
    granite(g, 0, 5); px(g, 0, 0, '#efe2c2', T, 2); px(g, 0, 2, '#6a5a42', T, 1);
    px(g, 0, 5, '#b8a47e', 3, 11); px(g, 13, 5, '#b8a47e', 3, 11); px(g, 2, 5, '#94805e', 1, 11); px(g, 13, 5, '#d6c4a0', 1, 11);
    g.fillStyle = '#b8a47e'; g.beginPath(); g.moveTo(3, 5); g.lineTo(3, 8); g.quadraticCurveTo(8, 2, 13, 8); g.lineTo(13, 5); g.fill(); // the arch
    px(g, 7, 3, '#efe2c2', 2, 2); px(g, 7, 5, '#6a5a42', 2, 1); // keystone
    px(g, 3, 8, '#3a3440', 10, 3); px(g, 3, 11, '#6a6460', 10, 2); px(g, 3, 13, '#9a9488', 10, 3); // the passage: dark under the vault, cobbles beyond
    for (const [x, y] of [[4, 14], [8, 13], [11, 14], [6, 12]]) px(g, x, y, '#b8b2a4', 2, 1);
    px(g, 0, 0, OUTLINE, 1, T); px(g, 15, 0, OUTLINE, 1, T);
  },
  'Ԃ': (g) => {
    // corrugated iron, painted oxide red, with a skylight along the ridge
    px(g, 0, 0, '#a8462e', T, T);
    for (let x = 0; x < T; x += 3) { px(g, x, 0, '#c8603e', 1, T); px(g, x + 2, 0, '#7c2e20', 1, T); }
    px(g, 0, 6, OUTLINE, T, 4); px(g, 0, 7, '#8fd0e8', T, 2); px(g, 0, 7, '#d8f2fa', T, 1);
    for (let x = 1; x < T; x += 4) px(g, x, 7, '#3a4a58', 1, 2);
  },
  'ԃ': (g) => {
    DRAW['Ԃ'](g);
    // the clock turret over the main entrance
    px(g, 3, 1, OUTLINE, 10, 15); px(g, 4, 2, '#e8dcc0', 8, 13); px(g, 4, 1, '#3a6a5a', 8, 2); px(g, 5, 0, '#3a6a5a', 6, 1);
    g.fillStyle = OUTLINE; g.beginPath(); g.arc(8, 8.5, 3.6, 0, 7); g.fill();
    g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(8, 8.5, 2.8, 0, 7); g.fill();
    px(g, 8, 6, OUTLINE, 1, 3); px(g, 8, 8, OUTLINE, 2, 1);
  },
  'Ԅ': (g) => {
    // brick base and green iron arches with glass
    px(g, 0, 0, '#c0583a', T, T);
    for (let y = 0; y < T; y += 3) { px(g, 0, y + 2, '#8a3a26', T, 1); for (let x = (y / 3) % 2 ? 0 : 3; x < T; x += 6) px(g, x, y, '#8a3a26', 1, 2); }
    px(g, 2, 2, OUTLINE, 12, 11); px(g, 3, 3, '#2e6a52', 10, 9);
    g.fillStyle = '#2e6a52'; g.beginPath(); g.arc(8, 4, 5, Math.PI, 0); g.fill();
    px(g, 4, 4, '#7ac0d8', 8, 7); px(g, 4, 4, '#c8ecf8', 8, 1); px(g, 7, 4, '#2e6a52', 2, 7); px(g, 4, 7, '#2e6a52', 8, 1);
    px(g, 0, 13, '#6e6660', T, 3); px(g, 0, 13, '#a49c8a', T, 1);
  },
  'ԅ': (g) => {
    DRAW['Ԅ'](g);
    // an open gate: the warm light of the grills inside
    px(g, 3, 3, '#2e6a52', 10, 13); px(g, 4, 4, '#4a2a1a', 8, 12); px(g, 4, 8, '#f0a040', 8, 3); px(g, 5, 9, '#ffd070', 2, 1); px(g, 9, 9, '#ffd070', 2, 1);
    for (let x = 4; x < 12; x += 2) px(g, x, 4, '#2e6a52', 1, 12);
  },
  'Ԇ': (g) => {
    shingles(g, ['#a8d8c0', '#6aa890', '#4e8a74', '#2c5a4a'], 21); // copper gone green
  },
  'ԇ': (g) => {
    DRAW['Ԇ'](g);
    g.fillStyle = OUTLINE; g.beginPath(); g.moveTo(-1, 16); g.lineTo(8, 3); g.lineTo(17, 16); g.fill();
    g.fillStyle = '#f2ead6'; g.beginPath(); g.moveTo(1, 15); g.lineTo(8, 5); g.lineTo(15, 15); g.fill();
    px(g, 6, 11, '#c8b890', 4, 2); px(g, 7, 9, '#c8b890', 2, 2); // relief in the pediment
  },
  'Ԉ': (g) => {
    // cream colonnade on a flight of steps
    px(g, 0, 0, '#5a4a3a', T, 13);
    px(g, 0, 0, '#f2ead6', T, 3); px(g, 0, 3, '#c8b890', T, 1);
    for (const x of [1, 9]) { px(g, x, 4, '#f6f0e0', 5, 9); px(g, x + 4, 4, '#c8b890', 1, 9); px(g, x + 1, 4, '#ffffff', 1, 9); px(g, x - 1, 4, '#e8dcc0', 7, 1); }
    px(g, 0, 13, '#d8ccb0', T, 1); px(g, 0, 14, '#b8a888', T, 1); px(g, 0, 15, '#98886a', T, 1);
  },
  'ԉ': (g) => {
    // the crown of the Salvo: an octagonal lantern with arches over a balustrade
    px(g, 0, 0, '#c9c5be', T, T); // sky over the pavement around the lantern
    px(g, 2, 2, OUTLINE, 12, 14); px(g, 3, 3, '#ecdcb8', 10, 13);
    g.fillStyle = OUTLINE; g.beginPath(); g.arc(8, 4, 6, Math.PI, 0); g.fill();
    g.fillStyle = '#7a9a88'; g.beginPath(); g.arc(8, 4.5, 4.8, Math.PI, 0); g.fill();
    px(g, 4, 1, '#a8c8b4', 2, 1);
    for (const x of [4, 7, 10]) { px(g, x, 7, '#3a4a68', 2, 5); px(g, x, 7, '#7ab0e0', 2, 1); }
    px(g, 3, 13, '#c8b48a', 10, 1); px(g, 3, 14, '#a8946a', 10, 2);
  },
  'ԋ': (g) => {
    // cream stone with tall windows and wrought-iron balconies
    px(g, 0, 0, '#ecdcb8', T, T);
    px(g, 0, 0, '#d4c098', T, 1); px(g, 0, 7, '#c8b48a', T, 1);
    for (const y of [1, 9]) for (const x of [2, 9]) {
      px(g, x, y, '#2e4468', 5, 5); px(g, x + 1, y + 1, '#7ab0e0', 3, 2); px(g, x + 1, y + 1, '#c8e4f8', 1, 1);
      px(g, x - 1, y + 5, '#4a3a3a', 7, 1); px(g, x, y + 4, '#4a3a3a', 1, 1); px(g, x + 2, y + 4, '#4a3a3a', 1, 1); px(g, x + 4, y + 4, '#4a3a3a', 1, 1);
    }
  },
  'Ԍ': (g) => {
    // the stepped side wing, a shade darker, with a pilaster
    px(g, 0, 0, '#d8c69e', T, T);
    px(g, 0, 0, '#c0ac84', T, 1);
    px(g, 11, 0, '#ecdcb8', 3, T); px(g, 13, 0, '#b09c74', 1, T);
    for (const y of [2, 10]) { px(g, 3, y, '#2e4468', 5, 4); px(g, 4, y + 1, '#7ab0e0', 3, 2); px(g, 2, y + 4, '#a8946a', 7, 1); }
  },
  'Ԏ': (g, r) => {
    // a curtain of blue glass; some windows lit
    px(g, 0, 0, '#1c3458', T, T);
    for (let y = 0; y < T; y += 4) for (let x = 0; x < T; x += 4) {
      px(g, x + 1, y + 1, r.int(0, 6) === 0 ? '#ffe070' : '#3a6aa8', 3, 3);
      px(g, x + 1, y + 1, r.int(0, 2) ? '#6aa8e0' : '#4a88c8', 1, 1);
    }
    g.fillStyle = 'rgba(200,236,255,0.22)'; g.beginPath(); g.moveTo(0, 12); g.lineTo(12, 0); g.lineTo(16, 0); g.lineTo(0, 16); g.fill();
  },
});
Object.assign(OVER, {
  'Ԋ': (g) => {
    // the spire and lighthouse of the Salvo
    px(g, 5, 9, OUTLINE, 6, 7); px(g, 6, 10, '#ecdcb8', 4, 6); px(g, 6, 12, '#3a4a68', 4, 2);
    px(g, 6, 4, OUTLINE, 4, 6); px(g, 7, 5, '#7a9a88', 2, 5);
    px(g, 7, 0, OUTLINE, 2, 5); px(g, 7, 1, '#ffe060', 2, 2); px(g, 7, 1, '#fff6c0', 1, 1);
  },
  'ԍ': (g) => {
    // the Torre de los Homenajes: a white shaft with a flag on top
    shade(g, 8, 15, 4, 1);
    px(g, 5, 4, OUTLINE, 6, 12); px(g, 6, 5, '#f4f2ec', 4, 11); px(g, 9, 5, '#c8c4bc', 1, 11);
    for (let y = 7; y < 15; y += 3) px(g, 7, y, '#a8a49c', 1, 2);
    px(g, 7, 0, OUTLINE, 1, 5); px(g, 8, 0, '#6cc8f0', 5, 1); px(g, 8, 1, '#ffffff', 5, 1); px(g, 8, 2, '#6cc8f0', 5, 1); px(g, 9, 1, '#f2c02a', 1, 1);
  },
  'ԏ': (g) => {
    // the Fortaleza del Cerro: stone walls and the lighthouse on top of the hill
    shade(g, 8, 15, 7, 1.2);
    px(g, 1, 9, OUTLINE, 14, 7); px(g, 2, 10, '#b8a47e', 12, 6);
    for (const x of [2, 6, 10]) px(g, x, 8, '#b8a47e', 2, 2);
    px(g, 2, 13, '#94805e', 12, 1); px(g, 7, 12, '#3a2a1a', 2, 4);
    px(g, 6, 2, OUTLINE, 4, 8); px(g, 7, 3, '#f4f2ec', 2, 7); px(g, 7, 5, '#d8302e', 2, 2);
    px(g, 6, 0, OUTLINE, 4, 3); px(g, 7, 1, '#ffe060', 2, 1);
  },
  'Ԑ': (g) => {
    // a candombe drum (tamboril) standing on its end, with its strap
    shade(g, 8, 15, 5, 1.2);
    px(g, 4, 3, OUTLINE, 8, 13); px(g, 5, 4, '#b06a34', 6, 11); px(g, 5, 4, '#d08a4a', 2, 11);
    px(g, 5, 7, '#f2c02a', 6, 1); px(g, 5, 10, '#d83a2a', 6, 1); px(g, 5, 13, '#2a6ad8', 6, 1);
    px(g, 4, 2, OUTLINE, 8, 2); px(g, 5, 2, '#f4ead0', 6, 1); // the leather head
    px(g, 11, 5, '#4a2a1a', 1, 8);
  },
});

// ---- Montevideo, la capital más ciudad (v403): fachadas de ladrillo y de hormigón, planta baja con locales, baldosas de
// plaza, el Estadio Centenario (el modelo 3D lo arma props-3d.ts), el puerto (hormigón, bolardos, grúa) y la calle
// (parada de ómnibus, quiosco de diarios, fuente).
Object.assign(TILE_INFO, {
  'Ⰰ': { name: 'edificio de ladrillo', solid: true },
  'Ⰱ': { name: 'edificio gris con balcones', solid: true },
  'Ⰲ': { name: 'edificio: planta baja con vidriera', solid: true },
  'Ⰳ': { name: 'edificio: planta baja con café', solid: true },
  'Ⰵ': { name: 'baldosas de plaza' },
  'Ⰶ': { name: 'Estadio Centenario', solid: true },
  'Ⰹ': { name: 'muelle de hormigón' },
  'Ⰷ': { name: 'parada de ómnibus', solid: true, over: true },
  'Ⰸ': { name: 'bolardo del puerto', solid: true, over: true },
  'Ⰺ': { name: 'grúa del puerto', solid: true, over: true },
  'Ⰻ': { name: 'quiosco de diarios', solid: true, over: true },
  'Ⰼ': { name: 'fuente de la plaza', solid: true, over: true },
});
const flagstones = (g, r) => {
  speckle(g, r, '#8c8a86', ['#82807c', '#96948f', '#7a7874'], 10);
  for (const y of [0, 8]) px(g, 0, y, '#6e6c68', T, 1);
  for (const [x, y] of [[0, 0], [8, 8]]) px(g, x, y, '#6e6c68', 1, 8);
  px(g, 1, 1, '#a2a09a', 6, 1); px(g, 9, 9, '#a2a09a', 6, 1);
};
/** Fachada de edificio de departamentos: fondo, cornisa y dos ventanas por piso (con o sin balcón). */
const flats = (g, wall, line, frame, glass, balcony) => {
  px(g, 0, 0, wall, T, T);
  px(g, 0, 0, line, T, 1); px(g, 0, 15, line, T, 1);
  for (const x of [2, 9]) {
    px(g, x, 3, frame, 5, 8); px(g, x + 1, 4, glass, 3, 6); px(g, x + 1, 4, '#9ab4c8', 1, 2);
    if (balcony) { px(g, x - 1, 11, '#3a3a40', 7, 1); px(g, x - 1, 12, '#5a5a62', 7, 1); for (let i = 0; i < 7; i += 2) px(g, x - 1 + i, 10, '#3a3a40', 1, 1); }
    else px(g, x - 1, 11, line, 7, 1);
  }
};
Object.assign(DRAW, {
  'Ⰰ': (g) => {
    flats(g, '#7a4434', '#5a2e24', '#3a2a26', '#2e3e52', false);
    for (let y = 1; y < 15; y += 3) for (let x = (y % 2) * 2; x < T; x += 5) px(g, x, y, '#6a3a2c', 3, 1); // hiladas de ladrillo
    for (const x of [2, 9]) { px(g, x, 3, '#3a2a26', 5, 8); px(g, x + 1, 4, '#2e3e52', 3, 6); px(g, x + 1, 4, '#8aa4bc', 1, 2); }
  },
  'Ⰱ': (g) => flats(g, '#8a8c90', '#6a6c72', '#4a4c52', '#2a3a4e', true),
  'Ⰲ': (g) => {
    // planta baja: vidriera grande con marco oscuro, mercadería y el cartel del local arriba
    px(g, 0, 0, '#5a5a62', T, T);
    px(g, 0, 0, '#3a3a40', T, 3); px(g, 2, 1, '#e8c21c', 12, 1);
    px(g, 1, 4, '#2a2a30', 14, 11); px(g, 2, 5, '#6a9ab8', 12, 8); px(g, 2, 5, '#a8d0e8', 3, 3);
    px(g, 7, 5, '#2a2a30', 1, 8); px(g, 3, 10, '#c87a3a', 3, 3); px(g, 10, 9, '#d83a4a', 3, 4);
    px(g, 0, 15, '#2a2a30', T, 1);
  },
  'Ⰳ': (g) => {
    // planta baja: café con toldo a rayas, puerta vidriada y una mesita en la vereda
    px(g, 0, 0, '#6a5a4e', T, T);
    for (let x = 0; x < T; x += 4) { px(g, x, 0, '#b8323a', 2, 5); px(g, x + 2, 0, '#efe6d8', 2, 5); }
    px(g, 0, 5, '#4a3a30', T, 1);
    px(g, 2, 7, '#2a2420', 5, 8); px(g, 3, 8, '#e8b860', 3, 7);
    px(g, 9, 7, '#2a2420', 5, 5); px(g, 10, 8, '#f2d08a', 3, 3);
    px(g, 0, 15, '#2a2420', T, 1);
  },
  'Ⰵ': flagstones,
  'Ⰶ': (g, r) => {
    // hormigón de las tribunas: gradas grises con las juntas
    speckle(g, r, '#c8c4bc', ['#bcb8b0', '#d4d0c8'], 8);
    for (let y = 2; y < T; y += 4) { px(g, 0, y, '#8a8680', T, 1); px(g, 0, y + 1, '#e4e0d8', T, 1); }
  },
  'Ⰹ': (g, r) => {
    speckle(g, r, '#9a9890', ['#8e8c84', '#a6a49c', '#84827a'], 14);
    px(g, 0, 0, '#b4b2aa', T, 1); px(g, 0, 7, '#85837b', T, 1); px(g, 7, 0, '#85837b', 1, 7); px(g, 3, 8, '#85837b', 1, 8);
  },
});
Object.assign(OVER, {
  'Ⰷ': (g) => {
    shade(g, 8, 15, 7, 1.2);
    px(g, 1, 3, OUTLINE, 14, 2); px(g, 2, 3, '#d8dce4', 12, 1); // techo
    px(g, 13, 4, OUTLINE, 2, 11); px(g, 2, 5, '#5a8ab8', 10, 7); px(g, 3, 6, '#a8d0ee', 3, 3); // panel de vidrio
    px(g, 2, 11, '#6a4a2a', 10, 2); px(g, 2, 13, OUTLINE, 1, 2); px(g, 11, 13, OUTLINE, 1, 2); // banco
    px(g, 4, 0, OUTLINE, 5, 3); px(g, 5, 1, '#f2c02a', 3, 1); // cartel de la línea
  },
  'Ⰸ': (g) => {
    shade(g, 8, 14, 4, 1);
    px(g, 5, 7, OUTLINE, 6, 8); px(g, 6, 8, '#3a3e48', 4, 6); px(g, 4, 6, OUTLINE, 8, 2); px(g, 5, 6, '#5a5e68', 6, 1);
  },
  'Ⰺ': (g) => {
    shade(g, 8, 15, 7, 1.2);
    px(g, 2, 12, OUTLINE, 3, 4); px(g, 11, 12, OUTLINE, 3, 4);
    px(g, 3, 4, '#e8a41c', 2, 9); px(g, 11, 4, '#e8a41c', 2, 9); px(g, 2, 3, OUTLINE, 12, 2); px(g, 3, 3, '#f2b82a', 10, 1);
    px(g, 0, 1, OUTLINE, 16, 2); px(g, 1, 1, '#f2b82a', 14, 1); px(g, 7, 3, '#3a3a40', 1, 5); px(g, 6, 8, '#5a5a62', 3, 2);
  },
  'Ⰻ': (g) => {
    shade(g, 8, 15, 6, 1.2);
    px(g, 2, 2, OUTLINE, 12, 13); px(g, 3, 3, '#2e6a4a', 10, 3); px(g, 3, 6, '#f2ead8', 10, 7);
    for (let i = 0; i < 3; i++) px(g, 4 + i * 3, 7, ['#d83a2a', '#2a6ad8', '#e8c21c'][i], 2, 4);
    px(g, 3, 13, '#2e6a4a', 10, 1);
  },
  'Ⰼ': (g) => {
    shade(g, 8, 13, 7, 2);
    px(g, 1, 8, OUTLINE, 14, 6); px(g, 2, 9, '#b8b2a4', 12, 4); px(g, 3, 9, '#4a8ad8', 10, 2);
    px(g, 7, 2, OUTLINE, 2, 7); px(g, 6, 2, '#8ad0f8', 4, 2); px(g, 7, 4, '#b8b2a4', 2, 4);
  },
});

// The cave between Piriápolis and Minas: stone floor, rubble where creatures hide, rock walls and crystals.
const caveFloor = (g, r) => speckle(g, r, '#5a5560', ['#524d58', '#625d68', '#4a4650'], 14);
const caveWall = (g, r) => {
  px(g, 0, 0, '#2e2a36', T, T);
  for (let i = 0; i < 6; i++) { const x = r.int(0, 11), y = r.int(0, 11); px(g, x, y, '#44404e', r.int(3, 5), r.int(3, 4)); px(g, x, y, '#5a5566', 2, 1); }
  px(g, 0, 15, '#1c1a22', T, 1);
};
(THEMES as any).cueva = {
  '.': caveFloor,
  ',': (g, r) => { caveFloor(g, r); for (let i = 0; i < 7; i++) { const x = r.int(1, 12), y = r.int(1, 12); px(g, x, y, '#3e3a46', 3, 2); px(g, x, y, '#6e6a78', 2, 1); } },
  '=': (g, r) => speckle(g, r, '#8a8294', ['#7e768a', '#968ea0', '#74707e'], 12),
  '#': caveWall,
  q: caveWall,
  F: caveWall,
  f: (g, r) => { caveFloor(g, r); g.fillStyle = '#7ad8f0'; g.beginPath(); g.moveTo(8, 3); g.lineTo(11, 12); g.lineTo(5, 12); g.fill(); g.fillStyle = '#c8f4ff'; g.beginPath(); g.moveTo(8, 3); g.lineTo(9, 8); g.lineTo(7, 8); g.fill(); px(g, 3, 12, '#2a8aa8', 10, 1); },
  S: (g) => { caveFloor(g, new Rng(5)); px(g, 7, 7, '#5a3a1a', 2, 8); px(g, 2, 2, '#5a3a1a', 12, 7); px(g, 3, 3, '#c8905a', 10, 5); px(g, 4, 4, '#7a4a2a', 8, 1); px(g, 4, 6, '#7a4a2a', 6, 1); },
};



// Dense forest: a dark leafy floor and a canopy that fills the whole tile, so the trees read as a wall, not as scattered plants.
const forestFloor = (g, r) => speckle(g, r, '#4f8a3a', ['#477f34', '#5a9644', '#3f742e', '#6a7a3a'], 18);
const canopy = (g, r) => {
  px(g, 0, 0, '#1b4026', T, T);
  for (let i = 0; i < 4; i++) {
    const x = r.int(-1, 9), y = r.int(-1, 9), w = r.int(6, 9);
    px(g, x + 1, y, '#256336', w - 2, w); px(g, x, y + 1, '#256336', w, w - 2);
    px(g, x + 1, y + 1, '#37823f', w - 3, 2); px(g, x + 1, y + 1, '#37823f', 2, w - 3);
    px(g, x + 2, y + 2, '#58a850', 2, 1);
    px(g, x + 2, y + w - 1, '#16341f', w - 3, 1);
  }
  for (let i = 0; i < 6; i++) px(g, r.int(0, 15), r.int(0, 15), '#14301c', 2, 1);
};
(THEMES as any).bosque = {
  '.': forestFloor,
  ',': (g, r) => { forestFloor(g, r); for (let i = 0; i < 6; i++) { const x = r.int(0, 13), y = r.int(2, 13); px(g, x, y, '#2f7a34', 1, 3); px(g, x + 1, y - 1, '#3f9a42', 1, 3); px(g, x + 2, y + 1, '#2a6a30', 1, 2); } },
  '=': (g, r) => speckle(g, r, '#9a7a4a', ['#8a6c40', '#aa8a58', '#7e6238'], 12),
  '#': canopy,
  q: canopy,
};

// Cave rock is drawn from above and from the front: 'ϴ' is the dark mass of rock, 'ϳ' the lit face of a wall with
// floor in front of it (strata, cracks and a jagged foot), 'ϵ' the floor in the shade right below that face.
const rockMass = (g, r) => {
  px(g, 0, 0, '#2a2632', T, T);
  for (let i = 0; i < 5; i++) { const x = r.int(0, 11), y = r.int(0, 11), w = r.int(3, 6), h = r.int(2, 4); px(g, x, y, '#36323f', w, h); px(g, x + 1, y, '#403b4a', w - 2, 1); }
  for (let i = 0; i < 4; i++) px(g, r.int(0, 15), r.int(0, 15), '#221f29', 2, 1);
};
const rockFace = (g, r) => {
  rockMass(g, r);
  px(g, 0, 0, '#46414f', T, 3); px(g, 0, 0, '#6a6478', T, 1); // lit upper lip
  px(g, 0, 3, '#5d586a', T, 10);
  for (let x = 0; x < T; x += r.int(3, 5)) px(g, x, 3, '#4b4658', 1, r.int(7, 10)); // vertical cracks
  for (let i = 0; i < 4; i++) px(g, r.int(0, 12), r.int(4, 11), '#736d82', r.int(2, 4), 1); // strata highlights
  px(g, 0, 13, '#3a3646', T, 2);
  for (let x = 0; x < T; x += 2) px(g, x, 13 + r.int(0, 1), '#2a2632', 2, 2); // jagged foot
  px(g, 0, 15, '#17151c', T, 1);
};
(THEMES as any).cueva['ϴ'] = rockMass;
(THEMES as any).cueva['ϳ'] = rockFace;
(THEMES as any).cueva['ϵ'] = (g, r) => { caveFloor(g, r); px(g, 0, 0, '#46424e', T, 3); px(g, 0, 3, '#504b58', T, 2); px(g, 0, 5, '#565160', T, 1); };


// ---- autotiled cave rock and forest walls: each wall tile is drawn for the sides that face open ground ----
// Wall chars live in the Unicode private-use area: 0xE000 + kind * 64 + variant * 16 + mask, where mask bits are the
// open sides (1 north, 2 east, 4 south, 8 west). Floors: 0xE080 + kind * 8 + (0, 1 = variants, 2 = shaded under a wall).
export const wallChar = (kind: 'cave' | 'forest', mask: number, variant: number) => String.fromCharCode(0xE000 + (kind === 'cave' ? 0 : 64) + variant * 16 + mask);
export const floorChar = (kind: 'cave' | 'forest', which: number) => String.fromCharCode(0xE080 + (kind === 'cave' ? 0 : 8) + which);

const hidden = (ch: string, name: string, solid: boolean) => Object.defineProperty(TILE_INFO, ch, { value: { name, solid }, enumerable: false, configurable: true });
const rockTile = (mask: number, v: number) => (g, r) => {
  caveFloor(g, r);
  const N = mask & 1, E = mask & 2, S = mask & 4, Wd = mask & 8;
  const x0 = Wd ? 2 : 0, x1 = E ? 14 : 16, y0 = N ? 2 : 0, y1 = S ? 14 : 16;
  px(g, x0, y0, '#2a2632', x1 - x0, y1 - y0);
  for (let i = 0; i < 5; i++) { const w = r.int(3, 6), h = r.int(2, 4), x = r.int(x0, Math.max(x0, x1 - w)), y = r.int(y0, Math.max(y0, y1 - h)); px(g, x, y, '#36323f', Math.min(w, x1 - x), Math.min(h, y1 - y)); px(g, x + 1, y, '#403b4a', Math.max(0, Math.min(w, x1 - x) - 2), 1); }
  for (let i = 0; i < 3 + v; i++) px(g, r.int(x0, x1 - 2), r.int(y0, y1 - 1), '#221f29', 2, 1);
  if (N) { px(g, x0, 1, '#6a6478', x1 - x0, 1); px(g, x0, 2, '#4a4558', x1 - x0, 1); }
  if (Wd) { px(g, 1, y0, '#5a5568', 1, y1 - y0); px(g, 2, y0, '#3f3b4a', 1, y1 - y0); }
  if (E) { px(g, 14, y0, '#1e1b24', 1, y1 - y0); px(g, 13, y0, '#33303c', 1, y1 - y0); }
  if (S) {
    px(g, x0, y1 - 9, '#5d586a', x1 - x0, 7); px(g, x0, y1 - 9, '#6a6478', x1 - x0, 1);
    for (let x = x0 + 1; x < x1; x += r.int(3, 5)) px(g, x, y1 - 8, '#4b4658', 1, r.int(4, 6));
    for (let i = 0; i < 3; i++) px(g, r.int(x0, Math.max(x0, x1 - 4)), y1 - r.int(3, 8), '#736d82', r.int(2, 4), 1);
    px(g, x0, y1 - 2, '#3a3646', x1 - x0, 2);
    for (let x = x0; x < x1; x += 2) px(g, x, y1 - 2 + r.int(0, 1), '#2a2632', 2, 1);
    px(g, x0, y1, '#17151c', x1 - x0, 2);
  }
  // rounded corners where two open sides meet
  const floorC = '#5a5560';
  if (N && Wd) { px(g, 0, 0, floorC, 2, 2); px(g, 2, 2, '#4a4558'); }
  if (N && E) { px(g, 14, 0, floorC, 2, 2); }
  if (S && Wd) { px(g, 0, 14, floorC, 2, 2); }
  if (S && E) { px(g, 14, 14, floorC, 2, 2); }
};
const leafTile = (mask: number, v: number) => (g, r) => {
  forestFloor(g, r);
  const N = mask & 1, E = mask & 2, S = mask & 4, Wd = mask & 8;
  const x0 = Wd ? 1 : 0, x1 = E ? 15 : 16, y0 = N ? 1 : 0, y1 = S ? 11 : 16;
  px(g, x0, y0, '#1b4026', x1 - x0, y1 - y0);
  for (let i = 0; i < 4; i++) {
    const w = r.int(6, 9), x = r.int(x0 - 2, x1 - w + 2), y = r.int(y0 - 2, Math.max(y0, y1 - w) + 1);
    const cx = Math.max(x0, x), cy = Math.max(y0, y), cw = Math.min(x + w, x1) - cx, ch = Math.min(y + w, y1) - cy;
    if (cw <= 2 || ch <= 2) continue;
    px(g, cx, cy, '#256336', cw, ch); px(g, cx, cy, '#37823f', Math.max(1, cw - 2), 2); px(g, cx, cy, '#37823f', 2, Math.max(1, ch - 2)); px(g, cx + 2, cy + 2, '#58a850', 2, 1); px(g, cx + 1, cy + ch - 1, '#16341f', Math.max(1, cw - 2), 1);
  }
  for (let i = 0; i < 4 + v; i++) px(g, r.int(x0, x1 - 2), r.int(y0, y1 - 1), '#14301c', 2, 1);
  // scalloped silhouette on the sides that face open ground
  const bump = (cx, cy, rad) => { px(g, cx - rad, cy - 1, '#256336', rad * 2, 3); px(g, cx - 1, cy - rad, '#256336', 3, rad * 2); px(g, cx - rad + 1, cy - rad + 1, '#37823f', 2, 1); };
  if (N) for (const cx of [3, 8, 13]) bump(cx + r.int(-1, 1), 1, 3);
  if (S) for (const cx of [3, 8, 13]) bump(cx + r.int(-1, 1), 11, 3);
  if (Wd) for (const cy of [3, 8, 13]) bump(1, cy + r.int(-1, 1), 3);
  if (E) for (const cy of [3, 8, 13]) bump(15, cy + r.int(-1, 1), 3);
  if (S) { // trunks under the canopy
    px(g, 0, 11, '#16341f', 16, 1);
    for (const tx of [3, 10]) { px(g, tx + r.int(0, 2), 12, '#5a3a1a', 2, 4); px(g, tx + 1, 12, '#7a5028', 1, 4); }
  }
};
for (let v = 0; v < 3; v++) for (let mask = 0; mask < 16; mask++) {
  const cc = wallChar('cave', mask, v), fc = wallChar('forest', mask, v);
  (THEMES as any).cueva[cc] = rockTile(mask, v); hidden(cc, 'pared de roca', true);
  (THEMES as any).bosque[fc] = leafTile(mask, v); hidden(fc, 'monte espeso', true);
}
for (const [kind, set, base] of [['cave', (THEMES as any).cueva, caveFloor], ['forest', (THEMES as any).bosque, forestFloor]] as const) {
  const c0 = floorChar(kind, 0), c1 = floorChar(kind, 1), c2 = floorChar(kind, 2);
  set[c0] = (g, r) => { base(g, r); for (let i = 0; i < 3; i++) { const x = r.int(2, 11), y = r.int(2, 11); px(g, x, y, kind === 'cave' ? '#3e3a46' : '#3a6a2a', 3, 2); px(g, x, y, kind === 'cave' ? '#6e6a78' : '#6aa84a', 2, 1); } };
  set[c1] = (g, r) => { base(g, r); for (let i = 0; i < 4; i++) { const x = r.int(1, 13), y = r.int(1, 13); if (kind === 'cave') { px(g, x, y, '#4a4650', 2, 1); } else { px(g, x, y, '#8a6a3a', 2, 1); px(g, x + 1, y + 1, '#a8864a', 1, 1); } } };
  set[c2] = (g, r) => { base(g, r); px(g, 0, 0, kind === 'cave' ? '#46424e' : '#2f5a2a', T, 3); px(g, 0, 3, kind === 'cave' ? '#504b58' : '#3a6e32', T, 2); px(g, 0, 5, kind === 'cave' ? '#565160' : '#437a3a', T, 1); };
  for (const c of [c0, c1, c2]) hidden(c, kind === 'cave' ? 'suelo de cueva' : 'suelo de monte', false);
}
// cave dressing: a puddle and moss/bones on the floor (walkable), and a stalagmite and a crystal cluster (solid)
{
  const cv = (THEMES as any).cueva;
  const [puddle, litter, stalag, crystal] = [3, 4, 5, 6].map((k) => floorChar('cave', k));
  cv[puddle] = (g, r) => { caveFloor(g, r); const x = r.int(2, 5), y = r.int(4, 8); px(g, x, y, '#2a3a52', 8, 4); px(g, x + 1, y - 1, '#2a3a52', 6, 1); px(g, x + 1, y + 4, '#2a3a52', 6, 1); px(g, x + 1, y + 1, '#4a6a8e', 4, 1); px(g, x + 5, y + 2, '#6a8eb0', 2, 1); };
  cv[litter] = (g, r) => { caveFloor(g, r); for (let i = 0; i < 3; i++) { const x = r.int(1, 12), y = r.int(2, 12); px(g, x, y, '#3a6a4a', 3, 2); px(g, x + 1, y, '#5a9a62', 1, 1); } const bx = r.int(2, 9), by = r.int(9, 12); px(g, bx, by, '#d8d0b8', 4, 1); px(g, bx + 3, by - 1, '#d8d0b8', 1, 3); px(g, bx, by + 1, '#b0a890', 2, 1); };
  cv[stalag] = (g, r) => { caveFloor(g, r); px(g, 3, 12, '#1c1a22', 10, 2); px(g, 4, 9, '#5a5566', 8, 4); px(g, 5, 6, '#6a6576', 6, 4); px(g, 6, 3, '#7a7586', 4, 4); px(g, 7, 1, '#8a8596', 2, 3); px(g, 4, 9, '#3e3a48', 2, 4); px(g, 6, 3, '#4e4a58', 1, 5); };
  cv[crystal] = (g, r) => { caveFloor(g, r); px(g, 3, 13, '#1c1a22', 11, 2); for (const [x, h, c] of [[4, 6, '#5ab8d8'], [7, 10, '#7ad8f0'], [10, 7, '#5ab8d8']] as const) { px(g, x, 13 - h, c, 3, h); px(g, x + 1, 12 - h, c, 1, 1); px(g, x, 13 - h, '#c8f4ff', 1, h - 1); px(g, x + 2, 14 - h, '#2e7a9a', 1, h - 1); } };
  hidden(puddle, 'charco', false); hidden(litter, 'suelo de cueva', false);
  hidden(stalag, 'estalagmita', true); hidden(crystal, 'cristales', true);
}

// a waterfall pouring down a rock face; climbed with the soga (see world.ts)
(THEMES as any).cueva['Ϡ'] = (g, r, f = 0) => {
  px(g, 0, 0, '#2e2a36', T, T); px(g, 0, 0, '#44404e', 2, T); px(g, 14, 0, '#44404e', 2, T);
  px(g, 2, 0, '#3f7fb8', 12, T);
  for (const [x, o] of [[3, 0], [6, 5], [9, 2], [12, 8]] as const) for (let y = (o + f * 4) % 16 - 16; y < T; y += 11) { px(g, x, y, '#bfe8fa', 1, 5); px(g, x + 1, y + 2, '#7ab8e0', 1, 4); }
  px(g, 2, 0, '#2a5f94', 1, T); px(g, 13, 0, '#2a5f94', 1, T);
};
DRAW['Ϡ'] = (THEMES as any).cueva['Ϡ'];

/** Objects standing in the water (boats, rocks, willows...) are drawn over water, not over grass. */
const LAND_BASE = new Set(['~', '.', ',', 'f', '=', 'c', 's', 'b', '}']);
export function sitsInWater(tiles, x, y) {
  const ch = tiles[y][x];
  if (LAND_BASE.has(ch)) return false;
  let n = 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (tiles[y + dy]?.[x + dx] === '~') n++;
  return n >= 3 || (n >= 2 && (TILE_INFO[ch]?.over || ch === 'R'));
}

/** Ground tiles an object may stand on, besides grass, and what they are called when counting neighbours. */
const BASES = { 'ӝ': 'ӝ', s: 's', '=': '=', c: 'c', '_': '_', '?': '?', '0': '0', '-': '0', ':': '0', '/': '0', '`': '`', b: 'b' };
/**
 * What an object tile stands on: '~' (water), a ground char ('s' sand, '=' path, 'c' cobbles, '_' pavement,
 * '0' asphalt, '`' ash) or false for the usual grass. Objects are drawn transparent over that ground, so the same
 * sprite works on grass, sand, a path, the shore of a lake...
 */
export function groundUnder(tiles, x, y): string | boolean {
  const ch0 = tiles[y][x];
  if (TILE_INFO[ch0]?.over) { // an object on a boardwalk stands on planks, even at the edge of the pier
    let planks = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && tiles[y + dy]?.[x + dx] === 'b') planks++;
    if (planks >= 3) return 'b';
  }
  if (sitsInWater(tiles, x, y)) return '~';
  const ch = tiles[y][x];
  if (!TILE_INFO[ch]?.over) return false;
  const count: Record<string, number> = {};
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const n = tiles[y + dy]?.[x + dx];
    const b = n === undefined ? null : BASES[n];
    if (b) count[b] = (count[b] ?? 0) + 1;
  }
  let best: string | false = false, top = 3; // at least 3 of the 8 neighbours, otherwise grass
  for (const [b, c] of Object.entries(count)) if (c >= top) { best = b; top = c; }
  return best;
}

/**
 * Like groundUnder, but a map can choose its own base ground (`ground` in the map editor: sand, path...).
 * It only changes objects (trees, bushes, rocks...) and drawings with see-through parts; plain ground tiles stay as they are.
 */
export function groundFor(tiles, x: number, y: number, ground?: string | null, theme?: string | null): string | boolean {
  const u = groundUnder(tiles, x, y);
  if (u || theme || !ground || ground === 'auto' || !TILE_INFO[ground]) return u;
  const ch = tiles[y][x];
  if (TILE_INFO[ch]?.over || overrideHasHoles(`tile:${ch}0`)) return ground === '.' ? false : ground;
  return u;
}

/** under: false (grass / theme floor), true or '~' (water) or a ground char from BASES (see groundUnder). */
// Map pieces made in the sprite editor start as grass; the drawing comes from the overrides.
for (const t of CUSTOM.tiles) {
  (TILE_INFO as any)[t.ch] = { name: t.name, solid: !!t.solid };
  (DRAW as any)[t.ch] = (g, r) => grass(g, r);
}

/** Registers a piece made in the sprite editor that is not in the deployed game yet (map editor preview). */
export function registerCustomTile(ch: string, name: string, solid = false) {
  if ((TILE_INFO as any)[ch]) return;
  (TILE_INFO as any)[ch] = { name, solid };
  (DRAW as any)[ch] = (g, r) => grass(g, r);
}

// ---- building trim: the outline round each building, eave shadows and the shadow it casts on the ground ----
const ROOF_NAMES = /^(techo|emblema|cruz policlínica|toldo tienda|azotea)/;
const WALL_NAMES = /^(fachada|pared$|ventana$|puerta$|edificio|torre$|pilar$|tribuna$)/;
let buildingKinds: Map<string, 'roof' | 'wall' | null> | null = null;
/** 'roof', 'wall' or null for a tile character (worked out from the legend, so custom tiles never count). */
function buildingKind(ch: string) {
  if (!buildingKinds) buildingKinds = new Map();
  let k = buildingKinds.get(ch);
  if (k === undefined) {
    const name = TILE_INFO[ch]?.name ?? '';
    k = ROOF_NAMES.test(name) ? 'roof' : WALL_NAMES.test(name) ? 'wall' : null;
    buildingKinds.set(ch, k);
  }
  return k;
}

/**
 * Draws over the ground pass of an outdoor map: a dark outline where a building meets anything else, the
 * shadow of the eaves on the wall under the roof, and a soft shadow on the ground below and to the right.
 * Tiles redrawn in the editor are left as they are. x0..x1 / y0..y1 is the visible range, (cx, cy) the camera.
 */
export function drawBuildingTrim(g, tiles, x0: number, y0: number, x1: number, y1: number, cx: number, cy: number, theme: string | null = null) {
  const set = theme ? THEMES[theme] : null;
  const kind = (x: number, y: number) => {
    const ch = tiles[y]?.[x];
    if (ch === undefined || set?.[ch]) return null;
    return buildingKind(ch);
  };
  const open = (x: number, y: number) => { const ch = tiles[y]?.[x]; return ch !== undefined && !kind(x, y) && !TILE_INFO[ch]?.solid; };
  const edited = (ch: string) => !!override(`tile:${theme ? `${theme}|` : ''}${ch}0`, T, T) || !!override(`tile:${ch}0`, T, T);
  // shadows first, so outlines sit on top of them
  g.fillStyle = 'rgba(20,24,40,0.22)';
  for (let y = Math.max(0, y0 - 1); y <= y1; y++) {
    for (let x = Math.max(0, x0 - 1); x <= x1; x++) {
      if (!kind(x, y)) continue;
      const sx = x * T - cx, sy = y * T - cy;
      if (open(x, y + 1)) g.fillRect(sx + 2, sy + T, T, 3);
      if (open(x + 1, y)) g.fillRect(sx + T, sy + 3, 2, T - 3);
    }
  }
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const k = kind(x, y);
      if (!k || edited(tiles[y][x])) continue;
      const sx = x * T - cx, sy = y * T - cy;
      const up = kind(x, y - 1), down = kind(x, y + 1), left = kind(x - 1, y), right = kind(x + 1, y);
      if (k === 'roof') {
        if (!up) { // ridge cap along the top of the roof
          g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(sx, sy + 1, T, 2);
          g.fillStyle = 'rgba(35,22,46,0.3)'; g.fillRect(sx, sy + 3, T, 1);
        }
        if (down === 'wall') { g.fillStyle = 'rgba(35,22,46,0.16)'; g.fillRect(sx, sy + 9, T, 7); } // the lower slope is in shade
        if (!right) { g.fillStyle = 'rgba(35,22,46,0.22)'; g.fillRect(sx + 12, sy, 4, T); } // the side of the roof turns away
        if (!left) { g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(sx + 1, sy, 2, T); }
        if (down === 'wall') { // the eave: a dark lip on the roof and its shadow on the wall
          g.fillStyle = OUTLINE; g.fillRect(sx, sy + T - 1, T, 1);
          g.fillStyle = 'rgba(35,22,46,0.38)'; g.fillRect(sx, sy + T, T, 2);
        }
      }
      g.fillStyle = OUTLINE;
      if (!up) g.fillRect(sx, sy, T, 1);
      if (!down) g.fillRect(sx, sy + T - 1, T, 1);
      if (!left) g.fillRect(sx, sy, 1, T);
      if (!right) g.fillRect(sx + T - 1, sy, 1, T);
      // round the top corners of the roof
      if (k === 'roof' && !up && !left) g.fillRect(sx + 1, sy + 1, 1, 1);
      if (k === 'roof' && !up && !right) g.fillRect(sx + T - 2, sy + 1, 1, 1);
    }
  }
}

/**
 * The collision layer of a map (m.coll, one char per cell, like the collision bits of a classic layout): 'x' blocks
 * the cell, 'o' lets anyone through, anything else leaves it to the tile. Returns null when the layer says nothing.
 */
export function collAt(m: { coll?: string[]; elev?: string[]; tiles?: ArrayLike<string> } | null | undefined, x: number, y: number): boolean | null {
  const c = m?.coll?.[y]?.[x];
  if (c === 'x') return true;
  if (c === 'o') return false;
  if (m?.elev && m.tiles && cliffAt(m, m.tiles, x, y)) return true;
  return null;
}

// ---- elevation: plateaus, cliffs and steps (like the elevation bits of a classic layout) ----
/** Height of a cell: the map's `elev` layer, one digit per cell ('1'-'3'; blank or '0' is the ground level). */
export function elevAt(m: { elev?: string[] } | null | undefined, x: number, y: number): number {
  const c = m?.elev?.[y]?.[x];
  return c !== undefined && c >= '1' && c <= '9' ? c.charCodeAt(0) - 48 : 0;
}
/** Tiles that join two heights: steps cut in the cliff and bridges. */
export const STEP_TILES = new Set(['ʎ', 'Ӻ', 'b']);
/** Sides of a raised cell that drop to a lower cell (bits: 1 north, 2 east, 4 south, 8 west); 0 inside a plateau. */
export function dropSides(m: { elev?: string[] } | null | undefined, x: number, y: number): number {
  if (!m?.elev) return 0;
  const e = elevAt(m, x, y);
  if (!e) return 0;
  const h = m.elev.length, w = m.elev[0]?.length ?? 0;
  let mask = 0;
  ([[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8]] as const).forEach(([dx, dy, bit]) => {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < w && ny < h && elevAt(m, nx, ny) < e) mask |= bit;
  });
  return mask;
}
/**
 * The edge of a plateau is its cliff: a raised cell next to a lower one cannot be walked on, unless it holds steps
 * or a bridge. So every change of height is a wall, and moving never needs to know where it came from.
 */
export function cliffAt(m: { elev?: string[] } | null | undefined, tiles: ArrayLike<ArrayLike<string>>, x: number, y: number): boolean {
  if (!m?.elev) return false;
  const ch = tiles[y]?.[x];
  return ch !== undefined && !STEP_TILES.has(ch) && dropSides(m, x, y) !== 0;
}

/**
 * Draws the cliffs over the ground pass: the face of the rock where a plateau drops to the south (with the lit lip
 * of the grass above it), a rock band on the sides that drop east or west, a thin lip where it drops north, and the
 * shade the cliff casts at its foot. Steps and solid things on the edge keep their own drawing.
 */
export function drawElevation(g, m, tiles, x0: number, y0: number, x1: number, y1: number, cx: number, cy: number) {
  if (!m?.elev) return;
  const P = (x: number, y: number, col: string, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const sx = x * T - cx, sy = y * T - cy;
    // shade at the foot of a cliff
    if (elevAt(m, x, y - 1) > elevAt(m, x, y) && !STEP_TILES.has(tiles[y - 1]?.[x])) { P(sx, sy, 'rgba(30,20,10,0.28)', T, 3); P(sx, sy + 3, 'rgba(30,20,10,0.12)', T, 2); }
    const d = dropSides(m, x, y);
    const ch = tiles[y]?.[x];
    if ((!d && !(m.elevRock && elevAt(m, x, y))) || STEP_TILES.has(ch) || (TILE_INFO[ch]?.solid && !TILE_INFO[ch]?.over)) continue;
    const r = new Rng(x * 7919 + y * 104729);
    // a map can ask for bare stone instead of earth (the Piedra Alta of Isla Gorriti)
    const C = m.elevRock ? ['#7c8088', '#9ea3ab', '#5a5e66', '#4a4e56', '#c2c6cc', '#3a3e46'] : ['#7e5c3e', '#9a724e', '#62452c', '#543822', '#b4885c', '#4a2e1a'];
    if (d & 4) { // south face: understated earth-and-rock embankment under a grass overhang
      P(sx, sy + 5, C[0], T, T - 5);
      for (let yy = sy + 6; yy < sy + T - 2; yy += 4) {
        P(sx, yy, C[1], T, 1); P(sx, yy + 3, C[2], T, 1);
        for (let xx = sx + ((yy >> 2) % 2 ? 2 : 6); xx < sx + T; xx += 8) P(xx, yy + 1, C[3], 1, 2);
      }
      for (let i = 0; i < 2; i++) P(sx + r.int(1, 13), sy + r.int(7, 12), C[4], 2, 1);
      P(sx, sy + 4, 'rgba(255,244,210,0.45)', T, 1); P(sx, sy + 5, C[5], T, 1); // soft lit lip and edge shadow
      P(sx, sy + T - 2, C[5], T, 2);
    }
    if (m.elevRock && !(d & 4)) { // the rest of a stone block: grey rock with cracks, so the top reads as one boulder
      P(sx, sy, '#8d9199', T, T);
      for (let i = 0; i < 4; i++) P(sx + r.int(1, 13), sy + r.int(1, 13), i % 2 ? '#a9adb4' : '#6c7078', r.int(2, 4), 1);
    }
    if (d & 8) { P(sx, sy, 'rgba(54,36,20,0.42)', 2, T); P(sx + 2, sy, 'rgba(255,244,210,0.28)', 1, T); }
    if (d & 2) { P(sx + T - 2, sy, 'rgba(42,28,16,0.46)', 2, T); P(sx + T - 3, sy, 'rgba(255,244,210,0.24)', 1, T); }
    if (d & 1) { P(sx, sy, 'rgba(42,28,16,0.32)', T, 1); P(sx, sy + 1, 'rgba(255,244,210,0.22)', T, 1); }
  }
}
// ---- toll plaza ("peaje", see data/toll.ts), seen from above ----
// Drawn for a plaza across a north-south road (row of booths east-west); the V pieces are the same drawings turned a quarter.
const TOLL_BLUE = '#1f4fa8', TOLL_BLUE_HI = '#3a6ad0', TOLL_BLUE_LO = '#163a80';
const turned = (fn) => (g, r, f) => { g.save(); g.translate(T, 0); g.rotate(Math.PI / 2); fn(g, r, f); g.restore(); };
const tollIsland = (g, x0, x1) => {
  px(g, x0, 0, '#d4d0c4', x1 - x0 + 1, T);
  px(g, x0, 0, '#eceae2', 1, T); px(g, x1, 0, '#a8a496', 1, T);
};
const tollBarrierPost = (g, lit) => {
  px(g, 1, 6, '#2a2a30', 3, 4); px(g, 1, 6, '#f2c02a', 2, 3);
  px(g, 2, 7, lit, 1, 1);
};
const tollFloor = {
  paved: (g, r) => { asphalt(g, r); px(g, 6, 5, '#45454f', 4, 6); px(g, 7, 6, '#40404a', 2, 4); },
  island: (g, r) => {
    asphalt(g, r);
    tollIsland(g, 3, 12);
    // the booth, from above: its flat roof with a blue rim and a window on each side, facing both lanes
    px(g, 5, 13, 'rgba(0,0,0,0.22)', 8, 2);
    px(g, 4, 3, '#f4f6f8', 8, 10); px(g, 4, 3, TOLL_BLUE, 8, 1); px(g, 4, 12, TOLL_BLUE_LO, 8, 1);
    px(g, 4, 5, '#8ac8e8', 1, 6); px(g, 11, 5, '#8ac8e8', 1, 6); px(g, 4, 5, '#c8ecf8', 1, 1); px(g, 11, 5, '#c8ecf8', 1, 1);
    px(g, 6, 6, '#dfe3e8', 4, 4); px(g, 7, 7, '#c6ccd4', 2, 2);
  },
  nose: (g, r) => {
    asphalt(g, r);
    tollIsland(g, 4, 11);
    for (let y = 2; y < 14; y += 4) { px(g, 5, y, '#f2c02a', 6, 2); px(g, 5, y + 2, '#2a2a30', 6, 2); }
    px(g, 7, 7, '#f2c02a', 2, 2); px(g, 7, 7, '#fff2a0', 1, 1);
  },
  open: (g, r) => {
    asphalt(g, r);
    px(g, 5, 7, '#8a8a92', 6, 2); px(g, 5, 7, '#a2a2aa', 6, 1); // the sensor plate in the middle of the lane
    tollBarrierPost(g, '#4af060'); // the barrier is up: from above only its post shows
  },
  closed: (g, r) => {
    asphalt(g, r);
    tollBarrierPost(g, '#f03a3a');
    for (let x = 4; x < 16; x += 4) { px(g, x, 7, '#d8302a', 2, 2); px(g, x + 2, 7, '#f4f2ea', 2, 2); } // barrier down across the lane
    for (const [cx, cy] of [[6, 2], [10, 12]]) { px(g, cx - 1, cy - 1, '#f07a1a', 3, 3); px(g, cx, cy, '#f4f2ea', 1, 1); px(g, cx - 1, cy + 2, 'rgba(0,0,0,0.25)', 3, 1); } // cones
  },
};
const tollOver = {
  // concrete jersey barrier closing the rest of the row
  barrier: (g) => {
    px(g, 0, 11, 'rgba(0,0,0,0.22)', T, 2);
    px(g, 0, 5, '#c8c4b8', T, 6); px(g, 0, 7, '#e6e2d8', T, 2); px(g, 0, 10, '#9a968a', T, 1); px(g, 0, 5, '#dcd8cc', T, 1);
    for (let x = 2; x < T; x += 8) { px(g, x, 8, '#d8302a', 2, 1); px(g, x + 2, 8, '#f4f2ea', 2, 1); }
  },
};
// roof over the row of booths (encima layer): blue fascia on both edges; over each lane, its light and a signal
// (green arrow open, red cross closed) so both views show where to go through
const tollRoof = (g, light) => {
  px(g, 0, 0, '#dfe3e8', T, T);
  for (let x = 1; x < T; x += 4) px(g, x, 3, '#c6ccd4', 1, 10);
  for (const y of [0, 13]) { px(g, 0, y, TOLL_BLUE, T, 3); px(g, 0, y, TOLL_BLUE_HI, T, 1); px(g, 0, y + 2, TOLL_BLUE_LO, T, 1); }
  if (!light) { // over an island: the lane-type plate standing on the roof
    px(g, 3, 6, '#f4f6f8', 10, 4); px(g, 3, 9, '#a8b0bc', 10, 1);
    for (const x of [4, 6, 9, 11]) px(g, x, 7, TOLL_BLUE, 1, 1);
    px(g, 7, 7, TOLL_BLUE, 1, 1);
    return;
  }
  const [lit, hi, glow] = light === 'open' ? ['#4af060', '#c8ffd0', 'rgba(74,240,96,0.4)'] : ['#f03a3a', '#ffd0c8', 'rgba(240,58,58,0.4)'];
  for (const y of [0, 13]) { px(g, 5, y, '#1a1a22', 6, 3); px(g, 7, y + 1, lit, 2, 1); px(g, 7, y + 1, hi, 1, 1); }
  px(g, 6, 3, glow, 4, 1); px(g, 6, 12, glow, 4, 1);
  px(g, 4, 5, '#1a1a22', 8, 6); px(g, 4, 5, '#2a2a34', 8, 1);
  if (light === 'open') { px(g, 7, 6, lit, 2, 3); px(g, 5, 8, lit, 6, 1); px(g, 6, 9, lit, 4, 1); px(g, 7, 9, hi, 1, 1); } // arrow
  else for (let i = 0; i < 4; i++) { px(g, 6 + i, 6 + i, lit, 1, 1); px(g, 9 - i, 6 + i, lit, 1, 1); } // cross
};
const tollSigns = {
  // warning: a blue sign with a white toll (roof, two posts, barrier) on a post
  [TOLL_WARN]: (g) => {
    shade(g, 8, 15, 4, 1);
    px(g, 7, 10, '#8a8a92', 2, 6); px(g, 7, 10, '#b4b4bc', 1, 6);
    px(g, 1, 0, '#163a80', 14, 11); px(g, 2, 1, TOLL_BLUE, 12, 9); px(g, 2, 1, '#f4f6f8', 12, 1); px(g, 2, 9, '#f4f6f8', 12, 1); px(g, 2, 1, '#f4f6f8', 1, 9); px(g, 13, 1, '#f4f6f8', 1, 9);
    px(g, 4, 3, '#f4f6f8', 8, 1); px(g, 5, 4, '#f4f6f8', 1, 4); px(g, 10, 4, '#f4f6f8', 1, 4);
    px(g, 6, 6, '#f03a3a', 1, 1); px(g, 7, 6, '#f4f6f8', 1, 1); px(g, 8, 6, '#f03a3a', 1, 1); px(g, 9, 6, '#f4f6f8', 1, 1);
    px(g, 4, 7, '#f4f6f8', 8, 1);
  },
  // the legs of the name board (the board itself is drawn over the cells above, see tollBoardCanvas)
  [TOLL_BOARD[0]]: (g) => { shade(g, 4, 15, 3, 1); px(g, 3, 0, '#8a8a92', 2, 15); px(g, 3, 0, '#b4b4bc', 1, 15); },
  [TOLL_BOARD[1]]: (g) => { px(g, 0, 14, 'rgba(0,0,0,0.12)', T, 1); },
  [TOLL_BOARD[3]]: (g) => { shade(g, 12, 15, 3, 1); px(g, 11, 0, '#8a8a92', 2, 15); px(g, 11, 0, '#b4b4bc', 1, 15); },
};
for (const [P, turn] of [[TOLL_H, (fn) => fn], [TOLL_V, turned]] as [typeof TOLL_H, (fn: any) => any][]) {
  for (const k of ['paved', 'island', 'nose', 'open', 'closed']) DRAW[P[k]] = turn(tollFloor[k]);
  OVER[P.barrier] = turn(tollOver.barrier);
  DRAW[P.roof] = turn((g) => tollRoof(g, null));
  DRAW[P.roofOpen] = turn((g) => tollRoof(g, 'open'));
  DRAW[P.roofClosed] = turn((g) => tollRoof(g, 'closed'));
}
Object.assign(OVER, tollSigns);
// Poste indicador de rumbo: poste de madera con una tablita verde de ruta por cada rumbo, con la flecha blanca.
// Las de este y oeste terminan en punta hacia su lado; las de norte y sur son rectas con un triángulo arriba o abajo.
function fingerpost(g, mask: number) {
  const dirs = POST_DIRS.filter((d) => mask & POST_BITS[d]);
  const k = dirs.length;
  const GREEN = '#2e9a52', LIGHT = '#5cc878', DARK = '#1c6e38', WHITE = '#ffffff';
  shade(g, 8, 15, 5, 1.2);
  // el poste, con contorno marcado y la luz de la izquierda
  px(g, 6, 2, OUTLINE, 4, 14); px(g, 7, 2, '#a8682e', 2, 13); px(g, 7, 2, '#cc8a48', 1, 13);
  px(g, 6, 1, OUTLINE, 4, 1); px(g, 5, 14, OUTLINE, 6, 2); px(g, 6, 14, '#7a4a20', 4, 1);
  const hgt = k >= 4 ? 4 : 5, step = k >= 4 ? 3 : k === 3 ? 4 : 5, y0 = k >= 3 ? 1 : 2;
  dirs.forEach((d, i) => {
    const y = y0 + i * step, fill = hgt - 2;
    if (d === 'e' || d === 'w') {
      const X = (x: number) => (d === 'e' ? x : 15 - x - 0); // espejo para el oeste
      const at = (x: number, yy: number, col: string, w = 1, h = 1) => { for (let j = 0; j < w; j++) px(g, X(x + j), yy, col, 1, h); };
      // cuerpo de la tablita y punta
      at(3, y, OUTLINE, 10, 1); at(3, y + hgt - 1, OUTLINE, 10, 1); at(3, y + 1, OUTLINE, 1, fill);
      at(4, y + 1, GREEN, 9, fill); at(4, y + 1, LIGHT, 9, 1); at(4, y + hgt - 2, DARK, 9, 1);
      if (fill === 3) { at(13, y + 1, OUTLINE); at(13, y + 2, GREEN); at(14, y + 2, OUTLINE); at(13, y + 3, OUTLINE); }
      else { at(13, y + 1, OUTLINE, 1, 2); }
      // la flecha blanca
      const mid = y + 1 + (fill >> 1);
      at(5, mid, WHITE, 7, 1);
      if (fill === 3) { at(10, mid - 1, WHITE); at(10, mid + 1, WHITE); }
      else at(10, mid - 1, WHITE);
    } else {
      px(g, 3, y, OUTLINE, 10, 1); px(g, 3, y + hgt - 1, OUTLINE, 10, 1); px(g, 3, y + 1, OUTLINE, 1, fill); px(g, 12, y + 1, OUTLINE, 1, fill);
      px(g, 4, y + 1, GREEN, 8, fill); px(g, 4, y + 1, LIGHT, 8, 1); px(g, 4, y + hgt - 2, DARK, 8, 1);
      // triángulo blanco: hacia arriba (norte) o hacia abajo (sur)
      const rows = fill === 3 ? [[7, 2], [6, 4], [5, 6]] : [[7, 2], [5, 6]];
      rows.forEach(([x, w], r) => px(g, x, d === 'n' ? y + 1 + r : y + fill - r, WHITE, w, 1));
    }
  });
}
for (const c of POST_CHARS) OVER[c] = (g) => fingerpost(g, postMask(c));
// 3x5 capitals for the toll's name board
const FONT35: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', ' ': '000000000000000',
};
const boardCache = new Map<string, HTMLCanvasElement>();
/** The blue board with a toll's name in white: four cells wide, TOLL_BOARD_H pixels tall (drawn over the cells above its legs). */
export const TOLL_BOARD_H = 22;
export function tollBoardCanvas(name: string) {
  let c = boardCache.get(name);
  if (c) return c;
  c = document.createElement('canvas');
  const BW = T * TOLL_BOARD.length, BH = TOLL_BOARD_H;
  c.width = BW; c.height = BH;
  const g = c.getContext('2d')!;
  px(g, 0, 0, TOLL_BLUE_LO, BW, BH); px(g, 1, 1, TOLL_BLUE, BW - 2, BH - 2);
  px(g, 2, 2, '#f4f6f8', BW - 4, 1); px(g, 2, BH - 3, '#f4f6f8', BW - 4, 1); px(g, 2, 2, '#f4f6f8', 1, BH - 4); px(g, BW - 3, 2, '#f4f6f8', 1, BH - 4);
  const line = (text: string, y: number) => {
    const t = text.toUpperCase().slice(0, 15);
    const x0 = Math.floor((BW - (t.length * 4 - 1)) / 2);
    [...t].forEach((ch, i) => { const gl = FONT35[ch] ?? FONT35[' ']; for (let k = 0; k < 15; k++) if (gl[k] === '1') px(g, x0 + i * 4 + (k % 3), y + Math.floor(k / 3), '#f4f6f8'); });
  };
  line('PEAJE', 5); line(name, 12);
  boardCache.set(name, c);
  return c;
}

/** Whether a cell blocks walking: the collision layer first, then the tile. */
export function cellSolid(m: { coll?: string[] } | null | undefined, tiles: ArrayLike<ArrayLike<string>>, x: number, y: number) {
  const c = collAt(m, x, y);
  if (c !== null) return c;
  const ch = tiles[y]?.[x];
  return ch === undefined || !!TILE_INFO[ch]?.solid;
}

/**
 * A piece of the "encima" layer (drawn over people, like the top layer of a classic metatile): objects keep only
 * their own drawing, editor drawings keep their see-through parts, anything else is the whole tile.
 */
const topCache = new Map<string, HTMLCanvasElement>();
export function topCanvas(ch: string, frame = 0, theme: string | null = null) {
  const f = TILE_INFO[ch]?.anim ? frame % 4 : 0;
  const dk = `tile:${ch}${f}`;
  if (override(dk, T, T)) return override(dk, T, T);
  if (!OVER[ch] || (theme && THEMES[theme]?.[ch])) return tileCanvas(ch, frame, theme);
  const key = `${ch}${f}`;
  let c = topCache.get(key);
  if (!c) {
    c = mk();
    OVER[ch](c.getContext('2d'), new Rng(ch.charCodeAt(0) * 97 + 13), f);
    topCache.set(key, c);
  }
  return c;
}

export function tileCanvas(ch, frame = 0, theme: string | null = null, under: string | boolean = false) {
  const info = TILE_INFO[ch];
  const f = info?.anim ? frame % 4 : 0;
  const set = theme ? THEMES[theme] : null;
  const f0 = info?.anim ? frame % 4 : 0;
  const onWater = under === true || under === '~';
  const base = (!set || under === 'ӝ') && typeof under === 'string' && under !== '~' && DRAW[under] ? under : null;
  const ground = onWater ? (g, r) => DRAW['~'](g, r, f0) : base ? (g, r) => DRAW[base](g, r, 0) : (set?.['.'] ?? set?.floor ?? null);
  const draw = set?.[ch] || null;
  const themed = draw || (ground && (DRAW[ch] || OVER[ch])) || onWater;
  const key = (themed ? `${theme}|` : '') + (onWater ? 'w|' : base ? `${base}|` : '') + ch + f;
  let dk = override(`tile:${key}`, T, T) ? `tile:${key}` : null;
  // A drawing with see-through parts made for the plain tile also works on sand, a path, the water or a
  // themed floor (unless the theme draws its own version of this tile).
  if (!dk && !draw && key !== ch + f && overrideHasHoles(`tile:${ch}${f}`) && override(`tile:${ch}${f}`, T, T)) dk = `tile:${ch}${f}`;
  // Room themes (house colours, clinics) keep the editor's drawing of a piece of furniture they do not redraw themselves.
  if (!dk && !draw && set?.floor && override(`tile:${ch}${f}`, T, T)) dk = `tile:${ch}${f}`;
  if (dk) {
    if (!overrideHasHoles(dk)) return override(dk, T, T);
    const floor = typeof under === 'string' && under !== '~' && TILE_INFO[under] ? under : set?.floor ? 'i' : null;
    return onBaseTile(dk, ch, frame, theme, onWater ? '~' : floor);
  }
  let c = cache.get(key);
  if (!c) {
    c = mk();
    const g = c.getContext('2d');
    const rng = new Rng(ch.charCodeAt(0) * 97 + 13);
    GROUND = ground;
    WALLP = set?.wall ?? null;
    try {
      if (!draw && !DRAW[ch] && OVER[ch]) { grass(g, new Rng(7)); OVER[ch](g, rng, f); }
      else (draw ?? DRAW[ch] ?? DRAW.O)(g, rng, f);
    } finally { GROUND = null; WALLP = null; }
    cache.set(key, c);
  }
  return c;
}

// ---- hand-drawn tiles with see-through parts (trees, bushes, objects drawn without their ground) ----
/**
 * Ground choices for a drawing with transparency (the editor's "Fondo"): 'auto' is the map's ground (grass,
 * or sand / path / water when the tile stands on them), any other value is the tile drawn underneath.
 */
export const TILE_BACKGROUNDS: [string, string][] = [
  ['auto', 'Automático (el suelo del mapa)'], ['.', 'Pasto'], [',', 'Pastizal'], ['f', 'Flores'], ['=', 'Camino'], ['s', 'Arena'],
  ['c', 'Adoquines'], ['_', 'Vereda'], ['0', 'Asfalto'], ['`', 'Ceniza'], ['b', 'Puente'], ['~', 'Agua'],
];
const composedTiles = new WeakMap<HTMLCanvasElement, Map<string, HTMLCanvasElement>>();
let composing = 0;
/** The ground tile a drawing with transparency is drawn over: its chosen `bg`, else the map's ground. */
export function backgroundOf(bg: string | undefined, floor: string | null = null) {
  return bg && bg !== 'auto' && TILE_INFO[bg] ? bg : floor ?? '.';
}
function onBaseTile(dk: string, ch: string, frame: number, theme: string | null, floor: string | null) {
  const drawn = override(dk, T, T);
  const bg = overrideEntry(dk)?.bg;
  // an object in a patch of green grass stands on grass even in a sand-themed map (unless its drawing names another ground)
  const bgCh = floor === 'ӝ' && (!bg || bg === 'auto' || bg === '.') ? 'ӝ' : backgroundOf(bg, floor);
  const bf = TILE_INFO[bgCh]?.anim ? frame % 4 : 0;
  let byKey = composedTiles.get(drawn);
  if (!byKey) { byKey = new Map(); composedTiles.set(drawn, byKey); }
  const k = `${theme ?? ''}|${bgCh}|${bf}`;
  let c = byKey.get(k);
  if (c) return c;
  c = mk();
  const g = c.getContext('2d');
  // The ground itself may be a drawing; a tile drawn over itself (or a ground with holes) uses the generated art.
  const ground = () => tileCanvas(bgCh, bf, theme);
  composing++;
  try { g.drawImage(bgCh === ch || composing > 1 ? generated(ground) : ground(), 0, 0); } finally { composing--; }
  g.drawImage(drawn, 0, 0);
  byKey.set(k, c);
  return c;
}

/**
 * The generated art of a tile without its ground (grass or the theme's floor stay empty), for the editor's
 * "Quitar fondo". Tiles that paint their own ground (sand, paths...) come out whole.
 */
export function tileWithoutGround(ch: string, frame = 0, theme: string | null = null) {
  const set = theme ? THEMES[theme] : null;
  const draw = set?.[ch] || null;
  const f = TILE_INFO[ch]?.anim ? frame % 4 : 0;
  const c = mk();
  const g = c.getContext('2d');
  const scratch = mk().getContext('2d');
  // the ground is still drawn (off-screen) so the random numbers, and so the shapes, match the original
  const floor = set?.['.'] ?? ((gg, r) => speckle(gg, r, '#78c850', ['#68b040', '#88d860', '#60a83c'], 14));
  GROUND = (_g, r) => floor(scratch, r);
  try {
    const rng = new Rng(ch.charCodeAt(0) * 97 + 13);
    if (!draw && !DRAW[ch] && OVER[ch]) OVER[ch](g, rng, f);
    else (draw ?? DRAW[ch] ?? DRAW.O)(g, rng, f);
  } finally { GROUND = null; }
  return c;
}

export function buildTileset(onProgress) {
  const keys = Object.keys(TILE_INFO);
  keys.forEach((k, i) => {
    for (let f = 0; f < (TILE_INFO[k].anim ? 4 : 1); f++) tileCanvas(k, f);
    onProgress?.((i + 1) / keys.length);
  });
  for (const [theme, set] of Object.entries(THEMES)) for (const ch of Object.keys(set)) tileCanvas(ch, 0, theme);
}

// ---- Maldonado: Casapueblo, lighthouse and the sea route
Object.assign(DRAW, {
  // white stucco wall with a round porthole window and a cobalt trim
  'ӟ': (g) => {
    px(g, 0, 0, '#f6f2e8', T, T); px(g, 0, 0, '#ffffff', T, 2);
    for (let y = 3; y < T; y += 5) px(g, 0, y, '#e6dfcf', T, 1);
    blob(g, 8, 8, 4.6, 4.6, '#2a5aa8'); blob(g, 8, 8, 3.6, 3.6, '#6ab0e8'); blob(g, 7, 7, 1.6, 1.4, '#c4e4f8');
    px(g, 0, T - 1, '#cfc7b2', T, 1);
  },
  // rolling white roof with terracotta tiles
  'Ӡ': (g) => {
    px(g, 0, 0, '#f2ece0', T, T);
    for (const [x, w] of [[0, 6], [5, 6], [10, 6]]) { blob(g, x + w / 2, 6, w / 2 + 0.4, 5, '#ffffff'); blob(g, x + w / 2, 7, w / 2 - 0.4, 4, '#e8e0d0'); }
    px(g, 0, 11, '#c8603a', T, 3); px(g, 0, 11, '#e07a4a', T, 1);
    for (let x = 1; x < T; x += 3) px(g, x, 12, '#9a4426', 1, 2);
    px(g, 0, 14, '#cfc7b2', T, 2);
  },
  // wall with a large arched door-like recess
  'ӡ': (g) => {
    px(g, 0, 0, '#f6f2e8', T, T); px(g, 0, 0, '#ffffff', T, 2);
    px(g, 3, 5, '#2a5aa8', 10, 11); blob(g, 8, 6, 5, 3.6, '#2a5aa8');
    px(g, 4, 6, '#3a2a1a', 8, 10); blob(g, 8, 6.5, 4, 3, '#3a2a1a');
    px(g, 7, 8, '#5a3a22', 2, 8); px(g, 0, T - 1, '#cfc7b2', T, 1);
  },
  // lighthouse: striped tower base
  'Ӧ': (g) => {
    px(g, 4, 0, '#2a2a30', 8, T); px(g, 5, 0, '#f4f0e6', 6, T);
    for (let y = 2; y < T; y += 8) px(g, 5, y, '#c8403a', 6, 4);
    px(g, 5, 0, '#ffffff', 1, T); px(g, 10, 0, '#cfc7b2', 1, T);
    px(g, 3, T - 2, '#2a2a30', 10, 2); px(g, 4, T - 2, '#8a8478', 8, 1);
  },
  // lighthouse: lamp room and cap
  'ӧ': (g) => {
    px(g, 4, 9, '#2a2a30', 8, 7); px(g, 5, 10, '#f4f0e6', 6, 6); px(g, 5, 10, '#ffffff', 1, 6);
    px(g, 3, 8, '#2a2a30', 10, 2); px(g, 3, 8, '#6a6a78', 10, 1);
    px(g, 5, 4, '#2a2a30', 6, 4); px(g, 6, 5, '#f8e860', 4, 2); px(g, 7, 5, '#ffffff', 1, 1);
    px(g, 6, 2, '#2a2a30', 4, 2); px(g, 7, 1, '#2a2a30', 2, 1); px(g, 6, 2, '#c8403a', 4, 1);
  },
  // rock reef in the water: dark jagged rocks with foam at the base
  'Ӥ': (g, r, f) => {
    DRAW['~'](g, r, f);
    blob(g, 6, 9.5, 5.4, 4.4, '#2a2630'); blob(g, 6, 9, 4.6, 3.6, '#6a6670'); blob(g, 5, 7.8, 2.6, 1.8, '#8e8a96');
    blob(g, 11.5, 8.5, 3.6, 3.2, '#2a2630'); blob(g, 11.5, 8, 2.8, 2.4, '#5a5662'); blob(g, 11, 7, 1.4, 1, '#8e8a96');
    const w = f % 2; px(g, 1 + w, 13, '#f4f8fc', 5, 1); px(g, 9 - w, 12, '#f4f8fc', 5, 1); px(g, 2, 14, '#dcecfa', 11 - w, 1);
  },
  // deep sea: darker water that cannot be sailed (marks the edges of the sea route)
  'ӫ': (g, r, f) => {
    px(g, 0, 0, '#245f9e', T, T);
    for (let y = 3; y < T; y += 6) { const o = (f * 2 + y * 3) % 10; px(g, o + 1, y, '#3a7cc0', 4, 1); px(g, (o + 8) % T, y + 3, '#1c4e86', 3, 1); }
  },
  // channel buoy: red and white floating marker
  'Ӣ': (g, r, f) => {
    DRAW['~'](g, r, f);
    const bob = f % 2;
    px(g, 4, 12 + bob, '#dcecfa', 8, 1);
    blob(g, 8, 9 + bob, 3.6, 4, '#1a1a22'); blob(g, 8, 9 + bob, 2.8, 3.2, '#e0263a');
    px(g, 5, 9 + bob, '#f4f4f4', 6, 2); px(g, 6, 7 + bob, '#ff7a7a', 2, 1);
    px(g, 7, 2 + bob, '#3a3a44', 2, 4); px(g, 7, 1 + bob, '#f8e860', 2, 2);
  },
});

// ---- city sets: each city paves its streets its own way (like the secondary tileset of a classic town) ----
type Pave = 'adoquin' | 'piedra' | 'ladrillo' | 'losa';
interface CitySet { name: string; pave: Pave; c: [string, string, string, string]; path?: [string, string, string, string]; walk?: [string, string, string] }
/** base, three stone tones (the first is the lit one), and the grout. */
export const CITY_SETS: Record<string, CitySet> = {
  colonia: { name: 'Piedra del Barrio Histórico', pave: 'piedra', c: ['#8a8478', '#c4bcaa', '#a89f8c', '#6e685c'] },
  carmelo: { name: 'Adoquín del puerto', pave: 'adoquin', c: ['#8c8a84', '#bebab0', '#a6a298', '#6a6862'] },
  sanjose: { name: 'Adoquín de la plaza', pave: 'adoquin', c: ['#948a7c', '#c8baa2', '#b0a28c', '#6e6458'], walk: ['#d2c8b6', '#b4aa98', '#e2d8c6'] },
  trinidad: { name: 'Losa clara', pave: 'losa', c: ['#a8a094', '#d8d0c0', '#c2baaa', '#847c70'] },
  mercedes: { name: 'Adoquín de la rambla', pave: 'adoquin', c: ['#7e8a8c', '#b4c2c4', '#9aa8aa', '#5e6a6c'], walk: ['#c8d0cc', '#aab2ae', '#dae2de'] },
  paysandu: { name: 'Ladrillo sanducero', pave: 'ladrillo', c: ['#8a4a34', '#d0805c', '#b0644a', '#5e3022'], walk: ['#d8c0a8', '#bca48c', '#e8d4be'] },
  salto: { name: 'Ladrillo de las termas', pave: 'ladrillo', c: ['#94563a', '#e09a6a', '#c0784e', '#663a26'], path: ['#d8a070', '#c88c5c', '#e8b486', '#b87a4a'] },
  artigas: { name: 'Losa de amatista', pave: 'losa', c: ['#7a6e86', '#b8a8c8', '#9a8aac', '#5a4e66'], walk: ['#cfc6d6', '#b0a6ba', '#e0d8e6'] },
  rivera: { name: 'Adoquín de la frontera', pave: 'adoquin', c: ['#8e7c5c', '#cab48a', '#ae9a72', '#6a5a40'] },
  tacuarembo: { name: 'Piedra de campaña', pave: 'piedra', c: ['#8a6450', '#c8967a', '#aa7c64', '#64463a'], path: ['#c0785a', '#ac684c', '#d08a6a', '#9a5c42'] },
  melo: { name: 'Adoquín serrano', pave: 'adoquin', c: ['#86806e', '#c0b89c', '#a49c84', '#625c4e'] },
  quebrada: { name: 'Losa de granito', pave: 'losa', c: ['#7c7c80', '#b8b8bc', '#9c9ca2', '#5a5a60'] },
  rocha: { name: 'Baldosa de balneario', pave: 'losa', c: ['#b4a88c', '#ece0c2', '#d2c6a8', '#8c8268'], walk: ['#eee6d2', '#d6ccb4', '#fbf4e4'] },
  punta: { name: 'Baldosa blanca', pave: 'losa', c: ['#b0aca4', '#f0ece4', '#d4d0c8', '#8a8680'], walk: ['#f2f0ea', '#d8d6d0', '#ffffff'] },
  minas: { name: 'Granito de las sierras', pave: 'piedra', c: ['#6e6e74', '#acacb2', '#8e8e96', '#4e4e56'] },
  florida: { name: 'Adoquín de la Piedra Alta', pave: 'adoquin', c: ['#848a7a', '#bcc4ae', '#a0a894', '#60665a'] },
  durazno: { name: 'Ladrillo del Yí', pave: 'ladrillo', c: ['#7e5a44', '#c08c68', '#a07254', '#583e30'] },
  canelones: { name: 'Adoquín de la chacra', pave: 'adoquin', c: ['#8a7a68', '#c6b296', '#aa9880', '#665a4c'], walk: ['#d6ccb8', '#bab09c', '#e6dcc8'] },
};
function pave(g, s: CitySet, r) {
  const [base, li, mid, grout] = s.c;
  px(g, 0, 0, grout, T, T);
  if (s.pave === 'adoquin') {
    for (let y = 0; y < T; y += 4) for (let x = (y / 4) % 2 ? -3 : 0; x < T; x += 6) { px(g, x, y, r.pick([base, mid, base]), 5, 3); px(g, x, y, li, 4, 1); }
  } else if (s.pave === 'ladrillo') { // herringbone
    for (let y = 0; y < T; y += 4) for (let x = 0; x < T; x += 4) {
      const col = r.pick([base, mid]);
      if (((x + y) / 4) % 2) { px(g, x, y, col, 3, 4); px(g, x, y, li, 1, 3); } else { px(g, x, y, col, 4, 3); px(g, x, y, li, 3, 1); }
    }
  } else if (s.pave === 'losa') { // big slabs with fine grout
    for (const [x, y] of [[0, 0], [8, 0], [0, 8], [8, 8]]) { px(g, x, y, r.pick([base, mid]), 7, 7); px(g, x, y, li, 7, 1); px(g, x, y, li, 1, 7); }
    for (let i = 0; i < 5; i++) px(g, r.int(0, 14), r.int(0, 14), grout, 1, 1);
  } else { // irregular rounded stones
    px(g, 0, 0, grout, T, T);
    for (let y = 0; y < T; y += 4) for (let x = ((y / 4) % 2) * 2 - 1; x < T; x += 5) {
      const w = r.int(3, 4), h = 3;
      px(g, x + 1, y, r.pick([base, mid, base]), w - 1, h); px(g, x, y + 1, r.pick([base, mid]), w + 1, h - 2);
      px(g, x + 1, y, li, w - 2, 1);
    }
  }
}
/**
 * The drawing theme of a map: its ground theme plus its city set (`m.set`), registered on first use as a theme of
 * its own ('<ground>+<set>'). Logic that asks what a map is (cave, beach...) keeps reading m.theme.
 */
export function drawTheme(m: { theme?: string | null; set?: string | null } | null | undefined): string | null {
  const base = m?.theme ?? null;
  const set = m?.set ? CITY_SETS[m.set] : null;
  if (!set) return base;
  const name = `${base ?? ''}+${m!.set}`;
  if (!THEMES[name]) {
    const own: Record<string, any> = { c: (g, r) => pave(g, set, r) };
    if (set.path) own['='] = (g, r) => speckle(g, r, set.path![0], set.path!.slice(1), 20);
    if (set.walk) own['_'] = (g) => { px(g, 0, 0, set.walk![0], T, T); px(g, 0, 7, set.walk![1], T, 1); px(g, 7, 0, set.walk![1], 1, T); px(g, 0, 15, set.walk![1], T, 1); px(g, 15, 0, set.walk![1], 1, T); px(g, 1, 1, set.walk![2], 5, 1); px(g, 9, 9, set.walk![2], 5, 1); };
    (THEMES as any)[name] = { ...(base ? (THEMES as any)[base] : {}), ...own };
  }
  return name;
}
/** The theme one cell is drawn with: the city set's theme for the tiles the set redraws, the map's own theme otherwise. */
export function themeOf(m: { theme?: string | null; set?: string | null } | null | undefined, ch: string): string | null {
  const name = drawTheme(m);
  if (!m?.set || name === (m?.theme ?? null)) return name;
  return SET_TILES.has(ch) && (THEMES as any)[name!]?.[ch] && (ch === 'c' || CITY_SETS[m.set]?.[ch === '=' ? 'path' : 'walk']) ? name : (m.theme ?? null);
}
const SET_TILES = new Set(['c', '=', '_']);

// ---- Represa de Salto Grande (Salto): el muro de hormigón visto desde abajo, el vertedero, las torres de alta tensión y,
// adentro (tema 'represa'), la sala de turbinas con la grúa puente y la sala de control. Ver data/represa.ts.
{
  const CON = '#d8d2c2', CON_LI = '#eee8d8', CON_SH = '#b6ae9a', CON_DK = '#8e8674', CON_LINE = '#a49c88';
  Object.assign(TILE_INFO, {
    'ա': { name: 'coronamiento de la represa', solid: true },
    'ե': { name: 'pórtico grúa del vertedero', solid: true },
    'բ': { name: 'paramento de la represa', solid: true },
    'գ': { name: 'vertedero de la represa', solid: true, anim: true },
    'դ': { name: 'pila del vertedero', solid: true },
    'ծ': { name: 'boca de la galería', solid: true },
    'զ': { name: 'agua espumosa del vertedero', solid: true, anim: true },
    'է': { name: 'piso de hormigón' },
    'թ': { name: 'torre de alta tensión', solid: true },
    'ժ': { name: 'transformador', solid: true },
    'ի': { name: 'portón de la represa', solid: true },
    // el tramo de represa de la ciudad (un bloque de edificio: sus fachadas)
    'օ': { name: 'fachada: coronamiento de la represa', solid: true },
    'ֆ': { name: 'fachada: paramento de la represa', solid: true },
    'ր': { name: 'fachada: compuerta del vertedero', solid: true, anim: true },
    'ց': { name: 'fachada: boca de la galería', solid: true },
    // adentro
    'կ': { name: 'generador de la represa', solid: true },
    'հ': { name: 'generador de la represa', solid: true },
    'ձ': { name: 'generador de la represa', solid: true },
    'ղ': { name: 'generador de la represa', solid: true },
    'ճ': { name: 'tubería forzada', solid: true },
    'մ': { name: 'tablero de control', solid: true },
    'յ': { name: 'foso de turbina', solid: true },
    'ն': { name: 'plataforma de la grúa' },
    'շ': { name: 'muelle de la grúa', solid: true },
    'ո': { name: 'plataforma de la grúa en viaje', solid: true },
    'չ': { name: 'botonera de la grúa', solid: true },
    'պ': { name: 'agua del canal de fuga', solid: true, anim: true },
    'ռ': { name: 'baranda del canal', solid: true },
    'վ': { name: 'consola de mando', solid: true },
    'տ': { name: 'muro con pantalla de la represa', solid: true },
  });
  // ---------------------------------------------------------------- afuera
  /** Hormigón del paramento: más claro arriba, juntas de hormigonado y chorreaduras. */
  const face = (g) => {
    px(g, 0, 0, CON_LI, T, 5); px(g, 0, 5, CON, T, 5); px(g, 0, 10, CON_SH, T, 6);
    for (const y of [5, 10]) px(g, 0, y, CON_LINE, T, 1);
    for (const [x, y0] of [[0, 0], [8, 5], [0, 10]]) px(g, x, y0, CON_LINE, 1, 5);
    for (const [x, y, h] of [[3, 1, 6], [11, 6, 7], [6, 11, 5]]) px(g, x, y, '#bcb4a0', 1, h);
    px(g, 13, 2, '#c8c0ac', 1, 3);
  };
  /** El agua del vertedero bajando por la rampa, con vetas blancas que se mueven. */
  const chute = (g, frame) => {
    px(g, 0, 0, '#4aa2e4', T, T); px(g, 0, 0, '#2e7ec8', T, 2);
    px(g, 0, 12, '#9ad6f8', T, 4);
    for (let k = 0; k < 6; k++) {
      const x = 1 + ((k * 5) % 13), y = (frame * 4 + k * 3) % 16;
      px(g, x, y, '#eaf8ff', 2, 3); px(g, x, (y + 3) % 16, '#a8dcf8', 2, 2);
    }
    px(g, 0, 0, CON_DK, 1, T); px(g, 15, 0, CON_DK, 1, T);
  };
  const portal = (g) => {
    face(g);
    px(g, 2, 3, OUTLINE, 12, 13); px(g, 3, 4, CON_LI, 10, 12);
    for (let x = 3; x < 13; x += 2) px(g, x, 4, (x >> 1) % 2 ? '#2a2a30' : '#f2c02a', 2, 2);
    px(g, 5, 7, '#161820', 6, 9); px(g, 5, 7, '#3a3e4a', 6, 2); // la persiana levantada
    for (let y = 9; y < 16; y += 2) px(g, 6, y, '#262a34', 4, 1);
    px(g, 7, 1, '#fff6b0', 2, 2); px(g, 6, 2, '#f2c02a', 4, 1);
  };
  const crest = (g) => {
    px(g, 0, 0, CON_LI, T, 3); px(g, 0, 2, CON_DK, T, 1);
    px(g, 0, 3, '#5a5a64', T, 10);
    for (const [x, y] of [[2, 5], [9, 9], [13, 4], [5, 11]]) px(g, x, y, '#6a6a74', 2, 1);
    px(g, 1, 7, '#f2c02a', 5, 1); px(g, 10, 7, '#f2c02a', 5, 1);
    px(g, 0, 13, CON_LI, T, 2); px(g, 0, 15, CON_DK, T, 1);
    for (const x of [3, 11]) { px(g, x, 13, '#6e7480', 1, 2); px(g, x, 0, '#6e7480', 1, 2); }
  };
  const water = (g, frame, base, light, dark) => {
    px(g, 0, 0, base, T, T);
    for (let y = 2; y < T; y += 5) { const off = (frame * 3 + y) % 16; px(g, off, y, light, 5, 1); px(g, (off + 9) % 16, y + 2, dark, 3, 1); }
  };
  Object.assign(DRAW, {
    'ա': crest,
    'ե': (g) => {
      crest(g);
      for (const y of [3, 12]) px(g, 0, y, '#9aa0aa', T, 1);
      px(g, 6, 1, OUTLINE, 4, 14); px(g, 7, 1, '#f2c02a', 2, 14); px(g, 6, 6, '#e8901a', 4, 4); px(g, 7, 7, '#fff0a0', 1, 1);
    },
    'բ': face,
    'գ': (g, r, f) => chute(g, f ?? 0),
    'դ': (g) => {
      px(g, 0, 0, CON_SH, T, T); px(g, 3, 0, CON_LI, 10, T); px(g, 3, 0, '#fffaf0', 2, T);
      px(g, 12, 0, CON, 1, T); px(g, 0, 0, CON_DK, 1, T); px(g, 15, 0, OUTLINE, 1, T);
      px(g, 7, 0, CON_DK, 2, T); // la ranura de la compuerta
      for (const y of [4, 11]) px(g, 3, y, CON_LINE, 10, 1);
    },
    'ծ': portal,
    'զ': (g, r, f) => {
      const fr = f ?? 0;
      px(g, 0, 0, '#5ab0ec', T, T);
      for (let i = 0; i < 7; i++) {
        const x = (i * 5 + fr * 3) % 14, y = (i * 7 + fr * 2) % 14;
        px(g, x, y, '#f4fbff', 3, 2); px(g, x + 1, y + 2, '#c4e8fa', 2, 1);
      }
    },
    'է': (g, r) => {
      speckle(g, r, '#cdc8ba', ['#c2bdae', '#d8d3c6', '#bab4a4'], 14);
      px(g, 0, 15, '#a8a294', T, 1); px(g, 15, 0, '#a8a294', 1, T); px(g, 0, 7, '#b8b2a4', T, 1);
    },
    'թ': (g, r) => {
      grass(g, r);
      g.fillStyle = 'rgba(20,40,20,0.25)'; g.fillRect(3, 14, 11, 2);
      for (let y = 1; y < 16; y++) { const k = Math.floor((y - 1) / 3); px(g, 7 - k, y, '#5a606c', 1, 1); px(g, 8 + k, y, '#5a606c', 1, 1); }
      for (const y of [6, 10, 14]) { const k = Math.floor((y - 1) / 3); px(g, 7 - k, y, '#8a909c', 2 * k + 2, 1); }
      for (let i = 0; i < 4; i++) { px(g, 6 - i + 1, 7 + i, '#7a808c', 1, 1); px(g, 8 + i, 7 + i, '#7a808c', 1, 1); }
      px(g, 2, 3, '#5a606c', 12, 1); px(g, 4, 5, '#5a606c', 8, 1);
      for (const x of [2, 13]) px(g, x, 4, '#d8ecf4', 1, 2);
      for (const x of [4, 11]) px(g, x, 6, '#d8ecf4', 1, 2);
    },
    'ժ': (g, r) => {
      speckle(g, r, '#b8b4a8', ['#a8a498', '#c8c4b8'], 16);
      px(g, 1, 13, 'rgba(0,0,0,0.25)', 14, 2);
      px(g, 2, 4, OUTLINE, 12, 10); px(g, 3, 5, '#6a7a8a', 10, 8); px(g, 3, 5, '#8a9aaa', 10, 2);
      for (let x = 4; x < 13; x += 2) px(g, x, 8, '#4e5c6a', 1, 5);
      px(g, 6, 9, '#f2c02a', 4, 3); px(g, 7, 10, '#2a2a30', 2, 1);
      for (const x of [4, 7, 10]) { px(g, x, 1, '#e8e4d8', 2, 4); px(g, x, 2, '#a85a2a', 2, 1); }
    },
    'ի': (g, r) => {
      DRAW['='](g, r);
      px(g, 1, 14, 'rgba(0,0,0,0.25)', 14, 2);
      for (const x of [0, 13]) { px(g, x, 2, OUTLINE, 3, 13); px(g, x + 1, 3, CON_LI, 1, 11); }
      for (const y of [4, 9, 13]) px(g, 3, y, '#5a606c', 10, 1);
      for (let x = 4; x < 13; x += 2) px(g, x, 4, '#8a909c', 1, 10);
      px(g, 5, 6, '#d83a3a', 6, 3); px(g, 6, 7, '#f4f4f0', 4, 1);
    },
    'օ': (g) => {
      px(g, 0, 0, CON_LI, T, T); px(g, 0, 5, CON, T, 11);
      px(g, 0, 3, '#6e7480', T, 1); for (const x of [1, 6, 11]) px(g, x, 0, '#6e7480', 1, 4);
      px(g, 0, 4, CON_DK, T, 1); px(g, 0, 10, CON_LINE, T, 1);
      px(g, 7, 6, '#f2c02a', 2, 2);
    },
    'ֆ': face,
    'ր': (g, r, f) => chute(g, f ?? 0),
    'ց': portal,
  });
  // ---------------------------------------------------------------- adentro (tema 'represa')
  const floor = (g) => {
    px(g, 0, 0, '#7e8c84', T, T); px(g, 0, 15, '#6a7870', T, 1); px(g, 15, 0, '#6a7870', 1, T);
    for (const [x, y] of [[3, 4], [10, 2], [6, 11], [12, 9]]) px(g, x, y, '#8c9a92', 2, 1);
  };
  const wall = (g) => {
    px(g, 0, 0, '#b8b2a2', T, T); px(g, 0, 0, '#d6d0c0', T, 2); px(g, 0, 11, '#8e8878', T, 5); px(g, 0, 11, '#f2c02a', T, 1);
    px(g, 0, 0, '#9a9482', 2, 11); px(g, 2, 0, '#cac4b4', 1, 11);
    for (const [x, y] of [[6, 4], [12, 4], [6, 8], [12, 8]]) px(g, x, y, '#7e7868', 1, 1);
  };
  const genQuad = (cx, cy) => (g) => {
    floor(g);
    blob(g, cx, cy, 15, 15, OUTLINE);
    blob(g, cx, cy, 14, 14, '#c87a10');
    blob(g, cx, cy, 12.5, 12.5, '#e8a020');
    blob(g, cx, cy, 10, 10, '#2e3440');
    blob(g, cx, cy, 9, 9, '#f2c02a');
    blob(g, cx, cy, 6, 6, '#5a6270');
    blob(g, cx, cy, 3.5, 3.5, '#c8d0da');
    blob(g, cx - 1, cy - 1, 1.5, 1.5, '#f4f8fc');
  };
  const platform = (g) => {
    px(g, 1, 1, OUTLINE, 14, 14); px(g, 2, 2, '#f2c02a', 12, 12);
    for (let i = 4; i < 13; i += 3) px(g, 2, i, '#c89a10', 12, 1);
    for (const [x, y] of [[2, 2], [12, 2], [2, 12], [12, 12]]) px(g, x, y, '#3a3a46', 2, 2);
    px(g, 7, 7, '#5a5a66', 2, 2);
  };
  const pit = (g) => {
    px(g, 0, 0, '#12161e', T, T);
    blob(g, 8, 8, 6, 6, '#2a3240'); blob(g, 8, 8, 2, 2, '#6a7482');
    for (const [dx, dy] of [[0, -5], [4, -3], [4, 3], [0, 5], [-4, 3], [-4, -3]]) px(g, 8 + dx - 1, 8 + dy - 1, '#4a5464', 2, 2);
    for (let y = 0; y < T; y += 4) { px(g, 0, y, '#f2c02a', 2, 2); px(g, 0, y + 2, '#2a2a30', 2, 2); px(g, 14, y, '#2a2a30', 2, 2); px(g, 14, y + 2, '#f2c02a', 2, 2); }
  };
  const R: any = (THEMES as any).represa = {
    Y: floor,
    x: wall,
    X: wall,
    m: (g) => { floor(g); px(g, 1, 3, '#3e4856', 14, 10); for (let x = 2; x < 14; x += 2) px(g, x, 4, '#5a6676', 1, 8); px(g, 1, 3, '#f2c02a', 14, 1); px(g, 1, 12, '#f2c02a', 14, 1); },
    'Ӻ': (g) => { px(g, 0, 0, '#5a6270', T, T); for (let i = 0; i < 4; i++) { px(g, 1, 2 + i * 3, '#aab4c0', 14, 2); px(g, 1, 2 + i * 3, '#f2c02a', 14, 1); px(g, 1, 4 + i * 3, '#3e4856', 14, 1); } px(g, 0, 0, '#2e3440', 1, T); px(g, 15, 0, '#2e3440', 1, T); },
    'կ': genQuad(16, 16), 'հ': genQuad(0, 16), 'ձ': genQuad(16, 0), 'ղ': genQuad(0, 0),
    'ճ': (g) => {
      wall(g);
      px(g, 2, 0, OUTLINE, 12, T); px(g, 3, 0, '#4a6a8a', 10, T); px(g, 4, 0, '#8ab0d0', 2, T); px(g, 11, 0, '#344c64', 2, T);
      for (const y of [3, 10]) { px(g, 2, y, '#2a3a4a', 12, 2); px(g, 2, y, '#6a8aa8', 12, 1); }
    },
    'մ': (g) => {
      floor(g); px(g, 2, 14, 'rgba(0,0,0,0.3)', 12, 2);
      px(g, 2, 1, OUTLINE, 12, 14); px(g, 3, 2, '#d0d6cc', 10, 12); px(g, 3, 2, '#eef2ea', 10, 1);
      px(g, 4, 3, '#16242a', 8, 4); px(g, 5, 5, '#6ae0a0', 3, 1); px(g, 8, 4, '#6ae0a0', 2, 1); px(g, 10, 5, '#e84a3a', 1, 1);
      for (const [x, c] of [[4, '#e84a3a'], [7, '#5ae08a'], [10, '#f2c02a']] as [number, string][]) px(g, x, 9, c, 2, 2);
      px(g, 4, 12, '#8a909c', 8, 1);
    },
    'յ': pit,
    'ն': (g) => { floor(g); platform(g); },
    'ո': (g) => { pit(g); platform(g); },
    'շ': (g) => {
      floor(g);
      px(g, 1, 1, '#4a505c', 14, 1); px(g, 1, 14, '#4a505c', 14, 1); px(g, 1, 1, '#4a505c', 1, 14); px(g, 14, 1, '#4a505c', 1, 14);
      for (let x = 1; x < 15; x += 4) { px(g, x, 7, '#f2c02a', 2, 2); px(g, x + 2, 7, '#2a2a30', 2, 2); }
      for (const x of [1, 13]) { px(g, x, 5, OUTLINE, 2, 6); px(g, x, 5, '#f2c02a', 2, 1); }
    },
    'չ': (g) => {
      floor(g); px(g, 4, 14, 'rgba(0,0,0,0.3)', 8, 2);
      px(g, 6, 8, '#3e4856', 4, 7);
      px(g, 3, 1, OUTLINE, 10, 8); px(g, 4, 2, '#f2c02a', 8, 6); px(g, 4, 2, '#fff0a0', 8, 1);
      px(g, 5, 4, '#2ac05a', 2, 2); px(g, 9, 4, '#e84a3a', 2, 2); px(g, 6, 3, '#1a6a3a', 1, 1);
    },
    'պ': (g, r, f) => water(g, f ?? 0, '#2a78b4', '#5aa8e0', '#1e5a8e'),
    'ռ': (g) => {
      floor(g);
      for (const x of [1, 8]) px(g, x, 3, '#4a505c', 2, 10);
      for (const y of [4, 9]) { px(g, 0, y, '#f2c02a', T, 2); px(g, 0, y + 2, '#a87a10', T, 1); }
    },
    'վ': (g) => {
      floor(g);
      px(g, 0, 3, OUTLINE, T, 11); px(g, 0, 4, '#3e4856', T, 9); px(g, 0, 4, '#5a6878', T, 3);
      for (const x of [1, 9]) { px(g, x, 5, '#2a6ab0', 6, 3); px(g, x + 1, 6, '#8ac8f0', 3, 1); }
      for (let x = 2; x < 14; x += 3) px(g, x, 10, ['#e84a3a', '#5ae08a', '#f2c02a', '#8ac8f0'][x % 4], 1, 1);
    },
    'տ': (g) => {
      wall(g);
      px(g, 1, 2, OUTLINE, 14, 9); px(g, 2, 3, '#14202c', 12, 7);
      px(g, 3, 4, '#4ab0f0', 10, 1); for (const x of [4, 7, 10]) px(g, x, 5, '#4ab0f0', 1, 3); px(g, 3, 8, '#6ae0a0', 10, 1);
      px(g, 12, 5, '#e84a3a', 1, 1);
    },
  };
  // las piezas de adentro también se ven fuera de su tema (editor de mapas)
  for (const ch of 'կհձղճմյնոշչպռվտ') if (!DRAW[ch]) DRAW[ch] = R[ch];
}

// ---- Identidad uruguaya: monumentos y paisajes típicos de cada departamento y localidad ----
{
  Object.assign(TILE_INFO, {
    'ƀ': { name: 'geoda de amatista', solid: true, over: true },
    'Ɓ': { name: 'naranjo', solid: true, over: true },
    'Ƃ': { name: 'pileta termal', solid: true, anim: true },
    'ƃ': { name: 'parral con uvas', solid: true, over: true },
    'Ƅ': { name: 'silo de granos', solid: true, over: true },
    'ƅ': { name: 'Piedra Alta', solid: true, over: true },
    'Ɔ': { name: 'obelisco', solid: true, over: true },
    'Ƈ': { name: 'monumento ecuestre', solid: true, over: true },
    'ƈ': { name: 'puesto regional', solid: true, over: true },
    'Ɖ': { name: 'letras de Montevideo', solid: true, over: true },
    'Ɗ': { name: 'chimenea del Anglo', solid: true, over: true },
    'Ƌ': { name: 'avioneta', solid: true, over: true },
    'ƌ': { name: 'barrica de bodega', solid: true, over: true },
    'ƍ': { name: 'escenario folklórico', solid: true, over: true },
    'Ɣ': { name: 'rueda de mate', solid: true, over: true, anim: true },
    'ƕ': { name: 'carroza de carnaval', solid: true, over: true },
    'Ɩ': { name: 'escenario del Festival del Olimar', solid: true, over: true },
  });
  Object.assign(DRAW, {
    // Geoda de amatista (Artigas): basalto oscuro con cristales violeta brillantes
    'ƀ': (g) => {
      blob(g, 8, 12, 6, 3.2, 'rgba(0,0,0,0.25)');
      blob(g, 8, 10, 6, 4.5, OUTLINE); blob(g, 8, 10, 5, 3.8, '#54525e');
      px(g, 5, 6, '#7a3ec8', 6, 5); px(g, 6, 4, '#a664f0', 4, 5);
      px(g, 4, 8, '#8d4ce0', 3, 3); px(g, 9, 7, '#b87cff', 3, 4);
      px(g, 7, 5, '#e6c8ff', 2, 2); px(g, 10, 8, '#f0dcff', 1, 1);
    },
    // Naranjo (Salto / Belén): copa verde intensa cargada de naranjas
    'Ɓ': (g) => {
      blob(g, 8, 14, 5, 2, 'rgba(0,0,0,0.22)');
      px(g, 6, 10, OUTLINE, 4, 5); px(g, 7, 10, '#7a4e2a', 2, 4);
      blob(g, 8, 6.5, 6.4, 5.4, OUTLINE); blob(g, 8, 6.5, 5.4, 4.5, '#2b7a34');
      blob(g, 7, 5, 3.8, 2.8, '#46a044');
      for (const [x, y] of [[4, 5], [9, 4], [11, 7], [6, 8], [9, 9]]) { px(g, x, y, '#f08218', 2, 2); px(g, x, y, '#ffb44a', 1, 1); }
    },
    // Pileta termal (Termas de Guaviyú / Salto): borde de piedra y agua turquesa con vapor
    'Ƃ': (g, _r, f) => {
      px(g, 0, 0, '#9c9484', T, T); px(g, 1, 1, '#c8c0b0', 14, 14);
      px(g, 2, 2, '#2a9ab8', 12, 12); px(g, 3, 3, '#48c8de', 10, 10);
      const s = (f ?? 0) % 2;
      px(g, 4 + s, 5, '#c8f8ff', 3, 1); px(g, 9 - s, 9, '#c8f8ff', 3, 1);
      px(g, 5, 3 - s, 'rgba(255,255,255,0.7)', 2, 2); px(g, 10, 6 - s, 'rgba(255,255,255,0.65)', 2, 2);
    },
    // Parral con uvas (Canelones / Carmelo / Las Piedras)
    'ƃ': (g) => {
      px(g, 1, 2, '#6a4424', 2, 13); px(g, 13, 2, '#6a4424', 2, 13);
      px(g, 1, 3, '#8a5a30', 14, 2); px(g, 1, 9, '#8a5a30', 14, 1);
      blob(g, 8, 6, 6.5, 3.6, '#2a6e32'); blob(g, 8, 5, 5.2, 2.5, '#469a42');
      for (const [x, y] of [[4, 7], [8, 8], [11, 7]]) { px(g, x, y, '#582078', 2, 3); px(g, x, y, '#8642b0', 1, 2); }
    },
    // Silo de granos metálico (Palmitas / Young)
    'Ƅ': (g) => {
      blob(g, 8, 14.5, 6, 2, 'rgba(0,0,0,0.24)');
      px(g, 2, 5, OUTLINE, 12, 10); px(g, 3, 5, '#b8bec8', 10, 9);
      px(g, 4, 5, '#dce2ec', 3, 9); px(g, 10, 5, '#8c94a2', 3, 9);
      for (const y of [7, 10, 12]) px(g, 3, y, '#7e8694', 10, 1);
      px(g, 3, 3, OUTLINE, 10, 2); px(g, 5, 1, OUTLINE, 6, 2);
      px(g, 4, 3, '#c8d0dc', 8, 2); px(g, 6, 2, '#eef2f8', 4, 1);
    },
    // Piedra Alta (Florida): laja granítica plana con placa de bronce
    'ƅ': (g) => {
      blob(g, 8, 13, 7, 3, 'rgba(0,0,0,0.24)');
      blob(g, 8, 10, 7, 4.6, OUTLINE); blob(g, 8, 10, 6.2, 3.8, '#8a8e94');
      blob(g, 7.5, 8.6, 5.2, 2.4, '#b8bcc2');
      px(g, 6, 7, '#c89a38', 4, 3); px(g, 7, 8, '#f0d070', 2, 1);
    },
    // Obelisco de granito (Montevideo / Rivera / Florida / Las Piedras / Treinta y Tres)
    'Ɔ': (g) => {
      blob(g, 8, 14.5, 5, 1.8, 'rgba(0,0,0,0.25)');
      px(g, 4, 12, OUTLINE, 8, 3); px(g, 5, 12, '#8a867e', 6, 2);
      px(g, 6, 2, OUTLINE, 4, 10); px(g, 7, 2, '#ece8dc', 2, 10); px(g, 7, 1, '#fffaf0', 2, 2);
      px(g, 8, 3, '#c8c2b4', 1, 9);
    },
    // Monumento ecuestre / Cerro Artigas (Minas)
    'Ƈ': (g) => {
      blob(g, 8, 14.5, 6, 2, 'rgba(0,0,0,0.25)');
      px(g, 3, 10, OUTLINE, 10, 5); px(g, 4, 11, '#9c968a', 8, 3); px(g, 5, 11, '#c4beb2', 6, 1);
      px(g, 4, 5, '#4c4234', 8, 5); px(g, 5, 6, '#76664e', 6, 3);
      px(g, 7, 2, '#5e503c', 3, 4); px(g, 6, 2, '#8a765a', 4, 1);
    },
    // Puesto regional con toldo rayado (sandías, quesos, alfajores, butiá)
    'ƈ': (g) => {
      px(g, 1, 2, OUTLINE, 14, 13); px(g, 2, 8, '#8a5a30', 12, 6); px(g, 3, 9, '#b07a48', 10, 4);
      for (let x = 2; x < 14; x += 2) px(g, x, 3, x % 4 === 0 ? '#e0363a' : '#f4f4f0', 2, 4);
      for (const [x, c] of [[3, '#388e3c'], [6, '#f2c830'], [9, '#388e3c'], [11, '#e87a24']] as [number, string][]) px(g, x, 7, c, 2, 2);
    },
    // Letras de Montevideo (Rambla de Pocitos)
    'Ɖ': (g) => {
      px(g, 0, 12, '#8e8a82', T, 4); px(g, 0, 12, '#b8b4aa', T, 1);
      px(g, 1, 5, OUTLINE, 14, 8); px(g, 2, 6, '#ffffff', 3, 6); px(g, 6, 6, '#5ab0e8', 4, 6); px(g, 11, 6, '#ffffff', 3, 6);
      px(g, 3, 8, '#4a88c8', 1, 4); px(g, 7, 8, '#ffffff', 2, 2); px(g, 12, 7, '#4a88c8', 1, 4);
    },
    // Chimenea de ladrillo del Frigorífico Anglo (Fray Bentos)
    'Ɗ': (g) => {
      blob(g, 8, 14.5, 5.5, 2, 'rgba(0,0,0,0.28)');
      px(g, 4, 1, OUTLINE, 8, 14); px(g, 5, 2, '#a84432', 6, 12);
      px(g, 6, 2, '#c85c44', 2, 12);
      for (const y of [4, 7, 10]) px(g, 5, y, '#7e2e20', 6, 1);
      px(g, 4, 1, '#3a3438', 8, 2);
    },
    // Avioneta de la Escuela de Aviación (Florida / Boiso Lanza)
    'Ƌ': (g) => {
      blob(g, 8, 13, 6.5, 2.5, 'rgba(0,0,0,0.22)');
      px(g, 1, 6, OUTLINE, 14, 4); px(g, 2, 7, '#e8ecee', 12, 2);
      px(g, 6, 3, OUTLINE, 4, 10); px(g, 7, 4, '#2a6ab0', 2, 8);
      px(g, 5, 11, '#d83a3a', 6, 2); px(g, 7, 2, '#f2c02a', 2, 2);
    },
    // Barrica de roble de bodega (Canelones / Carmelo)
    'ƌ': (g) => {
      blob(g, 8, 14, 5.5, 2, 'rgba(0,0,0,0.24)');
      blob(g, 8, 8.5, 5.5, 5.8, OUTLINE); blob(g, 8, 8.5, 4.6, 4.8, '#9a602e');
      px(g, 5, 5, '#bc7e42', 2, 7);
      px(g, 3, 6, '#3a3a44', 10, 1); px(g, 3, 10, '#3a3a44', 10, 1);
    },
    // Escenario / guitarra folklórica (Olimar, Tacuarembó, Durazno, Mercedes)
    'ƍ': (g) => {
      px(g, 1, 10, OUTLINE, 14, 5); px(g, 2, 11, '#8a5a30', 12, 3); px(g, 2, 11, '#b07a48', 12, 1);
      px(g, 2, 2, '#4a3628', 1, 9); px(g, 13, 2, '#4a3628', 1, 9);
      px(g, 2, 2, '#2a6ab0', 12, 2);
      for (const [x, c] of [[4, '#f2d030'], [7, '#ff6a4a'], [10, '#5ae08a'], [12, '#f2d030']] as [number, string][]) px(g, x, 4, c, 1, 1);
      blob(g, 8, 8.5, 2.2, 2.4, '#c88038'); px(g, 7, 5, '#6a4018', 2, 3);
    },
    // Rueda de mate (San José: bancos en ronda, calabaza grande, bombilla y caldera humeante)
    'Ɣ': (g, _r, f) => {
      blob(g, 8, 12.5, 6.2, 3, 'rgba(0,0,0,0.22)');
      // tres troncos / bancos en ronda
      px(g, 1, 9, OUTLINE, 4, 4); px(g, 2, 10, '#9a6432', 2, 2);
      px(g, 11, 9, OUTLINE, 4, 4); px(g, 12, 10, '#9a6432', 2, 2);
      px(g, 5, 12, OUTLINE, 6, 3); px(g, 6, 13, '#b47a44', 4, 1);
      // caldera de cobre a la izquierda y mate grande al centro
      px(g, 2, 4, OUTLINE, 5, 5); px(g, 3, 5, '#b8682e', 3, 3); px(g, 1, 5, '#8a481c', 1, 2);
      blob(g, 10, 7.5, 3.3, 3.3, OUTLINE); blob(g, 10, 7.8, 2.5, 2.5, '#7a4a22');
      px(g, 8, 5, '#4a9a2a', 4, 2); px(g, 9, 5, '#7ac446', 2, 1);
      px(g, 11, 2, '#c8d0dc', 1, 4);
      const s = (f ?? 0) % 2;
      px(g, 3 + s, 2, 'rgba(245,250,255,0.75)', 2, 1);
      px(g, 9 - s, 2, 'rgba(245,250,255,0.65)', 2, 1);
    },
    // Carroza de carnaval (Artigas: carro dorado y violeta con penacho de amatistas y plumas)
    'ƕ': (g) => {
      blob(g, 8, 14, 6.5, 2, 'rgba(0,0,0,0.28)');
      px(g, 1, 10, OUTLINE, 14, 4); px(g, 2, 11, '#58208a', 12, 2); px(g, 2, 10, '#f2c02a', 12, 1);
      px(g, 3, 13, '#22242c', 2, 2); px(g, 11, 13, '#22242c', 2, 2);
      px(g, 3, 6, OUTLINE, 10, 5); px(g, 4, 7, '#7a34b8', 8, 3);
      px(g, 5, 4, '#a664f0', 6, 4); px(g, 6, 2, '#e6c8ff', 4, 3);
      for (const [x, y, c] of [[2, 5, '#e03a5a'], [13, 5, '#e03a5a'], [4, 2, '#5ae08a'], [11, 2, '#f2d030']] as [number, number, string][]) px(g, x, y, c, 2, 2);
    },
    // Escenario del Festival del Olimar (Treinta y Tres: arco celeste, tarima ribereña, focos y guitarras)
    'Ɩ': (g) => {
      px(g, 1, 11, OUTLINE, 14, 4); px(g, 2, 12, '#7a4e28', 12, 2); px(g, 2, 11, '#b8824c', 12, 1);
      px(g, 1, 3, '#3c2a1c', 2, 9); px(g, 13, 3, '#3c2a1c', 2, 9);
      px(g, 2, 1, '#1c4d8a', 12, 3); px(g, 4, 2, '#f2d030', 8, 1);
      for (const x of [3, 6, 9, 12]) px(g, x, 4, '#ffe880', 1, 1);
      blob(g, 5.5, 9, 1.8, 2.2, '#c88038'); px(g, 5, 6, '#5a3414', 1, 2);
      blob(g, 10.5, 9, 1.8, 2.2, '#b06828'); px(g, 10, 6, '#5a3414', 1, 2);
    },
  });
}


// Vivero del MGAP (Tacuarembó, planta): un invernáculo de monte nativo. Camino de ladrillo, paredes de vidrio con marco
// blanco, acequias de agua clara con su borde de piedra, las estacas donde va el camalote y el camalotal ya abierto,
// tinas de camalotes, canteros de flores nativas, mesas de almácigos, la isla de pasto y el ombú (2x2). Todas las
// piezas pintan su propio piso.
{
  const t = (THEMES as any).gym_planta;
  const brick = (g) => {
    px(g, 0, 0, '#9a4a32', T, T);
    for (let y = 0; y < T; y += 4) {
      px(g, 0, y, '#6e3020', T, 1);
      for (let x = (y % 8 ? 0 : 4); x < T; x += 8) px(g, x, y, '#6e3020', 1, 4);
      px(g, (y % 8 ? 2 : 6), y + 1, '#b8644a', 3, 1);
    }
  };
  const grass = (g, r?) => {
    px(g, 0, 0, '#5aa83a', T, T);
    for (let i = 0; i < 10; i++) { const x = r ? r.int(0, 14) : (i * 5) % 15, y = r ? r.int(1, 14) : (i * 7) % 15; px(g, x, y, i % 2 ? '#78c450' : '#3f8a2c', 1, 2); }
  };
  const water = (g, r?) => {
    px(g, 0, 0, '#3a8ac8', T, T);
    px(g, 0, 0, '#2a6aa0', T, 2);
    for (let i = 0; i < 4; i++) { const x = r ? r.int(0, 11) : (i * 5) % 12, y = r ? r.int(3, 14) : 4 + i * 3; px(g, x, y, '#8ad0f0', 4, 1); }
  };
  // la mata de camalote: hojas redondas brillantes y alguna flor lila
  const camalote = (g, cx: number, cy: number) => {
    for (const [dx, dy] of [[-2, -1], [2, -1], [0, 1], [-3, 2], [3, 2]]) { blob(g, cx + dx, cy + dy, 2.2, 1.8, OUTLINE); }
    for (const [dx, dy] of [[-2, -1], [2, -1], [0, 1], [-3, 2], [3, 2]]) { blob(g, cx + dx, cy + dy, 1.6, 1.2, '#4aa83a'); px(g, Math.round(cx + dx - 1), Math.round(cy + dy - 1), '#9ae070', 1, 1); }
  };
  const ell = (g, cx: number, cy: number, rx: number, ry: number, col: string) => {
    g.fillStyle = col;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) g.fillRect(x, y, 1, 1);
    }
  };
  // el ombú entero (32x32): copa ancha y baja, tronco grueso y raíces que asoman
  const ombu = (g) => {
    ell(g, 16, 29, 13, 3, '#00000040');
    px(g, 11, 18, OUTLINE, 10, 12); px(g, 12, 18, '#7a5a3a', 8, 11); px(g, 13, 18, '#9a7a52', 2, 10); px(g, 17, 20, '#5a3e26', 2, 8);
    px(g, 8, 27, OUTLINE, 16, 3); px(g, 9, 27, '#7a5a3a', 14, 2); px(g, 10, 27, '#9a7a52', 3, 1); px(g, 19, 27, '#9a7a52', 3, 1);
    ell(g, 16, 11, 15.5, 10.5, OUTLINE);
    ell(g, 16, 11, 14.5, 9.5, '#2f7a2a');
    for (const [x, y, rx] of [[9, 8, 5], [21, 7, 5.5], [15, 5, 5], [8, 14, 4.5], [24, 13, 4.5], [16, 12, 6]]) ell(g, x, y, rx, rx * 0.75, '#46a03a');
    for (const [x, y] of [[7, 6], [13, 3], [20, 5], [6, 12], [22, 11], [14, 10]]) { px(g, x, y, '#7ad05a', 3, 1); px(g, x + 1, y + 1, '#7ad05a', 1, 1); }
    for (const [x, y] of [[11, 16], [19, 17], [25, 15], [4, 15]]) px(g, x, y, '#1f5a1e', 3, 2);
  };
  const quarter = (qx: number, qy: number) => (g, r?) => { grass(g, r); g.save(); g.translate(-qx * T, -qy * T); ombu(g); g.restore(); };
  const D: Record<string, (g, r?) => void> = {
    'ᐔ': water,
    // dos estacas de madera en el agua: acá va el camalote
    'ᐕ': (g, r) => {
      water(g, r);
      for (const x of [1, 12]) { px(g, x, 3, OUTLINE, 3, 11); px(g, x + 1, 3, '#b87a44', 1, 10); px(g, x, 2, '#e8c888', 3, 1); px(g, x, 12, '#ffffff60', 3, 1); }
      px(g, 4, 6, '#f4efe2', 8, 1); // la piola entre las dos
    },
    // el camalotal abierto: hojas de orilla a orilla, se pisa
    'ᐖ': (g, r) => {
      water(g, r);
      for (let x = 0; x < T; x++) { const y0 = 3 + ((x * 7) % 3), y1 = 12 - ((x * 5) % 3); px(g, x, y0, '#3f8a2c', 1, y1 - y0 + 1); }
      camalote(g, 4, 6); camalote(g, 11, 8);
      px(g, 7, 4, '#b07ad8', 2, 2); px(g, 7, 4, '#e0c0f8', 1, 1); px(g, 13, 11, '#b07ad8', 2, 2);
    },
    // la tina de camalotes: media barrica con agua y matas verdes
    'ᐗ': (g, r) => {
      brick(g);
      px(g, 1, 14, '#00000040', 14, 2);
      px(g, 1, 4, OUTLINE, 14, 11); px(g, 2, 5, '#9a6a3a', 12, 9); for (const x of [4, 8, 12]) px(g, x, 5, '#7a4e28', 1, 9);
      px(g, 1, 7, '#5a5a64', 14, 1); px(g, 1, 12, '#5a5a64', 14, 1);
      px(g, 2, 4, '#3a8ac8', 12, 2);
      camalote(g, 5, 3); camalote(g, 11, 3);
    },
    'ᐘ': quarter(0, 0), 'ᐙ': quarter(1, 0), 'ᐚ': quarter(0, 1), 'ᐛ': quarter(1, 1),
    'ᐜ': grass,
    // cantero de flores nativas: borde de ladrillo, tierra y flores de ceibo, margaritas y lavanda
    'ᐝ': (g, r) => {
      brick(g);
      px(g, 1, 2, OUTLINE, 14, 13); px(g, 2, 3, '#c8784a', 12, 11); px(g, 3, 4, '#5a3a22', 10, 9);
      for (const [x, y, c] of [[4, 5, '#d83a3a'], [9, 5, '#f2f0e8'], [6, 8, '#b07ad8'], [11, 9, '#d83a3a'], [4, 11, '#f2c02a'], [9, 11, '#f2f0e8']] as [number, number, string][]) {
        px(g, x, y + 1, '#3f8a2c', 1, 2); px(g, x - 1, y, c, 3, 1); px(g, x, y - 1, c, 1, 3); px(g, x, y, '#fff6b0', 1, 1);
      }
    },
    // mesa de almácigos: tablón sobre caballetes con bandejas de plantines
    'ᐞ': (g, r) => {
      brick(g);
      px(g, 0, 14, '#00000040', T, 2);
      px(g, 2, 11, OUTLINE, 2, 5); px(g, 12, 11, OUTLINE, 2, 5);
      px(g, 0, 4, OUTLINE, T, 8); px(g, 0, 5, '#b8824c', T, 2); px(g, 0, 7, '#5a3a22', T, 4);
      for (let x = 1; x < T; x += 3) { px(g, x, 6, '#3f8a2c', 2, 2); px(g, x, 5, '#78c450', 1, 1); px(g, x + 1, 4, '#78c450', 1, 1); }
    },
  };
  for (const [ch, fn] of Object.entries(D)) { DRAW[ch] = fn; t[ch] = fn; }
  // el invernáculo: camino de ladrillo y paredes de vidrio con marco blanco y el verde del monte detrás
  t.Y = brick;
  t.floor = brick;
  t.x = (g) => {
    px(g, 0, 0, '#a8d8c8', T, T);
    px(g, 0, 6, '#5a9a5a', T, 6); blob(g, 4, 6, 4, 3, '#4a8a4a'); blob(g, 12, 5, 4, 3, '#4a8a4a');
    px(g, 2, 1, '#e8fff8', 3, 1); px(g, 10, 2, '#e8fff8', 2, 1);
    px(g, 0, 0, '#f4f2ec', T, 1); px(g, 0, 0, '#f4f2ec', 1, T); px(g, 8, 0, '#f4f2ec', 1, T); px(g, 0, 8, '#f4f2ec', T, 1);
    px(g, 0, 12, '#f4f2ec', T, 1); px(g, 0, 13, '#9a4a32', T, 3); px(g, 0, 15, '#5a2418', T, 1);
  };
}

// ---- Lo que cuenta la situación de una misión: el camión varado (2x2), la baliza, los tarros del tambo, los cajones
// de naranjas, el yunque del herrero y la pila de cubiertas del taller (src/data/quest-props.ts los pone al lado de su gente).
{
  Object.assign(TILE_INFO, {
    'ᚠ': { name: 'camión varado (arriba izquierda)', solid: true, over: true },
    'ᚡ': { name: 'camión varado (arriba derecha)', solid: true, over: true },
    'ᚢ': { name: 'camión varado (abajo izquierda)', solid: true, over: true },
    'ᚣ': { name: 'camión varado (abajo derecha)', solid: true, over: true },
    'ᚤ': { name: 'baliza triangular', solid: true, over: true },
    'ᚥ': { name: 'tarros de leche', solid: true, over: true },
    'ᚦ': { name: 'cajones de naranjas', solid: true, over: true },
    'ᚧ': { name: 'yunque', solid: true, over: true },
    'ᚨ': { name: 'pila de cubiertas', solid: true, over: true },
  });
  // El camión entero mide 32x32 (dos por dos casilleros), de costado mirando a la derecha: caja con lona azul, cabina
  // blanca y el capó levantado con el motor a la vista. Cada casillero dibuja su cuarto corriendo el origen.
  const truck = (g, ox: number, oy: number) => {
    const P = (x: number, y: number, c: string, w = 1, h = 1) => px(g, x + ox, y + oy, c, w, h);
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.ellipse(16 + ox, 29 + oy, 15, 2.6, 0, 0, 7); g.fill();
    // caja con lona
    P(0, 7, OUTLINE, 19, 18); P(1, 8, '#2f6fb0', 17, 16); P(1, 8, '#4a8ad0', 17, 2);
    for (const x of [5, 9, 13]) P(x, 10, '#245a92', 1, 14);
    P(1, 22, '#1e4a7a', 17, 2);
    // chasis
    P(0, 24, OUTLINE, 32, 3); P(1, 24, '#4a4a54', 30, 2);
    // cabina
    P(18, 10, OUTLINE, 9, 15); P(19, 11, '#ece8de', 7, 13); P(20, 12, '#6ab0e0', 5, 5); P(20, 12, '#a8d8f4', 2, 1);
    P(19, 18, '#c8c4ba', 7, 1); P(24, 19, '#8a8a94', 1, 2);
    // motor a la vista y capó levantado
    P(26, 16, OUTLINE, 6, 9); P(27, 17, '#3a3a44', 4, 7); P(27, 18, '#b0b4bc', 3, 2); P(28, 21, '#d0303a', 2, 1);
    for (let i = 0; i < 7; i++) P(26 + Math.floor(i * 0.7), 15 - i, OUTLINE, 3, 2);
    for (let i = 0; i < 6; i++) P(27 + Math.floor(i * 0.7), 14 - i, '#ece8de', 1, 1);
    P(30, 23, '#ffb43a', 2, 1);
    // ruedas
    for (const cx of [6, 13, 26]) {
      P(cx - 3, 25, OUTLINE, 7, 5); P(cx - 2, 24, OUTLINE, 5, 7);
      P(cx - 2, 25, '#24242c', 5, 5); P(cx - 1, 26, '#9a9aa6', 3, 3); P(cx, 27, '#5a5a64', 1, 1);
    }
  };
  Object.assign(DRAW, {
    'ᚠ': (g) => truck(g, 0, 0),
    'ᚡ': (g) => truck(g, -16, 0),
    'ᚢ': (g) => truck(g, 0, -16),
    'ᚣ': (g) => truck(g, -16, -16),
    // Baliza: el triángulo rojo reflectivo que se pone detrás de un vehículo parado
    'ᚤ': (g) => {
      shade(g, 8, 14, 5, 1.2);
      g.fillStyle = OUTLINE; g.beginPath(); g.moveTo(8, 3); g.lineTo(14, 14); g.lineTo(2, 14); g.fill();
      g.fillStyle = '#e8303a'; g.beginPath(); g.moveTo(8, 5); g.lineTo(12.6, 13); g.lineTo(3.4, 13); g.fill();
      g.fillStyle = '#ffd0c8'; g.beginPath(); g.moveTo(8, 8.5); g.lineTo(10, 12); g.lineTo(6, 12); g.fill();
      px(g, 7, 6, '#ff8a80', 1, 2);
    },
    // Tarros de leche: tres tachos de aluminio con tapa
    'ᚥ': (g) => {
      shade(g, 8, 14, 7, 1.6);
      for (const [x, y] of [[1, 6], [6, 4], [10, 7]] as [number, number][]) {
        px(g, x, y + 2, OUTLINE, 6, 8); px(g, x + 1, y, OUTLINE, 4, 2);
        px(g, x + 1, y + 3, '#c8ccd4', 4, 6); px(g, x + 1, y + 3, '#eef0f4', 1, 6); px(g, x + 4, y + 3, '#9aa0ac', 1, 6);
        px(g, x + 2, y + 1, '#dfe2e8', 2, 1); px(g, x + 1, y + 6, '#9aa0ac', 4, 1);
      }
    },
    // Cajones de naranjas: dos jaulas de madera, una arriba de la otra, llenas de fruta
    'ᚦ': (g) => {
      shade(g, 8, 14, 7, 1.5);
      for (const [x, y] of [[1, 8], [5, 2]] as [number, number][]) {
        px(g, x, y, OUTLINE, 10, 7); px(g, x + 1, y + 1, '#c89a5a', 8, 5); px(g, x + 1, y + 3, '#8a5a30', 8, 1);
        for (let i = 0; i < 4; i++) { px(g, x + 1 + i * 2, y + 1, '#f08218', 2, 2); px(g, x + 1 + i * 2, y + 1, '#ffb44a', 1, 1); }
      }
      px(g, 11, 9, OUTLINE, 4, 6); px(g, 12, 10, '#f08218', 2, 2); px(g, 12, 12, '#d86a10', 2, 2);
    },
    // Yunque sobre un tronco
    'ᚧ': (g) => {
      shade(g, 8, 14, 5, 1.4);
      px(g, 5, 9, OUTLINE, 6, 6); px(g, 6, 10, '#8a5a30', 4, 5); px(g, 6, 10, '#c89a5a', 4, 1);
      px(g, 2, 4, OUTLINE, 13, 4); px(g, 3, 5, '#4a4a56', 11, 2); px(g, 3, 5, '#8a8a98', 11, 1);
      px(g, 1, 5, OUTLINE, 2, 2); px(g, 6, 7, OUTLINE, 4, 3); px(g, 7, 7, '#3a3a46', 2, 2);
    },
    // Cubiertas de camión apiladas (taller de la frontera)
    'ᚨ': (g) => {
      shade(g, 8, 14, 6, 1.6);
      for (const y of [10, 6, 2]) {
        px(g, 2, y, OUTLINE, 12, 5); px(g, 3, y + 1, '#2a2a32', 10, 3); px(g, 5, y + 2, '#6a6a76', 6, 1); px(g, 3, y + 1, '#44444e', 10, 1);
      }
    },
  });
}
