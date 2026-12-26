// Creature model. Stats are ALWAYS derived from frozen species tables +
// level + IVs; they are never stored in saves, so editing a save cannot
// change attack/defense numbers directly.

import type { Creature, StatKey } from '../types.ts';
import type { Rng } from '../core/rng.ts';
import { SPECIES } from '../data/species.ts';
import { MOVES } from '../data/moves.ts';
import { TM_MOVES } from '../data/items.ts';
import { clamp } from '../core/util.ts';
import { NATURE_KEYS, natureMult } from '../data/natures.ts';
import { worldRng } from '../core/rng.ts';

export const MAX_LEVEL = 100;
export const STAT_KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
export const STAT_NAMES = { hp: 'PS', atk: 'Ataque', def: 'Defensa', spa: 'At. Esp.', spd: 'Def. Esp.', spe: 'Velocidad', acc: 'Precisión', eva: 'Evasión' };

/** Medium-fast growth curve. */
export const expForLevel = (lvl) => (lvl <= 1 ? 0 : lvl ** 3);

export function levelForExp(exp) {
  let lvl = 1;
  while (lvl < MAX_LEVEL && expForLevel(lvl + 1) <= exp) lvl++;
  return lvl;
}

export function calcStats(c: { species: string; ivs: number[]; level: number; uid: number | string; nature?: string | null }): Record<StatKey, number> {
  const sp = SPECIES[c.species];
  const out = {} as Record<StatKey, number>;
  STAT_KEYS.forEach((k, i) => {
    const core = Math.floor(((2 * sp.base[i] + c.ivs[i]) * c.level) / 100);
    out[k] = k === 'hp' ? core + c.level + 10 : Math.floor((core + 5) * natureMult(c, k));
  });
  return out;
}

/** Moves a species knows by default at a level: last four learned. */
export function defaultMoves(speciesKey, level) {
  const learn = SPECIES[speciesKey].learn.filter(([l]) => l <= level).map(([, m]) => m);
  const unique = [...new Set(learn)];
  return unique.slice(-4);
}

/** MT rule: the move shares a type with the species, or is Normal. */
export function tmCompatible(speciesKey, moveId) {
  const t = MOVES[moveId].type;
  return t === 'normal' || SPECIES[speciesKey].types.includes(t);
}

/** Every move a species could legitimately know at this level (incl. pre-evolutions). */
// Starters used to learn moves faster; saves made before the slower curve stay valid.
const LEGACY_LEARN = {
  ceibito: [[1, 'latigo_cepa'], [7, 'absorber'], [12, 'grunido'], [13, 'somnifero'], [1, 'grunido'], [5, 'absorber'], [9, 'megaagotar'], [10, 'somnifero'], [15, 'hoja_afilada'], [30, 'mate_amargo']],
  tejuchispa: [[1, 'aranazo'], [1, 'ascuas'], [7, 'ataque_rapido'], [9, 'grunido'], [11, 'rueda_fuego'], [13, 'malicioso'], [1, 'grunido'], [3, 'ascuas'], [8, 'ataque_rapido'], [24, 'mordisco'], [30, 'parrillada']],
  carpinchito: [[1, 'pistola_agua'], [6, 'grunido'], [8, 'burbuja'], [11, 'hidropulso'], [13, 'mate_amargo'], [1, 'grunido'], [3, 'pistola_agua'], [7, 'burbuja'], [13, 'mate_amargo'], [20, 'golpe_cuerpo'], [30, 'cascada']],
};

export function legalMoves(speciesKey, level) {
  const set = new Set();
  const visit = (key) => {
    for (const [l, m] of [...SPECIES[key].learn, ...(LEGACY_LEARN[key] ?? [])]) if (l <= level) set.add(m);
    for (const m of TM_MOVES) if (tmCompatible(key, m)) set.add(m);
  };
  visit(speciesKey);
  for (const s of Object.values(SPECIES)) {
    if (s.evo?.to === speciesKey) {
      visit(s.key);
      for (const s2 of Object.values(SPECIES)) if (s2.evo?.to === s.key) visit(s2.key);
    }
  }
  return set;
}

