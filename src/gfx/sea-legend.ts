// A sea legend (Ballenaplata) seen on the map: it never floats on top of the water. The water line crosses its body:
// above it the creature as usual, below it only a dithered, sea-tinted shadow of the rest (seen through the water),
// with foam along the line, rings spreading out, a splash while it comes up and, once up, a spout now and then.
// One canvas, drawn the same way by the 2D map and by the 3D view (as a board), so both look alike.
import { creatureSprite, SPRITE } from './creatures.ts';

export const SEA_W = 128, SEA_H = 96;
/** Row of the canvas where the sea surface is. */
export const SEA_WL = 62;
const OX = (SEA_W - SPRITE) / 2;

type Bounds = { top: number; bottom: number; left: number; right: number };
const boundsCache = new Map<string, Bounds>();
const tintCache = new Map<string, HTMLCanvasElement>();
let checker: HTMLCanvasElement | null = null;
let layer: HTMLCanvasElement | null = null;
const outs = new Map<string, HTMLCanvasElement>();

function boundsOf(species: string, spr: HTMLCanvasElement): Bounds {
  let b = boundsCache.get(species);
  if (b) return b;
  const d = spr.getContext('2d')!.getImageData(0, 0, spr.width, spr.height).data;
  b = { top: spr.height, bottom: 0, left: spr.width, right: 0 };
  for (let y = 0; y < spr.height; y++) for (let x = 0; x < spr.width; x++) {
    if (d[(y * spr.width + x) * 4 + 3] < 128) continue;
    b.top = Math.min(b.top, y); b.bottom = Math.max(b.bottom, y);
    b.left = Math.min(b.left, x); b.right = Math.max(b.right, x);
  }
  if (b.bottom < b.top) b = { top: 20, bottom: SPRITE - 4, left: 10, right: SPRITE - 10 };
  boundsCache.set(species, b);
  return b;
}

