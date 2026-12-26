import { describe, expect, it } from 'vitest';
import { boardWith } from '../test/boards';
import { counts, initialBoard } from './board';
import { newGame, play, type GameState } from './game';

function stateOf(board: ReturnType<typeof boardWith>, toMove: 'dark' | 'light' = 'dark'): GameState {
  return { ...newGame(), board, toMove };
}

describe('newGame', () => {
  it('starts with dark to move on the opening board', () => {
    const g = newGame();
    expect(g.board).toEqual(initialBoard());
    expect(g).toMatchObject({ toMove: 'dark', lastMove: null, passed: null, result: null, history: [] });
  });
});

describe('play', () => {
  it('places, flips, records and hands the turn over', () => {
    const g = newGame();
    const next = play(g, 19);
    expect(next.board[19]).toBe('dark');
    expect(next.board[27]).toBe('dark');
    expect(counts(next.board)).toEqual({ dark: 4, light: 1 });
    expect(next).toMatchObject({ toMove: 'light', lastMove: 19, passed: null, result: null });
    expect(next.history).toEqual([g.board]);
    expect(g.board).toEqual(initialBoard());
  });

  it('throws on an illegal square', () => {
    expect(() => play(newGame(), 0)).toThrow();
    expect(() => play(newGame(), 27)).toThrow();
  });

  it('throws once the game is over', () => {
    const over = play(stateOf(boardWith([0], [1])), 2);
    expect(over.result).not.toBeNull();
    expect(() => play(over, 3)).toThrow();
  });

  it('passes the opponent and keeps the turn when it has no move', () => {
    // Dark 0, light 1 and 9. Dark plays 2 (flips 1); light then has no move, dark still has 18.
    const next = play(stateOf(boardWith([0], [1, 9])), 2);
    expect(next.passed).toBe('light');
    expect(next.toMove).toBe('dark');
    expect(next.result).toBeNull();
    expect(next.lastMove).toBe(2);
  });

  it('clears passed after the next normal move', () => {
    const passed = play(stateOf(boardWith([0], [1, 9])), 2);
    const after = play(passed, 18);
    expect(after.passed).toBeNull();
  });

  it('ends the game at once when neither side can move, even with empty squares', () => {
    const end = play(stateOf(boardWith([0], [1])), 2);
    expect(end.result).toEqual({ winner: 'dark', dark: 3, light: 0 });
    expect(end.board.filter((c) => c === null)).toHaveLength(61);
    expect(end.passed).toBeNull();
  });

  it('names the light side as winner when it has more discs', () => {
    // Light plays 2 flipping dark 1 (anchor 0); nobody can move afterwards.
    const end = play(stateOf(boardWith([1], [0]), 'light'), 2);
    expect(end.result).toEqual({ winner: 'light', dark: 0, light: 3 });
  });

  it('calls a full board with equal counts a draw', () => {
    const dark = [...Array.from({ length: 27 }, (_, i) => i), 54, 55, 61];
    const light = Array.from({ length: 64 }, (_, i) => i).filter(
      (i) => !dark.includes(i) && i !== 63,
    );
    expect(dark).toHaveLength(30);
    const end = play(stateOf(boardWith(dark, light)), 63);
    expect(end.board.every((c) => c !== null)).toBe(true);
    expect(end.result).toEqual({ winner: null, dark: 32, light: 32 });
  });
});
