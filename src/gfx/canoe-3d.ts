// Canoa de la vista 3D: casco low-poly de madera (proa y popa en punta, borda, bancos y una franja pintada), remo que
// rema de los dos lados mientras avanza y queda cruzado sobre las rodillas en reposo, balanceo con las mismas olas del
// agua, sombra suave, estela de ondas detrás y ondas lentas alrededor cuando está quieta.
// El personaje sentado (su sprite sin las piernas) lo pone world-3d.ts usando la altura y el balanceo que devuelve esto.
import * as THREE from 'three';

const WATER_Y = -0.12; // altura del plano de agua (ver build: case 'water')
const HALF_L = 0.8; // media eslora, en casilleros
const HALF_W = 0.28; // media manga
const DEPTH = 0.22; // puntal en el centro
const TOP = 0.12; // altura de la borda sobre el agua, en el centro
const SHEER = 0.07; // cuánto suben proa y popa
const NU = 14, NT = 8; // cortes a lo largo y alrededor del casco

/** Misma ola que el shader del agua: así la canoa sube y baja con el agua que se ve. */
export const waveAt = (x: number, z: number, t: number) =>
  Math.sin(x * 2.3 + (t / 1000) * 1.7) * 0.036 + Math.cos(z * 2.9 + (t / 1000) * 1.3) * 0.036;

interface Ring { mesh: THREE.Mesh; t0: number; ms: number; s0: number; s1: number; op: number; x: number; z: number; yaw: number; sx: number }

let root: THREE.Group | null = null; // posición en el mundo
let yawG: THREE.Group, hullG: THREE.Group; // giro según la dirección; balanceo (rolido y cabeceo)
let paddle: THREE.Group, paddleTilt: THREE.Group, paddleSweep: THREE.Group, paddleBody: THREE.Group, blade: THREE.Mesh;
let shadowMesh: THREE.Mesh, mask: THREE.Mesh;
const mats: THREE.MeshStandardMaterial[] = [];
const rings: Ring[] = [];
let yaw = 0, rowBlend = 0, lastWake = 0, lastIdle = 0, lastCycle = -1;
const tmp = new THREE.Vector3();

const wood = (color: number) => {
  const m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.72, metalness: 0.02 });
  mats.push(m);
  return m;
};

/** Punto del casco: `u` de -1 (popa) a 1 (proa) a lo largo; `th` de borda a borda pasando por la quilla; `k` < 1 achica (cara de adentro). */
function hullPoint(u: number, th: number, k: number) {
  const hw = HALF_W * Math.pow(Math.max(0, 1 - u * u), 0.62) * k;
  const d = DEPTH * Math.sqrt(Math.max(0, 1 - u ** 4)) * k;
  const top = TOP + SHEER * u ** 4 - (1 - k) * 0.02;
  return new THREE.Vector3(HALF_L * u, top - d * Math.sin(th), hw * Math.cos(th));
}

