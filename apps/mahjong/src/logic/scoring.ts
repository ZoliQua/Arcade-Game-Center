import { LAYOUTS } from './layouts';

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
 * the pairs minus the penalties. Capped to 0..3000 (the portal cap; a perfect clear pays 20 per tile, see `maxScoreFor`).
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

/** What a perfect clear pays per tile: half a pair, the clearing bonus and the full speed bonus. */
export const PERFECT_POINTS_PER_TILE = PAIR_POINTS / 2 + CLEAR_POINTS_PER_TILE + TIME_POINTS_PER_TILE;

/** The real maximum for a layout of `tiles` tiles: cleared within par, no hints, no shuffles. */
export function maxScoreFor(tiles: number): number {
  return Math.min(MAX_SCORE, PERFECT_POINTS_PER_TILE * tiles);
}

/** The most any layout can pay (Turtle and Pyramid, 144 tiles). */
export const BEST_POSSIBLE = Math.max(...LAYOUTS.map((l) => maxScoreFor(l.slots.length)));
