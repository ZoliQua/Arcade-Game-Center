import { ADJACENT, POINTS } from './board';

/** Grid position (column, row) of each point on the 7×7 lattice, row 0 at the top. */
export const POINT_XY: readonly (readonly [number, number])[] = (() => {
  // Each ring, clockwise from its top-left corner: corner, middle, corner, ...
  const ring = (o: number): [number, number][] => {
    const a = o;
    const m = 3;
    const b = 6 - o;
    return [[a, a], [m, a], [b, a], [b, m], [b, b], [m, b], [a, b], [a, m]];
  };
  return [...ring(0), ...ring(1), ...ring(2)];
})();

/** The usual board notation: columns a–g from the left, rows 1–7 from the bottom (point 0 is a7). */
export function pointName(p: number): string {
  const [x, y] = POINT_XY[p];
  return `${'abcdefg'[x]}${7 - y}`;
}

export type Direction = 'up' | 'down' | 'left' | 'right';

/** The neighbour of `p` along a line in `dir`, or `p` itself when no line leaves that way. */
export function neighbourToward(p: number, dir: Direction): number {
  if (p < 0 || p >= POINTS) return p;
  const [px, py] = POINT_XY[p];
  for (const q of ADJACENT[p]) {
    const [qx, qy] = POINT_XY[q];
    const dx = qx - px;
    const dy = qy - py;
    if ((dir === 'right' && dy === 0 && dx > 0) || (dir === 'left' && dy === 0 && dx < 0)) return q;
    if ((dir === 'down' && dx === 0 && dy > 0) || (dir === 'up' && dx === 0 && dy < 0)) return q;
  }
  return p;
}
