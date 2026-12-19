import { describe, expect, it } from 'vitest';
import { parseGrid } from './grid';
import { solve } from './solver';
import {
  TECHNIQUES,
  TECHNIQUE_LEVEL,
  applyStep,
  cloneCandidates,
  createCandidates,
  findStep,
  fromPencilmarks,
  toPencilmarks,
  type TechniqueId,
} from './techniques';
import { TECHNIQUE_FIXTURES } from '../test/techniqueFixtures';

const PUZZLE = '530070000600195000098000060800060003400803001700020006060000280000419005000080079';

describe('candidates', () => {
  it('starts from the givens with peers removed', () => {
    const s = createCandidates(parseGrid(PUZZLE));
    expect(s.values[0]).toBe(5);
    expect(s.cands[0]).toBe(0);
    // r0c2: row has 5 3 7, column has 8, box has 5 3 6 9 8 -> candidates 1 2 4
    expect(s.cands[2]).toBe(0b1011);
  });

  it('round-trips pencilmarks', () => {
    const s = createCandidates(parseGrid(PUZZLE));
    expect(fromPencilmarks(toPencilmarks(s))).toEqual(s);
  });

  it('placing a digit clears it from the peers', () => {
    const s = createCandidates(parseGrid(PUZZLE));
    applyStep(s, { technique: 'nakedSingle', place: [[2, 4]], eliminate: [] });
    expect(s.values[2]).toBe(4);
    expect(s.cands[2]).toBe(0);
    expect(s.cands[3] & 0b1000).toBe(0);
  });

  it('orders the techniques from easy to hard', () => {
    const order = ['easy', 'medium', 'hard'];
    const levels = TECHNIQUES.map((t) => order.indexOf(TECHNIQUE_LEVEL[t.id]));
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    expect(TECHNIQUES.map((t) => t.id)).toEqual([
      'nakedSingle',
      'hiddenSingle',
      'nakedPair',
      'hiddenPair',
      'pointing',
      'boxLine',
      'nakedTriple',
      'hiddenTriple',
      'xWing',
    ]);
  });
});

describe('each technique has a position where it is the only progress', () => {
  const ids = TECHNIQUES.map((t) => t.id);
  it.each(ids)('%s', (id: TechniqueId) => {
    const fx = TECHNIQUE_FIXTURES[id];
    expect(fx, `fixture for ${id}`).toBeDefined();
    const state = fromPencilmarks(fx.state);
    const solution = solve(parseGrid(fx.puzzle))!;
    // The fixture belongs to its puzzle: placed digits agree with the solution and every
    // unsolved cell still has its solution digit as a candidate.
    for (let c = 0; c < 81; c++) {
      if (state.values[c]) expect(state.values[c]).toBe(solution[c]);
      else expect(state.cands[c] & (1 << (solution[c] - 1))).not.toBe(0);
    }
    for (const t of TECHNIQUES) {
      const step = t.find(cloneCandidates(state));
      if (t.id === id) {
        expect(step, `${id} finds progress`).not.toBeNull();
        expect(step!.technique).toBe(id);
        expect(step!.place.length + step!.eliminate.length).toBeGreaterThan(0);
        for (const [c, d] of step!.place) expect(solution[c]).toBe(d);
        for (const [c, d] of step!.eliminate) {
          expect(solution[c]).not.toBe(d);
          expect(state.cands[c] & (1 << (d - 1))).not.toBe(0);
        }
      } else {
        expect(step, `${t.id} must not fire on the ${id} fixture`).toBeNull();
      }
    }
    expect(findStep(cloneCandidates(state))?.technique).toBe(id);
  });
});

describe('findStep', () => {
  it('respects a maximum level', () => {
    const fx = TECHNIQUE_FIXTURES.xWing;
    const state = fromPencilmarks(fx.state);
    expect(findStep(state, 'medium')).toBeNull();
    expect(findStep(state, 'hard')?.technique).toBe('xWing');
  });

  it('never removes the solution while solving by technique', () => {
    const grid = parseGrid(PUZZLE);
    const solution = solve(grid)!;
    const s = createCandidates(grid);
    for (let step = findStep(s); step; step = findStep(s)) {
      for (const [c, d] of step.place) expect(solution[c]).toBe(d);
      for (const [c, d] of step.eliminate) expect(solution[c]).not.toBe(d);
      applyStep(s, step);
    }
    expect(s.values).toEqual(solution);
  });
});
