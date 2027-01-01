import {
  BURST_FADE_TICKS,
  BURST_GROW_TICKS,
  BURST_R,
  CITY_COUNT,
  CITY_X,
  FIELD_W,
  GROUND_Y,
  INTERCEPTOR_SPEED,
  MAX_SCORE,
  MAX_STEPS,
  MIN_AIM_Y,
  MISSILE_POINTS,
  MISSILE_SPEED,
  SITE_X,
  SPLIT_MAX,
  SPLIT_MIN,
  TICK_MS,
  WAVE_AMMO,
} from './constants';
import { makeRngFrom, type Rng } from './rng';
import type { GameState, Interceptor, Missile, SiteIndex } from './types';

/** Points for one destroyed missile; `scoringFor` (scoring.ts) supplies the wave-scaled version. */
export type Scoring = (missile: Missile, state: GameState) => number;
export const defaultScoring: Scoring = () => MISSILE_POINTS;

/** A fresh wave-1 field: all cities and sites standing, full ammo, nothing falling yet. */
export function createGame(seed: number): GameState {
  return {
    tick: 0,
    wave: 1,
    phase: 'playing',
    missiles: [],
    interceptors: [],
    bursts: [],
    cities: Array.from({ length: CITY_COUNT }, () => true),
    ammo: [WAVE_AMMO, WAVE_AMMO, WAVE_AMMO],
    sitesAlive: [true, true, true],
    score: 0,
    spawnQueue: [],
    rngState: seed >>> 0,
    bonusCitiesEarned: 0,
    nextId: 1,
    bonusBanked: false,
  };
}

/** Target points still standing: live cities and live sites (every city if nothing stands). */
export function liveTargets(s: Pick<GameState, 'cities' | 'sitesAlive'>): number[] {
  const xs: number[] = [];
  s.cities.forEach((alive, i) => alive && xs.push(CITY_X[i]));
  s.sitesAlive.forEach((alive, i) => alive && xs.push(SITE_X[i]));
  return xs.length ? xs : [...CITY_X];
}

export function newMissile(
  rng: Rng,
  id: number,
  targets: number[],
  x0: number,
  y0: number,
  splitter: boolean,
  speed: number = MISSILE_SPEED,
): Missile {
  const tx = targets[rng.int(targets.length)];
  return {
    id,
    x0,
    y0,
    x: x0,
    y: y0,
    tx,
    ty: GROUND_Y,
    speed,
    splitAt: splitter ? 80 + rng.int(120) : null,
  };
}

/**
 * Put `count` missiles into the spawn queue, first at tick `firstAt`, then one every `gap`
 * ticks, each at a random x on the top edge aimed at a live city or site. A minimal wave
 * builder for tests and the demo; the wave tables of Task 11 build on it.
 */
export function queueMissiles(state: GameState, count: number, firstAt: number, gap: number, splitters = false): GameState {
  const rng = makeRngFrom(state.rngState);
  const targets = liveTargets(state);
  const queue = [...state.spawnQueue];
  let nextId = state.nextId;
  for (let i = 0; i < count; i += 1) {
    const x0 = Math.round(rng.next() * FIELD_W);
    const missile = newMissile(rng, nextId, targets, x0, 0, splitters && i % 2 === 1);
    nextId += 1;
    queue.push({ at: state.tick + firstAt + i * gap, missile });
  }
  return { ...state, spawnQueue: queue, nextId, rngState: rng.state() };
}

/**
 * Fire an interceptor at (x, y) from `site`, or from the nearest live site with ammo.
 * Refuses (state returned untouched) below `GROUND_Y - 24`, outside a playing wave, or
 * when no (or the requested) site can fire.
 */
export function fire(state: GameState, x: number, y: number, site?: SiteIndex): { state: GameState; fired: boolean } {
  const refuse = { state, fired: false };
  if (state.phase !== 'playing' || y > MIN_AIM_Y) return refuse;
  const tx = Math.min(FIELD_W, Math.max(0, x));
  const ty = Math.max(0, y);
  const usable = (i: number) => state.sitesAlive[i] && state.ammo[i] > 0;
  let chosen: SiteIndex | null = null;
  if (site !== undefined) {
    if (usable(site)) chosen = site;
  } else {
    let best = Infinity;
    for (const i of [0, 1, 2] as const) {
      const d = Math.abs(SITE_X[i] - tx);
      if (usable(i) && d < best) {
        best = d;
        chosen = i;
      }
    }
  }
  if (chosen === null) return refuse;
  const ammo: [number, number, number] = [state.ammo[0], state.ammo[1], state.ammo[2]];
  ammo[chosen] -= 1;
  const interceptor: Interceptor = { id: state.nextId, site: chosen, x: SITE_X[chosen], y: GROUND_Y, tx, ty };
  return {
    state: { ...state, ammo, interceptors: [...state.interceptors, interceptor], nextId: state.nextId + 1 },
    fired: true,
  };
}

