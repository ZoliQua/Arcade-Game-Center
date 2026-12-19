import { describe, expect, it } from 'vitest';
import { cluesOf } from './clues';
import type { Mark } from './play';
import { HEART, SOLUTION } from '../test/fixture';
import { satisfiedLines } from './lines';

const clues = cluesOf(HEART.rows);

describe('satisfiedLines', () => {
  it('an empty board satisfies only the empty lines (clue 0)', () => {
    const { rows, cols } = satisfiedLines(new Array<Mark>(100).fill(0), clues, 10);
    expect(rows.map(Number)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
    expect(cols.some(Boolean)).toBe(false);
  });
  it('the solution satisfies every line; crosses count as empty', () => {
    const marks = SOLUTION.map((v) => (v === 1 ? 1 : 2)) as Mark[];
    const { rows, cols } = satisfiedLines(marks, clues, 10);
    expect([...rows, ...cols].every(Boolean)).toBe(true);
  });
  it('a line with the right numbers in a different place is satisfied; a wrong one is not', () => {
    const marks = new Array<Mark>(100).fill(0);
    marks[0] = 1;
    marks[1] = 1;
    marks[5] = 1;
    marks[6] = 1; // row 0 clue is 2 2
    const { rows } = satisfiedLines(marks, clues, 10);
    expect(rows[0]).toBe(true);
    marks[9] = 1;
    expect(satisfiedLines(marks, clues, 10).rows[0]).toBe(false);
  });
});
