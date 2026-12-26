import { describe, expect, it } from 'vitest';
import { boardWith } from '../test/boards';
import { counts, flipsFor, initialBoard, legalMoves, type Side } from './board';

describe('initialBoard', () => {
  it('puts light on d4/e5 and dark on d5/e4 with 60 empty squares', () => {
    const b = initialBoard();
    expect(b).toHaveLength(64);
    expect([b[27], b[36]]).toEqual(['light', 'light']);
    expect([b[28], b[35]]).toEqual(['dark', 'dark']);
    expect(counts(b)).toEqual({ dark: 2, light: 2 });
  });
});

describe('legalMoves', () => {
  it('gives dark exactly four opening moves, ascending', () => {
    expect(legalMoves(initialBoard(), 'dark')).toEqual([19, 26, 37, 44]);
  });

  it('gives light its four mirrored opening moves', () => {
    expect(legalMoves(initialBoard(), 'light')).toEqual([20, 29, 34, 43]);
  });
});

describe('flipsFor', () => {
  it('flips in every direction at once', () => {
    // Dark plays 27: east 28 (anchor 29), south 35 (anchor 43), south-east 36 (anchor 45).
    // West 26 is light but has no dark anchor, so it stays.
    const b = boardWith([29, 43, 45], [28, 35, 36, 26]);
    expect(flipsFor(b, 'dark', 27)).toEqual([28, 35, 36]);
  });

  it('is empty for an occupied square or a square that flips nothing', () => {
    const b = initialBoard();
    expect(flipsFor(b, 'dark', 27)).toEqual([]);
    expect(flipsFor(b, 'dark', 0)).toEqual([]);
  });

  it('does not wrap around the board edge', () => {
    // Row 0: light at 7 (end of row), dark at 8 (start of row 1): no line through the edge.
    const b = boardWith([8], [7]);
    const side: Side = 'dark';
    expect(flipsFor(b, side, 6)).toEqual([]);
  });
});
