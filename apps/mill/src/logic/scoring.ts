import { DUEL_BASE_POINTS, type DuelDifficulty, type RunOutcome } from '../arcade';
import type { Side } from './board';
import type { GameState } from './game';

/** The most one game can pay: a hard win keeping all nine pieces. */
export const MAX_SCORE = 1500;

/**
 * Points for one game against the AI: a win pays `base × (1 + 2 × (kept − 3) / 6)`, where `kept` is the
 * human's pieces left (on the board plus in hand); a draw pays a quarter of the base. Losses, early
 * finishes and two-player games (`difficulty === null`) pay nothing.
 */
export function millScore(input: { outcome: RunOutcome; difficulty: DuelDifficulty | null; kept: number }): number {
  if (input.difficulty === null) return 0;
  const base = DUEL_BASE_POINTS[input.difficulty];
  let points = 0;
  if (input.outcome === 'win') points = Math.round(base * (1 + (2 * (input.kept - 3)) / 6));
  else if (input.outcome === 'draw') points = Math.round(base / 4);
  return Math.min(MAX_SCORE, Math.max(0, points));
}

/** The run outcome from the human's side; a resignation is the Finish button (`finished`). */
export function humanOutcome(state: GameState, human: Side, resigned: boolean): RunOutcome {
  const r = state.result;
  if (!r) return 'over';
  if (resigned) return 'finished';
  if (r.winner === null) return 'draw';
  return r.winner === human ? 'win' : 'loss';
}
