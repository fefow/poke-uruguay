// Panels: pause menu, party, summary, bag, PokeDex, trainer card, options,
// save, shop and PC storage.
import { NATURES, natureOf, natureText } from '../data/natures.ts';
import { traitOf } from '../data/traits.ts';
import { h, clamp, formatTime, pad, wait } from '../core/util.ts';
import { input, keyName } from '../core/input.ts';
import { isTouch } from '../core/touchpad.ts';
import { sfx, setVolumes, cry } from '../core/audio.ts';
import { SPECIES, DEX_ORDER } from '../data/species.ts';
import { MOVES } from '../data/moves.ts';
import { ITEMS, isKeyItem, bagListed } from '../data/items.ts';
import { TYPES } from '../data/types.ts';
import { creatureIcon, silhouette } from '../gfx/creatures.ts';
import { panel, say, choose, ask, closeDialog, toast, fmt } from './ui.ts';
import { capital, weekday, dateText, timeText, dayNumber } from './calendar.ts';
import { state, settings, saveSettings, addItem, removeItem, spend, earn, hasItem, badgeCount, PARTY_MAX, markCaught } from './state.ts';
import { displayName, maxHp, calcStats, expForLevel, STAT_KEYS, STAT_NAMES, gainExp, canEvolve, tmCompatible, stoneEvolution } from './creature.ts';
import { applyItem, STATUS_SHORT } from './battle-engine.ts';
import { saveGame, listSaves, isCloud } from '../save/index.ts';
import { currentUser } from '../save/auth.ts';
import { MAPS } from '../data/maps.ts';
import { OUTLINE, PLACES, ROUTES, LINKS, VIEW, BIOMES, DEPARTMENTS, PLACE_DEPT, project } from '../data/atlas.ts';
import { charSprite } from '../gfx/characters.ts';
import { itemIcon } from '../gfx/items.ts';
import { badgeIcon } from '../gfx/badges.ts';
import { badgeOf } from '../data/route.ts';
import { EGG, eggHint } from '../data/egg.ts';
import { isDev } from '../core/devauth.ts';
import { SAVE_CONFIG } from '../save/config.ts';
import { fogReading, fogBand } from '../data/toxicity.ts';
import { journalSections } from '../data/journal.ts';
import type { ResolvedBlueprint, ResolvedNode } from '../data/blueprints.ts';

// ---------------------------------------------------------------- helpers
function hpBar(c) {
  const r = c.hp / maxHp(c);
  return h('div', { class: 'hpbar' }, h('span', { class: 'hpbar-label', text: 'PS' }),
    h('div', { class: 'hpbar-track' }, h('div', { class: 'hpbar-fill no-anim', style: { '--hp': r }, 'data-level': r > 0.5 ? 'good' : r > 0.2 ? 'mid' : 'low' })));
}
const typeChip = (t) => h('span', { class: 'type-chip', style: { '--type': TYPES[t].color }, text: TYPES[t].name });

const panelFoot = (desktop: string, touch = 'Tocá Volver para salir') => h('footer', { class: 'panel-foot', text: isTouch() ? touch : desktop });

/** Simple vertical list navigation inside a panel. */
function listNav(items, { onPick, onCancel, onMove, start = 0, cols = 1, extra, skip }: { onPick?: any; onCancel?: any; onMove?: any; start?: number; cols?: number; extra?: any; skip?: (i: number) => boolean }) {
  let idx = clamp(start, 0, Math.max(0, items.length - 1));
  // rows the cursor must not stop on (creatures that cannot take the item); if every row is skipped nothing is
  const skipping = skip && items.some((_, i) => !skip(i)) ? skip : null;
  const settle = (i: number, step: number) => { let k = 0; while (skipping?.(i) && k++ < items.length) i = (i + step + items.length) % items.length; return i; };
  idx = settle(idx, 1);
  const render = () => {
    items.forEach((el, i) => el.classList.toggle('is-active', i === idx));
    items[idx]?.scrollIntoView({ block: 'nearest' });
    onMove?.(idx);
  };
  // A fast double tap used to fire onPick twice (two item flows stacked on the same panel): ignore taps while the
  // panel is suspended by a running flow, or already closed.
  items.forEach((el, i) => el.addEventListener('click', () => {
    if (!el.isConnected || el.closest('.is-suspended')) return;
    idx = i; render(); onPick(idx);
  }));
  render();
  return (a) => {
    if (extra?.(a, idx)) return;
    const n = items.length;
    if (!n) { if (a === 'b' || a === 'start') onCancel(); return; }
    // In a grid, up/down only move between rows when there is more than one row.
    if (a === 'up' || a === 'down') {
      if (cols > 1 && n <= cols) return;
      idx = settle(a === 'up' ? (idx - cols + n) % n : (idx + cols) % n, a === 'up' ? -cols : cols);
      sfx('select'); render();
    }
    else if (a === 'left' && cols > 1) { idx = settle((idx - 1 + n) % n, -1); sfx('select'); render(); }
    else if (a === 'right' && cols > 1) { idx = settle((idx + 1) % n, 1); sfx('select'); render(); }
    else if (a === 'a') onPick(idx);
    else if (a === 'b' || a === 'start') { sfx('cancel'); onCancel(); }
  };
}

/** Run an async flow with the panel's input temporarily suspended. */
function suspend(el, fn) {
  el.classList.add('is-suspended');
  return fn().finally(() => el.classList.remove('is-suspended'));
}

// ---------------------------------------------------------------- ACCOUNT / SESSION
export type SessionExitKind = 'switch' | 'logout' | 'login' | 'saves';
let sessionExitHandler: ((kind: SessionExitKind) => void) | null = null;
export function setSessionExitHandler(fn: ((kind: SessionExitKind) => void) | null) {
  sessionExitHandler = fn;
}

/** In-game account menu: switch account, sign out, or return to save slots without reloading. */
export async function openAccountMenu(): Promise<boolean> {
  const S = state();
  const user = currentUser();
  const cloud = isCloud();
  const canLogin = SAVE_CONFIG.backend === 'supabase';
  const title = cloud && user ? `Cuenta: ${user}` : 'Sin cuenta (este dispositivo)';
  const opts: [string, SessionExitKind | null][] = [];
  if (canLogin && cloud && user) {
    opts.push(['Cambiar de cuenta', 'switch']);
    opts.push(['Cerrar sesión', 'logout']);
    opts.push(['Cambiar de partida', 'saves']);
  } else if (canLogin) {
    opts.push(['Iniciar sesión', 'login']);
    opts.push(['Cambiar de partida', 'saves']);
  } else {
    opts.push(['Cambiar de partida', 'saves']);
  }
  opts.push(['Volver', null]);

  const i = await choose(opts.map((o) => o[0]), { cls: 'menu-sub', title });
  if (i < 0 || !opts[i][1]) return false;
  const action = opts[i][1]!;
  const prompts: Record<SessionExitKind, string> = {
    switch: '¿Guardar la partida y cambiar de cuenta?',
    logout: '¿Guardar la partida y cerrar sesión?',
    login: '¿Guardar la partida e ir a iniciar sesión?',
    saves: '¿Guardar la partida y volver a tus partidas?',
  };
  if (!(await ask(prompts[action]))) return false;

  if (S?.slot) {
    try {
      S.saveCount++;
      await saveGame(S.slot, S);
      sfx('save');
    } catch (err: any) {
      S.saveCount--;
      sfx('bump');
      const msg = `No se pudo guardar${cloud ? ' online' : ''}: ${err.message}. ${err.backedUp ? 'Tu progreso quedó guardado en este dispositivo. ' : ''}¿Salir igual?`;
      if (!(await ask(msg))) return false;
    }
  }
  if (sessionExitHandler) {
    const pop = input.push(() => {});
    setTimeout(() => { pop(); sessionExitHandler?.(action); }, 0);
  }
  return true;
}

// ---------------------------------------------------------------- PAUSE
export async function openPauseMenu() {
  const S = state();
  sfx('menu');
  let flight = null;
  while (true) {
    const entries: [string, (() => any) | null][] = [];
    if (S.flags.dex) entries.push(['PokeDex', openDex]);
    if (S.party.length) entries.push(['Equipo', () => openParty({ mode: 'field' })]);
    entries.push(['Mochila', () => openBag({ mode: 'field' })]);
    entries.push(['Diario', openJournal]);
    if (hasItem('mapa_uruguay')) entries.push(['Mapa', openMap]);
    if (hasItem('silbato')) entries.push(['Volar', async () => { flight = await pickFlight(); }]);
    if (hasItem('bici')) entries.push(['Bicicleta', async () => {
      const { toggleBike, worldState } = await import('./world.ts');
      if (worldState.map?.indoor) { await say('Acá adentro no podés andar en bicicleta.'); return false; }
      await say(toggleBike());
      return true;
    }]);
    if (isDev()) entries.push(['Desarrollo', async () => { const { openDevMenu } = await import('./devtools.ts'); flight = await openDevMenu(); }]);
    entries.push([S.player.name, openCard]);
    entries.push(['Guardar', openSave]);
    entries.push(['Opciones', openOptions]);
    entries.push(['Ayuda (wiki)', openWiki]);
    if (sessionExitHandler) entries.push(['Cuenta', openAccountMenu]);
    entries.push(['Volver', null]);
    const i = await choose(entries.map((e, k) => pauseEntry(e[0], k === entries.length - 1 ? 'Volver' : e[0] === S.player.name ? 'Ficha' : e[0])), { cls: 'menu-pause', cols: isTouch() ? 2 : 1, title: `${capital(weekday())} ${dateText()}` });
    if (i < 0 || !entries[i][1]) return;
    const res = await entries[i][1]!();
    if (res === true) return;
    if (flight) {
      const { flyTo } = await import('./world.ts');
      return flyTo(flight);
    }
  }
}

