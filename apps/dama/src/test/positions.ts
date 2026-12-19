import { fromRC } from '../logic/board';
import type { Board, Piece, Side, Variant } from '../logic/types';

/** A square given as its dark-square index or as a `[row, col]` pair. */
export type At = number | readonly [number, number];

export type Placement = {
  white?: readonly At[];
  black?: readonly At[];
  whiteKings?: readonly At[];
  blackKings?: readonly At[];
};

const SIZES = { hu8: 8, intl10: 10 } as const;

/** Square index of `[row, col]` on a board of `size`; throws on light or off-board squares. */
export function sq(size: number, r: number, c: number): number {
  const s = fromRC(size, r, c);
  if (s === null) throw new Error(`(${r},${c}) is not a dark square on ${size}x${size}`);
  return s;
}

/** Builds a test position from piece lists; throws if two pieces share a square. */
export function position(
  variant: Variant,
  pieces: Placement,
  toMove: Side = 'white',
): { board: Board; toMove: Side } {
  const size = SIZES[variant];
  const squares: (Piece | null)[] = new Array((size * size) / 2).fill(null);
  const place = (list: readonly At[] | undefined, piece: Piece) => {
    for (const at of list ?? []) {
      const s = typeof at === 'number' ? at : sq(size, at[0], at[1]);
      if (squares[s]) throw new Error(`square ${s} used twice`);
      squares[s] = { ...piece };
    }
  };
  place(pieces.white, { side: 'white', king: false });
  place(pieces.black, { side: 'black', king: false });
  place(pieces.whiteKings, { side: 'white', king: true });
  place(pieces.blackKings, { side: 'black', king: true });
  return { board: { variant, size, squares }, toMove };
}
