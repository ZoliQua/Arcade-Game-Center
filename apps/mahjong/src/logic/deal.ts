import { Occupancy, type Slot, type Tile } from './board';
import type { Layout } from './layouts';
import { seededRng } from './rng';
import { FULL_SET, faceId, type Face } from './tiles';

type Pair = [Face, Face];
type Rng = () => number;

/** Bounded retries: dealing reverse-plays a fresh shuffle with the next sub-seed after a dead end. */
const MAX_DEAL_ATTEMPTS = 500;
const REDEAL_ATTEMPTS_PER_SHAPE = 60;

const subSeed = (seed: number, attempt: number): number => (seed + Math.imul(attempt, 0x9e3779b1)) >>> 0;

function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Faces that can be removed together share a class: all flowers, all seasons, otherwise the identical face. */
const classOf = (f: Face): string => (f.kind === 'flower' || f.kind === 'season' ? f.kind : faceId(f));

/** Split faces into matching pairs (the pool must hold an even number per class). */
function pairUp(faces: readonly Face[]): Pair[] {
  const byClass = new Map<string, Face[]>();
  for (const f of faces) {
    const c = classOf(f);
    byClass.set(c, [...(byClass.get(c) ?? []), f]);
  }
  const pairs: Pair[] = [];
  for (const group of byClass.values()) {
    if (group.length % 2 !== 0) throw new Error('Faces cannot be paired up');
    for (let i = 0; i < group.length; i += 2) pairs.push([group[i]!, group[i + 1]!]);
  }
  return pairs;
}

/**
 * Reverse play on bare slots: repeatedly remove two currently free slots and give them the next
 * matching pair. The removal order it builds is a valid solution of the resulting deal. Returns
 * null on a dead end (fewer than two free slots while tiles remain).
 */
function playOut(slots: readonly Slot[], pairs: readonly Pair[], rng: Rng): { faces: Face[]; order: [number, number][] } | null {
  const occ = new Occupancy();
  for (const s of slots) occ.add(s);
  let remaining = slots.map((_, i) => i);
  const faces: Face[] = new Array<Face>(slots.length);
  const order: [number, number][] = [];
  for (const pair of pairs) {
    const free = remaining.filter((i) => occ.isFree(slots[i]!));
    if (free.length < 2) return null;
    const a = free.splice(Math.floor(rng() * free.length), 1)[0]!;
    const b = free[Math.floor(rng() * free.length)]!;
    faces[a] = pair[0];
    faces[b] = pair[1];
    order.push([a, b]);
    occ.remove(slots[a]!);
    occ.remove(slots[b]!);
    remaining = remaining.filter((i) => i !== a && i !== b);
  }
  return { faces, order };
}

/** 72 matching pairs from the full set: 2 per kind (68), 2 flower pairs, 2 season pairs. */
const ALL_PAIRS: Pair[] = pairUp(FULL_SET);

/**
 * `deal` plus the removal order that built it (tile ids). The order is a proof of solvability:
 * replaying it removes two free matching tiles per step and ends with an empty board.
 * Layouts smaller than 144 use a random subset of the 72 pairs.
 */
export function dealWithOrder(layout: Layout, seed: number): { tiles: Tile[]; order: [number, number][] } {
  const need = layout.slots.length / 2;
  if (!Number.isInteger(need)) throw new Error('Layout has an odd slot count');
  for (let attempt = 0; attempt < MAX_DEAL_ATTEMPTS; attempt++) {
    const rng = seededRng(subSeed(seed, attempt));
    const pairs = shuffle(ALL_PAIRS, rng).slice(0, need);
    const played = playOut(layout.slots, pairs, rng);
    if (played) {
      const tiles = layout.slots.map((slot, id) => ({ id, slot, face: played.faces[id]! }));
      return { tiles, order: played.order };
    }
  }
  throw new Error(`No solvable deal found for ${layout.id} (seed ${seed})`);
}

