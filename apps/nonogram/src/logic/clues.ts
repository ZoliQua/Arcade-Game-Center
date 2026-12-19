export type Clue = number[];
export type Clues = { rows: Clue[]; cols: Clue[] };

/** Run lengths of filled cells (1) in a line; an empty line gives `[0]`. */
export function lineClue(line: readonly number[]): Clue {
  const runs: number[] = [];
  let run = 0;
  for (const cell of line) {
    if (cell === 1) run++;
    else if (run > 0) {
      runs.push(run);
      run = 0;
    }
  }
  if (run > 0) runs.push(run);
  return runs.length > 0 ? runs : [0];
}

/** Row and column clues of a picture given as `'#'` (filled) / `'.'` (empty) rows. */
export function cluesOf(rows: readonly string[]): Clues {
  const grid = rows.map((r) => [...r].map((c) => (c === '#' ? 1 : 0)));
  const width = grid[0]?.length ?? 0;
  const cols: Clue[] = [];
  for (let c = 0; c < width; c++) cols.push(lineClue(grid.map((row) => row[c] ?? 0)));
  return { rows: grid.map(lineClue), cols };
}
