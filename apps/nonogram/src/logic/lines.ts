import { lineClue, type Clue, type Clues } from './clues';
import type { Mark } from './play';

const same = (a: Clue, b: Clue) => a.length === b.length && a.every((n, i) => n === b[i]);

/** Which rows and columns already match their clue (crosses count as empty). */
export function satisfiedLines(marks: readonly Mark[], clues: Clues, size: number): { rows: boolean[]; cols: boolean[] } {
  const at = (r: number, c: number) => (marks[r * size + c] === 1 ? 1 : 0);
  const line = (get: (i: number) => number) => lineClue(Array.from({ length: size }, (_, i) => get(i)));
  return {
    rows: clues.rows.map((clue, r) => same(line((c) => at(r, c)), clue)),
    cols: clues.cols.map((clue, c) => same(line((r) => at(r, c)), clue)),
  };
}