// Line icons for the pause menu (drawn with the text colour through a CSS mask).
const PAUSE_ICONS: Record<string, string> = {
  PokeDex: '<rect x="4" y="3" width="16" height="18" rx="3"/><circle cx="12" cy="10" r="3.5"/><path d="M8 17h8"/>',
  Equipo: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h5.5M15 12h5.5"/><circle cx="12" cy="12" r="2.6"/>',
  Mochila: '<path d="M7 8V6a5 5 0 0 1 10 0v2"/><rect x="4" y="8" width="16" height="13" rx="3"/><path d="M9 13h6"/>',
  Diario: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11M9 8h6"/>',
  Mapa: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  Volar: '<path d="M3 13c4-1 6-4 9-8 1 4 0 7-2 9l9-1c-2 4-6 6-11 6-3 0-5-2-5-6z"/>',
  Bicicleta: '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-8h5l3 8M10 8 8 5H6M12 16l3-8"/>',
  Desarrollo: '<path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 5l-4 14"/>',
  Ficha: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="11" r="2.5"/><path d="M5.5 16c.8-1.6 2-2.4 3.5-2.4s2.7.8 3.5 2.4M14.5 10h4M14.5 13.5h3"/>',
  Guardar: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  Opciones: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/>',
  'Ayuda (wiki)': '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.4"/><path d="M12 16.8v.2"/>',
  Cuenta: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.4-3.3 4-5 7.5-5s6.1 1.7 7.5 5"/>',
  Volver: '<path d="M10 6 4 12l6 6M4 12h11a5 5 0 0 1 0 10"/>',
};
const iconUrl = (paths: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>${paths.replace(/"/g, "'")}</svg>`)}")`;
/** One pause-menu row: icon + label (falls back to the plain label when there is no icon for it). */
function pauseEntry(label: string, icon: string) {
  const paths = PAUSE_ICONS[icon];
  if (!paths) return label;
  const ico = h('span', { class: 'pm-ico', 'aria-hidden': 'true' });
  ico.style.setProperty('--i', iconUrl(paths));
  return { label, content: h('span', { class: 'pm-row' }, ico, h('span', { class: 'label', text: fmt(label) })) };
}

/** Wiki para jugadores (dist/wiki/, ver tools/wiki.mjs). Se abre encima del juego, en un marco de la misma página: el juego sigue cargado
 *  debajo y «Volver al juego» lo deja exactamente donde estaba. Antes se abría en otra pestaña y, en el celular (y más en la app agregada a la
 *  pantalla de inicio), volver cargaba el juego de nuevo desde el principio. Recuerda la última página leída para la próxima vez. */
let wikiLast = '';
function openWiki() {
  const base = new URL('wiki/', location.href);
  const src = wikiLast && wikiLast.startsWith(base.href) ? wikiLast : base.href;
  return new Promise<false>((resolve) => {
    const back = h('button', { type: 'button', class: 'wiki-back', text: '◀ Volver al juego' }) as HTMLButtonElement;
    const frame = h('iframe', { class: 'wiki-frame', title: 'Wiki de Poke Uruguay', src }) as HTMLIFrameElement;
    const box = h('div', { class: 'wiki-overlay', role: 'dialog', 'aria-label': 'Wiki de Poke Uruguay' },
      h('div', { class: 'wiki-bar' }, back, h('span', { class: 'wiki-bar-title', text: 'Wiki de Poke Uruguay' })), frame);
    // una capa de controles propia: el juego no se mueve mientras la wiki está abierta, y Atrás (X/Escape) o Menú la cierran
    const pop = input.push((a: string) => { if (a === 'b' || a === 'start') close(); });
    // la wiki avisa desde adentro (su propio «Volver al juego» o Escape) con un mensaje
    const msg = (e: MessageEvent) => { if (e.origin === location.origin && e.source === frame.contentWindow && e.data === 'wiki-cerrar') close(); };
    let done = false;
    function close() {
      if (done) return;
      done = true;
      try { wikiLast = frame.contentWindow?.location.href ?? wikiLast; } catch { /* otra dirección: se vuelve a la portada */ }
      pop();
      removeEventListener('message', msg);
      frame.src = 'about:blank'; // suelta la memoria de la página antes de sacarla
      box.remove();
      resolve(false);
    }
    back.addEventListener('click', close);
    addEventListener('message', msg);
    document.body.append(box);
    back.focus();
  });
}

/** Silbato del Hornero: pick a visited city to fly to. Returns the destination or null. */
async function pickFlight() {
  const { flyPoints, worldState } = await import('./world.ts');
  if (!state().flags[badgeOf('florida')]) { await say('El hornero no te obedece todavía. Hace falta la Medalla Florida.'); return null; }
  if (worldState.map?.indoor) { await say('Acá adentro no se puede usar.'); return null; }
  if (worldState.map?.safari || state().contest) { await say('No podés usar el silbato durante una visita o concurso.'); return null; }
  const pts = flyPoints();
  if (!pts.length) { await say('Todavía no conocés ninguna ciudad adonde volar.'); return null; }
  const curId = worldState.map?.id;
  const i = await choose(pts.map((p) => (p.id === curId ? `${p.name} (acá)` : p.name)), { cls: 'menu-sub', title: 'Silbato del Hornero · Elegí destino' });
  return i < 0 ? null : pts[i];
}

export async function openFlight() {
  const pt = await pickFlight();
  if (!pt) return;
  const { flyTo } = await import('./world.ts');
  await flyTo(pt);
}

/** Árbol visual de piezas para la pestaña Planos del Diario de viaje. */
function renderBlueprintTree(bp: ResolvedBlueprint) {
  const buildNodes = (nodes: ResolvedNode[]): HTMLElement => {
    const ul = h('ul', { class: 'bp-nodes' });
    for (const n of nodes) {
      const cls = n.unknown ? 'is-unknown' : n.have ? 'is-have' : 'is-miss';
      const mark = n.unknown ? '?' : n.have ? '✓' : '○';
      const statusText = n.unknown
        ? 'Por descubrir'
        : n.have
          ? (n.group ? 'Completo' : n.item ? 'Listo' : 'Listo')
          : n.hint;
      const line = h('div', { class: `bp-node-row ${cls}${n.group ? ' is-group' : ''}` },
        h('span', { class: `bp-mark ${cls}`, text: mark }),
        n.item && !n.unknown ? h('img', { class: 'bp-item-icon', src: itemIcon(n.item), alt: '' }) : null,
        h('span', { class: 'bp-node-name', text: n.label }),
        h('span', { class: 'bp-node-hint', text: statusText }),
      );
      const li = h('li', { class: 'bp-node' }, line);
      if (n.children?.length) li.append(buildNodes(n.children));
      ul.append(li);
    }
    return ul;
  };

  const footText = bp.status === 'ready'
    ? `¡Tenés todas las piezas! Lleváselas a: ${bp.craftPlace}.`
    : bp.status === 'completed'
      ? 'Ya completaste y tenés esta herramienta.'
      : bp.summary;

  return h('div', { class: `bp-card is-${bp.status}` },
    h('div', { class: 'bp-head' },
      bp.status === 'partial'
        ? h('span', { class: 'bp-head-q', text: '?' })
        : h('img', { class: 'bp-head-icon', src: itemIcon(bp.resultItem), alt: '' }),
      h('div', { class: 'bp-head-text' },
        h('strong', { class: 'bp-title', text: bp.title }),
        h('span', { class: 'bp-place', text: bp.craftPlace }),
      ),
    ),
    h('div', { class: 'bp-tree' }, buildNodes(bp.nodes)),
    h('p', { class: 'bp-note', text: footText }),
  );
}

/** Diario de viaje: seguimiento de misiones activas, planos, favores, festivales y leyendas sin spoilers. */
export function openJournal() {
  const S = state();
  const report = journalSections(S);
  let tabIdx = 0;
  sfx('menu');
  return panel('panel-journal', (el, close) => {
    const tabs = h('nav', { class: 'bag-tabs' });
    const list = h('ul', { class: 'bag-list journal-list' });
    const desc = h('p', { class: 'bag-desc' });
    const bpBox = h('div', { class: 'bp-box', hidden: true });
    const summary = h('div', { class: 'journal-summary', text: report.summary });
    el.append(
      h('header', { class: 'panel-title', text: 'Diario de viaje' }),
      summary,
      tabs,
      list,
      bpBox,
      desc,
      h('footer', { class: 'panel-foot', text: isTouch() ? 'Tocá una pestaña para cambiar de sección' : `←→ sección · ↑↓ detalle · ${keyName('b')} volver` }),
    );
    let nav;
    const showDetail = (cur, i) => {
      const row = cur.rows[i];
      if (row?.blueprint) {
        desc.hidden = true;
        bpBox.hidden = false;
        bpBox.replaceChildren(renderBlueprintTree(row.blueprint));
      } else {
        bpBox.hidden = true;
        bpBox.replaceChildren();
        desc.hidden = false;
        desc.textContent = row?.detail ?? cur.empty;
      }
    };
    const render = (start = 0) => {
      const cur = report.tabs[tabIdx];
      tabs.replaceChildren(...report.tabs.map((t, i) => {
        const tab = h('span', { class: i === tabIdx ? 'is-active' : '', text: t.label });
        tab.addEventListener('click', () => { if (i === tabIdx) return; tabIdx = i; sfx('select'); render(); });
        return tab;
      }));
      const rows = cur.rows.map((r) => h('li', { class: `journal-row is-${r.tone ?? 'active'}` },
        r.icon
          ? h('img', { class: 'journal-icon', src: itemIcon(r.icon), alt: '' })
          : r.blueprint?.status === 'partial'
            ? h('span', { class: 'journal-icon-q', text: '?' })
            : null,
        h('span', { class: 'item-name', text: r.title }),
        h('b', { class: `journal-tag is-${r.tone ?? 'active'}`, text: r.tag }),
      ));
      if (!rows.length) showDetail(cur, -1);
      list.replaceChildren(...rows);
      nav = listNav(rows, {
        start,
        onMove: (i) => showDetail(cur, i),
        onPick: (i) => { showDetail(cur, i); sfx('select'); },
        onCancel: () => close(null),
        extra: (a) => {
          if (a === 'left' || a === 'right') {
            tabIdx = (tabIdx + (a === 'left' ? -1 : 1) + report.tabs.length) % report.tabs.length;
            sfx('select');
            render();
            return true;
          }
          return false;
        },
      });
    };
    render();
    return (a) => nav(a);
  });
}

// ---------------------------------------------------------------- PARTY
/**
 * mode: 'field' | 'battle' | 'forced' | 'item' | 'select'
 * returns chosen index (battle/forced/item/select) or -1/null.
 */
/** compat(c) -> { ok, label } marks each creature as able or not to take the item being used (TM, stone). */
export function openParty({ mode = 'field', active = -1, title, onUse, compat = null }: { mode?: string; active?: number; title?: string; onUse?: any; compat?: any } = {}): Promise<any> {
  const S = state();
  return panel('panel-party', (el, close) => {
    const head = h('header', { class: 'panel-title', text: title ?? (mode === 'forced' ? 'Elegí la próxima criatura' : mode === 'item' || mode === 'select' || mode === 'use' ? 'Elegí una criatura' : 'Equipo') });
    if (mode === 'forced') el.classList.add('is-forced');
    const list = h('ol', { class: 'party-list' });
    let swapFrom = null;
    const rows = [];
    // anim = { i, from }: row i is drawn with its old HP so the bar can slide to the new value.
    const build = (anim?) => {
      rows.length = 0;
      list.replaceChildren(...S.party.map((c, i) => {
        const shown = anim && anim.i === i ? { ...c, hp: anim.from } : c;
        const cp = compat ? compat(c) : null;
        const lo = expForLevel(c.level), hi = expForLevel(c.level + 1);
        const expPct = c.level >= 100 ? 1 : clamp((c.exp - lo) / (hi - lo), 0, 1);
        const li = h('li', { class: `party-row ${shown.hp <= 0 ? 'is-fainted' : ''} ${i === active ? 'is-current' : ''} ${swapFrom === i ? 'is-swapping' : ''} ${cp ? (cp.ok ? 'is-compat' : 'is-incompat') : ''}` },
          h('img', { src: creatureIcon(c.species, !!c.shiny), alt: '', class: 'party-icon', width: 80, height: 80 }),
          h('div', { class: 'party-main' },
            h('div', { class: 'party-name' }, h('span', { text: displayName(c) }), c.shiny ? h('b', { class: 'shiny-star', title: 'Variocolor', text: '★' }) : null, c.status ? h('span', { class: 'status-chip', 'data-status': c.status, text: STATUS_SHORT[c.status] }) : null),
            h('div', { class: 'party-sub' },
              h('span', { class: 'party-lv', text: `Nv${c.level}` }),
              c.held ? h('span', { class: 'party-held', title: ITEMS[c.held]?.name }, h('img', { src: itemIcon(c.held), alt: '' }), h('span', { text: ITEMS[c.held]?.name ?? c.held })) : null),
            hpBar(shown),
            h('div', { class: 'party-hp', text: `${shown.hp}/${maxHp(c)}` }),
            h('div', { class: 'expbar party-expbar' }, h('div', { class: 'expbar-fill no-anim', style: { '--exp': expPct } })),
            cp ? h('div', { class: `party-compat ${cp.ok ? 'is-ok' : 'is-no'}`, text: cp.label }) : null,
          ));
        rows.push(li);
        return li;
      }));
    };
    build();
    /** Shows the HP bar and counter of row i rising from `from` to its current value. */
    const animate = async (i, from) => {
      const c = S.party[i];
      if (c.hp === from) { build(); makeNav(i); return; }
      build({ i, from });
      makeNav(i);
      const fill = rows[i].querySelector('.hpbar-fill');
      const num = rows[i].querySelector('.party-hp');
      await wait(60);
      const r = c.hp / maxHp(c);
      fill.classList.remove('no-anim');
      fill.style.setProperty('--hp', r);
      fill.dataset.level = r > 0.5 ? 'good' : r > 0.2 ? 'mid' : 'low';
      rows[i].classList.remove('is-fainted');
      const steps = 14;
      for (let k = 1; k <= steps; k++) {
        num.textContent = `${Math.round(from + ((c.hp - from) * k) / steps)}/${maxHp(c)}`;
        if (k % 3 === 0) sfx('select');
        await wait(50);
      }
      num.textContent = `${c.hp}/${maxHp(c)}`;
      await wait(250);
    };
    const foot = panelFoot(mode === 'forced' ? '' : `${keyName('b')}: volver`, mode === 'forced' ? 'Tocá una criatura sana' : 'Tocá una criatura · Volver para salir');
    el.append(head, list, foot);
    let nav;
    const makeNav = (start) => {
      nav = listNav(rows, {
        start,
        cols: 3,
        skip: compat ? (i) => !compat(S.party[i]).ok : undefined,
        onCancel: () => { if (mode === 'forced') return sfx('bump'); if (swapFrom != null) { swapFrom = null; build(); nav = makeNav(start); return; } close(-1); },
        onPick: (i) => suspend(el, () => pick(i)),
      });
      return nav;
    };
    const pick = async (i) => {
      const c = S.party[i];
      if (mode === 'forced' && c.hp <= 0) return sfx('bump');
      if (swapFrom != null) {
        [S.party[swapFrom], S.party[i]] = [S.party[i], S.party[swapFrom]];
        swapFrom = null;
        sfx('confirm');
        build();
        makeNav(i);
        return;
      }
      if (compat && !compat(c).ok) return say(`${displayName(c)}: ${compat(c).label.toLowerCase()}.`);
      if (mode === 'item' || mode === 'select') return close(i);
      if (mode === 'use') { if (await onUse(i, animate)) close(i); return; }
      if (mode === 'forced' || mode === 'battle') {
        const opts = ['Cambiar', 'Datos', 'Cancelar'];
        const r = await choose(opts, { cls: 'menu-sub' });
        if (r === 1) return openSummary(i);
        if (r !== 0) return;
        if (c.hp <= 0) return say(`¡${displayName(c)} no tiene energía para pelear!`);
        if (i === active) return say(`¡${displayName(c)} ya está en combate!`);
        return close(i);
      }
      const heldBag = Object.keys(S.bag).filter((k) => S.bag[k] > 0 && ITEMS[k]?.pocket === 'held');
      const healBag = Object.keys(S.bag).filter((k) => S.bag[k] > 0 && itemUsable(k, c) && !ITEMS[k]?.tm && !ITEMS[k]?.stone && !ITEMS[k]?.rareCandy && !ITEMS[k]?.held && !ITEMS[k]?.ball);
      const actions = ['Datos', 'Mover'];
      if (healBag.length) actions.push('Curar');
      if (heldBag.length) actions.push('Dar objeto');
      if (c.held) actions.push('Quitar objeto');
      actions.push('Cancelar');
      const r = await choose(actions, { cls: 'menu-sub' });
      const chosen = actions[r];
      if (chosen === 'Datos') await openSummary(i);
      else if (chosen === 'Mover') { swapFrom = i; build(); makeNav(i); }
      else if (chosen === 'Curar') {
        const pickHeal = await choose(healBag.map((k) => ({ label: ITEMS[k].name, icon: itemIcon(k), hint: `×${S.bag[k]}` })), { cls: 'menu-sub', title: `Curar a ${displayName(c)}` });
        if (pickHeal >= 0) {
          const hk = healBag[pickHeal];
          removeItem(hk, 1);
          const from = c.hp;
          const msg = applyItem(hk, c);
          sfx('heal');
          await animate(i, from);
          toast(msg ?? 'Listo.', 1800);
          build(); makeNav(i);
        }
      } else if (chosen === 'Dar objeto') {
        const pick = await choose(heldBag.map((k) => ({ label: ITEMS[k].name, hint: `×${S.bag[k]}` })), { cls: 'menu-sub', title: 'Equipar' });
        if (pick >= 0) {
          const hk = heldBag[pick];
          removeItem(hk, 1);
          if (c.held) { addItem(c.held, 1); await say(`${displayName(c)} devolvió ${ITEMS[c.held].name} a la mochila.`); }
          c.held = hk;
          sfx('confirm');
          await say(`${displayName(c)} lleva ${ITEMS[hk].name}.`);
          build(); makeNav(i);
        }
      } else if (chosen === 'Quitar objeto' && c.held) {
        addItem(c.held, 1);
        await say(`${displayName(c)} devolvió ${ITEMS[c.held].name} a la mochila.`);
        c.held = null;
        build(); makeNav(i);
      }
    };
    makeNav(Math.max(0, mode === 'forced' ? S.party.findIndex((c) => c.hp > 0) : 0));
    return (a) => { if (!el.classList.contains('is-suspended')) nav(a); };
  });
}

// ---------------------------------------------------------------- SUMMARY
export function openSummary(index, list = state().party) {
  const S = state();
  let i = index;
  let cur = -1; // move-reorder cursor (-1 = off)
  let pick = -1; // move picked up to swap
  return panel('panel-summary', (el, close) => {
    const render = () => {
      const c = list[i];
      const sp = SPECIES[c.species];
      const tr = traitOf(c.species);
      const natKey = natureOf(c);
      const nat = NATURES[natKey];
      const st = calcStats(c);
      const lo = expForLevel(c.level), hi = expForLevel(c.level + 1);
      const expPct = c.level >= 100 ? 1 : clamp((c.exp - lo) / (hi - lo), 0, 1);
      const next = c.level >= 100 ? 0 : hi - c.exp;
      const stepMon = (d: number) => { i = (i + d + list.length) % list.length; cur = -1; pick = -1; sfx('select'); render(); };
      const btnPrev = list.length > 1 ? h('button', { type: 'button', class: 'sum-nav', 'aria-label': 'Anterior', text: '‹', onclick: () => stepMon(-1) }) : null;
      const btnNext = list.length > 1 ? h('button', { type: 'button', class: 'sum-nav', 'aria-label': 'Siguiente', text: '›', onclick: () => stepMon(1) }) : null;
      const backBtn = el.querySelector(':scope > .panel-back'); // replaceChildren would wipe the phone "Volver"
      el.replaceChildren(
        ...(backBtn ? [backBtn] : []),
        h('header', { class: 'panel-title' },
          h('span', { class: 'sum-head-left' }, btnPrev, h('span', { text: `#${pad(sp.id)} ${displayName(c)}` }), c.shiny ? h('b', { class: 'shiny-star', title: 'Variocolor', text: '★' }) : null, btnNext),
          h('span', { text: `Nv${c.level}` })),
        h('div', { class: 'summary-grid' },
          h('div', { class: 'summary-art' },
            h('img', { src: creatureIcon(c.species, !!c.shiny), alt: sp.name, width: 80, height: 80 }),
            h('div', { class: 'chips' }, sp.types.map(typeChip)),
            h('p', { class: 'small', text: `Especie: ${sp.name}` }),
            c.shiny ? h('p', { class: 'small sum-shiny', text: '★ Variocolor: un ejemplar de colores poco comunes' }) : null,
            h('p', { class: 'small', text: `Instinto: ${tr.name}` }),
            h('p', { class: 'small sum-trait-desc', text: tr.desc }),
            h('p', { class: 'small', text: `Naturaleza: ${natureText(natKey)}` }),
            h('p', { class: 'small', text: `EO: ${c.ot ?? S.player.id}` }),
            h('p', { class: 'small', text: c.held ? `Objeto: ${ITEMS[c.held]?.name}` : 'Objeto: —' }),
            h('div', { class: 'expbar sum-expbar' }, h('div', { class: 'expbar-fill no-anim', style: { '--exp': expPct } })),
            h('p', { class: 'small', text: next ? `EXP para Nv${c.level + 1}: ${next}` : 'Nivel máximo' }),
          ),
          h('div', { class: 'summary-stats' },
            h('div', { class: 'row' }, h('span', { text: 'PS' }), h('b', { text: `${c.hp}/${st.hp}` })),
            ...STAT_KEYS.slice(1).map((k) => {
              const up = nat.up === k, dn = nat.down === k;
              const cls = up ? 'sum-stat-up' : dn ? 'sum-stat-down' : '';
              return h('div', { class: `row ${cls}` },
                h('span', { text: `${STAT_NAMES[k]}${up ? ' ▲' : dn ? ' ▼' : ''}` }),
                h('b', { text: String(st[k]) }));
            }),
          ),
        ),
        h('div', { class: 'mv-bar' + (cur >= 0 ? ' is-on' : '') },
          h('b', { text: 'Ataques' }),
          h('span', { text: isTouch()
            ? (pick >= 0 ? 'Tocá otro ataque para cambiarlo' : c.moves.length > 1 ? 'Tocá un ataque para reordenar' : '')
            : (cur < 0 ? `[${keyName('a')}] Reordenar ataques` : pick < 0 ? `↑↓ elegí el ataque · [${keyName('a')}] tomarlo · [${keyName('b')}] listo` : `↑↓ elegí con cuál cambiarlo · [${keyName('a')}] intercambiar · [${keyName('b')}] cancelar`) })),
        h('ul', { class: 'summary-moves' }, c.moves.map((m) => {
          const d = MOVES[m.id];
          const k = c.moves.indexOf(m);
          const li = h('li', { style: k === pick ? { outline: '0.6cqi solid #e0a020', background: '#fff3c4' } : k === cur ? { outline: '0.6cqi solid #2a7de1', background: '#cfe8ff' } : {} },
            h('div', { class: 'row' }, typeChip(d.type), h('b', { text: (k === pick ? '⇄ ' : '') + d.name }), h('span', { text: `PP ${m.pp}/${d.pp}` })),
            h('div', { class: 'small', text: `${d.cat === 'est' ? 'Estado' : d.cat === 'fis' ? 'Físico' : 'Especial'} · Pot. ${d.power || '—'} · Prec. ${d.acc}` }),
            h('div', { class: 'small mv-desc', text: d.desc }));
          if (c.moves.length > 1) {
            li.style.cursor = 'pointer';
            li.addEventListener('click', () => {
              sfx('select');
              if (pick < 0) { cur = k; pick = k; }
              else if (pick === k) { pick = -1; cur = -1; }
              else { [c.moves[pick], c.moves[k]] = [c.moves[k], c.moves[pick]]; pick = -1; cur = -1; }
              render();
            });
          }
          return li;
        })),
        panelFoot(
          cur >= 0 ? `↑↓ elegir ataque · ${keyName('a')} ${pick >= 0 ? 'intercambiar' : 'tomar'} · ${keyName('b')} salir` : `↑↓ cambiar · ${keyName('a')} reordenar ataques · ${keyName('b')} volver`,
          '‹ › cambiar criatura · tocá ataques para reordenar · Volver',
        ),
      );
    };
    render();
    return (a) => {
      const c = list[i];
      if (cur >= 0) {
        if (a === 'b' || a === 'start') { sfx('cancel'); if (pick >= 0) pick = -1; else cur = -1; render(); }
        else if (a === 'up' || a === 'down') { cur = (cur + (a === 'up' ? -1 : 1) + c.moves.length) % c.moves.length; sfx('select'); render(); }
        else if (a === 'a') {
          sfx('select');
          if (pick < 0) pick = cur;
          else { if (pick !== cur) [c.moves[pick], c.moves[cur]] = [c.moves[cur], c.moves[pick]]; pick = -1; }
          render();
        }
      }
      else if (a === 'a' && c.moves.length > 1) { sfx('select'); cur = 0; render(); }
      else if (a === 'b' || a === 'a' || a === 'start') { sfx('cancel'); close(); }
      else if ((a === 'up' || a === 'down') && list.length > 1) { i = (i + (a === 'up' ? -1 : 1) + list.length) % list.length; sfx('select'); render(); }
    };
  });
}

// ---------------------------------------------------------------- BAG
const POCKETS = [['items', 'Objetos'], ['tm', 'MT'], ['held', 'Equipables'], ['balls', 'Pokeballs'], ['key', 'Clave'], ['quest', 'Misión']];
/**
 * Inside Mi Zoo the bag only shows what the park lends at the ticket office: Safari Balls and Galletas de Campaña.
 * Everything else stays put away until the visit ends (in the field and in battle), so no other ball or item can be used.
 */
export const SAFARI_BAG = ['safari_ball', 'cebo'];
const SAFARI_POCKETS = [['safari', 'Safari']];
export function inSafariPark() {
  const m: any = MAPS[state()?.pos?.map];
  return !!(m?.safari && !m.contest);
}

function itemUsable(key, c) {
  const it = ITEMS[key];
  if (it.tm) return tmCompatible(c.species, it.tm) && !c.moves.some((m) => m.id === it.tm);
  if (it.stone) return !!stoneEvolution(c, key);
  if (it.revive) return c.hp <= 0;
  if (c.hp <= 0) return false;
  if (it.heal && c.hp < maxHp(c)) return true;
  if (it.cure && c.status && (it.cure === 'all' || it.cure === c.status)) return true;
  if (it.pp) return c.moves.some((m) => m.pp < MOVES[m.id].pp);
  if (it.rareCandy) return c.level < 100;
  return false;
}

/** mode 'field' | 'battle'. Battle returns {item, target} or null. */
export function openBag({ mode = 'field', wild = false, active = -1, battler = null, foe = null }: { mode?: string; wild?: boolean; active?: number; battler?: any; foe?: any } = {}) {
  const S = state();
  const park = inSafariPark();
  const pockets = park ? SAFARI_POCKETS : POCKETS;
  let pocket = 0;
  const itemDesc = (k: string) => {
    const it = ITEMS[k];
    if (!it) return '';
    const extra: string[] = [];
    if (it.tm && MOVES[it.tm]) {
      const mv = MOVES[it.tm];
      const cat = { fis: 'Físico', esp: 'Especial', est: 'Estado' }[mv.cat];
      extra.push(`[${TYPES[mv.type]?.name ?? mv.type} · ${cat} · Pot ${mv.power || '—'} · Prec ${mv.fx?.never ? '—' : mv.acc} · PP ${mv.pp}]`);
      const apt = S.party.filter((c) => !c.moves.some((m) => m.id === it.tm) && tmCompatible(c.species, it.tm)).map((c) => displayName(c));
      extra.push(apt.length ? `Aptos: ${apt.join(', ')}` : 'Ninguno en tu equipo puede aprenderlo');
    } else if (it.stone) {
      const evos = S.party.map((c) => [c, stoneEvolution(c, k)] as const).filter(([, to]) => !!to).map(([c, to]) => `${displayName(c)} → ${SPECIES[to!].name}`);
      extra.push(evos.length ? `Evoluciona a: ${evos.join(', ')}` : 'Sin evoluciones compatibles en tu equipo');
    } else if (it.held) {
      const holders = S.party.filter((c) => c.held === k).map((c) => displayName(c));
      if (holders.length) extra.push(`Equipado en: ${holders.join(', ')}`);
    }
    return extra.length ? `${it.desc} ${extra.join(' · ')}` : it.desc;
  };
  return panel('panel-bag', (el, close) => {
    const tabs = h('nav', { class: 'bag-tabs' });
    const list = h('ul', { class: 'bag-list' });
    const desc = h('p', { class: 'bag-desc' });
    el.append(h('header', { class: 'panel-title', text: 'Mochila' }), tabs, list, desc, h('footer', { class: 'panel-foot', text: park ? (isTouch() ? 'Dentro del Safari solo se usan las Safari Balls y las galletas · tocá una para usarla' : `Solo objetos del Safari · ${keyName('a')} usar · ${keyName('b')} volver`) : isTouch() ? 'Tocá una pestaña para cambiar de bolsillo · tocá un objeto para usarlo' : `←→ bolsillo · ${keyName('a')} usar · ${keyName('b')} volver` }));
    let keys = [];
    let nav;
    const render = (start = 0) => {
      tabs.replaceChildren(...pockets.map(([pk, n], i) => {
        const cnt = park ? SAFARI_BAG.filter((k) => S.bag[k]).length : Object.keys(S.bag).filter((k) => ITEMS[k]?.pocket === pk && bagListed(k)).length;
        const label = pk === 'quest' && cnt > 0 ? `${n} (${cnt})` : n;
        const tab = h('span', { class: i === pocket ? 'is-active' : '', text: label });
        // tapping a tab switches pocket: on phones the pad can be hidden (a battle menu underneath) and ← → are out of reach
        tab.addEventListener('click', () => { if (i === pocket || el.classList.contains('is-suspended')) return; pocket = i; sfx('select'); render(); });
        return tab;
      }));
      keys = park ? SAFARI_BAG.filter((k) => S.bag[k]) : Object.keys(S.bag).filter((k) => ITEMS[k]?.pocket === pockets[pocket][0] && bagListed(k));
      const rows = keys.map((k) => h('li', {}, h('span', { class: 'item-name' }, h('img', { class: 'item-icon', src: itemIcon(k), alt: '' }), ITEMS[k].name), h('b', { text: isKeyItem(k) ? '' : `×${S.bag[k]}` })));
      if (!rows.length) desc.textContent = park ? 'Ya no te quedan Safari Balls ni Galletas de Campaña.' : pockets[pocket][0] === 'quest' ? 'No tenés encargos en curso. Lo que te den para entregar aparece acá, y se va cuando lo entregás.' : 'No hay nada en este bolsillo.';
      list.replaceChildren(...rows);
      nav = listNav(rows, {
        start,
        onMove: (i) => (desc.textContent = keys[i] ? itemDesc(keys[i]) : ''),
        onCancel: () => close(null),
        onPick: (i) => suspend(el, () => use(keys[i], i)),
        extra: (a) => {
          if (a === 'left' || a === 'right') {
            pocket = (pocket + (a === 'left' ? -1 : 1) + pockets.length) % pockets.length;
            sfx('select');
            render();
            return true;
          }
          return false;
        },
      });
    };
    let using = false;
    const use = async (key, i) => {
      if (using) return;
      using = true;
      try { await useItem(key, i); } finally { using = false; }
    };
    const useItem = async (key, i) => {
      if (!key || (park && !SAFARI_BAG.includes(key))) return;
      const it = ITEMS[key];
      if (mode === 'battle') {
        if (isKeyItem(key)) return say('¡No es momento de usar eso!');
        if (it.ball) {
          if (S.party.length >= PARTY_MAX && S.box.length >= 500) return say('¡No hay lugar para más criaturas!');
          return close({ item: key });
        }
        if (it.repel || it.escape) return say('¡No es momento de usar eso!');
        if (it.held) return say('Se equipa fuera de combate.');
        if (it.tm || it.stone) return say('Mejor usala fuera de combate.');
        if (it.rareCandy) return say('Mejor usala fuera de combate.');
        if (it.xstat || it.bait || it.focus) {
          if (it.xstat && battler && (battler.stages?.[it.xstat] ?? 0) >= 6) return say('¡Esa estadística ya está al máximo!');
          if (it.focus && battler?.focus) return say(`${displayName(battler.c)} ya está concentrado.`);
          if (it.bait && (foe?.bait ?? 0) >= 3) return say(`${displayName(foe.c)} ya no acepta más galletas.`);
          const act = active >= 0 ? active : S.party.findIndex((c) => c.hp > 0);
          return close({ item: key, target: act });
        }
        const compat = (c) => {
    if (it.tm) {
      if (c.moves.some((m) => m.id === it.tm)) return { ok: false, label: 'Ya lo sabe' };
      return tmCompatible(c.species, it.tm) ? { ok: true, label: 'Apto' } : { ok: false, label: 'No apto' };
    }
    return itemUsable(key, c) ? { ok: true, label: 'Apto' } : { ok: false, label: 'No apto' };
  };
  const t = await openParty({ mode: 'item', title: `Usar ${it.name}`, compat });
        if (t < 0) return;
        if (!itemUsable(key, S.party[t])) return say('No tendría ningún efecto.');
        return close({ item: key, target: t });
      }
      const r = await choose(['Usar', 'Tirar', 'Cancelar'], { cls: 'menu-sub' });
      if (r === 1) {
        if (isKeyItem(key)) return say(it.pocket === 'quest' ? 'Es un encargo: hay que entregarlo, no tirarlo.' : '¡Eso es muy importante para tirarlo!');
        if (await ask(`¿Tirar 1 ${it.name}?`)) { removeItem(key, 1); render(Math.min(i, keys.length - 1)); }
        return;
      }
      if (r !== 0) return;
      if (it.escape) {
        const { escapeTarget, worldState } = await import('./world.ts');
        const e = escapeTarget();
        if (!e.to) return say(e.deny!);
        removeItem(key, 1);
        await say(`Usaste ${it.name}.`);
        worldState.escapeTo = e.to; // the warp runs once the menus are closed (runScript)
        return close(true);
      }
      if (key === 'silbato') {
        const dest = await pickFlight();
        if (!dest) return;
        close(null);
        const { flyTo } = await import('./world.ts');
        await flyTo(dest);
        return;
      }
      await useInField(key);
      render(Math.min(i, Math.max(0, keys.length - 1)));
    };
    render();
    return (a) => { if (!el.classList.contains('is-suspended')) nav(a); };
  });
}

/** Equip a held item on a team member (the one it replaces goes back to the bag). */
async function equipHeld(key) {
  const S = state();
  const it = ITEMS[key];
  const compat = (c) => (c.held === key ? { ok: false, label: 'Ya lo lleva' } : { ok: true, label: c.held ? `Cambia ${ITEMS[c.held]?.name ?? ''}` : 'Apto' });
  const t = await openParty({ mode: 'item', title: `Equipar ${it.name}`, compat });
  if (t < 0) return;
  const c = S.party[t];
  if (c.held === key) return say(`${displayName(c)} ya lleva ${it.name}.`);
  removeItem(key, 1);
  if (c.held) { addItem(c.held, 1); await say(`${displayName(c)} devolvió ${ITEMS[c.held].name} a la mochila.`); }
  c.held = key;
  sfx('confirm');
  await say(`${displayName(c)} lleva ${it.name}.`);
}

async function useInField(key) {
  const S = state();
  const it = ITEMS[key];
  if (key === 'uru_dex') return openDex();
  if (key === 'mapa_uruguay') return openMap();
  if (key === EGG.item) return say(eggHint(EGG.steps - (S.stats.steps - (S.egg?.steps ?? S.stats.steps))));
  if (key === 'medidor_niebla') return openFogMeter();
  if (key === 'farol') {
    const ok = !!state().flags[badgeOf('punta')];
    return say(ok ? `${it.desc} Ya está activo cuando entrás a una cueva oscura.` : it.desc);
  }
  if (key === 'silbato') {
    const dest = await pickFlight();
    if (!dest) return;
    const { flyTo } = await import('./world.ts');
    return flyTo(dest);
  }
  if (key === 'bici') {
    const { toggleBike } = await import('./world.ts');
    return say(toggleBike());
  }
  if (isKeyItem(key)) return say(it.desc);
  if (it.held) return equipHeld(key);
  if (it.ball) return say('¡Las Pokeballs se usan en combate!');
  if (it.repel) {
    S.repel = it.repel;
    removeItem(key, 1);
    sfx('confirm');
    return say(`Usaste ${it.name}. Las criaturas débiles no se van a acercar.`);
  }
  if (it.xstat || it.bait || it.focus) return say('Solo se puede usar en combate.');
  if (!it.tm && !it.stone && !it.rareCandy) {
    // Stay inside the party menu: the bar fills up there, then the player keeps choosing or goes back.
    await openParty({
      mode: 'use',
      title: `Usar ${it.name}`,
      onUse: async (i, animate) => {
        const c = S.party[i];
        if (!itemUsable(key, c)) { await say('No tendría ningún efecto.'); return false; }
        removeItem(key, 1);
        const from = c.hp;
        const msg = applyItem(key, c);
        sfx('heal');
        await animate(i, from);
        toast(msg ?? 'No tuvo efecto.', 1800);
        return !hasItem(key);
      },
    });
    return;
  }
  const compat = (c) => {
    if (it.tm) {
      if (c.moves.some((m) => m.id === it.tm)) return { ok: false, label: 'Ya lo sabe' };
      return tmCompatible(c.species, it.tm) ? { ok: true, label: 'Apto' } : { ok: false, label: 'No apto' };
    }
    return itemUsable(key, c) ? { ok: true, label: 'Apto' } : { ok: false, label: 'No apto' };
  };
  const t = await openParty({ mode: 'item', title: `Usar ${it.name}`, compat });
  if (t < 0) return;
  const c = S.party[t];
  if (!itemUsable(key, c)) return say('No tendría ningún efecto.');
  if (it.tm) {
    const { learnFlow } = await import('./battle-scene.ts');
    await learnFlow(c, it.tm);
    return;
  }
  if (it.stone) {
    const { evolutionScene } = await import('./battle-scene.ts');
    const to = stoneEvolution(c, key);
    removeItem(key, 1);
    return evolutionScene(c, to);
  }
  removeItem(key, 1);
  if (it.rareCandy) {
    const { learnFlow, evolutionScene } = await import('./battle-scene.ts');
    const evs = gainExp(c, expForLevel(c.level + 1) - c.exp);
    sfx('levelup');
    for (const ev of evs) {
      if (ev.type === 'level') await say(`¡${displayName(c)} subió al nivel ${ev.level}!`);
      else await learnFlow(c, ev.move);
    }
    if (canEvolve(c)) await evolutionScene(c);
    return;
  }
  const msg = applyItem(key, c);
  sfx('heal');
  await say(msg ?? 'No tuvo efecto.');
}

// ---------------------------------------------------------------- DEX
let HABITAT_CACHE: Record<string, { land: string[]; fish: string[] }> | null = null;
function habitatsOf(speciesKey: string, full = false) {
  if (!HABITAT_CACHE) {
    HABITAT_CACHE = {};
    for (const m of Object.values(MAPS) as any[]) {
      if (!m?.name) continue;
      const label = String(m.name).replace(/\s*\([^)]*\)\s*/g, '').trim();
      for (const e of m.enc?.list ?? []) {
        const sp = e[0];
        const bucket = (HABITAT_CACHE[sp] ??= { land: [], fish: [] });
        if (!bucket.land.includes(label)) bucket.land.push(label);
      }
      for (const e of m.fish ?? []) {
        const sp = e[0];
        const bucket = (HABITAT_CACHE[sp] ??= { land: [], fish: [] });
        if (!bucket.fish.includes(label)) bucket.fish.push(label);
      }
    }
  }
  const h0 = HABITAT_CACHE[speciesKey];
  if (!h0) return SPECIES[speciesKey]?.legendary ? 'Avistamiento único (leyenda)' : 'Evolución o entrega especial';
  const parts: string[] = [];
  if (h0.land.length) parts.push(full ? h0.land.join(', ') : h0.land.slice(0, 3).join(', ') + (h0.land.length > 3 ? ` (+${h0.land.length - 3})` : ''));
  if (h0.fish.length) parts.push(`Pesca: ${full ? h0.fish.join(', ') : h0.fish.slice(0, 2).join(', ') + (h0.fish.length > 2 ? ` (+${h0.fish.length - 2})` : '')}`);
  return parts.join(' · ');
}

function evoChainText(speciesKey: string) {
  let root = speciesKey;
  for (;;) {
    const prev = Object.values(SPECIES).find((s) => s.evo?.to === root);
    if (!prev) break;
    root = prev.key;
  }
  const steps: string[] = [SPECIES[root].name];
  for (let cur = SPECIES[root]; cur?.evo; cur = SPECIES[cur.evo.to]) {
    const how = cur.evo.stone ? ITEMS[cur.evo.stone]?.name ?? 'Piedra' : `Nv${cur.evo.lvl}`;
    steps.push(`${SPECIES[cur.evo.to].name} (${how})`);
  }
  return steps.length > 1 ? `Línea: ${steps.join(' → ')}` : null;
}

export function openDex() {
  const S = state();
  return panel('panel-dex', (el, close) => {
    const seen = new Set(S.dex.seen);
    const caught = new Set(S.dex.caught);
    const shinyCount = [...S.party, ...S.box].filter((c) => c.shiny).length; // variocolor creatures the player keeps
    const head = h('header', { class: 'panel-title' }, h('span', { text: 'PokeDex' }), h('span', { text: `Vistos ${seen.size} · Atrapados ${caught.size}${shinyCount ? ` · ★ ${shinyCount}` : ''}` }));
    let keys: string[] = DEX_ORDER.slice();
    const list = h('ul', { class: 'dex-list' });
    // Left column: follows the highlighted row. Nothing is revealed for creatures not yet seen.
    const left = h('section', { class: 'dex-info' });
    const show = (i) => {
      const k = keys[i];
      if (!k) { left.replaceChildren(h('p', { class: 'dex-desc', text: 'Ninguna criatura coincide con la búsqueda.' })); return; }
      const sp = SPECIES[k];
      if (!seen.has(k)) {
        left.replaceChildren(
          h('img', { class: 'dex-art', src: silhouette(k), alt: '' }),
          h('div', { class: 'dex-title', text: `#${pad(sp.id)} ???` }),
          h('p', { class: 'dex-desc', text: 'Sin datos. Todavía no viste a esta criatura.' }));
        return;
      }
      const isCaught = caught.has(k);
      const tr = traitOf(k);
      const chain = isCaught ? evoChainText(k) : null;
      const learnTxt = isCaught && sp.learn?.length
        ? `Ataques: ${sp.learn.map(([lv, mv]) => `Nv${lv} ${MOVES[mv]?.name ?? mv}`).join(' · ')}`
        : null;
      const playCry = () => cry(k, sp.base.reduce((a, b) => a + b, 0) / 250);
      const art = h('img', { class: 'dex-art', src: creatureIcon(k), alt: sp.name, title: 'Oír grito', onclick: playCry });
      art.style.cursor = 'pointer';
      const cryBtn = h('button', { type: 'button', class: 'dex-cry-btn', 'aria-label': 'Oír grito', text: '🔊 Grito', onclick: playCry });
      left.replaceChildren(
        art,
        h('div', { class: 'dex-title-row' }, h('div', { class: 'dex-title', text: `#${pad(sp.id)} ${sp.name}` }), cryBtn),
        h('div', { class: 'chips' }, sp.types.map(typeChip)),
        h('p', { class: 'small', text: `Hábitat: ${habitatsOf(k, true)}` }),
        h('p', { class: 'dex-desc', text: isCaught ? sp.desc : 'Atrapala para conocer su instinto, estadísticas y ataques.' }),
        isCaught ? h('p', { class: 'small', text: `Instinto (${tr.name}): ${tr.desc}` }) : null,
        isCaught ? h('div', { class: 'base-stats' }, STAT_KEYS.map((st, j) => h('div', { class: 'row' }, h('span', { text: STAT_NAMES[st] }), h('i', { style: { '--v': sp.base[j] / 160 } }), h('b', { text: String(sp.base[j]) })))) : null,
        chain ? h('p', { class: 'small', text: chain }) : null,
        learnTxt ? h('p', { class: 'small', text: learnTxt }) : null);
    };
    let nav = null;
    const norm = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const rebuild = (keepKey = null) => {
      const q = norm(search.value.trim());
      const st = status.value;
      const tp = typeSel.value;
      keys = DEX_ORDER.filter((k) => {
        const sp = SPECIES[k];
        if (st === 'caught' && !caught.has(k)) return false;
        if (st === 'seen' && !(seen.has(k) && !caught.has(k))) return false;
        if (st === 'unseen' && seen.has(k)) return false;
        if (tp !== 'all' && (!seen.has(k) || !sp.types.includes(tp))) return false;
        if (!q) return true;
        if (String(sp.id).padStart(3, '0').includes(q) || String(sp.id) === q.replace(/^#/, '')) return true;
        return seen.has(k) && (norm(sp.name).includes(q) || sp.types.some((t) => norm(TYPES[t].name).includes(q)));
      });
      const rows = keys.map((k) => {
        const sp = SPECIES[k];
        return h('li', { class: caught.has(k) ? 'is-caught' : '' },
          h('span', { class: 'num', text: pad(sp.id) }),
          h('span', { class: 'name', text: seen.has(k) ? sp.name : '???' }),
          h('i', { class: 'ball', 'aria-hidden': 'true' }));
      });
      list.replaceChildren(...rows);
      nav = listNav(rows, { onCancel: () => close(), onPick: (i) => { const k = keys[i]; if (k && seen.has(k)) cry(k, SPECIES[k].base.reduce((a, b) => a + b, 0) / 250); }, onMove: show, start: Math.max(0, keys.indexOf(keepKey)) });
      if (!rows.length) show(0);
    };
    const search = h('input', { type: 'search', class: 'dex-search', placeholder: 'Buscar por nombre, tipo o número  ( / )', autocomplete: 'off', spellcheck: 'false', oninput: () => rebuild() });
    const typeSel = h('select', { class: 'dex-type', onchange: () => rebuild() },
      h('option', { value: 'all', text: 'Todos los tipos' }),
      ...Object.entries(TYPES).map(([k, v]) => h('option', { value: k, text: v.name })));
    const status = h('select', { class: 'dex-status', onchange: () => rebuild() },
      ...[['all', 'Todos'], ['caught', 'Atrapados'], ['seen', 'Vistos sin atrapar'], ['unseen', 'Sin ver']].map(([v, t]) => h('option', { value: v, text: t })));
    const back = () => { search.blur(); typeSel.blur(); status.blur(); };
    for (const f of [search, typeSel, status]) f.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (e.key === 'Escape' && search.value) search.value = ''; e.preventDefault(); e.stopPropagation(); back(); rebuild(); }
    });
    const slash = (e: KeyboardEvent) => {
      if (!el.isConnected) return removeEventListener('keydown', slash);
      if (e.key === '/' && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLSelectElement)) { e.preventDefault(); search.focus(); }
    };
    addEventListener('keydown', slash);
    rebuild();
    el.append(head, h('div', { class: 'dex-filter' }, search, typeSel, status), h('div', { class: 'dex-layout' }, left, list),
      panelFoot(`↑↓ recorrer · ${keyName('a')} oír su grito · / buscar · ${keyName('b')} volver`, 'Tocá una criatura · 🔊 Grito para oírla · Volver'));
    return (a) => nav?.(a);
  });
}

