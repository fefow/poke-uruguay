// Muebles y objetos de uso low-poly del mundo 3D: mesas, sillas, camas, bibliotecas, mostradores, góndolas, máquinas,
// cajones, fardos, barriles, bancos... Antes se armaban doblando su dibujo 2D sobre una caja (foldBox) y en 3D se veían
// como un dibujo pegado; acá cada uno tiene piezas propias (tapa, patas, estantes, almohadas) con los colores de su dibujo.
// Mismo estilo que props-3d.ts: pocas caras, pintadas por vértice. Cada generador devuelve false cuando en ese lugar o
// en ese tema no le toca (por ejemplo la «mesa» de un gimnasio, que es otro dibujo): entonces queda el mueble doblado.
// Los que van en fila (mostradores, góndolas, bibliotecas, bancos de espera) se unen con el vecino igual: sin costados
// ni patas en el medio, así una fila se ve como un solo mueble.
import * as THREE from 'three';
import { paint, at, box, rnd } from './world-3d.ts';
import { TILE_INFO } from './tiles.ts';
import type { StairCell } from '../data/stairs.ts';

export interface FurnCtx {
  parts: THREE.BufferGeometry[];
  /** piezas que brillan solas (pantallas, luces) */
  glow: THREE.BufferGeometry[];
  /** piezas que se vuelven transparentes cuando el jugador camina detrás (la caseta del barco) */
  fade?: { parts: THREE.BufferGeometry[]; zone: (x0: number, y0: number, x1: number, y1: number) => void };
  x: number; y: number;
  ch: (x: number, y: number) => string | null;
  theme: string | null;
}
type Gen = (c: FurnCtx) => boolean | void;

const C = (h: number) => new THREE.Color(h);
const put = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry, x: number, y: number, z: number, col: number, jitter = 0.05, seed = 0, ry = 0) =>
  list.push(paint(at(g, x, y, z, ry), C(col), jitter, seed));
const cyl = (rt: number, rb: number, h: number, seg = 7) => new THREE.CylinderGeometry(rt, rb, h, seg);
const sph = (r: number, w = 7, h = 5) => new THREE.SphereGeometry(r, w, h);

export const FURN_3D: Record<string, Gen> = {};
const def = (chars: string, g: Gen) => { for (const c of chars) FURN_3D[c] = g; };

const WOOD = 0xb87440, WOOD_TOP = 0xd08c50, WOOD_DARK = 0x6a3e22;

/** Hasta dónde llega un mueble en x: si el vecino de al lado es de la misma fila, se pega a él (sin hueco). */
function span(c: FurnCtx, same: string, inset: number) {
  const w = !!c.ch(c.x - 1, c.y) && same.includes(c.ch(c.x - 1, c.y)!);
  const e = !!c.ch(c.x + 1, c.y) && same.includes(c.ch(c.x + 1, c.y)!);
  const x0 = c.x + (w ? 0 : inset), x1 = c.x + 1 - (e ? 0 : inset);
  return { x0, x1, w, e, cx: (x0 + x1) / 2, len: x1 - x0 };
}

// ---------------------------------------------------------------- mesas
/** Mesa: tapa con canto y cuatro patas (en una fila de mesas, patas solo en las puntas). */
function table(c: FurnCtx, same: string, h: number, top: number, leg: number, z0 = 0.14, z1 = 0.86) {
  const { x0, x1, w, e, cx, len } = span(c, same, 0.06);
  const cz = c.y + (z0 + z1) / 2, d = z1 - z0;
  put(c.parts, box(len, 0.07, d), cx, h - 0.035, cz, top, 0.04, c.x);
  put(c.parts, box(len, 0.05, 0.03), cx, h - 0.1, c.y + z1 - 0.03, leg, 0.03, c.y); // faldón de adelante
  for (const [lx, on] of [[x0 + 0.07, !w], [x1 - 0.07, !e]] as const) {
    if (!on) continue;
    for (const lz of [c.y + z0 + 0.07, c.y + z1 - 0.07]) put(c.parts, box(0.07, h - 0.07, 0.07), lx, (h - 0.07) / 2, lz, leg, 0.03, c.x);
  }
  return { cx, cz, h };
}
def('T', (c) => {
  if (c.theme?.startsWith('gym_')) return false; // en los gimnasios la «mesa» es un panel del tema
  if (c.theme === 'casino') { // mesa de paño: borde rojo, paño verde, fichas y cartas
    const t = table(c, 'T', 0.5, 0x9a1a2a, 0x4a1a1a, 0.1, 0.9);
    put(c.parts, box(0.72, 0.02, 0.6), t.cx, 0.51, t.cz, 0x2a9a4a, 0.03, c.x);
    put(c.parts, box(0.12, 0.01, 0.17), t.cx - 0.12, 0.525, t.cz, 0xf4f4f4, 0, c.x, 0.3);
    put(c.parts, box(0.12, 0.01, 0.17), t.cx + 0.05, 0.525, t.cz + 0.02, 0xf4f4f4, 0, c.y, -0.2);
    for (let i = 0; i < 3; i++) put(c.parts, cyl(0.04, 0.04, 0.03 + i * 0.02, 8), t.cx + 0.2, 0.53 + i * 0.01, t.cz - 0.12 + i * 0.1, [0xd83030, 0x2a2a2a, 0xf2c02a][i], 0);
    return;
  }
  table(c, 'TԹ', 0.5, WOOD_TOP, WOOD_DARK);
});
// Mesa con mate: el mate con la yerba y el termo al lado.
def('Թ', (c) => {
  const t = table(c, 'TԹ', 0.5, WOOD_TOP, WOOD_DARK);
  put(c.parts, cyl(0.06, 0.045, 0.1, 8), t.cx - 0.12, 0.55, t.cz + 0.05, 0x8a5a2a, 0.04, c.x);
  put(c.parts, cyl(0.05, 0.05, 0.01, 8), t.cx - 0.12, 0.605, t.cz + 0.05, 0x5aa83a, 0);
  put(c.parts, cyl(0.006, 0.006, 0.14, 4).rotateZ(0.3), t.cx - 0.1, 0.65, t.cz + 0.05, 0xd8d8d8, 0);
  put(c.parts, cyl(0.045, 0.05, 0.26, 8), t.cx + 0.14, 0.63, t.cz - 0.06, 0xe8e8ea, 0.03, c.y);
  put(c.parts, cyl(0.035, 0.045, 0.05, 8), t.cx + 0.14, 0.785, t.cz - 0.06, 0x3a3a40, 0.03);
});
// Mesita con radio: mesita oscura y una radio con su dial.
def('Կ', (c) => {
  const t = table(c, 'Կ', 0.48, 0x7a4a2a, 0x3a2414, 0.25, 0.85);
  put(c.parts, box(0.46, 0.2, 0.18), t.cx, 0.58, t.cz, 0x8a8a92, 0.04, c.x);
  put(c.parts, box(0.2, 0.08, 0.01), t.cx - 0.08, 0.6, t.cz + 0.095, 0x3ac870, 0);
  put(c.parts, cyl(0.03, 0.03, 0.02, 8).rotateX(Math.PI / 2), t.cx + 0.14, 0.59, t.cz + 0.095, 0xd8c040, 0);
  put(c.parts, cyl(0.004, 0.004, 0.3, 3).rotateZ(-0.5), t.cx + 0.2, 0.8, t.cz - 0.04, 0xc8c8c8, 0);
});
// Escritorio de oficina (Frigorífico del Anglo): madera oscura, papeles y una carpeta.
def('ӹ', (c) => {
  const t = table(c, 'ӹ', 0.52, 0x5a4030, 0x2a1e18);
  put(c.parts, box(0.3, 0.06, 0.48), t.cx + (rnd(c.x, c.y) > 0.5 ? 0.15 : -0.15), 0.18, t.cz, 0x4a3426, 0.03, c.x); // cajonera
  put(c.parts, box(0.22, 0.01, 0.16), t.cx - 0.1, 0.525, t.cz + 0.04, 0xf4f4ee, 0, c.x, 0.15);
  put(c.parts, box(0.16, 0.03, 0.2), t.cx + 0.16, 0.535, t.cz - 0.02, 0x2a5ab0, 0.03, c.y, -0.1);
});
// Mesa con sillas de afuera: mesita clara con un vaso y dos banquitos.
def('З', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, cyl(0.3, 0.3, 0.05, 10), cx, 0.46, cz, 0xf2e2b8, 0.03, c.x);
  put(c.parts, cyl(0.04, 0.06, 0.44, 6), cx, 0.22, cz, 0x7a4a2a, 0.04);
  put(c.parts, cyl(0.04, 0.035, 0.08, 6), cx + 0.08, 0.52, cz, 0xe03a3a, 0);
  for (const s of [-1, 1]) {
    put(c.parts, cyl(0.12, 0.12, 0.05, 8), cx + s * 0.38, 0.28, cz + 0.05, 0x8a5a30, 0.04, s);
    put(c.parts, cyl(0.025, 0.03, 0.26, 5), cx + s * 0.38, 0.13, cz + 0.05, 0x5a3420, 0.04, s);
  }
});

// ---------------------------------------------------------------- asientos
// Silla: patas, asiento con almohadón rojo y respaldo atrás.
def('Ը', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.55;
  for (const [dx, dz] of [[-0.17, -0.15], [0.17, -0.15], [-0.17, 0.17], [0.17, 0.17]]) put(c.parts, box(0.05, 0.26, 0.05), cx + dx, 0.13, cz + dz, WOOD_DARK, 0.03);
  put(c.parts, box(0.42, 0.05, 0.4), cx, 0.285, cz, WOOD, 0.04, c.x);
  put(c.parts, box(0.36, 0.05, 0.32), cx, 0.33, cz + 0.01, 0xd84a3a, 0.04, c.y);
  put(c.parts, box(0.42, 0.42, 0.05), cx, 0.53, cz - 0.18, WOOD, 0.04, c.x + 1);
  put(c.parts, box(0.3, 0.06, 0.06), cx, 0.66, cz - 0.15, WOOD_TOP, 0.03);
});
/** Sofá de dos cuerpos: base, almohadones, respaldo y el brazo del lado de afuera. */
const sofa = (arm: -1 | 1, pillow: boolean): Gen => (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.55, base = 0x2a7a50, soft = 0x3a9a64;
  put(c.parts, box(1, 0.24, 0.7), cx, 0.12, cz, base, 0.04, c.x);
  put(c.parts, box(0.84, 0.1, 0.5), cx - arm * 0.06, 0.29, cz + 0.08, soft, 0.04, c.y);
  put(c.parts, box(1, 0.36, 0.18), cx, 0.42, cz - 0.26, base, 0.04, c.x + 3);
  put(c.parts, box(0.16, 0.4, 0.7), cx + arm * 0.42, 0.2, cz, base, 0.04, c.x + 5);
  put(c.parts, box(0.17, 0.05, 0.72), cx + arm * 0.42, 0.42, cz, soft, 0.03);
  for (const s of [-1, 1]) put(c.parts, box(0.04, 0.06, 0.04), cx + s * 0.44, 0.03, cz + 0.3, WOOD_DARK, 0); // patitas
  if (pillow) put(c.parts, box(0.24, 0.22, 0.08), cx + arm * 0.18, 0.44, cz - 0.12, 0xf2c83a, 0.04, c.x, -arm * 0.2);
};
def('Ա', sofa(-1, true));
def('Բ', sofa(1, false));
/** Banco de madera con listones; con respaldo el de plaza. */
const bench = (back: boolean, slat: number, leg: number): Gen => (c) => {
  const { x0, x1, w, e, cx, len } = span(c, 'Δד', 0.08);
  const cz = c.y + 0.55;
  for (let i = 0; i < 3; i++) put(c.parts, box(len, 0.04, 0.1), cx, 0.36, cz - 0.12 + i * 0.12, slat, 0.06, c.x + i);
  for (const [lx, on] of [[x0 + 0.1, !w], [x1 - 0.1, !e]] as const) if (on) {
    put(c.parts, box(0.07, 0.34, 0.06), lx, 0.17, cz - 0.12, leg, 0.03);
    put(c.parts, box(0.07, 0.34, 0.06), lx, 0.17, cz + 0.12, leg, 0.03);
    if (back) put(c.parts, box(0.06, 0.32, 0.06), lx, 0.52, cz - 0.17, leg, 0.03);
  }
  if (back) for (let i = 0; i < 2; i++) put(c.parts, box(len, 0.08, 0.04), cx, 0.5 + i * 0.13, cz - 0.17, slat, 0.06, c.y + i);
};
def('Δ', bench(false, 0xb8743a, 0x4a3a30));
def('ד', bench(true, 0x8a5a2e, 0x3a3a3a));
// Banco de espera (Policlínica): asientos de plástico turquesa sobre un caño negro.
def('Ռ', (c) => {
  const { x0, x1, w, e, cx, len } = span(c, 'Ռ', 0.06);
  const cz = c.y + 0.55;
  put(c.parts, box(len, 0.05, 0.06), cx, 0.24, cz, 0x26262c, 0.03);
  for (const [lx, on] of [[x0 + 0.08, !w], [x1 - 0.08, !e]] as const) if (on) put(c.parts, box(0.05, 0.24, 0.36), lx, 0.12, cz, 0x26262c, 0.03);
  for (const s of [-0.22, 0.22]) {
    put(c.parts, box(0.38, 0.06, 0.36), c.x + 0.5 + s, 0.3, cz + 0.02, 0x2aa8a0, 0.04, c.x);
    put(c.parts, box(0.38, 0.36, 0.06), c.x + 0.5 + s, 0.5, cz - 0.17, 0x2aa8a0, 0.04, c.y, 0);
  }
});

// ---------------------------------------------------------------- camas
/** Cama: base, colchón con la frazada, almohada y cabecera al norte. Dos camas seguidas de norte a sur son una sola. */
const bed = (frame: number, blanket: number, legs: number): Gen => (c) => {
  const cx = c.x + 0.5;
  const head = c.ch(c.x, c.y - 1) !== c.ch(c.x, c.y), foot = c.ch(c.x, c.y + 1) !== c.ch(c.x, c.y);
  const z0 = c.y + (head ? 0.08 : 0), z1 = c.y + 1 - (foot ? 0.06 : 0), cz = (z0 + z1) / 2, d = z1 - z0;
  put(c.parts, box(0.8, 0.16, d), cx, 0.14, cz, frame, 0.04, c.x);
  for (const lz of [z0 + 0.05, z1 - 0.05]) for (const s of [-1, 1]) put(c.parts, box(0.06, 0.08, 0.06), cx + s * 0.36, 0.04, lz, legs, 0.02);
  put(c.parts, box(0.74, 0.08, d - (head ? 0.04 : 0)), cx, 0.26, cz + (head ? 0.02 : 0), 0xf4f4f0, 0.02, c.y); // sábana
  const bz0 = head ? z0 + 0.3 : z0;
  put(c.parts, box(0.78, 0.07, z1 - bz0), cx, 0.3, (bz0 + z1) / 2, blanket, 0.05, c.x + c.y); // frazada
  if (head) {
    put(c.parts, box(0.5, 0.08, 0.18), cx, 0.33, z0 + 0.14, 0xffffff, 0.02, c.x);
    put(c.parts, box(0.84, 0.5, 0.06), cx, 0.25, z0, frame, 0.04, c.y);
  }
  if (foot) put(c.parts, box(0.84, 0.3, 0.05), cx, 0.15, z1, frame, 0.04, c.x + 2);
};
def('E', (c) => (c.theme === 'poli' ? bed(0xe4ecee, 0x2aa89a, 0x8a9aa0)(c) : c.theme === 'barco' ? bed(0x9a6a3a, 0x2a6ad8, WOOD_DARK)(c) : bed(0x8a5430, 0x3a7ad8, WOOD_DARK)(c)));
// Camilla: patas de metal, colchoneta blanca y sábana verde agua.
def('Ս', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  for (const dz of [-0.36, 0.36]) for (const s of [-1, 1]) put(c.parts, cyl(0.025, 0.025, 0.32, 5), cx + s * 0.3, 0.16, cz + dz, 0xa8b0b8, 0.02);
  put(c.parts, box(0.7, 0.06, 0.86), cx, 0.34, cz, 0xa8b0b8, 0.02);
  put(c.parts, box(0.64, 0.08, 0.82), cx, 0.41, cz, 0xf4f8f8, 0.02, c.x);
  put(c.parts, box(0.66, 0.04, 0.5), cx, 0.465, cz + 0.15, 0x8ad8c0, 0.03, c.y);
  put(c.parts, box(0.42, 0.07, 0.16), cx, 0.48, cz - 0.28, 0xffffff, 0.02);
});

