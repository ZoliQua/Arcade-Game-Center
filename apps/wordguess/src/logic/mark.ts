export type Mark = 'right' | 'elsewhere' | 'absent';

/**
 * Marks each guessed unit. Right-place units are settled first; then, left to
 * right, a unit is `elsewhere` only while the answer still has an unmatched
 * copy of it — so one `a` in the answer marks at most one guessed `a`.
 * Units are compared whole, so Hungarian `sz` and `s` never match each other.
 */
export function markGuess(guess: string[], answer: string[]): Mark[] {
  const marks: Mark[] = guess.map(() => 'absent');
  const spare = new Map<string, number>();
  guess.forEach((unit, i) => {
    if (unit === answer[i]) marks[i] = 'right';
  });
  answer.forEach((unit, i) => {
    if (guess[i] !== unit) spare.set(unit, (spare.get(unit) ?? 0) + 1);
  });
  guess.forEach((unit, i) => {
    if (marks[i] === 'right') return;
    const left = spare.get(unit) ?? 0;
    if (left > 0) {
      marks[i] = 'elsewhere';
      spare.set(unit, left - 1);
    }
  });
  return marks;
}
