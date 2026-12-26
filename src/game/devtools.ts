// Developer menu (only for the unlocked owner): jump to any stop with the story done up to there, level the
// team, give items and medals, so changes can be tried without replaying the whole adventure.
import { STOPS, GYM_STOPS, badgeOf, openFlag, stopBand } from '../data/route.ts';
import { OUTDOOR, MAPS } from '../data/maps.ts';
import { teamOf } from '../data/map-gen.ts';
import { fitSpecies } from '../data/levels.ts';
import { SPECIES, DEX_ORDER, MIN_LEVEL, STARTERS } from '../data/species.ts';
import { ITEMS, MAX_STACK, MAX_FICHAS, isKeyItem } from '../data/items.ts';
import { TYPES } from '../data/types.ts';
import { cellSolid } from '../gfx/tiles.ts';
import { creatureIcon } from '../gfx/creatures.ts';
import { itemIcon } from '../gfx/items.ts';
import { h } from '../core/util.ts';
import { sfx } from '../core/audio.ts';
import { validateSave } from '../save/validate.ts';
import { createCreature, heal, expForLevel, legalMoves, MAX_LEVEL, shinyDebug } from './creature.ts';
import { state, addItem, earn, markCaught, markSeen, PARTY_MAX } from './state.ts';
import { panel, toast } from './ui.ts';
import { flyPoints } from './world.ts';

/** Where to put the player in a stop's map: below the Policlínica door, else below the shop door, else any road. */
function spawnOf(id) {
  const m = OUTDOOR[id];
  // the doors are not always in the middle of the facade (door-variety.ts): look them up by where they lead
  const pos = [];
  m.tiles.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'D') pos.push({ x, y }); }));
  for (const re of [/^poli_/, /^shop_/]) {
    const k = (m.doors ?? []).findIndex((d) => re.test(typeof d === 'string' ? d : d.to));
    if (k >= 0 && pos[k]) return { id, name: m.name, x: pos[k].x, y: pos[k].y + 1 };
  }
  for (let y = 0; y < m.tiles.length; y++) {
    const x = [...m.tiles[y]].findIndex((c) => c === 'c' || c === '=');
    if (x >= 0) return { id, name: m.name, x, y };
  }
  return { id, name: m.name, x: 2, y: 2 };
}

/** Sets flags and items as if the story up to (not including) stop `k` had been played. */
function progressTo(k) {
  const S = state();
  const set = (...flags) => flags.forEach((f) => { S.flags[f] = true; });
  const give = (key) => { S.bag[key] = 1; };
  set('met_prof', 'has_starter', 'dex_quest', 'got_carta', 'dex', 'rival1', 'got_mapa', 'got_cana');
  give('uru_dex'); give('mapa_uruguay');
  S.bag.esfera = Math.max(S.bag.esfera ?? 0, 20);
  const passed = (id) => STOPS.findIndex((s) => s.id === id) < k;
  STOPS.forEach((st, j) => {
    if (j >= k) return;
    set(openFlag(st.id), `v_${st.id}`);
    if (st.gym) set(badgeOf(st.id));
  });
  set(`v_${STOPS[k].id}`);
  if (passed('palmitas')) set('marta_help');
  if (passed('fraybentos')) set('anglo_pp');
  if (passed('fraybentos')) { set('got_ticket', 'ferry_done', 'got_machete', 'got_soga'); give('machete'); give('soga'); }
  if (passed('salto')) set('represa_clear');
  if (passed('artigas')) { set('got_canoa'); give('canoa'); }
  if (passed('artigas')) set('torre_clear', 'tw_e1', 'tw_e2', 'tw_e3');
  if (passed('tacuarembo')) { set('got_guantes', 'got_bici'); give('guantes'); give('bici'); }
  if (passed('quebrada')) { set('quebrada_clear', 'ev_qb_ayudante', 'got_pluma'); give('pluma_azul'); }
  if (passed('paloma')) { set('cabo_clear', 'lamp_returned', 'got_farol'); give('farol'); }
  if (passed('piriapolis')) set('obs_clear');
  if (passed('minas')) set('pp_clear');
  if (passed('florida')) { set('got_vuelo'); give('silbato'); }
}

