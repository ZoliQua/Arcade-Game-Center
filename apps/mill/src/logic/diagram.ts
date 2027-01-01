import type { Move } from './game';

/**
 * The rules diagram's position: light slides its piece from the right-hand midpoint of the outer square into
 * the empty corner and closes the mill along the top line (points 0-1-2); the dark pieces are all takeable.
 */
export const DIAGRAM_LIGHT: readonly number[] = [0, 1, 3, 20];
export const DIAGRAM_DARK: readonly number[] = [10, 12, 14, 22];
export const DIAGRAM_SLIDE: Move = { from: 3, to: 2 };
