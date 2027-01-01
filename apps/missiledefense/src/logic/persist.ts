import { CITY_COUNT, FIELD_H, FIELD_W, MAX_SCORE } from './constants';
import type { Burst, GameState, Interceptor, Missile, Phase, SiteIndex } from './types';

/** A save is the whole GameState as plain JSON (all fields are numbers, booleans, strings or arrays of them). */
export type SavedGame = GameState;

const PHASES: readonly Phase[] = ['playing', 'wave-clear', 'over'];
const MAX_COUNTER = 1_000_000_000;
const MAX_ENTITIES = 500;

export function toSaved(state: GameState): SavedGame {
  return {
    tick: state.tick,
    wave: state.wave,
    phase: state.phase,
    missiles: state.missiles.map((m) => ({ ...m })),
    interceptors: state.interceptors.map((i) => ({ ...i })),
    bursts: state.bursts.map((b) => ({ ...b })),
    cities: [...state.cities],
    ammo: [state.ammo[0], state.ammo[1], state.ammo[2]],
    sitesAlive: [...state.sitesAlive],
    score: state.score,
    spawnQueue: state.spawnQueue.map((q) => ({ at: q.at, missile: { ...q.missile } })),
    rngState: state.rngState,
    bonusCitiesEarned: state.bonusCitiesEarned,
    nextId: state.nextId,
    bonusBanked: state.bonusBanked,
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const intIn = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const boolArray = (v: unknown, len: number): v is boolean[] =>
  Array.isArray(v) && v.length === len && v.every((b) => typeof b === 'boolean');

function readMissile(v: unknown): Missile | null {
  if (!isObj(v)) return null;
  const { id, x0, y0, x, y, tx, ty, speed, splitAt } = v;
  if (!intIn(id, 0, MAX_COUNTER)) return null;
  if (![x0, y0, x, y, tx, ty].every(num) || !num(speed) || speed < 0) return null;
  if (splitAt !== null && !num(splitAt)) return null;
  return { id, x0: x0 as number, y0: y0 as number, x: x as number, y: y as number, tx: tx as number, ty: ty as number, speed, splitAt };
}

function readInterceptor(v: unknown): Interceptor | null {
  if (!isObj(v)) return null;
  const { id, site, x, y, tx, ty } = v;
  if (!intIn(id, 0, MAX_COUNTER) || !intIn(site, 0, 2) || ![x, y, tx, ty].every(num)) return null;
  return { id, site: site as SiteIndex, x: x as number, y: y as number, tx: tx as number, ty: ty as number };
}

function readBurst(v: unknown): Burst | null {
  if (!isObj(v)) return null;
  const { x, y, r, age } = v;
  if (![x, y, r].every(num) || (r as number) < 0 || !intIn(age, 0, MAX_COUNTER)) return null;
  return { x: x as number, y: y as number, r: r as number, age };
}

function readList<T>(v: unknown, read: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(v) || v.length > MAX_ENTITIES) return null;
  const out: T[] = [];
  for (const item of v) {
    const r = read(item);
    if (r === null) return null;
    out.push(r);
  }
  return out;
}

/** Validate an untrusted save; returns a fresh GameState or `null` for any unknown shape. */
export function fromSaved(raw: unknown): GameState | null {
  if (!isObj(raw)) return null;
  const { tick, wave, phase, cities, ammo, sitesAlive, score, rngState, bonusCitiesEarned, nextId } = raw;
  if (!intIn(tick, 0, MAX_COUNTER) || !intIn(wave, 1, 10_000)) return null;
  if (!PHASES.includes(phase as Phase)) return null;
  if (!boolArray(cities, CITY_COUNT) || !boolArray(sitesAlive, 3)) return null;
  if (!Array.isArray(ammo) || ammo.length !== 3 || !ammo.every((a) => intIn(a, 0, 99))) return null;
  if (!intIn(score, 0, MAX_SCORE) || !intIn(rngState, 0, 0xffffffff)) return null;
  if (typeof raw.bonusBanked !== 'boolean') return null;
  if (!intIn(bonusCitiesEarned, 0, 1000) || !intIn(nextId, 1, MAX_COUNTER)) return null;
  const missiles = readList(raw.missiles, readMissile);
  const interceptors = readList(raw.interceptors, readInterceptor);
  const bursts = readList(raw.bursts, readBurst);
  const queue = readList(raw.spawnQueue, (q) => {
    if (!isObj(q) || !intIn(q.at, 0, MAX_COUNTER)) return null;
    const missile = readMissile(q.missile);
    return missile && { at: q.at, missile };
  });
  if (!missiles || !interceptors || !bursts || !queue) return null;
  // Everything must lie on the logical field (a little slack for bursts and fresh spawns).
  const onField = (x: number, y: number) => x >= -FIELD_W && x <= 2 * FIELD_W && y >= -FIELD_H && y <= 2 * FIELD_H;
  if (!missiles.every((m) => onField(m.x, m.y)) || !interceptors.every((i) => onField(i.x, i.y))) return null;
  if ((phase === 'over') !== !cities.some(Boolean)) return null;
  return {
    tick,
    wave,
    phase: phase as Phase,
    missiles,
    interceptors,
    bursts,
    cities: [...cities],
    ammo: [ammo[0], ammo[1], ammo[2]],
    sitesAlive: [...sitesAlive],
    score,
    spawnQueue: queue,
    rngState,
    bonusCitiesEarned,
    nextId,
    bonusBanked: raw.bonusBanked,
  };
}
