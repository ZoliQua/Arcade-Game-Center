import type { Move } from './moves';
import type { Board, Side } from './types';

/**
 * A piece picked by the player. `candidates` are the moves of that piece still possible after the
 * `step` landing squares chosen so far; the next square of each candidate is `path[step]`.
 */
export type Selection = { from: number; step: number; candidates: Move[] } | null;

export type Notice = 'mustCapture' | 'blocked';

export type PickResult = { selection: Selection; move: Move | null; notice: Notice | null };

/**
 * `legalMoves` can list several routes with the same start, landing square and captured pieces;
 * for the player they are one move, so only the first of each is kept.
 */
export function collapseMoves(moves: readonly Move[]): Move[] {
  const seen = new Set<string>();
  const out: Move[] = [];
  for (const m of moves) {
    const key = `${m.from}|${m.path[m.path.length - 1]}|${[...m.captures].sort((a, b) => a - b).join(',')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(m);
  }
  return out;
}

/** Squares whose piece has at least one legal move. */
export function movableSquares(moves: readonly Move[]): Set<number> {
  return new Set(moves.map((m) => m.from));
}

/** The squares the selected piece can go to next. */
export function targetsOf(selection: Selection): number[] {
  if (!selection) return [];
  return [...new Set(selection.candidates.map((m) => m.path[selection.step]!))];
}

/** Landing squares already chosen on the way (a multi-jump with several routes). */
export function chosenOf(selection: Selection): number[] {
  if (!selection || selection.step === 0) return [];
  return selection.candidates[0]!.path.slice(0, selection.step);
}

/**
 * The player activates square `sq` (tap, click or Space). Returns the new selection and, when the
 * tap completes a move, that move (always one of `moves`).
 */
export function pick(moves: readonly Move[], selection: Selection, sq: number, board: Board, side: Side): PickResult {
  if (selection && targetsOf(selection).includes(sq)) {
    const candidates = selection.candidates.filter((m) => m.path[selection.step] === sq);
    const step = selection.step + 1;
    if (candidates.length === 1 || candidates.every((m) => m.path.length === step)) {
      return { selection: null, move: candidates[0]!, notice: null };
    }
    return { selection: { from: selection.from, step, candidates }, move: null, notice: null };
  }
  const piece = board.squares[sq];
  if (piece?.side === side) {
    if (selection?.from === sq) return { selection: null, move: null, notice: null };
    const own = moves.filter((m) => m.from === sq);
    if (own.length > 0) return { selection: { from: sq, step: 0, candidates: own }, move: null, notice: null };
    const mustCapture = moves.length > 0 && moves[0]!.captures.length > 0;
    return { selection: null, move: null, notice: mustCapture ? 'mustCapture' : 'blocked' };
  }
  return { selection: null, move: null, notice: null };
}
