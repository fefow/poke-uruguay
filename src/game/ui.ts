// DOM overlay UI: dialog box with typewriter, choice lists, panels, toasts.
// All text goes through textContent (no innerHTML with dynamic strings).
import { h, wait } from '../core/util.ts';
import { TEXT_OVERRIDES } from '../data/text-overrides.js';
import { input } from '../core/input.ts';
import { sfx } from '../core/audio.ts';
import { settings, state } from './state.ts';
import { charSprite } from '../gfx/characters.ts';
import { isTouch } from '../core/touchpad.ts';

// Speaker looks so each voice gets its own face and tint in the dialog box.
const FACES = {
  'Maestro Tabárez': 'prof', Madre: 'mom', Enfermera: 'nurse', Comerciante: 'clerk', Dueño: 'clerk', Vendedor: 'vendedor', Boletero: 'boletero', Guardaparque: 'guardaparque', Intendente: 'intendente', 'Director Etchebarne': 'director_radio', Policía: 'cop',
  Marinero: 'sailor', Surfista: 'turista', Abuelo: 'oldman', Vecina: 'girl', Vecino: 'oldman', Hermana: 'girl',
  Sofía: 'leader_ute', Lucía: 'leader_ose', 'Juan A. Lavalleja': 'leader_lavalleja', Candelaria: 'leader_ancap',
  Elena: 'leader_inc', Marta: 'leader_correo', 'Juan M. Boiso Lanza': 'leader_boiso', Tomás: 'leader_inavi', Ramón: 'leader_mgap', Mariela: 'leader_defensa', 'Horacio Quiroga': 'leader_quiroga', Zoraida: 'leader_dark', Capitán: 'ferry_captain',
  Biólogo: 'biologo', Almada: 'biologo', 'Recluta Olivera': 'grunt', Olivera: 'grunt', 'Ciclista veterano': 'ciclista', Farero: 'keeper', 'Dr. Díaz': 'calima', Bruma: 'bruma', Brumario: 'brumario',
  Garúa: 'garua', Obdulio: 'champion', Estela: 'elite1', Teófilo: 'elite2', Dolores: 'elite3', Federico: 'elite4',
};
// Fixed tints for the main voices; any other speaker gets a stable hue from its name.
const TINTS = { '{player}': 205, '{rival}': 25, 'Maestro Tabárez': 150, Madre: 340 };

function speaker(name) {
  const s = state();
  const raw = name;
  const look = raw === '{player}' ? s?.player.look : raw === '{rival}' ? 'rival' : FACES[raw];
  let hue = TINTS[raw];
  if (hue == null) { let n = 0; for (const ch of raw) n = (n * 31 + ch.charCodeAt(0)) % 360; hue = n; }
  return { look, hue };
}


let root;
let dialog, dialogText, dialogName, dialogArrow, dialogFace;

export function mountUI(el) {
  root = el;
  dialogName = h('div', { class: 'dialog-name', hidden: true });
  dialogText = h('p', { class: 'dialog-text' });
  dialogArrow = h('span', { class: 'dialog-arrow', 'aria-hidden': 'true', text: '▼' });
  dialogFace = h('canvas', { class: 'dialog-face', width: 16, height: 17, hidden: true, 'aria-hidden': 'true' });
  dialog = h('div', { class: 'dialog', hidden: true, role: 'status', 'aria-live': 'polite' }, dialogFace, dialogName, dialogText, dialogArrow);
  root.append(dialog);
  // phones: tapping the text box moves the text on, like Z (not while a choice list is waiting under it)
  dialog.addEventListener('pointerdown', (e) => {
    if (root.querySelector('.menu, .panel')) return;
    e.preventDefault();
    input.press('a');
  });
}

// Phones: the first menus carry a small "tap an option" label, so it is clear the list itself is touchable.
let touchHints = 0;
try { touchHints = Number(localStorage.getItem('pk_touchHints')) || 0; } catch { /* private mode */ }
const TOUCH_HINT_TIMES = 12;

export const uiRoot = () => root;

/** Replace {player}/{rival} tokens. */
export function fmt(text) {
  const s = state();
  return String(text)
    .replaceAll('{player}', s?.player.name ?? 'Jugador')
    .replaceAll('{rival}', s?.rivalName ?? 'Facu');
}

const SPEEDS = { 1: 38, 2: 18, 3: 4 };

// The world can swap single lines before they are shown (lines that only make sense by day, said outdoors at night).
let lineFilter = (line: string) => line;
export function setLineFilter(f: (line: string) => string) { lineFilter = f; }

/**
 * Show text in the dialog box. Waits for A/B unless opts.auto (ms) is set.
 * opts.keep leaves the box open (used before a choice).
 */
