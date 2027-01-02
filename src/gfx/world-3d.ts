// Prueba visual: el mundo en 3D low-poly con Three.js.
// Las mecánicas no cambian: el mapa, los NPC y el jugador siguen en world.ts; este módulo solo los dibuja.
// Cada tile se convierte en una pieza 3D según su tipo (pasto, agua, árbol, techo, pared...) y toma sus
// colores del propio tile pixel art, así los mapas y lo que dibuja el editor se ven igual de reconocibles.
// El canvas 2D queda encima, transparente, para la lluvia, la niebla y los efectos de pantalla.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CUSTOM } from '../data/custom-content.js';
import { T, TILE_INFO, THEMES, tileCanvas, topCanvas, tileWithoutGround, groundFor, WALL_CAPS, elevAt, dropSides, cliffAt, themeOf, tollBoardCanvas, TOLL_BOARD_H } from './tiles.ts';
import { TOLL_FLOOR, TOLL_ROOF, TOLL_H, TOLL_V, TOLL_BOARD, tollZone } from '../data/toll-chars.ts';
import { PROPS_3D, type PropCtx } from './props-3d.ts';
import { FURN_3D, buildStairs } from './furniture-3d.ts';
import { stairLift } from '../data/stairs.ts';
import { checkpointModel, animateCheckpoints, resetCheckpoints, getCheckpoints, setCheckpoints } from './checkpoint-3d.ts';
import { SOIL, FURROW } from '../data/gym-puzzles.ts';
import { cellCanvas, pieceKey } from './edges.ts';
import { charSprite, protestSprite, walkPose } from './characters.ts';
import { drawGroundBall } from './items.ts';
import { creatureSprite } from './creatures.ts';
import { seaLegendCanvas, SEA_W, SEA_H, SEA_WL } from './sea-legend.ts';
import { overworldCreature } from './overworld-creatures.ts';
import { skyHour, FW, FH, fullFov, viewRevision } from './screen.ts';
import { settings } from '../game/state.ts';
import { updateFishing3D, type Fishing3D } from './fishing-3d.ts';
import { updateCanoe3D } from './canoe-3d.ts';
import { craneParts, cranePlatform } from './represa-3d.ts';
import { CRANE_DOCK, CRANE_EMPTY, CRANE_MOVING } from '../data/represa.ts';
import { RING, type RingCell } from '../game/edge-link.ts';

const PHI_CAM = Math.atan2(0.95, 0.78); // inclinación de la cámara
const RW = 1920, RH = 1080; // resolución completa: los sprites pixel art quedan nítidos
const FOV = 34; // campo vertical para el área segura de 480x270; la ventana más alta o más ancha muestra más mundo alrededor
let renderScale = 4; // píxeles del renderizador por píxel lógico (8/3 en equipos lentos)
let sizeRev = -1;
let renderer: THREE.WebGLRenderer | null = null;
// Niebla alrededor del jugador (como el degradé del mapa 2D): un THREE.Fog con `near` negativo no se mide desde la
// cámara sino en el suelo, desde el punto que la cámara mira (el jugador). Así la niebla del PP tapa todo a unos
// casilleros del jugador también hacia abajo de la pantalla, no solo a lo lejos.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying float vFogDepth;\n\tvarying float vFogRing;\n#endif';
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
	vec3 fogW = cameraPosition + transpose( mat3( viewMatrix ) ) * mvPosition.xyz;
	vec3 fogF = - vec3( viewMatrix[ 0 ][ 2 ], viewMatrix[ 1 ][ 2 ], viewMatrix[ 2 ][ 2 ] );
	vec3 fogC = cameraPosition + fogF * ( ( cameraPosition.y - 0.4 ) / max( 0.05, - fogF.y ) );
	vFogRing = length( fogW.xz - fogC.xz ) + max( 0.0, fogW.y - 1.2 ) * 0.5;
#endif`;
THREE.ShaderChunk.fog_pars_fragment = THREE.ShaderChunk.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying float vFogRing;');
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace(
  'float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );',
  'float fogFactor = fogNear < 0.0 ? smoothstep( - fogNear, fogFar, vFogRing ) : smoothstep( fogNear, fogFar, vFogDepth );',
);

let scene: THREE.Scene, camera: THREE.PerspectiveCamera;
let sun: THREE.DirectionalLight, hemi: THREE.HemisphereLight, playerLamp: THREE.PointLight;
let staticGroup: THREE.Group | null = null;
let waterMat: THREE.MeshStandardMaterial | null = null;
let glowNightMat: THREE.MeshBasicMaterial | null = null;
let waterTime = { value: 0 };
/** Mar turbio: oscurece el agua y levanta espuma (aparición de Ballenaplata). */
const waterMurk = { value: 0 };
const waterGlintCol = { value: new THREE.Color(0x5a626c) };
let windTime = { value: 0 };
let builtKey = '';
let drewAt = -1;
let prevFrameAt = 0;
let litBlend = 0;
let lampSpots: { x: number; z: number; y: number; color: number; always: boolean }[] = [];
let lampHalos: { sprite: THREE.Sprite; always: boolean; base: number; phase: number }[] = [];
const topLamps: ({ x: number; z: number; y: number; color: number; always: boolean } | null)[] = new Array(8).fill(null);
const topLampD2 = new Float64Array(8);
const sharedTexs = new Set<THREE.Texture>();
let spinners: { obj: THREE.Object3D; speed: number }[] = [];
let flames: { obj: THREE.Object3D; baseY: number; phase: number }[] = [];
let rainMesh: THREE.LineSegments | null = null;
let moteMesh: THREE.Points | null = null;
let moteMat: THREE.PointsMaterial | null = null;
const lampPool: THREE.PointLight[] = [];
const LAMPS = 4; // faroles con luz real a la vez (los más cercanos al jugador)
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const prevWant = new THREE.Vector3();
const prevLook = new THREE.Vector3();
let camReady = false;
// Reusable temporaries to avoid per-frame GC churn
const _sky = new THREE.Color();
const _skyDay = new THREE.Color(0x8ecdf4);
const _skyDusk = new THREE.Color(0xf29a62);
const _skyNight = new THREE.Color(0x0f1738);
const _skyRain = new THREE.Color(0x6e7e94);
const _fogDay = new THREE.Color(0xc4ccd8);
const _fogNight = new THREE.Color(0x303a52);
const _fogCol = new THREE.Color();
const _sunDay = new THREE.Color(0xfff2d8);
const _sunDusk = new THREE.Color(0xff9248);
const _sunNight = new THREE.Color(0x88a2ff);
const _sunRain = new THREE.Color(0xc8d4e4);
const _hemiDay = new THREE.Color(0xd2ebff);
const _hemiDusk = new THREE.Color(0xffbfa0);
const _hemiNight = new THREE.Color(0x4e64b8);
const _spriteTint = new THREE.Color();
const _white = new THREE.Color(0xffffff);
const _warmTint = new THREE.Color(0xffdfc2);
const _lampLight = new THREE.Color(0xffe0b0); // luz de lámpara de casa (interiores de noche)
const _coolTint = new THREE.Color(0xb8c8f2);
const _want = new THREE.Vector3();
const _look = new THREE.Vector3();
const _delta = new THREE.Vector3();
const _bgDark = new THREE.Color(0x0b0c16);
const _fogObj = new THREE.Fog(0x000000, 10, 50);
const _horizonCol = new THREE.Color();

const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

let _haloTex: THREE.CanvasTexture | null = null;
function haloTexture() {
  if (_haloTex) return _haloTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,250,220,0.85)');
  gr.addColorStop(0.35, 'rgba(255,220,140,0.35)');
  gr.addColorStop(1, 'rgba(255,190,100,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  _haloTex = new THREE.CanvasTexture(c);
  _haloTex.colorSpace = THREE.SRGBColorSpace;
  sharedTexs.add(_haloTex);
  return _haloTex;
}

let _softBlobTex: THREE.CanvasTexture | null = null;
function softBlobTexture() {
  if (_softBlobTex) return _softBlobTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 30);
  gr.addColorStop(0, 'rgba(8,10,18,0.44)');
  gr.addColorStop(0.55, 'rgba(8,10,18,0.22)');
  gr.addColorStop(1, 'rgba(8,10,18,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  _softBlobTex = new THREE.CanvasTexture(c);
  sharedTexs.add(_softBlobTex);
  return _softBlobTex;
}

let _moteTex: THREE.CanvasTexture | null = null;
function moteTexture() {
  if (_moteTex) return _moteTex;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(16, 16, 1, 16, 16, 15);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.45, 'rgba(255,255,230,0.55)');
  gr.addColorStop(1, 'rgba(255,255,200,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  _moteTex = new THREE.CanvasTexture(c);
  sharedTexs.add(_moteTex);
  return _moteTex;
}

/** Paint vertex colors + per-vertex wind sway factor (0 at ground/base, up to 1.2 at tips). */
export function paintWind(geo: THREE.BufferGeometry, col: THREE.Color, jitter = 0.06, seed = 0, baseY = LIFT) {
  const g = paint(geo, col, jitter, seed);
  const pos = g.attributes.position;
  const w = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) w[i] = Math.max(0, Math.min(1.4, (pos.getY(i) - baseY) * 0.72));
  g.setAttribute('aWind', new THREE.BufferAttribute(w, 1));
  return g;
}

function initAtmosphere() {
  // 3D world-space rain streaks around the player
  const RN = 180;
  const rPos = new Float32Array(RN * 6);
  for (let i = 0; i < RN; i++) {
    const x = (rnd(i, 1, 7) - 0.5) * 26;
    const y = rnd(i, 2, 7) * 14;
    const z = (rnd(i, 3, 7) - 0.5) * 20;
    rPos[i * 6] = x; rPos[i * 6 + 1] = y; rPos[i * 6 + 2] = z;
    rPos[i * 6 + 3] = x - 0.14; rPos[i * 6 + 4] = y - 0.65; rPos[i * 6 + 5] = z + 0.06;
  }
  const rGeo = new THREE.BufferGeometry();
  rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  rainMesh = new THREE.LineSegments(rGeo, new THREE.LineBasicMaterial({ color: 0xc8e0ff, transparent: true, opacity: 0.45, depthWrite: false }));
  rainMesh.frustumCulled = false;
  rainMesh.visible = false;
  scene.add(rainMesh);

  // Ambient floating fireflies (night) / sunlit pollen motes (day)
  const MN = 72;
  const mPos = new Float32Array(MN * 3);
  for (let i = 0; i < MN; i++) {
    mPos[i * 3] = (rnd(i, 4, 9) - 0.5) * 22;
    mPos[i * 3 + 1] = 0.35 + rnd(i, 5, 9) * 2.4;
    mPos[i * 3 + 2] = (rnd(i, 6, 9) - 0.5) * 18;
  }
  const mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  moteMat = new THREE.PointsMaterial({ map: moteTexture(), color: 0xffe880, size: 0.24, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending });
  moteMesh = new THREE.Points(mGeo, moteMat);
  moteMesh.frustumCulled = false;
  moteMesh.visible = false;
  scene.add(moteMesh);
}

/** El mundo se ve solo en 3D: hay vista si WebGL anduvo en este equipo. */
export const is3D = () => !!renderer;
let lowPerf3D = false;
/** Celular o «Monitor de rendimiento»: sombras más chicas y menos resolución. */
export const isLowPerf3D = () => lowPerf3D;
export const has3D = is3D;

export function mount3D(host: HTMLElement) {
  try {
    const canvas = document.createElement('canvas');
    canvas.id = 'three';
    const coarseTouch = typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches;
    const lowPerf = coarseTouch || settings.perf;
    lowPerf3D = lowPerf;
    const rw = lowPerf ? 1280 : RW, rh = lowPerf ? 720 : RH;
    renderScale = rw / 480;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(1);
    renderer.setSize(rw, rh, false);
    renderer.shadowMap.enabled = true;
    // celular y equipos lentos: sombras de borde duro (un tercio más baratas que las suaves PCF)
    renderer.shadowMap.type = lowPerf ? THREE.BasicShadowMap : THREE.PCFShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    host.prepend(canvas);
    scene = new THREE.Scene();
    scene.fog = _fogObj;
    camera = new THREE.PerspectiveCamera(FOV, RW / RH, 0.1, 200);
    hemi = new THREE.HemisphereLight(0xcfe8ff, 0x5a7a3a, 1.1);
    sun = new THREE.DirectionalLight(0xfff2d8, 2.4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(lowPerf ? 1024 : 2048, lowPerf ? 1024 : 2048);
    const sc = sun.shadow.camera;
    sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 80;
    sun.shadow.bias = -0.0015;
    sun.shadow.normalBias = 0.03;
    playerLamp = new THREE.PointLight(0xffe6b0, 0, 7, 1.6);
    scene.add(hemi, sun, sun.target, playerLamp);
    // Cada luz puntual se calcula en cada píxel de cada material, aunque esté apagada: con 4 (más la del jugador)
    // el 3D cuesta ~20 % menos de GPU que con 8.
    for (let i = 0; i < LAMPS; i++) {
      const l = new THREE.PointLight(0xffc870, 0, 6, 1.8);
      lampPool.push(l);
      scene.add(l);
    }
    initAtmosphere();
    return true;
  } catch (e) {
    console.warn('Three.js no disponible: este equipo no puede mostrar el mundo 3D', e);
    renderer = null;
    return false;
  }
}

/** true si el mundo 3D se dibujó en este cuadro (main.ts muestra su canvas y apaga el de Pixi). */
/** Otra escena 3D (los combates) con el mismo renderizador; cuenta como cuadro 3D para mostrar su canvas. */
export function render3DScene(sc: THREE.Scene, cam: THREE.Camera) {
  if (!renderer) return;
  syncSize();
  renderer.render(sc, cam);
  drewAt = performance.now();
}
export const RENDER_SIZE = { w: 1920, h: 1080 };

/** El canvas 3D llena toda la ventana como el 2D (FW x FH): mismo encuadre en el área segura, más mundo alrededor. */
function syncSize() {
  if (!renderer || sizeRev === viewRevision()) return;
  sizeRev = viewRevision();
  renderer.setSize(Math.round(FW * renderScale), Math.round(FH * renderScale), false);
  RENDER_SIZE.w = Math.round(FW * renderScale);
  RENDER_SIZE.h = Math.round(FH * renderScale);
  fitCamera(camera, FOV);
}

/** Encuadre de una cámara para el tamaño actual del canvas: `base` es el campo vertical pensado para 480x270. */
export function fitCamera(cam: THREE.PerspectiveCamera, base: number) {
  if (!cam) return;
  const aspect = FW / FH, fov = fullFov(base);
  if (cam.aspect === aspect && cam.fov === fov) return;
  cam.aspect = aspect;
  cam.fov = fov;
  cam.updateProjectionMatrix();
}

// ---------------------------------------------------------------- editor de mapas
/** Capa del editor (grilla, selección, marcas): un canvas del tamaño del mapa pegado al suelo, siempre visible encima. */
let overlay: { mesh: THREE.Mesh; tex: THREE.CanvasTexture; c: HTMLCanvasElement; w: number; h: number } | null = null;
export function setEditorOverlay(c: HTMLCanvasElement, w: number, h: number) {
  if (!scene) return;
  if (overlay && (overlay.c !== c || overlay.w !== w || overlay.h !== h || overlay.tex.image.width !== c.width || overlay.tex.image.height !== c.height)) {
    scene.remove(overlay.mesh);
    overlay.mesh.geometry.dispose();
    (overlay.mesh.material as THREE.Material).dispose();
    overlay.tex.dispose();
    overlay = null;
  }
  if (!overlay) {
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter; // con mipmaps las líneas finas (la grilla) no se pierden de lejos
    tex.generateMipmaps = true;
    tex.anisotropy = renderer?.capabilities.getMaxAnisotropy() ?? 1;
    const geo = new THREE.PlaneGeometry(w, h);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(w / 2, 0.02, h / 2);
    mesh.renderOrder = 1000;
    mesh.frustumCulled = false;
    overlay = { mesh, tex, c, w, h };
    scene.add(mesh);
  }
  overlay.tex.needsUpdate = true;
}
const _ray = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hit = new THREE.Vector3();
/** Punto del suelo (en casillas, con decimales) bajo un punto de la pantalla en coordenadas -1..1, o null. */
export function pickGround(nx: number, ny: number): { x: number; y: number } | null {
  if (!camera) return null;
  _ndc.set(nx, ny);
  _ray.setFromCamera(_ndc, camera);
  return _ray.ray.intersectPlane(_ground, _hit) ? { x: _hit.x, y: _hit.z } : null;
}
/** Distancia de la cámara del editor para que entre un mapa de w x h casillas entero. */
export function editorFitDist(w: number, h: number) {
  const fovT = Math.tan(((camera?.fov ?? FOV) * Math.PI) / 360), aspect = camera?.aspect ?? 16 / 9;
  return Math.max((w + 2) / (2 * fovT * aspect), ((h + 2) * Math.sin(EDITOR_PITCH)) / (2 * fovT), 6);
}
/** Cuántas casillas del suelo recorre un píxel de la pantalla (alto de la vista en píxeles) a esa distancia: para arrastrar. */
export function editorTilesPerPixel(dist: number, viewPx: number) {
  const fovT = Math.tan(((camera?.fov ?? FOV) * Math.PI) / 360);
  const k = (2 * dist * fovT) / viewPx;
  return { x: k, z: k / Math.sin(EDITOR_PITCH) }; // hacia el fondo el suelo se ve acortado
}

export function drew3DThisFrame(now: number) {
  return now - drewAt < 40;
}

// ---------------------------------------------------------------- colores tomados del pixel art
const avgCache = new Map<string, THREE.Color>();
const modeCache = new Map<string, THREE.Color>();
function pixels(c: HTMLCanvasElement) {
  return c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height).data;
}
function vivid(c: THREE.Color, k = 1.12) {
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  return c.setHSL(hsl.h, Math.min(1, hsl.s * k), hsl.l);
}
/** Color promedio de un tile (el suelo). */
function avgColor(key: string, c: HTMLCanvasElement) {
  let col = avgCache.get(key);
  if (col) return col;
  const d = pixels(c);
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
  col = n ? vivid(new THREE.Color().setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace)) : new THREE.Color(0x78c850);
  avgCache.set(key, col);
  return col;
}
/** Los colores más usados de un objeto sin su suelo (ignora el contorno oscuro). */
function mainColors(key: string, c: HTMLCanvasElement | (() => HTMLCanvasElement), fallback: THREE.Color): [THREE.Color, THREE.Color] {
  const k1 = key + '|1', k2 = key + '|2';
  if (modeCache.has(k1)) return [modeCache.get(k1)!, modeCache.get(k2)!];
  // el dibujo se pide solo la primera vez: dibujarlo de nuevo por cada árbol trababa el cambio de mapa
  const d = pixels(typeof c === 'function' ? c() : c);
  const count = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const lum = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
    if (lum < 45) continue;
    const q = ((d[i] >> 5) << 6) | ((d[i + 1] >> 5) << 3) | (d[i + 2] >> 5);
    const e = count.get(q) ?? { n: 0, r: 0, g: 0, b: 0 };
    e.n++; e.r += d[i]; e.g += d[i + 1]; e.b += d[i + 2];
    count.set(q, e);
  }
  const top = [...count.values()].sort((a, b) => b.n - a.n);
  const mk = (e) => (e ? vivid(new THREE.Color().setRGB(e.r / e.n / 255, e.g / e.n / 255, e.b / e.n / 255, THREE.SRGBColorSpace), 1.18) : fallback.clone());
  const a = mk(top[0]), b = top[1] && top[1].n > top[0].n * 0.12 ? mk(top[1]) : a.clone().multiplyScalar(0.75);
  modeCache.set(k1, a); modeCache.set(k2, b);
  return [a, b];
}

// ---------------------------------------------------------------- qué es cada tile
type Kind = 'ground' | 'water' | 'tree' | 'palm' | 'bush' | 'rock' | 'cliff' | 'roof' | 'wall' | 'door' | 'fence' | 'sign' | 'lamp' | 'grass' | 'flowers' | 'ledge' | 'prop' | 'tallprop';
const WATER = new Set(['~', 'ӫ', 'ϸ', 'Ϡ', 'Ӥ', 'Ӣ']);
const CLIFF = new Set(['K', 'k', 'ϰ', 'ϱ', 'ϳ', 'ϲ', ...Object.values(WALL_CAPS).flat()]);
const ROOF = new Set(['r', 'u', 'g', 'o', 'v', 'C', 'G', 'J', 'U', 'Ӡ']);
const WALL = new Set(['ι', 'H', 'w', 'W', 'I', 't', 'h', 'j', 'a', 'd', 'Q', 'ӟ', 'ӡ']);
const PATHS = new Set(['=', 'c', '_', '0', '-', ':', '/', 's', '?']);
const GROUP_PIECES = new Set<string>(((CUSTOM as any).tiles ?? []).filter((t: any) => t.grp).map((t: any) => t.ch));
const kindCache = new Map<string, Kind>();
function kindOf(ch: string): Kind {
  let k = kindCache.get(ch);
  if (k) return k;
  const info = TILE_INFO[ch] ?? {};
  const name: string = (info.name ?? '').toLowerCase();
  const code = ch.charCodeAt(0);
  if (WATER.has(ch) || name === 'agua' || name.startsWith('agua ') || name.startsWith('mar ')) k = 'water'; // 'bidón de agua' o 'fachada gimnasio agua' no son agua
  else if (ch === 'p' || name.includes('palmera')) k = 'palm';
  else if (ch === '#' || ch === 'q' || (code >= 0xe040 && code < 0xe080) || name.includes('árbol') || name.includes('ceibo') || name.includes('pino') || name.includes('eucalipto')) k = 'tree';
  else if (name.includes('seto') || name.includes('arbusto') || name.includes('hongos')) k = 'bush';
  else if (ch === 'R' || ch === 'ϴ' || ch === 'Ӿ' || name === 'roca' || (info.solid && name.includes('piedra'))) k = 'rock'; // 'piedras sueltas' es suelo: sin esto cada casillero era una roca grande
  else if (CLIFF.has(ch) || (code >= 0xe000 && code < 0xe040) || name.includes('acantilado') || name.includes('pared de roca')) k = 'cliff';
  else if (ROOF.has(ch) || name.includes('techo') || name.includes('toldo')) k = 'roof';
  else if (WALL.has(ch) || name.includes('fachada') || name.includes('pared') || name.includes('ventana') || name.includes('edificio') || name.includes('emblema') || name.includes('muro')) k = 'wall';
  else if (ch === 'D' || name.includes('puerta')) k = info.solid ? 'wall' : 'door';
  else if (ch === 'F' || name.includes('cerco') || name.includes('reja') || name.includes('baranda')) k = 'fence';
  else if (ch === 'S' || name.includes('cartel')) k = 'sign';
  else if (ch === '|' || ch === 'Σ' || name.includes('farol') || name.includes('poste de luz')) k = 'lamp';
  else if (ch === ',' || info.enc) k = 'grass';
  else if (ch === 'f' || name.includes('flores')) k = 'flowers';
  else if (info.ledge) k = 'ledge';
  else if (info.solid) k = name.includes('faro') || name.includes('pilar') || name.includes('torre') || name.includes('estatua') || name.includes('mano') ? 'tallprop' : 'prop';
  else k = 'ground';
  kindCache.set(ch, k);
  return k;
}

