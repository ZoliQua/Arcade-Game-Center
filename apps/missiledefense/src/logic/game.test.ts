import { describe, expect, it } from 'vitest';
import {
  BURST_FADE_TICKS,
  BURST_GROW_TICKS,
  BURST_R,
  CITY_X,
  GROUND_Y,
  MAX_SCORE,
  MAX_STEPS,
  MISSILE_POINTS,
  SITE_X,
  TICK_MS,
} from './constants';
import { advance, createGame, fire, queueMissiles, step } from './game';
import type { GameState, Missile } from './types';

function missile(over: Partial<Missile> = {}): Missile {
  return { id: 1, x0: 100, y0: 0, x: 100, y: 0, tx: CITY_X[2], ty: GROUND_Y, speed: 4, splitAt: null, ...over };
}
function withMissiles(ms: Missile[], over: Partial<GameState> = {}): GameState {
  return { ...createGame(7), missiles: ms, nextId: 100, ...over };
}
function run(s: GameState, n: number): GameState {
  for (let i = 0; i < n; i += 1) s = step(s);
  return s;
}

describe('createGame', () => {
  it('starts a wave with 6 cities, 3 live sites and full ammo', () => {
    const s = createGame(1);
    expect(s.cities).toEqual([true, true, true, true, true, true]);
    expect(s.sitesAlive).toEqual([true, true, true]);
    expect(s.ammo.every((a) => a > 0)).toBe(true);
    expect(s.phase).toBe('playing');
    expect(SITE_X).toEqual([24, 160, 296]);
  });
});

describe('missiles', () => {
  it('destroys the targeted city on arrival', () => {
    const s = run(withMissiles([missile()]), 400);
    expect(s.cities[2]).toBe(false);
    expect(s.cities.filter(Boolean)).toHaveLength(5);
    expect(s.missiles).toHaveLength(0);
  });
  it('a missile hitting a site empties it and marks it dead', () => {
    const s0 = withMissiles([missile({ tx: SITE_X[1], x0: 160, x: 160 })]);
    const s = run(s0, 400);
    expect(s.ammo[1]).toBe(0);
    expect(s.sitesAlive).toEqual([true, false, true]);
    expect(s.cities.every(Boolean)).toBe(true);
  });
  it('ends the game when the last city falls', () => {
    const s0 = withMissiles([missile()], { cities: [false, false, true, false, false, false] });
    expect(run(s0, 400).phase).toBe('over');
  });
  it('splits into at least two missiles at splitAt', () => {
    const s0 = withMissiles([missile({ splitAt: 100 })]);
    let s = s0;
    while (s.missiles.length < 2 && s.tick < 300) s = step(s);
    expect(s.missiles.length).toBeGreaterThanOrEqual(2);
    expect(s.missiles.length).toBeLessThanOrEqual(3);
    expect(s.missiles.every((m) => m.splitAt === null && m.y >= 99)).toBe(true);
    expect(new Set(s.missiles.map((m) => m.id)).size).toBe(s.missiles.length);
  });
  it('spawns queued missiles when their tick arrives', () => {
    const s0 = queueMissiles(createGame(3), 2, 5, 10);
    expect(s0.spawnQueue).toHaveLength(2);
    const s = run(s0, 6);
    expect(s.missiles).toHaveLength(1);
    expect(s.missiles[0].y0).toBe(0);
    expect(s.spawnQueue).toHaveLength(1);
  });
});

describe('fire', () => {
  it('uses the nearest site', () => {
    const s = createGame(1);
    expect(fire(s, 40, 100).state.interceptors[0].site).toBe(0);
    expect(fire(s, 170, 100).state.interceptors[0].site).toBe(1);
    expect(fire(s, 300, 100).state.interceptors[0].site).toBe(2);
    expect(fire(s, 170, 100).state.ammo[1]).toBe(s.ammo[1] - 1);
  });
  it('skips a site with no ammo or a dead site', () => {
    let s = createGame(1);
    s = { ...s, ammo: [5, 0, 5] };
    expect(fire(s, 160, 100).state.interceptors[0].site).not.toBe(1);
    s = { ...s, ammo: [5, 5, 5], sitesAlive: [true, false, true] };
    expect(fire(s, 160, 100).state.interceptors[0].site).not.toBe(1);
  });
  it('honours an explicit site, refusing it when empty or dead', () => {
    const s = createGame(1);
    expect(fire(s, 160, 100, 0).state.interceptors[0].site).toBe(0);
    const empty = { ...s, ammo: [0, 5, 5] as [number, number, number] };
    expect(fire(empty, 160, 100, 0).fired).toBe(false);
    const dead = { ...s, sitesAlive: [false, true, true] };
    expect(fire(dead, 160, 100, 0).fired).toBe(false);
  });
  it('refuses with no ammo, leaving the state untouched', () => {
    const s = { ...createGame(1), ammo: [0, 0, 0] as [number, number, number] };
    const r = fire(s, 100, 100);
    expect(r.fired).toBe(false);
    expect(r.state).toBe(s);
    expect(r.state).toEqual(s);
  });
  it('refuses points below GROUND_Y - 24', () => {
    const s = createGame(1);
    expect(fire(s, 100, GROUND_Y - 23).fired).toBe(false);
    expect(fire(s, 100, GROUND_Y - 24).fired).toBe(true);
  });
  it('does not mutate its input', () => {
    const s = createGame(1);
    const copy = structuredClone(s);
    fire(s, 100, 100);
    expect(s).toEqual(copy);
  });
});

