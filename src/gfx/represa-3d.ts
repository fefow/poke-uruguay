// Represa de Salto Grande en 3D (low-poly, pintado por vértice como furniture-3d.ts).
// Afuera: el muro de hormigón con su coronamiento (ruta, barandas, faroles), el paramento en pendiente hacia el río, el
// vertedero (pilas que sobresalen, rampas de agua con espuma y el pórtico grúa arriba), la boca de la galería, la estación
// transformadora, las torres de alta tensión con sus cables y el portón. Adentro: generadores, tuberías forzadas, tableros,
// fosos de turbina, la botonera y los muelles de la grúa puente. El riel y las plataformas de la grúa (que se mueven) los
// arma world-3d.ts con craneParts / cranePlatform.
import * as THREE from 'three';
import { paint, at, box } from './world-3d.ts';
import { FURN_3D, type FurnCtx } from './furniture-3d.ts';

const C = (h: number) => new THREE.Color(h);
const put = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry, x: number, y: number, z: number, col: number, jitter = 0.04, seed = 0, ry = 0) =>
  list.push(paint(at(g, x, y, z, ry), C(col), jitter, seed));
const cyl = (rt: number, rb: number, h: number, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg);
const def = (chars: string, g: (c: FurnCtx) => boolean | void) => { for (const ch of chars) FURN_3D[ch] = g; };

const CON = 0xd8d2c2, CON_LI = 0xeee8d8, CON_SH = 0xb6ae9a, ASPHALT = 0x55555f, YELLOW = 0xf2c02a, STEEL = 0x6e7480;
export const DAM_H = 2.1;
const CREST = 'աե', FACE = 'բգծ', PIER = 'դ';

