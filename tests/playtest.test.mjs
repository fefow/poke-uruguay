import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { MAPS, OUTDOOR, INTERIOR } from '../src/data/maps.ts';
import { STOPS, GYM_STOPS, CHAIN, openFlag, gymAce } from '../src/data/route.ts';
import { LEADERS, ELITES, CHAMPION, rivalTeamFor, CHAMPION_REMATCH_TEAMS, COPA_BRACKETS } from '../src/data/story.ts';
import { MINI_STORIES } from '../src/data/mini-stories.ts';
import { FAVORS } from '../src/data/favors.ts';
import { LEYENDAS } from '../src/data/leyendas.ts';
import { SPECIES, MIN_LEVEL } from '../src/data/species.ts';
import { EGG } from '../src/data/egg.ts';
import { TILE_INFO, collAt } from '../src/gfx/tiles.ts';
import { validateSave } from '../src/save/validate.ts';
import { newState, setState, addItem, removeItem, markCaught, setFlag, earn } from '../src/game/state.ts';
import { createCreature, expForLevel } from '../src/game/creature.ts';
import { BattleEngine } from '../src/game/battle-engine.ts';
import { MOVES } from '../src/data/moves.ts';
import { effectiveness } from '../src/data/types.ts';
import { Rng } from '../src/core/rng.ts';

const SOLID = new Set(Object.entries(TILE_INFO).filter(([, v]) => v.solid).map(([k]) => k));
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function bfsOutdoor(m, starts, flags, { allow = new Set(), ignoreBlockers = false } = {}) {
  const blocked = new Set();
  for (const n of m.npcs ?? []) {
    if (n.look === null || n.arrive || n.wander || n.patrol) continue;
    if (n.cond && !n.cond(flags)) continue;
    if (n.gate && n.trainer && flags[`tr_${n.trainer.id}`]) continue;
    if (ignoreBlockers && n.blocker) continue;
    blocked.add(`${n.x},${n.y}`);
  }
  const walk = (x, y) => {
    const t = m.tiles[y]?.[x];
    if (t == null || blocked.has(`${x},${y}`)) return false;
    const c = collAt(m, x, y);
    if (c === true) return false;
    if (c === false) return true;
    return !SOLID.has(t) || allow.has(t);
  };
  const seen = new Set();
  const q = [];
  for (const [sx, sy] of starts) {
    if (walk(sx, sy) && !seen.has(`${sx},${sy}`)) {
      seen.add(`${sx},${sy}`);
      q.push([sx, sy]);
    }
  }
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of D4) {
      const nx = x + dx, ny = y + dy;
      if (m.tiles[ny]?.[nx] === 'λ' && dy === 1 && walk(nx, ny + 1)) {
        const lk = `${nx},${ny + 1}`;
        if (!seen.has(lk)) { seen.add(lk); q.push([nx, ny + 1]); }
        continue;
      }
      if (walk(nx, ny)) {
        const k = `${nx},${ny}`;
        if (!seen.has(k)) { seen.add(k); q.push([nx, ny]); }
      }
    }
  }
  return seen;
}

function edgeCells(m, side) {
  const h = m.tiles.length, w = m.tiles[0].length;
  if (side === 'e') return m.tiles.map((_, y) => [w - 1, y]);
  if (side === 'w') return m.tiles.map((_, y) => [0, y]);
  if (side === 'n') return [...m.tiles[0]].map((_, x) => [x, 0]);
  return [...m.tiles[h - 1]].map((_, x) => [x, h - 1]);
}

function doorPos(m, target) {
  const idx = (m.doors ?? []).findIndex((d) => (typeof d === 'string' ? d : d.to) === target);
  if (idx < 0) return null;
  let n = 0;
  for (let y = 0; y < m.tiles.length; y++) {
    for (let x = 0; x < m.tiles[y].length; x++) {
      if (m.tiles[y][x] === 'D' && n++ === idx) return [x, y];
    }
  }
  return null;
}

function bfsIndoor(m, starts, flags) {
  const blocked = new Set();
  for (const n of m.npcs ?? []) {
    if (n.look === null || n.arrive || n.wander || n.patrol) continue;
    if (n.cond && !n.cond(flags)) continue;
    if (n.gate && n.trainer && flags[`tr_${n.trainer.id}`]) continue;
    blocked.add(`${n.x},${n.y}`);
  }
  const walk = (x, y) => {
    const t = m.tiles[y]?.[x];
    if (t == null || blocked.has(`${x},${y}`)) return false;
    return t === 'm' || !SOLID.has(t);
  };
  const seen = new Set();
  const q = [];
  for (const [sx, sy] of starts) {
    if (walk(sx, sy)) { seen.add(`${sx},${sy}`); q.push([sx, sy]); }
  }
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of D4) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (!seen.has(k) && walk(nx, ny)) { seen.add(k); q.push([nx, ny]); }
    }
  }
  return seen;
}

