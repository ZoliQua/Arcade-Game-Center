import { FIELD_W, MISSILE_SPEED, WAVE_AMMO } from './constants';
import { createGame, liveTargets, newMissile } from './game';
import { makeRngFrom } from './rng';
import { addScore, awardCities, waveBonus } from './scoring';
import type { GameState } from './types';

export type WaveSpec = { count: number; speed: number; splitChance: number; interval: number; ammo: number };

/** Ticks between the start of a wave and its first missile. */
export const WAVE_LEAD_TICKS = 60;

/**
 * Wave table: 10 missiles + 2 per wave up to 30; speed +8 % of the base per wave up to ×3
 * (units per tick); splitters from wave 3 (10 % + 5 % per later wave, at most 40 %);
 * `interval` is the ticks between missiles (90, −4 per wave, at least 30); 10 ammo per site.
 */
export function waveSpec(wave: number): WaveSpec {
  const w = Math.max(1, Math.floor(wave));
  return {
    count: Math.min(30, 10 + 2 * (w - 1)),
    speed: MISSILE_SPEED * Math.min(3, 1 + 0.08 * (w - 1)),
    splitChance: w < 3 ? 0 : Math.min(0.4, 0.1 + 0.05 * (w - 3)),
    interval: Math.max(30, 90 - 4 * (w - 1)),
    ammo: WAVE_AMMO,
  };
}

/**
 * Begin `wave`: all three sites rebuilt with full ammo, cities kept as they are, the field
 * cleared and the spawn queue filled from the wave table with the state rng.
 */
export function startWave(state: GameState, wave: number): GameState {
  const spec = waveSpec(wave);
  const rng = makeRngFrom(state.rngState);
  const sitesAlive = [true, true, true];
  const targets = liveTargets({ cities: state.cities, sitesAlive });
  const spawnQueue: GameState['spawnQueue'] = [];
  let nextId = state.nextId;
  for (let i = 0; i < spec.count; i += 1) {
    const x0 = Math.round(rng.next() * FIELD_W);
    const splitter = rng.next() < spec.splitChance;
    spawnQueue.push({
      at: state.tick + WAVE_LEAD_TICKS + i * spec.interval,
      missile: newMissile(rng, nextId, targets, x0, 0, splitter, spec.speed),
    });
    nextId += 1;
  }
  return {
    ...state,
    wave,
    phase: 'playing',
    bonusBanked: false,
    missiles: [],
    interceptors: [],
    bursts: [],
    sitesAlive,
    ammo: [spec.ammo, spec.ammo, spec.ammo],
    spawnQueue,
    rngState: rng.state(),
    nextId,
  };
}

/** A fresh run: wave 1 of a new game. */
export function newRun(seed: number): GameState {
  return startWave(createGame(seed), 1);
}

/**
 * Close a cleared wave: add the end-of-wave bonus, rebuild the leftmost destroyed city for each
 * 10 000-point threshold passed, and stay in `wave-clear`. A no-op in any other phase
 * and once `bonusBanked` is set, so a re-render, double click or reload cannot pay it twice.
 */
export function finishWave(state: GameState): GameState {
  if (state.phase !== 'wave-clear' || state.bonusBanked) return state;
  const banked = { ...state, bonusBanked: true, score: addScore(state.score, waveBonus(state)) };
  return awardCities(banked);
}
