export type Side = 'dark' | 'light';
export type Cell = Side | null;
/** 64 cells, index `r * 8 + c`. */
export type Board = Cell[];

export const SIZE = 8;

const DIRECTIONS: readonly (readonly [number, number])[] = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1], [0, 1],
  [1, -1], [1, 0], [1, 1],
];

export function opponent(side: Side): Side {
  return side === 'dark' ? 'light' : 'dark';
}

/** Opening position: d4/e5 light, d5/e4 dark. */
export function initialBoard(): Board {
  const board: Board = Array.from({ length: SIZE * SIZE }, () => null);
  board[27] = 'light';
  board[36] = 'light';
  board[28] = 'dark';
  board[35] = 'dark';
  return board;
}

/** Squares `side` would flip by playing `sq`; empty when the move is illegal. */
export function flipsFor(board: Board, side: Side, sq: number): number[] {
  if (!Number.isInteger(sq) || sq < 0 || sq >= SIZE * SIZE || board[sq] !== null) return [];
  const r0 = Math.floor(sq / SIZE);
  const c0 = sq % SIZE;
  const other = opponent(side);
  const flips: number[] = [];
  for (const [dr, dc] of DIRECTIONS) {
    const line: number[] = [];
    let r = r0 + dr;
    let c = c0 + dc;
    while (r >= 0 && r < SIZE && c >= 0 && c < SIZE && board[r * SIZE + c] === other) {
      line.push(r * SIZE + c);
      r += dr;
      c += dc;
    }
    if (line.length > 0 && r >= 0 && r < SIZE && c >= 0 && c < SIZE && board[r * SIZE + c] === side) {
      flips.push(...line);
    }
  }
  return flips.sort((a, b) => a - b);
}

/** Legal squares for `side`, ascending. */
export function legalMoves(board: Board, side: Side): number[] {
  const moves: number[] = [];
  for (let sq = 0; sq < SIZE * SIZE; sq++) {
    if (flipsFor(board, side, sq).length > 0) moves.push(sq);
  }
  return moves;
}

export function counts(board: Board): { dark: number; light: number } {
  let dark = 0;
  let light = 0;
  for (const cell of board) {
    if (cell === 'dark') dark++;
    else if (cell === 'light') light++;
  }
  return { dark, light };
}