test('playtest ruta completa: todas las ciudades (Carmelo + 19 destinos), localidades, misiones, Liga y Cardenal Azul sin bloqueos', () => {
  const cities = STOPS.filter((s) => s.kind === 'city');
  const locs = STOPS.filter((s) => s.kind === 'loc');
  assert.equal(cities.length, 20, 'hay 20 ciudades (Carmelo + 19 destinos)');
  assert.equal(locs.length, 18, 'hay 18 localidades');
  assert.equal(GYM_STOPS.length, 12, 'hay 12 gimnasios');

  // Verify Colonia has no overlapping obrero blocker on gate_colonia
  const colGateNpcs = OUTDOOR.colonia.npcs.filter((n) => n.x === 43 && n.y === 16);
  assert.equal(colGateNpcs.length, 1, 'Colonia (43,16) tiene un solo NPC (gate_colonia)');
  assert.equal(colGateNpcs[0].script, 'town_gate');

  // Verify world.ts supports warp.req and Silbato del Hornero flying back to Carmelo ('lab') + Policlínicas
  const worldSrc = readFileSync('src/game/world.ts', 'utf8');
  assert.match(worldSrc, /if\s*\(warp\.req\s*&&\s*!req\(warp\.req\)\)/, 'world.ts debe verificar warp.req');
  assert.match(worldSrc, /doorFront\(m,\s*'lab'\)/, 'flyPoints() debe incluir el laboratorio de Carmelo');
  for (const c of cities) {
    const m = OUTDOOR[c.id];
    const poliDoor = (m.doors ?? []).map((d) => (typeof d === 'string' ? d : d.to)).find((to) => /^poli_/.test(to));
    const target = poliDoor ?? (c.id === 'carmelo' ? 'lab' : null);
    if (!target) continue;
    const dp = doorPos(m, target);
    assert.ok(dp, `${c.id}: falta puerta de vuelo (${target})`);
    const t = m.tiles[dp[1] + 1]?.[dp[0]];
    assert.ok(t != null && !SOLID.has(t), `${c.id}: casilla de vuelo (${dp[0]},${dp[1] + 1}) bloqueada por '${t}'`);
  }

  // Simulate full progression flags step by step along CHAIN
  const flags = {};
  const checkReach = (mapId, seen, x, y, what) => {
    assert.ok(D4.some(([dx, dy]) => seen.has(`${x + dx},${y + dy}`)) || seen.has(`${x},${y}`), `${mapId}: ${what} inaccesible en (${x},${y})`);
  };

  for (let i = 0; i < CHAIN.length; i++) {
    const id = CHAIN[i];
    const m = OUTDOOR[id];
    const prevId = i > 0 ? CHAIN[i - 1] : null;
    const nextId = i < CHAIN.length - 1 ? CHAIN[i + 1] : null;

    const allow = new Set();
    if (flags.ferry_done && flags.badge3) allow.add('%');
    if (flags.got_canoa && flags.badge5) allow.add('~');
    if (flags.got_guantes && flags.badge6) allow.add('\\');
    if (flags.got_soga) allow.add('Ϡ');

    let starts;
    if (id === 'carmelo') {
      const df = doorPos(m, 'casa_jugador');
      starts = [[df[0], df[1] + 1]];
    } else if (id === 'ciclovia') {
      starts = m.warps.filter((w) => w.to === 'control_ciclovia').map((w) => [w.x, w.y]); // ridden in from the control
    } else {
      const inSide = Object.entries(m.exits).find(([, e]) => e.to === prevId)[0];
      starts = edgeCells(m, inSide);
    }

    // Unlock route-local story puzzles/gates that clear during this map
    for (const n of m.npcs ?? []) {
      if (n.trainer) flags[`tr_${n.trainer.id}`] = true;
      if (n.doneFlag) flags[n.doneFlag] = true;
    }

    if (id === 'carmelo') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const labD = doorPos(m, 'lab');
      assert.ok(seen.has(`${labD[0]},${labD[1] + 1}`), 'Carmelo: puerta del laboratorio alcanzable');
      assert.ok(!SOLID.has(m.tiles[labD[1] + 1][labD[0]]), 'Carmelo: punto de vuelo caminable');
      flags.has_starter = true;
      flags.met_prof = true;
      flags.starter_ceibito = true;
      flags.starter_key = true;
      flags.rival1 = true;
    }

    if (id === 'colonia') {
      const seenBefore = bfsOutdoor(m, starts, flags, { allow });
      const shopD = doorPos(m, 'shop_colonia');
      assert.ok(seenBefore.has(`${shopD[0]},${shopD[1] + 1}`), 'Colonia: almacén alcanzable');
      const gate = m.npcs.find((n) => n.script === 'town_gate');
      checkReach(id, seenBefore, gate.x, gate.y, 'gate_colonia');
      flags.got_carta = true;
      flags.dex = true;
      flags.open_colonia = true;
    }

    if (id === 'sanjose') {
      const seenBefore = bfsOutdoor(m, starts, flags, { allow });
      const gate = m.npcs.find((n) => n.script === 'town_gate');
      checkReach(id, seenBefore, gate.x, gate.y, 'gate_sanjose');
      flags.open_sanjose = true;
    }

    if (id === 'trinidad') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const gd = doorPos(m, 'gym_trinidad');
      assert.ok(seen.has(`${gd[0]},${gd[1] + 1}`), 'Trinidad: gimnasio alcanzable');
      flags.badge1 = true;
      flags.open_trinidad = true;
      flags.got_huevo = true;
    }

    if (id === 'palmitas') {
      flags.marta_help = true;
    }

    if (id === 'mercedes') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const gd = doorPos(m, 'gym_mercedes');
      assert.ok(seen.has(`${gd[0]},${gd[1] + 1}`), 'Mercedes: gimnasio alcanzable');
      const d = m.doors.find((x) => (typeof x === 'object' ? x.to : x) === 'gym_mercedes');
      assert.ok(flags[d.req], 'Mercedes: gym_mercedes desbloqueado tras marta_help');
      flags.badge2 = true;
      flags.open_mercedes = true;
    }

    if (id === 'fraybentos') {
      const seen0 = bfsOutdoor(m, starts, flags, { allow });
      const gd = doorPos(m, 'gym_frb');
      const ad = doorPos(m, 'anglo_1');
      assert.ok(seen0.has(`${gd[0]},${gd[1] + 1}`), 'Fray Bentos: gimnasio alcanzable');
      assert.ok(seen0.has(`${ad[0]},${ad[1] + 1}`), 'Fray Bentos: Anglo alcanzable');
      flags.badge3 = true;
      flags.open_fraybentos = true;
      flags.anglo_pp = true;
      flags.got_medidor = true;
      flags.got_ticket = true;
      const seenPier = bfsOutdoor(m, starts, flags, { allow });
      checkReach(id, seenPier, 3, 27, 'Buquebus warp');
      flags.rival3 = true;
      flags.ferry_done = true;
      flags.got_machete = true;
      allow.add('%');
    }

    if (id === 'paysandu') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const boss = m.npcs.find((n) => n.script === 'event_boss');
      checkReach(id, seen, boss.x, boss.y, 'Contramaestre Vidal');
      flags.muelle_clear = true;
      flags.open_paysandu = true;
    }

    if (id === 'guichon') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const q = m.npcs.find((n) => n.script === 'ms_step');
      assert.ok(q, 'Guichón: Quiroga presente');
      checkReach(id, seen, q.x, q.y, 'Quiroga');
    }

    if (id === 'ruta3') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const item = m.npcs.find((n) => n.script === 'ms_step');
      assert.ok(item, 'Ruta 3: cuaderno de Quiroga presente');
      checkReach(id, seen, item.x, item.y, 'cuaderno de Quiroga');
      flags.ev_ms_quiroga_3 = true;
    }

    if (id === 'salto') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const gd = doorPos(m, 'gym_sal');
      const rd = doorPos(m, 'radio_sal');
      assert.ok(seen.has(`${gd[0]},${gd[1] + 1}`), 'Salto: gimnasio alcanzable');
      assert.ok(seen.has(`${rd[0]},${rd[1] + 1}`), 'Salto: radio alcanzable');
      const repSide = Object.entries(m.exits).find(([, e]) => e.to === 'represa_ext')[0];
      assert.ok(edgeCells(m, repSide).some(([x, y]) => seen.has(`${x},${y}`)), 'Salto: salida a Represa alcanzable');
      flags.radio_clear = true;
      flags.represa_clear = true;
      flags.badge4 = true;
      flags.open_salto = true;
    }

    if (id === 'artigas') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const td = doorPos(m, 'torre_1');
      const ca = doorPos(m, 'casa_artigas');
      assert.ok(seen.has(`${td[0]},${td[1] + 1}`), 'Artigas: Torre de Niebla alcanzable');
      assert.ok(seen.has(`${ca[0]},${ca[1] + 1}`), 'Artigas: casa del pescador (Canoa) alcanzable');
      const gate = m.npcs.find((n) => n.script === 'town_gate');
      checkReach(id, seen, gate.x, gate.y, 'gate_artigas');
      flags.tw_e1 = flags.tw_e2 = flags.tw_e3 = true;
      flags.torre_clear = true;
      flags.open_artigas = true;
      flags.got_canoa = true;
    }

    if (id === 'rivera') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const gd = doorPos(m, 'gym_riv');
      const ad = doorPos(m, 'aduana_riv');
      assert.ok(seen.has(`${gd[0]},${gd[1] + 1}`), 'Rivera: gimnasio alcanzable');
      assert.ok(seen.has(`${ad[0]},${ad[1] + 1}`), 'Rivera: Aduana alcanzable');
      flags.aduana_clear = true;
      flags.badge5 = true;
      flags.open_rivera = true;
      allow.add('~');
    }

    if (id === 'tacuarembo') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const gd = doorPos(m, 'gym_tac');
      const boss = m.npcs.find((n) => n.id === 'boss_parrilla');
      const cd = doorPos(m, 'casa_tac');
      assert.ok(seen.has(`${gd[0]},${gd[1] + 1}`), 'Tacuarembó: gimnasio alcanzable');
      assert.ok(boss, 'Tacuarembó: Capataz Rondeau presente en la Criolla');
      checkReach(id, seen, boss.x, boss.y, 'Capataz Rondeau en la Criolla');
      for (const gid of ['pa_g1', 'pa_g2', 'pa_g3', 'pa_g4']) {
        const g = m.npcs.find((n) => n.trainer?.id === gid);
        assert.ok(g, `Tacuarembó: entrenador PP ${gid} en la Criolla`);
        checkReach(id, seen, g.x, g.y, `entrenador ${gid} en la Criolla`);
      }
      assert.ok(seen.has(`${cd[0]},${cd[1] + 1}`), 'Tacuarembó: casa del domador alcanzable');
      flags.parrilla_clear = true;
      flags.ev_cr_d1 = true;
      flags.ev_cr_d2 = true;
      flags.ev_cr_d3 = true;
      flags.ev_cr_torta = true;
      flags.it_criolla_mate = true;
      flags.got_bici = true;
      flags.badge6 = true;
      flags.open_tacuarembo = true;
    }

    if (id === 'r_tupambae_melo') {
      // Potro must be reachable from Tupambaé WITHOUT guantes
      const seenNoStr = bfsOutdoor(m, starts, flags, { allow: new Set(['%', '~', 'Ϡ']) });
      const potro = m.npcs.find((n) => n.id === 'ms_potro_potro');
      assert.ok(potro, 'r_tupambae_melo: potro del domador presente');
      checkReach(id, seenNoStr, potro.x, potro.y, 'potro del domador sin Guantes');
      flags.got_guantes = true;
      allow.add('\\');
    }

    if (id === 'melo') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const ad = doorPos(m, 'anima_1');
      assert.ok(seen.has(`${ad[0]},${ad[1] + 1}`), 'Melo: Torre de las Ánimas alcanzable');
      const gate = m.npcs.find((n) => n.script === 'town_gate');
      checkReach(id, seen, gate.x, gate.y, 'gate_melo');
      flags.anima_clear = true;
      flags.open_melo = true;
    }

    if (id === 'quebrada') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const gd = doorPos(m, 'gym_tyt');
      assert.ok(seen.has(`${gd[0]},${gd[1] + 1}`), 'Treinta y Tres: gimnasio alcanzable');
      flags.badge7 = true;
      flags.open_quebrada = true;
      const seenQ = bfsOutdoor(m, starts, flags, { allow });
      const qSide = Object.entries(m.exits).find(([, e]) => e.to === 'quebrada_cuervos')[0];
      assert.ok(edgeCells(m, qSide).some(([x, y]) => seenQ.has(`${x},${y}`)), 'Treinta y Tres: entrada a Quebrada de los Cuervos alcanzable tras Medalla 7');
      const qc = OUTDOOR.quebrada_cuervos;
      const qcIn = Object.entries(qc.exits).find(([, e]) => e.to === 'quebrada')[0];
      const seenQc = bfsOutdoor(qc, edgeCells(qc, qcIn), flags, { allow });
      const brumario = qc.npcs.find((n) => n.id === 'brumario');
      checkReach('quebrada_cuervos', seenQc, brumario.x, brumario.y, 'Brumario');
      flags.quebrada_clear = true;
      flags.got_pluma = true;
    }

    if (id === 'rocha') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const gate = m.npcs.find((n) => n.script === 'town_gate');
      checkReach(id, seen, gate.x, gate.y, 'gate_rocha');
      flags.open_rocha = true;
    }

    if (id === 'paloma') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const caboSide = Object.entries(m.exits).find(([, e]) => e.to === 'cabo')[0];
      assert.ok(edgeCells(m, caboSide).some(([x, y]) => seen.has(`${x},${y}`)), 'La Paloma: salida a Cabo Polonio alcanzable');
      const cabo = OUTDOOR.cabo;
      const seenCabo = bfsOutdoor(cabo, edgeCells(cabo, 'w'), flags, { allow });
      assert.ok(seenCabo.has('9,5'), 'Cabo Polonio: entrada del faro alcanzable');
      flags.cabo_clear = true;
      flags.lamp_returned = true;
      flags.got_farol = true;
    }

    if (id === 'punta') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const gd = doorPos(m, 'gym_pde');
      assert.ok(seen.has(`${gd[0]},${gd[1] + 1}`), 'Maldonado: gimnasio alcanzable');
      // «El canto de Gorriti»: Canal de Gorriti -> Isla Gorriti -> Ballenaplata Nv 50
      const gor = OUTDOOR.gorriti;
      const hidro = gor.npcs.find((n) => n.id === 'ms_ballena_biologa');
      assert.ok(hidro, 'gorriti: Bióloga Inés presente');
      const seenGor = bfsOutdoor(gor, [[32, 32]], flags, { allow });
      checkReach('gorriti', seenGor, hidro.x, hidro.y, 'Bióloga Inés');
      flags.ev_ms_ballena_1 = flags.ev_ms_ballena_2 = flags.ev_ms_ballena_pp = flags.ev_ms_ballena_3 = true;
      assert.ok(gor.legend.cond(flags), 'Ballenaplata aparece tras «El canto de Gorriti» sin esperar Liga');
      assert.equal(gor.tiles[gor.legend.y][gor.legend.x], '~', 'Ballenaplata sobre el agua');
      const seenGorAfter = bfsOutdoor(gor, [[32, 32]], flags, { allow });
      checkReach('gorriti', seenGorAfter, gor.legend.x, gor.legend.y, 'Ballenaplata');
      flags.caught_ballenaplata = true;
      flags.badge8 = true;
      flags.open_punta = true;
    }

    if (id === 'piriapolis') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const od = doorPos(m, 'obs_1');
      assert.ok(seen.has(`${od[0]},${od[1] + 1}`), 'Piriápolis: Observatorio alcanzable');
      flags.obs_clear = true;
      flags.obs_log = true;
    }

    if (id === 'minas') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const pd = doorPos(m, 'pp_1');
      assert.ok(seen.has(`${pd[0]},${pd[1] + 1}`), 'Minas: Fábrica del PP alcanzable');
      // «Las huellas de la sierra»: Yaguareté Nv 50
      flags.ev_ms_yaguarete_1 = flags.ev_ms_yaguarete_2 = flags.ev_ms_yaguarete_3 = flags.ev_ms_yaguarete_4 = true;
      assert.ok(m.legend.cond(flags), 'Yaguareté aparece tras «Las huellas de la sierra»');
      const seenYag = bfsOutdoor(m, starts, flags, { allow });
      checkReach('minas', seenYag, m.legend.x, m.legend.y, 'Yaguareté');
      flags.caught_yaguarete = true;
      flags.pp_clear = true;
      flags.open_minas = true;
    }

    if (id === 'florida') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const gd = doorPos(m, 'gym_florida');
      assert.ok(seen.has(`${gd[0]},${gd[1] + 1}`), 'Florida: gimnasio alcanzable');
      // «El sol de Piedra Alta»: Soldemayo Nv 50
      flags.ev_ms_sol_1 = flags.ev_ms_sol_2 = flags.ev_ms_sol_3 = true;
      assert.ok(m.legend.cond(flags), 'Soldemayo aparece tras «El sol de Piedra Alta»');
      const seenSol = bfsOutdoor(m, starts, flags, { allow });
      checkReach('florida', seenSol, m.legend.x, m.legend.y, 'Soldemayo');
      flags.caught_soldemayo = true;
      flags.badge9 = true;
      flags.got_vuelo = true;
      flags.open_florida = true;
    }

    if (id === 'sarandi') {
      // «La sombra del ombú»: Ombú Nv 50
      flags.ev_ms_ombu_1 = flags.ev_ms_ombu_2 = flags.ev_ms_ombu_3 = true;
      assert.ok(m.legend.cond(flags), 'Ombú aparece tras «La sombra del ombú»');
      const seenOm = bfsOutdoor(m, starts, flags, { allow });
      checkReach('sarandi', seenOm, m.legend.x, m.legend.y, 'Ombú');
      flags.caught_ombu = true;
    }

    if (id === 'durazno') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const rd = doorPos(m, 'refineria_dur');
      const gd = doorPos(m, 'gym_dur');
      assert.ok(seen.has(`${rd[0]},${rd[1] + 1}`), 'Durazno: refinería alcanzable');
      assert.ok(seen.has(`${gd[0]},${gd[1] + 1}`), 'Durazno: gimnasio alcanzable');
      flags.refineria_clear = true;
      flags.badge10 = true;
      flags.open_durazno = true;
    }

    if (id === 'sanramon') {
      flags.ev_ms_vendimia_3 = true;
    }

    if (id === 'canelones') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const gd = doorPos(m, 'gym_canelones');
      assert.ok(seen.has(`${gd[0]},${gd[1] + 1}`), 'Canelones: gimnasio alcanzable');
      flags.badge11 = true;
      flags.open_canelones = true;
    }

    if (id === 'montevideo') {
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const gd = doorPos(m, 'gym_mvd');
      const sd = doorPos(m, 'sede_1');
      const ld = doorPos(m, 'liga_1');
      assert.ok(seen.has(`${gd[0]},${gd[1] + 1}`), 'Montevideo: Palacio de la Luz alcanzable');
      assert.ok(seen.has(`${sd[0]},${sd[1] + 1}`), 'Montevideo: Torre del puerto alcanzable');
      assert.ok(seen.has(`${ld[0]},${ld[1] + 1}`), 'Montevideo: Estadio Centenario alcanzable');
      flags.badge12 = true;
    }

    if (id === 'tacuarembo') {
      // the road on is the Ciclovía, through the police control's door (bike required)
      const seen = bfsOutdoor(m, starts, flags, { allow });
      const cd = doorPos(m, 'control_ciclovia');
      assert.ok(seen.has(`${cd[0]},${cd[1] + 1}`), 'Tacuarembó: control de la Ciclovía alcanzable');
      assert.ok(MAPS.control_ciclovia.warps.every((w) => w.to === 'ciclovia' && !!flags[w.req]), 'Tacuarembó: con la bici se entra a la Ciclovía');
      continue;
    }
    if (nextId) {
      const outEx = Object.entries(m.exits).find(([, e]) => e.to === nextId);
      assert.ok(outEx, `${id} no tiene salida hacia ${nextId}`);
      const [outSide, exObj] = outEx;
      if (exObj.req) {
        const ok = typeof exObj.req === 'string' ? !!flags[exObj.req] : !!exObj.req(flags);
        assert.ok(ok, `${id} -> ${nextId}: condición ${exObj.req} no quedó cumplida`);
      }
      const seenAfter = bfsOutdoor(m, starts, flags, { allow });
      const crossed = edgeCells(m, outSide).some(([x, y]) => seenAfter.has(`${x},${y}`));
      assert.ok(crossed, `${id} -> ${nextId}: no se puede cruzar por el borde '${outSide}' tras desbloquear la ciudad`);
    }
  }

  // Torre del puerto (Montevideo): cannot skip Bruma, Brumario or Garúa
  {
    const s1 = MAPS.sede_1;
    assert.equal(s1.warps[0].req, 'ev_sede_1');
    assert.ok(s1.triggers.some((t) => t.script === 'sede_f1' && t.y === 1 && t.w === s1.tiles[0].length));
    const seen1 = bfsIndoor(s1, [[7, 9], [8, 9]], flags);
    assert.ok(seen1.has('2,1'), 'sede_1: casilla frente a la escalera alcanzable');
    flags.ev_sede_1 = true;

    const s2 = MAPS.sede_2;
    assert.ok(s2.warps.every((w) => w.req === 'ev_sede_2'));
    assert.ok(s2.triggers.some((t) => t.script === 'sede_f2' && t.y === 1 && t.w === s2.tiles[0].length));
    const seen2 = bfsIndoor(s2, [[2, 8]], flags);
    assert.ok(seen2.has('8,1'), 'sede_2: casilla frente a escalera alcanzable');
    flags.ev_sede_2a = true;
    flags.ev_sede_2 = true;

    const s3 = MAPS.sede_3;
    assert.ok(s3.triggers.some((t) => t.script === 'calima' && t.y === 4 && t.w === s3.tiles[0].length));
    const seen3 = bfsIndoor(s3, [[8, 8]], flags);
    checkReach('sede_3', seen3, 7, 2, 'Dr. Díaz');
    flags.anglo_clear = true;
  }

  // Liga Oriental & Estadio Centenario
  {
    for (const [lid, flagName] of [['liga_1', 'elite1'], ['liga_2', 'elite2'], ['liga_3', 'elite3'], ['liga_4', 'elite4']]) {
      const lm = MAPS[lid];
      const mat = lm.tiles.flatMap((r, y) => [...r].map((c, x) => (c === 'm' ? [x, y] : null)).filter(Boolean));
      const seenBefore = bfsIndoor(lm, mat, flags);
      const boss = lm.npcs.find((n) => n.script === 'elite');
      checkReach(lid, seenBefore, boss.x, boss.y, `Alto Mando ${boss.elite}`);
      assert.ok(!seenBefore.has('5,1'), `${lid}: el Alto Mando bloquea la casilla frente a la puerta antes de perder`);
      flags[flagName] = true;
      const seenAfter = bfsIndoor(lm, mat, flags);
      assert.ok(seenAfter.has('5,1'), `${lid}: paso a la siguiente sala abierto tras vencer`);
    }
    const est = MAPS.estadio;
    const seenPreRival = bfsIndoor(est, [[5, 11]], flags);
    checkReach('estadio', seenPreRival, 5, 7, 'Paolo (final)');
    assert.ok(!seenPreRival.has('5,3'), 'estadio: Paolo y el guardia bloquean hasta rival4');
    flags.rival4 = true;
    const seenChampion = bfsIndoor(est, [[5, 11]], flags);
    checkReach('estadio', seenChampion, 5, 2, 'Campeón Obdulio');
    flags.champion = true;
  }

  // Post-Liga: «El regreso del pampero» -> Cardenal Azul (Nv 70)
  {
    const card = MINI_STORIES.find((s) => s.id === 'cardenal');
    assert.ok(card && card.opens === 'ev_ley_pampero', 'capítulo cardenal existe y se abre con ev_ley_pampero');
    const garua = card.people.find((p) => p.key === 'garua');
    assert.equal(garua.acts[0].off[0], 'antena_m', 'Garúa oculta ms_cardenal_antena_m (no la antena de Cabo Polonio)');
    assert.ok(OUTDOOR.cabo.npcs.some((n) => n.id === 'ms_cardenal_bruma'), 'Cabo Polonio: Bruma');
    assert.ok(OUTDOOR.cabo.npcs.some((n) => n.id === 'ms_cardenal_antena'), 'Cabo Polonio: antena');
    assert.ok(OUTDOOR.minas.npcs.some((n) => n.id === 'ms_cardenal_garua'), 'Minas: Garúa');
    assert.ok(OUTDOOR.minas.npcs.some((n) => n.id === 'ms_cardenal_antena_m'), 'Minas: antena_m');
    assert.ok(OUTDOOR.minas.npcs.some((n) => n.id === 'ms_cardenal_cuervo'), 'Minas: cuervo');
    assert.ok(OUTDOOR.quebrada_cuervos.npcs.some((n) => n.id === 'ms_cardenal_martin'), 'Quebrada: Martín');
    assert.ok(OUTDOOR.quebrada_cuervos.npcs.some((n) => n.id === 'ms_cardenal_brumario'), 'Quebrada: Brumario');

    flags.ev_ley_pampero = true;
    flags.ev_ley_intro = true;
    flags.ev_ms_cardenal_p_faro = true;
    flags.ev_ms_cardenal_p_fabrica = true;
    flags.ev_ms_cardenal_1 = true;

    const qc = OUTDOOR.quebrada_cuervos;
    const seenQc = bfsOutdoor(qc, edgeCells(qc, 'w'), flags, { allow: new Set(['%', '~', '\\', 'Ϡ']) });
    const martin = qc.npcs.find((n) => n.id === 'ms_cardenal_martin');
    checkReach('quebrada_cuervos', seenQc, martin.x, martin.y, 'Martín');
    flags.ev_ms_cardenal_2 = true;

    const brumario = qc.npcs.find((n) => n.id === 'ms_cardenal_brumario');
    checkReach('quebrada_cuervos', seenQc, brumario.x, brumario.y, 'Brumario (final)');
    flags.ev_ms_cardenal_3 = true;

    assert.ok(qc.legend.cond(flags), 'Cardenal Azul aparece tras apagar ambas antenas y enfrentar a Brumario');
    checkReach('quebrada_cuervos', seenQc, qc.legend.x, qc.legend.y, 'Cardenal Azul');
    flags.caught_pamperon = true;
    flags.ev_ms_cardenal_4 = true;
  }
});

