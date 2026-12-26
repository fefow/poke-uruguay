// Chiptune audio with WebAudio: sound effects and looping tracks written as
// note lists. No audio files to download. Starts on the first user gesture.
import { SONGS, startSong } from './song.ts';

let ctx = null;
let master, musicGain, duckGain, sfxGain, sfxMain, sfxBattle, ambMain;
let duckUntil = 0; // ctx time until which the music stays ducked under an effect
let current = null; // { name, timer, resume }
let pendingResume = null;
// music / sfx: 0..1 sliders; battle: multiplier for battle effects and cries; ambient: rain, wind, surf, birds, thunder...
const settings = { music: 0.5, sfx: 0.7, battle: 1, ambient: 0.25 };

const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
function freq(n) {
  if (!n || n === '-') return 0;
  const m = /^([A-G]#?)(\d)$/.exec(n);
  const midi = (Number(m[2]) + 1) * 12 + NOTE[m[1]];
  return 440 * 2 ** ((midi - 69) / 12);
}

export function initAudio() {
  if (ctx) return ctx.state === 'suspended' ? ctx.resume() : undefined;
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.connect(ctx.destination);
  musicGain = ctx.createGain();
  duckGain = ctx.createGain(); // lowers the music while a sound effect plays (separate from the volume slider)
  sfxMain = ctx.createGain();
  sfxBattle = ctx.createGain(); // battle effects and cries sit lower than the rest
  ambMain = ctx.createGain(); // weather and ambience have their own volume
  sfxGain = sfxMain;
  // Handheld-era (GBA/DS) colour: a soft low-pass takes the 8-bit edge off, and a short room echo gives depth.
  const tone_ = ctx.createBiquadFilter();
  tone_.type = 'lowpass';
  tone_.frequency.value = 5200;
  tone_.Q.value = 0.4;
  tone_.connect(master);
  musicGain.connect(duckGain).connect(tone_);
  sfxMain.connect(tone_);
  sfxBattle.connect(tone_);
  ambMain.connect(tone_);
  const echo = ctx.createDelay(0.5);
  const fb = ctx.createGain();
  const wet = ctx.createGain();
  const damp = ctx.createBiquadFilter();
  echo.delayTime.value = 0.11;
  fb.gain.value = 0.28;
  wet.gain.value = 0.22;
  damp.type = 'lowpass';
  damp.frequency.value = 2400;
  tone_.connect(echo);
  echo.connect(damp).connect(fb).connect(echo);
  damp.connect(wet).connect(master);
  applyVolumes();
  // A track requested before audio was unlocked starts now.
  if (current && !current.timer) {
    const name = current.name;
    current = null;
    playMusic(name);
  }
}

export function setVolumes({ music, sfx, battleVol, ambient }: { music?: number; sfx?: number; battleVol?: number; ambient?: number }) {
  if (music != null) settings.music = music;
  if (sfx != null) settings.sfx = sfx;
  if (battleVol != null) settings.battle = battleVol;
  if (ambient != null) settings.ambient = ambient;
  applyVolumes();
}
/**
 * A bus turned down to 0 in Configuración takes no part in the one-sound-at-a-time rule:
 * its sounds are skipped before they take a turn, cut the music or block anything else.
 */
export function busAudible(bus: 'sfx' | 'battle' | 'ambient'): boolean {
  if (bus === 'ambient') return settings.ambient > 0;
  return settings.sfx > 0 && (bus === 'sfx' || settings.battle > 0);
}
function applyVolumes() {
  if (!ctx) return;
  musicGain.gain.value = settings.music * 0.18;
  sfxMain.gain.value = settings.sfx * 0.35;
  sfxBattle.gain.value = settings.sfx * 0.35 * 0.28 * settings.battle;
  ambMain.gain.value = settings.ambient * 0.35;
}

// Game Boy-style pulse channels: narrow duty cycles give the thin, bright lead the handheld had.
const waves = new Map();
function pulseWave(duty) {
  if (waves.has(duty)) return waves.get(duty);
  const n = 32;
  const re = new Float32Array(n), im = new Float32Array(n);
  for (let k = 1; k < n; k++) {
    re[k] = Math.sin(2 * Math.PI * k * duty) / (k * Math.PI);
    im[k] = (1 - Math.cos(2 * Math.PI * k * duty)) / (k * Math.PI);
  }
  const w = ctx.createPeriodicWave(re, im);
  waves.set(duty, w);
  return w;
}

function tone(f, start, dur, { type = 'square', duty = 0, vol = 1, slide = 0, vib = 0, out = sfxGain } = {}) {
  if (!ctx || !f) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  if (duty) o.setPeriodicWave(pulseWave(Math.max(0.25, duty)));
  else o.type = type;
  o.frequency.setValueAtTime(f, start);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), start + dur);
  // Delayed vibrato on long notes, like the handheld composers did by hand.
  if (vib && dur > 0.3) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 5.5;
    depth.gain.setValueAtTime(0, start);
    depth.gain.linearRampToValueAtTime(f * 0.012 * vib, start + Math.min(0.35, dur * 0.6));
    lfo.connect(depth).connect(o.frequency);
    lfo.start(start);
    lfo.stop(start + dur + 0.02);
  }
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + 0.01);
  // Hold most of the note, then release: a plucked decay sounds mushy at chiptune tempos.
  if (dur > 0.12) g.gain.setValueAtTime(vol * 0.8, start + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(out);
  o.start(start);
  o.stop(start + dur + 0.02);
}

// One shared second of white noise: every drum hit and effect reads a slice of it instead of building a buffer.
let noiseBuf = null;
function noise(start, dur, vol = 0.6, out = sfxGain, { hp = 0 } = {}) {
  if (!ctx) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  const g = ctx.createGain();
  src.buffer = noiseBuf;
  g.gain.setValueAtTime(vol, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(0.01, dur));
  let node = src;
  if (hp) {
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = hp;
    node = src.connect(f);
  }
  node.connect(g).connect(out);
  src.start(start, Math.random() * 0.5, dur + 0.02);
}

