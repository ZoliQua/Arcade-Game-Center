import { describe, expect, it } from 'vitest';
import { diagonals, fromRC, initialBoard, toRC } from './board';
import type { Board, Side } from './types';

const count = (b: Board, side: Side) => b.squares.filter((p) => p?.side === side).length;

describe('initialBoard', () => {
  it('8x8: 32 squares, 12 + 12 men, 8 empty, no kings', () => {
    const b = initialBoard('hu8');
    expect(b.size).toBe(8);
    expect(b.squares).toHaveLength(32);
    expect(count(b, 'white')).toBe(12);
    expect(count(b, 'black')).toBe(12);
    expect(b.squares.filter((p) => p === null)).toHaveLength(8);
    expect(b.squares.some((p) => p?.king)).toBe(false);
  });

  it('10x10: 50 squares, 20 + 20 men, 10 empty', () => {
    const b = initialBoard('intl10');
    expect(b.size).toBe(10);
    expect(b.squares).toHaveLength(50);
    expect(count(b, 'white')).toBe(20);
    expect(count(b, 'black')).toBe(20);
    expect(b.squares.filter((p) => p === null)).toHaveLength(10);
  });

  it('puts black on the top rows and white on the bottom rows', () => {
    for (const v of ['hu8', 'intl10'] as const) {
      const b = initialBoard(v);
      b.squares.forEach((p, sq) => {
        if (!p) return;
        const { r } = toRC(b.size, sq);
        expect(p.side).toBe(r < b.size / 2 ? 'black' : 'white');
      });
    }
  });
});

describe('coordinates', () => {
  it('numbers dark squares row by row from the top-left', () => {
    expect(fromRC(8, 0, 1)).toBe(0);
    expect(fromRC(8, 0, 0)).toBeNull();
    expect(fromRC(8, 1, 0)).toBe(4);
    expect(fromRC(8, 7, 6)).toBe(31);
    expect(fromRC(10, 9, 8)).toBe(49);
    expect(fromRC(8, -1, 1)).toBeNull();
    expect(fromRC(8, 0, 8)).toBeNull();
  });

  it('round-trips toRC/fromRC for every square', () => {
    for (const size of [8, 10] as const) {
      for (let sq = 0; sq < (size * size) / 2; sq++) {
        const { r, c } = toRC(size, sq);
        expect((r + c) % 2).toBe(1);
        expect(fromRC(size, r, c)).toBe(sq);
      }
    }
  });
});

describe('diagonals', () => {
  it('edge squares lose rays; only the dark corner square has exactly one', () => {
    // square 0 is (0,1) on the top edge: both upward rays are empty, the two downward ones are not
    const rays = diagonals(8, 0);
    expect(rays).toHaveLength(4);
    expect(rays.filter((r) => r.length > 0)).toHaveLength(2);
    const corner = fromRC(8, 7, 0)!; // bottom-left dark corner
    expect(diagonals(8, corner).filter((r) => r.length > 0)).toHaveLength(1);
  });

  it('a centre square has four non-empty rays, nearest first', () => {
    const sq = fromRC(8, 3, 4)!;
    const rays = diagonals(8, sq);
    expect(rays.every((r) => r.length > 0)).toBe(true);
    const down = rays.find((r) => toRC(8, r[0]!).r === 4 && toRC(8, r[0]!).c === 5)!;
    expect(down.map((s) => toRC(8, s).r)).toEqual([4, 5, 6]);
  });

  it('rays stay on the board and step diagonally', () => {
    for (const size of [8, 10] as const) {
      for (let sq = 0; sq < (size * size) / 2; sq++) {
        const from = toRC(size, sq);
        for (const ray of diagonals(size, sq)) {
          ray.forEach((s, i) => {
            expect(s).toBeGreaterThanOrEqual(0);
            expect(s).toBeLessThan((size * size) / 2);
            const { r, c } = toRC(size, s);
            expect(Math.abs(r - from.r)).toBe(i + 1);
            expect(Math.abs(c - from.c)).toBe(i + 1);
          });
        }
      }
    }
  });
});
