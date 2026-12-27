import { fireEvent } from '@testing-library/react';
import { saveSession } from '../arcade';
import { legalMoves, type Side } from '../logic/board';
import { newGame, play, type GameState } from '../logic/game';
import { seededRng } from '../logic/rng';
import { SESSION_SCHEMA, toSession, type Opponent } from '../logic/session';

export const key = (k: string) => fireEvent.keyDown(window, { key: k });

/** The square button at 0-based row / column. */
export const cell = (container: HTMLElement, r: number, c: number): HTMLElement => {
  const el = container.querySelector<HTMLElement>(`[data-row="${r + 1}"][data-col="${c + 1}"]`);
  if (!el) throw new Error(`no square at ${r},${c}`);
  return el;
};

/** Dark's four opening moves, as [row, col]. */
export const OPENING: readonly [number, number][] = [[2, 3], [3, 2], [4, 5], [5, 4]];

/** Writes a saved game (as if the page had been closed mid-game). */
export function saveGame(opponent: Opponent, human: Side, state: GameState, seconds = 30): void {
  saveSession('reversi', { schema: SESSION_SCHEMA, data: toSession(opponent, human, state, seconds), seconds, score: 0 });
}

/** Plays `moves` random legal moves from the start (deterministic for a seed). */
export function randomGame(seed: number, moves: number): GameState {
  const rng = seededRng(seed);
  let g = newGame();
  for (let i = 0; i < moves && !g.result; i++) {
    const legal = legalMoves(g.board, g.toMove);
    g = play(g, legal[Math.floor(rng() * legal.length)]);
  }
  return g;
}

/**
 * A running game in which `side` just had to pass: the other side is to move, and whatever it plays,
 * play then goes on (the next mover has a move and nobody passes again).
 */
export function passFixture(side: Side): GameState {
  for (let seed = 1; seed < 20000; seed++) {
    const rng = seededRng(seed);
    let g = newGame();
    while (!g.result) {
      const legal = legalMoves(g.board, g.toMove);
      g = play(g, legal[Math.floor(rng() * legal.length)]);
      if (g.passed === side && !g.result && legalMoves(g.board, g.toMove).every((sq) => {
        const n = play(g, sq);
        return !n.result && n.passed === null;
      })) {
        return g;
      }
    }
  }
  throw new Error(`no ${side} pass fixture found`);
}

/** A running game with one move left that ends it (the side to move plays `sq`). */
export function lastMoveFixture(): { state: GameState; sq: number } {
  for (let seed = 1; seed < 20000; seed++) {
    const rng = seededRng(seed);
    let g = newGame();
    while (!g.result) {
      const legal = legalMoves(g.board, g.toMove);
      const sq = legal[Math.floor(rng() * legal.length)];
      const next = play(g, sq);
      if (next.result && legal.length === 1 && next.result.winner !== null && g.history.length > 10) return { state: g, sq };
      g = next;
    }
  }
  throw new Error('no last-move fixture found');
}

/** A running game and one legal move after which `side` has to pass (the mover keeps the turn). */
export function movePassesFixture(side: Side): { state: GameState; sq: number } {
  for (let seed = 1; seed < 20000; seed++) {
    const rng = seededRng(seed);
    let g = newGame();
    while (!g.result) {
      const legal = legalMoves(g.board, g.toMove);
      const sq = legal[Math.floor(rng() * legal.length)];
      const next = play(g, sq);
      if (next.passed === side && !next.result && g.toMove !== side) return { state: g, sq };
      g = next;
    }
  }
  throw new Error(`no ${side} pass-after-move fixture found`);
}

/** A running game: `first` makes `side` pass, then the mover's only move, `second`, ends the game. */
export function passThenEndFixture(): { state: GameState; first: number; second: number; side: Side } {
  for (let seed = 1; seed < 20000; seed++) {
    const rng = seededRng(seed);
    let g = newGame();
    while (!g.result) {
      const legal = legalMoves(g.board, g.toMove);
      const sq = legal[Math.floor(rng() * legal.length)];
      const next = play(g, sq);
      if (next.passed && !next.result) {
        const after = legalMoves(next.board, next.toMove);
        if (after.length === 1 && play(next, after[0]).result?.winner && g.toMove !== next.passed) {
          return { state: g, first: sq, second: after[0], side: next.passed };
        }
      }
      g = next;
    }
  }
  throw new Error('no pass-then-end fixture found');
}
