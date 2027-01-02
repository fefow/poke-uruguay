// Objetos low-poly del mundo 3D: lo que antes quedaba como cartel pixel art (faroles, macetas, cerros, árboles
// sueltos, molinos, botes, el Buquebus...) se arma acá con piezas simples, con los colores de su dibujo 2D.
// Mismo estilo que los árboles y las palmeras de world-3d.ts: geometrías de pocas caras, pintadas por vértice con
// un leve temblor de color (paint), apoyadas en el suelo del casillero (at suma la altura del terreno).
// Cada generador devuelve false si en ese lugar no le toca (entonces world-3d.ts deja el cartel pixel art).
import * as THREE from 'three';
import { paint, paintWind, at, box, rnd } from './world-3d.ts';
import { TILE_INFO, SHIP_W, SHIP_H, SHIP_BASE } from './tiles.ts';
import { POST_CHARS, POST_DIRS, POST_BITS, postMask } from '../data/fingerpost-chars.ts';

export interface PropCtx {
  parts: THREE.BufferGeometry[];
  /** vegetación/banderas que se mecen con la brisa */
  wind: THREE.BufferGeometry[];
  /** piezas metálicas (molinos, anclas, farolas) */
  metal: THREE.BufferGeometry[];
  /** vidrio translúcido reflectivo */
  glass: THREE.BufferGeometry[];
  /** piezas que brillan solas (llamas, lámparas, magma) */
  glow: THREE.BufferGeometry[];
  /** piezas que brillan solo de noche (faroles, faros, guirnaldas) */
  glowNight?: THREE.BufferGeometry[];
  /** láminas de agua que ondulan (bajo el Buquebus) */
  water: THREE.BufferGeometry[];
  x: number; y: number;
  ch: (x: number, y: number) => string | null;
  /** filas de edificio justo debajo (más adelante en el mapa) del casillero */
  bldBelow: (x: number, y: number) => number;
  /** alto de una fila de fachada */
  facadeH: number;
  /** una luz cálida (farol, fogón) */
  lamp: (x: number, y: number, z: number, color: number, always: boolean) => void;
  /** objeto 3D que gira (rueda de molino) */
  spinner: (x: number, y: number, z: number, obj: THREE.Object3D, speed?: number) => void;
  /** llama animada (fogón) */
  flame: (x: number, y: number, z: number, obj: THREE.Object3D) => void;
}
type Gen = (c: PropCtx) => boolean | void;

const C = (h: number) => new THREE.Color(h);
const AIRPLANE_PROP_MAT = new THREE.MeshStandardMaterial({ color: 0x3a3e48, flatShading: true, roughness: 0.4, metalness: 0.6 });
AIRPLANE_PROP_MAT.userData.shared = true;
/** Pieza pintada de un color, puesta en (x, y, z) del mundo. */
const put = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry, x: number, y: number, z: number, col: number, jitter = 0.06, seed = 0, ry = 0) =>
  list.push(paint(at(g, x, y, z, ry), C(col), jitter, seed));
const putWind = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry, x: number, y: number, z: number, col: number, jitter = 0.06, seed = 0, ry = 0) =>
  list.push(paintWind(at(g, x, y, z, ry), C(col), jitter, seed));
const cyl = (rt: number, rb: number, h: number, seg = 6) => new THREE.CylinderGeometry(rt, rb, h, seg);
const cone = (r: number, h: number, seg = 6) => new THREE.ConeGeometry(r, h, seg);
const ico = (r: number) => new THREE.IcosahedronGeometry(r, 0);
const oct = (r: number) => new THREE.OctahedronGeometry(r, 0);
const dod = (r: number) => new THREE.DodecahedronGeometry(r, 0);
const sph = (r: number, w = 7, h = 5) => new THREE.SphereGeometry(r, w, h);
/** Triángulo de dos caras (velas, banderines). */
function tri2(a: number[], b: number[], c: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...b], 3));
  return g;
}
/** Planta (en x, z) levantada en y de 0 a h: cascos de barco. */
function prism(pts: number[][], h: number) {
  const sh = new THREE.Shape();
  pts.forEach(([px, pz], i) => (i ? sh.lineTo(px, -pz) : sh.moveTo(px, -pz)));
  sh.closePath();
  return new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2);
}

export const PROPS_3D: Record<string, Gen> = {};
const def = (chars: string, g: Gen) => { for (const c of chars) PROPS_3D[c] = g; };

// ---------------------------------------------------------------- naturaleza
// Cerro: un cono de piedra con la punta nevada; muchos juntos arman la sierra.
function hill(p: THREE.BufferGeometry[], x: number, y: number, h: number) {
  const r = 0.72 + rnd(x, y, 2) * 0.12, ry = rnd(x, y, 5) * 6;
  const ox = x + 0.5 + (rnd(x, y, 3) - 0.5) * 0.2, oz = y + 0.5 + (rnd(x, y, 4) - 0.5) * 0.2;
  put(p, cone(r, h), ox, h / 2, oz, 0x8c8c96, 0.14, x + y, ry);
  const k = 0.28;
  put(p, cone(r * k * 1.05, h * k), ox, h - (h * k) / 2 + 0.005, oz, 0xf2f2f8, 0.04, x, ry);
}
def('μ', ({ parts, x, y }) => hill(parts, x, y, 1.1 + rnd(x, y, 1) * 0.7));

// Sauce: copa redonda con ramas que cuelgan y se mecen con el viento.
def('ñ', ({ parts, wind, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5, s = 0.9 + rnd(x, y, 1) * 0.2;
  put(parts, cyl(0.08, 0.12, 0.75 * s, 5), cx, 0.37 * s, cz, 0x6a4a2a, 0.05, x);
  putWind(wind, ico(0.5 * s).scale(1, 0.75, 1), cx, 1.05 * s, cz, 0x7ab04a, 0.14, y, rnd(x, y, 6) * 6);
  putWind(wind, ico(0.28 * s), cx - 0.12, 1.3 * s, cz - 0.05, 0xa4d060, 0.12, x + y);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rnd(x, y, 7), h = (0.55 + rnd(x, y, i + 10) * 0.25) * s;
    putWind(wind, cone(0.1, h, 3).rotateX(Math.PI), cx + Math.cos(a) * 0.42 * s, 0.95 * s - h / 2 + 0.1, cz + Math.sin(a) * 0.42 * s, 0x5a9a3a, 0.12, i);
  }
});
// Ombú: tronco grueso y copa ancha y chata.
def('ö', ({ parts, wind, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, cyl(0.2, 0.34, 0.65, 6), cx, 0.32, cz, 0x6a4a2a, 0.06, x);
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + rnd(x, y, 3); put(parts, box(0.14, 0.1, 0.3), cx + Math.cos(a) * 0.3, 0.05, cz + Math.sin(a) * 0.3, 0x5a3a1e, 0.05, i, -a); }
  putWind(wind, ico(0.62).scale(1.35, 0.6, 1.35), cx, 1.0, cz, 0x2a7a30, 0.14, y, rnd(x, y, 6) * 6);
  putWind(wind, ico(0.42).scale(1.2, 0.6, 1.2), cx - 0.12, 1.24, cz - 0.08, 0x3a9a40, 0.14, x + y);
});
// Zarzal: matorral oscuro y espinoso.
def('%', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  for (const [dx, dz, r, col] of [[0, 0.05, 0.36, 0x3a5a22], [-0.2, -0.1, 0.26, 0x4e7a2e], [0.22, -0.05, 0.24, 0x4e7a2e]] as const)
    put(parts, ico(r), cx + dx, r * 0.8, cz + dz, col, 0.16, x + dx * 9, rnd(x, y, dx) * 6);
  for (let i = 0; i < 6; i++) put(parts, cone(0.03, 0.14, 3), cx + (rnd(x, y, i) - 0.5) * 0.7, 0.3 + rnd(x, y, i + 5) * 0.3, cz + (rnd(x, y, i + 9) - 0.5) * 0.5, 0x2a3a14, 0.05, i);
  for (let i = 0; i < 3; i++) put(parts, oct(0.04), cx + (rnd(x, y, i + 20) - 0.5) * 0.6, 0.45, cz + 0.25, 0x8a5a3a, 0, i);
});
// Tuna: paletas ovaladas con frutas.
def('И', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  for (const [dx, dy, r, rz] of [[0, 0.24, 0.22, 0], [-0.18, 0.52, 0.18, 0.5], [0.15, 0.62, 0.2, -0.4]] as const)
    put(parts, sph(r, 6, 4).scale(1, 1.15, 0.35).rotateZ(rz), cx + dx, dy, cz, 0x4a9a4a, 0.1, dx * 10);
  put(parts, oct(0.05), cx + 0.2, 0.84, cz, 0xe8486a, 0);
  put(parts, oct(0.04), cx - 0.25, 0.7, cz, 0xe8486a, 0);
});
// Tronco caído, con las puntas cortadas y musgo.
def('Д', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.55;
  put(parts, cyl(0.2, 0.2, 0.92, 7).rotateZ(Math.PI / 2), cx, 0.2, cz, 0x6a4426, 0.08, x);
  for (const s of [-1, 1]) put(parts, cyl(0.17, 0.17, 0.02, 7).rotateZ(Math.PI / 2), cx + s * 0.465, 0.2, cz, 0xc89a62, 0.04, s);
  put(parts, oct(0.07), cx - 0.05, 0.4, cz, 0x4a9a3a, 0.05);
  put(parts, oct(0.05), cx + 0.08, 0.41, cz - 0.04, 0x6ac04a, 0.05);
});
// Leña apilada.
def('τ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  for (const [dx, dy] of [[-0.24, 0.11], [0, 0.11], [0.24, 0.11], [-0.12, 0.3], [0.12, 0.3]]) {
    put(parts, cyl(0.11, 0.11, 0.7, 6).rotateX(Math.PI / 2), cx + dx, dy, cz, 0x8a5a30, 0.08, dx * 10);
    put(parts, cyl(0.08, 0.08, 0.02, 6).rotateX(Math.PI / 2), cx + dx, dy, cz + 0.355, 0xc89a62, 0.04, dx * 10);
  }
});
// Roca de fuerza: un peñasco grande.
def('\\', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, dod(0.48).scale(1, 0.8, 1), cx, 0.36, cz, 0x7a6a62, 0.14, x + y, rnd(x, y) * 6);
  put(parts, dod(0.2).scale(1, 0.6, 1), cx - 0.12, 0.66, cz - 0.05, 0xa89a90, 0.1, x);
});
// Magma: una lámina que brilla, con costras oscuras.
def('^', ({ parts, glow, x, y, lamp }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(glow, box(1, 0.05, 1), cx, 0.02, cz, 0xd84a1c, 0);
  for (let i = 0; i < 2; i++) put(glow, box(0.28, 0.052, 0.18), cx + (rnd(x, y, i) - 0.5) * 0.5, 0.025, cz + (rnd(x, y, i + 3) - 0.5) * 0.5, 0xffb43a, 0);
  for (let i = 0; i < 3; i++) put(parts, dod(0.09 + rnd(x, y, i + 6) * 0.05).scale(1, 0.5, 1), cx + (rnd(x, y, i + 9) - 0.5) * 0.7, 0.05, cz + (rnd(x, y, i + 12) - 0.5) * 0.7, 0x3a1a14, 0.1, i);
  if ((x + y) % 2 === 0) lamp(cx, 0.5, cz, 0xff6a2a, true);
});
// Estalagmita y cristales de las cuevas (casilleros ocultos del tema cueva).
function cave(name: string, g: Gen) {
  for (let cp = 0xe080; cp < 0xe100; cp++) { const c = String.fromCharCode(cp); if (TILE_INFO[c]?.name === name) PROPS_3D[c] = g; }
}
cave('estalagmita', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, cone(0.24, 0.95, 6), cx, 0.47, cz, 0x6a6576, 0.12, x, rnd(x, y) * 6);
  put(parts, cone(0.13, 0.5, 5), cx + 0.22, 0.25, cz + 0.1, 0x5a5566, 0.12, y);
});
cave('cristales', ({ glow, x, y, lamp }) => {
  const cx = x + 0.5, cz = y + 0.5;
  for (const [dx, h, rz, col] of [[-0.2, 0.45, 0.35, 0x5ab8d8], [0, 0.75, 0, 0x7ad8f0], [0.2, 0.5, -0.35, 0x5ab8d8]] as const)
    put(glow, oct(0.1).scale(1, h / 0.2, 1).rotateZ(rz), cx + dx, h / 2, cz, col, 0.1, dx * 10);
  if ((x + y) % 2 === 0) lamp(cx, 0.65, cz, 0x78d8ff, true);
});

