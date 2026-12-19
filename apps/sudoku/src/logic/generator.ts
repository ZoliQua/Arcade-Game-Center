import { parseGrid, type Difficulty, type Grid } from './grid';
import { gradeDetail } from './grader';
import { seededRng } from './rng';
import { countSolutions, solve } from './solver';
import hardBank from './bank/hard.json';
import expertBank from './bank/expert.json';

/** Inclusive givens range per difficulty (hard/expert: what `gen:bank` keeps). */
export const GIVENS: Record<Difficulty, readonly [number, number]> = {
  easy: [36, 46],
  medium: [30, 35],
  hard: [24, 32],
  expert: [24, 30],
};

export interface BankFile {
  difficulty: Difficulty;
  puzzles: { seed: number; puzzle: string }[];
}

const RANK: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2, expert: 3 };
const MAX_ATTEMPTS = 1000;

/** Cell groups removed together: the 40 pairs mirrored through the centre, then the centre. */
const MIRROR_GROUPS: number[][] = [...Array.from({ length: 40 }, (_, i) => [i, 80 - i]), [40]];

function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Random full grid, then mirrored removal while the puzzle stays unique and no harder than
 * asked, until it grades exactly as asked with a givens count inside the range.
 */
function generateLive(seed: number, difficulty: 'easy' | 'medium'): { puzzle: Grid; solution: Grid } {
  const rng = seededRng(seed);
  const [lo, hi] = GIVENS[difficulty];
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const solution = solve(new Array(81).fill(0), rng)!;
    const puzzle = [...solution];
    const target = lo + Math.floor(rng() * (hi - lo + 1));
    let givens = 81;
    let level: Difficulty = 'easy';
    for (const group of shuffled(MIRROR_GROUPS, rng)) {
      if (givens - group.length < lo) continue;
      for (const c of group) puzzle[c] = 0;
      const next = countSolutions(puzzle, 2) === 1 ? gradeDetail(puzzle).level : null;
      if (next === null || RANK[next] > RANK[difficulty]) {
        for (const c of group) puzzle[c] = solution[c];
        continue;
      }
      givens -= group.length;
      level = next;
      if (level === difficulty && givens <= target) break;
    }
    if (level === difficulty && givens <= hi) return { puzzle, solution };
  }
  throw new Error(`No ${difficulty} sudoku for seed ${seed}`);
}

const BANKS: Record<'hard' | 'expert', BankFile> = {
  hard: hardBank as BankFile,
  expert: expertBank as BankFile,
};
const solved = new Map<string, Grid>();

function fromBank(seed: number, difficulty: 'hard' | 'expert'): { puzzle: Grid; solution: Grid } {
  const list = BANKS[difficulty].puzzles;
  const n = list.length;
  const s = Number.isFinite(seed) ? Math.trunc(seed) : 0;
  const text = list[((s % n) + n) % n].puzzle;
  let solution = solved.get(text);
  if (!solution) {
    solution = solve(parseGrid(text))!;
    solved.set(text, solution);
  }
  return { puzzle: parseGrid(text), solution: [...solution] };
}

/** A uniquely solvable puzzle of that difficulty; the same seed always gives the same one. */
export function generate(seed: number, difficulty: Difficulty): { puzzle: Grid; solution: Grid } {
  if (difficulty === 'easy' || difficulty === 'medium') return generateLive(seed, difficulty);
  return fromBank(seed, difficulty);
}

