import { describe, expect, it } from 'vitest';
import { position, sq } from '../test/positions';
import { legalMoves, type Move } from './moves';

const dests = (moves: Move[]) => moves.map((m) => m.path[m.path.length - 1]).sort((a, b) => a! - b!);

describe('men', () => {
  for (const v of ['hu8', 'intl10'] as const) {
    const n = v === 'hu8' ? 8 : 10;
    const s = (r: number, c: number) => sq(n, r, c);

    it(`${v}: a man moves one square forward only, never backward`, () => {
      const { board } = position(v, { white: [[4, 3]], black: [[0, 1]] });
      const moves = legalMoves(board, 'white');
      expect(dests(moves)).toEqual([s(3, 2), s(3, 4)]);
      expect(moves.every((m) => m.captures.length === 0 && !m.promotes)).toBe(true);
      // black moves downwards
      expect(dests(legalMoves(board, 'black'))).toEqual([s(1, 0), s(1, 2)]);
    });

    it(`${v}: a man captures backward`, () => {
      const { board } = position(v, { white: [[4, 3]], black: [[5, 4]] });
      expect(legalMoves(board, 'white')).toEqual([
        { from: s(4, 3), path: [s(6, 5)], captures: [s(5, 4)], promotes: false },
      ]);
    });

    it(`${v}: capture is mandatory — no quiet move while any capture exists`, () => {
      const { board } = position(v, { white: [[4, 3], [6, 1]], black: [[3, 4]] });
      const moves = legalMoves(board, 'white');
      expect(moves).toEqual([{ from: s(4, 3), path: [s(2, 5)], captures: [s(3, 4)], promotes: false }]);
    });
  }
});

describe('choice of capture sequence', () => {
  // one white man can take one piece, the other a two-piece chain
  const pieces = {
    white: [[6, 7], [6, 1]] as const,
    black: [[5, 6], [5, 2], [3, 2]] as const,
  };

  it('hu8: free choice between a 1-capture and a 2-capture sequence, but no stopping halfway', () => {
    const { board } = position('hu8', pieces);
    const s = (r: number, c: number) => sq(8, r, c);
    const moves = legalMoves(board, 'white');
    expect(moves).toHaveLength(2);
    expect(moves).toContainEqual({ from: s(6, 7), path: [s(4, 5)], captures: [s(5, 6)], promotes: false });
    expect(moves).toContainEqual({
      from: s(6, 1),
      path: [s(4, 3), s(2, 1)],
      captures: [s(5, 2), s(3, 2)],
      promotes: false,
    });
  });

  it('intl10: only the sequences that capture the most pieces are legal', () => {
    const { board } = position('intl10', pieces);
    const s = (r: number, c: number) => sq(10, r, c);
    expect(legalMoves(board, 'white')).toEqual([
      { from: s(6, 1), path: [s(4, 3), s(2, 1)], captures: [s(5, 2), s(3, 2)], promotes: false },
    ]);
  });

  it('intl10: kings and men count the same for the maximum rule', () => {
    const s = (r: number, c: number) => sq(10, r, c);
    // taking one king is not preferred over taking one man
    const one = position('intl10', { white: [[8, 1], [8, 9]], black: [[7, 2]], blackKings: [[7, 8]] });
    expect(legalMoves(one.board, 'white').map((m) => m.from).sort((a, b) => a - b)).toEqual([s(8, 1), s(8, 9)]);
    // two men beat one king
    const two = position('intl10', { white: [[8, 1], [8, 9]], black: [[7, 2], [5, 4]], blackKings: [[7, 8]] });
    const moves = legalMoves(two.board, 'white');
    expect(moves.map((m) => m.captures.length)).toEqual([2]);
    expect(moves[0]!.from).toBe(s(8, 1));
  });
});

describe('flying kings', () => {
  const s = (r: number, c: number) => sq(8, r, c);

  it('moves along a whole empty diagonal', () => {
    const { board } = position('hu8', { whiteKings: [[7, 0]], black: [[0, 1]] });
    const moves = legalMoves(board, 'white');
    expect(dests(moves)).toEqual([s(6, 1), s(5, 2), s(4, 3), s(3, 4), s(2, 5), s(1, 6), s(0, 7)].sort((a, b) => a - b));
    expect(moves.every((m) => !m.promotes)).toBe(true);
  });

  it('captures a distant piece and may land on any empty square beyond it', () => {
    const { board } = position('hu8', { whiteKings: [[7, 0]], black: [[3, 4]] });
    const moves = legalMoves(board, 'white');
    expect(moves).toHaveLength(3);
    expect(moves.every((m) => m.captures.length === 1 && m.captures[0] === s(3, 4))).toBe(true);
    expect(dests(moves)).toEqual([s(0, 7), s(1, 6), s(2, 5)].sort((a, b) => a - b));
  });

  it('must land on a square that continues the capture when one exists', () => {
    // after taking (5,2) only the landing on (3,4) can go on to take (2,3)
    const { board } = position('hu8', { whiteKings: [[7, 0]], black: [[5, 2], [2, 3]] });
    const moves = legalMoves(board, 'white');
    expect(moves).toHaveLength(2);
    for (const end of [s(1, 2), s(0, 1)]) {
      expect(moves).toContainEqual({ from: s(7, 0), path: [s(3, 4), end], captures: [s(5, 2), s(2, 3)], promotes: false });
    }
  });
});

