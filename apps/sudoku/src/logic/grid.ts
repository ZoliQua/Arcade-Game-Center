/** 81 cells, row by row from the top left; 0 = empty, 1–9 = a digit. */
export type Grid = number[];
export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert';
export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard', 'expert'];

export const rowOf = (cell: number): number => Math.floor(cell / 9);
export const colOf = (cell: number): number => cell % 9;
export const boxOf = (cell: number): number => 3 * Math.floor(cell / 27) + Math.floor((cell % 9) / 3);

const range9 = [0, 1, 2, 3, 4, 5, 6, 7, 8];
export const ROWS: readonly (readonly number[])[] = range9.map((r) => range9.map((c) => r * 9 + c));
export const COLS: readonly (readonly number[])[] = range9.map((c) => range9.map((r) => r * 9 + c));
export const BOXES: readonly (readonly number[])[] = range9.map((b) =>
  range9.map((i) => (3 * Math.floor(b / 3) + Math.floor(i / 3)) * 9 + 3 * (b % 3) + (i % 3)),
);
/** Rows 0–8, columns 9–17, boxes 18–26. */
export const UNITS: readonly (readonly number[])[] = [...ROWS, ...COLS, ...BOXES];

/** The 20 other cells that share a row, column or box with each cell. */
export const PEERS: readonly (readonly number[])[] = Array.from({ length: 81 }, (_, c) => {
  const set = new Set([...ROWS[rowOf(c)], ...COLS[colOf(c)], ...BOXES[boxOf(c)]]);
  set.delete(c);
  return [...set].sort((a, b) => a - b);
});

/** Reads 81 characters of 1–9 with '0' or '.' for empty; whitespace is ignored. */
export function parseGrid(text: string): Grid {
  const s = text.replace(/\s+/g, '');
  if (s.length !== 81) throw new Error(`Sudoku grid needs 81 cells, got ${s.length}`);
  return [...s].map((ch) => {
    if (ch === '.' || ch === '0') return 0;
    const d = ch.charCodeAt(0) - 48;
    if (d < 1 || d > 9) throw new Error(`Bad sudoku cell "${ch}"`);
    return d;
  });
}

/** 81 characters, '.' for empty. */
export function formatGrid(grid: Grid): string {
  return grid.map((v) => (v ? String(v) : '.')).join('');
}

export function countGivens(grid: Grid): number {
  return grid.reduce((n, v) => n + (v ? 1 : 0), 0);
}

/** 81 integers 0–9 and no digit twice in a row, column or box. */
export function isValidGrid(grid: Grid): boolean {
  if (!Array.isArray(grid) || grid.length !== 81) return false;
  if (!grid.every((v) => Number.isInteger(v) && v >= 0 && v <= 9)) return false;
  return UNITS.every((unit) => {
    let seen = 0;
    for (const c of unit) {
      const v = grid[c];
      if (!v) continue;
      if (seen & (1 << v)) return false;
      seen |= 1 << v;
    }
    return true;
  });
}

/** Every cell filled and valid. */
export function isSolvedGrid(grid: Grid): boolean {
  return isValidGrid(grid) && grid.every((v) => v !== 0);
}
