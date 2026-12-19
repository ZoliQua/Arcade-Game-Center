import { describe, expect, it } from 'vitest';
import { damaScore, humanOutcome, MAX_SCORE, startPieces } from './scoring';
import { newGame } from './game';

describe('damaScore', () => {
  it('pays the full cap for a hard International win with all pieces left', () => {
    expect(damaScore({ outcome: 'win', difficulty: 'hard', variant: 'intl10', piecesLeft: 20, startPieces: 20 })).toBe(1500);
    expect(MAX_SCORE).toBe(1500);
  });
  it('scales with the pieces left and the opponent', () => {
    expect(damaScore({ outcome: 'win', difficulty: 'medium', variant: 'hu8', piecesLeft: 6, startPieces: 12 })).toBe(375);
    expect(damaScore({ outcome: 'win', difficulty: 'easy', variant: 'hu8', piecesLeft: 0, startPieces: 12 })).toBe(100);
  });
  it('pays a quarter of the base for a draw, with the variant factor', () => {
    expect(damaScore({ outcome: 'draw', difficulty: 'easy', variant: 'hu8', piecesLeft: 5, startPieces: 12 })).toBe(25);
    expect(damaScore({ outcome: 'draw', difficulty: 'hard', variant: 'intl10', piecesLeft: 5, startPieces: 20 })).toBe(188);
  });
  it('pays nothing for a loss, a resignation, an early finish or two players', () => {
    for (const outcome of ['loss', 'finished', 'over'] as const) {
      expect(damaScore({ outcome, difficulty: 'hard', variant: 'intl10', piecesLeft: 20, startPieces: 20 })).toBe(0);
    }
    expect(damaScore({ outcome: 'win', difficulty: null, variant: 'hu8', piecesLeft: 12, startPieces: 12 })).toBe(0);
    expect(damaScore({ outcome: 'draw', difficulty: null, variant: 'hu8', piecesLeft: 12, startPieces: 12 })).toBe(0);
  });
  it('never exceeds the cap', () => {
    expect(damaScore({ outcome: 'win', difficulty: 'hard', variant: 'intl10', piecesLeft: 99, startPieces: 20 })).toBe(MAX_SCORE);
  });
});

describe('startPieces / humanOutcome', () => {
  it('counts each side of the opening position', () => {
    expect(startPieces('hu8')).toBe(12);
    expect(startPieces('intl10')).toBe(20);
  });
  it('maps a result to the human (white) outcome', () => {
    const g = newGame('hu8');
    expect(humanOutcome({ ...g, result: { winner: 'white', reason: 'noMoves' } })).toBe('win');
    expect(humanOutcome({ ...g, result: { winner: 'black', reason: 'noMoves' } })).toBe('loss');
    expect(humanOutcome({ ...g, result: { winner: null, reason: 'agreed' } })).toBe('draw');
    expect(humanOutcome({ ...g, result: { winner: 'black', reason: 'resigned' } })).toBe('finished');
    expect(humanOutcome(g)).toBe('over');
  });
});