// ---------------------------------------------------------------- estanterías y roperos
/**
 * Mueble con estantes, abierto adelante: fondo, costados (solo en las puntas de una fila), tapa, estantes y lo que va
 * en cada estante (libros, productos, botellas) en cajitas de colores al azar de la paleta.
 */
function shelf(c: FurnCtx, same: string, o: { body: number; inner: number; items: number[]; h?: number; rows?: number; d?: number; bottle?: boolean }) {
  const h = o.h ?? 1.0, rows = o.rows ?? 3, d = o.d ?? 0.46;
  const { x0, x1, w, e, cx, len } = span(c, same, 0.04);
  const zb = c.y + 0.06, cz = zb + d / 2;
  put(c.parts, box(len, h, 0.04), cx, h / 2, zb + 0.02, o.inner, 0.03, c.x); // fondo
  if (!w) put(c.parts, box(0.05, h, d), x0 + 0.025, h / 2, cz, o.body, 0.03, c.y);
  if (!e) put(c.parts, box(0.05, h, d), x1 - 0.025, h / 2, cz, o.body, 0.03, c.y + 1);
  put(c.parts, box(len, 0.05, d + 0.02), cx, h - 0.025, cz, o.body, 0.03, c.x + 2);
  const step = (h - 0.12) / rows;
  for (let r = 0; r < rows; r++) {
    const y0 = 0.06 + r * step;
    put(c.parts, box(len, 0.04, d), cx, y0, cz, o.body, 0.03, c.x + r);
    // lo que hay en el estante
    const ix0 = x0 + (w ? 0.02 : 0.07), ix1 = x1 - (e ? 0.02 : 0.07);
    let px = ix0, i = 0;
    while (px < ix1 - 0.05) {
      const bw = o.bottle ? 0.08 : 0.06 + rnd(c.x, c.y, r * 13 + i) * 0.08;
      const bh = Math.min(step - 0.06, (o.bottle ? 0.2 : 0.13) + rnd(c.x, c.y, r * 7 + i + 50) * 0.1);
      const col = o.items[Math.floor(rnd(c.x, c.y, r * 5 + i + 90) * o.items.length)];
      const ww = Math.min(bw, ix1 - px);
      if (o.bottle) put(c.parts, cyl(0.03, 0.035, bh, 6), px + ww / 2, y0 + 0.02 + bh / 2, cz + 0.04, col, 0.04, i);
      else put(c.parts, box(ww - 0.01, bh, d - 0.12), px + ww / 2, y0 + 0.02 + bh / 2, cz + 0.02, col, 0.06, i + r);
      px += bw + (o.bottle ? 0.03 : 0.005);
      i++;
    }
  }
}
const BOOKS = [0xd83a3a, 0x3a6ad8, 0x3aa84a, 0xf2c02a, 0x8a4ac8, 0xe87a2a, 0xf0ead8];
def('B', (c) => {
  if (c.theme === 'casino') return shelf(c, 'B', { body: 0x3a1e18, inner: 0x5a2a20, items: [0xd83a3a, 0xf4f4f4, 0x8a4ac8, 0xf2c02a, 0x3ab0e8], bottle: true });
  shelf(c, 'B', { body: 0x8a5430, inner: 0x5a3420, items: BOOKS });
});
// Góndola del almacén: estantes blancos llenos de productos de colores.
def('Ն', (c) => shelf(c, 'Ն', { body: 0xe8e8e4, inner: 0xd0d0cc, items: [0x3aa84a, 0xf2c02a, 0xd83a3a, 0x3a6ad8, 0xf28a3a, 0xf4f4f4], h: 0.92, rows: 3, d: 0.5 }));
// Heladera de bebidas: gabinete blanco, botellas de colores adentro y un cartel azul arriba.
def('Շ', (c) => {
  shelf(c, 'Շ', { body: 0xf2f4f6, inner: 0x9ad0f0, items: [0xf2c02a, 0xd83a3a, 0x3aa84a, 0xe87a2a, 0x3a6ad8], h: 1.02, rows: 3, d: 0.5, bottle: true });
  const { cx, len } = span(c, 'Շ', 0.04);
  put(c.parts, box(len, 0.1, 0.04), cx, 0.96, c.y + 0.58, 0x2a6ad8, 0.03);
});
// Casilleros del Correo (gimnasio de Mercedes): una pared de casilleros oscuros, algunos con cartas.
def('ϊ', (c) => {
  if (c.theme !== 'gym_normal') return false;
  const cx = c.x + 0.5, deep = c.ch(c.x, c.y + 1) === 'ϊ';
  const d = deep ? 1 : 0.56, cz = c.y + d / 2;
  put(c.parts, box(1, 1.0, d), cx, 0.5, cz, 0x3a3830, 0.03, c.x);
  if (deep) return;
  for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) {
    const px = c.x + 0.2 + k * 0.3, py = 0.2 + r * 0.3;
    put(c.parts, box(0.24, 0.22, 0.02), px, py, c.y + d + 0.005, 0x26241e, 0.03, r * 3 + k);
    if (rnd(c.x, c.y, r * 3 + k) > 0.55) put(c.parts, box(0.16, 0.1, 0.02), px, py - 0.02, c.y + d + 0.015, 0xf4efe0, 0, k);
  }
});
// Vitrina del museo (gimnasio de Fray Bentos): base oscura, columnitas de vidrio y una pieza adentro.
def('Ϯ', (c) => {
  if (c.theme !== 'gym_siniestro') return false;
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, box(0.76, 0.5, 0.6), cx, 0.25, cz, 0x2a2a3a, 0.04, c.x);
  put(c.parts, box(0.8, 0.04, 0.64), cx, 0.52, cz, 0x4a4a5a, 0.03);
  for (const [dx, dz] of [[-0.36, -0.28], [0.36, -0.28], [-0.36, 0.28], [0.36, 0.28]]) put(c.parts, box(0.03, 0.38, 0.03), cx + dx, 0.73, cz + dz, 0xbfe4ff, 0.02);
  put(c.parts, box(0.76, 0.03, 0.6), cx, 0.93, cz, 0xbfe4ff, 0.02);
  put(c.parts, box(0.22, 0.06, 0.16), cx, 0.57, cz, 0xa82a3a, 0.04, c.y);
  put(c.parts, new THREE.OctahedronGeometry(0.08, 0), cx, 0.7, cz, 0xf2c02a, 0.04);
});
// Ropero: dos puertas, la raya del medio y las manijas doradas.
def('Զ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.32;
  put(c.parts, box(0.86, 1.05, 0.5), cx, 0.525, cz, 0x9a5a30, 0.04, c.x);
  put(c.parts, box(0.9, 0.06, 0.54), cx, 1.08, cz, 0x7a4424, 0.03);
  put(c.parts, box(0.02, 0.92, 0.02), cx, 0.52, cz + 0.255, 0x4a2a14, 0);
  for (const s of [-1, 1]) {
    put(c.parts, box(0.34, 0.8, 0.02), cx + s * 0.21, 0.54, cz + 0.255, 0xb06a3a, 0.04, s);
    put(c.parts, box(0.03, 0.08, 0.03), cx + s * 0.05, 0.55, cz + 0.27, 0xf2c02a, 0);
  }
});
// Heladera: blanca, freezer arriba, manijas y algún imán de color.
def('Ե', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.32;
  put(c.parts, box(0.76, 1.08, 0.52), cx, 0.54, cz, 0xf4f4f2, 0.02, c.x);
  put(c.parts, box(0.78, 0.02, 0.02), cx, 0.76, cz + 0.265, 0xb8bcc0, 0);
  put(c.parts, box(0.04, 0.16, 0.04), cx + 0.3, 0.9, cz + 0.28, 0xa8acb0, 0);
  put(c.parts, box(0.04, 0.3, 0.04), cx + 0.3, 0.52, cz + 0.28, 0xa8acb0, 0);
  for (const [dx, dy, col] of [[-0.18, 0.9, 0x3aa84a], [-0.05, 0.55, 0xd83a3a], [-0.2, 0.42, 0xf2c02a], [0.1, 0.62, 0x3a6ad8]] as const)
    put(c.parts, box(0.07, 0.06, 0.02), cx + dx, dy, cz + 0.27, col, 0);
});
// Cómoda: cajones con tiradores y arriba un portarretrato y un florero.
def('Ճ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.34;
  put(c.parts, box(0.86, 0.6, 0.5), cx, 0.3, cz, 0x8a5430, 0.04, c.x);
  put(c.parts, box(0.9, 0.05, 0.54), cx, 0.625, cz, WOOD_TOP, 0.03);
  for (let i = 0; i < 3; i++) {
    put(c.parts, box(0.76, 0.15, 0.02), cx, 0.12 + i * 0.17, cz + 0.255, 0xa86a3a, 0.04, i);
    put(c.parts, box(0.08, 0.03, 0.03), cx, 0.12 + i * 0.17, cz + 0.27, 0xf2c02a, 0);
  }
  put(c.parts, cyl(0.05, 0.07, 0.18, 7), cx - 0.22, 0.74, cz, 0x3a6ad8, 0.04);
  put(c.parts, new THREE.IcosahedronGeometry(0.07, 0), cx - 0.22, 0.86, cz, 0xe84a6a, 0.08);
  put(c.parts, box(0.18, 0.2, 0.03), cx + 0.15, 0.75, cz - 0.05, 0x3a2a1e, 0.03, c.x, -0.15);
  put(c.parts, box(0.13, 0.14, 0.01), cx + 0.15, 0.75, cz - 0.03, 0xe8dcc0, 0, c.x, -0.15);
});

// ---------------------------------------------------------------- cocina y mostradores
/** Mueble bajo de cocina o mostrador: cuerpo, tapa que sobresale y frente con paneles (en fila, sin cortes). */
function counter(c: FurnCtx, same: string, body: number, top: number, panel: number, h = 0.6, d = 0.6) {
  const { cx, len } = span(c, same, 0.03);
  const cz = c.y + 0.12 + d / 2;
  put(c.parts, box(len, h - 0.05, d), cx, (h - 0.05) / 2, cz, body, 0.03, c.x);
  put(c.parts, box(len, 0.05, d + 0.06), cx, h - 0.025, cz + 0.02, top, 0.03, c.y);
  put(c.parts, box(len, 0.05, 0.02), cx, 0.025, cz + d / 2 + 0.005, 0x2a1e18, 0); // zócalo
  for (const s of [-0.22, 0.22]) put(c.parts, box(0.38, h - 0.22, 0.02), c.x + 0.5 + s, (h - 0.05) / 2 + 0.02, cz + d / 2 + 0.01, panel, 0.04, c.x + s * 10);
  return { cx, cz, h, d };
}
def('n', (c) => {
  if (c.theme === 'poli') { // mostrador blanco con la franja verde agua
    const k = counter(c, 'n', 0xf2f6f6, 0xffffff, 0xe4ecee, 0.62);
    put(c.parts, box(span(c, 'n', 0.03).len, 0.08, 0.02), k.cx, 0.42, k.cz + k.d / 2 + 0.025, 0x2aa89a, 0.03);
    return;
  }
  if (c.theme === 'casino') { counter(c, 'n', 0x8a1a2a, 0xe8c040, 0x6a1220, 0.62); return; }
  counter(c, 'n', WOOD, WOOD_TOP, 0x9a5a30);
});
// Mostrador con caja registradora.
def('Պ', (c) => {
  const k = counter(c, 'Պ', WOOD, WOOD_TOP, 0x9a5a30);
  put(c.parts, box(0.36, 0.14, 0.26), k.cx, 0.67, k.cz, 0x8a8a92, 0.03, c.x);
  put(c.parts, box(0.3, 0.1, 0.12).rotateX(-0.5), k.cx, 0.78, k.cz - 0.08, 0x5a5a62, 0.03);
  put(c.parts, box(0.2, 0.06, 0.01).rotateX(-0.5), k.cx, 0.8, k.cz - 0.02, 0x3ac870, 0);
  put(c.parts, box(0.26, 0.04, 0.1), k.cx, 0.62, k.cz + 0.16, 0x4a4a52, 0.03);
});
// Cocina con pava: horno blanco, hornallas negras, la ventanita del horno y la pava.
def('Գ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.42;
  put(c.parts, box(0.84, 0.58, 0.6), cx, 0.29, cz, 0xf2f2ee, 0.02, c.x);
  put(c.parts, box(0.84, 0.03, 0.6), cx, 0.595, cz, 0x2a2a30, 0.02);
  for (const [dx, dz] of [[-0.2, -0.13], [0.2, -0.13], [-0.2, 0.14], [0.2, 0.14]]) put(c.parts, cyl(0.09, 0.09, 0.02, 8), cx + dx, 0.62, cz + dz, 0x4a4a52, 0.03);
  put(c.parts, box(0.62, 0.3, 0.02), cx, 0.27, cz + 0.305, 0x2a2a30, 0.02);
  put(c.parts, box(0.4, 0.14, 0.02), cx, 0.29, cz + 0.315, 0xe8803a, 0.04);
  put(c.parts, box(0.6, 0.03, 0.04), cx, 0.47, cz + 0.32, 0xb8bcc0, 0);
  put(c.parts, sph(0.1, 8, 6).scale(1, 0.8, 1), cx - 0.2, 0.7, cz - 0.13, 0xc8ccd4, 0.03); // pava
  put(c.parts, cyl(0.015, 0.025, 0.12, 4).rotateZ(-1), cx - 0.08, 0.72, cz - 0.13, 0xc8ccd4, 0);
  put(c.parts, new THREE.TorusGeometry(0.06, 0.012, 4, 8, Math.PI), cx - 0.2, 0.78, cz - 0.13, 0x2a2a30, 0);
});
// Mesada con pileta: bajo mesada de madera, tapa clara, la pileta y la canilla.
def('Դ', (c) => {
  const k = counter(c, 'Դ', WOOD, 0xf0f0ea, 0x9a5a30, 0.58);
  put(c.parts, box(0.44, 0.02, 0.32), k.cx, 0.585, k.cz, 0x8a9aa8, 0.02);
  put(c.parts, cyl(0.02, 0.02, 0.16, 5), k.cx, 0.66, k.cz - 0.2, 0xc8ccd4, 0);
  put(c.parts, cyl(0.015, 0.015, 0.14, 5).rotateX(Math.PI / 2), k.cx, 0.73, k.cz - 0.14, 0xc8ccd4, 0);
  put(c.parts, cyl(0.025, 0.025, 0.03, 6), k.cx + 0.08, 0.6, k.cz - 0.21, 0xd83a3a, 0);
  put(c.parts, cyl(0.025, 0.025, 0.03, 6), k.cx - 0.08, 0.6, k.cz - 0.21, 0x3a6ad8, 0);
});

