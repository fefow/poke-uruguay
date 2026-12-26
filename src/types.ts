// Shared data model of the game (what gets saved, what the battle engine moves around).

export type StatKey = 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe';
export type StatusId = 'brn' | 'psn' | 'par' | 'slp';
export type Dir = 'up' | 'down' | 'left' | 'right';

export interface MoveSlot { id: string; pp: number }

export interface Creature {
  uid: number | string;
  species: string;
  nickname: string | null;
  level: number;
  exp: number;
  ivs: number[];
  /** Key of NATURES; old saves lack it and derive one from the uid. */
  nature?: string;
  hp: number;
  status: StatusId | null;
  moves: MoveSlot[];
  ot: string | null;
  /** Equipped item key (an ITEMS entry of pocket 'held'). */
  held?: string | null;
  /** Variocolor: a rare wild creature with other colours (cosmetic only). */
  shiny?: boolean;
}

export interface Battler {
  c: Creature;
  stages: Record<string, number>;
  sleep: number;
  [extra: string]: any;
}

export interface Pos { map: string; x: number; y: number; dir?: Dir }

export interface GameState {
  version: number;
  slot?: number;
  player: { name: string; look: string; id: number; money: number };
  rivalName: string;
  pos: Pos;
  party: Creature[];
  box: Creature[];
  bag: Record<string, number>;
  flags: Record<string, any>;
  dex: { seen: string[]; caught: string[] };
  /** In-game minutes since day 0 (Monday 1 March) 00:00; see src/game/calendar.ts. */
  clock?: number;
  stats: { playtime: number; steps: number; battlesWon: number; moneyEarned: number; moneySpent: number; caught: number };
  lastHeal: Pos;
  /** Route marker last passed: where a blackout sends the player (party fully healed), until a Policlínica sets lastHeal again. */
  checkpoint?: Pos | null;
  /** Cuerda huida: spot of the open world the current cave or building was entered from (null in the open world). */
  escape?: Pos | null;
  repel: number;
  daycare: any;
  criadero: { uid: string; steps: number }[];
  safari: any;
  contest?: any;
  created: number;
  saveCount: number;
  [extra: string]: any;
}

export interface TrainerDef {
  id: string; name: string; cls?: string; look?: string;
  team: [string, number][]; prize: number; intro?: string[]; lose?: string; after?: string | string[];
  items?: string[]; ai?: string;
  [extra: string]: any;
}

export interface NpcDef {
  x: number; y: number; look?: string | null; dir?: Dir; text?: string | string[];
  wander?: boolean; script?: string; trainer?: TrainerDef; id?: string; cond?: (flags: Record<string, any>) => boolean;
  [extra: string]: any;
}

export interface MapDef {
  id?: string; name: string; w?: number; h?: number; tiles: string[];
  npcs?: NpcDef[]; items?: { x: number; y: number; item: string; id: string; hidden?: boolean }[];
  exits?: Record<string, any>; doors?: any[]; signs?: string[]; /** postes indicadores de los cruces: texto por casillero "x,y" (fingerposts.ts) */ posts?: Record<string, string>; indoor?: boolean; theme?: string | null; set?: string | null;
  /** extra layers (see data/map-edits.ts): drawn over people, and collision (x blocked, o passable) */
  top?: string[]; coll?: string[];
  /** height of each cell ('1'-'3', blank = ground): plateaus whose edge is a cliff, joined by steps (see tiles.ts) */
  elev?: string[];
  [extra: string]: any;
}

export interface Species {
  id: number; key: string; name: string; types: string[]; base: number[]; catchRate?: number;
  learn: [number, string][]; evo?: { to: string; lvl?: number; stone?: string } | null; legendary?: boolean;
  art?: any; [extra: string]: any;
}
export interface Move {
  name: string; type: string; cat: string; power: number; acc: number; pp: number; desc: string; fx: Record<string, any>;
  [extra: string]: any;
}
export interface Item { name: string; pocket: string; price?: number; desc?: string; [extra: string]: any }
export interface TypeInfo { name: string; [extra: string]: any }
