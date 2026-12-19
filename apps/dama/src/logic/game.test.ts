import { describe, expect, it } from 'vitest';
import { position, sq, type Placement } from '../test/positions';
import { initialBoard } from './board';
import { applyMove, newGame, positionKey, type GameState } from './game';
import { legalMoves, type Move } from './moves';
import type { Side, Variant } from './types';

function stateOf(variant: Variant, pieces: Placement, toMove: Side = 'white', quietKingMoves = 0): GameState {
  const { board } = position(variant, pieces, toMove);
  return { board, toMove, history: [positionKey(board, toMove)], quietKingMoves, result: null };
}

/** Plays the legal move from `from` to `to` (the last landing square). */
function play(state: GameState, from: number, to: number): GameState {
  const move = legalMoves(state.board, state.toMove).find(
    (m: Move) => m.from === from && m.path[m.path.length - 1] === to,
  );
  if (!move) throw new Error(`no legal move ${from}->${to}`);
  return applyMove(state, move);
}

const s8 = (r: number, c: number) => sq(8, r, c);

describe('newGame', () => {
  it('starts from the opening position with white to move', () => {
    for (const v of ['hu8', 'intl10'] as const) {
      const g = newGame(v);
      expect(g.board).toEqual(initialBoard(v));
      expect(g.toMove).toBe('white');
      expect(g.history).toEqual([positionKey(g.board, 'white')]);
      expect(g.quietKingMoves).toBe(0);
      expect(g.result).toBeNull();
    }
  });
});

describe('positionKey', () => {
  it('differs by side to move, piece kind and variant', () => {
    const a = position('hu8', { white: [[5, 0]], black: [[2, 1]] }).board;
    const k = position('hu8', { whiteKings: [[5, 0]], black: [[2, 1]] }).board;
    expect(positionKey(a, 'white')).not.toBe(positionKey(a, 'black'));
    expect(positionKey(a, 'white')).not.toBe(positionKey(k, 'white'));
    expect(positionKey(initialBoard('hu8'), 'white')).not.toBe(positionKey(initialBoard('intl10'), 'white'));
    expect(positionKey(a, 'white')).toBe(positionKey(structuredClone(a), 'white'));
  });
});

describe('applyMove', () => {
  it('moves the piece, removes every captured piece and toggles the side to move', () => {
    const g = stateOf('hu8', { white: [[6, 1]], black: [[5, 2], [3, 2], [0, 7]] });
    const [move] = legalMoves(g.board, 'white');
    expect(move!.captures).toHaveLength(2);
    const next = applyMove(g, move!);
    expect(next.toMove).toBe('black');
    expect(next.board.squares[s8(6, 1)]).toBeNull();
    expect(next.board.squares[s8(5, 2)]).toBeNull();
    expect(next.board.squares[s8(3, 2)]).toBeNull();
    expect(next.board.squares[s8(2, 1)]).toEqual({ side: 'white', king: false });
    expect(next.history).toEqual([...g.history, positionKey(next.board, 'black')]);
    // the input state is not mutated
    expect(g.board.squares[s8(6, 1)]).toEqual({ side: 'white', king: false });
    expect(g.toMove).toBe('white');
  });

  it('crowns a man once when the move promotes (hu8 mid-capture)', () => {
    const g = stateOf('hu8', { white: [[2, 1]], black: [[1, 2], [3, 6], [0, 1]] });
    const [move] = legalMoves(g.board, 'white');
    expect(move!.promotes).toBe(true);
    const next = applyMove(g, move!);
    expect(next.board.squares[s8(4, 7)]).toEqual({ side: 'white', king: true });
    expect(next.board.squares.filter((p) => p?.king)).toHaveLength(1);
  });

  it('refuses a move once the game is over', () => {
    const g = stateOf('hu8', { white: [[5, 2]], black: [[4, 3]] });
    const over = play(g, s8(5, 2), s8(3, 4));
    expect(over.result).not.toBeNull();
    expect(() => applyMove(over, { from: s8(3, 4), path: [s8(2, 3)], captures: [], promotes: false })).toThrow();
  });
});

describe('results', () => {
  it('a side left without pieces loses', () => {
    const g = stateOf('hu8', { white: [[5, 2]], black: [[4, 3]] });
    const next = play(g, s8(5, 2), s8(3, 4));
    expect(next.result).toEqual({ winner: 'white', reason: 'noMoves' });
  });

  it('a side whose pieces are all blocked loses', () => {
    const g = stateOf('hu8', { white: [[7, 0], [7, 2], [5, 0], [5, 2], [4, 3], [2, 7]], black: [[6, 1]] });
    const next = play(g, s8(2, 7), s8(1, 6));
    expect(next.result).toEqual({ winner: 'white', reason: 'noMoves' });
  });

  it('threefold repetition is a draw', () => {
    let g = stateOf('hu8', { whiteKings: [[7, 0]], blackKings: [[0, 1]] });
    const shuffle: [number, number][] = [
      [s8(7, 0), s8(6, 1)],
      [s8(0, 1), s8(1, 0)],
      [s8(6, 1), s8(7, 0)],
      [s8(1, 0), s8(0, 1)],
    ];
    for (let i = 0; i < 7; i++) {
      g = play(g, ...shuffle[i % 4]!);
      expect(g.result).toBeNull();
    }
    g = play(g, ...shuffle[3]!);
    expect(g.result).toEqual({ winner: null, reason: 'repetition' });
  });

  it('counts quiet king moves; 15 each on hu8 and 25 each on intl10 is a draw', () => {
    const hu = stateOf('hu8', { whiteKings: [[7, 0]], blackKings: [[0, 1]] }, 'white', 29);
    const huNext = play(hu, s8(7, 0), s8(6, 1));
    expect(huNext.quietKingMoves).toBe(30);
    expect(huNext.result).toEqual({ winner: null, reason: 'kingMoves' });

    const s10 = (r: number, c: number) => sq(10, r, c);
    const intl = stateOf('intl10', { whiteKings: [[9, 0]], blackKings: [[0, 1]] }, 'white', 48);
    const step = play(intl, s10(9, 0), s10(8, 1));
    expect(step.quietKingMoves).toBe(49);
    expect(step.result).toBeNull();
    const last = play(step, s10(0, 1), s10(1, 0));
    expect(last.result).toEqual({ winner: null, reason: 'kingMoves' });
  });

  it('a man move or a capture resets the quiet king move counter', () => {
    const man = stateOf('hu8', { whiteKings: [[7, 0]], white: [[5, 4]], blackKings: [[0, 1]] }, 'white', 29);
    const afterMan = play(man, s8(5, 4), s8(4, 5));
    expect(afterMan.quietKingMoves).toBe(0);
    expect(afterMan.result).toBeNull();

    const king = stateOf('hu8', { whiteKings: [[7, 0]], blackKings: [[0, 1]] }, 'white', 0);
    expect(play(king, s8(7, 0), s8(6, 1)).quietKingMoves).toBe(1);

    const cap = stateOf('hu8', { whiteKings: [[7, 0]], black: [[3, 4], [0, 1]] }, 'white', 29);
    const afterCap = play(cap, s8(7, 0), s8(2, 5));
    expect(afterCap.quietKingMoves).toBe(0);
    expect(afterCap.result).toBeNull();
  });
});