test('playtest flags de guardado: validateSave acepta viaje con 4 leyendas, Liga, Cardenal Azul y todos los mapas', () => {
  const s = newState({ name: 'Fefo', look: 'player_m' });
  setState(s);

  const checkSave = (step) => {
    const res = validateSave(structuredClone(s));
    assert.equal(res.ok, true, `validateSave falló en "${step}": ${res.errors.join('; ')}`);
  };

  checkSave('inicio');

  // Starter + Carta de Tabárez -> Dex
  setFlag('met_prof');
  setFlag('has_starter');
  setFlag('starter_key');
  setFlag('starter_ceibito');
  const starter = createCreature('ceibito', 5, { ot: s.player.id });
  s.party.push(starter);
  markCaught('ceibito');
  s.stats.caught = 1;
  s.stats.battlesWon = 1;
  earn(100);
  setFlag('rival1');
  setFlag('dex_quest');
  checkSave('starter elegido');

  setFlag('got_carta');
  addItem('carta_tabarez', 1);
  checkSave('con carta_tabarez en mochila');

  removeItem('carta_tabarez', 1);
  addItem('uru_dex', 1);
  addItem('esfera', 5);
  setFlag('dex');
  setFlag('open_colonia');
  checkSave('dex obtenida');

  // Evolución del inicial + medalla 1 + huevo
  starter.species = 'ceibal';
  starter.level = 16;
  starter.exp = expForLevel(16);
  markCaught('ceibal');
  setFlag('open_sanjose');
  setFlag('rival_bosque');
  setFlag('badge1');
  setFlag('open_trinidad');
  setFlag('got_huevo');
  addItem('huevo', 1);
  s.egg = { steps: 100 };
  s.stats.steps = 500;
  checkSave('badge1 con huevo sin nacer');

  removeItem('huevo', 1);
  s.egg = null;
  setFlag('huevo_nacio');
  const eggMon = createCreature(EGG.species, EGG.level, { ot: s.player.id });
  s.party.push(eggMon);
  markCaught(EGG.species);
  checkSave('huevo nacido');

  // Cardenal Azul must NOT validate before Champion
  {
    const bad = structuredClone(s);
    bad.flags.caught_pamperon = true;
    const p = createCreature('pamperon', 70, { ot: s.player.id });
    bad.box.push(p);
    bad.dex.seen.push('pamperon');
    bad.dex.caught.push('pamperon');
    assert.equal(validateSave(bad).ok, false, 'Cardenal Azul no debe validarse antes de ser Campeón');
  }

  // Mercedes + Anglo + Buquebus
  setFlag('marta_lost');
  setFlag('marta_help');
  setFlag('badge2');
  setFlag('open_mercedes');
  setFlag('ev_obdulio_mer');
  addItem('credencial_anglo', 1);
  checkSave('credencial_anglo en mochila');

  removeItem('credencial_anglo', 1);
  setFlag('anglo_pp');
  setFlag('got_medidor');
  addItem('medidor_niebla', 1);
  setFlag('fog1');
  setFlag('got_ticket');
  addItem('ticket_ferry', 1);
  addItem('llave_c2', 1);
  addItem('llave_bodega', 1);
  addItem('llave_cubierta', 1);
  checkSave('ticket y llaves del Buquebus en mochila');

  removeItem('ticket_ferry', 1);
  removeItem('llave_c2', 1);
  removeItem('llave_bodega', 1);
  removeItem('llave_cubierta', 1);
  setFlag('rival3');
  setFlag('ferry_done');
  setFlag('got_machete');
  addItem('machete', 1);
  setFlag('badge3');
  setFlag('open_fraybentos');
  checkSave('ferry_done + machete + badge3');

  // Paysandú, Salto, Artigas, Rivera, Tacuarembó, Melo, Treinta y Tres
  setFlag('muelle_clear');
  setFlag('open_paysandu');
  addItem('cana_pescar', 1);
  setFlag('got_cana');
  setFlag('rival2');
  addItem('llave_radio', 1);
  checkSave('llave_radio en mochila');
  removeItem('llave_radio', 1);
  setFlag('radio_clear');
  setFlag('represa_clear');
  setFlag('fog2');
  setFlag('badge4');
  setFlag('open_salto');
  setFlag('tw_e1');
  setFlag('tw_e2');
  setFlag('tw_e3');
  setFlag('torre_clear');
  setFlag('open_artigas');
  setFlag('got_canoa');
  addItem('canoa', 1);
  setFlag('rival7');
  setFlag('aduana_clear');
  setFlag('badge5');
  setFlag('open_rivera');
  setFlag('parrilla_clear');
  setFlag('got_bici');
  addItem('bici', 1);
  setFlag('got_guantes');
  addItem('guantes', 1);
  setFlag('badge6');
  setFlag('open_tacuarembo');
  setFlag('anima_clear');
  setFlag('open_melo');
  setFlag('badge7');
  setFlag('open_quebrada');
  setFlag('quebrada_clear');
  setFlag('got_pluma');
  addItem('pluma_azul', 1);
  checkSave('post-Quebrada con Pluma Azul');

  // 4 legendarias del viaje capturadas ANTES de la Liga (Nv 50) deben ser válidas sin `champion`
  setFlag('rival5');
  setFlag('open_rocha');
  setFlag('cabo_clear');
  addItem('lampara', 1);
  checkSave('lampara del faro en mochila');
  removeItem('lampara', 1);
  setFlag('lamp_returned');
  setFlag('got_farol');
  addItem('farol', 1);
  setFlag('badge8');
  setFlag('ev_ms_ballena_pp');
  setFlag('open_punta');
  setFlag('obs_clear');
  setFlag('obs_log');
  setFlag('pp_clear');
  setFlag('fog3');
  setFlag('open_minas');
  setFlag('badge9');
  setFlag('got_vuelo');
  addItem('silbato', 1);
  setFlag('open_florida');
  for (const key of ['ballenaplata', 'yaguarete', 'soldemayo', 'ombu']) {
    setFlag(`ev_ley_${key}`);
    setFlag(`caught_${key}`);
    s.box.push(createCreature(key, 50, { ot: s.player.id }));
    markCaught(key);
    s.stats.caught++;
    setFlag(`ev_ley_ok_${key}`);
  }
  checkSave('4 leyendas del viaje capturadas antes de la Liga');

  // Resto de medallas y Torre del puerto
  setFlag('rival6');
  setFlag('refineria_clear');
  setFlag('badge10');
  setFlag('open_durazno');
  setFlag('badge11');
  setFlag('open_canelones');
  setFlag('ev_obdulio_mvd');
  setFlag('badge12');
  checkSave('12 medallas antes de Torre del puerto');

  setFlag('ev_sede_1');
  setFlag('ev_sede_2a');
  setFlag('ev_sede_2');
  setFlag('anglo_clear');
  checkSave('Dr. Díaz derrotado (anglo_clear)');

  setFlag('elite1');
  setFlag('elite2');
  setFlag('elite3');
  setFlag('elite4');
  setFlag('rival4');
  setFlag('champion');
  s.party[0] = createCreature('ceibarbol', 68, { ot: s.player.id });
  markCaught('ceibarbol');
  s.stats.battlesWon = 140;
  earn(180000);
  checkSave('Campeón de la Liga');

  // Post-Liga: «El regreso del pampero» -> Cardenal Azul Nv 70
  setFlag('ev_ley_pampero');
  setFlag('ev_ley_intro');
  setFlag('ev_ley_pamperon');
  setFlag('caught_pamperon');
  s.box.push(createCreature('pamperon', 70, { ot: s.player.id }));
  markCaught('pamperon');
  s.stats.caught++;
  setFlag('ev_ley_ok_pamperon');
  setFlag('ev_ley_fin');
  setFlag('ev_ley_cinco');
  checkSave('Cardenal Azul + 5 leyendas completas');

  // All mini-story, favor, fiesta, route-story, cut, and rematch flags
  for (const ms of MINI_STORIES) {
    setFlag(`ev_ms_${ms.id}_${ms.done}`);
    for (const p of ms.parts ?? []) setFlag(`ev_ms_${ms.id}_p_${p}`);
  }
  for (const fv of FAVORS) setFlag(`ev_fv_${fv.id}_done`);
  setFlag('ev_fg_sortija_d1');
  setFlag('ev_fg_taba_d2_3');
  setFlag('cl_r_belen_artigas_10_5');
  setFlag('rq_r_colonia_rosario');
  setFlag('rf_r_colonia_rosario');
  setFlag('rm4_r1_a');
  checkSave('cierre completo con todas las mini historias, favores y leyendas');

  // Every map-generated flag (visits, items, trainers, cuts, levers, route stories, legendaries) passes validateSave
  for (const [id, m] of Object.entries(MAPS)) {
    const copy = structuredClone(s);
    copy.flags[`v_${id}`] = true;
    for (const it of m.items ?? []) copy.flags[`it_${it.id}`] = true;
    for (const n of m.npcs ?? []) {
      if (n.trainer) {
        copy.flags[`tr_${n.trainer.id}`] = true;
        copy.flags[`rm4_${n.trainer.id}`] = true;
      }
      if (n.doneFlag) copy.flags[n.doneFlag] = true;
      if (n.holeFlag) copy.flags[n.holeFlag] = true;
      if (n.routeId) for (let k = 0; k < 3; k++) copy.flags[`rf_pl_${n.routeId}_${k}`.slice(0, 40)] = true;
    }
    if (m.legend) copy.flags[m.legend.flag] = true;
    const vr = validateSave(copy);
    assert.equal(vr.ok, true, `validateSave falló con flags de mapa ${id}: ${vr.errors.join('; ')}`);
  }
});

