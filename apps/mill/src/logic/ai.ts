import type { DuelDifficulty } from '../arcade';
import { ADJACENT, MILLS_AT, POINTS } from './board';
import { evaluateRaw, codeOf, toRaw, WIN, type Code, type RawPosition } from './evaluate';
import { legalMoves, play, removable, type GameState } from './game';
import { seededRng } from './rng';

/** A move and, when it closes a mill, the opponent piece to take. */
export type AiAction = { move: { from: number | null; to: number }; remove: number | null };

/** Probability that easy plays a random legal action instead of searching. */
const EASY_RANDOM = 0.3;
const EASY_DEPTH = 2;
const MEDIUM_DEPTH = 4;
const HARD_DEPTH = 8;
/** Scores beyond this are wins/losses at some distance (`WIN - ply`). */
const MATE = WIN - 1000;
/** Nodes between clock reads. */
const CLOCK_EVERY = 255;
/** The transposition table is dropped once it grows past this many entries. */
const TT_LIMIT = 400_000;

// An action is one integer: ((from + 1) * 25 + (to + 1)) * 25 + (remove + 1), with -1 for "none"
// (from: placing from the hand; to: no move, a removal on its own).
const encode = (from: number, to: number, rem: number) => ((from + 1) * 25 + (to + 1)) * 25 + (rem + 1);
const remOf = (a: number) => (a % 25) - 1;
const toOf = (a: number) => (Math.floor(a / 25) % 25) - 1;
const fromOf = (a: number) => Math.floor(a / 625) - 1;

const toAction = (a: number): AiAction => ({
  move: { from: fromOf(a) < 0 ? null : fromOf(a), to: toOf(a) },
  remove: remOf(a) < 0 ? null : remOf(a),
});

/** @internal exported for tests. */
export class Timeout extends Error {}

type Entry = { depth: number; value: number; flag: 0 | 1 | 2; best: number };
const EXACT = 0;
const LOWER = 1;
const UPPER = 2;

type Search = {
  pos: RawPosition;
  deadline: number;
  now: () => number;
  nodes: number;
  tt: Map<number, Entry>;
};

function tick(ctx: Search): void {
  if ((++ctx.nodes & CLOCK_EVERY) === 0 && ctx.now() > ctx.deadline) throw new Timeout();
}

// Zobrist keys from a fixed seed: two 32-bit halves folded into one safe integer.
const zobrist = (() => {
  const rng = seededRng(0x5eed);
  const word = () => Math.floor(rng() * 2 ** 32);
  const table = (n: number) => Array.from({ length: n }, () => [word(), word()] as const);
  return { cell: table(POINTS * 3), hand: table(10 * 10), side: table(3) };
})();

function hashOf(pos: RawPosition, side: Code): number {
  const { b, hand } = pos;
  let h1 = zobrist.side[side][0];
  let h2 = zobrist.side[side][1];
  for (let p = 0; p < POINTS; p++) {
    if (b[p] === 0) continue;
    const z = zobrist.cell[p * 3 + b[p]];
    h1 ^= z[0];
    h2 ^= z[1];
  }
  const z = zobrist.hand[hand[1] * 10 + hand[2]];
  h1 = (h1 ^ z[0]) >>> 0;
  h2 = (h2 ^ z[1]) >>> 0;
  return h1 * 2 ** 21 + (h2 & 0x1fffff);
}

const closesMill = (b: Int8Array, to: number, side: number) =>
  MILLS_AT[to].some((line) => b[line[0]] === side && b[line[1]] === side && b[line[2]] === side);

const inMill = (b: Int8Array, p: number) => closesMill(b, p, b[p]);

/** Opponent pieces that may be taken (outside mills unless every one is in a mill), as in the engine. */
function removablePoints(b: Int8Array, victim: number): number[] {
  const all: number[] = [];
  const loose: number[] = [];
  for (let p = 0; p < POINTS; p++) {
    if (b[p] !== victim) continue;
    all.push(p);
    if (!inMill(b, p)) loose.push(p);
  }
  return loose.length > 0 ? loose : all;
}

/** Lines through `p` where `side` has two pieces and the third point is empty. */
function twosThrough(b: Int8Array, p: number, side: number): number {
  let n = 0;
  for (const line of MILLS_AT[p]) {
    let mine = 0;
    let empty = 0;
    for (let k = 0; k < 3; k++) {
      if (b[line[k]] === side) mine++;
      else if (b[line[k]] === 0) empty++;
    }
    if (mine === 2 && empty === 1) n++;
  }
  return n;
}

