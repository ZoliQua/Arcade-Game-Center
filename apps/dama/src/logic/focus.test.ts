import { describe, expect, it } from 'vitest';
import { moveFocus } from './focus';
import { fromRC, toRC } from './board';

const at = (r: number, c: number) => fromRC(8, r, c)!;

describe('moveFocus', () => {
  it('moves along the row two columns at a time and stops at the edges', () => {
    expect(toRC(8, moveFocus(8, at(4, 3), 'right'))).toEqual({ r: 4, c: 5 });
    expect(toRC(8, moveFocus(8, at(4, 3), 'left'))).toEqual({ r: 4, c: 1 });
    expect(moveFocus(8, at(4, 1), 'left')).toBe(at(4, 1));
    expect(moveFocus(8, at(4, 7), 'right')).toBe(at(4, 7));
  });
  it('moves up and down one row, staying near the same column', () => {
    for (const dir of ['up', 'down'] as const) {
      const from = toRC(8, at(4, 3));
      const to = toRC(8, moveFocus(8, at(4, 3), dir));
      expect(to.r).toBe(from.r + (dir === 'up' ? -1 : 1));
      expect(Math.abs(to.c - from.c)).toBe(1);
    }
    expect(moveFocus(8, at(0, 1), 'up')).toBe(at(0, 1));
    expect(moveFocus(8, at(7, 0), 'down')).toBe(at(7, 0));
  });
  it('up then down (and down then up) returns to the starting square, on both board sizes', () => {
    for (const size of [8, 10]) {
      for (let sq = 0; sq < (size * size) / 2; sq++) {
        const { r } = toRC(size, sq);
        if (r > 0) expect(moveFocus(size, moveFocus(size, sq, 'up'), 'down')).toBe(sq);
        if (r < size - 1) expect(moveFocus(size, moveFocus(size, sq, 'down'), 'up')).toBe(sq);
      }
    }
  });
  it('walking straight up or down zigzags in place instead of drifting sideways', () => {
    let sq = at(7, 2);
    const cols = new Set<number>();
    for (let i = 0; i < 7; i++) {
      sq = moveFocus(8, sq, 'up');
      cols.add(toRC(8, sq).c);
    }
    expect(toRC(8, sq).r).toBe(0);
    expect([...cols].every((c) => c === 2 || c === 3)).toBe(true);
  });
});