// ---------------------------------------------------------------- máquinas
def('P', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.34;
  if (c.theme === 'casino') { // tragamonedas: gabinete rojo, rodillos, palanca
    put(c.parts, box(0.7, 1.0, 0.5), cx, 0.5, cz, 0xc8202a, 0.04, c.x);
    put(c.parts, box(0.74, 0.12, 0.54), cx, 1.06, cz, 0xf2c02a, 0.03);
    put(c.parts, box(0.56, 0.24, 0.02), cx, 0.68, cz + 0.255, 0x1a1a22, 0);
    for (let i = 0; i < 3; i++) c.glow.push(paint(at(box(0.15, 0.2, 0.02), cx - 0.18 + i * 0.18, 0.68, cz + 0.265), C([0xfff4d0, 0xf2c02a, 0x6ae070][i]), 0));
    put(c.parts, box(0.6, 0.06, 0.16), cx, 0.45, cz + 0.3, 0xf2c02a, 0.03);
    put(c.parts, cyl(0.02, 0.02, 0.36, 5), cx + 0.4, 0.8, cz, 0xc8ccd4, 0);
    put(c.parts, sph(0.05), cx + 0.4, 1.0, cz, 0xd83030, 0);
    return;
  }
  const poli = c.theme === 'poli';
  const body = poli ? 0xf2f4f4 : c.theme === 'barco' ? 0xd8d0c0 : 0xb0b4bc;
  put(c.parts, box(0.74, 0.92, 0.5), cx, 0.46, cz, body, 0.03, c.x);
  put(c.parts, box(0.6, 0.06, 0.4), cx, 0.95, cz - 0.02, 0x8a8e96, 0.03);
  put(c.parts, box(0.52, 0.28, 0.02), cx, 0.66, cz + 0.255, 0x1e2a32, 0.02);
  c.glow.push(paint(at(box(0.44, 0.06, 0.02), cx - 0.02, 0.7, cz + 0.265), C(poli ? 0x6ae0d0 : 0x6ae070), 0));
  c.glow.push(paint(at(box(0.3, 0.04, 0.02), cx - 0.09, 0.61, cz + 0.265), C(poli ? 0x6ae0d0 : 0x6ae070), 0));
  for (const [dx, col] of [[-0.16, 0xd83a3a], [0.0, poli ? 0x2aa89a : 0xf2c02a], [0.16, 0x3aa84a]] as const) put(c.parts, box(0.08, 0.06, 0.04), cx + dx, 0.38, cz + 0.27, col, 0);
  put(c.parts, box(0.34, 0.03, 0.03), cx, 0.18, cz + 0.27, 0x3a3a42, 0);
});
// Bidón de agua: el dispensador blanco con el bidón azul encima y las dos canillas.
def('Տ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.4;
  put(c.parts, box(0.36, 0.62, 0.34), cx, 0.31, cz, 0xf2f4f4, 0.02, c.x);
  put(c.parts, cyl(0.15, 0.15, 0.34, 9), cx, 0.8, cz, 0x7ac8f0, 0.04);
  put(c.parts, cyl(0.06, 0.15, 0.06, 9), cx, 0.64, cz, 0x7ac8f0, 0.04);
  put(c.parts, box(0.1, 0.04, 0.06), cx - 0.08, 0.46, cz + 0.19, 0xd83a3a, 0);
  put(c.parts, box(0.1, 0.04, 0.06), cx + 0.08, 0.46, cz + 0.19, 0x3a6ad8, 0);
  put(c.parts, box(0.3, 0.03, 0.1), cx, 0.28, cz + 0.2, 0x8a8e96, 0);
});
// Cajón congelado (Frigorífico): freezer horizontal con tapa de vidrio y escarcha.
def('ӷ', (c) => {
  const { cx, len } = span(c, 'ӷ', 0.05);
  const cz = c.y + 0.5;
  put(c.parts, box(len, 0.52, 0.8), cx, 0.26, cz, 0xe4ecf2, 0.03, c.x);
  put(c.parts, box(len - 0.1, 0.04, 0.68), cx, 0.54, cz, 0x9ad0f0, 0.04, c.y);
  put(c.parts, box(len, 0.06, 0.02), cx, 0.12, cz + 0.41, 0x8a9aa8, 0);
  for (let i = 0; i < 3; i++) put(c.parts, box(0.12, 0.03, 0.1), cx - 0.25 + i * 0.25, 0.57, cz - 0.15 + rnd(c.x, c.y, i) * 0.3, 0xffffff, 0);
});
// Máquina de niebla (PP): gabinete gris con chimenea, rejilla y la luz roja.
def('Ӹ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.45;
  put(c.parts, box(0.78, 0.72, 0.6), cx, 0.36, cz, 0x6a6e78, 0.04, c.x);
  put(c.parts, box(0.6, 0.3, 0.02), cx, 0.38, cz + 0.305, 0x2a2c32, 0.02);
  for (let i = 0; i < 4; i++) put(c.parts, box(0.56, 0.025, 0.02), cx, 0.27 + i * 0.07, cz + 0.315, 0x8a8e96, 0);
  put(c.parts, cyl(0.1, 0.12, 0.34, 8), cx - 0.16, 0.89, cz - 0.08, 0x8a8e96, 0.04);
  put(c.parts, cyl(0.13, 0.11, 0.06, 8), cx - 0.16, 1.07, cz - 0.08, 0x4a4e56, 0.03);
  c.glow.push(paint(at(sph(0.045), cx + 0.25, 0.62, cz + 0.3), C(0xff4030), 0));
});

// ---------------------------------------------------------------- almacén, campo y calle
// Cajón de frutas: cajón de listones y la fruta asomando arriba.
def('Ո', (c) => {
  const { cx, len } = span(c, 'Ո', 0.06);
  const cz = c.y + 0.5;
  put(c.parts, box(len, 0.34, 0.66), cx, 0.17, cz, 0xc8884a, 0.05, c.x);
  for (const dy of [0.08, 0.22]) put(c.parts, box(len + 0.01, 0.04, 0.67), cx, dy, cz, 0x8a5430, 0.03);
  const fr = [0xe8302a, 0xf2903a, 0x6ac83a, 0xf2d83a];
  for (let i = 0; i < 9; i++) put(c.parts, sph(0.09, 6, 4), c.x + 0.18 + (i % 3) * 0.32, 0.36, c.y + 0.28 + Math.floor(i / 3) * 0.22, fr[Math.floor(rnd(c.x, c.y, i) * 4)], 0.06, i);
});
// Bolsas de yerba apiladas.
def('Ջ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  const sack = (x: number, y: number, z: number, ry: number, s: number) => {
    put(c.parts, box(0.36, 0.2, 0.26), x, y, z, 0xece2c0, 0.04, s, ry);
    put(c.parts, box(0.37, 0.06, 0.27), x, y, z, 0x2f8a4a, 0.03, s, ry);
  };
  sack(cx - 0.2, 0.1, cz + 0.1, 0.1, 1); sack(cx + 0.18, 0.1, cz + 0.12, -0.1, 2); sack(cx, 0.1, cz - 0.18, 0.05, 3); sack(cx, 0.3, cz, 0.3, 4);
});
// Cajón de madera con listones.
def('Э', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5, ry = (rnd(c.x, c.y) - 0.5) * 0.3;
  put(c.parts, box(0.62, 0.54, 0.62), cx, 0.27, cz, 0xc8904a, 0.05, c.x, ry);
  for (const dy of [0.06, 0.48]) put(c.parts, box(0.64, 0.06, 0.64), cx, dy, cz, 0x8a5a2e, 0.03, c.y, ry);
  put(c.parts, box(0.05, 0.5, 0.64), cx, 0.27, cz, 0x8a5a2e, 0.03, 1, ry);
});
// Fardo de pasto: bloque amarillo con los dos hilos que lo atan.
def('א', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5, ry = (rnd(c.x, c.y) - 0.5) * 0.4;
  put(c.parts, box(0.86, 0.5, 0.56), cx, 0.25, cz, 0xe0b840, 0.07, c.x, ry);
  for (const s of [-0.2, 0.2]) {
    const ox = Math.cos(ry) * s, oz = -Math.sin(ry) * s;
    put(c.parts, box(0.03, 0.51, 0.57), cx + ox, 0.25, cz + oz, 0x9a6a2a, 0, 0, ry);
  }
  put(c.parts, box(0.8, 0.03, 0.5), cx, 0.51, cz, 0xf0d060, 0.06, c.y, ry);
});
// Barril: duelas de madera, dos zunchos y la tapa.
def('Ш', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, cyl(0.26, 0.26, 0.6, 10), cx, 0.3, cz, 0x9a5a2e, 0.06, c.x);
  put(c.parts, cyl(0.3, 0.3, 0.2, 10), cx, 0.3, cz, 0xa8683a, 0.05, c.y);
  for (const dy of [0.1, 0.5]) put(c.parts, cyl(0.28, 0.28, 0.05, 10), cx, dy, cz, 0x3a3a40, 0.02);
  put(c.parts, cyl(0.24, 0.24, 0.02, 10), cx, 0.61, cz, 0x7a4424, 0.04);
});
// Rollo de pasto: un cilindro acostado, con la espiral en las caras.
def('Ξ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.52, ry = (rnd(c.x, c.y) - 0.5) * 0.5;
  put(c.parts, cyl(0.38, 0.38, 0.72, 12).rotateZ(Math.PI / 2), cx, 0.38, cz, 0xd8b040, 0.07, c.x, ry);
  for (const s of [-1, 1]) {
    const ox = Math.cos(ry) * s * 0.365, oz = -Math.sin(ry) * s * 0.365;
    put(c.parts, cyl(0.3, 0.3, 0.02, 12).rotateZ(Math.PI / 2), cx + ox, 0.38, cz + oz, 0xf0d070, 0.04, s, ry);
    put(c.parts, cyl(0.14, 0.14, 0.03, 10).rotateZ(Math.PI / 2), cx + ox, 0.38, cz + oz, 0xb08a30, 0.04, s, ry);
  }
});
// Contenedor: chapa azul acanalada (una fila de contenedores es uno largo).
def('γ', (c) => {
  const { x0, x1, w, e, cx, len } = span(c, 'γ', 0.04);
  const cz = c.y + 0.5;
  put(c.parts, box(len, 0.9, 0.84), cx, 0.45, cz, 0x2a4ab8, 0.04, c.x);
  for (let px = x0 + 0.08; px < x1 - 0.04; px += 0.14) put(c.parts, box(0.05, 0.84, 0.02), px, 0.45, cz + 0.425, 0x3a5ad0, 0.03);
  put(c.parts, box(len, 0.05, 0.86), cx, 0.9, cz, 0x1e3a90, 0.03);
  if (!w) put(c.parts, box(0.03, 0.9, 0.86), x0, 0.45, cz, 0x1e3a90, 0.03);
  if (!e) put(c.parts, box(0.03, 0.9, 0.86), x1, 0.45, cz, 0x1e3a90, 0.03);
});
// Cesto de basura verde con tapa.
def('С', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.55;
  put(c.parts, cyl(0.2, 0.16, 0.5, 9), cx, 0.25, cz, 0x2f8a4a, 0.04, c.x);
  put(c.parts, cyl(0.23, 0.23, 0.05, 9), cx, 0.52, cz, 0x3aa85a, 0.03);
  for (let i = 0; i < 3; i++) put(c.parts, box(0.02, 0.4, 0.02), cx - 0.08 + i * 0.08, 0.26, cz + 0.18, 0x1e6a34, 0);
});
// Buzón: caja roja sobre un poste, con la ranura y la banderita.
def('Π', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.55;
  put(c.parts, box(0.07, 0.5, 0.07), cx, 0.25, cz, 0x5a3a24, 0.03);
  put(c.parts, box(0.34, 0.26, 0.44), cx, 0.62, cz, 0xd8302a, 0.04, c.x);
  put(c.parts, cyl(0.17, 0.17, 0.44, 8).rotateX(Math.PI / 2).scale(1, 0.5, 1), cx, 0.75, cz, 0xd8302a, 0.04);
  put(c.parts, box(0.2, 0.025, 0.02), cx, 0.66, cz + 0.225, 0x2a1a1a, 0);
  put(c.parts, box(0.02, 0.2, 0.02), cx + 0.19, 0.72, cz + 0.05, 0x8a8a92, 0);
  put(c.parts, box(0.02, 0.07, 0.1), cx + 0.19, 0.8, cz + 0.1, 0xf2c02a, 0);
});
// Tanque australiano: aro de chapa galvanizada con el agua adentro.
def('Н', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, new THREE.CylinderGeometry(0.47, 0.47, 0.44, 14, 1, true), cx, 0.22, cz, 0xa8acb2, 0.04, c.x);
  put(c.parts, cyl(0.44, 0.44, 0.02, 14), cx, 0.36, cz, 0x4a9ad8, 0.03);
  for (const dy of [0.1, 0.32]) put(c.parts, new THREE.TorusGeometry(0.475, 0.012, 3, 14).rotateX(Math.PI / 2), cx, dy, cz, 0x8a8e94, 0);
  put(c.parts, new THREE.TorusGeometry(0.47, 0.02, 3, 14).rotateX(Math.PI / 2), cx, 0.44, cz, 0xc8ccd2, 0);
});
// Bebedero de campo: pileta de hormigón con agua.
def('Ъ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.55;
  put(c.parts, box(0.86, 0.3, 0.42), cx, 0.15, cz, 0x9a9ea4, 0.05, c.x);
  put(c.parts, box(0.76, 0.02, 0.32), cx, 0.27, cz, 0x4a9ad8, 0.03);
  for (const s of [-1, 1]) put(c.parts, box(0.1, 0.06, 0.44), cx + s * 0.36, 0.03, cz, 0x7a7e84, 0.03);
});
// Bote salvavidas (Buquebus): casco naranja cerrado, con la franja de ventanitas.
def('Ϭ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, box(0.82, 0.3, 0.6), cx, 0.25, cz, 0xf07a1a, 0.04, c.x);
  put(c.parts, cyl(0.3, 0.3, 0.82, 10).rotateZ(Math.PI / 2).scale(1, 0.55, 1), cx, 0.42, cz, 0xf28a2a, 0.04, c.y);
  for (let i = 0; i < 3; i++) put(c.parts, box(0.12, 0.07, 0.02), cx - 0.24 + i * 0.24, 0.45, cz + 0.29, 0xf4f4f4, 0);
  for (const s of [-1, 1]) put(c.parts, box(0.06, 0.1, 0.62), cx + s * 0.3, 0.06, cz, 0x5a5e66, 0.03);
});
// Encomiendas (Correo): pila de cajas de cartón con cinta.
def('ϋ', (c) => {
  if (c.theme !== 'gym_normal') return false;
  const cx = c.x + 0.5, cz = c.y + 0.5;
  const pk = (x: number, y: number, z: number, w: number, h: number, ry: number, s: number) => {
    put(c.parts, box(w, h, w * 0.8), x, y + h / 2, z, 0xc8985a, 0.05, s, ry);
    put(c.parts, box(w + 0.005, 0.03, 0.05), x, y + h + 0.005, z, 0xe8d8a8, 0, s, ry);
  };
  pk(cx - 0.18, 0, cz + 0.1, 0.38, 0.3, 0.1, 1); pk(cx + 0.2, 0, cz + 0.05, 0.34, 0.26, -0.2, 2);
  pk(cx, 0, cz - 0.22, 0.4, 0.34, 0, 3); pk(cx - 0.02, 0.3, cz + 0.05, 0.3, 0.22, 0.35, 4);
});

