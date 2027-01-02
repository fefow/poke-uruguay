// Node unit tests (no browser): run with `node --test tests/`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeDamage, makeBattler, BattleEngine, applyItem } from '../src/game/battle-engine.ts';
import { createCreature, calcStats, expForLevel, gainExp, legalMoves, tmCompatible } from '../src/game/creature.ts';
import { ITEMS } from '../src/data/items.ts';
import { effectiveness } from '../src/data/types.ts';
import { MOVES } from '../src/data/moves.ts';
import { SPECIES } from '../src/data/species.ts';
import { Rng } from '../src/core/rng.ts';
import { validateSave } from '../src/save/validate.ts';
import { canonical, sha256, hmacSha256 } from '../src/save/integrity.ts';
import { newState } from '../src/game/state.ts';
import { EGG } from '../src/data/egg.ts';

const mon = (sp, lvl, seed = 1) => createCreature(sp, lvl, { rng: new Rng(seed) });

test('type chart basics', () => {
  assert.equal(effectiveness('agua', ['fuego']), 2);
  assert.equal(effectiveness('electrico', ['tierra']), 0);
  assert.equal(effectiveness('planta', ['agua', 'tierra']), 4);
  assert.equal(effectiveness('fuego', ['agua', 'roca']), 0.25);
});

test('data tables are frozen (runtime tampering is a no-op/throws)', () => {
  assert.ok(Object.isFrozen(MOVES.placaje));
  assert.throws(() => { 'use strict'; MOVES.placaje.power = 999; });
  assert.throws(() => { SPECIES.ceibito.base[1] = 999; });
});

test('damage formula is deterministic with a fixed roll', () => {
  const a = makeBattler(mon('tejuchispa', 10));
  const d = makeBattler(mon('ceibito', 10));
  const r1 = computeDamage(a, d, MOVES.ascuas, new Rng(5), { forceCrit: false, forceRoll: 1 });
  const r2 = computeDamage(a, d, MOVES.ascuas, new Rng(9), { forceCrit: false, forceRoll: 1 });
  assert.equal(r1.dmg, r2.dmg);
  assert.equal(r1.eff, 2);
  const neutral = computeDamage(a, d, MOVES.aranazo, new Rng(5), { forceCrit: false, forceRoll: 1 });
  assert.ok(r1.dmg > neutral.dmg, 'super effective STAB beats neutral');
});

test('immunity deals 0', () => {
  const a = makeBattler(mon('luciernito', 20));
  const d = makeBattler(mon('mulitin', 20));
  assert.equal(computeDamage(a, d, MOVES.impactrueno, new Rng(1)).dmg, 0);
});

test('battles replay identically from seed + actions', () => {
  const run = () => {
    const party = [mon('ceibito', 12, 3)];
    const foes = [mon('teruterito', 10, 4), mon('zorrigris', 10, 5)];
    const e = new BattleEngine({ party, foes, wild: false, trainer: { name: 'T', ai: 'smart' }, seed: 1234 });
    const out = [];
    for (let i = 0; i < 30 && !e.over; i++) {
      out.push(...e.turn({ type: 'move', index: i % party[0].moves.length }));
      const nxt = out.findLast((x) => x.t === 'foeNext');
      if (nxt && !nxt.done) { nxt.done = true; e.sendFoe(nxt.index); }
    }
    return { over: e.over, hp: party[0].hp, log: e.log };
  };
  const a = run();
  const b = run();
  assert.deepEqual(a, b);
});

test('exp curve and level up', () => {
  const c = mon('ceibito', 5);
  assert.equal(c.moves.length, 2, 'starters begin with two moves');
  const ev = gainExp(c, expForLevel(12) - c.exp);
  assert.equal(c.level, 12);
  assert.ok(ev.some((e) => e.type === 'learn' && e.move === 'latigo_cepa'));
  assert.ok(c.moves.length <= 4);
});

test('legacy starter moves stay legal for old saves', () => {
  assert.ok(legalMoves('ceibito', 9).has('megaagotar'));
  assert.ok(legalMoves('tejuchispa', 5).has('grunido'));
});

test('items heal and revive correctly', () => {
  const c = mon('carpinchito', 10);
  const max = calcStats(c).hp;
  c.hp = 1;
  assert.match(applyItem('te_marcela', c), /recuperó 20 PS/);
  c.hp = 0;
  assert.equal(applyItem('mate', c), null, 'cannot heal fainted');
  applyItem('alfajor', c);
  assert.equal(c.hp, Math.floor(max / 2));
});

test('legal moves include pre-evolution moves', () => {
  const set = legalMoves('ceibarbol', 40);
  assert.ok(set.has('somnifero'));
  assert.ok(!set.has('psiquico'));
});

test('MT: compatibilidad por tipo y legalidad', () => {
  assert.ok(tmCompatible('tejuchispa', 'parrillada'));
  assert.ok(!tmCompatible('tejuchispa', 'cascada'));
  assert.ok(legalMoves('tejuchispa', 5).has('parrillada'));
  assert.ok(!legalMoves('tejuchispa', 5).has('cascada'));
});

test('piedras: la evolución por piedra no depende del nivel', () => {
  const stoned = Object.values(SPECIES).filter((s) => s.evo?.stone);
  assert.ok(stoned.length >= 8);
  for (const s of stoned) assert.ok(ITEMS[s.evo.stone]?.stone === s.evo.stone, s.key);
});

function goodSave() {
  const s = newState({ name: 'Dusi', look: 'player_m' });
  s.flags = { has_starter: true, starter_ceibito: true, dex: true };
  const c = mon('ceibito', 8);
  c.ot = s.player.id;
  s.party.push(c);
  s.dex = { seen: ['ceibito'], caught: ['ceibito'] };
  s.bag = { esfera: 5 };
  s.pos = { map: 'ruta1', x: 3, y: 7, dir: 'down' };
  return JSON.parse(JSON.stringify(s));
}

test('valid save passes validation', () => {
  const r = validateSave(goodSave());
  assert.equal(r.ok, true, r.errors.join(', '));
});

test('variocolor: kept by the save, only a real true, rolled about 1 in SHINY_ODDS', async () => {
  const { rollShiny, SHINY_ODDS } = await import('../src/game/creature.ts');
  const s = goodSave();
  s.party[0].shiny = true;
  let r = validateSave(s);
  assert.equal(r.ok, true, r.errors.join(', '));
  assert.equal(r.data.party[0].shiny, true);
  s.party[0].shiny = 'si';
  r = validateSave(s);
  assert.equal(r.ok, true);
  assert.equal('shiny' in r.data.party[0], false, 'anything but true is dropped');
  const rng = new Rng(7);
  let n = 0;
  const N = SHINY_ODDS * 40;
  for (let i = 0; i < N; i++) if (rollShiny(mon('ceibito', 5), rng).shiny) n++;
  assert.ok(n > 20 && n < 70, `expected ~40 variocolor in ${N}, got ${n}`);
});

test('validation rejects edited stats/levels/moves/money/items', () => {
  const cases = [
    (s) => (s.party[0].level = 60),
    (s) => (s.party[0].exp = 999999),
    (s) => (s.party[0].ivs[0] = 31),
    (s) => (s.party[0].hp = 9999),
    (s) => (s.party[0].moves[0] = { id: 'terremoto', pp: 10 }),
    (s) => (s.party[0].moves[0].pp = 99),
    (s) => (s.party[0].species = 'pamperon'),
    (s) => (s.player.money = 50000),
    (s) => (s.bag.esfera_celeste = 1),
    (s) => (s.bag.esfera = 500),
    (s) => (s.flags.badge3 = true),
    (s) => (s.flags.hack = true),
    (s) => s.party.push(mon('tejuchispa', 5, 77)),
    (s) => (s.party[0].atk = 999), // ignored: stats are never read from saves
  ];
  cases.forEach((mutate, i) => {
    const s = goodSave();
    mutate(s);
    const r = validateSave(s);
    if (i === cases.length - 1) {
      assert.equal(r.ok, true);
      assert.equal(r.data.party[0].atk, undefined, 'unknown fields are dropped');
    } else {
      assert.equal(r.ok, false, `case ${i} should be rejected`);
    }
  });
});

test('huevo: guardado válido, contador conservado y reglas de la historia', () => {
  const s = goodSave();
  s.flags.badge1 = true; s.flags.got_huevo = true;
  s.bag.huevo = 1;
  s.stats.steps = 500;
  s.egg = { steps: 120 };
  let r = validateSave(s);
  assert.equal(r.ok, true, r.errors.join(', '));
  assert.deepEqual(r.data.egg, { steps: 120 });
  s.egg = { steps: 9999 }; // a counter from the future starts counting now
  r = validateSave(s);
  assert.deepEqual(r.data.egg, { steps: 500 });
  const bad = [
    (x) => { delete x.flags.got_huevo; },
    (x) => { delete x.flags.badge1; },
    (x) => { x.flags.huevo_nacio = true; },
  ];
  for (const f of bad) { const x = JSON.parse(JSON.stringify(s)); f(x); assert.equal(validateSave(x).ok, false); }
  const born = goodSave();
  born.flags.huevo_nacio = true;
  assert.equal(validateSave(born).ok, false, 'no puede nacer sin haberlo recibido');
  assert.equal(SPECIES[EGG.species] && !Object.values(SPECIES).some((o) => o.evo?.to === EGG.species), true, 'el huevo trae una criatura base');
});

test('canonical JSON is key-order independent', () => {
  assert.equal(canonical({ b: 1, a: [2, { d: 1, c: 2 }] }), canonical({ a: [2, { c: 2, d: 1 }], b: 1 }));
});

test('pure-JS SHA-256/HMAC match known vectors', () => {
  const hex = (u) => [...u].map((b) => b.toString(16).padStart(2, '0')).join('');
  assert.equal(hex(sha256(new TextEncoder().encode('abc'))), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(hex(hmacSha256(new TextEncoder().encode('key'), new TextEncoder().encode('The quick brown fox jumps over the lazy dog'))), 'f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8');
});

test('Dex: 173 criaturas, 81 base, 92 evoluciones, 5 legendarias, sin normales aisladas y tipos parejos', async () => {
  const { DEX_ORDER: ALL, CUSTOM_KEYS } = await import('../src/data/species.ts');
  const { TYPES } = await import('../src/data/types.ts');
  const DEX_ORDER = ALL.filter((k) => !CUSTOM_KEYS.includes(k)); // creatures made in the editor are extra
  assert.equal(DEX_ORDER.length, 173);
  const evolved = new Set(DEX_ORDER.map((k) => SPECIES[k].evo?.to).filter(Boolean));
  assert.equal(DEX_ORDER.length - evolved.size, 81);
  assert.equal(DEX_ORDER.filter((k) => SPECIES[k].legendary).length, 5);
  // Every non-legendary creature must either evolve or evolve from something.
  const isolated = DEX_ORDER.filter((k) => !SPECIES[k].legendary && !SPECIES[k].evo && !evolved.has(k));
  assert.deepEqual(isolated, [], `criaturas normales sin evolución ni preevolución: ${isolated.join(', ')}`);
  // Legendaries stay standalone.
  const evolvedLegends = DEX_ORDER.filter((k) => SPECIES[k].legendary && (SPECIES[k].evo || evolved.has(k)));
  assert.deepEqual(evolvedLegends, []);
  const byType = {};
  for (const k of DEX_ORDER) byType[SPECIES[k].types[0]] = (byType[SPECIES[k].types[0]] ?? 0) + 1;
  for (const t of Object.keys(TYPES)) assert.ok(t === 'acero' ? byType[t] >= 4 : byType[t] >= 9 && byType[t] <= 15, `${t}: ${byType[t]}`);
  ALL.forEach((k, i) => {
    const s = SPECIES[k];
    assert.equal(s.id, i + 1);
    if (s.evo) assert.ok(SPECIES[s.evo.to], `${k} evoluciona a algo que no existe`);
    assert.ok(s.learn.length >= 4, `${k} aprende pocos movimientos`);
    for (const [, m] of s.learn) assert.ok(MOVES[m], `${k}: movimiento ${m} no existe`);
  });
});

test('toda criatura no legendaria se puede conseguir (inicial, salvaje o pesca) o es evolución', async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const { DEX_ORDER, STARTERS } = await import('../src/data/species.ts');
  const found = new Set(STARTERS);
  for (const m of Object.values(MAPS)) for (const [sp] of [...(m.enc?.list ?? []), ...(m.fish ?? [])]) found.add(sp);
  const evolved = new Set(DEX_ORDER.map((k) => SPECIES[k].evo?.to).filter(Boolean));
  const missing = DEX_ORDER.filter((k) => !SPECIES[k].legendary && !evolved.has(k) && !found.has(k));
  assert.deepEqual(missing, []);
});

test('captura: nivel, vida, rareza y pokeball cuentan', async () => {
  const { catchValue, catchProbability } = await import('../src/game/capture.ts');
  const P = (o) => catchProbability(catchValue({ catchRate: 190, level: 5, hp: 20, maxHp: 20, ball: 1, ...o }));
  // menos vida y mejor pokeball, más chance
  assert.ok(P({ hp: 3 }) > P({}));
  assert.ok(P({ ball: 2 }) > P({ ball: 1.5 }) && P({ ball: 1.5 }) > P({ ball: 1 }));
  // un nivel bajo es más fácil que uno alto con la misma vida y bola
  assert.ok(P({ level: 5 }) > P({ level: 30 }) && P({ level: 30 }) > P({ level: 60 }));
  // una criatura rara a vida completa con una Pokeball común casi no se captura
  assert.ok(P({ catchRate: 3, level: 60 }) < 0.02);
  // la rara con Ultraball, poca vida y dormida mejora pero sigue siendo difícil
  const hard = P({ catchRate: 3, level: 60, ball: 2, hp: 1, status: 'slp' });
  assert.ok(hard > P({ catchRate: 3, level: 60 }) && hard < 0.3);
  // la Pokeball Celeste siempre atrapa
  assert.equal(P({ ball: 255, catchRate: 3, level: 60 }), 1);
});

test('huir de un entrenador no gasta el turno', () => {
  const party = [mon('tejuchispa', 10)];
  const e = new BattleEngine({ party, foes: [mon('ceibito', 10, 2)], wild: false, trainer: { ai: 'basic', items: [] }, seed: 3 });
  const hp = party[0].hp;
  const ev = e.turn({ type: 'run' });
  assert.equal(ev.length, 1);
  assert.equal(ev[0].t, 'text');
  assert.equal(party[0].hp, hp);
});

test('los eventos de daño y curación llevan los PS en ese momento', () => {
  const party = [mon('ceibito', 12)];
  party[0].hp = 5;
  const e = new BattleEngine({ party, foes: [mon('tejuchispa', 12, 4)], wild: true, seed: 11 });
  const ev = e.turn({ type: 'move', index: party[0].moves.findIndex((m) => m.id === 'absorber') });
  for (const x of ev) if (x.t === 'damage' || x.t === 'heal') assert.ok(Number.isInteger(x.hp), `${x.t} sin hp`);
});

test('al cambiar de criatura, la que sale muestra sus PS de antes del ataque', () => {
  const party = [mon('ceibito', 12), mon('tejuchispa', 12)];
  const full = party[1].hp;
  const e = new BattleEngine({ party, foes: [mon('zorrigris', 30, 4)], wild: true, seed: 5 });
  const ev = e.turn({ type: 'switch', index: 1 });
  const send = ev.find((x) => x.t === 'send');
  const dmg = ev.find((x) => x.t === 'damage' && x.side === 0);
  assert.equal(send.hp, full, 'sale con todos sus PS');
  assert.ok(dmg && dmg.hp < full, 'el golpe llega después y baja la vida');
  assert.ok(ev.indexOf(send) < ev.indexOf(dmg));
});

test('subir o bajar stats no adelanta la barra de PS: el evento lleva los PS de ese momento', () => {
  let checked = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const party = [mon('tejuchispa', 30, seed)];
    party[0].moves = [{ id: 'defensa_ferrea', pp: 15 }];
    const foe = mon('ceibito', 12, seed + 1);
    const e = new BattleEngine({ party, foes: [foe], wild: true, seed });
    const start = party[0].hp;
    const ev = e.turn({ type: 'move', index: 0 });
    for (const x of ev) if (x.t === 'stat') assert.ok(Number.isInteger(x.php) && Number.isInteger(x.fhp), 'stat sin PS');
    const stat = ev.find((x) => x.t === 'stat' && x.side === 0);
    const hit = ev.find((x) => x.t === 'damage' && x.side === 0);
    if (!stat || !hit || ev.indexOf(stat) > ev.indexOf(hit)) continue;
    // the foe hits after the boost: the boost must still show the HP from before that hit
    assert.equal(stat.php, start);
    assert.ok(hit.hp < start);
    checked++;
  }
  assert.ok(checked > 0, 'ningún turno con subida de stats antes del golpe rival');
});

test('sprite codec round-trips pixels, alpha and big palettes', async () => {
  const { encodeSprite, decodeSprite, overridesSource, parseOverridesSource } = await import('../src/gfx/sprite-codec.ts');
  const w = 12, h = 9;
  const px = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    if (i % 7 === 0) continue; // transparent
    px.set([i * 3 % 256, i * 5 % 256, i * 11 % 256, i % 5 === 0 ? 56 : 255], i * 4);
  }
  const enc = encodeSprite(px, w, h);
  assert.equal(enc.c, 2); // more than 62 colours: two characters per pixel
  assert.deepEqual([...decodeSprite(enc)], [...px]);
  const small = encodeSprite(new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 0, 0]), 2, 1);
  assert.deepEqual(small, { w: 2, h: 1, c: 1, p: ['#ff0000'], d: ['0.'] });
  assert.equal(decodeSprite({ ...small, d: ['0'] }), null); // wrong row length is rejected
  const map = { 'badge:1': small, 'item:mate': enc };
  assert.deepEqual(parseOverridesSource(overridesSource(map)), map);
  assert.deepEqual(parseOverridesSource(overridesSource({})), {});
});

test('tiles drawn with see-through parts keep their chosen ground', async () => {
  const { encodeSprite, decodeSprite, spriteHasHoles, overridesSource, parseOverridesSource } = await import('../src/gfx/sprite-codec.ts');
  const tree = { ...encodeSprite(new Uint8ClampedArray([20, 120, 40, 255, 0, 0, 0, 0]), 2, 1), bg: 's' };
  assert.equal(spriteHasHoles(tree), true);
  assert.equal(spriteHasHoles(encodeSprite(new Uint8ClampedArray([20, 120, 40, 255, 0, 0, 0, 255]), 2, 1)), false);
  assert.equal(spriteHasHoles(encodeSprite(new Uint8ClampedArray([0, 0, 0, 46, 0, 0, 0, 255]), 2, 1)), true); // a soft shadow
  assert.ok(decodeSprite(tree)); // the extra field does not get in the way
  assert.deepEqual(parseOverridesSource(overridesSource({ 'tile:#0': tree }))['tile:#0'].bg, 's');
});

test('ruta: de Colonia se llega a Montevideo siguiendo las salidas, y cada ciudad bloquea el camino hacia adelante', async () => {
  const { OUTDOOR } = await import('../src/data/maps.ts');
  const { CHAIN, STOPS, STOP_INDEX, openFlag } = await import('../src/data/route.ts');
  for (let i = 0; i < CHAIN.length - 1; i++) {
    const a = OUTDOOR[CHAIN[i]];
    const fwd = Object.values(a.exits).find((e) => e.to === CHAIN[i + 1]);
    const back = Object.values(OUTDOOR[CHAIN[i + 1]].exits).find((e) => e.to === CHAIN[i]);
    assert.ok(fwd && back, `${CHAIN[i]} y ${CHAIN[i + 1]} no están conectados en los dos sentidos`);
    // Tacuarembó's control asks for the bike; the medal is checked at the far end of the Ciclovía
    if (CHAIN[i] === 'tacuarembo') { assert.equal(fwd.req, 'got_bici'); continue; }
    if (CHAIN[i] === 'ciclovia') { assert.equal(fwd.req, openFlag('tacuarembo')); continue; }
    const stop = STOPS[STOP_INDEX[CHAIN[i]]];
    if (stop?.kind === 'city' && CHAIN[i] !== 'montevideo') assert.ok(fwd.req, `${CHAIN[i]} no bloquea el camino a ${CHAIN[i + 1]}`);
    if (stop?.kind === 'loc') assert.equal(fwd.req, undefined, `${CHAIN[i]} no debería bloquear`);
  }
  assert.equal(openFlag('fraybentos'), 'open_fraybentos');
});

test('medallas: el N-ésimo gimnasio de la ruta da la medalla N y los equipos suben con el camino', async () => {
  const { LEADERS, rivalTeamFor } = await import('../src/data/story.ts');
  const { GYM_STOPS, gymAce } = await import('../src/data/route.ts');
  const { fitSpecies, minLevelOf } = await import('../src/data/levels.ts');
  GYM_STOPS.forEach((st, i) => {
    const L = LEADERS[st.gym];
    assert.equal(L.order, i + 1, `${st.gym} debería ser el gimnasio ${i + 1}`);
    assert.equal(L.badge, `badge${i + 1}`);
    assert.equal(Math.max(...L.team.map((t) => t[1])), gymAce(st.id), `el as de ${st.gym} no sigue la curva`);
    for (const [sp, lv] of L.team) assert.ok(minLevelOf(sp) <= lv, `${sp} no puede estar en nivel ${lv}`);
  });
  for (let s = 1; s <= 5; s++) {
    const prev = Math.max(...rivalTeamFor('ceibito', s - 1).map((t) => t[1]));
    assert.ok(Math.max(...rivalTeamFor('ceibito', s).map((t) => t[1])) > prev, `el rival ${s} no es más fuerte que el anterior`);
  }
  assert.equal(rivalTeamFor('ceibito', 1).length, 2);
  assert.equal(fitSpecies('carpinchon', 10), 'carpinchito');
});

test('MO: cada traba de la ruta tiene su fuente antes, su medalla y su obstáculo', async () => {
  const { OUTDOOR, INTERIOR } = await import('../src/data/maps.ts');
  const { CHAIN } = await import('../src/data/route.ts');
  const { SCRIPTS } = await import('../src/data/story.ts');
  const has = (id, ch) => OUTDOOR[id].tiles.some((r) => r.includes(ch));
  const at = (id) => CHAIN.indexOf(id);
  assert.ok(has('r_belen_artigas', '%'), 'falta el zarzal de Corte');
  assert.ok(has('ruta30', '~'), 'falta el río de Surf');
  assert.ok(has('r_tupambae_melo', '\\'), 'falta la roca de Fuerza');
  assert.ok(OUTDOOR.r_piriapolis_minas.dark, 'falta el túnel oscuro de Destello');
  // the move is handed out in a city before the obstacle, and that script exists
  // (through a mini story: every step of it happens before the obstacle, or on its near side)
  const { MINI_STORIES } = await import('../src/data/mini-stories.ts');
  for (const [house, city, block, ms] of [['casa_artigas', 'artigas', 'ruta30', 'canoa'], ['casa_tac', 'tacuarembo', 'r_tupambae_melo', 'potro']]) {
    assert.equal(INTERIOR[house].npcs[0].script, 'ms_step');
    assert.equal(INTERIOR[house].npcs[0].ms, ms);
    assert.ok(SCRIPTS.ms_step);
    assert.ok(at(city) < at(block), `${ms} debe darse antes de su obstáculo`);
    for (const p of MINI_STORIES.find((m) => m.id === ms).people) if (at(p.at.map) >= 0) assert.ok(at(p.at.map) <= at(block), `${ms}/${p.key} antes del obstáculo`);
  }
  assert.ok(at('paloma') < at('r_piriapolis_minas'), 'el farol se da antes del túnel');
  // the Machete comes from the Buquebus captain in Fray Bentos, long before the thicket
  assert.equal(INTERIOR.casa_frb_faro.npcs[0].script, 'keeper_colonia');
  assert.ok(SCRIPTS.keeper_colonia && SCRIPTS.ferry_captain);
  assert.ok(OUTDOOR.fraybentos.warps.some((w) => w.to === 'ferry_1'), 'el barco está al final del muelle de Fray Bentos');
  assert.ok(!OUTDOOR.montevideo.doors.some((d) => d.to === 'ferry_1'), 'Montevideo ya no tiene el Buquebus');
  assert.ok(at('fraybentos') < at('r_belen_artigas'));
});