/** Una tira del casco entre los ángulos th0 y th1; `inner` da vuelta las caras (se ven desde adentro). */
function hullStrip(th0: number, th1: number, k: number, inner: boolean) {
  const pos: number[] = [];
  const nt = Math.max(1, Math.round((NT * (th1 - th0)) / Math.PI));
  const P = (i: number, j: number) => hullPoint(-1 + (2 * i) / NU, th0 + ((th1 - th0) * j) / nt, k);
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let i = 0; i < NU; i++) for (let j = 0; j < nt; j++) {
    const a = P(i, j), b = P(i + 1, j), c = P(i, j + 1), d = P(i + 1, j + 1);
    if (inner) { tri(a, b, c); tri(b, d, c); } else { tri(a, c, b); tri(b, c, d); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** La borda: tapa plana entre el casco de afuera y el de adentro, de los dos lados. */
function gunwale(k: number) {
  const pos: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => pos.push(a.x, a.y + 0.012, a.z, b.x, b.y + 0.012, b.z, c.x, c.y + 0.012, c.z);
  for (const th of [0, Math.PI]) {
    for (let i = 0; i < NU; i++) {
      const u0 = -1 + (2 * i) / NU, u1 = -1 + (2 * (i + 1)) / NU;
      const o0 = hullPoint(u0, th, 1), o1 = hullPoint(u1, th, 1), i0 = hullPoint(u0, th, k), i1 = hullPoint(u1, th, k);
      if (th === 0) { tri(o0, o1, i0); tri(o1, i1, i0); } else { tri(o0, i0, o1); tri(o1, i0, i1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Tapa invisible a la altura de la borda: escribe profundidad para que el agua (transparente, se dibuja después) no
 *  se vea dentro del casco aunque el fondo quede bajo la línea de flotación. */
function waterMask(k: number) {
  const pos: number[] = [];
  const ring: THREE.Vector3[] = [];
  for (let i = 0; i <= NU; i++) ring.push(hullPoint(-1 + (2 * i) / NU, 0, k));
  for (let i = NU; i >= 0; i--) ring.push(hullPoint(-1 + (2 * i) / NU, Math.PI, k));
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i], b = ring[i + 1];
    pos.push(0, TOP - 0.01, 0, b.x, b.y, b.z, a.x, a.y, a.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

function softShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  gr.addColorStop(0, 'rgba(8,30,60,0.55)');
  gr.addColorStop(1, 'rgba(8,30,60,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function build(scene: THREE.Scene) {
  root = new THREE.Group();
  yawG = new THREE.Group();
  hullG = new THREE.Group();
  root.add(yawG);
  yawG.add(hullG);
  const K = 0.84; // grosor del casco: el de adentro es un poco más chico
  const STRIPE = 0.42; // ángulo de la franja pintada bajo la borda
  const hullMat = wood(0x9c4f22), stripeMat = wood(0xf2c23a), innerMat = wood(0xd9a464), rimMat = wood(0x5a2e12), seatMat = wood(0xb87a3c);
  const parts = [
    new THREE.Mesh(hullStrip(STRIPE, Math.PI - STRIPE, 1, false), hullMat),
    new THREE.Mesh(hullStrip(0, STRIPE, 1, false), stripeMat),
    new THREE.Mesh(hullStrip(Math.PI - STRIPE, Math.PI, 1, false), stripeMat),
    new THREE.Mesh(hullStrip(0, Math.PI, K, true), innerMat),
    new THREE.Mesh(gunwale(K), rimMat),
  ];
  // bancos: uno adelante y uno atrás, de borda a borda
  for (const u of [-0.52, 0.48]) {
    const w = HALF_W * Math.pow(1 - u * u, 0.62) * 2 * K;
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, w), seatMat);
    s.position.set(HALF_L * u, TOP - 0.035, 0);
    parts.push(s);
  }
  // costillas del fondo, para que el interior no sea liso
  for (const u of [-0.25, 0, 0.25]) {
    const w = HALF_W * Math.pow(1 - u * u, 0.62) * 1.5 * K;
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, w), rimMat);
    r.position.set(HALF_L * u, TOP - DEPTH * K + 0.03, 0);
    parts.push(r);
  }
  for (const p of parts) { p.castShadow = true; hullG.add(p); }
  mask = new THREE.Mesh(waterMask(K), new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
  mask.renderOrder = 5; // después del casco y antes del agua
  hullG.add(mask);
  // sombra blanda sobre el agua, alargada como el casco
  shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softShadow(), transparent: true, depthWrite: false }));
  shadowMesh.scale.set(HALF_L * 2.5, 1, HALF_W * 3.2);
  shadowMesh.renderOrder = 1;
  yawG.add(shadowMesh);

  // remo: pala roja, mango de madera clara con puño; el pivote está en las manos
  paddle = new THREE.Group();
  paddleTilt = new THREE.Group();
  paddleSweep = new THREE.Group();
  paddleBody = new THREE.Group();
  paddle.add(paddleTilt);
  paddleTilt.add(paddleSweep);
  paddleSweep.add(paddleBody);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.62, 5).translate(0, -0.25, 0), wood(0xe8bc78));
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.03).translate(0, 0.07, 0), wood(0x5a2e12));
  blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 0.02).translate(0, -0.64, 0), wood(0xd8323a));
  const tip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.022).translate(0, -0.775, 0), wood(0xf4f0e6));
  for (const m of [shaft, grip, blade, tip]) { m.castShadow = true; paddleBody.add(m); }
  root.add(paddle);

  for (let i = 0; i < 10; i++) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 22).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, opacity: 0 }));
    mesh.visible = false;
    mesh.renderOrder = 2;
    scene.add(mesh);
    rings.push({ mesh, t0: 0, ms: 1, s0: 0, s1: 0, op: 0, x: 0, z: 0, yaw: 0, sx: 1 });
  }
  scene.add(root);
}

function ring(t: number, x: number, z: number, ms: number, s0: number, s1: number, op: number, ryaw = 0, sx = 1) {
  const r = rings.find((q) => !q.mesh.visible) ?? rings.reduce((a, b) => (a.t0 < b.t0 ? a : b));
  Object.assign(r, { t0: t, x, z, ms, s0, s1, op, yaw: ryaw, sx });
  r.mesh.visible = true;
}

function updateRings(t: number) {
  for (const r of rings) {
    if (!r.mesh.visible) continue;
    const k = (t - r.t0) / r.ms;
    if (k >= 1 || k < 0) { r.mesh.visible = false; continue; }
    const s = r.s0 + (r.s1 - r.s0) * Math.sqrt(k);
    r.mesh.scale.set(s * r.sx, 1, s);
    r.mesh.rotation.y = r.yaw;
    r.mesh.position.set(r.x, WATER_Y + waveAt(r.x, r.z, t) + 0.02, r.z);
    (r.mesh.material as THREE.MeshBasicMaterial).opacity = r.op * (1 - k);
  }
}

const YAW: Record<string, number> = { right: 0, up: Math.PI / 2, left: Math.PI, down: -Math.PI / 2 };

