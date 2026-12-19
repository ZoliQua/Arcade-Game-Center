import { describe, expect, it } from 'vitest';
import { formatGrid, isSolvedGrid, parseGrid } from './grid';
import { countSolutions, solve } from './solver';

const PUZZLE = '530070000600195000098000060800060003400803001700020006060000280000419005000080079';
const SOLUTION = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
// A famously hard puzzle ("AI Escargot"), unique.
const ESCARGOT = '100007090030020008009600500005300900010080002600004000300000010040000007007000300';

describe('solver', () => {
  it('solves a known puzzle', () => {
    const s = solve(parseGrid(PUZZLE));
    expect(s && formatGrid(s)).toBe(SOLUTION);
  });

  it('solves a very hard puzzle and keeps the givens', () => {
    const p = parseGrid(ESCARGOT);
    const s = solve(p);
    expect(s).not.toBeNull();
    expect(isSolvedGrid(s!)).toBe(true);
    p.forEach((v, i) => v && expect(s![i]).toBe(v));
    expect(countSolutions(p)).toBe(1);
  });

  it('does not mutate its input', () => {
    const p = parseGrid(PUZZLE);
    const copy = [...p];
    solve(p);
    countSolutions(p);
    expect(p).toEqual(copy);
  });

  it('counts two solutions on a grid with a deadly pattern', () => {
    // Blank a rectangle a b / b a whose rows share a band: swapping a and b gives a second solution.
    const g = parseGrid(SOLUTION);
    let found = false;
    outer: for (let r1 = 0; r1 < 9; r1++)
      for (let r2 = r1 + 1; r2 < 9; r2++)
        for (let c1 = 0; c1 < 9; c1++)
          for (let c2 = c1 + 1; c2 < 9; c2++) {
            const a = g[r1 * 9 + c1], b = g[r1 * 9 + c2];
            if (g[r2 * 9 + c1] === b && g[r2 * 9 + c2] === a && Math.floor(r1 / 3) === Math.floor(r2 / 3)) {
              for (const c of [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2]) g[c] = 0;
              found = true;
              break outer;
            }
          }
    expect(found).toBe(true);
    expect(countSolutions(g)).toBe(2);
    expect(countSolutions(g, 1)).toBe(1);
  });

  it('counts many solutions up to the limit, and zero for contradictions', () => {
    expect(countSolutions(new Array(81).fill(0), 5)).toBe(5);
    const bad = parseGrid(PUZZLE);
    bad[2] = 5;
    expect(countSolutions(bad)).toBe(0);
    expect(solve(bad)).toBeNull();
    // Valid-looking but unsolvable: row 0 needs a 9 in c8 but column 8 already has one.
    const stuck = parseGrid('12345678.........9' + '0'.repeat(63));
    expect(countSolutions(stuck)).toBe(0);
  });
});
