// Árbol de creación / Planos de herramientas y objetos clave del viaje.
// Muestra qué piezas ya se consiguieron, cuáles faltan y pistas de dónde buscarlas sin spoilers.
import { GYM_STOPS, badgeOf } from './route.ts';

export type BlueprintStatus = 'hidden' | 'partial' | 'known' | 'ready' | 'completed';

export interface BlueprintNodeDef {
  id: string;
  label: string;
  item?: string;
  hint: string;
  group?: boolean;
  have: (f: Record<string, any>, bag: Record<string, number>) => boolean;
  children?: BlueprintNodeDef[];
}

export interface BlueprintDef {
  id: string;
  category: 'herramienta' | 'encargo' | 'crafteo';
  resultItem: string;
  title: string;
  unknownTitle: string;
  craftPlace: string;
  summary: string;
  unknownHint: string;
  done: (f: Record<string, any>, bag: Record<string, number>) => boolean;
  known: (f: Record<string, any>, bag: Record<string, number>) => boolean;
  nodes: BlueprintNodeDef[];
}

export interface ResolvedNode {
  id: string;
  label: string;
  item?: string;
  hint: string;
  group?: boolean;
  have: boolean;
  unknown: boolean;
  children?: ResolvedNode[];
}

export interface ResolvedBlueprint {
  id: string;
  category: BlueprintDef['category'];
  status: BlueprintStatus;
  resultItem: string;
  title: string;
  craftPlace: string;
  summary: string;
  haveCount: number;
  totalCount: number;
  nodes: ResolvedNode[];
}

const hasAny = (f: Record<string, any>, ...keys: string[]) => keys.some((k) => !!f[k]);
const badgesOf = (f: Record<string, any>) => GYM_STOPS.filter((st) => f[badgeOf(st.id)]).length;

