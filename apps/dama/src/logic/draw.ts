import type { Variant } from './types';

/** Quiet king half-moves (no man moved, nothing captured) that end the game in a draw. */
export const KING_MOVE_LIMIT: Record<Variant, number> = { hu8: 30, intl10: 50 };

/** Times a position must occur for a draw by repetition. */
export const REPETITION_LIMIT = 3;

/** True when the latest position key in `history` has occurred at least `REPETITION_LIMIT` times. */
export function isThreefold(history: readonly string[]): boolean {
  const last = history[history.length - 1];
  if (last === undefined) return false;
  let n = 0;
  for (const k of history) if (k === last && ++n >= REPETITION_LIMIT) return true;
  return false;
}

/** Why the position is drawn, or null. Repetition is reported before the king-move limit. */
export function drawReason(
  history: readonly string[],
  quietKingMoves: number,
  variant: Variant,
): 'repetition' | 'kingMoves' | null {
  if (isThreefold(history)) return 'repetition';
  if (quietKingMoves >= KING_MOVE_LIMIT[variant]) return 'kingMoves';
  return null;
}
