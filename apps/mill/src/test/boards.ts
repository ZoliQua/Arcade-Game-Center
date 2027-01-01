import type { Side } from '../logic/board';
import { newGame, type GameState } from '../logic/game';

/** 24 characters, one per point: `L` light, `D` dark, `.` empty (spaces are ignored). */
export function boardOf(text: string): (Side | null)[] {
  const cells = text.replace(/\s/g, '');
  if (cells.length !== 24) throw new Error(`Expected 24 points, got ${cells.length}`);
  return [...cells].map((c) => (c === 'L' ? 'light' : c === 'D' ? 'dark' : null));
}

/** A position for tests. In-hand counts default to 0 (move phase). */
export function stateOf(
  text: string,
  toMove: Side = 'light',
  inHand: { light?: number; dark?: number } = {},
): GameState {
  return {
    ...newGame(),
    board: boardOf(text),
    toMove,
    inHand: { light: inHand.light ?? 0, dark: inHand.dark ?? 0 },
  };
}