// ---------------------------------------------------------------- piezas
export const rnd = (x: number, y: number, s = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
export function paint(geo: THREE.BufferGeometry, col: THREE.Color, jitter = 0.06, seed = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 3) {
    const k = 1 + (rnd(i, seed, 3) - 0.5) * jitter * 2;
    for (let j = 0; j < 3 && i + j < n; j++) { arr[(i + j) * 3] = col.r * k; arr[(i + j) * 3 + 1] = col.g * k; arr[(i + j) * 3 + 2] = col.b * k; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}
// Height of the ground under the cell being built (plateaus of the `elev` layer): every object is lifted by it.
let LIFT = 0;
/** Ground height at a point of the current map (0 on flat maps), for people and things that stand on it. */
let liftAt: (x: number, z: number) => number = () => 0;
const LEVEL_H = 0.75; // one level of the `elev` layer, in tiles
export function at(geo: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0, s = 1) {
  if (s !== 1) geo.scale(s, s, s);
  if (ry) geo.rotateY(ry);
  geo.translate(x, y + LIFT, z);
  return geo;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export function hostTree(parts: THREE.BufferGeometry[], x: number, z: number, leaf: THREE.Color, trunk: THREE.Color, h: number) {
  const s = 0.85 + rnd(x, z, 1) * 0.3;
  const ox = (rnd(x, z, 2) - 0.5) * 0.15, oz = (rnd(x, z, 4) - 0.5) * 0.15;
  parts.push(paint(at(new THREE.CylinderGeometry(0.08, 0.12, 0.6 * s, 5), x + ox, h + 0.3 * s, z + oz), trunk, 0.05, x));
  const round = rnd(x, z, 5) > 0.5;
  if (round) {
    parts.push(paint(at(new THREE.IcosahedronGeometry(0.5, 0), x + ox, h + 0.95 * s, z + oz, rnd(x, z, 6) * 6, s), leaf, 0.14, z));
    parts.push(paint(at(new THREE.IcosahedronGeometry(0.34, 0), x + ox + 0.12, h + 1.35 * s, z + oz - 0.05, rnd(x, z, 7) * 6, s), leaf.clone().multiplyScalar(1.12), 0.14, x + z));
  } else {
    parts.push(paint(at(new THREE.ConeGeometry(0.55, 0.85, 6), x + ox, h + 0.9 * s, z + oz, rnd(x, z, 6) * 6, s), leaf, 0.14, z));
    parts.push(paint(at(new THREE.ConeGeometry(0.4, 0.7, 6), x + ox, h + 1.35 * s, z + oz, rnd(x, z, 7) * 6, s), leaf.clone().multiplyScalar(1.12), 0.14, x + z));
  }
}
export function palm(parts: THREE.BufferGeometry[], x: number, z: number, leaf: THREE.Color, trunk: THREE.Color, h: number, wind?: THREE.BufferGeometry[]) {
  const lean = (rnd(x, z, 2) - 0.5) * 0.3;
  const tr = new THREE.CylinderGeometry(0.06, 0.1, 1.3, 5);
  tr.rotateZ(lean);
  parts.push(paint(at(tr, x, h + 0.65, z), trunk, 0.1, x));
  const top = new THREE.Vector3(x - Math.sin(lean) * 0.65, h + 1.3, z);
  for (let i = 0; i < 6; i++) {
    const f = new THREE.ConeGeometry(0.12, 0.8, 3);
    f.rotateZ(Math.PI / 2 + 0.35);
    f.translate(0.4, 0, 0);
    f.rotateY((i / 6) * Math.PI * 2 + rnd(x, z, 3));
    if (wind) wind.push(paintWind(at(f, top.x, top.y, top.z), leaf, 0.12, i, LIFT + h + 0.9));
    else parts.push(paint(at(f, top.x, top.y, top.z), leaf, 0.12, i));
  }
}

// ---------------------------------------------------------------- texturas pixel art sobre el low-poly
// Un atlas por mapa con los tiles 2D que usa: el suelo, los caminos, los árboles, las rocas y los muros
// llevan su propio dibujo encima de la forma 3D.
const AT = 1024, CELL = 16, PER = AT / CELL;
type Rect = [number, number, number, number]; // u0 v0 u1 v1
class Atlas {
  canvas = document.createElement('canvas');
  g: CanvasRenderingContext2D;
  cells = new Map<string, number>();
  constructor() { this.canvas.width = this.canvas.height = AT; this.g = this.canvas.getContext('2d')!; this.g.imageSmoothingEnabled = false; }
  rect(key: string, draw: () => HTMLCanvasElement, fill?: THREE.Color): Rect {
    let i = this.cells.get(key);
    if (i == null) {
      i = this.cells.size;
      if (i >= PER * PER) i = 0; // atlas lleno (no pasa en mapas reales): reusa la primera celda
      else {
        this.cells.set(key, i);
        const x = (i % PER) * CELL, y = Math.floor(i / PER) * CELL;
        if (fill) { this.g.fillStyle = '#' + fill.getHexString(THREE.SRGBColorSpace); this.g.fillRect(x, y, CELL, CELL); }
        this.g.drawImage(draw(), x, y, CELL, CELL);
      }
    }
    const x = (i % PER) * CELL, y = Math.floor(i / PER) * CELL;
    const e = 0.02;
    return [(x + e) / AT, 1 - (y + CELL - e) / AT, (x + CELL - e) / AT, 1 - (y + e) / AT];
  }
}
/** Geometría texturizada que se arma de a triángulos (posición, uv y un leve tinte por cara). */
class TexGeo {
  pos: number[] = []; uv: number[] = []; col: number[] = [];
  tri(p: number[][], q: number[][], k = 1) {
    for (let i = 0; i < 3; i++) { this.pos.push(...p[i]); this.uv.push(...q[i]); this.col.push(k, k, k); }
  }
  /** Proyecta el dibujo sobre una forma: 'front' de frente (copas, rocas), 'box' cara por cara (muros, acantilados). */
  add(geo: THREE.BufferGeometry, r: Rect, mode: 'front' | 'box', box3: { x0: number; y0: number; z0: number; w: number; h: number; d: number }, vr: [number, number] = [0, 1], seed = 0, topR: Rect | null = null) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const P = g.attributes.position;
    const [u0, v0, u1, v1] = r;
    const V0 = v0 + (v1 - v0) * vr[0], V1 = v0 + (v1 - v0) * vr[1];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < P.count; i += 3) {
      a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2);
      n.subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
      const top = mode === 'box' && Math.abs(n.y) > 0.6;
      const side = mode === 'box' && !top && Math.abs(n.x) > Math.abs(n.z);
      const uvOf = (p: THREE.Vector3) => {
        if (top && topR) return [(topR[0] + topR[2]) / 2, (topR[1] + topR[3]) / 2];
        let s: number, t: number;
        if (top) { s = (p.x - box3.x0) / box3.w; t = 1 - (p.z - box3.z0) / box3.d; }
        else { s = side ? (p.z - box3.z0) / box3.d : (p.x - box3.x0) / box3.w; t = (p.y - LIFT - box3.y0) / box3.h; }
        s = Math.min(1, Math.max(0, s)); t = Math.min(1, Math.max(0, t));
        return [u0 + (u1 - u0) * s, V0 + (V1 - V0) * t];
      };
      const k = 1 + (rnd(i, seed, 5) - 0.5) * 0.12;
      this.tri([[a.x, a.y, a.z], [b.x, b.y, b.z], [c.x, c.y, c.z]], [uvOf(a), uvOf(b), uvOf(c)], k);
    }
  }
  mesh(atlas: Atlas, cutout = false) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.computeVertexNormals();
    const tex = new THREE.CanvasTexture(atlas.canvas);
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0, alphaTest: cutout ? 0.5 : 0, side: cutout ? THREE.DoubleSide : THREE.FrontSide });
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
}

/** Color liso de la tapa de un muro: el color del muro, un poco más oscuro. */
const capCache = new Map<string, THREE.Color>();
function wallCap(key: string, c: HTMLCanvasElement) {
  let col = capCache.get(key);
  if (!col) { col = avgColor(key + '|avg', c).clone().multiplyScalar(0.72); capCache.set(key, col); }
  return col;
}
function solidCanvas(col: THREE.Color) {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d')!;
  g.fillStyle = '#' + col.getHexString(THREE.SRGBColorSpace);
  g.fillRect(0, 0, 16, 16);
  return c;
}
// ---------------------------------------------------------------- muebles y objetos con volumen
// El dibujo 2D de un mueble ya viene en vista 3/4: arriba se ve la tapa y abajo el frente. Se "dobla" el sprite
// por esa línea y queda una caja: la tapa lleva la parte de arriba del dibujo, el frente la de abajo y los
// costados repiten el borde. fr = parte del dibujo (en filas con pintura) que es frente; h = alto en casilleros
// (sin h, sale del dibujo); d = fondo. thin = placa fina (cercos, carteles): todo el dibujo va de frente.
interface Furn { fr: number; h?: number; d?: number; thin?: boolean; rail?: boolean }
const FURN: Record<string, Furn> = {};
const furn = (chars: string, f: Furn) => { for (const c of chars) FURN[c] = f; };
furn('TԹЗԿӹ', { fr: 0.4, h: 0.5 }); // mesas y escritorios
furn('Ը', { fr: 0.55, h: 0.5 }); // sillas
furn('EՍ', { fr: 0.3, h: 0.34 }); // camas y camillas
furn('BԶԵՇՆϊϮ', { fr: 0.82, h: 0.95, d: 0.5 }); // bibliotecas, roperos, heladeras, góndolas, vitrinas
furn('ԳԴnՊՃ', { fr: 0.55, h: 0.58 }); // cocina, mesada, mostradores, cómoda
furn('ԱԲՌΔד', { fr: 0.5, h: 0.42 }); // sofás y bancos
furn('ՈՋЭӷϋאΞШγ', { fr: 0.6 }); // cajones, bolsas, fardos, barriles, contenedores
furn('PϼϻӸ', { fr: 0.62 }); // máquinas
furn('СΠՏ', { fr: 0.75 }); // cestos, buzones, bidones
furn('ϒϓϔНЪѢϬ', { fr: 0.5 }); // puestos, tablado, tanques, bebedero, cabina
furn('Fρ[', { fr: 1, thin: true, d: 0.14, rail: true }); // cercos, tapias, barandas
furn('SחЩЛ<>', { fr: 1, thin: true, d: 0.1 }); // carteles y mojones
const FURN_NAMES: [RegExp, Furn][] = [
  [/cerco|reja|baranda|tapia/, { fr: 1, thin: true, d: 0.14, rail: true }],
  [/cartel|mojón/, { fr: 1, thin: true, d: 0.1 }],
  [/mesa|escritorio/, { fr: 0.4, h: 0.5 }],
  [/cama|camilla/, { fr: 0.3, h: 0.34 }],
  [/biblioteca|estante|ropero|heladera|góndola|vitrina|armario|casilleros/, { fr: 0.82, h: 0.95, d: 0.5 }],
  [/silla|banco|sofá/, { fr: 0.5, h: 0.42 }],
  [/mostrador|mesada|cocina|cómoda/, { fr: 0.55, h: 0.58 }],
  [/cajón|caja|barril|fardo|contenedor|máquina|equipo|bidón|cesto|buzón|puesto/, { fr: 0.6 }],
];
function furnOf(c: string): Furn | null {
  if (c in FURN) return FURN[c];
  const name: string = (TILE_INFO[c]?.name ?? '').toLowerCase();
  for (const [re, f] of FURN_NAMES) if (re.test(name)) return (FURN[c] = f);
  return null;
}
/** Filas y columnas con pintura de un dibujo de 16×16 (sin suelo). */
const bbCache = new Map<string, [number, number, number, number] | null>();
function opaqueBox(key: string, c: HTMLCanvasElement) {
  if (bbCache.has(key)) return bbCache.get(key)!;
  const d = pixels(c), w = c.width, h = c.height;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const r: [number, number, number, number] | null = x1 < 0 ? null : [x0 * 16 / w, y0 * 16 / h, (x1 + 1) * 16 / w, (y1 + 1) * 16 / h];
  bbCache.set(key, r);
  return r;
}
/** Caja de un mueble en el casillero (tx, ty), con el dibujo doblado entre tapa y frente. */
function foldBox(tg: TexGeo, r: Rect, tx: number, ty: number, bb: [number, number, number, number], f: Furn) {
  const [px0, py0, px1, py1] = bb;
  const rows = py1 - py0;
  const frontPx = f.thin ? rows : Math.max(1, Math.round(rows * f.fr));
  const fold = py1 - frontPx; // fila donde termina la tapa y empieza el frente
  const h = f.h ?? Math.min(1.6, (frontPx / 16) * 1.15);
  const y0 = LIFT, y1 = LIFT + h;
  const d = f.d ?? Math.min(0.9, Math.max(0.2, ((fold - py0) / 16) * 1.1));
  const X0 = tx + px0 / 16, X1 = tx + px1 / 16;
  const Zf = f.thin ? ty + 0.5 + d / 2 : Math.min(ty + 0.97, ty + py1 / 16), Zb = Zf - d;
  const [u0, v0, u1, v1] = r;
  const U = (px: number) => u0 + (u1 - u0) * (px / 16), V = (py: number) => v1 - (v1 - v0) * (py / 16);
  const quad = (a: number[], b: number[], c: number[], e: number[], ua: number[], ub: number[], uc: number[], ue: number[], k: number) => {
    // a b arriba (izq, der), c e abajo (izq, der), mirando la cara de frente
    tg.tri([a, c, b], [ua, uc, ub], k);
    tg.tri([b, c, e], [ub, uc, ue], k);
  };
  // frente
  quad([X0, y1, Zf], [X1, y1, Zf], [X0, y0, Zf], [X1, y0, Zf], [U(px0), V(fold)], [U(px1), V(fold)], [U(px0), V(py1)], [U(px1), V(py1)], 1);
  // tapa: en una placa fina, la fila de arriba del dibujo; si no, la parte de arriba del sprite
  const t0 = py0, t1 = f.thin ? py0 + 1 : Math.max(fold, py0 + 1);
  quad([X0, y1, Zb], [X1, y1, Zb], [X0, y1, Zf], [X1, y1, Zf], [U(px0), V(t0)], [U(px1), V(t0)], [U(px0), V(t1)], [U(px1), V(t1)], 1.06);
  // costados: repiten la columna del borde del frente
  const sl = [U(px0), U(Math.min(px1, px0 + 1))], sr = [U(Math.max(px0, px1 - 1)), U(px1)];
  quad([X0, y1, Zb], [X0, y1, Zf], [X0, y0, Zb], [X0, y0, Zf], [sl[0], V(fold)], [sl[1], V(fold)], [sl[0], V(py1)], [sl[1], V(py1)], 0.78);
  quad([X1, y1, Zf], [X1, y1, Zb], [X1, y0, Zf], [X1, y0, Zb], [sr[0], V(fold)], [sr[1], V(fold)], [sr[0], V(py1)], [sr[1], V(py1)], 0.78);
  // fondo (afuera la cámara puede verlo de lejos)
  quad([X1, y1, Zb], [X0, y1, Zb], [X1, y0, Zb], [X0, y0, Zb], [U(px0), V(fold)], [U(px1), V(fold)], [U(px0), V(py1)], [U(px1), V(py1)], 0.7);
}

/**
 * Cerco, tapia o baranda que dobla o va de norte a sur. El dibujo es el de un tramo este-oeste visto de frente, así que
 * se arma por mitades: hacia cada vecino igual sale media placa (la mitad oeste del dibujo hacia el oeste o el norte,
 * la mitad este hacia el este o el sur), y un poste en el medio donde el cerco dobla o termina. Así un tramo vertical
 * se ve de costado, con sus postes y travesaños a lo largo, y no como una escalera.
 */
function railRun(tg: TexGeo, r: Rect, cv: HTMLCanvasElement, tx: number, ty: number, bb: [number, number, number, number], f: Furn, nb: { n: boolean; e: boolean; s: boolean; w: boolean }) {
  const [px0, py0, px1, py1] = bb;
  const h = f.h ?? Math.min(1.6, ((py1 - py0) / 16) * 1.15);
  const d = f.d ?? 0.14;
  const [u0, v0, u1, v1] = r;
  const U = (px: number) => u0 + (u1 - u0) * (px / 16), V = (py: number) => v1 - (v1 - v0) * (py / 16);
  const quad = (a: number[], b: number[], c: number[], e: number[], ua: number[], ub: number[], uc: number[], ue: number[], k: number) => {
    tg.tri([a, c, b], [ua, uc, ub], k);
    tg.tri([b, c, e], [ub, uc, ue], k);
  };
  const cx = tx + 0.5, cz = ty + 0.5;
  const y0 = LIFT, y1 = LIFT + h;
  // media placa entre a y b (en casilleros) a lo largo de x o de z, con las columnas c0..c1 del dibujo
  const half = (alongX: boolean, c0: number, c1: number) => {
    c0 = Math.max(c0, px0); c1 = Math.min(c1, px1);
    if (c1 <= c0) return;
    const a = c0 / 16, b = c1 / 16;
    const T = V(py0), B = V(py1), tA = U(c0), tB = U(c1), top0 = V(py0), top1 = V(py0 + 1);
    if (alongX) {
      const X0 = tx + a, X1 = tx + b, Zf = cz + d / 2, Zb = cz - d / 2;
      quad([X0, y1, Zf], [X1, y1, Zf], [X0, y0, Zf], [X1, y0, Zf], [tA, T], [tB, T], [tA, B], [tB, B], 1);
      quad([X1, y1, Zb], [X0, y1, Zb], [X1, y0, Zb], [X0, y0, Zb], [tB, T], [tA, T], [tB, B], [tA, B], 0.7);
      quad([X0, y1, Zb], [X1, y1, Zb], [X0, y1, Zf], [X1, y1, Zf], [tA, top0], [tB, top0], [tA, top1], [tB, top1], 1.06);
    } else {
      // de costado va una sola placa en el medio (el material es de dos caras): con dos, los travesaños de una
      // cara se cruzaban con los de la otra y el tramo parecía un enrejado
      const Z0 = ty + a, Z1 = ty + b;
      quad([cx, y1, Z1], [cx, y1, Z0], [cx, y0, Z1], [cx, y0, Z0], [tB, T], [tA, T], [tB, B], [tA, B], 0.86);
      // los postes del dibujo, con cuerpo, para que se lean como postes y no como rayas
      for (const pc of posts) if (pc >= c0 && pc + 2 <= c1) post(cx, ty + (pc + 1) / 16, pc, h);
      // y los travesaños con un poco de grosor, que de costado una placa sola casi no se ve
      for (const [r0, r1] of rails) {
        const yT = y0 + h * (py1 - r0) / (py1 - py0), yB = y0 + h * (py1 - r1) / (py1 - py0), w = 0.05;
        const su = U(Math.max(c0, Math.min(c1 - 1, 6))), sv0 = V(r0), sv1 = V(r1);
        quad([cx + w, yT, Z1], [cx + w, yT, Z0], [cx + w, yB, Z1], [cx + w, yB, Z0], [su, sv0], [su, sv0], [su, sv1], [su, sv1], 0.86);
        quad([cx - w, yT, Z0], [cx - w, yT, Z1], [cx - w, yB, Z0], [cx - w, yB, Z1], [su, sv0], [su, sv0], [su, sv1], [su, sv1], 0.86);
        quad([cx - w, yT, Z0], [cx + w, yT, Z0], [cx - w, yT, Z1], [cx + w, yT, Z1], [su, sv0], [su, sv0], [su, sv0], [su, sv0], 1.06);
      }
    }
  };
  const posts = postColumns(cv, bb);
  const rails = posts.length ? railRows(cv) : [];
  const post = (x: number, z: number, pc: number, ph: number) => {
    const w = 0.13, X0 = x - w / 2, X1 = x + w / 2, Z0 = z - w / 2, Z1 = z + w / 2, pyTop = y0 + ph;
    const sA = U(pc), sB = U(pc + 2), T = V(py0), B = V(py1);
    quad([X0, pyTop, Z1], [X1, pyTop, Z1], [X0, y0, Z1], [X1, y0, Z1], [sA, T], [sB, T], [sA, B], [sB, B], 1);
    quad([X1, pyTop, Z0], [X0, pyTop, Z0], [X1, y0, Z0], [X0, y0, Z0], [sA, T], [sB, T], [sA, B], [sB, B], 0.7);
    quad([X1, pyTop, Z1], [X1, pyTop, Z0], [X1, y0, Z1], [X1, y0, Z0], [sA, T], [sB, T], [sA, B], [sB, B], 0.86);
    quad([X0, pyTop, Z0], [X0, pyTop, Z1], [X0, y0, Z0], [X0, y0, Z1], [sA, T], [sB, T], [sA, B], [sB, B], 0.86);
    quad([X0, pyTop, Z0], [X1, pyTop, Z0], [X0, pyTop, Z1], [X1, pyTop, Z1], [sA, T], [sB, T], [sA, T], [sB, T], 1.06);
  };
  if (nb.w) half(true, 0, 8);
  if (nb.e) half(true, 8, 16);
  if (nb.n) half(false, 0, 8);
  if (nb.s) half(false, 8, 16);
  // poste del medio: donde dobla, termina o se cruza (un tramo recto norte-sur ya trae sus postes en el dibujo)
  if (nb.n && nb.s && !nb.e && !nb.w) return;
  post(cx, cz, posts[0] ?? Math.round((px0 + px1) / 2) - 1, h + 0.05);
}
/**
 * Los postes del dibujo: tramos de columnas que pintan de arriba abajo casi tanto como la más pintada (en un cerco,
 * los postes; los travesaños solo pintan unas filas). Devuelve la primera columna de cada poste.
 */
/** Los travesaños del dibujo: tramos de filas pintadas casi de punta a punta, como [fila de arriba, fila de abajo). */
const railCache = new WeakMap<HTMLCanvasElement, [number, number][]>();
function railRows(cv: HTMLCanvasElement) {
  let list = railCache.get(cv);
  if (list) return list;
  const d = pixels(cv), w = cv.width, sc = cv.height / 16;
  const full = (y: number) => { let n = 0; for (let x = 0; x < w; x++) if (d[(Math.floor((y + 0.5) * sc) * w + x) * 4 + 3] > 128) n++; return n >= w * 0.85; };
  list = [];
  for (let y = 0; y < 16; y++) if (full(y)) { const last = list[list.length - 1]; if (last && last[1] === y) last[1] = y + 1; else list.push([y, y + 1]); }
  railCache.set(cv, list);
  return list;
}
const postCache = new WeakMap<HTMLCanvasElement, number[]>();
function postColumns(cv: HTMLCanvasElement, bb: [number, number, number, number]) {
  let list = postCache.get(cv);
  if (list) return list;
  const d = pixels(cv), w = cv.width, hh = cv.height, sc = w / 16;
  const count: number[] = [];
  for (let x = 0; x < 16; x++) {
    let n = 0;
    if (x >= Math.floor(bb[0]) && x < Math.ceil(bb[2])) for (let y = 0; y < hh; y++) if (d[(y * w + Math.floor((x + 0.5) * sc)) * 4 + 3] > 128) n++;
    count.push(n);
  }
  const max = Math.max(...count);
  list = [];
  for (let x = 0; x < 16; x++) if (count[x] >= max * 0.8 && !(x > 0 && count[x - 1] >= max * 0.8)) list.push(Math.min(x, 14));
  // una tapia maciza pinta todas sus columnas igual: no tiene postes sueltos
  if (list.length > 4 || count.filter((n) => n >= max * 0.8).length > 8) list = [];
  postCache.set(cv, list);
  return list;
}
/** Pone un mueble o placa; los cercos que doblan o van de norte a sur se arman con railRun. */
function placeFurn(tg: TexGeo, r: Rect, cv: HTMLCanvasElement, tx: number, ty: number, bb: [number, number, number, number], f: Furn, c: string, at: (x: number, y: number) => string | null) {
  if (f.rail) {
    const same = (x: number, y: number) => { const o = at(x, y); return o === c || (o != null && !!furnOf(o)?.rail && kindOf(o) === kindOf(c)); };
    const nb = { n: same(tx, ty - 1), e: same(tx + 1, ty), s: same(tx, ty + 1), w: same(tx - 1, ty) };
    if (nb.n || nb.s) { railRun(tg, r, cv, tx, ty, bb, f, nb); return; }
  }
  foldBox(tg, r, tx, ty, bb, f);
}

