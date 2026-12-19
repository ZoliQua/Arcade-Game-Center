import { fromRC, toRC } from './board';

export type Direction = 'up' | 'down' | 'left' | 'right';

/**
 * Keyboard focus moves between the dark squares: left / right along the row (two columns),
 * up / down one row to the nearest dark square (the column shifts by one).
 */
export function moveFocus(size: number, sq: number, dir: Direction): number {
  const { r, c } = toRC(size, sq);
  if (dir === 'left') return fromRC(size, r, c - 2) ?? sq;
  if (dir === 'right') return fromRC(size, r, c + 2) ?? sq;
  const nr = r + (dir === 'up' ? -1 : 1);
  return fromRC(size, nr, c + 1) ?? fromRC(size, nr, c - 1) ?? sq;
}
