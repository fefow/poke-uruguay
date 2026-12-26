// Escenario de combate en 3D low-poly. Las criaturas, entrenadores y efectos siguen en pixel art
// (los dibuja battle-scene.ts en el canvas 2D transparente de arriba); acá va el cielo dinámico, el suelo,
// el paisaje uruguayo low-poly y las dos plataformas ubicadas debajo de cada criatura.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { render3DScene, fitCamera, paint, at, box, hostTree, palm, rnd, isLowPerf3D } from './world-3d.ts';
import { skyHour, FW, FH, OX, OY } from './screen.ts';

type Pal = [string, string, string, string]; // cielo arriba, cielo abajo, suelo lejos, suelo cerca
const SW = 480, SH = 270; // coordenadas del canvas 2D del combate (el área segura en el medio del canvas completo)
const FOV = 38;
const FOE = { x: 236, y: 104 }, PLY = { x: 84, y: 178 };

let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera;
let builtFor = '';
let clouds: THREE.Object3D[] = [];
let water: THREE.Mesh | null = null;
let spinners: THREE.Object3D[] = [];
let nightGlows: THREE.MeshBasicMaterial[] = [];
let stars: THREE.Points | null = null;
let moon: THREE.Mesh | null = null;
let motes: THREE.Points | null = null;
let moteMat: THREE.PointsMaterial | null = null;
let skyDomeMat: THREE.ShaderMaterial | null = null;
let baseSkyTop = new THREE.Color();
let baseSkyBot = new THREE.Color();
let baseFogCol = new THREE.Color();
const time = { value: 0 };
const waterGlintCol = { value: new THREE.Color(0x3d4d57) };
let sun: THREE.DirectionalLight, hemi: THREE.HemisphereLight, glow: THREE.PointLight;
const _cTop = new THREE.Color();
const _cBot = new THREE.Color();
const _cSun = new THREE.Color();
const _cFog = new THREE.Color();
const _nightTop = new THREE.Color(0x090e26);
const _nightBot = new THREE.Color(0x1a284c);
const _duskTop = new THREE.Color(0x52346e);
const _duskBot = new THREE.Color(0xf49456);
const _sunDay = new THREE.Color(0xfff0d8);
const _sunDusk = new THREE.Color(0xff9248);
const _sunNight = new THREE.Color(0x88a4ff);

const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

let _shadowTex: THREE.CanvasTexture | null = null;
function softShadowTex() {
  if (_shadowTex) return _shadowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 30);
  gr.addColorStop(0, 'rgba(6,8,16,0.42)');
  gr.addColorStop(0.6, 'rgba(6,8,16,0.18)');
  gr.addColorStop(1, 'rgba(6,8,16,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  _shadowTex = new THREE.CanvasTexture(c);
  return _shadowTex;
}

let _dotTex: THREE.CanvasTexture | null = null;
function dotTex() {
  if (_dotTex) return _dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(16, 16, 1, 16, 16, 15);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.5, 'rgba(255,250,220,0.5)');
  gr.addColorStop(1, 'rgba(255,240,180,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  _dotTex = new THREE.CanvasTexture(c);
  return _dotTex;
}

/** Punto del suelo (y = 0) que se ve en el píxel (px, py) del canvas 2D. */
function groundAt(px: number, py: number) {
  fitCamera(camera, FOV);
  const ndc = new THREE.Vector3(((px + OX) / FW) * 2 - 1, -(((py + OY) / FH) * 2 - 1), 0.5);
  ndc.unproject(camera);
  const dir = ndc.sub(camera.position).normalize();
  const k = -camera.position.y / dir.y;
  return camera.position.clone().add(dir.multiplyScalar(k));
}

const C = (c: string | number) => new THREE.Color(c as any);