export async function say(text, opts: { battle?: boolean; keep?: boolean; [k: string]: any } = {}) {
  const lines = Array.isArray(text) ? text : [text];
  for (let li = 0; li < lines.length; li++) {
    const line = lineFilter(lines[li]);
    const msg = fmt(TEXT_OVERRIDES[line] ?? line);
    dialog.hidden = false;
    dialog.classList.toggle('is-battle', !!opts.battle);
    dialogName.hidden = !opts.name;
    dialogName.textContent = opts.name ? fmt(opts.name) : '';
    const who = opts.name ? speaker(opts.name) : null;
    dialog.classList.toggle('has-face', !!who?.look);
    dialog.style.setProperty('--who', who ? `oklch(0.52 0.13 ${who.hue})` : '');
    dialog.style.setProperty('--who-bg', who ? `oklch(0.97 0.025 ${who.hue})` : '');
    dialogFace.hidden = !who?.look;
    if (who?.look) {
      const g = dialogFace.getContext('2d');
      g.clearRect(0, 0, 16, 17);
      g.drawImage(charSprite(who.look, 'down', 0), 0, 0);
    }
    dialogArrow.hidden = true;
    dialogText.textContent = '';
    let done = false;
    let skip = false;
    const pop = input.push((a) => {
      if (a === 'a' || a === 'b') skip = true;
    });
    const delay = (SPEEDS[settings.textSpeed] ?? 18) / (input.held('run') ? 2 : 1);
    for (let i = 0; i < msg.length && !skip; i++) {
      dialogText.textContent = msg.slice(0, i + 1);
      await wait(delay);
    }
    dialogText.textContent = msg;
    pop();
    const last = li === lines.length - 1;
    if (opts.auto && !(opts.keep && last)) {
      // Advance on A/B or after a pause, whichever comes first.
      await new Promise<void>((res) => {
        const timer = setTimeout(() => { popAuto(); res(); }, (opts as any).auto / (input.held('run') ? 2 : 1));
        const popAuto = input.push((a) => {
          if (a === 'a' || a === 'b') { clearTimeout(timer); popAuto(); res(); }
        });
      });
      done = true;
    }
    if (!done && !(opts.keep && last)) {
      dialogArrow.hidden = false;
      await input.waitFor(['a', 'b']);
      sfx('select');
    }
  }
  if (!opts.keep) closeDialog();
}

export function closeDialog() {
  if (dialog) dialog.hidden = true;
}

/**
 * Vertical choice list. Returns chosen index, or -1 when cancelled with B.
 * options: array of strings or {label, disabled, hint}
 */
export function choose(options, { cancel = true, cls = '', title = null, start = 0, onMove = null, cols = 1, hint = '' } = {}) {
  return new Promise<any>((resolve) => {
    const opts = options.map((o) => (typeof o === 'string' ? { label: o } : o));
    let idx = Math.min(start, opts.length - 1);
    const touch = isTouch();
    // With a detail view (moves), the first tap on a phone only selects, so its detail can be read; a second tap uses it.
    const tap = (i) => {
      if (touch && onMove && i !== idx) { idx = i; sfx('select'); render(); return; }
      idx = i; render(); pick();
    };
    const items = opts.map((o, i) =>
      h('li', { class: [o.disabled ? 'is-disabled' : '', o.cls ?? ''].join(' ').trim(), role: 'option', onclick: () => tap(i) },
        o.icon ? h('img', { class: 'item-icon', src: o.icon, alt: '' }) : null,
        o.content ?? h('span', { class: 'label', text: fmt(o.label) }),
        o.content ? null : o.hint ? h('span', { class: 'hint', text: o.hint }) : null),
    );
    const list = h('ul', { class: 'menu-list', role: 'listbox' }, items);
    // blinking arrows at the edges when more options are hidden above or below (the list scrolls inside the box)
    const upArrow = h('div', { class: 'menu-more menu-more-up', 'aria-hidden': 'true' });
    const downArrow = h('div', { class: 'menu-more menu-more-down', 'aria-hidden': 'true' });
    const box = h('div', { class: `menu ${cls}` }, upArrow, title ? h('div', { class: 'menu-title', text: fmt(title) }) : null, list, downArrow);
    root.append(box);
    const arrows = () => {
      upArrow.classList.toggle('is-on', box.scrollTop > 2);
      downArrow.classList.toggle('is-on', box.scrollTop + box.clientHeight < box.scrollHeight - 2);
    };
    box.addEventListener('scroll', arrows, { passive: true });
    // Phones: a strip just outside the box with "Volver" (the X button hides while a list is open, it would cover it)
    // and, the first times, a label saying the options are touchable.
    let bar = null;
    if (touch) {
      const label = hint || (touchHints < TOUCH_HINT_TIMES ? 'Tocá una opción' : '');
      if (label && !hint) { touchHints++; try { localStorage.setItem('pk_touchHints', String(touchHints)); } catch { /* ignore */ } }
      const back = cancel ? h('button', { type: 'button', class: 'menu-back', text: '‹ Volver' }) : null;
      back?.addEventListener('click', () => { sfx('cancel'); finish(-1); });
      if (back || label) {
        bar = h('div', { class: 'menu-touchbar' }, back, label ? h('span', { class: 'menu-touch-hint' }, h('i', { class: 'tap-dot', 'aria-hidden': 'true' }), h('span', { text: label })) : null);
        root.append(bar);
        // sits on top of the box, or under it when the box touches the top of the screen;
        // when neither fits, the box gets shorter (its list scrolls) so "Volver" always stays on screen
        const place = () => {
          if (!bar.isConnected) return;
          const above = box.offsetTop - bar.offsetHeight - 6;
          const room = (root.clientHeight || innerHeight) - bar.offsetHeight - 12;
          if (above < 0 && box.offsetTop + box.offsetHeight > room) {
            box.style.maxHeight = `${Math.max(80, room - box.offsetTop)}px`;
            items[idx]?.scrollIntoView({ block: 'nearest' });
          }
          bar.style.left = `${box.offsetLeft}px`;
          bar.style.minWidth = `${box.offsetWidth}px`;
          bar.style.top = `${above >= 0 ? above : box.offsetTop + box.offsetHeight + 6}px`;
        };
        place();
        requestAnimationFrame(() => { place(); arrows(); });
      }
    }
    const render = () => {
      items.forEach((li, i) => li.classList.toggle('is-active', i === idx));
      items[idx]?.scrollIntoView({ block: 'nearest' });
      arrows();
      onMove?.(idx);
    };
    let closed = false;
    const finish = (v) => {
      if (closed) return;
      closed = true;
      pop();
      box.remove();
      bar?.remove();
      resolve(v);
    };
    const pick = () => {
      if (opts[idx].disabled) return sfx('bump');
      sfx('confirm');
      finish(idx);
    };
    const pop = input.push((a) => {
      const n = opts.length;
      if (a === 'up') { idx = (idx - cols + n) % n; sfx('select'); render(); }
      else if (a === 'down') { idx = (idx + cols) % n; sfx('select'); render(); }
      else if (cols > 1 && a === 'left') { idx = (idx - 1 + n) % n; sfx('select'); render(); }
      else if (cols > 1 && a === 'right') { idx = (idx + 1) % n; sfx('select'); render(); }
      else if (a === 'a') pick();
      else if ((a === 'b' || a === 'start') && cancel) { sfx('cancel'); finish(-1); }
    });
    render();
  });
}