// ---------------------------------------------------------------- campo y pueblo
const bladeMat = new THREE.MeshStandardMaterial({ color: 0xdce0e8, flatShading: true, roughness: 0.35, metalness: 0.65 });
const flameOutMat = new THREE.MeshBasicMaterial({ color: 0xf07a1e, toneMapped: false });
const flameInMat = new THREE.MeshBasicMaterial({ color: 0xffd84a, toneMapped: false });
// Molino de viento: torre de fierro con la rueda de aspas girando al viento.
def('Λ', ({ parts, metal, spinner, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(metal, cyl(0.06, 0.28, 1.6, 4), cx, 0.8, cz, 0x7a7e88, 0.06, x, Math.PI / 4);
  put(metal, box(0.36, 0.04, 0.36), cx, 0.65, cz, 0x5a5e68, 0.04, y, Math.PI / 4);
  const hy = 1.62, hz = cz + 0.12;
  put(parts, box(0.1, 0.1, 0.1), cx, hy, hz, 0xc84a2a, 0.04);
  put(metal, box(0.02, 0.16, 0.42), cx, hy, cz - 0.15, 0xd8d8e0, 0.05);
  const wheel = new THREE.Group();
  const baseAng = rnd(x, y) * 6;
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(box(0.075, 0.48, 0.02).translate(0, 0.28, 0), bladeMat);
    b.rotation.z = (i / 6) * Math.PI * 2 + baseAng;
    b.castShadow = true;
    wheel.add(b);
  }
  spinner(cx, hy, hz + 0.04, wheel, 1.4 + rnd(x, y, 2) * 0.6);
});
// Espantapájaros.
def('ג', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, cyl(0.035, 0.035, 1.2, 5), cx, 0.6, cz, 0x6a4a2a, 0.05);
  put(parts, box(0.82, 0.05, 0.05), cx, 0.95, cz, 0x6a4a2a, 0.05);
  put(parts, box(0.34, 0.36, 0.16), cx, 0.82, cz, 0xa83a3a, 0.08, x);
  put(parts, box(0.1, 0.36, 0.12), cx, 0.82, cz + 0.02, 0x3a5aa8, 0.05);
  put(parts, box(0.22, 0.22, 0.2), cx, 1.18, cz, 0xd8b070, 0.06, y);
  put(parts, cyl(0.27, 0.27, 0.03, 8), cx, 1.3, cz, 0x6a4a2a, 0.05);
  put(parts, cone(0.17, 0.2, 7), cx, 1.41, cz, 0x6a4a2a, 0.05);
});
// Poste con nido de hornero.
def('Р', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, cyl(0.05, 0.06, 1.0, 6), cx, 0.5, cz, 0x7a5230, 0.06);
  put(parts, sph(0.22).scale(1.2, 0.8, 0.9), cx, 1.1, cz, 0xb88a58, 0.1, x);
  put(parts, cyl(0.06, 0.06, 0.03, 6).rotateX(Math.PI / 2), cx + 0.1, 1.11, cz + 0.19, 0x1a1008, 0);
});
// Colmenas: cajones amarillos con tapa.
def('ה', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  for (const [dx, dz] of [[-0.22, 0.14], [0.22, 0.14], [0, -0.2]]) {
    put(parts, box(0.32, 0.3, 0.3), cx + dx, 0.15, cz + dz, 0xe8d05a, 0.06, dx * 10);
    put(parts, box(0.36, 0.04, 0.34), cx + dx, 0.32, cz + dz, 0xf4e27a, 0.04, dz * 10);
    put(parts, box(0.16, 0.03, 0.01), cx + dx, 0.08, cz + dz + 0.155, 0x2a1a0a, 0);
  }
});
// Colmena de paja (tipo campana), sobre su banquito.
def('ҳ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  for (const s of [-1, 1]) put(parts, box(0.06, 0.16, 0.06), cx + s * 0.22, 0.08, cz, 0x6a4524, 0.05);
  for (let k = 0; k < 4; k++) put(parts, cyl(0.32 - k * 0.07, 0.34 - k * 0.07, 0.15, 8), cx, 0.23 + k * 0.15, cz, k % 2 ? 0xa87a18 : 0xe8b830, 0.06, k);
  put(parts, box(0.12, 0.08, 0.02), cx, 0.22, cz + 0.33, 0x2a1a08, 0);
});
// Tendedero con ropa colgada.
def('ψ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  for (const s of [-1, 1]) put(parts, cyl(0.03, 0.03, 1.1, 5), cx + s * 0.42, 0.55, cz, 0x6a4020, 0.05);
  put(parts, box(0.86, 0.015, 0.015), cx, 1.05, cz, 0xcfcfd6, 0);
  put(parts, box(0.24, 0.3, 0.02), cx - 0.18, 0.89, cz, 0xf2f2f8, 0.04);
  put(parts, box(0.24, 0.36, 0.02), cx + 0.18, 0.86, cz, 0xe86a6a, 0.04);
});
// Redes de pesca colgadas entre dos postes.
def('Г', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  for (const s of [-1, 1]) put(parts, cyl(0.035, 0.035, 1.0, 5), cx + s * 0.43, 0.5, cz, 0x6a4426, 0.05);
  put(parts, box(0.92, 0.05, 0.05), cx, 0.98, cz, 0x6a4426, 0.05);
  put(parts, box(0.8, 0.72, 0.02), cx, 0.58, cz, 0xc8a860, 0.12, x);
  put(parts, sph(0.06, 5, 4), cx - 0.2, 0.25, cz + 0.03, 0x4a8ab0, 0.04);
  put(parts, sph(0.06, 5, 4), cx + 0.15, 0.3, cz + 0.03, 0x4a8ab0, 0.04);
});
// Pozo de agua con su techito.
def('Θ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, cyl(0.38, 0.4, 0.4, 8), cx, 0.2, cz, 0x8a8a92, 0.1, x);
  put(parts, cyl(0.3, 0.3, 0.02, 8), cx, 0.405, cz, 0x2a5a8a, 0.04);
  for (const s of [-1, 1]) put(parts, box(0.06, 0.62, 0.06), cx + s * 0.33, 0.7, cz, 0x6a4020, 0.05);
  put(parts, box(0.72, 0.05, 0.05), cx, 0.98, cz, 0x6a4020, 0.05);
  put(parts, cone(0.52, 0.3, 4), cx, 1.15, cz, 0xa85a30, 0.08, y, Math.PI / 4);
});
// Carreta con fardo de pasto.
def('ב', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(0.86, 0.12, 0.5), cx, 0.36, cz, 0x7a5230, 0.06);
  put(parts, box(0.74, 0.2, 0.42), cx, 0.52, cz, 0xd8b848, 0.1, x);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(parts, cyl(0.2, 0.2, 0.05, 10).rotateX(Math.PI / 2), cx + sx * 0.22, 0.2, cz + sz * 0.28, 0x3a2a1a, 0.05);
  put(parts, box(0.5, 0.04, 0.04), cx - 0.66, 0.3, cz, 0x7a5230, 0.05);
});
// Fogón: leña cruzada, piedras alrededor y llama viva.
def('П', ({ parts, flame, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; put(parts, dod(0.07), cx + Math.cos(a) * 0.3, 0.05, cz + Math.sin(a) * 0.3, 0x8a8a92, 0.1, i); }
  for (const r of [0.6, -0.6]) put(parts, cyl(0.05, 0.05, 0.5, 5).rotateZ(Math.PI / 2).rotateY(r), cx, 0.07, cz, 0x6a4426, 0.06);
  const fg = new THREE.Group();
  const outer = new THREE.Mesh(cone(0.2, 0.5, 6).translate(0, 0.25, 0), flameOutMat);
  const inner = new THREE.Mesh(cone(0.11, 0.34, 6).translate(0, 0.17, 0.08), flameInMat);
  fg.add(outer, inner);
  flame(cx, 0.08, cz, fg);
});
// Bicicleta apoyada.
def('Й', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.55;
  for (const s of [-1, 1]) put(parts, new THREE.TorusGeometry(0.17, 0.025, 4, 10), cx + s * 0.25, 0.19, cz, 0x2a2a34, 0.04);
  put(parts, box(0.4, 0.03, 0.03), cx, 0.4, cz, 0xe0263a, 0.04);
  put(parts, box(0.03, 0.34, 0.03).rotateZ(0.45), cx - 0.1, 0.3, cz, 0xe0263a, 0.04);
  put(parts, box(0.03, 0.24, 0.03), cx + 0.2, 0.34, cz, 0xe0263a, 0.04);
  put(parts, box(0.03, 0.03, 0.26), cx + 0.22, 0.48, cz, 0x2a2a34, 0.04);
  put(parts, box(0.14, 0.03, 0.06), cx - 0.16, 0.46, cz, 0x2a2a34, 0.04);
});
// Sombrilla de playa.
def('Ж', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, cyl(0.025, 0.025, 1.12, 5), cx, 0.56, cz, 0x8a6a3a, 0.04);
  put(parts, cone(0.56, 0.26, 8), cx, 1.15, cz, 0xe8486a, 0.08, x, rnd(x, y) * 3);
  put(parts, cone(0.2, 0.093, 8), cx, 1.235, cz, 0xf4f4f4, 0.04, y, rnd(x, y) * 3);
});
// Bote: casco, borda blanca, mástil y vela.
def('β', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.55;
  put(parts, prism([[-0.46, 0], [-0.3, -0.2], [0.42, -0.2], [0.42, 0.2], [-0.3, 0.2]], 0.24), cx, -0.12, cz, 0xc84a3a, 0.06, x);
  put(parts, box(0.7, 0.03, 0.4), cx + 0.06, 0.13, cz, 0xf2f2f2, 0.03);
  put(parts, box(0.6, 0.04, 0.005), cx + 0.06, 0.02, cz + 0.2, 0x2a6ab0, 0);
  put(parts, cyl(0.02, 0.02, 0.75, 5), cx, 0.5, cz, 0x6a4020, 0.04);
  put(parts, tri2([0, 0.85, 0], [0, 0.2, 0], [0.36, 0.2, 0]), cx + 0.02, 0, cz, 0xf2e6c8, 0.03);
});
// Ancla (metálica).
def('Б', ({ metal, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5, col = 0x424652;
  put(metal, box(0.08, 0.78, 0.08), cx, 0.47, cz, col, 0.05);
  put(metal, box(0.42, 0.06, 0.07), cx, 0.78, cz, col, 0.05);
  put(metal, new THREE.TorusGeometry(0.07, 0.02, 4, 8), cx, 0.93, cz, 0x666a78, 0.04);
  put(metal, new THREE.TorusGeometry(0.27, 0.045, 4, 9, Math.PI).rotateZ(Math.PI), cx, 0.35, cz, col, 0.05);
  for (const s of [-1, 1]) put(metal, cone(0.07, 0.16, 4).rotateZ(-s * 0.4), cx + s * 0.27, 0.4, cz, col, 0.05);
});
// Salvavidas: aro rojo y blanco colgado.
def('ϭ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.55;
  put(parts, box(0.08, 0.6, 0.06), cx, 0.3, cz - 0.08, 0x2a3a5a, 0.04);
  put(parts, new THREE.TorusGeometry(0.24, 0.08, 6, 12), cx, 0.42, cz, 0xd83a3a, 0.05);
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; put(parts, box(0.1, 0.1, 0.18).rotateZ(a), cx + Math.cos(a) * 0.24, 0.42 + Math.sin(a) * 0.24, cz, 0xeef3f7, 0.03); }
});
// Tamboril de candombe, parado.
def('Ԑ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, cyl(0.2, 0.16, 0.6, 8), cx, 0.3, cz, 0xb06a34, 0.06);
  for (const [h, col] of [[0.2, 0x2a6ad8], [0.33, 0xd83a2a], [0.46, 0xf2c02a]] as const) put(parts, cyl(0.2, 0.19, 0.04, 8), cx, h, cz, col, 0.03);
  put(parts, cyl(0.205, 0.205, 0.03, 8), cx, 0.615, cz, 0xf4ead0, 0.03);
});
// Macetas: maceta de barro y la planta.
def('N', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.55;
  put(parts, cyl(0.19, 0.14, 0.3, 7), cx, 0.15, cz, 0xc8643a, 0.05);
  put(parts, cyl(0.22, 0.22, 0.06, 7), cx, 0.31, cz, 0xd8744a, 0.04);
  put(parts, ico(0.24), cx, 0.53, cz, 0x3a9a44, 0.14, x + y);
  put(parts, ico(0.13), cx - 0.08, 0.68, cz + 0.05, 0x5ac85a, 0.1, x);
});
def('Ь', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, cyl(0.32, 0.25, 0.42, 8), cx, 0.21, cz, 0xc8643a, 0.05);
  put(parts, cyl(0.35, 0.35, 0.07, 8), cx, 0.43, cz, 0xd8744a, 0.04);
  put(parts, ico(0.36), cx, 0.74, cz, 0x2f9a4a, 0.14, x + y);
  put(parts, ico(0.2), cx - 0.1, 0.95, cz + 0.05, 0x4ab860, 0.1, x);
  for (const [dx, dy, dz, col] of [[-0.25, 0.8, 0.2, 0xe84a6a], [0.22, 0.72, 0.22, 0xf4c030], [0.02, 1.05, 0.15, 0xf4f4f4], [0.26, 0.92, -0.05, 0xe84a6a]] as const)
    put(parts, oct(0.06), cx + dx, dy, cz + dz, col, 0);
});

