// The single game canvas, scaled with CSS. W x H (480x270) is the safe area in the middle of the window, where
// every scene and the 1920x1080 UI are laid out; the canvas itself is FW x FH and fills the whole window, so on
// wider or taller windows the world shows more around the safe area (no black bars).
export const W = 480;
export const H = 270;
/** Full canvas size in logical pixels (>= W x H) and where the safe area starts inside it. */
export let FW = W;
export let FH = H;
export let OX = 0;
export let OY = 0;
let viewRev = 0;
/** Changes every time the canvas size changes (3D and WebGL layers resize when it does). */
export const viewRevision = () => viewRev;

let canvas, ctx;
let renderer = null;

export function mountScreen(el) {
  canvas = el;
  canvas.width = FW;
  canvas.height = FH;
  ctx = canvas.getContext('2d', { alpha: true });
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

/** Resize the canvas to fill the window (fw x fh logical pixels, both even so the safe area stays on whole pixels). */
export function setViewSize(fw: number, fh: number) {
  fw = Math.max(W, Math.ceil(fw / 2) * 2);
  fh = Math.max(H, Math.ceil(fh / 2) * 2);
  if (fw === FW && fh === FH) return;
  FW = fw; FH = fh;
  OX = (FW - W) / 2; OY = (FH - H) / 2;
  viewRev++;
  if (canvas) {
    canvas.width = FW;
    canvas.height = FH;
    ctx.imageSmoothingEnabled = false;
  }
}

/** Vertical field of view (degrees) that keeps the safe area framed as `base` frames 480x270, showing more around it. */
export const fullFov = (base: number) => (2 * Math.atan(Math.tan((base * Math.PI) / 360) * (FH / H)) * 180) / Math.PI;

export const getCtx = () => ctx;
export const setRenderer = (fn) => (renderer = fn);
/** Mark a renderer that draws the whole FW x FH canvas itself (no translate to the safe area). */
export const fullView = <F extends Function>(fn: F): F => { (fn as any).fullView = true; return fn; };
export const getRenderer = () => renderer;

let after = null;
export const setAfterRender = (fn) => (after = fn);

export function render(t) {
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (renderer) {
    // full-view renderers (the overworld) draw the whole canvas; the rest draw the 480x270 safe area in the middle
    if (!renderer.fullView && (OX || OY)) {
      ctx.clearRect(0, 0, FW, FH);
      ctx.save();
      ctx.translate(OX, OY);
      ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip(); // art drawn past 480x270 stays hidden, as before
      renderer(ctx, t);
      ctx.restore();
    } else renderer(ctx, t);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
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
