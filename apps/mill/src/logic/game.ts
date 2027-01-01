import { ADJACENT, MILLS_AT, opponent, POINTS, type Line, type Side } from './board';

export type Phase = 'place' | 'move';
export type Move = { from: number | null; to: number };
export type GameResult = {
  winner: Side | null;
  reason: 'pieces' | 'blocked' | 'repetition' | 'quiet' | 'resign';
};

export type GameState = {
  board: (Side | null)[];
  toMove: Side;
  inHand: Record<Side, number>;
  /** The side to move has just closed a mill and must now remove an opponent piece. */
  pendingRemoval: boolean;
  lastMove: { from: number | null; to: number } | null;
  /** The mill closed by the last move. Deliberately kept visible through the removal and the opponent's turn, until the next move replaces it. */
  millLine: Line | null;
  /** Plies in the move/fly phase since the last mill or placement; 100 is a draw. */
  quietMoves: number;
  /** Positions after completed turns in the move/fly phase, with their counts. */
  seen: Record<string, number>;
  /** Earlier states, oldest first, each stored with an empty `history`; capped at HISTORY_LIMIT. */
  history: GameState[];
  result: null | GameResult;
};

export const PIECES_EACH = 9;
export const HISTORY_LIMIT = 60;
export const QUIET_LIMIT = 100;
export const REPETITIONS = 3;

export function newGame(): GameState {
  return {
    board: Array<Side | null>(POINTS).fill(null),
    toMove: 'light',
    inHand: { light: PIECES_EACH, dark: PIECES_EACH },
    pendingRemoval: false,
    lastMove: null,
    millLine: null,
    quietMoves: 0,
    seen: {},
    history: [],
    result: null,
  };
}

const onBoard = (board: (Side | null)[], side: Side) => board.reduce((n, c) => (c === side ? n + 1 : n), 0);

/** Pieces a side still has: on the board plus in hand. */
export const piecesOf = (state: GameState, side: Side): number => onBoard(state.board, side) + state.inHand[side];

export function phaseOf(state: GameState, side: Side): Phase | 'fly' {
  if (state.inHand[side] > 0) return 'place';
  return onBoard(state.board, side) === 3 ? 'fly' : 'move';
}

function movesFor(state: GameState, side: Side): Move[] {
  const { board } = state;
  const moves: Move[] = [];
  const phase = phaseOf(state, side);
  if (phase === 'place') {
    for (let to = 0; to < POINTS; to++) if (board[to] === null) moves.push({ from: null, to });
    return moves;
  }
  for (let from = 0; from < POINTS; from++) {
    if (board[from] !== side) continue;
    if (phase === 'fly') {
      for (let to = 0; to < POINTS; to++) if (board[to] === null) moves.push({ from, to });
    } else {
      for (const to of ADJACENT[from]) if (board[to] === null) moves.push({ from, to });
    }
  }
  return moves;
}

/** Moves for the side to move; empty once the game is over or while a removal is pending. */
export function legalMoves(state: GameState): Move[] {
  if (state.result || state.pendingRemoval) return [];
  return movesFor(state, state.toMove);
}

const inMill = (board: (Side | null)[], point: number, side: Side) =>
  MILLS_AT[point].some((line) => line.every((p) => board[p] === side));

/** Opponent pieces that may be taken: those outside a mill, or all of them when every one is in a mill. */
export function removable(state: GameState): number[] {
  const victim = opponent(state.toMove);
  const all: number[] = [];
  for (let p = 0; p < POINTS; p++) if (state.board[p] === victim) all.push(p);
  const loose = all.filter((p) => !inMill(state.board, p, victim));
  return loose.length > 0 ? loose : all;
}

const strip = (state: GameState): GameState => ({ ...state, history: [] });

const key = (state: GameState) =>
  `${state.board.map((c) => (c === 'light' ? 'L' : c === 'dark' ? 'D' : '.')).join('')} ${state.toMove[0]} ${state.inHand.light}/${state.inHand.dark}`;

/** Hands the turn to the opponent and decides whether the game is over. */
function endTurn(state: GameState): GameState {
  const mover = state.toMove;
  const next = opponent(mover);
  let s: GameState = { ...state, toMove: next, pendingRemoval: false };

  if (piecesOf(s, next) < 3) return { ...s, result: { winner: mover, reason: 'pieces' } };
  if (phaseOf(s, next) === 'move' && movesFor(s, next).length === 0) {
    return { ...s, result: { winner: mover, reason: 'blocked' } };
  }
  if (s.inHand.light === 0 && s.inHand.dark === 0) {
    const k = key(s);
    const count = (s.seen[k] ?? 0) + 1;
    s = { ...s, seen: { ...s.seen, [k]: count } };
    if (count >= REPETITIONS) return { ...s, result: { winner: null, reason: 'repetition' } };
  }
  if (s.quietMoves >= QUIET_LIMIT) return { ...s, result: { winner: null, reason: 'quiet' } };
  return s;
}

export function play(state: GameState, move: Move): GameState {
  if (state.result) throw new Error('The game is over');
  if (state.pendingRemoval) throw new Error('A piece must be removed first');
  const legal = legalMoves(state).some((m) => m.from === move.from && m.to === move.to);
  if (!legal) throw new Error(`Illegal move: ${move.from ?? 'hand'} -> ${move.to}`);

  const side = state.toMove;
  const board = state.board.slice();
  if (move.from !== null) board[move.from] = null;
  board[move.to] = side;
  const inHand = { ...state.inHand };
  if (move.from === null) inHand[side] -= 1;

  const millLine = MILLS_AT[move.to].find((line) => line.every((p) => board[p] === side)) ?? null;
  const base: GameState = {
    ...state,
    board,
    inHand,
    lastMove: { from: move.from, to: move.to },
    millLine,
    quietMoves: millLine || move.from === null ? 0 : state.quietMoves + 1,
    history: [...state.history, strip(state)].slice(-HISTORY_LIMIT),
  };
  // A mill only matters if there is something to take (placing with nothing of theirs on the board yet).
  if (millLine && removable(base).length > 0) return { ...base, pendingRemoval: true };
  return endTurn(base);
}

export function remove(state: GameState, point: number): GameState {
  if (state.result) throw new Error('The game is over');
  if (!state.pendingRemoval) throw new Error('No removal is pending');
  if (!removable(state).includes(point)) throw new Error(`Cannot remove point ${point}`);
  const board = state.board.slice();
  board[point] = null;
  return endTurn({ ...state, board });
}

/** `side` gives up; a game that already has a result is returned unchanged. */
export function resign(state: GameState, side: Side): GameState {
  if (state.result) return state;
  return { ...state, pendingRemoval: false, result: { winner: opponent(side), reason: 'resign' } };
}
