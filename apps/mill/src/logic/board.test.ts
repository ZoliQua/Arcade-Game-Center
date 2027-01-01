import { describe, expect, it } from 'vitest';
import { ADJACENT, MILLS, opponent } from './board';

describe('board topology', () => {
  it('has 16 distinct mill lines of three points', () => {
    expect(MILLS).toHaveLength(16);
    expect(new Set(MILLS.map((m) => [...m].sort((a, b) => a - b).join(','))).size).toBe(16);
    for (const m of MILLS) expect(new Set(m).size).toBe(3);
  });

  it('has the four cross lines through the ring midpoints', () => {
    for (const line of [[1, 9, 17], [3, 11, 19], [5, 13, 21], [7, 15, 23]]) {
      expect(MILLS.some((m) => m.join() === line.join())).toBe(true);
    }
  });

  it('has symmetric adjacency with 32 edges', () => {
    let edges = 0;
    ADJACENT.forEach((list, p) => {
      for (const q of list) {
        expect(ADJACENT[q]).toContain(p);
        edges += 1;
      }
    });
    expect(ADJACENT).toHaveLength(24);
    expect(edges / 2).toBe(32);
  });

  it('gives corners 2 neighbours and midpoints 3 (outer/inner ring) or 4 (middle ring)', () => {
    expect(ADJACENT[0].slice().sort((a, b) => a - b)).toEqual([1, 7]);
    expect(ADJACENT[1].slice().sort((a, b) => a - b)).toEqual([0, 2, 9]);
    expect(ADJACENT[9].slice().sort((a, b) => a - b)).toEqual([1, 8, 10, 17]);
    expect(ADJACENT[17].slice().sort((a, b) => a - b)).toEqual([9, 16, 18]);
  });

  it('flips sides', () => {
    expect(opponent('light')).toBe('dark');
    expect(opponent('dark')).toBe('light');
  });
});
