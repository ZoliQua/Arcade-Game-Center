import { describe, expect, it } from 'vitest';
import { Occupancy, isFree, type Tile } from './board';
import { deal, dealWithOrder, findSolution, redeal } from './deal';
import { LAYOUTS, layoutById } from './layouts';
import { seededRng } from './rng';
import { FULL_SET, faceId, matches, type Face } from './tiles';

const wind = (dir: 'N' | 'E' | 'S' | 'W'): Face => ({ kind: 'wind', dir });
const t = (id: number, x: number, y: number, z: number, face: Face): Tile => ({ id, slot: { x, y, z }, face });

/** Replay a removal order; returns an error text or null when it clears the board legally. */
function replay(tiles: Tile[], order: [number, number][]): string | null {
  let left = tiles.slice();
  for (const [a, b] of order) {
    const ta = left.find((x) => x.id === a);
    const tb = left.find((x) => x.id === b);
    if (!ta || !tb || a === b) return `missing or equal tiles ${a},${b}`;
    if (!isFree(left, ta) || !isFree(left, tb)) return `step ${a},${b} not free`;
    if (!matches(ta.face, tb.face)) return `step ${a},${b} mismatch ${faceId(ta.face)} ${faceId(tb.face)}`;
    left = left.filter((x) => x.id !== a && x.id !== b);
  }
  return left.length === 0 ? null : `${left.length} tiles left`;
}

function sortedFaceIds(tiles: Tile[]): string[] {
  return tiles.map((x) => faceId(x.face)).sort();
}

describe('Occupancy', () => {
  it('agrees with isFree on a partly cleared turtle', () => {
    const layout = layoutById('turtle');
    const { tiles, order } = dealWithOrder(layout, 7);
    let left = tiles.slice();
    for (const [a, b] of order.slice(0, 20)) left = left.filter((x) => x.id !== a && x.id !== b);
    const occ = new Occupancy();
    for (const x of left) occ.add(x.slot);
    for (const x of left) expect(occ.isFree(x.slot)).toBe(isFree(left, x));
  });
});

describe('deal', () => {
  it('is deterministic for a seed and differs between seeds', () => {
    const layout = layoutById('bridge');
    expect(deal(layout, 5)).toEqual(deal(layout, 5));
    expect(deal(layout, 5)).not.toEqual(deal(layout, 6));
  });

  it('puts one tile on every slot with ids 0..n-1', () => {
    for (const l of LAYOUTS) {
      const tiles = deal(l, 1);
      expect(tiles.map((x) => x.id)).toEqual(l.slots.map((_, i) => i));
      expect(tiles.map((x) => x.slot)).toEqual(l.slots);
    }
  });

  it('uses only faces from the full set, never more copies than exist', () => {
    const pool = new Map<string, number>();
    for (const f of FULL_SET) pool.set(faceId(f), (pool.get(faceId(f)) ?? 0) + 1);
    for (const l of LAYOUTS) {
      const used = new Map<string, number>();
      for (const x of deal(l, 3)) used.set(faceId(x.face), (used.get(faceId(x.face)) ?? 0) + 1);
      for (const [id, n] of used) expect(n).toBeLessThanOrEqual(pool.get(id) ?? 0);
    }
    expect(deal(layoutById('turtle'), 3).map((x) => faceId(x.face)).sort()).toEqual(FULL_SET.map(faceId).sort());
  });

  // Review Focus: the deal is solvable for every seed of every layout (replay of the recorded order).
  for (const l of LAYOUTS) {
    it(`${l.id}: 200 seeds replay as a legal clearing order`, () => {
      for (let seed = 0; seed < 200; seed++) {
        const { tiles, order } = dealWithOrder(l, seed);
        expect(order).toHaveLength(l.slots.length / 2);
        const err = replay(tiles, order);
        if (err) throw new Error(`${l.id} seed ${seed}: ${err}`);
      }
    });
  }
});

