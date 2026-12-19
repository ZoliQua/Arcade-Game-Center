import { positionKey, type GameState } from './game';
import type { DuelDifficulty } from '../arcade';
import type { Variant } from './types';

/** Bump when the saved shape changes; older saves are then discarded. */
export const SESSION_SCHEMA = 1;

export type Opponent = 'pvp' | DuelDifficulty;
export type DamaSession = { v: 1; variant: Variant; opponent: Opponent; state: GameState; seconds: number };

export const OPPONENTS: readonly Opponent[] = ['pvp', 'easy', 'medium', 'hard'];
const REASONS = ['noMoves', 'repetition', 'kingMoves', 'agreed', 'resigned'];

export function toSession(variant: Variant, opponent: Opponent, state: GameState, seconds: number): DamaSession {
  return { v: 1, variant, opponent, state, seconds };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isSide = (v: unknown): v is 'white' | 'black' => v === 'white' || v === 'black';

function isPiece(v: unknown): boolean {
  if (v === null) return true;
  return isRecord(v) && isSide(v.side) && typeof v.king === 'boolean';
}

function isGameState(v: unknown, variant: Variant): v is GameState {
  if (!isRecord(v) || !isRecord(v.board)) return false;
  const { board } = v;
  const size = variant === 'hu8' ? 8 : 10;
  if (board.variant !== variant || board.size !== size) return false;
  if (!Array.isArray(board.squares) || board.squares.length !== (size * size) / 2 || !board.squares.every(isPiece)) return false;
  if (!isSide(v.toMove)) return false;
  if (!Array.isArray(v.history) || v.history.length === 0 || !v.history.every((k) => typeof k === 'string')) return false;
  if (typeof v.quietKingMoves !== 'number' || !Number.isInteger(v.quietKingMoves) || v.quietKingMoves < 0) return false;
  if (v.result !== null) {
    const r = v.result;
    if (!isRecord(r) || !(r.winner === null || isSide(r.winner)) || !REASONS.includes(r.reason as string)) return false;
  }
  // The newest history key must describe the saved position.
  const state = v as unknown as GameState;
  return v.history[v.history.length - 1] === positionKey(state.board, state.toMove);
}

export function isDamaSession(v: unknown): v is DamaSession {
  if (!isRecord(v) || v.v !== 1) return false;
  if (v.variant !== 'hu8' && v.variant !== 'intl10') return false;
  if (!OPPONENTS.includes(v.opponent as Opponent)) return false;
  if (typeof v.seconds !== 'number' || !Number.isFinite(v.seconds) || v.seconds < 0) return false;
  return isGameState(v.state, v.variant);
}