export const BLUEPRINTS: BlueprintDef[] = [
  {
    id: 'machete',
    category: 'herramienta',
    resultItem: 'machete',
    title: 'Machete del Capitán',
    unknownTitle: 'Plano ??? (Fray Bentos)',
    craftPlace: 'Capitán del Buquebus · Terminal de Fray Bentos',
    summary: 'Permite cortar zarzales con la Medalla Salto. Subí al Buquebus y calmá al capitán.',
    unknownHint: 'Encontraste una pieza vinculada al Buquebus de Fray Bentos. Falta averiguar quién la pide.',
    done: (f, bag) => !!(f.got_machete || f.ferry_done || bag.machete),
    known: (f) => hasAny(f, 'ev_bp_machete', 'got_ticket', 'ferry_done', 'got_machete'),
    nodes: [
      {
        id: 'ticket_ferry',
        label: 'Ticket del Buquebus',
        item: 'ticket_ferry',
        hint: 'Operario encerrado en el Frigorífico Anglo',
        have: (f, bag) => !!(bag.ticket_ferry || f.got_ticket || f.ferry_done),
        children: [
          {
            id: 'credencial_anglo',
            label: 'Credencial de operario',
            item: 'credencial_anglo',
            hint: 'Cámara de frío del Frigorífico Anglo',
            have: (f, bag) => !!(bag.credencial_anglo || f.got_ticket || f.ferry_done),
          },
          {
            id: 'anglo_pp',
            label: 'Liberar el Frigorífico Anglo',
            hint: 'Sala de máquinas (piso 4 del Anglo)',
            have: (f) => !!(f.anglo_pp || f.ferry_done),
          },
        ],
      },
      {
        id: 'mate_capitan',
        label: 'Mate',
        item: 'mate',
        hint: 'Almacén de Fray Bentos',
        have: (f, bag) => !!(bag.mate || f.ferry_done),
      },
    ],
  },
  {
    id: 'soga',
    category: 'herramienta',
    resultItem: 'soga',
    title: 'Soga de Escalador',
    unknownTitle: 'Plano ??? (Río Negro)',
    craftPlace: 'Escalador · Casa en Fray Bentos',
    summary: 'Sirve para trepar por las cascadas en las cuevas.',
    unknownHint: 'Una pieza de navegación o escalada del litoral. Averiguá quién la busca en Fray Bentos.',
    done: (f, bag) => !!(f.got_soga || bag.soga),
    known: (f) => hasAny(f, 'ev_bp_soga', 'ev_ms_soga_1', 'ev_ms_soga_2', 'ev_ms_soga_3', 'ev_ms_soga_4', 'got_soga'),
    nodes: [
      {
        id: 'soga_mojada',
        label: 'Soga mojada',
        item: 'soga_mojada',
        hint: 'Pescadora en Villa Soriano',
        have: (f, bag) => !!(bag.soga_mojada || f.ev_ms_soga_4 || f.got_soga),
        children: [
          {
            id: 'cabos',
            label: 'Cabos de amarre',
            item: 'cabos',
            hint: 'Depósito del almacén de Mercedes',
            have: (f, bag) => !!(bag.cabos || f.ev_ms_soga_3 || f.ev_ms_soga_4 || f.got_soga),
          },
        ],
      },
    ],
  },
  {
    id: 'canoa',
    category: 'herramienta',
    resultItem: 'canoa',
    title: 'Canoa del Cuareim',
    unknownTitle: 'Plano ??? (Río Cuareim)',
    craftPlace: 'Pescador · Casa en Artigas',
    summary: 'Navegación por agua (Surf) con la Medalla Rivera. Juntá las piezas del casco y los remos.',
    unknownHint: 'Encontraste una parte de una embarcación del norte. Conversá con los pescadores de Artigas para completar el plano.',
    done: (f, bag) => !!(f.got_canoa || bag.canoa),
    known: (f) => hasAny(f, 'ev_bp_canoa', 'ev_ms_canoa_1', 'ev_ms_canoa_2', 'ev_ms_canoa_3', 'got_canoa'),
    nodes: [
      {
        id: 'casco_canoa',
        label: 'Casco sellado',
        hint: 'Tres materiales para reconstruir la madera',
        group: true,
        have: (f, bag) =>
          !!(bag.tablas_ceibo || f.ev_ms_canoa_p_tablas || f.ev_ms_canoa_2 || f.got_canoa) &&
          !!(bag.clavos_bronce || f.ev_ms_canoa_p_clavos || f.ev_ms_canoa_2 || f.got_canoa) &&
          !!(bag.brea || f.ev_ms_canoa_p_brea || f.ev_ms_canoa_2 || f.got_canoa),
        children: [
          {
            id: 'tablas_ceibo',
            label: 'Tablas de ceibo',
            item: 'tablas_ceibo',
            hint: 'Aserrador en la ruta Belén–Artigas',
            have: (f, bag) => !!(bag.tablas_ceibo || f.ev_ms_canoa_p_tablas || f.ev_ms_canoa_2 || f.got_canoa),
          },
          {
            id: 'clavos_bronce',
            label: 'Clavos de bronce',
            item: 'clavos_bronce',
            hint: 'Herrero fronterizo en Rivera',
            have: (f, bag) => !!(bag.clavos_bronce || f.ev_ms_canoa_p_clavos || f.ev_ms_canoa_2 || f.got_canoa),
          },
          {
            id: 'brea',
            label: 'Tarro de brea',
            item: 'brea',
            hint: 'Carpintero de ribera en Tranqueras',
            have: (f, bag) => !!(bag.brea || f.ev_ms_canoa_p_brea || f.ev_ms_canoa_2 || f.got_canoa),
          },
        ],
      },
      {
        id: 'remos',
        label: 'Remos',
        item: 'remos',
        hint: 'Muchacha de la costa en Belén',
        have: (f, bag) => !!(bag.remos || f.ev_ms_canoa_p_remos || f.ev_ms_canoa_2 || f.got_canoa),
      },
    ],
  },
  {
    id: 'bici',
    category: 'herramienta',
    resultItem: 'bici',
    title: 'Bicicleta de El Pedal',
    unknownTitle: 'Plano ??? (Ruta norte)',
    craftPlace: 'Dueña de El Pedal · Tacuarembó',
    summary: 'Permite moverse cuatro veces más rápido y entrar a la Ciclovía al norte de Tacuarembó.',
    unknownHint: 'Un repuesto pesado para camiones del norte. Alguien en Tacuarembó o el paso lo espera.',
    done: (f, bag) => !!(f.got_bici || bag.bici),
    known: (f) => hasAny(f, 'ev_bp_bici', 'ev_ms_bici_1', 'ev_ms_bici_2', 'ev_ms_bici_3', 'ev_ms_bici_4', 'got_bici'),
    nodes: [
      {
        id: 'camion_bici',
        label: 'Camión de reparto reparado',
        hint: 'Camionero varado en Paso del Río Tacuarembó',
        have: (f) => !!(f.ev_ms_bici_4 || f.got_bici),
        children: [
          {
            id: 'correa',
            label: 'Correa de motor',
            item: 'correa',
            hint: 'Mecánico de la frontera en Rivera',
            have: (f, bag) => !!(bag.correa || f.ev_ms_bici_3 || f.ev_ms_bici_4 || f.got_bici),
          },
        ],
      },
    ],
  },
  {
    id: 'guantes',
    category: 'herramienta',
    resultItem: 'guantes',
    title: 'Guantes de Domador',
    unknownTitle: 'Plano ??? (Tacuarembó)',
    craftPlace: 'Domador · Casa en Tacuarembó',
    summary: 'Permite empujar rocas pesadas (Fuerza) con la Medalla Tacuarembó.',
    unknownHint: 'Un cabestro del domador de Tacuarembó. Buscá al potro escapado hacia el este.',
    done: (f, bag) => !!(f.got_guantes || bag.guantes),
    known: (f) => hasAny(f, 'ev_bp_guantes', 'ev_ms_potro_1', 'ev_ms_potro_2', 'ev_ms_potro_3', 'got_guantes'),
    nodes: [
      {
        id: 'cabestro',
        label: 'Cabestro',
        item: 'cabestro',
        hint: 'Domador en Tacuarembó',
        have: (f, bag) => !!(bag.cabestro || f.ev_ms_potro_2 || f.got_guantes),
      },
      {
        id: 'potro_moro',
        label: 'Potro moro de vuelta',
        hint: 'Ruta entre Tupambaé y Melo',
        have: (f) => !!(f.ev_ms_potro_2 || f.got_guantes),
      },
    ],
  },
  {
    id: 'farol',
    category: 'herramienta',
    resultItem: 'farol',
    title: 'Farol de Gaucho',
    unknownTitle: 'Plano ??? (Costa de Rocha)',
    craftPlace: 'Farero · Faro de Cabo Polonio',
    summary: 'Ilumina cuevas oscuras (Destello) con la Medalla Maldonado.',
    unknownHint: 'La lámpara del faro de Cabo Polonio. Devolvela dentro del faro.',
    done: (f, bag) => !!(f.got_farol || bag.farol),
    known: (f) => hasAny(f, 'ev_bp_farol', 'cabo_clear', 'lamp_returned', 'got_farol'),
    nodes: [
      {
        id: 'lampara',
        label: 'Lámpara del Faro',
        item: 'lampara',
        hint: 'Recuperarla de Bruma en Cabo Polonio',
        have: (f, bag) => !!(bag.lampara || f.lamp_returned || f.got_farol),
      },
    ],
  },
  {
    id: 'canas',
    category: 'herramienta',
    resultItem: 'cana_super',
    title: 'Juego de Cañas de Pescar',
    unknownTitle: 'Plano ??? (Tres hermanos)',
    craftPlace: 'Hermano menor · Casa en Paysandú',
    summary: 'Cada hermano pescador mejora tu caña según las medallas que tengas.',
    unknownHint: 'Una caña de los hermanos pescadores. Preguntá en Paysandú, Rosario o Minas.',
    done: (f, bag) => !!(f.got_cana3 || bag.cana_super),
    known: (f) => hasAny(f, 'ev_bp_canas', 'got_cana', 'got_cana2', 'got_cana3'),
    nodes: [
      {
        id: 'cana_buena',
        label: 'Caña Buena',
        item: 'cana_buena',
        hint: 'Pescador en Minas (pide 3 medallas)',
        have: (f, bag) => !!(f.got_cana2 || f.got_cana3 || bag.cana_buena || bag.cana_super),
        children: [
          {
            id: 'cana_pescar',
            label: 'Caña Vieja',
            item: 'cana_pescar',
            hint: 'Pescador del muelle de Paysandú',
            have: (f, bag) => !!(f.got_cana || f.got_cana2 || f.got_cana3 || bag.cana_pescar),
          },
        ],
      },
      {
        id: 'canas_medallas',
        label: 'Siete medallas de gimnasio',
        hint: 'Requisito para recibir la Súper Caña en Paysandú',
        have: (f) => badgesOf(f) >= 7 || !!f.got_cana3,
      },
    ],
  },
];