// ---------------------------------------------------------------- MAP
/** Where the player is, as a point on the atlas: a place id, or a spot between two places for routes. */
function atlasHere() {
  const S = state();
  let m = MAPS[S.pos.map];
  if (m?.indoor) m = MAPS[m.exitTo?.map] ?? m;
  const id = m?.id;
  const place = PLACES.find((p) => p.id === id);
  if (place) return { id, at: project(place.lon, place.lat), label: place.name };
  if (ROUTES[id]) {
    const [a, b] = ROUTES[id].map((k) => PLACES.find((p) => p.id === k));
    const pa = project(a.lon, a.lat);
    const pb = project(b.lon, b.lat);
    return { id, at: [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2], label: m.name };
  }
  return null;
}

// Blocky region map (like the classic Town Map): every cell belongs to the nearest department.
const CELL = 4;
let regionCache = null;
function mapRegions() {
  if (regionCache) return regionCache;
  const poly = OUTLINE.map(([lo, la]) => project(lo, la));
  const inside = (x, y) => {
    let c = false;
    for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
      const [xa, ya] = poly[a];
      const [xb, yb] = poly[b];
      if ((ya > y) !== (yb > y) && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) c = !c;
    }
    return c;
  };
  const centers = DEPARTMENTS.map((d) => ({ ...d, at: project(d.lon, d.lat), w: d.w ?? 1 }));
  const cols = Math.ceil(VIEW.w / CELL);
  const rows = Math.ceil(VIEW.h / CELL);
  const grid = Array.from({ length: rows }, () => Array(cols).fill(null));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * CELL + CELL / 2;
      const y = r * CELL + CELL / 2;
      if (!inside(x, y)) continue;
      let best = null;
      let bd = Infinity;
      for (const d of centers) {
        const k = Math.hypot(d.at[0] - x, d.at[1] - y) / d.w;
        if (k < bd) { bd = k; best = d.id; }
      }
      grid[r][c] = best;
    }
  }
  const paths = {};
  let borders = '';
  let coast = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const id = grid[r][c];
      if (!id) continue;
      const x = c * CELL;
      const y = r * CELL;
      paths[id] = `${paths[id] ?? ''}M${x} ${y}h${CELL}v${CELL}h-${CELL}z`;
      const right = c + 1 < cols ? grid[r][c + 1] : null;
      const down = r + 1 < rows ? grid[r + 1][c] : null;
      const left = c ? grid[r][c - 1] : null;
      const up = r ? grid[r - 1][c] : null;
      if (right && right !== id) borders += `M${x + CELL} ${y}v${CELL}`;
      if (down && down !== id) borders += `M${x} ${y + CELL}h${CELL}`;
      if (!right) coast += `M${x + CELL} ${y}v${CELL}`;
      if (!down) coast += `M${x} ${y + CELL}h${CELL}`;
      if (!left) coast += `M${x} ${y}v${CELL}`;
      if (!up) coast += `M${x} ${y}h${CELL}`;
    }
  }
  regionCache = { paths, borders, coast, grid };
  return regionCache;
}

