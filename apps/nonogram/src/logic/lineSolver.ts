import type { Clue, Clues } from './clues';

/** -1 unknown, 0 empty, 1 filled. */
export type CellState = -1 | 0 | 1;

/**
 * One line: keep only what every placement of the clue blocks consistent with
 * the known cells agrees on. Returns the refined line, or null if no placement fits.
 */
export function solveLine(clue: Clue, line: readonly CellState[]): CellState[] | null {
  const n = line.length;
  const blocks = clue.length === 1 && clue[0] === 0 ? [] : clue;
  const k = blocks.length;
  // zeros[i] = number of known-empty cells among 0..i-1
  const zeros = new Int32Array(n + 1);
  for (let i = 0; i < n; i++) zeros[i + 1] = zeros[i]! + (line[i] === 0 ? 1 : 0);
  const fits = (s: number, e: number) => zeros[e] === zeros[s];

  // fwd[j][i]: the first j blocks fit in cells 0..i-1
  const fwd: Uint8Array[] = [];
  for (let j = 0; j <= k; j++) fwd.push(new Uint8Array(n + 1));
  fwd[0]![0] = 1;
  for (let i = 1; i <= n; i++) fwd[0]![i] = fwd[0]![i - 1]! && line[i - 1] !== 1 ? 1 : 0;
  const leftOK = (j: number, s: number) =>
    j === 0 ? fwd[0]![s] === 1 : s >= 1 && line[s - 1] !== 1 && fwd[j]![s - 1] === 1;
  for (let j = 1; j <= k; j++) {
    const b = blocks[j - 1]!;
    for (let i = 1; i <= n; i++) {
      const s = i - b;
      fwd[j]![i] =
        (line[i - 1] !== 1 && fwd[j]![i - 1]) || (s >= 0 && fits(s, i) && leftOK(j - 1, s)) ? 1 : 0;
    }
  }

  // bwd[j][i]: blocks j..k-1 fit in cells i..n-1
  const bwd: Uint8Array[] = [];
  for (let j = 0; j <= k; j++) bwd.push(new Uint8Array(n + 1));
  bwd[k]![n] = 1;
  for (let i = n - 1; i >= 0; i--) bwd[k]![i] = bwd[k]![i + 1]! && line[i] !== 1 ? 1 : 0;
  const rightOK = (j: number, e: number) =>
    j === k - 1 ? bwd[k]![e] === 1 : e < n && line[e] !== 1 && bwd[j + 1]![e + 1] === 1;
  for (let j = k - 1; j >= 0; j--) {
    const b = blocks[j]!;
    for (let i = n - 1; i >= 0; i--) {
      const e = i + b;
      bwd[j]![i] =
        (line[i] !== 1 && bwd[j]![i + 1]) || (e <= n && fits(i, e) && rightOK(j, e)) ? 1 : 0;
    }
  }
  if (!bwd[0]![0]) return null;

  // cells covered by some valid placement of some block (difference array)
  const cover = new Int32Array(n + 1);
  for (let j = 0; j < k; j++) {
    const b = blocks[j]!;
    for (let s = 0; s + b <= n; s++) {
      if (fits(s, s + b) && leftOK(j, s) && rightOK(j, s + b)) {
        cover[s]!++;
        cover[s + b]!--;
      }
    }
  }
  const out: CellState[] = new Array<CellState>(n);
  let run = 0;
  for (let i = 0; i < n; i++) {
    run += cover[i]!;
    const canFill = run > 0;
    let canEmpty = false;
    if (line[i] !== 1) {
      for (let j = 0; j <= k && !canEmpty; j++) canEmpty = fwd[j]![i] === 1 && bwd[j]![i + 1] === 1;
    }
    if (!canFill && !canEmpty) return null;
    out[i] = canFill && canEmpty ? -1 : canFill ? 1 : 0;
  }
  return out;
}

/**
 * Repeats {@link solveLine} over rows and columns until nothing changes.
 * `contradiction` is true if some line has no placement left.
 */
export function propagate(clues: Clues, size: number): { grid: CellState[][]; contradiction: boolean } {
  const grid: CellState[][] = Array.from({ length: size }, () => new Array<CellState>(size).fill(-1));
  if (clues.rows.length !== size || clues.cols.length !== size) return { grid, contradiction: true };
  const rowDirty = new Array<boolean>(size).fill(true);
  const colDirty = new Array<boolean>(size).fill(true);
  let changed = true;
  while (changed) {
    changed = false;
    for (let r = 0; r < size; r++) {
      if (!rowDirty[r]) continue;
      rowDirty[r] = false;
      const next = solveLine(clues.rows[r]!, grid[r]!);
      if (!next) return { grid, contradiction: true };
      for (let c = 0; c < size; c++) {
        if (next[c] !== grid[r]![c]) {
          grid[r]![c] = next[c]!;
          colDirty[c] = true;
          changed = true;
        }
      }
    }
    for (let c = 0; c < size; c++) {
      if (!colDirty[c]) continue;
      colDirty[c] = false;
      const col = grid.map((row) => row[c]!);
      const next = solveLine(clues.cols[c]!, col);
      if (!next) return { grid, contradiction: true };
      for (let r = 0; r < size; r++) {
        if (next[r] !== grid[r]![c]) {
          grid[r]![c] = next[r]!;
          rowDirty[r] = true;
          changed = true;
        }
      }
    }
  }
  return { grid, contradiction: false };
}

/** The solved grid if line solving alone decides every cell, otherwise null. */
export function lineSolve(clues: Clues, size: number): (0 | 1)[][] | null {
  const { grid, contradiction } = propagate(clues, size);
  if (contradiction || grid.some((row) => row.includes(-1))) return null;
  return grid as (0 | 1)[][];
}