// ---------------------------------------------------------------- faroles y luces
// Farola de plaza: columna negra metálica y farol de vidrio.
def('Σ', ({ metal, glow, glowNight, x, y }) => {
  const cx = x + 0.5, cz = y + 0.6;
  put(metal, cyl(0.12, 0.14, 0.1, 6), cx, 0.05, cz, 0x333540, 0.04);
  put(metal, cyl(0.04, 0.06, 1.25, 6), cx, 0.67, cz, 0x333540, 0.04);
  put(metal, box(0.28, 0.04, 0.28), cx, 1.27, cz, 0x333540, 0.03);
  put(glowNight ?? glow, box(0.22, 0.22, 0.22), cx, 1.4, cz, 0xfff2a0, 0);
  put(metal, cone(0.22, 0.14, 4), cx, 1.58, cz, 0x333540, 0.03, 0, Math.PI / 4);
});
// Farola de calle: poste alto metálico con el brazo hacia la vereda.
def('|', ({ metal, glow, glowNight, x, y }) => {
  const cx = x + 0.5, cz = y + 0.6;
  put(metal, cyl(0.1, 0.12, 0.08, 6), cx, 0.04, cz, 0x2e3240, 0.04);
  put(metal, cyl(0.035, 0.055, 1.55, 6), cx, 0.78, cz, 0x2e3240, 0.04);
  put(metal, box(0.05, 0.05, 0.36), cx, 1.55, cz + 0.16, 0x2e3240, 0.03);
  put(metal, box(0.2, 0.06, 0.26), cx, 1.52, cz + 0.36, 0x2e3240, 0.03);
  put(glowNight ?? glow, box(0.16, 0.03, 0.2), cx, 1.48, cz + 0.36, 0xfff2a0, 0);
});
// Lámpara de pie (interiores).
def('Ղ', ({ parts, glow, x, y }) => {
  const cx = x + 0.5, cz = y + 0.55;
  put(parts, cyl(0.14, 0.16, 0.04, 8), cx, 0.02, cz, 0x2a2a34, 0.04);
  put(parts, cyl(0.025, 0.025, 0.95, 5), cx, 0.5, cz, 0xc8a040, 0.04);
  put(glow, cyl(0.12, 0.24, 0.24, 8), cx, 1.06, cz, 0xf6e2a0, 0);
});
// Estufa a leña con el fuego encendido.
def('Է', ({ parts, glow, x, y, lamp }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(0.6, 0.5, 0.46), cx, 0.31, cz, 0x2e2e38, 0.05);
  for (const s of [-1, 1]) put(parts, box(0.06, 0.06, 0.06), cx + s * 0.24, 0.03, cz + 0.16, 0x1a1a22, 0);
  put(parts, box(0.64, 0.04, 0.5), cx, 0.58, cz, 0x5a5a66, 0.04);
  put(glow, box(0.32, 0.18, 0.02), cx, 0.3, cz + 0.235, 0xff8a2a, 0);
  put(parts, cyl(0.06, 0.06, 0.7, 6), cx, 0.95, cz - 0.08, 0x4a4a56, 0.04);
  lamp(cx, 0.5, cz + 0.5, 0xff9a40, true);
});

// ---------------------------------------------------------------- mecanismos de los gimnasios
const plate = (p: THREE.BufferGeometry[], cx: number, cz: number, col: number) => put(p, box(0.86, 0.08, 0.86), cx, 0.04, cz, col, 0.04);
const valve = (on: boolean): Gen => ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5, col = on ? 0x5ae08a : 0xe84a3a;
  plate(parts, cx, cz, 0x4e5868);
  put(parts, box(0.5, 0.28, 0.5), cx, 0.22, cz, 0x2a303a, 0.05);
  put(parts, cyl(0.04, 0.04, 0.2, 5), cx, 0.45, cz, 0x6a7280, 0.03);
  put(parts, box(0.52, 0.05, 0.08), cx, 0.56, cz, col, 0.04, 0, on ? Math.PI / 4 : 0);
  put(parts, box(0.08, 0.05, 0.52), cx, 0.56, cz, col, 0.04, 0, on ? Math.PI / 4 : 0);
  put(parts, box(0.1, 0.07, 0.1), cx, 0.57, cz, 0xf4f4f0, 0);
};
def('ԑ', valve(false));
def('Ԓ', valve(true));
const light = (on: boolean): Gen => ({ parts, glow, x, y, lamp }) => {
  const cx = x + 0.5, cz = y + 0.5;
  plate(parts, cx, cz, 0x3e4856);
  put(parts, cyl(0.05, 0.07, 0.7, 6), cx, 0.38, cz, 0x7a8090, 0.04);
  put(on ? glow : parts, sph(0.2, 8, 6), cx, 0.9, cz, on ? 0xfff6b0 : 0x2a303a, on ? 0 : 0.05);
  if (on) lamp(cx, 1.1, cz + 0.3, 0xffe88a, true);
};
def('ԓ', light(false));
def('Ԕ', light(true));
// Chorro de fuego: boquilla y llamarada.
def('ӿ', ({ parts, glow, x, y, lamp }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(0.6, 0.2, 0.6), cx, 0.1, cz, 0x5a606c, 0.05);
  put(parts, cyl(0.12, 0.15, 0.16, 6), cx, 0.28, cz, 0x7a8090, 0.04);
  put(glow, cone(0.28, 0.85, 6), cx, 0.78, cz, 0xe8672c, 0);
  put(glow, cone(0.15, 0.55, 6), cx, 0.64, cz + 0.16, 0xf2c02a, 0);
  lamp(cx, 0.9, cz + 0.3, 0xff7a30, true);
});
// Enjambre: abejas sueltas en el aire.
def('ԕ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  for (let i = 0; i < 14; i++) {
    const a = rnd(x, y, i) * Math.PI * 2, r = 0.1 + rnd(x, y, i + 20) * 0.32;
    put(parts, oct(0.045).scale(1.4, 1, 1), cx + Math.cos(a) * r, 0.35 + rnd(x, y, i + 40) * 0.7, cz + Math.sin(a) * r, i % 3 ? 0xf2c02a : 0x2a2a32, 0, i);
  }
});
// Hélice: ventilador grande acostado.
def('Ԗ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  plate(parts, cx, cz, 0x4a5160);
  put(parts, cyl(0.05, 0.06, 0.32, 6), cx, 0.24, cz, 0x7a8090, 0.04);
  for (let i = 0; i < 4; i++) put(parts, box(0.4, 0.03, 0.12).translate(0.22, 0, 0).rotateX(0.25).rotateY((i * Math.PI) / 2 + 0.3), cx, 0.42, cz, 0xc8d0da, 0.05, i);
  put(parts, cyl(0.08, 0.08, 0.08, 8), cx, 0.44, cz, 0xe84a3a, 0.03);
});
// Enredadera seca: enrejado de ramas con hojas secas.
def('ԗ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  for (const s of [-1, 1]) put(parts, cyl(0.04, 0.05, 0.95, 5), cx + s * 0.3, 0.47, cz, 0x6a4a22, 0.06);
  for (const h of [0.2, 0.5, 0.8]) put(parts, cyl(0.03, 0.03, 0.96, 4).rotateZ(Math.PI / 2 + (rnd(x, y, h * 9) - 0.5) * 0.3), cx, h, cz, 0x6a4a22, 0.06);
  for (let i = 0; i < 6; i++) put(parts, oct(0.05), cx + (rnd(x, y, i) - 0.5) * 0.8, 0.12 + rnd(x, y, i + 7) * 0.8, cz + 0.04, i % 3 ? 0xc8d0a0 : 0xc83a3a, 0, i);
});
// Carro de libros (se empuja).
def('ӽ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(0.8, 0.5, 0.55), cx, 0.35, cz, 0x5a3e22, 0.05);
  const cols = [0xc85a5a, 0x5a8ac8, 0x6ab070, 0xe8c04a];
  for (const h of [0.27, 0.47]) for (let i = 0; i < 7; i++) put(parts, box(0.08, 0.16, 0.02), cx - 0.3 + i * 0.1, h, cz + 0.28, cols[(i + (h > 0.3 ? 1 : 0)) % 4], 0.04);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(parts, cyl(0.07, 0.07, 0.04, 8).rotateZ(Math.PI / 2), cx + sx * 0.36, 0.07, cz + sz * 0.2, 0x2a2a32, 0.03);
});
// Busto del museo sobre su pedestal.
def('ϯ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(0.5, 0.6, 0.5), cx, 0.3, cz, 0x5a5a74, 0.05);
  put(parts, box(0.54, 0.05, 0.54), cx, 0.62, cz, 0x8a8aa0, 0.03);
  put(parts, box(0.36, 0.2, 0.2), cx, 0.74, cz, 0xc8c8d8, 0.05);
  put(parts, sph(0.13, 7, 5), cx, 0.96, cz, 0xc8c8d8, 0.05);
});

