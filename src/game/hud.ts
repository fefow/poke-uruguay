// In-canvas HUD: quick buttons (music, settings, team), a x2 speed badge
// while Space is held, and a live team panel. Read-only over game state.
import { h } from '../core/util.ts';
import { input } from '../core/input.ts';
import { setVolumes } from '../core/audio.ts';
import { settings, saveSettings, state } from './state.ts';
import { creatureIcon } from '../gfx/creatures.ts';
import { displayName, maxHp } from './creature.ts';

let el, speed, party, btnMusic, btnParty, btnMenu, btnMap, btnJournal, btnBike, btnFly, btnRod, savedEl;
let isGame = () => false;
let ridingCheck = () => false;
let lastMusic = 0.5;
let sig = '';
let nextPoll = 0;

function setMusic(on) {
  if (on) settings.music = lastMusic || 0.5;
  else { if (settings.music > 0) lastMusic = settings.music; settings.music = 0; }
  setVolumes(settings);
  saveSettings();
  syncButtons();
}

function syncButtons() {
  const on = settings.music > 0;
  btnMusic.textContent = on ? '♪' : '♪̸';
  btnMusic.classList.toggle('is-off', !on);
  btnMusic.dataset.tip = on ? 'Silenciar música (N)' : 'Activar música (N)';
  btnParty.dataset.tip = settings.hudParty ? 'Ocultar equipo (P)' : 'Mostrar equipo (P)';
  btnMusic.setAttribute('aria-pressed', String(!on));
  btnParty.classList.toggle('is-off', !settings.hudParty);
  btnParty.setAttribute('aria-pressed', String(!!settings.hudParty));
}

export function mountHud({ screen, game, openSettings, openMap, openJournal, openDex, openParty, openBag, toggleBike, openFlight, useRod, isRiding }: {
  screen: Element;
  game: () => boolean;
  openSettings: () => void;
  openMap: () => void;
  openJournal?: () => void;
  openDex?: () => void;
  openParty?: () => void;
  openBag?: () => void;
  toggleBike?: () => void;
  openFlight?: () => void;
  useRod?: () => void;
  isRiding?: () => boolean;
}) {
  isGame = game;
  ridingCheck = isRiding ?? (() => false);
  speed = h('div', { class: 'hud-speed', 'aria-hidden': 'true' }, h('b', { text: '▶▶' }), h('span', { text: 'x2' }));
  party = h('ol', { class: 'hud-party', 'aria-label': 'Equipo' });
  btnMusic = h('button', { type: 'button', class: 'hud-btn', 'aria-label': 'Música' });
  btnParty = h('button', { type: 'button', class: 'hud-btn', 'aria-label': 'Equipo' }, '▤');
  btnMenu = h('button', { type: 'button', class: 'hud-btn', 'data-tip': 'Menú y mochila (Enter)', 'aria-label': 'Menú' }, '☰');
  btnJournal = h('button', { type: 'button', class: 'hud-btn', 'data-tip': 'Diario de viaje (L)', 'aria-label': 'Diario de viaje', hidden: true }, '☷');
  btnBike = h('button', { type: 'button', class: 'hud-btn', 'data-tip': 'Bicicleta (B)', 'aria-label': 'Bicicleta', hidden: true }, '🚲');
  btnFly = h('button', { type: 'button', class: 'hud-btn', 'data-tip': 'Silbato del Hornero (H)', 'aria-label': 'Volar', hidden: true }, '🕊');
  btnRod = h('button', { type: 'button', class: 'hud-btn', 'data-tip': 'Caña de pescar (C)', 'aria-label': 'Pescar', hidden: true }, '🎣');
  btnMap = h('button', { type: 'button', class: 'hud-btn', 'data-tip': 'Mapa de Uruguay (T)', 'aria-label': 'Mapa', hidden: true }, '⌖');
  const btnSet = h('button', { type: 'button', class: 'hud-btn', 'data-tip': 'Ajustes (O)', 'aria-label': 'Ajustes' }, '⚙');
  savedEl = h('div', { class: 'hud-saved', 'aria-hidden': 'true', text: '' });
  el = h('div', { class: 'hud' }, h('div', { class: 'hud-tools' }, btnMenu, btnJournal, btnBike, btnFly, btnRod, btnMap, btnMusic, btnSet, btnParty), speed, party, savedEl);
  screen.append(el);

  const inWorld = () => isGame() && !input.busy && !document.querySelector('.bhud');
  const toggleMusic = () => setMusic(settings.music === 0);
  const toggleParty = () => { settings.hudParty = !settings.hudParty; saveSettings(); sig = ''; syncButtons(); };
  const settingsNow = () => { if (isGame() && !input.busy) openSettings(); };
  const journalNow = () => { if (inWorld() && state()?.flags.has_starter) openJournal?.(); };
  const bikeNow = () => { if (inWorld() && state()?.bag.bici) toggleBike?.(); };
  const flyNow = () => { if (inWorld() && state()?.bag.silbato) openFlight?.(); };
  const rodNow = () => { const S = state(); if (inWorld() && (S?.bag.cana_pescar || S?.bag.cana_buena || S?.bag.cana_super)) useRod?.(); };
  btnMusic.addEventListener('click', toggleMusic);
  btnParty.addEventListener('click', toggleParty);
  btnSet.addEventListener('click', settingsNow);
  const mapNow = () => { if (isGame() && !input.busy && state()?.bag.mapa_uruguay) openMap(); };
  btnJournal.addEventListener('click', journalNow);
  btnBike.addEventListener('click', bikeNow);
  btnFly.addEventListener('click', flyNow);
  btnRod.addEventListener('click', rodNow);
  btnMap.addEventListener('click', mapNow);
  btnMenu.addEventListener('click', () => { if (isGame() && !input.busy) input.press('start'); });
  // Don't steal focus from the game keys.
  for (const b of [btnMenu, btnJournal, btnBike, btnFly, btnRod, btnMap, btnMusic, btnParty, btnSet]) b.addEventListener('pointerdown', (e) => e.preventDefault());

  addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.code === 'KeyN') toggleMusic();
    else if (e.code === 'KeyP') toggleParty();
    else if (e.code === 'KeyO') settingsNow();
    else if (e.code === 'KeyT') mapNow();
    else if (e.code === 'KeyL') journalNow();
    else if (e.code === 'KeyB') bikeNow();
    else if (e.code === 'KeyH') flyNow();
    else if (e.code === 'KeyC') rodNow();
    else if (e.code === 'KeyU') { if (inWorld() && state()?.flags.dex) openDex?.(); }
    else if (e.code === 'KeyE') { if (inWorld() && state()?.party.length) openParty?.(); }
    else if (e.code === 'KeyI') { if (inWorld()) openBag?.(); }
  });
  syncButtons();
}