// ---------------------------------------------------------------- Instituto de Colonización (Trinidad)
// Alambrado y tranquera: el alambre se tiende hacia los vecinos que siguen la línea (más alambrado, una tranquera o la
// pared), con un poste de madera en cada casillero. Bolsas de semilla apiladas en el galpón.
const LINE = 'ԜԝԞxϻ';
const joins = (c: FurnCtx) => ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).filter(([dx, dy]) => LINE.includes(c.ch(c.x + dx, c.y + dy) ?? '·'));
const POST = 0x6a4424, POST_TOP = 0x8a5e34, WIRE = 0xb8bcc4;
def('Ԝ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, cyl(0.05, 0.06, 0.78, 6), cx, 0.39, cz, POST, 0.06, c.x + c.y);
  put(c.parts, cyl(0.065, 0.05, 0.05, 6), cx, 0.8, cz, POST_TOP, 0.04);
  const sides = joins(c);
  for (const [dx, dy] of sides.length ? sides : ([[1, 0], [-1, 0]] as const)) {
    for (const h of [0.26, 0.46, 0.66]) {
      const wire = dx ? box(0.5, 0.015, 0.015) : box(0.015, 0.015, 0.5);
      put(c.parts, wire, cx + dx * 0.25, h, cz + dy * 0.25, WIRE, 0.02);
    }
  }
});
def('ԝ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  const j = joins(c);
  const alongX = !j.length || j.some(([dx]) => dx !== 0); // la tranquera sigue la línea del alambrado
  const rot = alongX ? 0 : Math.PI / 2;
  for (const s of [-1, 1]) {
    const px = alongX ? cx + s * 0.45 : cx, pz = alongX ? cz : cz + s * 0.45;
    put(c.parts, cyl(0.07, 0.08, 0.95, 6), px, 0.47, pz, POST, 0.06, s);
  }
  for (const h of [0.2, 0.38, 0.56, 0.74]) put(c.parts, box(0.84, 0.06, 0.04), cx, h, cz, 0xc89a5a, 0.05, h * 10, rot);
  for (const s of [-1, 1]) put(c.parts, box(0.05, 0.6, 0.045), cx + (alongX ? s * 0.38 : 0), 0.47, cz + (alongX ? 0 : s * 0.38), 0xa87a44, 0.04, s, rot);
  const brace = box(0.92, 0.05, 0.035);
  brace.rotateZ(Math.atan2(0.54, 0.76));
  put(c.parts, brace, cx, 0.47, cz, 0xb8884c, 0.04, 3, rot);
  put(c.parts, box(0.07, 0.07, 0.07), cx + (alongX ? 0.36 : 0), 0.5, cz + (alongX ? 0 : 0.36), 0xf2c02a, 0); // el candado del alambre
});
def('ϼ', (c) => {
  if (c.theme === 'gym_lucha') {
    // trinchera de bolsas de arena del Cuartel de la Frontera
    const cx = c.x + 0.5, cz = c.y + 0.5;
    const bag = (x: number, y: number, z: number, ry: number, col: number, s: number) => {
      const g = box(0.42, 0.2, 0.26);
      put(c.parts, g, x, y + 0.1, z, col, 0.06, s, ry);
      put(c.parts, box(0.34, 0.05, 0.2), x, y + 0.21, z, col, 0.05, s + 5, ry);
    };
    bag(cx - 0.22, 0, cz + 0.16, 0.08, 0xc8b078, 1);
    bag(cx + 0.22, 0, cz + 0.14, -0.06, 0xb89e66, 2);
    bag(cx - 0.2, 0, cz - 0.16, -0.05, 0xb0965e, 3);
    bag(cx + 0.22, 0, cz - 0.15, 0.07, 0xc2aa72, 4);
    bag(cx, 0.22, cz + 0.08, 0.04, 0xd4be86, 5);
    bag(cx + 0.04, 0.22, cz - 0.16, -0.06, 0xc0a66e, 6);
    bag(cx - 0.02, 0.43, cz - 0.02, 0.02, 0xd8c48c, 7);
    return;
  }
  if (c.theme !== 'gym_tierra') return false;
  const cx = c.x + 0.5, cz = c.y + 0.5;
  const sack = (x: number, y: number, z: number, ry: number, col: number, band: number, s: number) => {
    put(c.parts, box(0.36, 0.24, 0.26), x, y + 0.12, z, col, 0.06, s, ry);
    put(c.parts, box(0.3, 0.06, 0.2), x, y + 0.27, z, col, 0.06, s + 1, ry);
    put(c.parts, box(0.37, 0.05, 0.27), x, y + 0.1, z, band, 0.02, s + 2, ry);
  };
  sack(cx - 0.19, 0, cz + 0.12, 0.1, 0xe8dcc0, 0xc83a2a, 1);
  sack(cx + 0.19, 0, cz + 0.1, -0.15, 0xe0d0a8, 0x2a6ab0, 2);
  sack(cx, 0.26, cz + 0.02, 0.05, 0xf0e6cc, 0x3f8a34, 3);
  put(c.parts, box(0.36, 0.2, 0.24), cx + 0.02, 0.1, cz - 0.24, 0xd8c8a0, 0.06, 4);
});
// Barrera de puesto de frontera (gimnasio de Rivera): poste oscuro con baliza amarilla y brazo a franjas rojas y blancas.
def('Ԙ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  const ns = c.ch(c.x, c.y - 1) === 'Ԙ' || c.ch(c.x, c.y + 1) === 'Ԙ';
  const ew = c.ch(c.x - 1, c.y) === 'Ԙ' || c.ch(c.x + 1, c.y) === 'Ԙ';
  const alongZ = ns && !ew;
  const rot = alongZ ? Math.PI / 2 : 0;
  // poste en el extremo izquierdo (o norte) de la barrera
  const head = alongZ ? c.ch(c.x, c.y - 1) !== 'Ԙ' : c.ch(c.x - 1, c.y) !== 'Ԙ';
  if (head) {
    const px = alongZ ? cx : c.x + 0.12, pz = alongZ ? c.y + 0.12 : cz;
    put(c.parts, box(0.18, 0.72, 0.18), px, 0.36, pz, 0x2c323c, 0.04, 1);
    put(c.parts, box(0.22, 0.08, 0.22), px, 0.04, pz, 0x4a5260, 0.03, 2);
    c.glow.push(paint(at(box(0.12, 0.1, 0.12), px, 0.77, pz), C(0xf2c02a), 0));
  }
  // brazo horizontal a franjas rojas y blancas
  for (let i = 0; i < 4; i++) {
    const off = -0.375 + i * 0.25;
    const bx = alongZ ? cx : cx + off, bz = alongZ ? cz + off : cz;
    put(c.parts, box(0.25, 0.11, 0.08), bx, 0.54, bz, i % 2 === 0 ? 0xf4f4f0 : 0xd83a3a, 0.02, i, rot);
  }
});
// Consola de puesto de control en el Cuartel de la Frontera: pedestal metálico con baliza roja/verde.
for (const [ch, on] of [['ԑ', false], ['Ԓ', true]] as const) {
  def(ch, (c) => {
    if (c.theme !== 'gym_lucha') return false;
    const cx = c.x + 0.5, cz = c.y + 0.5;
    put(c.parts, box(0.56, 0.08, 0.48), cx, 0.04, cz, 0x3a424c, 0.03, 1);
    put(c.parts, box(0.34, 0.56, 0.32), cx, 0.36, cz, 0x4e5a4e, 0.04, 2);
    const top = box(0.46, 0.18, 0.38); top.rotateX(0.22);
    put(c.parts, top, cx, 0.68, cz + 0.02, 0x2c3438, 0.03, 3);
    c.glow.push(paint(at(box(0.28, 0.08, 0.14), cx, 0.78, cz - 0.04), C(on ? 0x5ae08a : 0xe84a3a), 0));
  });
}

// ---------------------------------------------------------------- Frigorífico del Anglo
// En el frigorífico la N es mueble de la planta: en fila, una estantería de cámara (parantes azules, largueros naranja,
// cajas y bloques de carne envuelta); sola, un archivador de chapa con cajones y la lucecita verde de su dibujo.
const STEEL = 0x8aa6bc, STEEL_DARK = 0x3e5468;
def('N', (c) => {
  if (c.theme !== 'frigorifico') return false;
  const row = c.ch(c.x - 1, c.y) === 'N' || c.ch(c.x + 1, c.y) === 'N';
  if (row) {
    const { x0, x1, w, e, cx, len } = span(c, 'N', 0.03);
    const cz = c.y + 0.5, d = 0.78, h = 1.0;
    for (const [px, on] of [[x0 + 0.03, !w], [x1 - 0.03, true]] as const) {
      if (!on) continue;
      for (const pz of [cz - d / 2 + 0.03, cz + d / 2 - 0.03]) put(c.parts, box(0.05, h, 0.05), px, h / 2, pz, 0x2a5a9a, 0.03, c.x);
    }
    for (const sy of [0.06, 0.38, 0.7]) {
      for (const pz of [cz - d / 2 + 0.03, cz + d / 2 - 0.03]) put(c.parts, box(len, 0.05, 0.04), cx, sy, pz, 0xf28a2a, 0.03, c.x + sy * 10);
      put(c.parts, box(len - 0.02, 0.02, d - 0.06), cx, sy + 0.015, cz, 0xa8b4c0, 0.03, c.y);
      // carga: cajas de cartón, bloques blancos de carne envuelta, alguna caja de plástico azul
      let px = x0 + 0.06, i = 0;
      while (px < x1 - 0.12) {
        const bw = 0.2 + rnd(c.x, c.y, sy * 30 + i) * 0.14;
        const ww = Math.min(bw, x1 - 0.06 - px);
        const r = rnd(c.x, c.y, sy * 50 + i + 7);
        if (r > 0.18) {
          const col = r > 0.62 ? 0xc8945a : r > 0.32 ? 0xeef2f4 : 0x2a7ac8;
          const bh = 0.14 + rnd(c.x, c.y, sy * 70 + i) * 0.12;
          put(c.parts, box(ww - 0.03, bh, d - 0.16), px + ww / 2, sy + 0.03 + bh / 2, cz, col, 0.06, i + sy * 9);
          if (col === 0xeef2f4) put(c.parts, box(ww - 0.02, 0.025, d - 0.15), px + ww / 2, sy + 0.03 + bh * 0.6, cz, 0xd85a5a, 0.03, i);
        }
        px += bw; i++;
      }
    }
    return;
  }
  const cx = c.x + 0.5, cz = c.y + 0.4;
  put(c.parts, box(0.62, 0.98, 0.52), cx, 0.49, cz, STEEL, 0.03, c.x);
  put(c.parts, box(0.66, 0.04, 0.56), cx, 1.0, cz, 0xb0c4d4, 0.03);
  for (let i = 0; i < 4; i++) {
    const dy = 0.15 + i * 0.22;
    put(c.parts, box(0.54, 0.18, 0.02), cx, dy, cz + 0.265, 0x9cb6cc, 0.03, i);
    put(c.parts, box(0.16, 0.03, 0.03), cx, dy + 0.04, cz + 0.28, STEEL_DARK, 0);
    put(c.parts, box(0.1, 0.04, 0.01), cx, dy - 0.03, cz + 0.28, 0xf4f4ee, 0);
  }
  c.glow.push(paint(at(box(0.04, 0.04, 0.02), cx + 0.22, 0.92, cz + 0.27), C(0x6ae0a0), 0));
  // una carpeta encima, de vez en cuando
  if (rnd(c.x, c.y, 3) > 0.5) put(c.parts, box(0.24, 0.05, 0.3), cx - 0.08, 1.045, cz, 0x2a5ab0, 0.03, c.y, 0.2);
});
// Riel de reses: dos parantes, el riel de arriba con sus ganchos y dos medias reses colgando (en la fila de estantes).
def('ϻ', (c) => {
  if (c.theme !== 'frigorifico') return false;
  const cx = c.x + 0.5, cz = c.y + 0.5;
  for (const s of [-1, 1]) put(c.parts, box(0.06, 1.15, 0.06), cx + s * 0.44, 0.575, cz, 0x6a7280, 0.03, s);
  put(c.parts, box(0.96, 0.06, 0.08), cx, 1.12, cz, 0xa8b4c0, 0.03, c.x);
  for (const s of [-1, 1]) {
    const hx = cx + s * 0.22;
    put(c.parts, cyl(0.008, 0.008, 0.16, 4), hx, 1.01, cz, 0xd8dee4, 0);
    put(c.parts, new THREE.TorusGeometry(0.035, 0.008, 4, 8, Math.PI), hx, 0.92, cz, 0xd8dee4, 0);
    // media res: un cuerpo alargado rojo, la grasa clara de un lado y el hueso arriba
    const body = sph(0.15, 8, 6); body.scale(1, 2.3, 0.75);
    put(c.parts, body, hx, 0.52, cz, 0xc85a5a, 0.06, c.x + s);
    const fat = sph(0.12, 6, 5); fat.scale(0.6, 2.1, 0.7);
    put(c.parts, fat, hx + s * 0.07, 0.55, cz + 0.04, 0xf0d8c8, 0.05, s);
    put(c.parts, cyl(0.025, 0.03, 0.14, 5), hx, 0.88, cz, 0xf4ece0, 0.03);
  }
  put(c.parts, box(0.9, 0.02, 0.5), cx, 0.01, cz, 0x9a2a2a, 0.04, c.y); // la bandeja de goteo
});
// Puerta de la cámara de frío: marco de chapa, la hoja aislada blanca con su burlete, la manija grande y una mirilla.
def('ӻ', (c) => {
  if (c.theme !== 'frigorifico') return false;
  const cx = c.x + 0.5;
  put(c.parts, box(1, 1.05, 0.7), cx, 0.525, c.y + 0.35, 0x6f8aa2, 0.03, c.x);
  put(c.parts, box(0.86, 0.98, 0.06), cx, 0.49, c.y + 0.73, STEEL_DARK, 0.02);
  put(c.parts, box(0.76, 0.92, 0.1), cx, 0.47, c.y + 0.77, 0xdce8f2, 0.02, c.y);
  put(c.parts, box(0.76, 0.04, 0.11), cx, 0.6, c.y + 0.77, 0x9cb6cc, 0);
  put(c.parts, box(0.2, 0.12, 0.02), cx - 0.18, 0.78, c.y + 0.83, 0x8ac8f0, 0.02);
  put(c.parts, box(0.05, 0.26, 0.05), cx + 0.26, 0.48, c.y + 0.85, 0x2a2a32, 0);
  put(c.parts, box(0.14, 0.04, 0.05), cx + 0.21, 0.6, c.y + 0.86, 0xc8d4de, 0);
  put(c.parts, box(0.4, 0.03, 0.02), cx - 0.12, 0.16, c.y + 0.83, 0x8ac8f0, 0);
});
// Escalera del frigorífico: escalones de chapa que suben hacia el fondo, con la franja amarilla y las barandas.
def('Ӻ', (c) => {
  // la Aduana y la Torre de Niebla dibujan su propia escalera; los demás llevan la de madera con alfombra, como la radio
  if (c.theme === 'aduana' || c.theme === 'torre') return false;
  const wood = c.theme !== 'frigorifico' && c.theme !== 'represa';
  // en la radio, escalera de madera con alfombra roja y baranda de bronce
  const radio = wood;
  const cx = c.x + 0.5;
  for (let i = 0; i < 4; i++) {
    const h = 0.12 + i * 0.15, z1 = c.y + 1 - i * 0.22;
    put(c.parts, box(0.84, h, 0.22), cx, h / 2, z1 - 0.11, radio ? (i % 2 ? 0xb08a5e : 0xc8a47a) : i % 2 ? 0xc2d0dc : 0xd4e0ea, 0.02, i);
    put(c.parts, box(radio ? 0.5 : 0.84, 0.02, radio ? 0.22 : 0.04), cx, h + 0.005, z1 - (radio ? 0.11 : 0.02), radio ? 0xa8303a : 0xf2c02a, 0);
  }
  for (const s of [-1, 1]) {
    put(c.parts, box(0.05, 1.05, 1), cx + s * 0.45, 0.525, c.y + 0.5, radio ? 0x6a4a32 : 0x3e5468, 0.03, s);
    const rail = box(0.04, 0.04, 1.0); rail.rotateX(0.55);
    put(c.parts, rail, cx + s * 0.4, 0.75, c.y + 0.55, radio ? 0xe0b040 : 0xf2c02a, 0);
  }
});

// ---------------------------------------------------------------- Buquebus: puertas y caseta de cubierta
const SHIP_WHITE = 0xf2f5f8, SHIP_NAVY = 0x1e2a40, SHIP_BLUE = 0x2a5a9a;
const DECKHOUSE = 'ԡԢԣ';
const walkable = (c: FurnCtx, x: number, y: number) => { const t = c.ch(x, y); return t != null && !TILE_INFO[t]?.solid; };
/**
 * Puerta de barco vista de frente: marco azul oscuro, hoja de madera con ojo de buey, manija dorada, luz verde de salida
 * arriba y un felpudo azul delante. (cx, zf) es el medio del frente; ry la gira hacia el lado que mira.
 */
