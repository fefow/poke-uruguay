// Rule-based save validation. Rejects values the game could never produce,
// whatever the signature says. The same rules are mirrored server-side in
// supabase/ so the server can be the final authority later.
import { NATURES } from '../data/natures.ts';
import { badgeOf } from '../data/route.ts';
import { SPECIES, MIN_LEVEL, STARTERS } from '../data/species.ts';
import { MOVES } from '../data/moves.ts';
import { ITEMS, MAX_STACK, MAX_FICHAS, isKeyItem } from '../data/items.ts';
import { MAPS } from '../data/maps.ts';
import { LOOKS } from '../gfx/characters.ts';
import { expForLevel, calcStats, legalMoves, MAX_LEVEL } from '../game/creature.ts';
import { sanitizeName } from '../core/util.ts';
import { MAX_MONEY, PARTY_MAX } from '../game/state.ts';

const STATUSES = new Set([null, 'brn', 'psn', 'par', 'slp']);
const LINES = {
  ceibito: ['ceibito', 'ceibal', 'ceibarbol'],
  tejuchispa: ['tejuchispa', 'tejubrasa', 'tejufogon'],
  carpinchito: ['carpinchito', 'carpincho', 'carpinchon'],
};
const STORY_FLAGS = new Set([
  'has_starter', 'starter_key', 'starter_ceibito', 'starter_tejuchispa', 'starter_carpinchito', 'met_prof', 'dex', 'dex_quest', 'got_carta', 'rival1', 'rival2', 'rival3', 'rival4',
  'badge1', 'badge2', 'badge3', 'badge4', 'badge5', 'badge6', 'badge7', 'badge8', 'badge9', 'badge10', 'badge11', 'badge12', 'cabo_clear', 'lamp_returned', 'quebrada_clear', 'got_pluma', 'champion', 'got_map_gift', 'gift_r1', 'gift_garr',
  'anima_clear', 'fog1', 'fog2', 'fog3', 'caught_pamperon', 'caught_ballenaplata', 'caught_soldemayo', 'caught_yaguarete', 'caught_ombu',
  'got_mapa', 'got_cana', 'got_vuelo', 'got_guantes', 'got_farol', 'got_cana2', 'got_cana3', 'got_machete', 'got_soga', 'got_canoa', 'pp_clear', 'gift_ros', 'gift_pir', 'gift_pal', 'gift_min', 'gift_dur',
  'rival5', 'rival6', 'rival7', 'rival_bosque', 'torre_clear', 'represa_clear', 'anglo_pp', 'anglo_clear', 'elite1', 'elite2', 'elite3', 'elite4',
  'obs_clear', 'obs_log', 'got_bici', 'ciclo_done', 'got_ticket', 'ferry_done', 'marta_help', 'marta_lost', 'parrilla_clear', 'aduana_clear', 'radio_clear', 'muelle_clear', 'refineria_clear', 'ferry_bio', 'gift_tac', 'gift_riv', 'gift_sal', 'gift_pay', 'gift_frb',
  'got_huevo', 'huevo_nacio', 'got_medidor', 'tw_e1', 'tw_e2', 'tw_e3',
]);
const FLAG_PATTERN = /^(tr|it|v|cl|rq|rf|ev|rm[1-9]|rmc|open)_[a-z0-9_]{1,40}$/;

const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