/** A solvable deal: one tile on every slot of the layout, ids are slot indices. */
export function deal(layout: Layout, seed: number): Tile[] {
  return dealWithOrder(layout, seed).tiles;
}

/**
 * Move the tiles on the highest layer down, each to the nearest spot that does not overlap anything
 * already there and rests fully on the layer below (every half-tile under it covered), so no tile ever
 * floats. The layer just below is tried first; if it has no such spot the tile drops further, down to
 * the floor, where a spot always exists. Used only when a position cannot be cleared.
 */
function lowerTopLayer(slots: Slot[]): Slot[] {
  const top = Math.max(...slots.map((s) => s.z));
  if (top === 0) throw new Error('Flat positions are always solvable');
  const placed = slots.filter((s) => s.z < top).map((s) => ({ ...s }));
  const overlaps = (x: number, y: number, z: number) =>
    placed.some((p) => p.z === z && Math.abs(p.x - x) < 2 && Math.abs(p.y - y) < 2);
  const covered = (cx: number, cy: number, z: number) =>
    placed.some((p) => p.z === z && cx - p.x >= 0 && cx - p.x <= 1 && cy - p.y >= 0 && cy - p.y <= 1);
  const supported = (x: number, y: number, z: number) =>
    z === 0 || (covered(x, y, z - 1) && covered(x + 1, y, z - 1) && covered(x, y + 1, z - 1) && covered(x + 1, y + 1, z - 1));

  /** Nearest supported free spot on a raised layer (any half-tile position over the layer below), or null. */
  const raisedSpot = (s: Slot, z: number): Slot | null => {
    const below = placed.filter((p) => p.z === z - 1);
    if (below.length === 0) return null;
    let best: Slot | null = null;
    let bestD = Infinity;
    const [x0, x1] = [Math.min(...below.map((p) => p.x)), Math.max(...below.map((p) => p.x))];
    const [y0, y1] = [Math.min(...below.map((p) => p.y)), Math.max(...below.map((p) => p.y))];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = (x - s.x) ** 2 + (y - s.y) ** 2;
        if (d < bestD && supported(x, y, z) && !overlaps(x, y, z)) {
          best = { x, y, z };
          bestD = d;
        }
      }
    }
    return best;
  };

  /** Nearest free floor spot, searched in whole-tile steps around the old position (always found). */
  const floorSpot = (s: Slot): Slot => {
    for (let r = 0; ; r++) {
      for (let k = -r; k <= r; k++) {
        for (const m of [-(r - Math.abs(k)), r - Math.abs(k)]) {
          const x = s.x + 2 * k;
          const y = s.y + 2 * m;
          if (x >= 0 && y >= 0 && !overlaps(x, y, 0)) return { x, y, z: 0 };
        }
      }
    }
  };

  const moved = new Map<Slot, Slot>();
  const movers = slots.filter((s) => s.z === top).sort((a, b) => a.y - b.y || a.x - b.x);
  for (const s of movers) {
    let found: Slot | null = null;
    for (let z = top - 1; z > 0 && !found; z--) found = raisedSpot(s, z);
    found ??= floorSpot(s);
    placed.push(found);
    moved.set(s, found);
  }
  return slots.map((s) => moved.get(s) ?? { ...s });
}

/**
 * Shuffle: reassign the faces of the remaining tiles (same multiset, same ids) so the position is
 * solvable. Rule: first keep every tile where it is and reverse-play the slot set; if that shape
 * cannot be cleared by any face assignment (for example two tiles stacked on each other, where
 * the lower one is never free while the upper one stays), lower the highest layer onto the layer
 * below, next to whatever is there, and try again. A flat position is always clearable, so this
 * ends. Slots only move when the shape itself is unsolvable; ids never change.
 */