function collectLeaves(nodes: BlueprintNodeDef[]): BlueprintNodeDef[] {
  const out: BlueprintNodeDef[] = [];
  for (const n of nodes) {
    if (n.group && n.children?.length) out.push(...collectLeaves(n.children));
    else {
      out.push(n);
      if (n.children?.length) out.push(...collectLeaves(n.children));
    }
  }
  return out;
}

function hasAnyItemOfBlueprint(bp: BlueprintDef, bag: Record<string, number>, f: Record<string, any>): boolean {
  const walk = (nodes: BlueprintNodeDef[]): boolean =>
    nodes.some((n) => (n.item && (!!bag[n.item] || (!n.group && n.have(f, bag)))) || (n.children ? walk(n.children) : false));
  return walk(bp.nodes);
}

function resolveNodes(
  nodes: BlueprintNodeDef[],
  f: Record<string, any>,
  bag: Record<string, number>,
  completed: boolean,
  partial: boolean,
): ResolvedNode[] {
  return nodes.map((n) => {
    const have = completed || n.have(f, bag);
    const unknown = partial && !have && !n.group;
    return {
      id: n.id,
      label: unknown ? 'Pieza desconocida' : n.label,
      item: unknown ? undefined : n.item,
      hint: unknown ? 'Por descubrir' : n.hint,
      group: n.group,
      have,
      unknown,
      children: n.children ? resolveNodes(n.children, f, bag, completed, partial) : undefined,
    };
  });
}

