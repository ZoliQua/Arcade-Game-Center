import { describe, expect, it } from 'vitest';
import { countGivens, parseGrid } from './grid';
import { countSolutions } from './solver';
import { grade } from './grader';
import { GIVENS } from './generator';
import hard from './bank/hard.json';
import expert from './bank/expert.json';

describe.each([
  ['hard', hard],
  ['expert', expert],
] as const)('%s bank', (difficulty, bank) => {
  it('has 200 distinct puzzles with their seeds', () => {
    expect(bank.difficulty).toBe(difficulty);
    expect(bank.puzzles).toHaveLength(200);
    expect(new Set(bank.puzzles.map((p) => p.puzzle)).size).toBe(200);
    for (const p of bank.puzzles) expect(Number.isInteger(p.seed)).toBe(true);
  });

  it('every puzzle is unique and within the givens range', () => {
    const [lo, hi] = GIVENS[difficulty];
    for (const p of bank.puzzles) {
      const g = parseGrid(p.puzzle);
      expect(countSolutions(g), p.puzzle).toBe(1);
      expect(countGivens(g)).toBeGreaterThanOrEqual(lo);
      expect(countGivens(g)).toBeLessThanOrEqual(hi);
    }
  });

  it('every puzzle grades as the file says', () => {
    for (const p of bank.puzzles) expect(grade(parseGrid(p.puzzle)), p.puzzle).toBe(difficulty);
  });
});