export function openMap() {
  const S = state();
  const visited = (id) => !!S.flags[`v_${id}`];
  const here = atlasHere();
  const pts = Object.fromEntries(PLACES.map((p) => [p.id, project(p.lon, p.lat)]));
  const reg = mapRegions();
  const biomeOf = Object.fromEntries(DEPARTMENTS.map((d) => [d.id, BIOMES[d.biome]]));
  // A department only shows its zone colour once one of its places has been visited.
  const deptSeen = (id) => PLACES.some((p) => PLACE_DEPT[p.id] === id && visited(p.id));
  const deptPaths = DEPARTMENTS.map((d) => `<path d="${reg.paths[d.id] ?? ''}" fill="${deptSeen(d.id) ? biomeOf[d.id].color : '#7c8290'}"/>`).join('');
  const roads = LINKS.map(([a, b]) => `M${pts[a][0]} ${pts[a][1]}L${pts[b][0]} ${pts[b][1]}`).join('');
  const dots = PLACES.map((p) => {
    const [x, y] = pts[p.id];
    const seen = visited(p.id) ? 'is-seen' : '';
    if (!seen) return `<g class="node k-loc"><circle cx="${x}" cy="${y}" r="5.5"/></g>`;
    if (p.kind === 'city') return `<g class="node k-city ${seen}"><rect x="${x - 6}" y="${y - 6}" width="12" height="12"/><rect x="${x - 2.5}" y="${y - 2.5}" width="5" height="5" fill="${p.color ?? '#fff'}" class="pip"/></g>`;
    if (p.kind === 'place') return `<g class="node k-place ${seen}"><path d="M${x} ${y - 7}L${x + 6.5} ${y}L${x} ${y + 7}L${x - 6.5} ${y}Z"/></g>`;
    return `<g class="node k-loc ${seen}"><circle cx="${x}" cy="${y}" r="5.5"/></g>`;
  }).join('');
  const pc = charSprite(S.player.look, 'down', 0);
  const face = document.createElement('canvas');
  face.width = face.height = 40;
  const fg = face.getContext('2d');
  fg.imageSmoothingEnabled = false;
  fg.fillStyle = '#fff'; fg.beginPath(); fg.arc(20, 20, 19, 0, 7); fg.fill();
  fg.strokeStyle = '#16141e'; fg.lineWidth = 2; fg.stroke();
  fg.save(); fg.beginPath(); fg.arc(20, 20, 17.5, 0, 7); fg.clip();
  fg.drawImage(pc, 2, 0, 12, 11, 4, 5, 32, 29);
  fg.restore();
  const faceUrl = face.toDataURL();
  const grid = Array.from({ length: Math.floor(VIEW.w / 20) + 1 }, (_, i) => `M${i * 20} 0V${VIEW.h}`).join('') + Array.from({ length: Math.floor(VIEW.h / 20) + 1 }, (_, i) => `M0 ${i * 20}H${VIEW.w}`).join('');
  const svg = `<svg viewBox="0 0 ${VIEW.w} ${VIEW.h}" role="img" aria-label="Mapa de Uruguay" shape-rendering="crispEdges">
    <rect width="${VIEW.w}" height="${VIEW.h}" class="sea"/><path d="${grid}" class="sea-grid"/>
    <g class="land">${deptPaths}</g>
    <path id="map-sel" class="sel" d=""/>
    <path d="${reg.borders}" class="borders"/><path d="${reg.coast}" class="coast"/>
    <path d="${roads}" class="r-edge"/><path d="${roads}" class="r-fill"/>
    ${dots}
    <g id="map-cursor" class="cursor"><rect x="-10" y="-10" width="20" height="20"/></g>
    ${here ? `<image id="map-face" class="face" href="${faceUrl}" x="${here.at[0] - 10}" y="${here.at[1] - 29}" width="20" height="20"/>` : ''}
  </svg>`;
  // Which element types actually show up around a place (from its real encounter table).
  const wildTypes = (id) => {
    const tot = {};
    for (const [sp, , , w] of MAPS[id]?.enc?.list ?? []) for (const t of SPECIES[sp].types) tot[t] = (tot[t] ?? 0) + w;
    return Object.entries(tot as Record<string, number>).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
  };
  const chip = (t) => h('span', { class: 'type-chip', style: { '--type': TYPES[t].color }, text: TYPES[t].name });
  return panel('panel-map', (el, close) => {
    const wrap = h('div', { class: 'map-svg' });
    wrap.innerHTML = svg;
    const f = (cls) => h('div', { class: cls });
    const info = h('aside', { class: 'map-info' },
      f('mi-name'), f('mi-kind'),
      h('div', { class: 'mi-block' }, h('small', { text: 'Departamento' }), f('mi-dept')),
      h('div', { class: 'mi-block' }, h('small', { text: 'Zona' }), h('div', { class: 'mi-zone' }, h('i', { class: 'mi-sw' }), h('b', { class: 'mi-zname' })), f('mi-ztypes')),
      h('div', { class: 'mi-block' }, h('small', { text: 'Criaturas que aparecen' }), f('mi-wild')),
      f('mi-note'),
    );
    el.append(
      h('header', { class: 'panel-title' }, h('span', { text: 'Mapa' }), h('span', { text: here ? `Estás en: ${here.label}` : '' })),
      h('div', { class: 'map-body' }, wrap, info),
      panelFoot(`←→↑↓ mover o clic en el mapa · ${keyName('b')} volver`, 'Tocá un lugar para ver sus datos · arrastrá para mover el mapa · Volver'),
    );
    // Free cursor: it moves over the whole map in small steps; a place shows its information when the cursor is on it,
    // anywhere else the department under it is described.
    const STEP = 4, SNAP = 8;
    const landPaths = [...wrap.querySelectorAll('.land path')] as SVGGeometryElement[];
    let cx = here ? here.at[0] : pts[PLACES[0].id][0];
    let cy = here ? here.at[1] : pts[PLACES[0].id][1];
    const cursor = wrap.querySelector('#map-cursor');
    const sel = wrap.querySelector('#map-sel');
    const q = (c) => info.querySelector(c);
    const none = () => [h('span', { class: 'mi-none', text: '???' })];
    const show = () => {
      cursor.setAttribute('transform', `translate(${cx} ${cy})`);
      // the nearest place, if the cursor is on it
      let cur = null, bd = SNAP;
      for (const p of PLACES) { const d = Math.hypot(pts[p.id][0] - cx, pts[p.id][1] - cy); if (d <= bd) { bd = d; cur = p.id; } }
      const pt = new DOMPoint(cx, cy);
      const di = landPaths.findIndex((el) => el.isPointInFill?.(pt));
      const dept = cur ? DEPARTMENTS.find((d) => d.id === PLACE_DEPT[cur]) : di >= 0 ? DEPARTMENTS[di] : null;
      sel.setAttribute('d', dept ? reg.paths[dept.id] ?? '' : '');
      if (cur) {
        const p = PLACES.find((o) => o.id === cur);
        const biome = BIOMES[dept.biome];
        const seen = visited(cur);
        q('.mi-name').textContent = seen ? p.name : '???';
        q('.mi-kind').textContent = !seen ? '???' : p.kind === 'city' ? 'Ciudad con gimnasio' : p.kind === 'loc' ? 'Localidad' : 'Lugar especial';
        q('.mi-dept').textContent = seen ? dept.name : '???';
        q('.mi-sw').style.background = seen ? biome.color : '#7c8290';
        q('.mi-zname').textContent = seen ? biome.name : '???';
        q('.mi-ztypes').replaceChildren(...(seen ? biome.types.map(chip) : none()));
        const wt = wildTypes(cur);
        q('.mi-wild').replaceChildren(...(!seen ? none() : wt.length ? wt.map(chip) : [h('span', { class: 'mi-none', text: 'Ninguna' })]));
        q('.mi-note').textContent = seen ? `${p.note}${here?.id === cur ? ' · Estás acá' : ''}` : 'Sin visitar';
      } else if (dept) {
        const biome = BIOMES[dept.biome];
        const seen = deptSeen(dept.id);
        q('.mi-name').textContent = seen ? dept.name : '???';
        q('.mi-kind').textContent = 'Departamento';
        q('.mi-dept').textContent = seen ? dept.name : '???';
        q('.mi-sw').style.background = seen ? biome.color : '#7c8290';
        q('.mi-zname').textContent = seen ? biome.name : '???';
        q('.mi-ztypes').replaceChildren(...(seen ? biome.types.map(chip) : none()));
        q('.mi-wild').replaceChildren();
        q('.mi-note').textContent = seen ? (isTouch() ? 'Tocá una localidad para ver sus datos.' : 'Moví el cuadrado sobre una localidad para ver sus datos.') : 'Todavía no visitaste este departamento.';
      } else {
        q('.mi-name').textContent = 'Fuera de Uruguay';
        q('.mi-kind').textContent = 'Mar, río u otro país';
        q('.mi-dept').textContent = '—';
        q('.mi-sw').style.background = '#7c8290';
        q('.mi-zname').textContent = '—';
        q('.mi-ztypes').replaceChildren();
        q('.mi-wild').replaceChildren();
        q('.mi-note').textContent = '';
      }
    };
    // ---- view box: the whole country, or a closer look (zoom) that follows the cursor and can be dragged
    const svgEl = wrap.querySelector('svg') as SVGSVGElement;
    const ZOOM = 2.4;
    let zoom = 1, vx0 = 0, vy0 = 0;
    const vw = () => VIEW.w / zoom, vh = () => VIEW.h / zoom;
    const setBox = () => {
      vx0 = clamp(vx0, 0, VIEW.w - vw()); vy0 = clamp(vy0, 0, VIEW.h - vh());
      svgEl.setAttribute('viewBox', `${vx0} ${vy0} ${vw()} ${vh()}`);
      wrap.classList.toggle('is-zoomed', zoom > 1);
    };
    /** Keeps the cursor inside the zoomed view (with a margin), centring on it when it would leave. */
    const follow = (centre = false) => {
      if (zoom === 1) return;
      const m = Math.min(vw(), vh()) * 0.18;
      if (centre || cx < vx0 + m || cx > vx0 + vw() - m || cy < vy0 + m || cy > vy0 + vh() - m) { vx0 = cx - vw() / 2; vy0 = cy - vh() / 2; }
      setBox();
    };
    const move = (x: number, y: number) => { cx = clamp(x, 0, VIEW.w); cy = clamp(y, 0, VIEW.h); show(); follow(); };
    /**
     * Screen point to map units. Measured from the element's box (which already includes every CSS scale of the stage)
     * and the viewBox "meet" fit, not getScreenCTM: Safari leaves the stage's CSS transform out of that matrix on phones.
     */
    const toMap = (clientX: number, clientY: number) => {
      const rc = svgEl.getBoundingClientRect();
      const s = Math.min(rc.width / vw(), rc.height / vh()) || 1;
      const ox = rc.left + (rc.width - vw() * s) / 2, oy = rc.top + (rc.height - vh() * s) / 2;
      return { x: vx0 + (clientX - ox) / s, y: vy0 + (clientY - oy) / s, s };
    };
    // A tap picks the nearest place within a finger's reach (about 32 screen px on phones), else the spot itself.
    const pick = (clientX: number, clientY: number) => {
      const { x, y, s } = toMap(clientX, clientY);
      const reach = isTouch() ? Math.max(SNAP * 1.8, 32 / s) : SNAP * 1.8;
      let snapP = null, bestD = reach;
      for (const p of PLACES) {
        const d = Math.hypot(pts[p.id][0] - x, pts[p.id][1] - y);
        if (d <= bestD) { bestD = d; snapP = pts[p.id]; }
      }
      sfx('select');
      move(snapP ? snapP[0] : x, snapP ? snapP[1] : y);
    };
    // pointer: a short tap selects; while zoomed a drag pans the view instead
    let drag: { id: number; x: number; y: number; vx: number; vy: number; moved: boolean } | null = null;
    svgEl.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, vx: vx0, vy: vy0, moved: false };
      svgEl.setPointerCapture?.(e.pointerId);
    });
    svgEl.addEventListener('pointermove', (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId || zoom === 1) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 10) return;
      drag.moved = true;
      const { s } = toMap(e.clientX, e.clientY);
      vx0 = drag.vx - dx / s; vy0 = drag.vy - dy / s;
      setBox();
    });
    const release = (e: PointerEvent, cancel = false) => {
      if (!drag || drag.id !== e.pointerId) return;
      const d = drag;
      drag = null;
      if (!cancel && !d.moved) pick(e.clientX, e.clientY);
    };
    svgEl.addEventListener('pointerup', (e: PointerEvent) => release(e));
    svgEl.addEventListener('pointercancel', (e: PointerEvent) => release(e, true));

    // touch bar: step through the places already visited, jump back to the player and zoom, with big buttons
    const known = () => PLACES.filter((p) => visited(p.id) || here?.id === p.id);
    const step = (dir: 1 | -1) => {
      const list = known();
      if (!list.length) return void sfx('bump');
      const at = list.findIndex((p) => pts[p.id][0] === cx && pts[p.id][1] === cy);
      const i = at < 0 ? (dir > 0 ? 0 : list.length - 1) : (at + dir + list.length) % list.length;
      sfx('select');
      move(pts[list[i].id][0], pts[list[i].id][1]);
    };
    const zoomBtn = h('button', { type: 'button', class: 'map-tb map-tb-zoom' });
    const setZoom = (z: number) => {
      zoom = z;
      zoomBtn.textContent = zoom > 1 ? '− Alejar' : '+ Acercar';
      if (zoom === 1) { vx0 = 0; vy0 = 0; setBox(); } else follow(true);
    };
    zoomBtn.addEventListener('click', () => { sfx('select'); setZoom(zoom > 1 ? 1 : ZOOM); });
    if (isTouch()) {
      const btn = (cls: string, text: string, fn: () => void) => { const b = h('button', { type: 'button', class: `map-tb ${cls}`, text }); b.addEventListener('click', fn); return b; };
      info.append(h('div', { class: 'map-touchbar' },
        btn('map-tb-prev', '‹ Anterior', () => step(-1)),
        btn('map-tb-next', 'Siguiente ›', () => step(1)),
        btn('map-tb-here', 'Dónde estoy', () => { if (!here) return void sfx('bump'); sfx('select'); move(here.at[0], here.at[1]); }),
        zoomBtn,
      ));
      // phones open closer in, centred on the player: the whole country is a few centimetres wide there
      setZoom(ZOOM);
    }
    show();
    const dirs = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
    return (a) => {
      if (a === 'a' || a === 'b' || a === 'start') { sfx('cancel'); close(); return; }
      const d = dirs[a];
      if (!d) return;
      const nx = Math.max(0, Math.min(VIEW.w, cx + d[0] * STEP)), ny = Math.max(0, Math.min(VIEW.h, cy + d[1] * STEP));
      if (nx === cx && ny === cy) return void sfx('bump');
      move(nx, ny);
    };
  });
}

