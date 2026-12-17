// Flight animation of the legendary Cardenal Azul (species pamperon), used by the title screen and the intro.
// Side view facing left, flapping, with its icy flame crest and the lightning around it. The art is the user's
// 4-frame strip (src/gfx/cardenal-vuelo-data.ts, source in tools/cardenal-vuelo/), played up, mid, down, mid.
import { CARDENAL_VUELO } from './cardenal-vuelo-data.ts';

export const PAMPERO_W = 136;
export const PAMPERO_H = 136;
/** Strip frames in play order: up, mid, down, mid, up (variant), mid, down, mid. */
const ORDER = [0, 1, 2, 1, 3, 1, 2, 1];
export const PAMPERO_FRAMES = ORDER.length;

const sheet = new Image();
sheet.src = CARDENAL_VUELO;
const frames: HTMLCanvasElement[] = [];
const blank = document.createElement('canvas');
blank.width = PAMPERO_W; blank.height = PAMPERO_H;

/** Frame i of the wing beat, 0..PAMPERO_FRAMES-1 (a blank canvas until the strip has loaded). */
export function pamperoFrame(i) {
  const k = ((i % PAMPERO_FRAMES) + PAMPERO_FRAMES) % PAMPERO_FRAMES;
  const f = ORDER[k];
  if (frames[f]) return frames[f];
  if (!sheet.complete || !sheet.naturalWidth) return blank;
  const c = document.createElement('canvas');
  c.width = PAMPERO_W; c.height = PAMPERO_H;
  c.getContext('2d').drawImage(sheet, f * PAMPERO_W, 0, PAMPERO_W, PAMPERO_H, 0, 0, PAMPERO_W, PAMPERO_H);
  frames[f] = c;
  return c;
}

/** Frame for a point in time: `speed` is the length of one full cycle (two wing beats) in ms. */
export function pamperoAt(t, speed = 880) {
  return pamperoFrame(Math.floor((t / speed) * PAMPERO_FRAMES));
}
