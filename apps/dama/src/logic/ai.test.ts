import { describe, expect, it } from 'vitest';
import { position, sq, type Placement } from '../test/positions';
import { acceptsDraw, chooseMove } from './ai';
import { evaluate } from './evaluate';
import { boardAfter, newGame, positionKey, type GameState } from './game';
import { legalMoves, type Move } from './moves';
import { seededRng } from './rng';
import type { Side, Variant } from './types';
import type { DuelDifficulty } from '../arcade';

const LEVELS: DuelDifficulty[] = ['easy', 'medium', 'hard'];
const s8 = (r: number, c: number) => sq(8, r, c);

function stateOf(variant: Variant, pieces: Placement, toMove: Side = 'white'): GameState {
  const { board } = position(variant, pieces, toMove);
  return { board, toMove, history: [positionKey(board, toMove)], quietKingMoves: 0, result: null };
}

const dest = (m: Move) => m.path[m.path.length - 1]!;

/** Always the non-random branch of easy (0.5 ≥ 30 %). */
const steady = () => 0.5;

describe('evaluate', () => {
  it('is zero on both opening positions and antisymmetric', () => {
    for (const v of ['hu8', 'intl10'] as const) {
      const b = newGame(v).board;
      expect(evaluate(b, 'white')).toBe(0);
      expect(evaluate(b, 'black')).toBe(0);
    }
    const { board } = position('hu8', { white: [s8(5, 0), s8(6, 3)], black: [s8(2, 1)] });
    expect(evaluate(board, 'white')).toBe(-evaluate(board, 'black'));
    expect(evaluate(board, 'white')).toBeGreaterThan(50);
  });

  it('values a king well above a man', () => {
    const men = position('hu8', { white: [s8(4, 3)], black: [s8(2, 1)] }).board;
    const king = position('hu8', { whiteKings: [s8(4, 3)], black: [s8(2, 1)] }).board;
    expect(evaluate(king, 'white') - evaluate(men, 'white')).toBeGreaterThanOrEqual(150);
  });
});

describe('chooseMove', () => {
  it('always returns one of the legal moves', () => {
    const mid = stateOf('hu8', {
      white: [s8(5, 0), s8(5, 2), s8(6, 5), s8(7, 6)],
      black: [s8(2, 1), s8(2, 3), s8(1, 6)],
      blackKings: [s8(4, 7)],
    });
    for (const level of LEVELS) {
      for (const state of [newGame('hu8'), newGame('intl10'), mid]) {
        const move = chooseMove(state, level, seededRng(3), 150);
        expect(legalMoves(state.board, state.toMove)).toContainEqual(move);
      }
    }
  });

  it('takes the free piece instead of the one that is won back', () => {
    // White (5,2) may take (4,1) landing safely on the edge, or (4,3) landing on (3,4),
    // where black (2,5) recaptures.
    const state = stateOf('hu8', {
      white: [s8(5, 2), s8(7, 0)],
      black: [s8(4, 1), s8(4, 3), s8(2, 5), s8(1, 6)],
    });
    for (const level of LEVELS) {
      const move = chooseMove(state, level, steady, 200);
      expect(move.captures).toEqual([s8(4, 1)]);
      expect(dest(move)).toBe(s8(3, 0));
    }
  });

  it('does not hang a piece at medium and hard', () => {
    // (5,2)->(4,3) would be jumped at once by black (3,4).
    const state = stateOf('hu8', { white: [s8(5, 2), s8(7, 6)], black: [s8(3, 4), s8(0, 1)] });
    for (const level of ['medium', 'hard'] as const) {
      for (let seed = 1; seed <= 3; seed++) {
        const move = chooseMove(state, level, seededRng(seed), 200);
        const reply = legalMoves(boardAfter(state.board, move), 'black');
        expect(reply.every((m) => m.captures.length === 0)).toBe(true);
      }
    }
  });

  it('respects the time budget on the opening intl10 board at hard', () => {
    const t0 = performance.now();
    const move = chooseMove(newGame('intl10'), 'hard', seededRng(1), 400);
    expect(performance.now() - t0).toBeLessThan(1000);
    expect(legalMoves(newGame('intl10').board, 'white')).toContainEqual(move);
  });

  it('gives the same move for the same seed', () => {
    for (const level of ['easy', 'medium'] as const) {
      for (let seed = 1; seed <= 5; seed++) {
        const a = chooseMove(newGame('hu8'), level, seededRng(seed));
        const b = chooseMove(newGame('hu8'), level, seededRng(seed));
        expect(a).toEqual(b);
      }
    }
  });

  it('easy sometimes plays a random move, decided by the rng', () => {
    const state = newGame('intl10');
    const picks = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const m = chooseMove(state, 'easy', seededRng(seed));
      picks.add(`${m.from}-${dest(m)}`);
    }
    expect(picks.size).toBeGreaterThan(2);
  });

  it('throws when the side to move has no move', () => {
    const state = stateOf('hu8', { white: [s8(0, 1)], black: [s8(7, 0)] }, 'black');
    // black man on its last row can't move; white man on its last row is not crowned here
    expect(() => chooseMove(state, 'easy', steady)).toThrow();
  });
});

describe('acceptsDraw', () => {
  it('accepts only when clearly worse', () => {
    const even = newGame('hu8');
    expect(acceptsDraw(even, 'white')).toBe(false);
    const behind = stateOf('hu8', { white: [s8(5, 0)], black: [s8(2, 1), s8(2, 3)] });
    expect(acceptsDraw(behind, 'white')).toBe(true);
    expect(acceptsDraw(behind, 'black')).toBe(false);
  });
});

describe('seededRng', () => {
  it('is deterministic and in [0, 1)', () => {
    const a = seededRng(42);
    const b = seededRng(42);
    for (let i = 0; i < 100; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});