test('ciudades: las 18 miden al menos como Montevideo y ninguna se repite; las localidades tampoco', async () => {
  const { OUTDOOR } = await import('../src/data/maps.ts');
  const { CITY_SPECS, LOC_PLAN } = await import('../src/data/town-specs.ts');
  const seen = new Map();
  for (const id of Object.keys(CITY_SPECS)) {
    const t = OUTDOOR[id].tiles;
    assert.ok(t.length >= 30, `${id} alto`);
    assert.ok(t[0].length >= 44, `${id} ancho`);
  }
  for (const id of [...Object.keys(CITY_SPECS), ...Object.keys(LOC_PLAN)]) {
    const key = OUTDOOR[id].tiles.join('|');
    assert.ok(!seen.has(key), `${id} es idéntica a ${seen.get(key)}`);
    seen.set(key, id);
  }
  // each locality has its own landscape: the set of scenery tiles differs from its neighbours'
  const scenery = (id) => [...new Set(OUTDOOR[id].tiles.join('').replace(/[#.cDwrugovWCQIUtHS=]/g, ''))].sort().join('');
  const locs = Object.keys(LOC_PLAN);
  const kinds = new Set(locs.map(scenery));
  assert.ok(kinds.size >= 8, `pocas identidades distintas en las localidades: ${kinds.size}`);
});

test('historia nueva: Dr. Díaz, Torre de las Ánimas en Melo, Camino Maldonado y decisiones de niebla', async () => {
  const { OUTDOOR, INTERIOR } = await import('../src/data/maps.ts');
  const { SCRIPTS } = await import('../src/data/story.ts');
  assert.ok(SCRIPTS.anima && SCRIPTS.keeper_colonia);
  assert.ok(OUTDOOR.melo.doors.some((d) => (d.to ?? d) === 'anima_1'), 'la torre está en Melo');
  for (const id of ['anima_1', 'anima_2', 'anima_3']) assert.ok(INTERIOR[id], id);
  assert.equal(OUTDOOR.r_laspiedras_montevideo.name, 'Camino Maldonado');
  const src = (await import('node:fs')).readFileSync(new URL('../src/data/story.ts', import.meta.url), 'utf8');
  assert.ok(!/Calima/.test(src.replace(/id: 'calima'|look: 'calima'|async calima|npcLeave\('calima'\)/g, '')), 'queda un Calima en los textos');
});

test('Casino Peninsula: fichas, tragamonedas y premios existen', async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const { SCRIPTS } = await import('../src/data/story.ts');
  const { ITEMS } = await import('../src/data/items.ts');
  assert.ok(ITEMS.ficha);
  assert.ok(MAPS.casino_pde.npcs.every((n) => !n.script || SCRIPTS[n.script]));
  assert.ok(MAPS.punta.doors.some((d) => (d.to ?? d) === 'casino_pde'));
  for (const k of ['mate_dulce', 'ultraesfera', 'dulce_de_leche', 'piedra_agata', 'mt_sombra_nocturna', 'mt_garra_charrua']) assert.ok(ITEMS[k], k);
});

test('inicio: bosque grande, cueva con el PP y Buquebus en Fray Bentos', async () => {
  const { OUTDOOR } = await import('../src/data/maps.ts');
  assert.equal(OUTDOOR.r_rosario_sanjose.name, 'Bosque Grande');
  assert.equal(OUTDOOR.r_palmitas_mercedes.name, 'Cueva de Palmitas');
  assert.ok(OUTDOOR.r_palmitas_mercedes.npcs.some((n) => n.trainer?.cls === 'Equipo PP'));
  assert.ok(!OUTDOOR.colonia.doors.some((d) => (d.to ?? d) === 'ferry_1'));
});

test('rutas guiadas: desniveles de un solo sentido y paredes de árboles', async () => {
  const { OUTDOOR } = await import('../src/data/maps.ts');
  const { TILE_INFO } = await import('../src/gfx/tiles.ts');
  assert.ok(TILE_INFO['λ'].ledge);
  const total = Object.values(OUTDOOR).reduce((n, m) => n + m.tiles.join('').split('λ').length - 1, 0);
  assert.ok(total > 20, 'hay desniveles en las rutas');
  const r = OUTDOOR.r_rosario_sanjose.tiles.join('');
  const trees = [...r].filter((c) => c === '#' || c === 'q' || (c >= '\uE040' && c < '\uE080')).length;
  assert.ok(trees / r.length > 0.25, 'el Bosque Grande tiene arboledas');
});

test('historias de ruta: las marcas rq_/rf_ son válidas en una partida guardada', async () => {
  const { validateSave } = await import('../src/save/validate.ts');
  const { OUTDOOR } = await import('../src/data/maps.ts');
  const flags = Object.values(OUTDOOR).flatMap((m) => (m.npcs ?? []).map((n) => n.doneFlag).filter(Boolean));
  assert.ok(flags.length > 10, 'hay misiones de ruta');
  assert.ok(flags.every((f) => /^(rq|rf)_[a-z0-9_]{1,40}$/.test(f)), 'formato de marca');
});

test('música por zona: todas las notas de las pistas son válidas y existen las zonas', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/core/audio.ts', import.meta.url), 'utf8');
  for (const name of ['cave', 'gym', 'beach', 'forest', 'sierra', 'pp', 'casino', 'ferry', 'league']) assert.ok(new RegExp(`\\n  ${name}: \\{`).test(src), `pista ${name}`);
  const seqs = [...src.matchAll(/(?:lead|bass): '([^']+)'/g)].map((m) => m[1]);
  for (const s of seqs) {
    const p = s.trim().split(/\s+/);
    for (let i = 0; i < p.length; i += 2) {
      assert.ok(p[i] === '-' || /^[A-G]#?\d$/.test(p[i]), `nota ${p[i]}`);
      assert.ok(Number.isInteger(Number(p[i + 1])), `duración ${p[i + 1]}`);
    }
  }
});

test('objetos de batalla nuevos: precisión, resistencia, concentración y repelentes', () => {
  assert.equal(ITEMS.refuerzo_precision.xstat, 'acc');
  assert.equal(ITEMS.refuerzo_resistencia.xstat, 'spd');
  assert.ok(ITEMS.concentracion.focus);
  assert.ok(ITEMS.repelente_max.repel > ITEMS.repelente_super.repel && ITEMS.repelente_super.repel > ITEMS.repelente.repel);
});

test('clima: aleatorio determinista por mapa y franja, y fijo cuando el editor lo define', async () => {
  const { weatherAt } = await import('../src/gfx/fx.ts');
  assert.equal(weatherAt('carmelo', null, 1e12), weatherAt('carmelo', null, 1e12 + 1000));
  const seen = {};
  for (let i = 0; i < 600; i++) { const w = weatherAt('colonia', null, 1e12 + i * 240000); seen[w] = (seen[w] ?? 0) + 1; }
  for (const k of ['clear', 'rain', 'storm', 'fog']) assert.ok(seen[k] > 5, `${k} ${JSON.stringify(seen)}`);
  assert.ok(seen.clear > seen.rain && seen.rain > seen.storm);
  for (const k of ['rain', 'storm', 'fog', 'clear']) assert.equal(weatherAt('x', k, 5), k);
});

test('map editor patches apply and survive a parse round trip', async () => {
  const { applyMapEdits, fitsTiles, npcKeys, mapEditsSource, parseMapEditsSource } = await import('../src/data/map-edits.ts');
  assert.deepEqual(npcKeys([{ look: 'boy' }, { look: 'boy' }, { trainer: { id: 'a' } }, { script: 'x' }]), ['look:boy', 'look:boy@1', 'tr:a', 's:x']);
  const tiles = ['#D#', '.S.', '...'];
  assert.ok(fitsTiles(tiles, ['#D#', '.S.', '~~~']));
  assert.ok(!fitsTiles(tiles, ['###', '.S.', '...']), 'a missing door is rejected');
  assert.ok(!fitsTiles(tiles, ['#D#', '.S.']), 'a smaller grid is rejected');
  const maps = { a: { tiles: [...tiles], npcs: [{ look: 'boy', x: 0, y: 2, text: ['hola'] }, { look: 'boy', x: 2, y: 2, text: ['chau'] }], items: [{ id: 'p1', x: 1, y: 2, item: 'mate' }] } };
  const edits = parseMapEditsSource(mapEditsSource({ a: {
    tiles: ['#D#', '.S.', '~..'],
    npcs: { 'look:boy': { x: 1, y: 2, text: ['buenas'] }, 'look:boy@1': { remove: true } },
    addNpcs: [{ x: 2, y: 1, look: 'girl', text: ['nueva'] }],
    items: { p1: { remove: true } }, addItems: [{ x: 0, y: 1, item: 'pokeball', id: 'ed_a_1' }],
  } }));
  applyMapEdits(maps, edits);
  const m = maps.a;
  assert.equal(m.tiles[2], '~..');
  assert.equal(m.npcs.length, 2);
  assert.deepEqual([m.npcs[0].x, m.npcs[0].text[0]], [1, 'buenas']);
  assert.equal(m.npcs[1].look, 'girl');
  assert.deepEqual(m.items.map((i) => i.id), ['ed_a_1']);
  assert.deepEqual(parseMapEditsSource(mapEditsSource({})), {});
});

test('todo camino cerrado entre ciudades tiene algo en la historia que lo abre', async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const { STOPS, CHAIN } = await import('../src/data/route.ts');
  const { EVENTS } = await import('../src/data/story.ts');
  const fs = await import('node:fs');
  const story = fs.readFileSync(new URL('../src/data/story.ts', import.meta.url), 'utf8');
  const canOpen = (flag) => {
    const id = flag.replace(/^open_/, '');
    const st = STOPS.find((x) => x.id === id);
    if (!st) return false;
    if (st.gym) return true; // winning the medal sets it (leader in story.js)
    if ((MAPS[id].npcs ?? []).some((n) => n.script === 'town_gate')) return true;
    if (Object.values(EVENTS).some((e) => e.opens === flag)) return true;
    return story.includes(`setFlag('${flag}')`);
  };
  const stuck = [];
  for (let i = 0; i < CHAIN.length - 1; i++) {
    for (const ex of Object.values(MAPS[CHAIN[i]].exits ?? {})) {
      if (ex.to !== CHAIN[i + 1] || typeof ex.req !== 'string' || !ex.req.startsWith('open_')) continue;
      if (!canOpen(ex.req)) stuck.push(`${CHAIN[i]} necesita ${ex.req}`);
    }
  }
  assert.deepEqual(stuck, []);
});

test('revancha: cada mapa pertenece al primer gimnasio por delante en la ruta', async () => {
  const { refGymOrder } = await import('../src/data/maps.ts');
  assert.equal(refGymOrder('ruta1'), 1);
  assert.equal(refGymOrder('r_ecilda_trinidad'), 1);
  assert.equal(refGymOrder('gym_trinidad'), 1);
  assert.equal(refGymOrder('palmitas'), 2);
  assert.equal(refGymOrder('fraybentos'), 3);
  assert.equal(refGymOrder('gym_mvd'), 12);
});

test('encuentros: el agua no sale en pastizal y las cuevas tienen su propio bioma', async () => {
  const { encounterList } = await import('../src/data/encounters.ts');
  const { MAPS } = await import('../src/data/maps.ts');
  const { SPECIES } = await import('../src/data/species.ts');
  const water = (sp) => SPECIES[sp].types.includes('agua');
  let checked = 0;
  for (const m of Object.values(MAPS)) {
    if (!m.enc) continue;
    assert.ok(encounterList(m, 'grass').every(([sp]) => !water(sp)), `${m.name}: agua en pastizal`);
    assert.ok(encounterList(m, 'water').every(([sp]) => water(sp)), `${m.name}: no-agua en el agua`);
    if (m.theme === 'cueva') assert.ok(encounterList(m, 'cave').length > 0, `${m.name}: cueva sin criaturas`);
    checked++;
  }
  assert.ok(checked > 20);
});

test('eventos: acertijo de ruta, puntaje del concurso y mapa del parque', async () => {
  const { SCRIPTS } = await import('../src/data/story.ts');
  const { contestScore, riddleFor, parkTiles, PARK } = await import('../src/data/events.ts');
  const { MAPS } = await import('../src/data/maps.ts');
  // riddle: right answer opens the gate, a wrong one does not
  const flags = {};
  const say = []; 
  const api = (pick) => ({ flag: (k) => !!flags[k], setFlag: (k) => { flags[k] = true; }, say: async (t) => { say.push(t); }, choose: async (o) => pick(o), sfx() {} });
  const npc = { riddleId: 'ruta1', doneFlag: 'rf_rid_ruta1', name: 'G', text: 'x' };
  const [, opts, ans] = riddleFor('ruta1');
  await SCRIPTS.route_riddle(api((o) => o.findIndex((t) => t !== opts[ans])), npc);
  assert.ok(!flags.rf_rid_ruta1);
  await SCRIPTS.route_riddle(api((o) => o.indexOf(opts[ans])), npc);
  assert.ok(flags.rf_rid_ruta1);
  // contest
  assert.ok(contestScore({ species: 'hornerito', level: 20, hp: 50, maxHp: 50 }) > contestScore({ species: 'hornerito', level: 20, hp: 5, maxHp: 50 }));
  assert.equal(parkTiles()[PARK.gate.y][PARK.gate.x], '=');
  const park = MAPS.parque_concurso;
  assert.ok(park.safari && park.contest);
  assert.ok(MAPS.canelones.npcs.some((n) => n.script === 'ev_concurso') && MAPS.canelones.contestGate);
  for (const c of ['colonia', 'sanjose', 'mercedes', 'rocha']) assert.ok(MAPS[c].npcs.some((n) => /^ev_/.test(n.script ?? '')), c);
});

test('palancas: el orden correcto abre la tranquera y un error reinicia', async () => {
  const { SCRIPTS } = await import('../src/data/story.ts');
  const flags = {};
  const api = { flag: (k) => !!flags[k], setFlag: (k, v = true) => { if (v) flags[k] = true; else delete flags[k]; }, say: async () => {}, sfx() {} };
  const mk = (lever) => ({ name: 'P', routeId: 'ruta1', lever, order: [2, 0, 1], doneFlag: 'rf_gt_ruta1' });
  await SCRIPTS.route_palanca(api, mk(0)); // wrong first lever
  assert.ok(!flags.rf_pl_ruta1_0);
  for (const k of [2, 0, 1]) await SCRIPTS.route_palanca(api, mk(k));
  assert.ok(flags.rf_gt_ruta1);
  const { MAPS } = await import('../src/data/maps.ts');
  assert.ok(Object.values(MAPS).some((m) => (m.npcs ?? []).some((n) => n.script === 'route_palanca')));
});

test('ciclovía: único camino de Tacuarembó a Tupambaé, larga, con entrenadores y sin carrera', async () => {
  const { OUTDOOR, INTERIOR, MAPS } = await import('../src/data/maps.ts');
  const { SCRIPTS } = await import('../src/data/story.ts');
  const { CHAIN } = await import('../src/data/route.ts');
  const { TILE_INFO } = await import('../src/gfx/tiles.ts');
  const k = CHAIN.indexOf('ciclovia');
  assert.deepEqual(CHAIN.slice(k - 1, k + 2), ['tacuarembo', 'ciclovia', 'tupambae']);
  const tac = OUTDOOR.tacuarembo, cic = OUTDOOR.ciclovia;
  // Tupambaé is south of Tacuarembó: the city leaves south into the Ciclovía (bike only), which runs downhill to Tupambaé
  assert.ok(!Object.values(tac.exits).some((e) => e.to === 'tupambae'));
  assert.equal(tac.exits.s?.to, 'ciclovia');
  assert.equal(tac.exits.s.req, 'got_bici');
  assert.equal(cic.exits.n?.to, 'tacuarembo');
  const south = cic.exits.s;
  assert.ok(south && south.to === 'tupambae' && south.req === 'open_tacuarembo' && south.deny.length);
  assert.ok(INTERIOR.control_ciclovia === undefined, 'el control es una casilla en la calle, sin interior');
  const cop = tac.npcs.find((n) => n.blocker && n.script === 'ciclovia_check');
  assert.ok(cop && cop.y === tac.tiles.length - 1 && cop.cond({}) && !cop.cond({ got_bici: true }), 'sin bici, el policía corta la calle al sur');
  assert.ok(Object.values(OUTDOOR.tupambae.exits).some((e) => e.to === 'ciclovia'));
  assert.ok(cic.bikeOnly && cic.tiles.length >= 140, 'la ciclovía es larga');
  assert.ok(cic.npcs.filter((n) => n.trainer).length >= 15, 'muchos entrenadores en la ciclovía');
  assert.equal(SCRIPTS.ev_carrera_juez, undefined, 'la carrera se quitó');
  assert.ok(!cic.npcs.some((n) => /carrera/.test(n.script ?? '')));
  // the paving connects the north entrance with the south exit without leaving walkable ground
  const W = cic.tiles[0].length, H = cic.tiles.length;
  const walk = (x, y) => cic.tiles[y]?.[x] !== undefined && !TILE_INFO[cic.tiles[y][x]]?.solid && cic.tiles[y][x] !== '~';
  const start = { x: [...cic.tiles[0]].findIndex((c) => !TILE_INFO[c]?.solid), y: 0 };
  assert.ok(start.x > 0);
  const seen = new Set([`${start.x},${start.y}`]); const q = [[start.x, start.y]];
  let reached = false;
  while (q.length) {
    const [x, y] = q.shift();
    if (y === H - 1) reached = true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen.has(`${nx},${ny}`) || !walk(nx, ny)) continue;
      seen.add(`${nx},${ny}`); q.push([nx, ny]);
    }
  }
  assert.ok(reached, 'de la largada (arriba) se llega bajando a la salida sur');
  assert.ok(MAPS.tupambae);
});

test('editor de mapas: un mapa agrandado desplaza a su gente y acepta más tamaño', async () => {
  const { applyMapEdits, fitsGrown } = await import('../src/data/map-edits.ts');
  const before = ['###', '#D#', '...'];
  assert.ok(fitsGrown(before, ['#####', '#####', '##D##', '.....', '.....']));
  assert.ok(!fitsGrown(before, ['##', '#D']), 'no se puede achicar');
  assert.ok(!fitsGrown(before, ['#####', '#####', '#####', '.....']), 'cambia la cantidad de puertas');
  const maps = { m: { tiles: [...before], npcs: [{ x: 1, y: 2, look: 'oldman' }], items: [{ x: 0, y: 2, item: 'mate', id: 'a' }], warps: [{ x: 2, y: 2, to: 'z', tx: 0, ty: 0 }] } };
  applyMapEdits(maps, { m: { tiles: ['#####', '#####', '##D##', '.....', '.....'], shift: { x: 1, y: 1 } } });
  assert.equal(maps.m.tiles.length, 5);
  assert.deepEqual([maps.m.npcs[0].x, maps.m.npcs[0].y], [2, 3]);
  assert.deepEqual([maps.m.items[0].x, maps.m.items[0].y], [1, 3]);
  assert.deepEqual([maps.m.warps[0].x, maps.m.warps[0].y], [3, 3]);
});

