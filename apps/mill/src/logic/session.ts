import type { DuelDifficulty } from '../arcade';
import { MILLS, POINTS, type Side } from './board';
import { HISTORY_LIMIT, legalMoves, PIECES_EACH, removable, type GameState } from './game';

/** Bump when the saved shape changes; older saves are then discarded. */
export const SESSION_SCHEMA = 1;

export type Opponent = 'pvp' | DuelDifficulty;
export type MillSession = { v: 1; opponent: Opponent; human: Side; state: GameState; seconds: number };

export const OPPONENTS: readonly Opponent[] = ['pvp', 'easy', 'medium', 'hard'];

export function toSession(opponent: Opponent, human: Side, state: GameState, seconds: number): MillSession {
  return { v: 1, opponent, human, state: { ...state, history: state.history.slice(-HISTORY_LIMIT) }, seconds };
}

const REASONS = ['pieces', 'blocked', 'repetition', 'quiet', 'resign'];

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
export const isSide = (v: unknown): v is Side => v === 'dark' || v === 'light';
const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const isPoint = (v: unknown): v is number => isInt(v, 0, POINTS - 1);

function isBoard(v: unknown): v is (Side | null)[] {
  return Array.isArray(v) && v.length === POINTS && v.every((c) => c === null || isSide(c));
}

const isMillLine = (v: unknown): boolean =>
  Array.isArray(v) && v.length === 3 && MILLS.some((line) => line.every((p, i) => p === v[i]));

/** Every field of a state except `history`, plus the piece counts (at most nine of a side in all). */
function isPosition(v: unknown): v is GameState {
  if (!isRecord(v) || !isBoard(v.board) || !isSide(v.toMove) || typeof v.pendingRemoval !== 'boolean') return false;
  const hand = v.inHand;
  if (!isRecord(hand) || !isInt(hand.light, 0, PIECES_EACH) || !isInt(hand.dark, 0, PIECES_EACH)) return false;
  for (const side of ['light', 'dark'] as const) {
    const onBoard = v.board.filter((c) => c === side).length;
    if (onBoard + (hand[side] as number) > PIECES_EACH) return false;
  }
  const last = v.lastMove;
  if (!(last === null || (isRecord(last) && (last.from === null || isPoint(last.from)) && isPoint(last.to)))) return false;
  if (!(v.millLine === null || isMillLine(v.millLine))) return false;
  if (!isInt(v.quietMoves, 0, 10_000)) return false;
  if (!isRecord(v.seen) || !Object.values(v.seen).every((n) => isInt(n, 1, 10_000))) return false;
  if (v.result === null) return true;
  const r = v.result;
  return isRecord(r) && (r.winner === null || isSide(r.winner)) && REASONS.includes(r.reason as string);
}

function isGameState(v: unknown): v is GameState {
  if (!isPosition(v)) return false;
  const history = (v as Record<string, unknown>).history;
  if (!Array.isArray(history) || history.length > HISTORY_LIMIT) return false;
  if (!history.every((h) => isPosition(h) && Array.isArray((h as GameState).history) && (h as GameState).history.length === 0)) return false;
  if (v.result !== null) return true;
  // A running game must be able to go on: a removal with something to take, or a legal move.
  if (v.pendingRemoval) return v.millLine !== null && removable(v).length > 0;
  return legalMoves(v).length > 0;
}

export function isMillSession(v: unknown): v is MillSession {
  if (!isRecord(v) || v.v !== 1) return false;
  if (!OPPONENTS.includes(v.opponent as Opponent) || !isSide(v.human)) return false;
  if (typeof v.seconds !== 'number' || !Number.isFinite(v.seconds) || v.seconds < 0) return false;
  return isGameState(v.state);
}