/** Called every frame; DOM is only touched when something changed. */
export function updateHud(now) {
  if (!el) return;
  const game = isGame();
  const inBattle = !!document.querySelector('.bhud');
  const visible = game && !inBattle;
  const SNow = state();
  const hasRod = !!(SNow?.bag.cana_pescar || SNow?.bag.cana_buena || SNow?.bag.cana_super);
  el.hidden = !game;
  btnJournal.hidden = !(visible && SNow?.flags.has_starter);
  btnBike.hidden = !(visible && SNow?.bag.bici);
  btnBike.classList.toggle('is-on', ridingCheck());
  btnFly.hidden = !(visible && SNow?.bag.silbato);
  btnRod.hidden = !(visible && hasRod);
  btnMap.hidden = !(game && SNow?.bag.mapa_uruguay);
  el.classList.toggle('in-battle', inBattle);
  el.classList.toggle('is-busy', input.busy && !inBattle);
  speed.classList.toggle('is-on', visible && input.held('run'));
  if (now < nextPoll) return;
  nextPoll = now + 250;
  const S = state();
  const show = visible && settings.hudParty && S?.party.length;
  party.hidden = !show;
  if (!show) return;
  const next = S.party.map((c) => `${c.species}${c.shiny ? '*' : ''}|${c.nickname ?? ''}|${c.level}|${c.hp}|${c.status ?? ''}`).join(';');
  if (next === sig) return;
  sig = next;
  party.replaceChildren(...S.party.map((c) => {
    const max = maxHp(c);
    const pct = Math.max(0, Math.min(1, c.hp / max));
    return h('li', { class: `hud-mon${c.hp <= 0 ? ' is-down' : ''}`, title: `${displayName(c)} Nv${c.level} · ${c.hp}/${max} PS` },
      h('img', { src: creatureIcon(c.species, !!c.shiny), alt: displayName(c), width: 32, height: 32 }),
      h('span', { class: 'hud-mon-lv', text: `Nv${c.level}` }),
      h('span', { class: `hud-bar${pct < 0.25 ? ' is-low' : pct < 0.5 ? ' is-mid' : ''}`, style: { '--hp': pct.toFixed(3) }, role: 'img', 'aria-label': `${c.hp} de ${max} PS` }));
  }));
}

/** Brief "saved" indicator after an autosave. */
let lastFlash = 0;
export function flashSaved() {
  if (!savedEl || Date.now() - lastFlash < 120000) return;
  lastFlash = Date.now();
  savedEl.classList.remove('is-on');
  void savedEl.offsetWidth;
  savedEl.classList.add('is-on');
}
