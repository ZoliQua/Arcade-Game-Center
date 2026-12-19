import type { DuelDifficulty } from '../arcade';
import { evaluate } from './evaluate';
import { boardAfter, type GameState } from './game';
import { legalMoves, type Move } from './moves';
import type { Board, Side } from './types';

/** Score of a won position (minus the plies needed, so quicker wins score higher). */
const WIN = 100_000;
const INF = 1_000_000;
/** Hard stop for capture extensions below the nominal depth. */
const MAX_PLY = 64;
/** Share of easy moves picked at random. */
const EASY_RANDOM = 0.3;
/** Evaluation at or below which the AI accepts a draw offer. */
const DRAW_ACCEPT = -50;

const other = (side: Side): Side => (side === 'white' ? 'black' : 'white');

class Timeout extends Error {}

type Ctx = { deadline: number; checkTime: boolean; nodes: number };

/** Longer captures first, then promotions; stable otherwise (keeps the caller's order). */
function ordered(moves: Move[]): Move[] {
  return moves
    .map((m, i) => ({ m, i, k: m.captures.length * 10 + (m.promotes ? 5 : 0) }))
    .sort((a, b) => b.k - a.k || a.i - b.i)
    .map((x) => x.m);
}

/**
 * Negamax α-β. Below the nominal depth the search goes on while the side to move
 * has captures (they are mandatory, so this is the whole quiescence search).
 */
function search(board: Board, side: Side, depth: number, alpha: number, beta: number, ply: number, ctx: Ctx): number {
  if (ctx.checkTime && (++ctx.nodes & 511) === 0 && performance.now() > ctx.deadline) throw new Timeout();
  const moves = legalMoves(board, side);
  if (moves.length === 0) return -WIN + ply;
  if (depth <= 0 && (moves[0]!.captures.length === 0 || ply >= MAX_PLY)) return evaluate(board, side);
  let best = -INF;
  for (const m of ordered(moves)) {
    const score = -search(boardAfter(board, m), other(side), depth - 1, -beta, -alpha, ply + 1, ctx);
    if (score > best) {
      best = score;
      if (score > alpha) {
        alpha = score;
        if (alpha >= beta) break;
      }
    }
  }
  return best;
}

/** Fisher–Yates on a copy, driven by `rng` (the tie-break between equal moves). */
function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function maxDepth(state: GameState, difficulty: DuelDifficulty): number {
  if (difficulty === 'easy') return 2;
  if (difficulty === 'medium') return 4;
  return state.board.variant === 'hu8' ? 8 : 6;
}

/**
 * The AI's move for `state.toMove`. easy: depth 2, 30 % of the time a random legal
 * move; medium: iterative deepening to depth 4; hard: to depth 8 (hu8) / 6 (intl10).
 * Depths beyond the first stop when `budgetMs` runs out and the last completed depth
 * decides. All randomness (easy's random pick, ties) comes from `rng`.
 */
export function chooseMove(state: GameState, difficulty: DuelDifficulty, rng: () => number, budgetMs = 400): Move {
  const moves = legalMoves(state.board, state.toMove);
  if (moves.length === 0) throw new Error('no legal move');
  if (difficulty === 'easy' && rng() < EASY_RANDOM) return moves[Math.floor(rng() * moves.length)]!;
  if (moves.length === 1) return moves[0]!;

  const ctx: Ctx = { deadline: performance.now() + budgetMs, checkTime: false, nodes: 0 };
  const side = state.toMove;
  let root = ordered(shuffled(moves, rng));
  let best = root[0]!;
  const limit = maxDepth(state, difficulty);
  for (let depth = 1; depth <= limit; depth++) {
    ctx.checkTime = depth > 1;
    let alpha = -INF;
    let bestHere = root[0]!;
    try {
      for (const m of root) {
        const score = -search(boardAfter(state.board, m), other(side), depth - 1, -INF, -alpha, 1, ctx);
        if (score > alpha) {
          alpha = score;
          bestHere = m;
        }
      }
    } catch (e) {
      if (e instanceof Timeout) break;
      throw e;
    }
    best = bestHere;
    if (Math.abs(alpha) >= WIN - MAX_PLY * 2) break;
    root = [best, ...root.filter((m) => m !== best)];
  }
  return best;
}

/** True when the position looks clearly bad for `side` (evaluation ≤ −50). */
export function acceptsDraw(state: GameState, side: Side): boolean {
  return evaluate(state.board, side) <= DRAW_ACCEPT;
}
