// Save manager: state -> validate -> sign -> provider, and back.
import { LocalStorageProvider, SupabaseProvider } from './provider.ts';
import { SAVE_CONFIG } from './config.ts';
import { getAccessToken, currentUser } from './auth.ts';
import { sign, verify, sha256Hex, canonical } from './integrity.ts';
import { validateSave } from './validate.ts';
import { SPECIES, MIN_LEVEL } from '../data/species.ts';
import { fitDown } from '../data/levels.ts';
import { legalMoves, calcStats } from '../game/creature.ts';
import { MOVES } from '../data/moves.ts';
import { ITEMS } from '../data/items.ts';
import { MAPS } from '../data/maps.ts';
import { safeStorage } from '../core/util.ts';

let provider = null;
let cloud = false;
let buildHash = 'dev';

const makeCloud = () => new SupabaseProvider({ ...SAVE_CONFIG.supabase, getAccessToken } as any);

/** Where saves go right now: the signed-in account (cloud) or this device only. */
export function setSaveBackend(kind: 'cloud' | 'local') {
  cloud = kind === 'cloud' && SAVE_CONFIG.backend === 'supabase';
  provider = cloud ? makeCloud() : new LocalStorageProvider();
}
export const isCloud = () => cloud;

export async function initSaves() {
  setSaveBackend(SAVE_CONFIG.backend === 'supabase' && currentUser() ? 'cloud' : 'local');
  // Fingerprint of the game rules. Lets a server reject saves made against
  // modified data tables (e.g. a patched move power).
  buildHash = (await sha256Hex(canonical({ SPECIES, MOVES, ITEMS }))).slice(0, 16);
  return buildHash;
}

export const getBuildHash = () => buildHash;

function summaryOf(s) {
  return {
    name: s.player.name,
    look: s.player.look,
    badges: Array.from({ length: 12 }, (_, i) => `badge${i + 1}`).filter((b) => s.flags[b]).length,
    dex: s.dex.caught.length,
    playtime: Math.floor(s.stats.playtime),
    location: MAPS[s.pos.map]?.name ?? '',
    champion: !!s.flags.champion,
    lead: s.party?.[0]?.species ?? null, // portrait on the save screen
  };
}

// Online saves keep a signed copy on this device too. When the server cannot
// take a save (offline, a rule it rejects, a build it does not know yet) the
// progress still survives here, and loading picks whichever copy is newer.
const backupStore = safeStorage();
const backupKey = (slot) => `urumon:backup:${currentUser() ?? '-'}:${slot}`;

function readBackup(slot) {
  if (!cloud) return null;
  try {
    const raw = backupStore.getItem(backupKey(slot));
    if (!raw || raw.length > 2_000_000) return null;
    const env = JSON.parse(raw);
    return env?.format === 'urumon-save' && env.v === 1 ? env : null;
  } catch { return null; }
}

function writeBackup(slot, envelope) {
  if (!cloud) return false;
  try { backupStore.setItem(backupKey(slot), JSON.stringify(envelope)); return true; } catch { return false; }
}

/** Server reasons in the player's words. */
function explainSaveError(err) {
  const msg = String(err?.message ?? err);
  const reasons: string[] = err?.reasons ?? [];
  if (reasons.includes('unknown or retired game build')) return 'el servidor todavía no reconoce esta versión del juego';
  if (/too many saves/.test(msg)) return 'se guardó hace un instante';
  if (err?.status === 401 || /JWT|auth required/i.test(msg)) return 'la sesión venció; volvé a iniciar sesión';
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return 'no hay conexión con el servidor';
  if (reasons.length) return `el servidor rechazó la partida (${reasons.join(', ')})`;
  return msg;
}

export class SaveError extends Error {
  /** true when the progress is safe on this device even though the server did not take it */
  backedUp: boolean;
  /** true for a harmless clash (two saves within two seconds): retry quietly */
  transient: boolean;
  constructor(message, { backedUp = false, transient = false, cause = undefined } = {}) {
    super(message, { cause });
    this.backedUp = backedUp;
    this.transient = transient;
  }
}

export async function listSaves() {
  const list = await provider.list();
  if (!cloud) return list;
  // a slot whose device copy is newer shows that progress
  const out = [...list];
  for (let slot = 1; slot <= SAVE_CONFIG.slots; slot++) {
    const b = readBackup(slot);
    if (!b) continue;
    const i = out.findIndex((s) => s.slot === slot);
    if (i < 0) out.push({ slot, summary: b.summary, savedAt: b.savedAt });
    else if ((b.savedAt ?? 0) > (out[i].savedAt ?? 0)) out[i] = { slot, summary: b.summary, savedAt: b.savedAt };
  }
  return out.sort((a, b) => a.slot - b.slot);
}

/** Creatures that an old build handed out above their stage (e.g. the Mercedes tournament gift) step back to the stage that fits their level. */
export function repairCreatures(state) {
  for (const c of [...(state?.party ?? []), ...(state?.box ?? [])]) {
    if (c && SPECIES[c.species] && c.level < MIN_LEVEL[c.species]) {
      c.species = fitDown(c.species, c.level);
      const legal = legalMoves(c.species, c.level);
      const keep = (c.moves ?? []).filter((m) => legal.has(m?.id));
      if (!keep.length) { const id = [...legal][0] as string; keep.push({ id, pp: MOVES[id].pp }); }
      c.moves = keep;
      c.hp = Math.min(c.hp, calcStats(c).hp);
    }
  }
}

