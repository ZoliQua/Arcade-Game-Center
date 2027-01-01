import { ADJACENT, MILLS, POINTS, type Side } from './board';
import type { GameState } from './game';

/** A won (or lost) position. */
export const WIN = 10000;

/** Heuristic weights, in centi-pieces. */
export const WEIGHTS = {
  piece: 100,
  mill: 25,
  openTwo: 15,
  blocked: 8,
  mobility: 3,
} as const;

/** Raw cells: 0 empty, 1 light, 2 dark. `hand` and `count` are indexed by the same codes (slot 0 unused). */
export type RawPosition = { b: Int8Array; hand: Int8Array; count: Int8Array };
export type Code = 1 | 2;

export const codeOf = (side: Side): Code => (side === 'light' ? 1 : 2);

export function toRaw(state: GameState): RawPosition {
  const b = new Int8Array(POINTS);
  const count = new Int8Array(3);
  for (let p = 0; p < POINTS; p++) {
    const c = state.board[p];
    if (c === null) continue;
    b[p] = codeOf(c);
    count[b[p]]++;
  }
  const hand = Int8Array.of(0, state.inHand.light, state.inHand.dark);
  return { b, hand, count };
}

/**
 * Static value for `me` (positive is good): pieces, closed mills and open two-in-a-lines for both
 * sides, plus slide mobility and blocked pieces for a side that does not fly.
 */
export function evaluateRaw(pos: RawPosition, me: Code): number {
  const { b, hand, count } = pos;
  const op = 3 - me;
  let score = (count[me] + hand[me] - count[op] - hand[op]) * WEIGHTS.piece;

  for (let i = 0; i < MILLS.length; i++) {
    const line = MILLS[i];
    let mine = 0;
    let theirs = 0;
    let empty = 0;
    for (let k = 0; k < 3; k++) {
      const c = b[line[k]];
      if (c === 0) empty++;
      else if (c === me) mine++;
      else theirs++;
    }
    if (mine === 3) score += WEIGHTS.mill;
    else if (mine === 2 && empty === 1) score += WEIGHTS.openTwo;
    if (theirs === 3) score -= WEIGHTS.mill;
    else if (theirs === 2 && empty === 1) score -= WEIGHTS.openTwo;
  }

  let mobilityMe = 0;
  let mobilityOp = 0;
  let blockedMe = 0;
  let blockedOp = 0;
  for (let p = 0; p < POINTS; p++) {
    const c = b[p];
    if (c === 0) continue;
    let free = 0;
    const next = ADJACENT[p];
    for (let k = 0; k < next.length; k++) if (b[next[k]] === 0) free++;
    if (c === me) {
      mobilityMe += free;
      if (free === 0) blockedMe++;
    } else {
      mobilityOp += free;
      if (free === 0) blockedOp++;
    }
  }
  // A flying side is never short of moves, so these terms only count for a side that slides (or will).
  const flies = (side: number) => hand[side] === 0 && count[side] === 3;
  if (!flies(me)) score += mobilityMe * WEIGHTS.mobility - blockedMe * WEIGHTS.blocked;
  if (!flies(op)) score -= mobilityOp * WEIGHTS.mobility - blockedOp * WEIGHTS.blocked;
  return score;
}

/** Value of `state` for `side`: ±WIN for a finished game, 0 for a draw, otherwise the heuristic. */
export function evaluate(state: GameState, side: Side): number {
  if (state.result) {
    const { winner } = state.result;
    return winner === null ? 0 : winner === side ? WIN : -WIN;
  }
  return evaluateRaw(toRaw(state), codeOf(side));
}