// ---------------------------------------------------------------- construir el mapa
interface WorldView {
  map: any; tiles: string[][] | string[]; npcs: any[];
  /** lo que se ve más allá del borde (el comienzo de cada mapa vecino y el monte alrededor), ver game/edge-link.ts */
  ring?: ((x: number, y: number) => RingCell | null) | null; items: any[]; legend: any; player: any;
  emote: any; marks?: any[]; lit: boolean; bike: boolean; flash: number; look: string; zoom: number;
  /** pesca en curso (caña, línea y boya en 3D) o null */
  fishing: Fishing3D | null;
  /** niebla: 'machine' (máquina del PP encendida, densa), 'story' (Cabo Polonio / Quebrada sin despejar), 'weather' (clima) */
  fog: 'machine' | 'story' | 'weather' | null;
  /** niebla de una sala (difusores de la Torre de Niebla): [radio despejado, radio tapado] alrededor del jugador */
  fogRing?: [number, number] | null;
  /** clima exterior actual para oscurecimiento, lluvia 3D y partículas */
  weather?: 'clear' | 'rain' | 'storm' | 'fog';
  /** fracción de niebla del Equipo PP aún presente en el país (0..1, del Medidor de Niebla) */
  ppFog?: number;
  /** punto de control guardado en este mapa (la baliza del mojón de al lado va verde) */
  checkpoint?: { x: number; y: number } | null;
  /** una leyenda del mar (legend.sea): cuánto asomó (0 bajo el agua, 1 arriba) */
  seaRise?: (legend: any) => number;
  /** mar turbio (0 calmo, 1 oscuro y picado), cuando aparece una leyenda del mar */
  murk?: number;
  entityPos: (e: any) => { x: number; y: number };
  tileAt: (x: number, y: number) => string | null;
  /** editor de mapas: cámara libre (centro en casillas y distancia), de día, sin niebla y sin el jugador */
  editor?: EditorCam | null;
}
export interface EditorCam { x: number; z: number; dist: number }
/** Inclinación de la cámara del editor (~57°): se ve el mapa casi desde arriba sin perder el volumen. */
const EDITOR_PITCH = 1.0;

// ---------------------------------------------------------------- peaje (ver data/toll.ts)
let tollRoof: { mat: THREE.MeshStandardMaterial; k: number } | null = null;
let behindFade: { mat: THREE.MeshStandardMaterial; k: number; zones: [number, number, number, number][] } | null = null;
/** Surcos de las parcelas (casilla y su malla), que se ven u ocultan cada cuadro según el mapa. */
let furrows: { x: number; y: number; mesh: THREE.Mesh }[] = [];
/** Una fila del mapa con los surcos vueltos tierra: lo que el 3D arma de una vez. */
const unplow = (r: string | string[]) => (typeof r === 'string' ? r : r.join('')).replaceAll(FURROW, SOIL);
/** Grúa puente (Represa): la plataforma se mueve sin rearmar la escena; la escena se arma siempre con los muelles vacíos. */
const craneless = (m: any, rows: string[]) => (!m.cranes ? rows : rows.map((r, y) => (r.includes(CRANE_DOCK) || r.includes(CRANE_MOVING)
  ? [...r].map((c, x) => (c === CRANE_DOCK ? CRANE_EMPTY : c === CRANE_MOVING ? (m.tiles[y][x] === CRANE_DOCK ? CRANE_EMPTY : m.tiles[y][x]) : c)).join('') : r)));
let cranePlats: { x: number; y: number; mesh: THREE.Mesh }[] = [];
const TOLL_PAVED = new Set([TOLL_H, TOLL_V].flatMap((s) => [s.island, s.open, s.closed, s.nose, s.paved]));
const TC = {
  concrete: new THREE.Color(0xd4d0c4), booth: new THREE.Color(0xf4f6f8), blue: new THREE.Color(0x1f4fa8), glass: new THREE.Color(0x8ac8e8),
  yellow: new THREE.Color(0xf2c02a), red: new THREE.Color(0xd8302a), white: new THREE.Color(0xf4f2ea), dark: new THREE.Color(0x1a1a22),
  roof: new THREE.Color(0xdfe3e8), steel: new THREE.Color(0x8a8a92), cone: new THREE.Color(0xf07a1a), green: new THREE.Color(0x4af060), lamp: new THREE.Color(0xf03a3a),
};
/**
 * La plaza de peaje en 3D: islas con su cabina, barreras (bajas en los carriles cerrados, arriba en los abiertos), la valla
 * de hormigón, las patas del cartel y el techo con su luz por carril (verde abierto, rojo cerrado). Todo se ubica con
 * r = a lo largo de la fila de cabinas y t = en el sentido de la ruta; en una ruta este-oeste la fila va de norte a sur.
 */
function buildToll(m, parts: THREE.BufferGeometry[], glow: THREE.BufferGeometry[], fade: THREE.BufferGeometry[]) {
  const T0 = m.toll;
  const V = !!T0.vertical;
  const P = V ? TOLL_V : TOLL_H;
  const piece = (list: THREE.BufferGeometry[], cx: number, cz: number, r: number, y: number, t: number, sr: number, sy: number, st: number, col: THREE.Color, jitter = 0.04) => {
    const g = V ? box(st, sy, sr) : box(sr, sy, st);
    const x = cx + (V ? t : r), z = cz + (V ? r : t);
    list.push(paint(at(g, x, liftAt(x, z) + y, z), col, jitter, Math.round(x * 7 + z * 3)));
  };
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const c = m.tiles[y][x];
    if (!TOLL_FLOOR.has(c)) continue;
    const cx = x + 0.5, cz = y + 0.5;
    if (c === P.island) {
      piece(parts, cx, cz, 0, 0.06, 0, 0.56, 0.12, 1, TC.concrete);
      piece(parts, cx, cz, 0, 0.5, 0, 0.46, 0.8, 0.6, TC.booth, 0.02);
      piece(parts, cx, cz, 0, 0.95, 0, 0.52, 0.1, 0.66, TC.blue, 0.02);
      for (const s of [-1, 1]) piece(parts, cx, cz, s * 0.235, 0.55, 0, 0.02, 0.32, 0.4, TC.glass, 0);
    } else if (c === P.nose) {
      piece(parts, cx, cz, 0, 0.06, 0, 0.46, 0.12, 1, TC.concrete);
      for (const t of [-0.3, 0, 0.3]) piece(parts, cx, cz, 0, 0.125, t, 0.4, 0.015, 0.12, TC.yellow, 0);
      parts.push(paint(at(new THREE.CylinderGeometry(0.06, 0.07, 0.42, 6), cx, liftAt(cx, cz) + 0.33, cz), TC.yellow, 0.02, x));
    } else if (c === P.barrier) {
      piece(parts, cx, cz, 0, 0.2, 0, 1, 0.4, 0.3, TC.concrete, 0.05);
      piece(parts, cx, cz, 0, 0.42, 0, 1, 0.06, 0.16, TC.concrete.clone().multiplyScalar(1.08), 0.03);
    } else if (c === P.open || c === P.closed) {
      piece(parts, cx, cz, -0.4, 0.3, 0, 0.1, 0.6, 0.1, TC.yellow);
      if (c === P.closed) {
        for (let i = 0; i < 4; i++) piece(parts, cx, cz, -0.3 + i * 0.2, 0.52, 0, 0.2, 0.06, 0.06, i % 2 ? TC.white : TC.red, 0);
        for (const [r, t] of [[-0.1, -0.33], [0.2, 0.33]]) {
          const px = cx + (V ? t : r), pz = cz + (V ? r : t);
          parts.push(paint(at(new THREE.ConeGeometry(0.08, 0.24, 6), px, liftAt(px, pz) + 0.12, pz), TC.cone, 0.02, x));
        }
      } else for (let i = 0; i < 4; i++) piece(parts, cx, cz, -0.4, 0.66 + i * 0.2, 0, 0.06, 0.2, 0.06, i % 2 ? TC.white : TC.red, 0);
    }
  }
  // patas del cartel azul (el cartel en sí es un plano con su dibujo, ver build)
  if (T0.board) for (const dx of [0.25, TOLL_BOARD.length - 0.25]) { const x = T0.board.x + dx, z = T0.board.y + 0.5; parts.push(paint(at(box(0.08, 1.1, 0.08), x, liftAt(x, z) + 0.55, z), TC.steel, 0.02, dx)); }
  // techo: una losa sobre toda la fila, con su frente azul a los dos lados y pilares en las islas
  const H0 = 1.55;
  const lo = T0.lo, hi = T0.hi + 1, mid = (lo + hi) / 2, len = hi - lo;
  const a0 = T0.a + 0.5;
  const rc = (r: number, t: number) => (V ? [a0 + t, r] : [r, a0 + t]);
  const [mx, mz] = rc(mid, 0);
  const base = liftAt(mx, mz);
  const slab = (r: number, y: number, t: number, sr: number, sy: number, st: number, col: THREE.Color, list = fade) => {
    const [x, z] = rc(r, t);
    list.push(paint(at(V ? box(st, sy, sr) : box(sr, sy, st), x, base + y, z), col, 0.02, Math.round(r * 5)));
  };
  slab(mid, H0, 0, len + 0.2, 0.1, 1.3, TC.roof);
  for (const s of [-1, 1]) slab(mid, H0 - 0.04, s * 0.66, len + 0.24, 0.3, 0.06, TC.blue);
  for (const i of T0.islands) { const r = (V ? i.y : i.x) + 0.5; for (const s of [-1, 1]) slab(r, H0 / 2, s * 0.42, 0.1, H0, 0.1, TC.steel, parts); }
  // luces de cada carril: en el frente (de los dos lados) y una grande arriba del techo, que se ve desde la cámara
  for (const l of T0.lanes) {
    const r = (V ? l.y : l.x) + 0.5;
    const col = l.open ? TC.green : TC.lamp;
    for (const s of [-1, 1]) {
      slab(r, H0 - 0.04, s * 0.7, 0.34, 0.18, 0.04, TC.dark, parts);
      const [x, z] = rc(r, s * 0.73);
      glow.push(paint(at(new THREE.SphereGeometry(0.075, 8, 6), x, base + H0 - 0.04, z), col, 0));
    }
    const [x, z] = rc(r, 0);
    glow.push(paint(at(V ? box(0.4, 0.05, 0.3) : box(0.3, 0.05, 0.4), x, base + H0 + 0.08, z), col, 0));
  }
}
// Clave de los casilleros del mapa (sin surcos ni grúas): solo se rearma cuando cambia alguna fila. Antes se unía el mapa
// entero en un texto nuevo en cada cuadro, basura para el recolector.
let keyRows: any[] = [];
let keyMap = '';
let keyCached = '';
const keyOf = (m: any, rows: any[]) => m.id + '|' + craneless(m, rows.map(unplow)).join('/');
function tilesKey(m: any, rows: any[]) {
  let same = m.id === keyMap && rows.length === keyRows.length;
  for (let i = 0; same && i < rows.length; i++) same = typeof rows[i] === 'string' && rows[i] === keyRows[i];
  if (same) return keyCached;
  keyMap = m.id;
  keyRows = rows.slice();
  keyCached = keyOf(m, rows);
  return keyCached;
}
function build(v: WorldView) {
  const steps = buildSteps(v);
  while (!steps.next().done);
  scene.add(staticGroup!);
}
/** Arma la escena del mapa en `staticGroup` (y el resto del estado de la escena) de a pasos: cada `yield` es un lugar
 * donde prebuild3D puede cortar y seguir en el cuadro siguiente. No la agrega a `scene`. */
