import type { Dice } from './dice';
import type { RowId } from './sheet';

/** The rules diagram: dice after the first roll, which of them are held, and the dice after rolling the rest. */
export const DIAGRAM_FIRST: Dice = [3, 3, 5, 3, 1];
export const DIAGRAM_HELD: readonly boolean[] = [true, true, false, true, false];
/** The second roll leaves the held dice alone and throws the other two. */
export const DIAGRAM_SECOND: Dice = [3, 3, 6, 3, 6];
/** The rows the preview lists for the final dice. */
export const DIAGRAM_ROWS: readonly RowId[] = ['three', 'full', 'chance'];
