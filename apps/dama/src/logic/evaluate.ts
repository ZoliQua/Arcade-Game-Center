import { toRC } from './board';
import type { Board, Side } from './types';

export const MAN = 100;
export const KING = 300;
/** Per row a man has travelled from its own back row. */
const ADVANCE = 3;
/** A man still on its own back row guards the crowning squares. */
const BACK_ROW = 8;
/** Pieces in the middle of the board (rows and columns 2 … size − 3). */
const CENTRE_MAN = 6;
const CENTRE_KING = 4;
/** Being ahead counts more the fewer pieces are left, so the side ahead likes to trade. */
const TRADE = 200;

/**
 * Static score of `board` from `side`'s point of view (positive = good for `side`):
 * material (man 100, king 300), advancement, centre control, back-row guard and a
 * trade-down bonus for the side ahead. Antisymmetric: evaluate(b, w) = −evaluate(b, b).
 */
export function evaluate(board: Board, side: Side): number {
  const { size, squares } = board;
  let white = 0;
  let black = 0;
  let matW = 0;
  let matB = 0;
  for (let s = 0; s < squares.length; s++) {
    const p = squares[s];
    if (!p) continue;
    const { r, c } = toRC(size, s);
    const centre = r >= 2 && r <= size - 3 && c >= 2 && c <= size - 3;
    let v: number;
    if (p.king) {
      v = KING + (centre ? CENTRE_KING : 0);
    } else {
      const travelled = p.side === 'white' ? size - 1 - r : r;
      v = MAN + travelled * ADVANCE + (travelled === 0 ? BACK_ROW : 0) + (centre ? CENTRE_MAN : 0);
    }
    if (p.side === 'white') {
      white += v;
      matW += p.king ? KING : MAN;
    } else {
      black += v;
      matB += p.king ? KING : MAN;
    }
  }
  const total = matW + matB;
  const trade = total > 0 ? Math.round(((matW - matB) * TRADE) / total) : 0;
  const score = white - black + trade;
  return side === 'white' ? score : 0 - score;
}