export async function ask(question, opts: { [k: string]: any } = {}) {
  await say(question, { ...opts, keep: true });
  const r = await choose(['Sí', 'No'], { cls: 'menu-yesno', cancel: true });
  closeDialog();
  return r === 0;
}

export function toast(text, ms = 1800) {
  const t = h('div', { class: 'toast', role: 'status', text: fmt(text) });
  root.append(t);
  setTimeout(() => t.remove(), ms);
}

/**
 * Full-screen panel. build(panel, close) fills it and returns an input handler.
 * Resolves with whatever close(value) passes.
 */
export function panel(cls, build): Promise<any> {
  return new Promise<any>((resolve) => {
    const el = h('section', { class: `panel ${cls}` });
    root.append(el);
    // Phones, where the on-screen pad is hidden (title, login, save slots): a "Volver" button stands in for X
    if (isTouch()) {
      const back = h('button', { type: 'button', class: 'panel-back', text: '‹ Volver' });
      back.addEventListener('click', () => input.press('b'));
      el.append(back);
    }
    let pop = () => {};
    const close = (v?: any) => {
      pop();
      el.remove();
      resolve(v);
    };
    const handler = build(el, close);
    if (handler) pop = input.push(handler);
  });
}

/** Name entry using a real <input> so mobile keyboards work. */
export function textInput(label, value = '', placeholder = '', { maxlength = 10, type = 'text', autocomplete = 'off' }: { maxlength?: number; type?: string; autocomplete?: string } = {}) {
  return new Promise<string>((resolve) => {
    const field = h('input', { id: 'name-input', class: 'text-input', type, maxlength: String(maxlength), autocomplete, spellcheck: 'false', autocapitalize: 'off', value, placeholder });
    const ok = h('button', { class: 'btn', type: 'button', text: 'Listo' });
    // A <div>, not a <form>: sandboxed iframes block form submission entirely.
    const form = h('div', { class: 'panel panel-name' },
      h('label', { for: 'name-input', class: 'menu-title', text: label }), field, ok);
    const pop = input.push(() => {});
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      pop();
      form.remove();
      resolve(field.value);
    };
    ok.addEventListener('click', finish);
    field.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); finish(); } });
    root.append(form);
    setTimeout(() => field.focus(), 50);
  });
}

export async function fadeOut(ms = 250) {
  root.parentElement.classList.add('is-faded');
  await wait(ms);
}
export async function fadeIn(ms = 250) {
  root.parentElement.classList.remove('is-faded');
  await wait(ms);
}

export function hpColor(ratio) {
  return ratio > 0.5 ? 'var(--hp-good)' : ratio > 0.2 ? 'var(--hp-mid)' : 'var(--hp-low)';
}
