import type { Size } from '../pictures/types';

export const BASE_POINTS: Record<Size, number> = { 10: 600, 15: 1500, 20: 3000 };
/** Solving in this many minutes or less earns the full base. */
export const PAR_MINUTES: Record<Size, number> = { 10: 3, 15: 8, 20: 15 };
export const MAX_SCORE = 3000;
export const MISTAKE_PENALTY = 50;
export const HINT_PENALTY = 100;

/**
 * base × clamp(par ÷ time, ¼, 1), minus 50 per mistake (counted only while the check was on) and 100 per
 * hint; never below 0. Only a solved picture is scored; Finish early is 0.
 */
export function nonogramScore(input: { size: Size; seconds: number; mistakes: number; hints: number }): number {
  const { size, seconds, mistakes, hints } = input;
  const factor = Math.min(1, Math.max(0.25, (PAR_MINUTES[size] * 60) / Math.max(seconds, 1)));
  return Math.max(0, Math.round(BASE_POINTS[size] * factor) - MISTAKE_PENALTY * mistakes - HINT_PENALTY * hints);
}