describe('findSolution', () => {
  it('solves the small layouts', () => {
    for (const id of ['bridge', 'cross'] as const) {
      for (let seed = 0; seed < 5; seed++) {
        const tiles = deal(layoutById(id), seed);
        const sol = findSolution(tiles);
        expect(sol, `${id} ${seed}`).not.toBeNull();
        expect(replay(tiles, sol!)).toBeNull();
      }
    }
  });

  it('solves a few big-layout deals within a time cap', () => {
    const start = Date.now();
    for (const id of ['turtle', 'pyramid', 'fortress'] as const) {
      for (let seed = 0; seed < 3; seed++) {
        const tiles = deal(layoutById(id), seed);
        const sol = findSolution(tiles);
        expect(sol, `${id} ${seed}`).not.toBeNull();
        expect(replay(tiles, sol!)).toBeNull();
      }
    }
    expect(Date.now() - start).toBeLessThan(15000);
  });

  it('handles fixtures: empty, a free pair, a stacked pair, a stuck mismatch', () => {
    expect(findSolution([])).toEqual([]);
    expect(findSolution([t(0, 0, 0, 0, wind('N')), t(1, 4, 0, 0, wind('N'))])).toEqual([[0, 1]]);
    expect(findSolution([t(0, 0, 0, 0, wind('N')), t(1, 0, 0, 1, wind('N'))])).toBeNull();
    expect(findSolution([t(0, 0, 0, 0, wind('N')), t(1, 4, 0, 0, wind('E'))])).toBeNull();
  });

  it('finds the only order in a chain (middle tile must wait)', () => {
    // Four tiles in a row (x = 0, 2, 4, 8): N E N E. The two N and the two E match, but E at x = 2 is blocked on
    // both sides until the N beside it goes, so the N pair has to go first.
    const tiles = [t(0, 0, 0, 0, wind('N')), t(1, 2, 0, 0, wind('E')), t(2, 4, 0, 0, wind('N')), t(3, 8, 0, 0, wind('E'))];
    const sol = findSolution(tiles);
    expect(sol).not.toBeNull();
    expect(replay(tiles, sol!)).toBeNull();
  });
});

describe('redeal', () => {
  it('keeps ids, slots and the multiset of faces, and the result is solvable', () => {
    const layout = layoutById('cross');
    const { tiles, order } = dealWithOrder(layout, 11);
    let left = tiles.slice();
    for (const [a, b] of order.slice(0, 10)) left = left.filter((x) => x.id !== a && x.id !== b);
    const again = redeal(left, 99);
    expect(again.map((x) => x.id)).toEqual(left.map((x) => x.id));
    expect(again.map((x) => x.slot)).toEqual(left.map((x) => x.slot));
    expect(sortedFaceIds(again)).toEqual(sortedFaceIds(left));
    expect(again).not.toEqual(left);
    expect(findSolution(again)).not.toBeNull();
    expect(redeal(left, 99)).toEqual(again);
  });

  // Review Focus: the only remaining pair is stacked one on the other.
  it('makes a stacked two-tile remainder solvable by lowering the upper tile beside the lower one', () => {
    const stacked = [t(5, 6, 4, 0, wind('N')), t(9, 6, 4, 1, wind('N'))];
    expect(findSolution(stacked)).toBeNull();
    const out = redeal(stacked, 1);
    expect(out.map((x) => x.id)).toEqual([5, 9]);
    expect(matches(out[0]!.face, out[1]!.face)).toBe(true);
    expect(out[0]!.slot).toEqual({ x: 6, y: 4, z: 0 });
    expect(out[1]!.slot.z).toBe(0);
    const sol = findSolution(out);
    expect(sol).not.toBeNull();
    expect(replay(out, sol!)).toBeNull();
  });

  it('also rescues a stacked pair among other tiles, keeping the rest in place', () => {
    const tiles = [
      t(0, 0, 0, 0, wind('S')),
      t(1, 6, 0, 0, wind('S')),
      t(2, 12, 0, 0, wind('E')),
      t(3, 12, 0, 1, wind('E')),
    ];
    const out = redeal(tiles, 4);
    expect(out[0]!.slot).toEqual(tiles[0]!.slot);
    expect(out[1]!.slot).toEqual(tiles[1]!.slot);
    expect(sortedFaceIds(out)).toEqual(sortedFaceIds(tiles));
    expect(findSolution(out)).not.toBeNull();
  });

  it('keeps every slot when the shape is already clearable', () => {
    const tiles = [t(0, 0, 0, 0, wind('S')), t(1, 4, 0, 0, wind('S'))];
    const out = redeal(tiles, 2);
    expect(out.map((x) => x.slot)).toEqual(tiles.map((x) => x.slot));
    expect(findSolution(out)).not.toBeNull();
  });

  it('returns an empty list for an empty board and rejects an odd count', () => {
    expect(redeal([], 1)).toEqual([]);
    expect(() => redeal([t(0, 0, 0, 0, wind('N'))], 1)).toThrow();
  });

  it('survives many random mid-game positions of every layout', () => {
    for (const l of LAYOUTS) {
      for (let seed = 0; seed < 5; seed++) {
        const { tiles, order } = dealWithOrder(l, seed);
        let left = tiles.slice();
        for (const [a, b] of order.slice(0, order.length - 1 - seed)) left = left.filter((x) => x.id !== a && x.id !== b);
        const out = redeal(left, seed + 100);
        expect(sortedFaceIds(out)).toEqual(sortedFaceIds(left));
        expect(findSolution(out), `${l.id} ${seed}`).not.toBeNull();
      }
    }
  });
});