function* buildSteps(v: WorldView): Generator<void, void, void> {
  // la escena anterior ya la guardó o liberó drawWorld3D (sceneCache)
  staticTex.length = 0;
  staticMats.length = 0;
  glowNightMat = null;
  bldMesh = null;
  bldWallMesh = null;
  bldFade = null;
  const m = v.map;
  // los surcos de las parcelas (Colonización) se prenden y apagan sin rearmar la escena: el suelo es siempre la tierra
  const tiles = craneless(m, (v.tiles as any[]).map(unplow)) as any;
  const W = m.w, H = m.h;
  const theme = m.theme ?? null;
  const parts: THREE.BufferGeometry[] = [];
  const windParts: THREE.BufferGeometry[] = [];
  const metalParts: THREE.BufferGeometry[] = [];
  const glassParts: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const glowNight: THREE.BufferGeometry[] = [];
  const waterfallGeo: THREE.BufferGeometry[] = [];
  const foamGeo: THREE.BufferGeometry[] = [];
  const atlas = new Atlas();
  const tg = new TexGeo();
  const fg = new TexGeo(); // muebles: su dibujo recortado (con transparencia)
  const sprites: { c: string; x: number; y: number; lift: number }[] = [];
  lampSpots = [];
  lampHalos = [];
  spinners = [];
  flames = [];
  const pendingSpinners: { x: number; y: number; z: number; obj: THREE.Object3D; speed: number }[] = [];
  const pendingFlames: { x: number; y: number; z: number; obj: THREE.Object3D; phase: number }[] = [];
  resetCheckpoints();
  const cpGroup = new THREE.Group(); // balizas de los mojones (checkpoint-3d.ts), animadas
  const ch = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? null : tiles[y][x]);
  const isWater = (x, y) => { const c = ch(x, y); return c != null && kindOf(c) === 'water'; };
  // Suelo: una grilla de vértices con relieve leve; las orillas bajan hacia el agua.
  // Plateaus: a corner of the grid takes the lowest height of the cells round it, so the edge cells (the cliffs)
  // slope down and the tops stay flat.
  const lev = (x: number, y: number) => (m.indoor ? 0 : elevAt(m, x, y));
  const gh = (vx: number, vy: number) => {
    let low = 99;
    for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) if (ch(vx + dx, vy + dy) != null) low = Math.min(low, lev(vx + dx, vy + dy));
    return gh0(vx, vy) + (low === 99 ? 0 : low * LEVEL_H);
  };
  const gh0 = (vx: number, vy: number) => {
    let w = 0, n = 0, hard = false, paths = 0;
    for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
      const c = ch(vx + dx, vy + dy);
      if (c == null) continue;
      n++;
      if (PATHS.has(c)) paths++;
      if (kindOf(c) === 'water') w++;
      const k = kindOf(c);
      if (k !== 'ground' && k !== 'grass' && k !== 'flowers' && k !== 'tree') hard = true;
      if (c === '=' || c === 'c' || c === 'b' || c === '_' || c === '0') hard = true;
      if (TOLL_FLOOR.has(c)) hard = true;
    }
    if (n && w === n) return -0.32;
    if (w) return -0.1;
    if (n && paths === n && !m.indoor) return -0.05; // los caminos van apenas hundidos: se marcan solos
    if (m.indoor || hard) return 0;
    return (rnd(vx, vy, 9) - 0.5) * 0.14;
  };
  // Plantas y cosas chicas del suelo que en 3D tienen su modelo (girasoles, totoras, flores...): su dibujo 2D no va
  // en la textura del suelo (si no, se ven dos veces); debajo va el suelo que las rodea, como bajo cualquier objeto.
  const has3D = (c: string) => {
    const k = kindOf(c);
    if (k === 'flowers') return true; // las flores se arman en 3D (case 'flowers')
    if (k !== 'ground' || !PROPS_3D[c]) return false;
    const th = theme ? (THEMES as any)[theme] : null;
    return !(th && Object.prototype.hasOwnProperty.call(th, c) && !sameInTheme(theme, c));
  };
  // las piezas de un dibujo grande del editor (puente, etc.) no son suelo liso: si se usaran de fondo de las flores vecinas, el dibujo se repite
  const plainGround = (c: string) => (kindOf(c) === 'ground' || kindOf(c) === 'door') && !has3D(c) && !GROUP_PIECES.has(c);
  const groundColor = (x: number, y: number) => {
    const c = tiles[y][x];
    const k = kindOf(c);
    const under = groundFor(tiles, x, y, m.ground, theme);
    if ((k === 'ground' || k === 'grass' || k === 'flowers' || k === 'door' || k === 'ledge') && !has3D(c)) {
      const key = `g|${theme}|${c}|${under}`;
      return avgColor(key, tileCanvas(c, 0, theme, under));
    }
    if (typeof under === 'string' && under !== '~') return avgColor(`g|${theme}|${under}`, tileCanvas(under, 0, theme, false));
    // bajo un objeto va el mismo suelo que lo rodea (en interiores es el piso de la sala, no pasto)
    for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1], [1, 1], [-1, 1]]) {
      const n = ch(x + dx, y + dy);
      if (n != null && plainGround(n)) {
        const u2 = groundFor(tiles, x + dx, y + dy, m.ground, theme);
        return avgColor(`g|${theme}|${n}|${u2}`, tileCanvas(n, 0, theme, u2));
      }
    }
    const base = m.indoor ? 'i' : '.';
    return avgColor(`g|${theme}|${base}`, tileCanvas(base, 0, theme, false));
  };
  // Cara de elevación en 3D: en vez de tapar los 4 lados con el sprite de borde 'K', se conserva el suelo natural
  // (pasto/tierra/arena) en los bordes norte y laterales, y solo la caída sur lleva un talud limpio bajo labio de pasto.
  const elevFace = (base: HTMLCanvasElement, d: number): HTMLCanvasElement => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = T;
    const g = cv.getContext('2d')!;
    g.drawImage(base, 0, 0);
    if (d & 4) {
      // talud sur: el pasto/suelo asoma arriba (5 px) y debajo baja una barranca limpia de tierra y piedra
      g.fillStyle = 'rgba(255,244,210,0.32)'; g.fillRect(0, 4, T, 1);
      g.fillStyle = '#4e3522'; g.fillRect(0, 5, T, 1);
      g.fillStyle = '#7e5c3e'; g.fillRect(0, 6, T, T - 6);
      g.fillStyle = '#98724e'; g.fillRect(0, 7, T, 2); g.fillRect(0, 11, T, 1);
      g.fillStyle = '#62452c'; g.fillRect(0, 10, T, 1); g.fillRect(0, 14, T, 2);
      g.fillStyle = '#563b24';
      for (let x = 2; x < T; x += 6) g.fillRect(x, 8, 1, 2);
      for (let x = 5; x < T; x += 6) g.fillRect(x, 12, 1, 2);
    }
    if (d & 8) { g.fillStyle = 'rgba(46,32,20,0.34)'; g.fillRect(0, 0, 2, T); g.fillStyle = 'rgba(255,244,210,0.18)'; g.fillRect(2, 0, 1, T); }
    if (d & 2) { g.fillStyle = 'rgba(38,26,16,0.38)'; g.fillRect(T - 2, 0, 2, T); g.fillStyle = 'rgba(255,244,210,0.16)'; g.fillRect(T - 3, 0, 1, T); }
    return cv;
  };
  // el dibujo 2D del suelo de cada casillero (bajo un objeto, el suelo que lo rodea)
  const groundTile = (x: number, y: number): [string, () => HTMLCanvasElement] => {
    const c = tiles[y][x];
    const k = kindOf(c);
    if (TOLL_PAVED.has(c)) return [`g|toll|${c}`, () => tileCanvas(c, 0, null, false)]; // el piso del peaje (carriles, islas)
    if (k === 'water') return ['g|~', () => tileCanvas('~', 0, null, false)];
    const under = groundFor(tiles, x, y, m.ground, theme);
    const natural = (): [string, () => HTMLCanvasElement] => {
      if ((k === 'ground' || k === 'grass' || k === 'flowers' || k === 'door' || k === 'ledge') && !has3D(c)) {
        // afuera, los bordes de camino, arena y pastizal son piezas propias (ver edges.ts)
        if (!m.indoor) { const th = themeOf(m, c); return [`g|${th}|${pieceKey(tiles, x, y, th)}|${under}|${m.ground ?? ''}`, () => cellCanvas(tiles, x, y, 0, th, under, m.ground ?? null)]; }
        return [`g|${theme}|${c}|${under}`, () => tileCanvas(c, 0, theme, under)];
      }
      if (typeof under === 'string' && under !== '~') return [`g|${theme}|${under}`, () => tileCanvas(under, 0, theme, false)];
      for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1], [1, 1], [-1, 1]]) {
        const n = ch(x + dx, y + dy);
        if (n != null && plainGround(n)) {
          const u2 = groundFor(tiles, x + dx, y + dy, m.ground, theme);
          return [`g|${theme}|${n}|${u2}`, () => tileCanvas(n, 0, theme, u2)];
        }
      }
      const base = m.indoor ? 'i' : '.';
      return [`g|${theme}|${base}`, () => tileCanvas(base, 0, theme, false)];
    };
    const [nk, nc] = natural();
    if (!m.indoor && cliffAt(m, tiles, x, y)) {
      const d = dropSides(m, x, y) & (2 | 4 | 8);
      if (d) return [`${nk}|el${d}`, () => elevFace(nc(), d)];
    }
    return [nk, nc];
  };
  {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const [gk, gc] = groundTile(x, y);
      const r = atlas.rect(gk, gc);
      const h00 = gh(x, y), h10 = gh(x + 1, y), h01 = gh(x, y + 1), h11 = gh(x + 1, y + 1);
      const [u0, v0, u1, v1] = r;
      const A = [x, h00, y], B = [x + 1, h10, y], C = [x, h01, y + 1], D = [x + 1, h11, y + 1];
      const uA = [u0, v1], uB = [u1, v1], uC = [u0, v0], uD = [u1, v0];
      const slopeShade = !m.indoor && cliffAt(m, tiles, x, y) ? 0.91 : 1;
      const k1 = (1 + (rnd(x, y, 1) - 0.5) * 0.06) * slopeShade, k2 = (1 + (rnd(x, y, 2) - 0.5) * 0.06) * slopeShade;
      if ((x + y) % 2) { tg.tri([A, C, B], [uA, uC, uB], k1); tg.tri([B, C, D], [uB, uC, uD], k2); }
      else { tg.tri([A, C, D], [uA, uC, uD], k1); tg.tri([A, D, B], [uA, uD, uB], k2); }
    }
  }
  // la altura del suelo en cualquier punto (interpolada entre las esquinas), para lo que se para encima
  liftAt = m.elev && !m.indoor ? (px: number, pz: number) => {
    const vx = Math.max(0, Math.min(W - 1, Math.floor(px))), vz = Math.max(0, Math.min(H - 1, Math.floor(pz)));
    const fx = Math.max(0, Math.min(1, px - vx)), fz = Math.max(0, Math.min(1, pz - vz));
    const a = gh(vx, vz) * (1 - fx) + gh(vx + 1, vz) * fx, b = gh(vx, vz + 1) * (1 - fx) + gh(vx + 1, vz + 1) * fx;
    return Math.max(0, a * (1 - fz) + b * fz);
  } : m.stairs?.length ? (px: number, pz: number) => stairLift(m.stairs, px, pz) : () => 0; // en la torre se sube por los tramos de escalera
  // Agua: una lámina que ondula, por encima del lecho.
  const waterGeo: THREE.BufferGeometry[] = [];
  // Edificios afuera: cada columna de techo + fachada se arma como una casa 3D con su propio pixel art
  // (fachada vertical con puerta, ventanas, cruz de la policlínica o emblema del gimnasio; techo a dos aguas).
  yield;
  const bld: Set<number> & { look?: BldLook } = m.indoor ? new Set<number>() : buildBuildings(m, tiles, theme, parts, groundColor, lev);
  const bldLook: BldLook = bld.look ?? { zones: [], bidAt: () => null };
  // Objetos low-poly (props-3d.ts) en lugar del cartel pixel art. Si el tema del mapa redibuja ese tile como otra
  // cosa (la N de los gimnasios no es una maceta), queda el cartel.
  const propCtx: Omit<PropCtx, 'x' | 'y'> = {
    parts, wind: windParts, metal: metalParts, glass: glassParts, glow, glowNight, water: waterGeo, ch, facadeH: FACADE_H,
    bldBelow: (x, y) => { let n = 0; while (isBld(tiles, W, H, x, y + 1 + n)) n++; return n; },
    lamp: (x, y, z, color, always) => { lampSpots.push({ x, y: y + LIFT, z, color, always }); },
    spinner: (x, y, z, obj, speed = 1.6) => { pendingSpinners.push({ x, y: y + LIFT, z, obj, speed }); },
    flame: (x, y, z, obj) => { pendingFlames.push({ x, y: y + LIFT, z, obj, phase: x * 2.3 + z * 1.7 }); },
  };
  const lowPoly = (c: string, x: number, y: number) => {
    const gen = PROPS_3D[c];
    if (!gen) return false;
    const th = theme ? (THEMES as any)[theme] : null;
    if (th && Object.prototype.hasOwnProperty.call(th, c) && !sameInTheme(theme, c)) return false;
    return gen({ ...propCtx, x, y }) !== false;
  };
  // Objetos altos que tapan al jugador (la azotea y la cúpula arriba de un edificio, una torre, el estadio): van aparte,
  // con el edificio al que pertenecen o con su propio grupo, y se vuelven transparentes como los edificios (fadeByBuilding).
  const fadeParts: THREE.BufferGeometry[] = [];
  const groupBid = new Map<number, number>();
  const FADE_MIN_H = 1.3;
  const fadeProp = (c: string, x: number, y: number) => {
    const gen = PROPS_3D[c];
    if (!gen || m.indoor) return lowPoly(c, x, y);
    const th = theme ? (THEMES as any)[theme] : null;
    if (th && Object.prototype.hasOwnProperty.call(th, c) && !sameInTheme(theme, c)) return false;
    const tmp: THREE.BufferGeometry[] = [];
    if (gen({ ...propCtx, parts: tmp, x, y }) === false) return false;
    if (!tmp.length) return true;
    let top = 0;
    for (const g of tmp) { g.computeBoundingBox(); top = Math.max(top, g.boundingBox!.max.y - LIFT); }
    // arriba de un edificio: el que está debajo (bajando por las piezas iguales, como varias filas de azotea)
    let yy = y + 1;
    while (yy < H && tiles[yy][x] !== undefined && kindOf(tiles[yy][x]) === kindOf(c) && !isBld(tiles, W, H, x, yy)) yy++;
    let bidHere = isBld(tiles, W, H, x, yy) ? bldLook.bidAt(x, yy) : null;
    if (bidHere == null && top < FADE_MIN_H) { parts.push(...tmp); return true; }
    const rowsHidden = Math.ceil(top / FACADE_H);
    if (bidHere == null) {
      // grupo de casilleros iguales pegados (las gradas del estadio, un lienzo de muralla): una sola zona
      const key = y * W + x;
      if (!groupBid.has(key)) {
        const q = [[x, y]];
        let x0 = x, x1 = x, y0 = y, y1 = y;
        groupBid.set(key, bldLook.zones.length);
        while (q.length) {
          const [qx, qy] = q.pop()!;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = qx + dx, ny = qy + dy, nk = ny * W + nx;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H || tiles[ny][nx] !== c || groupBid.has(nk)) continue;
            groupBid.set(nk, bldLook.zones.length); q.push([nx, ny]);
            x0 = Math.min(x0, nx); x1 = Math.max(x1, nx); y0 = Math.min(y0, ny); y1 = Math.max(y1, ny);
          }
        }
        bldLook.zones.push([x0, x1, y1, y1 - 1]);
      }
      bidHere = groupBid.get(key)!;
    }
    const z = bldLook.zones[bidHere];
    z[2] = Math.min(z[2], y - rowsHidden + 1);
    for (const g of tmp) { g.setAttribute('aBid', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(bidHere), 1)); fadeParts.push(g); }
    return true;
  };
  // Muebles y objetos de uso con modelo propio (furniture-3d.ts); si no tienen (o no en este tema), van doblados (foldBox)
  const behind: THREE.BufferGeometry[] = [];
  const behindZones: [number, number, number, number][] = [];
  const fade = { parts: behind, zone: (x0: number, y0: number, x1: number, y1: number) => { behindZones.push([x0, y0, x1, y1]); } };
  const furn3D = (c: string, x: number, y: number) => {
    const gen = FURN_3D[c];
    return !!gen && gen({ parts, glow, fade, ch, theme, x, y }) !== false;
  };
  yield;
  // Objetos de cada tile
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (x === 0) yield;
    if (bld.has(y * W + x)) continue;
    const c: string = tiles[y][x];
    if (TOLL_FLOOR.has(c)) continue; // el peaje se arma aparte (buildToll)
    if (m.stairs?.some((o) => o.x === x && o.y === y)) continue; // las escaleras de varios tramos se arman aparte (buildStairs)
    const k = kindOf(c);
    const cx = x + 0.5, cz = y + 0.5;
    const objKey = `o|${theme}|${c}`;
    const fallback = groundColor(x, y);
    const colors = () => mainColors(objKey, () => tileWithoutGround(c, 0, theme), fallback);
    const h0 = 0;
    LIFT = m.elev && !m.indoor && k !== 'water' ? lev(x, y) * LEVEL_H - (cliffAt(m, tiles, x, y) ? LEVEL_H / 2 : 0) : 0;
    switch (k) {
      case 'water': {
        const q = new THREE.PlaneGeometry(1, 1, 2, 2);
        q.rotateX(-Math.PI / 2);
        q.translate(cx, -0.12, cz);
        // Agua profunda ('ӫ'): color más oscuro por vértice, mezclado con las celdas vecinas para que el borde sea gradual
        const pos = q.getAttribute('position');
        const col = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
          const vx = Math.round((pos.getX(i) - cx + 0.5) * 2) / 2, vz = Math.round((pos.getZ(i) - cz + 0.5) * 2) / 2;
          let deep = 0, n = 0;
          for (const dx of vx === 0 ? [-1, 0] : vx === 1 ? [0, 1] : [0]) for (const dy of vz === 0 ? [-1, 0] : vz === 1 ? [0, 1] : [0]) {
            const nc = ch(x + dx, y + dy);
            if (nc == null || kindOf(nc) !== 'water') { deep += 0; n++; continue; }
            deep += nc === 'ӫ' ? 1 : 0; n++;
          }
          const f = n ? deep / n : 0, k = 1 - f * 0.62;
          col[i * 3] = k * (1 - f * 0.1); col[i * 3 + 1] = k * (1 - f * 0.05); col[i * 3 + 2] = k;
        }
        q.setAttribute('color', new THREE.BufferAttribute(col, 3));
        waterGeo.push(q);
        // Animated shoreline foam strips where water touches dry land
        if (!m.indoor && c !== 'Ϡ') {
          const addFoam = (fx: number, fz: number, fw: number, fd: number) => {
            const fg2 = new THREE.PlaneGeometry(fw, fd);
            fg2.rotateX(-Math.PI / 2);
            fg2.translate(fx, -0.095, fz);
            foamGeo.push(fg2);
          };
          if (y > 0 && !isWater(x, y - 1)) addFoam(cx, y + 0.1, 0.96, 0.18);
          if (y + 1 < H && !isWater(x, y + 1)) addFoam(cx, y + 0.9, 0.96, 0.18);
          if (x > 0 && !isWater(x - 1, y)) addFoam(x + 0.1, cz, 0.18, 0.96);
          if (x + 1 < W && !isWater(x + 1, y)) addFoam(x + 0.9, cz, 0.18, 0.96);
        }
        if (c === 'զ') for (let i = 0; i < 4; i++) { // espuma al pie del vertedero
          const fg2 = new THREE.IcosahedronGeometry(0.12 + rnd(x, y, i) * 0.1, 0); fg2.scale(1, 0.35, 1);
          parts.push(paint(at(fg2, x + 0.15 + rnd(x, y, i + 4) * 0.7, -0.06, y + 0.15 + rnd(x, y, i + 8) * 0.7, rnd(x, y, i) * 6), new THREE.Color(0xf4fbff), 0.04, i));
        }
        if (c === 'Ӥ') parts.push(paint(at(new THREE.DodecahedronGeometry(0.32, 0), cx, -0.05, cz, x), new THREE.Color(0x7a7a84), 0.1, x));
        if (c === 'Ӣ') {
          parts.push(paint(at(new THREE.CylinderGeometry(0.14, 0.18, 0.5, 6), cx, 0.1, cz), new THREE.Color(0xe0263a), 0.05, x));
          glowNight.push(paint(at(new THREE.SphereGeometry(0.07, 6, 4), cx, 0.42, cz), new THREE.Color(0xfff0a0), 0));
          lampSpots.push({ x: cx, y: 0.5, z: cz, color: 0xffe880, always: false });
        }
        if (c === 'Ϡ') {
          const wf = box(1, 1.4, 0.32);
          wf.translate(cx, LIFT + 0.5, y + 0.16);
          waterfallGeo.push(wf);
          for (let i = 0; i < 3; i++) {
            const sp = new THREE.IcosahedronGeometry(0.14 + rnd(x, y, i) * 0.08, 0); sp.scale(1.2, 0.45, 1);
            parts.push(paint(at(sp, x + 0.2 + i * 0.3, -0.04, y + 0.44, i), new THREE.Color(0xeaf6ff), 0.04, i));
          }
        }
        break;
      }
      case 'tree': {
        const [a, b] = colors();
        const leaf = a.getHSL({ h: 0, s: 0, l: 0 }).l > 0.15 ? a : new THREE.Color(0x3f9a3a);
        const trunk = b.r > b.g ? b : new THREE.Color(0x7a4a2a);
        const g: THREE.BufferGeometry[] = [];
        hostTree(g, cx, cz, c === 'q' ? new THREE.Color(0xd8343a) : leaf, trunk, h0);
        // tronco con su color; las copas llevan las hojas del dibujo 2D del árbol
        parts.push(g[0]);
        const r = atlas.rect(objKey, () => tileWithoutGround(c, 0, theme), leaf);
        for (const q of g.slice(1)) { q.computeBoundingBox(); const bb = q.boundingBox!; tg.add(q, r, 'front', { x0: bb.min.x, y0: bb.min.y, z0: bb.min.z, w: bb.max.x - bb.min.x, h: bb.max.y - bb.min.y, d: bb.max.z - bb.min.z }, [0.35, 1], x + y); }
        break;
      }
      case 'palm': palm(parts, cx, cz, new THREE.Color(0x4aa83a), new THREE.Color(0x9a6a3a), h0, windParts); break;
      case 'bush': {
        const [a] = colors();
        const r = atlas.rect(objKey, () => tileWithoutGround(c, 0, theme), a);
        const g = at(new THREE.IcosahedronGeometry(0.5, 0), cx, 0.35, cz, rnd(x, y) * 6);
        tg.add(g, r, 'front', { x0: cx - 0.5, y0: -0.15, z0: cz - 0.5, w: 1, h: 1, d: 1 }, [0, 1], x);
        break;
      }
      case 'rock': {
        const [a] = colors();
        const s = 0.75 + rnd(x, y, 3) * 0.35;
        const g = new THREE.DodecahedronGeometry(0.45, 0);
        g.scale(1, 0.75, 1);
        at(g, cx, 0.28 * s, cz, rnd(x, y) * 6, s);
        const r = atlas.rect(objKey, () => tileWithoutGround(c, 0, theme), a);
        tg.add(g, r, 'front', { x0: cx - 0.45 * s, y0: 0, z0: cz - 0.45 * s, w: 0.9 * s, h: 0.65 * s, d: 0.9 * s }, [0.1, 0.9], x + y);
        break;
      }
      case 'cliff': {
        const [a] = colors();
        const hh = m.indoor ? 1.1 : 1.2 + rnd(x, y, 8) * 0.25;
        const r = atlas.rect(objKey, () => tileWithoutGround(c, 0, theme), a);
        tg.add(at(box(1, hh, 1), cx, hh / 2, cz), r, 'box', { x0: x, y0: 0, z0: y, w: 1, h: hh, d: 1 }, [0, 1], x * 3 + y);
        break;
      }
      case 'roof': {
        const [a, b] = colors();
        const hh = 1.75;
        parts.push(paint(at(box(1, hh - 0.25, 1), cx, (hh - 0.25) / 2, cz), b.clone().lerp(new THREE.Color(0xf2e6d0), 0.4), 0.05, x));
        // techo a dos aguas cuando hay techo arriba y abajo; tapa plana en los bordes
        const above = ch(x, y - 1), below = ch(x, y + 1);
        const ridge = above && kindOf(above) === 'roof' && below && kindOf(below) === 'roof';
        const cap = box(1.04, ridge ? 0.5 : 0.28, 1.04);
        parts.push(paint(at(cap, cx, hh - 0.25 + (ridge ? 0.25 : 0.14), cz), a, 0.06, x + y));
        break;
      }
      case 'wall': {
        // muros de interiores (los edificios de afuera los arma buildBuildings): llevan su dibujo, con cuadros y relojes
        // Solo el muro del fondo de cada sala (con piso adelante) va alto y muestra su dibujo de frente; el resto
        // queda bajo, como una maqueta cortada, para que ningún muro tape al jugador ni la sala de adelante.
        if ((c === 'Ϫ' || c === 'ԩ' || c === 'ԯ') && furn3D(c, x, y)) break; // puertas con modelo propio (barco, estudio y dirección de la radio)
        const [a] = colors();
        const below = ch(x, y + 1);
        // es muro de fondo si adelante no hay otro muro (un mueble contra la pared no lo baja)
        const back = !m.indoor || (below != null && kindOf(below) !== 'wall' && kindOf(below) !== 'cliff' && kindOf(below) !== 'roof');
        // el muro de fondo de la sala (macizo hasta el borde de arriba) va alto; los tabiques de adentro, a media altura
        let outer = true;
        for (let yy = y - 1; yy >= 0 && outer; yy--) if (!TILE_INFO[ch(x, yy) ?? 'x']?.solid) outer = false;
        const hh = m.indoor ? (back ? (outer ? 1.05 : 0.55) : 0.3) : 1.5;
        const r = atlas.rect(`w|${theme}|${c}`, () => tileCanvas(c, 0, theme, false), a);
        // la tapa del muro va lisa: con el dibujo encima, ventanas, cuadros y relojes se veían dos veces
        const capCol = wallCap(`w|${theme}|${c}`, tileCanvas(c, 0, theme, false));
        const cap = atlas.rect(`wc|${capCol.getHexString()}`, () => solidCanvas(capCol));
        tg.add(at(box(1, hh, 1), cx, hh / 2, cz), r, 'box', { x0: x, y0: 0, z0: y, w: 1, h: hh, d: 1 }, [0, 1], x + y, cap);
        if (theme === 'frigorifico' && m.indoor && back && outer && c === 'x') frigoPipes(parts, glow, x, y, ch);
        if (c === 'Ԭ' && back && outer) furn3D(c, x, y); // la caja encendida del cartel de «al aire»
        break;
      }
      case 'door': {
        if (furn3D(c, x, y)) break; // puertas con modelo propio (la de la cámara de frío)
        const above = ch(x, y - 1);
        if (above && (kindOf(above) === 'wall' || kindOf(above) === 'roof')) {
          parts.push(paint(at(box(0.62, 0.95, 0.08), cx, 0.48, y + 0.04), new THREE.Color(0x5a3418), 0.04, x));
          parts.push(paint(at(box(0.78, 0.1, 0.16), cx, 1.0, y + 0.06), new THREE.Color(0xe8dcc0), 0.02, x));
        }
        break;
      }
      case 'fence':
      case 'sign':
      case 'lamp': {
        if (k !== 'lamp' && furn3D(c, x, y)) break;
        const f = k === 'lamp' ? null : furnOf(c);
        const cv = f && objectCanvas(c, theme);
        const bb = cv && opaqueBox(`${theme}|${c}`, cv);
        if (f && bb) { placeFurn(fg, atlas.rect(`o|${theme}|${c}`, () => cv), cv, x, y, bb, f, c, ch); break; }
        if (!fadeProp(c, x, y)) sprites.push({ c, x, y, lift: LIFT });
        if (k === 'lamp') lampSpots.push({ x: cx, y: LIFT + 1.38, z: y + 0.65, color: 0xffd890, always: false });
        break;
      }
      case 'grass': {
        const base = groundColor(x, y);
        for (let i = 0; i < 5; i++) {
          const g = new THREE.ConeGeometry(0.1, 0.38 + rnd(x, y, i) * 0.15, 3);
          windParts.push(paintWind(at(g, x + 0.15 + rnd(x, y, i + 10) * 0.7, 0.18, y + 0.15 + rnd(x, y, i + 20) * 0.7, rnd(x, y, i) * 3), base.clone().multiplyScalar(0.8 + rnd(x, y, i + 30) * 0.3), 0.08, i, LIFT));
        }
        break;
      }
      case 'flowers': {
        // el dibujo 2D de las flores ya no va en el suelo (has3D): acá cada flor es tallo, hojita, corola y centro
        const pal = [0xf2e040, 0xf26a8a, 0xffffff, 0xa86af2, 0xf2903a];
        for (let i = 0; i < 5; i++) {
          const fx = x + 0.14 + rnd(x, y, i) * 0.72, fz = y + 0.14 + rnd(x, y, i + 9) * 0.72;
          const h = 0.18 + rnd(x, y, i + 4) * 0.14;
          windParts.push(paintWind(at(new THREE.CylinderGeometry(0.012, 0.016, h, 4), fx, h / 2, fz), new THREE.Color(0x3a8a30), 0.05, i, LIFT));
          windParts.push(paintWind(at(new THREE.ConeGeometry(0.035, 0.09, 3).rotateZ(1.1), fx + 0.03, h * 0.4, fz, rnd(x, y, i + 7) * 6), new THREE.Color(0x4aa03a), 0.05, i, LIFT));
          windParts.push(paintWind(at(new THREE.CylinderGeometry(0.085, 0.06, 0.035, 5).rotateX(0.5), fx, h + 0.015, fz, rnd(x, y, i + 3) * 6), new THREE.Color(pal[(x * 3 + y + i) % 5]), 0.06, i, LIFT));
          windParts.push(paintWind(at(new THREE.OctahedronGeometry(0.03, 0), fx, h + 0.045, fz + 0.01), new THREE.Color(0xf8c830), 0, i, LIFT));
        }
        break;
      }
      case 'ledge': {
        const [a] = colors();
        const r = atlas.rect(`l|${theme}|${c}`, () => tileCanvas(c, 0, theme, groundFor(tiles, x, y, m.ground, theme)), a);
        tg.add(at(box(1, 0.22, 0.4), cx, 0.11, y + 0.3), r, 'box', { x0: x, y0: 0, z0: y + 0.1, w: 1, h: 0.22, d: 0.4 }, [0, 1], x);
        break;
      }
      case 'prop':
      case 'tallprop': {
        if (c === 'Щ') { // mojón de ruta = punto de control: poste alto con baliza (checkpoint-3d.ts)
          checkpointModel(parts, cpGroup, x, y, LIFT);
          lampSpots.push({ x: cx, y: 1.5 + LIFT, z: cz, color: 0xffb040, always: false });
          break;
        }
        if (furn3D(c, x, y)) break;
        const f = k === 'prop' ? furnOf(c) : null;
        const cv = f && objectCanvas(c, theme);
        const bb = cv && opaqueBox(`${theme}|${c}`, cv);
        if (f && bb) { placeFurn(fg, atlas.rect(`o|${theme}|${c}`, () => cv), cv, x, y, bb, f, c, ch); break; }
        if (!fadeProp(c, x, y)) sprites.push({ c, x, y, lift: LIFT });
        if (c === 'П') lampSpots.push({ x: cx, y: LIFT + 0.55, z: y + 0.6, color: 0xff9a40, always: true });
        break;
      }
      case 'ground': if (!furn3D(c, x, y)) lowPoly(c, x, y); break; // girasoles, totoras, paja brava, piedritas (sin su dibujo 2D en el suelo: has3D)
      default: break;
    }
  }
  LIFT = 0;
  if (m.indoor && !m.dark && HOMEY_ROOM.test(m.id ?? '')) wallSconces(m, tiles, parts, glowNight, (l) => lampSpots.push(l));
  if (m.stairs?.length) buildStairs(parts, glow, m.stairs);
  const tollFade: THREE.BufferGeometry[] = [];
  if (m.toll && !m.indoor) buildToll(m, parts, glow, tollFade);
  // Más allá del borde (juego, no editor): el comienzo de cada mapa vecino, alineado con su salida, y el monte que
  // rodea el mapa. Versión liviana: suelo con su dibujo, agua, árboles, matas, piedras y edificios como bloques.
  // Así el mapa no termina en un barranco: el camino sigue y al cruzar no hay corte (ver game/edge-link.ts).
  function* buildRing(ring: (x: number, y: number) => RingCell | null): Generator<void, void, void> {
    const flatGround = (x: number, y: number, key: string, draw: () => HTMLCanvasElement, h: number) => {
      const [u0, v0, u1, v1] = atlas.rect(key, draw);
      const j = (vx: number, vy: number) => h + (h < 0 ? 0 : (rnd(vx, vy, 9) - 0.5) * 0.1);
      const A = [x, j(x, y), y], B = [x + 1, j(x + 1, y), y], C = [x, j(x, y + 1), y + 1], D = [x + 1, j(x + 1, y + 1), y + 1];
      tg.tri([A, C, B], [[u0, v1], [u0, v0], [u1, v1]], 1);
      tg.tri([B, C, D], [[u1, v1], [u0, v0], [u1, v0]], 1);
    };
    for (let y = -RING.n; y < H + RING.s; y++) for (let x = -RING.w; x < W + RING.e; x++) {
      if (x === -RING.w) yield;
      if (x >= 0 && y >= 0 && x < W && y < H) continue;
      const rc = ring(x, y);
      if (!rc) continue;
      const c = rc.c, k = kindOf(c);
      const th = themeOf({ theme: rc.theme, set: rc.set }, c);
      const cx = x + 0.5, cz = y + 0.5;
      const groundOf = () => {
        if (k === 'ground' || k === 'grass' || k === 'door' || k === 'ledge') return [`r|${th}|${c}`, () => tileCanvas(c, 0, th, false)] as const;
        const base = rc.ground && TILE_INFO[rc.ground] && !TILE_INFO[rc.ground].solid ? rc.ground : '.';
        return [`r|${rc.theme}|${base}`, () => tileCanvas(base, 0, rc.theme, false)] as const;
      };
      if (k === 'water') {
        flatGround(x, y, 'g|~', () => tileCanvas('~', 0, null, false), -0.32);
        const q = new THREE.PlaneGeometry(1, 1);
        q.rotateX(-Math.PI / 2);
        q.translate(cx, -0.12, cz);
        const col = new Float32Array(q.getAttribute('position').count * 3).fill(1);
        q.setAttribute('color', new THREE.BufferAttribute(col, 3));
        waterGeo.push(q);
        continue;
      }
      const [gk, gc] = groundOf();
      flatGround(x, y, gk, gc, 0);
      const objKey = `o|${th}|${c}`;
      const colors = () => mainColors(objKey, () => tileWithoutGround(c, 0, th), new THREE.Color(0x5a8a3a));
      switch (k) {
        case 'tree': {
          const [a, b] = colors();
          const leaf = a.getHSL({ h: 0, s: 0, l: 0 }).l > 0.15 ? a : new THREE.Color(0x3f9a3a);
          const trunk = b.r > b.g ? b : new THREE.Color(0x7a4a2a);
          const g: THREE.BufferGeometry[] = [];
          hostTree(g, cx, cz, c === 'q' ? new THREE.Color(0xd8343a) : leaf, trunk, 0);
          parts.push(g[0]);
          const r = atlas.rect(objKey, () => tileWithoutGround(c, 0, th), leaf);
          for (const q of g.slice(1)) { q.computeBoundingBox(); const bb = q.boundingBox!; tg.add(q, r, 'front', { x0: bb.min.x, y0: bb.min.y, z0: bb.min.z, w: bb.max.x - bb.min.x, h: bb.max.y - bb.min.y, d: bb.max.z - bb.min.z }, [0.35, 1], x + y); }
          break;
        }
        case 'palm': palm(parts, cx, cz, new THREE.Color(0x4aa83a), new THREE.Color(0x9a6a3a), 0, windParts); break;
        case 'bush': {
          const [a] = colors();
          const r = atlas.rect(objKey, () => tileWithoutGround(c, 0, th), a);
          tg.add(at(new THREE.IcosahedronGeometry(0.5, 0), cx, 0.35, cz, rnd(x, y) * 6), r, 'front', { x0: cx - 0.5, y0: -0.15, z0: cz - 0.5, w: 1, h: 1, d: 1 }, [0, 1], x);
          break;
        }
        case 'rock': case 'cliff': {
          const [a] = colors();
          const g = new THREE.DodecahedronGeometry(0.45, 0);
          g.scale(1, 0.75, 1);
          parts.push(paint(at(g, cx, 0.28, cz, rnd(x, y) * 6), a, 0.08, x + y));
          break;
        }
        case 'roof': case 'wall': case 'tallprop': {
          const [a, b] = colors();
          const hh = k === 'roof' ? 1.75 : 1.5;
          parts.push(paint(at(box(1, hh, 1), cx, hh / 2, cz), (k === 'roof' ? a : b.clone().lerp(new THREE.Color(0xf2e6d0), 0.4)), 0.05, x + y));
          break;
        }
        case 'grass': {
          const base = avgColor(gk, gc());
          for (let i = 0; i < 3; i++) {
            const g = new THREE.ConeGeometry(0.1, 0.38 + rnd(x, y, i) * 0.15, 3);
            windParts.push(paintWind(at(g, x + 0.15 + rnd(x, y, i + 10) * 0.7, 0.18, y + 0.15 + rnd(x, y, i + 20) * 0.7, rnd(x, y, i) * 3), base.clone().multiplyScalar(0.8 + rnd(x, y, i + 30) * 0.3), 0.08, i, 0));
          }
          break;
        }
        default: break;
      }
    }
  }
  // Fin del mapa: el terreno se corta en un barranco de tierra que baja al vacío, así se ve dónde termina.
  // Por las salidas (m.exits) el suelo sigue hacia afuera como una franja, con flechas en el borde.
  exitMarks = [];
  const openings: { side: string; a: number; b: number }[] = [];
  if (!m.indoor && v.ring) yield* buildRing(v.ring);
  yield;
  if (!m.indoor && !v.ring) {
    const walk = (x: number, y: number) => { const c = ch(x, y); return c != null && !!TILE_INFO[c] && !TILE_INFO[c].solid && kindOf(c) !== 'water'; };
    const quad = (A: number[], B: number[], C: number[], D: number[]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...C, ...B, ...B, ...C, ...D], 3));
      return g;
    };
    const earth = new THREE.Color(0x6e4c30), earthDeep = new THREE.Color(0x4a3220);
    // un lado del borde: de la altura del suelo hasta abajo, con una franja de pasto arriba y tierra abajo
    const skirt = (x0: number, z0: number, x1: number, z1: number, h0: number, h1: number, top: THREE.Color, seed: number) => {
      const lip = 0.22;
      parts.push(paint(quad([x0, h0, z0], [x1, h1, z1], [x0, h0 - lip, z0], [x1, h1 - lip, z1]), top.clone().multiplyScalar(0.72), 0.04, seed));
      parts.push(paint(quad([x0, h0 - lip, z0], [x1, h1 - lip, z1], [x0, -EDGE_DROP * 0.5, z0], [x1, -EDGE_DROP * 0.5, z1]), earth, 0.08, seed + 1));
      parts.push(paint(quad([x0, -EDGE_DROP * 0.5, z0], [x1, -EDGE_DROP * 0.5, z1], [x0, -EDGE_DROP, z0], [x1, -EDGE_DROP, z1]), earthDeep, 0.08, seed + 2));
    };
    for (let x = 0; x < W; x++) {
      skirt(x + 1, 0, x, 0, gh(x + 1, 0), gh(x, 0), groundColor(x, 0), x); // norte (mira hacia -z)
      skirt(x, H, x + 1, H, gh(x, H), gh(x + 1, H), groundColor(x, H - 1), x + 500); // sur
    }
    for (let y = 0; y < H; y++) {
      skirt(0, y, 0, y + 1, gh(0, y), gh(0, y + 1), groundColor(0, y), y + 1000); // oeste
      skirt(W, y + 1, W, y, gh(W, y + 1), gh(W, y), groundColor(W - 1, y), y + 1500); // este
    }
    // aberturas: tramos seguidos de casillas transitables en un lado que tiene salida
    for (const side of ['n', 's', 'w', 'e']) {
      if (!m.exits?.[side]) continue;
      const len = side === 'n' || side === 's' ? W : H;
      const cell = (i: number): [number, number] => (side === 'n' ? [i, 0] : side === 's' ? [i, H - 1] : side === 'w' ? [0, i] : [W - 1, i]);
      for (let i = 0; i < len; i++) {
        if (!walk(...cell(i))) continue;
        let j = i;
        while (j + 1 < len && walk(...cell(j + 1))) j++;
        openings.push({ side, a: i, b: j });
        i = j;
      }
    }
    // el camino sigue: una franja de suelo que sale por la abertura y se pierde a lo lejos
    const OUT = 14;
    for (const o of openings) {
      const [cx, cy] = (o.side === 'n' ? [o.a, 0] : o.side === 's' ? [o.a, H - 1] : o.side === 'w' ? [0, o.a] : [W - 1, o.a]);
      const col = groundColor(cx, cy);
      const vtx = (i: number) => (o.side === 'n' ? [i, 0] : o.side === 's' ? [i, H] : o.side === 'w' ? [0, i] : [W, i]);
      for (let i = o.a; i <= o.b; i++) {
        const [ax, az] = vtx(i), [bx, bz] = vtx(i + 1);
        const ha = gh(ax, az), hb = gh(bx, bz);
        const [ox, oz] = o.side === 'n' ? [0, -OUT] : o.side === 's' ? [0, OUT] : o.side === 'w' ? [-OUT, 0] : [OUT, 0];
        // la franja baja apenas hacia el horizonte
        const ta = [ax, ha, az], tb = [bx, hb, bz], fa = [ax + ox, Math.min(ha, 0) - 0.05, az + oz], fb = [bx + ox, Math.min(hb, 0) - 0.05, bz + oz];
        const flip = o.side === 's' || o.side === 'w';
        const c = col.clone().multiplyScalar(0.92);
        parts.push(paint(flip ? quad(ta, tb, fa, fb) : quad(tb, ta, fb, fa), c, 0.05, i * 7 + 3));
      }
      // costados de la franja
      const [s0x, s0z] = vtx(o.a), [s1x, s1z] = vtx(o.b + 1);
      const [ox, oz] = o.side === 'n' ? [0, -OUT] : o.side === 's' ? [0, OUT] : o.side === 'w' ? [-OUT, 0] : [OUT, 0];
      const h0 = gh(s0x, s0z), h1 = gh(s1x, s1z);
      const side = (px: number, pz: number, h: number, inv: boolean) => {
        const A = [px, h, pz], B = [px + ox, Math.min(h, 0) - 0.05, pz + oz], C = [px, -EDGE_DROP, pz], D = [px + ox, -EDGE_DROP, pz + oz];
        parts.push(paint(inv ? quad(B, A, D, C) : quad(A, B, C, D), earth, 0.08, px * 3 + pz));
      };
      const n = o.side === 'n' || o.side === 'e';
      side(s0x, s0z, h0, !n); side(s1x, s1z, h1, n);
    }
  }
  yield;
  staticGroup = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0 });
  // Surcos: en cada casilla de tierra de una parcela, lomos de tierra con brotes; se ven solo cuando la casilla está arada
  furrows = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (tiles[y][x] !== SOIL) continue;
    const gs: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 3; i++) {
      const z = y + 0.2 + i * 0.3;
      const ridge = new THREE.CylinderGeometry(0.09, 0.09, 0.98, 4, 1);
      ridge.rotateZ(Math.PI / 2); ridge.scale(1, 0.7, 1.15);
      gs.push(paint(at(ridge, x + 0.5, 0.03, z), new THREE.Color(0x7a4a24), 0.08, x * 7 + i));
      for (let k = 0; k < 3; k++) if (rnd(x, y, i * 3 + k) > 0.35) gs.push(paint(at(new THREE.ConeGeometry(0.035, 0.12, 3), x + 0.18 + k * 0.32 + (rnd(x, y, k + 9) - 0.5) * 0.08, 0.13, z), new THREE.Color(0x6cc04c), 0.1, k));
    }
    const fm = new THREE.Mesh(mergeGeometries(gs.map(onlyPosColor), false), mat);
    fm.geometry.computeVertexNormals();
    fm.receiveShadow = true;
    fm.visible = false;
    staticGroup.add(fm);
    furrows.push({ x, y, mesh: fm });
  }
  // Grúa puente: el riel queda fijo; en cada casilla del recorrido hay una plataforma que se ve solo cuando está ahí
  cranePlats = [];
  for (const c of (m as any).cranes ?? []) {
    craneParts(parts, c.path);
    for (const [x, y] of c.path) {
      const pm = new THREE.Mesh(mergeGeometries(cranePlatform(x, y).map(onlyPosColor), false), mat);
      pm.geometry.computeVertexNormals();
      pm.castShadow = true;
      pm.visible = false;
      staticGroup.add(pm);
      cranePlats.push({ x, y, mesh: pm });
    }
  }
  yield;
  if (fadeParts.length) {
    const fg2 = mergeGeometries(fadeParts.map((p) => {
      const q = p.index ? p.toNonIndexed() : p;
      for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'color' && k !== 'aBid') q.deleteAttribute(k);
      if (!q.attributes.color) paint(q, new THREE.Color(0xffffff), 0);
      return q;
    }), false);
    fg2.computeVertexNormals();
    const fm = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0 });
    fadeByBuilding(fm);

    const mesh = new THREE.Mesh(fg2, fm);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    staticGroup.add(mesh);
  }
  if (bldLook.zones.length) bldFade = { zones: bldLook.zones, k: bldLook.zones.map(() => 1) };
  if (parts.length) {
    const merged = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)).map(onlyPosColor), false);
    merged.computeVertexNormals();
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    staticGroup.add(mesh);
  }
  if (windParts.length) {
    const wGeo = mergeGeometries(windParts.map((p) => {
      const q = p.index ? p.toNonIndexed() : p;
      for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'color' && k !== 'aWind') q.deleteAttribute(k);
      if (!q.attributes.aWind) q.setAttribute('aWind', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count).fill(0.4), 1));
      return q;
    }), false);
    wGeo.computeVertexNormals();
    const wMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.88, metalness: 0 });
    wMat.onBeforeCompile = (sh) => {
      sh.uniforms.uWindTime = windTime;
      sh.vertexShader = 'uniform float uWindTime;\nattribute float aWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wwp = modelMatrix * vec4(transformed, 1.0);
        float sw = sin(wwp.x * 1.15 + wwp.z * 0.85 + uWindTime * 2.1) * 0.055 + cos(wwp.z * 1.7 + uWindTime * 1.4) * 0.02;
        transformed.x += sw * aWind;
        transformed.z += sw * 0.45 * aWind;`);
    };
    const wMesh = new THREE.Mesh(wGeo, wMat);
    wMesh.castShadow = true;
    wMesh.receiveShadow = true;
    staticGroup.add(wMesh);
    staticTex.push(wMesh);
  }
  if (metalParts.length) {
    const mGeo = mergeGeometries(metalParts.map((p) => (p.index ? p.toNonIndexed() : p)).map(onlyPosColor), false);
    mGeo.computeVertexNormals();
    const mMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.34, metalness: 0.62 });
    const mMesh = new THREE.Mesh(mGeo, mMat);
    mMesh.castShadow = true;
    mMesh.receiveShadow = true;
    staticGroup.add(mMesh);
    staticTex.push(mMesh);
  }
  if (glassParts.length) {
    const gGeo = mergeGeometries(glassParts.map((p) => (p.index ? p.toNonIndexed() : p)).map(onlyPosColor), false);
    gGeo.computeVertexNormals();
    const gMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.14, metalness: 0.18, transparent: true, opacity: 0.72 });
    const gMesh = new THREE.Mesh(gGeo, gMat);
    gMesh.receiveShadow = true;
    staticGroup.add(gMesh);
    staticTex.push(gMesh);
  }
  for (const sp of pendingSpinners) {
    sp.obj.position.set(sp.x, sp.y, sp.z);
    staticGroup.add(sp.obj);
    spinners.push({ obj: sp.obj, speed: sp.speed });
  }
  for (const fl of pendingFlames) {
    fl.obj.position.set(fl.x, fl.y, fl.z);
    staticGroup.add(fl.obj);
    flames.push({ obj: fl.obj, baseY: fl.y, phase: fl.phase });
  }
  // Soft additive light halos for streetlamps, campfires, lighthouses, crystals and magma
  const hTex = haloTexture();
  for (const l of lampSpots) {
    const sm = new THREE.SpriteMaterial({ map: hTex, color: l.color, transparent: true, opacity: l.always ? 0.62 : 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const sp = new THREE.Sprite(sm);
    const sz = l.always ? 1.55 : 2.1;
    sp.position.set(l.x, l.y, l.z);
    sp.scale.set(sz, sz, 1);
    sp.renderOrder = 3;
    staticGroup.add(sp);
    staticTex.push(sp as any);
    lampHalos.push({ sprite: sp, always: l.always, base: sz, phase: l.x * 3.1 + l.z * 2.3 });
  }
  yield;
  const texMesh = tg.mesh(atlas);
  staticGroup.add(texMesh);
  staticTex.push(texMesh);
  if (fg.pos.length) {
    const fm = fg.mesh(atlas, true);
    staticGroup.add(fm);
    staticTex.push(fm);
  }
  if (glow.length) {
    const gm = new THREE.Mesh(mergeGeometries(glow.map((p) => (p.index ? p.toNonIndexed() : p)).map(onlyPosColor), false), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    staticGroup.add(gm);
    staticTex.push(gm);
  }
  if (glowNight.length) {
    glowNightMat = new THREE.MeshBasicMaterial({ color: 0x383a44, vertexColors: true, toneMapped: false });
    const gnm = new THREE.Mesh(mergeGeometries(glowNight.map((p) => (p.index ? p.toNonIndexed() : p)).map(onlyPosColor), false), glowNightMat);
    staticGroup.add(gnm);
    staticTex.push(gnm);
  }
  if (waterGeo.length) {
    const wg = mergeGeometries(waterGeo.map((p) => { const q = p.toNonIndexed(); q.deleteAttribute('uv'); q.deleteAttribute('normal'); return q; }), false);
    const waterCol = theme === 'arena' ? 0x2d8fd6 : theme === 'colorada' || theme === 'seca' ? 0x4b93b8 : 0x42a2e2;
    waterMat = new THREE.MeshStandardMaterial({ color: waterCol, transparent: true, opacity: 0.8, roughness: 0.18, metalness: 0.16, flatShading: true, vertexColors: true });
    waterMat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = waterTime;
      sh.uniforms.uMurk = waterMurk;
      sh.uniforms.uGlintCol = waterGlintCol;
      sh.vertexShader = 'uniform float uTime;\nvarying vec3 vWaterW;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wp = modelMatrix * vec4(transformed, 1.0);
        float wv = sin(wp.x * 2.3 + uTime * 1.7) * 0.036 + cos(wp.z * 2.9 + uTime * 1.3) * 0.036;
        transformed.y += wv;
        vWaterW = vec3(wp.x, wv, wp.z);`);
      sh.fragmentShader = 'uniform float uTime;\nuniform float uMurk;\nuniform vec3 uGlintCol;\nvarying vec3 vWaterW;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `
        float crest = smoothstep(0.042, 0.072, vWaterW.y);
        float glint = smoothstep(0.86, 0.99, sin(vWaterW.x * 5.2 + uTime * 2.4) * cos(vWaterW.z * 4.7 - uTime * 1.9));
        gl_FragColor.rgb += uGlintCol * (0.65 * crest + glint * (1.0 - uMurk));
        // mar turbio: gris verdoso y oscuro, con crestas de espuma que corren
        float chop = smoothstep(0.55, 0.95, sin(vWaterW.x * 3.1 - uTime * 3.4 + sin(vWaterW.z * 2.3)) * cos(vWaterW.z * 2.7 + uTime * 2.1));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.13, 0.2, 0.22) + vec3(0.5, 0.55, 0.55) * chop, uMurk * 0.62);
        #include <dithering_fragment>`);
    };
    const wm = new THREE.Mesh(wg, waterMat);
    wm.receiveShadow = true;
    staticGroup.add(wm);
    staticTex.push(wm);
  }
  if (foamGeo.length) {
    const fgm = mergeGeometries(foamGeo.map((p) => p.toNonIndexed()), false);
    const fMat = new THREE.MeshBasicMaterial({ color: 0xeef8ff, transparent: true, opacity: 0.48, depthWrite: false });
    fMat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = waterTime;
      sh.vertexShader = 'uniform float uTime;\nvarying vec2 vFoamW;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 fwp = modelMatrix * vec4(transformed, 1.0);
        transformed.y += sin(fwp.x * 2.1 + fwp.z * 1.9 + uTime * 1.8) * 0.025;
        vFoamW = fwp.xz;`);
      sh.fragmentShader = 'uniform float uTime;\nvarying vec2 vFoamW;\n' + sh.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
        float lap = 0.55 + 0.45 * sin(uTime * 2.2 + vFoamW.x * 1.7 + vFoamW.y * 1.3);
        vec4 diffuseColor = vec4( diffuse, opacity * lap );`);
    };
    const fm2 = new THREE.Mesh(fgm, fMat);
    fm2.renderOrder = 1;
    staticGroup.add(fm2);
    staticTex.push(fm2);
  }
  if (waterfallGeo.length) {
    const wfg = mergeGeometries(waterfallGeo.map((p) => p.toNonIndexed()), false);
    const wfMat = new THREE.MeshStandardMaterial({ color: 0x9cd8ff, transparent: true, opacity: 0.88, roughness: 0.25, flatShading: true });
    wfMat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = waterTime;
      sh.vertexShader = 'varying vec3 vWfPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWfPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'uniform float uTime;\nvarying vec3 vWfPos;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `
        float band = smoothstep(0.35, 0.85, sin(vWfPos.y * 9.0 + uTime * 7.5 + sin(vWfPos.x * 6.0) * 1.5));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.92, 0.98, 1.0), band * 0.55);
        #include <dithering_fragment>`);
    };
    const wfm = new THREE.Mesh(wfg, wfMat);
    staticGroup.add(wfm);
    staticTex.push(wfm);
  }
  // Más allá del borde del mapa: el fondo del barranco, oscuro, que se pierde en la bruma.
  if (!m.indoor) {
    // con el anillo de vecinos (v.ring), más allá queda monte: un llano verde oscuro apenas bajo el suelo, en la bruma
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: v.ring ? new THREE.Color(0x2f5a2a) : new THREE.Color(0x1c2636).lerp(groundColor(0, 0).clone().multiplyScalar(0.3), 0.3), roughness: 1 }));
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(W / 2, v.ring ? -0.4 : -EDGE_DROP, H / 2);
    edge.receiveShadow = true;
    staticGroup.add(edge);
    // flechas en el suelo de cada salida, apuntando hacia afuera (se animan en drawWorld3D)
    const rot = { n: 0, s: Math.PI, e: -Math.PI / 2, w: Math.PI / 2 } as Record<string, number>;
    const dir = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] } as Record<string, number[]>;
    for (const o of openings) {
      const mid = (o.a + o.b + 1) / 2, wide = Math.min(1.6, (o.b - o.a + 1) * 0.55);
      const [x, z] = o.side === 'n' ? [mid, 0.55] : o.side === 's' ? [mid, H - 0.55] : o.side === 'w' ? [0.55, mid] : [W - 0.55, mid];
      for (let k = 0; k < 2; k++) {
        const g = chevronGeo.clone().scale(wide, 1, wide).rotateY(rot[o.side]);
        const mk = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
        mk.renderOrder = 2;
        staticGroup.add(mk);
        exitMarks.push({ mesh: mk, x, z, dx: dir[o.side][0], dz: dir[o.side][1], phase: k / 2 });
      }
    }
  }
  staticGroup.add(cpGroup);
  if (bldMesh) staticGroup.add(bldMesh);
  if (bldWallMesh) { staticGroup.add(bldWallMesh); staticTex.push(bldWallMesh); }
  // el techo del peaje (se vuelve transparente cuando el jugador pasa por abajo) y el cartel azul con su nombre
  // lo que tapa al jugador cuando camina por detrás (la caseta del barco): transparente mientras está en su zona
  behindFade = null;
  if (behind.length) {
    const bm = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6, metalness: 0.1, transparent: true, opacity: 1 });
    const mesh = new THREE.Mesh(mergeGeometries(behind.map((p) => (p.index ? p.toNonIndexed() : p)).map(onlyPosColor), false), bm);
    mesh.geometry.computeVertexNormals();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    staticGroup.add(mesh);
    staticTex.push(mesh);
    behindFade = { mat: bm, k: 1, zones: behindZones };
  }
  tollRoof = null;
  if (tollFade.length) {
    const tm = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6, metalness: 0.1, transparent: true, opacity: 1 });
    const mesh = new THREE.Mesh(mergeGeometries(tollFade.map((p) => (p.index ? p.toNonIndexed() : p)).map(onlyPosColor), false), tm);
    mesh.geometry.computeVertexNormals();
    mesh.castShadow = true;
    staticGroup.add(mesh);
    staticTex.push(mesh);
    tollRoof = { mat: tm, k: 1 };
  }
  if (m.toll?.board) {
    const bm = boardMat(tollBoardCanvas(m.toll.name));
    staticMats.push(bm);
    const bh = TOLL_BOARD_H / T;
    const g = boardGeo(TOLL_BOARD.length, bh, TILT_OBJ); // inclinado hacia la cámara, como los demás carteles
    const { x, y } = m.toll.board;
    const bw = TOLL_BOARD.length / 2;
    g.translate(x + bw, liftAt(x + bw, y + 0.5) + 1.0, y + 0.56);
    staticGroup.add(new THREE.Mesh(g, bm));
  }
  // objetos en pixel art: un cartel por tile, agrupados por tipo de tile (una sola llamada de dibujo cada uno)
  yield;
  const byChar = new Map<string, { x: number; y: number; lift: number }[]>();
  for (const sp of sprites) (byChar.get(sp.c) ?? byChar.set(sp.c, []).get(sp.c)!).push(sp);
  const mtx = new THREE.Matrix4();
  for (const [c, list] of byChar) {
    const bm = boardMat(objectCanvas(c, theme));
    staticMats.push(bm);
    const im = new THREE.InstancedMesh(objGeo, bm, list.length);
    list.forEach((sp, i) => im.setMatrixAt(i, mtx.makeTranslation(sp.x + 0.5, sp.lift, sp.y + 1)));
    im.castShadow = true;
    staticGroup.add(im);
  }
  // la capa «Encima» (copas, techos, arcos que tapan a la gente en 2D): un cartel por casilla, apenas delante de
  // quien esté parado ahí, así también lo tapa en 3D
  if (Array.isArray(m.top)) {
    const tops = new Map<string, { x: number; y: number }[]>();
    m.top.forEach((r: string, y: number) => [...r].forEach((c, x) => { if (c !== ' ' && TILE_INFO[c] && !TOLL_ROOF.has(c)) (tops.get(c) ?? tops.set(c, []).get(c)!).push({ x, y }); }));
    for (const [c, list] of tops) {
      const bm = boardMat(topCanvas(c, 0, theme));
      staticMats.push(bm);
      const im = new THREE.InstancedMesh(objGeo, bm, list.length);
      list.forEach((sp, i) => im.setMatrixAt(i, mtx.makeTranslation(sp.x + 0.5, liftAt(sp.x + 0.5, sp.y + 0.5), sp.y + 1.04)));
      staticGroup.add(im);
    }
  }
}
// ---------------------------------------------------------------- edificios con su pixel art
let bldMesh: THREE.Mesh | null = null;
let bldWallMesh: THREE.Mesh | null = null; // frontones y paredes de atrás (color liso), con el mismo desvanecido
// Edificios que tapan al jugador: cada edificio tiene su zona (los casilleros que su volumen tapa en pantalla) y,
// mientras el jugador camina por ahí, se vuelve transparente con un tramado de puntos (como el techo del peaje).
// El tramado descarta píxeles en vez de mezclar: el edificio sigue siendo opaco para el resto de la escena.
let bldFade: { zones: [number, number, number, number][]; k: number[] } | null = null;
/** Lo que deja buildBuildings: las zonas de cada edificio y a qué edificio pertenece un casillero (para sumarle objetos). */
type BldLook = { zones: [number, number, number, number][]; bidAt: (x: number, y: number) => number | null };
const BLD_FADE_SLOTS = 8;
const bldFadeU = { value: Array.from({ length: BLD_FADE_SLOTS }, () => new THREE.Vector2(-1, 1)) };
function fadeByBuilding(mat: THREE.Material) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uBldFade = bldFadeU;
    sh.vertexShader = `uniform vec2 uBldFade[${BLD_FADE_SLOTS}];\nattribute float aBid;\nvarying float vBldK;\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vBldK = 1.0;
      for (int i = 0; i < ${BLD_FADE_SLOTS}; i++) if (abs(aBid - uBldFade[i].x) < 0.5) vBldK = uBldFade[i].y;`);
    sh.fragmentShader = 'varying float vBldK;\nfloat bldBayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (vBldK < 0.999) {
        vec2 bp = gl_FragCoord.xy;
        float bt = bldBayer2(0.5 * bp) * 0.25 + bldBayer2(bp);
        if (bt >= vBldK) discard;
      }`);
  };
}
// ---------------------------------------------------------------- borde del mapa y salidas
const EDGE_DROP = 2.4; // cuánto baja el barranco del borde del mapa
// flecha «›» acostada en el suelo, apuntando hacia -z (norte)
const chevronGeo = (() => {
  const sh = new THREE.Shape();
  sh.moveTo(-0.45, -0.15); sh.lineTo(0, 0.25); sh.lineTo(0.45, -0.15); sh.lineTo(0.45, -0.35); sh.lineTo(0, 0.05); sh.lineTo(-0.45, -0.35); sh.closePath();
  return new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2);
})();
let exitMarks: { mesh: THREE.Mesh; x: number; z: number; dx: number; dz: number; phase: number }[] = [];
const staticTex: THREE.Mesh[] = [];
const isBld = (tiles, W: number, H: number, x: number, y: number): boolean => {
  if (x < 0 || y < 0 || x >= W || y >= H) return false;
  const k = kindOf(tiles[y][x]);
  if (k === 'roof' || k === 'wall') return true;
  // la puerta y los pisos de la torre ('z', que suelto es una torre de piedra) son edificio si siguen una pared o techo de arriba
  if (k === 'door' || STACKED_WALL.has(tiles[y][x])) return isBld(tiles, W, H, x, y - 1);
  return false;
};
/** Tiles que sueltos son un objeto, pero apilados bajo un techo son los pisos de un edificio alto. */
const STACKED_WALL = new Set(['z']);
/** La N es una maceta en la Policlínica (el tema solo le pone el color de la sala): se arma con el modelo 3D. En los gimnasios es otra cosa. */
const sameInTheme = (theme: string | null, c: string) => SAME_IN_THEMES.has(c) || (c === 'N' && (theme === 'poli' || theme === 'barco'));
/** Muro del fondo del frigorífico: dos caños aislados a lo largo, con abrazaderas y, de a ratos, una válvula o un termómetro. */
/** Casas, tiendas, Policlínicas y salas de atención: de noche se prenden sus lámparas (no gimnasios ni edificios del PP). */
export const HOMEY_ROOM = /^(casa|shop|poli|lab|terminal|bici|shopping|safari_gate|palacio|faro)(_|$)/;

/**
 * Apliques de pared en el muro del fondo de la sala: soporte de bronce, pantalla de tela y una lamparita que de noche
 * se enciende (glowNight), con su halo y luz cálida (lampSpots). Van en casillas de muro liso, separadas entre sí, para
 * no tapar ventanas, cuadros ni relojes.
 */
export function wallSconces(m: any, tiles: string[], parts: THREE.BufferGeometry[], glowNight: THREE.BufferGeometry[], light: (l: { x: number; y: number; z: number; color: number; always: boolean }) => void) {
  const W = m.w, H = m.h;
  const ch = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? null : tiles[y][x]);
  const solid = (c: string | null) => c == null || !!TILE_INFO[c]?.solid;
  const spots = wallSconceSpots(tiles, W, H, ch, solid);
  const brass = new THREE.Color(0x9a7434), shade = new THREE.Color(0xf2dcae), bulb = new THREE.Color(0xfff2c0);
  for (const [x, y] of spots) {
    const cx = x + 0.5, face = y + 1; // frente del muro del fondo
    parts.push(paint(at(box(0.14, 0.2, 0.04), cx, 0.66, face + 0.02), brass, 0.02, x));
    parts.push(paint(at(box(0.04, 0.04, 0.14), cx, 0.66, face + 0.09), brass, 0.02, x));
    const sh = new THREE.CylinderGeometry(0.09, 0.15, 0.17, 8, 1, true);
    parts.push(paint(at(sh, cx, 0.82, face + 0.16), shade, 0.02, x));
    glowNight.push(paint(at(new THREE.SphereGeometry(0.06, 6, 4), cx, 0.74, face + 0.16), bulb, 0));
    light({ x: cx, y: 0.82, z: face + 0.35, color: 0xffd49a, always: false });
  }
}

/** Dónde van los apliques: muro liso del fondo de la sala, de a uno cada 4 o 5 casillas, 1 a 3 por sala. */
export function wallSconceSpots(tiles: string[], W: number, H: number, ch: (x: number, y: number) => string | null, solid: (c: string | null) => boolean) {
  const out: [number, number][] = [];
  for (let y = 0; y < H - 1; y++) {
    const run: number[] = [];
    for (let x = 0; x < W; x++) {
      // muro liso 'x' (sin ventana, cuadro ni reloj), macizo hasta arriba y con la sala adelante (piso o un mueble)
      let outer = true;
      for (let yy = y - 1; yy >= 0 && outer; yy--) if (!solid(ch(x, yy))) outer = false;
      const below = ch(x, y + 1);
      const ok = ch(x, y) === 'x' && outer && below != null && kindOf(below) !== 'wall' && kindOf(below) !== 'roof';
      if (ok && x > 0 && x < W - 1) run.push(x);
    }
    if (!run.length) continue;
    const want = Math.max(1, Math.min(3, Math.round(W / 5)));
    let last = -99;
    const picked: number[] = [];
    // repartidos a lo ancho: el candidato más cerca de cada punto ideal, con 3 casillas de separación como mínimo
    for (let i = 0; i < want; i++) {
      const ideal = ((i + 0.5) * W) / want;
      let best = -1;
      for (const x of run) if (x - last >= 3 && (best < 0 || Math.abs(x - ideal) < Math.abs(best - ideal))) best = x;
      if (best >= 0 && !picked.includes(best)) { picked.push(best); last = best; }
    }
    for (const x of picked) out.push([x, y]);
  }
  return out;
}

function frigoPipes(parts: THREE.BufferGeometry[], glow: THREE.BufferGeometry[], x: number, y: number, ch: (x: number, y: number) => string | null) {
  const z = y + 1.04, cx = x + 0.5;
  const pipe = (h: number, r: number, col: number) => parts.push(paint(at(new THREE.CylinderGeometry(r, r, 1, 7).rotateZ(Math.PI / 2), cx, h, z + r - 0.02), new THREE.Color(col), 0.02, x));
  pipe(0.86, 0.045, 0xe8f0f6);
  pipe(0.72, 0.03, 0x9a3a3a);
  if (x % 3 === 0) for (const h of [0.86, 0.72]) parts.push(paint(at(box(0.05, 0.11, 0.1), cx, h, z + 0.03), new THREE.Color(0x3e5468), 0.02, x));
  const r = rnd(x, y, 11);
  const below = ch(x, y + 1);
  if (r > 0.8) { // válvula roja
    parts.push(paint(at(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 5).rotateX(Math.PI / 2), cx + 0.2, 0.86, z + 0.1), new THREE.Color(0x6a7280), 0.02, x));
    parts.push(paint(at(new THREE.TorusGeometry(0.06, 0.012, 4, 10), cx + 0.2, 0.86, z + 0.15), new THREE.Color(0xd83a3a), 0.02, x));
  } else if (r > 0.62 && below && below !== 'N') { // termómetro de la cámara, con su pantallita
    parts.push(paint(at(box(0.2, 0.16, 0.04), cx - 0.15, 0.5, z), new THREE.Color(0xf4f4ee), 0.02, x));
    glow.push(paint(at(box(0.14, 0.06, 0.01), cx - 0.15, 0.52, z + 0.025), new THREE.Color(0x6ae0a0), 0));
  }
}
const FACADE_H = Math.tan(PHI_CAM); // así una fila de fachada se ve en pantalla igual de alta que en el mapa 2D
/** Tiles que un tema redibuja pero siguen siendo lo mismo (la colmena y el busto de los gimnasios, la cueva). */
const SAME_IN_THEMES = new Set(['ҳ', 'ϯ', ...Object.keys(PROPS_3D).filter((c) => /^(estalagmita|cristales)$/.test(TILE_INFO[c]?.name ?? ''))]);
/** Torre reticulada de la antena de la radio: tres patas que se afinan, travesaños, platos de microondas y la luz roja arriba. */
function radioMast(parts: THREE.BufferGeometry[], x: number, y0: number, z: number) {
  const H = 2.4, red = new THREE.Color(0xd83a2a), white = new THREE.Color(0xf2f2f2);
  const legs = [0, 2.094, 4.189].map((a) => [Math.cos(a), Math.sin(a)]);
  for (const [lx, lz] of legs) {
    const g = new THREE.CylinderGeometry(0.02, 0.03, H, 4);
    const tilt = Math.atan2(0.22, H);
    g.rotateX(lz * tilt); g.rotateZ(-lx * tilt);
    parts.push(paint(at(g, x + lx * 0.11, y0 + H / 2, z + lz * 0.11), new THREE.Color(0xb8bcc4), 0.03, 1));
  }
  // franjas rojas y blancas de balizamiento en los travesaños
  for (let i = 0; i < 6; i++) {
    const t = i / 6, r = 0.21 * (1 - t) + 0.02;
    parts.push(paint(at(new THREE.TorusGeometry(r, 0.012, 3, 3).rotateX(Math.PI / 2), x, y0 + 0.2 + t * H * 0.9, z), i % 2 ? white : red, 0, i));
  }
  const dish = new THREE.CylinderGeometry(0.16, 0.05, 0.08, 10); dish.rotateX(Math.PI / 2);
  parts.push(paint(at(dish, x, y0 + H * 0.62, z + 0.12), white, 0.03, 2));
  parts.push(paint(at(new THREE.CylinderGeometry(0.008, 0.008, 0.6, 3), x, y0 + H + 0.3, z), new THREE.Color(0xc8c8c8), 0, 3));
  parts.push(paint(at(new THREE.SphereGeometry(0.05, 6, 4), x, y0 + H + 0.62, z), new THREE.Color(0xff3a2a), 0, 4));
}
function buildBuildings(m, tiles, theme: string | null, parts: THREE.BufferGeometry[], groundColor: (x: number, y: number) => THREE.Color, lev: (x: number, y: number) => number) {
  const W = m.w, H = m.h;
  const used = new Set<number>();
  // atlas con los tiles de edificio que usa este mapa
  const cells = new Map<string, number>();
  const cellOf = (c: string) => { let i = cells.get(c); if (i == null) { i = cells.size; cells.set(c, i); } return i; };
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], bids: number[] = [];
  const walls: THREE.BufferGeometry[] = [];
  let bid = 0; // edificio al que pertenecen las caras que se agregan
  const quad = (a: number[], b: number[], c: number[], d: number[], cell: number) => {
    // a-b arriba (izq-der), d-c abajo (izq-der); la normal sale de la cara
    const col = cell % 32, row = Math.floor(cell / 32);
    const u0 = (col * 16 + 0.05) / 512, u1 = ((col + 1) * 16 - 0.05) / 512;
    const v1 = 1 - (row * 16 + 0.05) / 512, v0 = 1 - ((row + 1) * 16 - 0.05) / 512;
    const n = new THREE.Vector3().subVectors(new THREE.Vector3(...d), new THREE.Vector3(...a)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a))).normalize();
    for (const [p, q] of [[a, [u0, v1]], [d, [u0, v0]], [b, [u1, v1]], [b, [u1, v1]], [d, [u0, v0]], [c, [u1, v0]]] as [number[], number[]][]) {
      pos.push(...p); uv.push(...q); nor.push(n.x, n.y, n.z); bids.push(bid);
    }
  };
  // Cada columna de tiles de edificio se corta en edificios: filas de techo arriba y filas de fachada abajo.
  // Si debajo de una fachada vuelve a haber techo, ahí empieza otro edificio (una casa pegada detrás de una tienda).
  type Seg = { y0: number; y1: number; F: number };
  const segAt: (Seg | null)[] = new Array(W * H).fill(null);
  const colSegs: Seg[][] = Array.from({ length: W }, () => []);
  for (let x = 0; x < W; x++) {
    let y = 0;
    while (y < H) {
      if (!isBld(tiles, W, H, x, y)) { y++; continue; }
      const y0 = y;
      let wallSeen = false;
      while (y < H && isBld(tiles, W, H, x, y)) {
        const roof = kindOf(tiles[y][x]) === 'roof';
        if (roof && wallSeen) break;
        if (!roof) wallSeen = true;
        y++;
      }
      const y1 = y - 1;
      let F = 0;
      while (y1 - F >= y0 && kindOf(tiles[y1 - F][x]) !== 'roof') F++;
      const sg = { y0, y1, F: Math.max(1, F) };
      colSegs[x].push(sg);
      for (let yy = y0; yy <= y1; yy++) segAt[yy * W + x] = sg;
    }
  }
  const twin = (x: number, sg: Seg) => (x < 0 || x >= W ? null : colSegs[x].find((o) => o.y0 === sg.y0 && o.y1 === sg.y1) ?? null);
  // altura de caballete propia de una columna: sube con la profundidad, no más de 1,1 sobre la fachada
  // Profundidad real: en el 2D las filas de fachada de más de una son altura, no fondo (la torre de cinco pisos
  // ocupa cinco filas pero es una fila de techo). Así el edificio sube en vez de alargarse para atrás.
  const roofRowsOf = (sg: Seg) => sg.y1 + 1 - sg.y0 - sg.F;
  const ownRidge = (sg: Seg, depth: number) => sg.F * FACADE_H + Math.min(1.1, Math.max(0.45, depth * 0.3));
  // las columnas vecinas con el mismo frente y fondo son el mismo edificio y comparten el caballete y el fondo
  const ridgeOf = new Map<Seg, number>();
  const depthOf = new Map<Seg, number>();
  const bidOf = new Map<Seg, number>();
  // zona de cada edificio: columnas que ocupa y filas (de su fachada para atrás) donde su volumen tapa al jugador
  const zones: [number, number, number, number][] = [];
  for (let x = 0; x < W; x++) for (const sg of colSegs[x]) {
    if (ridgeOf.has(sg)) continue;
    const run: Seg[] = [sg];
    for (let xx = x + 1, o = twin(xx, sg); o; xx++, o = twin(xx, sg)) run.push(o);
    const d = Math.min(sg.y1 + 1 - sg.y0, Math.max(2, Math.max(...run.map(roofRowsOf)) + 1));
    const r = Math.max(...run.map((o) => ownRidge(o, d)));
    for (const o of run) { ridgeOf.set(o, r); depthOf.set(o, d); bidOf.set(o, zones.length); }
    zones.push([x, x + run.length - 1, sg.y1 - 1, sg.y1 - 1]); // sin la fila de la puerta: al entrar no parpadea
  }
  const EAVE = 0.16; // alero: el techo sobresale de la fachada
  for (let x = 0; x < W; x++) for (const sg of colSegs[x]) {
      const { y0, y1, F } = sg;
      const bLift = m.elev ? lev(x, y1) * LEVEL_H : 0;
      LIFT = bLift;
      bid = bidOf.get(sg)!;
      const R = y1 - y0 + 1 - F;
      for (let yy = y0; yy <= y1; yy++) used.add(yy * W + x);
      const front = y1 + 1, back = front - depthOf.get(sg)!;
      const top = F * FACADE_H;
      const zm = (front + back) / 2;
      const ridge = Math.max(top + 0.3, ridgeOf.get(sg)!);
      {
        // lo más alto del edificio, llevado al suelo en la dirección de la cámara: hasta ahí tapa en pantalla.
        // El jugador (un casillero de alto en pantalla) cuenta como tapado si queda cubierto más de un tercio.
        const T = Math.tan(PHI_CAM);
        const zTop = Math.min(back - (bLift + top) / T, zm - (bLift + ridge) / T);
        const z = zones[bid];
        z[2] = Math.min(z[2], Math.floor(zTop - 0.15) + 1);
      }
      const left = twin(x - 1, sg), right = twin(x + 1, sg);
      const x0 = x, x1 = x + 1;
      // fachada: una cara por fila, de abajo hacia arriba
      for (let i = 0; i < F; i++) {
        const c = tiles[y1 - i][x];
        quad([x0, bLift + (i + 1) * FACADE_H, front], [x1, bLift + (i + 1) * FACADE_H, front], [x1, bLift + i * FACADE_H, front], [x0, bLift + i * FACADE_H, front], cellOf(c));
      }
      // techo a dos aguas: las filas de techo del 2D van del caballete al alero por la cara de adelante, y repetidas atrás.
      // Un bloque sin filas de techo (fábrica, torre) lleva un techo liso del color de su pared.
      const roofRows = R > 0 ? Array.from({ length: R }, (_, i) => tiles[y0 + i][x]) : ['\u0000cap:' + tiles[y0][x]];
      const n = roofRows.length;
      const half = front - zm;
      const kE = 1 + EAVE / half; // el último tramo sigue la pendiente hasta el alero
      const ex0 = left ? x0 : x0 - EAVE * 0.6, ex1 = right ? x1 : x1 + EAVE * 0.6;
      for (let i = 0; i < n; i++) {
        const k0 = i / n, k1 = i === n - 1 ? kE : (i + 1) / n;
        const za = zm + half * k0, zb = zm + half * k1;
        const ha = bLift + ridge + (top - ridge) * k0, hb = bLift + ridge + (top - ridge) * k1;
        quad([ex0, ha, za], [ex1, ha, za], [ex1, hb, zb], [ex0, hb, zb], cellOf(roofRows[i]));
        const zc = zm - half * k0, zd = zm - half * k1;
        quad([ex1, ha, zc], [ex0, ha, zc], [ex0, hb, zd], [ex1, hb, zd], cellOf(roofRows[i]));
      }
      // paredes de los costados (frontón) y de atrás, del color de la fachada
      const wallCol = avgColor(`f|${theme}|${tiles[y1][x]}`, tileCanvas(tiles[y1][x], 0, theme, false)).clone().multiplyScalar(0.92);
      const gable = (xs: number) => {
        const g = new THREE.BufferGeometry();
        const P = [[xs, bLift, front], [xs, bLift + top, front], [xs, bLift + ridge, zm], [xs, bLift + top, back], [xs, bLift, back]];
        const tri = [[0, 1, 2], [0, 2, 3], [0, 3, 4]];
        const arr: number[] = [];
        for (const t of tri) for (const o of [t, [t[0], t[2], t[1]]]) for (const j of o) arr.push(...P[j]); // las dos caras
        g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
        walls.push(paint(g, wallCol, 0.03, xs));
      };
      if (!left) gable(x0);
      if (!right) gable(x1);
      if (roofRows.includes('Ҡ')) radioMast(parts, x + 0.5, ridge, zm); // la radio: torre de la antena sobre el caballete
      if (roofRows.includes('Ӡ')) { // Casapueblo: cúpulas blancas mediterráneas
        const domeCol = new THREE.Color(0xf6f4ee);
        parts.push(paint(at(new THREE.SphereGeometry(0.46, 8, 6), x + 0.5, ridge + 0.18, zm), domeCol, 0.03, x + y0));
        if (x % 2 === 0) parts.push(paint(at(new THREE.ConeGeometry(0.18, 0.32, 6), x + 0.5, ridge + 0.68, zm), domeCol, 0.02, x));
      }
      const bw = box(1, top, 0.02);
      walls.push(paint(at(bw, x + 0.5, top / 2, back + 0.01), wallCol, 0.03, x));
      for (const w of walls.slice(-3)) if (!w.attributes.aBid) w.setAttribute('aBid', new THREE.Float32BufferAttribute(new Array(w.attributes.position.count).fill(bid), 1));
      // escalón de la vereda frente a la fachada
      if (!isBld(tiles, W, H, x, front)) parts.push(paint(at(box(1, 0.06, 0.18), x + 0.5, 0.03, front + 0.09), groundColor(x, Math.min(H - 1, front)).clone().multiplyScalar(0.85), 0.02, x));
  }
  LIFT = 0;
  if (cells.size) {
    const atlas = document.createElement('canvas');
    atlas.width = atlas.height = 512;
    const g = atlas.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    for (const [c, i] of cells) {
      const cx = (i % 32) * 16, cy = Math.floor(i / 32) * 16;
      if (c.startsWith('\u0000cap:')) {
        // techo liso: el color de la pared, más oscuro, con una línea de borde
        const ch = c.slice(5);
        const col = avgColor(`f|${theme}|${ch}`, tileCanvas(ch, 0, theme, false)).clone().multiplyScalar(0.7);
        g.fillStyle = `#${col.getHexString()}`;
        g.fillRect(cx, cy, 16, 16);
        g.fillStyle = 'rgba(0,0,0,0.18)';
        g.fillRect(cx, cy + 15, 16, 1);
      } else g.drawImage(tileCanvas(c, 0, theme, false), cx, cy);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('aBid', new THREE.Float32BufferAttribute(bids, 1));
    const mat = boardMat(atlas);
    ownTexture(atlas); // el atlas es de este mapa: se libera al armar el próximo (antes quedaba en memoria para siempre)
    fadeByBuilding(mat);
    mat.alphaTest = 0;
    mat.side = THREE.FrontSide;
    staticMats.push(mat);
    bldMesh = new THREE.Mesh(geo, mat);
    bldMesh.castShadow = true;
    bldMesh.receiveShadow = true;
  }
  if (walls.length) {
    const wg = mergeGeometries(walls.map((p) => {
      const q = p.index ? p.toNonIndexed() : p;
      for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'color' && k !== 'aBid') q.deleteAttribute(k);
      return q;
    }), false);
    wg.computeVertexNormals();
    const wm = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0 });
    fadeByBuilding(wm);
    bldWallMesh = new THREE.Mesh(wg, wm);
    bldWallMesh.castShadow = true;
    bldWallMesh.receiveShadow = true;
  }
  bldFade = zones.length ? { zones, k: zones.map(() => 1) } : null;
  (used as Set<number> & { look?: BldLook }).look = { zones, bidAt: (x: number, y: number) => { const sg = x < 0 || y < 0 || x >= W || y >= H ? null : segAt[y * W + x]; return sg ? bidOf.get(sg) ?? null : null; } };
  return used as Set<number> & { look?: BldLook };
}

