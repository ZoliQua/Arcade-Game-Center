import { describe, expect, it } from 'vitest';
import { KING_MOVE_LIMIT, drawReason, isThreefold } from './draw';

describe('isThreefold', () => {
  it('is true once the latest position has occurred three times', () => {
    expect(isThreefold(['a', 'b', 'a', 'b'])).toBe(false);
    expect(isThreefold(['a', 'b', 'a', 'b', 'a'])).toBe(true);
    // only the latest position matters
    expect(isThreefold(['a', 'a', 'a', 'b'])).toBe(false);
  });
});

describe('drawReason', () => {
  it('uses 30 quiet king half-moves on hu8 and 50 on intl10', () => {
    expect(KING_MOVE_LIMIT).toEqual({ hu8: 30, intl10: 50 });
    expect(drawReason(['x'], 29, 'hu8')).toBeNull();
    expect(drawReason(['x'], 30, 'hu8')).toBe('kingMoves');
    expect(drawReason(['x'], 49, 'intl10')).toBeNull();
    expect(drawReason(['x'], 50, 'intl10')).toBe('kingMoves');
  });

  it('reports repetition first', () => {
    expect(drawReason(['a', 'b', 'a', 'b', 'a'], 0, 'hu8')).toBe('repetition');
    expect(drawReason(['a', 'b', 'a', 'b', 'a'], 99, 'hu8')).toBe('repetition');
  });
});
