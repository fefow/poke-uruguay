// WebGL presentation layer (PixiJS). The game still draws its 480x270 pixel-art
// frame into a 2D canvas; this layer uploads it as a texture every frame and
// shows it through a colour-grading shader (vignette, soft bloom): menus, title and scenes. The world and the
// battles are 3D (world-3d.ts); this layer is off on those frames.
// If WebGL is unavailable the plain 2D canvas stays visible.
import 'pixi.js/unsafe-eval'; // no new Function(): the page CSP forbids eval
import { Application, Sprite, Texture, Filter, GlProgram, TexturePool } from 'pixi.js';
import { W, H, FW, FH, viewRevision, skyHour, smoothstep } from './screen.ts';
import { settings } from '../game/state.ts';

const VERT = `in vec2 aPosition;
out vec2 vTextureCoord;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;
void main(){
  vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
  position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
  position.y = position.y * (2.0 * uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
  gl_Position = vec4(position, 0.0, 1.0);
  vTextureCoord = aPosition * (uOutputFrame.zw * uInputSize.zw);
}`;

const FRAG = `in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform float uWarm;   // 0 = neutral, >0 warm light
uniform float uVig;    // vignette strength
uniform vec2 uTexel;   // 1 / source size
void main(){
  vec2 uv = vTextureCoord;
  vec3 c = texture(uTexture, uv).rgb;
  // soft bloom: average of the 4 diagonal neighbours, only the bright part
  vec3 b = (texture(uTexture, uv + uTexel * vec2( 1.5,  1.5)).rgb + texture(uTexture, uv + uTexel * vec2(-1.5,  1.5)).rgb
          + texture(uTexture, uv + uTexel * vec2( 1.5, -1.5)).rgb + texture(uTexture, uv + uTexel * vec2(-1.5, -1.5)).rgb) * 0.25;
  c += max(b - 0.72, 0.0) * 0.55;
  // gentle contrast + saturation
  c = (c - 0.5) * 1.06 + 0.5;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, 1.1);
  c *= mix(vec3(1.0), vec3(1.06, 1.0, 0.9), uWarm);
  // vignette
  vec2 d = uv - 0.5;
  float v = smoothstep(0.35, 0.95, length(d * vec2(1.0, 1.15)));
  c *= 1.0 - v * uVig;
  finalColor = vec4(c, 1.0);
}`;

let app = null;
let tex = null;
let uniforms = null;
let live = null; // the filter's own uniform values

/** 0 by day, 1 at night, smooth across dusk and dawn (matching world-3d.ts). */
export function nightLevel(hr = skyHour()) {
  return Math.min(1, Math.max(0, (1 - smoothstep(5.0, 7.6, hr)) + smoothstep(18.6, 21.0, hr)));
}

let activeScale = 4;
let mainSprite: Sprite | null = null;
let sizeRev = 0;

/** Create the WebGL canvas on top of the 2D one. Resolves false when WebGL is not available. */
export async function mountPixi(source, host) {
  try {
    const coarseTouch = typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches;
    activeScale = coarseTouch || settings.perf ? 2 : 4;
    const canvas = document.createElement('canvas');
    canvas.id = 'gl';
    app = new Application();
    await app.init({ canvas, width: W * activeScale, height: H * activeScale, antialias: false, background: '#000', autoDensity: false, preference: 'webgl' });
    tex = Texture.from(source);
    // dynamic: the sprite listens to tex.update(), so its bounds (and the filter area cut from them) follow the canvas
    // when the window is resized; otherwise the filter kept the first size and the rest of the 2D view stayed black
    tex.dynamic = true;
    const sprite = new Sprite(tex);
    tex.source.scaleMode = 'nearest';
    sprite.width = W * activeScale;
    sprite.height = H * activeScale;
    mainSprite = sprite;
    uniforms = { uWarm: { value: 0, type: 'f32' }, uVig: { value: 0.28, type: 'f32' }, uTexel: { value: [1 / W, 1 / H], type: 'vec2<f32>' } };
    const filter = new Filter({ glProgram: GlProgram.from({ vertex: VERT, fragment: FRAG }), resources: { grade: uniforms } });
    sprite.filters = [filter];
    // Pixi copies the values into its own uniform group: later changes must go there.
    live = (filter.resources as any).grade.uniforms;
    app.stage.addChild(sprite);
    app.ticker.stop(); // we render manually, once per game frame
    host.append(canvas);
    host.classList.add('has-gl');
    return true;
  } catch (e) {
    console.warn('WebGL no disponible, se usa el canvas 2D', e);
    app = null;
    return false;
  }
}

/** The 2D canvas grew or shrank with the window: the WebGL layer follows it (same pixels, whole window). */
function syncSize() {
  if (sizeRev === viewRevision() || !mainSprite) return;
  sizeRev = viewRevision();
  app.renderer.resize(FW * activeScale, FH * activeScale);
  tex.source.resize(FW, FH);
  tex.frame.width = FW; // the texture shows the whole canvas, not the old 480x270 corner
  tex.frame.height = FH;
  tex.update();
  mainSprite.width = FW * activeScale;
  mainSprite.height = FH * activeScale;
  live.uTexel = [1 / FW, 1 / FH];
}

/**
 * The 3D world or a battle took over the screen: this canvas is hidden, but its full-size drawing buffer and the
 * filter's pooled render targets stayed in memory (~20 MB on a phone). Shrink it to 1x1 until it is needed again;
 * the next renderPixi() grows it back before drawing.
 */
let asleep = false;
export function sleepPixi() {
  if (!app || asleep) return;
  asleep = true;
  app.renderer.resize(1, 1);
  TexturePool.clear(true);
  sizeRev = -1;
}

export function renderPixi() {
  if (!app) return;
  asleep = false;
  syncSize();
  tex.source.update();
  app.renderer.render(app.stage);
}

