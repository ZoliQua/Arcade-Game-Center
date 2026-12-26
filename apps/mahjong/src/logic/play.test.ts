import { describe, expect, it } from 'vitest';
import { findSolution } from './deal';
import { layoutById } from './layouts';
import { cleared, freeIds, hint, movesLeft, newPlay, remaining, select, shuffle, undo, withHint, HISTORY_CAP, type PlayState } from './play';
import { faceId, matches } from './tiles';
import type { Tile } from './board';

const faceIds = (tiles: readonly Tile[]) => tiles.map((t) => faceId(t.face)).sort();
const tile = (id: number, x: number, z: number, face: Tile['face'], y = 0): Tile => ({ id, slot: { x, y, z }, face });
const wind = (dir: 'N' | 'E' | 'S' | 'W') => ({ kind: 'wind' as const, dir });
const withTiles = (tiles: Tile[]): PlayState => ({ ...newPlay('cross', 1), tiles, removed: [] });

/** A free matching pair of a fresh deal. */
function freePair(s: PlayState): [number, number] {
  const p = hint(s);
  if (!p) throw new Error('no pair');
  return p;
}

describe('play state', () => {
  it('starts with every tile on the board and nothing selected', () => {
    const s = newPlay('turtle', 7);
    expect(s.tiles).toHaveLength(144);
    expect(s).toMatchObject({ layoutId: 'turtle', seed: 7, removed: [], selected: null, pairs: 0, hints: 0, shuffles: 0, history: [] });
    expect(remaining(s)).toHaveLength(144);
    expect(cleared(s)).toBe(false);
  });

  it('selecting a blocked tile does nothing', () => {
    const s = newPlay('turtle', 3);
    const free = freeIds(s);
    const blocked = s.tiles.find((t) => !free.has(t.id))!;
    expect(select(s, blocked.id)).toBe(s);
  });

  it('selecting an unknown or removed tile does nothing', () => {
    const s = newPlay('cross', 3);
    const [a, b] = freePair(s);
    const done = select(select(s, a), b);
    expect(select(done, a)).toBe(done);
    expect(select(s, 9999)).toBe(s);
  });

  it('a free tile gets selected; a second tap on it deselects', () => {
    const s = newPlay('cross', 3);
    const [a] = freePair(s);
    const one = select(s, a);
    expect(one.selected).toBe(a);
    expect(select(one, a).selected).toBeNull();
  });

  it('two free matching tiles are removed as a pair', () => {
    const s = newPlay('cross', 3);
    const [a, b] = freePair(s);
    const done = select(select(s, a), b);
    expect(done.removed).toEqual([a, b]);
    expect(done.pairs).toBe(1);
    expect(done.selected).toBeNull();
    expect(done.history).toEqual([[a, b]]);
    expect(remaining(done)).toHaveLength(s.tiles.length - 2);
  });

  it('a free tile that does not match moves the selection', () => {
    const tiles = [tile(0, 0, 0, wind('N')), tile(1, 4, 0, wind('E')), tile(2, 8, 0, wind('N')), tile(3, 12, 0, wind('E'))];
    const s = select(select(withTiles(tiles), 0), 1);
    expect(s.selected).toBe(1);
    expect(s.removed).toEqual([]);
  });

  it('flowers match any flower and seasons any season', () => {
    const tiles = [tile(0, 0, 0, { kind: 'flower', n: 1 }), tile(1, 4, 0, { kind: 'flower', n: 3 }), tile(2, 8, 0, { kind: 'season', n: 1 }), tile(3, 12, 0, { kind: 'season', n: 2 })];
    let s = select(select(withTiles(tiles), 0), 1);
    expect(s.removed).toEqual([0, 1]);
    s = select(select(s, 2), 3);
    expect(cleared(s)).toBe(true);
  });

  it('a tile that becomes free after a pair leaves can then be taken', () => {
    // 1 is blocked both sides until tile 0 leaves.
    const tiles = [tile(0, 0, 0, wind('N')), tile(1, 2, 0, wind('E')), tile(2, 4, 0, wind('N')), tile(3, 8, 0, wind('E'))];
    let s = withTiles(tiles);
    expect(freeIds(s).has(1)).toBe(false);
    s = select(select(s, 0), 2);
    expect(freeIds(s).has(1)).toBe(true);
    s = select(select(s, 1), 3);
    expect(cleared(s)).toBe(true);
  });

  it('undo puts the last pair back, clears the selection and the pair count', () => {
    const s = newPlay('cross', 4);
    const [a, b] = freePair(s);
    const done = select(select(s, a), b);
    const [c] = freePair(done);
    const picked = select(done, c);
    const back = undo(picked);
    expect(back.removed).toEqual([]);
    expect(back.pairs).toBe(0);
    expect(back.selected).toBeNull();
    expect(back.history).toEqual([]);
    expect(remaining(back)).toHaveLength(s.tiles.length);
    expect(freeIds(back).has(a)).toBe(true);
  });

  it('undo with nothing to undo returns the same state', () => {
    const s = newPlay('cross', 4);
    expect(undo(s)).toBe(s);
  });

  it('the undo history keeps at most the last 200 steps', () => {
    let s = newPlay('turtle', 9);
    const sol = findSolution(s.tiles)!;
    for (const [a, b] of sol) s = select(select(s, a), b);
    expect(cleared(s)).toBe(true);
    expect(s.pairs).toBe(72);
    expect(HISTORY_CAP).toBe(200);
    // 72 steps stay below the cap; force the cap with a longer synthetic history.
    const long = { ...s, history: Array.from({ length: 250 }, (_, i) => [i, i + 1]) };
    expect(undo(long).history).toHaveLength(249);
    const fresh = newPlay('cross', 2);
    const [a, b] = freePair(fresh);
    const capped = select(select({ ...fresh, history: Array.from({ length: HISTORY_CAP }, () => [0, 0]) }, a), b);
    expect(capped.history).toHaveLength(HISTORY_CAP);
    expect(capped.history[HISTORY_CAP - 1]).toEqual([a, b]);
  });

  it('the hint is a free matching pair, or null when none is left', () => {
    const s = newPlay('turtle', 5);
    const [a, b] = freePair(s);
    const free = freeIds(s);
    expect(free.has(a) && free.has(b)).toBe(true);
    expect(a).not.toBe(b);
    expect(matches(s.tiles[a]!.face, s.tiles[b]!.face)).toBe(true);
    const stuck = withTiles([tile(0, 0, 0, wind('N')), tile(1, 4, 0, wind('E'))]);
    expect(hint(stuck)).toBeNull();
  });

  it('withHint charges one hint, and none when there is no pair', () => {
    const s = newPlay('cross', 5);
    expect(withHint(s).hints).toBe(1);
    const stuck = withTiles([tile(0, 0, 0, wind('N')), tile(1, 4, 0, wind('E'))]);
    expect(withHint(stuck)).toBe(stuck);
  });

  it('movesLeft counts the free matching pairs (four free tiles of one kind make six)', () => {
    const four = withTiles([0, 4, 8, 12].map((x, i) => tile(i, x, 0, wind('N'))));
    expect(movesLeft(four)).toBe(6);
    const mixed = withTiles([tile(0, 0, 0, wind('N')), tile(1, 4, 0, wind('N')), tile(2, 8, 0, { kind: 'flower', n: 1 }), tile(3, 12, 0, { kind: 'flower', n: 2 })]);
    expect(movesLeft(mixed)).toBe(2);
    expect(movesLeft(withTiles([tile(0, 0, 0, wind('N')), tile(1, 4, 0, wind('E'))]))).toBe(0);
  });

  it('shuffle keeps the faces, clears history and selection, costs a shuffle and stays solvable', () => {
    let s = newPlay('cross', 8);
    const [a, b] = freePair(s);
    s = select(select(s, a), b);
    const [c] = freePair(s);
    s = select(s, c);
    const before = remaining(s);
    const after = shuffle(s, 1234);
    expect(after.history).toEqual([]);
    expect(after.selected).toBeNull();
    expect(after.shuffles).toBe(1);
    expect(after.pairs).toBe(s.pairs);
    expect(after.removed).toEqual(s.removed);
    expect(faceIds(remaining(after))).toEqual(faceIds(before));
    expect(findSolution(remaining(after))).not.toBeNull();
  });

  it('shuffling when the only pair left is stacked leaves a position that can be cleared', () => {
    const stacked = withTiles([tile(0, 0, 0, wind('N')), tile(1, 0, 1, wind('N'))]);
    expect(movesLeft(stacked)).toBe(0);
    const after = shuffle(stacked, 5);
    expect(movesLeft(after)).toBeGreaterThan(0);
    const [a, b] = hint(after)!;
    expect(cleared(select(select(after, a), b))).toBe(true);
  });

  it('the shuffled tiles keep the slots the board must render from', () => {
    let s = withTiles([tile(0, 0, 0, wind('N')), tile(1, 0, 1, wind('N')), tile(2, 8, 0, wind('E')), tile(3, 12, 0, wind('E'))]);
    s = select(select(s, 2), 3);
    const after = shuffle(s, 2);
    // Remaining tiles may sit on new slots; removed ones keep theirs.
    expect(after.tiles.map((t) => t.id)).toEqual(s.tiles.map((t) => t.id));
    expect(after.tiles.find((t) => t.id === 2)!.slot).toEqual(s.tiles.find((t) => t.id === 2)!.slot);
  });

  it('a whole deal can be cleared through select()', () => {
    for (const id of ['bridge', 'cross'] as const) {
      let s = newPlay(id, 21);
      for (const [a, b] of findSolution(s.tiles)!) s = select(select(s, a), b);
      expect(cleared(s)).toBe(true);
      expect(s.pairs).toBe(layoutById(id).slots.length / 2);
      expect(movesLeft(s)).toBe(0);
    }
  });
});
