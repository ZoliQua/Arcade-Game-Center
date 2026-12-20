import { describe, expect, it } from 'vitest';
import { countGivens, isSolvedGrid, type Difficulty } from './grid';
import { countSolutions } from './solver';
import { grade } from './grader';
import { GIVENS, generate } from './generator';

const SEEDS = Array.from({ length: 20 }, (_, i) => 1000 + i * 7919);

function checkPair(puzzle: number[], solution: number[]) {
  expect(isSolvedGrid(solution)).toBe(true);
  puzzle.forEach((v, i) => v && expect(solution[i]).toBe(v));
  // 180° rotational symmetry of the givens
  puzzle.forEach((v, i) => expect(v === 0).toBe(puzzle[80 - i] === 0));
}

describe.each<Difficulty>(['easy', 'medium'])('generate %s (live)', (difficulty) => {
  it('is unique, graded as asked and within the givens range over 20 seeds', () => {
    const [lo, hi] = GIVENS[difficulty];
    for (const seed of SEEDS) {
      const { puzzle, solution } = generate(seed, difficulty);
      expect(countSolutions(puzzle), `seed ${seed}`).toBe(1);
      expect(grade(puzzle), `seed ${seed}`).toBe(difficulty);
      const n = countGivens(puzzle);
      expect(n).toBeGreaterThanOrEqual(lo);
      expect(n).toBeLessThanOrEqual(hi);
      checkPair(puzzle, solution);
    }
  });

  it('gives the same puzzle for the same seed', () => {
    expect(generate(12345, difficulty)).toEqual(generate(12345, difficulty));
    expect(generate(12345, difficulty).puzzle).not.toEqual(generate(54321, difficulty).puzzle);
  });

  it('stays within 1000 ms per puzzle', () => {
    for (const seed of SEEDS.slice(0, 10)) {
      const t = performance.now();
      generate(seed + 1, difficulty);
      expect(performance.now() - t, `seed ${seed + 1}`).toBeLessThan(1000);
    }
  });
});

describe.each<Difficulty>(['hard', 'expert'])('generate %s (bank)', (difficulty) => {
  it('picks a unique puzzle of that grade with its solution', () => {
    for (const seed of [0, 1, 199, 200, 777, -3, 2 ** 31 + 5]) {
      const { puzzle, solution } = generate(seed, difficulty);
      expect(countSolutions(puzzle)).toBe(1);
      expect(grade(puzzle)).toBe(difficulty);
      checkPair(puzzle, solution);
    }
  });

  it('gives the same puzzle for the same seed, cycling through the bank', () => {
    expect(generate(5, difficulty)).toEqual(generate(5, difficulty));
    expect(generate(5, difficulty)).toEqual(generate(205, difficulty));
    expect(generate(5, difficulty).puzzle).not.toEqual(generate(6, difficulty).puzzle);
  });

  it('does not hand out a shared array', () => {
    const a = generate(9, difficulty);
    a.puzzle[0] = 9;
    a.solution[0] = 0;
    const b = generate(9, difficulty);
    expect(b.solution[0]).not.toBe(0);
  });
});
