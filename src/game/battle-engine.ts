// Pure battle rules (no DOM). Produces event lists that the scene animates.
// Runs on a seeded Rng and records every player action, so a battle can be
// replayed and verified server-side later (seed + actions => same result).
import { MOVES, STRUGGLE } from '../data/moves.ts';
import { SPECIES } from '../data/species.ts';
import { ITEMS } from '../data/items.ts';
import { TYPES, effectiveness } from '../data/types.ts';
import { traitIdOf, traitOf } from '../data/traits.ts';
import { Rng } from '../core/rng.ts';
import { catchValue, shakeChance } from './capture.ts';
import { calcStats, displayName, maxHp, expYield } from './creature.ts';
import { clamp } from '../core/util.ts';
import type { Creature, Battler, TrainerDef } from '../types.ts';

/**
 * Sky over the fight. 'clear' is neutral (indoors, gyms, buildings); outdoors a clear sky is 'day' (Día despejado) or
 * 'night' (Noche despejada; caves always count as night), so every hour and every weather favours some types.
 */
export type BattleWeather = 'clear' | 'day' | 'night' | 'rain' | 'storm' | 'fog' | 'pampero';
export const WEATHER_LABELS: Record<BattleWeather, string> = {
  clear: '',
  day: 'Día despejado',
  night: 'Noche',
  rain: 'Lluvia',
  storm: 'Sudestada',
  fog: 'Niebla espesa',
  pampero: 'Pampero',
};

/**
 * Power of a move by its type under each sky (missing = 1). Every type has at least one sky where it shines: Roca and
 * Acero do it by holding firm (WEATHER_GUARD) instead of hitting harder. Numbers stay small so no weather decides a fight.
 */
export const WEATHER_POWER: Record<BattleWeather, Record<string, number>> = {
  clear: {},
  day: { fuego: 1.1, planta: 1.1, volador: 1.1, normal: 1.1 },
  night: { siniestro: 1.1, psiquico: 1.1, bicho: 1.1, lucha: 1.1 },
  rain: { agua: 1.2, tierra: 1.1, fuego: 0.8 },
  storm: { agua: 1.2, fuego: 0.8 },
  fog: { siniestro: 1.15, veneno: 1.15 },
  pampero: { volador: 1.2 },
};
/** Types that take less damage under a sky: Roca and Acero stand firm in the rain, the sudestada and the pampero. */
export const WEATHER_GUARD: Record<BattleWeather, Record<string, number>> = {
  clear: {}, day: {}, night: {}, fog: {},
  rain: { roca: 0.9, acero: 0.9 },
  storm: { roca: 0.9, acero: 0.9 },
  pampero: { roca: 0.9, acero: 0.9 },
};
/** Types whose moves never miss under a sky: Eléctrico in the sudestada. */
export const WEATHER_SURE_HIT: Partial<Record<BattleWeather, string[]>> = { storm: ['electrico'] };
/** Weather multiplier of one hit: the move's type under the sky times the defender's guard (best guard only). */
export function weatherMult(weather: BattleWeather, moveType: string, defTypes: string[]) {
  const power = WEATHER_POWER[weather]?.[moveType] ?? 1;
  const guards = defTypes.map((t) => WEATHER_GUARD[weather]?.[t] ?? 1);
  return power * Math.min(1, ...guards);
}

const STAGE_KEYS = ['atk', 'def', 'spa', 'spd', 'spe', 'acc', 'eva'];
const STATUS_NAMES = { brn: 'quemado', psn: 'envenenado', par: 'paralizado', slp: 'dormido' };
export const STATUS_SHORT = { brn: 'QUE', psn: 'ENV', par: 'PAR', slp: 'DOR' };
const IMMUNE = { brn: 'fuego', psn: 'veneno', par: 'electrico' };

const stageMult = (s) => (s >= 0 ? (2 + s) / 2 : 2 / (2 - s));
const accMult = (s) => (s >= 0 ? (3 + s) / 3 : 3 / (3 - s));

export function makeBattler(c) {
  return { c, stages: Object.fromEntries(STAGE_KEYS.map((k) => [k, 0])), sleep: 0, flinched: false, trapped: 0 };
}

export function effStat(b, key, weather: BattleWeather = 'clear') {
  let v = calcStats(b.c)[key] * stageMult(b.stages[key]);
  const held = b.c.held ? ITEMS[b.c.held]?.held : null;
  if (held?.stat === key) v *= held.mult;
  if (key === 'spe' && b.c.status === 'par') v *= 0.5;
  if (key === 'spe' && weather === 'pampero' && traitIdOf(b.c.species) === 'pampero') v *= 1.15;
  return Math.max(1, Math.floor(v));
}