export function validateCreature(c, errors, where) {
  const e = (m) => errors.push(`${where}: ${m}`);
  if (!c || typeof c !== 'object') return e('no es un objeto'), null;
  const sp = SPECIES[c.species];
  if (!sp) return e(`especie desconocida "${c.species}"`), null;
  if (!isInt(c.level, 1, MAX_LEVEL)) e('nivel fuera de rango');
  if (c.level < MIN_LEVEL[c.species]) e(`${sp.name} no puede existir con nivel ${c.level}`);
  const lo = expForLevel(c.level);
  const hi = c.level >= MAX_LEVEL ? lo : expForLevel(c.level + 1) - 1;
  if (!isInt(c.exp, lo, hi)) e('EXP no coincide con el nivel');
  if (!Array.isArray(c.ivs) || c.ivs.length !== 6 || !c.ivs.every((v) => isInt(v, 0, 15))) e('IVs inválidos');
  if (c.nature != null && !NATURES[c.nature]) e('naturaleza inválida');
  if (!STATUSES.has(c.status ?? null)) e('estado inválido');
  if (!Array.isArray(c.moves) || c.moves.length < 1 || c.moves.length > 4) e('cantidad de movimientos inválida');
  else {
    const legal = legalMoves(c.species, c.level);
    const seen = new Set();
    for (const m of c.moves) {
      if (!MOVES[m?.id]) { e(`movimiento desconocido "${m?.id}"`); continue; }
      if (!legal.has(m.id)) e(`${sp.name} no puede saber ${MOVES[m.id].name} al nivel ${c.level}`);
      if (seen.has(m.id)) e('movimiento repetido');
      seen.add(m.id);
      if (!isInt(m.pp, 0, MOVES[m.id].pp)) e(`PP inválidos en ${MOVES[m.id].name}`);
    }
  }
  if (typeof c.uid !== 'string' || c.uid.length > 40) e('uid inválido');
  if (errors.length) return null;
  const max = calcStats(c).hp;
  if (!isInt(c.hp, 0, max)) e('PS fuera de rango');
  return {
    uid: c.uid,
    species: c.species,
    nickname: c.nickname ? sanitizeName(c.nickname, null) : null,
    level: c.level,
    exp: c.exp,
    ivs: [...c.ivs],
    ...(c.nature ? { nature: c.nature } : {}),
    hp: c.hp,
    status: c.status ?? null,
    moves: c.moves.map((m) => ({ id: m.id, pp: m.pp })),
    ot: Number.isInteger(c.ot) ? c.ot : null,
    held: typeof c.held === 'string' && ITEMS[c.held]?.pocket === 'held' ? c.held : null,
    ...(c.shiny === true ? { shiny: true } : {}),
  };
}