test('every music track and jingle is made of valid notes and lengths', async () => {
  const { TRACKS, JINGLES } = await import('../src/core/audio.ts');
  for (const [name, t] of Object.entries({ ...TRACKS, ...JINGLES })) {
    for (const part of ['lead', 'bass']) {
      const tok = t[part].trim().split(/\s+/);
      assert.equal(tok.length % 2, 0, `${name}.${part}: notes and lengths come in pairs`);
      for (let i = 0; i < tok.length; i += 2) {
        assert.match(tok[i], /^(-|[A-G]#?\d)$/, `${name}.${part}: bad note ${tok[i]}`);
        assert.ok(Number(tok[i + 1]) > 0, `${name}.${part}: bad length ${tok[i + 1]}`);
      }
    }
    if (t.drums) assert.match(t.drums, /^[ksh-]+$/, `${name}.drums`);
  }
});

test('long songs: every part fills its section exactly and the route theme lasts minutes', async () => {
  const { SONGS, partLength, pairs, noteMidi, parseChord, arrange } = await import('../src/core/song.ts');
  for (const [name, song] of Object.entries(SONGS)) {
    for (const id of song.order) assert.ok(song.sections[id], `${name}: missing section ${id}`);
    for (const [id, s] of Object.entries(song.sections)) {
      const want = s.bars * 8;
      for (const part of ['chords', 'lead', 'counter']) {
        if (!s[part]) continue;
        assert.equal(partLength(s[part]), want, `${name}.${id}.${part}: ${partLength(s[part])} eighths, want ${want}`);
        for (const [n] of pairs(s[part])) {
          if (part === 'chords') parseChord(n);
          else if (n !== '-') noteMidi(n);
        }
      }
      if (s.drums) assert.match(s.drums, /^[brh-]+$/, `${name}.${id}.drums`);
    }
    const { length } = arrange(song);
    const secs = (length * 60) / song.bpm / 2;
    if (name === 'route') assert.ok(secs > 180 && secs < 300, `route lasts ${secs}s`);
  }
});

test('night shifts wild odds toward shadowy creatures without removing anyone', async () => {
  const { encounterList } = await import('../src/data/encounters.ts');
  const m = { enc: { list: [['pombero', 5, 7, 10], ['yarara', 5, 7, 10], ['ceibito', 5, 7, 10]] } };
  const w = (list, k) => list.find((e) => e[0] === k)[3];
  const day = encounterList(m, 'grass', 0), night = encounterList(m, 'grass', 1);
  assert.equal(day.length, night.length);
  assert.ok(w(night, 'pombero') > w(day, 'pombero'));
  assert.ok(w(night, 'ceibito') < w(day, 'ceibito'));
});

test('wild zones: plain, forest, sand and embers hold different creatures', async () => {
  const { encounterList, tileBiome } = await import('../src/data/encounters.ts');
  const { SPECIES } = await import('../src/data/species.ts');
  const { MAPS } = await import('../src/data/maps.ts');
  // plain favours normal kinds, forest favours plants and bugs; nobody on the map's list disappears
  const m = { id: 'x', enc: { list: [['pombero', 5, 7, 10], ['yarara', 5, 7, 10], ['ceibito', 5, 7, 10], ['carpincho', 5, 7, 10]] } };
  const w = (list, k) => list.find((e) => e[0] === k)?.[3] ?? 0;
  const plain = encounterList(m, 'plain'), forest = encounterList(m, 'forest');
  assert.equal(plain.length, forest.length);
  const typed = (t) => m.enc.list.map((e) => e[0]).filter((k) => SPECIES[k].types.includes(t));
  for (const k of typed('planta')) assert.ok(w(forest, k) > w(plain, k), `${k} should be likelier in the forest`);
  // tile classification: crowded grass is forest, open grass is plain, sand only outside cities, embers are volcanic
  const trees = ['#####', '#####', '##,##', '#####', '#####'];
  const at = (rows) => (x, y) => rows[y]?.[x] ?? null;
  assert.equal(tileBiome({ id: 'x', enc: m.enc }, at(trees), 2, 2), 'forest');
  assert.equal(tileBiome({ id: 'x', enc: m.enc }, at(['.....', '..,..', '.....']), 2, 1), 'plain');
  assert.equal(tileBiome({ id: 'x', enc: m.enc }, at(['s~']), 0, 0), 'sand');
  assert.equal(tileBiome({ id: 'x', enc: m.enc }, at(['s..']), 0, 0), null);
  assert.equal(tileBiome({ id: 'colonia', enc: m.enc }, at(['s']), 0, 0), null);
  assert.equal(tileBiome({ id: 'x', enc: m.enc }, at([';']), 0, 0), 'volcanic');
  // every sandy and volcanic map has creatures that never swim, in sensible kinds
  for (const [id, map] of Object.entries(MAPS)) {
    for (const [biome, ok] of [['sand', ['tierra', 'roca', 'volador', 'bicho']], ['volcanic', ['fuego', 'tierra', 'roca']]]) {
      if (!map.enc?.list?.length || !map.tiles.join('').includes(biome === 'sand' ? 's' : ';')) continue;
      const list = encounterList(map, biome);
      if (!list.length) continue;
      assert.ok(list.every(([sp]) => !SPECIES[sp].types.includes('agua') && SPECIES[sp].types.some((t) => ok.includes(t))), `${id}: ${biome} zone has strangers`);
    }
  }
});

test('map editor: a map can choose the ground behind its trees and bushes', async () => {
  const { applyMapEdits } = await import('../src/data/map-edits.ts');
  const maps = { a: { tiles: ['..'], npcs: [], items: [] } };
  applyMapEdits(maps, { a: { ground: 's' } });
  assert.equal(maps.a.ground, 's');
});

test('favores entre pueblos: cada cadena se pide, se lleva y se cobra en orden', async () => {
  const { FAVORS, FAVOR_SCRIPTS } = await import('../src/data/favors.ts');
  const { ITEMS } = await import('../src/data/items.ts');
  assert.ok(FAVORS.length >= 12);
  for (const c of FAVORS) {
    const flags = {}, given = [], said = [];
    const api = { flag: (k) => !!flags[k], setFlag: (k) => { flags[k] = true; }, say: async (t) => { said.push(t); }, sfx() {}, give: async (k, q) => { given.push([k, q]); } };
    const npc = (role, name) => ({ name, fvId: c.id, fvRole: role });
    // a middle person says nothing useful before the request, then the request is made
    await FAVOR_SCRIPTS.fv(api, npc(1, 'mid'));
    assert.deepEqual(said.pop(), c.idle);
    await FAVOR_SCRIPTS.fv(api, npc(0, 'giver'));
    assert.equal(flags[`ev_fv_${c.id}_0`], true);
    assert.equal(given.length, 0);
    // asking again before finishing only repeats the wait line
    await FAVOR_SCRIPTS.fv(api, npc(0, 'giver'));
    assert.deepEqual(said.pop(), c.wait);
    for (let j = 1; j <= c.mids.length; j++) await FAVOR_SCRIPTS.fv(api, npc(j, 'mid'));
    await FAVOR_SCRIPTS.fv(api, npc(0, 'giver'));
    assert.equal(flags[`ev_fv_${c.id}_z`], true);
    assert.deepEqual(given, c.reward);
    for (const [k] of c.reward) assert.ok(ITEMS[k], `${c.id}: ${k} existe`);
    for (const k of Object.keys(flags)) assert.match(k, /^ev_[a-z0-9_]{1,40}$/);
  }
});

test('mini historias: cadenas de pasos con personas en mapas reales, ítems clave y sin acertijos; cada una se completa', async () => {
  const { MINI_STORIES, MS_SCRIPTS, stageOf } = await import('../src/data/mini-stories.ts');
  const { SPECIES } = await import('../src/data/species.ts');
  const { ITEMS } = await import('../src/data/items.ts');
  const { MAPS } = await import('../src/data/maps.ts');
  assert.ok(MINI_STORIES.length >= 9);
  assert.equal(MINI_STORIES.filter((m) => m.festival).length, 3);
  for (const s of MINI_STORIES) {
    const flags = {}, bag = {};
    const prizes = new Set(s.people.flatMap((p) => (p.acts ?? []).flatMap((x) => (x.prize ?? []).map(([k]) => k))));
    const placed = s.people.map((p) => {
      const n = (MAPS[p.at.map]?.npcs ?? []).find((o) => o.ms === s.id && o.msKey === p.key);
      assert.ok(n, `${s.id}/${p.key}: está en ${p.at.map}`);
      return [p, n];
    });
    const api = {
      flag: (k) => !!flags[k], setFlag: (k) => { flags[k] = true; }, say: async () => {}, sfx() {},
      give: async (k) => {
        assert.ok(ITEMS[k], `${s.id}: ítem ${k}`);
        if (prizes.has(k)) { assert.ok(s.festival, `${s.id}: solo un festival premia con objetos comunes`); assert.ok(!['key', 'quest'].includes(ITEMS[k].pocket)); assert.ok(!k.startsWith('mt_') && !ITEMS[k].held, `${s.id}: ${k} no es MT ni equipable`); return; }
        assert.ok(['key', 'quest'].includes(ITEMS[k].pocket), `${s.id}: ${k} es ítem clave`); if (!['soga', 'canoa', 'bici', 'guantes'].includes(k)) assert.equal(ITEMS[k].pocket, 'quest', `${s.id}: ${k} es un encargo y va a la pestaña Misión`); bag[k] = 1;
      },
      battle: async (t) => { assert.ok(t.team.length && t.team.every(([sp]) => SPECIES[sp]), `${s.id}: equipo de ${t.name}`); return 'win'; }, healParty() {},
      takeItem: (k) => { assert.ok(bag[k], `${s.id}: entrega ${k} sin tenerlo`); delete bag[k]; },
      wildBattle: async (sp) => { assert.ok(SPECIES[sp], `${s.id}: especie ${sp}`); return 'win'; },
      npcWalkOff: async () => {}, npcFlyOff: async () => {}, choose: async () => { throw new Error(`${s.id}: no hay elecciones ni acertijos`); },
    };
    // a story's big scene (gorriti-scene.ts) moves people, the weather and the sea: those calls only need to exist here
    const SCENE_API = ['npcWalkNextTo', 'npcWalkTo', 'npcWalkIn', 'npcFaceNpc', 'npcFacePlayer', 'playerFaceNpc', 'playerFace', 'playerWalkTo', 'pause', 'thunder', 'seaMood', 'seaRise', 'seaClear', 'showCreature', 'hideCreature', 'flash'];
    for (const k of SCENE_API) api[k] ??= async () => true;
    const give0 = api.give;
    api.give = async (k, n) => { if (s.id === 'ballena' && ITEMS[k]?.held) return; return give0(k, n); }; // the PP captain of Gorriti drops an equippable, like every PP boss
    const stage = () => stageOf(s, (k) => !!flags[k]);
    const outside = new Set(); // flags the story waits for but does not set (the Liga, the legend caught)
    if (s.opens) {
      const who = placed[0];
      await MS_SCRIPTS.ms_step(api, who[1]);
      assert.equal(stage(), 0, `${s.id}: no empieza antes de ${s.opens}`);
      flags[s.opens] = true; outside.add(s.opens);
    }
    for (let guard = 0; stage() < s.done && guard < 30; guard++) {
      const st = stage();
      const who = placed.find(([p]) => (p.acts ?? []).some((a) => a.at === st && !(a.part && flags[`ev_ms_${s.id}_p_${a.part}`])));
      assert.ok(who, `${s.id}: alguien hace avanzar la etapa ${st}`);
      for (const a of who[0].acts) if (a.at === st && a.need) { flags[a.need] = true; outside.add(a.need); }
      await MS_SCRIPTS.ms_step(api, who[1]);
    }
    assert.equal(stage(), s.done, `${s.id} completa`);
    assert.deepEqual(Object.keys(bag).filter((k) => !['soga', 'canoa', 'bici', 'guantes'].includes(k)), [], `${s.id}: no quedan encargos en la mochila`);
    for (const k of Object.keys(flags)) if (!outside.has(k)) assert.match(k, /^(ev_[a-z0-9_]{1,40}|got_[a-z]+)$/);
  }
});

test('in-game calendar: weekdays, dates, sleeping and saving', async () => {
  const cal = await import('../src/game/calendar.ts');
  const { setState } = await import('../src/game/state.ts');
  const s = newState({ name: 'Dusi', look: 'player_m' });
  setState(s);
  assert.equal(cal.weekday(), 'lunes');
  assert.equal(cal.fullText(), 'Lunes 1 de marzo · 08:00');
  cal.advanceClock(18 * 60000); // 18 real minutes = one in-game day
  assert.equal(cal.fullText(), 'Martes 2 de marzo · 08:00');
  assert.ok(cal.isDay('martes', 'jueves'));
  assert.ok(!cal.isDay('miercoles'));
  assert.equal(cal.shortText(), 'Mar 2 mar · 08:00');
  s.clock = 22 * 60 + 24 * 60 * 30; // day 31, 22:00
  assert.equal(cal.dateText(), '31 de marzo');
  assert.ok(cal.isDay('miércoles'));
  cal.sleepUntil(8);
  assert.equal(cal.fullText(), 'Jueves 1 de abril · 08:00');
  s.clock = cal.dayNumber() * 1440 + 3 * 60; // 3:00 at night: sleep until 8:00 the same day
  const day = cal.dayNumber();
  cal.sleepUntil(8);
  assert.equal(cal.dayNumber(), day);
  assert.equal(cal.timeText(), '08:00');
  assert.equal(cal.daysSince(day - 2), 2);
  // the clock is kept by save validation; old saves without it start on day 1 at 8:00
  const g = goodSave();
  g.clock = 5000;
  assert.equal(validateSave(g).data.clock, 5000);
  delete g.clock;
  assert.equal(validateSave(g).data.clock, 480);
});

test('medidor de niebla: arranca en 100 %, baja con las plantas del PP y las máquinas, y el guardado lo acepta', async () => {
  const { fogReading, PP_PLANTS, fogMachineFlags } = await import('../src/data/toxicity.ts');
  const { OUTDOOR } = await import('../src/data/maps.ts');
  assert.equal(PP_PLANTS.reduce((n, p) => n + p[2], 0), 85, 'las plantas valen 85 puntos');
  const machines = fogMachineFlags();
  const onRoutes = Object.values(OUTDOOR).flatMap((m) => (m.npcs ?? []).filter((n) => n.script === 'route_fog').map((n) => n.doneFlag));
  assert.ok(machines.length >= onRoutes.length && machines.length > 5, 'cuenta las máquinas sueltas');
  assert.equal(fogReading({}).pct, 100);
  const plants = Object.fromEntries(PP_PLANTS.map(([f]) => [f, true]));
  assert.equal(fogReading(plants).pct, 15, 'solo quedan las máquinas sueltas');
  assert.equal(fogReading({ ...plants, ...Object.fromEntries(machines.map((f) => [f, true])) }).pct, 0);
  assert.ok(fogReading({ anglo_pp: true }).pct < 100);
  const s = goodSave();
  s.bag.medidor_niebla = 1;
  assert.equal(validateSave(s).ok, false, 'sin haberlo recibido');
  s.flags.got_medidor = true;
  assert.equal(validateSave(s).ok, false, 'antes del Anglo');
});

test('naturalezas: suben 10% una estadística y bajan otra', async () => {
  const { NATURES, natureMult, natureOf } = await import('../src/data/natures.ts');
  assert.equal(Object.keys(NATURES).length, 25);
  assert.equal(Object.values(NATURES).filter((n) => !n.up).length, 5);
  assert.equal(natureMult({ uid: 'a', nature: 'audaz' }, 'atk'), 1.1);
  assert.equal(natureMult({ uid: 'a', nature: 'audaz' }, 'spe'), 0.9);
  assert.equal(natureMult({ uid: 'a', nature: 'fuerte' }, 'atk'), 1);
  assert.equal(natureOf({ uid: 'x1' }), natureOf({ uid: 'x1' }));
});

test('tipo Acero: resiste y no recibe veneno', async () => {
  const { effectiveness } = await import('../src/data/types.ts');
  assert.equal(effectiveness('veneno', ['acero']), 0);
  assert.equal(effectiveness('fuego', ['acero']), 2);
  assert.equal(effectiveness('acero', ['roca']), 2);
  assert.equal(effectiveness('normal', ['acero']), 0.5);
});

test('fiesta de la Patria Gaucha: dura dos días del reloj, arma el predio y se guarda bien', async () => {
  const { OUTDOOR } = await import('../src/data/maps.ts');
  const { SCRIPTS } = await import('../src/data/story.ts');
  const { fiestaDay, fiestaUp, FIESTA_MAP } = await import('../src/data/fiesta.ts');
  const { setState } = await import('../src/game/state.ts');
  const { TILE_INFO } = await import('../src/gfx/tiles.ts');
  const m = OUTDOOR[FIESTA_MAP];
  assert.ok(m.condTiles.length >= 20, 'decoración del predio');
  for (const t of m.condTiles) { assert.ok(TILE_INFO[t.ch], `tile ${t.ch}`); assert.equal(m.tiles[t.y][t.x], '.', 'solo sobre pasto'); }
  const games = m.npcs.filter((n) => String(n.script).startsWith('fg_'));
  for (const s of ['fg_comision', 'fg_sortija', 'fg_jineteada', 'fg_taba', 'fg_folk']) assert.ok(games.some((n) => n.script === s), s);
  for (const n of games) assert.ok(SCRIPTS[n.script], n.script);
  assert.ok(SCRIPTS.fg_intro && m.triggers.some((t) => t.script === 'fg_intro'));
  const S = newState({ name: 'Ana', look: 'player_f' });
  setState(S);
  assert.equal(fiestaDay(), 'antes'); assert.ok(fiestaUp());
  S.fiesta = { t0: 100 }; S.stats.playtime = 100 + 10 * 45; assert.equal(fiestaDay(), 1);
  S.stats.playtime = 100 + 30 * 45; assert.equal(fiestaDay(), 2);
  S.stats.playtime = 100 + 49 * 45; assert.equal(fiestaDay(), 'fin'); assert.ok(!fiestaUp());
  // the start time survives the save validation; an impossible one is dropped
  const keep = (f) => validateSave({ ...JSON.parse(JSON.stringify(S)), fiesta: f }).data?.fiesta ?? null;
  assert.deepEqual(keep({ t0: 100 }), { t0: 100 });
  assert.equal(keep({ t0: 1e9 }), null);
  assert.equal(keep(null), null);
});

test('las cinco leyendas: cada una tiene cuentero y lugar, Tabárez guía la búsqueda y cierra la historia', async () => {
  const { LEYENDAS, tabarezTalk } = await import('../src/data/leyendas.ts');
  const { MAPS } = await import('../src/data/maps.ts');
  const { SPECIES } = await import('../src/data/species.ts');
  const { ITEMS } = await import('../src/data/items.ts');
  assert.deepEqual(LEYENDAS.map((l) => l.key).sort(), Object.keys(SPECIES).filter((k) => SPECIES[k].legendary).sort());
  const legends = Object.values(MAPS).filter((m) => m.legend).map((m) => m.legend);
  for (const l of LEYENDAS) {
    assert.ok(Object.values(MAPS).some((m) => (m.npcs ?? []).some((n) => n.script === 'ley_cuento' && n.ley === l.key)), `${l.key}: tiene cuentero`);
    const L = legends.find((o) => o.species === l.key);
    assert.ok(L, `${l.key}: aparece en algún mapa`);
    assert.equal(L.flag, `caught_${l.key}`);
    const f = { champion: true };
    assert.ok(!L.cond(f) || l.needs.length === 0, `${l.key}: espera a las anteriores`);
    for (const k of l.needs) f[k] = true;
    if (l.story) { assert.ok(!L.cond(f), `${l.key}: espera su mini historia`); f[l.story] = true; }
    assert.ok(L.cond(f), `${l.key}: aparece cuando se cumplen sus condiciones`);
  }
  // the whole chain with Tabárez: news before the Liga, legends of the road rewarded in any order, then the last chapter
  const flags = { badge1: true }, got = [];
  const api = { flag: (k) => !!flags[k], setFlag: (k) => { flags[k] = true; }, say: async () => {}, ask: async () => true, give: async (k, n) => { assert.ok(ITEMS[k]); assert.ok(!k.startsWith('mt_') && !ITEMS[k].held); got.push([k, n]); } };
  assert.equal(await tabarezTalk(api), true);
  assert.equal(await tabarezTalk(api), false, 'no repite la misma noticia');
  flags.caught_ballenaplata = true;
  assert.equal(await tabarezTalk(api), true, 'escucha una leyenda del viaje antes de la Liga');
  assert.ok(flags.ev_ley_ok_ballenaplata && got.length === 1);
  flags.champion = flags.got_pluma = true;
  assert.equal(await tabarezTalk(api), true);
  assert.ok(flags.ev_ley_pampero, 'abre el capítulo del Cardenal');
  for (const step of ['ev_ms_cardenal_p_faro', 'ev_ms_cardenal_1', 'ev_ms_cardenal_2', 'ev_ms_cardenal_3']) {
    assert.equal(await tabarezTalk(api), true, `${step}: da una pista`);
    assert.ok(!flags.ev_ley_fin);
    flags[step] = true;
  }
  flags.caught_pamperon = true;
  await tabarezTalk(api);
  assert.ok(flags.ev_ley_fin && flags.ev_ley_ok_pamperon, 'cierra el registro con el Cardenal');
  assert.ok(!flags.ev_ley_cinco, 'faltan leyendas');
  for (const l of LEYENDAS) flags[`caught_${l.key}`] = true;
  await tabarezTalk(api);
  assert.ok(flags.ev_ley_cinco && LEYENDAS.every((l) => flags[`ev_ley_ok_${l.key}`]), 'las cinco, premiadas una vez cada una');
  const n = got.length;
  await tabarezTalk(api);
  assert.equal(got.length, n, 'no premia dos veces');
  // every flag of the chapter survives the save validation
  const S = newState({ name: 'Ana', look: 'player_f' });
  const chapterFlags = Object.keys(flags).filter((k) => /^ev_(ley|ms_cardenal)/.test(k));
  for (const k of chapterFlags) S.flags[k] = true;
  const v = validateSave(JSON.parse(JSON.stringify(S)));
  for (const k of chapterFlags) assert.ok(v.data?.flags?.[k], `${k} se guarda`);
  for (const k of Object.keys(flags)) if (k.startsWith('ev_')) assert.match(k, /^ev_[a-z0-9_]{1,40}$/);
});

test('Soldemayo: se atrapa en Florida, sobre la Piedra Alta, al terminar «El sol de Piedra Alta» (sin ser Campeón)', async () => {
  const { OUTDOOR, MAPS } = await import('../src/data/maps.ts');
  const L = OUTDOOR.florida.legend;
  assert.equal(L?.species, 'soldemayo');
  assert.equal(L.level, 50);
  assert.equal(OUTDOOR.florida.tiles[L.y + 1][L.x], 'ƅ', 'flota justo encima de la Piedra Alta');
  assert.ok(!L.cond({ champion: true }) && L.cond({ ev_ms_sol_3: true }));
  assert.ok(!Object.values(MAPS).some((m) => m !== OUTDOOR.florida && m.legend?.species === 'soldemayo'), 'ya no está en el Centenario');
  const s = goodSave();
  s.party.push({ ...mon('soldemayo', 50, 9), ot: s.player.id });
  s.dex.seen.push('soldemayo'); s.dex.caught.push('soldemayo');
  Object.assign(s.flags, { ev_ms_sol_1: true, ev_ms_sol_p_bandera: true, ev_ms_sol_p_clarin: true, ev_ms_sol_2: true, ev_ms_sol_3: true });
  assert.ok(validateSave(s).errors.some((x) => /Soldemayo/.test(x)), 'sin la marca de captura no vale');
  s.flags.caught_soldemayo = true;
  assert.ok(!validateSave(s).errors.some((x) => /Soldemayo/.test(x)), validateSave(s).errors.join(', '));
});

test('historia: Paolo aparece antes de Rivera, Olivera es el recluta de las tres ciudades y los ex PP vuelven al final', async () => {
  const { OUTDOOR, INTERIOR } = await import('../src/data/maps.ts');
  const { SCRIPTS } = await import('../src/data/story.ts');
  const r = OUTDOOR.r_baltasar_rivera.npcs.find((n) => n.script === 'rival_rivera');
  assert.ok(r && r.arrive && !r.cond({ rival7: true }) && r.cond({}));
  assert.ok(SCRIPTS.rival_rivera && SCRIPTS.rival_lab_post && SCRIPTS.ley_cuento);
  for (const [map, name] of [['rocha', 'Olivera'], ['cabo', 'Bruma'], ['minas', 'Garúa']]) {
    const n = OUTDOOR[map].npcs.find((o) => o.name === name && (o.text || o.ms === 'cardenal'));
    assert.ok(n, `${name} vuelve a ${map}`);
    assert.ok(!n.cond({}) && n.cond({ anglo_clear: true }));
  }
  const lab = Object.values(INTERIOR).find((m) => (m.npcs ?? []).some((n) => n.script === 'prof'));
  assert.ok(lab.npcs.some((n) => n.name === 'Almada' && n.cond({ obs_clear: true }) && !n.cond({})));
  assert.ok(lab.npcs.some((n) => n.script === 'rival_lab_post' && n.cond({ champion: true }) && !n.cond({})));
});

test('mochila: los objetos de encargo van a la pestaña Misión, quedan como ítem único y los que se entregan salen de la mochila', async () => {
  const { ITEMS, isKeyItem } = await import('../src/data/items.ts');
  const { SCRIPTS } = await import('../src/data/story.ts');
  const quest = Object.keys(ITEMS).filter((k) => ITEMS[k].pocket === 'quest');
  assert.ok(quest.length >= 15);
  for (const k of ['uru_dex', 'mapa_uruguay', 'bici', 'canoa', 'machete', 'soga', 'guantes', 'farol', 'silbato', 'pluma_azul', 'medidor_niebla']) assert.equal(ITEMS[k].pocket, 'key', `${k} es una herramienta o recuerdo: se queda en Clave`);
  for (const k of quest) { assert.ok(isKeyItem(k)); assert.equal(ITEMS[k].price, 0); }
  // every errand object is handed over somewhere: some script or mini story takes it
  const { readFileSync, readdirSync } = await import('node:fs');
  const src = readdirSync('src/data').filter((f) => f.endsWith('.ts')).map((f) => readFileSync(`src/data/${f}`, 'utf8')).join('\n');
  for (const k of quest) assert.ok(new RegExp(`takeItem\\('${k}'|take: \\[[^\\]]*'${k}'|for \\(const k of \\[[^\\]]*'${k}'[^\\]]*\\]\\) if \\(api\\.hasItem\\(k\\)\\) api\\.takeItem`).test(src), `${k}: alguien lo recibe y desaparece de la mochila`);
  assert.ok(SCRIPTS.ms_step);
});

test('gimnasio de Fray Bentos: Centro Toxicológico, todo de tipo Veneno (líder y entrenadores; el arte no cambia)', async () => {
  const { LEADERS } = await import('../src/data/story.ts');
  const { SPECIES } = await import('../src/data/species.ts');
  const { MAPS, OUTDOOR } = await import('../src/data/maps.ts');
  const L = LEADERS.anglo;
  assert.match(L.cls, /Toxicol/);
  assert.ok(L.team.every(([sp]) => SPECIES[sp].types.includes('veneno')), 'el equipo de Zoraida es de Veneno');
  const gym = MAPS.gym_frb;
  assert.match(gym.name, /Toxicol/);
  const foes = (gym.npcs ?? []).filter((n) => n.trainer);
  assert.ok(foes.length >= 2);
  for (const n of foes) assert.ok(n.trainer.team.every(([sp]) => SPECIES[sp].types.includes('veneno')), `${n.trainer.name}: equipo de Veneno`);
  assert.ok(!JSON.stringify([gym.name, gym.npcs]).match(/museo|Siniestro/i), 'el gimnasio no habla de museo ni de Siniestro');
});

test('Frigorífico Anglo: cuatro pisos, la cámara de frío se resuelve y no deja atrapado', async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const { iceReach, onExitPlatform, onStartPlatform, ICE_START, MIN_SLIDES } = await import('../src/data/ice-room.ts');
  const { TILE_INFO } = await import('../src/gfx/tiles.ts');
  const solid = (m, x, y) => !m.tiles[y]?.[x] || TILE_INFO[m.tiles[y][x]]?.solid;
  // pisos enlazados: depósito -> cámara -> oficinas -> jefa, y de vuelta
  const hop = (a, b) => assert.ok((MAPS[a].warps ?? []).some((w) => w.to === b) || MAPS[a].exitTo?.map === b, `${a} -> ${b}`);
  hop('anglo_1', 'anglo_2'); hop('anglo_2', 'anglo_3'); hop('anglo_3', 'anglo_4');
  hop('anglo_2', 'anglo_1'); hop('anglo_3', 'anglo_2'); hop('anglo_4', 'anglo_3');
  // hielo: con las personas y el objeto del piso como obstáculos, hay camino de ida y vuelta
  const ice = MAPS.anglo_2;
  const people = new Set([...(ice.npcs ?? []), ...(ice.items ?? [])].map((o) => `${o.x},${o.y}`));
  const dist = iceReach(ice.tiles, people, ICE_START);
  const goal = [...dist].filter(([k]) => onExitPlatform(...k.split(',').map(Number))).sort((a, b) => a[1] - b[1])[0];
  assert.ok(goal && goal[1] >= MIN_SLIDES, 'la cámara pide varios deslizamientos');
  const [gx, gy] = goal[0].split(',').map(Number);
  assert.ok([...iceReach(ice.tiles, people, { x: gx, y: gy }).keys()].some((k) => onStartPlatform(...k.split(',').map(Number))), 'se puede volver a la entrada');
  // cada piso: todo lo que hay en él se alcanza caminando desde donde se llega (el hielo cuenta como transitable salvo en la cámara, ya probada)
  const arrive = { anglo_1: [11, 14], anglo_3: [2, 9], anglo_4: [16, 10] };
  for (const [id, [sx, sy]] of Object.entries(arrive)) {
    const m = MAPS[id];
    const blockers = new Set((m.npcs ?? []).filter((n) => !n.arrive).map((n) => `${n.x},${n.y}`));
    const seen = new Set([`${sx},${sy}`]); const q = [[sx, sy]];
    while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + dx},${y + dy}`; if (!seen.has(k) && !solid(m, x + dx, y + dy)) { seen.add(k); q.push([x + dx, y + dy]); } } }
    // alcanzable aunque las personas bloqueen: se mira que cada objeto, escalera y persona tenga una casilla vecina libre alcanzada
    const near = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen.has(`${x + dx},${y + dy}`) || seen.has(`${x},${y}`));
    for (const o of [...(m.items ?? []), ...(m.npcs ?? []).filter((n) => !n.arrive)]) assert.ok(near(o.x, o.y), `${id}: ${o.id ?? o.look} en ${o.x},${o.y} es inalcanzable`);
    for (const w of m.warps ?? []) assert.ok(near(w.x, w.y), `${id}: escalera en ${w.x},${w.y} inalcanzable`);
    void blockers;
  }
});

test('Represa de Salto Grande: mapa propio, enlazada con Salto, y la grúa puente cruza la sala de turbinas de ida y vuelta', async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const { TILE_INFO } = await import('../src/gfx/tiles.ts');
  const { CRANE_DOCK, R1_STAIRS } = await import('../src/data/represa.ts');
  const ext = MAPS.represa_ext, sal = MAPS.salto;
  assert.ok(!ext.indoor && ext.name.includes('Represa'), 'la represa es un mapa de afuera');
  // es una zona: se pasa por el borde oeste de Salto y se vuelve por el borde este, sin puertas ni warps de edificio
  assert.equal(sal.exits?.w?.to, 'represa_ext', 'Salto sale al oeste hacia la represa');
  assert.equal(ext.exits?.e?.to, 'salto', 'la represa vuelve a Salto por el este');
  assert.ok(!(sal.warps ?? []).some((w) => w.to === 'represa_ext') && !(ext.warps ?? []).some((w) => w.to === 'salto'), 'sin warps de edificio entre Salto y la represa');
  assert.ok(!(sal.doors ?? []).some((d) => (typeof d === 'string' ? d : d.to).startsWith('represa')), 'ya no es una puerta de edificio');
  const open = (m, x) => m.tiles.map((r, y) => [y, r[x]]).filter(([, c]) => !TILE_INFO[c]?.solid).map(([y]) => y);
  const yw = open(sal, 0), ye = open(ext, ext.tiles[0].length - 1);
  assert.ok(yw.length && ye.length && yw.some((y) => ye.includes(y)), 'el camino de Salto y el de la represa quedan en la misma fila del borde');
  assert.ok(ext.warps.some((w) => w.to === 'represa_1') && MAPS.represa_1.exitTo.map === 'represa_ext');
  for (const id of ['represa_1', 'represa_2']) assert.ok(!/[TiPB]/.test(MAPS[id].tiles.join('')), `${id}: sin mesas, alfombras ni macetas de oficina`);
  // la sala de turbinas: búsqueda sobre (casilla, lado de cada plataforma)
  const m = MAPS.represa_1;
  const cranes = m.cranes;
  const solid = (c) => !!TILE_INFO[c]?.solid;
  const people = new Set((m.npcs ?? []).map((n) => `${n.x},${n.y}`));
  const start = cranes.map((c) => (m.tiles[c.path[0][1]][c.path[0][0]] === CRANE_DOCK ? 0 : 1));
  const tileOf = (x, y, ends) => {
    for (let i = 0; i < cranes.length; i++) {
      const p = cranes[i].path, k = p.findIndex(([a, b]) => a === x && b === y);
      if (k === 0 || k === p.length - 1) return (k === 0 ? 0 : 1) === ends[i] ? 'dock' : 'solid';
      if (k > 0) return 'solid';
    }
    return solid(m.tiles[y]?.[x] ?? 'x') || people.has(`${x},${y}`) ? 'solid' : 'floor';
  };
  const reach = (sx, sy, goal) => {
    const key = (x, y, e) => `${x},${y},${e.join('')}`;
    const seen = new Set([key(sx, sy, start)]); const q = [[sx, sy, start]];
    while (q.length) {
      const [x, y, e] = q.shift();
      if (x === goal[0] && y === goal[1]) return true;
      const push = (nx, ny, ne) => { const k = key(nx, ny, ne); if (!seen.has(k)) { seen.add(k); q.push([nx, ny, ne]); } };
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        cranes.forEach((c, i) => { for (const [px, py, end] of c.panels) if (px === nx && py === ny) { const ne = e.slice(); ne[i] = end; push(x, y, ne); } });
        const t = tileOf(nx, ny, e);
        if (t === 'floor') push(nx, ny, e);
        if (t === 'dock') { // subirse: la grúa lo deja en el otro muelle
          const i = cranes.findIndex((c) => [c.path[0], c.path.at(-1)].some(([a, b]) => a === nx && b === ny));
          const p = cranes[i].path, other = p[0][0] === nx && p[0][1] === ny ? p.at(-1) : p[0];
          const ne = e.slice(); ne[i] = 1 - e[i];
          push(other[0], other[1], ne);
        }
      }
    }
    return false;
  };
  assert.ok(reach(13, m.tiles.length - 2, [R1_STAIRS.x, R1_STAIRS.y + 1]), 'de la entrada a la escalera');
  assert.ok(reach(R1_STAIRS.x, R1_STAIRS.y + 1, [13, m.tiles.length - 2]), 'de la escalera a la salida (las plataformas vuelven a su lugar al entrar)');
  // sin la grúa no se llega: el canal y los fosos cortan la sala
  const walkOnly = (sx, sy) => { const s2 = new Set([`${sx},${sy}`]); const q = [[sx, sy]]; while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + dx},${y + dy}`; if (!s2.has(k) && tileOf(x + dx, y + dy, start) === 'floor') { s2.add(k); q.push([x + dx, y + dy]); } } } return s2; };
  assert.ok(!walkOnly(13, m.tiles.length - 2).has(`${R1_STAIRS.x},${R1_STAIRS.y + 1}`), 'la escalera no se alcanza caminando');
});