/** Core damage formula (exported for tests). */
export function computeDamage(att, def, move, rng, { forceCrit = null, forceRoll = null, weather = 'clear' as BattleWeather } = {}) {
  const sp = SPECIES[att.c.species];
  const dsp = SPECIES[def.c.species];
  const eff = effectiveness(move.type, dsp.types);
  if (eff === 0) return { dmg: 0, eff, crit: false };
  const phys = move.cat === 'fis';
  const critChance = (move.fx.crit ? 1 / 8 : 1 / 16) * (att.focus ? 4 : 1);
  const crit = forceCrit ?? rng.chance(critChance);
  let A = effStat(att, phys ? 'atk' : 'spa', weather);
  let D = effStat(def, phys ? 'def' : 'spd', weather);
  if (crit) {
    // Critical hits ignore the attacker's drops and defender's boosts.
    A = Math.max(A, calcStats(att.c)[phys ? 'atk' : 'spa']);
    D = Math.min(D, calcStats(def.c)[phys ? 'def' : 'spd']);
  }
  if (phys && att.c.status === 'brn') A = Math.floor(A / 2);
  const L = att.c.level;
  let base = Math.floor(Math.floor((Math.floor((2 * L) / 5 + 2) * move.power * A) / D) / 50) + 2;
  const stab = sp.types.includes(move.type) ? 1.5 : 1;
  const attTrait = traitIdOf(att.c.species);
  const defTrait = traitIdOf(def.c.species);
  const lowHp = att.c.hp * 3 <= maxHp(att.c);
  let mult = 1;
  if (attTrait === 'garra_charrua' && lowHp) mult *= 1.25;
  if (attTrait === 'fogon' && move.type === 'fuego' && lowHp) mult *= 1.25;
  if (attTrait === 'pararrayos' && weather === 'storm' && move.type === 'electrico') mult *= 1.2;
  if (defTrait === 'coraza' && crit) mult *= 0.75;
  if (defTrait === 'raiz' && (move.type === 'agua' || move.type === 'tierra')) mult *= 0.85;
  mult *= weatherMult(weather, move.type, dsp.types);
  const roll = forceRoll ?? rng.int(85, 100) / 100;
  const dmg = Math.max(1, Math.floor(base * stab * eff * (crit ? 1.5 : 1) * mult * roll));
  return { dmg, eff, crit };
}

export class BattleEngine {
  #rng: Rng;
  #log: any[] = [];
  seed: number;
  noFlee = false; // capture contest: wild creatures stay after a failed ball
  wild: boolean;
  trainer: TrainerDef | null;
  party: Creature[];
  foes: Creature[];
  p: Battler;
  pIndex: number;
  f: Battler;
  fIndex: number;
  turnNo: number;
  runAttempts: number;
  participants: Set<number | string>;
  aiItems: string[];
  over: string | null;
  usedItemThisMon?: boolean;
  weather: BattleWeather;
  #saidHealBark = false;
  constructor({ party, foes, wild = false, trainer = null, seed, weather = 'clear' }: { party: Creature[]; foes: Creature[]; wild?: boolean; trainer?: TrainerDef | null; seed?: number; weather?: BattleWeather }) {
    this.#rng = new Rng(seed);
    this.seed = this.#rng.seed;
    this.wild = wild;
    this.trainer = trainer;
    this.party = party;
    this.foes = foes;
    const first = party.findIndex((c) => c.hp > 0);
    this.p = makeBattler(party[first]);
    this.pIndex = first;
    this.f = makeBattler(foes[0]);
    this.fIndex = 0;
    this.turnNo = 0;
    this.runAttempts = 0;
    this.participants = new Set([party[first].uid]);
    this.aiItems = [...(trainer?.items ?? [])];
    this.over = null;
    this.weather = weather;
  }

