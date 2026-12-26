/** The most one game can pay. */
export const MAX_SCORE = 3000;

export const PAIR_POINTS = 10;
export const CLEAR_POINTS_PER_TILE = 5;
export const TIME_POINTS_PER_TILE = 10;
const HINT_COST = 30;
const SHUFFLE_COST = 100;

export const COSTS = { hint: HINT_COST, shuffle: SHUFFLE_COST } as const;

export type ScoreInput = {
  /** Tiles on the layout. */
  tiles: number;
  /** Pairs removed so far. */
  pairs: number;
  seconds: number;
  /** Par time of the layout in seconds. */
  par: number;
  hints: number;
  shuffles: number;
  cleared: boolean;
};

/**
 * 10 per pair removed; clearing the board adds 5 per tile and up to 10 per tile for speed (full at or under
 * par, falling in proportion to par / time). Each hint costs 30 and each shuffle 100. Finishing early keeps
 * the pairs minus the penalties. Capped to 0..3000.
 */
export function mahjongScore(i: ScoreInput): number {
  let points = PAIR_POINTS * i.pairs;
  if (i.cleared) {
    const speed = Math.min(1, Math.max(0, i.par / Math.max(i.seconds, 1)));
    points += CLEAR_POINTS_PER_TILE * i.tiles + Math.round(TIME_POINTS_PER_TILE * i.tiles * speed);
  }
  points -= HINT_COST * i.hints + SHUFFLE_COST * i.shuffles;
  return Math.min(MAX_SCORE, Math.max(0, points));
}