function disposeScene() {
  if (!scene) return;
  scene.traverse((o: any) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m.map && m.map !== _shadowTex && m.map !== _dotTex) m.map.dispose();
        m.dispose();
      }
    }
  });
  if (scene.background && (scene.background as any).isTexture) (scene.background as THREE.Texture).dispose();
  // Each scene has its own sun: its shadow map (a 2048x2048 render target, ~30 MB of GPU memory) is only freed
  // by the light's dispose(). Without it every new battle background leaked one, and iOS killed the tab.
  sun?.dispose();
  glow?.dispose();
  hemi?.dispose();
  scene = null;
  builtFor = '';
  clouds = [];
  water = null;
  spinners = [];
  nightGlows = [];
  stars = null;
  moon = null;
  motes = null;
  moteMat = null;
  skyDomeMat = null;
}

function build(bg: string, pal: Pal) {
  disposeScene();
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(FOV, SW / SH, 0.1, 220);
  fitCamera(camera, FOV);
  camera.position.set(0, 3.1, 9.5);
  camera.lookAt(0, 0.9, 0);
  camera.updateMatrixWorld();
  const dark = bg === 'cave';
  const indoor = bg === 'indoor';
  baseSkyTop = C(pal[0]);
  baseSkyBot = C(pal[1]);
  baseFogCol = dark ? new THREE.Color(0x141220) : C(pal[1]);

  // Cielo dinámico en domo (permite actualizar amanecer/atardecer/noche sin regenerar texturas)
  if (!indoor) {
    skyDomeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: baseSkyTop.clone() },
        uBot: { value: baseSkyBot.clone() },
      },
      vertexShader: 'varying float vH;\nvoid main(){ vH = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uTop; uniform vec3 uBot; varying float vH;\nvoid main(){ float k = smoothstep(-0.05, 0.55, vH); gl_FragColor = vec4(mix(uBot, uTop, k), 1.0); }',
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(120, 18, 12), skyDomeMat);
    scene.add(dome);
  } else {
    scene.background = C(pal[0]);
  }

  // Estrellas y luna visibles de noche al aire libre
  if (!dark && !indoor) {
    const sPos = new Float32Array(70 * 3);
    for (let i = 0; i < 70; i++) {
      const a = (rnd(i, 1, 11) - 0.5) * 1.9;
      const el = 0.16 + rnd(i, 2, 11) * 0.45;
      const r = 95;
      sPos[i * 3] = Math.sin(a) * Math.cos(el) * r;
      sPos[i * 3 + 1] = Math.sin(el) * r;
      sPos[i * 3 + 2] = -Math.cos(a) * Math.cos(el) * r;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    stars = new THREE.Points(sg, new THREE.PointsMaterial({ map: dotTex(), color: 0xfff8dc, size: 1.5, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    scene.add(stars);
    moon = new THREE.Mesh(new THREE.SphereGeometry(2.6, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff2c8, transparent: true, opacity: 0, fog: false }));
    moon.position.set(22, 26, -78);
    scene.add(moon);
  }

  hemi = new THREE.HemisphereLight(0xdcefff, C(pal[3]), dark ? 0.4 : 1.18);
  sun = new THREE.DirectionalLight(0xfff0d8, dark ? 0.45 : 2.45);
  sun.position.set(-6, 12, 7);
  sun.castShadow = true;
  const sm = isLowPerf3D() ? 1024 : 2048; // phones: a quarter of the memory, same as the world
  sun.shadow.mapSize.set(sm, sm);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 50 });
  sun.shadow.bias = -0.001;
  glow = new THREE.PointLight(dark ? 0x9c7cff : 0x9ad0ff, dark ? 26 : 0, 18, 1.5);
  glow.position.set(0, 3.2, -2);
  scene.add(hemi, sun, glow);
  scene.fog = indoor ? null : new THREE.Fog(baseFogCol.getHex(), dark ? 10 : 22, dark ? 34 : 62);

  const foe = groundAt(FOE.x, FOE.y);
  const ply = groundAt(PLY.x, PLY.y);
  const parts: THREE.BufferGeometry[] = [];
  const far = C(pal[2]), near = C(pal[3]);
  // suelo: grilla facetada que va del color lejano al cercano, plana donde están las plataformas
  {
    const pos: number[] = [], col: number[] = [];
    const N = 2;
    const wet = bg === 'beach' || bg === 'wetland';
    const hAt = (x: number, z: number) => {
      const d = Math.min(Math.hypot(x - foe.x, z - foe.z), Math.hypot(x - ply.x, z - ply.z));
      const flat = Math.min(1, Math.max(0, (d - 2.2) / 3));
      return (rnd(x, z, 4) - 0.5) * 0.35 * flat + (z < -14 && !wet ? (-14 - z) * 0.06 : 0);
    };
    const tmp = new THREE.Color();
    for (let z = -40; z < 12; z += N) for (let x = -34; x < 34; x += N) {
      if (bg === 'beach' && z < -16) continue;
      const A = [x, hAt(x, z), z], B = [x + N, hAt(x + N, z), z], Cc = [x, hAt(x, z + N), z + N], D = [x + N, hAt(x + N, z + N), z + N];
      const k = Math.min(1, Math.max(0, (z + 30) / 40));
      for (const [tri, s] of [[[A, Cc, B], 1], [[B, Cc, D], 2]] as [number[][], number][]) {
        tmp.copy(far).lerp(near, k).multiplyScalar(1 + (rnd(x, z, s) - 0.5) * 0.1);
        for (const v of tri) { pos.push(...v); col.push(tmp.r, tmp.g, tmp.b); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    parts.push(g);
  }
  // plataformas: discos facetados con borde de tierra y sombra radial suave
  const platform = (p: THREE.Vector3, r: number) => {
    const top = far.clone().lerp(near, 0.5).multiplyScalar(1.14);
    const rim = indoor ? C(pal[3]).multiplyScalar(0.75) : dark ? C('#4a4656') : C('#8a6a44');
    parts.push(paint(at(new THREE.CylinderGeometry(r, r * 1.08, 0.32, 10), p.x, 0.02, p.z, 0.3), rim, 0.08, p.x));
    parts.push(paint(at(new THREE.CylinderGeometry(r * 0.96, r * 0.98, 0.1, 10), p.x, 0.22, p.z, 0.3), top, 0.09, p.z));
    if (indoor) parts.push(paint(at(new THREE.TorusGeometry(r * 0.92, 0.05, 4, 16).rotateX(Math.PI / 2), p.x, 0.28, p.z), C('#f0ece0'), 0.02, p.x));
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.4, r * 0.95).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softShadowTex(), transparent: true, opacity: 0.9, depthWrite: false }));
    sh.position.set(p.x, 0.285, p.z);
    scene!.add(sh);
  };
  platform(foe, 2.7);
  platform(ply, 1.9);

  // paisaje uruguayo según el bioma
  const tree = (x: number, z: number, s = 1, leaf = '#3f8a3a') => {
    const g: THREE.BufferGeometry[] = [];
    hostTree(g, x, z, C(leaf), C('#6a4426'), 0);
    for (const q of g) { q.translate(-x, 0, -z); q.scale(s, s, s); q.translate(x, 0, z); parts.push(q); }
  };
  const ombu = (x: number, z: number, s = 1.6) => {
    parts.push(paint(at(new THREE.CylinderGeometry(0.24 * s, 0.42 * s, 0.85 * s, 6), x, 0.42 * s, z), C('#6a4a2a'), 0.07, x));
    parts.push(paint(at(new THREE.IcosahedronGeometry(0.75 * s, 0).scale(1.4, 0.62, 1.35), x, 1.25 * s, z, x), C('#2d7c34'), 0.14, z));
    parts.push(paint(at(new THREE.IcosahedronGeometry(0.48 * s, 0).scale(1.25, 0.6, 1.2), x - 0.2 * s, 1.55 * s, z - 0.1 * s), C('#3e9a44'), 0.12, x + z));
  };
  const hill = (x: number, z: number, w: number, h: number, c: string) => {
    const g = new THREE.IcosahedronGeometry(1, 1);
    g.scale(w, h, w * 0.6);
    parts.push(paint(at(g, x, 0, z), C(c), 0.08, x + z));
  };
  const rock = (x: number, z: number, s: number, c = '#8a8a92') => {
    const g = new THREE.DodecahedronGeometry(s, 0);
    g.scale(1, 0.7, 1);
    parts.push(paint(at(g, x, s * 0.3, z, rnd(x, z) * 6), C(c), 0.14, x));
  };
  const keep = (x: number, z: number) => Math.hypot(x - foe.x, z - foe.z) > 2.6 && Math.hypot(x - ply.x, z - ply.z) > 3;

  if (bg === 'field' || bg === 'wetland' || bg === 'sierra') {
    const hc = bg === 'sierra' ? ['#7e8a6a', '#6a7458', '#8a9478'] : ['#8cc88a', '#74b672', '#98d090'];
    hill(-16, -30, 12, bg === 'sierra' ? 9 : 4.2, hc[0]);
    hill(2, -34, 16, bg === 'sierra' ? 12 : 5.2, hc[1]);
    hill(20, -28, 11, bg === 'sierra' ? 8 : 3.8, hc[2]);
    if (bg === 'sierra') for (const [x, z, s] of [[-7, -6, 0.7], [6, -9, 0.9], [-3, 3, 0.5], [9, 1, 0.6], [-11, -12, 1.1]]) rock(x, z, s);
    if (bg === 'field') {
      ombu(-10.5, -13, 1.9);
      tree(11, -16, 1.4, '#3e8a38');
      tree(-14, -4, 1.2, '#4a9a48');
      // Alambrado de estancia + molino girando al fondo
      for (let x = -10; x <= 16; x += 1.5) parts.push(paint(at(box(0.09, 0.62, 0.09), x, 0.31, -11), C('#6a5030'), 0.05, x));
      parts.push(paint(at(box(26, 0.05, 0.04), 3, 0.48, -11), C('#6a5030'), 0.03, 1));
      parts.push(paint(at(box(26, 0.04, 0.04), 3, 0.28, -11), C('#6a5030'), 0.03, 2));
      // Molino de campo en la cuchilla derecha
      const mx = 12.5, mz = -18;
      parts.push(paint(at(new THREE.CylinderGeometry(0.14, 0.52, 3.6, 4), mx, 1.8, mz, Math.PI / 4), C('#7c828e'), 0.06, 3));
      const wheel = new THREE.Group();
      wheel.position.set(mx, 3.65, mz + 0.35);
      const bMat = new THREE.MeshStandardMaterial({ color: 0xdce2ec, flatShading: true, roughness: 0.35, metalness: 0.6 });
      for (let i = 0; i < 6; i++) {
        const b = new THREE.Mesh(box(0.14, 1.15, 0.04).translate(0, 0.62, 0), bMat);
        b.rotation.z = (i / 6) * Math.PI * 2;
        wheel.add(b);
      }
      scene.add(wheel);
      spinners.push(wheel);
    } else {
      tree(-9, -12, 1.6, '#3a7a3a'); tree(10, -16, 1.4); tree(-13, -4, 1.3, '#4a9a48');
    }
    if (bg === 'wetland') for (let i = 0; i < 32; i++) {
      const x = (rnd(i, 1) - 0.5) * 26, z = -14 + rnd(i, 2) * 18;
      if (keep(x, z)) {
        const h = 0.9 + rnd(i, 3) * 0.6;
        parts.push(paint(at(new THREE.ConeGeometry(0.06, h, 3), x, h / 2, z), C('#5e7e38'), 0.1, i));
        if (i % 3 === 0) parts.push(paint(at(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 5), x, h + 0.06, z), C('#6a3a1e'), 0.05, i));
      }
    }
  }
  if (bg === 'forest') {
    for (let i = 0; i < 42; i++) {
      const x = (rnd(i, 5) - 0.5) * 40, z = -24 + rnd(i, 6) * 26;
      if (keep(x, z) && (Math.abs(x) > 5 || z < -8)) tree(x, z, 1.2 + rnd(i, 7) * 0.9, rnd(i, 8) > 0.5 ? '#2f6a2a' : '#3f7f30');
    }
  }
  if (bg === 'beach') {
    const leaf = C('#4aa83a'), trunk = C('#9a6a3a');
    for (const [x, z] of [[-10, -6], [-12, -2], [11, -9]]) {
      const g: THREE.BufferGeometry[] = [];
      palm(g, x, z, leaf, trunk, 0);
      for (const q of g) { q.translate(-x, 0, -z); q.scale(1.6, 1.6, 1.6); q.translate(x, 0, z); parts.push(q); }
    }
    // Faro costero en un promontorio rocoso a lo lejos
    rock(14, -18, 2.4, '#7a7880');
    parts.push(paint(at(new THREE.CylinderGeometry(0.55, 0.8, 3.8, 8), 14, 2.2, -18), C('#f4f0e6'), 0.03, 1));
    parts.push(paint(at(new THREE.CylinderGeometry(0.66, 0.72, 0.75, 8), 14, 2.6, -18), C('#d83a3a'), 0.03, 2));
    parts.push(paint(at(new THREE.ConeGeometry(0.68, 0.65, 8), 14, 4.9, -18), C('#d83a3a'), 0.04, 3));
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfff288, toneMapped: false });
    lanternMat.userData.kind = 'lamp';
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.6, 8), lanternMat);
    lantern.position.set(14, 4.35, -18);
    scene.add(lantern);
    nightGlows.push(lanternMat);
  }
  if (bg === 'city') {
    // Horizonte urbano con silueta inspirada en el Palacio Salvo y ventanas que se encienden de noche
    const winGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 12; i++) {
      const x = -30 + i * 5.4, h = i === 6 ? 12.5 : 4.2 + rnd(i, 9) * 6, z = -28 - rnd(i, 3) * 5;
      const c = ['#a8b4c8', '#c8b8a0', '#9aa8b8', '#d0c4b0'][i % 4];
      parts.push(paint(at(box(3.6, h, 3), x, h / 2, z), C(c), 0.04, i));
      if (i === 6) {
        parts.push(paint(at(new THREE.SphereGeometry(1.4, 8, 6), x, h + 0.9, z), C('#7c8e9c'), 0.05, 9));
        parts.push(paint(at(new THREE.ConeGeometry(0.45, 2.4, 6), x, h + 2.8, z), C('#6a7c8c'), 0.04, 10));
      }
      for (let wy = 1.1; wy < h - 0.8; wy += 1.15) for (let wx = -1.1; wx <= 1.1; wx += 1.1) {
        const w = box(0.5, 0.6, 0.06);
        w.translate(x + wx, wy, z + 1.54);
        if (rnd(i * 11 + wx, wy, 7) > 0.32) winGeos.push(w);
        else parts.push(paint(w, C('#4a6890'), 0.04, wy));
      }
    }
    if (winGeos.length) {
      const wMat = new THREE.MeshBasicMaterial({ color: 0x6288b8 });
      wMat.userData.kind = 'win';
      const wm = new THREE.Mesh(mergeGeometries(winGeos), wMat);
      scene.add(wm);
      nightGlows.push(wMat);
    }
    // Muro de rambla + faroles con luz
    parts.push(paint(at(box(52, 0.65, 0.45), 0, 0.32, -13), C('#b8b4aa'), 0.04, 1));
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff0a0, toneMapped: false });
    bulbMat.userData.kind = 'lamp';
    nightGlows.push(bulbMat);
    for (const x of [-9.5, 9.5]) {
      parts.push(paint(at(new THREE.CylinderGeometry(0.06, 0.09, 2.6, 6), x, 1.3, -5.5), C('#2a2c38'), 0.04, x));
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 5), bulbMat);
      bulb.position.set(x, 2.68, -5.5);
      scene.add(bulb);
    }
  }
  if (bg === 'canyon') {
    for (const [x, z, w, h] of [[-15, -18, 6, 9], [-4, -26, 8, 12], [9, -20, 6, 8], [18, -14, 5, 10]]) {
      const g = new THREE.CylinderGeometry(w * 0.7, w, h, 7);
      parts.push(paint(at(g, x, h / 2, z, rnd(x, z) * 3), C(rnd(x, z, 2) > 0.5 ? '#a8784a' : '#946a42'), 0.1, x));
      parts.push(paint(at(new THREE.CylinderGeometry(w * 0.72, w * 0.72, 0.4, 7), x, h + 0.2, z, rnd(x, z) * 3), C('#c8986a'), 0.05, z));
    }
    for (const [x, z, s] of [[-7, -5, 0.8], [7, -8, 1], [10, 2, 0.6]]) rock(x, z, s, '#9a7452');
  }
  if (dark) {
    const cryGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 30; i++) {
      const x = (rnd(i, 1) - 0.5) * 36, z = -26 + rnd(i, 2) * 26;
      if (!keep(x, z) || (Math.abs(x - foe.x) < 3.5 && z < foe.z)) continue;
      const h = 0.8 + rnd(i, 3) * 2.8;
      parts.push(paint(at(new THREE.ConeGeometry(0.4 + rnd(i, 4) * 0.5, h, 6), x, h / 2, z), C(rnd(i, 5) > 0.5 ? '#4a4656' : '#3a3646'), 0.12, i));
      parts.push(paint(at(new THREE.ConeGeometry(0.3 + rnd(i, 6) * 0.4, 1.5 + rnd(i, 7) * 2, 5).rotateX(Math.PI), x * 1.1, 7, z - 2), C('#2e2a36'), 0.1, i + 50));
      if (i % 5 === 0) {
        const cg = new THREE.OctahedronGeometry(0.32, 0).scale(0.65, 1.9, 0.65);
        cg.rotateZ((rnd(i, 9) - 0.5) * 0.5);
        cg.translate(x + 0.5, 0.65, z + 0.3);
        cryGeos.push(paint(cg, C(i % 10 === 0 ? '#a86ef4' : '#68d4f4'), 0.08, i));
      }
    }
    if (cryGeos.length) {
      const cm = new THREE.Mesh(mergeGeometries(cryGeos.map(strip)), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
      scene.add(cm);
    }
  }
  if (indoor) {
    parts.push(paint(at(box(40, 10, 0.5), 0, 5, -14), C(pal[0]), 0.03, 1));
    parts.push(paint(at(box(40, 0.45, 0.65), 0, 0.22, -13.6), C(pal[3]).multiplyScalar(0.75), 0.02, 2));
    parts.push(paint(at(box(40, 0.35, 0.65), 0, 5.2, -13.6), C(pal[2]).multiplyScalar(1.15), 0.02, 3));
    for (let x = -18; x <= 18; x += 4.5) parts.push(paint(at(box(0.7, 10, 0.8), x, 5, -13.5), C(pal[3]), 0.03, x));
    // Línea central de arena de gimnasio
    parts.push(paint(at(box(18, 0.04, 0.14), 0, 0.02, -3.5), C('#f4f2ea'), 0.01, 4));
  }
  // nubes low-poly que cruzan despacio
  clouds = [];
  if (!dark && !indoor && bg !== 'forest') {
    for (let i = 0; i < 6; i++) {
      const g: THREE.BufferGeometry[] = [];
      for (let j = 0; j < 3; j++) g.push(paint(at(new THREE.IcosahedronGeometry(0.9 + rnd(i, j) * 0.6, 0), j * 1.2, rnd(i, j + 3) * 0.4, 0), C('#ffffff'), 0.06, j));
      const cm = new THREE.Mesh(mergeGeometries(g.map(strip)), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, transparent: true, opacity: 0.9 }));
      cm.position.set(-30 + i * 11, 9 + rnd(i, 9) * 4, -30 - rnd(i, 8) * 6);
      cm.scale.set(1.6, 0.8, 1);
      scene.add(cm);
      clouds.push(cm);
    }
  }
  // agua al fondo (playa, humedal) con brillo solar en crestas
  water = null;
  if (bg === 'beach' || bg === 'wetland') {
    const wg = new THREE.PlaneGeometry(80, bg === 'beach' ? 24 : 10, 40, 12);
    wg.rotateX(-Math.PI / 2);
    const wm = new THREE.MeshStandardMaterial({ color: bg === 'beach' ? 0x2c86d4 : 0x5c9ec2, flatShading: true, roughness: 0.2, metalness: 0.14, transparent: true, opacity: 0.92 });
    wm.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = time;
      sh.uniforms.uGlintCol = waterGlintCol;
      sh.vertexShader = 'uniform float uTime;\nvarying float vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float wv = sin(position.x * 0.9 + uTime * 1.4) * 0.12 + cos(position.z * 1.3 + uTime) * 0.1;
        transformed.y += wv;
        vW = wv;`);
      sh.fragmentShader = 'uniform vec3 uGlintCol;\nvarying float vW;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `
        gl_FragColor.rgb += uGlintCol * smoothstep(0.12, 0.21, vW);
        #include <dithering_fragment>`);
    };
    water = new THREE.Mesh(wg, wm);
    water.position.set(0, bg === 'beach' ? -0.1 : 0.15, bg === 'beach' ? -27 : -20);
    scene.add(water);
  }
  // Motas ambientales flotantes en la arena
  const mPos = new Float32Array(42 * 3);
  for (let i = 0; i < 42; i++) {
    mPos[i * 3] = (rnd(i, 1, 17) - 0.5) * 18;
    mPos[i * 3 + 1] = 0.6 + rnd(i, 2, 17) * 3.8;
    mPos[i * 3 + 2] = -10 + rnd(i, 3, 17) * 14;
  }
  const mg = new THREE.BufferGeometry();
  mg.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  moteMat = new THREE.PointsMaterial({ map: dotTex(), color: dark ? 0x9ee4ff : 0xfff2a0, size: 0.24, transparent: true, opacity: dark ? 0.55 : 0.3, depthWrite: false, blending: THREE.AdditiveBlending });
  motes = new THREE.Points(mg, moteMat);
  scene.add(motes);

  const mesh = new THREE.Mesh(mergeGeometries(parts.map(strip)), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.88 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
}