export function redeal(tiles: readonly Tile[], seed: number): Tile[] {
  if (tiles.length % 2 !== 0) throw new Error('Cannot redeal an odd number of tiles');
  if (tiles.length === 0) return [];
  const faces = tiles.map((t) => t.face);
  let slots = tiles.map((t) => t.slot);
  const need = tiles.length / 2;
  for (let shape = 0; ; shape++) {
    for (let attempt = 0; attempt < REDEAL_ATTEMPTS_PER_SHAPE; attempt++) {
      const rng = seededRng(subSeed(seed, shape * REDEAL_ATTEMPTS_PER_SHAPE + attempt));
      const pairs = shuffle(pairUp(faces), rng).slice(0, need);
      const played = playOut(slots, pairs, rng);
      if (played) {
        return tiles.map((t, i) => ({ id: t.id, slot: slots[i]!, face: played.faces[i]! }));
      }
    }
    slots = lowerTopLayer(slots);
  }
}

export type FindOptions = { maxNodes?: number };

/**
 * Depth-first search for a clearing order, memoising dead-end positions by their removed-set.
 * Search effort is spread over restarts with growing budgets and shuffled tie-breaks, because a
 * single fixed move order occasionally gets lost in a huge dead subtree. Returns tile id pairs,
 * or null if the position is unsolvable (or `maxNodes` in total was exhausted).
 */
export function findSolution(tiles: readonly Tile[], options: FindOptions = {}): [number, number][] | null {
  const maxNodes = options.maxNodes ?? 3_000_000;
  const n = tiles.length;
  if (n % 2 !== 0) return null;
  const occ = new Occupancy();
  for (const t of tiles) occ.add(t.slot);
  const removed: boolean[] = new Array<boolean>(n).fill(false);
  const classes = tiles.map((t) => classOf(t.face));
  const dead = new Set<bigint>();
  const path: [number, number][] = [];
  const rng = seededRng(n);
  let key = 0n;
  let nodes = 0;
  let budget = 0;
  let shuffled = false;
  let aborted = false;

  const dfs = (left: number): boolean => {
    if (left === 0) return true;
    if (dead.has(key)) return false;
    if (++nodes > budget) {
      aborted = true;
      return false;
    }
    const groups = new Map<string, number[]>();
    for (let i = 0; i < n; i++) {
      if (removed[i] || !occ.isFree(tiles[i]!.slot)) continue;
      const g = groups.get(classes[i]!);
      if (g) g.push(i);
      else groups.set(classes[i]!, [i]);
    }
    let moves: [number, number][] = [];
    for (const g of groups.values()) {
      for (let a = 0; a < g.length; a++) for (let b = a + 1; b < g.length; b++) moves.push([g[a]!, g[b]!]);
    }
    if (shuffled) moves = shuffle(moves, rng);
    // Highest tiles first: lifting a stack opens more of the board.
    moves.sort((p, q) => tiles[q[0]]!.slot.z + tiles[q[1]]!.slot.z - tiles[p[0]]!.slot.z - tiles[p[1]]!.slot.z);
    for (const [a, b] of moves) {
      removed[a] = removed[b] = true;
      occ.remove(tiles[a]!.slot);
      occ.remove(tiles[b]!.slot);
      key ^= (1n << BigInt(a)) | (1n << BigInt(b));
      path.push([tiles[a]!.id, tiles[b]!.id]);
      const ok = dfs(left - 2);
      if (ok) return true;
      path.pop();
      key ^= (1n << BigInt(a)) | (1n << BigInt(b));
      occ.add(tiles[a]!.slot);
      occ.add(tiles[b]!.slot);
      removed[a] = removed[b] = false;
      if (aborted) return false;
    }
    dead.add(key);
    return false;
  };

  for (let run = 0, step = 5000; nodes < maxNodes; run++, step = Math.min(step * 2, 200_000)) {
    budget = Math.min(nodes + step, maxNodes);
    shuffled = run > 0;
    aborted = false;
    if (dfs(n)) return path;
    if (!aborted) return null;
  }
  return null;
}