/** The creature as it looks under the water: its own shape in the deep blue of the sea. */
function tinted(species: string, spr: HTMLCanvasElement) {
  let c = tintCache.get(species);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = spr.width; c.height = spr.height;
  const g = c.getContext('2d')!;
  g.drawImage(spr, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(18,64,112,0.78)';
  g.fillRect(0, 0, c.width, c.height);
  tintCache.set(species, c);
  return c;
}

function checkerMask() {
  if (checker) return checker;
  checker = document.createElement('canvas');
  checker.width = SEA_W; checker.height = SEA_H;
  const g = checker.getContext('2d')!;
  g.fillStyle = '#000';
  for (let y = 0; y < SEA_H; y++) for (let x = (y & 1); x < SEA_W; x += 2) g.fillRect(x, y, 1, 1);
  return checker;
}

const ease = (k: number) => 1 - (1 - k) ** 3;
const px = (g: CanvasRenderingContext2D, x: number, y: number, col: string, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };

/**
 * The sea legend at `rise` (0 = still under the water, 1 = surfaced) at time `t` (ms). `slot` keeps one canvas per
 * user (the 2D map and the 3D board each redraw their own every frame).
 */
export function seaLegendCanvas(species: string, rise: number, t: number, slot = '2d'): HTMLCanvasElement {
  let out = outs.get(slot);
  if (!out) { out = document.createElement('canvas'); out.width = SEA_W; out.height = SEA_H; outs.set(slot, out); }
  layer ??= Object.assign(document.createElement('canvas'), { width: SEA_W, height: SEA_H });
  const g = out.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, SEA_W, SEA_H);
  const spr = creatureSprite(species);
  const b = boundsOf(species, spr);
  const bh = b.bottom - b.top + 1;
  const k = ease(Math.max(0, Math.min(1, rise)));
  // under: the top of the body just below the line; up: a bit more than half of the body above it
  const yUnder = SEA_WL + 6 - b.top, yUp = SEA_WL + Math.round(bh * 0.38) - b.bottom;
  const bob = rise >= 1 ? Math.round(Math.sin(t / 650) * 1.4) : 0;
  const oy = Math.round(yUnder + (yUp - yUnder) * k) + bob;
  const cx = OX + (b.left + b.right) / 2;
  const half = (b.right - b.left) / 2;
  // what stays under the water: a dithered sea-blue shadow that fades with depth
  const lg = layer.getContext('2d')!;
  lg.clearRect(0, 0, SEA_W, SEA_H);
  lg.drawImage(tinted(species, spr), OX, oy);
  lg.globalCompositeOperation = 'destination-in';
  lg.drawImage(checkerMask(), 0, 0);
  lg.globalCompositeOperation = 'source-over';
  g.save();
  g.beginPath(); g.rect(0, SEA_WL + 1, SEA_W, 22); g.clip();
  g.drawImage(layer, 0, 0);
  g.restore();
  // the body above the water
  g.save();
  g.beginPath(); g.rect(0, 0, SEA_W, SEA_WL + 1); g.clip();
  g.drawImage(spr, OX, oy);
  g.restore();
  const above = Math.max(0, SEA_WL - (oy + b.top)); // rows of body over the line
  if (above > 0 || rise > 0.05) {
    // the water line: a dark seam with broken foam on both sides of it, wider than the body
    const w = half * (0.75 + 0.25 * Math.min(1, above / 10)) + 4;
    for (let x = Math.round(cx - w); x <= Math.round(cx + w); x++) {
      px(g, x, SEA_WL + 1, '#164a78');
      const n = Math.sin(x * 1.7 + t / 140) + Math.sin(x * 0.6 - t / 230);
      if (n > -0.3) px(g, x, SEA_WL, '#f2fbff');
      if (n > 0.6) px(g, x, SEA_WL - 1, '#cfeeff');
      if (n < 0.2 && n > -0.9) px(g, x, SEA_WL + 2, '#bfe6ff');
    }
    // wake curls at the ends
    for (const s of [-1, 1]) {
      const ex = cx + s * (w + 2);
      px(g, ex, SEA_WL, '#e6f6ff', 2, 1); px(g, ex + s * 2, SEA_WL + 1, '#bfe6ff', 2, 1);
    }
  }
  // rings spreading out from the body (dotted, so they stay crisp pixels)
  for (let r = 0; r < 2; r++) {
    const ph = ((t / 1500) + r * 0.5) % 1;
    const rx = half + 6 + ph * 40, ry = 3 + ph * 10;
    const dots = 64;
    for (let i = 0; i < dots; i++) {
      if ((i + r) % 3 === 0 || ((i * 7 + r * 13) % 10) / 10 < ph * 0.9) continue;
      const a = (i / dots) * Math.PI * 2;
      const y = SEA_WL + 2 + Math.sin(a) * ry;
      if (y < SEA_WL - 1) continue;
      px(g, cx + Math.cos(a) * rx, y, ph < 0.5 ? '#e8f7ff' : '#9fd2f2');
    }
  }
  // the splash while it breaks the surface
  if (rise > 0.08 && rise < 1.15) {
    const s = Math.min(1, (rise - 0.08) / 1.07);
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      const vx = side * (6 + ((i * 37) % 23)), vy = 34 + ((i * 53) % 18);
      const tt = (s * 1.6 + (i % 5) * 0.08) % 1.4;
      const x = cx + side * half * 0.6 + vx * tt, y = SEA_WL - vy * tt + 60 * tt * tt;
      if (y > SEA_WL + 1) continue;
      px(g, x, y, i % 3 ? '#ffffff' : '#a8dcff', 2, 2);
    }
  }
  // the spout, once it is up: a column of spray every few seconds
  if (rise >= 1) {
    const ph = (t % 5200) / 1300;
    if (ph < 1) {
      const top = oy + b.top;
      const hx = cx - half * 0.15;
      const hgt = 26 * Math.sin(ph * Math.PI);
      for (let y = 0; y < hgt; y++) {
        const spread = 1 + (y / 26) * 3;
        for (let d = -spread; d <= spread; d += 1) {
          if ((y + Math.round(d) + Math.floor(t / 80)) % 3 === 0) continue;
          px(g, hx + d + Math.sin(y * 0.7 + t / 90), top - 2 - y, y > hgt - 5 ? '#ffffff' : '#cdeeff');
        }
      }
    }
  }
  return out;
}