// ---------------------------------------------------------------- CARD
function cardFace(look) {
  const c = document.createElement('canvas');
  c.width = 16; c.height = 17;
  c.getContext('2d').drawImage(charSprite(look, 'down', 0), 0, 0);
  return h('img', { src: c.toDataURL(), alt: '', class: 'card-sprite' });
}

export function openCard() {
  const S = state();
  return panel('panel-card', (el, close) => {
    // In route order; the last number picks the medal drawing (each medal keeps its type's art).
    const badges = [['badge1', 'Trinidad', '#b8864a', 9], ['badge2', 'Mercedes', '#c8c0b0', 10], ['badge3', 'Fray Bentos', '#c8506a', 8], ['badge4', 'Salto', '#8a5ad0', 7], ['badge5', 'Rivera', '#c8402a', 6], ['badge6', 'Tacuarembó', '#4aa03c', 5], ['badge7', 'Treinta y Tres', '#a48e48', 3], ['badge8', 'Maldonado', '#e8c21c', 2], ['badge9', 'Florida', '#8ac8f0', 11], ['badge10', 'Durazno', '#e8702a', 4], ['badge11', 'Canelones', '#9ac83a', 12], ['badge12', 'Montevideo', '#3f86e0', 1]];
    const rmcDone = Object.keys(S.flags).filter((k) => k.startsWith('rmc_') && S.flags[k]).length;
    el.append(
      h('header', { class: 'panel-title' }, h('span', { class: 'card-tab', text: 'Ficha de Entrenador' }), h('span', { text: `N.º ID ${S.player.id}` })),
      h('div', { class: 'card-body' },
        h('dl', {},
          h('dt', { text: 'Nombre' }), h('dd', { text: S.player.name }),
          h('dt', { text: 'Dinero' }), h('dd', { text: `$${S.player.money.toLocaleString('es-UY')}` }),
          h('dt', { text: 'PokeDex' }), h('dd', { text: `${S.dex.caught.length} / ${DEX_ORDER.length}` }),
          h('dt', { text: 'Hoy' }), h('dd', { text: `${capital(weekday())} ${dateText()}` }),
          h('dt', { text: 'Hora' }), h('dd', { text: `${timeText()} · día ${dayNumber() + 1} de viaje` }),
          h('dt', { text: 'Tiempo' }), h('dd', { text: formatTime(S.stats.playtime) }),
          h('dt', { text: 'Victorias' }), h('dd', { text: String(S.stats.battlesWon) }),
          ...(S.flags.champion ? [h('dt', { text: 'Copa Centenario' }), h('dd', { text: `${S.copaWins ?? 0} · Líderes ${rmcDone}/12` })] : []),
          h('dt', { text: 'Inicio' }), h('dd', { text: new Date(S.created).toLocaleDateString('es-UY') }),
        ),
        h('div', { class: 'card-portrait', 'aria-hidden': 'true' }, cardFace(S.player.look)),
      ),
      h('div', { class: 'card-medals-title', text: 'Medallas' }),
      h('ul', { class: 'badges' }, badges.map(([f, n, col, art]) => h('li', { class: S.flags[f] ? 'is-earned' : '', style: { '--badge': col }, title: n }, S.flags[f] ? h('img', { class: 'badge-img', src: badgeIcon(art), alt: `Medalla ${n}` }) : h('i', { class: 'badge-slot' }), h('span', { text: n })))),
      S.flags.champion ? h('p', { class: 'champion-line', text: '★ Campeón de la Liga Oriental ★' }) : '',
      panelFoot(`${keyName('b')} volver`),
    );
    return (a) => { if (a === 'a' || a === 'b' || a === 'start') { sfx('cancel'); close(); } };
  });
}

