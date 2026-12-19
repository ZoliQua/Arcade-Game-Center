import { describe, expect, it } from 'vitest';
import { BASE_POINTS, MAX_SCORE, PAR_MINUTES, sudokuScore } from './scoring';

describe('sudokuScore', () => {
  it('has the base and par table', () => {
    expect(BASE_POINTS).toEqual({ easy: 500, medium: 1000, hard: 2000, expert: 4000 });
    expect(PAR_MINUTES).toEqual({ easy: 8, medium: 15, hard: 25, expert: 40 });
    expect(MAX_SCORE).toBe(4000);
  });

  it('pays the full base at or under par', () => {
    expect(sudokuScore({ difficulty: 'expert', seconds: 40 * 60, mistakes: 0, hints: 0 })).toBe(4000);
    expect(sudokuScore({ difficulty: 'expert', seconds: 10, mistakes: 0, hints: 0 })).toBe(4000);
    expect(sudokuScore({ difficulty: 'easy', seconds: 0, mistakes: 0, hints: 0 })).toBe(500);
  });

  it('scales down with time, never below a quarter of the base', () => {
    expect(sudokuScore({ difficulty: 'easy', seconds: 16 * 60, mistakes: 0, hints: 0 })).toBe(250);
    expect(sudokuScore({ difficulty: 'easy', seconds: 600 * 60, mistakes: 0, hints: 0 })).toBe(125);
  });

  it('subtracts 100 per mistake and 150 per hint', () => {
    const clean = sudokuScore({ difficulty: 'medium', seconds: 15 * 60, mistakes: 0, hints: 0 });
    expect(clean - sudokuScore({ difficulty: 'medium', seconds: 15 * 60, mistakes: 3, hints: 1 })).toBe(450);
  });

  it('never goes below 0', () => {
    expect(sudokuScore({ difficulty: 'easy', seconds: 8 * 60, mistakes: 50, hints: 9 })).toBe(0);
  });
});