// ---------------------------------------------------------------- Instituto de Colonización (Trinidad)
// Tacurú: el montículo de tierra de las hormigas y termitas del campo, más ancho abajo, con terrones.
def('ԟ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, cyl(0.36, 0.44, 0.22, 7), cx, 0.11, cz, 0x7a4e28, 0.08, x);
  put(parts, cyl(0.24, 0.35, 0.3, 7), cx + 0.02, 0.36, cz - 0.02, 0x8e5c30, 0.08, y);
  put(parts, cone(0.25, 0.36, 7), cx + 0.03, 0.68, cz - 0.03, 0xa06a38, 0.08, x + y);
  for (let i = 0; i < 4; i++) put(parts, dod(0.07), cx + (rnd(x, y, i) - 0.5) * 0.6, 0.06 + rnd(x, y, i + 5) * 0.4, cz + 0.2 + rnd(x, y, i + 9) * 0.15, 0x6a4020, 0.06, i);
  for (let i = 0; i < 3; i++) put(parts, cone(0.03, 0.14, 3), cx - 0.4 + i * 0.4, 0.07, cz + 0.38, 0x7aa040, 0.08, i);
});
// Chacra sembrada: surcos oscuros con plantines de maíz.
def('Ԡ', ({ parts, x, y }) => {
  for (let i = 0; i < 3; i++) {
    const z = y + 0.2 + i * 0.3;
    const ridge = cyl(0.1, 0.1, 0.98, 4).rotateZ(Math.PI / 2).scale(1, 0.7, 1.1);
    put(parts, ridge, x + 0.5, 0.04, z, 0x5a3a1e, 0.06, x * 3 + i);
    for (let k = 0; k < 3; k++) {
      const px = x + 0.18 + k * 0.32, h = 0.28 + rnd(x, y, i * 3 + k) * 0.16;
      put(parts, cyl(0.015, 0.02, h, 4), px, 0.08 + h / 2, z, 0x4a8a2a, 0.06, k);
      for (const s of [-1, 1]) put(parts, cone(0.03, 0.2, 3).rotateZ(s * 0.9), px + s * 0.06, 0.1 + h * 0.6, z, 0x6cc04c, 0.08, k + s);
    }
  }
});
// Tranquera abierta: los dos postes y la tranquera girada contra uno de ellos.
def('Ԟ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  for (const s of [-1, 1]) put(parts, cyl(0.07, 0.08, 0.95, 6), cx + s * 0.45, 0.47, cz, 0x6a4424, 0.06, s);
  for (const h of [0.2, 0.38, 0.56, 0.74]) put(parts, box(0.04, 0.06, 0.8), cx - 0.4, h, cz + 0.42, 0xc89a5a, 0.05, h * 10);
  put(parts, box(0.045, 0.6, 0.05), cx - 0.4, 0.47, cz + 0.8, 0xa87a44, 0.04);
});

// Sandial: tierra colorada, la guía de hojas y dos sandías rayadas acostadas.
def('Ӂ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(0.98, 0.06, 0.98), cx, 0.03, cz, 0x9a4a26, 0.08, x * 7 + y);
  for (let i = 0; i < 5; i++) put(parts, ico(0.11).scale(1.2, 0.45, 1), x + 0.1 + i * 0.2, 0.09, cz + (rnd(x, y, i) - 0.5) * 0.5, 0x4ea83c, 0.1, i);
  [[0.3, 0.35, 0.2], [0.7, 0.65, 0.17]].forEach(([ox, oz, rr], i) => {
    const ry = rnd(x, y, i + 3) * 3;
    put(parts, sph(rr, 8, 6).scale(1.35, 0.85, 1), x + ox, 0.06 + rr * 0.8, y + oz, 0x2e7a2a, 0.05, i, ry);
    for (const s of [-0.4, 0, 0.4]) put(parts, sph(rr * 1.01, 8, 6).scale(1.36, 0.86, 0.18), x + ox, 0.06 + rr * 0.8, y + oz + s * rr * 0.9, 0x1a4a1a, 0.03, i * 3, ry);
  });
});

// ---------------------------------------------------------------- ciudad y monumentos
// Monumento: pedestal escalonado y la estatua de bronce.
def('Γ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(0.72, 0.24, 0.72), cx, 0.12, cz, 0xa8a4a0, 0.05);
  put(parts, box(0.5, 0.22, 0.5), cx, 0.35, cz, 0xc4c0bc, 0.05);
  put(parts, box(0.22, 0.42, 0.16), cx, 0.67, cz, 0x7a8a7a, 0.06);
  for (const s of [-1, 1]) put(parts, box(0.06, 0.3, 0.07), cx + s * 0.15, 0.7, cz, 0x7a8a7a, 0.06);
  put(parts, sph(0.09, 6, 4), cx, 0.96, cz, 0x7a8a7a, 0.05);
});
// La Mano de Punta del Este: cinco dedos que salen de la arena.
def('M', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  [0.84, 1.22, 1.31, 1.12, 0.66].forEach((h, i) => {
    const dx = (i - 2) * 0.19;
    put(parts, cyl(0.07, 0.09, h, 6).translate(0, h / 2, 0).rotateZ(-dx * 0.5), cx + dx, 0, cz + (i === 4 ? 0.12 : 0), 0xe8e2d2, 0.05, i);
  });
});
// Torre de los Homenajes: fuste blanco con la bandera.
def('ԍ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(0.5, 0.12, 0.5), cx, 0.06, cz, 0xc8c4bc, 0.03);
  put(parts, box(0.38, 2.0, 0.38), cx, 1.1, cz, 0xf4f2ec, 0.04);
  put(parts, cyl(0.015, 0.015, 0.55, 4), cx, 2.37, cz, 0x2a2a34, 0);
  for (let i = 0; i < 3; i++) put(parts, box(0.34, 0.07, 0.01), cx + 0.18, 2.58 - i * 0.07, cz, i === 1 ? 0xffffff : 0x6cc8f0, 0);
  put(parts, box(0.06, 0.06, 0.012), cx + 0.05, 2.57, cz, 0xf2c02a, 0);
});
// Muralla de la Ciudadela: lienzo de piedra con su cornisa.
def('Ԁ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(1, 1.1, 1), cx, 0.55, cz, 0xb0a07c, 0.07, x + y);
  put(parts, box(1.04, 0.1, 1.04), cx, 1.15, cz, 0xefe2c2, 0.04);
});
// Tribuna: gradas que suben hacia atrás; varias filas seguidas arman una sola tribuna.
def('Z', ({ parts, ch, x, y }) => {
  const cx = x + 0.5;
  let below = 0;
  while (ch(x, y + 1 + below) === 'Z') below++;
  const base = below * 0.9;
  if (base) put(parts, box(1, base, 1), cx, base / 2, y + 0.5, 0xd8d4cc, 0.04);
  for (let i = 0; i < 3; i++) {
    const h = base + (i + 1) * 0.3, z = y + 1 - (i + 0.5) / 3;
    put(parts, box(1, h - base, 1 / 3), cx, base + (h - base) / 2, z, 0xe8e4dc, 0.04, i);
    put(parts, box(1, 0.05, 0.08), cx, h + 0.025, z + 1 / 6 - 0.05, 0x3a7ad8, 0.03, i);
  }
});
// Azotea: el techo plano de un edificio alto, a la altura de su fachada, con tanque de agua.
// Varias filas de azotea seguidas son la planta del mismo edificio: todas a la altura de la fachada de abajo (así la
// manzana se ve maciza desde la calle de atrás, y no como un patio bajo con tanques).
def('{', ({ parts, bldBelow, facadeH, ch, x, y }) => {
  let k = 0;
  while (ch(x, y + 1 + k) === '{') k++;
  const cx = x + 0.5, cz = y + 0.5, n = bldBelow(x, y + k), h = n ? n * facadeH : 0.15;
  put(parts, box(1, h, 1), cx, h / 2, cz, 0xbfae94, 0.03);
  put(parts, box(1, 0.04, 1), cx, h + 0.02, cz, 0x6c6c78, 0.06, x);
  if (rnd(x, y, 1) > 0.5) put(parts, box(0.3, 0.26, 0.26), cx - 0.2, h + 0.15, cz - 0.1, 0xb8bcc8, 0.04);
  else put(parts, box(0.24, 0.3, 0.3), cx + 0.2, h + 0.17, cz, 0x8a6a4a, 0.05);
});
// Vidrio de la terminal: un paño de vidrio azul del alto de una fachada.
def('(', ({ parts, facadeH, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(1, facadeH, 0.96), cx, facadeH / 2, cz, 0x4a9ac8, 0.06, x);
  put(parts, box(0.1, facadeH, 0.02), cx, facadeH / 2, y + 0.99, 0xd8e8f0, 0);
  put(parts, box(1, 0.05, 0.98), cx, facadeH - 0.02, cz, 0xd8e8f0, 0);
});
// Ascensor del shopping: puertas de acero en la pared.
def('Ͽ', ({ parts, glow, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(1, 1.05, 1), cx, 0.525, cz, 0x6a6662, 0.04);
  for (const s of [-1, 1]) put(parts, box(0.38, 0.82, 0.02), cx + s * 0.195, 0.41, y + 1.005, s < 0 ? 0x9aa6b4 : 0x8a96a4, 0.03);
  put(glow, box(0.1, 0.05, 0.02), cx, 0.94, y + 1.01, 0xff8a3a, 0);
});
// Torre de piedra con su tronera iluminada.
def('z', ({ parts, glow, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(1, 1.6, 1), cx, 0.8, cz, 0x5a5870, 0.07, x + y);
  put(glow, box(0.12, 0.42, 0.02), cx, 0.9, y + 1.01, 0xffd76a, 0);
});
// Fortaleza del Cerro: el cerro, y arriba los muros y el faro.
def('ԏ', ({ parts, glow, glowNight, x, y, lamp }) => {
  const cx = x + 0.5, cz = y + 0.5, h = 1.4;
  put(parts, cyl(0.38, 0.78, h, 6), cx, h / 2, cz, 0x8c8c96, 0.14, x + y);
  put(parts, box(0.62, 0.26, 0.62), cx, h + 0.13, cz, 0xb8a47e, 0.05);
  for (const [dx, dz] of [[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]]) put(parts, box(0.1, 0.1, 0.1), cx + dx, h + 0.31, cz + dz, 0xb8a47e, 0.05);
  put(parts, cyl(0.08, 0.1, 0.5, 6), cx, h + 0.5, cz, 0xf4f2ec, 0.03);
  put(parts, cyl(0.105, 0.105, 0.1, 6), cx, h + 0.55, cz, 0xd8302e, 0.03);
  put(glowNight ?? glow, cyl(0.07, 0.07, 0.1, 6), cx, h + 0.8, cz, 0xffe060, 0);
  lamp(cx, h + 0.9, cz, 0xfff2a0, false);
});
// Palacio Salvo: la cúpula va arriba del edificio (a la altura de la fachada que tiene adelante). La del medio
// lleva el tambor octogonal y la aguja con su faro; las de los costados, la balaustrada.
def('ԉ', ({ parts, glow, glowNight, ch, bldBelow, facadeH, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5, h = bldBelow(x, y) * facadeH;
  if (h) put(parts, box(1, h, 1), cx, h / 2, cz, 0xecdcb8, 0.03);
  const mid = ch(x, y - 1) === 'Ԋ' || (ch(x - 1, y) === 'ԉ' && ch(x + 1, y) === 'ԉ');
  if (!mid) { put(parts, box(0.9, 0.22, 0.9), cx, h + 0.11, cz, 0xc8b48a, 0.04); return; }
  put(parts, cyl(0.44, 0.48, 0.25, 8), cx, h + 0.12, cz, 0xc8b48a, 0.04);
  put(parts, cyl(0.38, 0.38, 0.6, 8), cx, h + 0.55, cz, 0xecdcb8, 0.04);
  put(parts, cyl(0.385, 0.385, 0.2, 8), cx, h + 0.55, cz, 0x3a4a68, 0.03);
  put(parts, new THREE.SphereGeometry(0.4, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), cx, h + 0.85, cz, 0x7a9a88, 0.06);
  if (ch(x, y - 1) === 'Ԋ') {
    put(parts, cyl(0.12, 0.17, 0.5, 8), cx, h + 1.45, cz, 0xecdcb8, 0.03);
    put(glowNight ?? glow, cyl(0.08, 0.08, 0.14, 8), cx, h + 1.77, cz, 0xffe060, 0);
    put(parts, cone(0.1, 0.45, 8), cx, h + 2.06, cz, 0x7a9a88, 0.04);
  }
});
// la aguja la arma la cúpula de abajo
def('Ԋ', ({ ch, x, y }) => ch(x, y + 1) === 'ԉ');
// Faros: la torre la arma el casillero de la base (con la linterna si está arriba); el de arriba no dibuja nada.
const lighthouse = (top: string, band: number): Gen => ({ parts, glow, glowNight, ch, x, y, lamp }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, cyl(0.42, 0.46, 0.12, 8), cx, 0.06, cz, 0xa89878, 0.04);
  put(parts, cyl(0.3, 0.38, 1.6, 8), cx, 0.8, cz, 0xf4f0e6, 0.03);
  for (const h of [0.5, 1.2]) put(parts, cyl(0.4 - 0.05 * (h + 0.125), 0.4 - 0.05 * (h - 0.125), 0.25, 8), cx, h, cz, band, 0.03); // apenas más ancha que la torre
  put(parts, box(0.18, 0.3, 0.02), cx, 0.27, cz + 0.37, 0x5a3a1a, 0);
  if (ch(x, y - 1) !== top) return;
  put(parts, cyl(0.42, 0.42, 0.06, 8), cx, 1.63, cz, 0x3a3a3a, 0.03);
  put(glowNight ?? glow, cyl(0.22, 0.22, 0.32, 8), cx, 1.82, cz, 0xfff27a, 0);
  put(parts, cone(0.3, 0.3, 8), cx, 2.13, cz, band, 0.04);
  lamp(cx, 1.9, cz + 0.3, 0xfff2a0, false);
};
def('l', lighthouse('L', 0xd83a3a));
def('Ӧ', lighthouse('ӧ', 0xc8403a));
def('L', ({ ch, x, y }) => ch(x, y + 1) === 'l');
def('ӧ', ({ ch, x, y }) => ch(x, y + 1) === 'Ӧ');