function strip(g: THREE.BufferGeometry) {
  const q = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'color') q.deleteAttribute(k);
  if (!q.attributes.color) paint(q, new THREE.Color(0xffffff), 0);
  return q;
}

const _fogMistCol = new THREE.Color(0xc4d0de);
const _stormTop = new THREE.Color(0x283650);
const _stormBot = new THREE.Color(0x647896);

/** Al terminar el combate se suelta su escenario (geometrías, materiales y el mapa de sombras): no ocupa memoria mientras se camina. */
export function releaseBattle3D() {
  disposeScene();
}

/** Dibuja el escenario 3D del combate. */
export function drawBattle3D(bg: string, pal: Pal, t: number, shake: number, tinted: boolean, weather = 'clear') {
  const key = `${bg}|${pal.join()}`;
  if (key !== builtFor || !scene) { build(bg, pal); builtFor = key; }
  if (!scene) return;
  fitCamera(camera, FOV);
  const tt = t / 1000;
  time.value = tt;
  const windRate = weather === 'pampero' ? 0.022 : weather === 'storm' ? 0.014 : 0.004;
  clouds.forEach((c, i) => { c.position.x = ((c.position.x + 30 + windRate * (1 + i * 0.2)) % 66) - 30; });
  for (const sp of spinners) sp.rotation.z = -tt * (weather === 'pampero' ? 3.2 : 1.4);
  if (motes) motes.position.y = Math.sin(tt * 0.9) * 0.18;

  // hora del día suave y clima oriental (actualiza cielo, niebla, luces, estrellas, luna y ventanas urbanas)
  const hr = skyHour();
  const dark = bg === 'cave';
  const indoor = bg === 'indoor';
  const night = !tinted || dark || indoor ? 0 : (1 - smoothstep(5.0, 7.6, hr)) + smoothstep(18.6, 21.0, hr);
  const dusk = !tinted || dark || indoor ? 0 : Math.max(
    smoothstep(5.2, 6.7, hr) * (1 - smoothstep(6.7, 8.6, hr)),
    smoothstep(16.8, 18.6, hr) * (1 - smoothstep(18.6, 20.5, hr)),
  );
  const rainDim = !dark && !indoor && (weather === 'storm' ? 0.65 : weather === 'rain' ? 0.38 : 0);
  const fogMix = !dark && !indoor && weather === 'fog' ? 0.62 : 0;
  if (skyDomeMat) {
    _cTop.copy(baseSkyTop).lerp(_duskTop, dusk * 0.8).lerp(_stormTop, rainDim * 0.75).lerp(_fogMistCol, fogMix * 0.55).lerp(_nightTop, night);
    _cBot.copy(baseSkyBot).lerp(_duskBot, dusk * 0.85).lerp(_stormBot, rainDim * 0.75).lerp(_fogMistCol, fogMix * 0.7).lerp(_nightBot, night);
    skyDomeMat.uniforms.uTop.value.copy(_cTop);
    skyDomeMat.uniforms.uBot.value.copy(_cBot);
  }
  if (scene.fog instanceof THREE.Fog) {
    _cFog.copy(baseFogCol).lerp(_duskBot, dusk * 0.7).lerp(_stormBot, rainDim * 0.7).lerp(_fogMistCol, fogMix * 0.85).lerp(_nightBot, night);
    scene.fog.color.copy(_cFog);
    scene.fog.near = weather === 'fog' && !dark && !indoor ? 6 : 20;
    scene.fog.far = weather === 'fog' && !dark && !indoor ? 24 : 52;
  }
  if (stars) (stars.material as THREE.PointsMaterial).opacity = Math.max(0, (night - 0.35) / 0.65) * (1 - Math.max(rainDim, fogMix) * 0.85) * (0.78 + 0.22 * Math.sin(tt * 2.1));
  if (moon) (moon.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (night - 0.3) / 0.7) * (1 - Math.max(rainDim, fogMix) * 0.7);
  for (const nm of nightGlows) {
    if (nm.userData.kind === 'win') nm.color.setHex(night > 0.35 ? 0xffe080 : 0x5c80b4);
    else nm.color.setHex(night > 0.25 ? 0xfff288 : 0x626874);
  }
  waterGlintCol.value.setRGB(0.24, 0.3, 0.34);
  if (dusk > 0.01) waterGlintCol.value.lerp(_sunDusk, dusk * 0.55);
  if (night > 0.01) waterGlintCol.value.lerp(_nightBot, night * 0.72);
  if (moteMat && !dark && !indoor) {
    moteMat.color.setHex(weather === 'pampero' ? 0xb8ecff : night > 0.35 ? 0xdcff72 : dusk > 0.2 ? 0xffd080 : 0xfff8d8);
    moteMat.opacity = weather === 'pampero' ? 0.52 : night > 0.35 ? 0.55 + 0.25 * Math.sin(tt * 2.6) : 0.25 + dusk * 0.2;
  }
  sun.intensity = dark ? 0.45 : 2.45 * (1 - night * 0.78) * (1 - rainDim * 0.45) * (1 - fogMix * 0.25);
  _cSun.copy(_sunDay).lerp(_sunDusk, dusk * 0.75).lerp(_sunNight, night);
  sun.color.copy(_cSun);
  hemi.intensity = dark ? 0.4 : (1.18 - night * 0.72) * (1 - rainDim * 0.2);
  camera.position.x = shake ? Math.sin(t / 18) * shake * 0.022 : 0;
  camera.position.y = 3.1 + (shake ? Math.cos(t / 14) * shake * 0.015 : 0);
  render3DScene(scene, camera);
}