// ---------------------------------------------------------------- FOG METER
/**
 * Medidor de Niebla: the PP fog left in Uruguay. Lists only the plants already closed (the rest stay unnamed, so it
 * never tells the player where to go) and how many loose machines were switched off.
 */
export function openFogMeter() {
  const S = state();
  const R = fogReading(S.flags);
  sfx('menu');
  return panel(`panel-fog ${fogBand(R.pct)}`, (el, close) => {
    const left = R.plantsTotal - R.plantsDone.length;
    const status = R.pct === 0 ? 'El aire de Uruguay está limpio. No queda niebla del Equipo PP.'
      : R.pct >= 70 ? 'La niebla del Equipo PP cubre buena parte del país.'
      : R.pct >= 35 ? 'La niebla retrocede, pero todavía se siente en muchas zonas.'
      : 'Queda poca niebla. El cielo vuelve a verse en casi todo el país.';
    el.append(
      h('header', { class: 'panel-title', text: 'Medidor de Niebla' }),
      h('div', { class: 'fog-meter' },
        h('div', { class: 'fog-pct' }, h('b', { text: `${R.pct}%` }), h('span', { text: 'de toxicidad en el aire' })),
        h('span', { class: 'fog-gauge', style: { '--fog': (R.pct / 100).toFixed(2) }, role: 'img', 'aria-label': `${R.pct} por ciento` }),
        h('p', { class: 'fog-status', text: status })),
      h('div', { class: 'fog-lists' },
        h('section', {},
          h('h3', { text: `Plantas del PP cerradas: ${R.plantsDone.length} de ${R.plantsTotal}` }),
          R.plantsDone.length
            ? h('ul', { class: 'fog-done' }, R.plantsDone.map(([, name, w]) => h('li', {}, h('span', { text: name }), h('b', { text: `−${w}%` }))))
            : h('p', { class: 'fog-none', text: 'Todavía no cerraste ninguna.' }),
          left ? h('p', { class: 'fog-none', text: `Quedan ${left} plantas en algún lugar del país.` }) : ''),
        h('section', {},
          h('h3', { text: 'Máquinas de niebla sueltas' }),
          h('p', { class: 'fog-none', text: `Apagaste ${R.machinesDone} de ${R.machinesTotal}. Cada una baja un poco la niebla de su zona.` }))),
      panelFoot(`${keyName('b')} volver`),
    );
    return (a) => { if (a === 'a' || a === 'b' || a === 'start') { sfx('cancel'); close(); } };
  });
}

/**
 * Taps and clicks on an options row: its ◀ ▶ step the value down or up, and a tap on a Sí/No row (a step that takes no
 * direction) flips it. Choices and volumes only change with their arrows, so a stray tap never turns anything up.
 * It runs before listNav's own click (capture), which then just selects the row.
 */