describe('interceptors and bursts', () => {
  it('flies to the target and bursts, growing to BURST_R then fading away', () => {
    let s = fire(createGame(1), 160, 200).state;
    let maxR = 0;
    let burstSeen = false;
    for (let i = 0; i < 200 && !(burstSeen && s.bursts.length === 0); i += 1) {
      s = step(s);
      if (s.bursts.length) burstSeen = true;
      for (const b of s.bursts) maxR = Math.max(maxR, b.r);
    }
    expect(burstSeen).toBe(true);
    expect(maxR).toBeCloseTo(BURST_R, 5);
    expect(s.interceptors).toHaveLength(0);
    expect(s.bursts).toHaveLength(0);
    expect(BURST_GROW_TICKS).toBe(30);
    expect(BURST_FADE_TICKS).toBe(20);
  });
  it('destroys a missile in its path and scores points', () => {
    const m = missile({ x0: 160, x: 160, tx: CITY_X[2], speed: 1 });
    let s = withMissiles([m]);
    s = fire(s, 154, 80).state; // the missile is near (153, 78) when the blast is full
    s = run(s, 200);
    expect(s.missiles).toHaveLength(0);
    expect(s.score).toBe(MISSILE_POINTS);
    expect(s.cities.every(Boolean)).toBe(true);
  });
  it('a missile faster than its remaining distance lands exactly on its target', () => {
    const m = missile({ x0: CITY_X[2], x: CITY_X[2], y: GROUND_Y - 3, y0: GROUND_Y - 3, tx: CITY_X[2], speed: 10 });
    const s = step(withMissiles([m]));
    expect(s.missiles).toHaveLength(0);
    expect(s.cities[2]).toBe(false);
  });
  it('clamps the score to MAX_SCORE', () => {
    const m = missile({ x0: 160, x: 160, y: 120, y0: 120, tx: 160 });
    let s = withMissiles([m], { score: MAX_SCORE - 10 });
    s = { ...s, bursts: [{ x: 160, y: 120, r: 10, age: 10 }] };
    expect(step(s).score).toBe(MAX_SCORE);
  });
  it('a custom scoring function replaces the placeholder', () => {
    const m = missile({ x0: 160, x: 160, y: 120, y0: 120, tx: 160 });
    let s = withMissiles([m]);
    s = { ...s, bursts: [{ x: 160, y: 120, r: 10, age: 10 }] };
    s = step(s, () => 99);
    expect(s.score).toBe(99);
  });
});

describe('step / advance', () => {
  it('step is pure', () => {
    const s0 = fire(withMissiles([missile()]), 100, 100).state;
    const copy = structuredClone(s0);
    const s1 = step(s0);
    expect(s0).toEqual(copy);
    expect(s1).not.toBe(s0);
    expect(s1.missiles).not.toBe(s0.missiles);
  });
  it('advance(state, 5000) runs only MAX_STEPS steps', () => {
    const s = advance(createGame(1), 5000);
    expect(s.tick).toBe(MAX_STEPS);
  });
  it('advance runs one step per whole tick', () => {
    expect(advance(createGame(1), TICK_MS * 3).tick).toBe(3);
    expect(advance(createGame(1), TICK_MS / 2).tick).toBe(0);
  });
  it('is deterministic for the same seed', () => {
    const play = (seed: number) => {
      let s = queueMissiles(createGame(seed), 12, 10, 40, true);
      for (let i = 0; i < 2000; i += 1) {
        if (i % 25 === 0) s = fire(s, 20 + ((i * 37) % 280), 60 + ((i * 11) % 200)).state;
        s = step(s);
      }
      return s;
    };
    expect(play(42)).toEqual(play(42));
    expect(play(42)).not.toEqual(play(43));
  });
  it('flags wave-clear once every missile is gone', () => {
    const s = run(withMissiles([missile()]), 400);
    expect(s.phase).toBe('wave-clear');
  });
});