// ---------------------------------------------------------------- Fiesta de la Patria Gaucha
const pole = (p: THREE.BufferGeometry[], cx: number, cz: number, h: number) => put(p, cyl(0.03, 0.04, h, 5), cx, h / 2, cz, 0x8a5a2e, 0.05);
def('ϑ', ({ parts, wind, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  pole(parts, cx, cz, 1.35);
  for (let i = 0; i < 4; i++) putWind(wind, box(0.3, 0.05, 0.01), cx + 0.17, 1.3 - i * 0.05, cz, i % 2 ? 0x5aa8e8 : 0xf4f4f4, 0);
  putWind(wind, box(0.06, 0.06, 0.012), cx + 0.06, 1.28, cz, 0xf2c02a, 0);
});
const sortija = (side: number): Gen => ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  pole(parts, cx, cz, 1.4);
  put(parts, box(0.6, 0.06, 0.06), cx + side * 0.25, 1.36, cz, 0x9a6c40, 0.04);
  put(parts, box(0.03, 0.22, 0.03), cx - 0.12, 1.1, cz + 0.05, 0xe0263a, 0);
  put(parts, box(0.03, 0.22, 0.03), cx + 0.12, 1.1, cz + 0.05, 0x5aa8e8, 0);
};
def('ϕ', sortija(1));
def('Ϸ', sortija(-1));

// ---------------------------------------------------------------- plantas sobre el suelo (no son sólidas)
// Como las flores: el dibujo 2D queda en el suelo y encima se paran unas piezas.
def('Я', ({ wind, x, y }) => { // girasoles con brisa
  for (const [px, py] of [[4, 5], [9, 3], [12, 7]]) {
    const sx = x + px / 16, sz = y + 0.3 + py / 32, h = 0.5 + (12 - py) * 0.02;
    putWind(wind, cyl(0.018, 0.022, h, 4), sx, h / 2, sz, 0x3a8a30, 0.05);
    putWind(wind, cyl(0.1, 0.1, 0.03, 8).rotateX(1.2), sx, h + 0.04, sz + 0.02, 0xf4c020, 0.04);
    putWind(wind, cyl(0.05, 0.05, 0.035, 6).rotateX(1.2), sx, h + 0.045, sz + 0.03, 0x6a4018, 0.04);
  }
});
def('Ю', ({ wind, x, y }) => { // totoras con brisa
  [[3, 9], [6, 12], [9, 10], [12, 11]].forEach(([px, ph], i) => {
    const sx = x + px / 16, sz = y + 0.4 + rnd(x, y, i) * 0.3, h = ph * 0.055;
    putWind(wind, cyl(0.014, 0.02, h, 4), sx, h / 2, sz, 0x5a8a3a, 0.05, i);
    putWind(wind, cyl(0.035, 0.035, 0.15, 5), sx, h + 0.02, sz, 0x6a3a1e, 0.05, i);
  });
});
def('Ч', ({ wind, x, y }) => { // paja brava con brisa
  [[3, 11, 0x9ab04a], [6, 13, 0xb8c860], [9, 12, 0x9ab04a], [12, 10, 0xb8c860]].forEach(([px, ph, col], i) => {
    const sx = x + px / 16, sz = y + 0.4 + rnd(x, y, i) * 0.3, h = ph * 0.055;
    putWind(wind, cone(0.07, h, 3), sx, h / 2, sz, col, 0.08, i, rnd(x, y, i + 5) * 3);
    putWind(wind, cone(0.05, 0.16, 4).rotateX(Math.PI), sx, h + 0.02, sz, 0xe8e0a8, 0.04, i);
  });
});
def('Ц', ({ parts, x, y }) => { // piedritas
  [[3, 9, 4], [8, 7, 5], [10, 12, 3], [2, 13, 3]].forEach(([px, py, w], i) => {
    const r = w * 0.022;
    put(parts, dod(r).scale(1, 0.6, 1), x + (px + w / 2) / 16, r * 0.4, y + py / 16, i % 2 ? 0xb4b4bc : 0x8a8a92, 0.1, i, rnd(x, y, i) * 6);
  });
});

// ---------------------------------------------------------------- el Buquebus «China Zorrilla» (12×3 casilleros)
// El barco entero lo arma el casillero de la proa de arriba; los demás solo ponen el agua debajo.
for (let iy = 0; iy < SHIP_H; iy++) for (let ix = 0; ix < SHIP_W; ix++) {
  PROPS_3D[String.fromCharCode(SHIP_BASE + iy * SHIP_W + ix)] = ({ parts, water, ch, x, y }) => {
    const ox = x - ix, oy = y - iy;
    if (ch(ox, oy) !== String.fromCharCode(SHIP_BASE)) return false; // falta la proa: queda el pixel art
    const q = new THREE.PlaneGeometry(1, 1, 2, 2);
    q.rotateX(-Math.PI / 2);
    q.translate(x + 0.5, 0.01, y + 0.5);
    water.push(q);
    if (ix || iy) return;
    const P = (a: number, b: number) => [ox + a, oy + b];
    const plan = [P(0.2, 1.55), P(2.2, 0.35), P(11.85, 0.35), P(11.85, 2.75), P(2.2, 2.75)];
    put(parts, prism(plan, 0.35), 0, -0.15, 0, 0x2a3a5a, 0.04);
    put(parts, prism(plan, 0.05), 0, 0.2, 0, 0xc83a3a, 0.02);
    put(parts, prism(plan, 0.5), 0, 0.25, 0, 0xe8eef4, 0.03);
    put(parts, prism(plan, 0.05), 0, 0.75, 0, 0xc8a060, 0.03);
    const zc = oy + 1.55;
    let base = 0.8;
    for (const [x0, x1, d, h, glass] of [[2.5, 10.75, 2.0, 0.5, 0x2a3550], [3.6, 9.4, 1.6, 0.45, 0x2a3550], [5.1, 8.0, 1.2, 0.35, 0x5a9ad8]] as const) {
      put(parts, box(x1 - x0, h, d), ox + (x0 + x1) / 2, base + h / 2, zc, 0xf4f8fc, 0.03);
      put(parts, box(x1 - x0 + 0.02, 0.12, d + 0.02), ox + (x0 + x1) / 2, base + h * 0.55, zc, glass, 0.02);
      base += h;
    }
    const deck2 = 0.8 + 0.5 + 0.45; // las chimeneas van sobre la cubierta del medio, detrás del puente
    for (const fx of [8.3, 9.05]) {
      put(parts, box(0.55, 0.55, 0.42), ox + fx, deck2 + 0.275, zc, 0xe89a20, 0.04);
      put(parts, box(0.56, 0.12, 0.43), ox + fx, deck2 + 0.61, zc, 0x1a1a24, 0.02);
    }
    put(parts, cyl(0.02, 0.02, 0.6, 4), ox + 5.75, base + 0.3, zc, 0x9aa8bc, 0);
  };
}

