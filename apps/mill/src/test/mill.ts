import { fireEvent } from '@testing-library/react';
import { saveSession } from '../arcade';
import type { Side } from '../logic/board';
import { play, type GameState } from '../logic/game';
import { SESSION_SCHEMA, toSession, type Opponent } from '../logic/session';
import { stateOf } from './boards';

export const key = (k: string) => fireEvent.keyDown(window, { key: k });

/** The button of point `p` (0–23). */
export const point = (container: HTMLElement, p: number): HTMLElement => {
  const el = container.querySelector<HTMLElement>(`[data-point="${p}"]`);
  if (!el) throw new Error(`no point ${p}`);
  return el;
};

/** Writes a saved game (as if the page had been closed mid-game). */
export function saveGame(opponent: Opponent, human: Side, state: GameState, seconds = 30): void {
  saveSession('mill', { schema: SESSION_SCHEMA, data: toSession(opponent, human, state, seconds), seconds, score: 0 });
}

/**
 * Placing, dark to move: placing on 10 both closes dark's mill 8-9-10 and blocks light's 10-11-12, so every
 * level plays it. Light has three loose pieces (0, 11, 12).
 */
export function aiMillFixture(): GameState {
  return { ...stateOf('L.......' + 'DD.LL...' + '........', 'dark', { light: 6, dark: 7 }), lastMove: { from: null, to: 12 } };
}

/** Placing, light just closed 0-1-2 and must remove a dark piece (8, 10 or 20). */
export function humanRemovalFixture(): GameState {
  const s = { ...stateOf('LL......' + 'D.D.....' + '....D...', 'light', { light: 7, dark: 6 }), lastMove: { from: null, to: 20 } };
  return play(s, { from: null, to: 2 });
}

/** Placing, dark (the AI) to move with no mill to close. */
export function aiToMoveFixture(): GameState {
  return { ...stateOf('L.......' + '........' + '........', 'dark', { light: 8, dark: 9 }), lastMove: { from: null, to: 0 } };
}

/**
 * Moving, light to move: sliding 3 → 2 closes 0-1-2, and taking any dark piece (16, 18, 20) leaves dark with
 * two: light wins with five pieces kept.
 */
export function lastMoveFixture(): GameState {
  return { ...stateOf('LL.L....' + '....L.L.' + 'D.D.D...', 'light'), lastMove: { from: 21, to: 20 } };
}