test('gimnasios: cada uno tiene su mecanismo, se resuelve de punta a punta y no deja atrapado', async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const { TILE_INFO } = await import('../src/gfx/tiles.ts');
  const { solveLevers, solvePushes, plowPaths, plantOrder } = await import('../src/data/gym-puzzles.ts');
  const solid = (c) => !!TILE_INFO[c]?.solid;
  const gyms = Object.entries(MAPS).filter(([id, m]) => m.indoor && m.puzzle && !/^(radio|aduana|torre)_/.test(id));
  assert.equal(gyms.length, 10, 'OSE, UTE, Quiroga, ANCAP, INAVI, Defensa, MGAP, Lavalleja, Boiso y Colonización');
  for (const [id, m] of gyms) {
    const pz = m.puzzle;
    const last = m.tiles.length - 1;
    const sim = { tiles: m.tiles, blocked: new Set((m.npcs ?? []).filter((n) => !n.arrive).map((n) => `${n.x},${n.y}`)), solid, puzzle: pz, start: [m.tiles[last].indexOf('m'), last - 1] };
    const guide = (m.npcs ?? []).find((n) => !n.trainer && n.script !== 'leader');
    assert.ok(pz.hint?.every((h) => (Array.isArray(guide.text) ? guide.text : [guide.text]).includes(h)), `${id}: el guía cuenta de qué se trata`);
    if (m.tiles.join('').match(/[ӽӾ]/)) {
      const r = solvePushes(sim);
      assert.ok(r.solved && r.pushes >= 6, `${id}: se resuelve empujando (${r.pushes} empujes)`);
      continue;
    }
    if (pz.tubs) {
      // Vivero: un camalote de la tina puesto entre las estacas abre cada cruce de las acequias
      assert.ok(!solveLevers(sim).solved, `${id}: sin camalotes las acequias cierran el paso`);
      const done = solveLevers({ ...sim, plantedAll: true });
      assert.ok(done.solved && !done.softLock && done.steps >= 20, `${id}: con los camalotes puestos se llega al líder (${done.steps} pasos)`);
      const order = plantOrder(sim);
      assert.ok(order.ok, `${id}: cada cruce tiene a mano una tina y su orilla (trabado: ${order.stuck})`);
      for (const g of pz.gates) for (const [x, y] of g.tiles) assert.equal(TILE_INFO[m.tiles[y][x]]?.name, 'estacas para el camalote', `${id}: el cruce ${g.id} está marcado con estacas`);
      const L = m.npcs.find((n) => n.script === 'leader');
      const H = m.tiles.length, W = m.tiles[0].length;
      assert.ok(Math.abs(L.x - W / 2) <= 2 && Math.abs(L.y - H / 2) <= 2, `${id}: el líder espera en el centro del gimnasio, no al fondo`);
      continue;
    }
    if (pz.plots) {
      assert.ok(!solveLevers(sim).solved, `${id}: con las parcelas sin arar las tranqueras cierran el paso`);
      const done = solveLevers({ ...sim, plowedAll: true });
      assert.ok(done.solved && !done.softLock && done.steps >= 20, `${id}: con las parcelas aradas se llega al líder (${done.steps} pasos)`);
      for (const pl of pz.plots) {
        const n = plowPaths(pl);
        assert.ok(n >= 1, `${id}: la parcela ${pl.id} se ara entera de una pasada desde su entrada`);
        assert.ok(pl.tiles.length >= 10, `${id}: la parcela ${pl.id} no es trivial (${pl.tiles.length} casillas)`);
      }
      continue;
    }
    const r = solveLevers(sim);
    if (pz.gates.some((g) => g.beatenIds)) {
      assert.ok(!r.solved, `${id}: las barreras cierran el paso hasta vencer al guardia`);
      assert.ok(solveLevers({ ...sim, beatenAll: true }).solved, `${id}: con los guardias vencidos se llega al líder`);
      continue;
    }
    assert.ok(r.solved && !r.softLock, `${id}: se llega al líder y ningún estado deja encerrado`);
    assert.ok(r.steps >= 20, `${id}: el recorrido no es trivial (${r.steps} pasos)`);
    if (!pz.period) {
      const dead = solveLevers({ ...sim, puzzle: { ...pz, levers: pz.levers.map((l) => ({ ...l, x: -9, y: -9 })) } });
      assert.ok(!dead.solved, `${id}: sin accionar nada el paso sigue cerrado`);
    }
  }
});

test('Radio de Salto: cuatro plantas, las consolas liberan los estudios, el último recluta da la llave y la Locutora espera en la dirección', async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const { TILE_INFO } = await import('../src/gfx/tiles.ts');
  const { solveLevers } = await import('../src/data/gym-puzzles.ts');
  const { EVENTS } = await import('../src/data/story.ts');
  const hop = (a, b) => assert.ok((MAPS[a].warps ?? []).some((w) => w.to === b) || MAPS[a].exitTo?.map === b, `${a} -> ${b}`);
  for (const [a, b] of [['radio_sal', 'radio_sal2'], ['radio_sal2', 'radio_sal3'], ['radio_sal3', 'radio_sal4']]) { hop(a, b); hop(b, a); }
  for (const id of ['radio_sal', 'radio_sal2', 'radio_sal3', 'radio_sal4']) assert.equal(MAPS[id].theme, 'radio');
  // estudios: sin tocar las consolas la escalera no se alcanza; con ellas sí, sin quedar encerrado
  const m = MAPS.radio_sal2;
  const solid = (c) => !!TILE_INFO[c]?.solid;
  const last = m.tiles.length - 1;
  const sim = { tiles: m.tiles, blocked: new Set(), solid, puzzle: m.puzzle, start: [m.tiles[last].indexOf('m'), last - 1] };
  const r = solveLevers(sim);
  assert.ok(r.solved && !r.softLock && r.steps >= 30, `se llega a la escalera (${r.steps} pasos) y nada deja encerrado`);
  assert.ok(!solveLevers({ ...sim, puzzle: { ...m.puzzle, levers: m.puzzle.levers.map((l) => ({ ...l, x: -9, y: -9 })) } }).solved, 'sin las consolas el estudio A sigue al aire');
  // la llave: la da el recluta que cuida la puerta de la dirección, y la puerta la pide
  const key = MAPS.radio_sal3.npcs.find((n) => n.gives === 'llave_radio');
  assert.ok(key?.trainer && key.gate, 'el último recluta entrega la llave');
  assert.equal(MAPS.radio_sal3.warps[0].needs, 'llave_radio');
  // la Locutora está en la dirección desde el principio (no aparece al vencer a todos) y después vuelve el director
  const office = MAPS.radio_sal4.npcs;
  const boss = office.find((n) => n.script === 'event_boss');
  assert.ok(boss.cond({}) && !boss.cond({ radio_clear: true }));
  const director = office.find((n) => n.script === 'event_owner');
  assert.ok(director.cond({ radio_clear: true }) && !director.cond({}));
  assert.equal(director.look, 'director_radio');
  assert.equal(EVENTS.radio.owner, director.name);
  assert.doesNotMatch(EVENTS.radio.owner, /Due/);
  // con la radio liberada no queda ningún recluta y vuelven los trabajadores
  for (const id of ['radio_sal', 'radio_sal2', 'radio_sal3']) {
    const ns = MAPS[id].npcs;
    assert.ok(ns.filter((n) => n.trainer).every((n) => !n.cond({ radio_clear: true })), `${id}: los reclutas se van`);
    assert.ok(ns.filter((n) => !n.trainer && n.cond?.({ radio_clear: true })).length >= 2, `${id}: vuelven los trabajadores`);
  }
});