test('playtest progresión de niveles: gimnasios, jefes, Liga, leyendas y combates deterministas', () => {
  // 12 gym aces strictly increase
  let prevAce = 0;
  for (const st of GYM_STOPS) {
    const ace = gymAce(st.id);
    assert.ok(ace > prevAce, `${st.id} ace ${ace} <= anterior ${prevAce}`);
    prevAce = ace;
  }

  // 6 rival stages strictly increase, and stage 5 sits between Elite 4 and Obdulio
  let prevRival = 0;
  for (let stage = 0; stage <= 5; stage++) {
    const maxLv = Math.max(...rivalTeamFor('ceibito', stage).map(([, l]) => l));
    assert.ok(maxLv > prevRival, `rival stage ${stage} (${maxLv}) <= anterior (${prevRival})`);
    prevRival = maxLv;
  }
  const rivalFinalLv = Math.max(...rivalTeamFor('ceibito', 5).map(([, l]) => l));
  const elite4Lv = Math.max(...ELITES[3].team.map(([, l]) => l));
  const champLv = Math.max(...CHAMPION(false).team.map(([, l]) => l));
  assert.ok(rivalFinalLv >= elite4Lv - 2 && rivalFinalLv <= champLv, `Rival final (${rivalFinalLv}) alineado entre Elite 4 (${elite4Lv}) y Obdulio (${champLv})`);

  // Sede 1/2 trainers scale to Montevideo gymAce
  for (const sid of ['sede_1', 'sede_2']) {
    for (const n of MAPS[sid].npcs) {
      if (!n.trainer) continue;
      const maxLv = Math.max(...n.trainer.team.map(([, l]) => l));
      assert.ok(maxLv >= 58, `${sid} ${n.trainer.id} nivel ${maxLv} demasiado bajo`);
    }
  }

  // Legends match v313 design: 4 journey legends at Nv 50, Cardenal Azul post-Liga at Nv 70
  for (const id of ['gorriti', 'florida', 'minas', 'sarandi']) {
    assert.equal(MAPS[id].legend.level, 50, `${id} leyenda debe estar en Nv 50`);
  }
  assert.equal(MAPS.quebrada_cuervos.legend.level, 70, 'Cardenal Azul debe estar en Nv 70');

  // Every trainer and wild encounter in MAPS respects MIN_LEVEL
  for (const [id, m] of Object.entries(MAPS)) {
    for (const n of m.npcs ?? []) {
      if (!n.trainer) continue;
      for (const [sp, lv] of n.trainer.team) {
        assert.ok(SPECIES[sp], `${id} ${n.trainer.id}: especie desconocida ${sp}`);
        assert.ok(lv >= MIN_LEVEL[sp], `${id} ${n.trainer.id}: ${sp} Nv${lv} < MIN_LEVEL ${MIN_LEVEL[sp]}`);
      }
    }
    for (const arr of Object.values(m.enc ?? {})) {
      if (!Array.isArray(arr)) continue;
      for (const e of arr) {
        const sp = e.species ?? e[0];
        const lo = e.min ?? e.lo ?? e[1];
        assert.ok(SPECIES[sp], `${id} wild: especie desconocida ${sp}`);
        assert.ok(lo >= MIN_LEVEL[sp], `${id} wild: ${sp} Nv${lo} < MIN_LEVEL ${MIN_LEVEL[sp]}`);
      }
    }
  }

  // Simulate deterministic BattleEngine runs for key milestones
  const simBattle = (partySpec, foeSpec, { wild = false, ai = 'smart', seed = 4242 } = {}) => {
    const rng = new Rng(seed);
    const party = partySpec.map(([sp, lv]) => createCreature(sp, lv, { rng }));
    const foes = foeSpec.map(([sp, lv]) => createCreature(sp, lv, { rng }));
    const e = new BattleEngine({ party, foes, wild, trainer: wild ? null : { ai, items: [] }, seed });
    let turns = 0;
    while (!e.over && turns < 300) {
      const att = e.p.c, def = e.f.c;
      let best = 0, bestScore = -1;
      att.moves.forEach((m, i) => {
        if (m.pp <= 0) return;
        const mv = MOVES[m.id];
        const eff = effectiveness(mv.type, SPECIES[def.species].types);
        const stab = SPECIES[att.species].types.includes(mv.type) ? 1.5 : 1;
        const sc = mv.cat === 'est' ? 5 : mv.power * eff * stab * (mv.acc / 100);
        if (sc > bestScore) { bestScore = sc; best = i; }
      });
      const ev = e.turn({ type: 'move', index: best });
      turns++;
      for (const x of ev) {
        if (x.t === 'foeNext') e.sendFoe(x.index);
        if (x.t === 'needSwitch') e.forceSwitch(party.findIndex((c) => c.hp > 0));
      }
    }
    assert.ok(e.over === 'win' || e.over === 'lose', `batalla no terminó (turns=${turns})`);
    return e.over;
  };

  const winnable = (partySpec, foeSpec, who, opts) => assert.ok(
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].some((seed) => simBattle(partySpec, foeSpec, { ...opts, seed }) === 'win'),
    `${who} debe poder vencerse en nivel parejo`
  );

  assert.equal(simBattle([['ceibal', 17], ['teruterito', 15], ['zorrigris', 14]], LEADERS.inc.team), 'win');
  assert.equal(simBattle([['ceibarbol', 38], ['albatros', 35], ['yacaron', 35], ['capitan', 35]], LEADERS.mgap.team), 'win');
  assert.equal(simBattle([['tucoterra', 64], ['ceibarbol', 64], ['yacaron', 62], ['capitan', 62], ['venadalto', 62], ['albatros', 61]], LEADERS.ute.team), 'win');
  const diazTeam = [['vespertino', 60], ['viudanegra', 61], ['tormenton', 62], ['yarara', 62], ['buho', 62], ['yacaron', 63]];
  winnable([['crinfuego', 66], ['tucoterra', 64], ['yacaron', 64], ['capitan', 64], ['ceibarbol', 64], ['venadalto', 63]], diazTeam, 'Dr. Díaz');
  const ligaParty = [['ceibarbol', 69], ['albatros', 66], ['yacaron', 66], ['capitan', 66], ['tucoterra', 66], ['venadalto', 65]];
  for (const E of ELITES) winnable(ligaParty, E.team, `Alto Mando ${E.name}`);
  winnable(ligaParty, rivalTeamFor('ceibito', 5), 'Rival final (Paolo)');
  winnable([['ceibarbol', 71], ['albatros', 68], ['yacaron', 68], ['capitan', 68], ['tucoterra', 68], ['venadalto', 67]], CHAMPION(false).team, 'Campeón Obdulio');
  const brumarioFinal = MINI_STORIES.find((s) => s.id === 'cardenal').people.find((p) => p.key === 'brumario').acts[0].trainer.team;
  winnable(ligaParty, brumarioFinal, 'Brumario («El regreso del pampero»)');
  winnable([['tucoterra', 70], ['yacaron', 68], ['ceibarbol', 68]], [['pamperon', MAPS.quebrada_cuervos.legend.level]], 'Cardenal Azul', { wild: true });

  // Post-Liga: revanchas de Campeón de los 12 líderes y rondas de Copa Centenario son vencibles con equipo endgame parejo
  const postParty = [['ceibarbol', 77], ['albatros', 76], ['yacaron', 76], ['capitan', 76], ['tucoterra', 76], ['carpinchon', 76]];
  for (const [k, team] of Object.entries(CHAMPION_REMATCH_TEAMS)) {
    winnable(postParty, team, `Revancha Campeón ${k}`);
  }
  COPA_BRACKETS.forEach((br, bi) => br.forEach((f, ri) => {
    winnable(postParty, f.team, `Copa Centenario L${bi + 1}R${ri + 1} (${f.name})`);
  }));
});