function optionTaps(items: HTMLElement[], rows: { step: (d?: number) => unknown; noArrows?: boolean }[], apply: (i: number, d: number) => void) {
  items.forEach((li, i) => li.addEventListener('click', (e) => {
    if (!li.isConnected || li.closest('.is-suspended') || rows[i].noArrows) return;
    const arrow = (e.target as Element).closest('.opt-arrow');
    if (!arrow && rows[i].step.length) return;
    apply(i, arrow?.classList.contains('is-left') ? -1 : 1);
  }, true));
}

/** Value cell of an options row: a button-like chip for actions, ‹ value › for choices, and a bar for volumes. */
function optValue(r: { get: () => string; noArrows?: boolean }, vol?: number) {
  if (r.noArrows) return [h('span', { class: 'opt-go', text: r.get() })];
  const arrow = (t: string) => h('span', { class: `opt-arrow${t === '◀' ? ' is-left' : ''}`, 'aria-hidden': 'true', text: t });
  if (vol != null) {
    const bar = h('span', { class: 'opt-slider' });
    bar.style.setProperty('--v', String(vol));
    return [arrow('◀'), bar, h('span', { class: 'opt-num', text: String(Math.round(vol * 10)) }), arrow('▶')];
  }
  return [arrow('◀'), h('span', { text: r.get() }), arrow('▶')];
}

// ---------------------------------------------------------------- SOUND
/** Sound panel: one slider per bus (music, effects, battle and cries, weather and ambience). */
export function openSound() {
  return panel('panel-options', (el, close) => {
    const slider = (key, label, hint, test?: () => void): any => ({ label, hint, key, test, get: () => `${Math.round(settings[key] * 10)}`, step: (d) => (settings[key] = clamp(Math.round((settings[key] + d * 0.1) * 10) / 10, 0, 1)) });
    const rows: any[] = [
      slider('music', 'Música', 'Volumen de la música de fondo.'),
      slider('sfx', 'Efectos de sonido', 'Pasos, menús, objetos y los demás sonidos del mundo.', () => sfx('select')),
      slider('battleVol', 'Combate y gritos', 'Golpes, ataques y gritos de las criaturas.', () => sfx('hit')),
      slider('ambient', 'Clima y ambiente', 'Lluvia, viento, olas, pájaros y truenos. Si tapa el resto, bajalo.', () => sfx('select')),
      { label: 'Restablecer', hint: 'Vuelve a los volúmenes que trae el juego.', get: () => 'Aplicar', noArrows: true, step: () => { Object.assign(settings, { music: 0.5, sfx: 0.7, battleVol: 1, ambient: 0.25 }); } },
    ];
    const items = rows.map((r) => h('li', {}, h('span', { text: r.label }), h('b', { class: 'opt-val' })));
    const refresh = () => rows.forEach((r, i) => items[i].querySelector('b').replaceChildren(...optValue(r, r.key ? settings[r.key] : undefined)));
    refresh();
    const hint = h('p', { class: 'bag-desc' });
    el.append(h('header', { class: 'panel-title', text: 'Sonido' }), h('ul', { class: 'options-list' }, items), hint,
      panelFoot(`←→ cambiar · ${keyName('b')} volver`, 'Tocá ◀ ▶ para ajustar · Volver'));
    const leave = () => { saveSettings(); setVolumes(settings); close(); };
    optionTaps(items, rows, (i, d) => { rows[i].step(d); setVolumes(settings); (rows[i].test ?? (() => sfx('select')))(); refresh(); });
    return listNav(items, {
      onMove: (i) => (hint.textContent = rows[i].hint ?? ''),
      onCancel: leave,
      onPick: (i) => { if (rows[i].noArrows) { rows[i].step(0); setVolumes(settings); sfx('select'); refresh(); } },
      extra: (a, i) => {
        if (rows[i].noArrows) return false;
        if (a === 'left' || a === 'right' || a === 'a') {
          rows[i].step(a === 'left' ? -1 : 1);
          setVolumes(settings);
          (rows[i].test ?? (() => sfx('select')))();
          refresh();
          return true;
        }
        return false;
      },
    });
  });
}

// ---------------------------------------------------------------- OPTIONS
export function openOptions() {
  return panel('panel-options', (el, close) => {
    const rows = [
      { label: 'Velocidad del texto', hint: 'Qué tan rápido aparecen los diálogos.', get: () => ['Lenta', 'Normal', 'Rápida'][settings.textSpeed - 1], step: (d) => (settings.textSpeed = clamp(settings.textSpeed + d, 1, 3)) },
      { label: 'Velocidad de combate', hint: 'Acelera las animaciones, barras y pausas durante los combates.', get: () => `×${settings.battleSpeed ?? 1}`, step: (d) => (settings.battleSpeed = clamp((settings.battleSpeed ?? 1) + d, 1, 3)) },
      { label: 'Sonido', hint: 'Panel para ajustar la música, los efectos, el combate y el clima.', get: () => 'Abrir', step: () => { openSound(); }, noArrows: true },
      { label: 'Animaciones de combate', hint: 'Sí: los ataques y golpes se animan en combate. No: el combate muestra los resultados al instante.', get: () => (settings.anims ? 'Sí' : 'No'), step: () => (settings.anims = !settings.anims) },
      { label: 'Zoom del mapa', hint: 'Normal: se ve más del mapa. Cerca: la cámara se acerca al personaje.', get: () => (settings.mapZoom >= 2 ? 'Cerca' : 'Normal'), step: () => (settings.mapZoom = settings.mapZoom >= 2 ? 1 : 2) },
      { label: 'Monitor de rendimiento', hint: 'Muestra FPS, tiempo de cuadro y ping arriba a la izquierda. También con F3.', get: () => (settings.perf ? 'Sí' : 'No'), step: async () => { (await import('../core/perf.ts')).togglePerf(); } },
      { label: 'Controles', hint: 'Muestra las teclas del juego.', get: () => 'Ver', step: () => { openControls(); }, noArrows: true },
      ...(state() && sessionExitHandler ? [{ label: 'Cuenta', hint: 'Cambiar de cuenta, cerrar sesión o volver a tus partidas.', get: () => currentUser() ?? 'Sin cuenta', step: async () => { if (await suspend(el, openAccountMenu)) close(true); }, noArrows: true }] : []),
    ];
    const items = rows.map((r) => h('li', {}, h('span', { text: r.label }), h('b', { class: 'opt-val' })));
    const refresh = () => rows.forEach((r, i) => items[i].querySelector('b').replaceChildren(...optValue(r)));
    refresh();
    const hint = h('p', { class: 'bag-desc' });
    const showHint = (i) => (hint.textContent = rows[i].hint ?? '');
    el.append(h('header', { class: 'panel-title', text: 'Opciones' }), h('ul', { class: 'options-list' }, items), hint,
      panelFoot(`←→ cambiar · ${keyName('b')} volver`, 'Tocá ◀ ▶ o la opción para cambiar · Volver'));
    optionTaps(items, rows, (i, d) => { rows[i].step(d); setVolumes(settings); sfx('select'); refresh(); });
    const nav = listNav(items, {
      onMove: showHint,
      onCancel: () => { saveSettings(); setVolumes(settings); close(); },
      onPick: (i) => { if (rows[i].noArrows) { sfx('select'); rows[i].step(0); } },
      extra: (a, i) => {
        if (rows[i].noArrows) return false;
        if (a === 'left' || a === 'right' || a === 'a') {
          rows[i].step(a === 'left' ? -1 : 1);
          setVolumes(settings);
          sfx('select');
          refresh();
          return true;
        }
        return false;
      },
    });
    return nav;
  });
}

const CONTROLS = [
  ['Flechas / W A S D', 'Mover al personaje'],
  ['Z / J', 'Aceptar, hablar, interactuar'],
  ['X / K / Shift / Retroceso', 'Cancelar, volver'],
  ['Espacio (mantener)', 'Doble velocidad: caminar y combates'],
  ['Enter / Esc / M / Tab', 'Abrir el menú (en el menú, Enter acepta)'],
  ['L', 'Abrir el Diario de viaje'],
  ['B', 'Subir o bajar de la bicicleta (cuando la tengas)'],
  ['H', 'Usar el Silbato del Hornero para volar (cuando lo tengas)'],
  ['C', 'Lanzar la caña de pescar frente al agua'],
  ['T', 'Abrir el Mapa de Uruguay (cuando lo tengas)'],
  ['U / E / I', 'Abrir PokeDex / Equipo / Mochila'],
  ['N', 'Silenciar o activar la música'],
  ['O', 'Abrir ajustes'],
  ['P', 'Mostrar u ocultar el equipo'],
  ['F2', 'Panel de errores y notas'],
  ['Gamepad', 'Cruz = mover · botón inferior = aceptar · botón derecho = volver'],
];

export function openControls() {
  return panel('panel-controls', (el, close) => {
    el.append(h('header', { class: 'panel-title', text: 'Controles' }),
      h('dl', { class: 'controls-list' }, CONTROLS.flatMap(([k, d]) => [h('dt', { text: k }), h('dd', { text: d })])),
      panelFoot(`${keyName('b')} volver`));
    return (a) => { if (a === 'a' || a === 'b' || a === 'start') { sfx('cancel'); close(); } };
  });
}

// ---------------------------------------------------------------- SAVE
export async function openSave() {
  const S = state();
  // saves only into the slot this game was started or loaded from
  const slot = S.slot;
  if (!slot) { sfx('bump'); await say('Esta partida no tiene ranura: no se puede guardar.'); return; }
  try {
    S.saveCount++;
    await saveGame(slot, S);
    sfx('save');
    await say(`{player} guardó la partida en la ranura ${slot}.`);
  } catch (err) {
    sfx('bump');
    if (err.backedUp) {
      // the server missed it, but this device holds the progress
      await say([`No se pudo guardar online: ${err.message}.`, 'Tu progreso quedó guardado en este dispositivo y se vuelve a subir solo.']);
    } else {
      S.saveCount--;
      await say(['No se pudo guardar.', String(err.message)]);
    }
  }
}

// ---------------------------------------------------------------- SHOP
export async function openShop(stock) {
  const S = state();
  while (true) {
    const r = await choose(['Comprar', 'Vender', 'Chau'], { cls: 'menu-sub', title: `$${S.player.money}` });
    closeDialog();
    if (r === 0) await buyFlow(stock);
    else if (r === 1) await sellFlow();
    else break;
    await say('¿Algo más?', { name: 'Vendedor', keep: true });
  }
  await say('¡Gracias! ¡Volvé pronto!', { name: 'Vendedor' });
}

function qtyPicker(title, unit, max) {
  return panel('panel-qty', (el, close) => {
    let q = 1;
    const val = h('b');
    const tot = h('span');
    const upd = () => { val.textContent = `×${pad(q, 2)}`; tot.textContent = `$${q * unit}`; };
    const stepBtn = (label: string, fn: () => void, cls = '') => h('button', { type: 'button', class: `qty-btn ${cls}`, text: label, onclick: () => { fn(); sfx('select'); upd(); } });
    upd();
    el.append(
      h('div', { class: 'menu-title', text: title }),
      h('div', { class: 'qty-row' }, val, tot),
      h('div', { class: 'qty-btns' },
        stepBtn('−10', () => { q = Math.max(1, q - 10); }),
        stepBtn('−1', () => { q = q <= 1 ? max : q - 1; }),
        stepBtn('+1', () => { q = q >= max ? 1 : q + 1; }),
        stepBtn('+10', () => { q = Math.min(max, q + 10); }),
        stepBtn('Máx', () => { q = max; }),
      ),
      h('div', { class: 'qty-actions' },
        h('button', { type: 'button', class: 'qty-btn is-ok', text: 'OK', onclick: () => { sfx('confirm'); close(q); } }),
        h('button', { type: 'button', class: 'qty-btn is-cancel', text: 'Volver', onclick: () => { sfx('cancel'); close(0); } }),
      ),
      panelFoot(`↑↓ ±1 · ←→ ±10 · ${keyName('a')} confirmar`, 'Tocá los botones para elegir cantidad'),
    );
    return (a) => {
      if (a === 'up') q = q >= max ? 1 : q + 1;
      else if (a === 'down') q = q <= 1 ? max : q - 1;
      else if (a === 'right') q = Math.min(max, q + 10);
      else if (a === 'left') q = Math.max(1, q - 10);
      else if (a === 'a') { sfx('confirm'); return close(q); }
      else if (a === 'b') { sfx('cancel'); return close(0); }
      sfx('select');
      upd();
    };
  });
}

async function buyFlow(stock) {
  const S = state();
  while (true) {
    const opts = stock.map((k) => ({ label: ITEMS[k].name, icon: itemIcon(k), hint: `$${ITEMS[k].price}` }));
    const i = await choose(opts, { cls: 'menu-shop', title: `Tenés $${S.player.money}`, onMove: (j) => descToast(stock[j]) });
    clearDescToast();
    if (i < 0) return;
    const k = stock[i];
    const it = ITEMS[k];
    const room = 99 - (S.bag[k] ?? 0);
    if (room <= 0) { await say('Ya llevás el máximo de ese objeto en la mochila.', { name: 'Almacenero' }); continue; }
    const maxAfford = Math.floor(S.player.money / it.price);
    if (maxAfford < 1) { await say('No te alcanza la plata.', { name: 'Almacenero' }); continue; }
    const q = await qtyPicker(it.name, it.price, Math.min(room, maxAfford, 99));
    if (!q) continue;
    if (!(await ask(`${it.name} ×${q} sale $${q * it.price}. ¿Te lo llevás?`, { name: 'Almacenero' }))) continue;
    if (!spend(q * it.price)) { await say('No te alcanza la plata.'); continue; }
    addItem(k, q);
    sfx('money');
    await say('¡Acá tenés! Gracias.', { name: 'Almacenero' });
    if (k === 'esfera' && q >= 10) {
      addItem('superesfera', 1);
      await say('Por comprar 10, te regalo una Superball.', { name: 'Almacenero' });
    }
  }
}