function shipDoor(c: FurnCtx, cx: number, zf: number, ry: number, parts = c.parts) {
  const s = Math.sin(ry), k = Math.cos(ry);
  // (u a lo ancho del frente, v hacia afuera) -> mundo
  const P = (u: number, y: number, v: number, g: THREE.BufferGeometry, col: number, list = parts) =>
    put(list, g, cx + u * k + v * s, y, zf - u * s + v * k, col, 0.03, c.x + c.y, ry);
  P(0, 0.49, 0.03, box(0.76, 0.98, 0.06), SHIP_NAVY);
  P(0, 0.45, 0.065, box(0.6, 0.86, 0.04), 0xa86a32);
  P(0, 0.2, 0.09, box(0.5, 0.025, 0.01), 0x8a5428);
  P(0, 0.33, 0.09, box(0.5, 0.025, 0.01), 0x8a5428);
  P(0, 0.67, 0.09, cyl(0.11, 0.11, 0.02, 10).rotateX(Math.PI / 2), SHIP_NAVY);
  P(0, 0.67, 0.1, cyl(0.08, 0.08, 0.02, 10).rotateX(Math.PI / 2), 0x9ad4ff, c.glow);
  P(0.2, 0.42, 0.1, box(0.07, 0.035, 0.05), 0xf2c02a);
  P(0, 1.03, 0.04, box(0.3, 0.09, 0.05), 0x3ad870, c.glow);
  P(0, 0.008, 0.2, box(0.7, 0.016, 0.32), SHIP_BLUE);
}
// Puerta suelta en una pared (pasillo, comedor, cubierta de arriba): un tramo de pared blanca con la puerta al frente.
// Las del frente de la caseta las arma la caseta.
def('Ϫ', (c) => {
  if (c.theme !== 'barco') return false;
  for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0]]) if (DECKHOUSE.includes(c.ch(c.x + dx, c.y + dy) ?? '#')) return true;
  const cx = c.x + 0.5, cz = c.y + 0.5;
  const ry = walkable(c, c.x, c.y + 1) ? 0 : walkable(c, c.x + 1, c.y) ? Math.PI / 2 : walkable(c, c.x - 1, c.y) ? -Math.PI / 2 : Math.PI;
  put(c.parts, box(1, 1.1, 1), cx, 0.55, cz, SHIP_WHITE, 0.03, c.x);
  put(c.parts, box(1.01, 0.1, 1.01), cx, 0.05, cz, SHIP_BLUE, 0.02, c.x);
  shipDoor(c, cx + 0.5 * Math.sin(ry), cz + 0.5 * Math.cos(ry), ry);
});
// Caseta de la cubierta principal: un solo volumen blanco con ventanales, techo con baranda, dos chimeneas, mástil con
// radar, balsas salvavidas en sus contenedores y ventiladores. La arma el casillero de arriba a la izquierda.
def(DECKHOUSE, (c) => {
  const inS = (x: number, y: number) => { const t = c.ch(x, y); return t != null && (DECKHOUSE + 'Ϫ').includes(t); };
  if (inS(c.x - 1, c.y) || inS(c.x, c.y - 1)) return; // otro casillero de la caseta: ya está armada
  let x1 = c.x, y1 = c.y;
  while (inS(x1 + 1, c.y)) x1++;
  while (inS(c.x, y1 + 1)) y1++;
  const x0 = c.x, z0 = c.y, w = x1 - x0 + 1, d = y1 - z0 + 1;
  // detrás de la caseta el jugador queda tapado: toda la caseta se vuelve transparente mientras camina por ahí
  const L = c.fade?.parts ?? c.parts;
  c.fade?.zone(x0 - 1, z0 - 2, x1 + 1, y1 - 1);
  const mx = x0 + w / 2, mz = z0 + d / 2, H = 1.05, zf = y1 + 1 - 0.05;
  put(L, box(w - 0.1, H, d - 0.1), mx, H / 2, mz, SHIP_WHITE, 0.02, x0);
  put(L, box(w - 0.06, 0.12, d - 0.06), mx, 0.06, mz, SHIP_BLUE, 0.02, x0);
  put(L, box(w - 0.06, 0.05, d - 0.06), mx, 0.44, mz, SHIP_BLUE, 0.02, z0);
  // ventanales al frente (no sobre las puertas) y ojos de buey a los costados
  const doors: number[] = [];
  for (let x = x0; x <= x1; x++) if (c.ch(x, y1) === 'Ϫ') doors.push(x);
  for (let x = x0; x <= x1; x++) {
    if (doors.includes(x)) continue;
    put(L, box(0.78, 0.3, 0.02), x + 0.5, 0.72, zf + 0.01, SHIP_NAVY, 0.02, x);
    put(L, box(0.7, 0.24, 0.02), x + 0.5, 0.72, zf + 0.02, 0x2a3550, 0.03, x);
    put(L, box(0.7, 0.04, 0.02), x + 0.5, 0.82, zf + 0.025, 0x5a9ad8, 0.02, x);
  }
  for (const sx of [x0 + 0.05, x1 + 1 - 0.05]) for (let z = z0; z <= y1; z++) {
    put(L, cyl(0.12, 0.12, 0.04, 10).rotateZ(Math.PI / 2), sx, 0.72, z + 0.5, SHIP_NAVY, 0.02, z);
    put(L, cyl(0.09, 0.09, 0.05, 10).rotateZ(Math.PI / 2), sx, 0.72, z + 0.5, 0x5a9ad8, 0.02, z);
  }
  for (const x of doors) shipDoor(c, x + 0.5, zf, 0, L);
  // techo con borde y baranda blanca
  put(L, box(w + 0.04, 0.07, d + 0.04), mx, H + 0.035, mz, 0xc8d4de, 0.03, x0);
  const top = H + 0.07, rail = 0.26;
  for (const [ax, az, bx, bz] of [[x0, z0, x1 + 1, z0], [x0, y1 + 1, x1 + 1, y1 + 1], [x0, z0, x0, y1 + 1], [x1 + 1, z0, x1 + 1, y1 + 1]]) {
    const len = Math.hypot(bx - ax, bz - az), along = bx !== ax;
    const ex = (ax + bx) / 2 + (along ? 0 : ax === x0 ? 0.04 : -0.04), ez = (az + bz) / 2 + (along ? (az === z0 ? 0.04 : -0.04) : 0);
    put(L, along ? box(len - 0.06, 0.03, 0.03) : box(0.03, 0.03, len - 0.06), ex, top + rail, ez, 0xf8fafc, 0.02);
    put(L, along ? box(len - 0.06, 0.02, 0.02) : box(0.02, 0.02, len - 0.06), ex, top + rail * 0.5, ez, 0xf8fafc, 0.02);
    const n = Math.round(len / 0.5);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      put(L, box(0.03, rail, 0.03), ax + (bx - ax) * t + (along ? 0 : ex - ax), top + rail / 2, az + (bz - az) * t + (along ? ez - az : 0), 0xf8fafc, 0.02);
    }
  }
  // chimeneas: blancas con franja azul y boca negra
  const funnels: number[] = [];
  for (let z = z0; z <= y1; z++) for (let x = x0; x <= x1; x++) {
    if (c.ch(x, z) !== 'ԣ') continue;
    funnels.push(x + 0.5);
    const fx = x + 0.5, fz = z + 0.5, fh = 0.95;
    put(L, cyl(0.3, 0.36, fh, 10).scale(1, 1, 0.78), fx, top + fh / 2, fz, 0xf4f8fc, 0.03, x);
    put(L, cyl(0.31, 0.33, 0.16, 10).scale(1, 1, 0.78), fx, top + fh * 0.62, fz, SHIP_BLUE, 0.02, x);
    put(L, cyl(0.31, 0.31, 0.1, 10).scale(1, 1, 0.78), fx, top + fh - 0.04, fz, 0x1a1a24, 0.02, x);
    put(L, cyl(0.24, 0.24, 0.02, 10).scale(1, 1, 0.78), fx, top + fh + 0.01, fz, 0x0a0a10, 0);
  }
  // mástil con radar y luz roja, en el medio
  const mastH = 1.25;
  put(L, cyl(0.03, 0.045, mastH, 6), mx, top + mastH / 2, z0 + 1, 0xd8dde4, 0.02);
  put(L, box(0.5, 0.03, 0.03), mx, top + mastH * 0.75, z0 + 1, 0xd8dde4, 0.02);
  put(L, box(0.5, 0.05, 0.08), mx, top + mastH + 0.03, z0 + 1, 0x3a3a46, 0.03);
  put(c.glow, sph(0.04), mx, top + mastH + 0.1, z0 + 1, 0xff4a3a, 0);
  // balsas salvavidas en sus contenedores, en fila sobre el borde del frente (lejos de chimeneas y mástil)
  for (let x = x0 + 0.8; x <= x1 + 0.3; x += 1.2) {
    if (funnels.some((f) => Math.abs(f - x) < 0.6) || Math.abs(x - mx) < 0.5) continue;
    const rz = y1 + 0.55;
    put(L, box(0.36, 0.06, 0.22), x, top + 0.03, rz, 0x5a5e66, 0.03);
    put(L, cyl(0.12, 0.12, 0.44, 8).rotateZ(Math.PI / 2), x, top + 0.17, rz, 0xf4f4f4, 0.03, Math.round(x * 3));
    for (const s of [-0.12, 0.12]) put(L, cyl(0.125, 0.125, 0.05, 8).rotateZ(Math.PI / 2), x + s, top + 0.17, rz, 0xd83a3a, 0.02);
  }
  // ventiladores de hongo en las esquinas de atrás
  for (const vx of [x0 + 0.5, x1 + 0.5]) {
    put(L, cyl(0.06, 0.07, 0.32, 7), vx, top + 0.16, z0 + 0.45, 0xe8eef4, 0.03);
    put(L, cyl(0.15, 0.1, 0.1, 8), vx, top + 0.36, z0 + 0.45, 0xe8eef4, 0.03);
    put(L, cyl(0.11, 0.11, 0.02, 8), vx, top + 0.42, z0 + 0.45, 0x2a2a34, 0);
  }
});

// ---------------------------------------------------------------- Radio de Salto
// Consolas del control, mesas de estudio con micrófonos, vidrios, puertas acolchadas con la luz de «al aire», estantes de
// discos de la discoteca, el rack del transmisor y la puerta de la dirección. Los tabiques de adentro miden 0,55 (maqueta
// cortada): vidrios y puertas de estudio van a esa altura; la puerta de la dirección está en la pared del fondo (1,05).
const RADIO_WALL = 0xd4c8ae, RADIO_WOOD = 0x8a5e3c, RADIO_DARK = 0x1e2029, RADIO_RED = 0xff3a2a;
const PART_H = 0.55;
/** Consola: mueble con la tapa inclinada, faders y perillas, dos parlantes de monitor y, en las del control, el selector. */
function radioConsole(c: FurnCtx, sel: 'A' | 'B' | null) {
  const { cx, len, w, e } = span(c, 'ԤԥԦ', 0.05);
  const cz = c.y + 0.55;
  put(c.parts, box(len, 0.42, 0.62), cx, 0.21, cz, 0x3a2a20, 0.03, c.x);
  const top = box(len, 0.06, 0.66); top.rotateX(0.32);
  put(c.parts, top, cx, 0.47, cz, RADIO_DARK, 0.03, c.y);
  // faders y perillas sobre la tapa (sigue la inclinación: más alto atrás)
  const n = Math.max(3, Math.round(len * 6));
  for (let i = 0; i < n; i++) {
    const fx = cx - len / 2 + (i + 0.5) * (len / n);
    const z = cz + 0.12, y = 0.47 + 0.06 - 0.12 * Math.tan(0.32) + 0.02;
    put(c.parts, box(0.03, 0.02, 0.16), fx, y, z, 0x0a0a10, 0);
    put(c.parts, box(0.05, 0.035, 0.03), fx, y + 0.02, z + (rnd(c.x + i, c.y) - 0.5) * 0.12, 0xf4f4f0, 0);
    put(c.parts, cyl(0.018, 0.018, 0.03, 6), fx, 0.55, cz - 0.12, [0xe8c040, 0xe84a3a, 0x5ab0e8][i % 3], 0);
  }
  // vúmetros: tira que brilla en el borde de atrás
  put(c.glow, box(len * 0.6, 0.04, 0.02), cx, 0.6, cz - 0.3, 0x5ae08a, 0);
  if (!w) put(c.parts, box(0.16, 0.24, 0.16), cx - len / 2 + 0.1, 0.66, cz - 0.24, 0x14141a, 0.03, c.x + 1); // monitor
  if (!e) put(c.parts, box(0.16, 0.24, 0.16), cx + len / 2 - 0.1, 0.66, cz - 0.24, 0x14141a, 0.03, c.x + 2);
  if (sel) {
    // selector de estudio: una perilla grande y la luz roja (A al aire) o verde (A libre, B al aire)
    put(c.parts, cyl(0.06, 0.07, 0.05, 8), cx + len / 2 - 0.22, 0.56, cz + 0.02, 0xc8c8d0, 0.02);
    put(c.glow, sph(0.05), cx + len / 2 - 0.22, 0.66, cz - 0.12, sel === 'A' ? RADIO_RED : 0x5ae08a, 0);
  }
}
def('Ԥ', (c) => radioConsole(c, 'A'));
def('ԥ', (c) => radioConsole(c, 'B'));
def('Ԧ', (c) => radioConsole(c, null));
// Mesa redonda del estudio: pie central, tapa de madera, dos micrófonos en brazos articulados con filtro, auriculares.
def('ԧ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.55;
  put(c.parts, cyl(0.42, 0.42, 0.05, 12), cx, 0.47, cz, 0xa8784e, 0.03, c.x);
  put(c.parts, cyl(0.43, 0.43, 0.02, 12), cx, 0.44, cz, 0x3e2a1c, 0.02);
  put(c.parts, cyl(0.06, 0.1, 0.44, 6), cx, 0.22, cz, 0x2a2a30, 0.03);
  put(c.parts, cyl(0.2, 0.22, 0.03, 8), cx, 0.015, cz, 0x2a2a30, 0.03);
  for (const s of [-1, 1]) {
    // micrófono de estudio en su brazo: base, columna, brazo hacia la mesa, cuerpo grande con rejilla y filtro anti-pop
    const mx = cx + s * 0.22, mz = cz - 0.2 + (s > 0 ? 0.22 : 0); // en diagonal, no en espejo
    put(c.parts, cyl(0.05, 0.05, 0.03, 8), mx, 0.505, mz, 0x1a1a20, 0);
    put(c.parts, cyl(0.016, 0.016, 0.34, 5), mx, 0.68, mz, 0x2a2a32, 0);
    const arm = cyl(0.014, 0.014, 0.3, 5); arm.rotateX(1.0);
    put(c.parts, arm, mx, 0.9, mz + 0.12, 0x2a2a32, 0);
    const mic = cyl(0.06, 0.055, 0.2, 10); mic.rotateX(Math.PI / 2 - 0.35);
    put(c.parts, mic, mx, 0.92, mz + 0.28, 0x9aa0ac, 0.03);
    const grill = sph(0.065, 8, 6); put(c.parts, grill, mx, 0.95, mz + 0.36, 0xdce0e8, 0.03);
    put(c.parts, cyl(0.09, 0.09, 0.012, 12).rotateX(Math.PI / 2 - 0.35), mx, 0.96, mz + 0.45, 0x14141a, 0);
    // auriculares sobre la mesa, del lado del invitado
    put(c.parts, new THREE.TorusGeometry(0.08, 0.016, 4, 10, Math.PI).rotateX(-Math.PI / 2), mx, 0.51, cz + 0.2, 0x14141a, 0);
    for (const k of [-1, 1]) put(c.parts, cyl(0.04, 0.04, 0.03, 8), mx + k * 0.08, 0.51, cz + 0.2, 0xc83a3a, 0);
  }
  // una taza de mate o de café y unas hojas con el guion
  put(c.parts, box(0.18, 0.01, 0.24), cx, 0.5, cz + 0.08, 0xf4f4ee, 0, c.x, 0.2);
  put(c.parts, cyl(0.04, 0.035, 0.08, 8), cx - 0.02, 0.53, cz - 0.1, 0xe8e0d0, 0.03);
});
// Vidrio del estudio: antepecho de madera, el vidrio celeste y el marco oscuro, a la altura de los tabiques.
def('Ԩ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  const isG = (x: number, y: number) => c.ch(x, y) === 'Ԩ';
  const vert = isG(c.x, c.y - 1) || isG(c.x, c.y + 1);
  const [w, d] = vert ? [0.34, 1] : [1, 0.34];
  put(c.parts, box(w, 0.26, d), cx, 0.13, cz, 0x7a5438, 0.03, c.x);
  put(c.parts, box(w, 0.03, d), cx, 0.275, cz, 0x9a6e4a, 0.02);
  // el vidrio: grueso para que se lea desde arriba, celeste con un reflejo blanco
  const gh = PART_H - 0.29;
  put(c.parts, box(vert ? 0.12 : 1, gh, vert ? 1 : 0.12), cx, 0.29 + gh / 2, cz, 0x8ac4e4, 0.03, c.y);
  put(c.parts, box(vert ? 0.13 : 0.2, gh * 0.7, vert ? 0.2 : 0.13), vert ? cx : cx - 0.2, 0.29 + gh / 2, vert ? cz - 0.2 : cz, 0xe0f4ff, 0);
  put(c.parts, box(vert ? 0.16 : 1, 0.03, vert ? 1 : 0.16), cx, PART_H + 0.015, cz, 0x2a2e38, 0.02);
});
/** Tramo de tabique con la puerta del estudio: cerrada (hoja acolchada bordó y luz roja prendida) o abierta (hoja contra el marco). */
function studioDoor(c: FurnCtx, open: boolean) {
  const cx = c.x + 0.5, zf = c.y + 1;
  for (const s of [-1, 1]) put(c.parts, box(0.12, PART_H, 1), cx + s * 0.44, PART_H / 2, c.y + 0.5, RADIO_WALL, 0.03, s);
  // la caja de la luz arriba del vano: roja y prendida con el estudio al aire, apagada si se puede pasar
  put(c.parts, box(0.76, 0.06, 0.3), cx, PART_H + 0.03, c.y + 0.6, 0x2a1c14, 0);
  put(open ? c.parts : c.glow, box(0.5, 0.12, 0.2), cx, PART_H + 0.1, c.y + 0.6, open ? 0x4a2a28 : RADIO_RED, 0);
  if (open) {
    // la hoja abierta, pegada al marco, del lado de adentro del estudio
    put(c.parts, box(0.06, PART_H - 0.06, 0.7), cx - 0.33, (PART_H - 0.06) / 2, c.y + 0.1 - 0.35 + 0.35, 0x7a2a34, 0.03, c.x);
    put(c.parts, box(0.6, 0.015, 0.9), cx, 0.008, c.y + 0.5, 0x3a3e4c, 0.02);
    return;
  }
  put(c.parts, box(0.76, PART_H, 0.5), cx, PART_H / 2, c.y + 0.5, 0x5a2a24, 0.03, c.x);
  put(c.parts, box(0.7, PART_H - 0.04, 0.06), cx, (PART_H - 0.04) / 2, zf - 0.22, 0x8a2e3a, 0.04, c.y);
  for (const [dx, dy] of [[-0.18, 0.13], [0.18, 0.13], [-0.18, 0.36], [0.18, 0.36], [0, 0.25]]) put(c.parts, sph(0.03, 5, 4), cx + dx, dy, zf - 0.19, 0xb8505c, 0);
  put(c.parts, box(0.12, 0.035, 0.05), cx + 0.24, 0.25, zf - 0.17, 0xe0b040, 0);
}
def('ԩ', (c) => studioDoor(c, false));
def('Ԫ', (c) => studioDoor(c, true));
// Estante de la discoteca: mueble de madera con dos repisas de discos de lomo de colores (en fila, un solo mueble).
def('ԫ', (c) => {
  const { x0, x1, w, e, cx, len } = span(c, 'ԫ', 0.04);
  const cz = c.y + 0.5, d = 0.5, h = 0.95;
  put(c.parts, box(len, 0.04, d), cx, h, cz, 0x3e2a1c, 0.03, c.x);
  put(c.parts, box(len, h, 0.03), cx, h / 2, cz - d / 2 + 0.015, 0x5a3e28, 0.03, c.y);
  if (!w) put(c.parts, box(0.04, h, d), x0 + 0.02, h / 2, cz, 0x3e2a1c, 0.03);
  if (!e) put(c.parts, box(0.04, h, d), x1 - 0.02, h / 2, cz, 0x3e2a1c, 0.03);
  const cols = [0xe84a3a, 0x2a2a2a, 0xf2c040, 0x3a7ad8, 0xf4f4f0, 0x5ab05a, 0xa84ad8, 0x2a2a2a];
  for (const sy of [0.03, 0.49]) {
    put(c.parts, box(len, 0.03, d), cx, sy, cz, 0x6a4a30, 0.03, c.x + sy * 9);
    let px = x0 + 0.05, i = 0;
    while (px < x1 - 0.05) {
      const t = 0.035 + rnd(c.x, c.y, sy * 40 + i) * 0.03;
      if (rnd(c.x, c.y, sy * 60 + i) > 0.08) put(c.parts, box(Math.min(t, x1 - 0.05 - px), 0.36, d - 0.1), px + t / 2, sy + 0.2, cz + 0.02, cols[(i * 3 + c.x + Math.round(sy * 7)) % cols.length], 0.05, i);
      px += t + 0.004; i++;
    }
  }
});
// Cartel de «al aire» sobre la pared del fondo: la caja roja encendida, un poco salida de la pared.
def('Ԭ', (c) => {
  put(c.parts, box(0.7, 0.26, 0.06), c.x + 0.5, 0.72, c.y + 1.02, 0x2a1c14, 0);
  put(c.glow, box(0.62, 0.19, 0.04), c.x + 0.5, 0.72, c.y + 1.05, RADIO_RED, 0);
});
// Rack del transmisor: gabinete negro alto con equipos, lucecitas que brillan y la manija del frente.
def('Ԯ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.45, h = 1.1;
  put(c.parts, box(0.7, h, 0.6), cx, h / 2, cz, 0x111218, 0.03, c.x);
  for (let i = 0; i < 5; i++) {
    const y = 0.15 + i * 0.19;
    put(c.parts, box(0.6, 0.14, 0.02), cx, y, cz + 0.31, 0x3a3e4c, 0.03, i);
    put(c.glow, box(0.03, 0.03, 0.02), cx - 0.24, y + 0.03, cz + 0.325, [0x5ae08a, 0xffb040, RADIO_RED][(i + c.x) % 3], 0);
    put(c.glow, box(0.14, 0.02, 0.02), cx + 0.12, y, cz + 0.325, 0x7ab8e0, 0);
  }
  put(c.parts, box(0.74, 0.04, 0.64), cx, h, cz, 0x2a2e38, 0.02);
});
// Puerta de la dirección: tramo de pared del fondo con la puerta de madera lustrada, la chapa dorada y el picaporte.
def('ԯ', (c) => {
  const cx = c.x + 0.5, zf = c.y + 1, h = 1.05;
  put(c.parts, box(1, h, 1), cx, h / 2, c.y + 0.5, RADIO_WALL, 0.03, c.x);
  put(c.parts, box(0.74, 0.92, 0.05), cx, 0.46, zf + 0.02, 0x2a1c14, 0.02);
  put(c.parts, box(0.64, 0.86, 0.05), cx, 0.43, zf + 0.04, 0x8a5a34, 0.04, c.y);
  for (const s of [-1, 1]) put(c.parts, box(0.2, 0.6, 0.02), cx + s * 0.15, 0.4, zf + 0.07, 0x6a4426, 0.03, s);
  put(c.parts, box(0.3, 0.08, 0.02), cx, 0.78, zf + 0.07, 0xe0b040, 0);
  put(c.parts, sph(0.035, 6, 4), cx + 0.22, 0.42, zf + 0.09, 0xe0b040, 0);
  put(c.parts, box(0.7, 0.016, 0.3), cx, 0.008, zf + 0.17, 0xa8303a, 0.02); // felpudo rojo
});

