import { parseGrid } from '../logic/grid';
import { solve } from '../logic/solver';

/** A classic easy puzzle with a single solution; the UI tests replace the generator with it. */
export const PUZZLE = parseGrid('530070000600195000098000060800060003400803001700020006060000280000419005000080079');
export const SOLUTION = solve(PUZZLE)!;
export const EMPTY_CELLS = PUZZLE.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