function onlyPosColor(g: THREE.BufferGeometry) {
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'color') g.deleteAttribute(k);
  if (!g.attributes.color) paint(g, new THREE.Color(0xffffff), 0);
  return g;
}

// ---------------------------------------------------------------- pixel art parado en el mundo
// Personajes y objetos son los mismos sprites del juego 2D, puestos como carteles dentro de la escena 3D:
// el terreno, los árboles y el agua son low-poly, y lo que tiene cara o detalle sigue siendo pixel art.
const PHI = PHI_CAM;
// Los objetos se inclinan apenas hacia atrás: así un tile de objeto ocupa en pantalla justo su casillero y
// los objetos de varios tiles (faro, carteles grandes) se apilan sin cortes, como en el mapa 2D.
const TILT_OBJ = 2 * PHI - Math.PI / 2;
// Los personajes miran de frente a la cámara: se ven sin achatarse.
const TILT_CHAR = Math.PI / 2 - PHI;
const texCache = new WeakMap<HTMLCanvasElement, THREE.Texture>();
function texOf(c: HTMLCanvasElement) {
  let t = texCache.get(c);
  if (!t) {
    t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.colorSpace = THREE.SRGBColorSpace;
    texCache.set(c, t);
    sharedTexs.add(t);
  }
  return t;
}
const boardMats = new Set<THREE.MeshLambertMaterial>();
/** Saca de la caché compartida la textura de un lienzo que es de un solo mapa, para que build() la libere al cambiar de mapa. */
function ownTexture(c: HTMLCanvasElement) {
  const t = texCache.get(c);
  if (!t) return;
  texCache.delete(c);
  sharedTexs.delete(t);
}
/**
 * Materiales del mapa anterior: se liberan después del primer cuadro del mapa nuevo. Así three.js reusa sus shaders
 * ya compilados para los materiales nuevos iguales, en vez de tirarlos y recompilarlos (el tirón al cruzar una puerta).
 */
