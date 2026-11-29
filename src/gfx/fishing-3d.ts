// Caña, línea, boya, ondas y "!" de la pesca en la vista 3D. Mismas fases que drawFishing (2D): cast, wait, bite, nothing.
import * as THREE from 'three';

export interface Fishing3D { phase: string; tx: number; ty: number; dx: number; dy: number; t0: number | null }

const STEPS = 14;
let group: THREE.Group | null = null;
let rod: THREE.Mesh, line: THREE.Line, bobber: THREE.Group, ripple: THREE.Mesh, splash: THREE.Mesh, bang: THREE.Sprite;
const UP = new THREE.Vector3(0, 1, 0);

function build(scene: THREE.Scene) {
  group = new THREE.Group();
  // caña: vara marrón que afina hacia la punta, con un puño más oscuro
  const g = new THREE.CylinderGeometry(0.012, 0.03, 1, 5);
  g.translate(0, 0.5, 0);
  rod = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x8a5a2a, flatShading: true }));
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.22, 5).translate(0, 0.11, 0), new THREE.MeshStandardMaterial({ color: 0x3a2a1a, flatShading: true }));
  rod.add(grip);
  line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: STEPS + 1 }, () => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
  line.frustumCulled = false;
  // boya: mitad blanca, mitad roja
  bobber = new THREE.Group();
  const white = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf4f4f4, flatShading: true }));
  const red = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe0263a, flatShading: true }));
  bobber.add(white, red);
  const ring = (r0: number) => new THREE.Mesh(new THREE.RingGeometry(r0, r0 + 0.035, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
  ripple = ring(0.9); splash = ring(0.9);
  const cv = document.createElement('canvas'); cv.width = 18; cv.height = 22;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#fff'; c.fillRect(0, 0, 18, 22); c.fillStyle = '#1a1a24'; c.fillRect(6, 4, 6, 10); c.fillRect(6, 16, 6, 4);
  const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter;
  bang = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, toneMapped: false }));
  bang.scale.set(0.36, 0.44, 1); bang.renderOrder = 10;
  group.add(rod, line, bobber, ripple, splash, bang);
  scene.add(group);
}

/** `px`,`pz`: pies del jugador en casilleros; `t`: ms. Con f null oculta todo. */
export function updateFishing3D(scene: THREE.Scene, f: Fishing3D | null, px: number, pz: number, waterY: number, t: number) {
  if (!f) { if (group) group.visible = false; return; }
  if (!group) build(scene);
  group!.visible = true;
  f.t0 ??= t;
  const age = t - f.t0;
  // mano y punta de la caña: apunta hacia donde mira el jugador, inclinada hacia arriba
  const hand = new THREE.Vector3(px + f.dx * 0.28, 0.5, pz + f.dy * 0.2 - 0.18);
  const dir = new THREE.Vector3(f.dx * 0.8, 0.6, f.dy * 0.8).normalize();
  rod.position.copy(hand);
  rod.quaternion.setFromUnitVectors(UP, dir);
  rod.scale.set(1, 1.15, 1);
  const tip = hand.clone().addScaledVector(dir, 1.15);
  const water = new THREE.Vector3(f.tx + 0.5, waterY, f.ty + 0.5);
  const bob = water.clone();
  let slack = 0.04;
  if (f.phase === 'cast') {
    const q = Math.min(1, age / 450);
    bob.lerpVectors(tip, water, q); bob.y += Math.sin(q * Math.PI) * 0.9;
  } else if (f.phase === 'wait') {
    bob.y += Math.sin(age / 380) * 0.015;
  } else if (f.phase === 'bite') {
    bob.y -= Math.abs(Math.sin(age / 70)) * 0.07 + 0.02;
  } else if (f.phase === 'nothing') {
    const q = Math.min(1, Math.max(0, (age - 500) / 550));
    bob.lerpVectors(water, tip, q); bob.y += Math.sin(q * Math.PI) * 0.4;
    slack = 0.18;
  }
  bobber.position.copy(bob);
  // línea: cuelga un poco entre la punta y la boya
  const pos = line.geometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i <= STEPS; i++) {
    const q = i / STEPS;
    pos.setXYZ(i, tip.x + (bob.x - tip.x) * q, tip.y + (bob.y - tip.y) * q - Math.sin(q * Math.PI) * slack, tip.z + (bob.z - tip.z) * q);
  }
  pos.needsUpdate = true;
  // ondas en el agua mientras la boya flota
  const landed = f.phase !== 'cast' || age > 450;
  const afloat = f.phase === 'wait' || f.phase === 'bite' || (f.phase === 'nothing' && age < 500);
  ripple.visible = landed && afloat;
  splash.visible = ripple.visible && f.phase === 'bite';
  if (ripple.visible) {
    const r = (age / 700) % 1;
    ripple.position.set(water.x, waterY + 0.02, water.z); ripple.scale.setScalar(0.1 + r * 0.45);
    (ripple.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - r);
    const r2 = (age / 260) % 1;
    splash.position.set(water.x, waterY + 0.025, water.z); splash.scale.setScalar(0.15 + r2 * 0.6);
    (splash.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - r2);
  }
  bang.visible = f.phase === 'bite';
  bang.position.set(px, 1.5, pz);
}
