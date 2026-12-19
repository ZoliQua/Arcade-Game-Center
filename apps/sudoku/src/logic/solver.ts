import { boxOf, colOf, isValidGrid, rowOf, type Grid } from './grid';

const ALL = 0x1ff;
const POP: number[] = Array.from({ length: 512 }, (_, m) => {
  let n = 0;
  for (let x = m; x; x &= x - 1) n++;
  return n;
});
const ROW = Array.from({ length: 81 }, (_, c) => rowOf(c));
const COL = Array.from({ length: 81 }, (_, c) => colOf(c));
const BOX = Array.from({ length: 81 }, (_, c) => boxOf(c));

interface Search {
  cells: number[];
  rows: number[];
  cols: number[];
  boxes: number[];
  count: number;
  limit: number;
  first: Grid | null;
  rng?: () => number;
}

function setup(grid: Grid, limit: number, rng?: () => number): Search | null {
  if (!isValidGrid(grid)) return null;
  const s: Search = { cells: [...grid], rows: Array(9).fill(0), cols: Array(9).fill(0), boxes: Array(9).fill(0), count: 0, limit, first: null, rng };
  for (let c = 0; c < 81; c++) {
    const v = grid[c];
    if (!v) continue;
    const bit = 1 << (v - 1);
    s.rows[ROW[c]] |= bit;
    s.cols[COL[c]] |= bit;
    s.boxes[BOX[c]] |= bit;
  }
  return s;
}

/** Depth-first search with bitmasks, always branching on the cell with the fewest candidates. */
function search(s: Search): void {
  let best = -1;
  let bestMask = 0;
  let bestCount = 10;
  for (let c = 0; c < 81; c++) {
    if (s.cells[c]) continue;
    const mask = ALL & ~(s.rows[ROW[c]] | s.cols[COL[c]] | s.boxes[BOX[c]]);
    const n = POP[mask];
    if (n < bestCount) {
      best = c;
      bestMask = mask;
      bestCount = n;
      if (n <= 1) break;
    }
  }
  if (best < 0) {
    s.count++;
    if (!s.first) s.first = [...s.cells];
    return;
  }
  if (bestCount === 0) return;
  const digits: number[] = [];
  for (let d = 0; d < 9; d++) if (bestMask & (1 << d)) digits.push(d);
  if (s.rng) {
    for (let i = digits.length - 1; i > 0; i--) {
      const j = Math.floor(s.rng() * (i + 1));
      [digits[i], digits[j]] = [digits[j], digits[i]];
    }
  }
  const r = ROW[best], co = COL[best], b = BOX[best];
  for (const d of digits) {
    const bit = 1 << d;
    s.cells[best] = d + 1;
    s.rows[r] |= bit;
    s.cols[co] |= bit;
    s.boxes[b] |= bit;
    search(s);
    s.rows[r] &= ~bit;
    s.cols[co] &= ~bit;
    s.boxes[b] &= ~bit;
    s.cells[best] = 0;
    if (s.count >= s.limit) return;
  }
}

/** Number of solutions, stopping at `limit` (0 for an invalid or contradictory grid). */
export function countSolutions(grid: Grid, limit = 2): number {
  const s = setup(grid, limit);
  if (!s) return 0;
  search(s);
  return s.count;
}

/**
 * The first solution found, or null. With `rng` the digits are tried in random order,
 * so solving an empty grid gives a random full grid.
 */
export function solve(grid: Grid, rng?: () => number): Grid | null {
  const s = setup(grid, 1, rng);
  if (!s) return null;
  search(s);
  return s.first;
}