const retiredMats: THREE.Material[] = [];
function disposeRetired() {
  for (const m of retiredMats.splice(0)) m.dispose();
}
function boardMat(c: HTMLCanvasElement) {
  const map = texOf(c);
  const m = new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0xffffff, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false });
  boardMats.add(m);
  return m;
}
/** Luz de los sprites: casi todo es su propio color (fiel al pixel art) y el resto lo pone la luz y tinte de la escena. */
function lightBoards(day: number, dark: boolean, tint: THREE.Color) {
  for (const m of boardMats) {
    m.color.setScalar(dark ? 1.2 : 0.34);
    m.emissive.copy(tint);
    m.emissiveIntensity = dark ? 0 : day;
  }
}
const boardGeo = (w: number, h: number, tilt: number) => {
  const g = new THREE.PlaneGeometry(w, h);
  g.translate(0, h / 2, 0);
  g.rotateX(-tilt);
  return g;
};
const objGeo = boardGeo(1, 1, TILT_OBJ);
const staticMats: THREE.MeshLambertMaterial[] = [];
const objCanvas = new Map<string, HTMLCanvasElement>();
function objectCanvas(c: string, theme: string | null) {
  const k = `${theme}|${c}`;
  let cv = objCanvas.get(k);
  if (!cv) { cv = tileWithoutGround(c, 0, theme); objCanvas.set(k, cv); }
  return cv;
}

