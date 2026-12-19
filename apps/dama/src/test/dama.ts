import { fireEvent } from '@testing-library/react';
import { saveSession } from '../arcade';
import { positionKey, type GameState } from '../logic/game';
import { toSession, SESSION_SCHEMA, type Opponent } from '../logic/session';
import type { Board, Side, Variant } from '../logic/types';
import { position, type Placement } from './positions';

export const key = (k: string) => fireEvent.keyDown(window, { key: k });

/** The dark-square button at 0-based row / column (as the `position` helper counts). */
export const cell = (container: HTMLElement, r: number, c: number): HTMLElement => {
  const el = container.querySelector<HTMLElement>(`[data-row="${r + 1}"][data-col="${c + 1}"]`);
  if (!el) throw new Error(`no square at ${r},${c}`);
  return el;
};

export function stateOf(board: Board, toMove: Side): GameState {
  return { board, toMove, history: [positionKey(board, toMove)], quietKingMoves: 0, result: null };
}

/** Writes a saved game (as if the page had been closed mid-game). */
export function saveGame(variant: Variant, opponent: Opponent, pieces: Placement, toMove: Side = 'white', seconds = 30): GameState {
  const { board } = position(variant, pieces, toMove);
  const state = { ...stateOf(board, toMove) };
  // A save has at least one move behind it.
  state.history = [`prev`, ...state.history];
  saveSession('dama', { schema: SESSION_SCHEMA, data: toSession(variant, opponent, state, seconds), seconds, score: 0 });
  return state;
}

export const pieceOf = (el: HTMLElement) => el.dataset.piece ?? null;