async function sellFlow() {
  const S = state();
  while (true) {
    const keys = Object.keys(S.bag).filter((k) => ITEMS[k].price > 0 && !isKeyItem(k));
    if (!keys.length) return say('No tenés nada para vender.', { name: 'Almacenero' });
    const i = await choose(keys.map((k) => ({ label: `${ITEMS[k].name} ×${S.bag[k]}`, icon: itemIcon(k), hint: `$${ITEMS[k].price / 2}` })), { cls: 'menu-shop', title: 'Vender', onMove: (j) => descToast(keys[j]) });
    clearDescToast();
    if (i < 0) return;
    const k = keys[i];
    const unit = ITEMS[k].price / 2;
    const q = await qtyPicker(ITEMS[k].name, unit, S.bag[k]);
    if (!q) continue;
    if (!(await ask(`Te doy $${q * unit}. ¿Trato hecho?`, { name: 'Almacenero' }))) continue;
    removeItem(k, q);
    earn(q * unit);
    sfx('money');
  }
}

let descEl = null;
function descToast(k) {
  clearDescToast();
  const S = state();
  const it = ITEMS[k];
  const extra: string[] = [];
  if (!isKeyItem(k)) extra.push(`En mochila: ×${S.bag[k] ?? 0}`);
  if (it?.tm && MOVES[it.tm]) {
    const mv = MOVES[it.tm];
    extra.push(`${TYPES[mv.type]?.name ?? mv.type} · Pot ${mv.power || '—'}`);
  }
  const txt = extra.length ? `${it.desc} (${extra.join(' · ')})` : it.desc;
  descEl = h('div', { class: 'shop-desc', text: txt });
  document.querySelector('#ui')?.append(descEl);
}
function clearDescToast() {
  descEl?.remove();
  descEl = null;
}

// ---------------------------------------------------------------- PC
export async function openPC() {
  const S = state();
  sfx('pc');
  await say('Encendiste la computadora. Se conectó a la Caja de Criaturas.', { keep: true });
  closeDialog();
  return panel('panel-pc', (el, close) => {
    let focusCol: 'party' | 'box' = S.box.length ? 'box' : 'party';
    let partyIdx = 0;
    let boxIdx = 0;
    let swapParty = -1;
    let filtered: { c: any; boxPos: number }[] = [];

    const search = h('input', { type: 'search', class: 'dex-search pc-search', placeholder: 'Buscar en Caja…', autocomplete: 'off', spellcheck: 'false' });
    const typeSel = h('select', { class: 'dex-type pc-type' },
      h('option', { value: 'all', text: 'Todos los tipos' }),
      ...Object.entries(TYPES).map(([k, v]) => h('option', { value: k, text: v.name })));
    const sortSel = h('select', { class: 'dex-status pc-sort' },
      h('option', { value: 'recent', text: 'Reciente' }),
      h('option', { value: 'level', text: 'Nivel ↓' }),
      h('option', { value: 'dex', text: '#Dex' }));
    const swapBanner = h('div', { class: 'pc-swap-banner', hidden: true });
    const partyTitle = h('h3', { class: 'pc-col-title' });
    const boxTitle = h('h3', { class: 'pc-col-title' });
    const partyList = h('ul', { class: 'pc-list' });
    const boxList = h('ul', { class: 'pc-list' });
    const headCount = h('span', { class: 'pc-count' });
    const foot = panelFoot(
      `←→ columna · ↑↓ elegir · ${keyName('a')} opciones · ${keyName('b')} apagar`,
      'Tocá una criatura para mover, ver datos o cambiar',
    );
    el.append(
      h('header', { class: 'panel-title' }, h('span', { text: 'Caja de Criaturas' }), headCount),
      h('div', { class: 'pc-toolbar' }, search, typeSel, sortSel),
      swapBanner,
      h('div', { class: 'pc-cols' },
        h('section', { class: 'pc-col' }, partyTitle, partyList),
        h('section', { class: 'pc-col' }, boxTitle, boxList)),
      foot,
    );

    const norm = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const makeRow = (c: any, active: boolean, swapping: boolean, onClick: () => void) => {
      const sp = SPECIES[c.species];
      const li = h('li', { class: `pc-row${active ? ' is-active' : ''}${swapping ? ' is-swapping' : ''}${c.hp <= 0 ? ' is-fainted' : ''}` },
        h('img', { src: creatureIcon(c.species, !!c.shiny), alt: sp.name, class: 'pc-icon', width: 48, height: 48 }),
        h('div', { class: 'pc-row-main' },
          h('div', { class: 'pc-row-top' },
            h('span', { class: 'pc-name', text: displayName(c) }), c.shiny ? h('b', { class: 'shiny-star', title: 'Variocolor', text: '★' }) : null,
            h('span', { class: 'pc-lv', text: `Nv${c.level}` })),
          h('div', { class: 'pc-row-sub' },
            ...sp.types.map((t) => h('span', { class: 'type-chip pc-type-chip', style: { '--type': TYPES[t].color }, text: TYPES[t].name })),
            c.status ? h('span', { class: 'status-chip', 'data-status': c.status, text: STATUS_SHORT[c.status] }) : null,
            c.held ? h('span', { class: 'pc-held', text: ITEMS[c.held]?.name ?? c.held }) : null)),
        h('span', { class: 'pc-hp', text: `${c.hp}/${maxHp(c)}` }));
      li.addEventListener('click', () => { if (!el.classList.contains('is-suspended')) onClick(); });
      return li;
    };

    const render = () => {
      const q = norm(search.value.trim());
      const tp = typeSel.value;
      const srt = sortSel.value;
      filtered = S.box.map((c, boxPos) => ({ c, boxPos })).filter(({ c }) => {
        const sp = SPECIES[c.species];
        if (tp !== 'all' && !sp.types.includes(tp)) return false;
        if (!q) return true;
        return norm(displayName(c)).includes(q) || norm(sp.name).includes(q) || String(sp.id) === q.replace(/^#/, '');
      });
      if (srt === 'level') filtered.sort((a, b) => b.c.level - a.c.level || SPECIES[a.c.species].id - SPECIES[b.c.species].id);
      else if (srt === 'dex') filtered.sort((a, b) => SPECIES[a.c.species].id - SPECIES[b.c.species].id || b.c.level - a.c.level);

      partyIdx = clamp(partyIdx, 0, Math.max(0, S.party.length - 1));
      boxIdx = clamp(boxIdx, 0, Math.max(0, filtered.length - 1));
      if (focusCol === 'box' && !filtered.length && S.party.length) focusCol = 'party';

      headCount.textContent = `${S.box.length}/500`;
      partyTitle.textContent = `Equipo (${S.party.length}/${PARTY_MAX})`;
      boxTitle.textContent = filtered.length === S.box.length ? `Caja (${S.box.length})` : `Caja (${filtered.length} de ${S.box.length})`;
      swapBanner.hidden = swapParty < 0;
      if (swapParty >= 0 && S.party[swapParty]) {
        swapBanner.textContent = `Elegí una criatura de la Caja para cambiar por ${displayName(S.party[swapParty])} (Cancelar para anular)`;
      }

      const pRows = S.party.map((c, i) => makeRow(c, focusCol === 'party' && i === partyIdx, swapParty === i, () => {
        focusCol = 'party';
        partyIdx = i;
        sfx('select');
        render();
        void suspend(el, () => actParty(i));
      }));
      partyList.replaceChildren(...pRows);

      const bRows = filtered.map(({ c, boxPos }, i) => makeRow(c, focusCol === 'box' && i === boxIdx, false, () => {
        focusCol = 'box';
        boxIdx = i;
        sfx('select');
        render();
        void suspend(el, () => actBox(boxPos));
      }));
      if (!bRows.length) boxList.replaceChildren(h('li', { class: 'pc-empty', text: S.box.length ? 'Ninguna criatura coincide con el filtro.' : 'La Caja está vacía.' }));
      else boxList.replaceChildren(...bRows);

      const activeEl = focusCol === 'party' ? pRows[partyIdx] : bRows[boxIdx];
      activeEl?.scrollIntoView({ block: 'nearest' });
    };

    const actParty = async (pi: number) => {
      const c = S.party[pi];
      if (!c) return;
      if (swapParty >= 0) {
        swapParty = -1;
        render();
        return;
      }
      const actions = ['Datos', 'Depositar', 'Intercambiar con Caja'];
      if (c.held) actions.push('Quitar objeto');
      actions.push('Cancelar');
      const r = await choose(actions, { cls: 'menu-sub', title: displayName(c) });
      const act = actions[r];
      if (act === 'Datos') {
        await openSummary(pi, S.party);
      } else if (act === 'Depositar') {
        if (S.party.length <= 1) return say('¡No podés quedarte sin criaturas!');
        if (!S.party.some((x, j) => j !== pi && x.hp > 0)) return say('Necesitás al menos una criatura sana en el equipo.');
        if (S.box.length >= 500) return say('La Caja está llena.');
        const [out] = S.party.splice(pi, 1);
        S.box.push(out);
        sfx('confirm');
        toast(`Depositaste a ${displayName(out)}.`, 1800);
      } else if (act === 'Intercambiar con Caja') {
        if (!S.box.length) return say('La Caja está vacía.');
        swapParty = pi;
        focusCol = 'box';
      } else if (act === 'Quitar objeto' && c.held) {
        addItem(c.held, 1);
        toast(`${displayName(c)} devolvió ${ITEMS[c.held].name} a la mochila.`, 1800);
        c.held = null;
        sfx('confirm');
      }
      render();
    };

    const actBox = async (boxPos: number) => {
      const chosen = S.box[boxPos];
      if (!chosen) return;
      if (swapParty >= 0) {
        const pi = swapParty;
        const outgoing = S.party[pi];
        const aliveLeft = S.party.some((pMon, j) => j !== pi && pMon.hp > 0) || chosen.hp > 0;
        if (!aliveLeft) return say('Necesitás al menos una criatura sana en el equipo.');
        S.party[pi] = chosen;
        S.box[boxPos] = outgoing;
        swapParty = -1;
        sfx('confirm');
        toast(`${displayName(chosen)} entró por ${displayName(outgoing)}.`, 1800);
        render();
        return;
      }
      const full = S.party.length >= PARTY_MAX;
      const actions = [full ? 'Intercambiar con equipo' : 'Retirar al equipo', 'Datos'];
      if (chosen.held) actions.push('Quitar objeto');
      actions.push('Liberar', 'Cancelar');
      const r = await choose(actions, { cls: 'menu-sub', title: displayName(chosen) });
      const act = actions[r];
      if (act === 'Datos') {
        await openSummary(boxPos, S.box);
      } else if (act === 'Retirar al equipo') {
        S.box.splice(boxPos, 1);
        S.party.push(chosen);
        sfx('confirm');
        toast(`Retiraste a ${displayName(chosen)}.`, 1800);
      } else if (act === 'Intercambiar con equipo') {
        const pi = await openParty({ mode: 'select', title: `Cambiar por ${displayName(chosen)}` });
        if (pi >= 0) {
          const aliveLeft = S.party.some((pMon, j) => j !== pi && pMon.hp > 0) || chosen.hp > 0;
          if (!aliveLeft) return say('Necesitás al menos una criatura sana en el equipo.');
          const outgoing = S.party[pi];
          S.party[pi] = chosen;
          S.box[boxPos] = outgoing;
          sfx('confirm');
          toast(`${displayName(chosen)} entró por ${displayName(outgoing)}.`, 1800);
        }
      } else if (act === 'Quitar objeto' && chosen.held) {
        addItem(chosen.held, 1);
        toast(`${displayName(chosen)} devolvió ${ITEMS[chosen.held].name} a la mochila.`, 1800);
        chosen.held = null;
        sfx('confirm');
      } else if (act === 'Liberar') {
        if (await ask(`¿Soltar a ${displayName(chosen)}? No volverá.`)) {
          if (chosen.held) addItem(chosen.held, 1);
          S.box.splice(boxPos, 1);
          sfx('cancel');
          toast(`Soltaste a ${displayName(chosen)}.`, 1800);
        }
      }
      render();
    };

    const back = () => { search.blur(); typeSel.blur(); sortSel.blur(); };
    search.addEventListener('input', render);
    typeSel.addEventListener('change', render);
    sortSel.addEventListener('change', render);
    for (const f of [search, typeSel, sortSel]) f.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (e.key === 'Escape' && search.value) search.value = '';
        e.preventDefault(); e.stopPropagation(); back(); render();
      }
    });

    render();
    return (a) => {
      if (el.classList.contains('is-suspended')) return;
      if (a === 'b' || a === 'start') {
        if (swapParty >= 0) { swapParty = -1; sfx('cancel'); render(); return; }
        sfx('cancel'); close(); return;
      }
      if (a === 'left' || a === 'right') {
        if (a === 'left' && S.party.length) focusCol = 'party';
        else if (a === 'right' && filtered.length) focusCol = 'box';
        sfx('select'); render(); return;
      }
      if (a === 'up' || a === 'down') {
        const d = a === 'up' ? -1 : 1;
        if (focusCol === 'party' && S.party.length) partyIdx = (partyIdx + d + S.party.length) % S.party.length;
        else if (focusCol === 'box' && filtered.length) boxIdx = (boxIdx + d + filtered.length) % filtered.length;
        sfx('select'); render(); return;
      }
      if (a === 'a') {
        if (focusCol === 'party' && S.party[partyIdx]) void suspend(el, () => actParty(partyIdx));
        else if (focusCol === 'box' && filtered[boxIdx]) void suspend(el, () => actBox(filtered[boxIdx].boxPos));
      }
    };
  });
}

export { hasItem, badgeCount, markCaught, fmt, toast };