const toonMat = new Map<string, THREE.MeshStandardMaterial>();
function matOf(color: string | number) {
  const key = String(color);
  let m = toonMat.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color as any), flatShading: true, roughness: 0.8 });
    toonMat.set(key, m);
  }
  return m;
}
function part(geo: THREE.BufferGeometry, color: string | number, x: number, y: number, z: number) {
  const m = new THREE.Mesh(geo, matOf(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

interface Board { root: THREE.Object3D; mesh: THREE.Mesh | null; mat: THREE.MeshLambertMaterial | null; key: string; w: number; h: number }
// Sombra radial suave bajo los pies (integra el sprite 2D con el suelo 3D sin borde duro).
const blobGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
let blobMat: THREE.MeshBasicMaterial | null = null;
function getBlobMat() {
  if (!blobMat) blobMat = new THREE.MeshBasicMaterial({ map: softBlobTexture(), transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return blobMat;
}
function board(c: HTMLCanvasElement, wTiles: number, tilt = TILT_CHAR, blob = 0): Board {
  const w = wTiles, h = (c.height / c.width) * wTiles;
  const mat = boardMat(c);
  const mesh = new THREE.Mesh(boardGeo(w, h, tilt), mat);
  mesh.castShadow = !blob;
  const root = new THREE.Group();
  root.add(mesh);
  if (blob) {
    const sh = new THREE.Mesh(blobGeo, getBlobMat());
    sh.scale.set(blob * 1.15, 1, blob * 0.55);
    sh.position.set(0, 0.04, -0.06);
    sh.renderOrder = 1;
    root.add(sh);
    root.userData.blob = sh;
    root.userData.blobR = blob;
  }
  return { root, mesh, mat, key: '', w, h };
}
let bikeGroup: THREE.Group | null = null;
let bikeWheels: THREE.Object3D[] = [];
function getBikeGroup() {
  if (bikeGroup) return bikeGroup;
  bikeGroup = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x22242e, flatShading: true, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd6, flatShading: true, roughness: 0.35, metalness: 0.65 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xd82e36, flatShading: true, roughness: 0.4, metalness: 0.3 });
  bikeWheels = [];
  for (const sx of [-0.24, 0.24]) {
    const w = new THREE.Group();
    w.position.set(sx, 0.16, 0);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.028, 5, 10), tireMat);
    const spoke = new THREE.Mesh(box(0.24, 0.02, 0.02), rimMat);
    const spoke2 = new THREE.Mesh(box(0.02, 0.24, 0.02), rimMat);
    w.add(tire, spoke, spoke2);
    bikeGroup.add(w);
    bikeWheels.push(w);
  }
  const topBar = new THREE.Mesh(box(0.42, 0.038, 0.038), frameMat); topBar.position.set(0, 0.36, 0);
  const downBar = new THREE.Mesh(box(0.32, 0.036, 0.036), frameMat); downBar.position.set(0.06, 0.25, 0); downBar.rotation.z = 0.6;
  const seatPost = new THREE.Mesh(box(0.035, 0.26, 0.035), frameMat); seatPost.position.set(-0.14, 0.32, 0);
  const fork = new THREE.Mesh(box(0.035, 0.28, 0.035), frameMat); fork.position.set(0.2, 0.3, 0); fork.rotation.z = -0.22;
  const handle = new THREE.Mesh(box(0.035, 0.035, 0.28), rimMat); handle.position.set(0.23, 0.44, 0);
  const seat = new THREE.Mesh(box(0.13, 0.035, 0.07), tireMat); seat.position.set(-0.15, 0.45, 0);
  bikeGroup.add(topBar, downBar, seatPost, fork, handle, seat);
  bikeGroup.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  scene.add(bikeGroup);
  return bikeGroup;
}
function setBoardCanvas(b: Board, c: HTMLCanvasElement) {
  // Cambiar una textura por otra del mismo tipo no cambia el shader: no hace falta needsUpdate (re-evaluaba el programa en cada paso).
  if (b.mat && b.mat.map?.image !== c) { const t = texOf(c); b.mat.map = t; b.mat.emissiveMap = t; }
}
// La máquina de niebla no se pierde en su propia niebla: como en el mapa 2D, se ven la caja y sus luces.
const machMat = (color: number, basic = false) => basic ? new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false }) : new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8, fog: false });
function machineBoard(): Board {
  const root = new THREE.Group();
  const body = new THREE.Mesh(box(0.8, 0.7, 0.6), machMat(0x4a4a5a));
  body.position.set(0, 0.35, 0);
  body.castShadow = true;
  const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.3, 6), machMat(0x2a2a36));
  vent.position.set(0.2, 0.85, 0);
  const panel = new THREE.Mesh(box(0.3, 0.16, 0.04), machMat(0x7af08a, true));
  panel.position.set(-0.15, 0.45, 0.31);
  const led = new THREE.Mesh(box(0.1, 0.1, 0.04), machMat(0xff5a4a, true));
  led.position.set(0.22, 0.45, 0.31);
  root.add(body, vent, panel, led);
  root.userData.led = led;
  return { root, mesh: null, mat: null, key: '', w: 1, h: 1 };
}
/** PP relay (repetidora): a tin box, a lattice mast with a dish and a blue light on top. */
function relayBoard(): Board {
  const root = new THREE.Group();
  const body = new THREE.Mesh(box(0.7, 0.45, 0.5), machMat(0x3a3e4a));
  body.position.set(0, 0.225, 0);
  body.castShadow = true;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 1.6, 4), machMat(0x8a90a0));
  mast.position.set(0, 1.25, 0);
  mast.castShadow = true;
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.05, 0.08, 8), machMat(0xb8c0cc));
  dish.rotation.z = Math.PI / 2.4;
  dish.position.set(0.16, 1.4, 0);
  const plate = new THREE.Mesh(box(0.2, 0.12, 0.04), machMat(0xc8b84a, true));
  plate.position.set(-0.12, 0.25, 0.26);
  const led = new THREE.Mesh(box(0.12, 0.12, 0.12), machMat(0x6ac8ff, true));
  led.position.set(0, 2.1, 0);
  root.add(body, mast, dish, plate, led);
  root.userData.led = led;
  return { root, mesh: null, mat: null, key: '', w: 1, h: 1 };
}
let ballCv: HTMLCanvasElement | null = null;
function ballCanvas() {
  if (!ballCv) {
    ballCv = document.createElement('canvas');
    ballCv.width = 16; ballCv.height = 16;
    drawGroundBall(ballCv.getContext('2d'), 0, 0);
  }
  return ballCv;
}

const boards = new Map<any, Board>();
let seatBoard: Board | null = null;
let emoteSprite: THREE.Sprite | null = null;
const dropBoard = (b: Board) => {
  scene.remove(b.root);
  if (b.mesh && b.mesh.geometry !== objGeo) b.mesh.geometry.dispose();
  if (b.mat) { boardMats.delete(b.mat); b.mat.dispose(); }
};
function boardFor(keyObj: any, key: string, make: () => Board) {
  let b = boards.get(keyObj);
  if (!b || b.key !== key) {
    if (b) dropBoard(b);
    b = make();
    b.key = key;
    boards.set(keyObj, b);
    scene.add(b.root);
  }
  return b;
}

const markSprites: THREE.Sprite[] = [];
let markTexture: THREE.Texture | null = null;
/** Marca de misión: globo dorado con «!» (el mismo dibujo que en 2D). */
function markTex() {
  const c = document.createElement('canvas');
  c.width = 11; c.height = 13;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3a2408'; g.fillRect(0, 1, 11, 9); g.fillRect(1, 0, 9, 11); g.fillRect(4, 11, 3, 1); g.fillRect(5, 12, 1, 1);
  g.fillStyle = '#ffd23a'; g.fillRect(1, 1, 9, 9); g.fillRect(4, 10, 3, 1);
  g.fillStyle = '#fff3a8'; g.fillRect(2, 2, 2, 1);
  g.fillStyle = '#3a2408'; g.fillRect(4, 2, 3, 4); g.fillRect(4, 7, 3, 2);
  return texOf(c);
}

function emoteTex() {
  const c = document.createElement('canvas');
  c.width = 16; c.height = 20;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(2, 0, 12, 16); g.fillRect(6, 16, 4, 3);
  g.fillStyle = '#1a1a24'; g.fillRect(6, 3, 4, 7); g.fillRect(6, 11, 4, 3);
  return texOf(c);
}

/** Pose de caminata, igual que en el mapa 2D. */
function poseOf(n: any, _player: boolean, rowing: boolean) {
  return rowing ? 0 : walkPose(n);
}

const dirYaw = (d: string) => (d === 'up' ? Math.PI / 2 : d === 'left' ? Math.PI : d === 'down' ? -Math.PI / 2 : 0);
/** El personaje sentado en la canoa: su sprite quieto sin las piernas (cadera para abajo queda dentro del casco). */
const seatCache = new Map<HTMLCanvasElement, HTMLCanvasElement>();
function seatedSprite(look: string, dir: string) {
  const src = charSprite(look, dir, 0);
  let c = seatCache.get(src);
  if (!c) {
    const rows = src.height - 5;
    c = document.createElement('canvas');
    c.width = src.width;
    c.height = rows;
    c.getContext('2d')!.drawImage(src, 0, 0, src.width, rows, 0, 0, src.width, rows);
    seatCache.set(src, c);
  }
  return c;
}

// ---------------------------------------------------------------- escenas guardadas
// Armar la escena de un mapa lleva su tiempo (cientos de ms en un celular): al cruzar de un mapa a otro eso se
// notaba como una trabada. Las escenas de los últimos mapas quedan guardadas (sin liberar) y al volver a uno se
// reusa la suya; además, mientras se camina, prebuild3D arma de a poco la del mapa vecino al que se va acercando.
interface Scene3D {
  key: string; group: THREE.Group; waterMat: typeof waterMat; glowNightMat: typeof glowNightMat;
  lampSpots: typeof lampSpots; lampHalos: typeof lampHalos; spinners: typeof spinners; flames: typeof flames;
  liftAt: typeof liftAt; tollRoof: typeof tollRoof; behindFade: typeof behindFade; furrows: typeof furrows;
  cranePlats: typeof cranePlats; bldMesh: typeof bldMesh; bldWallMesh: typeof bldWallMesh; bldFade: typeof bldFade;
  exitMarks: typeof exitMarks; staticTex: THREE.Mesh[]; staticMats: THREE.MeshLambertMaterial[]; checkpoints: unknown;
}
const sceneCache = new Map<string, Scene3D>();
/** cuántas escenas quedan guardadas además de la que se ve (menos en equipos lentos, por la memoria) */
const keepScenes = () => (lowPerf3D ? 2 : 3);
function captureScene(key: string): Scene3D {
  for (const sm of staticMats) boardMats.delete(sm);
  return {
    key, group: staticGroup!, waterMat, glowNightMat, lampSpots, lampHalos, spinners, flames, liftAt, tollRoof, behindFade,
    furrows, cranePlats, bldMesh, bldWallMesh, bldFade, exitMarks, staticTex: staticTex.splice(0), staticMats: staticMats.splice(0),
    checkpoints: getCheckpoints(),
  };
}
function applyScene(s: Scene3D) {
  ({ waterMat, glowNightMat, lampSpots, lampHalos, spinners, flames, liftAt, tollRoof, behindFade, furrows, cranePlats, bldMesh, bldWallMesh, bldFade, exitMarks } = s);
  staticGroup = s.group;
  staticTex.length = 0; staticTex.push(...s.staticTex);
  staticMats.length = 0; staticMats.push(...s.staticMats);
  for (const sm of staticMats) boardMats.add(sm);
  setCheckpoints(s.checkpoints);
  LIFT = 0;
}
function disposeScene(s: Scene3D) {
  const mats = new Set<THREE.Material>();
  s.group.traverse((o: any) => {
    if (o.geometry && o.geometry !== objGeo) o.geometry.dispose();
    if (o.material) for (const mt of Array.isArray(o.material) ? o.material : [o.material]) mats.add(mt);
  });
  for (const mt of mats) {
    if (mt.userData?.shared) continue;
    const mp = (mt as any).map;
    if (mp && !sharedTexs.has(mp)) mp.dispose();
    retiredMats.push(mt);
  }
  for (const sm of s.staticMats) {
    boardMats.delete(sm);
    if (sm.map && !sharedTexs.has(sm.map)) sm.map.dispose();
    retiredMats.push(sm);
  }
}
/** guarda una escena armada; si sobran, libera la más vieja */
function stashScene(s: Scene3D) {
  sceneCache.delete(s.key);
  sceneCache.set(s.key, s);
  while (sceneCache.size > keepScenes()) {
    const [k, old] = sceneCache.entries().next().value!;
    sceneCache.delete(k);
    disposeScene(old);
  }
}
/** Muestra la escena del mapa: la guardada si la hay, si no la arma. La anterior queda guardada. */
function switchScene(v: WorldView, key: string) {
  if (staticGroup) {
    scene.remove(staticGroup);
    // en el editor el mapa cambia sin que cambien sus tiles (alturas, dibujos): ahí no se guarda nada
    const old = captureScene(builtKey);
    if (v.editor) disposeScene(old); else stashScene(old);
    staticGroup = null;
  }
  if (pre?.key === key) runPre(Infinity); // a medio armar de otro mapa: sigue después
  const kept = sceneCache.get(key);
  if (kept) {
    sceneCache.delete(key);
    applyScene(kept);
    scene.add(kept.group);
  } else build(v);
}
// El estado de la escena que vive en variables del módulo: prebuild3D lo intercambia con el de la escena a medio
// armar en cada paso, así la que se ve no se toca.
type Live = Omit<Scene3D, 'key' | 'group'> & { group: THREE.Group | null; LIFT: number };
function swapLive(o: Live) {
  const cur: Live = {
    group: staticGroup, waterMat, glowNightMat, lampSpots, lampHalos, spinners, flames, liftAt, tollRoof, behindFade, furrows,
    cranePlats, bldMesh, bldWallMesh, bldFade, exitMarks, staticTex: staticTex.splice(0), staticMats: staticMats.splice(0),
    checkpoints: getCheckpoints(), LIFT,
  };
  ({ waterMat, glowNightMat, lampSpots, lampHalos, spinners, flames, liftAt, tollRoof, behindFade, furrows, cranePlats, bldMesh, bldWallMesh, bldFade, exitMarks, LIFT } = o);
  staticGroup = o.group;
  staticTex.push(...o.staticTex);
  staticMats.push(...o.staticMats);
  setCheckpoints(o.checkpoints);
  return cur;
}
let pre: { key: string; steps: Generator<void, void, void>; live: Live } | null = null;
/** corre la escena a medio armar hasta `until` (ms de performance.now) o hasta terminarla; true si quedó lista */
function runPre(until: number) {
  if (!pre) return false;
  const p = pre;
  const mine = swapLive(p.live);
  let done = false;
  try {
    do done = !!p.steps.next().done; while (!done && performance.now() < until);
  } catch (e) {
    console.warn('prearmado 3D', e);
    pre = null;
  } finally {
    p.live = swapLive(mine);
  }
  if (!done || !pre) return false;
  pre = null;
  for (const sm of p.live.staticMats) boardMats.delete(sm);
  const group = p.live.group!;
  // las texturas suben a la placa ahora, no en el primer cuadro del mapa nuevo
  // y los shaders se compilan y los límites de cada malla se calculan ahora también (si no, cada cosa tarda unos ms
  // en el cuadro del cruce, que en un celular se sienten)
  group.traverse((o: any) => {
    o.geometry?.computeBoundingSphere?.();
    for (const mt of o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []) if (mt.map) renderer!.initTexture(mt.map);
  });
  renderer!.compileAsync(group, camera, scene).catch(() => { /* se compila al dibujar */ }); // sin esperar el enlace (KHR_parallel_shader_compile)
  stashScene({ ...p.live, key: p.key, group });
  return true;
}
/**
 * Arma de a poco (unos ms por cuadro) la escena de otro mapa, el vecino al que se acerca el jugador, para que al
 * cruzar ya esté lista. Si ya está guardada o se está armando, no hace nada.
 */
export function prebuild3D(v: Pick<WorldView, 'map' | 'tiles' | 'ring'>) {
  if (!renderer) return;
  const key = keyOf(v.map, v.tiles as any[]);
  if (key === builtKey || sceneCache.has(key) || pre?.key === key) return;
  const empty: Live = {
    group: null, waterMat: null, glowNightMat: null, lampSpots: [], lampHalos: [], spinners: [], flames: [], liftAt: () => 0, tollRoof: null,
    behindFade: null, furrows: [], cranePlats: [], bldMesh: null, bldWallMesh: null, bldFade: null, exitMarks: [], staticTex: [], staticMats: [],
    checkpoints: [], LIFT: 0,
  };
  pre = { key, steps: buildSteps(v as WorldView), live: empty };
}