/** All actions for `side`, best-looking first (the transposition-table move leads). */
function actionsFor(pos: RawPosition, side: Code, first = -1): number[] {
  const { b, hand, count } = pos;
  const op = 3 - side;
  const actions: number[] = [];
  const scores: number[] = [];
  let victims: number[] | null = null;

  const add = (from: number, to: number) => {
    // Opponent threats through `to` are measured before our piece lands there.
    const blocks = twosThrough(b, to, op);
    if (from >= 0) b[from] = 0;
    b[to] = side;
    const mill = closesMill(b, to, side);
    const own = mill ? 0 : twosThrough(b, to, side);
    b[to] = 0;
    if (from >= 0) b[from] = side;
    if (mill) {
      victims ??= removablePoints(b, op);
      if (victims.length > 0) {
        for (const r of victims) {
          actions.push(encode(from, to, r));
          scores.push(10_000 + 100 * twosThrough(b, r, op) + blocks * 10);
        }
        return;
      }
    }
    actions.push(encode(from, to, -1));
    scores.push(blocks * 500 + own * 50);
  };

  if (hand[side] > 0) {
    for (let to = 0; to < POINTS; to++) if (b[to] === 0) add(-1, to);
  } else if (count[side] === 3) {
    for (let from = 0; from < POINTS; from++) {
      if (b[from] !== side) continue;
      for (let to = 0; to < POINTS; to++) if (b[to] === 0) add(from, to);
    }
  } else {
    for (let from = 0; from < POINTS; from++) {
      if (b[from] !== side) continue;
      for (const to of ADJACENT[from]) if (b[to] === 0) add(from, to);
    }
  }

  const order = actions.map((_, i) => i);
  order.sort((x, y) => (actions[y] === first ? 1 : 0) - (actions[x] === first ? 1 : 0) || scores[y] - scores[x]);
  return order.map((i) => actions[i]);
}

/** Removal-only actions for a turn whose mill is already on the board. */
function removalsFor(pos: RawPosition, side: Code): number[] {
  const op = 3 - side;
  const victims = removablePoints(pos.b, op);
  return victims
    .map((r) => ({ a: encode(-1, -1, r), s: twosThrough(pos.b, r, op) }))
    .sort((x, y) => y.s - x.s)
    .map((v) => v.a);
}

/** Plays `a` for `side` in place. */
function make(pos: RawPosition, side: Code, a: number): void {
  const from = fromOf(a);
  const to = toOf(a);
  const rem = remOf(a);
  if (to >= 0) {
    if (from >= 0) pos.b[from] = 0;
    else {
      pos.hand[side]--;
      pos.count[side]++;
    }
    pos.b[to] = side;
  }
  if (rem >= 0) {
    pos.b[rem] = 0;
    pos.count[3 - side]--;
  }
}

/** Takes back `make(pos, side, a)`. */
function unmake(pos: RawPosition, side: Code, a: number): void {
  const from = fromOf(a);
  const to = toOf(a);
  const rem = remOf(a);
  if (rem >= 0) {
    pos.b[rem] = 3 - side;
    pos.count[3 - side]++;
  }
  if (to >= 0) {
    pos.b[to] = 0;
    if (from >= 0) pos.b[from] = side;
    else {
      pos.hand[side]++;
      pos.count[side]--;
    }
  }
}

/** Whether `side`, about to move, has lost (the engine's end-of-turn rules, minus the draws). */
function hasLost(pos: RawPosition, side: number): boolean {
  const { b, hand, count } = pos;
  if (hand[side] + count[side] < 3) return true;
  if (hand[side] > 0 || count[side] === 3) return false;
  for (let p = 0; p < POINTS; p++) {
    if (b[p] !== side) continue;
    for (const q of ADJACENT[p]) if (b[q] === 0) return false;
  }
  return true;
}

const toTT = (v: number, ply: number) => (v > MATE ? v + ply : v < -MATE ? v - ply : v);
const fromTT = (v: number, ply: number) => (v > MATE ? v - ply : v < -MATE ? v + ply : v);

/** Value of `a` for `side`: a win at once, or the negated reply search. Always undoes the action. */
function valueOf(ctx: Search, side: Code, a: number, depth: number, alpha: number, beta: number, ply: number): number {
  make(ctx.pos, side, a);
  try {
    const op = (3 - side) as Code;
    return hasLost(ctx.pos, op) ? WIN - ply - 1 : -negamax(ctx, op, depth - 1, -beta, -alpha, ply + 1);
  } finally {
    // Undo even when a Timeout unwinds through here, so the shared position is never left corrupted.
    unmake(ctx.pos, side, a);
  }
}