test('Colonización: la tierra se ara al pisarla, un surco pisado desarma la parcela y cada parcela tiene una sola entrada', async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const { TILE_INFO } = await import('../src/gfx/tiles.ts');
  const { plowStep, plotDone, gateOpen } = await import('../src/data/gym-puzzles.ts');
  const m = MAPS.gym_trinidad;
  const pz = m.puzzle;
  assert.equal(pz.plots.length, 3);
  for (const pl of pz.plots) {
    const cells = new Set(pl.tiles.map(([x, y]) => `${x},${y}`));
    const gate = pz.gates.find((g) => g.plowed === pl.id).tiles[0];
    const ways = [];
    for (const [x, y] of pl.tiles) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${x + dx},${y + dy}`; const c = m.tiles[y + dy]?.[x + dx];
      if (!cells.has(k) && c !== undefined && !TILE_INFO[c]?.solid) ways.push(k);
    }
    assert.equal(ways.length, 1, `parcela ${pl.id}: una sola entrada (${ways.join(' ')})`);
    const [wx, wy] = ways[0].split(',').map(Number);
    assert.equal(Math.abs(wx - pl.entry[0]) + Math.abs(wy - pl.entry[1]), 1, `parcela ${pl.id}: se entra por su casilla de entrada`);
    assert.ok(pl.tiles.some(([x, y]) => Math.abs(x - gate[0]) + Math.abs(y - gate[1]) === 1), `parcela ${pl.id}: la tranquera da a la parcela`);
  }
  const A = pz.plots[0];
  const plowed = new Set();
  const st = { on: new Set(), steps: 0, beaten: () => false, plowed };
  const gA = pz.gates.find((g) => g.plowed === A.id);
  assert.equal(plowStep(pz, plowed, ...A.tiles[0]), 'plow');
  assert.equal(plowStep(pz, plowed, ...A.tiles[1]), 'plow');
  assert.equal(plowStep(pz, plowed, ...A.tiles[0]), 'reset', 'pisar un surco desarma la parcela');
  assert.equal(plowed.size, 1, 'queda arada solo la casilla donde se está parado');
  for (const t of A.tiles) plowStep(pz, plowed, ...t);
  assert.ok(plotDone(A, plowed) && gateOpen(pz, gA, st), 'arada entera, la tranquera se abre');
  assert.equal(plowStep(pz, plowed, ...A.tiles[0]), null, 'una parcela terminada ya no se desarma');
  assert.equal(plowStep(pz, plowed, 0, 0), null, 'fuera de las parcelas no pasa nada');
});

test('map editor grid tools: shapes, stamps, replace and changes', async () => {
  const { rectCells, lineCells, brushCells, copyRegion, flipH, flipV, rotate, pasteStamp, paintCells, replaceAll, changedCells, fitZoom, rectBetween } = await import('../src/map-editor/ops.ts');
  const L = new Set(['D', 'S']);
  assert.deepEqual(rectBetween({ x: 3, y: 1 }, { x: 1, y: 2 }), { x: 1, y: 1, w: 3, h: 2 });
  assert.equal(rectCells({ x: 0, y: 0 }, { x: 2, y: 2 }).length, 9);
  assert.equal(rectCells({ x: 0, y: 0 }, { x: 2, y: 2 }, false).length, 8, 'borde sin el centro');
  assert.deepEqual(lineCells({ x: 0, y: 0 }, { x: 3, y: 0 }).map((c) => c.x), [0, 1, 2, 3]);
  assert.equal(lineCells({ x: 0, y: 0 }, { x: 4, y: 2 }).length, 5);
  assert.equal(brushCells({ x: 5, y: 5 }, 3).length, 9);
  const g = ['###', '#D.', '...'].map((r) => [...r]);
  const st = copyRegion(g, { x: 1, y: 0, w: 5, h: 2 });
  assert.deepEqual(st, [['#', '#'], ['D', '.']], 'recortado al mapa');
  assert.deepEqual(flipH(st), [['#', '#'], ['.', 'D']]);
  assert.deepEqual(flipV(st), [['D', '.'], ['#', '#']]);
  assert.deepEqual(rotate([['a', 'b'], ['c', 'd']]), [['c', 'a'], ['d', 'b']]);
  const g2 = ['...', '.D.', '...'].map((r) => [...r]);
  assert.equal(pasteStamp(g2, [['~', '~'], ['~', '~']], 1, 1, L), 3, 'la puerta queda');
  assert.equal(g2[1][1], 'D');
  assert.equal(g2[2][2], '~');
  assert.equal(paintCells(g2, [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 9, y: 9 }], '#', L), 1);
  assert.equal(replaceAll(g2, '~', ',', L), 3);
  assert.equal(replaceAll(g2, '.', '#', L, { x: 0, y: 0, w: 1, h: 3 }), 2, 'solo dentro de la zona');
  assert.deepEqual(changedCells(['ab'], [['x', 'a', 'b']], { x: 1, y: 0 }), [{ x: 0, y: 0 }], 'mapa agrandado a la izquierda');
  assert.equal(fitZoom(40, 30, 16, 1300, 800), 1);
  assert.equal(fitZoom(20, 15, 16, 1300, 800), 3);
});

test('map editor patches: doors, signs and warps follow the tiles', async () => {
  const { applyMapEdits, fitsGrown } = await import('../src/data/map-edits.ts');
  const mk = () => ({ a: { tiles: ['#D#', '.S.', '...'], doors: ['x'], signs: ['hola'], warps: [{ x: 0, y: 2, to: 'b', tx: 1, ty: 1 }], npcs: [{ look: 'boy', x: 1, y: 2, text: ['hi'] }, { look: 'girl', x: 2, y: 2, script: 's', text: ['s'] }], items: [] } });
  assert.ok(!fitsGrown(['#D#'], ['#D#', 'DDD']), 'sin lista de puertas no cambia la cantidad');
  assert.ok(fitsGrown(['#D#'], ['#D#', 'DDD'], { doors: ['a', 'b', 'c', 'd'] }));
  const maps = mk();
  applyMapEdits(maps, { a: {
    tiles: ['#D#', 'DSD', '..S'], doors: ['x', { to: 'y', req: 'f' }, 'z'], signs: ['hola', 'otro'],
    warps: [{ x: 2, y: 1, to: 'c', tx: 0, ty: 0 }],
    npcs: { 'look:boy': { look: 'gaucho', wander: true }, 's:s': { look: 'cop' } },
  } });
  const m = maps.a;
  assert.deepEqual(m.doors, ['x', { to: 'y', req: 'f' }, 'z']);
  assert.deepEqual(m.signs, ['hola', 'otro']);
  assert.deepEqual(m.warps, [{ x: 2, y: 1, to: 'c', tx: 0, ty: 0 }]);
  assert.equal(m.npcs[0].look, 'gaucho');
  assert.equal(m.npcs[0].wander, true);
  assert.equal(m.npcs[1].look, 'girl', 'los eventos no cambian de aspecto');
  const bad = mk();
  applyMapEdits(bad, { a: { tiles: ['#D#', '.S.', '...'], doors: ['x', 'y'] } });
  assert.deepEqual(bad.a.doors, ['x'], 'lista de puertas con otra cantidad: se ignora');
});

test('account credentials: username and password rules', async () => {
  const { validateCredentials, signIn, AuthError } = await import('../src/save/auth.ts');
  assert.equal(validateCredentials('facu_10', 'abcdefgh'), null);
  assert.match(validateCredentials('ab', 'abcdefgh'), /usuario/);
  assert.match(validateCredentials('Facu', 'abcdefgh'), /usuario/); // lowercase only
  assert.match(validateCredentials('facu uy', 'abcdefgh'), /usuario/);
  assert.match(validateCredentials('a'.repeat(17), 'abcdefgh'), /usuario/);
  assert.match(validateCredentials('facu', 'short'), /contraseña/);
  assert.match(validateCredentials('facu', 'x'.repeat(73)), /larga/);
  // Bad input never reaches the network.
  const realFetch = globalThis.fetch;
  globalThis.fetch = () => { throw new Error('should not fetch'); };
  try { await assert.rejects(signIn('!!', 'x'), AuthError); } finally { globalThis.fetch = realFetch; }
});

test('account: server errors become Spanish messages and a failed refresh keeps the session on network errors', async () => {
  const { signUp, signIn, getAccessToken, currentUser, AuthError } = await import('../src/save/auth.ts');
  const realFetch = globalThis.fetch;
  const reply = (status, body) => async () => new Response(JSON.stringify(body), { status });
  try {
    globalThis.fetch = reply(422, { error_code: 'user_already_exists' });
    await assert.rejects(signUp('facu', 'abcdefgh'), /ya está en uso/);
    globalThis.fetch = reply(400, { error_code: 'invalid_credentials' });
    await assert.rejects(signIn('facu', 'wrongpass'), /incorrectos/);
    globalThis.fetch = reply(200, { access_token: 'a', refresh_token: 'r', expires_at: 1, expires_in: 1 });
    assert.equal(await signIn('facu', 'abcdefgh'), 'facu');
    assert.equal(currentUser(), 'facu');
    // Expired token + network failure: no token now, but the session survives.
    globalThis.fetch = () => { throw new TypeError('offline'); };
    assert.equal(await getAccessToken(), null);
    assert.equal(currentUser(), 'facu');
    // Expired token + refresh token rejected: session is dropped.
    globalThis.fetch = reply(400, { error_code: 'refresh_token_not_found' });
    assert.equal(await getAccessToken(), null);
    assert.equal(currentUser(), null);
  } finally { globalThis.fetch = realFetch; }
});

test('save slots: client count matches the server check and the local provider handles all of them', async () => {
  const { SAVE_CONFIG } = await import('../src/save/config.ts');
  const { readFileSync } = await import('node:fs');
  assert.equal(SAVE_CONFIG.slots, 10);
  const sql = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
  const checks = [...sql.matchAll(/slot (?:not )?between 1 and (\d+)/g)].map((m) => Number(m[1]));
  assert.ok(checks.length >= 3);
  for (const n of checks) assert.equal(n, SAVE_CONFIG.slots);

  const mem = new Map();
  globalThis.localStorage ??= { get length() { return mem.size; }, key: (i) => [...mem.keys()][i] ?? null, getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const { LocalStorageProvider } = await import('../src/save/provider.ts');
  const p = new LocalStorageProvider();
  for (const slot of [1, 7, 10]) await p.save(slot, { summary: { name: `S${slot}` }, savedAt: slot });
  assert.deepEqual((await p.list()).map((s) => s.slot), [1, 7, 10]);
  await p.remove(7);
  assert.deepEqual((await p.list()).map((s) => s.slot), [1, 10]);
  assert.equal(await p.load(7), null);
});

test('online save rejected by the server: progress stays on this device and loads back', async () => {
  const mem = new Map();
  globalThis.localStorage ??= { get length() { return mem.size; }, key: (i) => [...mem.keys()][i] ?? null, getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const { signIn } = await import('../src/save/auth.ts');
  const saves = await import('../src/save/index.ts');
  const realFetch = globalThis.fetch;
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
  try {
    globalThis.fetch = async () => json({ access_token: 'a', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600 });
    await signIn('facu', 'abcdefgh');
    await saves.initSaves();
    assert.equal(saves.isCloud(), true);
    const S = newState({ name: 'Facu', look: 'player_m' });
    S.stats.steps = 1234;
    // the server does not know this build and rejects every write; it has no row for the slot
    globalThis.fetch = async (url) => String(url).includes('submit_save') ? json({ ok: false, reasons: ['unknown or retired game build'] }) : json([]);
    await assert.rejects(saves.saveGame(4, S), (err) => err.backedUp === true && /versión del juego/.test(err.message));
    const list = await saves.listSaves();
    assert.equal(list.find((s) => s.slot === 4)?.summary.name, 'Facu');
    const res = await saves.loadGame(4);
    assert.equal(res.ok, true);
    assert.equal(res.fromBackup, true);
    assert.equal(res.state.stats.steps, 1234);
    // a server copy newer than the device copy wins
    const older = await saves.loadGame(4);
    globalThis.fetch = async (url) => String(url).includes('submit_save') ? json({ ok: true }) : json([{ envelope: { format: 'urumon-save', v: 1, build: 'x', savedAt: Date.now() + 60_000, data: { ...older.state, stats: { ...older.state.stats, steps: 2000 } } } }]);
    const res2 = await saves.loadGame(4);
    assert.equal(res2.fromBackup, false);
    assert.equal(res2.state.stats.steps, 2000);
    await saves.deleteSave(4);
    globalThis.fetch = async () => json([]);
    assert.equal((await saves.loadGame(4)).ok, false);
  } finally { globalThis.fetch = realFetch; saves.setSaveBackend('local'); }
});

test('shops: every shop counter is run by the same vendedor', async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const bad = [];
  let n = 0;
  for (const [id, m] of Object.entries(MAPS)) for (const npc of m.npcs ?? []) {
    if (npc.script !== 'shop' && npc.script !== 'shop_carta') continue;
    n++;
    if (npc.look !== 'vendedor') bad.push(`${id}: look ${npc.look}`);
    if ((npc.clerkName ?? 'Vendedor') !== 'Vendedor') bad.push(`${id}: name ${npc.clerkName}`);
  }
  assert.ok(n > 15, `only ${n} shop keepers found`);
  assert.deepEqual(bad, []);
});

test("looks: the mother's sprite is only for the player's mother", async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const bad = [];
  let mothers = 0;
  for (const [id, m] of Object.entries(MAPS)) for (const npc of m.npcs ?? []) {
    if (npc.look !== 'mom') continue;
    if (npc.script === 'mom') mothers++;
    else bad.push(`${id}: ${npc.name ?? npc.trainer?.name ?? npc.script ?? `${npc.x},${npc.y}`}`);
  }
  assert.equal(mothers, 1, 'the mother stands in her house');
  // people that only appear later (mini stories, favours, events, scenes, editor maps) are written in the data files
  const { readFileSync, readdirSync } = await import('node:fs');
  for (const f of readdirSync('src/data').filter((x) => /\.(ts|js)$/.test(x) && !x.startsWith('sprite-'))) {
    readFileSync(`src/data/${f}`, 'utf8').split('\n').forEach((line, i) => {
      if (!/["']mom["']/.test(line)) return;
      if (f === 'maps.ts' && /script: 'mom'/.test(line)) return; // the mother herself
      if (f === 'faces.ts' && /Madre: 'mom'/.test(line)) return; // her face in the dialog box
      bad.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(bad, []);
});

test('dialog face: the person you talk to shows their own map sprite', async () => {
  const { faceLook, setTalker, setFaceLookup, FACES } = await import('../src/data/faces.ts');
  try {
    setTalker({ name: 'Vecino', look: 'gaucho' });
    assert.equal(faceLook('Vecino'), 'gaucho');
    assert.equal(faceLook('Maestro Tabárez'), 'prof', 'another character in the same script keeps their face');
    setTalker({ look: 'hincha' });
    assert.equal(faceLook('Surfista'), 'hincha', 'a person with no name speaks with their own face');
    assert.equal(faceLook('Dr. Díaz'), FACES['Dr. Díaz']);
    setTalker(null);
    setFaceLookup((n) => (n === 'Vecina' ? [{ name: 'Vecina', look: 'abuela' }] : []));
    assert.equal(faceLook('Vecina'), 'abuela', 'the only person on the map with that name');
    assert.equal(faceLook('Vecino'), FACES.Vecino);
  } finally { setTalker(null); setFaceLookup(() => []); }
});

test('dialog face: named people on the map use the look of their character', async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const { FACES, SHARED_NAMES } = await import('../src/data/faces.ts');
  const { SCRIPTS } = await import('../src/data/story.ts');
  const bad = [];
  for (const [id, m] of Object.entries(MAPS)) for (const n of m.npcs ?? []) {
    const own = n.name ?? n.trainer?.name;
    if (own && FACES[own] && !SHARED_NAMES.has(own) && n.look !== FACES[own]) bad.push(`${id}: ${own} uses ${n.look}, not ${FACES[own]}`);
    // a person with no name whose script only ever speaks as one fixed character is that character
    if (own || !n.script || !SCRIPTS[n.script]) continue;
    const voices = [...new Set([...SCRIPTS[n.script].toString().matchAll(/name: '([^']+)'/g)].map((x) => x[1]))];
    if (voices.length === 1 && FACES[voices[0]] && !SHARED_NAMES.has(voices[0]) && n.look !== FACES[voices[0]]) bad.push(`${id}: ${n.script} speaks as ${voices[0]} with ${n.look}`);
  }
  assert.equal(MAPS.casa_artigas.npcs.find((n) => n.msKey === 'pescador')?.look, 'pescador', 'the Pescador of the canoe story');
  assert.deepEqual(bad, []);
});

test('trainers: battle portrait, map sprite and name are the same person', async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const { MINI_STORIES } = await import('../src/data/mini-stories.ts');
  const { TRAINER_PORTRAITS } = await import('../src/gfx/trainer-portraits-data.ts');
  const { FEMALE_LOOKS, MALE_YOUNG, MALE_OLD, FEMALE_YOUNG, FEMALE_OLD } = await import('../src/data/trainer-names.ts');
  const { readFileSync, readdirSync } = await import('node:fs');
  const women = new Set([...FEMALE_YOUNG, ...FEMALE_OLD, 'Zulma', 'Paula']);
  const men = new Set([...MALE_YOUNG, ...MALE_OLD, 'Anselmo', 'Rufino', 'Aldo']);
  const female = (look) => FEMALE_LOOKS.has(look) || /^leader_(inc|correo|ute|ose|ancap|defensa|dark)$|^elite[13]$|^bruma$/.test(look);
  const bad = [];
  let checked = 0;
  const check = (where, look, name, cls) => {
    checked++;
    if (!TRAINER_PORTRAITS[look]) bad.push(`${where}: look '${look}' has no battle portrait`);
    const first = String(name).replace(/^(Don|Doña)\s+/, '').split(' ')[0];
    if (female(look) && (men.has(first) || /^Don\s/.test(name))) bad.push(`${where}: ${name} drawn as a woman (${look})`);
    if (!female(look) && look !== 'swimmer' && (women.has(first) || /^Doña\s/.test(name))) bad.push(`${where}: ${name} drawn as a man (${look})`);
  };
  for (const [id, m] of Object.entries(MAPS)) for (const n of m.npcs ?? []) {
    if (!n.trainer) continue;
    if ((n.trainer.look ?? n.look) !== n.look) bad.push(`${id}: ${n.trainer.name} looks different on the map and in battle`);
    check(id, n.trainer.look ?? n.look, n.trainer.name, n.trainer.cls);
  }
  for (const s of MINI_STORIES) for (const p of s.people) for (const a of p.acts ?? []) if (a.trainer) check(`ms ${s.id}`, p.look, a.trainer.name, a.trainer.cls);
  // scripted battles: every look named next to a battle in the story data has a portrait
  for (const f of readdirSync('src/data').filter((x) => x.endsWith('.ts'))) {
    const src = readFileSync(`src/data/${f}`, 'utf8');
    for (const [, look] of src.matchAll(/cls: [^\n]*?look: '([a-z_0-9]+)'/g)) if (!TRAINER_PORTRAITS[look]) bad.push(`${f}: battle look '${look}' has no portrait`);
  }
  assert.deepEqual(bad, []);
  assert.ok(checked > 250, `only ${checked} trainers checked`);
  assert.ok(TRAINER_PORTRAITS['back:player_m'] && TRAINER_PORTRAITS['back:player_f']);
});

test('caves always use the night odds, whatever the clock', async () => {
  const { encounterList } = await import('../src/data/encounters.ts');
  const { MAPS } = await import('../src/data/maps.ts');
  const cave = Object.values(MAPS).find((m) => m.theme === 'cueva' && (m.enc?.list ?? []).some(([sp]) => SPECIES[sp].types.includes('veneno') || SPECIES[sp].types.includes('siniestro')));
  assert.ok(cave, 'hay una cueva con criaturas nocturnas');
  assert.deepEqual(encounterList(cave, 'cave', 0), encounterList(cave, 'cave', 1));
});

test('outdoor NPCs have a night dialogue that never talks about the sun', async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const { NIGHT_TALK, NIGHT_POOL, NIGHT_SWAP, nightTalk } = await import('../src/data/night-talk.ts');
  const sunny = /(^|[^\wáéíóúñ])(sol|soleado|calor|caluroso|siesta|buen d[ií]a|buenos d[ií]as|buenas tardes|atardecer|esta tarde)(?![\wáéíóúñ])/i;
  for (const lines of [...Object.values(NIGHT_TALK), ...NIGHT_POOL, ...Object.values(NIGHT_SWAP).map((s) => [s])]) {
    for (const l of lines) assert.ok(!sunny.test(l), `línea nocturna con sol: ${l}`);
  }
  let total = 0, own = 0;
  for (const m of Object.values(MAPS)) {
    if (m.indoor) continue;
    for (const d of m.npcs ?? []) {
      if (d.trainer || d.script || d.critter || !d.text || d.blocker || d.gate) continue;
      total++;
      const t = Array.isArray(d.text) ? d.text : [d.text];
      if (NIGHT_TALK[t[0]]) own++;
      assert.notDeepEqual(nightTalk(d.text, d.x, d.y), t, `${t[0]}: mismo diálogo de día y de noche`);
    }
  }
  assert.ok(own >= total * 0.9, `solo ${own} de ${total} NPC al aire libre tienen diálogo nocturno propio`);
});

test('map layers: the editor patch adds an "encima" and a collision layer that wins over the tile', async () => {
  const { applyMapEdits } = await import('../src/data/map-edits.ts');
  const { collAt, cellSolid } = await import('../src/gfx/tiles.ts');
  const maps = { a: { name: 'A', tiles: ['#..', '...'], npcs: [], items: [] } };
  applyMapEdits(maps, { a: { top: ['  #', '   '], coll: ['o x', '   '] } });
  assert.deepEqual(maps.a.top, ['  #', '   ']);
  assert.equal(collAt(maps.a, 0, 0), false); // a tree made passable
  assert.equal(collAt(maps.a, 2, 0), true); // open grass blocked
  assert.equal(collAt(maps.a, 1, 0), null);
  assert.equal(cellSolid(maps.a, maps.a.tiles, 0, 0), false);
  assert.equal(cellSolid(maps.a, maps.a.tiles, 2, 0), true);
  assert.equal(cellSolid(maps.a, maps.a.tiles, 1, 1), false);
  // a layer of the wrong size is ignored
  const maps2 = { b: { name: 'B', tiles: ['...'], npcs: [], items: [] } };
  applyMapEdits(maps2, { b: { coll: ['xx'] } });
  assert.equal(maps2.b.coll, undefined);
});

test('edge pieces: neighbour masks and the smart brush', async () => {
  const { edgeMask, pieceKey, N, E, S, W, NE } = await import('../src/gfx/edges.ts');
  const { smartSmooth } = await import('../src/map-editor/ops.ts');
  const map = ['.....', '.~~~.', '.~~~.', '.....'];
  // top-left water cell: open to the north and west, joined east and south (and the diagonal between them)
  assert.equal(edgeMask(map, 1, 1, 'water'), E | S | 8);
  // the map edge counts as part of the mass, so a lake at the border has no bank there
  assert.equal(edgeMask(['~~', '~~'], 0, 0, 'water'), 255);
  // a diagonal only counts when both sides next to it are in the mass
  assert.equal(edgeMask(['.~', '~~'], 0, 1, 'water') & NE, 0);
  assert.equal(pieceKey(['~~~', '~~~', '~~~'], 1, 1), '~');
  assert.notEqual(pieceKey(map, 1, 1), '~');
  // fences join only along their four sides
  assert.equal(edgeMask(['FFF'], 1, 0, 'fence'), E | W);
  assert.equal(edgeMask(['.F.', '.F.'], 1, 0, 'fence'), S);
  // smart brush: a notch with terrain on three sides is filled, and a diagonal path gets a joining step
  const g = ['.....', '.~.~.', '.~~~.', '.....'].map((r) => [...r]);
  smartSmooth(g, [{ x: 1, y: 1 }], '~');
  assert.equal(g[1][2], '~');
  const p = ['=....', '.=...', '.....'].map((r) => [...r]);
  const ch = smartSmooth(p, [{ x: 1, y: 1 }], '=');
  assert.equal(ch.length, 1);
  assert.ok(p[0][1] === '=' || p[1][0] === '=');
  // protected cells are never painted
  const q = ['.....', '.~.~.', '.~~~.'].map((r) => [...r]);
  smartSmooth(q, [{ x: 1, y: 1 }], '~', (x, y) => x === 2 && y === 1);
  assert.equal(q[1][2], '.');
  void N; void S; void W;
});

test('elevation: plateau edges are cliffs, steps cross them', async () => {
  const { cliffAt, dropSides, collAt, elevAt } = await import('../src/gfx/tiles.ts');
  const m = { tiles: ['.....', '.....', '..ʎ..', '.....'], elev: [' 111 ', ' 111 ', ' 111 ', '     '] };
  assert.equal(elevAt(m, 2, 1), 1);
  assert.equal(elevAt(m, 0, 0), 0);
  assert.equal(dropSides(m, 2, 1), 0); // inside the plateau
  assert.equal(dropSides(m, 1, 1), 8); // drops to the west
  assert.equal(cliffAt(m, m.tiles, 1, 1), true);
  assert.equal(cliffAt(m, m.tiles, 2, 2), false); // the steps
  assert.equal(cliffAt(m, m.tiles, 0, 0), false); // low ground is never a cliff
  assert.equal(collAt(m, 3, 2), true);
  assert.equal(collAt({ ...m, coll: ['     ', '   o ', '     ', '     '] }, 3, 1), false); // the collision layer wins
});

test('towns: city sets pave the streets, doors and plazas stay reachable', async () => {
  const { themeOf, CITY_SETS } = await import('../src/gfx/tiles.ts');
  const { edgeFamily } = await import('../src/gfx/edges.ts');
  const { townMap } = await import('../src/data/guide.ts');
  const { MAPS } = await import('../src/data/maps.ts');
  // every city set's map uses it, only for the tiles the set redraws
  for (const id of Object.keys(CITY_SETS)) if (MAPS[id]) assert.equal(MAPS[id].set, id, id);
  assert.equal(themeOf(MAPS.salto, 'c'), `${MAPS.salto.theme ?? ''}+salto`);
  assert.equal(themeOf(MAPS.salto, '.'), MAPS.salto.theme ?? null);
  assert.equal(edgeFamily('c'), 'street');
  // a door set back from the street gets a paved walk; a plaza goes beside a street
  const m = { tiles: ['###########', '#.........#', '#.HDH.....#', '#.........#', '#.........#', '#.........#', '#.........#', '#.........#', '#.........#', '#.........#', '#cccccccccc', '###########'] };
  const st = townMap(m, { city: true, plaza: true });
  assert.equal(st.walks, 1);
  assert.equal(m.tiles[3][3], 'c');
  assert.equal(st.plaza, 1);
  assert.ok(m.tiles.some((r) => r.includes('Γ')));
});

test('rutas con manifestación o paso bloqueado no se pueden rodear sin resolver el mecanismo', async () => {
  const { OUTDOOR } = await import('../src/data/maps.ts');
  const { TILE_INFO, cliffAt } = await import('../src/gfx/tiles.ts');
  const solid = (c) => c === undefined || !!TILE_INFO[c]?.solid;
  const walkFrom = (m, starts, blocked) => {
    const w = m.tiles[0].length, h = m.tiles.length;
    const seen = new Set(), q = [];
    for (const [sx, sy] of starts) { const k = `${sx},${sy}`; if (!blocked.has(k)) { seen.add(k); q.push([sx, sy]); } }
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const k = `${nx},${ny}`;
        if (seen.has(k) || blocked.has(k)) continue;
        const ch = m.tiles[ny][nx];
        if (solid(ch) || ch === '~' || ch === 'λ' || cliffAt(m, m.tiles, nx, ny)) continue;
        seen.add(k); q.push([nx, ny]);
      }
    }
    return seen;
  };
  let checked = 0;
  for (const [id, m] of Object.entries(OUTDOOR)) {
    if (!(id.startsWith('r_') || id.startsWith('ruta'))) continue;
    const gates = (m.npcs ?? []).filter((n) => n.blocker && n.id && String(n.id).startsWith('rf_gt_'));
    if (!gates.length) continue;
    const w = m.tiles[0].length, h = m.tiles.length;
    const sides = Object.keys(m.exits ?? {}).filter((s) => m.exits[s]);
    if (sides.length < 2) continue;
    const sideCells = (side) => {
      const out = [];
      if (side === 'w') for (let y = 0; y < h; y++) if (!solid(m.tiles[y][0])) out.push([0, y]);
      if (side === 'e') for (let y = 0; y < h; y++) if (!solid(m.tiles[y][w - 1])) out.push([w - 1, y]);
      if (side === 'n') for (let x = 0; x < w; x++) if (!solid(m.tiles[0][x])) out.push([x, 0]);
      if (side === 's') for (let x = 0; x < w; x++) if (!solid(m.tiles[h - 1][x])) out.push([x, h - 1]);
      return out;
    };
    const a = sideCells(sides[0]), b = sideCells(sides[1]);
    if (!a.length || !b.length) continue;
    const blocked = new Set(gates.map((g) => `${g.x},${g.y}`));
    const reachBlocked = walkFrom(m, a, blocked);
    assert.ok(!b.some(([x, y]) => reachBlocked.has(`${x},${y}`)), `${id}: la manifestación/balsa cierra el paso sin huecos para rodearla`);
    const reachOpen = walkFrom(m, a, new Set());
    assert.ok(b.some(([x, y]) => reachOpen.has(`${x},${y}`)), `${id}: al despejarse el paso se cruza de punta a punta`);
    checked++;
  }
  assert.ok(checked >= 4, `se verificaron ${checked} rutas con palancas/manifestación`);
});

test('Torre de Niebla: está en Artigas (no en Rivera), tiene cuatro plantas y la sala de difusores se despeja cerrando sus válvulas', async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const { TILE_INFO } = await import('../src/gfx/tiles.ts');
  const { solveLevers } = await import('../src/data/gym-puzzles.ts');
  const doors = (id) => (MAPS[id].doors ?? []).map((d) => (typeof d === 'string' ? d : d.to));
  assert.ok(doors('artigas').includes('torre_1'), 'la puerta de la torre está en Artigas');
  assert.ok(!doors('rivera').includes('torre_1'), 'Rivera ya no tiene la torre');
  assert.ok(doors('rivera').includes('aduana_riv') && doors('rivera').includes('gym_riv'));
  assert.ok(MAPS.artigas.signs.some((t) => t.startsWith('TORRE DE NIEBLA')) && !MAPS.rivera.signs.some((t) => t.includes('TORRE')));
  const hop = (a, b) => assert.ok((MAPS[a].warps ?? []).some((w) => w.to === b) || MAPS[a].exitTo?.map === b, `${a} -> ${b}`);
  for (const [a, b] of [['torre_1', 'torre_2'], ['torre_2', 'torre_3']]) { hop(a, b); hop(b, a); }
  for (const id of ['torre_1', 'torre_2', 'torre_3']) assert.equal(MAPS[id].theme, 'torre');
  // la sala de difusores: sin cerrar los tres difusores la cortina tapa la escalera
  const m = MAPS.torre_2;
  const solid = (c) => !!TILE_INFO[c]?.solid;
  const up = MAPS.torre_1.warps.find((w) => w.to === 'torre_2');
  const sim = { tiles: m.tiles, blocked: new Set(), solid, puzzle: m.puzzle, start: [up.tx, up.ty] };
  const r = solveLevers(sim);
  assert.ok(r.solved && !r.softLock && r.steps >= 40, `se llega a la escalera (${r.steps} pasos)`);
  assert.ok(!solveLevers({ ...sim, puzzle: { ...m.puzzle, levers: m.puzzle.levers.slice(0, 2) } }).solved, 'con un difusor soplando la cortina sigue');
  assert.ok(m.fogRoom && m.puzzle.keep, 'las válvulas quedan cerradas (flags de historia)');
  // al volver de arriba se llega a la escalera de la sala, que da al nicho: con las válvulas guardadas la cortina ya no está
  assert.ok(m.puzzle.gates[0].allLevers.every((id) => m.puzzle.levers.some((l) => l.id === id)));
  // liberada la torre, la cortina queda abierta aunque las válvulas no se carguen (antes volvía a cerrarse y encerraba)
  const { applyPuzzle, openedPuzzle, OPEN_STATE } = await import('../src/data/gym-puzzles.ts');
  const open = m.tiles.slice(); applyPuzzle(open, openedPuzzle(m.puzzle), OPEN_STATE);
  for (const [x, y] of m.puzzle.gates[0].tiles) assert.notEqual(open[y][x], m.puzzle.gates[0].closed);
  // entre pisos, escaleras de dos tramos con descanso (no puertas), cada una en otro lugar del piso
  const { stairStepOk } = await import('../src/data/stairs.ts');
  const tops = [];
  for (const id of ['torre_1', 'torre_2']) {
    const st = MAPS[id].stairs;
    assert.ok(st.filter((c) => c.kind === 'landing').length >= 1 && new Set(st.filter((c) => c.kind === 'flight').map((c) => c.dir)).size >= 2, `${id}: dos tramos con descanso`);
    assert.ok(!MAPS[id].tiles.join('').includes('Ӻ'), `${id}: sin la escalera-puerta de antes`);
    const top = st.at(-1); tops.push(`${top.x < MAPS[id].tiles[0].length / 2 ? 'izq' : 'der'}${top.y < MAPS[id].tiles.length / 2 ? 'arriba' : 'abajo'}`);
    // a la escalera no se sube por el costado: solo por el pie del primer tramo
    const f = st[1]; const side = f.dir === 'n' || f.dir === 's' ? [f.x + 1, f.y] : [f.x, f.y + 1];
    assert.ok(!stairStepOk(st, side[0], side[1], f.x, f.y), `${id}: no se entra por la baranda`);
  }
  assert.notEqual(tops[0], tops[1], 'las escaleras no están en el mismo rincón');
  assert.ok(!MAPS.torre_3.stairs && MAPS.torre_3.warps.length === 1 && MAPS.torre_3.tiles.join('').includes('Ⴗ'), 'a la cima se llega por el hueco de la bajada');
  // Bruma espera en la cima y al vencerla la baliza se apaga
  const bruma = MAPS.torre_3.npcs.find((n) => n.script === 'bruma2');
  assert.ok(bruma.cond({}) && !bruma.cond({ torre_clear: true }));
  assert.ok(MAPS.torre_3.flagTiles.length === 2 && MAPS.torre_3.tiles.join('').includes('Ⴏ'));
  for (const id of ['torre_1', 'torre_2', 'torre_3']) assert.ok(MAPS[id].npcs.filter((n) => n.trainer).every((n) => !n.cond({ torre_clear: true })), `${id}: los reclutas se van`);
});

test('Aduana de Rivera: control de frontera con carriles y escáneres, depósito de decomisos y jefatura', async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const { TILE_INFO } = await import('../src/gfx/tiles.ts');
  const { applyPuzzle } = await import('../src/data/gym-puzzles.ts');
  const { EVENTS } = await import('../src/data/story.ts');
  const { SCANNER_ON } = await import('../src/data/aduana.ts');
  const hop = (a, b) => assert.ok((MAPS[a].warps ?? []).some((w) => w.to === b) || MAPS[a].exitTo?.map === b, `${a} -> ${b}`);
  hop('aduana_riv', 'aduana_riv2'); hop('aduana_riv2', 'aduana_riv');
  const m = MAPS.aduana_riv;
  assert.equal(m.theme, 'aduana');
  // ya no es la misma sala que la torre: piezas propias en cada una
  const own = (id, chars) => [...chars].filter((c) => MAPS[id].tiles.join('').includes(c)).length;
  assert.ok(own('aduana_riv', 'ႠႡႢႣႤႦႧႨႩ') >= 7 && own('torre_1', 'ႠႡႢႣႤႦႧႨ') === 0, 'la aduana tiene carriles, escáneres, rayos X y depósito');
  assert.ok(own('torre_2', 'ႪႫႬႭ') >= 3 && own('aduana_riv', 'ႪႫႬႭ') === 0, 'la torre tiene difusores, cortina y tanques');
  assert.notDeepEqual(MAPS.aduana_riv.tiles, MAPS.torre_1.tiles);
  // recorrido: un pórtico en rojo no deja entrar (devuelve a la fila), salir siempre se puede
  const solid = (c) => !!TILE_INFO[c]?.solid;
  const pz = m.puzzle;
  const last = m.tiles.length - 1;
  const start = [m.tiles[last].indexOf('m'), last - 1];
  const solve = (levers) => {
    const tilesFor = (mask) => { const t = [...m.tiles]; applyPuzzle(t, { ...pz, levers }, { on: new Set(levers.filter((_, i) => mask & (1 << i)).map((l) => l.id)), steps: 0, beaten: () => false }); return t; };
    const seen = new Set([`${start}|0`]);
    const q = [[...start, 0]];
    while (q.length) {
      const [x, y, mask] = q.shift();
      if (x === pz.goal[0] && y === pz.goal[1]) return true;
      const t = tilesFor(mask);
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const nx = x + dx, ny = y + dy, c = t[ny]?.[nx];
        const li = levers.findIndex((l) => l.x === nx && l.y === ny);
        if (li >= 0) { const k = `${x},${y}|${mask ^ (1 << li)}`; if (!seen.has(k)) { seen.add(k); q.push([x, y, mask ^ (1 << li)]); } continue; }
        if (c == null || solid(c) || (c === SCANNER_ON && dy < 0)) continue;
        const k = `${nx},${ny}|${mask}`;
        if (!seen.has(k)) { seen.add(k); q.push([nx, ny, mask]); }
      }
    }
    return false;
  };
  assert.ok(solve(pz.levers), 'con los paneles se llega a la escalera del depósito');
  assert.ok(!solve([]), 'sin tocar los paneles el carril del depósito sigue en rojo');
  assert.ok(!TILE_INFO[SCANNER_ON].solid && m.alarm && !solid(m.tiles[m.alarm.y][4]), 'la alarma devuelve a una fila caminable');
  // el inspector espera en el despacho y después vuelve el administrador
  const office = MAPS.aduana_riv2.npcs;
  const boss = office.find((n) => n.script === 'event_boss');
  assert.ok(boss.cond({}) && !boss.cond({ aduana_clear: true }));
  const owner = office.find((n) => n.script === 'event_owner');
  assert.equal(EVENTS.aduana.owner, owner.name);
  for (const id of ['aduana_riv', 'aduana_riv2']) assert.ok(MAPS[id].npcs.filter((n) => n.trainer).every((n) => !n.cond({ aduana_clear: true })), `${id}: los reclutas se van`);
});

test('guardado: las válvulas de la Torre de Niebla son flags válidas', () => {
  const s = goodSave();
  Object.assign(s.flags, { tw_e1: true, tw_e2: true, tw_e3: true });
  const r = validateSave(s);
  assert.equal(r.ok, true, r.errors.join(', '));
  assert.ok(r.data.flags.tw_e3);
});

test('Mi Zoo: cuatro sectores con criaturas propias; las de agua solo en las lagunas', async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const { encounterList, tileBiome, parkZone } = await import('../src/data/encounters.ts');
  const m = MAPS.safari;
  const at = (x, y) => m.tiles[y]?.[x];
  const seen = new Map();
  m.tiles.forEach((row, y) => [...row].forEach((c, x) => {
    const z = parkZone(m, x, y);
    assert.ok(z, `sin sector en ${x},${y}`);
    if (c !== ',') return;
    const l = encounterList(m, tileBiome(m, at, x, y), 0, x, y);
    assert.ok(l.length >= 8, `${z.id} con pocas criaturas`);
    assert.ok(l.every(([sp]) => !SPECIES[sp].types.includes('agua')), `${z.id}: criatura de agua en el pasto`);
    seen.set(z.id, new Set(l.map((e) => e[0])));
  }));
  assert.deepEqual([...seen.keys()].sort(), ['banado', 'monte', 'pampa', 'sierra']);
  // cada sector tiene su gente: ninguna lista es igual a otra
  const ids = [...seen.values()].map((s) => [...s].sort().join());
  assert.equal(new Set(ids).size, 4);
  const water = encounterList(m, 'water', 0, 40, 29);
  assert.ok(water.length >= 4 && water.every(([sp]) => SPECIES[sp].types.includes('agua')));
  assert.ok(m.tiles.join('').length > 60 * 40, 'el parque es grande');
});

test('guardado: repelentes súper y máximo conservan hasta 250 pasos', () => {
  const s = goodSave();
  s.repel = 250;
  const r = validateSave(s);
  assert.equal(r.ok, true, r.errors.join(', '));
  assert.equal(r.data.repel, 250);
});

test('inmunidades de estado, prioridad de Premonición y rasgos criollos', async () => {
  const { traitOf, traitIdOf } = await import('../src/data/traits.ts');
  for (const k of Object.keys(SPECIES)) {
    const tr = traitOf(k);
    assert.ok(tr?.name && tr?.desc, `falta rasgo para ${k}`);
  }
  assert.equal(MOVES.premonicion.fx.prio, 1);
  // Onda Trueno no afecta a Tierra; Tóxico no envenena a Acero
  const elec = createCreature('luciernito', 25, { rng: new Rng(1), moves: ['onda_trueno'] });
  const ground = createCreature('mulitin', 25, { rng: new Rng(2), moves: ['placaje'] });
  const e1 = new BattleEngine({ party: [elec], foes: [ground], wild: true, seed: 7 });
  e1.turn({ type: 'move', index: 0 });
  assert.equal(ground.status, null, 'Tierra es inmune a Onda Trueno');

  const aceroKey = Object.keys(SPECIES).find((k) => SPECIES[k].types.includes('acero'));
  const poisoner = createCreature('yararita', 30, { rng: new Rng(3), moves: ['toxico'] });
  const steel = createCreature(aceroKey, 30, { rng: new Rng(4), moves: ['placaje'] });
  const e2 = new BattleEngine({ party: [poisoner], foes: [steel], wild: true, seed: 11 });
  e2.turn({ type: 'move', index: 0 });
  assert.equal(steel.status, null, 'Acero es inmune a Tóxico');

  // Coraza evita el daño de retroceso propio
  const armoredKey = Object.keys(SPECIES).find((k) => traitIdOf(k) === 'coraza');
  const armored = createCreature(armoredKey, 30, { rng: new Rng(5), moves: ['derribo'] });
  const dummy = createCreature('carpinchito', 30, { rng: new Rng(6), moves: ['grunido'] });
  const startHp = armored.hp;
  const e3 = new BattleEngine({ party: [armored], foes: [dummy], wild: true, seed: 3 });
  e3.turn({ type: 'move', index: 0 });
  assert.equal(armored.hp, startHp, 'Coraza anula el retroceso de Derribo');
});

test('clima oriental en combate: lluvia, niebla y viento pampero', () => {
  const water = makeBattler(mon('carpinchito', 20, 1));
  const target = makeBattler(mon('mulitin', 20, 2));
  const clearDmg = computeDamage(water, target, MOVES.hidropulso, new Rng(5), { forceCrit: false, forceRoll: 1, weather: 'clear' }).dmg;
  const rainDmg = computeDamage(water, target, MOVES.hidropulso, new Rng(5), { forceCrit: false, forceRoll: 1, weather: 'rain' }).dmg;
  assert.ok(rainDmg > clearDmg, 'la lluvia potencia Agua');

  // Viento Cortante despeja la niebla y activa el pampero
  const flyer = createCreature('teruterito', 25, { rng: new Rng(8), moves: ['viento_cortante'] });
  const foe = createCreature('carpinchito', 40, { rng: new Rng(9), moves: ['grunido'] });
  const e = new BattleEngine({ party: [flyer], foes: [foe], wild: true, seed: 42, weather: 'fog' });
  const ev = e.turn({ type: 'move', index: 0 });
  assert.equal(e.weather, 'pampero');
  assert.ok(ev.some((x) => x.t === 'weather' && x.weather === 'pampero'));
});

test('clima y hora: todos los tipos tienen un cielo a favor, y ningún clima decide solo un combate', async () => {
  const { WEATHER_POWER, WEATHER_GUARD, WEATHER_SURE_HIT, weatherMult } = await import('../src/game/battle-engine.ts');
  const { TYPES } = await import('../src/data/types.ts');
  for (const t of Object.keys(TYPES)) {
    const helped = Object.keys(WEATHER_POWER).some((w) => (WEATHER_POWER[w][t] ?? 1) > 1 || (WEATHER_GUARD[w][t] ?? 1) < 1 || !!WEATHER_SURE_HIT[w]?.includes(t));
    assert.ok(helped, `${t}: ningún clima ni hora lo favorece`);
  }
  for (const w of Object.keys(WEATHER_POWER)) for (const t of Object.keys(TYPES)) {
    const m = weatherMult(w, t, ['normal']);
    assert.ok(m >= 0.8 && m <= 1.2, `${w}/${t}: ${m} fuera de 0.8-1.2`);
  }
  // de día el Fuego pega más y de noche el Bicho; la Roca aguanta la sudestada
  const fire = makeBattler(mon('tejuchispa', 20, 1)), bug = makeBattler(mon('mulitin', 20, 2));
  const hit = (a, d, mv, weather) => computeDamage(a, d, MOVES[mv], new Rng(5), { forceCrit: false, forceRoll: 1, weather }).dmg;
  const fireMove = Object.keys(MOVES).find((k) => MOVES[k].type === 'fuego' && MOVES[k].power > 0);
  assert.ok(hit(fire, bug, fireMove, 'day') > hit(fire, bug, fireMove, 'clear'));
  assert.ok(hit(fire, bug, fireMove, 'rain') < hit(fire, bug, fireMove, 'clear'));
  assert.equal(weatherMult('storm', 'agua', ['roca']), 1.2 * 0.9);
  assert.equal(weatherMult('clear', 'fuego', ['planta']), 1, 'adentro no cambia nada');

  const { encounterList } = await import('../src/data/encounters.ts');
  const m = { id: 'x', enc: { list: [['tejuchispa', 3, 5, 10], ['mulitin', 3, 5, 10]] } };
  const w = (list, sp) => list.find((e) => e[0] === sp)[3];
  const types = (sp) => SPECIES[sp].types;
  const rain = encounterList(m, 'grass', 0, undefined, undefined, 'rain'), dry = encounterList(m, 'grass', 0);
  for (const sp of ['tejuchispa', 'mulitin']) {
    const boosted = types(sp).some((t) => ['tierra', 'bicho', 'planta'].includes(t));
    assert.equal(w(rain, sp) > w(dry, sp), boosted, `${sp}: lluvia`);
  }
});

test('IA inteligente: elige mejor relevo, reserva al As y emite diálogos en combate', () => {
  const playerFire = createCreature('tejuchispa', 30, { rng: new Rng(1), moves: ['parrillada'] });
  const leadWeak = createCreature('ceibito', 5, { rng: new Rng(2), moves: ['placaje'] });
  const grassMid = createCreature('ceibito', 20, { rng: new Rng(3), moves: ['latigo_cepa'] });
  const waterCounter = createCreature('carpinchito', 20, { rng: new Rng(4), moves: ['hidropulso'] });
  const aceLast = createCreature('carpinchon', 35, { rng: new Rng(5), moves: ['cascada'] });
  const trainer = { id: 'leader_test', name: 'Lucía', ai: 'smart', aceIvs: [15, 15, 15, 15, 15, 15], aceLine: '¡Marea alta!', healLine: 'Agua limpia.', items: ['mate'] };
  const e = new BattleEngine({ party: [playerFire], foes: [leadWeak, grassMid, waterCounter, aceLast], wild: false, trainer, seed: 10 });
  const ev1 = e.turn({ type: 'move', index: 0 });
  const nxt1 = ev1.find((x) => x.t === 'foeNext');
  assert.equal(nxt1.index, 2, 'elige a la criatura de Agua antes que Planta y guarda el As para el final');

  // Cuando solo queda el As, emite aceAura y bark
  grassMid.hp = 0;
  waterCounter.hp = 0;
  const sent = e.sendFoe(3);
  assert.ok(sent.some((x) => x.t === 'aceAura'));
  assert.ok(sent.some((x) => x.t === 'bark' && x.text === '¡Marea alta!'));
});

test('rueda del mate: movimientos recordables siempre son legales en el guardado', async () => {
  const { relearnableMoves } = await import('../src/game/creature.ts');
  const s = goodSave();
  const c = createCreature('ceibarbol', 42, { rng: new Rng(12) });
  c.ot = s.player.id;
  s.party = [c];
  s.flags.starter_ceibito = true;
  s.dex.seen.push('ceibarbol');
  s.dex.caught.push('ceibarbol');
  const pool = relearnableMoves(c);
  assert.ok(pool.length >= 2, 'una evolución alta tiene ataques previos para recordar');
  c.moves[0] = { id: pool[0], pp: MOVES[pool[0]].pp };
  const r = validateSave(s);
  assert.equal(r.ok, true, r.errors.join(', '));
});

test('npc sprites: every person fits the 16x17 box of the game, feet on the last row', async () => {
  const { SPRITE_ORIGINALS } = await import('../src/data/sprite-originals.js');
  const { SPRITE_OVERRIDES } = await import('../src/data/sprite-overrides.js');
  const bad = [];
  for (const [k, s] of [...Object.entries(SPRITE_ORIGINALS), ...Object.entries(SPRITE_OVERRIDES)]) {
    if (!k.startsWith('char:') || !s.d) continue;
    const c = s.c ?? 1, empty = '.'.repeat(c);
    const filled = (y) => [...Array(s.w).keys()].some((x) => s.d[y].slice(x * c, x * c + c) !== empty);
    if (s.w !== 16 || s.h !== 17) bad.push(`${k}: ${s.w}x${s.h}`);
    else if (!filled(s.h - 1)) bad.push(`${k}: feet not on the last row`);
  }
  assert.deepEqual(bad, []);
});

test('lado de la puerta elegido en el editor manda sobre el sorteo, y probar usa borradores solo en modo desarrollo', async () => {
  const dv = await import('../src/data/door-variety.ts');
  const auto = dv.autoSide('casa_x');
  assert.equal(dv.doorSide('casa_x'), auto);
  dv.setDoorSides({ casa_x: { doorSide: auto === 'L' ? 'R' : 'L' }, otra: { doorSide: 'zzz' } });
  assert.notEqual(dv.doorSide('casa_x'), auto);
  assert.equal(dv.doorSide('otra'), dv.autoSide('otra'));
  dv.setDoorSides({});
  assert.equal(dv.doorSide('casa_x'), auto);
  const probe = await import('../src/data/map-probe.ts');
  assert.equal(probe.PROBE, null); // sin navegador no hay prueba
  const base = { a: { tiles: ['x'] } };
  assert.equal(probe.effectiveOverrides(base), base);
});

test('sellos del editor: capturar, girar y espejar mueven puertas y carteles con las piezas', async () => {
  const st = await import('../src/map-editor/stamps.ts');
  const g = (rows) => rows.map((r) => [...r]);
  const W = { tiles: g(['....', '.wDw', '....']), top: g(['    ', ' T  ', '    ']), coll: g(['    ', '    ', '    ']), doors: [{ x: 2, y: 1, to: 'casa_a', req: 'f' }], signs: [] };
  const s = st.captureStamp(W, { x: 1, y: 1, w: 3, h: 1 });
  assert.deepEqual(s.tiles, g(['wDw']));
  assert.deepEqual(s.doors, [{ x: 1, y: 0, to: 'casa_a', req: 'f' }]);
  assert.deepEqual(s.top, g(['T  ']));
  const big = { tiles: g(['ab', 'cD']), doors: [{ x: 1, y: 1, to: 'x' }] };
  assert.deepEqual(st.transformStamp(big, 'flipH').doors, [{ x: 0, y: 1, to: 'x' }]);
  assert.deepEqual(st.transformStamp(big, 'flipV').doors, [{ x: 1, y: 0, to: 'x' }]);
  const r = st.transformStamp(big, 'rotate');
  assert.deepEqual(r.tiles, g(['ca', 'Db']));
  assert.deepEqual(r.doors, [{ x: 0, y: 1, to: 'x' }]);
  assert.equal(r.tiles[1][0], 'D');
  const W2 = { top: g(['   ', '   ']), coll: g(['   ', '   ']), doors: [{ x: 2, y: 1, to: 'default' }], signs: [] };
  assert.equal(st.applyStampExtras(W2, { tiles: g(['xx']), doors: [{ x: 0, y: 0, to: 'casa_a', deny: 'k' }] }, 2, 1), 1);
  assert.deepEqual(W2.doors[0], { x: 2, y: 1, to: 'casa_a', deny: 'k' });
  assert.equal(st.parseLibrary([{ name: 'a', tiles: [['.', '.']] }, { name: '', tiles: [['.']] }, { name: 'b', tiles: [['..']] }, 5]).length, 1);
});

test('Yaguareté: se atrapa en Minas con «Las huellas de la sierra», sin esperar a la Liga', async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const m = MAPS.minas;
  assert.equal(m.legend.species, 'yaguarete');
  assert.equal(m.legend.level, 50);
  assert.ok(!m.legend.cond({ champion: true, caught_pamperon: true, caught_ballenaplata: true, caught_soldemayo: true }), 'la Liga sola no alcanza');
  assert.ok(m.legend.cond({ ev_ms_yaguarete_4: true }), 'aparece al terminar la mini historia');
  // the hunters' camp is on the map until they leave
  const camp = (m.flagTiles ?? []).filter((e) => e.flag === 'ev_ms_yaguarete_4');
  assert.ok(camp.length >= 1, 'campamento de los cazadores');
  for (const e of camp) assert.equal(m.tiles[e.y][e.x], e.x === 16 ? 'П' : 'τ');
  for (const k of ['investigador', 'gato', 'cazador', 'peon']) assert.ok(m.npcs.some((n) => n.ms === 'yaguarete' && n.msKey === k), k);
  // a save that caught it during the journey is valid
  const s = goodSave();
  Object.assign(s.flags, { ev_ms_yaguarete_1: true, ev_ms_yaguarete_2: true, ev_ms_yaguarete_3: true, ev_ms_yaguarete_4: true, caught_yaguarete: true });
  const y = mon('yaguarete', 50, 5);
  y.ot = s.player.id;
  s.party.push(y);
  s.dex.caught.push('yaguarete'); s.dex.seen.push('yaguarete');
  let r = validateSave(s);
  assert.equal(r.ok, true, r.errors.join(', '));
  delete s.flags.caught_yaguarete;
  r = validateSave(s);
  assert.equal(r.ok, false, 'sin la flag de captura no vale');
});

test('boost v315: efectividad PokeDex solo tras captura, Diario de viaje y sprites 2D+3D de festivales', async () => {
  const { canShowEffectiveness, effBadgeFor } = await import('../src/game/battle-engine.ts');
  const { journalSections } = await import('../src/data/journal.ts');
  const { TILE_INFO } = await import('../src/gfx/tiles.ts');
  await import('../src/gfx/world-3d.ts');
  const { PROPS_3D } = await import('../src/gfx/props-3d.ts');
  const { OUTDOOR } = await import('../src/data/maps.ts');
  const { newState, setState } = await import('../src/game/state.ts');
  const { MOVES } = await import('../src/data/moves.ts');

  const S = newState({ name: 'Sofía', look: 'player_f' });
  setState(S);
  S.dex.seen.push('teruterito');
  assert.equal(canShowEffectiveness('teruterito', S.dex.caught), false, 'no muestra efectividad si solo fue avistado');
  assert.equal(effBadgeFor(MOVES.impactrueno, 'teruterito', S.dex.caught), null, 'sin insignia antes de atrapar');
  S.dex.caught.push('teruterito');
  assert.equal(canShowEffectiveness('teruterito', S.dex.caught), true, 'muestra efectividad una vez capturado en PokeDex');
  assert.equal(effBadgeFor(MOVES.impactrueno, 'teruterito', S.dex.caught)?.txt, '×2', 'insignia ×2 tras capturar');
  assert.equal(effBadgeFor(MOVES.excavar, 'teruterito', S.dex.caught)?.txt, '×0', 'inmunidad ×0 tras capturar');

  S.flags.has_starter = true;
  S.flags.badge1 = true;
  const rep = journalSections(S);
  assert.equal(rep.tabs.length, 5, 'Diario tiene 5 secciones');
  assert.equal(rep.tabs[1].id, 'blueprints', 'segunda pestaña es Planos');
  assert.ok(rep.tabs[0].rows.some((r) => /Mercedes/i.test(r.title)), 'guía siguiente gimnasio sin spoilers');
  assert.ok(rep.summary.includes('Medallas: 1/12'), 'resumen del Diario cuenta medallas');
  S.flags.champion = true;
  S.flags.rmc_inc = true;
  S.copaWins = 2;
  const repPost = journalSections(S);
  const legTab = repPost.tabs.find((t) => t.id === 'legends');
  assert.ok(legTab.rows.some((r) => /Revanchas de Líderes/.test(r.title) && r.tag === '1/12'), 'Diario sigue revanchas post-Liga');
  assert.ok(legTab.rows.some((r) => /Copa Centenario/.test(r.title) && /2 títulos/.test(r.tag)), 'Diario sigue Copa Centenario');

  for (const ch of ['Ɣ', 'ƕ', 'Ɩ']) {
    assert.ok(TILE_INFO[ch]?.solid && TILE_INFO[ch]?.over, `tile ${ch} sólido con profundidad`);
    assert.equal(typeof PROPS_3D[ch], 'function', `prop 3D propio para ${ch}`);
  }
  assert.ok(OUTDOOR.sanjose.tiles.some((r) => r.includes('Ɣ')), 'San José tiene su rueda de mate propia');
  assert.ok(OUTDOOR.artigas.tiles.some((r) => r.includes('ƕ')), 'Artigas tiene su carroza de carnaval propia');
  assert.ok(OUTDOOR.quebrada.tiles.some((r) => r.includes('Ɩ')), 'Treinta y Tres tiene su escenario del Olimar propio');
});

test('boost v315: revanchas de Campeón (12 líderes), Copa Centenario, habla regional y guardado compatible', async () => {
  const { CHAMPION_REMATCH_TEAMS, COPA_BRACKETS, LEADERS, SCRIPTS } = await import('../src/data/story.ts');
  const { validateSave } = await import('../src/save/validate.ts');
  const { MAPS, OUTDOOR } = await import('../src/data/maps.ts');
  const { NIGHT_TALK } = await import('../src/data/night-talk.ts');

  for (const [city, prefix] of [
    ['colonia', /Barrio Histórico, che/],
    ['sanjose', /lindas chacras/],
    ['trinidad', /Plaza Independencia/],
    ['mercedes', /Río Negro se pesca/],
    ['fraybentos', /río Uruguay desde nuestra costanera/],
    ['minas', /sierras de Minas tenés/],
    ['punta', /La Mano saliendo de la arena/],
  ]) {
    const loc = OUTDOOR[city].npcs.find((n) => !n.trainer && !n.script && n.text && prefix.test([].concat(n.text)[0]));
    assert.ok(loc, `habla regional aplicada en ${city}`);
    assert.ok(NIGHT_TALK[[].concat(loc.text)[0]], `diálogo nocturno propio para habla regional de ${city}`);
  }

  assert.equal(Object.keys(CHAMPION_REMATCH_TEAMS).length, 12);
  for (const [k, team] of Object.entries(CHAMPION_REMATCH_TEAMS)) {
    assert.ok(LEADERS[k], `líder ${k}`);
    assert.equal(team.length, 6, `${k} revancha de campeón con 6 criaturas`);
    for (const [sp, lv] of team) {
      assert.ok(SPECIES[sp], `${k}: especie válida ${sp}`);
      assert.ok(lv >= 70 && lv <= 85, `${k}: nivel ${lv} acorde al post-Liga`);
    }
  }
  assert.ok(CHAMPION_REMATCH_TEAMS.anglo.every(([sp]) => SPECIES[sp].types.includes('veneno')), 'revancha de Zoraida sigue siendo Veneno');
  assert.equal(COPA_BRACKETS.length, 2);
  for (const br of COPA_BRACKETS) {
    assert.equal(br.length, 3);
    for (const f of br) for (const [sp] of f.team) assert.ok(SPECIES[sp], `Copa especie válida ${sp}`);
  }
  for (const sc of ['copa_centenario', 'liga_guia', 'safari_tracker', 'ev_pesca_album', 'fg_practica']) {
    assert.equal(typeof SCRIPTS[sc], 'function', `script ${sc} existe`);
  }
  assert.ok(OUTDOOR.ruta30.items.some((i) => i.id === 'ruta30_canoa0' && i.item === 'piedra_agata'), 'secreto de Canoa en Ruta 30');
  assert.ok(MAPS.estadio.npcs.some((n) => n.script === 'copa_centenario'), 'Comisionado de la Copa en Estadio Centenario');
  assert.ok(MAPS.safari_gate.npcs.some((n) => n.script === 'safari_tracker'), 'Naturalista en boletería de Mi Zoo');

  // Guardado viejo sin copaWins sigue siendo válido y se normaliza a 0
  const legacy = goodSave();
  delete legacy.copaWins;
  const rOld = validateSave(legacy);
  assert.equal(rOld.ok, true, rOld.errors.join(', '));
  assert.equal(rOld.data.copaWins, 0);

  // copaWins y rmc_* antes de Campeón se rechazan; después de Campeón pasan
  const preChamp = goodSave();
  preChamp.flags.rmc_inc = true;
  assert.equal(validateSave(preChamp).ok, false, 'rmc_* sin ser Campeón falla');
  const preCopa = goodSave();
  preCopa.copaWins = 1;
  assert.equal(validateSave(preCopa).ok, false, 'copaWins > 0 sin ser Campeón falla');

  const champ = goodSave();
  for (let i = 1; i <= 12; i++) champ.flags[`badge${i}`] = true;
  Object.assign(champ.flags, { represa_clear: true, torre_clear: true, quebrada_clear: true, cabo_clear: true, pp_clear: true, anglo_clear: true, elite1: true, elite2: true, elite3: true, elite4: true, rival4: true, champion: true, rmc_inc: true, rmc_ute: true });
  champ.copaWins = 2;
  const rChamp = validateSave(champ);
  assert.equal(rChamp.ok, true, rChamp.errors.join(', '));
  assert.equal(rChamp.data.copaWins, 2);
});

test('Isla Gorriti: piedra alta, PP en la isla, tormenta y Ballenaplata que asoma del agua', async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const { elevAt, cliffAt, STEP_TILES } = await import('../src/gfx/tiles.ts');
  const m = MAPS.gorriti;
  // the Piedra Alta: raised rock with steps; Inés stands on its top, the whale comes up at its foot
  assert.equal(elevAt(m, 32, 44), 1, 'la piedra alta está un nivel arriba');
  assert.ok(STEP_TILES.has(m.tiles[43][31]), 'escalones al norte de la piedra');
  assert.ok(!cliffAt(m, m.tiles, 32, 44) && !cliffAt(m, m.tiles, 31, 44), 'la cima se pisa');
  assert.equal(m.tiles[42][31], '.', 'se llega al pie de la piedra');
  assert.ok(m.legend.sea && m.legend.species === 'ballenaplata' && m.legend.level === 50);
  assert.equal(m.tiles[m.legend.y][m.legend.x], '~', 'Ballenaplata en el agua, al pie de la piedra');
  assert.ok(!m.legend.cond({ ev_ms_ballena_2: true }) && m.legend.cond({ ev_ms_ballena_3: true }) && !m.legend.cond({ champion: true }));
  // the sea is rough while it waits, calm before and after
  assert.equal(m.weatherIf({ ev_ms_ballena_3: true }), 'storm');
  assert.equal(m.weatherIf({ ev_ms_ballena_3: true, caught_ballenaplata: true }), null);
  assert.ok(m.murkIf({ ev_ms_ballena_3: true }) && !m.murkIf({}));
  // the PP: patrolling recruits, the two at the camp, the captain who arrives walking; all gone once the whale is up
  const pp = m.npcs.filter((n) => n.look === 'grunt' || n.look === 'pp_capataz');
  assert.ok(pp.filter((n) => n.patrol && n.trainer).length >= 4, 'reclutas rondando la isla');
  assert.ok(m.npcs.some((n) => n.id === 'gor_jefe' && n.arrive && n.look === 'pp_capataz'), 'el capitán llega caminando');
  for (const n of pp) assert.ok(n.cond && n.cond({}) && !n.cond({ ev_ms_ballena_3: true }), `${n.id ?? n.trainer?.id} se va con el PP`);
  assert.ok(!m.npcs.find((n) => n.id === 'gor_r1').cond({ ev_ms_ballena_pp: true }), 'los reclutas del campamento se van cuando se los echa');
  // people of the island who move about and talk to each other
  assert.ok(m.npcs.filter((n) => n.script === 'gor_charla').length >= 8);
  assert.ok(m.npcs.filter((n) => n.wander && n.script === 'gor_charla').length >= 3);
  // the PP launch leaves with them
  assert.ok((m.flagTiles ?? []).some((e) => e.flag === 'ev_ms_ballena_3' && m.tiles[e.y][e.x] === 'β'));
  // the scene's flag and the catch are valid in a save, without the Liga
  const s = goodSave();
  Object.assign(s.flags, { ev_ms_ballena_1: true, ev_ms_ballena_p_hidrofono: true, ev_ms_ballena_p_red: true, ev_ms_ballena_2: true, ev_ms_ballena_pp: true, ev_ms_ballena_3: true, caught_ballenaplata: true });
  const b = mon('ballenaplata', 50, 5);
  b.ot = s.player.id;
  s.party.push(b);
  s.dex.caught.push('ballenaplata'); s.dex.seen.push('ballenaplata');
  const r = validateSave(s);
  assert.equal(r.ok, true, r.errors.join(', '));
});

test('boost v316: motor de combate (trapped, restos_asado, KO mutuo por recoil e IA)', () => {
  // 1. trapped impide cambiar y emite aviso al liberarse
  const p1 = createCreature('ceibito', 20, { rng: new Rng(1), moves: ['placaje'] });
  const p2 = createCreature('carpinchito', 20, { rng: new Rng(2), moves: ['placaje'] });
  const foeT = createCreature('teruterito', 10, { rng: new Rng(3), moves: ['grunido'] });
  const eTrap = new BattleEngine({ party: [p1, p2], foes: [foeT], wild: true, seed: 5 });
  eTrap.p.trapped = 1;
  const blocked = eTrap.turn({ type: 'switch', index: 1 });
  assert.equal(eTrap.pIndex, 0, 'no cambia mientras está atrapado');
  assert.match(blocked[0]?.msg ?? '', /atrapado/i);
  const released = eTrap.turn({ type: 'move', index: 0 });
  assert.equal(eTrap.p.trapped, 0);
  assert.ok(released.some((x) => x.t === 'text' && /liberó de la trampa/i.test(x.msg)));

  // 2. restos_asado emite evento heal
  const pHeal = createCreature('carpinchito', 20, { rng: new Rng(4), moves: ['grunido'] });
  pHeal.held = 'restos_asado';
  pHeal.hp = Math.max(1, pHeal.hp - 10);
  const fDummy = createCreature('mulitin', 10, { rng: new Rng(5), moves: ['grunido'] });
  const eLeft = new BattleEngine({ party: [pHeal], foes: [fDummy], wild: true, seed: 8 });
  const evLeft = eLeft.turn({ type: 'move', index: 0 });
  assert.ok(evLeft.some((x) => x.t === 'heal' && x.side === 0), 'restos_asado emite evento heal');

  // 3. KO mutuo por recoil emite ambos faint antes de end
  const kamikaze = createCreature('tejuchispa', 50, { rng: new Rng(6), moves: ['fogon'] });
  kamikaze.hp = 1;
  const weakFoe = createCreature('ceibito', 2, { rng: new Rng(7), moves: ['grunido'] });
  const eKo = new BattleEngine({ party: [kamikaze], foes: [weakFoe], wild: true, seed: 9 });
  const evKo = eKo.turn({ type: 'move', index: 0 });
  const f1 = evKo.findIndex((x) => x.t === 'faint' && x.side === 1);
  const f0 = evKo.findIndex((x) => x.t === 'faint' && x.side === 0);
  const endI = evKo.findIndex((x) => x.t === 'end');
  assert.ok(f1 >= 0 && f0 >= 0 && endI > f1 && endI > f0, 'ambos faint se emiten antes de end');

  // 4. IA: elige item curativo (no esfera), descarta boost físico sin ataques fis, y penaliza quemadura en fis
  const pTank = createCreature('carpinchon', 40, { rng: new Rng(10), moves: ['grunido'] });
  const fSmart = createCreature('tejuchispa', 30, { rng: new Rng(11), moves: ['candombe', 'ascuas'] });
  fSmart.hp = 5;
  const eAiItem = new BattleEngine({
    party: [pTank],
    foes: [fSmart],
    wild: false,
    trainer: { id: 'ai_t1', name: 'T', ai: 'smart', items: ['esfera', 'mate'] },
    seed: 12,
  });
  const evAi = eAiItem.turn({ type: 'move', index: 0 });
  assert.ok(evAi.some((x) => x.t === 'text' && /usó Mate/i.test(x.msg)), 'IA smart busca un ítem curativo');

  // Sin ataques físicos y quemado: candombe (atk +1) no debe ganarle a hidropulso (esp) vs placaje (fis)
  const pTarget = createCreature('mulitin', 35, { rng: new Rng(13), moves: ['grunido'] });
  const fBurn = createCreature('carpinchon', 35, { rng: new Rng(14), moves: ['placaje', 'hidropulso', 'candombe'] });
  fBurn.status = 'brn';
  const eBurn = new BattleEngine({
    party: [pTarget],
    foes: [fBurn],
    wild: false,
    trainer: { id: 'ai_t2', name: 'T2', ai: 'smart', items: [] },
    seed: 15,
  });
  const evBurn = eBurn.turn({ type: 'move', index: 0 });
  assert.ok(evBurn.some((x) => x.t === 'text' && /usó Hidropulso/i.test(x.msg)), 'IA quemada prioriza ataque especial sobre físico y sobre boost físico');
});

test('boost v316: diario sin spoiler temprano, validateSave safari, NIGHT_TALK Artigas y orden de vuelo', async () => {
  const { journalSections } = await import('../src/data/journal.ts');
  const { NIGHT_TALK } = await import('../src/data/night-talk.ts');
  const { MAPS } = await import('../src/data/maps.ts');
  const { STOP_INDEX } = await import('../src/data/route.ts');
  const { readFileSync } = await import('node:fs');

  const S = newState({ name: 'Dusi', look: 'player_m' });
  S.flags = { has_starter: true, dex: true, badge1: true, badge2: true, badge3: true, badge4: true, badge5: true, anglo_pp: true, represa_clear: true, torre_clear: true };
  assert.ok(!/Quebrada/.test(journalSections(S).tabs[0].rows[0].detail), 'badge5 no spoilea Quebrada de los Cuervos');

  S.flags.torre_clear = false;
  assert.match(journalSections(S).tabs[0].rows[0].detail, /Artigas/, 'badge4 sin torre_clear menciona Artigas');

  S.flags.torre_clear = true;
  S.flags.badge6 = true;
  assert.match(journalSections(S).tabs[0].rows[0].detail, /Melo|Ánimas/, 'badge6 sin anima_clear menciona Melo');

  S.flags.anima_clear = true;
  S.flags.badge7 = true;
  assert.match(journalSections(S).tabs[0].rows[0].detail, /Quebrada/, 'badge7 sin quebrada_clear menciona Quebrada de los Cuervos');

  // validateSave limpia safari_ball y cebo cuando safari.until excede el límite
  const badSaf = goodSave();
  badSaf.safari = { until: Date.now() + 60 * 60000 };
  badSaf.bag.safari_ball = 5;
  badSaf.bag.cebo = 2;
  const rSaf = validateSave(badSaf);
  assert.equal(rSaf.ok, true, rSaf.errors.join(', '));
  assert.equal(rSaf.data.safari, null);
  assert.equal(rSaf.data.bag.safari_ball, undefined);
  assert.equal(rSaf.data.bag.cebo, undefined);

  // NIGHT_TALK cubre las líneas de la Torre en Artigas
  const artNpcs = MAPS.artigas.npcs.filter((n) => Array.isArray(n.text) && n.text.some((l) => /Torre|Quaraí/.test(l)));
  assert.ok(artNpcs.length >= 2);
  for (const n of artNpcs) {
    assert.ok(NIGHT_TALK[n.text[0]], `NIGHT_TALK debe cubrir: ${n.text[0]}`);
  }

  // flyPoints ordenados por STOP_INDEX
  const worldSrc = readFileSync('src/game/world.ts', 'utf8');
  assert.match(worldSrc, /STOP_INDEX\[a\.id\]/, 'flyPoints ordena destinos por STOP_INDEX');
  assert.ok(STOP_INDEX.carmelo < STOP_INDEX.artigas && STOP_INDEX.artigas < STOP_INDEX.rivera && STOP_INDEX.rivera < STOP_INDEX.montevideo);
});

test('v327: Planos / árbol de creación en el Diario y Canoa de 4 piezas con descubrimiento híbrido', async () => {
  const { BLUEPRINTS, blueprintById, resolveBlueprint, findBlueprintForItem } = await import('../src/data/blueprints.ts');
  const { MINI_STORIES, MS_SCRIPTS, stageOf } = await import('../src/data/mini-stories.ts');
  const { journalSections } = await import('../src/data/journal.ts');
  const { ITEMS } = await import('../src/data/items.ts');
  const { MAPS } = await import('../src/data/maps.ts');

  // 1. Validación estructural de todos los planos y save
  const collect = (nodes) => nodes.flatMap((n) => [n, ...(n.children ? collect(n.children) : [])]);
  for (const bp of BLUEPRINTS) {
    assert.ok(ITEMS[bp.resultItem], `plano ${bp.id}: resultItem ${bp.resultItem} existe`);
    for (const n of collect(bp.nodes)) {
      if (n.item) assert.ok(ITEMS[n.item], `plano ${bp.id}/${n.id}: item ${n.item} existe`);
      assert.ok(n.hint && n.hint.length > 3, `plano ${bp.id}/${n.id}: tiene pista`);
    }
  }
  assert.equal(findBlueprintForItem('tablas_ceibo')?.id, 'canoa');
  assert.equal(findBlueprintForItem('clavos_bronce')?.id, 'canoa');

  const saveBp = goodSave();
  saveBp.flags.ev_bp_canoa = true;
  saveBp.flags.ev_ms_canoa_p_tablas = true;
  saveBp.bag.tablas_ceibo = 1;
  saveBp.bag.clavos_bronce = 1;
  const val = validateSave(saveBp);
  assert.equal(val.ok, true, val.errors.join(', '));

  // 2. Flujo híbrido de la Canoa (pieza temprana -> plano completo -> 4/4 -> Canoa)
  const canoaStory = MINI_STORIES.find((m) => m.id === 'canoa');
  const canoaBp = blueprintById('canoa');
  const S = newState({ name: 'Dusi', look: 'player_m' });
  S.flags.has_starter = true;
  assert.equal(resolveBlueprint(canoaBp, S).status, 'hidden', 'inicialmente oculto');

  const unlocked = [];
  const api = {
    flag: (k) => !!S.flags[k],
    setFlag: (k) => { S.flags[k] = true; },
    hasItem: (k) => !!S.bag[k],
    say: async () => {},
    sfx() {},
    give: async (k) => { S.bag[k] = 1; },
    takeItem: (k) => { delete S.bag[k]; },
    unlockBlueprint: async (id) => { unlocked.push(id); },
  };
  const npcOf = (key) => (MAPS[canoaStory.people.find((p) => p.key === key).at.map].npcs ?? []).find((n) => n.ms === 'canoa' && n.msKey === key);

  // Recoge Remos antes de hablar con el Pescador
  await MS_SCRIPTS.ms_step(api, npcOf('remera'));
  assert.equal(stageOf(canoaStory, (k) => !!S.flags[k]), 0, 'stage sigue en 0 tras pieza temprana');
  let res = resolveBlueprint(canoaBp, S);
  assert.equal(res.status, 'partial', 'pasa a partial (???)');
  assert.match(res.title, /\?\?\?/);
  assert.equal(res.haveCount, 1);
  assert.equal(res.totalCount, 4);
  const flatPartial = collect(res.nodes);
  assert.equal(flatPartial.find((n) => n.id === 'remos').have, true);
  assert.equal(flatPartial.filter((n) => n.unknown).length, 3, 'las otras 3 piezas siguen ???');

  // Habla con el Pescador: desbloquea plano completo
  await MS_SCRIPTS.ms_step(api, npcOf('pescador'));
  assert.deepEqual(unlocked, ['canoa']);
  assert.equal(stageOf(canoaStory, (k) => !!S.flags[k]), 1);
  res = resolveBlueprint(canoaBp, S);
  assert.equal(res.status, 'known');
  assert.equal(res.title, 'Canoa del Cuareim');
  assert.equal(res.haveCount, 1);
  assert.equal(collect(res.nodes).filter((n) => n.unknown).length, 0, 'ninguna pieza oculta al tener el plano');

  // Recoge las 3 piezas restantes (aserrador, carpintero, herrero)
  await MS_SCRIPTS.ms_step(api, npcOf('aserrador'));
  await MS_SCRIPTS.ms_step(api, npcOf('carpintero'));
  await MS_SCRIPTS.ms_step(api, npcOf('herrero'));
  assert.equal(stageOf(canoaStory, (k) => !!S.flags[k]), 2);
  res = resolveBlueprint(canoaBp, S);
  assert.equal(res.status, 'ready', '4/4 listo para armar');
  assert.equal(res.haveCount, 4);

  const repReady = journalSections(S);
  const bpTab = repReady.tabs[1];
  assert.equal(bpTab.id, 'blueprints');
  assert.equal(bpTab.rows[0].tag, 'Listo para armar');

  // Entrega todo al Pescador y recibe Canoa
  await MS_SCRIPTS.ms_step(api, npcOf('pescador'));
  assert.equal(S.flags.got_canoa, true);
  assert.equal(S.bag.canoa, 1);
  for (const k of ['brea', 'remos', 'tablas_ceibo', 'clavos_bronce']) assert.equal(S.bag[k], undefined);
  assert.equal(resolveBlueprint(canoaBp, S).status, 'completed');

  // 3. Caso extremo: juntar las 4 piezas antes de hablar con el Pescador
  const S2 = newState({ name: 'Sofía', look: 'player_f' });
  const api2 = {
    flag: (k) => !!S2.flags[k],
    setFlag: (k) => { S2.flags[k] = true; },
    hasItem: (k) => !!S2.bag[k],
    say: async () => {},
    sfx() {},
    give: async (k) => { S2.bag[k] = 1; },
    takeItem: (k) => { delete S2.bag[k]; },
    unlockBlueprint: async () => {},
  };
  for (const k of ['remera', 'aserrador', 'carpintero', 'herrero']) await MS_SCRIPTS.ms_step(api2, npcOf(k));
  assert.equal(resolveBlueprint(canoaBp, S2).status, 'partial');
  assert.equal(resolveBlueprint(canoaBp, S2).haveCount, 4);
  await MS_SCRIPTS.ms_step(api2, npcOf('pescador'));
  assert.equal(stageOf(canoaStory, (k) => !!S2.flags[k]), 2, 'salta directo a stage 2 si ya juntó las 4');
  await MS_SCRIPTS.ms_step(api2, npcOf('pescador'));
  assert.equal(S2.flags.got_canoa, true);

  // 4. Compatibilidad con partidas viejas (ev_ms_canoa_2 con solo brea + remos)
  const S3 = newState({ name: 'Dusi', look: 'player_m' });
  S3.flags.ev_ms_canoa_1 = true;
  S3.flags.ev_ms_canoa_2 = true;
  S3.bag = { brea: 1, remos: 1 };
  const api3 = {
    flag: (k) => !!S3.flags[k],
    setFlag: (k) => { S3.flags[k] = true; },
    hasItem: (k) => !!S3.bag[k],
    say: async () => {},
    sfx() {},
    give: async (k) => { S3.bag[k] = 1; },
    takeItem: (k) => { delete S3.bag[k]; },
  };
  await MS_SCRIPTS.ms_step(api3, npcOf('pescador'));
  assert.equal(S3.flags.got_canoa, true);
  assert.equal(S3.bag.canoa, 1);
});

test('v328/v366: Control de la Ciclovía al sur de Tacuarembó con policía de tránsito', async () => {
  const { OUTDOOR } = await import('../src/data/maps.ts');
  const { SCRIPTS } = await import('../src/data/story.ts');
  const tac = OUTDOOR.tacuarembo;
  const h = tac.tiles.length;
  assert.equal(tac.npcs.some((n) => n.blocker && n.look === 'grunt'), false, 'no hay recluta PP bloqueando en Tacuarembó');
  assert.ok(tac.tiles.slice(h - 4).some((r) => r.includes('ҪҪҫҪҪ')), 'la casilla del control está al sur de la ciudad');
  assert.equal(tac.tiles.slice(0, 3).some((r) => /[ҪҫҬ]/.test(r)), false, 'ya no hay control al norte');
  const said = [];
  await SCRIPTS.ciclovia_check({ say: async (lines, opts) => said.push({ lines, name: opts?.name }) });
  assert.equal(said[0].name, 'Policía de tránsito');
  assert.match(said[0].lines.join(' '), /bicicleta/i);
});

test('v331: Criolla de la Patria Gaucha al aire libre (cercado, obstáculos, difusores, fogonero y banda con payada)', async () => {
  const { MAPS, OUTDOOR, INTERIOR } = await import('../src/data/maps.ts');
  const { SCRIPTS, EVENTS } = await import('../src/data/story.ts');
  const { applyPuzzle, openedPuzzle, OPEN_STATE } = await import('../src/data/gym-puzzles.ts');
  const { PP_PLANTS } = await import('../src/data/toxicity.ts');
  const { NIGHT_TALK } = await import('../src/data/night-talk.ts');

  assert.equal(INTERIOR.parrilla_tac, undefined, 'no existe interior parrilla_tac');
  assert.equal(MAPS.parrilla_tac, undefined, 'no existe mapa parrilla_tac');
  for (const [id, m] of Object.entries(OUTDOOR)) {
    assert.equal((m.doors ?? []).some((d) => (typeof d === 'string' ? d : d.to) === 'parrilla_tac'), false, `${id}: sin puerta a parrilla_tac`);
    assert.equal(m.tiles.some((r) => /[ҕҖҗҘҙ]/.test(r)), false, `${id}: sin edificio de parrilla`);
  }

  // Sin referencias a "yerra" en eventos, diálogos de Tacuarembó/Tranqueras ni medidor de niebla
  const hasYerra = (s) => /\byerra\b/i.test(String(s));
  assert.equal(hasYerra([...EVENTS.parrilla.intro, EVENTS.parrilla.lose, ...EVENTS.parrilla.after, ...EVENTS.parrilla.thanks].join(' ')), false);
  assert.equal(hasYerra(PP_PLANTS.find(([f]) => f === 'parrilla_clear')[1]), false);
  for (const mapId of ['tacuarembo', 'r_rivera_tacuarembo', 'tranqueras']) {
    for (const n of OUTDOOR[mapId]?.npcs ?? []) {
      const txt = n.trainer ? [n.trainer.intro, n.trainer.lose, n.trainer.after].join(' ') : [].concat(n.text ?? [], n.text2 ?? []).join(' ');
      assert.equal(hasYerra(txt), false, `${mapId}: sin "yerra" en ${txt}`);
    }
  }
  for (const lines of Object.values(NIGHT_TALK)) {
    assert.equal(hasYerra(lines.join(' ')), false, `NIGHT_TALK sin "yerra": ${lines[0]}`);
  }

  const tac = OUTDOOR.tacuarembo;
  const criollaBox = tac.tiles.slice(1, 12).map((r) => r.slice(39, 52)).join('');
  assert.ok(criollaBox.includes('η'), 'predio de la Criolla tiene suelo de tierra colorada');
  assert.ok(criollaBox.includes('F'), 'predio de la Criolla está cercado');
  assert.ok(criollaBox.includes('З'), 'Criolla tiene mesas con sillas al aire libre');
  assert.ok(criollaBox.includes('П'), 'Criolla tiene fogones al aire libre');
  assert.ok(tac.tiles[2].slice(41, 48).includes('ƍ') && tac.tiles[2].slice(41, 48).includes('ϔ'), 'Escenario Mayor en el fondo del predio');
  assert.equal(tac.tiles[11][41], 'ח', 'cartel de chacra en la portada de la Criolla');
  assert.ok(tac.reads?.['41,11']?.some((l) => /CRIOLLA/i.test(l)), 'cartel de entrada de la Criolla legible');
  assert.ok((tac.items ?? []).some((it) => it.id === 'criolla_mate' && it.item === 'mate_dulce'), 'objeto Mate con Carqueja en la Criolla');
  const clearedArea = tac.tiles.slice(1, 12).map((r) => r.slice(31, 52)).join('');
  assert.equal(/[rugovHw]/.test(clearedArea), false, 'el predio de la fiesta no tiene casas en el medio');

  // Puzzle: tranquera cerrada hasta vencer a pa_g1+pa_g2, cortina de niebla hasta apagar 3 difusores, y apertura total con parrilla_clear
  assert.ok(tac.puzzle && tac.puzzle.openFlag === 'parrilla_clear');
  const initRows = tac.tiles.slice();
  applyPuzzle(initRows, tac.puzzle, { on: new Set(), steps: 0, beaten: () => false });
  assert.equal(initRows[7][44] + initRows[7][45], 'ԝԝ', 'tranquera empieza cerrada');
  assert.equal(initRows[4][44] + initRows[4][45], 'ႬႬ', 'cortina de niebla empieza cerrada');
  const midRows = tac.tiles.slice();
  applyPuzzle(midRows, tac.puzzle, { on: new Set(['ev_cr_d1', 'ev_cr_d2', 'ev_cr_d3']), steps: 0, beaten: (id) => id === 'pa_g1' || id === 'pa_g2' });
  assert.equal(midRows[7][44] + midRows[7][45], 'ԞԞ', 'tranquera abre al vencer a pa_g1 y pa_g2');
  assert.equal(midRows[4][44] + midRows[4][45], 'ηη', 'cortina disipada al apagar los 3 difusores');
  const doneRows = tac.tiles.slice();
  for (const ft of tac.flagTiles ?? []) if (ft.flag === 'parrilla_clear') doneRows[ft.y] = doneRows[ft.y].slice(0, ft.x) + ft.ch + doneRows[ft.y].slice(ft.x + 1);
  applyPuzzle(doneRows, openedPuzzle(tac.puzzle), OPEN_STATE);
  assert.equal(doneRows[9][48] + doneRows[5][40] + doneRows[5][49], 'ηηη', 'flagTiles limpia los 3 difusores tras liberar');
  assert.equal(doneRows[7][41] + doneRows[7][48] + doneRows[4][42] + doneRows[4][47], 'ηηηη', 'flagTiles retira las cintas PP');

  const boss = tac.npcs.find((n) => n.id === 'boss_parrilla');
  const machine = tac.npcs.find((n) => n.id === 'pp_demo_machine');
  const fogonero = tac.npcs.find((n) => n.script === 'fg_fogatero');
  const grunts = ['pa_g1', 'pa_g2', 'pa_g3', 'pa_g4'].map((gid) => tac.npcs.find((n) => n.trainer?.id === gid));
  const owner = tac.npcs.find((n) => n.script === 'event_owner' && n.event === 'parrilla');
  const band = ['Guitarrero de la banda', 'Cantor de la banda', 'Acordeonista de la banda'].map((name) => tac.npcs.find((n) => n.name === name));
  assert.ok(boss && machine && fogonero && owner && grunts.every(Boolean) && band.every(Boolean));
  assert.equal(grunts[3].trainer.name, 'Encargada PP');
  assert.equal(band[1].script, 'fg_payada');

  // Visibles antes de liberar, desaparecen todos juntos cuando parrilla_clear es true; luego aparece la banda en el escenario
  for (const n of [boss, machine, ...grunts]) {
    assert.equal(n.cond({}), true);
    assert.equal(n.cond({ parrilla_clear: true }), false);
  }
  for (const n of [owner, ...band]) {
    assert.equal(n.cond({}), false);
    assert.equal(n.cond({ parrilla_clear: true }), true);
  }

  // Fogonero entrega torta frita una sola vez pre-clear y cura el equipo; Cantor recita payada post-clear
  const fgFlags = {};
  const fgBag = {};
  let healed = 0;
  const fgApi = {
    flag: (k) => !!fgFlags[k],
    setFlag: (k) => { fgFlags[k] = true; },
    say: async () => {},
    ask: async () => true,
    healParty: async () => { healed++; },
    give: async (k, n = 1) => { fgBag[k] = (fgBag[k] ?? 0) + n; },
  };
  await SCRIPTS.fg_fogatero(fgApi, fogonero);
  assert.equal(fgFlags.ev_cr_torta, true);
  assert.equal(fgBag.torta_frita, 1);
  assert.equal(healed, 1);
  await SCRIPTS.fg_fogatero(fgApi, fogonero);
  assert.equal(fgBag.torta_frita, 1, 'no vuelve a regalar torta_frita');
  assert.equal(healed, 2);

  const payadaLines = [];
  await SCRIPTS.fg_payada({ say: async (t) => payadaLines.push(...[].concat(t)), ask: async () => true }, band[1]);
  assert.ok(payadaLines.some((l) => /Criolla/i.test(l) && /\{player\}/.test(l)), 'fg_payada recita la payada con {player}');

  // Rondeau no pelea hasta derrotar a los 4 entrenadores PP; luego sí, llama applyFlagTiles y entrega MT + Chapa de Acero
  const flags = { tr_pa_g1: true, tr_pa_g2: true };
  const bag = {};
  let fought = false;
  let leftId = null;
  let arrivedEv = null;
  let appliedTiles = false;
  const api = {
    flag: (k) => !!flags[k],
    setFlag: (k) => { flags[k] = true; },
    hasItem: (k) => !!bag[k],
    applyFlagTiles: () => { appliedTiles = true; },
    say: async () => {},
    flash: async () => {},
    battle: async () => { fought = true; return 'win'; },
    npcLeave: async (id) => { leftId = id; },
    ownerArrives: async (ev) => { arrivedEv = ev; },
    give: async (k) => { bag[k] = (bag[k] ?? 0) + 1; },
  };
  await SCRIPTS.event_boss(api, boss);
  assert.equal(fought, false, 'Rondeau pide vencer primero a los 4 entrenadores PP en la Criolla');
  flags.tr_pa_g3 = true;
  flags.tr_pa_g4 = true;
  await SCRIPTS.event_boss(api, boss);
  assert.equal(fought, true);
  assert.equal(flags.parrilla_clear, true);
  assert.equal(appliedTiles, true, 'event_boss actualiza flagTiles al vencer');
  assert.equal(leftId, 'boss_parrilla');
  assert.equal(arrivedEv, 'parrilla');
  assert.equal(bag[EVENTS.parrilla.mt], 1);
  assert.equal(bag[EVENTS.parrilla.held], 1);

  // validateSave acepta todas las flags nuevas de la Criolla
  const { validateSave } = await import('../src/save/validate.ts');
  const { newState } = await import('../src/game/state.ts');
  const sv = newState({ name: 'Fefo', look: 'player_m' });
  Object.assign(sv.flags, { tr_pa_g4: true, ev_cr_d1: true, ev_cr_d2: true, ev_cr_d3: true, ev_cr_torta: true, it_criolla_mate: true, parrilla_clear: true });
  const resSave = validateSave(sv);
  assert.equal(resSave.ok, true, (resSave.errors ?? []).join(', '));
});

test('wiki: se construye, sus enlaces llegan a una sección y acompaña la historia', async () => {
  const { readdir, readFile } = await import('node:fs/promises');
  const { buildWiki, PAGES } = await import('../tools/wiki.mjs');
  const { GYM_STOPS, STOPS } = await import('../src/data/route.ts');
  const { LEADERS } = await import('../src/data/story.ts');
  const { MINI_STORIES } = await import('../src/data/mini-stories.ts');
  const files = (await readdir(new URL('../docs/wiki/', import.meta.url))).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
  assert.deepEqual(files.sort(), PAGES.map((p) => p.id).sort(), 'cada página de docs/wiki está en el menú (PAGES) y viceversa');
  const { pages, index } = await buildWiki();
  const ids = Object.fromEntries(Object.entries(pages).map(([id, html]) => [id, new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]))]));
  for (const [id, html] of Object.entries(pages)) {
    for (const [, href] of html.split("<script>")[0].matchAll(/<a href="([^"]+)"/g)) {
      if (/^(https?:|\.\.\/)/.test(href)) continue;
      const [file, anchor] = href.split('#');
      const target = file ? file.replace(/\.html$/, '') : id;
      assert.ok(ids[target], `${id}: el enlace ${href} va a una página que no existe`);
      if (anchor) assert.ok(ids[target].has(anchor), `${id}: el enlace ${href} va a una sección que no existe`);
    }
    assert.ok(!/\{\{auto:/.test(html), `${id}: quedó un marcador {{auto:...}} sin reemplazar`);
  }
  assert.ok(index.length > 50, 'el buscador tiene las secciones');
  const md = Object.fromEntries(await Promise.all(files.map(async (f) => [f, await readFile(new URL(`../docs/wiki/${f}.md`, import.meta.url), 'utf8')])));
  for (const st of GYM_STOPS) assert.match(md.gimnasios, new RegExp(`^## \\d+\\. ${st.name}: ${LEADERS[st.gym].name}`, 'm'), `gimnasios.md: falta la sección de ${st.name}`);
  for (const st of STOPS.filter((s) => s.kind === 'city')) assert.ok(md.recorrido.includes(st.name), `recorrido.md: falta ${st.name}`);
  for (const s of MINI_STORIES) {
    const where = s.festival ? md.opcionales : ['ballena', 'sol', 'yaguarete', 'ombu'].includes(s.id) ? md.leyendas : s.id === 'cardenal' ? md['post-liga'] : md['mini-historias'];
    const title = s.title.replace(/^(La|El) /, '');
    assert.ok(where.includes(title), `la wiki no cuenta la mini historia «${s.title}»`);
  }
});

