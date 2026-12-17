// Dedicated flight animation for the legendary Cardenal Azul (species pamperon), used by the title screen and
// the intro. Seen from the side, facing left, flapping: every frame is drawn from scratch with the wings at a
// different point of the beat. Colours come from its PixelLab Dex sprite (deep blues, dark mask, icy flame
// crest, yellow sparks, tan talons), and every pixel is snapped to that palette so the result is clean pixel art.
import { flatOutline } from './creatures.ts';

export const PAMPERO_W = 132;
export const PAMPERO_H = 132;
export const PAMPERO_FRAMES = 8;

const C = {
  light: '#599af1', mid: '#4678c5', dark: '#234073', deep: '#0f2a49', mask: '#2e2b29',
  ice: '#cbe5f0', cyan: '#8decf1', flame: '#31cef3', spark: '#ffed84', gold: '#f4c85f',
  beak: '#ea922b', talon: '#a67b50', talonDark: '#75543f', eye: '#fffcf2', pupil: '#040305',
};
const PALETTE = Object.values(C).map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const frames: HTMLCanvasElement[] = [];

type P = [number, number];
const poly = (g, pts: P[], col) => { g.fillStyle = col; g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.closePath(); g.fill(); };
const ell = (g, x, y, rx, ry, col, rot = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };
const pol = (sx, sy, ang, l): P => [sx + Math.cos(ang) * l, sy - Math.sin(ang) * l];

/** A long feather from (sx, sy) along `ang` (radians, 0 = pointing back/right, up is positive). */
function feather(g, sx, sy, ang, l, w, col, edge?) {
  const [tx, ty] = pol(sx, sy, ang, l);
  const nx = Math.sin(ang) * w, ny = Math.cos(ang) * w;
  const [mx, my] = pol(sx, sy, ang, l * 0.6);
  poly(g, [[sx - nx, sy - ny], [mx - nx * 1.1, my - ny * 1.1], [tx, ty], [mx + nx * 1.1, my + ny * 1.1], [sx + nx, sy + ny]], col);
  if (edge) poly(g, [[mx - nx * 0.2, my - ny * 0.2], [tx, ty], [mx + nx * 0.9, my + ny * 0.9]], edge);
}

/**
 * One wing hinged at the shoulder (sx, sy). `elev` is the angle of the leading edge measured from the back
 * (0 = straight back, + up above the body, - down below it). `spread` 0..1 opens the fan (open on the
 * downstroke, folded on the way up). `far` makes it darker and a little shorter.
 */
function wing(g, sx, sy, elev, spread, far) {
  const k = far ? 0.86 : 1;
  const prim = far ? C.deep : C.dark, sec = far ? C.dark : C.mid, cov = far ? C.mid : C.light;
  const toBack = elev >= 0 ? -1 : 1;                             // rotating this way turns a feather towards the tail
  const [wx, wy] = pol(sx, sy, elev, 25 * k);                    // wrist
  // secondaries hang from the arm and trail back
  for (let i = 0; i < 5; i++) {
    const f = i / 4;
    const bx = sx + (wx - sx) * f, by = sy + (wy - sy) * f;
    feather(g, bx, by, elev * (0.3 + 0.3 * f) + toBack * 0.1 * spread, (22 + f * 8) * k, 4, sec, far ? null : C.light);
  }
  // primaries fan out from the wrist, the outer ones along the arm, the inner ones swept back
  for (let i = 5; i >= 0; i--) {
    const ang = elev + toBack * (0.08 + i * (0.12 + 0.1 * spread));
    feather(g, wx, wy, ang, (38 - i * 2.4) * k * (0.8 + 0.2 * spread), 3.8, i % 2 ? prim : C.deep, far ? null : i % 2 ? C.light : C.mid);
  }
  // coverts: a soft band over the arm, on its trailing side
  const band = (f, l): P => pol(sx + (wx - sx) * f, sy + (wy - sy) * f, elev * 0.4, l);
  poly(g, [[sx, sy], [wx, wy], band(0.9, 7 * k), band(0.6, 9 * k), band(0.3, 9 * k), band(0, 8 * k)], cov);
  // leading edge
  g.strokeStyle = sec; g.lineWidth = 6 * k; g.lineCap = 'round';
  g.beginPath(); g.moveTo(sx, sy); g.lineTo(wx, wy); g.stroke();
  return [wx, wy] as P;
}

/** A short jagged lightning bolt from (x, y) heading `ang`. */
function bolt(g, x, y, ang, len, seed) {
  g.strokeStyle = C.spark; g.lineWidth = 2; g.lineCap = 'square'; g.lineJoin = 'miter';
  g.beginPath(); g.moveTo(x, y);
  let px = x, py = y;
  for (let s = 1; s <= 5; s++) {
    const n = Math.sin(seed * 12.9898 + s * 78.233) * 43758.5453;
    const side = (s % 2 ? 1 : -1) * (2 + (n - Math.floor(n)) * 3);  // zig, zag
    px += Math.cos(ang) * len / 5 - Math.sin(ang) * side;
    py += Math.sin(ang) * len / 5 + Math.cos(ang) * side;
    g.lineTo(px, py);
  }
  g.stroke();
}