function negamax(ctx: Search, side: Code, depth: number, alpha: number, beta: number, ply: number): number {
  tick(ctx);
  if (depth === 0) return evaluateRaw(ctx.pos, side);

  const key = hashOf(ctx.pos, side);
  const entry = ctx.tt.get(key);
  if (entry && entry.depth >= depth) {
    const v = fromTT(entry.value, ply);
    if (entry.flag === EXACT) return v;
    if (entry.flag === LOWER && v >= beta) return v;
    if (entry.flag === UPPER && v <= alpha) return v;
  }

  const alpha0 = alpha;
  const actions = actionsFor(ctx.pos, side, entry ? entry.best : -1);
  let best = -Infinity;
  let bestAction = actions[0];
  for (const a of actions) {
    const v = valueOf(ctx, side, a, depth, alpha, beta, ply);
    if (v > best) {
      best = v;
      bestAction = a;
    }
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }

  if (ctx.tt.size > TT_LIMIT) ctx.tt.clear();
  const flag = best <= alpha0 ? UPPER : best >= beta ? LOWER : EXACT;
  ctx.tt.set(key, { depth, value: toTT(best, ply), flag, best: bestAction });
  return best;
}

/** Best root action searching `actions` in the given order. */
function searchRoot(ctx: Search, side: Code, actions: number[], depth: number): number {
  let alpha = -Infinity;
  let best = actions[0];
  for (const a of actions) {
    const v = valueOf(ctx, side, a, depth, alpha, Infinity, 0);
    if (v > alpha) {
      alpha = v;
      best = a;
    }
  }
  return best;
}

/**
 * Iterative deepening from depth 1 to `maxDepth`. The first iteration runs without a deadline (it is
 * one ply, so always cheap); a later one that times out is discarded and the last finished answer kept.
 */
function deepen(ctx: Search, side: Code, actions: number[], maxDepth: number): number {
  const deadline = ctx.deadline;
  let ordered = actions;
  let best = actions[0];
  for (let depth = 1; depth <= maxDepth; depth++) {
    if (depth > 1 && ctx.now() > deadline) break;
    ctx.deadline = depth === 1 ? Infinity : deadline;
    try {
      best = searchRoot(ctx, side, ordered, depth);
      ordered = [best, ...ordered.filter((a) => a !== best)];
    } catch (e) {
      if (!(e instanceof Timeout)) throw e;
      break;
    }
  }
  return best;
}

function search(
  state: GameState, actions: number[], difficulty: DuelDifficulty, budgetMs: number, now: () => number,
): number {
  const ctx: Search = {
    pos: toRaw(state),
    deadline: difficulty === 'easy' ? Infinity : now() + budgetMs,
    now,
    nodes: 0,
    tt: new Map(),
  };
  const side = codeOf(state.toMove);
  if (difficulty === 'easy') return searchRoot(ctx, side, actions, EASY_DEPTH);
  return deepen(ctx, side, actions, difficulty === 'hard' ? HARD_DEPTH : MEDIUM_DEPTH);
}

/** Every legal action (move times removal) of the side to move, in search order. @internal exported for tests. */
export function actionsOf(state: GameState): AiAction[] {
  if (state.result || state.pendingRemoval) return [];
  return actionsFor(toRaw(state), codeOf(state.toMove)).map(toAction);
}

const pick = <T>(items: T[], rng: () => number): T => items[Math.floor(rng() * items.length)];

/**
 * Pick a whole turn for the side to move: a move and, if it closes a mill, the removal.
 * easy: depth 2, 30 % random legal action; medium: iterative deepening to depth 4; hard: up to
 * depth 8. medium and hard stop deepening at `budgetMs` (wall clock via `now`) and keep the last
 * finished depth. Only easy consumes `rng`. Throws on a finished game or a pending removal (see
 * `chooseRemoval`).
 */
export function chooseAction(
  state: GameState, difficulty: DuelDifficulty, rng: () => number, budgetMs = 400,
  now: () => number = () => performance.now(),
): AiAction {
  if (state.result) throw new Error('The game is over');
  if (state.pendingRemoval) throw new Error('A removal is pending: use chooseRemoval');
  const actions = actionsFor(toRaw(state), codeOf(state.toMove));
  if (actions.length === 1) return toAction(actions[0]);

  if (difficulty === 'easy' && rng() < EASY_RANDOM) {
    const move = pick(legalMoves(state), rng);
    const after = play(state, move);
    return { move, remove: after.pendingRemoval ? pick(removable(after), rng) : null };
  }
  return toAction(search(state, actions, difficulty, budgetMs, now));
}

/** Pick the piece to take when a mill is already closed and the removal is pending. */
export function chooseRemoval(
  state: GameState, difficulty: DuelDifficulty, rng: () => number, budgetMs = 400,
  now: () => number = () => performance.now(),
): number {
  if (state.result || !state.pendingRemoval) throw new Error('No removal is pending');
  const actions = removalsFor(toRaw(state), codeOf(state.toMove));
  if (actions.length === 1) return remOf(actions[0]);
  if (difficulty === 'easy' && rng() < EASY_RANDOM) return pick(removable(state), rng);
  return remOf(search(state, actions, difficulty, budgetMs, now));
}