/** Caja deformada: cara de arriba en pendiente, de hN (lado norte) a hS (lado sur). */
function wedge(x0: number, x1: number, z0: number, z1: number, hN: number, hS: number) {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i) + 0.5, vy = p.getY(i) + 0.5, vz = p.getZ(i) + 0.5;
    p.setXYZ(i, x0 + vx * (x1 - x0), vy * (vz < 0.5 ? hN : hS), z0 + vz * (z1 - z0));
  }
  g.computeVertexNormals();
  return g;
}
/** Viga de a hasta b (para reticulados y cables). */
export function beam(list: THREE.BufferGeometry[], a: THREE.Vector3, b: THREE.Vector3, r: number, col: number, seg = 4) {
  const d = new THREE.Vector3().subVectors(b, a);
  const g = cyl(r, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  const m = a.clone().add(b).multiplyScalar(0.5);
  list.push(paint(at(g, m.x, m.y, m.z), C(col), 0.03));
}
/** Dónde está la casilla en el perfil del muro: k filas debajo del coronamiento, de n filas de paramento. */
function profile(c: FurnCtx) {
  let k = 0;
  while (c.ch(c.x, c.y - k - 1) && !CREST.includes(c.ch(c.x, c.y - k - 1)!)) { k++; if (k > 6) break; }
  k++;
  let n = 0;
  // el paramento de la columna de al lado manda (las pilas siguen más abajo que la rampa)
  const col = [c.x, c.x - 1, c.x + 1].find((x) => FACE.includes(c.ch(x, c.y - k + 1) ?? '-')) ?? c.x;
  while (FACE.includes(c.ch(col, c.y - k + 1 + n) ?? '-')) n++;
  n = Math.max(1, n);
  const hN = DAM_H * Math.max(0, 1 - (k - 1) / n), hS = DAM_H * Math.max(0, 1 - k / n);
  return { k, n, hN, hS };
}

// ---------------------------------------------------------------- afuera
def(CREST, (c) => {
  const { x, y } = c, cx = x + 0.5;
  put(c.parts, box(1, DAM_H, 1), cx, DAM_H / 2, y + 0.5, CON, 0.03, x);
  put(c.parts, box(1, 0.03, 1), cx, 0.06, y + 0.02, 0x6a8aa0, 0.02, x); // la marca del agua del embalse
  put(c.parts, box(1, 0.04, 0.6), cx, DAM_H + 0.02, y + 0.5, ASPHALT, 0.04, x);
  put(c.parts, box(0.3, 0.01, 0.05), cx, DAM_H + 0.045, y + 0.5, YELLOW, 0);
  for (const z of [y + 0.1, y + 0.9]) put(c.parts, box(1, 0.2, 0.1), cx, DAM_H + 0.1, z, CON_LI, 0.02, x);
  if (x % 3 === 0) { // farol del coronamiento
    put(c.parts, cyl(0.025, 0.03, 0.55, 5), cx, DAM_H + 0.47, y + 0.9, STEEL, 0.02);
    put(c.parts, box(0.18, 0.03, 0.04), cx, DAM_H + 0.74, y + 0.84, STEEL, 0);
    put(c.glow, box(0.1, 0.04, 0.08), cx, DAM_H + 0.71, y + 0.78, 0xfff0b0, 0);
  }
  if (c.ch(x, y) === 'ե') {
    for (const z of [y + 0.22, y + 0.78]) put(c.parts, box(1, 0.05, 0.05), cx, DAM_H + 0.07, z, 0x9aa0aa, 0.02);
    // pórtico grúa sobre cada pila del vertedero
    if (c.ch(x, y + 1) === 'դ') {
      for (const z of [y + 0.22, y + 0.78]) put(c.parts, box(0.1, 1.0, 0.1), cx, DAM_H + 0.55, z, YELLOW, 0.03, x);
      put(c.parts, box(0.16, 0.14, 0.78), cx, DAM_H + 1.08, y + 0.5, YELLOW, 0.03, x);
      put(c.parts, box(0.26, 0.2, 0.26), cx, DAM_H + 0.9, y + 0.5, 0xe8901a, 0.03, x);
      put(c.parts, cyl(0.01, 0.01, 0.5, 3), cx, DAM_H + 0.55, y + 0.5, 0x2a2a30, 0);
    }
  }
});
def('բ', (c) => {
  const { hN, hS, k } = profile(c);
  put(c.parts, wedge(c.x, c.x + 1, c.y, c.y + 1, hN, hS), 0, 0, 0, k % 2 ? CON : CON_SH, 0.04, c.x);
  if (c.x % 2 === 0) put(c.parts, wedge(c.x - 0.01, c.x + 0.01, c.y, c.y + 1, hN + 0.01, hS + 0.01), 0, 0, 0, 0xa49c88, 0); // junta
});
def('գ', (c) => {
  const { hN, hS } = profile(c);
  put(c.parts, wedge(c.x, c.x + 1, c.y, c.y + 1, hN - 0.08, Math.max(0, hS - 0.08)), 0, 0, 0, CON_SH, 0.03, c.x);
  put(c.glow, wedge(c.x + 0.02, c.x + 0.98, c.y, c.y + 1.001, hN - 0.04, Math.max(0.02, hS - 0.04)), 0, 0, 0, 0x6ec4f2, 0.05, c.x + c.y);
  for (let i = 0; i < 4; i++) { // vetas blancas sobre la rampa
    const t = 0.15 + i * 0.23, h = hN + (hS - hN) * t;
    put(c.glow, box(0.08 + (i % 2) * 0.06, 0.02, 0.16), c.x + 0.2 + ((i * 37 + c.x * 13) % 60) / 100, Math.max(0.03, h - 0.02), c.y + t, 0xf0faff, 0);
  }
});
def(PIER, (c) => {
  const below = c.ch(c.x, c.y + 1);
  if (FACE.includes(c.ch(c.x - 1, c.y) ?? '-') || FACE.includes(c.ch(c.x + 1, c.y) ?? '-')) {
    const { hN } = profile(c);
    put(c.parts, box(0.62, hN + 0.3, 1), c.x + 0.5, (hN + 0.3) / 2, c.y + 0.5, CON_LI, 0.03, c.x);
    put(c.parts, box(0.08, hN + 0.3, 1.01), c.x + 0.5, (hN + 0.3) / 2, c.y + 0.5, 0x8e8674, 0); // la ranura de la compuerta
    if (below !== 'դ') put(c.parts, cyl(0.31, 0.31, hN + 0.3, 10), c.x + 0.5, (hN + 0.3) / 2, c.y + 1, CON_LI, 0.03);
    return;
  }
  // la punta de la pila, dentro de la pileta de espuma
  put(c.parts, box(0.62, 0.6, 0.7), c.x + 0.5, 0.18, c.y + 0.35, CON_LI, 0.03, c.x);
  put(c.parts, cyl(0.31, 0.31, 0.6, 10), c.x + 0.5, 0.18, c.y + 0.7, CON_LI, 0.03);
});
def('ծ', (c) => {
  const { hN } = profile(c);
  const cx = c.x + 0.5, zf = c.y + 1;
  put(c.parts, box(1, hN, 1), cx, hN / 2, c.y + 0.5, CON, 0.03, c.x);
  put(c.parts, box(0.84, 1.0, 0.12), cx, 0.5, zf + 0.02, CON_LI, 0.02);
  put(c.parts, box(0.6, 0.82, 0.04), cx, 0.41, zf + 0.08, 0x14161e, 0);
  put(c.parts, box(0.6, 0.18, 0.05), cx, 0.74, zf + 0.09, 0x3a3e4a, 0.02); // la persiana levantada
  for (let i = 0; i < 6; i++) put(c.parts, box(0.14, 0.08, 0.05), c.x + 0.15 + i * 0.14, 0.96, zf + 0.09, i % 2 ? 0x2a2a30 : YELLOW, 0);
  put(c.glow, box(0.16, 0.06, 0.06), cx, 1.08, zf + 0.06, 0xfff0b0, 0);
  put(c.glow, box(0.56, 0.02, 0.3), cx, 0.01, zf + 0.15, 0xffe8a0, 0); // la luz de adentro en el piso
});
// Torre de alta tensión: cuatro patas que se juntan arriba, anillos y cruces, dos crucetas con aisladores, y los cables
// hasta la torre siguiente (en orden de lectura del mapa).
const TOWER_H = 3.2;
function towerTips(x: number, y: number) {
  const cx = x + 0.5, cz = y + 0.5;
  return [new THREE.Vector3(cx - 0.75, TOWER_H - 0.62, cz), new THREE.Vector3(cx + 0.75, TOWER_H - 0.62, cz), new THREE.Vector3(cx, TOWER_H + 0.05, cz)];
}
def('թ', (c) => {
  const { x, y } = c, cx = x + 0.5, cz = y + 0.5;
  const L = c.parts;
  const w = (h: number) => 0.38 - (0.3 * h) / TOWER_H;
  const P = (sx: number, sz: number, h: number) => new THREE.Vector3(cx + sx * w(h), h, cz + sz * w(h));
  const corners: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [sx, sz] of corners) beam(L, P(sx, sz, 0), P(sx, sz, TOWER_H), 0.03, STEEL);
  const rings = [0.05, 0.8, 1.6, 2.3, 2.9];
  for (const h of rings) for (let i = 0; i < 4; i++) { const [a, b] = [corners[i], corners[(i + 1) % 4]]; beam(L, P(a[0], a[1], h), P(b[0], b[1], h), 0.015, 0x8a909c); }
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < 4; i++) {
    const [a, b] = [corners[i], corners[(i + 1) % 4]];
    beam(L, P(a[0], a[1], rings[r]), P(b[0], b[1], rings[r + 1]), 0.012, 0x8a909c, 3);
  }
  // crucetas y aisladores
  beam(L, new THREE.Vector3(cx - 0.8, TOWER_H - 0.45, cz), new THREE.Vector3(cx + 0.8, TOWER_H - 0.45, cz), 0.03, STEEL);
  beam(L, new THREE.Vector3(cx - 0.5, TOWER_H - 0.8, cz), new THREE.Vector3(cx - 0.05, TOWER_H - 0.45, cz), 0.015, STEEL, 3);
  beam(L, new THREE.Vector3(cx + 0.5, TOWER_H - 0.8, cz), new THREE.Vector3(cx + 0.05, TOWER_H - 0.45, cz), 0.015, STEEL, 3);
  const tips = towerTips(x, y);
  for (const t of tips) for (let i = 0; i < 3; i++) put(c.parts, cyl(0.045, 0.045, 0.04, 6), t.x, t.y + 0.06 + i * 0.07, t.z, 0xd8ecf4, 0.02);
  put(c.parts, box(0.9, 0.06, 0.9), cx, 0.03, cz, 0xa8a294, 0.03);
  // cables a la torre siguiente
  let next: [number, number] | null = null, best = 1e9;
  for (let yy = y; yy < y + 40; yy++) for (let xx = 0; xx < 80; xx++) {
    if ((yy === y && xx <= x) || c.ch(xx, yy) !== 'թ') continue;
    const d = Math.hypot(xx - x, yy - y);
    if (d < best) { best = d; next = [xx, yy]; }
  }
  if (!next) return;
  const to = towerTips(next[0], next[1]);
  for (let i = 0; i < 3; i++) {
    const a = tips[i], b = to[i];
    const pts = Array.from({ length: 7 }, (_, k) => { const t = k / 6; const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * 0.35; return p; });
    for (let k = 0; k < 6; k++) beam(L, pts[k], pts[k + 1], 0.01, 0x2a2a30, 3);
  }
});
def('ժ', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, box(0.9, 0.08, 0.8), cx, 0.04, cz, 0xa8a294, 0.03);
  put(c.parts, box(0.6, 0.6, 0.46), cx, 0.38, cz, 0x6a7a8a, 0.03, c.x);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) put(c.parts, box(0.03, 0.44, 0.1), cx + s * 0.33, 0.34, cz - 0.15 + i * 0.1, 0x4e5c6a, 0.02);
  for (const dx of [-0.18, 0, 0.18]) {
    put(c.parts, cyl(0.04, 0.05, 0.3, 6), cx + dx, 0.83, cz, 0xe8e4d8, 0.02);
    for (let i = 0; i < 3; i++) put(c.parts, cyl(0.06, 0.06, 0.025, 6), cx + dx, 0.74 + i * 0.08, cz, 0xa85a2a, 0.02);
  }
  put(c.parts, box(0.16, 0.12, 0.01), cx, 0.4, cz + 0.235, YELLOW, 0);
});
def('ի', (c) => {
  const cx = c.x + 0.5, cz = c.y + 0.5;
  for (const dx of [-0.42, 0.42]) put(c.parts, box(0.16, 1.0, 0.2), cx + dx, 0.5, cz, CON_LI, 0.03, c.x);
  for (const h of [0.2, 0.55, 0.85]) put(c.parts, box(0.7, 0.04, 0.04), cx, h, cz, 0x5a606c, 0.02);
  for (let i = 0; i < 7; i++) put(c.parts, box(0.025, 0.7, 0.025), cx - 0.3 + i * 0.1, 0.52, cz, 0x8a909c, 0);
  put(c.parts, box(0.3, 0.16, 0.02), cx, 0.66, cz + 0.04, 0xd83a3a, 0);
  put(c.parts, box(0.2, 0.04, 0.021), cx, 0.66, cz + 0.045, 0xf4f4f0, 0);
});

