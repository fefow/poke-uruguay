import { rivalTeamFor, LEADERS, ELITES, CHAMPION } from '../src/data/story.ts';
import { GYM_STOPS } from '../src/data/route.ts';

// What a normal player (no grinding) roughly has at each story beat:
// the starter (evolved when due) plus a couple of caught creatures a few levels behind.
const LINES = {
  ceibito: ['ceibito', 'ceibal', 'ceibarbol'],
  tejuchispa: ['tejuchispa', 'tejubrasa', 'tejufogon'],
  carpinchito: ['carpinchito', 'carpincho', 'carpinchon'],
};
const stage = (key, lv) => LINES[key][lv >= 30 ? 2 : lv >= 14 ? 1 : 0];
const team = (key, lv, extra) => [[stage(key, lv), lv], ...extra.map(([sp, d]) => [sp, lv - d])];

// Later in the game the player's bench is made of evolved creatures a few levels behind the lead.
const BENCH = [['albatros', 3], ['yacaron', 3], ['capitan', 3], ['tucoterra', 3], ['venadalto', 4]];

export function SCRIPTS_FOR_TEST(rate) {
  for (const key of Object.keys(LINES)) {
    console.log(`\n== starter ${key}`);
    for (const lv of [5, 6]) rate(`rival 1 (Lab) | starter lvl ${lv}`, [[key, lv]], rivalTeamFor(key, 0), 'basic');
    for (const lv of [13, 15, 17]) rate(`gym 1 Trinidad | lead ${lv} +2 mons`, team(key, lv, [['teruterito', 2], ['zorrigris', 3]]), LEADERS.inc.team, 'smart');
    for (const lv of [18, 20, 22]) rate(`gym 2 Mercedes | lead ${lv} +3 mons`, team(key, lv, [['teruterazo', 3], ['zorrigris', 3], ['cotorrayo', 3]]), LEADERS.correo.team, 'smart');
    for (const lv of [21, 23, 25]) rate(`gym 3 Fray Bentos | lead ${lv} +3 mons`, team(key, lv, [['teruterazo', 3], ['zorromonte', 3], ['butiazal', 4]]), LEADERS.anglo.team, 'smart');
    // lead 3 below, 1 below and 1 above the foe's strongest creature
    const later = (label, foe) => { const ace = Math.max(...foe.map(([, l]) => l)); for (const lv of [ace - 3, ace - 1, ace + 1]) rate(`${label} | lead ${lv} +5 mons`, team(key, lv, BENCH), foe, 'smart'); };
    for (const st of GYM_STOPS.slice(3)) {
      const L = LEADERS[st.gym];
      later(`gym ${L.order} ${st.name}`, L.team);
    }
    ELITES.forEach((E) => later(`Liga: ${E.name}`, E.team));
    later('rival final (Estadio)', rivalTeamFor(key, 5));
    later('champion (Obdulio)', CHAMPION(false).team);
  }
}
