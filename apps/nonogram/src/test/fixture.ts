import { findPicture, solutionOf } from '../pictures/sets';

/** The real 10×10 heart: UI tests use it so they exercise the shipped data. */
export const TEST_ID = 'heart';
export const HEART = findPicture(TEST_ID)!;
export const SOLUTION = solutionOf(HEART);
export const FILLED = SOLUTION.flatMap((v, i) => (v === 1 ? [i] : []));
export const EMPTY = SOLUTION.flatMap((v, i) => (v === 0 ? [i] : []));