  get log() {
    return { seed: this.seed, actions: this.#log.slice() };
  }

  name(side) {
    const b = side === 0 ? this.p : this.f;
    const n = displayName(b.c);
    if (side === 0) return n;
    return this.wild ? `${n} salvaje` : `${n} rival`;
  }

  // --------------------------------------------------------------- turns
  /** action: {type:'move', index} | {type:'switch', index} | {type:'item', item, target} | {type:'ball', item} | {type:'run'} */
  turn(action) {
    if (this.over) return [];
    // Running from a trainer (or switching while trapped) is refused without spending the turn.
    if (action.type === 'run' && !this.wild) return [{ t: 'text', msg: '¡No podés huir de un combate contra un entrenador!' }];
    if (action.type === 'switch' && (this.p as any).trapped > 0) return [{ t: 'text', msg: `¡${this.name(0)} está atrapado y no puede cambiar!` }];
    this.#log.push({ t: this.turnNo, ...action });
    this.turnNo++;
    const ev = [];
    const foeAct = this.#aiChoose();

    // Non-move player actions resolve first.
    if (action.type === 'run') {
      if (this.#tryRun(ev)) return ev;
    } else if (action.type === 'switch') {
      this.#doSwitch(0, action.index, ev);
    } else if (action.type === 'item') {
      this.#useItem(action.item, action.target, ev);
    } else if (action.type === 'ball') {
      if (this.#throwBall(action.item, ev)) return ev;
    }

    if (foeAct.type === 'item') this.#aiUseItem(foeAct.item, ev);

    const pMove = action.type === 'move' ? this.#pickMove(this.p, action.index) : null;
    const fMove = foeAct.type === 'move' ? this.#pickMove(this.f, foeAct.index) : null;
    (this.p as any).flinched = false;
    (this.f as any).flinched = false;
    const order = [];
    if (pMove && fMove) {
      const pp = pMove.move.fx.prio ?? 0;
      const fp = fMove.move.fx.prio ?? 0;
      const ps = effStat(this.p, 'spe', this.weather);
      const fs = effStat(this.f, 'spe', this.weather);
      const pFirst = pp !== fp ? pp > fp : ps !== fs ? ps > fs : this.#rng.chance(0.5);
      order.push(...(pFirst ? [[0, pMove], [1, fMove]] : [[1, fMove], [0, pMove]]));
    } else if (pMove) order.push([0, pMove]);
    else if (fMove) order.push([1, fMove]);

    const firstSide = order.length > 1 ? order[0][0] : -1;
    for (const [side, m] of order) {
      const user = side === 0 ? this.p : this.f;
      if (user.c.hp <= 0) continue;
      const target = side === 0 ? this.f : this.p;
      if (target.c.hp <= 0) continue;
      this.#execMove(side, m, ev, side === firstSide);
      if (this.#checkFaints(ev)) break;
    }
    if (!this.over) this.#endOfTurn(ev);
    return ev;
  }

  #pickMove(b, index) {
    const usable = b.c.moves.filter((m) => m.pp > 0);
    if (!usable.length) return { move: STRUGGLE as any, slot: null };
    const slot = b.c.moves[index] && b.c.moves[index].pp > 0 ? b.c.moves[index] : usable[0];
    return { move: MOVES[slot.id] as any, slot };
  }

  #execMove(side, { move, slot }, ev, canFlinch = false) {
    const user = side === 0 ? this.p : this.f;
    const target = side === 0 ? this.f : this.p;
    const uName = this.name(side);
    if ((user as any).flinched) {
      ev.push({ t: 'text', msg: `¡${uName} retrocedió y no pudo atacar!` });
      return;
    }
    // Status that prevents acting
    if (user.c.status === 'slp') {
      if (user.sleep > 0) {
        user.sleep--;
        ev.push({ t: 'text', msg: `${uName} está dormido.` }, { t: 'statusAnim', side, status: 'slp' });
        return;
      }
      user.c.status = null;
      ev.push({ t: 'text', msg: `¡${uName} se despertó!` }, { t: 'hud', php: this.p.c.hp, fhp: this.f.c.hp });
    }
    if (user.c.status === 'par' && this.#rng.chance(0.25)) {
      ev.push({ t: 'text', msg: `¡${uName} está paralizado! No se puede mover.` }, { t: 'statusAnim', side, status: 'par' });
      return;
    }
    if (slot) slot.pp = Math.max(0, slot.pp - 1);
    ev.push({ t: 'text', msg: `¡${uName} usó ${move.name}!` });
    const uTypes = SPECIES[user.c.species].types;
    const uTrait = traitIdOf(user.c.species);
    const stormSure = !!WEATHER_SURE_HIT[this.weather]?.includes(move.type);
    const fogPenalty = this.weather === 'fog' && !uTypes.includes('veneno') && !uTypes.includes('siniestro') && !uTypes.includes('psiquico') && uTrait !== 'pampero' && uTrait !== 'noctambulo';
    // Accuracy
    if (!move.fx.never && !stormSure && (move.acc < 100 || user.stages.acc !== 0 || target.stages.eva !== 0 || fogPenalty)) {
      // evasion counts half and every attack gets a small bonus, so dodging is rarer
      let baseAcc = (move.acc / 100) * accMult(user.stages.acc - Math.trunc(target.stages.eva / 2));
      if (fogPenalty) baseAcc *= 0.9;
      if (uTrait === 'noctambulo') baseAcc *= 1.1;
      const p = Math.min(1, baseAcc + 0.05);
      if (!this.#rng.chance(p)) {
        ev.push({ t: 'text', msg: move.cat !== 'est' || target.stages.eva > 0 ? `¡${this.name(1 - side)} esquivó el ataque!` : '¡Pero falló!' });
        return;
      }
    }
    const tName = this.name(1 - side);
    if (move.cat === 'est') {
      if ((move.fx.status || move.fx.foe) && effectiveness(move.type, SPECIES[target.c.species].types) === 0) {
        ev.push({ t: 'text', msg: `No afecta a ${tName}… ¡El ataque no tuvo ningún efecto!` });
        return;
      }
      ev.push({ t: 'anim', side, move: move.type, kind: 'status', name: move.name });
      this.#applyEffects(side, move, ev, true, false);
      return;
    }
    const r = computeDamage(user, target, move, this.#rng, { weather: this.weather });
    if (r.eff === 0) {
      ev.push({ t: 'text', msg: `No afecta a ${tName}… ¡El ataque no tuvo ningún efecto!` });
      return;
    }
    ev.push({ t: 'anim', side, move: move.type, kind: move.cat, name: move.name });
    const dealt = Math.min(target.c.hp, r.dmg);
    target.c.hp -= dealt;
    ev.push({ t: 'damage', side: 1 - side, amount: dealt, eff: r.eff, crit: r.crit, hp: target.c.hp });
    if (r.crit) ev.push({ t: 'text', msg: '¡Golpe crítico!' });
    if (r.eff > 1) ev.push({ t: 'text', msg: '¡Es súper eficaz!' });
    else if (r.eff < 1) ev.push({ t: 'text', msg: 'No es muy eficaz…' });
    if (move.fx.drain && dealt > 0) {
      const drainMult = uTrait === 'raiz' ? move.fx.drain * 1.25 : move.fx.drain;
      const healed = Math.min(maxHp(user.c) - user.c.hp, Math.max(1, Math.floor(dealt * drainMult)));
      if (healed > 0) {
        user.c.hp += healed;
        ev.push({ t: 'heal', side, hp: user.c.hp }, { t: 'text', msg: `¡${tName} perdió energía!` });
      }
    }
    if (move.fx.recoil && dealt > 0 && uTrait !== 'coraza') {
      const rec = Math.min(user.c.hp, Math.max(1, Math.floor(dealt * move.fx.recoil)));
      user.c.hp -= rec;
      ev.push({ t: 'damage', side, amount: rec, eff: 1, hp: user.c.hp }, { t: 'text', msg: `${uName} también se lastimó.` });
    }
    if (move.fx.clearsFog && this.weather === 'fog') {
      this.weather = 'pampero';
      ev.push({ t: 'weather', weather: 'pampero' }, { t: 'text', msg: '¡El viento pampero despejó la niebla!' });
    }
    if (target.c.hp > 0 || move.fx.selfAlways) this.#applyEffects(side, move, ev, false, canFlinch);
  }

  #applyEffects(side, move, ev, isStatusMove, canFlinch = false) {
    const user = side === 0 ? this.p : this.f;
    const target = side === 0 ? this.f : this.p;
    const uTrait = traitIdOf(user.c.species);
    const fx = move.fx;
    const chance = isStatusMove ? 1 : fx.chance ?? 1;
    let did = false;
    if (fx.heal) {
      const amt = Math.min(maxHp(user.c) - user.c.hp, Math.floor(maxHp(user.c) * fx.heal));
      if (amt > 0) {
        user.c.hp += amt;
        ev.push({ t: 'heal', side, hp: user.c.hp }, { t: 'text', msg: `${this.name(side)} recuperó energía.` });
      } else ev.push({ t: 'text', msg: '¡Sus PS ya están al máximo!' });
      did = true;
    }
    if (fx.status && target.c.hp > 0) {
      let stChance = chance;
      if (!isStatusMove && fx.status === 'brn' && uTrait === 'fogon') stChance = Math.min(1, stChance * 2);
      if (!isStatusMove && fx.status === 'psn' && uTrait === 'ponzona') stChance = Math.min(1, stChance + 0.15);
      if (this.#rng.chance(stChance)) {
        const ok = this.#inflict(1 - side, fx.status, ev);
        if (!ok && isStatusMove) ev.push({ t: 'text', msg: '¡Pero no tuvo efecto!' });
        did = true;
      }
    }
    if (fx.self && (isStatusMove || fx.selfAlways || this.#rng.chance(chance))) {
      for (const [k, d] of Object.entries(fx.self)) this.#changeStage(side, k, d, ev, true);
      did = true;
    }
    if (fx.foe && target.c.hp > 0 && this.#rng.chance(chance)) {
      for (const [k, d] of Object.entries(fx.foe)) this.#changeStage(1 - side, k, d, ev, false);
      did = true;
    }
    if (fx.trap && target.c.hp > 0 && !(target as any).trapped) {
      (target as any).trapped = 4;
      ev.push({ t: 'text', msg: `¡${this.name(1 - side)} no puede escapar!` });
      did = true;
    }
    if (canFlinch && fx.flinch && target.c.hp > 0 && this.#rng.chance(fx.flinch)) {
      (target as any).flinched = true;
    }
    if (isStatusMove && !did) ev.push({ t: 'text', msg: '¡Pero no pasó nada!' });
  }

  #inflict(side, status, ev) {
    const b = side === 0 ? this.p : this.f;
    if (b.c.status) return false;
    const tTypes = SPECIES[b.c.species].types;
    if (tTypes.includes(IMMUNE[status])) return false;
    if (status === 'psn' && tTypes.includes('acero')) return false;
    b.c.status = status;
    if (status === 'slp') b.sleep = this.#rng.int(1, 3);
    ev.push({ t: 'statusAnim', side, status }, { t: 'hud', php: this.p.c.hp, fhp: this.f.c.hp }, { t: 'text', msg: `¡${this.name(side)} está ${STATUS_NAMES[status]}!` });
    return true;
  }

  #changeStage(side, key, delta, ev, selfCast = false) {
    const b = side === 0 ? this.p : this.f;
    if (!selfCast && delta < 0 && key === 'spe' && traitIdOf(b.c.species) === 'campero') {
      ev.push({ t: 'text', msg: `¡${traitOf(b.c.species).name} de ${this.name(side)} impide que baje su Velocidad!` });
      return;
    }
    const before = b.stages[key];
    b.stages[key] = clamp(before + delta, -6, 6);
    const names = { atk: 'Ataque', def: 'Defensa', spa: 'At. Esp.', spd: 'Def. Esp.', spe: 'Velocidad', acc: 'Precisión', eva: 'Evasión' };
    const n = this.name(side);
    if (b.stages[key] === before) {
      ev.push({ t: 'text', msg: `¡${names[key]} de ${n} no puede ${delta > 0 ? 'subir' : 'bajar'} más!` });
      return;
    }
    const big = Math.abs(delta) >= 2 ? ' mucho' : '';
    // php/fhp: HP as they are NOW. The whole turn is computed before it plays, so the scene must not read the
    // creatures' HP when it redraws the stage chips (it would already include an attack that comes later).
    ev.push({ t: 'stat', side, up: delta > 0, php: this.p.c.hp, fhp: this.f.c.hp }, { t: 'text', msg: `¡${delta > 0 ? 'Subió' : 'Bajó'}${big} ${names[key] === 'Defensa' || names[key] === 'Velocidad' || names[key] === 'Precisión' || names[key] === 'Evasión' ? 'la' : 'el'} ${names[key]} de ${n}!` });
  }

  #endOfTurn(ev) {
    for (const side of [0, 1]) {
      const b = side === 0 ? this.p : this.f;
      if (b.c.hp <= 0) continue;
      if ((b as any).trapped > 0) {
        (b as any).trapped--;
        if ((b as any).trapped === 0) {
          ev.push({ t: 'hud', php: this.p.c.hp, fhp: this.f.c.hp }, { t: 'text', msg: `¡${this.name(side)} se liberó de la trampa!` });
        }
      }
      if ((this.weather === 'rain' || this.weather === 'storm') && traitIdOf(b.c.species) === 'banado' && b.c.hp < maxHp(b.c)) {
        const got = Math.min(maxHp(b.c) - b.c.hp, Math.max(1, Math.floor(maxHp(b.c) / 16)));
        b.c.hp += got;
        ev.push({ t: 'heal', side, hp: b.c.hp }, { t: 'text', msg: `${this.name(side)} recuperó salud con Piel de Bañado.` });
      }
      const lo = b.c.held ? ITEMS[b.c.held]?.held?.leftovers : 0;
      if (lo && b.c.hp < maxHp(b.c)) {
        const got = Math.min(maxHp(b.c) - b.c.hp, Math.max(1, Math.floor(maxHp(b.c) * lo)));
        b.c.hp += got;
        ev.push({ t: 'heal', side, hp: b.c.hp }, { t: 'text', msg: `${this.name(side)} recuperó salud con ${ITEMS[b.c.held].name}.` });
      }
      if (b.c.status === 'brn' || b.c.status === 'psn') {
        const d = Math.min(b.c.hp, Math.max(1, Math.floor(maxHp(b.c) / 8)));
        b.c.hp -= d;
        ev.push({ t: 'statusAnim', side, status: b.c.status }, { t: 'damage', side, amount: d, eff: 1, hp: b.c.hp },
          { t: 'text', msg: b.c.status === 'brn' ? `${this.name(side)} sufre por la quemadura.` : `${this.name(side)} sufre por el veneno.` });
      }
    }
    this.#checkFaints(ev);
  }