/** A full team of 6 around `lv`, built on the player's starter line. */
function buildTeam(lv) {
  const S = state();
  const starter = ['ceibito', 'tejuchispa', 'carpinchito'].find((k) => S.flags[`starter_${k}`]) ?? 'tejuchispa';
  S.flags[`starter_${starter}`] = true; S.flags.starter_key = true;
  const picks = [[starter, lv]];
  [['agua', 'volador'], ['electrico', 'psiquico'], ['planta', 'tierra'], ['lucha', 'roca'], ['siniestro', 'bicho']]
    .forEach((types, i) => picks.push(teamOf(types, [lv], `dev${lv}${i}`)[0]));
  S.party = picks.slice(0, PARTY_MAX).map(([sp, l]) => { const c = createCreature(fitSpecies(sp, l), l); markCaught(c.species); return c; });
}

// ---------------------------------------------------------------- safe changes

/**
 * Runs a change and keeps it only if the save would still load: the same validation that every save (local or
 * online) goes through. Returns null when it was kept, else the reason it was undone.
 */
function safely(change: () => void): string | null {
  const S = state();
  const before = JSON.stringify(S);
  const wasOk = validateSave(JSON.parse(before)).ok;
  change();
  const check = validateSave(JSON.parse(JSON.stringify(S)));
  if (check.ok || !wasOk) return null; // a save that was already invalid is not made worse on purpose; let it through
  const old = JSON.parse(before);
  for (const k of Object.keys(S)) if (!(k in old)) delete S[k];
  Object.assign(S, old);
  return check.errors[0] ?? 'la partida quedaría inválida';
}

/** Puts a creature at `lv` (never under the lowest level its line can have), keeping moves it may know. */
function setLevel(c, lv) {
  const l = Math.max(MIN_LEVEL[c.species] ?? 1, Math.min(MAX_LEVEL, lv));
  c.level = l;
  c.exp = expForLevel(l);
  const legal = legalMoves(c.species, l);
  if (c.moves.some((m) => !legal.has(m.id))) c.moves = createCreature(c.species, l).moves;
  heal(c);
}

/** Money the save rules accept: what was earned must fit the battles won, so the counter moves along with it. */
function giveMoney(n: number) {
  const S = state();
  earn(n);
  S.stats.battlesWon = Math.max(S.stats.battlesWon ?? 0, Math.ceil((S.stats.moneyEarned ?? 0) / 13000));
}

function levelTeam(lv) {
  for (const c of state().party) setLevel(c, lv);
}

/** Flags that a key item needs to be in the bag (the save rules check that it was really received). */
const ITEM_FLAGS: Record<string, string[]> = {
  uru_dex: ['dex'],
  mapa_uruguay: ['got_mapa'],
  cana_pescar: ['got_cana'], cana_buena: ['got_cana', 'got_cana2'], cana_super: ['got_cana', 'got_cana2', 'got_cana3'],
  machete: ['got_ticket', 'ferry_done', 'got_machete'], soga: ['got_soga'],
  canoa: ['got_canoa'], guantes: ['got_guantes'], farol: ['got_farol'], bici: ['got_bici'],
  medidor_niebla: ['anglo_pp', 'got_medidor'], silbato: ['got_vuelo'],
  pluma_azul: ['quebrada_clear', 'got_pluma'], ticket_ferry: ['got_ticket'], huevo: ['got_huevo'],
};

function giveItem(key: string, qty: number): string | null {
  const S = state();
  return safely(() => {
    for (const f of ITEM_FLAGS[key] ?? []) S.flags[f] = true;
    if (isKeyItem(key)) S.bag[key] = 1;
    else S.bag[key] = Math.max(1, Math.min(key === 'ficha' ? MAX_FICHAS : MAX_STACK, (S.bag[key] ?? 0) + qty));
    if (key === 'huevo') { delete S.flags.huevo_nacio; S.egg = { steps: S.stats?.steps ?? 0 }; }
  });
}

function takeItem(key: string) {
  delete state().bag[key];
}

