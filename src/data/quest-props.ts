// What a mission's person is going through, shown on the map next to them: the stranded truck with its warning
// triangle beside the camionero, the milk cans beside the tambero, the anvil beside the herrero... So when a request
// names somebody, the player remembers having seen the scene. Placed after the person is placed (favors.ts,
// mini-stories.ts), on open ground near them, never on the trail, never in front of a door and never cutting a way.
import { TILE_INFO } from '../gfx/tiles.ts';

/** A piece of scenery: rows of tile characters (the truck is 2x2), or a person/animal standing there instead. */
export type SceneProp = {
  rows?: string[];
  npc?: Record<string, any>;     // an extra person or animal (e.g. the domador's horse), placed like a prop
  gone?: string;                  // once this flag is set the scenery is gone (on the next visit to the map)
};

export const TRUCK: SceneProp[] = [{ rows: ['ᚠᚡ', 'ᚢᚣ'] }, { rows: ['ᚤ'] }];

const solid = (c: string | undefined) => c === undefined || !!TILE_INFO[c]?.solid;
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const OPEN = new Set(['.', ',', 's', 'f', ';', '`']);

/** Tiles reachable from the ways in (or from anywhere open on a map without exits), with people counted as walls. */
function reach(tiles: string[], m: any, busy: Set<string>): Set<string> {
  const h = tiles.length, w = tiles[0].length;
  const seen = new Set<string>();
  const q: [number, number][] = [];
  const push = (x: number, y: number) => { const k = `${x},${y}`; if (seen.has(k) || busy.has(k) || solid(tiles[y]?.[x])) return; seen.add(k); q.push([x, y]); };
  for (const side of Object.keys(m.exits ?? {})) {
    if (side === 'n' || side === 's') for (let x = 0; x < w; x++) push(x, side === 'n' ? 0 : h - 1);
    else for (let y = 0; y < h; y++) push(side === 'w' ? 0 : w - 1, y);
  }
  if (!q.length) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (OPEN.has(tiles[y][x])) push(x, y);
  while (q.length) { const [x, y] = q.shift()!; for (const [dx, dy] of D4) push(x + dx, y + dy); }
  return seen;
}

/**
 * Puts the scenery of a person (standing at `who`) as close to them as the map allows. The person turns to face the
 * first piece. Pieces that do not fit anywhere are left out rather than blocking a way.
 */
export function placeScene(m: any, who: { x: number; y: number; dir?: string }, props: SceneProp[]) {
  if (!m?.tiles || m.indoor || !props?.length) return;
  const g: string[][] = m.tiles.map((r: string) => [...r]);
  const h = g.length, w = g[0].length;
  const count = new Map<string, number>();
  for (const row of m.tiles) for (const ch of row) if (!solid(ch)) count.set(ch, (count.get(ch) ?? 0) + 1);
  const own = [...count.entries()].filter(([c]) => !'=cb'.includes(c)).sort((a, b) => b[1] - a[1])[0]?.[0]; // themed towns use their own ground
  const ground = (c: string | undefined) => !!c && (OPEN.has(c) || c === own || c === 'c'); // 'c': a town's paved square, when nothing else is near
  const busy = () => new Set<string>([...(m.npcs ?? []), ...(m.items ?? []), ...(m.legend ? [m.legend] : [])].map((o: any) => `${o.x},${o.y}`));
  let first = true;
  for (const p of props) {
    const shape = p.npc ? ['@'] : p.rows!;
    const ph = shape.length, pw = Math.max(...shape.map((r) => [...r].length));
    const taken = busy();
    const tilesNow = g.map((r) => r.join(''));
    const before = reach(tilesNow, m, taken);
    const options: [number, number, number][] = [];
    for (let oy = who.y - 3 - ph; oy <= who.y + 3; oy++) for (let ox = who.x - 3 - pw; ox <= who.x + 3; ox++) {
      const cells: [number, number, string][] = [];
      let ok = true;
      shape.forEach((row, dy) => [...row].forEach((ch, dx) => { if (ch !== ' ') cells.push([ox + dx, oy + dy, ch]); }));
      for (const [x, y] of cells) {
        if (x < 1 || y < 1 || x > w - 2 || y > h - 2 || !ground(g[y][x]) || taken.has(`${x},${y}`) || (x === who.x && y === who.y)) { ok = false; break; }
        if (g[y - 1]?.[x] === 'D' || g[y + 1]?.[x] === 'D') { ok = false; break; } // never in front of a door
      }
      if (!ok) continue;
      // the piece must touch the person's tile or stand right beside it (a gap of one tile at most)
      const d = Math.min(...cells.map(([x, y]) => Math.abs(x - who.x) + Math.abs(y - who.y)));
      if (d > 2) continue;
      options.push([d * 10 + Math.abs(oy + ph - 1 - who.y) + 25 * cells.filter(([x, y]) => g[y][x] === 'c').length, ox, oy]);
    }
    options.sort((a, b) => a[0] - b[0]);
    for (const [, ox, oy] of options) {
      const cells: [number, number, string][] = [];
      shape.forEach((row, dy) => [...row].forEach((ch, dx) => { if (ch !== ' ') cells.push([ox + dx, oy + dy, ch]); }));
      const trial = g.map((r) => [...r]);
      const extra = new Set(taken);
      for (const [x, y, ch] of cells) { if (p.npc) extra.add(`${x},${y}`); else trial[y][x] = ch; }
      const after = reach(trial.map((r) => r.join('')), m, extra);
      const lost = [...before].filter((k) => !after.has(k)).length;
      const own = cells.filter(([x, y]) => before.has(`${x},${y}`)).length;
      if (lost !== own) continue; // it would cut a way: try the next spot
      if (!D4.some(([dx, dy]) => after.has(`${who.x + dx},${who.y + dy}`))) continue; // the person must stay reachable
      if (p.npc) {
        const [x, y] = cells[0];
        (m.npcs ??= []).push({ ...p.npc, x, y, ...(p.gone ? { cond: (f: Record<string, boolean>) => !f[p.gone!] } : {}) });
      } else {
        for (const [x, y, ch] of cells) {
          if (p.gone) (m.flagTiles ??= []).push({ flag: p.gone, x, y, ch: g[y][x] });
          g[y][x] = ch;
        }
      }
      if (first) {
        // the person looks at what is happening to them
        const [cx, cy] = cells.reduce(([bx, by, bd], [x, y]) => { const dd = Math.abs(x - who.x) + Math.abs(y - who.y); return dd < bd ? [x, y, dd] : [bx, by, bd]; }, [0, 0, 99] as any);
        who.dir = Math.abs(cx - who.x) >= Math.abs(cy - who.y) ? (cx < who.x ? 'left' : 'right') : (cy < who.y ? 'up' : 'down');
      }
      first = false;
      break;
    }
  }
  m.tiles = g.map((r) => r.join(''));
}
