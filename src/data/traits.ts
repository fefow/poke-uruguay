// Instinto Criollo: rasgos pasivos derivados de cada especie (sin tocar el formato de guardado).
import { SPECIES } from './species.ts';
import { deepFreeze } from '../core/util.ts';

export interface TraitDef {
  id: string;
  name: string;
  desc: string;
}

export const TRAITS: Record<string, TraitDef> = deepFreeze({
  coraza: {
    id: 'coraza',
    name: 'Coraza Criolla',
    desc: 'Reduce un 25 % el daño de golpes críticos y evita dañarse por retroceso.',
  },
  banado: {
    id: 'banado',
    name: 'Piel de Bañado',
    desc: 'Bajo lluvia o sudestada recupera 1/16 de sus PS al final de cada turno.',
  },
  garra_charrua: {
    id: 'garra_charrua',
    name: 'Garra Oriental',
    desc: 'Cuando sus PS bajan a 1/3 o menos, sus ataques ganan +25 % de potencia.',
  },
  pampero: {
    id: 'pampero',
    name: 'Hijo del Pampero',
    desc: 'No pierde precisión en la niebla y gana +15 % de Velocidad con viento pampero.',
  },
  noctambulo: {
    id: 'noctambulo',
    name: 'Ojo Nocturno',
    desc: 'Ignora la niebla y sus movimientos tienen +10 % de precisión.',
  },
  fogon: {
    id: 'fogon',
    name: 'Brasa Viva',
    desc: 'Duplica la chance de quemar y potencia un 25 % el Fuego con PS bajos.',
  },
  raiz: {
    id: 'raiz',
    name: 'Raíz del Monte',
    desc: 'Drena un 25 % más de energía y resiste un 15 % mejor Agua y Tierra.',
  },
  ponzona: {
    id: 'ponzona',
    name: 'Ponzoña Seria',
    desc: 'Sus ataques venenosos tienen +15 % adicional de probabilidad de envenenar.',
  },
  pararrayos: {
    id: 'pararrayos',
    name: 'Chispa de Usina',
    desc: 'Bajo sudestada eléctrica sus ataques Eléctricos ganan +20 % de potencia.',
  },
  campero: {
    id: 'campero',
    name: 'Paso Firme',
    desc: 'Mantiene el tranco en cualquier terreno: no pueden bajarle la Velocidad.',
  },
});

const BY_SPECIES: Record<string, string> = {
  pamperon: 'pampero',
  ballenaplata: 'banado',
  soldemayo: 'fogon',
  yaguarete: 'garra_charrua',
  ombu: 'raiz',
};

/** Deterministic trait for any species key based on its identity, stats and types. */
export function traitIdOf(speciesKey: string): string {
  if (BY_SPECIES[speciesKey]) return BY_SPECIES[speciesKey];
  const sp = SPECIES[speciesKey];
  if (!sp) return 'campero';
  const types = sp.types;
  if (/mulit|glipto|tortug|tat|pelud|coraz|horneraz|penasc|granit/.test(speciesKey)) return 'coraza';
  if (types.includes('fuego')) return 'fogon';
  if (types.includes('electrico')) return 'pararrayos';
  if (types.includes('veneno')) return 'ponzona';
  if (types.includes('siniestro') || types.includes('psiquico') || /lechuz|buho|cabur|murci|vespert/.test(speciesKey)) return 'noctambulo';
  if (types.includes('volador') || /nand|tero|horner|cardenal|chaj|garz|albatr|caranch|gaviot|flamenc/.test(speciesKey)) return 'pampero';
  if (types.includes('agua')) return 'banado';
  if (types.includes('planta')) return 'raiz';
  if (types.includes('roca') || types.includes('acero')) return 'coraza';
  if (types.includes('lucha')) return 'garra_charrua';
  // Normal / Tierra / Bicho split between aggressive (garra_charrua), armored (coraza), and steady (campero)
  const [, atk, def, , , spe] = sp.base;
  if (def >= atk + 12) return 'coraza';
  if (atk >= def + 10 && spe >= 55) return 'garra_charrua';
  return 'campero';
}

export function traitOf(speciesKey: string): TraitDef {
  return TRAITS[traitIdOf(speciesKey)] ?? TRAITS.campero;
}