// ---------------------------------------------------------------- Identidad uruguaya (nuevos monumentos y paisajes)
// Geoda de amatista (Artigas): bloque de basalto con cristales violetas luminosos.
def('ƀ', ({ parts, glow, lamp, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, dod(0.42).scale(1.15, 0.65, 1.05), cx, 0.24, cz, 0x4e4c5a, 0.12, x + y, rnd(x, y) * 6);
  for (const [dx, dz, h, rz, col] of [[-0.14, 0.05, 0.52, 0.28, 0x8e4ce0], [0.02, -0.04, 0.72, -0.08, 0xb474ff], [0.18, 0.08, 0.48, -0.32, 0x7c3ec8]] as const)
    put(glow, oct(0.11).scale(0.9, h / 0.22, 0.9).rotateZ(rz), cx + dx, 0.22 + h / 2, cz + dz, col, 0.08, dx * 10);
  if ((x + y) % 2 === 0) lamp(cx, 0.68, cz, 0xb474ff, true);
});
// Naranjo (Salto / Belén): copa frondosa con naranjas brillantes mecidas por el viento.
def('Ɓ', ({ parts, wind, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5, s = 0.92 + rnd(x, y, 1) * 0.16;
  put(parts, cyl(0.08, 0.12, 0.62 * s, 5), cx, 0.31 * s, cz, 0x724824, 0.06, x);
  putWind(wind, ico(0.48 * s), cx, 0.95 * s, cz, 0x2c7e34, 0.12, y, rnd(x, y, 2) * 6);
  putWind(wind, ico(0.32 * s), cx - 0.1, 1.2 * s, cz - 0.06, 0x429e40, 0.1, x + y);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rnd(x, y, 3);
    putWind(wind, sph(0.068, 5, 4), cx + Math.cos(a) * 0.42 * s, 0.85 * s + (i % 2) * 0.22, cz + Math.sin(a) * 0.42 * s, 0xf28418, 0.04, i);
  }
});
// Pileta termal (Termas de Guaviyú / Salto): brocal de piedra, agua turquesa y vapor suave.
def('Ƃ', ({ parts, water, glow, lamp, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(0.98, 0.16, 0.98), cx, 0.08, cz, 0xbcb4a4, 0.06, x + y);
  const wq = new THREE.PlaneGeometry(0.76, 0.76, 2, 2).rotateX(-Math.PI / 2);
  wq.translate(cx, 0.14, cz);
  water.push(wq);
  put(glow, sph(0.14, 6, 4).scale(1.2, 0.55, 1.2), cx - 0.12, 0.45, cz, 0xd8f8ff, 0.02);
  put(glow, sph(0.11, 6, 4).scale(1.1, 0.55, 1.1), cx + 0.15, 0.64, cz - 0.06, 0xe8fbff, 0.02);
  if ((x + y) % 2 === 0) lamp(cx, 0.4, cz, 0x7ae4f8, false);
});
// Parral con uvas Tannat (Canelones / Carmelo / Las Piedras).
def('ƃ', ({ parts, wind, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  for (const s of [-0.4, 0.4]) put(parts, cyl(0.04, 0.045, 0.95, 5), cx + s, 0.47, cz, 0x6a4424, 0.05);
  put(parts, box(0.92, 0.04, 0.04), cx, 0.86, cz, 0x8a5a30, 0.04);
  putWind(wind, box(0.92, 0.42, 0.34), cx, 0.68, cz, 0x2f7c36, 0.12, x + y);
  for (const [dx, dz] of [[-0.24, 0.18], [0, 0.2], [0.24, 0.18], [-0.12, -0.18], [0.18, -0.18]]) {
    putWind(wind, cone(0.06, 0.16, 5).rotateX(Math.PI), cx + dx, 0.46, cz + dz, 0x64248c, 0.06, dx * 10);
  }
});
// Silo de granos metálico (Palmitas / Young).
def('Ƅ', ({ metal, parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, cyl(0.46, 0.48, 0.12, 10), cx, 0.06, cz, 0x8a867e, 0.04);
  put(metal, cyl(0.42, 0.42, 1.7, 10), cx, 0.96, cz, 0xc8d0dc, 0.04, x);
  for (const h of [0.55, 1.0, 1.45]) put(metal, new THREE.TorusGeometry(0.425, 0.015, 4, 12).rotateX(Math.PI / 2), cx, h, cz, 0x8c94a4, 0.02);
  put(metal, cone(0.45, 0.42, 10), cx, 2.02, cz, 0xdce2ec, 0.04);
});
// Piedra Alta (Florida): afloramiento granítico con placa y bandera.
def('ƅ', ({ parts, metal, wind, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, dod(0.52).scale(1.25, 0.48, 1.1), cx, 0.2, cz, 0x8e9298, 0.1, x);
  put(parts, dod(0.32).scale(1.2, 0.42, 1.0), cx - 0.1, 0.42, cz - 0.05, 0xb0b4ba, 0.08, y);
  put(metal, box(0.28, 0.18, 0.04).rotateX(-0.45), cx, 0.54, cz + 0.14, 0xc89a38, 0.04);
  put(metal, cyl(0.02, 0.025, 1.15, 5), cx + 0.34, 0.58, cz - 0.22, 0x8c94a0, 0.02);
  putWind(wind, box(0.28, 0.16, 0.015), cx + 0.48, 1.05, cz - 0.22, 0x5aa8e8, 0.02);
});
// Obelisco de granito (Montevideo, Rivera, Treinta y Tres, Tupambaé, Sarandí, Las Piedras).
def('Ɔ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(0.76, 0.14, 0.76), cx, 0.07, cz, 0x8e8a82, 0.04);
  put(parts, box(0.56, 0.22, 0.56), cx, 0.25, cz, 0xa8a49a, 0.04);
  put(parts, cyl(0.11, 0.22, 2.1, 4), cx, 1.4, cz, 0xebe6da, 0.03, x, Math.PI / 4);
  put(parts, cone(0.155, 0.24, 4), cx, 2.57, cz, 0xf8f4ea, 0.02, 0, Math.PI / 4);
});
// Monumento ecuestre / Cerro Artigas (Minas).
def('Ƈ', ({ parts, metal, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(0.84, 0.18, 0.84), cx, 0.09, cz, 0x7e7a72, 0.05);
  put(parts, box(0.62, 0.65, 0.54), cx, 0.5, cz, 0xa8a296, 0.05);
  // Caballo y jinete en bronce
  put(metal, box(0.46, 0.24, 0.2), cx, 1.16, cz, 0x5c4c36, 0.06);
  for (const [dx, dz] of [[-0.16, -0.06], [0.16, -0.06], [-0.16, 0.06], [0.16, 0.06]])
    put(metal, cyl(0.03, 0.03, 0.28, 4), cx + dx, 0.96, cz + dz, 0x4c3e2c, 0.04);
  put(metal, box(0.14, 0.24, 0.14).rotateZ(0.3), cx + 0.22, 1.34, cz, 0x5c4c36, 0.05);
  put(metal, cyl(0.07, 0.09, 0.34, 6), cx - 0.02, 1.44, cz, 0x6a5840, 0.05);
  put(metal, sph(0.08, 6, 4), cx - 0.02, 1.66, cz, 0x6a5840, 0.04);
});
// Puesto regional con toldo rayado (sandías, quesos, dulce de butiá, alfajores).
def('ƈ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(0.88, 0.46, 0.56), cx, 0.23, cz, 0x8e5c30, 0.06);
  for (const [sx, sz] of [[-0.4, -0.24], [0.4, -0.24], [-0.4, 0.24], [0.4, 0.24]])
    put(parts, cyl(0.03, 0.03, 1.05, 5), cx + sx, 0.52, cz + sz, 0x6a4422, 0.04);
  for (let i = 0; i < 4; i++)
    put(parts, box(0.24, 0.07, 0.74).rotateX(0.18), cx - 0.36 + i * 0.24, 1.06, cz, i % 2 ? 0xe03438 : 0xf6f4ee, 0.02);
  for (const [dx, col] of [[-0.26, 0x368c3a], [-0.08, 0xf2c630], [0.1, 0x368c3a], [0.27, 0xe87a24]] as const)
    put(parts, sph(0.09, 6, 4), cx + dx, 0.54, cz + 0.05, col, 0.06);
});
// Letras de Montevideo (Rambla de Pocitos).
def('Ɖ', ({ parts, glow, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(1.15, 0.14, 0.44), cx, 0.07, cz, 0x9c9890, 0.04);
  for (let i = 0; i < 4; i++) {
    const col = i === 1 ? 0x5ab0e8 : i === 2 ? 0xf4c830 : 0xffffff;
    put(parts, box(0.22, 0.62, 0.16), cx - 0.36 + i * 0.24, 0.45, cz, col, 0.02);
  }
  put(glow, box(0.95, 0.05, 0.18), cx, 0.15, cz + 0.1, 0xfff6d0, 0);
});
// Chimenea histórica de ladrillo del Frigorífico Anglo (Fray Bentos).
def('Ɗ', ({ parts, glow, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(0.74, 0.5, 0.74), cx, 0.25, cz, 0x8e3a2a, 0.06);
  put(parts, cyl(0.2, 0.34, 2.5, 8), cx, 1.65, cz, 0xa84432, 0.07, x);
  put(parts, cyl(0.24, 0.22, 0.18, 8), cx, 2.95, cz, 0x3a343a, 0.04);
  put(glow, sph(0.16, 6, 4), cx, 3.25, cz, 0xd8dce4, 0.04);
});
// Avioneta de la Escuela de Aviación (Florida / Boiso Lanza).
def('Ƌ', ({ parts, metal, spinner, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(0.26, 0.24, 0.92), cx, 0.34, cz, 0x2a6ab0, 0.04);
  put(parts, box(1.25, 0.06, 0.32), cx, 0.44, cz - 0.06, 0xf2f4f6, 0.03);
  put(parts, box(0.5, 0.05, 0.16), cx, 0.42, cz + 0.42, 0xd83a3a, 0.03);
  put(parts, box(0.05, 0.24, 0.18), cx, 0.54, cz + 0.42, 0xd83a3a, 0.03);
  for (const s of [-0.22, 0.22]) put(parts, cyl(0.09, 0.09, 0.05, 8).rotateZ(Math.PI / 2), cx + s, 0.1, cz - 0.12, 0x22242c, 0.02);
  put(metal, cyl(0.04, 0.06, 0.1, 6).rotateX(Math.PI / 2), cx, 0.34, cz - 0.5, 0xf2c02a, 0.02);
  const prop = new THREE.Mesh(box(0.48, 0.04, 0.02), AIRPLANE_PROP_MAT);
  spinner(cx, 0.34, cz - 0.56, prop, 4.5);
});
// Barrica de roble de bodega (Canelones / Carmelo).
def('ƌ', ({ parts, metal, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, cyl(0.26, 0.24, 0.58, 8), cx, 0.29, cz, 0x9c602e, 0.07, x);
  for (const h of [0.16, 0.42]) put(metal, new THREE.TorusGeometry(0.262, 0.018, 4, 10).rotateX(Math.PI / 2), cx, h, cz, 0x3c404a, 0.03);
});
// Escenario / tablado folklórico (Olimar, Patria Gaucha, Durazno, Mercedes).
def('ƍ', ({ parts, glow, glowNight, lamp, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(0.96, 0.26, 0.86), cx, 0.13, cz, 0x8e5c30, 0.06);
  for (const s of [-0.42, 0.42]) put(parts, cyl(0.035, 0.04, 1.1, 5), cx + s, 0.72, cz - 0.32, 0x4c3624, 0.04);
  put(parts, box(0.92, 0.18, 0.06), cx, 1.24, cz - 0.32, 0x2a6ab0, 0.03);
  for (let i = 0; i < 4; i++) put(glowNight ?? glow, sph(0.045, 5, 4), cx - 0.3 + i * 0.2, 1.12, cz - 0.28, [0xf2d030, 0xff6a4a, 0x5ae08a, 0xf2d030][i], 0);
  lamp(cx, 1.15, cz, 0xffe490, false);
});
// Rueda de mate (San José: ronda de bancos de madera alrededor del mate grande y caldera).
def('Ɣ', ({ parts, metal, lamp, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    put(parts, cyl(0.11, 0.12, 0.22, 6), cx + Math.cos(a) * 0.34, 0.11, cz + Math.sin(a) * 0.34, 0x9a6432, 0.07, i);
  }
  put(parts, cyl(0.16, 0.12, 0.26, 7), cx + 0.06, 0.14, cz, 0x7a4a22, 0.05, x);
  put(parts, cyl(0.14, 0.14, 0.04, 7), cx + 0.06, 0.27, cz, 0x4a9a2a, 0.04);
  put(metal, cyl(0.015, 0.015, 0.24, 5).rotateZ(-0.28), cx + 0.1, 0.35, cz, 0xc8d0dc, 0.02);
  put(parts, cyl(0.09, 0.12, 0.2, 7), cx - 0.16, 0.1, cz + 0.06, 0xb8682e, 0.04);
  lamp(cx, 0.55, cz, 0xffd088, false);
});
// Carroza de carnaval (Artigas: carro violeta y oro con corona de amatistas y plumas festivas).
def('ƕ', ({ parts, wind, glow, lamp, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(0.92, 0.22, 0.78), cx, 0.2, cz, 0x58208a, 0.05);
  put(parts, box(0.94, 0.06, 0.8), cx, 0.33, cz, 0xf2c02a, 0.03);
  for (const sx of [-0.3, 0.3]) for (const sz of [-0.28, 0.28]) put(parts, cyl(0.1, 0.1, 0.07, 8).rotateZ(Math.PI / 2), cx + sx, 0.1, cz + sz, 0x22242c, 0.02);
  put(parts, oct(0.24), cx, 0.62, cz, 0xa664f0, 0.06);
  put(glow, oct(0.13), cx, 0.92, cz, 0xe6c8ff, 0.04);
  for (const [ox, col] of [[-0.28, 0xe03a5a], [0.28, 0x5ae08a], [-0.14, 0xf2d030], [0.14, 0x5ae08a]] as [number, number][]) {
    putWind(wind, tri2([0, 0, 0], [0.1, 0.44, 0.04], [-0.08, 0.38, -0.04]), cx + ox, 0.45, cz - 0.08, col, 0.04, x);
  }
  lamp(cx, 1.05, cz, 0xffb8f0, false);
});
// Escenario del Festival del Olimar (Treinta y Tres: tarima ribereña, arco celeste, luces y guitarras).
def('Ɩ', ({ parts, glow, lamp, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(0.98, 0.26, 0.88), cx, 0.13, cz, 0x7a4e28, 0.05);
  for (const s of [-0.43, 0.43]) put(parts, cyl(0.04, 0.045, 1.18, 6), cx + s, 0.74, cz - 0.32, 0x3c2a1c, 0.04);
  put(parts, box(0.96, 0.22, 0.08), cx, 1.28, cz - 0.32, 0x1c4d8a, 0.03);
  put(parts, box(0.68, 0.07, 0.09), cx, 1.28, cz - 0.31, 0xf2d030, 0.02);
  for (const gx of [-0.2, 0.2]) {
    put(parts, cyl(0.11, 0.13, 0.1, 7).rotateX(Math.PI / 2), cx + gx, 0.42, cz + 0.08, 0xc88038, 0.04);
    put(parts, cyl(0.02, 0.02, 0.34, 5), cx + gx, 0.62, cz + 0.08, 0x5a3414, 0.03);
  }
  for (let i = 0; i < 4; i++) put(glow, sph(0.045, 5, 4), cx - 0.3 + i * 0.2, 1.15, cz - 0.27, [0xffe880, 0x5ac8ff, 0xffe880, 0x5ac8ff][i], 0);
  lamp(cx, 1.18, cz, 0xffe490, false);
});

