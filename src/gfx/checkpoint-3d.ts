// Mojón de ruta (punto de control, tile 'Щ') en 3D: un poste kilométrico de hormigón blanco con franja roja, más
// alto que una persona, con una baliza encendida arriba y un aro de luz que flota y late. Se ve de lejos, de noche y
// entre la niebla (las piezas de luz no se pierden en la niebla, como la máquina del PP). La baliza es ámbar; la del
// mojón donde quedó guardado el punto de control es verde.
// El poste va en las piezas fijas del mapa (con sombra); la baliza, el aro y el halo son mallas aparte que se animan
// en drawWorld3D (animateCheckpoints).
import * as THREE from 'three';
import { paint, at } from './world-3d.ts';

const AMBER = new THREE.Color(0xffa820);
const GREEN = new THREE.Color(0x36f070);
const POST_H = 1.15; // de la base al techo del poste (una persona mide ~1)
const BEACON_Y = 1.42; // centro de la lente
const RING_Y = 1.92; // altura media del aro

interface Marker {
  x: number; y: number;
  root: THREE.Group;
  lens: THREE.Mesh; ring: THREE.Mesh; beams: THREE.Group; halo: THREE.Mesh;
  mats: THREE.MeshBasicMaterial[];
  beamMat: THREE.MeshBasicMaterial; haloMat: THREE.MeshBasicMaterial;
  base: number; phase: number;
}
let markers: Marker[] = [];
export const resetCheckpoints = () => { markers = []; };
/** las balizas de una escena guardada (world-3d.ts guarda y repone la escena entera) */
export const getCheckpoints = (): unknown => markers;
export const setCheckpoints = (m: unknown) => { markers = m as Marker[]; };

const C = (h: number) => new THREE.Color(h);
const glowMat = () => new THREE.MeshBasicMaterial({ color: AMBER.clone(), fog: false, toneMapped: false });
const addMat = (opacity: number) => new THREE.MeshBasicMaterial({
  color: AMBER.clone(), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, side: THREE.DoubleSide,
});

/**
 * El mojón del casillero (x, y): el poste va a `parts` (fijo, con sombra) y la luz a `group` (animada).
 * `lift` = altura del suelo del casillero (mesetas).
 */
export function checkpointModel(parts: THREE.BufferGeometry[], group: THREE.Group, x: number, y: number, lift: number) {
  const cx = x + 0.5, cz = y + 0.55;
  const put = (g: THREE.BufferGeometry, px: number, py: number, pz: number, col: number, j = 0.04, ry = 0) => parts.push(paint(at(g, px, py, pz, ry), C(col), j, x + y));
  // base de hormigón y poste de sección cuadrada, apenas más fino arriba
  put(new THREE.BoxGeometry(0.56, 0.12, 0.5), cx, 0.06, cz, 0xa8a498, 0.06);
  put(new THREE.CylinderGeometry(0.15, 0.2, POST_H - 0.12, 4), cx, 0.12 + (POST_H - 0.12) / 2, cz, 0xf2f0e8, 0.03, Math.PI / 4);
  // franja roja y placa azul del kilómetro, como en el dibujo 2D
  put(new THREE.CylinderGeometry(0.165, 0.172, 0.24, 4), cx, POST_H - 0.3, cz, 0xd8302a, 0.03, Math.PI / 4);
  put(new THREE.BoxGeometry(0.2, 0.16, 0.02), cx, 0.58, cz + 0.17, 0x2a3a6a, 0.02);
  put(new THREE.BoxGeometry(0.12, 0.03, 0.021), cx, 0.6, cz + 0.171, 0xf2f0e8, 0);
  // techo del poste y caja de la baliza (gris oscuro, con tapa)
  put(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 4), cx, POST_H + 0.03, cz, 0xe0ddd2, 0.03, Math.PI / 4);
  put(new THREE.CylinderGeometry(0.13, 0.15, 0.1, 8), cx, POST_H + 0.11, cz, 0x2a2a32, 0.03);
  put(new THREE.CylinderGeometry(0.08, 0.14, 0.08, 8), cx, BEACON_Y + 0.13, cz, 0x2a2a32, 0.03);

  const root = new THREE.Group();
  root.position.set(cx, lift, cz);
  const lensMat = glowMat(), ringMat = glowMat();
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 10), lensMat);
  lens.position.y = BEACON_Y;
  // dos haces que giran, como una baliza de ruta
  const beamMat = addMat(0.22);
  const beams = new THREE.Group();
  beams.position.y = BEACON_Y;
  for (const s of [1, -1]) {
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.5, 8, 1, true).rotateZ(s * Math.PI / 2).translate(s * 0.82, 0, 0), beamMat);
    b.renderOrder = 3;
    beams.add(b);
  }
  // aro que flota sobre la baliza
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 6, 20).rotateX(Math.PI / 2), ringMat);
  ring.position.y = RING_Y;
  // halo en el suelo
  const haloMat = addMat(0.3);
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.62, 24).rotateX(-Math.PI / 2), haloMat);
  halo.position.y = 0.04;
  halo.renderOrder = 2;
  root.add(lens, beams, ring, halo);
  group.add(root);
  markers.push({ x, y, root, lens, ring, beams, halo, mats: [lensMat, ringMat], beamMat, haloMat, base: lift, phase: (x * 7 + y * 3) % 10 });
}

/** El punto de control guardado está junto a este mojón (el jugador lo guardó parado al lado). */
const nextTo = (m: Marker, cp: { x: number; y: number } | null) => !!cp && Math.abs(cp.x - m.x) + Math.abs(cp.y - m.y) === 1;

/** Cada cuadro: la baliza gira, el aro flota y late, el halo se agranda y se apaga; de noche brilla más. */
export function animateCheckpoints(t: number, night: number, cp: { x: number; y: number } | null) {
  for (const m of markers) {
    const on = nextTo(m, cp);
    const col = on ? GREEN : AMBER;
    const s = t / 1000 + m.phase;
    const pulse = 0.5 + 0.5 * Math.sin(s * 3.2);
    for (const mt of m.mats) mt.color.copy(col).multiplyScalar(0.85 + 0.35 * pulse);
    m.beamMat.color.copy(col);
    m.beamMat.opacity = 0.05 + 0.3 * night + 0.04 * pulse; // de día apenas; de noche barre como una baliza
    m.beams.rotation.y = s * (on ? 2.4 : 3.6);
    m.ring.position.y = RING_Y + Math.sin(s * 1.8) * 0.08;
    m.ring.rotation.y = s * 0.9;
    m.ring.scale.setScalar(1 + 0.1 * pulse);
    const h = (s * 0.7) % 1;
    m.halo.scale.setScalar(0.7 + h * 0.9);
    m.haloMat.color.copy(col);
    m.haloMat.opacity = (1 - h) * (0.25 + 0.35 * night);
  }
}
