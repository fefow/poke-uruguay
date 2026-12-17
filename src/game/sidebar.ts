// Adventure-mode top bar (1920x1080 stage): place, medals, money, team and
// icon buttons with tooltips. Hidden in battle and while a script runs.
import { h } from '../core/util.ts';
import { input } from '../core/input.ts';
import { state, badgeCount } from './state.ts';
import { MAPS } from '../data/maps.ts';
import { creatureIcon } from '../gfx/creatures.ts';
import { displayName, maxHp } from './creature.ts';
import { fmt } from './ui.ts';
import { charSprite } from '../gfx/characters.ts';
import { uiIconUrl } from '../gfx/ui-icons.ts';
import { fogReading, fogBand } from '../data/toxicity.ts';
import { journalSections } from '../data/journal.ts';
import { setFogLevel } from '../gfx/fx.ts';
import { setViewSize, FW, FH, W, H } from '../gfx/screen.ts';
import { TOUCH } from '../core/touchpad.ts';

let teamCount, portrait, nameEl, card, mapBox, teamBox, teamBtn, goalBtn, goalText, qJournal, qMap, qBike, lastFace = '';
let teamOpen = true;
try { teamOpen = localStorage.getItem('hudTeam') !== '0'; } catch {}
let fogChip, fogEl, fogBar;
let stage, bar, placeEl, medalEl, moneyEl, teamEl, btns: Record<string, any> = {}, handlers: Record<string, any> = {}, sig = '', nextPoll = 0;
const guard = (fn) => () => { if (!stage?.classList.contains('is-game') || input.busy) return; fn?.(); };

const ICON = {
  pin: '<path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.500a2.500 2.500 0 0 1 0 5z"/>',
  medal: '<path d="M12 2l2.900 6 6.600.9-4.800 4.600 1.200 6.500L12 17l-5.900 3 1.200-6.500L2.500 8.900 9.100 8z"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.500 9.500c0-1.100 1.100-1.800 2.500-1.800s2.500.7 2.500 1.800-1.100 1.500-2.500 1.900-2.500.8-2.500 1.900 1.100 1.800 2.500 1.800 2.500-.7 2.500-1.800" fill="none" stroke="#14183a" stroke-width="1.400"/>',
  bag: '<path d="M7 7V6a5 5 0 0 1 10 0v1h2.500l1 14h-17l1-14zm2 0h6V6a3 3 0 0 0-6 0z"/>',
  team: '<circle cx="12" cy="12" r="9.500" fill="none" stroke="currentColor" stroke-width="2"/><path d="M2.500 12h6.500a3 3 0 0 0 6 0h6.500" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2" />',
  dex: '<path d="M5 3h11a3 3 0 0 1 3 3v15H8a3 3 0 0 1-3-3zm3 3v2h8V6z"/>',
  map: '<path d="M9 3l6 2 6-2v16l-6 2-6-2-6 2V5zm0 2v12l6 2V7z"/>',
  journal: '<path d="M5 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2 4v2h8V7zm0 4v2h8v-2zm0 4v2h5v-2z"/>',
  bike: '<circle cx="5.5" cy="16.5" r="3.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="18.5" cy="16.5" r="3.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5.5 16.5 9.5 10h5l4 6.5M9.5 10l2.5 6.5M14 7h3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  fly: '<path d="M21 4c-4.5.3-8.5 2.4-11.5 6L4.5 8.5 3 10l4.2 3-3 3 1.8 1.5 3-3L12 19l1.5-1.5L12 12.5c3.6-3 5.7-7 6-8.5z"/>',
  rod: '<path d="M4 20 14.5 5l5 3v4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="19.5" cy="15.5" r="2"/>',
  music: '<path d="M9 3v12.500A3.500 3.500 0 1 0 11 18.700V8h8V3z"/>',
  gear: '<path d="M10.300 2h3.400l.5 2.600 1.700.7 2.200-1.500 2.400 2.400-1.500 2.200.7 1.700 2.600.5v3.400l-2.600.5-.7 1.700 1.500 2.200-2.400 2.400-2.200-1.500-1.700.7-.5 2.600h-3.400l-.5-2.600-1.700-.7-2.200 1.500-2.400-2.400 1.500-2.200-.7-1.700L2 13.700v-3.400l2.600-.5.7-1.700-1.500-2.200 2.400-2.400 2.200 1.500 1.700-.7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/>',
  menu: '<path d="M3 5h18v2.500H3zm0 5.800h18v2.500H3zm0 5.800h18v2.500H3z"/>',
};
function icon(k) {
  const el = h('span', { class: 'tb-ico' });
  el.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">${ICON[k]}</svg>`;
  return el;
}

