// "Probar en el juego" desde el editor de mapas: el editor abre el juego con ?probar=<mapa>&x=&y=&historia=<ciudad>.
// Solo con el modo desarrollo desbloqueado (mismo candado que el editor). En ese caso el juego usa los cambios sin guardar
// del editor (localStorage, mismo sitio) en vez de los de GitHub, y arranca sin partida: no toca ninguna ranura de guardado.
import { isDev } from '../core/devauth.ts';

export const DRAFTS_KEY = 'pokeuy:map-drafts';

export interface ProbeRequest { map: string; x: number; y: number; stop: string | null }

export const PROBE: ProbeRequest | null = (() => {
  try {
    const q = new URLSearchParams(location.search);
    const map = q.get('probar');
    if (!map || !isDev()) return null;
    return { map, x: Math.max(0, Math.floor(+(q.get('x') ?? 0)) || 0), y: Math.max(0, Math.floor(+(q.get('y') ?? 0)) || 0), stop: q.get('historia') || null };
  } catch { return null; }
})();

/** Los parches del juego, más los borradores del editor cuando se está probando (null = volver al original). */
export function effectiveOverrides<T extends Record<string, any>>(base: T): Record<string, any> {
  if (!PROBE) return base;
  let drafts: Record<string, any> = {};
  try { drafts = JSON.parse(localStorage.getItem(DRAFTS_KEY) || '{}') ?? {}; } catch { /* sin borradores */ }
  const out: Record<string, any> = { ...base };
  for (const [id, p] of Object.entries(drafts)) { if (p) out[id] = p; else delete out[id]; }
  return out;
}