/** Every half-tile cell under a tile above the floor is covered by a tile on the layer below. */
function floating(tiles: readonly Tile[]): string | null {
  for (const x of tiles) {
    if (x.slot.z === 0) continue;
    for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      const px = x.slot.x + cx;
      const py = x.slot.y + cy;
      const under = tiles.some(
        (o) => o.slot.z === x.slot.z - 1 && px - o.slot.x >= 0 && px - o.slot.x <= 1 && py - o.slot.y >= 0 && py - o.slot.y <= 1,
      );
      if (!under) return `tile ${x.id} at ${JSON.stringify(x.slot)} floats over cell ${px},${py}`;
    }
  }
  return null;
}

describe('support', () => {
  it('every layout supports each raised tile', () => {
    for (const l of LAYOUTS) expect(floating(deal(l, 0)), l.id).toBeNull();
  });

  // Review Focus: lowering tiles on a shuffle never leaves one floating over an empty spot.
  it('random play with shuffles on every dead end never leaves a tile floating', () => {
    let moving = 0;
    for (const l of LAYOUTS) {
      for (let seed = 0; seed < 120; seed++) {
        const rng = seededRng(seed * 7919 + 1);
        let left = deal(l, seed);
        for (let round = 0; left.length > 0 && round < 40; round++) {
          for (;;) {
            const occ = new Occupancy();
            for (const x of left) occ.add(x.slot);
            const free = left.filter((x) => occ.isFree(x.slot));
            const pairs: [Tile, Tile][] = [];
            for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) if (matches(free[i]!.face, free[j]!.face)) pairs.push([free[i]!, free[j]!]);
            if (pairs.length === 0) break;
            const [a, b] = pairs[Math.floor(rng() * pairs.length)]!;
            left = left.filter((x) => x !== a && x !== b);
          }
          if (left.length === 0) break;
          const before = left.map((x) => x.slot);
          left = redeal(left, seed * 31 + round);
          if (left.some((x, i) => x.slot !== before[i] && JSON.stringify(x.slot) !== JSON.stringify(before[i]))) moving++;
          const err = floating(left);
          if (err) throw new Error(`${l.id} seed ${seed} round ${round}: ${err}`);
        }
      }
    }
    expect(moving).toBeGreaterThan(0);
  }, 60_000);
});