const P = (n, t, d, o = {}) => tone(freq(n), t, d, { duty: 0.25, vol: 0.55, ...o });
const SFX = {
  select: (t) => tone(1046, t, 0.04, { duty: 0.125, vol: 0.35 }),
  confirm: (t) => { tone(784, t, 0.05, { duty: 0.25, vol: 0.5 }); tone(1175, t + 0.05, 0.08, { duty: 0.25, vol: 0.5 }); },
  cancel: (t) => tone(392, t, 0.09, { duty: 0.5, slide: -150, vol: 0.5 }),
  menu: (t) => { tone(1175, t, 0.04, { duty: 0.125, vol: 0.4 }); tone(1568, t + 0.04, 0.06, { duty: 0.125, vol: 0.4 }); },
  bump: (t) => tone(98, t, 0.09, { duty: 0.5, vol: 0.6 }),
  hit: (t) => { noise(t, 0.14, 0.8); tone(180, t, 0.1, { slide: -100, duty: 0.5 }); },
  super: (t) => { noise(t, 0.24, 1); tone(240, t, 0.18, { slide: -180, duty: 0.5 }); tone(480, t + 0.05, 0.14, { slide: -300, duty: 0.25 }); },
  weak: (t) => { noise(t, 0.07, 0.4, sfxGain, { hp: 1500 }); tone(140, t, 0.06, { duty: 0.125 }); },
  crit: (t) => { noise(t, 0.3, 1); tone(880, t, 0.06, { duty: 0.125 }); tone(1320, t + 0.06, 0.12, { duty: 0.125 }); },
  faint: (t) => tone(520, t, 0.7, { slide: -470, duty: 0.5, vol: 0.5 }),
  heal: (t) => ['C5', 'E5', 'G5', 'C6', 'G5', 'C6'].forEach((n, i) => P(n, t + i * 0.12, 0.14, { vol: 0.4 })),
  levelup: (t) => ['G4', 'B4', 'D5', 'G5'].forEach((n, i) => P(n, t + i * 0.09, 0.12, { vol: 0.6 })),
  catch: (t) => ['C5', 'G4', 'C5', 'E5', 'G5'].forEach((n, i) => P(n, t + i * 0.1, 0.12)),
  shake: (t) => { tone(220, t, 0.06, { type: 'triangle', slide: 60 }); noise(t, 0.04, 0.25, sfxGain, { hp: 3000 }); },
  throw: (t) => tone(300, t, 0.3, { slide: 600, type: 'triangle' }),
  poof: (t) => { noise(t, 0.25, 0.6, sfxGain, { hp: 800 }); tone(600, t, 0.2, { slide: -400, duty: 0.125, vol: 0.3 }); },
  encounter: (t) => { for (let i = 0; i < 8; i++) tone(freq(['C5', 'D#5', 'G5', 'C6'][i % 4]), t + i * 0.045, 0.05, { duty: 0.25 }); },
  door: (t) => { noise(t, 0.05, 0.3, sfxGain, { hp: 600 }); tone(200, t, 0.06, { duty: 0.5 }); tone(150, t + 0.07, 0.08, { duty: 0.5 }); },
  ledge: (t) => { tone(330, t, 0.16, { duty: 0.25, slide: 330, vol: 0.45 }); noise(t + 0.2, 0.06, 0.3, sfxGain, { hp: 400 }); },
  step_wood: (t) => { tone(160, t, 0.05, { type: 'triangle', vol: 0.5 }); noise(t, 0.04, 0.15, sfxGain, { hp: 700 }); },
  step_sand: (t) => noise(t, 0.07, 0.1, sfxGain, { hp: 1200 }),
  step_stone: (t) => { noise(t, 0.03, 0.12, sfxGain, { hp: 2500 }); tone(520, t, 0.025, { duty: 0.5, vol: 0.08 }); },
  grass: (t) => noise(t, 0.05, 0.12, sfxGain, { hp: 4000 }),
  // a storm over the sea: the crack of the bolt, then a long low rumble
  thunder: (t) => { noise(t, 0.09, 0.9, sfxGain, { hp: 2200 }); noise(t + 0.05, 1.5, 0.8, sfxGain, { hp: 40 }); tone(48, t + 0.05, 1.3, { type: 'triangle', slide: -14, vol: 0.9 }); tone(62, t + 0.4, 0.9, { type: 'triangle', slide: -20, vol: 0.6 }); },
  // the song of Ballenaplata: two long, low calls that bend up and down
  whale: (t) => { tone(170, t, 1.7, { type: 'sine', slide: 130, vol: 0.55, vib: 2 }); tone(300, t + 1.1, 1.5, { type: 'sine', slide: -150, vol: 0.4, vib: 3 }); tone(85, t, 2.4, { type: 'triangle', slide: 20, vol: 0.3 }); },
  splash: (t) => { noise(t, 0.22, 0.45, sfxGain, { hp: 1200 }); tone(700, t, 0.12, { type: 'sine', slide: -350, vol: 0.25 }); },
  boulder: (t) => { noise(t, 0.3, 0.7, sfxGain); tone(70, t, 0.3, { type: 'triangle', vol: 0.8 }); },
  // Aduana: la alarma del pórtico escáner, tres pitidos agudos que alternan
  alarm: (t) => { for (let i = 0; i < 6; i++) tone(i % 2 ? 1568 : 1175, t + i * 0.11, 0.1, { duty: 0.5, vol: 0.45 }); },
  // Torre de Niebla: la válvula que se cierra (chirrido metálico) y el último resoplido del difusor
  hiss: (t) => { tone(260, t, 0.14, { duty: 0.25, slide: -90, vol: 0.4 }); noise(t + 0.12, 0.45, 0.4, sfxGain, { hp: 2600 }); },
  run: (t) => [0, 1, 2].forEach((i) => tone(600 - i * 120, t + i * 0.06, 0.06, { duty: 0.125, vol: 0.35 })),
  expTick: (t) => tone(1760, t, 0.02, { duty: 0.125, vol: 0.18 }),
  lowhp: (t) => { tone(1568, t, 0.07, { duty: 0.5, vol: 0.25 }); tone(1568, t + 0.12, 0.07, { duty: 0.5, vol: 0.25 }); },
  // Variocolor: two quick glittering runs up high, with a thin shimmer under them
  shiny: (t) => {
    ['E6', 'B6', 'E7', 'B6'].forEach((n, i) => P(n, t + i * 0.055, 0.07, { duty: 0.125, vol: 0.32 }));
    ['G#6', 'C#7', 'G#7'].forEach((n, i) => tone(freq(n), t + 0.3 + i * 0.07, 0.16, { type: 'triangle', vol: 0.45 }));
    noise(t + 0.02, 0.6, 0.12, sfxGain, { hp: 7000 });
  },
  save: (t) => ['E5', 'G5', 'C6'].forEach((n, i) => P(n, t + i * 0.08, 0.1, { duty: 0.125 })),
  // Attack effects, one per animation style, timed to the drawn effect.
  dash: (t) => noise(t, 0.12, 0.35, sfxGain, { hp: 2500 }),
  charge: (t) => tone(220, t, 0.3, { duty: 0.125, slide: 440, vol: 0.35 }),
  orb: (t) => tone(880, t, 0.3, { duty: 0.25, slide: -500, vol: 0.3, vib: 2 }),
  aura: (t) => [0, 1, 2, 3].forEach((i) => tone(1046 + i * 262, t + i * 0.07, 0.08, { duty: 0.125, vol: 0.25 })),
  fx_quake: (t) => { for (let i = 0; i < 6; i++) { noise(t + i * 0.11, 0.14, 0.6); tone(55 + (i % 2) * 10, t + i * 0.11, 0.12, { type: 'triangle', vol: 0.9 }); } },
  fx_wave: (t) => { noise(t, 0.6, 0.35, sfxGain, { hp: 700 }); tone(300, t, 0.55, { type: 'sine', slide: 300, vol: 0.2 }); },
  fx_wind: (t) => { for (let i = 0; i < 3; i++) noise(t + i * 0.2, 0.3, 0.3, sfxGain, { hp: 1800 + i * 800 }); },
  fx_flame: (t) => { noise(t, 0.55, 0.5, sfxGain, { hp: 300 }); for (let i = 0; i < 5; i++) noise(t + i * 0.1, 0.03, 0.4, sfxGain, { hp: 4000 }); },
  fx_bolt: (t) => { for (let i = 0; i < 5; i++) tone(1400 - i * 150, t + i * 0.06, 0.05, { duty: 0.5, vol: 0.4 }); noise(t + 0.15, 0.25, 0.8); },
  fx_leaves: (t) => { for (let i = 0; i < 6; i++) { noise(t + i * 0.09, 0.05, 0.25, sfxGain, { hp: 3500 }); tone(900 + i * 70, t + i * 0.09, 0.04, { duty: 0.125, vol: 0.15 }); } },
  fx_rocks: (t) => { for (let i = 0; i < 4; i++) { noise(t + 0.15 + i * 0.12, 0.1, 0.7); tone(90, t + 0.15 + i * 0.12, 0.1, { type: 'triangle', vol: 0.8 }); } },
  fx_bubbles: (t) => { for (let i = 0; i < 7; i++) tone(500 + ((i * 137) % 400), t + i * 0.08, 0.06, { type: 'sine', slide: 300, vol: 0.35 }); },
  fx_rings: (t) => { for (let i = 0; i < 3; i++) tone(660 * (1 + i * 0.25), t + i * 0.15, 0.3, { type: 'sine', vol: 0.3, vib: 3 }); },
  fx_shadow: (t) => { tone(160, t, 0.6, { duty: 0.5, slide: -80, vol: 0.35, vib: 4 }); tone(240, t + 0.1, 0.5, { duty: 0.125, slide: -120, vol: 0.2 }); },
  fx_swarm: (t) => { tone(220, t, 0.6, { type: 'sawtooth', vol: 0.15, vib: 6 }); tone(233, t, 0.6, { type: 'sawtooth', vol: 0.12, vib: 5 }); },
  fx_metal: (t) => { tone(980, t, 0.08, { duty: 0.25, slide: 420, vol: 0.38 }); tone(1480, t + 0.06, 0.14, { type: 'triangle', vol: 0.35 }); noise(t + 0.04, 0.16, 0.45, sfxGain, { hp: 2200 }); },
  fx_impact: (t) => { noise(t, 0.14, 0.65); tone(140, t, 0.18, { type: 'triangle', slide: -75, vol: 0.7 }); noise(t + 0.14, 0.16, 0.5); },
  fx_slash: (t) => { noise(t, 0.12, 0.55, sfxGain, { hp: 2600 }); tone(1100, t, 0.1, { duty: 0.125, slide: -700, vol: 0.32 }); noise(t + 0.14, 0.1, 0.4, sfxGain, { hp: 3200 }); },
  st_brn: (t) => { noise(t, 0.4, 0.5, sfxGain, { hp: 500 }); for (let i = 0; i < 4; i++) noise(t + i * 0.08, 0.03, 0.4, sfxGain, { hp: 4500 }); },
  st_psn: (t) => [0, 1, 2].forEach((i) => tone(300 + i * 90, t + i * 0.09, 0.1, { type: 'sine', slide: 200, vol: 0.35 })),
  st_par: (t) => { for (let i = 0; i < 6; i++) tone(1200 + (i % 2) * 500, t + i * 0.035, 0.03, { duty: 0.5, vol: 0.4 }); noise(t, 0.2, 0.35, sfxGain, { hp: 3000 }); },
  st_slp: (t) => ['E5', 'C5', 'A4', 'E4'].forEach((n, i) => tone(freq(n), t + i * 0.18, 0.3, { type: 'sine', vol: 0.3, vib: 1 })),
  cut: (t) => { noise(t, 0.08, 0.6, sfxGain, { hp: 3000 }); tone(1200, t, 0.08, { duty: 0.125, slide: -800, vol: 0.3 }); noise(t + 0.1, 0.15, 0.3, sfxGain, { hp: 1500 }); },
  cast: (t) => { noise(t, 0.25, 0.3, sfxGain, { hp: 3000 }); noise(t + 0.4, 0.15, 0.35, sfxGain, { hp: 900 }); },
  bite: (t) => { tone(1568, t, 0.05, { duty: 0.25, vol: 0.5 }); tone(1568, t + 0.09, 0.05, { duty: 0.25, vol: 0.5 }); noise(t, 0.2, 0.4, sfxGain, { hp: 1200 }); },
  pc: (t) => ['C6', 'G5', 'E6', 'C6'].forEach((n, i) => tone(freq(n), t + i * 0.06, 0.06, { duty: 0.125, vol: 0.3 })),
  // a bar of candombe: piano (low), repique (mid) and chico (high) over the hand claps of the "madera"
  candombe: (t) => {
    const b = 0.11;
    [0, 3, 6, 8, 11, 14].forEach((i) => tone(82, t + i * b, 0.16, { type: 'triangle', vol: 0.75, slide: -18 }));
    [2, 5, 7, 10, 13, 15].forEach((i) => { tone(196, t + i * b, 0.08, { type: 'triangle', vol: 0.5, slide: -40 }); noise(t + i * b, 0.05, 0.25, sfxGain, { hp: 900 }); });
    for (let i = 1; i < 16; i += 2) tone(330, t + i * b, 0.04, { type: 'triangle', vol: 0.3 });
    [4, 12].forEach((i) => noise(t + i * b, 0.03, 0.4, sfxGain, { hp: 2500 }));
  },
  bell: (t) => { tone(2093, t, 0.25, { type: 'sine', vol: 0.4 }); tone(2093, t + 0.18, 0.35, { type: 'sine', vol: 0.35 }); },
  stat_up: (t) => tone(400, t, 0.25, { slide: 500, duty: 0.25 }),
  stat_down: (t) => tone(700, t, 0.25, { slide: -450, duty: 0.25 }),
  money: (t) => { tone(1320, t, 0.05, { duty: 0.125 }); tone(1760, t + 0.06, 0.14, { duty: 0.125 }); },
  evolve: (t) => ['C4', 'E4', 'G4', 'C5', 'E5', 'G5', 'C6'].forEach((n, i) => P(n, t + i * 0.1, 0.16, { vol: 0.7 })),
};