// ---------------------------------------------------------------- adentro
def('կ', (c) => {
  if (c.theme !== 'represa') return false;
  const cx = c.x + 1, cz = c.y + 1;
  put(c.parts, cyl(0.92, 0.95, 0.7, 16), cx, 0.35, cz, 0xe8a020, 0.03, c.x);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; put(c.parts, box(0.06, 0.62, 0.06), cx + Math.cos(a) * 0.95, 0.33, cz + Math.sin(a) * 0.95, 0xb87a10, 0.02, i); }
  put(c.parts, cyl(0.97, 0.97, 0.06, 16), cx, 0.73, cz, 0x3a3a46, 0.02);
  put(c.parts, cyl(0.62, 0.7, 0.32, 14), cx, 0.92, cz, YELLOW, 0.03, c.y);
  put(c.parts, cyl(0.28, 0.28, 0.16, 10), cx, 1.15, cz, 0xc8d0da, 0.02);
  put(c.glow, box(0.08, 0.06, 0.02), cx, 0.55, cz + 0.95, 0x5ae08a, 0);
  put(c.parts, box(0.3, 0.08, 0.03), cx, 0.42, cz + 0.955, 0xf4f4f0, 0); // la placa de la unidad
});
def('հձղ', (c) => c.theme === 'represa');
def('ճ', (c) => {
  if (c.theme !== 'represa') return false;
  const cx = c.x + 0.5;
  put(c.parts, box(1, 1.05, 1), cx, 0.525, c.y + 0.5, 0xb8b2a2, 0.03, c.x);
  put(c.parts, cyl(0.34, 0.34, 0.55, 12).rotateX(Math.PI / 2), cx, 0.85, c.y + 1.0, 0x4a6a8a, 0.03);
  put(c.parts, cyl(0.36, 0.36, 0.08, 12).rotateX(Math.PI / 2), cx, 0.85, c.y + 1.02, 0x2a3a4a, 0.02);
  put(c.parts, cyl(0.32, 0.32, 0.6, 12), cx, 0.55, c.y + 1.25, 0x4a6a8a, 0.03);
  put(c.parts, cyl(0.34, 0.34, 0.06, 12), cx, 0.4, c.y + 1.25, 0x2a3a4a, 0.02);
});
def('մ', (c) => {
  if (c.theme !== 'represa') return false;
  const cx = c.x + 0.5, cz = c.y + 0.45;
  put(c.parts, box(0.8, 0.8, 0.5), cx, 0.4, cz, 0xd0d6cc, 0.03, c.x);
  const top = box(0.8, 0.06, 0.4); top.rotateX(-0.5);
  put(c.parts, top, cx, 0.86, cz + 0.05, 0xb8c0b4, 0.02);
  put(c.glow, box(0.5, 0.2, 0.02), cx, 0.6, cz + 0.26, 0x6ae0a0, 0.08, c.y);
  for (const [dx, col] of [[-0.2, 0xe84a3a], [0, 0x5ae08a], [0.2, YELLOW]] as [number, number][]) put(c.glow, box(0.08, 0.06, 0.03), cx + dx, 0.32, cz + 0.26, col, 0);
});
def('յ', (c) => {
  if (c.theme !== 'represa') return false;
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, box(1, 0.02, 1), cx, 0.005, cz, 0x10141c, 0);
  put(c.parts, cyl(0.36, 0.36, 0.03, 12), cx, 0.025, cz, 0x3a4250, 0.02);
  for (let i = 0; i < 6; i++) { const b = box(0.3, 0.03, 0.08); b.rotateY((i / 6) * Math.PI * 2); put(c.parts, b, cx, 0.035, cz, 0x5a6474, 0.02, i); }
  for (const s of [-1, 1]) {
    if (c.ch(c.x + s, c.y) === 'յ') continue;
    for (let i = 0; i < 4; i++) put(c.parts, box(0.06, 0.05, 0.25), cx + s * 0.47, 0.03, c.y + 0.125 + i * 0.25, i % 2 ? 0x2a2a30 : YELLOW, 0);
  }
});
def('շ', (c) => {
  if (c.theme !== 'represa') return false;
  const cx = c.x + 0.5, cz = c.y + 0.5;
  for (const [w, d, dx, dz] of [[0.9, 0.06, 0, -0.42], [0.9, 0.06, 0, 0.42], [0.06, 0.9, -0.42, 0], [0.06, 0.9, 0.42, 0]]) put(c.parts, box(w, 0.04, d), cx + dx, 0.02, cz + dz, 0x4a505c, 0.02);
  for (const s of [-1, 1]) put(c.parts, cyl(0.03, 0.035, 0.5, 6), cx + s * 0.47, 0.25, cz, YELLOW, 0.02);
});
def('չ', (c) => {
  if (c.theme !== 'represa') return false;
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, box(0.16, 0.7, 0.16), cx, 0.35, cz, 0x3e4856, 0.02);
  put(c.parts, box(0.44, 0.3, 0.24), cx, 0.82, cz, YELLOW, 0.03, c.x);
  put(c.glow, box(0.08, 0.08, 0.03), cx - 0.1, 0.86, cz + 0.12, 0x2ac05a, 0);
  put(c.glow, box(0.08, 0.08, 0.03), cx + 0.1, 0.86, cz + 0.12, 0xe84a3a, 0);
  put(c.parts, cyl(0.015, 0.015, 0.5, 3), cx, 1.2, cz, 0x2a2a30, 0); // el cable que sube al riel
});
def('ռ', (c) => {
  if (c.theme !== 'represa') return false;
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, box(0.06, 0.55, 0.06), c.x + 0.12, 0.275, cz, 0x4a505c, 0.02);
  for (const h of [0.3, 0.55]) put(c.parts, box(1, 0.05, 0.05), cx, h, cz, YELLOW, 0.02);
  put(c.parts, box(1, 0.06, 0.04), cx, 0.03, cz, YELLOW, 0); // el zócalo
});
def('վ', (c) => {
  if (c.theme !== 'represa') return false;
  const cx = c.x + 0.5, cz = c.y + 0.5;
  put(c.parts, box(1, 0.5, 0.6), cx, 0.25, cz, 0x3e4856, 0.03, c.x);
  const p = box(1, 0.05, 0.36); p.rotateX(-0.55);
  put(c.parts, p, cx, 0.62, cz - 0.08, 0x5a6878, 0.02);
  for (const dx of [-0.22, 0.22]) put(c.glow, box(0.34, 0.18, 0.02), cx + dx, 0.66, cz - 0.02, 0x8ac8f0, 0.06, c.x);
  for (let i = 0; i < 4; i++) put(c.glow, box(0.05, 0.03, 0.05), cx - 0.3 + i * 0.2, 0.52, cz + 0.2, [0xe84a3a, 0x5ae08a, YELLOW, 0x8ac8f0][i], 0);
});

