// Lighting and ambience layered over the pixel art: soft shadows, vignette,
// drifting motes, a lit backdrop for small interiors and multiply-style
// time-of-day grading. Everything is pre-rendered or a handful of draw calls.
// Everything here covers the whole canvas (FW x FH), which fills the window around the 480x270 safe area.
import { FW as W, FH as H, skyHour, smoothstep } from './screen.ts';
export { skyHour };

let vignetteCanvas;
function vignetteImg() {
  if (vignetteCanvas && vignetteCanvas.width === W && vignetteCanvas.height === H) return vignetteCanvas;
  vignetteCanvas ??= document.createElement('canvas');
  vignetteCanvas.width = W;
  vignetteCanvas.height = H;
  const g = vignetteCanvas.getContext('2d');
  const grd = g.createRadialGradient(W / 2, H / 2, H * 0.38, W / 2, H / 2, H * 0.95);
  grd.addColorStop(0, 'rgba(8,6,24,0)');
  grd.addColorStop(1, 'rgba(8,6,24,0.55)');
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  return vignetteCanvas;
}

export function vignette(g, strength = 1) {
  g.save();
  g.globalAlpha = strength;
  g.drawImage(vignetteImg(), 0, 0);
  g.restore();
}

/** Soft contact shadow under a character or object. */
export function shadow(g, cx, cy, rx = 6, ry = 2.5, a = 0.28) {
  g.fillStyle = `rgba(10,8,30,${a})`;
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, 7);
  g.fill();
}

/** Dark gradient backdrop (used when the map is smaller than the screen). */
let bgCanvas;
export function backdrop(g) {
  if (!bgCanvas || bgCanvas.width !== W || bgCanvas.height !== H) {
    bgCanvas ??= document.createElement('canvas');
    bgCanvas.width = W;
    bgCanvas.height = H;
    const b = bgCanvas.getContext('2d');
    const grd = b.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#1b1a3a');
    grd.addColorStop(1, '#0d0c1e');
    b.fillStyle = grd;
    b.fillRect(0, 0, W, H);
    b.fillStyle = 'rgba(255,255,255,0.025)';
    for (let y = 0; y < H; y += 8) for (let x = (y / 8) % 2 ? 8 : 0; x < W; x += 16) b.fillRect(x, y, 8, 8);
  }
  g.drawImage(bgCanvas, 0, 0);
}

/** Drop shadow around the visible map rectangle when it floats on the backdrop. */
export function mapGlow(g, x, y, w, h) {
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.65)';
  g.shadowBlur = 14;
  g.fillStyle = '#000';
  g.fillRect(x, y, w, h);
  g.restore();
}

/** Slow drifting light motes (pollen, dust, fireflies at night). */
const MOTES = Array.from({ length: 22 }, (_, i) => ({ x: (i * 97) % W, y: (i * 53) % H, s: 0.4 + ((i * 7) % 5) / 6, p: i * 1.7 }));
export function motes(g, t, { night = false } = {}) {
  g.save();
  for (const m of MOTES) {
    const x = (m.x + t * 0.006 * m.s * 6 + Math.sin(t / 1400 + m.p) * 6) % W;
    const y = (m.y - t * 0.003 * m.s * 6 + Math.cos(t / 1700 + m.p) * 4 + H * 4) % H;
    const tw = 0.35 + 0.35 * Math.sin(t / 500 + m.p);
    g.fillStyle = night ? `rgba(200,255,140,${tw})` : `rgba(255,248,200,${tw * 0.55})`;
    g.fillRect(Math.round(x), Math.round(y), 1, 1);
    if (night) { g.fillStyle = `rgba(200,255,140,${tw * 0.25})`; g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3); }
  }
  g.restore();
}