export function relearnableMoves(c: { species: string; level: number; moves: { id: string }[] }): string[] {
  const known = new Set(c.moves.map((m) => m.id));
  const chain: string[] = [c.species];
  for (let cur = c.species; ;) {
    const prev = Object.values(SPECIES).find((s) => s.evo?.to === cur);
    if (!prev) break;
    chain.unshift(prev.key);
    cur = prev.key;
  }
  const out: string[] = [];
  for (const key of chain) {
    for (const [lv, mv] of SPECIES[key]?.learn ?? []) {
      if (lv <= c.level && MOVES[mv] && !known.has(mv) && !out.includes(mv)) out.push(mv);
    }
  }
  return out;
}

let uidCounter = 0;
export function newUid() {
  return `${Date.now().toString(36)}${(uidCounter++).toString(36)}${Math.floor(worldRng.next() * 1e6).toString(36)}`;
}

export function createCreature(speciesKey: string, level: number, { rng = worldRng, moves, nickname, ot, ivs: fixedIvs }: { rng?: Rng; moves?: string[]; nickname?: string | null; ot?: string | null; ivs?: number[] } = {}): Creature {
  const ivs = fixedIvs ? [...fixedIvs] : Array.from({ length: 6 }, () => rng.int(0, 15));
  const c: Creature = {
    uid: newUid(),
    species: speciesKey,
    nickname: nickname ?? null,
    level,
    exp: expForLevel(level),
    ivs,
    nature: NATURE_KEYS[rng.int(0, NATURE_KEYS.length - 1)],
    hp: 0,
    status: null,
    moves: (moves ?? defaultMoves(speciesKey, level)).map((id) => ({ id, pp: MOVES[id].pp })),
    ot: ot ?? null,
  };
  c.hp = calcStats(c).hp;
  return c;
}

/** One wild creature in this many is variocolor. */
export const SHINY_ODDS = 256;
/** Rolls the variocolor chance for a wild creature that was just created. Returns the same creature. */
export const shinyDebug = { next: false }; // dev panel: the next wild creature is variocolor
export function rollShiny<T extends Creature>(c: T, rng: Rng = worldRng): T {
  if (rng.int(1, SHINY_ODDS) === 1 || shinyDebug.next) c.shiny = true;
  shinyDebug.next = false;
  return c;
}

export const displayName = (c) => c.nickname || SPECIES[c.species].name;
export const maxHp = (c) => calcStats(c).hp;

export function heal(c) {
  c.hp = maxHp(c);
  c.status = null;
  for (const m of c.moves) m.pp = MOVES[m.id].pp;
}

export function addHp(c, amount) {
  const before = c.hp;
  c.hp = clamp(c.hp + amount, 0, maxHp(c));
  return c.hp - before;
}

/**
 * Give EXP; returns events [{type:'level', level}, {type:'learn', move}, ...].
 * Learning when 4 moves are known is resolved by the caller.
 */
export function gainExp(c, amount) {
  const events = [];
  if (c.level >= MAX_LEVEL) return events;
  c.exp += amount;
  while (c.level < MAX_LEVEL && c.exp >= expForLevel(c.level + 1)) {
    const oldMax = maxHp(c);
    c.level++;
    c.hp += maxHp(c) - oldMax;
    events.push({ type: 'level', level: c.level });
    for (const [l, m] of SPECIES[c.species].learn) {
      if (l === c.level && !c.moves.some((x) => x.id === m)) events.push({ type: 'learn', move: m });
    }
  }
  if (c.level >= MAX_LEVEL) c.exp = expForLevel(MAX_LEVEL);
  return events;
}

export function canEvolve(c) {
  const evo = SPECIES[c.species].evo;
  return evo && !evo.stone && c.level >= evo.lvl ? evo.to : null;
}

/** Evolution target if this stone works on the creature, else null. */
export function stoneEvolution(c, stoneKey) {
  const evo = SPECIES[c.species].evo;
  return evo?.stone === stoneKey ? evo.to : null;
}

export function evolve(c, forcedTo = null) {
  const to = forcedTo ?? canEvolve(c);
  if (!to) return null;
  const oldMax = maxHp(c);
  c.species = to;
  c.hp = clamp(c.hp + (maxHp(c) - oldMax), 1, maxHp(c));
  return to;
}

export function learnMove(c, moveId, replaceIndex = null) {
  const slot = { id: moveId, pp: MOVES[moveId].pp };
  if (c.moves.length < 4) c.moves.push(slot);
  else if (replaceIndex != null) c.moves[replaceIndex] = slot;
}

/** EXP yielded when this creature faints. */
export function expYield(c, trainer = false) {
  return Math.floor((SPECIES[c.species].baseExp * c.level) / 5 * (trainer ? 2 : 1));
}
