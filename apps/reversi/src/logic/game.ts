import { counts, flipsFor, initialBoard, legalMoves, opponent, type Board, type Side } from './board';

export type GameResult = { winner: Side | null; dark: number; light: number };

export type GameState = {
  board: Board;
  toMove: Side;
  lastMove: number | null;
  /** The side that had to pass after the last move (it has no legal move; `toMove` keeps the turn). */
  passed: Side | null;
  /** Boards before each move, oldest first (for undo). */
  history: Board[];
  result: null | GameResult;
};

export function newGame(): GameState {
  return { board: initialBoard(), toMove: 'dark', lastMove: null, passed: null, history: [], result: null };
}

export function play(state: GameState, sq: number): GameState {
  if (state.result) throw new Error('The game is over');
  const flips = flipsFor(state.board, state.toMove, sq);
  if (flips.length === 0) throw new Error(`Illegal move: ${sq}`);

  const board = state.board.slice();
  board[sq] = state.toMove;
  for (const f of flips) board[f] = state.toMove;
  const history = [...state.history, state.board];
  const next = opponent(state.toMove);
  const base = { board, lastMove: sq, history };

  if (legalMoves(board, next).length > 0) {
    return { ...base, toMove: next, passed: null, result: null };
  }
  if (legalMoves(board, state.toMove).length > 0) {
    return { ...base, toMove: state.toMove, passed: next, result: null };
  }
  const { dark, light } = counts(board);
  const winner = dark === light ? null : dark > light ? 'dark' : 'light';
  return { ...base, toMove: next, passed: null, result: { winner, dark, light } };
}
