/**
 * Every distance is in logical units of a fixed 320 × 400 field (y grows
 * downward) and every duration in fixed simulation ticks of 1/60 s.
 */
export const FIELD_W = 320;
export const FIELD_H = 400;
/** Cities and sites stand on this line. */
export const GROUND_Y = 372;
/** Interceptors cannot be aimed below this line (keeps a thumb off the ground row). */
export const MIN_AIM_Y = GROUND_Y - 24;

export const TICK_MS = 1000 / 60;
/** Most simulation steps one `advance` call runs (catch-up cap). */
export const MAX_STEPS = 8;
/** Per-frame clamp used by the live loop so a stalled tab never makes the game jump. */
export const MAX_FRAME_MS = 50;

export const CITY_COUNT = 6;
/** Fixed x of the six cities (two between each pair of sites). */
export const CITY_X: readonly number[] = [58, 92, 126, 194, 228, 262];
export const SITE_X: readonly [number, number, number] = [24, 160, 296];

/** Interceptor speed in units per tick. */
export const INTERCEPTOR_SPEED = 6;
/** Burst radius, growth ticks and fade ticks. */
export const BURST_R = 22;
export const BURST_GROW_TICKS = 30;
export const BURST_FADE_TICKS = 20;
/** Interceptors per site at the start of a wave. */
export const WAVE_AMMO = 10;

/** Missile speed (units per tick) of the first wave; later tasks scale it. */
export const MISSILE_SPEED = 0.35;
/** Splitters divide into this many missiles (inclusive range). */
export const SPLIT_MIN = 2;
export const SPLIT_MAX = 3;
/** Base points per destroyed missile (before the wave multiplier); also the engine's default scoring. */
export const MISSILE_POINTS = 25;
/** Base points per destroyed splitter. */
export const SPLITTER_POINTS = 50;
/** Score ceiling; every addition clamps to it. */
export const MAX_SCORE = 999999;
/** End-of-wave bonus per standing city and per unused interceptor (before the multiplier). */
export const CITY_BONUS = 100;
export const AMMO_BONUS = 5;
/** A destroyed city comes back as a bonus every this many points. */
export const BONUS_CITY_SCORE = 10000;
