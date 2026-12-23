// Names never wrap or get cut: when a name is wider than its box, its font shrinks until the whole word fits.
const SELECTOR = [
  '.bhud-name',
  '.party-name > span:first-child',
  '.hud-team-name > span:first-child',
  '.hud-name',
  '.mn-name',
  '.mv-name',
  'li > span.name',
].join(',');
const MIN_SCALE = 0.6;

/** Shrinks the font until the name fits; if it still does not, wraps at the spaces; last resort shrinks to the longest word. */
export function fitEl(el: HTMLElement) {
  el.style.fontSize = '';
  el.style.whiteSpace = '';
  el.style.overflow = '';
  const box = el.clientWidth;
  if (!box || el.scrollWidth <= box) return;
  const size = parseFloat(getComputedStyle(el).fontSize);
  if (!(size > 0)) return;
  const shrunk = Math.max(size * MIN_SCALE, (size * box) / el.scrollWidth - 0.25);
  el.style.fontSize = `${shrunk.toFixed(2)}px`;
  if (el.scrollWidth <= box) return;
  // still too wide: break the line at the spaces (the card grows in height instead of cutting the name)
  el.style.whiteSpace = 'normal';
  el.style.overflow = 'visible';
  // text width is not exactly linear in font size (hinting, rounding): repeat until it fits
  let cur = shrunk;
  for (let i = 0; i < 8 && el.scrollWidth > box && cur > size * 0.25; i++) {
    cur = Math.max(size * 0.25, (cur * box) / el.scrollWidth - 0.25);
    el.style.fontSize = `${cur.toFixed(2)}px`;
  }
}

export function fitAll(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>(SELECTOR).forEach(fitEl);
}

export function mountFitText() {
  let queued = false;
  const run = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; fitAll(); });
  };
  // MutationObserver callbacks run before the next paint: a re-rendered name is fitted before it is ever drawn (no flicker)
  new MutationObserver(() => fitAll()).observe(document.body, { childList: true, characterData: true, subtree: true });
  window.addEventListener('resize', run);
  document.fonts?.ready.then(run);
  run();
}