// ---------------------------------------------------------------- Aduana de Rivera
const ADU_GRAY = 0x9aa2ac, ADU_DARK = 0x3a4048, ADU_BLUE = 0x2a5a9a;
// Pórtico escáner de un carril: dos columnas, el dintel y la luz (roja: suena la alarma al pasar hacia adentro).
def('ႠႡ', (c) => {
  const on = c.ch(c.x, c.y) === 'Ⴀ';
  const cx = c.x + 0.5, cz = c.y + 0.5;
  for (const s of [-1, 1]) {
    put(c.parts, box(0.14, 1.0, 0.34), cx + s * 0.42, 0.5, cz, ADU_GRAY, 0.03, s);
    put(c.parts, box(0.04, 0.8, 0.3), cx + s * 0.35, 0.5, cz, 0x5a626c, 0.02, s);
  }
  put(c.parts, box(0.98, 0.16, 0.36), cx, 1.06, cz, ADU_DARK, 0.03, c.x);
  put(c.glow, box(0.3, 0.07, 0.04), cx, 1.06, cz + 0.19, on ? 0xff3a2a : 0x3ae07a, 0);
  put(c.parts, box(0.8, 0.012, 0.12), cx, 0.006, cz + 0.42, 0xf2c02a, 0); // línea de espera
});
// Máquina de rayos X: el cuerpo con el túnel, las cortinas, la cinta que sale y el monitor.
def('Ⴂ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, box(0.9, 0.7, 0.7), cx, 0.45, cz - 0.05, 0xc8ccd4, 0.03, c.x);
  put(c.parts, box(0.6, 0.36, 0.02), cx, 0.42, cz + 0.31, 0x14141a, 0);
  for (let i = 0; i < 4; i++) put(c.parts, box(0.12, 0.32, 0.01), cx - 0.21 + i * 0.14, 0.42, cz + 0.325, 0x3a3a44, 0.02, i);
  put(c.parts, box(0.9, 0.08, 0.3), cx, 0.28, cz + 0.42, 0x3a3e48, 0.02); // cinta (quieta)
  put(c.parts, box(0.3, 0.24, 0.06), cx + 0.25, 0.95, cz - 0.1, ADU_DARK, 0.02);
  put(c.glow, box(0.24, 0.16, 0.01), cx + 0.25, 0.95, cz - 0.065, 0x4a8ad8, 0);
});
// Postes con cinta de la fila: postes cromados en las puntas y la cinta roja colgando entre ellos.
def('Ⴃ', (c) => {
  const { x0, x1, w, e, cx, len } = span(c, 'Ⴃ', 0.12);
  const cz = c.y + 0.5;
  for (const [px_, on] of [[x0, !w], [x1, !e], [c.x + 0.5, true]] as const) {
    if (!on) continue;
    put(c.parts, cyl(0.025, 0.025, 0.58, 6), px_, 0.29, cz, 0xd8dce4, 0.02);
    put(c.parts, cyl(0.1, 0.1, 0.03, 8), px_, 0.015, cz, 0x5a606c, 0.02);
  }
  put(c.parts, box(len, 0.04, 0.015), cx, 0.52, cz, 0xc8302a, 0.02, c.x);
});
// Panel de monitoreo: escritorio con dos pantallas (rojas con el escáner prendido, verdes apagado) y la perilla.
def('ႤႥ', (c) => {
  const on = c.ch(c.x, c.y) === 'Ⴅ';
  const cx = c.x + 0.5, cz = c.y + 0.45;
  put(c.parts, box(0.92, 0.5, 0.6), cx, 0.25, cz, 0x4a5260, 0.03, c.x);
  put(c.parts, box(0.94, 0.04, 0.62), cx, 0.52, cz, 0x6a7480, 0.02);
  for (const s of [-1, 1]) {
    put(c.parts, box(0.36, 0.28, 0.05), cx + s * 0.22, 0.74, cz - 0.12, ADU_DARK, 0.02, s);
    put(c.glow, box(0.3, 0.22, 0.01), cx + s * 0.22, 0.74, cz - 0.09, on ? 0x3ae07a : 0xff3a2a, 0);
  }
  put(c.glow, cyl(0.05, 0.05, 0.03, 8), cx + 0.3, 0.55, cz + 0.18, on ? 0x3ae07a : 0xff3a2a, 0);
});
// Cabina de control: mostrador de madera, franja azul y el vidrio arriba (en fila, se unen).
def('Ⴆ', (c) => {
  const { cx, len } = span(c, 'Ⴆ', 0.04);
  const cz = c.y + 0.5;
  put(c.parts, box(len, 0.5, 0.5), cx, 0.25, cz, 0xa8784e, 0.04, c.x);
  put(c.parts, box(len, 0.06, 0.52), cx, 0.5, cz, ADU_BLUE, 0.02);
  put(c.parts, box(len, 0.4, 0.03), cx, 0.74, cz - 0.1, 0xb8e2f6, 0.02, c.y);
  put(c.parts, box(len, 0.03, 0.06), cx, 0.95, cz - 0.1, 0x5a626c, 0.02);
  put(c.parts, box(0.08, 0.06, 0.08), cx - 0.2, 0.56, cz + 0.1, 0xc83a3a, 0); // sello
});
// Estante de decomisos: estructura metálica con cajas, botellas y una cubierta.
def('Ⴇ', (c) => {
  const { cx, len, x0, x1, w, e } = span(c, 'Ⴇ', 0.05);
  const cz = c.y + 0.5;
  for (const [lx, on] of [[x0 + 0.03, !w], [x1 - 0.03, !e]] as const) if (on) for (const lz of [cz - 0.28, cz + 0.28]) put(c.parts, box(0.04, 1.1, 0.04), lx, 0.55, lz, ADU_DARK, 0.02);
  for (const y of [0.08, 0.5, 0.92]) put(c.parts, box(len, 0.04, 0.6), cx, y, cz, 0x6a7078, 0.03, c.x);
  put(c.parts, box(0.34, 0.3, 0.4), c.x + 0.3, 0.25, cz, 0xc8904a, 0.05, c.y);
  put(c.parts, cyl(0.16, 0.16, 0.12, 10).rotateX(Math.PI / 2), c.x + 0.72, 0.27, cz, 0x1e1e24, 0.03);
  for (let i = 0; i < 3; i++) put(c.parts, cyl(0.035, 0.035, 0.24, 6), c.x + 0.25 + i * 0.12, 0.64, cz, 0x3a8a4a, 0.04, i);
  put(c.parts, box(0.3, 0.2, 0.3), c.x + 0.72, 0.62, cz, 0xe8e0c8, 0.03);
});
// Pallet de decomisos: tarima, cajas envueltas en film y la cinta roja.
def('Ⴈ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5, ry = (rnd(c.x, c.y) - 0.5) * 0.2;
  put(c.parts, box(0.86, 0.1, 0.8), cx, 0.05, cz, 0x8a5a2e, 0.05, c.x, ry);
  put(c.parts, box(0.8, 0.56, 0.74), cx, 0.38, cz, 0xc8904a, 0.06, c.y, ry);
  put(c.parts, box(0.82, 0.08, 0.76), cx, 0.42, cz, 0xc8302a, 0.02, 0, ry);
  put(c.parts, box(0.81, 0.02, 0.75), cx, 0.67, cz, 0xe8eef4, 0.02, 1, ry);
});

// ---------------------------------------------------------------- Torre de Niebla
const FOG_WHITE = 0xe8eef4, TW_STEEL = 0x6a707c, PP_VIOLET = 0x5a3e8a;
// Difusor: caño que sale del piso, la boquilla en T y la válvula; soplando, las bocanadas de niebla encima.
def('ႪႫ', (c) => {
  const on = c.ch(c.x, c.y) === 'Ⴊ';
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, cyl(0.11, 0.13, 0.62, 8), cx, 0.31, cz, 0x8a929c, 0.03, c.x);
  put(c.parts, cyl(0.07, 0.07, 0.6, 8).rotateZ(Math.PI / 2), cx, 0.66, cz, TW_STEEL, 0.03);
  for (const s of [-1, 1]) put(c.parts, cyl(0.1, 0.06, 0.1, 8).rotateZ(Math.PI / 2), cx + s * 0.32, 0.66, cz, 0x4a5260, 0.02, s);
  put(c.parts, new THREE.TorusGeometry(0.11, 0.025, 5, 10), cx, 0.38, cz + 0.16, on ? 0xe83a2a : 0x3ac86a, 0.02);
  if (on) for (let i = 0; i < 4; i++) put(c.parts, sph(0.16 + rnd(c.x, c.y, i) * 0.1, 7, 5), cx + (rnd(c.x, c.y, i + 5) - 0.5) * 0.7, 0.85 + i * 0.16, cz + (rnd(c.x, c.y, i + 9) - 0.5) * 0.4, FOG_WHITE, 0.04, i);
});
// Cortina de niebla espesa: un banco de bocanadas blancas que llena el casillero hasta arriba.
def('Ⴌ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  for (let i = 0; i < 7; i++) {
    const r = 0.26 + rnd(c.x, c.y, i) * 0.16;
    put(c.parts, sph(r, 7, 5), cx + (rnd(c.x, c.y, i + 3) - 0.5) * 0.6, 0.2 + i * 0.17, cz + (rnd(c.x, c.y, i + 7) - 0.5) * 0.5, i % 2 ? FOG_WHITE : 0xd4d9e1, 0.05, i);
  }
});
// Tanque de niebla: cilindro alto con zunchos, la franja violeta del PP y el manómetro.
def('Ⴍ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, cyl(0.38, 0.38, 1.15, 12), cx, 0.6, cz, 0x8a96a4, 0.03, c.x);
  put(c.parts, sph(0.38, 12, 6).scale(1, 0.4, 1), cx, 1.18, cz, 0x9aa6b4, 0.03);
  put(c.parts, cyl(0.39, 0.39, 0.12, 12), cx, 0.85, cz, PP_VIOLET, 0.02);
  for (const y of [0.25, 0.55]) put(c.parts, cyl(0.39, 0.39, 0.03, 12), cx, y, cz, 0x4a5260, 0.02);
  put(c.parts, cyl(0.08, 0.08, 0.03, 10).rotateX(Math.PI / 2), cx, 0.45, cz + 0.39, 0xf4f4f0, 0);
});
// Núcleo del transmisor: gabinete con bobinas de cobre, cables y la baliza arriba (roja mientras emite).
def('ႯႰ', (c) => {
  const on = c.ch(c.x, c.y) === 'Ⴏ';
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, box(0.84, 0.9, 0.7), cx, 0.45, cz, 0x2a2e38, 0.03, c.x);
  for (let i = 0; i < 4; i++) put(c.parts, new THREE.TorusGeometry(0.2, 0.035, 5, 12).rotateX(Math.PI / 2), cx, 0.98 + i * 0.09, cz, 0xc88a3a, 0.03, i);
  put(c.parts, cyl(0.03, 0.03, 0.7, 5), cx, 1.3, cz, 0x8a929c, 0.02);
  put(on ? c.glow : c.parts, sph(0.08), cx, 1.68, cz, on ? 0xff3a2a : 0x5a5e66, 0);
  put(c.parts, box(0.86, 0.05, 0.72), cx, 0.06, cz, PP_VIOLET, 0.02);
});

