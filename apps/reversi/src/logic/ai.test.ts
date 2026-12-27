import { describe, expect, it } from 'vitest';
import { boardWith } from '../test/boards';
import { counts, legalMoves, type Side } from './board';
import { chooseMove, searchRoot, Timeout } from './ai';
import { toRaw } from './evaluate';
import { newGame, play, type GameState } from './game';
import { seededRng } from './rng';

const LEVELS = ['easy', 'medium', 'hard'] as const;
const stateOf = (board: ReturnType<typeof boardWith>, toMove: Side = 'dark'): GameState => ({ ...newGame(), board, toMove });

/** Seeded random playout until `empties` squares remain. */
function playoutTo(empties: number, seed: number): GameState {
  const rng = seededRng(seed);
  let s = newGame();
  while (!s.result && s.board.filter((c) => c === null).length > empties) {
    const moves = legalMoves(s.board, s.toMove);
    s = play(s, moves[Math.floor(rng() * moves.length)]);
  }
  return s;
}

/** Independent exact value (final disc difference) for `side`, by plain minimax over the engine. */
function exact(s: GameState, side: Side): number {
  if (s.result) {
    const { dark, light } = counts(s.board);
    return side === 'dark' ? dark - light : light - dark;
  }
  const values = legalMoves(s.board, s.toMove).map((m) => exact(play(s, m), side));
  return s.toMove === side ? Math.max(...values) : Math.min(...values);
}

describe('chooseMove', () => {
  it.each(LEVELS)('%s always returns a legal move', (level) => {
    const rng = seededRng(7);
    let s = newGame();
    while (!s.result) {
      const m = chooseMove(s, level, rng, 60);
      expect(legalMoves(s.board, s.toMove)).toContain(m);
      s = play(s, m);
    }
  });

  it.each(LEVELS)('%s takes a free corner', (level) => {
    // Light at 1, dark at 2: dark can take corner 0; 19/26/37/44 are the quiet alternatives.
    const board = boardWith([2, 28, 35], [1, 27, 36]);
    expect(legalMoves(board, 'dark')).toContain(0);
    expect(chooseMove(stateOf(board), level, () => 0.9)).toBe(0);
  });

  it.each(['medium', 'hard'] as const)('%s avoids an X-square next to an empty corner', (level) => {
    const board = boardWith([27, 28], [18, 29]);
    const legal = legalMoves(board, 'dark');
    expect(legal).toContain(9);
    expect(legal.length).toBeGreaterThan(1);
    expect(chooseMove(stateOf(board), level, () => 0.9)).not.toBe(9);
  });

  it('hard finds an optimal move in 10-empty endgames', () => {
    let checked = 0;
    for (let seed = 1; checked < 3 && seed < 200; seed++) {
      const s = playoutTo(10, seed);
      if (s.result) continue;
      const moves = legalMoves(s.board, s.toMove);
      if (moves.length < 2) continue;
      const values = moves.map((m) => exact(play(s, m), s.toMove));
      if (Math.max(...values) <= 0 || values.every((v) => v === values[0])) continue; // want a decisive choice
      const chosen = chooseMove(s, 'hard', () => 0.5, 5000);
      expect(values[moves.indexOf(chosen)]).toBe(Math.max(...values));
      checked++;
    }
    expect(checked).toBe(3);
  });

  it('respects budgetMs from the opening', () => {
    const t0 = performance.now();
    chooseMove(newGame(), 'hard', () => 0.5, 150);
    expect(performance.now() - t0).toBeLessThan(1000);
  });

  it('is deterministic for the same rng', () => {
    const s = playoutTo(40, 3);
    for (const level of LEVELS) {
      expect(chooseMove(s, level, seededRng(5), 5000)).toBe(chooseMove(s, level, seededRng(5), 5000));
    }
  });

  it('leaves the shared board intact when the endgame solve times out', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const s = playoutTo(12, seed);
      if (s.result) continue;
      const me = s.toMove === 'dark' ? 1 : -1;
      const b = toRaw(s.board);
      const before = Array.from(b);
      const moves = legalMoves(s.board, s.toMove);
      // nodes = 1023 makes the very first tick trip an already-expired deadline.
      const clock = { deadline: -Infinity, nodes: 1023 };
      expect(() => searchRoot(b, me, moves, 12, true, clock)).toThrow(Timeout);
      expect(Array.from(b)).toEqual(before);
    }
  });

  it('keeps one hard move within the original budget after an endgame timeout', () => {
    for (let seed = 1; seed <= 4; seed++) {
      const s = playoutTo(12, seed);
      if (s.result) continue;
      const t0 = performance.now();
      const m = chooseMove(s, 'hard', () => 0.5, 5);
      expect(performance.now() - t0).toBeLessThan(5 + 60);
      expect(legalMoves(s.board, s.toMove)).toContain(m);
    }
  });
});