const STARTER_LINES = {
  ceibito: ['ceibito', 'ceibal', 'ceibarbol'],
  tejuchispa: ['tejuchispa', 'tejubrasa', 'tejufogon'],
  carpinchito: ['carpinchito', 'carpincho', 'carpinchon'],
};
const LEGENDS = ['pamperon', 'ballenaplata', 'soldemayo', 'yaguarete', 'ombu'];

/** Adds a creature to the team (or the box when the team is full). Returns where it went, or why it could not. */
function giveCreature(key: string, lv: number, shiny = false): { where?: string; error?: string; level?: number } {
  const S = state();
  const l = Math.max(MIN_LEVEL[key] ?? 1, Math.min(MAX_LEVEL, lv));
  let where = '';
  const error = safely(() => {
    const c = createCreature(key, l);
    c.ot = S.player.id;
    if (shiny) c.shiny = true;
    // a starter line only once, and only the one chosen
    const line = Object.entries(STARTER_LINES).find(([, l2]) => l2.includes(key));
    if (line && !STARTERS.some((st) => S.flags[`starter_${st}`])) S.flags[`starter_${line[0]}`] = true;
    if (LEGENDS.includes(key)) S.flags[`caught_${key}`] = true;
    if (!S.party.length) { S.flags.has_starter = true; }
    markCaught(key);
    if (S.party.length < PARTY_MAX) { S.party.push(c); where = 'equipo'; } else { S.box.push(c); where = 'caja'; }
  });
  return error ? { error } : { where, level: l };
}

// ---------------------------------------------------------------- the panel

const norm = (t: string) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

type Row = { key: string; label: string; sub?: string; tag?: string; icon?: string; search: string };

/** Every map, cities in story order first, then the rest outdoors, then interiors under the place they open onto. */
function mapRows(): Row[] {
  flyPoints(); // links doors to interiors (exitTo), which names the place each interior belongs to
  const order = new Map(STOPS.map((st, i) => [st.id, i]));
  const ids = Object.keys(MAPS);
  const place = (id) => {
    const m: any = MAPS[id];
    if (!m.indoor) return id;
    const out = m.exitTo?.map;
    return out && MAPS[out] && !MAPS[out].indoor ? out : null;
  };
  const rank = (id) => {
    const m: any = MAPS[id];
    const p = place(id);
    const base = p != null && order.has(p) ? order.get(p)! : 999;
    return [m.indoor ? 1 : 0, base, p ?? '', id];
  };
  ids.sort((a, b) => {
    const A = rank(a), B = rank(b);
    for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) return A[i] < B[i] ? -1 : 1;
    return 0;
  });
  return ids.map((id) => {
    const m: any = MAPS[id];
    const p = place(id);
    const st = STOPS.find((s) => s.id === id);
    const tag = m.indoor ? 'Interior' : st ? (st.kind === 'city' ? 'Ciudad' : 'Localidad') : /^r_|^ruta/.test(id) ? 'Ruta' : 'Exterior';
    const sub = m.indoor && p ? `${MAPS[p].name} · ${id}` : id;
    return { key: id, label: m.name ?? id, sub, tag, search: norm(`${m.name} ${id} ${p ? MAPS[p].name : ''} ${tag}`) };
  });
}

function speciesRows(): Row[] {
  return DEX_ORDER.map((k) => {
    const sp: any = SPECIES[k];
    const tag = sp.legendary || LEGENDS.includes(k) ? 'Legendario' : '';
    return { key: k, label: `#${String(sp.id).padStart(3, '0')} ${sp.name}`, sub: `${sp.types.map((t) => TYPES[t]?.name ?? t).join(' / ')} · nivel mín. ${MIN_LEVEL[k] ?? 1}`, tag, icon: creatureIcon(k), search: norm(`${sp.id} ${sp.name} ${k} ${sp.types.join(' ')} ${tag}`) };
  });
}

const POCKETS = { items: 'Objeto', balls: 'Pokeball', key: 'Clave', quest: 'Misión', tm: 'MT', held: 'Equipable' };
function itemRows(): Row[] {
  return Object.keys(ITEMS).map((k) => {
    const it: any = ITEMS[k];
    const tag = POCKETS[it.pocket] ?? it.pocket ?? '';
    return { key: k, label: it.name, sub: k, tag, icon: itemIcon(k), search: norm(`${it.name} ${k} ${tag} ${it.pocket}`) };
  });
}