test('v348: Cuerda huida: se vende, se guarda su punto de salida y todo edificio tiene salida a la calle', async () => {
  const { MAPS, OUTDOOR, INTERIOR } = await import('../src/data/maps.ts');
  const it = ITEMS.cuerda_huida;
  assert.ok(it && it.escape && it.pocket === 'items' && it.price > 0, 'la Cuerda huida es un objeto de la mochila que se compra');
  const shops = Object.values(MAPS).flatMap((m) => (m.npcs ?? []).filter((n) => n.script === 'shop' && (n.stock ?? []).includes('cuerda_huida')));
  assert.ok(shops.length >= 5, `la venden varios almacenes (hay ${shops.length})`);

  // Guardado: el punto de salida al aire libre se conserva; uno bajo techo o fuera del mapa se descarta
  const s = newState({ name: 'Fefo', look: 'player_m' });
  s.escape = { map: 'carmelo', x: 3, y: 3, dir: 'left' };
  let r = validateSave(structuredClone(s));
  assert.equal(r.ok, true, r.errors?.join('; '));
  assert.deepEqual(r.data.escape, { map: 'carmelo', x: 3, y: 3, dir: 'left' });
  s.escape = { map: 'casa_jugador', x: 1, y: 1, dir: 'down' };
  assert.equal(validateSave(structuredClone(s)).data.escape, null);
  s.escape = { map: 'carmelo', x: 9999, y: 0, dir: 'down' };
  assert.equal(validateSave(structuredClone(s)).data.escape, null);

  // Cada edificio llega a la calle siguiendo sus escaleras (exitTo) o la puerta por la que se entra. Los pisos que
  // se unen solo por escaleras-portal usan el punto guardado al entrar (S.escape).
  const isCave = (m) => !!m && !m.indoor && (m.theme === 'cueva' || !!m.dark);
  const open = (m) => !!m && !m.indoor && !isCave(m);
  const doorExit = {};
  for (const [id, m] of Object.entries(OUTDOOR)) {
    const doors = [];
    m.tiles.forEach((row, y) => [...row].forEach((ch, x) => ch === 'D' && doors.push({ x, y })));
    doors.forEach((d, i) => {
      const def = m.doors?.[i];
      const to = def && (typeof def === 'string' ? def : def.to);
      if (to && INTERIOR[to] && !doorExit[to]) doorExit[to] = { map: id, x: d.x, y: d.y + 1 };
    });
  }
  const PORTAL_FLOORS = new Set(['torre_2', 'torre_3', 'palacio_2', 'palacio_3', 'palacio_4']);
  const stuck = [];
  for (const id of Object.keys(INTERIOR)) {
    if (PORTAL_FLOORS.has(id)) continue;
    const seen = new Set();
    let cur = id, ok = false;
    while (MAPS[cur]?.indoor && !seen.has(cur)) {
      seen.add(cur);
      const ex = MAPS[cur].exitTo ?? doorExit[cur];
      if (!ex) break;
      if (open(MAPS[ex.map])) { ok = true; break; }
      cur = ex.map;
    }
    if (!ok) stuck.push(id);
  }
  assert.deepEqual(stuck, [], `edificios sin salida para la Cuerda huida: ${stuck.join(', ')}`);
});

