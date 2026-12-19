import { describe, expect, it } from 'vitest';
import { cluesOf } from './clues';
import { lineSolve, solveLine } from './lineSolver';

const toBits = (rows: string[]) => rows.map((r) => [...r].map((c) => (c === '#' ? 1 : 0)));

describe('solveLine', () => {
  it('fills the overlap of all placements', () => {
    // clue [3] in 5 cells: the middle cell is always filled
    expect(solveLine([3], [-1, -1, -1, -1, -1])).toEqual([-1, -1, 1, -1, -1]);
    expect(solveLine([2, 2], [-1, -1, -1, -1, -1])).toEqual([1, 1, 0, 1, 1]);
  });

  it('marks a [0] line all empty', () => {
    expect(solveLine([0], [-1, -1, -1, -1])).toEqual([0, 0, 0, 0]);
  });

  it('uses known cells', () => {
    expect(solveLine([1], [-1, -1, 1, -1])).toEqual([0, 0, 1, 0]);
    expect(solveLine([2], [1, -1, -1, -1, -1])).toEqual([1, 1, 0, 0, 0]);
  });

  it('returns null on a contradiction', () => {
    expect(solveLine([3], [-1, 0, -1, -1])).toBeNull();
    expect(solveLine([0], [-1, 1])).toBeNull();
    expect(solveLine([1, 1], [-1, -1])).toBeNull();
  });
});

describe('lineSolve', () => {
  it('solves a known puzzle', () => {
    const rows = ['.###.', '##.##', '#####', '#...#', '.#.#.'];
    expect(lineSolve(cluesOf(rows), 5)).toEqual(toBits(rows));
  });

  it('solves a known 10×10 puzzle', () => {
    const rows = [
      '.##....##.',
      '####..####',
      '##########',
      '##########',
      '##########',
      '.########.',
      '..######..',
      '...####...',
      '....##....',
      '..........',
    ];
    expect(lineSolve(cluesOf(rows), 10)).toEqual(toBits(rows));
  });

  it('returns null for an ambiguous puzzle', () => {
    // a diagonal 2×2: both diagonals fit the clues [1],[1] / [1],[1]
    expect(lineSolve(cluesOf(['#.', '.#']), 2)).toBeNull();
    expect(lineSolve(cluesOf(['#...', '..#.', '....', '....']), 4)).toBeNull();
  });

  it('returns null for contradictory clues', () => {
    expect(lineSolve({ rows: [[2], [0]], cols: [[0], [0]] }, 2)).toBeNull();
  });

  it('handles empty and full grids', () => {
    expect(lineSolve(cluesOf(['...', '...', '...']), 3)).toEqual(toBits(['...', '...', '...']));
    expect(lineSolve(cluesOf(['###', '###', '###']), 3)).toEqual(toBits(['###', '###', '###']));
  });
});
