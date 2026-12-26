/** The most one run can pay; the total is clamped here. */
export const MAX_SCORE = 5000;

/**
 * Points for one solved word: fewer tries pay more, and each word in a row raises the streak
 * multiplier by 0.1 up to x3; hard mode pays 25 % extra. `streak` is 1 for the first word.
 */
export function wordScore(input: { tries: number; streak: number; hard: boolean }): number {
  const streak = Math.min(3, 1 + 0.1 * (input.streak - 1));
  return Math.round(20 * (7 - input.tries) * streak * (input.hard ? 1.25 : 1));
}

export const clampTotal = (total: number): number => Math.min(MAX_SCORE, Math.max(0, total));
