import { DUEL_BASE_POINTS, type DuelDifficulty, type RunOutcome } from '../arcade';
import type { GameState } from './game';
import type { Variant } from './types';

/** The most one game can pay: a hard International win without losing a piece. */
export const MAX_SCORE = 1500;

const START_PIECES: Record<Variant, number> = { hu8: 12, intl10: 20 };
const VARIANT_FACTOR: Record<Variant, number> = { hu8: 1, intl10: 1.5 };

/** Men each side starts with. */
export function startPieces(variant: Variant): number {
  return START_PIECES[variant];
}

/**
 * Points for one game against the AI: a win pays `base × (1 + pieces left / start pieces)`,
 * a draw a quarter of `base`; International draughts pays 1.5×. Losses, early finishes
 * and two-player games (`difficulty === null`) pay nothing.
 */
export function damaScore(input: {
  outcome: RunOutcome;
  difficulty: DuelDifficulty | null;
  variant: Variant;
  /** The human's pieces on the board when the game ended. */
  piecesLeft: number;
  startPieces: number;
}): number {
  if (input.difficulty === null) return 0;
  const base = DUEL_BASE_POINTS[input.difficulty];
  const factor = VARIANT_FACTOR[input.variant];
  let points = 0;
  if (input.outcome === 'win') {
    const share = Math.max(0, input.piecesLeft) / Math.max(1, input.startPieces);
    points = Math.round(base * (1 + share) * factor);
  } else if (input.outcome === 'draw') points = Math.round((base / 4) * factor);
  return Math.min(MAX_SCORE, points);
}

/**
 * The run outcome from the human's side (white): a resignation is the Finish button
 * (`finished`); a game without a result yet is `over`.
 */
export function humanOutcome(state: GameState): RunOutcome {
  const r = state.result;
  if (!r) return 'over';
  if (r.reason === 'resigned') return 'finished';
  if (r.winner === null) return 'draw';
  return r.winner === 'white' ? 'win' : 'loss';
}
