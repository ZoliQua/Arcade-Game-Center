import type { DuelDifficulty } from '../arcade';
import { legalMoves, type Board, type Side } from './board';
import type { GameState } from './game';

/** Bump when the saved shape changes; older saves are then discarded. */
export const SESSION_SCHEMA = 1;

export type Opponent = 'pvp' | DuelDifficulty;
export type ReversiSession = { v: 1; opponent: Opponent; human: Side; state: GameState; seconds: number };

export const OPPONENTS: readonly Opponent[] = ['pvp', 'easy', 'medium', 'hard'];
/** A game has at most 60 moves; the saved history never needs more. */
const HISTORY_CAP = 60;

export function toSession(opponent: Opponent, human: Side, state: GameState, seconds: number): ReversiSession {
  return { v: 1, opponent, human, state: { ...state, history: state.history.slice(-HISTORY_CAP) }, seconds };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
export const isSide = (v: unknown): v is Side => v === 'dark' || v === 'light';
const isCount = (v: unknown): boolean => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 64;

function isBoard(v: unknown): v is Board {
  return Array.isArray(v) && v.length === 64 && v.every((c) => c === null || isSide(c));
}

function isGameState(v: unknown): v is GameState {
  if (!isRecord(v) || !isBoard(v.board) || !isSide(v.toMove)) return false;
  if (!(v.lastMove === null || (typeof v.lastMove === 'number' && Number.isInteger(v.lastMove) && v.lastMove >= 0 && v.lastMove < 64))) return false;
  if (!(v.passed === null || isSide(v.passed))) return false;
  if (!Array.isArray(v.history) || v.history.length > HISTORY_CAP || !v.history.every(isBoard)) return false;
  if (v.result === null) {
    // A running game must be able to go on: the side to move has a legal move.
    return legalMoves(v.board, v.toMove).length > 0;
  }
  const r = v.result;
  return isRecord(r) && (r.winner === null || isSide(r.winner)) && isCount(r.dark) && isCount(r.light);
}

export function isReversiSession(v: unknown): v is ReversiSession {
  if (!isRecord(v) || v.v !== 1) return false;
  if (!OPPONENTS.includes(v.opponent as Opponent) || !isSide(v.human)) return false;
  if (typeof v.seconds !== 'number' || !Number.isFinite(v.seconds) || v.seconds < 0) return false;
  return isGameState(v.state);
}
