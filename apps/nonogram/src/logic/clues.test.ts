import { describe, expect, it } from 'vitest';
import { cluesOf, lineClue } from './clues';

describe('cluesOf', () => {
  it('reads the run lengths of a known 5×5', () => {
    const rows = ['#.#.#', '#####', '.....', '##.##', '..#..'];
    expect(cluesOf(rows)).toEqual({
      rows: [[1, 1, 1], [5], [0], [2, 2], [1]],
      cols: [[2, 1], [1, 1], [2, 1], [1, 1], [2, 1]],
    });
  });

  it('gives [0] for an empty line and the full length for a full one', () => {
    expect(lineClue([0, 0, 0, 0])).toEqual([0]);
    expect(lineClue([1, 1, 1, 1])).toEqual([4]);
    expect(lineClue([1, 0, 0, 1, 1])).toEqual([1, 2]);
  });

  it('handles a non-square grid', () => {
    expect(cluesOf(['##.', '.##'])).toEqual({ rows: [[2], [2]], cols: [[1], [2], [1]] });
  });
});