describe('promotion during a capture', () => {
  it('hu8: a man crowned on the first jump continues as a flying king (crowned once)', () => {
    const s = (r: number, c: number) => sq(8, r, c);
    const { board } = position('hu8', { white: [[2, 1]], black: [[1, 2], [3, 6]] });
    const moves = legalMoves(board, 'white');
    expect(moves).toEqual([
      { from: s(2, 1), path: [s(0, 3), s(4, 7)], captures: [s(1, 2), s(3, 6)], promotes: true },
    ]);
  });

  it('hu8: the crowned man may choose any landing beyond the next piece', () => {
    const s = (r: number, c: number) => sq(8, r, c);
    const { board } = position('hu8', { white: [[2, 1]], black: [[1, 2], [1, 4]] });
    const moves = legalMoves(board, 'white');
    expect(moves).toHaveLength(3);
    expect(moves.every((m) => m.promotes && m.path[0] === s(0, 3) && m.captures.length === 2)).toBe(true);
    expect(dests(moves)).toEqual([s(2, 5), s(3, 6), s(4, 7)].sort((a, b) => a - b));
  });

  it('intl10: a man passing through the last row mid-sequence is not crowned', () => {
    const s = (r: number, c: number) => sq(10, r, c);
    const { board } = position('intl10', { white: [[2, 1]], black: [[1, 2], [1, 4]] });
    expect(legalMoves(board, 'white')).toEqual([
      { from: s(2, 1), path: [s(0, 3), s(2, 5)], captures: [s(1, 2), s(1, 4)], promotes: false },
    ]);
  });

  it('intl10: a man that ends its capture on the last row is crowned', () => {
    const s = (r: number, c: number) => sq(10, r, c);
    const { board } = position('intl10', { white: [[2, 1]], black: [[1, 2], [3, 6]] });
    expect(legalMoves(board, 'white')).toEqual([
      { from: s(2, 1), path: [s(0, 3)], captures: [s(1, 2)], promotes: true },
    ]);
  });

  it('a quiet move onto the last row promotes', () => {
    const { board } = position('hu8', { white: [[1, 2]], black: [[7, 0]] });
    expect(legalMoves(board, 'white').every((m) => m.promotes)).toBe(true);
  });
});

describe('intl10 king loops', () => {
  const s = (r: number, c: number) => sq(10, r, c);

  it('never jumps the same piece twice and may pass its own starting square', () => {
    // four men on the sides of the rectangle (1,4)-(4,7)-(7,4)-(4,1)
    const loop = [s(2, 5), s(5, 6), s(6, 3), s(3, 2)];
    const { board } = position('intl10', { whiteKings: [[1, 4]], black: loop });
    const moves = legalMoves(board, 'white');
    expect(moves.length).toBeGreaterThan(0);
    for (const m of moves) {
      expect(m.captures).toHaveLength(4);
      expect(new Set(m.captures).size).toBe(4);
      expect([...m.captures].sort((a, b) => a - b)).toEqual([...loop].sort((a, b) => a - b));
      expect(m.path).toHaveLength(4);
    }
    expect(moves).toContainEqual({
      from: s(1, 4),
      path: [s(4, 7), s(7, 4), s(4, 1), s(1, 4)],
      captures: loop,
      promotes: false,
    });
    const keys = moves.map((m) => `${m.from}|${m.path.join(',')}|${m.captures.join(',')}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('a captured piece stays on the board as a blocker until the sequence ends', () => {
    // taking (4,5) and turning back would reach (7,2) only if (4,5) were already gone
    const { board } = position('intl10', { whiteKings: [[5, 4]], black: [[4, 5], [7, 2]] });
    const moves = legalMoves(board, 'white');
    expect(moves.every((m) => m.captures.length === 1)).toBe(true);
    expect(moves).toHaveLength(6); // 4 landings beyond (4,5) + 2 beyond (7,2)
  });
});

describe('no moves', () => {
  it('a side without pieces or blocked pieces has no legal moves', () => {
    const { board } = position('hu8', { white: [[7, 0], [7, 2], [5, 0], [5, 2], [4, 3]], black: [[6, 1]] });
    expect(legalMoves(board, 'black')).toEqual([]);
    expect(legalMoves(position('hu8', { white: [[5, 0]] }).board, 'black')).toEqual([]);
  });
});
