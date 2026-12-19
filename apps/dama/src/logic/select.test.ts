import { describe, expect, it } from 'vitest';
import { collapseMoves, pick, movableSquares, targetsOf, type Selection } from './select';
import { legalMoves, type Move } from './moves';
import { newGame } from './game';
import { position, sq } from '../test/positions';

const mv = (from: number, path: number[], captures: number[] = []): Move => ({ from, path, captures, promotes: false });

describe('collapseMoves', () => {
  it('keeps the first of several routes to the same square with the same captures', () => {
    const a = mv(1, [5, 9], [3, 7]);
    const b = mv(1, [6, 9], [7, 3]);
    const c = mv(1, [6, 10], [7, 8]);
    expect(collapseMoves([a, b, c])).toEqual([a, c]);
  });
});

describe('pick', () => {
  const g = newGame('hu8');
  const moves = collapseMoves(legalMoves(g.board, 'white'));

  it('selects a piece that can move and offers its targets', () => {
    const from = moves[0]!.from;
    const r = pick(moves, null, from, g.board, 'white');
    expect(r.move).toBeNull();
    expect(r.selection?.from).toBe(from);
    expect(targetsOf(r.selection).sort()).toEqual(moves.filter((m) => m.from === from).map((m) => m.path[0]!).sort());
    expect(movableSquares(moves).has(from)).toBe(true);
  });

  it('plays a single-step move on the target and deselects on the piece again', () => {
    const m = moves[0]!;
    const sel = pick(moves, null, m.from, g.board, 'white').selection;
    expect(pick(moves, sel, m.from, g.board, 'white').selection).toBeNull();
    expect(pick(moves, sel, m.path[0]!, g.board, 'white').move).toEqual(m);
  });

  it('a blocked own piece gives a notice, an enemy piece or an empty square just clears', () => {
    const blocked = g.board.squares.findIndex((p, i) => p?.side === 'white' && !moves.some((m) => m.from === i));
    expect(pick(moves, null, blocked, g.board, 'white').notice).toBe('blocked');
    const empty = g.board.squares.findIndex((p) => p === null);
    expect(pick(moves, null, empty, g.board, 'white')).toEqual({ selection: null, move: null, notice: null });
    const enemy = g.board.squares.findIndex((p) => p?.side === 'black');
    expect(pick(moves, null, enemy, g.board, 'white').notice).toBeNull();
  });

  it('a piece without a capture while another must capture gives the capture notice', () => {
    const { board } = position('hu8', { white: [[5, 2], [6, 7]], black: [[4, 3]] });
    const ms = collapseMoves(legalMoves(board, 'white'));
    expect(ms.every((m) => m.captures.length > 0)).toBe(true);
    expect(pick(ms, null, sq(8, 6, 7), board, 'white').notice).toBe('mustCapture');
  });

  it('chooses a branching multi-jump square by square', () => {
    // A white man at (7,4) jumping (6,3)->(5,2)... build a fork: after the first jump it can go two ways.
    const { board } = position('hu8', { white: [[7, 4]], black: [[6, 3], [4, 1], [4, 3]] });
    const ms = collapseMoves(legalMoves(board, 'white'));
    const from = sq(8, 7, 4);
    expect(ms.length).toBeGreaterThan(1);
    expect(ms.every((m) => m.path.length >= 2)).toBe(true);
    let r = pick(ms, null, from, board, 'white');
    const first = targetsOf(r.selection);
    expect(first).toHaveLength(1);
    r = pick(ms, r.selection, first[0]!, board, 'white');
    expect(r.move).toBeNull();
    const second = targetsOf(r.selection);
    expect(second.length).toBeGreaterThan(1);
    const chosen = pick(ms, r.selection as Selection, second[0]!, board, 'white');
    expect(chosen.move).not.toBeNull();
    expect(chosen.move!.path[1]).toBe(second[0]);
  });
});
