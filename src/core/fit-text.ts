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
const MIN_SCALE = 0.55;

function fit(el: HTMLElement) {
  el.style.fontSize = '';
  const box = el.clientWidth;
  if (!box || el.scrollWidth <= box) return;
  const size = parseFloat(getComputedStyle(el).fontSize);
  if (size > 0) el.style.fontSize = `${Math.max(size * MIN_SCALE, (size * box) / el.scrollWidth - 0.25).toFixed(2)}px`;
}

export function fitAll(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>(SELECTOR).forEach(fit);
}

export function mountFitText() {
  let queued = false;
  const run = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; fitAll(); });
  };
  new MutationObserver(run).observe(document.body, { childList: true, characterData: true, subtree: true });
  window.addEventListener('resize', run);
  document.fonts?.ready.then(run);
  run();
}
