import { initialBoard } from './board';
import { drawReason } from './draw';
import { legalMoves, type Move } from './moves';
import type { Board, Side, Variant } from './types';

export type GameResult = {
  winner: Side | null;
  reason: 'noMoves' | 'repetition' | 'kingMoves' | 'agreed' | 'resigned';
};

/** `history` holds the `positionKey` of every position so far, the current one last. */
export type GameState = {
  board: Board;
  toMove: Side;
  history: string[];
  quietKingMoves: number;
  result: null | GameResult;
};

const other = (side: Side): Side => (side === 'white' ? 'black' : 'white');

/** Compact identity of a position: variant, side to move and every square. */
export function positionKey(board: Board, toMove: Side): string {
  let key = (board.variant === 'hu8' ? '8' : 'X') + (toMove === 'white' ? 'w' : 'b');
  for (const p of board.squares) key += !p ? '.' : p.side === 'white' ? (p.king ? 'W' : 'w') : p.king ? 'B' : 'b';
  return key;
}

export function newGame(variant: Variant): GameState {
  const board = initialBoard(variant);
  return { board, toMove: 'white', history: [positionKey(board, 'white')], quietKingMoves: 0, result: null };
}

/** The board after `move` (captured pieces removed, promotion applied); `board` is not changed. */
export function boardAfter(board: Board, move: Move): Board {
  const squares = board.squares.slice();
  const piece = squares[move.from];
  if (!piece) throw new Error(`no piece on square ${move.from}`);
  squares[move.from] = null;
  for (const c of move.captures) squares[c] = null;
  squares[move.path[move.path.length - 1]!] = move.promotes ? { side: piece.side, king: true } : piece;
  return { ...board, squares };
}

/**
 * Plays `move` (one of `legalMoves(state.board, state.toMove)`) and decides the
 * result: the side left without legal moves loses; threefold repetition and the
 * quiet-king-move limit are draws.
 */
export function applyMove(state: GameState, move: Move): GameState {
  if (state.result) throw new Error('the game is over');
  const movedKing = state.board.squares[move.from]?.king === true;
  const board = boardAfter(state.board, move);
  const toMove = other(state.toMove);
  const history = [...state.history, positionKey(board, toMove)];
  const quietKingMoves = movedKing && move.captures.length === 0 ? state.quietKingMoves + 1 : 0;

  let result: GameResult | null = null;
  if (legalMoves(board, toMove).length === 0) result = { winner: state.toMove, reason: 'noMoves' };
  else {
    const reason = drawReason(history, quietKingMoves, board.variant);
    if (reason) result = { winner: null, reason };
  }
  return { board, toMove, history, quietKingMoves, result };
}

/** `side` gives up: the other side wins (reason `resigned`). */
export function resign(state: GameState, side: Side): GameState {
  if (state.result) throw new Error('the game is over');
  return { ...state, result: { winner: other(side), reason: 'resigned' } };
}

/** Both sides agree to a draw (reason `agreed`). */
export function agreeDraw(state: GameState): GameState {
  if (state.result) throw new Error('the game is over');
  return { ...state, result: { winner: null, reason: 'agreed' } };
}