// ---- Sky: an in-game clock and random weather (independent of the player's computer clock) ----
const SESSION = Math.floor(Math.random() * 1e9);
export type Weather = 'clear' | 'rain' | 'storm' | 'fog';
const FIXED = new Set(['clear', 'rain', 'storm', 'fog']);
let fogShare = 16;
/** PP fog left in the country (Medidor de Niebla, 0..100): fog weather goes from 4 % of the slots when the air is clean to 24 % at full toxicity. */
export function setFogLevel(pct: number) { fogShare = 4 + Math.round(Math.max(0, Math.min(100, pct)) / 5); }
/** Weather of a zone: fixed when the map editor set one, otherwise random per map and per 4-minute slot (18% rain, 6% storm, 4-24% fog depending on the PP fog left, the rest clear). */
export function weatherAt(mapId: string, fixed?: string | null, now = Date.now()): Weather {
  if (fixed && FIXED.has(fixed)) return fixed as Weather;
  const slot = Math.floor(now / 240000);
  let h = 2166136261;
  for (const c of `${SESSION}|${mapId}|${slot}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const r = (h >>> 0) % 100;
  return r < 18 ? 'rain' : r < 24 ? 'storm' : r < 24 + fogShare ? 'fog' : 'clear';
}

/** Storm: a rare white flash with a short rumble tint. */
export function lightning(g, t) {
  const k = Math.floor(t / 1000), ph = (t % 1000) / 1000;
  let h = k * 2654435761 >>> 0;
  if ((h % 100) < 28 && ph < 0.16) {
    g.fillStyle = `rgba(235,240,255,${(ph < 0.06 ? 0.55 : 0.25) * (1 - ph * 3)})`;
    g.fillRect(0, 0, W, H);
  }
}

const DROPS = Array.from({ length: 130 }, (_, i) => ({ x: (i * 53) % W, y: (i * 89) % H, s: 0.8 + ((i * 7) % 5) / 8, l: 5 + (i % 4) }));
/** Rain & pampero gusts: slanted streaks falling at different speeds, a cool tint and splashes. */
export function rain(g, t, storm = false) {
  g.save();
  g.fillStyle = storm ? 'rgba(20,34,76,0.28)' : 'rgba(40,60,110,0.2)';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = storm ? 'rgba(220,235,255,0.85)' : 'rgba(210,228,255,0.75)';
  g.lineWidth = 1;
  g.beginPath();
  const slant = storm ? 2 : 1;
  for (const d of DROPS) {
    const y = (d.y + t * (storm ? 0.42 : 0.32) * d.s) % (H + 8) - 4;
    const x = (((d.x - t * (storm ? 0.14 : 0.08) * d.s) % W) + W) % W;
    g.moveTo(Math.round(x), Math.round(y));
    g.lineTo(Math.round(x) - slant, Math.round(y) + d.l);
  }
  g.stroke();
  g.fillStyle = 'rgba(220,235,255,0.5)';
  for (let i = 0; i < (storm ? 10 : 6); i++) {
    const ph = (t / 260 + i * 1.3) % 3;
    if (ph > 1) continue;
    const x = (i * 131 + Math.floor(t / 780) * 37) % W, y = (i * 71 + Math.floor(t / 780) * 53) % H;
    g.fillRect(x - Math.round(ph * 2), y, 1, 1); g.fillRect(x + Math.round(ph * 2), y, 1, 1);
  }
  if (storm) {
    g.strokeStyle = 'rgba(200,220,255,0.28)';
    for (let i = 0; i < 4; i++) {
      const gx = ((W + 60) - ((t * 0.24 + i * 97) % (W + 120)));
      const gy = 26 + ((i * 53) % (H - 48));
      g.beginPath();
      g.moveTo(Math.round(gx), gy);
      g.lineTo(Math.round(gx) + 22, gy + 3);
      g.stroke();
    }
  }
  g.restore();
}

/** Time-of-day grading with multiply (richer than a flat alpha wash) plus a warm/cool lift. */
export function grade(g, hr = skyHour()) {
  const night = (1 - smoothstep(5.0, 7.6, hr)) + smoothstep(18.6, 21.0, hr);
  const dawn = smoothstep(5.2, 6.6, hr) * (1 - smoothstep(6.6, 8.4, hr));
  const dusk = smoothstep(17.0, 18.6, hr) * (1 - smoothstep(18.6, 20.5, hr));
  if (night <= 0.02 && dawn <= 0.02 && dusk <= 0.02) return false;
  const mr = Math.round(255 - 132 * night - 15 * dusk - 11 * dawn);
  const mg = Math.round(255 - 121 * night - 71 * dusk - 43 * dawn);
  const mb = Math.round(255 - 55 * night - 111 * dusk - 63 * dawn);
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = `rgb(${mr},${mg},${mb})`;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  const lr = Math.round(255 * Math.max(dawn, dusk) * (1 - night) + 30 * night);
  const lg = Math.round((110 * dusk + 170 * dawn) * (1 - night) + 40 * night);
  const lb = Math.round((40 * dusk + 120 * dawn) * (1 - night) + 120 * night);
  const la = Math.min(0.14, night * 0.12 + dusk * 0.10 + dawn * 0.08);
  g.fillStyle = `rgba(${lr},${lg},${lb},${la.toFixed(3)})`;
  g.fillRect(0, 0, W, H);
  g.restore();
  return night >= 0.65;
}