/** A 16x16 pixel icon (medals, money, place), drawn by the editor or by default. */
function pixelIcon(key) {
  return h('img', { class: 'tb-pix', src: uiIconUrl(key), alt: '', width: 32, height: 32 });
}

function button(key, tip, onClick, label = tip) {
  // the label only shows in the phone drop-down list, where the buttons are big rows with their name
  const b = h('button', { type: 'button', class: 'tb-btn', 'data-tip': tip, 'aria-label': tip }, icon(key), h('span', { class: 'tb-label', text: label }));
  b.addEventListener('pointerdown', (e) => e.preventDefault()); // keep keyboard focus on the game
  b.addEventListener('click', (e) => { mapBox?.classList.remove('is-open'); moreBtn?.setAttribute('aria-expanded', 'false'); onClick(e); });
  return b;
}
let moreBtn;

/** handlers: { menu, bag, party, dex, journal, bike, fly, rod, isRiding, map, options, fog } — each opens that screen. */
export function mountSidebar(stageEl, hs = {}) {
  stage = stageEl;
  handlers = hs;
  placeEl = h('span', { class: 'tb-place' });
  medalEl = h('b');
  moneyEl = h('b');
  btns = {
    journal: button('journal', 'Diario de viaje (L)', guard(() => handlers.journal?.()), 'Diario'),
    dex: button('dex', 'PokeDex', guard(() => handlers.dex?.())),
    party: button('team', 'Equipo', guard(() => handlers.party?.())),
    bag: button('bag', 'Mochila', guard(() => handlers.bag?.())),
    bike: button('bike', 'Bicicleta (B)', guard(() => handlers.bike?.()), 'Bici'),
    fly: button('fly', 'Silbato del Hornero (H)', guard(() => handlers.fly?.()), 'Volar'),
    rod: button('rod', 'Caña de pescar (C)', guard(() => handlers.rod?.()), 'Pescar'),
    map: button('map', 'Mapa de Uruguay (T)', guard(() => handlers.map?.()), 'Mapa'),
    music: button('music', 'Música (N)', () => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyN' })), 'Música'),
    options: button('gear', 'Ajustes (O)', guard(() => handlers.options?.()), 'Ajustes'),
    menu: button('menu', 'Menú (Enter)', guard(() => input.press('start')), 'Menú'),
  };
  // Phones: the small shortcut icons fold into one big button that drops down a list of large rows.
  moreBtn = h('button', { type: 'button', class: 'tb-more', 'aria-label': 'Atajos', 'aria-expanded': 'false' }, icon('menu'), h('span', { text: 'Atajos' }), h('span', { class: 'hud-caret', text: '▾' }));
  moreBtn.addEventListener('pointerdown', (e) => e.preventDefault());
  moreBtn.addEventListener('click', () => {
    const open = !mapBox.classList.contains('is-open');
    mapBox.classList.toggle('is-open', open);
    moreBtn.setAttribute('aria-expanded', String(open));
  });
  // a tap anywhere else folds it back
  addEventListener('pointerdown', (e) => {
    if (mapBox?.classList.contains('is-open') && !mapBox.contains(e.target as Node)) { mapBox.classList.remove('is-open'); moreBtn.setAttribute('aria-expanded', 'false'); }
  }, true);
  // Medidor de Niebla: PP fog left in the country; tap or click opens its panel
  fogEl = h('b');
  fogChip = h('button', { type: 'button', class: 'tb-chip tb-fog', 'data-tip': 'Medidor de Niebla', 'aria-label': 'Medidor de Niebla', hidden: true }, pixelIcon('niebla'), fogEl, fogBar = h('span', { class: 'tb-fog-bar' }));
  fogChip.addEventListener('pointerdown', (e) => e.preventDefault());
  fogChip.addEventListener('click', guard(() => handlers.fog?.()));
  // player card (top left)
  portrait = h('canvas', { class: 'hud-face', width: 16, height: 16 });
  nameEl = h('b', { class: 'hud-name' });
  card = h('section', { class: 'hud-card', 'aria-label': 'Entrenador', 'data-tip': 'Ver Ficha de Entrenador' },
    h('div', { class: 'hud-face-wrap' }, portrait),
    h('div', { class: 'hud-card-main' },
      nameEl,
      h('div', { class: 'hud-card-top' },
        h('span', { class: 'tb-chip', 'data-tip': 'Medallas' }, pixelIcon('medallas'), medalEl),
        h('span', { class: 'tb-chip', 'data-tip': 'Dinero' }, pixelIcon('dinero'), moneyEl)),
      fogChip));
  card.style.cursor = 'pointer';
  card.addEventListener('click', (e) => {
    if (fogChip.contains(e.target as Node)) return;
    guard(() => handlers.card?.())();
  });
  // minimap + place + goal + tools (top right)
  const placeRow = h('div', { class: 'hud-place', 'data-tip': 'Abrir Mapa de Uruguay (T)' }, pixelIcon('ubicacion'), placeEl);
  placeRow.style.cursor = 'pointer';
  placeRow.addEventListener('click', guard(() => { if (state()?.bag.mapa_uruguay) handlers.map?.(); }));
  goalText = h('span');
  goalBtn = h('button', { type: 'button', class: 'hud-goal', 'data-tip': 'Abrir Diario de viaje (L)', hidden: true }, icon('journal'), goalText);
  goalBtn.addEventListener('pointerdown', (e) => e.preventDefault());
  goalBtn.addEventListener('click', guard(() => handlers.journal?.()));
  const qPill = (key: string, label: string, fn: () => void) => {
    const b = h('button', { type: 'button', class: 'gb-qpill', 'aria-label': label, hidden: true }, icon(key), h('span', { text: label }));
    b.addEventListener('pointerdown', (e) => e.preventDefault());
    b.addEventListener('click', guard(fn));
    return b;
  };
  qJournal = qPill('journal', 'Diario', () => handlers.journal?.());
  qMap = qPill('map', 'Mapa', () => handlers.map?.());
  qBike = qPill('bike', 'Bici', () => handlers.bike?.());
  mapBox = h('section', { class: 'hud-map', 'aria-label': 'Minimapa' },
    placeRow,
    goalBtn,
    h('div', { class: 'gb-quick' }, qJournal, qMap, qBike),
    moreBtn,
    h('nav', { class: 'tb-tools' }, ...Object.values(btns)));
  // hotbar (bottom centre)
  teamEl = h('ol', { class: 'hud-team-list', 'aria-label': 'Equipo' });
  teamBtn = h('button', { type: 'button', class: 'hud-team-toggle', 'aria-expanded': String(teamOpen), 'data-tip': 'Mostrar u ocultar el equipo' },
    h('span', { class: 'hud-team-title' }, icon('team'), h('span', { text: 'Tu equipo' }), teamCount = h('span', { class: 'hud-team-count' })),
    h('span', { class: 'hud-caret', text: '▾' }));
  teamBtn.addEventListener('click', () => {
    teamOpen = !teamOpen;
    teamBox.classList.toggle('is-closed', !teamOpen);
    teamBtn.setAttribute('aria-expanded', String(teamOpen));
    try { localStorage.setItem('hudTeam', teamOpen ? '1' : '0'); } catch {}
  });
  teamBox = h('section', { class: `hud-team${teamOpen ? '' : ' is-closed'}` }, teamBtn, teamEl);
  // the player card and the team share one column, so the team list always starts right under the card
  bar = h('div', { class: 'hud' }, h('div', { class: 'hud-left' }, card, teamBox), mapBox);
  stage.append(bar);
  fit();
  addEventListener('resize', fit);
  window.visualViewport?.addEventListener('resize', fit);
  new ResizeObserver(fit).observe(document.documentElement);
}

/**
 * Fit the stage to the window with no bars: the 1920x1080 safe area (menus, dialogs, battle HUD) is scaled to fit
 * and centred, while the stage itself, the canvases and the HUD corners grow to cover the whole window.
 */
function fit() {
  const w = document.documentElement.clientWidth || innerWidth, h = Math.min(innerHeight, document.documentElement.clientHeight || innerHeight);
  const k = Math.min(w / 1920, h / 1080);
  // phones and tablets keep the 16:9 game scaled to fit (as before v317): the touch pad and the HUD are laid out
  // for that frame, so the canvas does not bleed past it. Checked here with the same media query as the touch pad,
  // because the first fit() runs before the pad is mounted.
  if (matchMedia(TOUCH).matches) setViewSize(W, H);
  // the canvas works in 4x4 logical pixels; it is rounded up so the window is always covered (the excess is cut off)
  else setViewSize(Math.ceil(w / k / 4), Math.ceil(h / k / 4));
  const sw = FW * 4, sh = FH * 4;
  stage.style.setProperty('--k', k.toFixed(4));
  stage.style.setProperty('--sw', `${sw}px`);
  stage.style.setProperty('--sh', `${sh}px`);
  stage.style.setProperty('--bx', `${(sw - 1920) / 2}px`);
  stage.style.setProperty('--by', `${(sh - 1080) / 2}px`);
}

function drawFace(look) {
  if (look === lastFace) return;
  lastFace = look;
  const g = portrait.getContext('2d');
  g.clearRect(0, 0, 16, 16);
  g.imageSmoothingEnabled = false;
  g.drawImage(charSprite(look, 'down', 0), 0, 0, 16, 16, 0, 0, 16, 16);
}

export function updateSidebar(now, inGame) {
  if (!stage) return;
  const show = inGame && !document.querySelector('.bhud');
  stage.classList.toggle('is-game', show);
  if (!show && mapBox?.classList.contains('is-open')) { mapBox.classList.remove('is-open'); moreBtn?.setAttribute('aria-expanded', 'false'); }
  bar.classList.toggle('is-busy', input.busy);
  if (now < nextPoll) return;
  nextPoll = now + 250;
  const S = show ? state() : null;
  if (!S) { sig = ''; return; }
  const riding = !!handlers.isRiding?.();
  const hasRod = !!(S.bag.cana_pescar || S.bag.cana_buena || S.bag.cana_super);
  btns.journal.hidden = !S.flags.has_starter;
  btns.dex.hidden = !S.flags.dex;
  btns.party.hidden = !S.party.length;
  btns.bike.hidden = !S.bag.bici;
  btns.bike.classList.toggle('is-on', riding);
  btns.bike.setAttribute('aria-pressed', String(riding));
  btns.fly.hidden = !S.bag.silbato;
  btns.rod.hidden = !hasRod;
  btns.map.hidden = !S.bag.mapa_uruguay;
  teamBox.hidden = !S.party.length;
  drawFace(S.player.look);
  const place = fmt(MAPS[S.pos.map]?.name ?? '');
  const team = S.party.map((c) => `${c.species}${c.level}${c.hp}${c.status ?? ''}`).join(',');
  const fog = fogReading(S.flags);
  setFogLevel(fog.pct); // the weather follows the country's fog, whether or not the player has the device yet
  const hasFog = !!S.bag.medidor_niebla;
  const goalTitle = S.flags.has_starter ? (journalSections(S).tabs[0]?.rows[0]?.title ?? '') : '';
  const next = [place, S.rivalName, S.player.name, S.player.money, badgeCount(), team, hasFog, fog.pct, riding, hasRod, !!S.bag.bici, !!S.bag.silbato, !!S.flags.has_starter, !!S.bag.mapa_uruguay, goalTitle].join('|');
  if (next === sig) return;
  sig = next;
  placeEl.textContent = place;
  goalBtn.hidden = !goalTitle;
  goalText.textContent = goalTitle;
  qJournal.hidden = !S.flags.has_starter;
  qMap.hidden = !S.bag.mapa_uruguay;
  qBike.hidden = !S.bag.bici;
  qBike.classList.toggle('is-on', riding);
  nameEl.textContent = S.player.name ?? '';
  medalEl.textContent = String(badgeCount());
  teamCount.textContent = `${S.party.length}/6`;
  moneyEl.textContent = `$${S.player.money}`;
  fogChip.hidden = !hasFog;
  fogEl.textContent = `Niebla ${fog.pct}%`;
  fogBar.style.setProperty('--fog', (fog.pct / 100).toFixed(2));
  fogChip.className = `tb-chip tb-fog ${fogBand(fog.pct)}`;
  teamEl.replaceChildren(...S.party.map((c, idx) => {
    const max = maxHp(c), pct = Math.max(0, Math.min(1, c.hp / max));
    const li = h('li', { class: c.hp <= 0 ? 'is-down' : '', 'data-tip': `${displayName(c)} · ${c.hp}/${max} PS${c.status ? ' · ' + c.status : ''}` },
      h('img', { src: creatureIcon(c.species), alt: '', width: 56, height: 56 }),
      h('div', { class: 'hud-team-info' },
        h('div', { class: 'hud-team-name' }, h('span', { text: displayName(c) }), h('span', { class: 'hud-lv', text: `Nv${c.level}` })),
        h('span', { class: `tb-bar${pct < 0.25 ? ' is-low' : pct < 0.5 ? ' is-mid' : ''}`, style: { '--hp': pct.toFixed(3) } }),
        h('span', { class: 'hud-hp-num', text: `${c.hp}/${max}` })));
    li.style.cursor = 'pointer';
    li.addEventListener('click', guard(() => handlers.summary?.(idx)));
    return li;
  }));
}