  /** Returns true if the battle loop for this turn should stop. */
  #checkFaints(ev) {
    let stop = false;
    const foeFainted = this.f.c.hp <= 0 && !this.f.fainted;
    const plyFainted = this.p.c.hp <= 0 && !this.p.fainted;
    if (foeFainted) {
      this.f.fainted = true;
      ev.push({ t: 'faint', side: 1 }, { t: 'text', msg: `¡${this.name(1)} se debilitó!` }, { t: 'exp', foe: this.f.c });
      stop = true;
    }
    if (plyFainted) {
      this.p.fainted = true;
      ev.push({ t: 'faint', side: 0 }, { t: 'text', msg: `¡${this.name(0)} se debilitó!` });
      stop = true;
    }
    const next = foeFainted ? this.#pickNextFoe() : -1;
    const plyAlive = this.party.some((c) => c.hp > 0);
    if (foeFainted && next < 0) {
      this.over = 'win';
      ev.push({ t: 'end', result: 'win' });
      return stop;
    }
    if (plyFainted && !plyAlive) {
      this.over = 'lose';
      ev.push({ t: 'end', result: 'lose' });
      return stop;
    }
    if (plyFainted) ev.push({ t: 'needSwitch' });
    if (foeFainted && next >= 0) ev.push({ t: 'foeNext', index: next });
    return stop;
  }

  /** Smart trainers send out their best matchup against the player's active creature, saving their Ace for last. */
  #pickNextFoe() {
    const alive = this.foes.map((c, i) => ({ c, i })).filter((x) => x.c.hp > 0);
    if (!alive.length) return -1;
    if ((this.trainer?.ai ?? 'basic') !== 'smart' || alive.length === 1) return alive[0].i;
    const hasAce = !!this.trainer?.aceIvs && this.foes.length > 1;
    const pool = hasAce && alive.length > 1 ? alive.filter((x) => x.i !== this.foes.length - 1) : alive;
    const pTypes = SPECIES[this.p.c.species].types;
    let best = pool[0];
    let bestScore = -Infinity;
    for (const cand of pool) {
      const cTypes = SPECIES[cand.c.species].types;
      const bestOff = Math.max(
        1,
        ...cand.c.moves.map((m) => {
          const mv = MOVES[m.id];
          return mv.cat === 'est' ? 0.8 : effectiveness(mv.type, pTypes) * (cTypes.includes(mv.type) ? 1.3 : 1);
        }),
      );
      const worstDef = Math.max(1, ...pTypes.map((pt) => effectiveness(pt, cTypes)));
      const score = bestOff * 2 - worstDef;
      if (score > bestScore) { bestScore = score; best = cand; }
    }
    return best.i;
  }

  /** Called by the scene after 'foeNext'. */
  sendFoe(index) {
    this.fIndex = index;
    this.f = makeBattler(this.foes[index]);
    this.usedItemThisMon = false;
    this.participants = new Set([this.p.c.uid]);
    const ev: any[] = [{ t: 'foeSent', index }, { t: 'text', msg: `¡${this.trainer?.name ?? 'El rival'} envió a ${displayName(this.f.c)}!` }];
    const isLast = index === this.foes.length - 1 && this.foes.length > 1 && this.foes.filter((c) => c.hp > 0).length === 1;
    if (isLast && this.trainer?.aceIvs) ev.push({ t: 'aceAura' });
    if (isLast && this.trainer?.aceLine) ev.push({ t: 'bark', kind: 'ace', text: this.trainer.aceLine });
    return ev;
  }

  /** Forced switch after a faint (does not use a turn). */
  forceSwitch(index) {
    const ev = [];
    this.#doSwitch(0, index, ev, true);
    return ev;
  }

  /** Optional switch offered between a trainer's creatures (no turn is used). */
  freeSwitch(index) {
    const ev = [];
    this.#doSwitch(0, index, ev, false);
    return ev;
  }

  #doSwitch(side, index, ev, forced = false) {
    if (side !== 0) return;
    if (!forced) ev.push({ t: 'text', msg: `¡${displayName(this.p.c)}, volvé!` }, { t: 'recall', side: 0 });
    this.pIndex = index;
    this.p = makeBattler(this.party[index]);
    this.participants.add(this.p.c.uid);
    // hp and status as they are NOW: the whole turn is computed before it is played, so the scene must not
    // read the creature's HP later (it would already include the attack that comes after the switch).
    ev.push({ t: 'send', side: 0, index, hp: this.p.c.hp, status: this.p.c.status ?? null }, { t: 'text', msg: `¡Adelante, ${displayName(this.p.c)}!` });
  }

  #tryRun(ev) {
    if (!this.wild) {
      ev.push({ t: 'text', msg: '¡No podés huir de un combate contra un entrenador!' });
      return false;
    }
    if ((this.p as any).trapped > 0) {
      ev.push({ t: 'text', msg: '¡No podés escapar mientras estés atrapado!' });
      return false;
    }
    this.runAttempts++;
    const ps = effStat(this.p, 'spe', this.weather);
    const fs = effStat(this.f, 'spe', this.weather);
    const p = clamp(0.5 + (ps - fs) / (2 * fs) + 0.15 * (this.runAttempts - 1), 0.25, 1);
    if (ps >= fs || this.#rng.chance(p)) {
      this.over = 'run';
      ev.push({ t: 'text', msg: '¡Escapaste sin problemas!' }, { t: 'end', result: 'run' });
      return true;
    }
    ev.push({ t: 'text', msg: '¡No pudiste escapar!' });
    return false;
  }

  /** Returns true if battle ended (caught). Ball consumption is handled by the scene. */
  #throwBall(itemKey, ev) {
    const ball = ITEMS[itemKey]?.ball;
    if (!ball) return false;
    ev.push({ t: 'throw', item: itemKey });
    if (!this.wild) {
      ev.push({ t: 'block' }, { t: 'text', msg: '¡El entrenador bloqueó la Pokeball!' }, { t: 'text', msg: '¡No se puede robar!' });
      return false;
    }
    const c = this.f.c;
    let shakes = 0;
    if (ball === 'safari') {
      // Safari: wild, strong creatures. About 50/50 with one bait, better with more, worse with none.
      const base = [0.3, 0.5, 0.65, 0.75][Math.min(3, this.f.bait ?? 0)];
      const p = Math.min(0.95, base + (1 - c.hp / maxHp(c)) * 0.15);
      const per = p ** 0.25;
      while (shakes < 4 && this.#rng.next() < per) shakes++;
    } else {
    const a = catchValue({ catchRate: SPECIES[c.species].catchRate, level: c.level, hp: c.hp, maxHp: maxHp(c), ball, status: c.status });
    if (a >= 255) shakes = 4;
    else {
      const b = 65536 * shakeChance(a);
      while (shakes < 4 && this.#rng.int(0, 65535) < b) shakes++;
    }
    }
    const caught = shakes === 4;
    ev.push({ t: 'shakes', n: Math.min(shakes, 3), caught });
    if (caught) {
      this.over = 'caught';
      ev.push({ t: 'text', msg: `¡Atrapaste a ${displayName(c)}!` }, { t: 'end', result: 'caught' });
      return true;
    }
    ev.push({ t: 'text', msg: ['¡Se escapó de la Pokeball!', '¡Casi! Faltó muy poco.', '¡Parecía capturado!', '¡Por un pelo!'][shakes] });
    // A wild creature that breaks out may flee for good (never if asleep, trapped, legendary, Safari or contest).
    const heldStill = c.status === 'slp' || ((this.f as any).trapped ?? 0) > 0;
    if (ball !== 'safari' && !SPECIES[c.species].legendary && !this.noFlee && !heldStill && this.#rng.chance([0.18, 0.14, 0.08, 0.04][shakes])) {
      this.over = 'run';
      ev.push({ t: 'text', msg: `¡${displayName(c)} logró huir!` }, { t: 'end', result: 'run' });
      return true;
    }
    return false;
  }

  #useItem(itemKey, targetIndex, ev) {
    const it = ITEMS[itemKey];
    const c = this.party[targetIndex];
    ev.push({ t: 'text', msg: `Usaste ${it.name}.` });
    if (it.bait) {
      this.f.bait = Math.min(3, (this.f.bait ?? 0) + 1);
      ev.push({ t: 'text', msg: this.f.bait >= 3 ? `¡${displayName(this.f.c)} está encantado con vos!` : `¡${displayName(this.f.c)} se encariña con la galleta!` });
      return;
    }
    if (it.xstat) {
      this.#changeStage(0, it.xstat, 1, ev);
      return;
    }
    if (it.focus) {
      this.p.focus = true;
      ev.push({ t: 'text', msg: `¡${displayName(this.p.c)} se concentra! Sus golpes críticos serán mucho más frecuentes.` });
      return;
    }
    const res = applyItem(itemKey, c);
    if (res) {
      if (c === this.p.c) ev.push({ t: 'heal', side: 0, hp: c.hp }, { t: 'hud', php: this.p.c.hp, fhp: this.f.c.hp });
      ev.push({ t: 'text', msg: res });
    }
  }

  // ------------------------------------------------------------------ AI
  #aiChoose() {
    const f = this.f;
    const ai = this.trainer?.ai ?? (this.wild ? 'wild' : 'basic');
    const hpRatio = f.c.hp / maxHp(f.c);
    if (ai === 'smart' && hpRatio < 0.38 && this.aiItems.length && !this.usedItemThisMon) {
      const healIdx = this.aiItems.findIndex((k) => ITEMS[k]?.heal);
      if (healIdx >= 0) {
        this.usedItemThisMon = true;
        const [item] = this.aiItems.splice(healIdx, 1);
        return { type: 'item', item };
      }
    }
    const moves = f.c.moves.map((m, i) => ({ m, i, data: MOVES[m.id] })).filter((x) => x.m.pp > 0);
    if (!moves.length) return { type: 'move', index: 0 };
    if (ai === 'wild') return { type: 'move', index: this.#rng.pick(moves).i };
    const scored = moves.map((x) => ({ ...x, score: this.#scoreMove(x.data, hpRatio) }));
    if (ai === 'basic' && this.#rng.chance(0.35)) return { type: 'move', index: this.#rng.pick(moves).i };
    scored.sort((a, b) => b.score - a.score);
    // A little noise so smart trainers are not perfectly predictable.
    const top = scored.filter((s) => s.score >= scored[0].score * 0.85);
    return { type: 'move', index: this.#rng.pick(top).i };
  }

  #scoreMove(move, hpRatio) {
    const target = this.p;
    const defTypes = SPECIES[target.c.species].types;
    const stormSure = !!WEATHER_SURE_HIT[this.weather]?.includes(move.type);
    const accFactor = move.fx.never || stormSure ? 1 : move.acc / 100;
    if (move.cat !== 'est') {
      const eff = effectiveness(move.type, defTypes);
      if (eff === 0) return 0;
      const stab = SPECIES[this.f.c.species].types.includes(move.type) ? 1.5 : 1;
      const phys = move.cat === 'fis';
      const burnMult = phys && this.f.c.status === 'brn' ? 0.5 : 1;
      const defTrait = traitIdOf(target.c.species);
      const traitMult = defTrait === 'raiz' && (move.type === 'agua' || move.type === 'tierra') ? 0.85 : 1;
      const wxMult = weatherMult(this.weather, move.type, defTypes);
      const ratio = effStat(this.f, phys ? 'atk' : 'spa', this.weather) / effStat(target, phys ? 'def' : 'spd', this.weather);
      let s = move.power * eff * stab * ratio * burnMult * wxMult * traitMult * accFactor * (move.fx.recoil ? 0.85 : 1);
      if ((move.fx.prio ?? 0) > 0 && target.c.hp / maxHp(target.c) <= 0.3 && effStat(this.f, 'spe', this.weather) < effStat(target, 'spe', this.weather)) {
        s *= 2.2;
      }
      if (move.fx.clearsFog && this.weather === 'fog' && !SPECIES[this.f.c.species].types.some((t) => t === 'veneno' || t === 'siniestro')) {
        s *= 1.3;
      }
      return s;
    }
    if ((move.fx.status || move.fx.foe) && effectiveness(move.type, defTypes) === 0) return 0;
    let s = 10;
    if (move.fx.heal) s = hpRatio < 0.45 ? 140 : 0;
    if (move.fx.status) {
      const st = move.fx.status;
      const immune = defTypes.includes(IMMUNE[st]) || (st === 'psn' && defTypes.includes('acero'));
      s = target.c.status || immune ? 0 : Math.round(65 * accFactor);
    }
    if (move.fx.self) {
      const needsFis = 'atk' in move.fx.self;
      const needsEsp = 'spa' in move.fx.self;
      const hasFis = this.f.c.moves.some((m) => m.pp > 0 && MOVES[m.id]?.cat === 'fis');
      const hasEsp = this.f.c.moves.some((m) => m.pp > 0 && MOVES[m.id]?.cat === 'esp');
      if ((needsFis && !hasFis) || (needsEsp && !hasEsp)) s = 0;
      else {
        const fresh = Object.keys(move.fx.self).every((k) => this.f.stages[k] === 0);
        s = hpRatio > 0.72 && fresh ? 95 : hpRatio > 0.6 && Object.keys(move.fx.self).every((k) => this.f.stages[k] < 2) ? 50 : 0;
      }
    }
    if (move.fx.foe) {
      const blockedSpe = Object.keys(move.fx.foe).every((k) => k === 'spe') && traitIdOf(target.c.species) === 'campero';
      s = !blockedSpe && Object.keys(move.fx.foe).every((k) => target.stages[k] > -2) ? 35 : 0;
    }
    return s;
  }

  #aiUseItem(itemKey, ev) {
    const it = ITEMS[itemKey];
    if (this.trainer?.healLine && !this.#saidHealBark) {
      this.#saidHealBark = true;
      ev.push({ t: 'bark', kind: 'heal', text: this.trainer.healLine });
    }
    ev.push({ t: 'text', msg: `¡${this.trainer.name} usó ${it.name}!` });
    const res = applyItem(itemKey, this.f.c);
    ev.push({ t: 'heal', side: 1, hp: this.f.c.hp }, { t: 'hud', php: this.p.c.hp, fhp: this.f.c.hp });
    if (res) ev.push({ t: 'text', msg: res.replace(displayName(this.f.c), this.name(1)) });
  }

  /** EXP shares: [[creature, amount]] for living participants. */
  expShares(foe) {
    let living = this.party.filter((c) => c.hp > 0 && this.participants.has(c.uid));
    if (!living.length) return [];
    // Repartir Exp: carried by anybody on the team, the EXP goes to every conscious member of the team
    if (this.party.some((c) => c.held && ITEMS[c.held]?.held?.shareExp)) living = this.party.filter((c) => c.hp > 0);
    const total = expYield(foe, !this.wild);
    const each = Math.max(1, Math.floor(total / living.length));
    return living.map((c) => [c, each]);
  }
}

/** Shared item effect (battle + overworld). Returns a message or null if it had no effect. */
export function applyItem(itemKey, c) {
  const it = ITEMS[itemKey];
  if (!it || !c) return null;
  const name = displayName(c);
  if (it.revive) {
    if (c.hp > 0) return null;
    c.hp = Math.max(1, Math.floor(maxHp(c) * it.revive));
    c.status = null;
    return `¡${name} se reanimó!`;
  }
  if (c.hp <= 0) return null;
  let msg = null;
  if (it.heal && c.hp < maxHp(c)) {
    const before = c.hp;
    c.hp = Math.min(maxHp(c), c.hp + it.heal);
    msg = `${name} ${it.mate ? 'tomó un mate y ' : ''}recuperó ${c.hp - before} PS.`;
  }
  if (it.cure && c.status && (it.cure === 'all' || it.cure === c.status)) {
    c.status = null;
    msg = msg ? `${msg} ¡Y se curó!` : `¡${name} se curó!`;
  }
  if (it.pp) {
    let any = false;
    for (const m of c.moves) {
      const max = MOVES[m.id].pp;
      if (m.pp < max) { m.pp = Math.min(max, m.pp + it.pp); any = true; }
    }
    if (any) msg = `Se restauraron los PP de ${name}.`;
  }
  return msg;
}

/** Move effectiveness multipliers only unlock once that foe species has been caught in the PokeDex. */
export function canShowEffectiveness(foeSpecies: string | null, caughtList: string[] = []): boolean {
  return !!(foeSpecies && SPECIES[foeSpecies] && caughtList.includes(foeSpecies));
}

export function effBadgeFor(d: any, foeSpecies: string | null, caughtList: string[] = []) {
  if (!canShowEffectiveness(foeSpecies, caughtList)) return null;
  const fTypes = SPECIES[foeSpecies!].types;
  if (d.cat === 'est') {
    if ((d.fx?.status || d.fx?.foe) && effectiveness(d.type, fTypes) === 0) return { txt: '×0', cls: 'is-zero' };
    if (d.fx?.status === 'psn' && (fTypes.includes('veneno') || fTypes.includes('acero'))) return { txt: '×0', cls: 'is-zero' };
    if (d.fx?.status === 'brn' && fTypes.includes('fuego')) return { txt: '×0', cls: 'is-zero' };
    if (d.fx?.status === 'par' && fTypes.includes('electrico')) return { txt: '×0', cls: 'is-zero' };
    return null;
  }
  const eff = effectiveness(d.type, fTypes);
  if (eff === 0) return { txt: '×0', cls: 'is-zero' };
  if (eff >= 4) return { txt: '×4', cls: 'is-super' };
  if (eff > 1) return { txt: '×2', cls: 'is-super' };
  if (eff <= 0.25) return { txt: '×¼', cls: 'is-weak' };
  if (eff < 1) return { txt: '×½', cls: 'is-weak' };
  return null;
}

export { TYPES };