// Short fanfares that pause the background track while they play, like receiving an item in the originals.
export const JINGLES = {
  item: { bpm: 150, lead: 'C5 1 C5 1 C5 1 E5 1 G5 4 F5 2 A5 2 G5 6', bass: 'C3 4 F2 4 C3 8' },
  key: { bpm: 140, lead: 'G4 1 B4 1 D5 1 G5 3 E5 1 F#5 1 G5 2 D6 6', bass: 'G2 4 C3 2 D3 2 G2 6' },
  badge: { bpm: 132, lead: 'G4 2 C5 2 E5 2 G5 4 E5 2 G5 2 A5 2 B5 2 C6 8', bass: 'C3 4 E3 4 F2 4 G2 4 C3 6' },
  heal: { v: 0.4, bpm: 120, lead: 'E5 2 G5 2 C6 2 E6 2 D6 2 B5 2 G5 2 C6 6', bass: 'C3 4 G2 4 A2 4 F2 2 G2 2 C3 6' },
  creature: { bpm: 140, lead: 'E5 2 C5 2 G5 2 E5 2 A5 2 B5 2 C6 6', bass: 'C3 4 G2 4 A2 2 G2 2 C3 6' },
};

/** Plays a fanfare over a muted music track; resolves when it ends so scripts can wait for it. */
/** Only one fanfare at a time: while one plays, other jingles and effects stay quiet (UI blips excepted). */
let jingleUntil = 0;
const jingleBusy = () => !!ctx && ctx.currentTime < jingleUntil;
export function jingle(name) {
  const j = JINGLES[name];
  if (!ctx || !j || jingleBusy() || !busAudible('sfx')) return Promise.resolve();
  const eighth = 60 / j.bpm / 2;
  const t0 = ctx.currentTime + 0.03;
  let t = t0;
  for (const [n, d] of parseSeq(j.lead)) { tone(freq(n), t, d * eighth * 0.92, { duty: 0.25, vol: 0.55 * (j.v ?? 0.8), vib: 1 }); tone(freq(n), t + eighth * 0.5, d * eighth * 0.8, { duty: 0.125, vol: 0.15 * (j.v ?? 0.8) }); t += d * eighth; }
  const end = t;
  t = t0;
  for (const [n, d] of parseSeq(j.bass)) { tone(freq(n), t, d * eighth * 0.85, { type: 'triangle', vol: 0.8 * (j.v ?? 0.8) }); t += d * eighth; }
  const len = end - t0;
  jingleUntil = end + 0.15;
  if (musicGain) {
    const g = musicGain.gain;
    const base = settings.music * 0.18;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(g.value, ctx.currentTime);
    g.linearRampToValueAtTime(0.0001, t0);
    g.setValueAtTime(0.0001, end + 0.1);
    g.linearRampToValueAtTime(base, end + 0.6);
  }
  // A key press ends the wait early and brings the music back, so receiving an item never holds the player.
  return skippableWait(len * 1000 + 150).then(() => {
    if (musicGain && ctx.currentTime < end + 0.1) {
      const g = musicGain.gain;
      g.cancelScheduledValues(ctx.currentTime);
      g.setValueAtTime(g.value, ctx.currentTime);
      g.linearRampToValueAtTime(settings.music * 0.18, ctx.currentTime + 0.3);
    }
  });
}