/** Snap every pixel to the palette (antialiased edges become real colours) and add the dark outline. */
function finish(c: HTMLCanvasElement) {
  const g = c.getContext('2d');
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 110) { d[i + 3] = 0; continue; }
    let best = PALETTE[0], bd = Infinity;
    for (const p of PALETTE) { const e = (p[0] - d[i]) ** 2 + (p[1] - d[i + 1]) ** 2 + (p[2] - d[i + 2]) ** 2; if (e < bd) { bd = e; best = p; } }
    d[i] = best[0]; d[i + 1] = best[1]; d[i + 2] = best[2]; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  flatOutline(c);
}

/** Frame i of the wing beat, 0..PAMPERO_FRAMES-1. */
export function pamperoFrame(i) {
  const k = ((i % PAMPERO_FRAMES) + PAMPERO_FRAMES) % PAMPERO_FRAMES;
  if (frames[k]) return frames[k];
  const c = document.createElement('canvas');
  c.width = PAMPERO_W; c.height = PAMPERO_H;
  const g = c.getContext('2d');
  const phase = (k / PAMPERO_FRAMES) * Math.PI * 2;
  const beat = Math.cos(phase);                         // 1 = wings fully up, -1 = fully down
  const down = Math.sin(phase) > 0;                     // second half of the cycle goes down
  const elev = 0.08 + 1.22 * beat;                      // leading edge angle above the back (up to ~75°, down to ~-65°)
  const spread = down ? 1 : 0.35 + 0.3 * (1 - Math.abs(beat));
  const bob = -beat * 3;                                // body drops as the wings rise, lifts on the downstroke
  const bx = 62, by = 70 + bob;                         // body centre; the head is on the left
  const sx = bx - 2, sy = by - 6;                       // shoulder

  // far wing, then the tail behind the body
  wing(g, sx + 5, sy - 2, elev + 0.12, spread, true);
  const sway = Math.sin(phase + 1.2) * 2.5;
  feather(g, bx + 14, by + 1, -0.12 + sway * 0.02, 34, 4.2, C.deep);
  feather(g, bx + 14, by + 2, -0.3 + sway * 0.02, 30, 4.2, C.dark, C.mid);
  feather(g, bx + 13, by + 3, 0.08 + sway * 0.02, 28, 4, C.dark, C.light);
  // talons tucked under the belly
  g.strokeStyle = C.talon; g.lineWidth = 2.4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(bx + 2, by + 9); g.lineTo(bx + 8, by + 15); g.lineTo(bx + 4, by + 17); g.moveTo(bx + 7, by + 9); g.lineTo(bx + 13, by + 14); g.lineTo(bx + 10, by + 17); g.stroke();
  g.strokeStyle = C.talonDark; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(bx + 4, by + 17); g.lineTo(bx + 3, by + 19); g.moveTo(bx + 10, by + 17); g.lineTo(bx + 9, by + 19); g.stroke();

  // body: dark belly, blue back with a light streak
  ell(g, bx, by, 20, 11, C.dark, -0.1);
  ell(g, bx + 1, by - 4, 17, 6.5, C.mid, -0.1);
  ell(g, bx - 3, by - 7, 9, 2, C.light, -0.15);
  ell(g, bx - 6, by + 5, 10, 4, C.deep, -0.05);
  // neck and head
  ell(g, bx - 16, by - 5, 8, 8, C.mid);
  const hx = bx - 25, hy = by - 11;
  ell(g, hx, hy, 9.5, 8.5, C.mid);
  ell(g, hx + 2, hy - 4, 6, 3, C.light);
  ell(g, hx - 2, hy + 1, 6.5, 4, C.mask, 0.2);          // dark mask over the eye and the cheek
  // icy flame crest, flickering
  const fl = Math.sin(phase * 2) * 2;
  poly(g, [[hx + 2, hy - 6], [hx + 6, hy - 20 - fl], [hx + 8, hy - 12], [hx + 12, hy - 22 + fl], [hx + 12, hy - 9], [hx + 17, hy - 14 - fl], [hx + 10, hy - 3]], C.flame);
  poly(g, [[hx + 4, hy - 6], [hx + 7, hy - 15 - fl], [hx + 9, hy - 9], [hx + 12, hy - 16 + fl], [hx + 11, hy - 5]], C.cyan);
  poly(g, [[hx + 6, hy - 6], [hx + 8, hy - 11 - fl / 2], [hx + 10, hy - 6]], C.ice);
  // beak and eye
  poly(g, [[hx - 7, hy - 1], [hx - 18, hy + 2], [hx - 7, hy + 5]], C.beak);
  poly(g, [[hx - 7, hy - 1], [hx - 16, hy + 1.5], [hx - 7, hy + 1.5]], C.gold);
  ell(g, hx - 2, hy - 1, 2.6, 2.6, C.eye);
  g.fillStyle = C.pupil; g.fillRect(Math.round(hx - 4), Math.round(hy - 2), 2, 3);

  // near wing in front of the body
  const [wx, wy] = wing(g, sx, sy, elev, spread, false);

  // crackling sparks around the wing and the tail (they change every frame)
  bolt(g, wx + 2, wy - 3, -elev - 0.4, 12, k + 1);
  bolt(g, bx + 30, by - 10 + sway, -0.9, 10, k + 7);
  if (k % 2) bolt(g, hx + 14, hy - 18, -1.2, 9, k + 3);
  else bolt(g, bx - 8, by + 12, 2.2, 9, k + 5);

  finish(c);
  frames[k] = c;
  return c;
}

/** Frame for a point in time: `speed` is the length of one wing beat in ms. */
export function pamperoAt(t, speed = 560) {
  return pamperoFrame(Math.floor((t / speed) * PAMPERO_FRAMES));
}
