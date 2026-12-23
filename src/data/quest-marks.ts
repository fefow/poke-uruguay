// Mission marks: the person who holds the next step of a mission the player already has in the Diario (a favor that was
// asked, a mini story that started) gets a mark over the head, and entering a map where one stands says so. Missions the
// player has not heard of yet are never marked: the marks follow the Diario, they do not discover anything.
import { FAVORS } from './favors.ts';
import { MINI_STORIES, stageOf } from './mini-stories.ts';
import { STOPS } from './route.ts';

export type QuestStep = { title: string; kind: 'favor' | 'story'; festival?: boolean; who: { key: string; name: string | null; map: string }[] };

/** The mark key of a person on a map (null for anybody who is not part of a mission). */
export function questKeyOf(def: any): string | null {
  if (def?.script === 'fv' && def.fvId) return `fv:${def.fvId}:${def.fvRole}`;
  if (def?.script === 'ms_step' && def.ms) return `ms:${def.ms}:${def.msKey}`;
  return null;
}

/** Every mission in progress and the people who hold its next step. */
export function questSteps(has: (k: string) => boolean): QuestStep[] {
  const out: QuestStep[] = [];
  for (const c of FAVORS) {
    const key = (i: number | string) => `ev_fv_${c.id}_${i}`;
    if (!has(key(0)) || has(key('z'))) continue;
    let step = 0;
    for (let i = 1; i <= c.mids.length; i++) if (has(key(i))) step = i;
    const role = step >= c.mids.length ? 0 : step + 1;
    const s = role === 0 ? c.giver : c.mids[role - 1];
    out.push({ title: `Favor: ${c.giver.name}`, kind: 'favor', who: [{ key: `fv:${c.id}:${role}`, name: s.name, map: s.map }] });
  }
  for (const s of MINI_STORIES) {
    if (s.opens && !has(s.opens)) continue;
    const st = stageOf(s, has);
    const partOn = (p: string) => has(`ev_ms_${s.id}_p_${p}`);
    const started = st > 0 || (s.parts ?? []).some(partOn);
    if (!started || st >= s.done) continue;
    const who: QuestStep['who'] = [];
    for (const p of s.people) {
      const live = (p.acts ?? []).some((a) => (a.at === st || (a.early && st === 0)) && !(a.part && partOn(a.part)) && (!a.need || has(a.need)));
      if (live) who.push({ key: `ms:${s.id}:${p.key}`, name: p.name ?? null, map: p.at.map });
    }
    out.push({ title: s.title, kind: 'story', festival: !!s.festival, who });
  }
  return out;
}

/** Mark key → the mission's title, for the people to mark on the maps. */
export function questMarks(has: (k: string) => boolean): Map<string, string> {
  const marks = new Map<string, string>();
  for (const q of questSteps(has)) for (const w of q.who) marks.set(w.key, q.title);
  return marks;
}

// Place names for the Diario: towns by their stop name, other maps by their own name, and an interior with the town it
// opens onto («Bicicletería El Pedal, Tacuarembó»). maps.ts registers them once every map is built.
const PLACE = new Map<string, string>();
export function registerPlaces(maps: Record<string, any>) {
  const named = (id: string) => STOPS.find((s) => s.id === id)?.name ?? maps[id]?.name ?? id;
  for (const [id, m] of Object.entries(maps)) {
    if (m.indoor) continue;
    PLACE.set(id, named(id));
    for (const d of m.doors ?? []) {
      const to = typeof d === 'string' ? d : d?.to;
      if (!to || !maps[to]?.indoor || PLACE.has(to)) continue;
      const own: string = maps[to].name ?? '', town = named(id);
      PLACE.set(to, !own ? town : own.includes(town) ? own : `${own}, ${town}`);
    }
  }
}
export const placeName = (id: string) => PLACE.get(id) ?? STOPS.find((s) => s.id === id)?.name ?? id;