/** Burst radius at a given age: grows to BURST_R, then fades back to 0. */
function burstRadius(age: number): number {
  if (age <= BURST_GROW_TICKS) return (BURST_R * age) / BURST_GROW_TICKS;
  return Math.max(0, BURST_R * (1 - (age - BURST_GROW_TICKS) / BURST_FADE_TICKS));
}

/** Move `p` towards the target by at most `speed`; `arrived` when it got there. */
function approach(x: number, y: number, tx: number, ty: number, speed: number) {
  const dx = tx - x;
  const dy = ty - y;
  const d = Math.hypot(dx, dy);
  if (d <= speed || d === 0) return { x: tx, y: ty, arrived: true };
  return { x: x + (dx / d) * speed, y: y + (dy / d) * speed, arrived: false };
}

/**
 * One fixed 1/60 s tick. Pure: returns a new state, the input and its arrays are untouched.
 * The score is clamped to `MAX_SCORE`.
 */
export function step(state: GameState, scoring: Scoring = defaultScoring): GameState {
  if (state.phase !== 'playing') return state;
  const rng = makeRngFrom(state.rngState);
  const tick = state.tick + 1;
  const cities = [...state.cities];
  const sitesAlive = [...state.sitesAlive];
  const ammo: [number, number, number] = [state.ammo[0], state.ammo[1], state.ammo[2]];
  let score = state.score;
  let nextId = state.nextId;

  // Spawn queued missiles.
  const spawned: Missile[] = [];
  const spawnQueue = state.spawnQueue.filter((q) => {
    if (q.at > tick) return true;
    spawned.push({ ...q.missile });
    return false;
  });

  // Bursts age; interceptors fly and detonate.
  const bursts = state.bursts
    .map((b) => ({ ...b, age: b.age + 1 }))
    .filter((b) => b.age < BURST_GROW_TICKS + BURST_FADE_TICKS)
    .map((b) => ({ ...b, r: burstRadius(b.age) }));
  const interceptors: Interceptor[] = [];
  for (const i of state.interceptors) {
    const p = approach(i.x, i.y, i.tx, i.ty, INTERCEPTOR_SPEED);
    if (p.arrived) bursts.push({ x: i.tx, y: i.ty, r: 0, age: 0 });
    else interceptors.push({ ...i, x: p.x, y: p.y });
  }

  // Missiles fall, die in bursts, split, or strike.
  const missiles: Missile[] = [];
  for (const m of [...state.missiles, ...spawned]) {
    const p = approach(m.x, m.y, m.tx, m.ty, m.speed);
    const moved: Missile = { ...m, x: p.x, y: p.y };
    if (bursts.some((b) => Math.hypot(b.x - moved.x, b.y - moved.y) <= b.r)) {
      score += scoring(moved, state);
      continue;
    }
    if (p.arrived) {
      const city = CITY_X.indexOf(m.tx);
      if (city >= 0) cities[city] = false;
      const site = SITE_X.indexOf(m.tx);
      if (site >= 0) {
        sitesAlive[site] = false;
        ammo[site] = 0;
      }
      continue;
    }
    if (moved.splitAt !== null && moved.y >= moved.splitAt) {
      const targets = liveTargets({ cities, sitesAlive });
      const n = SPLIT_MIN + rng.int(SPLIT_MAX - SPLIT_MIN + 1);
      for (let k = 0; k < n; k += 1) {
        const child = newMissile(rng, nextId, targets, moved.x, moved.y, false);
        child.speed = moved.speed;
        missiles.push(child);
        nextId += 1;
      }
      continue;
    }
    missiles.push(moved);
  }

  const over = !cities.some(Boolean);
  // The wave clears on the tick its last missile goes; an empty field never auto-clears.
  const hadThreat = state.missiles.length > 0 || state.spawnQueue.length > 0;
  const clear = !over && hadThreat && missiles.length === 0 && spawnQueue.length === 0;
  return {
    ...state,
    tick,
    phase: over ? 'over' : clear ? 'wave-clear' : 'playing',
    missiles,
    interceptors,
    bursts,
    cities,
    ammo,
    sitesAlive,
    score: Math.min(MAX_SCORE, score),
    spawnQueue,
    rngState: rng.state(),
    nextId,
  };
}

/** Run whole fixed steps for `elapsedMs` of wall time, at most `MAX_STEPS` per call. */
export function advance(state: GameState, elapsedMs: number, scoring: Scoring = defaultScoring): GameState {
  const n = Math.min(MAX_STEPS, Math.floor(elapsedMs / TICK_MS + 1e-6));
  let s = state;
  for (let i = 0; i < n; i += 1) s = step(s, scoring);
  return s;
}