// ---------------------------------------------------------------- cuadro
export function drawWorld3D(v: WorldView, t: number) {
  if (!renderer) return;
  syncSize();
  const m = v.map;
  const key = tilesKey(m, v.tiles as any[]);
  if (key !== builtKey) {
    switchScene(v, key);
    builtKey = key;
    litBlend = v.lit ? 1 : 0;
    for (const [, b] of boards) dropBoard(b);
    boards.clear();
    camReady = false;
  }
  const dtSec = prevFrameAt ? Math.min(0.05, Math.max(0.001, (t - prevFrameAt) / 1000)) : 0.016;
  prevFrameAt = t;
  waterTime.value = t / 1000;
  waterMurk.value = v.murk ?? 0;
  windTime.value = t / 1000;
  const wx = v.weather ?? 'clear';
  const windBoost = wx === 'storm' ? 2.4 : wx === 'rain' ? 1.5 : 1;
  for (const sp of spinners) sp.obj.rotation.z = -(t / 1000) * sp.speed * windBoost;
  for (const fl of flames) {
    const f = 0.88 + 0.16 * Math.sin(t / 95 + fl.phase) + 0.07 * Math.cos(t / 55 + fl.phase * 1.7);
    fl.obj.scale.set(0.95 + (1 - f) * 0.25, f, 0.95 + (1 - f) * 0.25);
    fl.obj.position.y = fl.baseY;
  }
  for (const f of furrows) f.mesh.visible = v.tileAt(f.x, f.y) === FURROW;
  for (const f of cranePlats) { const c = v.tileAt(f.x, f.y); f.mesh.visible = c === CRANE_DOCK || c === CRANE_MOVING; }
  if (tollRoof) {
    const under = tollZone(m.toll, v.player.x, v.player.y);
    tollRoof.k += ((under ? 0.3 : 1) - tollRoof.k) * 0.15;
    tollRoof.mat.opacity = tollRoof.k;
    tollRoof.mat.depthWrite = tollRoof.k > 0.95;
  }
  if (bldFade) {
    const { x, y } = v.player;
    let n = 0;
    bldFade.zones.forEach(([x0, x1, y0, y1], i) => {
      const under = x >= x0 && x <= x1 && y >= y0 && y <= y1;
      let k = bldFade!.k[i];
      if (!under && k === 1) return;
      k += ((under ? 0.3 : 1) - k) * 0.15;
      if (k > 0.99) k = 1;
      bldFade!.k[i] = k;
      if (k < 1 && n < BLD_FADE_SLOTS) bldFadeU.value[n++].set(i, k);
    });
    for (; n < BLD_FADE_SLOTS; n++) bldFadeU.value[n].set(-1, 1);
  }
  if (behindFade) {
    const { x, y } = v.player;
    const under = behindFade.zones.some(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
    behindFade.k += ((under ? 0.35 : 1) - behindFade.k) * 0.15;
    behindFade.mat.opacity = behindFade.k;
    behindFade.mat.depthWrite = behindFade.k > 0.95;
  }
  // flechas de salida: avanzan hacia afuera y se apagan, dos por salida, una detrás de la otra
  for (const e of exitMarks) {
    const k = (t / 1400 + e.phase) % 1;
    const d = k * 0.9 - 0.35;
    const px = e.x + e.dx * d, pz = e.z + e.dz * d;
    e.mesh.position.set(px, liftAt(px, pz) + 0.03, pz);
    (e.mesh.material as THREE.MeshBasicMaterial).opacity = Math.sin(k * Math.PI) * 0.75;
  }
  const seen = new Set<any>();
  const onWaterAt = (x: number, z: number) => { const c = v.tileAt(Math.floor(x), Math.floor(z)); return c != null && kindOf(c) === 'water'; };
  // Un personaje se para en el centro de su casillero, un poco hacia adelante (como sus pies en el sprite 2D).
  const stand = (b: Board, pos: { x: number; y: number }) => {
    const x = pos.x / T + 0.5, z = pos.y / T + 0.72;
    b.root.position.set(x, onWaterAt(x, z - 0.2) ? -0.06 : liftAt(x, z - 0.22), z);
  };
  const p = v.player;
  const ppos = v.entityPos(p);
  // Canoa: al embarcar aparece en el agua y el personaje salta adentro a mitad del paso; al bajar a tierra salta
  // afuera y la canoa se hunde y se apaga en su lugar. Navegando, va con el personaje.
  const fromWater = !!(p.moving && p.from) && v.tileAt(p.from.x, p.from.y) === '~';
  const toWater = v.tileAt(p.x, p.y) === '~';
  const stepK = p.moving && p.from ? Math.min(1, p.t / p.dur) : 1;
  const boarding = !!(p.moving && p.from) && !fromWater && toWater;
  const landing = !!(p.moving && p.from) && fromWater && !toWater;
  const afloat = toWater || landing; // hay canoa en pantalla
  const seated = boarding ? stepK >= 0.5 : landing ? stepK < 0.5 : toWater;
  const inCanoe = seated;
  const pb = boardFor(p, 'player:' + v.look, () => board(charSprite(v.look, 'down', 0), 1, TILT_CHAR, 0.34));
  seen.add(p);
  setBoardCanvas(pb, charSprite(v.look, p.dir, poseOf(p, true, inCanoe)));
  stand(pb, ppos);
  // salto de desnivel: el sprite sube y baja, la sombra queda en el suelo
  const hopK = p.moving && p.from && p.y - p.from.y === 2 ? Math.min(1, p.t / p.dur) : -1;
  if (hopK >= 0) pb.root.position.y += Math.sin(hopK * Math.PI) * 0.45;
  let canoe: { x: number; z: number; dir: string; alpha: number; moving: boolean } | null = null;
  if (afloat) {
    const anchor = boarding ? { x: p.x, y: p.y } : landing ? p.from : null;
    const cx = anchor ? anchor.x + 0.5 : ppos.x / T + 0.5, cz = anchor ? anchor.y + 0.5 : ppos.y / T + 0.5;
    canoe = { x: cx, z: cz, dir: p.dir, alpha: boarding ? Math.min(1, stepK * 2.5) : landing ? 1 - stepK : 1, moving: !!p.moving && !boarding && !landing };
  }
  const seat = updateCanoe3D(scene, canoe, t);
  if (canoe && seated) {
    const cv = seatedSprite(v.look, p.dir);
    if (!seatBoard) { seatBoard = board(cv, 1, TILT_CHAR); scene.add(seatBoard.root); }
    setBoardCanvas(seatBoard, cv);
    seatBoard.root.visible = true;
    seatBoard.root.position.set(canoe.x + seat.sway * -0.15 * Math.sin(dirYaw(p.dir)), seat.seatY, canoe.z + 0.02);
    pb.root.visible = false;
  } else {
    if (seatBoard) seatBoard.root.visible = false;
    pb.root.visible = true;
    // de la orilla a la canoa (o al revés): un saltito
    if (boarding || landing) pb.root.position.y += Math.sin(stepK * Math.PI) * 0.22;
  }
  // Bicicleta 3D bajo el jugador cuando anda en bici
  if (v.bike && !inCanoe) {
    const bg = getBikeGroup();
    bg.visible = true;
    const bob = p.moving ? Math.abs(Math.sin(t / 70)) * 0.03 : 0;
    bg.position.set(pb.root.position.x, pb.root.position.y + bob, pb.root.position.z + 0.02);
    bg.rotation.y = p.dir === 'right' ? 0 : p.dir === 'left' ? Math.PI : p.dir === 'up' ? Math.PI / 2 : -Math.PI / 2;
    if (p.moving) for (const w of bikeWheels) w.rotation.z -= 16 * dtSec;
    pb.root.position.y += 0.24 + bob;
  } else if (bikeGroup) bikeGroup.visible = false;
  for (const n of v.npcs) {
    if (!n.visible) continue;
    const look = n.def.look;
    if (look === null) continue;
    seen.add(n);
    if (look === 'machine') {
      const b = boardFor(n, 'machine', machineBoard);
      b.root.position.set(n.x + 0.5, liftAt(n.x + 0.5, n.y + 0.5), n.y + 0.5);
      (b.root.userData.led.material as THREE.MeshBasicMaterial).color.set(Math.floor(t / 400) % 2 ? 0xff5a4a : 0x8a2a2a);
      continue;
    }
    if (look === 'repetidora') {
      const b = boardFor(n, 'repetidora', relayBoard);
      b.root.position.set(n.x + 0.5, liftAt(n.x + 0.5, n.y + 0.5), n.y + 0.5);
      (b.root.userData.led.material as THREE.MeshBasicMaterial).color.set(Math.floor(t / 350) % 2 ? 0x2a5a8a : 0x6ac8ff);
      continue;
    }
    if (look === 'ball') {
      const b = boardFor(n, 'ball', () => board(ballCanvas(), 1));
      const under = v.tileAt(n.x, n.y);
      if (under && TILE_INFO[under]?.solid) {
        // sobre una mesa: la pokebola va arriba del tablero, pegada al dibujo del mueble (como en el mapa 2D)
        const up = 0.5;
        b.root.position.set(n.x + 0.5, up * Math.cos(TILT_OBJ), n.y + 1 - up * Math.sin(TILT_OBJ) + 0.06);
      } else stand(b, v.entityPos(n));
      continue;
    }
    if (typeof look === 'string' && look.startsWith('animal:')) {
      // criaturas a lo lejos: su propio sprite de mapa (mira a la derecha, a tamaño de pixel como los personajes);
      // las que no tienen usan su sprite de combate en chico (mira a la izquierda). Dan saltitos al moverse.
      const ow = overworldCreature(look.slice(7), !!n.moving || !!n.fly, t);
      const b = ow
        ? boardFor(n, look + ':ow', () => board(ow, ow.width / T, TILT_CHAR, Math.max(6, ow.width * 0.36) / T))
        : boardFor(n, look, () => board(creatureSprite(look.slice(7)), 1.5, TILT_CHAR, 0.38));
      if (ow) setBoardCanvas(b, ow);
      stand(b, v.entityPos(n));
      b.root.scale.x = ow ? (n.dir === 'left' ? -1 : 1) : n.dir === 'right' ? -1 : 1;
      b.root.position.y += n.moving ? Math.abs(Math.sin(t / 90)) * 0.12 : 0;
      if (n.fly) {
        const fk = Math.min(1, (performance.now() - n.fly.t0) / n.fly.ms);
        b.root.position.x += fk * 3;
        b.root.position.y += fk * fk * 9;
        b.root.position.z -= fk * 3;
      }
      continue;
    }
    let lk = look ?? 'boy';
    if (lk === 'swimmer' && v.tileAt(n.x, n.y) !== '~') lk = 'turista';
    // manifestante con cartel: un sprite más alto (el cartel va sobre la cabeza)
    const sign = n.def.sign != null && lk !== 'swimmer' ? n.def.sign : null;
    const sprite = (dir: string, f: number) => (sign != null ? protestSprite(lk, dir, f, sign) : charSprite(lk, dir, f));
    const b = boardFor(n, sign != null ? lk + ':sign' : lk, () => board(sprite('down', 0), 1, TILT_CHAR, 0.34));
    setBoardCanvas(b, sprite(n.dir, poseOf(n, false, false)));
    stand(b, v.entityPos(n));
  }
  v.items.forEach((it) => {
    if (it.hidden) return; // hidden in the scenery: nothing to see
    seen.add(it);
    const b = boardFor(it, 'ball', () => board(ballCanvas(), 1));
    stand(b, { x: it.x * T, y: it.y * T });
  });
  if (v.legend?.sea) {
    // leyenda del mar: la línea de agua del dibujo queda sobre la superficie y el resto del cuerpo, bajo el agua
    seen.add(v.legend);
    const c = seaLegendCanvas(v.legend.species, v.seaRise?.(v.legend) ?? 1, t, '3d');
    const b = boardFor(v.legend, 'sea:' + v.legend.species, () => { const bb = board(c, 4.2); if (bb.mesh) bb.mesh.castShadow = false; return bb; });
    texOf(c).needsUpdate = true;
    b.root.position.set(v.legend.x + 0.5, -0.06 - ((SEA_H - SEA_WL) / SEA_H) * b.h * Math.cos(TILT_CHAR), v.legend.y + 0.6);
  } else if (v.legend) {
    seen.add(v.legend);
    const b = boardFor(v.legend, 'legend:' + v.legend.species, () => board(creatureSprite(v.legend.species), 2));
    stand(b, { x: v.legend.x * T, y: v.legend.y * T });
    b.root.position.y = Math.sin(t / 300) * 0.12;
  }
  for (const [k, b] of boards) {
    if (!seen.has(k)) { dropBoard(b); boards.delete(k); continue; }
    // la sombra queda en el suelo aunque el sprite salte (desnivel, saltitos, la canoa); se achica al subir
    const sh = b.root.userData.blob as THREE.Mesh | undefined;
    if (sh) {
      const r = b.root.position, ground = onWaterAt(r.x, r.z - 0.2) ? -0.06 : liftAt(r.x, r.z - 0.22);
      const up = r.y - ground;
      sh.position.y = 0.07 - up;
      sh.visible = up < 1.5 && !(k === p && inCanoe);
    }
  }
  // caña, línea y boya mientras pesca; se oculta al terminar
  updateFishing3D(scene, v.fishing, ppos.x / T + 0.5, ppos.y / T + 0.72, -0.06, t);
  // emoción "!" sobre un NPC
  if (v.emote) {
    if (!emoteSprite) {
      emoteSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: emoteTex(), depthTest: false, toneMapped: false }));
      emoteSprite.scale.set(0.45, 0.56, 1);
      emoteSprite.renderOrder = 10;
      scene.add(emoteSprite);
    }
    const ep = v.entityPos(v.emote.npc);
    emoteSprite.visible = true;
    emoteSprite.position.set(ep.x / T + 0.5, 1.55, ep.y / T + 0.5);
  } else if (emoteSprite) emoteSprite.visible = false;
  // marcas de misión sobre quien tiene el próximo paso de una misión del Diario
  const marks = v.marks ?? [];
  while (markSprites.length < marks.length) {
    markTexture ??= markTex();
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTexture, depthTest: false, toneMapped: false }));
    sp.scale.set(0.34, 0.4, 1);
    sp.renderOrder = 10;
    scene.add(sp);
    markSprites.push(sp);
  }
  markSprites.forEach((sp, i) => {
    const n = marks[i];
    sp.visible = !!n;
    if (!n) return;
    const p = v.entityPos(n);
    sp.position.set(p.x / T + 0.5, 1.5 + Math.sin(t / 260) * 0.04, p.y / T + 0.5);
  });

  // ---- luz del día, arco solar y atmósfera
  const cave = !m.indoor && (m.theme === 'cueva' || !!m.dark); // las cuevas siempre están oscuras, sea la hora que sea
  const hr = v.editor ? 12 : cave ? 0 : skyHour();
  // Curvas suaves de amanecer, atardecer y noche (sin saltos bruscos)
  const night = cave ? 1 : (1 - smoothstep(5.0, 7.6, hr)) + smoothstep(18.6, 21.0, hr);
  const dusk = cave ? 0 : Math.max(
    smoothstep(5.2, 6.7, hr) * (1 - smoothstep(6.7, 8.6, hr)),
    smoothstep(16.8, 18.6, hr) * (1 - smoothstep(18.6, 20.5, hr)),
  );
  const rainDim = !m.indoor && !cave && (wx === 'rain' || wx === 'storm') ? (wx === 'storm' ? 0.55 : 0.35) : 0;
  const targetLit = v.lit ? 1 : 0;
  litBlend += (targetLit - litBlend) * Math.min(1, dtSec * 4.5);
  const dark = !!m.dark && !v.lit;
  const darkK = m.dark ? 1 - litBlend : 0;
  _sky.copy(_skyDay).lerp(_skyDusk, dusk * 0.8).lerp(_skyRain, rainDim * 0.75).lerp(_skyNight, night);
  const indoor = !!m.indoor;
  scene.background = indoor || cave ? _bgDark : _sky;
  // Tinte ambiental suave en sprites 2D y fachadas para armonizar con el 3D
  _spriteTint.copy(_white).lerp(_warmTint, indoor ? 0.06 : dusk * 0.42).lerp(_coolTint, indoor || darkK > 0.5 ? 0 : night * 0.45);
  const spriteDay = (indoor ? 0.86 : 0.85 * (1 - night * 0.62) * (1 - dusk * 0.08) * (1 - rainDim * 0.14)) * (1 - darkK);
  lightBoards(spriteDay, darkK > 0.5, _spriteTint);
  // Rebote hemisférico adaptado al bioma del mapa
  const gCol = indoor ? 0x90806e : cave ? 0x26283a : m.theme === 'arena' ? 0xb49e72 : m.theme === 'ciudad' ? 0x7a808c : m.theme === 'colorada' ? 0x8a5838 : m.theme === 'sierra' ? 0x626a5a : 0x5a7a3a;
  hemi.groundColor.setHex(gCol);
  const baseHemi = indoor ? 1.55 : (1.18 - night * 0.76) * (1 - rainDim * 0.2);
  hemi.intensity = 0.06 * darkK + baseHemi * (1 - darkK);
  // Adentro la sala está igual de clara a toda hora (luz de casa): la hora de afuera no la azula ni la oscurece;
  // de noche solo entibia un poco el tono, por las lámparas prendidas.
  const lampWarm = indoor ? night * 0.4 : 0;
  if (indoor) hemi.color.copy(_hemiDay).lerp(_lampLight, lampWarm);
  else hemi.color.copy(_hemiDay).lerp(_hemiDusk, dusk * 0.65).lerp(_skyRain, rainDim * 0.5).lerp(_hemiNight, night);
  sun.intensity = (indoor ? 1.2 : 2.65 * (1 - night * 0.82) * (1 - rainDim * 0.5)) * (1 - darkK);
  if (indoor) sun.color.copy(_sunDay).lerp(_lampLight, lampWarm);
  else sun.color.copy(_sunDay).lerp(_sunDusk, dusk * 0.85).lerp(_sunRain, rainDim * 0.45).lerp(_sunNight, night);
  if (glowNightMat) {
    const k = 0.24 + 0.76 * Math.max(0, Math.min(1, (night - 0.1) / 0.6));
    glowNightMat.color.setRGB(k, k, k);
  }
  if (cave || darkK > 0.5) waterGlintCol.value.setRGB(0, 0, 0);
  else {
    waterGlintCol.value.setRGB(0.35, 0.38, 0.42);
    if (dusk > 0.01) waterGlintCol.value.lerp(_sunDusk, dusk * 0.55);
    if (night > 0.01) waterGlintCol.value.lerp(_fogNight, night * 0.72);
  }
  const px = v.editor ? v.editor.x : ppos.x / T + 0.5, pz = v.editor ? v.editor.z : ppos.y / T + 0.5; // el editor: sol y sombras donde mira
  // Arco solar dinámico según hora del día (mañana desde el este, mediodía alto, tarde desde el oeste)
  const dayT = Math.max(0, Math.min(1, (hr - 6) / 13));
  const sunAng = (dayT - 0.5) * 1.45;
  const sunX = indoor ? -6 : night > 0.7 ? -9 : Math.sin(sunAng) * 16;
  const sunY = indoor ? 18 : night > 0.7 ? 15 : 10 + Math.cos(sunAng) * 11;
  const sunZ = indoor ? 6 : 6.5 + Math.abs(Math.sin(sunAng)) * 2.5;
  sun.position.set(px + sunX, sunY, pz + sunZ);
  sun.target.position.set(px, 0, pz);
  // Estiramiento sutil de sombras radiales de personajes opuesto al sol
  const shOffX = indoor ? 0 : Math.max(-0.14, Math.min(0.14, -sunX * 0.008));
  for (const [, b] of boards) {
    const sh = b.root.userData.blob as THREE.Mesh | undefined;
    if (sh) sh.position.x = shOffX;
  }
  playerLamp.position.set(px, 1.4, pz + 0.3);
  playerLamp.intensity = darkK > 0 ? 1.6 + 4.9 * darkK : indoor ? 0 : night * 1.6;
  playerLamp.distance = darkK > 0.5 ? 6.5 : 5.5;
  animateCheckpoints(t, dark ? 1 : night, v.checkpoint ?? null);
  // faroles y fogones más cercanos (top-LAMPS+1 en una sola pasada, sin crear arreglos; el de más sirve para el fundido)
  const TOP = LAMPS + 1;
  let foundLamps = 0;
  for (let i = 0; i < lampSpots.length; i++) {
    const l = lampSpots[i];
    if (!l.always && night <= 0.25) continue;
    const d2 = (l.x - px) ** 2 + (l.z - pz) ** 2;
    if (foundLamps < TOP) {
      let j = foundLamps++;
      while (j > 0 && topLampD2[j - 1] > d2) { topLamps[j] = topLamps[j - 1]; topLampD2[j] = topLampD2[j - 1]; j--; }
      topLamps[j] = l; topLampD2[j] = d2;
    } else if (d2 < topLampD2[TOP - 1]) {
      let j = TOP - 1;
      while (j > 0 && topLampD2[j - 1] > d2) { topLamps[j] = topLamps[j - 1]; topLampD2[j] = topLampD2[j - 1]; j--; }
      topLamps[j] = l; topLampD2[j] = d2;
    }
  }
  for (let i = 0; i < lampPool.length; i++) {
    const l = lampPool[i];
    if (i >= foundLamps) { l.intensity = 0; continue; }
    const s = topLamps[i]!;
    l.position.set(s.x, s.y, s.z);
    l.color.setHex(s.color);
    // la última luz se apaga de a poco cuando otro farol queda casi igual de cerca (así no salta al cambiar cuál se ilumina)
    let edgeFade = i >= LAMPS - 2 ? Math.max(0, Math.min(1, 1 - (Math.sqrt(topLampD2[i]) - 10) / 8)) : 1;
    if (i === LAMPS - 1 && foundLamps > LAMPS) edgeFade *= Math.min(1, (Math.sqrt(topLampD2[LAMPS]) - Math.sqrt(topLampD2[i])) / 1.5);
    l.intensity = (s.always ? 3.2 : (indoor ? 2.4 : 4.2) * night) * (0.9 + 0.1 * Math.sin(t / 130 + s.x * 3)) * edgeFade;
  }
  // Halos suaves sobre faroles, fogones, faros y cristales
  for (const h of lampHalos) {
    const pulse = 0.92 + 0.08 * Math.sin(t / 160 + h.phase);
    const op = h.always ? 0.58 * pulse : Math.max(0, (night - 0.18) / 0.82) * 0.52 * pulse;
    h.sprite.visible = op > 0.02;
    if (h.sprite.visible) {
      (h.sprite.material as THREE.SpriteMaterial).opacity = op;
      const sc = h.base * (0.95 + 0.06 * pulse);
      h.sprite.scale.set(sc, sc, 1);
    }
  }
  // Lluvia 3D en espacio de mundo y motas de ambiente (luciérnagas de noche, polen de día)
  if (rainMesh) {
    const raining = !indoor && !cave && (wx === 'rain' || wx === 'storm');
    rainMesh.visible = raining;
    if (raining) {
      const pos = rainMesh.geometry.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      const speed = wx === 'storm' ? 0.44 : 0.28;
      const slant = wx === 'storm' ? -0.22 : -0.12;
      for (let i = 0; i < arr.length; i += 6) {
        arr[i + 1] -= speed;
        arr[i] += slant * speed;
        if (arr[i + 1] < 0) {
          arr[i] = (rnd(i, Math.floor(t / 120), 1) - 0.5) * 26;
          arr[i + 1] = 11 + rnd(i, 2, 7) * 4;
          arr[i + 2] = (rnd(i, Math.floor(t / 120), 3) - 0.5) * 20;
        }
        arr[i + 3] = arr[i] + slant * 0.7;
        arr[i + 4] = arr[i + 1] - 0.65;
        arr[i + 5] = arr[i + 2] + 0.06;
      }
      pos.needsUpdate = true;
      rainMesh.position.set(px, 0, pz);
      (rainMesh.material as THREE.LineBasicMaterial).opacity = wx === 'storm' ? 0.58 : 0.42;
    }
  }
  if (moteMesh && moteMat) {
    const showMotes = !indoor && !dark && wx !== 'rain' && wx !== 'storm';
    moteMesh.visible = showMotes;
    if (showMotes) {
      const pos = moteMesh.geometry.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      const tt = t / 1000;
      for (let i = 0; i < arr.length; i += 3) {
        const idx = i / 3;
        arr[i] = ((rnd(idx, 4, 9) - 0.5) * 22) + Math.sin(tt * 0.7 + idx * 1.9) * 0.75;
        arr[i + 1] = 0.45 + rnd(idx, 5, 9) * 2.1 + Math.sin(tt * 1.2 + idx * 2.7) * 0.25;
        arr[i + 2] = ((rnd(idx, 6, 9) - 0.5) * 18) + Math.cos(tt * 0.6 + idx * 1.3) * 0.75;
      }
      pos.needsUpdate = true;
      moteMesh.position.set(px, liftAt(px, pz), pz);
      if (night > 0.35 || cave) {
        moteMat.color.setHex(cave ? 0x9ce0ff : 0xdcff6a);
        moteMat.size = 0.28 + 0.08 * Math.sin(t / 240);
        moteMat.opacity = cave ? 0.52 : 0.45 + night * 0.42;
      } else {
        moteMat.color.setHex(dusk > 0.2 ? 0xffd280 : 0xfff8d8);
        moteMat.size = 0.18;
        moteMat.opacity = 0.26 + dusk * 0.22;
      }
    }
  }
  // niebla: clima, máquinas de niebla del PP y cuevas

  // ---- cámara: sigue al jugador desde arriba y atrás, como mirar el mapa en diagonal
  const zoom = v.zoom >= 2 ? 0.8 : 1;
  const dist = (indoor ? 10 : 15) * zoom;
  const camD = Math.hypot(dist * 0.95, dist * 0.78);
  // Niebla del PP y del clima: medida en el suelo desde el jugador (near negativo, ver fog_vertex arriba),
  // abriendo el campo visual progresivamente a medida que baja la toxicidad del Medidor de Niebla (pp: 1..0).
  const pp = Math.max(0, Math.min(1, v.ppFog ?? 0));
  const clr = 1 - pp;
  const FOG_RING = {
    machine: [1.1 + clr * 0.6, 4.2 + clr * 1.4],
    story: [2.5 + clr * 2.5, 8 + clr * 7],
    weather: [4 + clr * 3.5, 12 + clr * 9],
  } as const;
  const ring = v.fogRing ?? (!dark && !cave && !indoor && v.fog ? FOG_RING[v.fog] : null);
  _fogCol.copy(_fogDay).lerp(_fogNight, night * 0.82);
  if (m.dark) {
    _fogObj.color.setHex(0x05050c);
    _fogObj.near = -(1.5 + litBlend * 1.7);
    _fogObj.far = 4.2 + litBlend * 4.6;
  } else if (cave) {
    _fogObj.color.setHex(0x05050c);
    _fogObj.near = -3.2;
    _fogObj.far = 8.8;
  } else if (ring) {
    _fogObj.color.copy(_fogCol);
    _fogObj.near = -ring[0];
    _fogObj.far = ring[1];
  } else if (!indoor) {
    _horizonCol.copy(_fogCol).lerp(_sky, 1 - pp * 0.45);
    _fogObj.color.copy(_horizonCol);
    _fogObj.near = camD + 14 - pp * 7;
    _fogObj.far = camD + 42 - pp * 18;
  } else {
    _fogObj.near = 999;
    _fogObj.far = 1000;
  }
  if (ring) scene.background = _fogCol;
  if (v.editor) { _fogObj.near = 999; _fogObj.far = 1000; } // el editor ve todo el mapa
  let tx = px, tz = pz;
  if (indoor) {
    // Interiores: cámara más alta y empinada, alejada lo justo para que entre la sala entera (como en 2D). En salas
    // más grandes que la pantalla (gimnasios, el depósito) sigue al jugador sin mostrar el vacío de afuera.
    const pitch = 1.03; // ~59°
    const fovT = Math.tan((camera.fov * Math.PI) / 360);
    const aspect = camera.aspect;
    const maxW = 15.5 / zoom; // ancho máximo de piso a la vista (con zoom, menos)
    const needW = (m.w + 0.6) / (2 * fovT * aspect);
    const needH = ((m.h + 1.2) * Math.sin(pitch)) / (2 * fovT);
    const D = Math.min(Math.max(needW, needH, 9), maxW / (2 * fovT * aspect));
    const viewW = 2 * D * fovT * aspect;
    const viewH = (2 * D * fovT) / Math.sin(pitch);
    const fit = (p: number, size: number, view: number, lo: number) => (view >= size + lo ? size / 2 : Math.min(Math.max(p, view / 2 - lo / 2), size - view / 2 + lo / 2));
    tx = fit(px, m.w, viewW, 0.4);
    tz = fit(pz - 0.3, m.h, viewH, 0.8) + 0.25; // el muro del fondo se ve de frente: un poco más de lugar abajo
    if (v.fogRing) { tx = px; tz = pz; } // sala con niebla (Torre de Niebla): la niebla se mide desde donde mira la cámara, que sigue al jugador
    _look.set(tx, 0, tz);
    _want.set(tx, D * Math.sin(pitch), tz + D * Math.cos(pitch));
  } else {
    _want.set(tx, dist * 0.95, tz + dist * 0.78);
    _look.set(tx, 0.4, tz + 0.2);
  }
  if (v.editor) {
    // editor de mapas: la cámara va donde la llevan (sin suavizar), el jugador no se ve
    const e = v.editor;
    _look.set(e.x, 0, e.z);
    _want.set(e.x, e.dist * Math.sin(EDITOR_PITCH), e.z + e.dist * Math.cos(EDITOR_PITCH));
    camReady = false;
    pb.root.visible = false;
    if (seatBoard) seatBoard.root.visible = false;
  }
  if (overlay && overlay.mesh.parent !== scene) scene.add(overlay.mesh);
  if (overlay) overlay.mesh.visible = !!v.editor;
  // La cámara va pegada al jugador: si se arrastra detrás, el personaje se desliza por la pantalla al
  // caminar y vuelve al centro al frenar. Solo los saltos grandes (zoom, salas que se encuadran) se suavizan.
  if (!camReady) { camPos.copy(_want); camLook.copy(_look); prevWant.copy(_want); prevLook.copy(_look); camReady = true; }
  camPos.add(_delta.subVectors(_want, prevWant)); camLook.add(_delta.subVectors(_look, prevLook)); // sigue el paso del jugador tal cual
  camPos.lerp(_want, 0.2); camLook.lerp(_look, 0.2); // y suaviza solo lo que quedaba de un salto
  prevWant.copy(_want); prevLook.copy(_look);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  renderer.render(scene, camera);
  if (retiredMats.length) disposeRetired();
  else if (pre && !v.editor) runPre(performance.now() + (lowPerf3D ? 4 : 6)); // el vecino, de a poco (prebuild3D)
  drewAt = performance.now();
}