export async function saveGame(slot, state) {
  repairCreatures(state);
  // Round-trip through validation so we never write something we would refuse to load.
  const plain = JSON.parse(JSON.stringify(state));
  const check = validateSave(plain);
  if (!check.ok) throw new Error(`Estado inválido: ${check.errors[0]}`);
  const data = check.data;
  const envelope = {
    format: 'urumon-save',
    v: 1,
    build: buildHash,
    slot,
    savedAt: Date.now(),
    summary: summaryOf(data),
    data,
  };
  (envelope as any).sig = await sign({ build: envelope.build, data });
  const backedUp = writeBackup(slot, envelope);
  try {
    await provider.save(slot, envelope);
  } catch (err) {
    const why = explainSaveError(err);
    throw new SaveError(why, { backedUp, transient: /too many saves/.test(String(err?.message)), cause: err });
  }
  return envelope;
}

/** Returns { ok, state?, reason?, errors? } */
export async function loadGame(slot) {
  let env;
  let readErr = null;
  try {
    env = await provider.load(slot);
  } catch (err) {
    readErr = err;
  }
  // This device's copy wins when it is newer (the server missed some saves)
  // or when the server cannot be reached. It must carry this device's signature.
  let fromBackup = false;
  const backup = readBackup(slot);
  if (backup && (!env || (backup.savedAt ?? 0) > (env.savedAt ?? 0)) && await verify({ build: backup.build, data: backup.data }, backup.sig)) {
    env = backup;
    fromBackup = true;
  }
  if (!env && readErr) return { ok: false, reason: 'No se pudo leer la partida.', errors: [String(readErr.message)] };
  if (!env) return { ok: false, reason: 'No hay partida en esa ranura.' };
  if (env.format !== 'urumon-save' || env.v !== 1) return { ok: false, reason: 'Formato de partida desconocido.' };
  // The signing key is per device, so it can only vouch for saves made on this
  // device. Cloud saves are vouched for by the server (submit_save re-checks every
  // write); they still go through validateSave() below.
  const sigOk = (provider instanceof SupabaseProvider && !fromBackup) || await verify({ build: env.build, data: env.data }, env.sig);
  if (!sigOk) {
    return { ok: false, reason: 'Esta partida fue modificada fuera del juego (firma inválida) y no se puede cargar.' };
  }
  repairCreatures(env.data);
  const check = validateSave(env.data);
  if (!check.ok) return { ok: false, reason: 'La partida tiene datos imposibles y fue rechazada.', errors: check.errors };
  return { ok: true, state: check.data, outdated: env.build !== buildHash, fromBackup };
}

/**
 * Copies this device's saves into the signed-in account, for slots the account
 * has not used yet. Local copies are kept. The server re-checks every save, so
 * one from a build it does not know is reported as failed instead of uploaded.
 */
export async function localSavesToMigrate() {
  if (!cloud) return [];
  const local = await new LocalStorageProvider().list();
  const taken = new Set((await provider.list()).map((s) => s.slot));
  return local.filter((s) => !taken.has(s.slot));
}

export async function migrateLocalToCloud() {
  const out = { moved: 0, failed: [] as string[] };
  for (const { slot } of await localSavesToMigrate()) {
    const cloudProvider = provider;
    try {
      // Load through the normal path (signature + validation + repairs), then
      // save again so it is stamped with the current build.
      provider = new LocalStorageProvider();
      const res = await loadGame(slot);
      provider = cloudProvider;
      if (!res.ok) throw new Error(res.reason);
      await saveGame(slot, res.state);
      out.moved++;
    } catch (err) {
      out.failed.push(`Ranura ${slot}: ${err.message}`);
    } finally {
      provider = cloudProvider;
    }
  }
  return out;
}

/**
 * Uploads this device's copies of the signed-in account's saves (`urumon:backup:<user>:<slot>`)
 * that the server does not have, or has an older version of. This is how progress
 * comes back after the game moves to a new server (the old database is gone, but
 * every browser kept a signed copy of its own account's saves): the player signs up
 * again with the same name on the same device and the slots are uploaded.
 * The device copy is kept either way.
 */
export async function backupsToRestore() {
  if (!cloud) return [];
  const remote = new Map((await provider.list()).map((s) => [s.slot, s.savedAt ?? 0]));
  const out: number[] = [];
  for (let slot = 1; slot <= SAVE_CONFIG.slots; slot++) {
    const b = readBackup(slot);
    if (b && (!remote.has(slot) || (b.savedAt ?? 0) > remote.get(slot))) out.push(slot);
  }
  return out;
}

export async function restoreBackupsToCloud() {
  const out = { moved: 0, failed: [] as string[] };
  for (const slot of await backupsToRestore()) {
    try {
      // loadGame() prefers the newer device copy and checks its signature and rules.
      const res = await loadGame(slot);
      if (!res.ok) throw new Error(res.reason);
      await saveGame(slot, res.state);
      out.moved++;
    } catch (err) {
      out.failed.push(`Ranura ${slot}: ${err.message}`);
    }
  }
  return out;
}

export async function deleteSave(slot) {
  try { backupStore.removeItem(backupKey(slot)); } catch { /* nothing stored */ }
  return provider.remove(slot);
}
