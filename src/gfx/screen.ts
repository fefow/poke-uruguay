// The single game canvas (480x270 logical pixels), scaled with CSS.
export const W = 480;
export const H = 270;

let canvas, ctx;
let renderer = null;

export function mountScreen(el) {
  canvas = el;
  canvas.width = W;
  canvas.height = H;
  ctx = canvas.getContext('2d', { alpha: true });
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

export const getCtx = () => ctx;
export const setRenderer = (fn) => (renderer = fn);
export const getRenderer = () => renderer;

let after = null;
export const setAfterRender = (fn) => (after = fn);

export function render(t) {
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  if (renderer) renderer(ctx, t);
  if (after) after();
}

/** Pixel-snapped text helper for canvas overlays (title screen, credits). */
export function text(g, str, x, y, { color = '#fff', size = 8, align = 'left', shadow = '#000', font = '"Press Start 2P", ui-monospace, monospace' } = {}) {
  g.font = `${size}px ${font}`;
  g.textAlign = align;
  g.textBaseline = 'top';
  if (shadow) {
    g.fillStyle = shadow;
    g.fillText(str, Math.round(x) + 1, Math.round(y) + 1);
  }
  g.fillStyle = color;
  g.fillText(str, Math.round(x), Math.round(y));
}

const START_HOUR = 8 + Math.random() * 8;
const BOOT = typeof performance !== 'undefined' ? performance.now() : 0;
export const MS_PER_HOUR = 45000; // a full in-game day lasts 18 real minutes
/** In-game hour 0..24. */
let clockSource: (() => number | null) | null = null;
/** The calendar (src/game/calendar.ts) supplies the hour once a game is loaded. */
export const setClockSource = (fn) => (clockSource = fn);
export function skyHour(now = typeof performance !== 'undefined' ? performance.now() : 0) {
  const h = clockSource?.();
  if (h != null) return h;
  return (START_HOUR + (now - BOOT) / MS_PER_HOUR) % 24;
}

export const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Time-of-day tint from the in-game clock (smooth transitions across dawn, dusk and night). */
export function dayTint(hr = skyHour()) {
  const night = (1 - smoothstep(5.0, 7.6, hr)) + smoothstep(18.6, 21.0, hr);
  const dawn = smoothstep(5.2, 6.6, hr) * (1 - smoothstep(6.6, 8.4, hr));
  const dusk = smoothstep(17.0, 18.6, hr) * (1 - smoothstep(18.6, 20.5, hr));
  const warm = Math.max(dawn, dusk);
  if (night <= 0.02 && warm <= 0.02) return null;
  const r = Math.round(255 * warm * 0.85 + 20 * night);
  const g = Math.round((135 * dusk + 170 * dawn) * (1 - night * 0.7) + 30 * night);
  const b = Math.round(45 * warm + 90 * night);
  const a = Math.min(0.34, night * 0.32 + dusk * 0.14 + dawn * 0.12);
  return `rgba(${r},${g},${b},${a.toFixed(3)})`;
}
