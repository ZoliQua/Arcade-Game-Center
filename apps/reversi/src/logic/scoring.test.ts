import { describe, expect, it } from 'vitest';
import { humanOutcome, MAX_SCORE, reversiScore } from './scoring';
import { newGame, type GameState } from './game';

describe('reversiScore', () => {
  it('pays base × (1 + 2 × margin / 64) for a win', () => {
    expect(reversiScore({ outcome: 'win', difficulty: 'hard', mine: 64, theirs: 0 })).toBe(1500);
    expect(reversiScore({ outcome: 'win', difficulty: 'medium', mine: 40, theirs: 24 })).toBe(375);
    expect(reversiScore({ outcome: 'win', difficulty: 'easy', mine: 33, theirs: 31 })).toBe(106);
  });

  it('pays a quarter of the base for a draw', () => {
    expect(reversiScore({ outcome: 'draw', difficulty: 'easy', mine: 32, theirs: 32 })).toBe(25);
    expect(reversiScore({ outcome: 'draw', difficulty: 'hard', mine: 32, theirs: 32 })).toBe(125);
  });

  it('pays nothing for a loss, an early finish or a two-player game', () => {
    expect(reversiScore({ outcome: 'loss', difficulty: 'hard', mine: 10, theirs: 50 })).toBe(0);
    expect(reversiScore({ outcome: 'finished', difficulty: 'hard', mine: 40, theirs: 10 })).toBe(0);
    expect(reversiScore({ outcome: 'win', difficulty: null, mine: 64, theirs: 0 })).toBe(0);
    expect(reversiScore({ outcome: 'over', difficulty: 'easy', mine: 0, theirs: 0 })).toBe(0);
  });

  it('never exceeds the cap', () => {
    expect(MAX_SCORE).toBe(1500);
    expect(reversiScore({ outcome: 'win', difficulty: 'hard', mine: 70, theirs: 0 })).toBe(1500);
  });
});

describe('humanOutcome', () => {
  const done = (winner: 'dark' | 'light' | null): GameState => ({ ...newGame(), result: { winner, dark: 30, light: 20 } });

  it('reads the result from the human side', () => {
    expect(humanOutcome(done('dark'), 'dark', false)).toBe('win');
    expect(humanOutcome(done('dark'), 'light', false)).toBe('loss');
    expect(humanOutcome(done(null), 'dark', false)).toBe('draw');
    expect(humanOutcome(newGame(), 'dark', false)).toBe('over');
  });

  it('a resignation is an early finish whatever the result says', () => {
    expect(humanOutcome(done('light'), 'dark', true)).toBe('finished');
  });
});
