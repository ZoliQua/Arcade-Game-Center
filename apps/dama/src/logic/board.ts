import type { Board, Piece, Variant } from './types';

const SIZES = { hu8: 8, intl10: 10 } as const;
const MEN_ROWS = { hu8: 3, intl10: 4 } as const;

/** Row/column of a dark square; dark squares are those with (r + c) odd. */
export function toRC(size: number, sq: number): { r: number; c: number } {
  const half = size / 2;
  const r = Math.floor(sq / half);
  const k = sq % half;
  return { r, c: 2 * k + (r % 2 === 0 ? 1 : 0) };
}

/** Square index for row/column, or null on light squares and off the board. */
export function fromRC(size: number, r: number, c: number): number | null {
  if (r < 0 || c < 0 || r >= size || c >= size || (r + c) % 2 === 0) return null;
  return r * (size / 2) + Math.floor(c / 2);
}

/** Opening position: black on the top rows, white on the bottom rows (white moves first). */
export function initialBoard(variant: Variant): Board {
  const size = SIZES[variant];
  const rows = MEN_ROWS[variant];
  const squares: (Piece | null)[] = [];
  for (let sq = 0; sq < (size * size) / 2; sq++) {
    const { r } = toRC(size, sq);
    squares.push(
      r < rows ? { side: 'black', king: false } : r >= size - rows ? { side: 'white', king: false } : null,
    );
  }
  return { variant, size, squares };
}

/** The four diagonal rays from `sq` (up-left, up-right, down-left, down-right), nearest square first. */
export function diagonals(size: number, sq: number): number[][] {
  const { r, c } = toRC(size, sq);
  return [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ].map(([dr, dc]) => {
    const ray: number[] = [];
    for (let i = 1; ; i++) {
      const s = fromRC(size, r + dr! * i, c + dc! * i);
      if (s === null) break;
      ray.push(s);
    }
    return ray;
  });
}
