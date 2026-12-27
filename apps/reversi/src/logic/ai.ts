import type { DuelDifficulty } from '../arcade';
import { legalMoves } from './board';
import { evaluateRaw, RAYS, toRaw, WEIGHTS, type RawBoard } from './evaluate';
import type { GameState } from './game';

/** Probability that easy plays a random legal move instead of the greedy one. */
const EASY_RANDOM = 0.35;
const MEDIUM_DEPTH = 4;
const HARD_DEPTH = 8;
/** Exact solve from this many empty squares downward (hard only). */
const SOLVE_EMPTIES = 12;
const WIN = 1000;
/** Minimum time the depth-limited fallback gets after a timed-out endgame solve. */
const FALLBACK_FLOOR_MS = 8;

/** Squares best-first (corners first, X-squares last): iterating in this order orders moves. */
const ORDER: number[] = Array.from({ length: 64 }, (_, i) => i).sort((a, b) => WEIGHTS[b] - WEIGHTS[a] || a - b);

/** @internal exported for tests. */
export class Timeout extends Error {}

/** @internal */
export type Clock = { deadline: number; nodes: number };

function tick(clock: Clock): void {
  if ((++clock.nodes & 1023) === 0 && performance.now() > clock.deadline) throw new Timeout();
}

/** Flips `me` would make at `sq` (written into `out`, returns count); 0 when illegal. */
function flipsInto(b: RawBoard, me: number, sq: number, out: number[]): number {
  let n = 0;
  const rays = RAYS[sq];
  for (let d = 0; d < rays.length; d++) {
    const ray = rays[d];
    let i = 0;
    while (i < ray.length && b[ray[i]] === -me) i++;
    if (i > 0 && i < ray.length && b[ray[i]] === me) {
      for (let k = 0; k < i; k++) out[n++] = ray[k];
    }
  }
  return n;
}

function movesOf(b: RawBoard, me: number): number[] {
  const moves: number[] = [];
  const scratch: number[] = [];
  for (const sq of ORDER) if (b[sq] === 0 && flipsInto(b, me, sq, scratch) > 0) moves.push(sq);
  return moves;
}

function discDiff(b: RawBoard, me: number): number {
  let d = 0;
  for (let i = 0; i < 64; i++) d += b[i] * me;
  return d;
}

/** Negamax α-β. `exact` searches to the end and returns the final disc difference. */
function negamax(
  b: RawBoard, me: number, depth: number, alpha: number, beta: number,
  exact: boolean, clock: Clock, passed = false,
): number {
  tick(clock);
  if (!exact && depth === 0) return evaluateRaw(b, me);
  const moves = movesOf(b, me);
  if (moves.length === 0) {
    if (passed) {
      const diff = discDiff(b, me);
      return exact ? diff : diff === 0 ? 0 : Math.sign(diff) * WIN + diff;
    }
    return -negamax(b, -me, depth, -beta, -alpha, exact, clock, true);
  }
  const flips: number[] = [];
  for (const sq of moves) {
    const n = flipsInto(b, me, sq, flips);
    b[sq] = me;
    for (let k = 0; k < n; k++) b[flips[k]] = me;
    let v: number;
    try {
      v = -negamax(b, -me, depth - 1, -beta, -alpha, exact, clock);
    } finally {
      // Undo even when a Timeout unwinds through here, so the shared board is never left corrupted.
      for (let k = 0; k < n; k++) b[flips[k]] = -me;
      b[sq] = 0;
    }
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return alpha;
}

/** Best root move (and its value) searching `moves` in the given order. @internal exported for tests. */
export function searchRoot(
  b: RawBoard, me: number, moves: number[], depth: number, exact: boolean, clock: Clock,
): { move: number; value: number } {
  let alpha = -Infinity;
  let best = moves[0];
  const flips: number[] = [];
  for (const sq of moves) {
    const n = flipsInto(b, me, sq, flips);
    b[sq] = me;
    for (let k = 0; k < n; k++) b[flips[k]] = me;
    let v: number;
    try {
      v = -negamax(b, -me, depth - 1, -Infinity, -alpha, exact, clock);
    } finally {
      for (let k = 0; k < n; k++) b[flips[k]] = -me;
      b[sq] = 0;
    }
    if (v > alpha) {
      alpha = v;
      best = sq;
    }
  }
  return { move: best, value: alpha };
}

function greedy(b: RawBoard, me: number, moves: number[]): number {
  let best = moves[0];
  let bestValue = -Infinity;
  const flips: number[] = [];
  for (const sq of moves) {
    const n = flipsInto(b, me, sq, flips);
    b[sq] = me;
    for (let k = 0; k < n; k++) b[flips[k]] = me;
    const v = -evaluateRaw(b, -me);
    for (let k = 0; k < n; k++) b[flips[k]] = -me;
    b[sq] = 0;
    if (v > bestValue) {
      bestValue = v;
      best = sq;
    }
  }
  return best;
}

/**
 * Pick a move for the side to move. easy: depth 1, 35 % random; medium: iterative deepening
 * to depth 4; hard: up to depth 8 within `budgetMs`, exact solve at ≤ 12 empty squares.
 * Deterministic for a given `rng` (only easy consumes it).
 */
export function chooseMove(state: GameState, difficulty: DuelDifficulty, rng: () => number, budgetMs = 400): number {
  const legal = legalMoves(state.board, state.toMove);
  if (legal.length === 0) throw new Error('No legal move');
  if (legal.length === 1) return legal[0];

  const me = state.toMove === 'dark' ? 1 : -1;
  const b = toRaw(state.board);
  const moves = movesOf(b, me);

  if (difficulty === 'easy') {
    if (rng() < EASY_RANDOM) return legal[Math.floor(rng() * legal.length)];
    return greedy(b, me, moves);
  }

  const start = performance.now();
  const clock: Clock = { deadline: start + budgetMs, nodes: 0 };
  let empties = 0;
  for (let i = 0; i < 64; i++) if (b[i] === 0) empties++;

  if (difficulty === 'hard' && empties <= SOLVE_EMPTIES) {
    try {
      return searchRoot(b, me, moves, empties, true, clock).move;
    } catch (e) {
      if (!(e instanceof Timeout)) throw e;
      // Fall through to the depth-limited search on what is left of the original budget; the small
      // floor guarantees a sensible shallow answer even when the solve used everything.
      clock.deadline = Math.max(clock.deadline, performance.now() + FALLBACK_FLOOR_MS);
    }
  }

  const maxDepth = difficulty === 'hard' ? HARD_DEPTH : MEDIUM_DEPTH;
  let ordered = moves;
  let best = moves[0];
  for (let depth = 1; depth <= maxDepth; depth++) {
    if (depth > 1 && performance.now() > clock.deadline) break;
    try {
      // The first iteration is shallow enough to always finish; later ones may time out.
      const run = depth === 1 ? { deadline: Infinity, nodes: 0 } : clock;
      const result = searchRoot(b, me, ordered, depth, false, run);
      best = result.move;
      ordered = [best, ...ordered.filter((m) => m !== best)];
    } catch (e) {
      if (!(e instanceof Timeout)) throw e;
      break;
    }
  }
  return best;
}
