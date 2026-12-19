import type { Difficulty } from './grid';

export const BASE_POINTS: Record<Difficulty, number> = { easy: 500, medium: 1000, hard: 2000, expert: 4000 };
/** Solving in this many minutes or less earns the full base. */
export const PAR_MINUTES: Record<Difficulty, number> = { easy: 8, medium: 15, hard: 25, expert: 40 };
export const MAX_SCORE = 4000;
export const MISTAKE_PENALTY = 100;
export const HINT_PENALTY = 150;

/**
 * base × clamp(par ÷ time, ¼, 1), minus 100 per mistake (counted only while the mistake check was on)
 * and 150 per hint; never below 0. Only a solved puzzle is scored; Finish early is 0.
 */
export function sudokuScore(input: { difficulty: Difficulty; seconds: number; mistakes: number; hints: number }): number {
  const { difficulty, seconds, mistakes, hints } = input;
  const factor = Math.min(1, Math.max(0.25, (PAR_MINUTES[difficulty] * 60) / Math.max(seconds, 1)));
  return Math.max(0, Math.round(BASE_POINTS[difficulty] * factor) - MISTAKE_PENALTY * mistakes - HINT_PENALTY * hints);
}