/**
 * Creature cry: every species gets its own short call, built from its key so it never changes.
 * `size` (about 0.7 to 2.4, from base stats) lowers the pitch of big creatures; a fainting creature cries slower and lower.
 */
export function cry(key, size = 1, { faint = false } = {}) {
  if (!ctx || !key) return;
  if (jingleBusy() || !busAudible('battle')) return;
  // A cry takes its turn like any effect: never over another sound.
  const at = Math.max(ctx.currentTime + 0.01, nextSlot);
  if (at - ctx.currentTime > MAX_WAIT) return;
  const len = faint ? 1 : 0.7;
  nextSlot = at + len;
  duck(len + (at - ctx.currentTime));
  sfxGain = sfxBattle;
  try { cryTones(key, size, faint, at); } finally { sfxGain = sfxMain; }
}
function cryTones(key, size, faint, start) {
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rnd = () => { h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const stretch = faint ? 1.6 : 1;
  const base = (1400 / (0.6 + size)) * (faint ? 0.75 : 1);
  const duty = [0.125, 0.25, 0.5][Math.floor(rnd() * 3)];
  const segs = 2 + Math.floor(rnd() * 3);
  const rough = rnd() < 0.35;
  let t = start;
  for (let i = 0; i < segs; i++) {
    const d = (0.05 + rnd() * 0.12) * stretch;
    const f = base * (0.7 + rnd() * 0.8);
    const dir = faint ? -1 : rnd() < 0.5 ? -1 : 1;
    tone(f, t, d, { duty, vol: 0.6, slide: dir * f * (0.2 + rnd() * 0.5) });
    // A second voice a fifth apart makes the call less beepy.
    if (rnd() < 0.5) tone(f * 1.5, t, d * 0.8, { duty: 0.125, vol: 0.2, slide: dir * f * 0.3 });
    if (rough) noise(t, d, 0.25, sfxGain, { hp: f });
    t += d * (0.8 + rnd() * 0.3);
  }
}

// Low-HP alarm: three tense warning pulses on entering red HP (resets once healed or switched).
let lowTimer = null;
let lowCount = 0;
export function lowHpAlarm(on) {
  if (on && !lowTimer && lowCount === 0) {
    lowCount = 1;
    sfx('lowhp');
    lowTimer = setInterval(() => {
      if (++lowCount > 3) { clearInterval(lowTimer); lowTimer = null; return; }
      sfx('lowhp');
    }, 560);
  } else if (!on) {
    if (lowTimer) { clearInterval(lowTimer); lowTimer = null; }
    lowCount = 0;
  }
}

/**
 * Music cut: while a sound effect or cry plays the music is silenced and comes back smoothly after it,
 * and effects wait their turn, so only one sound is heard at a time. Footsteps and tiny UI blips do not cut the music.
 */
const NO_DUCK = /^(select|confirm|cancel|menu|bump|step_|grass|expTick|lowhp|run|dash|charge|orb|aura|poof|stat_)/;
const DUCK_LEN: Record<string, number> = { thunder: 1.2, whale: 2.4, faint: 0.8, heal: 0.8, evolve: 0.8, catch: 0.6, levelup: 0.45, encounter: 0.45, save: 0.35, fx_quake: 0.8, fx_wave: 0.7, fx_flame: 0.6, fx_shadow: 0.7, fx_swarm: 0.7, fx_rocks: 0.6, fx_bubbles: 0.6, fx_metal: 0.5, fx_impact: 0.5, fx_slash: 0.5, st_slp: 0.75, st_brn: 0.45, boulder: 0.4 };
function duck(len: number, depth = 0.0001) {
  if (!ctx || !duckGain) return;
  const now = ctx.currentTime;
  duckUntil = Math.max(duckUntil, now + len);
  const g = duckGain.gain;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  g.linearRampToValueAtTime(depth, now + 0.04);
  g.setValueAtTime(depth, duckUntil);
  g.linearRampToValueAtTime(1, duckUntil + 0.45);
}

// Thunder belongs to the weather slider (Clima y ambiente), like rain and wind.
const AMBIENT_SFX = /^thunder$/;
/** Which volume slider an effect follows. */
export function sfxBus(name: string): 'sfx' | 'battle' | 'ambient' {
  return AMBIENT_SFX.test(name) ? 'ambient' : BATTLE_SFX.test(name) ? 'battle' : 'sfx';
}
const BATTLE_SFX = /^(hit|super|weak|crit|faint|dash|charge|orb|aura|fx_|st_|cut|cast|bite|pc|stat_|encounter|poof|throw|shake|lowhp|expTick)/;
// Big sounds queue one after another instead of landing together (end of a fight: faint, exp, level up, money...).
// Each takes a slot of SLOT seconds; anything that would wait more than MAX_WAIT is dropped.
const JINGLE_OK = /^(select|confirm|cancel|menu|bump)/;
let nextSlot = 0;
const SLOT = 0.28, MAX_WAIT = 1.4;
/** True while a queued effect or cry is still sounding: nothing else (steps, ambience) may play over it. */
const soundBusy = () => !!ctx && ctx.currentTime < nextSlot;
// Rapid per-frame cues would be filtered here if needed; expTick and lowhp play on sfxBattle.
const FIGHT_SILENT = /^$/;
export function sfx(name) {
  if (!ctx || !SFX[name] || FIGHT_SILENT.test(name)) return;
  if (jingleBusy() && !JINGLE_OK.test(name)) return;
  const bus = sfxBus(name);
  // Muted bus: the effect neither sounds nor takes a turn, so the sounds that are on keep playing in order.
  if (!busAudible(bus)) return;
  if (NO_DUCK.test(name) && !JINGLE_OK.test(name) && soundBusy()) return;
  sfxGain = bus === 'battle' ? sfxBattle : bus === 'ambient' ? ambMain : sfxMain;
  let at = ctx.currentTime + 0.001;
  if (!NO_DUCK.test(name)) {
    at = Math.max(at, nextSlot);
    if (at - ctx.currentTime > MAX_WAIT) return;
    nextSlot = at + Math.max(SLOT, DUCK_LEN[name] ?? 0.35);
    duck(DUCK_LEN[name] ?? 0.35);
  }
  try { SFX[name](at); } finally { sfxGain = sfxMain; }
}

/** Resolves after `ms`, or as soon as the player presses a confirm/cancel key, so fanfare waits never hold the game up. */
export function skippableWait(ms) {
  return new Promise<void>((resolve) => {
    const done = () => { clearTimeout(t); removeEventListener('keydown', onKey); resolve(); };
    const onKey = (e) => { if (!e.repeat && /^(KeyZ|KeyX|KeyJ|KeyK|Enter|Space|Escape|Backspace)$/.test(e.code)) done(); };
    const t = setTimeout(done, ms);
    addEventListener('keydown', onKey);
  });
}

// ---- Music -------------------------------------------------------------
// Each track: bpm, lead [note, eighths], bass [note, eighths], drums pattern.
export const TRACKS = {
  title: {
    bpm: 96,
    lead: 'E5 2 G5 2 A5 4 G5 2 E5 2 D5 4 C5 2 D5 2 E5 2 G5 2 E5 8 E5 2 G5 2 A5 4 C6 2 B5 2 A5 4 G5 2 E5 2 D5 2 C5 2 C5 8',
    bass: 'A2 4 A2 4 F2 4 F2 4 C3 4 C3 4 G2 4 G2 4 A2 4 A2 4 F2 4 F2 4 G2 4 G2 4 C3 4 C3 4',
    drums: 'k-h-s-h-k-h-s-hh',
  },
  town: {
    bpm: 112,
    lead: 'C5 2 E5 2 G5 2 E5 2 F5 2 A5 2 G5 4 E5 2 D5 2 C5 2 D5 2 E5 4 - 4 C5 2 E5 2 G5 2 C6 2 B5 2 A5 2 G5 4 F5 2 E5 2 D5 2 B4 2 C5 4 - 4',
    bass: 'C3 4 G2 4 F2 4 C3 4 A2 4 F2 4 G2 4 G2 4 C3 4 E3 4 F2 4 A2 4 F2 4 G2 4 C3 4 C3 4',
    drums: 'k---s---k-k-s---',
  },
  route: {
    bpm: 132,
    lead: 'G4 2 C5 2 E5 2 G5 3 F5 1 E5 2 D5 2 C5 2 D5 2 E5 4 C5 4 A4 2 C5 2 F5 2 A5 3 G5 1 F5 2 E5 2 D5 2 B4 2 C5 8',
    bass: 'C3 2 C3 2 G2 2 G2 2 C3 2 C3 2 G2 2 G2 2 F2 2 F2 2 C3 2 C3 2 F2 2 F2 2 G2 2 G2 2 A2 2 A2 2 F2 2 F2 2 G2 2 G2 2 C3 2 C3 2',
    drums: 'k-hsk-hsk-hsk-ss',
  },
  // Candombe-flavoured battle: syncopated tambor pattern in the drums.
  battle: {
    bpm: 168,
    lead: 'E5 1 E5 1 - 1 E5 1 G5 2 E5 2 D5 1 D5 1 - 1 D5 1 F5 2 D5 2 C5 1 C5 1 - 1 C5 1 E5 2 G5 2 B4 2 C5 2 D5 4 E5 1 E5 1 - 1 E5 1 A5 2 G5 2 F5 2 E5 2 D5 2 C5 2 B4 2 G4 2 A4 2 B4 2 C5 4',
    bass: 'A2 1 A2 1 A3 1 A2 1 A2 1 A2 1 A3 1 A2 1 G2 1 G2 1 G3 1 G2 1 G2 1 G2 1 G3 1 G2 1 F2 1 F2 1 F3 1 F2 1 F2 1 F2 1 F3 1 F2 1 E2 1 E2 1 E3 1 E2 1 G#2 1 G#2 1 G#3 1 G#2 1',
    drums: 'k-sk-hs-k-ss-hs-',
  },
  victory: {
    bpm: 140,
    lead: 'C5 1 E5 1 G5 1 C6 5 B5 2 C6 2 D6 2 C6 6 - 2 G5 2 A5 2 B5 2 C6 8',
    bass: 'C3 4 C3 4 G2 4 G2 4 F2 4 G2 4 C3 8',
    drums: 'k---s---k-k-s---',
  },
  // Zone themes: caves are slow and low, gyms drive, the beach sways, the forest is light, the sierra is stern.
  cave: {
    bpm: 76,
    lead: 'A4 4 - 2 C5 2 E5 4 D5 2 C5 2 B4 4 - 4 A4 4 - 2 E5 2 G5 4 F5 2 E5 2 D5 4 - 4',
    bass: 'A2 8 F2 8 D2 8 E2 8',
    drums: 'k-----------h---',
  },
  gym: {
    bpm: 150,
    lead: 'E5 1 E5 1 G5 2 E5 2 D5 2 E5 1 E5 1 A5 2 G5 2 E5 2 C5 1 C5 1 E5 2 D5 2 C5 2 B4 2 D5 2 E5 4 - 2',
    bass: 'E2 2 E2 2 E2 2 E2 2 A2 2 A2 2 A2 2 A2 2 C3 2 C3 2 D3 2 D3 2 E2 2 E2 2 B2 2 B2 2',
    drums: 'k-s-k-s-k-sskhs-',
  },
  beach: {
    bpm: 100,
    lead: 'G5 2 E5 2 C5 2 E5 2 G5 4 A5 2 G5 2 E5 4 - 4 F5 2 D5 2 A4 2 D5 2 F5 4 G5 2 F5 2 E5 4 - 4',
    bass: 'C3 4 G2 4 C3 4 G2 4 F2 4 C3 4 G2 4 G2 4',
    drums: 'k---h-h-k---h-h-',
  },
  forest: {
    bpm: 104,
    lead: 'E5 2 G5 2 B5 4 A5 2 G5 2 E5 4 D5 2 F5 2 A5 4 G5 2 F5 2 D5 4 E5 2 G5 2 B5 2 E6 2 D6 4 B5 4',
    bass: 'E3 4 B2 4 D3 4 A2 4 E3 4 B2 4 G2 4 B2 4',
    drums: 'k-------s-------',
  },
  sierra: {
    bpm: 118,
    lead: 'D5 2 F5 2 A5 2 D6 2 C6 2 A5 2 F5 4 C5 2 E5 2 G5 2 C6 2 B5 2 G5 2 E5 4',
    bass: 'D3 4 D3 4 C3 4 C3 4 A#2 4 A#2 4 A2 4 A2 4',
    drums: 'k-hsk-hsk-hsk-ss',
  },
  pp: {
    bpm: 124,
    lead: 'A4 2 A4 2 C5 2 A4 2 E5 2 A4 2 D#5 2 E5 2 G4 2 G4 2 B4 2 G4 2 D5 2 G4 2 C#5 2 D5 2',
    bass: 'A2 2 A2 2 A2 2 A2 2 A2 2 A2 2 A2 2 A2 2 G2 2 G2 2 G2 2 G2 2 G2 2 G2 2 G2 2 G2 2',
    drums: 'k-s-k-s-kks-k-s-',
  },
  // Casino lounge: slow, soft, jazzy chords (Cmaj7 Am7 Dm7 G7 Em7 A7 Dm7 G7) with a walking bass and light brushes.
  casino: {
    bpm: 84,
    duty: 0.5,
    lead: 'E5 3 D5 1 C5 2 G4 2 A4 3 C5 1 E5 4 F5 3 E5 1 D5 2 A4 2 D5 3 B4 1 G4 4 G5 3 E5 1 B4 2 D5 2 C#5 3 E5 1 A5 4 F5 3 D5 1 A4 4 B4 2 D5 2 C5 4',
    bass: 'C3 2 E3 2 G3 2 E3 2 A2 2 C3 2 E3 2 C3 2 D3 2 F3 2 A3 2 F3 2 G2 2 B2 2 D3 2 B2 2 E2 2 G2 2 B2 2 G2 2 A2 2 C#3 2 E3 2 C#3 2 D3 2 F3 2 A3 2 F3 2 G2 2 B2 2 C3 4',
    drums: 'k---h---k---h-h-',
  },
  ferry: {
    bpm: 108,
    lead: 'E5 4 G5 2 E5 2 D5 4 C5 4 D5 4 F5 2 D5 2 C5 4 B4 4',
    bass: 'C3 4 G2 4 A2 4 E2 4',
    drums: 'k---s---k---s---',
  },
  league: {
    bpm: 132,
    lead: 'C5 2 E5 2 G5 4 C6 4 B5 2 G5 2 E5 4 F5 2 A5 2 C6 4 B5 2 G5 2 D5 4',
    bass: 'C3 4 C3 4 E3 4 G2 4 F2 4 F2 4 G2 4 G2 4',
    drums: 'k-sk-hs-k-ss-hs-',
  },
  // Trainer battles: a driving minor riff for regular trainers, a cocky one for the rival, an epic one for leaders and bosses.
  trainer: {
    bpm: 160,
    lead: 'E5 1 F5 1 E5 1 D5 1 E5 2 B4 2 C5 2 D5 2 E5 4 G5 1 F5 1 E5 1 D5 1 C5 2 A4 2 B4 2 C5 2 D5 4 E5 1 F5 1 E5 1 D5 1 E5 2 B4 2 C5 2 E5 2 A5 4 G5 2 F5 2 E5 2 D5 2 C5 2 B4 2 C5 2 D5 2',
    bass: 'E2 1 E3 1 E2 1 E3 1 E2 1 E3 1 E2 1 E3 1 C2 1 C3 1 C2 1 C3 1 D2 1 D3 1 D2 1 D3 1',
    drums: 'k-hsk-hsk-hsk-ss',
  },
  leader: {
    bpm: 172,
    lead: 'A4 1 C5 1 E5 1 A5 1 G5 2 E5 2 F5 2 E5 2 D5 2 C5 2 D5 1 E5 1 F5 1 G5 1 A5 4 E5 4 A4 1 C5 1 E5 1 A5 1 B5 2 C6 2 B5 2 A5 2 G#5 2 E5 2 B4 2 D5 2 E5 8',
    bass: 'A2 1 A2 1 A3 1 A2 1 F2 1 F2 1 F3 1 F2 1 G2 1 G2 1 G3 1 G2 1 E2 1 E2 1 E3 1 E2 1',
    drums: 'k-sk-ks-k-sk-sss',
  },
  pp_boss: {
    bpm: 168,
    duty: 0.125,
    lead: 'D5 1 F5 1 A5 1 D6 1 C#6 2 A5 2 A#5 2 G5 2 F5 2 E5 2 D5 2 C#5 2 D5 1 E5 1 F5 1 G5 1 A5 4 A#5 4 D5 1 F5 1 A5 1 D6 1 E6 2 F6 2 E6 2 D6 2 C#6 2 A5 2 A#5 2 G5 2 F5 2 E5 2 D5 8',
    bass: 'D2 1 D3 1 D2 1 D3 1 D2 1 D3 1 D2 1 D3 1 A#1 1 A#2 1 A#1 1 A#2 1 G2 1 G3 1 A2 1 A3 1',
    drums: 'k-hsk-skk-hsk-ss',
  },
  champion: {
    bpm: 176,
    lead: 'C5 2 G5 2 C6 4 B5 1 A5 1 G5 2 E5 4 F5 2 A5 2 D6 4 C6 1 B5 1 A5 2 G5 4 E5 1 G5 1 C6 2 D6 2 E6 2 F6 4 D6 2 B5 2 C6 2 G5 2 A5 2 F5 2 G5 2 B5 2 C6 4',
    bass: 'C2 1 C3 1 G2 1 C3 1 C2 1 C3 1 E2 1 G2 1 F2 1 F3 1 C3 1 F3 1 G2 1 G3 1 B2 1 D3 1',
    drums: 'k-skk-skk-skksss',
  },
  rival: {
    bpm: 150,
    lead: 'G4 1 B4 1 D5 2 G5 2 F#5 1 E5 1 D5 2 B4 2 C5 2 E5 2 G5 1 F#5 1 E5 2 D5 4 - 2 G4 1 B4 1 D5 2 G5 2 A5 1 B5 1 C6 2 B5 2 A5 2 F#5 2 D5 2 E5 1 F#5 1 G5 6 - 2',
    bass: 'G2 2 G3 2 G2 2 G3 2 C3 2 C3 2 D3 2 D3 2',
    drums: 'k-h-s-hkk-h-s-h-',
  },
  // A trainer's eyes meet yours: a short tense loop until the battle starts.
  spotted: {
    bpm: 140,
    duty: 0.125,
    lead: 'B4 1 D5 1 F5 1 B5 1 A5 2 F5 2 G5 1 E5 1 C5 2 D5 4 B4 1 D5 1 F5 1 B5 1 C6 2 A5 2 B5 1 G5 1 E5 2 F#5 4',
    bass: 'B2 2 B2 2 G2 2 A2 2',
    drums: 'k-h-k-h-k-h-ksss',
  },
  credits: {
    bpm: 88,
    lead: 'G4 4 C5 4 E5 4 D5 2 C5 2 A4 4 C5 4 G4 8 F4 4 A4 4 C5 4 B4 2 A4 2 G4 4 B4 4 C5 8',
    bass: 'C3 8 A2 8 F2 8 G2 8 F2 8 G2 8 C3 16',
    drums: 'k-------s-------',
  },
};

function parseSeq(str) {
  const parts = str.trim().split(/\s+/);
  const out = [];
  for (let i = 0; i < parts.length; i += 2) out.push([parts[i], Number(parts[i + 1])]);
  return out;
}

const songResumeIdx = new Map<string, number>();

/** `resume`: the track this one interrupts (a short scene loop); currentTrack() keeps reporting it. */
export function playMusic(name, { resume = null } = {}) {
  if (current?.name === name) return;
  stopMusic();
  if (resume) pendingResume = resume;
  const track = TRACKS[name];
  if ((!track && !SONGS[name]) || !ctx) {
    current = { name, timer: null, resume: pendingResume };
    pendingResume = null;
    return;
  }
  if (SONGS[name]) {
    // Long arranged song (the open-world theme): its own scheduler, same bus and fades as the short loops.
    const bus = ctx.createGain();
    const startIdx = songResumeIdx.get(name) ?? 0;
    if (startIdx > 0) {
      bus.gain.setValueAtTime(0.01, ctx.currentTime);
      bus.gain.linearRampToValueAtTime(1.5, ctx.currentTime + 0.35);
    } else {
      bus.gain.value = 1.5; // the soft instruments sit lower than the pulse loops; match their loudness
    }
    bus.connect(musicGain);
    const tick = startSong(ctx, bus, SONGS[name], startIdx);
    current = { name, timer: setInterval(tick, 200), bus, resume: pendingResume, getIdx: tick.idx };
    pendingResume = null;
    return;
  }
  const eighth = 60 / track.bpm / 2;
  const lead = parseSeq(track.lead);
  const bass = parseSeq(track.bass);
  const loopLen = lead.reduce((s, [, d]) => s + d, 0) * eighth;
  const bus = ctx.createGain();
  bus.connect(musicGain);
  const state = { name, timer: null, bus, next: ctx.currentTime + 0.05, resume: pendingResume };
  pendingResume = null;
  const schedule = () => {
    // Schedule one loop ahead so timing stays tight even if the tab throttles.
    while (state.next < ctx.currentTime + loopLen + 0.5) {
      let t = state.next;
      for (const [n, d] of lead) {
        const len = d * eighth;
        tone(freq(n), t, len * 0.9, { duty: track.duty ?? 0.25, vol: 0.5, vib: 1, out: bus });
        // Second pulse channel: a quiet echo of the lead a sixteenth behind, which thickens the tune.
        if (n !== '-') tone(freq(n), t + eighth * 0.5, len * 0.75, { duty: 0.125, vol: 0.14, out: bus });
        t += len;
      }
      t = state.next;
      const bassLen = bass.reduce((s, [, d]) => s + d, 0) * eighth;
      for (let rep = 0; rep * bassLen < loopLen - 0.001; rep++) {
        for (const [n, d] of bass) {
          if (t >= state.next + loopLen) break;
          tone(freq(n), t, d * eighth * 0.85, { type: 'triangle', vol: 0.9, out: bus });
          t += d * eighth;
        }
      }
      const steps = Math.round(loopLen / (eighth / 2));
      for (let s = 0; s < steps; s++) {
        const ch = track.drums[s % track.drums.length];
        const at = state.next + s * (eighth / 2);
        if (ch === 'k') tone(90, at, 0.09, { type: 'sine', vol: 0.9, slide: -50, out: bus });
        else if (ch === 's') noise(at, 0.08, 0.35, bus, { hp: 900 });
        else if (ch === 'h') noise(at, 0.025, 0.12, bus, { hp: 5000 });
      }
      state.next += loopLen;
    }
  };
  schedule();
  state.timer = setInterval(schedule, 500);
  current = state;
}

export function stopMusic() {
  if (current?.getIdx) songResumeIdx.set(current.name, current.getIdx());
  if (current?.timer) clearInterval(current.timer);
  if (current?.bus) {
    // Short fade so a track change never clicks; notes already scheduled die with the bus.
    const bus = current.bus;
    bus.gain.setValueAtTime(bus.gain.value, ctx.currentTime);
    bus.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
    setTimeout(() => bus.disconnect(), 160);
  }
  current = null;
}

/** Test hook: until when the single sound turn and the music cut are taken (ctx seconds). */
export function audioBusyUntil() {
  return { slot: nextSlot, jingle: jingleUntil, duck: duckUntil };
}

export function currentTrack() {
  return current?.resume ?? current?.name ?? null;
}

// ---- Ambience ------------------------------------------------------------
// Looping filtered noise beds (rain, wind, surf) plus random one-shots (birds by day, crickets at night, cave drips,
// thunder). The world calls setAmbience() about once a second with what is around the player.
const beds = {};
let ambTimer = null;
let amb = { rain: 0, wind: 0, surf: 0, birds: 0, crickets: 0, drips: 0, thunder: 0 };
let ambGain = null;

function bed(name, type, freq, q) {
  if (beds[name]) return beds[name];
  if (!noiseBuf) noise(ctx.currentTime, 0.001, 0, sfxGain); // makes sure the shared noise exists
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = 0;
  src.connect(f).connect(g).connect(ambGain);
  src.start(0, Math.random());
  beds[name] = { g, f };
  return beds[name];
}

export function setAmbience(next = {}) {
  amb = { rain: 0, wind: 0, surf: 0, birds: 0, crickets: 0, drips: 0, thunder: 0, ...next };
  if (!ctx) return;
  if (!ambGain) {
    ambGain = ctx.createGain();
    ambGain.connect(ambMain);
  }
  const now = ctx.currentTime;
  const set = (name, type, freq, q, level) => {
    const b = bed(name, type, freq, q);
    b.g.gain.cancelScheduledValues(now);
    b.g.gain.setTargetAtTime(level, now, 0.8);
  };
  set('rain', 'highpass', 2200, 0.5, amb.rain * 0.22);
  set('wind', 'bandpass', 500, 0.6, amb.wind * 0.35);
  set('surf', 'lowpass', 900, 0.4, amb.surf * 0.3);
  if (!ambTimer && (amb.birds || amb.crickets || amb.drips || amb.thunder)) ambTimer = setInterval(ambTick, 700);
}

function ambTick() {
  if (!ctx || soundBusy() || jingleBusy()) return;
  const t = ctx.currentTime + 0.02;
  const r = Math.random();
  if (amb.birds && r < 0.04 * amb.birds) {
    const f = 2200 + Math.random() * 1800;
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) tone(f * (1 + (i % 2) * 0.12), t + i * 0.09, 0.07, { type: 'sine', vol: 0.18, slide: 500, out: ambGain });
  }
  if (amb.crickets && r < 0.1 * amb.crickets) {
    for (let i = 0; i < 6; i++) tone(4300, t + i * 0.055, 0.03, { type: 'sine', vol: 0.07, out: ambGain });
  }
  if (amb.drips && r < 0.06 * amb.drips) tone(900 + Math.random() * 400, t, 0.12, { type: 'sine', vol: 0.15, slide: -500, out: ambGain ?? sfxGain });
  if (amb.thunder && r < 0.07 * amb.thunder) {
    noise(t, 1.4, 0.7, ambGain ?? sfxGain, { hp: 0 });
    tone(55, t, 1.2, { type: 'triangle', vol: 0.5, slide: -20, out: ambGain ?? sfxGain });
  }
}
