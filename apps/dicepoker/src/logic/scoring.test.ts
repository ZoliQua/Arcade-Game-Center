import { describe, expect, it } from 'vitest';
import { dicePokerScore, MAX_SCORE, outcomeOf, WIN_BONUS } from './scoring';
import { newPlayState } from './play';

describe('dicePokerScore', () => {
  it('solo: the sheet total', () => {
    expect(dicePokerScore({ mode: 'solo', human: { chance: 250 }, ai: {} })).toBe(250);
  });
  it('a hard win with 220 pays 520', () => {
    expect(dicePokerScore({ mode: 'hard', human: { chance: 220 }, ai: { chance: 200 } })).toBe(520);
  });
  it('a medium loss with 180 pays 180', () => {
    expect(dicePokerScore({ mode: 'medium', human: { chance: 180 }, ai: { chance: 200 } })).toBe(180);
  });
  it('a draw has no bonus', () => {
    expect(dicePokerScore({ mode: 'easy', human: { chance: 150 }, ai: { chance: 150 } })).toBe(150);
  });
  it('is clamped at the cap', () => {
    expect(MAX_SCORE).toBe(1000);
    expect(dicePokerScore({ mode: 'hard', human: { chance: 990 }, ai: {} })).toBe(1000);
  });
  it('bonus by level', () => {
    expect(WIN_BONUS).toEqual({ easy: 100, medium: 200, hard: 300 });
  });
});

describe('outcomeOf', () => {
  it('solo is over, vs AI compares totals, finished wins over all', () => {
    const s = newPlayState('solo', 1);
    expect(outcomeOf(s, false)).toBe('over');
    const ai = { ...newPlayState('easy', 1), sheets: { human: { chance: 20 }, ai: { chance: 10 } } };
    expect(outcomeOf(ai, false)).toBe('win');
    expect(outcomeOf({ ...ai, sheets: { human: { chance: 5 }, ai: { chance: 10 } } }, false)).toBe('loss');
    expect(outcomeOf({ ...ai, sheets: { human: { chance: 10 }, ai: { chance: 10 } } }, false)).toBe('draw');
    expect(outcomeOf(ai, true)).toBe('finished');
  });
});