// ---------------------------------------------------------------- Mi Zoo (boletería)
const ZOO_STEEL = 0xc8d0d8, ZOO_GREEN = 0x2f7a3a;
// Molinete: poste de acero, el cabezal con la luz verde y los tres brazos (uno cruzando el paso).
def('Ꭼ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, cyl(0.12, 0.14, 0.8, 8), cx, 0.4, cz, ZOO_STEEL, 0.03, c.x);
  put(c.parts, box(0.3, 0.14, 0.3), cx, 0.86, cz, 0x5a626c, 0.03);
  put(c.glow, box(0.1, 0.04, 0.02), cx, 0.9, cz + 0.16, 0x3ae07a, 0);
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI * 2) / 3;
    const arm = cyl(0.025, 0.025, 0.42, 6).rotateZ(Math.PI / 2).rotateY(a);
    put(c.parts, arm, cx + Math.cos(a) * 0.21, 0.66, cz - Math.sin(a) * 0.21, 0xeef2f6, 0.02, k);
  }
});
// Barra de los molinetes: dos caños horizontales con postes (en fila, se unen con la vecina y con el molinete).
def('Ꭽ', (c) => {
  const { x0, x1, w, e, cx, len } = span(c, 'ᎭᎬ', 0.05);
  const cz = c.y + 0.5;
  for (const [lx, on] of [[x0 + 0.04, !w], [x1 - 0.04, !e], [c.x + 0.5, true]] as const) if (on) put(c.parts, cyl(0.03, 0.03, 0.75, 6), lx, 0.375, cz, ZOO_STEEL, 0.02);
  for (const y of [0.72, 0.42]) put(c.parts, box(len, 0.05, 0.05), cx, y, cz, ZOO_STEEL, 0.02, c.x);
});
// Ventanilla de la boletería: mostrador de madera con franja verde, vidrio arriba con la rejilla, y la caja.
def('Ꭾ', (c) => {
  const { cx, len } = span(c, 'Ꭾ', 0.02);
  const cz = c.y + 0.5;
  put(c.parts, box(len, 0.55, 0.6), cx, 0.275, cz, 0xa8784e, 0.04, c.x);
  put(c.parts, box(len, 0.06, 0.62), cx, 0.55, cz, ZOO_GREEN, 0.02);
  put(c.parts, box(len, 0.5, 0.03), cx, 0.85, cz - 0.05, 0xb8e2f6, 0.02, c.y);
  put(c.parts, box(len, 0.04, 0.08), cx, 1.12, cz - 0.05, ZOO_GREEN, 0.02);
  put(c.parts, cyl(0.06, 0.06, 0.02, 8).rotateX(Math.PI / 2), c.x + 0.5, 0.78, cz - 0.03, 0x5a6a78, 0);
  put(c.parts, box(0.18, 0.1, 0.14), c.x + 0.7, 0.63, cz - 0.15, 0x3a3e48, 0.02);
});
// Exhibidor de folletos: mueble de madera con tres estantes inclinados de folletos de colores.
def('Ꭿ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, box(0.72, 1.0, 0.3), cx, 0.5, cz - 0.1, 0x8a5630, 0.04, c.x);
  const cols = [0xe0263a, 0x3a9a44, 0x3f86e0, 0xf2c02a, 0xe88a2a, 0x8a5ac8];
  for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) put(c.parts, box(0.24, 0.2, 0.02).rotateX(-0.25), cx - 0.16 + k * 0.32, 0.3 + r * 0.3, cz + 0.07, cols[r * 2 + k], 0.02, r * 2 + k);
});

// ---------------------------------------------------------------- escaleras de varios tramos (Torre de Niebla)
// Cada tramo son cuatro escalones de chapa macizos hasta el piso, con la nariz amarilla, el lateral oscuro y la baranda
// negra con pasamanos amarillo que sube con los escalones; el descanso es una plataforma de chapa estriada; arriba, la
// boca: la caja de hormigón con la puerta oscura y la franja violeta del PP. En el piso de arriba, la baranda rodea el
// hueco de la bajada.
const STAIR_DIRS: Record<string, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
export function buildStairs(parts: THREE.BufferGeometry[], glow: THREE.BufferGeometry[], cells: StairCell[]) {
  const idx = (x: number, y: number) => cells.findIndex((c) => c.x === x && c.y === y);
  /** Baranda sobre el borde del casillero que da hacia (sx, sy). Con un tramo, sube de c.h0 a c.h1 hacia donde sube él. */
  const rail = (c: StairCell, sx: number, sy: number) => {
    const ex = c.x + 0.5 + sx * 0.45, ez = c.y + 0.5 + sy * 0.45;
    const alongX = sy !== 0; // el borde corre a lo largo de x
    const [dx, dy] = STAIR_DIRS[c.dir];
    const sgn = c.kind === 'flight' ? (alongX ? dx : dy) : 0; // +1: sube hacia +x / +z
    const hAt = (u: number) => c.h0 + (sgn ? (u * sgn + 0.5) * (c.h1 - c.h0) : 0);
    for (const u of [-0.42, 0, 0.42]) put(parts, box(0.05, 0.5, 0.05), ex + (alongX ? u : 0), hAt(u) + 0.25, ez + (alongX ? 0 : u), 0x14161a, 0.02, c.x + c.y);
    const rise = sgn ? c.h1 - c.h0 : 0;
    const bar = box(alongX ? Math.hypot(1, rise) : 0.06, 0.05, alongX ? 0.06 : Math.hypot(1, rise));
    if (alongX) bar.rotateZ(Math.atan2(rise, 1) * sgn); else bar.rotateX(-Math.atan2(rise, 1) * sgn);
    put(parts, bar, ex, (hAt(-0.5) + hAt(0.5)) / 2 + 0.5, ez, 0xf2c02a, 0.02, c.x);
    // el lateral oscuro del tramo (o del descanso), del piso hasta los escalones
    const lo = Math.min(hAt(-0.5), hAt(0.5));
    if (lo > 0.01) put(parts, box(alongX ? 1 : 0.04, lo, alongX ? 0.04 : 1), ex, lo / 2, ez, 0x2e343c, 0.02);
  };
  cells.forEach((c, i) => {
    const linked = (x: number, y: number) => { const j = idx(x, y); return j >= 0 && Math.abs(j - i) === 1; };
    const [dx, dy] = STAIR_DIRS[c.dir];
    if (c.kind === 'flight') {
      for (let k = 0; k < 4; k++) {
        const top = c.h0 + ((k + 1) / 4) * (c.h1 - c.h0);
        const off = -0.5 + (k + 0.5) / 4; // del pie hacia arriba del tramo
        const sx = c.x + 0.5 + dx * off, sz = c.y + 0.5 + dy * off;
        const w = dx !== 0 ? 0.25 : 0.84, d = dy !== 0 ? 0.25 : 0.84;
        put(parts, box(w, top, d), sx, top / 2, sz, k % 2 ? 0x8a949e : 0x9aa4ae, 0.02, c.x * 7 + k);
        // la nariz amarilla, del lado del pie
        put(parts, box(dx !== 0 ? 0.04 : 0.84, 0.02, dy !== 0 ? 0.04 : 0.84), sx - dx * 0.11, top + 0.006, sz - dy * 0.11, 0xf2c02a, 0);
      }
      for (const [sx, sy] of [[dy, dx], [-dy, -dx]] as [number, number][]) if (!linked(c.x + sx, c.y + sy)) rail(c, sx, sy);
    } else if (c.kind === 'landing') {
      put(parts, box(1, c.h0, 1), c.x + 0.5, c.h0 / 2, c.y + 0.5, 0x8a949e, 0.03, c.x + c.y);
      put(parts, box(0.96, 0.02, 0.96), c.x + 0.5, c.h0 + 0.01, c.y + 0.5, 0xa0aab4, 0.02);
      for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]) {
        if (linked(c.x + sx, c.y + sy)) continue;
        rail(c, sx, sy);
      }
    } else {
      // la boca: plataforma, dos pilares de hormigón, dintel con la franja del PP y el vano oscuro que da hacia el tramo
      const fx = -dx, fz = -dy; // hacia donde mira la puerta
      const cx = c.x + 0.5, cz = c.y + 0.5, h = c.h0, H = h + 1.05;
      put(parts, box(1, h, 1), cx, h / 2, cz, 0x6a707c, 0.03);
      const side = (s: number) => [cx + (fz !== 0 ? s * 0.42 : 0), cz + (fx !== 0 ? s * 0.42 : 0)];
      for (const s of [-1, 1]) { const [px, pz] = side(s); put(parts, box(fz !== 0 ? 0.16 : 1, H, fx !== 0 ? 0.16 : 1), px, H / 2, pz, 0x8a8e96, 0.04, s); }
      put(parts, box(1, 0.28, 1), cx, H + 0.14, cz, 0x8a8e96, 0.03);
      put(parts, box(fz !== 0 ? 0.7 : 0.04, 0.08, fx !== 0 ? 0.7 : 0.04), cx + fx * 0.5, H + 0.06, cz + fz * 0.5, 0x5a3e8a, 0);
      put(parts, box(fz !== 0 ? 0.7 : 0.5, 1.0, fx !== 0 ? 0.7 : 0.5), cx - fx * 0.24, h + 0.5, cz - fz * 0.24, 0x0c0e12, 0);
      // los dos últimos escalones que se pierden adentro, y la luz de salida arriba del vano
      for (let k = 0; k < 2; k++) put(parts, box(fz !== 0 ? 0.68 : 0.2, 0.08 * (k + 1), fx !== 0 ? 0.68 : 0.2), cx + fx * (0.25 - k * 0.2), h + 0.04 * (k + 1), cz + fz * (0.25 - k * 0.2), k ? 0x3e4650 : 0x6a7480, 0);
      put(glow, box(fz !== 0 ? 0.3 : 0.04, 0.08, fx !== 0 ? 0.3 : 0.04), cx + fx * 0.52, H - 0.12, cz + fz * 0.52, 0x3ac86a, 0);
    }
  });
}

// Baranda alrededor del hueco de la bajada: postes negros y pasamanos amarillo sobre el borde que da al hueco.
def('Ⴕ', (c) => {
  const hole = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => c.ch(c.x + dx, c.y + dy) === 'Ⴗ');
  const [dx, dy] = hole ?? [0, 1];
  const ex = c.x + 0.5 + dx * 0.44, ez = c.y + 0.5 + dy * 0.44;
  const alongX = dy !== 0;
  for (const t of [-0.4, 0, 0.4]) put(c.parts, box(0.06, 0.55, 0.06), ex + (alongX ? t : 0), 0.275, ez + (alongX ? 0 : t), 0x14161a, 0.02, c.x);
  put(c.parts, box(alongX ? 1 : 0.07, 0.06, alongX ? 0.07 : 1), ex, 0.56, ez, 0xf2c02a, 0.02);
  put(c.parts, box(alongX ? 1 : 0.04, 0.04, alongX ? 0.04 : 1), ex, 0.3, ez, 0x3a4048, 0);
  // un murito de chapa a lo largo de la baranda, para que se lea como el borde del hueco
  put(c.parts, box(alongX ? 1 : 0.1, 0.08, alongX ? 0.1 : 1), ex, 0.04, ez, 0xf2c02a, 0.02);
});

// ---------------------------------------------------------------- Bicicletería El Pedal (Tacuarembó)
const BK_STEEL = 0xa8b0bc, BK_TIRE = 0x2a2630, BK_RIM = 0xd0d4dc;
/** Bicicleta de costado, a lo largo de x: dos ruedas con llanta y maza, cuadro de color, asiento y manubrio. */
function bike3D(list: THREE.BufferGeometry[], cx: number, y0: number, cz: number, col: number, seed: number) {
  const R = 0.19;
  for (const s of [-1, 1]) {
    put(list, new THREE.TorusGeometry(R, 0.03, 5, 14), cx + s * 0.25, y0 + R + 0.02, cz, BK_TIRE, 0.03, seed + s);
    put(list, new THREE.TorusGeometry(R - 0.04, 0.012, 3, 14), cx + s * 0.25, y0 + R + 0.02, cz, BK_RIM, 0.02);
    put(list, cyl(0.025, 0.025, 0.06, 6).rotateX(Math.PI / 2), cx + s * 0.25, y0 + R + 0.02, cz, 0x5a6470, 0);
  }
  const hub = y0 + R + 0.02;
  const bar = (x0: number, h0: number, x1: number, h1: number, c = col) => {
    const len = Math.hypot(x1 - x0, h1 - h0);
    put(list, box(len, 0.035, 0.035).rotateZ(Math.atan2(h1 - h0, x1 - x0)), cx + (x0 + x1) / 2, (h0 + h1) / 2, cz, c, 0.03, seed);
  };
  bar(-0.04, hub, 0.17, hub + 0.24); // caño inferior
  bar(-0.07, hub + 0.26, 0.17, hub + 0.26); // caño superior
  bar(-0.04, hub, -0.08, hub + 0.3); // caño del asiento
  bar(-0.25, hub, -0.04, hub); // vaina
  bar(-0.25, hub, -0.07, hub + 0.26); // tirante
  bar(0.25, hub, 0.18, hub + 0.32); // horquilla
  put(list, box(0.14, 0.035, 0.07), cx - 0.09, hub + 0.33, cz, 0x2a2630, 0.03);
  put(list, box(0.03, 0.03, 0.26), cx + 0.18, hub + 0.34, cz, 0x2a2630, 0.03);
  put(list, cyl(0.05, 0.05, 0.02, 8).rotateX(Math.PI / 2), cx - 0.04, hub, cz + 0.03, 0x8a8e98, 0.02);
}
/** Exhibidor de piso: dos caños largos y las ranuras para la rueda delantera. */
function bikeRack(c: FurnCtx) {
  const { cx, len } = span(c, '\u13BB\u13BC\u13C7', 0.04);
  const cz = c.y + 0.5;
  for (const dz of [-0.12, 0.12]) put(c.parts, box(len, 0.04, 0.04), cx, 0.03, cz + dz, BK_STEEL, 0.02, c.x);
  for (const dz of [-0.06, 0.06]) put(c.parts, box(0.03, 0.28, 0.03), c.x + 0.78, 0.14, cz + dz, BK_STEEL, 0.02);
  put(c.parts, box(0.03, 0.03, 0.15), c.x + 0.78, 0.28, cz, BK_STEEL, 0.02);
}
def('\u13BB', (c) => bikeRack(c));
def('\u13BC', (c) => { bikeRack(c); bike3D(c.parts, c.x + 0.5, 0.02, c.y + 0.5, 0xe0263a, c.x); });
def('\u13C7', (c) => { bikeRack(c); bike3D(c.parts, c.x + 0.5, 0.02, c.y + 0.5, 0x3a8ae0, c.x); });
// Banco de trabajo: mesa robusta con cajones, la morsa azul, llaves y un tarro rojo de piezas (en fila se une).
def('\u13BD', (c) => {
  const t = table(c, '\u13BD', 0.55, 0xc8905a, 0x6a4024, 0.12, 0.8);
  const { len } = span(c, '\u13BD', 0.06);
  put(c.parts, box(len - 0.14, 0.26, 0.5), t.cx, 0.2, t.cz, 0x7a4a28, 0.04, c.x);
  for (const dx of [-0.2, 0.2]) put(c.parts, box(0.14, 0.03, 0.02), t.cx + dx, 0.24, t.cz + 0.26, 0xf2c02a, 0);
  if (c.ch(c.x - 1, c.y) !== '\u13BD') { // la morsa en la punta izquierda
    put(c.parts, box(0.16, 0.12, 0.14), c.x + 0.25, 0.61, t.cz, 0x3a6ac0, 0.03);
    put(c.parts, cyl(0.015, 0.015, 0.2, 5).rotateZ(Math.PI / 2), c.x + 0.25, 0.64, t.cz + 0.1, 0xc8ccd4, 0);
  }
  put(c.parts, box(0.24, 0.02, 0.05), t.cx + 0.1, 0.565, t.cz - 0.05, 0xc8ccd4, 0.02, c.y, 0.4);
  if (c.ch(c.x + 1, c.y) !== '\u13BD') put(c.parts, cyl(0.07, 0.06, 0.14, 8), c.x + 0.75, 0.62, t.cz, 0xe0263a, 0.03);
});
// Soporte de taller: pie de tres patas, el caño con la pinza y la bicicleta violeta del cliente en el aire.
def('\u13BE', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  for (let k = 0; k < 3; k++) { const a = (k * Math.PI * 2) / 3 + 0.5; put(c.parts, box(0.34, 0.03, 0.04).rotateY(a), cx + Math.cos(a) * 0.15, 0.02, cz - Math.sin(a) * 0.15, 0x3a4048, 0.02); }
  put(c.parts, cyl(0.03, 0.03, 0.72, 6), cx, 0.36, cz + 0.12, 0x5a6470, 0.02);
  put(c.parts, box(0.1, 0.08, 0.14), cx, 0.74, cz + 0.06, 0xe0263a, 0.02);
  bike3D(c.parts, cx, 0.36, cz, 0x8a4ac8, c.x);
});
// Pila de cubiertas nuevas, con la etiqueta amarilla en la de arriba.
def('\u13BF', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  for (let k = 0; k < 5; k++) {
    const y = 0.06 + k * 0.12, dx = (k % 2) * 0.03;
    put(c.parts, new THREE.TorusGeometry(0.24, 0.06, 6, 14).rotateX(Math.PI / 2), cx + dx, y, cz - dx, 0x3a3640, 0.06, k);
    put(c.parts, cyl(0.3, 0.3, 0.02, 14), cx + dx, y, cz - dx, 0x55505e, 0.03, k); // banda de rodamiento
    put(c.parts, cyl(0.17, 0.17, 0.025, 12), cx + dx, y, cz - dx, 0x1a1620, 0, k);
  }
  put(c.parts, box(0.12, 0.01, 0.06), cx + 0.12, 0.56, cz + 0.1, 0xf2c02a, 0);
});
// Estante de repuestos: mueble de madera alto con cajitas de colores, cadenas y cámaras en caja (en fila se une).
def('\u13C6', (c) => {
  const { cx, len, w, e, x0, x1 } = span(c, '\u13C6', 0.03);
  const cz = c.y + 0.35;
  put(c.parts, box(len, 1.1, 0.04), cx, 0.55, cz - 0.17, 0x6a3e22, 0.03, c.x);
  for (const h of [0.04, 0.4, 0.75, 1.1]) put(c.parts, box(len, 0.04, 0.36), cx, h, cz, 0x8a5630, 0.03, c.x + h * 10);
  if (!w) put(c.parts, box(0.04, 1.12, 0.36), x0 + 0.02, 0.56, cz, 0x6a3e22, 0.03);
  if (!e) put(c.parts, box(0.04, 1.12, 0.36), x1 - 0.02, 0.56, cz, 0x6a3e22, 0.03);
  const cols = [0xe0263a, 0x3a8ae0, 0xf2c02a, 0x3aa84a, 0xf2a02a];
  for (let k = 0; k < 3; k++) put(c.parts, box(0.24, 0.2, 0.26), c.x + 0.2 + k * 0.3, 0.86, cz, cols[(c.x + k) % cols.length], 0.03, k);
  for (let k = 0; k < 2; k++) put(c.parts, box(0.36, 0.22, 0.28), c.x + 0.28 + k * 0.44, 0.53, cz, k ? 0x3a3640 : cols[(c.x + 3) % cols.length], 0.03, k);
  for (let k = 0; k < 2; k++) put(c.parts, new THREE.TorusGeometry(0.13, 0.04, 4, 10), c.x + 0.28 + k * 0.44, 0.2, cz + 0.02, BK_TIRE, 0.04, k);
});