/** Spot to stand on in any map: the usual city spot, else a free tile near where you would come in. */
function spawnAny(id: string) {
  if (OUTDOOR[id]) {
    const pt = spawnOf(id);
    if (!cellSolid(OUTDOOR[id], OUTDOOR[id].tiles, pt.x, pt.y)) return pt;
  }
  const m: any = MAPS[id];
  const H = m.tiles.length, Wd = Math.max(...m.tiles.map((r) => r.length));
  const taken = new Set([...(m.npcs ?? []).map((n) => `${n.x},${n.y}`), ...(m.items ?? []).map((it) => `${it.x},${it.y}`)]);
  const tx = Wd / 2, ty = m.indoor ? H - 2 : H / 2;
  let best = null, bestD = Infinity;
  for (let y = 0; y < H; y++) for (let x = 0; x < Wd; x++) {
    const ch = m.tiles[y][x];
    if (!ch || ch === '~' || ch === 'D' || taken.has(`${x},${y}`) || cellSolid(m, m.tiles, x, y)) continue;
    const d = Math.abs(x - tx) + Math.abs(y - ty);
    if (d < bestD) { bestD = d; best = { x, y }; }
  }
  return { id, name: m.name, ...(best ?? { x: 1, y: 1 }) };
}

const TABS = [
  { id: 'viajar', name: 'Viajar' },
  { id: 'pokemon', name: 'Pokémon' },
  { id: 'objetos', name: 'Objetos' },
  { id: 'equipo', name: 'Equipo' },
  { id: 'historia', name: 'Historia' },
] as const;
type TabId = typeof TABS[number]['id'];
let lastTab: TabId = 'viajar';
const lastQuery: Record<string, string> = {};

