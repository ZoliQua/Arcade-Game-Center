import { AMMO_BONUS, BONUS_CITY_SCORE, CITY_BONUS, MAX_SCORE, MISSILE_POINTS, SPLITTER_POINTS } from './constants';
import type { Scoring } from './game';
import type { GameState } from './types';

/** Score multiplier of a wave: ×1 for waves 1–2, +1 every two waves, capped at ×6. */
export function multiplier(wave: number): number {
  return Math.min(6, 1 + Math.floor((wave - 1) / 2));
}

/** Points for one destroyed missile (a splitter is worth double). */
export function missilePoints(wave: number, splitter: boolean): number {
  return (splitter ? SPLITTER_POINTS : MISSILE_POINTS) * multiplier(wave);
}

/** End-of-wave bonus: standing cities and unused interceptors, times the wave multiplier. */
export function waveBonus(state: GameState): number {
  const cities = state.cities.filter(Boolean).length;
  const ammo = state.ammo.reduce((sum, a, i) => sum + (state.sitesAlive[i] ? a : 0), 0);
  return (CITY_BONUS * cities + AMMO_BONUS * ammo) * multiplier(state.wave);
}

/**
 * The scoring seam for `step`. A splitter is only ever destroyed before it splits, so
 * `splitAt !== null` marks a splitter kill; its children (splitAt null) score as normal missiles.
 */
export function scoringFor(): Scoring {
  return (m, s) => missilePoints(s.wave, m.splitAt !== null);
}

export function addScore(score: number, points: number): number {
  return Math.min(MAX_SCORE, Math.max(0, score + points));
}

/**
 * Award a city for every `BONUS_CITY_SCORE` threshold the score has crossed since the last
 * award (`bonusCitiesEarned` counts thresholds consumed). Each threshold rebuilds at most the
 * leftmost destroyed city; with no city down the threshold is spent without effect.
 */
export function awardCities(state: GameState): GameState {
  const thresholds = Math.floor(state.score / BONUS_CITY_SCORE);
  if (thresholds <= state.bonusCitiesEarned) return state;
  const cities = [...state.cities];
  for (let t = state.bonusCitiesEarned; t < thresholds; t += 1) {
    const i = cities.indexOf(false);
    if (i >= 0) cities[i] = true;
  }
  return { ...state, cities, bonusCitiesEarned: thresholds };
}