// ---------------------------------------------------------------- grúa puente
/** Riel amarillo por encima del recorrido de una grúa, con columnas finas en los muelles. */
export const CRANE_H = 1.35;
export function craneParts(list: THREE.BufferGeometry[], path: [number, number][]) {
  const a = path[0], b = path[path.length - 1];
  const along = a[0] === b[0] ? 'z' : 'x';
  const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0]) + 1], [z0, z1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1]) + 1];
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  for (const s of [-1, 1]) {
    const off = s * 0.4;
    if (along === 'z') put(list, box(0.08, 0.12, z1 - z0), (a[0] + 0.5) + off, CRANE_H, cz, YELLOW, 0.03);
    else put(list, box(x1 - x0, 0.12, 0.08), cx, CRANE_H, (a[1] + 0.5) + off, YELLOW, 0.03);
  }
  for (const [px, pz] of [a, b]) for (const s of [-1, 1]) {
    const x = along === 'z' ? px + 0.5 + s * 0.46 : px + (px === a[0] ? (a[0] < b[0] ? 0.04 : 0.96) : (a[0] < b[0] ? 0.96 : 0.04));
    const z = along === 'z' ? pz + (pz === a[1] ? (a[1] < b[1] ? 0.04 : 0.96) : (a[1] < b[1] ? 0.96 : 0.04)) : pz + 0.5 + s * 0.46;
    put(list, box(0.06, CRANE_H, 0.06), x, CRANE_H / 2, z, 0x4a505c, 0.02);
  }
}
/** La plataforma colgante (con su carro en el riel y los cuatro cables), centrada en la casilla (x, y). */
export function cranePlatform(x: number, y: number) {
  const L: THREE.BufferGeometry[] = [];
  const cx = x + 0.5, cz = y + 0.5;
  put(L, box(0.86, 0.06, 0.86), cx, 0.05, cz, YELLOW, 0.03, x);
  for (let i = 0; i < 4; i++) put(L, box(0.84, 0.01, 0.03), cx, 0.085, cz - 0.3 + i * 0.2, 0xc89a10, 0);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    put(L, box(0.04, 0.32, 0.04), cx + sx * 0.41, 0.24, cz + sz * 0.41, 0x3a3a46, 0.02);
    beam(L, new THREE.Vector3(cx + sx * 0.38, 0.38, cz + sz * 0.38), new THREE.Vector3(cx + sx * 0.12, CRANE_H - 0.12, cz + sz * 0.12), 0.008, 0x2a2a30, 3);
  }
  for (const s of [-1, 1]) put(L, box(0.86, 0.03, 0.03), cx, 0.4, cz + s * 0.41, 0x3a3a46, 0);
  put(L, box(0.4, 0.22, 0.4), cx, CRANE_H - 0.06, cz, 0xe8901a, 0.03);
  return L;
}