/** Returns a warp point (like the Silbato) when the player should be moved, else null. */
export function openDevMenu(): Promise<any> {
  const S = state();
  const rows: Record<string, () => Row[]> = {
    viajar: mapRows,
    pokemon: speciesRows,
    objetos: itemRows,
    historia: () => STOPS.map((st, k) => ({ key: String(k), label: st.name, sub: `${st.kind === 'city' ? 'Ciudad' : 'Localidad'} · equipo nivel ${stopBand(k)[1]}`, tag: st.gym ? 'Gimnasio' : '', search: norm(`${st.name} ${st.id}`) })),
    equipo: () => [
      { key: 'heal', label: 'Curar el equipo', search: 'curar' },
      { key: 'level', label: 'Poner el equipo al nivel elegido', sub: 'Ajusta ataques si hace falta', search: 'nivel subir bajar' },
      { key: 'team', label: 'Armar un equipo de 6 al nivel elegido', sub: 'Reemplaza el equipo actual (con el inicial elegido)', search: 'equipo armar' },
      { key: 'money', label: '+$50000', search: 'dinero plata' },
      { key: 'shiny_next', label: 'Próximo salvaje variocolor', sub: 'La próxima criatura salvaje que aparezca tiene los colores raros', search: 'variocolor shiny brillante salvaje' },
      { key: 'basics', label: 'Pokeballs y remedios', sub: '30 de cada Pokeball, mates, alfajores, aloe', search: 'objetos pokeball remedios' },
      { key: 'medals', label: 'Todas las medallas y Liga abierta', search: 'medallas liga' },
      { key: 'champion', label: 'Liga ganada (campeón)', sub: 'Toda la historia, Alto Mando y rival vencidos: habilita el Cardenal Azul', search: 'campeon liga alto mando' },
      { key: 'dex', label: 'PokeDex: ver todas las especies', sub: 'Las marca como vistas, no como atrapadas', search: 'pokedex vistas' },
    ].map((r) => ({ ...r, search: norm(`${r.label} ${r.search}`) })),
  };
  const cache: Record<string, Row[]> = {};
  return panel('panel-dev', (el, close) => {
    let tab: TabId = lastTab;
    let list: Row[] = [];
    let sel = 0;

    const tabsEl = h('nav', { class: 'dev-tabs', role: 'tablist' });
    const search = h('input', { class: 'dev-search', type: 'search', placeholder: 'Buscar…', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Buscar' }) as HTMLInputElement;
    const count = h('span', { class: 'dev-count' });
    const ul = h('ul', { class: 'dev-list', role: 'listbox' });
    const opts = h('div', { class: 'dev-opts' });
    const status = h('p', { class: 'dev-status', role: 'status' });
    const lvl = h('input', { class: 'dev-num', type: 'number', min: '1', max: String(MAX_LEVEL), value: String(Math.max(5, ...S.party.map((c) => c.level), 5)) }) as HTMLInputElement;
    const qty = h('input', { class: 'dev-num', type: 'number', min: '1', max: String(MAX_STACK), value: '10' }) as HTMLInputElement;
    const story = h('input', { type: 'checkbox', checked: true }) as HTMLInputElement;
    const lvLabel = h('label', { class: 'dev-field' }, 'Nivel ', lvl);
    const qtyLabel = h('label', { class: 'dev-field' }, 'Cantidad ', qty);
    const shinyChk = h('input', { type: 'checkbox' }) as HTMLInputElement;
    const shinyLabel = h('label', { class: 'dev-field' }, shinyChk, ' Variocolor');
    const storyLabel = h('label', { class: 'dev-field' }, story, ' Armar equipo al nivel de la parada');
    const go = h('button', { class: 'btn dev-go', type: 'button' });
    const take = h('button', { class: 'btn dev-alt', type: 'button', text: 'Quitar' });
    const max = h('button', { class: 'btn dev-alt', type: 'button', text: 'Máximo' });

    el.append(
      h('header', { class: 'panel-title' }, h('span', { text: 'Desarrollo' }), h('span', { class: 'dev-hint', text: '↑↓ elegir · Enter aplicar · Re Pág/Av Pág pestaña · Esc salir' })),
      tabsEl,
      h('div', { class: 'dev-bar' }, search, count),
      ul,
      h('footer', { class: 'dev-foot' }, opts, status),
    );
    const tabBtns = TABS.map((t) => {
      const b = h('button', { type: 'button', role: 'tab', class: 'dev-tab', text: t.name });
      b.addEventListener('click', () => setTab(t.id));
      tabsEl.append(b);
      return b;
    });

    const say2 = (text: string, bad = false, ok = !bad) => { status.textContent = text; status.classList.toggle('is-bad', bad); status.classList.toggle('is-ok', ok); };
    const num = (inp: HTMLInputElement, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(Number(inp.value) || lo)));
    const current = () => list[sel];

    function describe() {
      const r = current();
      if (tab === 'objetos' && r) {
        const have = S.bag[r.key] ?? 0;
        const key = isKeyItem(r.key);
        qtyLabel.hidden = key; max.hidden = key;
        take.hidden = !have;
        go.textContent = key ? (have ? 'Ya lo tenés' : 'Dar') : `Dar (tenés ${have})`;
      }
      if (tab === 'pokemon') go.textContent = S.party.length < PARTY_MAX ? 'Dar al equipo' : 'Dar (va a la caja)';
    }

    function render() {
      const q = norm(search.value.trim());
      const words = q.split(/\s+/).filter(Boolean);
      const all = (cache[tab] ??= rows[tab]());
      list = all.filter((r) => words.every((w) => r.search.includes(w)));
      sel = Math.min(sel, Math.max(0, list.length - 1));
      count.textContent = `${list.length} / ${all.length}`;
      ul.replaceChildren(...list.slice(0, 400).map((r, i) => {
        const li = h('li', { class: `dev-row${i === sel ? ' is-sel' : ''}`, role: 'option', 'aria-selected': i === sel ? 'true' : 'false' },
          r.icon ? h('img', { class: 'dev-icon', src: r.icon, alt: '' }) : h('span', { class: 'dev-icon' }),
          h('span', { class: 'dev-label' }, h('b', { text: r.label }), r.sub ? h('small', { text: r.sub }) : null),
          r.tag ? h('span', { class: 'dev-tag', text: r.tag }) : null);
        li.addEventListener('click', () => { sel = i; paintSel(); describe(); search.focus({ preventScroll: true }); });
        li.addEventListener('dblclick', () => { sel = i; act(); });
        return li;
      }));
      if (list.length > 400) ul.append(h('li', { class: 'dev-more', text: `…y ${list.length - 400} más: escribí para filtrar` }));
      describe();
      paintSel();
    }

    function paintSel() {
      [...ul.children].forEach((li, i) => { li.classList.toggle('is-sel', i === sel); li.setAttribute('aria-selected', i === sel ? 'true' : 'false'); });
      (ul.children[sel] as HTMLElement)?.scrollIntoView({ block: 'nearest' });
    }

    function setTab(t: TabId) {
      tab = lastTab = t;
      tabBtns.forEach((b, i) => { b.classList.toggle('is-on', TABS[i].id === t); b.setAttribute('aria-selected', TABS[i].id === t ? 'true' : 'false'); });
      search.value = lastQuery[t] ?? '';
      sel = 0;
      opts.replaceChildren();
      if (t === 'viajar') { go.textContent = 'Viajar'; opts.append(go); }
      if (t === 'pokemon') opts.append(lvLabel, shinyLabel, go);
      if (t === 'objetos') opts.append(qtyLabel, max, take, go);
      if (t === 'equipo') { go.textContent = 'Aplicar'; opts.append(lvLabel, go); }
      if (t === 'historia') { go.textContent = 'Ir con la historia hecha'; opts.append(storyLabel, go); }
      say2(t === 'historia' ? 'Marca todo lo anterior a la parada como jugado, como si llegaras recién.' : t === 'viajar' ? 'Viaja sin cambiar la historia. Los puzzles y bloqueos siguen como estén.' : 'Solo se aplican cambios con los que la partida se puede guardar.', false, false);
      render();
      search.focus();
    }

    function act(extra?: 'max' | 'take') {
      const r = current();
      if (!r) return;
      if (tab === 'viajar') {
        if (OUTDOOR[r.key]) S.flags[`v_${r.key}`] = true;
        close(spawnAny(r.key));
        return;
      }
      if (tab === 'historia') {
        const k = Number(r.key);
        progressTo(k);
        if (story.checked) buildTeam(stopBand(k)[1]);
        const pt = spawnOf(STOPS[k].id);
        S.lastHeal = { map: pt.id, x: pt.x, y: pt.y };
        toast(`Listo: ${STOPS[k].name}${story.checked ? `, equipo nivel ${stopBand(k)[1]}` : ''}`);
        close(pt);
        return;
      }
      if (tab === 'pokemon') {
        const res = giveCreature(r.key, num(lvl, 1, MAX_LEVEL), shinyChk.checked);
        if (res.error) {
          sfx('buzzer');
          const hint = r.key === 'pamperon' ? ' Primero: Equipo → Liga ganada.' : '';
          say2(`No se puede: ${res.error}.${hint}`, true);
          return;
        }
        sfx('confirm');
        say2(`${SPECIES[r.key].name} nivel ${res.level} al ${res.where}.`);
        describe();
        return;
      }
      if (tab === 'objetos') {
        if (extra === 'take') { takeItem(r.key); sfx('confirm'); say2(`Sacaste ${ITEMS[r.key].name} de la mochila.`); render(); return; }
        const n = extra === 'max' ? MAX_STACK : num(qty, 1, MAX_STACK);
        const err = giveItem(r.key, n);
        if (err) { sfx('buzzer'); say2(`No se puede: ${err}.`, true); return; }
        sfx('confirm');
        say2(`${ITEMS[r.key].name}: ahora tenés ${S.bag[r.key]}.`);
        describe();
        return;
      }
      if (tab === 'equipo') {
        const lv = num(lvl, 1, MAX_LEVEL);
        let msg = '';
        const err = safely(() => {
          if (r.key === 'heal') { for (const c of S.party) heal(c); msg = 'Equipo curado.'; }
          if (r.key === 'level') { if (!S.party.length) buildTeam(lv); else levelTeam(lv); msg = `Equipo en nivel ${lv} (o el mínimo de cada especie).`; }
          if (r.key === 'team') { buildTeam(lv); msg = `Equipo nuevo de 6 en nivel ${lv}.`; }
          if (r.key === 'money') { giveMoney(50000); msg = `+$50000 (tenés $${S.player.money}).`; }
          if (r.key === 'shiny_next') { shinyDebug.next = true; msg = 'La próxima criatura salvaje va a ser variocolor.'; }
          if (r.key === 'basics') {
            for (const [k, q] of [['esfera', 30], ['superesfera', 30], ['ultraesfera', 30], ['mate', 15], ['mate_dulce', 15], ['alfajor', 10], ['aloe', 10]] as [string, number][]) if (ITEMS[k]) addItem(k, q);
            msg = 'Pokeballs y remedios en la mochila.';
          }
          if (r.key === 'medals') {
            progressTo(STOPS.length - 1);
            for (const st of GYM_STOPS) S.flags[badgeOf(st.id)] = true;
            S.flags.anglo_clear = true;
            msg = '12 medallas, Liga abierta.';
          }
          if (r.key === 'champion') {
            progressTo(STOPS.length - 1);
            for (const st of GYM_STOPS) S.flags[badgeOf(st.id)] = true;
            for (const f of ['anglo_clear', 'rival1', 'rival2', 'rival3', 'rival4', 'elite1', 'elite2', 'elite3', 'elite4', 'champion']) S.flags[f] = true;
            if (!S.party.length) buildTeam(Math.max(lv, 50));
            msg = 'Liga ganada: sos campeón.';
          }
          if (r.key === 'dex') { for (const k of DEX_ORDER) markSeen(k); msg = 'Todas las especies figuran como vistas.'; }
        });
        if (err) { sfx('buzzer'); say2(`No se puede: ${err}.`, true); return; }
        sfx('confirm');
        say2(msg);
      }
    }

    // after a click the keys go back to the search field, so arrows and Enter keep working
    const click = (extra?: 'max' | 'take') => () => { act(extra); search.focus({ preventScroll: true }); };
    go.addEventListener('click', click());
    max.addEventListener('click', click('max'));
    take.addEventListener('click', click('take'));
    const move = (d: number) => { if (!list.length) return; sel = (sel + d + list.length) % list.length; paintSel(); describe(); };
    const shiftTab = (d: number) => { const i = TABS.findIndex((t) => t.id === tab); setTab(TABS[(i + d + TABS.length) % TABS.length].id); };
    search.addEventListener('input', () => { lastQuery[tab] = search.value; sel = 0; render(); });
    // Typing goes to the fields (the game ignores keys there), so the panel reads the keys itself.
    el.addEventListener('keydown', (e: KeyboardEvent) => {
      if (!(e.target instanceof HTMLInputElement)) return; // other keys reach the game's own handler below
      const inNum = e.target.classList.contains('dev-num');
      if (e.key === 'Escape') { e.preventDefault(); close(null); return; }
      if (e.key === 'PageDown' || (e.ctrlKey && e.key === 'ArrowRight')) { e.preventDefault(); shiftTab(1); return; }
      if (e.key === 'PageUp' || (e.ctrlKey && e.key === 'ArrowLeft')) { e.preventDefault(); shiftTab(-1); return; }
      if (inNum && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) return; // let the number field step
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      if (e.key === 'Enter') { e.preventDefault(); act(e.shiftKey && tab === 'objetos' ? 'max' : undefined); }
    });
    setTab(lastTab);
    // Pad and on-screen buttons (and keys when no field has focus)
    return (a: string) => {
      if (a === 'b' || a === 'start') close(null);
      else if (a === 'up') move(-1);
      else if (a === 'down') move(1);
      else if (a === 'left') shiftTab(-1);
      else if (a === 'right') shiftTab(1);
      else if (a === 'a') act();
    };
  });
}

/** «Probar en el juego» (editor de mapas): partida de prueba sin guardado, con la historia hecha hasta una ciudad (o toda). */
export function probeState(stopId: string | null) {
  const found = stopId ? STOPS.findIndex((st) => st.id === stopId) : -1;
  const k = found >= 0 ? found : STOPS.length - 1;
  progressTo(k);
  buildTeam(found >= 0 ? stopBand(k)[1] : 50);
  if (found < 0) for (const st of GYM_STOPS) state().flags[badgeOf(st.id)] = true;
}