// ---------------------------------------------------------------- lo que cuenta la situación de una misión
// Camión varado (2x2 casilleros): el modelo entero sale del casillero de abajo a la izquierda; los otros tres no ponen nada.
// Caja con lona azul, cabina blanca, capó levantado con el motor a la vista y las seis ruedas.
def('ᚢ', ({ parts, metal, glass, x, y }) => {
  const z = y, x0 = x;
  put(parts, box(1.25, 0.95, 0.95), x0 + 0.68, 0.78, z, 0x2f6fb0, 0.05, x);
  put(parts, box(1.27, 0.06, 0.97), x0 + 0.68, 1.27, z, 0x4a8ad0, 0.04, y);
  for (const dx of [0.3, 0.68, 1.06]) put(parts, box(0.03, 0.9, 0.97), x0 + dx, 0.78, z, 0x245a92, 0.03);
  put(metal, box(1.92, 0.12, 0.8), x0 + 1.0, 0.26, z, 0x3a3a44, 0.04);
  put(parts, box(0.5, 0.82, 0.9), x0 + 1.55, 0.72, z, 0xece8de, 0.04, x + 1);
  put(glass, box(0.04, 0.3, 0.76), x0 + 1.81, 0.9, z, 0x6ab0e0, 0);
  put(glass, box(0.3, 0.26, 0.02), x0 + 1.58, 0.9, z + 0.46, 0x6ab0e0, 0);
  put(glass, box(0.3, 0.26, 0.02), x0 + 1.58, 0.9, z - 0.46, 0x6ab0e0, 0);
  put(parts, box(0.3, 0.32, 0.8), x0 + 1.95, 0.46, z, 0x3a3a44, 0.05);
  put(metal, box(0.18, 0.1, 0.5), x0 + 1.95, 0.66, z, 0xb0b4bc, 0.04);
  put(parts, box(0.05, 0.36, 0.82).rotateZ(-0.7), x0 + 2.0, 0.86, z, 0xece8de, 0.04);
  for (const dx of [0.35, 0.8, 1.88]) for (const s of [-1, 1]) {
    put(parts, cyl(0.17, 0.17, 0.12, 9).rotateX(Math.PI / 2), x0 + dx, 0.17, z + s * 0.42, 0x24242c, 0.04);
    put(metal, cyl(0.08, 0.08, 0.13, 6).rotateX(Math.PI / 2), x0 + dx, 0.17, z + s * 0.42, 0x9a9aa6, 0.03);
  }
});
def('ᚠᚡᚣ', () => true);
// Baliza triangular roja sobre el suelo.
def('ᚤ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.55;
  put(parts, tri2([-0.2, 0.02, 0], [0.2, 0.02, 0], [0, 0.36, -0.06]), cx, 0, cz, 0xe8303a, 0.02);
  put(parts, box(0.36, 0.02, 0.1), cx, 0.01, cz + 0.04, 0x3a3a44, 0.02);
});
// Tarros de leche de aluminio, con tapa.
def('ᚥ', ({ metal, x, y }) => {
  for (const [dx, dz] of [[-0.24, 0.1], [0.05, -0.15], [0.26, 0.14]] as const) {
    put(metal, cyl(0.13, 0.15, 0.44, 8), x + 0.5 + dx, 0.22, y + 0.5 + dz, 0xc8ccd4, 0.03);
    put(metal, cyl(0.08, 0.12, 0.08, 8), x + 0.5 + dx, 0.48, y + 0.5 + dz, 0xdfe2e8, 0.03);
  }
});
// Cajones de naranjas apilados.
def('ᚦ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  for (const [dx, h, dz] of [[-0.16, 0.14, 0.1], [0.12, 0.42, -0.08]] as const) {
    put(parts, box(0.5, 0.28, 0.36), cx + dx, h, cz + dz, 0xc89a5a, 0.06, h * 10);
    for (let i = 0; i < 4; i++) put(parts, sph(0.07, 5, 4), cx + dx - 0.16 + i * 0.11, h + 0.15, cz + dz, 0xf08218, 0.06, i);
  }
});
// Yunque sobre un tronco.
def('ᚧ', ({ parts, metal, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, cyl(0.18, 0.2, 0.36, 7), cx, 0.18, cz, 0x8a5a30, 0.06);
  put(metal, box(0.5, 0.1, 0.22), cx, 0.44, cz, 0x4a4a56, 0.04);
  put(metal, box(0.2, 0.1, 0.16), cx, 0.37, cz, 0x3a3a46, 0.04);
  put(metal, cone(0.08, 0.2, 4).rotateZ(Math.PI / 2), cx - 0.33, 0.44, cz, 0x4a4a56, 0.04);
});
// Pila de cubiertas.
def('ᚨ', ({ parts, x, y }) => {
  for (let i = 0; i < 3; i++) put(parts, new THREE.TorusGeometry(0.25, 0.1, 5, 10).rotateX(Math.PI / 2), x + 0.5 + (i % 2) * 0.03, 0.1 + i * 0.19, y + 0.5, 0x2a2a32, 0.05, i);
});

// ---------------------------------------------------------------- poste indicador de los cruces (data/fingerposts.ts)
// Poste de madera con una tablita verde de ruta por cada rumbo: cada tablita sale del poste hacia su lado del mundo
// (este y oeste a lo ancho, norte y sur a lo hondo), termina en punta y lleva la franja blanca de la flecha en las
// dos caras. Más alto que una persona, para que se vea desde el cruce.
const POST_ARM: Record<string, [number, number]> = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
for (const c of POST_CHARS) {
  const dirs = POST_DIRS.filter((d) => postMask(c) & POST_BITS[d]);
  def(c, ({ parts, x, y }) => {
    const cx = x + 0.5, cz = y + 0.55;
    const seed = x * 3 + y;
    // base de piedras, poste y tapita
    put(parts, cyl(0.17, 0.2, 0.08, 6), cx, 0.04, cz, 0x8a8a92, 0.08, seed);
    put(parts, cyl(0.06, 0.07, 1.36, 6), cx, 0.68, cz, 0xa8682e, 0.05, seed);
    put(parts, cone(0.09, 0.1, 6), cx, 1.41, cz, 0x7a4a20, 0.04, seed);
    dirs.forEach((d, i) => {
      const [ax, az] = POST_ARM[d];
      const yy = 1.2 - i * 0.2;
      const L = 0.46, H = 0.15, D = 0.045;
      const mx = cx + ax * (0.06 + L / 2), mz = cz + az * (0.06 + L / 2);
      const ry = { e: 0, n: Math.PI / 2, w: Math.PI, s: -Math.PI / 2 }[d]; // todo se arma apuntando al este y se gira
      // la tablita, un poco más oscura abajo, y la punta (un prisma de tres caras acostado)
      put(parts, box(L, H, D), mx, yy, mz, 0x2e9a52, 0.04, seed + i, ry);
      put(parts, box(L, 0.025, D + 0.004), mx, yy - H / 2 + 0.012, mz, 0x1c6e38, 0.03, seed + i, ry);
      const tip = new THREE.CylinderGeometry(H / 2 + 0.005, H / 2 + 0.005, D, 3).rotateX(Math.PI / 2).rotateZ(Math.PI / 2);
      put(parts, tip, cx + ax * (0.06 + L + 0.02), yy, cz + az * (0.06 + L + 0.02), 0x2e9a52, 0.04, seed + i, ry);
      // la flecha blanca: franja en las dos caras
      put(parts, box(L * 0.7, 0.035, D + 0.012), mx + ax * 0.02, yy + 0.005, mz + az * 0.02, 0xffffff, 0, 0, ry);
    });
  });
}