/** Returns { ok, errors, data } where data is a rebuilt clean copy. */
export function validateSave(d: any) {
  const errors: string[] = [];
  const e = (m) => errors.push(m);
  if (!d || typeof d !== 'object') return { ok: false, errors: ['datos vacíos'] };
  if (d.version !== 1) e('versión de partida desconocida');
  const p = d.player ?? {};
  if (!LOOKS[p.look] || !String(p.look).startsWith('player_')) e('apariencia inválida');
  if (!isInt(p.id, 10000, 99999)) e('ID de entrenador inválido');
  if (!isInt(p.money, 0, MAX_MONEY)) e('dinero fuera de rango');
  const st = d.stats ?? {};
  for (const k of ['playtime', 'steps', 'battlesWon', 'moneyEarned', 'moneySpent', 'caught']) if (!(Number.isFinite(st[k]) && st[k] >= 0)) e(`estadística "${k}" inválida`);
  // Money ledger: you can't hold more than you started with + earned - spent.
  if (p.money > 3000 + (st.moneyEarned ?? 0) - (st.moneySpent ?? 0)) e('el dinero no cuadra con lo ganado y gastado');
  if ((st.moneyEarned ?? 0) > ((st.battlesWon ?? 0) + 2) * 13000) e('dinero ganado imposible para las batallas jugadas');

  // Flags
  const flags: Record<string, any> = {};
  for (const [k, v] of Object.entries(d.flags ?? {})) {
    if (v !== true) continue;
    if (!STORY_FLAGS.has(k) && !FLAG_PATTERN.test(k)) { e(`marca desconocida "${k}"`); continue; }
    flags[k] = true;
  }
  // Story order: every medal needs the previous one, and each PP hideout needs its medal.
  for (let i = 2; i <= 12; i++) if (flags[`badge${i}`] && !flags[`badge${i - 1}`]) e('medallas fuera de orden');
  const needs = [
    ['represa_clear', badgeOf('fraybentos'), 'la Represa'],
    ['torre_clear', badgeOf('salto'), 'la Torre de Niebla'],
    ['quebrada_clear', badgeOf('quebrada'), 'la Quebrada de los Cuervos'],
    ['cabo_clear', badgeOf('quebrada'), 'el faro de Cabo Polonio'],
    ['obs_clear', 'quebrada_clear', 'el Observatorio'],
    ['got_pluma', 'quebrada_clear', 'la Pluma Azul'],
    ['pp_clear', badgeOf('punta'), 'la fábrica de Minas'],
    ['anglo_clear', 'badge12', 'Dr. Díaz'],
  ];
  for (const [flag, req, what] of needs) if (flags[flag] && !flags[req]) e(`${what} no pudo haberse completado`);
  if (flags.pp_clear && !flags.quebrada_clear) e('la fábrica de Minas no pudo haberse completado');
  if (flags.anglo_clear && !flags.pp_clear) e('Dr. Díaz no pudo haberse vencido antes que Garúa');
  for (let i = 2; i <= 4; i++) if (flags[`elite${i}`] && !flags[`elite${i - 1}`]) e('Alto Mando fuera de orden');
  if (flags.elite1 && !(flags.badge12 && flags.anglo_clear)) e('Alto Mando sin las doce medallas');
  if (flags.champion && !(flags.badge12 && flags.anglo_clear && flags.elite4 && flags.rival4)) e('campeón sin completar la Liga');
  for (const k of Object.keys(flags)) if (k.startsWith('rmc_') && !flags.champion) e('revancha de campeón sin completar la Liga');
  const copaWins = d.copaWins === undefined ? 0 : d.copaWins;
  if (!isInt(copaWins, 0, 1e6)) e('copas inválidas');
  else if (copaWins > 0 && !flags.champion) e('Copa Centenario sin completar la Liga');

  // Position
  const pos = d.pos ?? {};
  const map = MAPS[pos.map];
  if (!map) e('mapa desconocido');
  else if (!isInt(pos.x, 0, map.tiles[0].length - 1) || !isInt(pos.y, 0, map.tiles.length - 1)) e('posición fuera del mapa');
  if (!['up', 'down', 'left', 'right'].includes(pos.dir)) e('dirección inválida');
  const lh = d.lastHeal ?? {};
  if (!MAPS[lh.map]) e('punto de cura inválido');

  // Creatures
  const party = [];
  const box = [];
  if (!Array.isArray(d.party) || d.party.length > PARTY_MAX) e('equipo inválido');
  else d.party.forEach((c, i) => { const v = validateCreature(c, errors, `Equipo #${i + 1}`); if (v) party.push(v); });
  if (!Array.isArray(d.box) || d.box.length > 500) e('caja inválida');
  else d.box.forEach((c, i) => { const v = validateCreature(c, errors, `Caja #${i + 1}`); if (v) box.push(v); });
  const all = [...party, ...box];
  if (flags.has_starter && party.length === 0) e('equipo vacío');
  const uids = new Set(all.map((c) => c.uid));
  if (uids.size !== all.length) e('criaturas duplicadas');
  // Starters cannot be found in the wild: at most one line, matching the choice.
  const starterLines = all.filter((c) => Object.values(LINES).flat().includes(c.species));
  const chosen = STARTERS.find((s) => flags[`starter_${s}`]);
  if (starterLines.length > 1) e('más de un inicial');
  if (starterLines.length === 1 && (!chosen || !LINES[chosen].includes(starterLines[0].species))) e('inicial no coincide con el elegido');
  // Legendaries: at most one each. Some are caught during the journey with their own mini story (Ballenaplata in
  // Isla Gorriti, Soldemayo on the Piedra Alta, Yaguareté in the sierras of Minas, Ombú in Sarandí Grande); the rest after the Liga.
  const journey = new Set(['ballenaplata', 'soldemayo', 'yaguarete', 'ombu']);
  for (const leg of ['pamperon', 'ballenaplata', 'soldemayo', 'yaguarete', 'ombu']) {
    const n = all.filter((c) => c.species === leg).length;
    const ok = flags[`caught_${leg}`] && (journey.has(leg) || flags.champion);
    if (n > 1 || (n === 1 && !ok)) e(`${SPECIES[leg].name} no se pudo haber atrapado`);
  }

  // Bag
  const bag: Record<string, any> = {};
  for (const [k, q] of Object.entries(d.bag ?? {})) {
    const it = ITEMS[k];
    if (!it) { e(`objeto desconocido "${k}"`); continue; }
    const max = isKeyItem(k) ? 1 : k === 'ficha' ? MAX_FICHAS : MAX_STACK;
    if (!isInt(q, 1, max)) { e(`cantidad inválida de ${it.name}`); continue; }
    bag[k] = q;
  }
  if (bag.pluma_azul && !flags.got_pluma) e('Pluma Azul sin haberla recibido');
  if (bag.lampara && !(flags.cabo_clear && !flags.lamp_returned)) e('Lámpara del Faro imposible');
  if (bag.esfera_celeste) e('Pokeball Celeste no se puede obtener');
  if (bag.mapa_uruguay && !flags.got_mapa) e('Mapa de Uruguay sin haberlo recibido');
  if (bag.cana_pescar && !flags.got_cana) e('Caña Vieja sin haberla recibido');
  if (bag.cana_buena && !flags.got_cana2) e('Caña Buena sin haberla recibido');
  if (bag.cana_super && !flags.got_cana3) e('Súper Caña sin haberla recibido');
  if (bag.carta_tabarez && !(flags.got_carta && !flags.dex)) e('Carta de Tabárez imposible');
  if (bag.machete && !flags.got_machete) e('Machete sin haberlo recibido');
  if (bag.soga && !flags.got_soga) e('Soga sin haberla recibido');
  if (bag.ticket_ferry && !(flags.got_ticket && !flags.ferry_done)) e('Ticket del Buquebus imposible');
  if (flags.ferry_done && !flags.got_ticket) e('el Buquebus no pudo haber zarpado');
  if (flags.got_machete && !flags.ferry_done) e('el Machete lo entrega el capitán del Buquebus');
  if (bag.bici && !flags.got_bici) e('Bicicleta sin haberla recibido');
  if (bag.guantes && !flags.got_guantes) e('Guantes sin haberlos recibido');
  if (bag.farol && !flags.got_farol) e('Farol sin haberlo recibido');
  if (bag.medidor_niebla && !flags.got_medidor) e('Medidor de Niebla sin haberlo recibido');
  if (flags.got_medidor && !flags.anglo_pp) e('el Medidor de Niebla lo entrega Tabárez en el Anglo');
  if (bag.canoa && !flags.got_canoa) e('Canoa sin haberla recibido');
  const validSafari = !!(d.safari && Number.isFinite(d.safari.until) && d.safari.until <= Date.now() + 30 * 60000);
  if (!validSafari) { delete bag.safari_ball; delete bag.cebo; }
  if (bag.silbato && !flags.got_vuelo) e('Silbato del Hornero sin haberlo recibido');
  if (bag.huevo && !(flags.got_huevo && !flags.huevo_nacio)) e('Huevo imposible');
  if (flags.got_huevo && !flags.badge1) e('el Huevo se entrega después de la primera medalla');
  if (flags.huevo_nacio && !flags.got_huevo) e('el Huevo no pudo haber nacido');

  // Dex
  const seen = (d.dex?.seen ?? []).filter((k) => SPECIES[k]);
  const caught = (d.dex?.caught ?? []).filter((k) => SPECIES[k]);
  if (seen.length !== (d.dex?.seen ?? []).length || caught.length !== (d.dex?.caught ?? []).length) e('PokeDex con especies desconocidas');
  if (!caught.every((k) => seen.includes(k))) e('PokeDex inconsistente');
  for (const c of all) if (!caught.includes(c.species)) e(`${SPECIES[c.species].name} no figura como atrapado en la PokeDex`);

  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    errors,
    data: {
      version: 1,
      player: { name: sanitizeName(p.name), look: p.look, id: p.id, money: p.money },
      rivalName: d.rivalName === 'Facu' ? 'Paolo' : sanitizeName(d.rivalName, 'Paolo'),
      pos: { map: pos.map, x: pos.x, y: pos.y, dir: pos.dir },
      party,
      box,
      bag,
      flags,
      dex: { seen: [...new Set(seen)], caught: [...new Set(caught)] },
      clock: Number.isFinite(d.clock) && d.clock >= 0 && d.clock < 1e9 ? d.clock : 8 * 60,
      stats: { playtime: st.playtime, steps: st.steps, battlesWon: st.battlesWon, moneyEarned: st.moneyEarned, moneySpent: st.moneySpent, caught: st.caught },
      lastHeal: { map: lh.map, x: lh.x | 0, y: lh.y | 0 },
      checkpoint: d.checkpoint && MAPS[d.checkpoint.map] && isInt(d.checkpoint.x, 0, MAPS[d.checkpoint.map].tiles[0].length - 1) && isInt(d.checkpoint.y, 0, MAPS[d.checkpoint.map].tiles.length - 1) ? { map: d.checkpoint.map, x: d.checkpoint.x, y: d.checkpoint.y } : null,
      repel: isInt(d.repel, 0, 250) ? d.repel : 0,
      // Cuerda huida: an open-world spot inside the map, else dropped (the rope then leaves buildings by their door only)
      escape: d.escape && MAPS[d.escape.map] && !MAPS[d.escape.map].indoor && isInt(d.escape.x, 0, MAPS[d.escape.map].tiles[0].length - 1) && isInt(d.escape.y, 0, MAPS[d.escape.map].tiles.length - 1) ? { map: d.escape.map, x: d.escape.x, y: d.escape.y, dir: ['up', 'down', 'left', 'right'].includes(d.escape.dir) ? d.escape.dir : 'down' } : null,
      safari: validSafari ? { until: Math.floor(d.safari.until), ...(d.safari.contest ? { contest: true } : {}) } : null,
      contest: d.contest && Array.isArray(d.contest.uids) ? { uids: d.contest.uids.filter((u, k, a) => box.some((c) => c.uid === u) && a.indexOf(u) === k), ...(d.contest.fish ? { fish: true, until: Number.isFinite(d.contest.until) ? Math.floor(d.contest.until) : 0 } : {}) } : null,
      fiesta: d.fiesta && Number.isFinite(d.fiesta.t0) && d.fiesta.t0 >= 0 && d.fiesta.t0 <= st.playtime ? { t0: d.fiesta.t0 } : null,
      copaWins: isInt(copaWins, 0, 1e6) ? copaWins : 0,
      daycare: d.daycare && box.some((c) => c.uid === d.daycare.uid) && isInt(d.daycare.steps, 0, st.steps) ? { uid: d.daycare.uid, steps: d.daycare.steps } : null,
      // Egg: counts steps from when it was received. A bag egg without a valid counter starts counting now.
      egg: bag.huevo ? { steps: isInt(d.egg?.steps, 0, st.steps) ? d.egg.steps : st.steps } : null,
      criadero: Array.isArray(d.criadero) ? d.criadero.filter((e, k, a) => e && box.some((c) => c.uid === e.uid) && isInt(e.steps, 0, st.steps) && a.findIndex((x) => x?.uid === e.uid) === k).slice(0, 3).map((e) => ({ uid: e.uid, steps: e.steps })) : [],
      created: Number.isFinite(d.created) ? d.created : Date.now(),
      saveCount: isInt(d.saveCount, 0, 1e7) ? d.saveCount : 0,
      battleLog: Array.isArray(d.battleLog) ? d.battleLog.slice(-20) : [],
    },
  };
}