// ---------------------------------------------------------------- Expo Rural (gimnasio de Tacuarembó)
// La pista de jura con baranda blanca y tranqueras blancas, los puestos del hall (artesanías, mate, parrilla), el tractor
// de exposición, los comederos de los corrales y la pared de ladrillo del pabellón con su tira de banderines.
const EXPO_LINE = 'ᐂᐃᐄᐑᐒᐓxϻᐈᐉ';
const WHITE = 0xf4f2ec, WHITE_SH = 0xd8d4ca;
const expoJoins = (c: FurnCtx) => ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).filter(([dx, dy]) => EXPO_LINE.includes(c.ch(c.x + dx, c.y + dy) ?? '·'));
def('ᐂᐑ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, box(0.1, 0.72, 0.1), cx, 0.36, cz, WHITE, 0.02, c.x + c.y);
  put(c.parts, box(0.13, 0.04, 0.13), cx, 0.74, cz, WHITE_SH, 0.02);
  const sides = expoJoins(c);
  for (const [dx, dy] of sides.length ? sides : ([[1, 0], [-1, 0]] as const)) {
    for (const h of [0.32, 0.62]) put(c.parts, dx ? box(0.5, 0.07, 0.05) : box(0.05, 0.07, 0.5), cx + dx * 0.25, h, cz + dy * 0.25, WHITE, 0.02, h * 7);
  }
});
for (const [ch, open] of [['ᐃ', false], ['ᐄ', true], ['ᐒ', false], ['ᐓ', true]] as const) {
  def(ch, (c) => {
    const cx = c.x + 0.5, cz = c.y + 0.5;
    const j = expoJoins(c);
    const alongX = !j.length || j.some(([dx]) => dx !== 0);
    const rot = alongX ? 0 : Math.PI / 2;
    for (const s of [-1, 1]) put(c.parts, box(0.12, 0.9, 0.12), alongX ? cx + s * 0.45 : cx, 0.45, alongX ? cz : cz + s * 0.45, WHITE, 0.02, s);
    if (open) {
      // la tranquera abierta, girada contra el poste
      for (const h of [0.22, 0.44, 0.66]) put(c.parts, box(0.05, 0.06, 0.8), alongX ? cx - 0.4 : cx + 0.4, h, alongX ? cz + 0.42 : cz - 0.4, WHITE, 0.02, h * 9, rot);
      return;
    }
    for (const h of [0.22, 0.44, 0.66]) put(c.parts, box(0.82, 0.07, 0.05), cx, h, cz, WHITE, 0.02, h * 10, rot);
    const brace = box(0.9, 0.06, 0.04);
    brace.rotateZ(Math.atan2(0.44, 0.76));
    put(c.parts, brace, cx, 0.44, cz, WHITE_SH, 0.02, 3, rot);
    put(c.parts, box(0.08, 0.1, 0.08), alongX ? cx + 0.34 : cx, 0.46, alongX ? cz : cz + 0.34, 0xd83a3a, 0); // el pasador
  });
}
/** Puesto de feria: mesa con mantel y un toldo a rayas; `goods` pone la mercadería arriba. Los puestos vecinos se unen. */
function expoStand(c: FurnCtx, cloth: number, stripe: number, goods: (cx: number, cz: number) => void) {
  const { cx, len, w, e } = span(c, c.ch(c.x, c.y)!, 0.04);
  const cz = c.y + 0.42;
  put(c.parts, box(len, 0.5, 0.56), cx, 0.25, cz, cloth, 0.04, c.x);
  put(c.parts, box(len, 0.05, 0.6), cx, 0.52, cz, 0xb07a44, 0.03, c.y);
  for (let i = 0; i < 3; i++) put(c.parts, box(len, 0.12, 0.02), cx, 0.1 + i * 0.15, cz + 0.285, i % 2 ? stripe : cloth, 0.02, i);
  // toldo a rayas sobre dos parantes
  for (const [sx, on] of [[-1, !w], [1, !e]] as const) if (on) put(c.parts, box(0.05, 1.1, 0.05), cx + sx * (len / 2 - 0.04), 0.55, cz + 0.28, 0x6a4424, 0.03, sx);
  for (let i = 0; i < 4; i++) put(c.parts, box(len, 0.03, 0.2), cx, 1.08 - i * 0.03, c.y + 0.25 + i * 0.18, i % 2 ? 0xffffff : stripe, 0.02, i);
  goods(cx, cz);
}
def('ᐋ', (c) => expoStand(c, 0x7a3a2a, 0xa8583a, (cx, cz) => {
  put(c.parts, box(0.24, 0.1, 0.18), cx - 0.18, 0.6, cz, rnd(c.x, c.y, 1) > 0.5 ? 0xc83a2a : 0x2a5a9a, 0.04, c.x);
  put(c.parts, box(0.24, 0.05, 0.18), cx - 0.18, 0.67, cz, 0xf2c02a, 0.03);
  put(c.parts, box(0.2, 0.08, 0.16), cx + 0.08, 0.59, cz + 0.05, 0x5a3a22, 0.04, c.y);
  put(c.parts, cyl(0.06, 0.045, 0.1, 8), cx + 0.25, 0.6, cz - 0.05, 0x8a5a2a, 0.04);
}));
def('ᐌ', (c) => expoStand(c, 0x2a6a3a, 0x3f8a4a, (cx, cz) => {
  put(c.parts, cyl(0.045, 0.05, 0.26, 8), cx - 0.25, 0.68, cz, 0xe8e8ea, 0.03, c.x);
  put(c.parts, cyl(0.035, 0.045, 0.05, 8), cx - 0.25, 0.83, cz, 0x3a3a40, 0.03);
  for (const [dx, col] of [[-0.06, 0x3f8a34], [0.08, 0x3f8a34]] as const) { put(c.parts, box(0.11, 0.18, 0.08), cx + dx, 0.64, cz, col, 0.03, dx * 10); put(c.parts, box(0.11, 0.04, 0.08), cx + dx, 0.7, cz, 0xf2c02a, 0); }
  put(c.parts, cyl(0.055, 0.04, 0.1, 8), cx + 0.25, 0.6, cz + 0.04, 0x8a5a2a, 0.04);
  put(c.parts, cyl(0.045, 0.045, 0.01, 8), cx + 0.25, 0.655, cz + 0.04, 0x5aa83a, 0);
}));
// Parrilla del asado: base de ladrillo, la parrilla con la carne y las brasas que brillan
def('ᐍ', (c) => {
  const { cx, len } = span(c, 'ᐍ', 0.06);
  const cz = c.y + 0.5;
  put(c.parts, box(len, 0.42, 0.7), cx, 0.21, cz, 0xa8483a, 0.05, c.x);
  put(c.parts, box(len, 0.03, 0.66), cx, 0.44, cz, 0x2a2a30, 0.02);
  for (let i = 0; i < 6; i++) put(c.parts, box(0.02, 0.02, 0.64), cx - len / 2 + 0.08 + i * (len - 0.16) / 5, 0.5, cz, 0x6a6a74, 0);
  for (let i = 0; i < 3; i++) put(c.parts, box(0.26, 0.05, 0.14), cx - 0.25 + i * 0.25, 0.53, cz - 0.15 + (i % 2) * 0.26, 0x8a2a14, 0.06, c.x + i);
  c.glow.push(paint(at(box(len * 0.9, 0.02, 0.5), cx, 0.465, cz), C(0xff7a2a), 0.1, c.y));
});
// Tractor de exposición: dos casilleros; el de atrás arma todo (ruedas grandes, cabina) y el de adelante queda vacío
def('ᐎ', (c) => {
  const x0 = c.x + 0.1, cz = c.y + 0.5;
  const RED = 0xd83a2a;
  put(c.parts, box(1.2, 0.34, 0.5), x0 + 0.95, 0.55, cz, RED, 0.04, c.x);           // capot
  put(c.parts, box(0.5, 0.45, 0.62), x0 + 0.3, 0.6, cz, RED, 0.04, c.y);           // cuerpo bajo la cabina
  for (const s of [-1, 1]) {
    put(c.parts, cyl(0.42, 0.42, 0.2, 12).rotateX(Math.PI / 2), x0 + 0.3, 0.42, cz + s * 0.38, 0x2a2a30, 0.03, s);
    put(c.parts, cyl(0.2, 0.2, 0.22, 8).rotateX(Math.PI / 2), x0 + 0.3, 0.42, cz + s * 0.38, 0xf2c02a, 0.02);
    put(c.parts, cyl(0.24, 0.24, 0.16, 10).rotateX(Math.PI / 2), x0 + 1.35, 0.24, cz + s * 0.3, 0x2a2a30, 0.03, s + 3);
    put(c.parts, cyl(0.1, 0.1, 0.18, 8).rotateX(Math.PI / 2), x0 + 1.35, 0.24, cz + s * 0.3, 0xf2c02a, 0.02);
  }
  for (const [dx, dz] of [[0.08, -0.26], [0.52, -0.26], [0.08, 0.26], [0.52, 0.26]] as const) put(c.parts, box(0.04, 0.55, 0.04), x0 + dx, 1.1, cz + dz, 0x3a3a40, 0);
  put(c.parts, box(0.56, 0.05, 0.62), x0 + 0.3, 1.39, cz, 0xf4f2ec, 0.03);           // techo de la cabina
  c.glow.push(paint(at(box(0.06, 0.08, 0.1), x0 + 1.56, 0.6, cz - 0.15), C(0xfff6b0), 0));
  put(c.parts, cyl(0.04, 0.04, 0.4, 6), x0 + 1.15, 0.9, cz - 0.12, 0x3a3a40, 0);      // caño de escape
});
def('ᐏ', (c) => { if (c.ch(c.x - 1, c.y) !== 'ᐎ') return false; });
def('ᐐ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.55;
  put(c.parts, box(0.86, 0.3, 0.5), cx, 0.15, cz, 0x8a5e34, 0.05, c.x);
  put(c.parts, box(0.76, 0.04, 0.4), cx, 0.29, cz, 0xc8a050, 0.08, c.y);
  for (const s of [-1, 1]) put(c.parts, box(0.06, 0.34, 0.54), cx + s * 0.43, 0.17, cz, 0x6a4424, 0.03, s);
});
/** Un modelo solo para la Expo (tema gym_planta); en los demás temas sigue el que ya tenía ese tile. */
const expoOnly = (ch: string, g: Gen) => { const prev = FURN_3D[ch]; FURN_3D[ch] = (c) => (c.theme === 'gym_planta' ? g(c) : prev ? prev(c) : false); };
const brickWall = (c: FurnCtx) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, box(1, 1.05, 1), cx, 0.525, cz, 0xa8483a, 0.04, c.x);
  put(c.parts, box(1.02, 0.06, 1.02), cx, 1.06, cz, 0xf2ece0, 0.02);
};
// Tablero de la jura sobre cada brete: tabla blanca en la pared y, cuando el animal ya está jurado, la cucarda
for (const [ch, won] of [['ᐈ', false], ['ᐉ', true]] as const) {
  def(ch, (c) => {
    brickWall(c);
    const cx = c.x + 0.5, zf = c.y + 1.01;
    put(c.parts, box(0.62, 0.42, 0.03), cx, 0.7, zf, 0xf4efe2, 0.02, c.x);
    put(c.parts, box(0.66, 0.04, 0.035), cx, 0.93, zf, 0x6a4424, 0.02);
    put(c.parts, box(0.4, 0.04, 0.01), cx, 0.8, zf + 0.02, 0x2a5a9a, 0);
    if (!won) return;
    const ros = cyl(0.13, 0.13, 0.03, 10).rotateX(Math.PI / 2);
    put(c.parts, ros, cx, 0.66, zf + 0.04, 0x4a88d8, 0.03);
    put(c.parts, cyl(0.06, 0.06, 0.035, 8).rotateX(Math.PI / 2), cx, 0.66, zf + 0.06, 0xf2c02a, 0);
    for (const [s, col] of [[-1, 0x2a5a9a], [1, 0xd83a3a]] as const) put(c.parts, box(0.07, 0.24, 0.015), cx + s * 0.06, 0.46, zf + 0.04, col, 0.02, s, s * 0.15);
  });
}
// Columna de hierro del pabellón (la N de la Expo)
expoOnly('N', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, box(0.36, 0.1, 0.36), cx, 0.05, cz, 0x23302a, 0.03);
  put(c.parts, cyl(0.09, 0.11, 1.2, 8), cx, 0.7, cz, 0x2f5a3a, 0.04, c.x);
  put(c.parts, box(0.32, 0.08, 0.32), cx, 1.32, cz, 0x4a8a5a, 0.03);
  for (const s of [-1, 1]) put(c.parts, box(0.02, 0.22, 0.12).rotateY(0.2 * s), cx + s * 0.08, 1.12, cz + 0.12, s < 0 ? 0x4a9ae0 : 0xffffff, 0); // banderín
});
// La pared del pabellón con la tira de banderines celestes, blancos, rojos y amarillos
expoOnly('ϻ', (c) => {
  brickWall(c);
  put(c.parts, box(1, 0.012, 0.012), c.x + 0.5, 0.86, c.y + 1.02, 0x3a3a40, 0);
  const cols = [0x4a9ae0, 0xffffff, 0xd83a3a, 0xf2c02a];
  for (let i = 0; i < 4; i++) {
    const tri = new THREE.ConeGeometry(0.09, 0.2, 3);
    tri.rotateX(Math.PI);
    put(c.parts, tri.scale(1, 1, 0.2), c.x + 0.125 + i * 0.25, 0.76, c.y + 1.02, cols[(i + c.x) % 4], 0);
  }
});
