// Who is speaking in the dialog box, and which character look draws their face.
// The face is the same down-facing map sprite the person has in the world (2D and 3D draw it too), so the
// dialog always shows who you see. The world tells the dialog who is talking (setTalker) and who stands on
// the map (setFaceLookup); FACES is only the fallback for voices with no person on screen.

/** Fixed faces for characters with their own look. A person on the map with one of these names must use that look (unit test). */
export const FACES: Record<string, string> = {
  'Maestro Tabárez': 'prof', Madre: 'mom', Enfermera: 'nurse', Comerciante: 'clerk', Dueño: 'clerk', Vendedor: 'vendedor', Boletero: 'boletero', Guardaparque: 'guardaparque', Intendente: 'intendente', 'Director Etchebarne': 'director_radio', Policía: 'cop',
  Marinero: 'sailor', Surfista: 'turista', Abuelo: 'oldman', Vecina: 'girl', Vecino: 'oldman', Hermana: 'girl',
  Sofía: 'leader_ute', Lucía: 'leader_ose', 'Juan A. Lavalleja': 'leader_lavalleja', Candelaria: 'leader_ancap',
  Elena: 'leader_inc', Marta: 'leader_correo', 'Juan M. Boiso Lanza': 'leader_boiso', Tomás: 'leader_inavi', Ramón: 'leader_mgap', Mariela: 'leader_defensa', 'Horacio Quiroga': 'leader_quiroga', Zoraida: 'leader_dark', Capitán: 'ferry_captain',
  Biólogo: 'biologo', Almada: 'biologo', 'Recluta Olivera': 'grunt', Olivera: 'grunt', 'Ciclista veterano': 'ciclista', Farero: 'keeper', 'Dr. Díaz': 'calima', Bruma: 'bruma', Brumario: 'brumario',
  Garúa: 'garua', Obdulio: 'champion', Estela: 'elite1', Teófilo: 'elite2', Dolores: 'elite3', Federico: 'elite4', Pescador: 'pescador',
};

/**
 * Names many different townsfolk share (each one keeps the look they have on the map). Their FACES entry is only
 * used when nobody with that name is on screen. Olivera left the PP: on the map he wears work clothes.
 */
export const SHARED_NAMES: ReadonlySet<string> = new Set(['Vecino', 'Vecina', 'Abuelo', 'Hermana', 'Surfista', 'Policía', 'Comerciante', 'Dueño', 'Marinero', 'Olivera']);

type Person = { name?: string; look?: string; critter?: boolean; trainer?: { name?: string } };
const lookOf = (p?: Person | null) => (p && p.look && p.look !== 'ball' && !p.critter ? p.look : undefined);
const nameOf = (p: Person) => p.name ?? p.trainer?.name;

let talker: Person | null = null;
let lookup: (name: string) => Person[] = () => [];

/** The person the player is talking to, while their script runs (null when it ends). */
export function setTalker(p: Person | null) { talker = p; }
/** How to find the people with a name on the current map. */
export function setFaceLookup(f: (name: string) => Person[]) { lookup = f; }

/** The look that draws the face of a speaker. */
export function faceLook(name: string): string | undefined {
  // 1. the person you are talking to, speaking as themself (or with no name of their own, as anyone but a fixed character)
  const own = lookOf(talker);
  if (own && talker && (nameOf(talker) === name || (!nameOf(talker) && (!FACES[name] || SHARED_NAMES.has(name))))) return own;
  // 2. the only look among the people on this map with that name
  const looks = new Set(lookup(name).map(lookOf).filter(Boolean));
  if (looks.size === 1) return [...looks][0];
  // 3. the fixed face of the character
  return FACES[name];
}