export interface Canoe3D {
  /** centro de la canoa, en casilleros */
  x: number; z: number;
  dir: string;
  /** 1 = a la vista; baja a 0 al subir a tierra y sube desde 0 al embarcar */
  alpha: number;
  /** remando (avanza) */
  moving: boolean;
}

/** Dibuja la canoa (o la oculta con null). Devuelve dónde sentar al personaje: altura de la base y desplazamiento por el rolido. */
export function updateCanoe3D(scene: THREE.Scene, c: Canoe3D | null, t: number): { seatY: number; sway: number } {
  if (!root) build(scene);
  updateRings(t);
  if (!c || c.alpha <= 0) {
    root!.visible = false;
    paddle.visible = false;
    rowBlend = 0;
    return { seatY: 0, sway: 0 };
  }
  root!.visible = true;
  paddle.visible = true;
  // giro suave hacia la nueva dirección (por el camino corto)
  const target = YAW[c.dir] ?? 0;
  let dy = target - yaw;
  dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  yaw += Math.abs(dy) < 0.01 ? dy : dy * 0.28;
  yawG.rotation.y = yaw;
  const fx = Math.cos(yaw), fz = -Math.sin(yaw); // hacia dónde apunta la proa, en el mundo

  // flota sobre la ola; el cabeceo y el rolido salen de la pendiente del agua bajo proa y bordas
  const wy = waveAt(c.x, c.z, t);
  const slopeL = (waveAt(c.x + fx * 0.5, c.z + fz * 0.5, t) - waveAt(c.x - fx * 0.5, c.z - fz * 0.5, t)) / 1.0;
  const slopeW = (waveAt(c.x - fz * 0.2, c.z + fx * 0.2, t) - waveAt(c.x + fz * 0.2, c.z - fx * 0.2, t)) / 0.4;
  rowBlend += ((c.moving ? 1 : 0) - rowBlend) * 0.18;
  const P = 560; // una palada
  const cycle = Math.floor(t / P), k = (t % P) / P;
  const side = cycle % 2 ? 1 : -1;
  const stroke = k < 0.6 ? Math.sin((k / 0.6) * Math.PI) : 0;
  const sink = (1 - c.alpha) * 0.18;
  root!.position.set(c.x, WATER_Y + wy * 0.9 - sink, c.z);
  hullG.rotation.z = Math.atan(slopeL) * 0.8;
  hullG.rotation.x = Math.atan(slopeW) * 0.5 + side * stroke * 0.05 * rowBlend; // se inclina un poco hacia el lado de la palada
  for (const m of mats) {
    const tr = c.alpha < 0.999;
    if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
    m.opacity = c.alpha;
  }
  (shadowMesh.material as THREE.MeshBasicMaterial).opacity = c.alpha;
  mask.visible = c.alpha >= 0.999; // mientras aparece o se apaga, el agua se ve a través
  shadowMesh.position.y = 0.012 + wy * 0.1 + sink;

  // remo: en reposo cruzado sobre las rodillas; remando entra al agua adelante, empuja hacia atrás, sale y cambia de lado
  const handY = TOP + 0.3;
  paddle.position.set(0, handY, 0.06);
  paddle.rotation.y = yaw;
  const restTilt = Math.PI / 2 - 0.12, restSweep = 0.18;
  const lifted = k >= 0.6 ? Math.sin(((k - 0.6) / 0.4) * Math.PI) : 0;
  const rowTilt = side * (0.62 + lifted * 0.5);
  const rowSweep = k < 0.6 ? 0.6 - (k / 0.6) * 1.2 : -0.6 + ((k - 0.6) / 0.4) * 1.2;
  paddleTilt.rotation.x = restTilt * (1 - rowBlend) + rowTilt * rowBlend;
  paddleSweep.rotation.z = restSweep * (1 - rowBlend) + rowSweep * rowBlend;
  paddleBody.position.y = 0.36 * (1 - rowBlend) + Math.sin(t / 300) * 0.01;
  paddle.position.y = handY - 0.12 * (1 - rowBlend) + (k < 0.6 ? -0.03 * stroke : 0) * rowBlend;

  if (c.moving && c.alpha > 0.5) {
    // palada: salpica donde entra la pala
    if (cycle !== lastCycle) {
      lastCycle = cycle;
      paddle.updateMatrixWorld(true);
      blade.getWorldPosition(tmp);
      ring(t, tmp.x, tmp.z, 520, 0.05, 0.2, 0.7);
    }
    // estela: ondas que se abren detrás de la popa
    if (t - lastWake > 150) {
      lastWake = t;
      ring(t, c.x - fx * HALF_L * 0.95, c.z - fz * HALF_L * 0.95, 950, 0.1, 0.42, 0.55);
    }
  } else if (c.alpha > 0.5 && t - lastIdle > 1500) {
    // quieta: una onda lenta y alargada alrededor del casco
    lastIdle = t;
    ring(t, c.x, c.z, 1700, 0.5, 0.95, 0.35, yaw, 1.9);
  }
  return { seatY: root!.position.y + TOP - 0.07, sway: hullG.rotation.x };
}
