import { markGuess, type Mark } from './mark';

/** Candidates whose letters are scored per pick; a long list is sampled so a pick stays cheap. */
export const SAMPLE_SIZE = 300;

const cache = new WeakMap<Set<string>, string[][]>();

/** The accepted words as letter units, parsed once per set. */
export function wordsFrom(accepted: Set<string>): string[][] {
  let words = cache.get(accepted);
  if (!words) {
    words = Array.from(accepted, (key) => key.split('|'));
    cache.set(accepted, words);
  }
  return words;
}

const sameMarks = (a: Mark[], b: Mark[]): boolean => a.every((m, i) => m === b[i]);

/** Whether `candidate` could be the answer of a round in which `guess` earned `marks`. */
export const consistent = (candidate: string[], guess: string[], marks: Mark[]): boolean => sameMarks(markGuess(guess, candidate), marks);

/** The candidates still possible after one more guess (the list is narrowed one guess at a time). */
export const narrow = (candidates: string[][], guess: string[], marks: Mark[]): string[][] => candidates.filter((c) => consistent(c, guess, marks));

/**
 * The next guess: among the candidates (all consistent with every mark so far) the one covering the most untried
 * letters, weighting a letter by how many sampled candidates contain it.
 */
export function pickGuess(candidates: string[][], tried: ReadonlySet<string>, rng: () => number): string[] {
  if (candidates.length <= 1) return candidates[0] ?? [];
  const sample =
    candidates.length <= SAMPLE_SIZE ? candidates : Array.from({ length: SAMPLE_SIZE }, () => candidates[Math.floor(rng() * candidates.length)]!);
  const frequency = new Map<string, number>();
  for (const word of sample) for (const unit of new Set(word)) frequency.set(unit, (frequency.get(unit) ?? 0) + 1);
  let best = sample[0]!;
  let bestScore = -1;
  for (const word of sample) {
    let score = 0;
    for (const unit of new Set(word)) if (!tried.has(unit)) score += frequency.get(unit) ?? 0;
    if (score > bestScore) {
      best = word;
      bestScore = score;
    }
  }
  return best;
}
