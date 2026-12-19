import { describe, expect, it } from 'vitest';
import { parseGrid } from './grid';
import { grade, gradeDetail } from './grader';
import { TECHNIQUE_FIXTURES } from '../test/techniqueFixtures';

const EASY = '530070000600195000098000060800060003400803001700020006060000280000419005000080079';
const SOLUTION = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
const ESCARGOT = '100007090030020008009600500005300900010080002600004000300000010040000007007000300';

describe('grade', () => {
  it('grades a singles-only puzzle easy', () => {
    expect(grade(parseGrid(EASY))).toBe('easy');
    expect(grade(parseGrid(SOLUTION))).toBe('easy');
  });

  it('grades a puzzle beyond X-wing expert', () => {
    expect(grade(parseGrid(ESCARGOT))).toBe('expert');
    expect(gradeDetail(parseGrid(ESCARGOT)).solved).toBe(false);
  });

  it('returns null when not uniquely solvable', () => {
    expect(grade(new Array(81).fill(0))).toBeNull();
    const bad = parseGrid(EASY);
    bad[2] = 5;
    expect(grade(bad)).toBeNull();
  });

  it('is the hardest technique needed: the fixture puzzles grade at least their technique level', () => {
    const rank = { easy: 0, medium: 1, hard: 2, expert: 3 } as const;
    for (const [id, fx] of Object.entries(TECHNIQUE_FIXTURES)) {
      const d = gradeDetail(parseGrid(fx.puzzle));
      const g = grade(parseGrid(fx.puzzle))!;
      expect(g, id).not.toBeNull();
      if (d.solved) {
        const hardest = Math.max(0, ...Object.keys(d.used).map((t) => rank[d.levelOf[t as keyof typeof d.levelOf]]));
        expect(rank[g]).toBe(hardest);
      } else {
        expect(g).toBe('expert');
      }
    }
  });

  it('counts the techniques it used', () => {
    const d = gradeDetail(parseGrid(EASY));
    expect(d.solved).toBe(true);
    expect((d.used.nakedSingle ?? 0) + (d.used.hiddenSingle ?? 0)).toBe(51);
  });
});
