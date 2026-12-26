import { Occupancy, type Tile } from './board';
import { deal, redeal } from './deal';
import { layoutById, type LayoutId } from './layouts';
import { matches } from './tiles';

/** The undo history keeps the last 200 steps. */
export const HISTORY_CAP = 200;

export type PlayState = {
  layoutId: LayoutId;
  seed: number;
  /** Every tile of the deal, removed ones included. Slots can change when the remaining tiles are shuffled. */
  tiles: Tile[];
  /** Ids taken off the board, in order. */
  removed: number[];
  selected: number | null;
  pairs: number;
  hints: number;
  shuffles: number;
  /** The pair removed in each step, newest last (capped). */
  history: number[][];
};

export function newPlay(layoutId: LayoutId, seed: number): PlayState {
  return { layoutId, seed, tiles: deal(layoutById(layoutId), seed), removed: [], selected: null, pairs: 0, hints: 0, shuffles: 0, history: [] };
}

/** Tiles still on the board. */
export function remaining(s: PlayState): Tile[] {
  const gone = new Set(s.removed);
  return s.tiles.filter((t) => !gone.has(t.id));
}

function occupancy(left: readonly Tile[]): Occupancy {
  const occ = new Occupancy();
  for (const t of left) occ.add(t.slot);
  return occ;
}

/** Tiles that can be taken now. */
export function freeTiles(s: PlayState): Tile[] {
  const left = remaining(s);
  const occ = occupancy(left);
  return left.filter((t) => occ.isFree(t.slot));
}

/** Ids of the tiles that can be taken now. */
export function freeIds(s: PlayState): Set<number> {
  return new Set(freeTiles(s).map((t) => t.id));
}

/** Click or tap on a tile: select it, deselect it, move the selection, or remove a matching pair. */
export function select(s: PlayState, id: number): PlayState {
  const tile = s.tiles.find((t) => t.id === id);
  if (!tile || s.removed.includes(id)) return s;
  const free = freeTiles(s);
  if (!free.some((t) => t.id === id)) return s;
  if (s.selected === null) return { ...s, selected: id };
  if (s.selected === id) return { ...s, selected: null };
  const first = s.tiles.find((t) => t.id === s.selected);
  if (!first || !matches(first.face, tile.face)) return { ...s, selected: id };
  const pair = [first.id, id];
  return {
    ...s,
    removed: [...s.removed, ...pair],
    selected: null,
    pairs: s.pairs + 1,
    history: [...s.history, pair].slice(-HISTORY_CAP),
  };
}

/** Puts the last removed pair back. */
export function undo(s: PlayState): PlayState {
  const last = s.history[s.history.length - 1];
  if (!last) return s;
  const back = new Set(last);
  return { ...s, removed: s.removed.filter((id) => !back.has(id)), selected: null, pairs: s.pairs - 1, history: s.history.slice(0, -1) };
}

/** Free matching pairs, found by comparing the free tiles. */
function freePairs(s: PlayState): [number, number][] {
  const free = freeTiles(s);
  const out: [number, number][] = [];
  for (let i = 0; i < free.length; i++) {
    for (let j = i + 1; j < free.length; j++) if (matches(free[i]!.face, free[j]!.face)) out.push([free[i]!.id, free[j]!.id]);
  }
  return out;
}

/** Any free matching pair (not a solver: it may lead to a dead end), or null. */
export function hint(s: PlayState): [number, number] | null {
  const free = freeTiles(s);
  for (let i = 0; i < free.length; i++) {
    for (let j = i + 1; j < free.length; j++) if (matches(free[i]!.face, free[j]!.face)) return [free[i]!.id, free[j]!.id];
  }
  return null;
}

/** A hint that is charged: counts one hint when a pair exists. */
export function withHint(s: PlayState): PlayState {
  return hint(s) ? { ...s, hints: s.hints + 1 } : s;
}

/** How many free matching pairs there are right now. */
export function movesLeft(s: PlayState): number {
  return freePairs(s).length;
}

export function cleared(s: PlayState): boolean {
  return s.removed.length === s.tiles.length;
}

/**
 * Re-deals the remaining faces so the position can be cleared again. Tiles may move to new slots (see `redeal`),
 * so the board must draw from the tiles' slots. Clears the undo history and the selection and counts a shuffle.
 */
export function shuffle(s: PlayState, seed: number): PlayState {
  const left = remaining(s);
  if (left.length < 2) return s;
  const fresh = new Map(redeal(left, seed).map((t) => [t.id, t]));
  return {
    ...s,
    tiles: s.tiles.map((t) => fresh.get(t.id) ?? t),
    selected: null,
    shuffles: s.shuffles + 1,
    history: [],
  };
}
