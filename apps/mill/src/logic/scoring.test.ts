import { describe, expect, it } from 'vitest';
import { newGame, type GameState } from './game';
import { humanOutcome, MAX_SCORE, millScore } from './scoring';

describe('millScore', () => {
  it('pays base × (1 + 2 × (kept − 3) / 6) for a win', () => {
    expect(millScore({ outcome: 'win', difficulty: 'hard', kept: 9 })).toBe(1500);
    expect(millScore({ outcome: 'win', difficulty: 'medium', kept: 5 })).toBe(417);
    expect(millScore({ outcome: 'win', difficulty: 'easy', kept: 3 })).toBe(100);
    expect(millScore({ outcome: 'win', difficulty: 'easy', kept: 9 })).toBe(300);
  });

  it('pays a quarter of the base for a draw', () => {
    expect(millScore({ outcome: 'draw', difficulty: 'easy', kept: 6 })).toBe(25);
    expect(millScore({ outcome: 'draw', difficulty: 'medium', kept: 6 })).toBe(63);
    expect(millScore({ outcome: 'draw', difficulty: 'hard', kept: 4 })).toBe(125);
  });

  it('pays nothing for a loss, a resignation or a two-player game', () => {
    expect(millScore({ outcome: 'loss', difficulty: 'hard', kept: 2 })).toBe(0);
    expect(millScore({ outcome: 'finished', difficulty: 'hard', kept: 9 })).toBe(0);
    expect(millScore({ outcome: 'win', difficulty: null, kept: 9 })).toBe(0);
    expect(millScore({ outcome: 'over', difficulty: 'easy', kept: 9 })).toBe(0);
  });

  it('never exceeds the cap', () => {
    expect(MAX_SCORE).toBe(1500);
    expect(millScore({ outcome: 'win', difficulty: 'hard', kept: 12 })).toBe(1500);
  });
});

describe('humanOutcome', () => {
  const done = (winner: 'dark' | 'light' | null): GameState => ({
    ...newGame(),
    result: { winner, reason: winner ? 'pieces' : 'quiet' },
  });

  it('reads the result from the human side', () => {
    expect(humanOutcome(done('light'), 'light', false)).toBe('win');
    expect(humanOutcome(done('light'), 'dark', false)).toBe('loss');
    expect(humanOutcome(done(null), 'dark', false)).toBe('draw');
    expect(humanOutcome(newGame(), 'dark', false)).toBe('over');
  });

  it('a resignation is an early finish whatever the result says', () => {
    expect(humanOutcome(done('light'), 'dark', true)).toBe('finished');
  });
});