test('misiones: la marca sigue al Diario y cada pedido tiene su escena al lado', async () => {
  const { questMarks, questKeyOf } = await import('../src/data/quest-marks.ts');
  const { MAPS } = await import('../src/data/maps.ts');
  const { journalSections } = await import('../src/data/journal.ts');
  const has = (f) => (k) => !!f[k];
  // nada empezado: ninguna marca (las marcas no descubren misiones)
  assert.equal(questMarks(has({})).size, 0);
  // favor pedido: la marca va a quien tiene el próximo paso, y vuelve al que lo pidió al final
  assert.deepEqual([...questMarks(has({ ev_fv_frontera_0: true })).keys()], ['fv:frontera:1']);
  assert.deepEqual([...questMarks(has({ ev_fv_frontera_0: true, ev_fv_frontera_1: true })).keys()], ['fv:frontera:0']);
  assert.equal(questMarks(has({ ev_fv_frontera_0: true, ev_fv_frontera_1: true, ev_fv_frontera_z: true })).size, 0);
  // mini historia: el camionero del Paso del Río Tacuarembó cuando la Dueña de El Pedal ya contó lo que pasa
  const bici = has({ ev_ms_bici_1: true });
  assert.ok(questMarks(bici).has('ms:bici:camionero'));
  const S = { flags: { has_starter: true, ev_ms_bici_1: true }, bag: {}, dex: { caught: [] } };
  const row = journalSections(S).tabs[0].rows.find((r) => r.title === 'Las bicicletas que no llegan');
  assert.ok(row && /Camionero \(Paso del Río Tacuarembó\)/.test(row.detail), 'el Diario dice a quién buscar y dónde');
  // las personas marcables existen en sus mapas
  const keys = new Set(Object.values(MAPS).flatMap((m) => (m.npcs ?? []).map(questKeyOf).filter(Boolean)));
  for (const k of ['fv:frontera:1', 'ms:bici:camionero', 'fv:queso:2']) assert.ok(keys.has(k), k);
  // la escena acompaña al texto: camión varado con baliza junto a los dos camioneros, tarros junto al almacenero
  const near = (id, who, chars) => {
    const m = MAPS[id];
    const n = m.npcs.find((o) => o.name === who && (o.script === 'fv' || o.ms));
    let found = '';
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const c = m.tiles[n.y + dy]?.[n.x + dx]; if (c && chars.includes(c)) found += c; }
    return found;
  };
  for (const id of ['tranqueras', 'baltasar']) {
    const got = near(id, 'Camionero', 'ᚠᚡᚢᚣᚤ');
    assert.ok([...'ᚠᚡᚢᚣᚤ'].every((c) => got.includes(c)), `camión y baliza junto al camionero en ${id}`);
  }
  assert.ok(near('trinidad', 'Almacenero', 'ᚥ'), 'tarros junto al almacenero');
  assert.ok(near('rivera', 'Mecánico de la frontera', 'ᚨ'), 'cubiertas junto al mecánico');
  // el camión se va con el camionero
  assert.ok(MAPS.tranqueras.flagTiles.some((e) => e.flag === 'ev_ms_bici_4' && e.ch !== 'ᚢ'));
  const camionero = MAPS.baltasar.npcs.find((o) => o.script === 'fv' && o.fvId === 'frontera');
  assert.equal(camionero.look, 'camionero');
});