// ---------------------------------------------------------------- Montevideo (v403)
/** Triángulos sueltos con su color (para piezas armadas a mano, como las gradas del estadio). */
function colored(tris: { p: number[]; c: THREE.Color }[]) {
  const pos: number[] = [], col: number[] = [];
  for (const t of tris) { pos.push(...t.p); for (let i = 0; i < t.p.length / 3; i++) col.push(t.c.r, t.c.g, t.c.b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
/** Cuadrilátero a-b-c-d (en ese orden alrededor) como dos triángulos, visto de los dos lados. */
const quad2 = (a: number[], b: number[], c: number[], d: number[], col: THREE.Color) => [
  { p: [...a, ...b, ...c, ...a, ...c, ...d], c: col },
  { p: [...a, ...c, ...b, ...a, ...d, ...c], c: col },
];
/** La zona de casilleros iguales pegados a (x, y): su rectángulo y si (x, y) es el primero en orden de lectura. */
function regionOf(ch: (x: number, y: number) => string | null, x: number, y: number) {
  const c = ch(x, y);
  const seen = new Set<string>([`${x},${y}`]);
  const q = [[x, y]];
  let x0 = x, x1 = x, y0 = y, y1 = y, first = true;
  while (q.length) {
    const [qx, qy] = q.pop()!;
    if (qy < y || (qy === y && qx < x)) first = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = qx + dx, ny = qy + dy, k = `${nx},${ny}`;
      if (seen.has(k) || ch(nx, ny) !== c) continue;
      seen.add(k); q.push([nx, ny]);
      x0 = Math.min(x0, nx); x1 = Math.max(x1, nx); y0 = Math.min(y0, ny); y1 = Math.max(y1, ny);
    }
  }
  return { x0, x1, y0, y1, first };
}
// Estadio Centenario: el óvalo de hormigón de las tribunas con la cancha adentro, el muro de afuera con sus nervios, las
// torres de luz y, en la tribuna del frente (la Olímpica), la Torre de los Homenajes con la bandera. Lo arma el primer
// casillero de la zona; la puerta (el casillero D del medio de abajo) es el portón de entrada bajo la torre.
def('Ⰶ', ({ parts, glow, glowNight, ch, x, y, lamp }) => {
  const r = regionOf(ch, x, y);
  if (!r.first) return true;
  // la zona del mapa es el rectángulo del óvalo (las esquinas son plaza): se toma el rectángulo con la fila de la puerta
  const bx0 = r.x0, bx1 = r.x1 + 1, by0 = r.y0, by1 = r.y1 + 1;
  const cx = (bx0 + bx1) / 2, cz = (by0 + by1) / 2, A = (bx1 - bx0) / 2 - 0.05, B = (by1 - by0) / 2 - 0.05;
  const N = 64, K = 7, IN = 0.6, OUT = 0.96, H0 = 0.12, H1 = 1.75, WALL = 1.95;
  const tris: { p: number[]; c: THREE.Color }[] = [];
  const P = (t: number, f: number, h: number) => [cx + Math.cos(t) * A * f, h, cz + Math.sin(t) * B * f];
  const seat = [C(0xcdc8be), C(0xbdb8ae)], riser = C(0x8e8a82), wallC = C(0xe8e4da), rib = C(0xb8b4aa), rim = C(0xf6f4ee);
  // sectores de color como las tribunas (Olímpica, Amsterdam, Colombes, América): franjas suaves, casi todo hormigón
  const sector = (t: number) => { const s = Math.floor(((t / (Math.PI * 2)) * 4 + 0.125) % 4); return [C(0xcfc9bd), C(0xc6c8ca), C(0xcfc9bd), C(0xc8c6c0)][s]; };
  for (let i = 0; i < N; i++) {
    const t0 = (i / N) * Math.PI * 2, t1 = ((i + 1) / N) * Math.PI * 2;
    for (let k = 0; k < K; k++) {
      const f0 = IN + ((OUT - IN) * k) / K, f1 = IN + ((OUT - IN) * (k + 1)) / K;
      const h0 = H0 + ((H1 - H0) * k) / K, h1 = H0 + ((H1 - H0) * (k + 1)) / K;
      const sc = (k % 2 ? seat[1] : seat[0]).clone().lerp(sector(t0), 0.5);
      tris.push(...quad2(P(t0, f0, h1), P(t1, f0, h1), P(t1, f1, h1), P(t0, f1, h1), sc)); // grada
      tris.push(...quad2(P(t0, f0, h0), P(t1, f0, h0), P(t1, f0, h1), P(t0, f0, h1), riser)); // escalón
    }
    // pasillo alto y muro de afuera, con un nervio cada dos tramos
    tris.push(...quad2(P(t0, OUT, H1), P(t1, OUT, H1), P(t1, 1, WALL - 0.1), P(t0, 1, WALL - 0.1), rim));
    tris.push(...quad2(P(t0, 1, 0), P(t1, 1, 0), P(t1, 1, WALL), P(t0, 1, WALL), i % 2 ? wallC : rib));
    tris.push(...quad2(P(t0, 1, WALL), P(t1, 1, WALL), P(t1, 1.02, WALL), P(t0, 1.02, WALL), rim));
    // aberturas oscuras de los vomitorios en el muro, a media altura
    if (i % 4 === 1) tris.push(...quad2(P(t0 + 0.01, 1.005, 0.7), P(t1 - 0.01, 1.005, 0.7), P(t1 - 0.01, 1.005, 1.05), P(t0 + 0.01, 1.005, 1.05), C(0x4a4640)));
  }
  parts.push(at(colored(tris), 0, 0, 0));
  // la cancha: pasto a franjas, las líneas blancas y los arcos
  const pw = A * IN * 1.35, pd = B * IN * 1.3;
  for (let i = 0; i < 8; i++) put(parts, box(pw / 8, 0.04, pd), cx - pw / 2 + (i + 0.5) * (pw / 8), 0.05, cz, i % 2 ? 0x3f8f3a : 0x4c9c44, 0.02, i);
  for (const dz of [-pd / 2, pd / 2]) put(parts, box(pw, 0.05, 0.04), cx, 0.08, cz + dz, 0xf2f2f2, 0);
  for (const dx of [-pw / 2, 0, pw / 2]) put(parts, box(0.04, 0.05, pd), cx + dx, 0.08, cz, 0xf2f2f2, 0);
  put(parts, new THREE.TorusGeometry(pd * 0.22, 0.02, 3, 16).rotateX(Math.PI / 2), cx, 0.08, cz, 0xf2f2f2, 0);
  for (const s of [-1, 1]) {
    put(parts, box(0.04, 0.05, pd * 0.45), cx + s * (pw / 2 - pw * 0.12), 0.08, cz, 0xf2f2f2, 0);
    put(parts, box(0.04, 0.24, 0.5), cx + s * (pw / 2 + 0.02), 0.17, cz, 0xf8f8f8, 0);
  }
  // torres de luz en las diagonales
  for (const t of [Math.PI * 0.2, Math.PI * 0.8, Math.PI * 1.2, Math.PI * 1.8]) {
    const [lx, , lz] = P(t, 1.04, 0);
    put(parts, cyl(0.05, 0.08, 3.1, 5), lx, 1.55, lz, 0x8a8e96, 0.02);
    put(parts, box(0.5, 0.3, 0.08), lx, 3.15, lz, 0x5a5e68, 0.02);
    put(glowNight ?? glow, box(0.44, 0.22, 0.02), lx, 3.15, lz + 0.05, 0xfff6d8, 0);
    lamp(lx, 3.1, lz + 0.4, 0xfff2d0, false);
  }
  // Torre de los Homenajes, sobre la tribuna Olímpica (la del frente), arriba del portón de entrada
  const tx = cx, tz = by1 - 1.2, TH = 5.4;
  put(parts, box(1.5, 0.5, 0.9), tx, 0.25, tz + 0.4, 0xe0dcd2, 0.02);
  put(parts, box(0.8, TH, 0.46), tx, TH / 2, tz, 0xf6f4ee, 0.02);
  // el frente: una ranura vertical oscura de ventanas y los nueve pisos marcados, para que se lea como torre
  put(parts, box(0.14, TH - 1.2, 0.02), tx, (TH - 1.2) / 2 + 0.7, tz + 0.24, 0x3a4458, 0);
  for (const s of [-1, 1]) {
    // las aletas verticales a los costados del fuste, más cortas hacia afuera
    put(parts, box(0.08, TH - 0.6, 0.66), tx + s * 0.46, (TH - 0.6) / 2, tz, 0xe2ded4, 0.02);
    put(parts, box(0.08, TH - 1.6, 0.56), tx + s * 0.6, (TH - 1.6) / 2, tz, 0xd8d4ca, 0.02);
  }
  for (let i = 1; i < 9; i++) put(parts, box(0.84, 0.05, 0.5), tx, i * (TH / 9), tz + 0.01, 0xbcb8ae, 0);
  put(parts, box(0.4, 0.3, 0.3), tx, TH + 0.15, tz, 0xf6f4ee, 0.02);
  put(parts, cyl(0.02, 0.02, 1.1, 4), tx, TH + 0.85, tz, 0x3a3a40, 0);
  for (let i = 0; i < 5; i++) put(parts, box(0.5, 0.06, 0.01), tx + 0.27, TH + 1.34 - i * 0.065, tz, i % 2 ? 0x2a5ac8 : 0xffffff, 0);
  put(parts, box(0.13, 0.13, 0.015), tx + 0.08, TH + 1.3, tz, 0xf2c02a, 0);
  put(glowNight ?? glow, box(0.08, 0.08, 0.08), tx, TH + 0.42, tz, 0xff3a2a, 0);
  // el portón de la entrada en el muro, con su arco
  const dz = by1 - 0.05;
  put(parts, box(1.0, 1.05, 0.12), tx, 0.52, dz - 0.1, 0x2a2622, 0.02);
  put(parts, box(1.24, 0.16, 0.2), tx, 1.12, dz - 0.08, 0xf6f4ee, 0.02);
  for (const s of [-1, 1]) put(parts, box(0.12, 1.05, 0.2), tx + s * 0.56, 0.52, dz - 0.08, 0xe8e4da, 0.02);
  return true;
});
// Grúa del puerto: pórtico amarillo sobre rieles con la pluma hacia el agua (al oeste) y el contrapeso atrás.
def('Ⰺ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  for (const [dx, dz] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) put(parts, box(0.09, 2.2, 0.09), cx + dx, 1.1, cz + dz, 0xe8a41c, 0.03);
  for (const h of [0.9, 2.2]) { put(parts, box(0.8, 0.1, 0.1), cx, h, cz - 0.35, 0xd8941a, 0.02); put(parts, box(0.8, 0.1, 0.1), cx, h, cz + 0.35, 0xd8941a, 0.02); }
  put(parts, box(0.9, 0.5, 0.9), cx, 2.5, cz, 0xf2b82a, 0.03);
  put(parts, box(0.4, 0.3, 0.5), cx + 0.1, 2.9, cz, 0x3a3a40, 0.02); // cabina
  put(parts, box(3.2, 0.14, 0.2), cx - 1.6, 2.75, cz, 0xe8a41c, 0.03); // pluma
  put(parts, box(0.7, 0.4, 0.5), cx + 0.75, 2.6, cz, 0x6a6e78, 0.03); // contrapeso
  put(parts, cyl(0.012, 0.012, 1.6, 3), cx - 2.8, 1.95, cz, 0x2a2a30, 0);
  put(parts, box(0.3, 0.12, 0.3), cx - 2.8, 1.12, cz, 0x5a5e68, 0.02);
});
// Bolardo: el hongo de hierro donde se amarran los barcos.
def('Ⰸ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, cyl(0.12, 0.15, 0.32, 8), cx, 0.16, cz, 0x3a3e48, 0.03);
  put(parts, cyl(0.19, 0.17, 0.08, 8), cx, 0.36, cz, 0x4a4e58, 0.03);
  put(parts, new THREE.TorusGeometry(0.15, 0.025, 3, 8).rotateX(Math.PI / 2), cx, 0.22, cz, 0xc8b08a, 0);
});
// Parada de ómnibus: techito, panel de vidrio atrás, banco y el cartel de las líneas.
def('Ⰷ', ({ parts, glass, glowNight, glow, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  for (const dx of [-0.42, 0.42]) put(parts, box(0.05, 0.95, 0.05), cx + dx, 0.475, cz - 0.2, 0x5a5e68, 0.02);
  put(parts, box(0.98, 0.05, 0.55), cx, 0.97, cz - 0.02, 0xd8dce4, 0.02);
  put(glass, box(0.86, 0.7, 0.03), cx, 0.5, cz - 0.24, 0x8ac0e0, 0);
  put(parts, box(0.7, 0.05, 0.2), cx, 0.32, cz - 0.1, 0x8a5a34, 0.03);
  put(parts, box(0.05, 0.9, 0.05), cx + 0.46, 0.45, cz + 0.3, 0x5a5e68, 0.02);
  put(glowNight ?? glow, box(0.22, 0.16, 0.03), cx + 0.46, 0.95, cz + 0.3, 0xf2c02a, 0);
});
// Quiosco de diarios: casilla verde con el techo saliente y las revistas colgadas.
def('Ⰻ', ({ parts, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, box(0.78, 0.8, 0.6), cx, 0.4, cz, 0x2e6a4a, 0.03);
  put(parts, box(0.95, 0.06, 0.78), cx, 0.84, cz, 0x24543a, 0.02);
  put(parts, box(0.7, 0.4, 0.02), cx, 0.5, cz + 0.31, 0xf2ead8, 0.02);
  [0xd83a2a, 0x2a6ad8, 0xe8c21c].forEach((c, i) => put(parts, box(0.16, 0.24, 0.01), cx - 0.2 + i * 0.2, 0.52, cz + 0.325, c, 0));
});
// Fuente de la plaza: pileta de granito con el agua y el surtidor en el medio.
def('Ⰼ', ({ parts, water, x, y }) => {
  const cx = x + 0.5, cz = y + 0.5;
  put(parts, cyl(0.48, 0.5, 0.22, 10), cx, 0.11, cz, 0xb8b2a4, 0.03);
  put(water, cyl(0.42, 0.42, 0.02, 10), cx, 0.2, cz, 0x4a8ad8, 0);
  put(parts, cyl(0.07, 0.1, 0.55, 6), cx, 0.45, cz, 0xb8b2a4, 0.03);
  put(parts, cyl(0.2, 0.08, 0.06, 8), cx, 0.72, cz, 0xb8b2a4, 0.03);
  put(water, cone(0.12, 0.25, 6), cx, 0.86, cz, 0x8ad0f8, 0);
});