export function resolveBlueprint(bp: BlueprintDef, S: any): ResolvedBlueprint {
  const f = S?.flags ?? {};
  const bag = S?.bag ?? {};
  const completed = bp.done(f, bag);
  const known = completed || bp.known(f, bag);
  const anyPiece = hasAnyItemOfBlueprint(bp, bag, f);

  const leaves = collectLeaves(bp.nodes);
  const totalCount = leaves.length;
  const haveCount = completed ? totalCount : leaves.filter((n) => n.have(f, bag)).length;

  let status: BlueprintStatus = 'hidden';
  if (completed) status = 'completed';
  else if (known && haveCount === totalCount) status = 'ready';
  else if (known) status = 'known';
  else if (anyPiece) status = 'partial';

  const partial = status === 'partial';
  return {
    id: bp.id,
    category: bp.category,
    status,
    resultItem: bp.resultItem,
    title: partial ? bp.unknownTitle : bp.title,
    craftPlace: partial ? 'Por descubrir' : bp.craftPlace,
    summary: partial ? bp.unknownHint : bp.summary,
    haveCount,
    totalCount,
    nodes: resolveNodes(bp.nodes, f, bag, completed, partial),
  };
}

export function resolveBlueprints(S: any): ResolvedBlueprint[] {
  return BLUEPRINTS.map((bp) => resolveBlueprint(bp, S));
}

export function blueprintById(id: string): BlueprintDef | undefined {
  return BLUEPRINTS.find((bp) => bp.id === id);
}

export function findBlueprintForItem(itemKey: string): BlueprintDef | undefined {
  const hasItemNode = (nodes: BlueprintNodeDef[]): boolean =>
    nodes.some((n) => n.item === itemKey || (n.children ? hasItemNode(n.children) : false));
  return BLUEPRINTS.find((bp) => hasItemNode(bp.nodes));
}