test('editor de mapas: ve los mismos mapas que el juego, con lo que el juego pone solo', async () => {
  const { MAPS, MAP_ORIGINALS, MAP_EDITED } = await import('../src/data/maps.ts');
  const { MAP_OVERRIDES } = await import('../src/data/map-overrides.js');
  const { gameExtras } = await import('../src/data/map-edits.ts');
  const { workingMap } = await import('../src/map-editor/working.ts');
  const { TILE_INFO } = await import('../src/gfx/tiles.ts');
  const { LOOKS } = await import('../src/gfx/characters.ts');
  // looks the game draws by itself (world.ts): the PP fog machine, its relay mast and a ball on the ground
  const DRAWN_APART = new Set(['machine', 'repetidora', 'ball']);
  // crates of the Fray Bentos gym (gym-layouts.ts): the game has no drawing for them yet either (they show the floor)
  const NO_PIECE = new Set(['Ϛ', 'Ϝ', 'Ϟ']);
  const pos = (list) => list.map((o) => `${o.x},${o.y}`).sort().join(' ');
  for (const [id, m] of Object.entries(MAPS)) {
    // every map of the game is in the editor's list
    assert.ok(MAP_ORIGINALS[id] && MAP_EDITED[id], `${id}: el editor no tiene este mapa`);
    // the editor rebuilds the map exactly as the game applies its changes (applyMapEdits)
    const W = workingMap(MAP_ORIGINALS[id], MAP_OVERRIDES[id] ?? {});
    const snap = MAP_EDITED[id];
    assert.deepEqual(W.tiles.map((r) => r.join('')), snap.tiles, `${id}: el editor arma otras casillas que el juego`);
    assert.equal(pos(W.npcs.filter((n) => !n.removed)), pos([...snap.npcs.values()]), `${id}: el editor pone la gente en otro lado`);
    assert.equal(pos(W.items.filter((i) => !i.removed)), pos([...snap.items]), `${id}: el editor pone los objetos en otro lado`);
    // and what the game adds after that is all in the extras the editor draws in orange
    const X = gameExtras(m, snap);
    const rows = W.tiles.map((r) => [...r]);
    for (const t of X.tiles) rows[t.y][t.x] = t.ch;
    assert.deepEqual(rows.map((r) => r.join('')), m.tiles, `${id}: el juego cambia casillas que el editor no ve`);
    assert.equal(snap.npcs.size - X.gone.length + X.npcs.length, (m.npcs ?? []).length, `${id}: el juego pone gente que el editor no ve`);
    assert.equal(snap.items.size + X.items.length, (m.items ?? []).length, `${id}: el juego pone objetos que el editor no ve`);
    // every piece and every person of the game can be drawn by the editor (a piece registered only in the game would not)
    for (const ch of new Set(m.tiles.join('') + (m.top ?? []).join(''))) if (ch !== ' ' && !NO_PIECE.has(ch)) assert.ok(TILE_INFO[ch], `${id}: la pieza "${ch}" no está en la paleta del editor (TILE_INFO)`);
    for (const n of m.npcs ?? []) if (n.look && !String(n.look).startsWith('animal:') && !DRAWN_APART.has(n.look)) assert.ok(LOOKS[n.look], `${id}: el editor no sabe dibujar el look "${n.look}"`);
  }
  // the editor shows the fingerposts and the scenery of the missions (the stranded truck)
  const all = Object.entries(MAPS).map(([id, m]) => gameExtras(m, MAP_EDITED[id]));
  assert.ok(all.some((x) => x.tiles.some((t) => TILE_INFO[t.ch]?.name?.includes('poste indicador'))), 'faltan los postes indicadores en lo que muestra el editor');
  assert.ok(all.some((x) => x.tiles.some((t) => t.ch === 'ᚠ')), 'falta el camión varado en lo que muestra el editor');
});

test('editor de mapas: lo que el juego pone solo se corre o se saca y el juego lo respeta', async () => {
  const { snapAfterEdits, gameExtras, gameThings, editThings, thingsPatch, applyGameEdits, gameNpcKeys } = await import('../src/data/map-edits.ts');
  const { MAPS, MAP_EDITED, gamePlaced } = await import('../src/data/maps.ts');
  // a small map: the game adds a fingerpost (with its text), a truck that leaves with the story, a person and an item
  const build = () => {
    const m = { tiles: ['.....', '.....', '.....'], npcs: [{ x: 0, y: 0, look: 'oldman' }], items: [], posts: {} };
    const snap = snapAfterEdits(m);
    m.tiles = ['P....', '..T..', '.....'];
    m.posts = { '0,0': 'Norte: Rosario' };
    m.flagTiles = [{ flag: 'ya_fue', x: 2, y: 1, ch: '.' }];
    m.npcs.push({ x: 4, y: 2, look: 'gaucho', name: 'Capataz', script: 'capataz' });
    m.items.push({ x: 3, y: 0, item: 'mate', id: 'it_juego' });
    return { m, snap };
  };
  const g = { tiles: { '0,0': { ch: 'P', x: 1, y: 2 }, '2,1': { ch: 'T', x: 4, y: 0 } }, npcs: { 's:capataz': { x: 3, y: 2, dir: 'left' } }, items: { it_juego: { remove: true } } };
  const { m, snap } = build();
  applyGameEdits(m, snap, g);
  assert.deepEqual(m.tiles, ['....T', '.....', '.P...']);
  assert.deepEqual(m.posts, { '1,2': 'Norte: Rosario' }, 'el poste se lleva su texto');
  assert.deepEqual(m.flagTiles, [{ flag: 'ya_fue', x: 4, y: 0, ch: '.' }], 'lo que se va con la historia se va desde su nuevo lugar');
  assert.deepEqual([m.npcs[1].x, m.npcs[1].y, m.npcs[1].dir], [3, 2, 'left']);
  assert.equal(m.items.length, 0);
  assert.equal(m.npcs[0].x, 0, 'la gente del mapa no se toca');
  // the editor builds the same patch back from its things, and an entry whose piece changed is skipped
  const b2 = build();
  const things = editThings(gameThings(gameExtras(b2.m, b2.snap)), g);
  assert.deepEqual(thingsPatch(things), g);
  const b3 = build();
  applyGameEdits(b3.m, b3.snap, { tiles: { '0,0': { ch: 'X', remove: true } } });
  assert.deepEqual(b3.m.tiles, ['P....', '..T..', '.....'], 'si el juego ahora pone otra pieza ahí, el cambio no se aplica');
  // a person of a mission can be moved but never taken out
  const b4 = build();
  applyGameEdits(b4.m, b4.snap, { npcs: { 's:capataz': { remove: true } } });
  assert.ok(b4.m.npcs.some((n) => n.script === 'capataz'), 'la gente de una misión no se saca');
  // toll plazas are built as a whole: their pieces are locked
  assert.ok(gameThings({ tiles: [{ x: 0, y: 0, ch: 'Ѳ', was: '=' }], top: [], npcs: [], items: [], moved: [], gone: [], warps: [] })[0].locked);
  // in the real maps every person the game adds has its own name (a patch never moves two people at once)
  for (const [id] of Object.entries(MAPS)) {
    const keys = gameNpcKeys(gamePlaced(id).npcs);
    assert.equal(new Set(keys).size, keys.length, `${id}: dos personas del juego con el mismo nombre`);
    assert.ok(MAP_EDITED[id]);
  }
});

test('sonido: un volumen en 0 no ocupa el turno único ni corta la música', async () => {
  // Fake WebAudio: every node accepts any call; the clock only moves when the test says so.
  const param = () => new Proxy({ value: 1 }, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) });
  const node = () => new Proxy({}, { get: (o, k) => (k === 'connect' ? (n) => n : k in o ? o[k] : /gain|frequency|Q|delayTime/.test(String(k)) ? (o[k] = param()) : () => {}), set: (o, k, v) => ((o[k] = v), true) });
  const clock = { t: 10 };
  globalThis.AudioContext = class {
    state = 'running'; sampleRate = 8000; destination = node();
    get currentTime() { return clock.t; }
    createBuffer() { return { getChannelData: () => new Float32Array(8000) }; }
    createPeriodicWave() { return {}; }
    createGain() { return node(); } createBiquadFilter() { return node(); } createDelay() { return node(); }
    createOscillator() { return node(); } createBufferSource() { return node(); }
  };
  const a = await import('../src/core/audio.ts');
  a.initAudio();
  assert.equal(a.sfxBus('hit'), 'battle');
  assert.equal(a.sfxBus('heal'), 'sfx');
  assert.equal(a.sfxBus('thunder'), 'ambient');
  // Combate y gritos en 0: golpes y gritos no toman turno ni cortan la música.
  a.setVolumes({ music: 0.5, sfx: 0.7, battleVol: 0, ambient: 0.25 });
  const before = a.audioBusyUntil();
  a.sfx('hit'); a.sfx('fx_impact'); a.cry('benteveo', 1); a.sfx('faint');
  assert.deepEqual(a.audioBusyUntil(), before, 'los sonidos de combate apagados no ocupan nada');
  // Los efectos que sí tienen volumen suenan enseguida, en orden y de a uno.
  a.sfx('heal');
  const s1 = a.audioBusyUntil().slot;
  assert.ok(s1 > clock.t && s1 - clock.t < 1.2, 'el efecto activo suena ya');
  a.sfx('levelup');
  assert.ok(a.audioBusyUntil().slot > s1, 'el siguiente espera su turno, no se mezcla');
  // Con combate encendido de nuevo, los golpes vuelven a esperar su turno.
  clock.t += 5;
  a.setVolumes({ battleVol: 1 });
  a.sfx('hit');
  const s2 = a.audioBusyUntil().slot;
  assert.ok(s2 > clock.t);
  a.cry('benteveo', 1);
  assert.ok(a.audioBusyUntil().slot > s2, 'el grito espera al golpe');
  // Efectos en 0: las fanfarrias tampoco cortan la música.
  clock.t += 5;
  a.setVolumes({ sfx: 0 });
  const j = a.audioBusyUntil().jingle;
  await a.jingle('item');
  assert.equal(a.audioBusyUntil().jingle, j, 'fanfarria apagada no bloquea');
  a.sfx('heal'); a.cry('benteveo', 1);
  assert.ok(a.audioBusyUntil().slot <= clock.t, 'nada toma el turno con efectos en 0');
  // Clima en 0: el trueno no corta la música.
  a.setVolumes({ sfx: 0.7, ambient: 0 });
  a.sfx('thunder');
  assert.ok(a.audioBusyUntil().duck <= clock.t, 'trueno apagado no corta la música');
  delete globalThis.AudioContext;
});

test('agua: con canoa y caña la orilla ofrece lista Usar canoa / Pescar / Cancelar', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/game/world.ts', import.meta.url), 'utf8');
  assert.ok(src.includes("['Usar canoa', 'Pescar', 'Cancelar']"), 'lista de orilla');
  assert.ok(src.includes("choose(opts, { cancel: true, cls: 'menu-sub' })"), 'usa choose (táctil y teclado)');
});

test('entrenadores: el aspecto coincide con el género del nombre (mujer con aspecto de mujer, hombre con aspecto de hombre)', async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const { FEMALE_LOOKS, MALE_YOUNG, MALE_OLD, FEMALE_YOUNG, FEMALE_OLD } = await import('../src/data/trainer-names.ts');
  const male = new Set([...MALE_YOUNG, ...MALE_OLD]), female = new Set([...FEMALE_YOUNG, ...FEMALE_OLD]);
  const bad = [];
  for (const [id, m] of Object.entries(MAPS)) for (const n of m.npcs ?? []) {
    const t = n.trainer;
    if (!t || n.leader) continue;
    const look = t.look ?? n.look;
    if (look === 'swimmer') continue;
    const first = String(t.name ?? '').replace(/^(Don|Doña)\s+/, '');
    if (male.has(first) && FEMALE_LOOKS.has(look)) bad.push(`${id}: ${t.name} (hombre) con aspecto de mujer '${look}'`);
    if (female.has(first) && !FEMALE_LOOKS.has(look)) bad.push(`${id}: ${t.name} (mujer) con aspecto de hombre '${look}'`);
  }
  assert.deepEqual(bad, []);
  assert.ok(FEMALE_LOOKS.has('ciclista'), 'la ciclista del editor tiene casco rosa y cola de caballo');
});

test('interiores de noche: casas, tiendas y Policlínicas tienen lámparas en el muro del fondo', async () => {
  const { MAPS } = await import('../src/data/maps.ts');
  const { TILE_INFO } = await import('../src/gfx/tiles.ts');
  const { wallSconceSpots, HOMEY_ROOM } = await import('../src/gfx/world-3d.ts');
  const sinLuz = [];
  let salas = 0;
  for (const [id, m] of Object.entries(MAPS)) {
    if (!m.indoor || m.dark || !HOMEY_ROOM.test(id)) continue;
    salas++;
    const W = m.tiles[0].length, H = m.tiles.length;
    const ch = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? null : m.tiles[y][x]);
    const spots = wallSconceSpots(m.tiles, W, H, ch, (c) => c == null || !!TILE_INFO[c]?.solid);
    if (!spots.length) sinLuz.push(id);
    for (const [x, y] of spots) assert.equal(m.tiles[y][x], 'x', `${id}: la lámpara va en muro liso`);
  }
  assert.ok(salas > 80, 'entran casas, tiendas y Policlínicas');
  assert.deepEqual(sinLuz, [], 'toda sala de casa o tienda tiene al menos una lámpara');
  assert.ok(!HOMEY_ROOM.test('gym_frb') && !HOMEY_ROOM.test('sede_1'), 'gimnasios y edificios del PP quedan como están');
});
