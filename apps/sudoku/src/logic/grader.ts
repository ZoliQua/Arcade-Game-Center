import type { Difficulty, Grid } from './grid';
import { countSolutions } from './solver';
import { TECHNIQUES, TECHNIQUE_LEVEL, applyStep, createCandidates, type TechniqueId } from './techniques';

export interface GradeDetail {
  /** Hardest level used; 'expert' when the techniques up to X-wing cannot finish. */
  level: Difficulty;
  /** True when the techniques alone filled the grid. */
  solved: boolean;
  /** How many steps each technique made. */
  used: Partial<Record<TechniqueId, number>>;
  levelOf: typeof TECHNIQUE_LEVEL;
}

const RANK: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2, expert: 3 };

/**
 * Solves by technique, always taking the easiest one that makes progress and starting over
 * after each step. Does not check uniqueness (see `grade`).
 */
export function gradeDetail(puzzle: Grid): GradeDetail {
  const s = createCandidates(puzzle);
  const used: Partial<Record<TechniqueId, number>> = {};
  let level: Difficulty = 'easy';
  for (;;) {
    let progressed = false;
    for (const t of TECHNIQUES) {
      const step = t.find(s);
      if (!step) continue;
      applyStep(s, step);
      used[t.id] = (used[t.id] ?? 0) + 1;
      if (RANK[t.level] > RANK[level]) level = t.level;
      progressed = true;
      break;
    }
    if (!progressed) break;
  }
  const solved = s.values.every((v) => v !== 0);
  return { level: solved ? level : 'expert', solved, used, levelOf: TECHNIQUE_LEVEL };
}

/** The hardest technique a human solver needs, or null when the puzzle is not uniquely solvable. */
export function grade(puzzle: Grid): Difficulty | null {
  if (countSolutions(puzzle, 2) !== 1) return null;
  return gradeDetail(puzzle).level;
}
