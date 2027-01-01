import { describe, expect, it } from 'vitest';
import { CITY_X, GROUND_Y, MAX_SCORE, MISSILE_SPEED } from './constants';
import { fire, step } from './game';
import { fromSaved, toSaved } from './persist';
import { missilePoints, multiplier, scoringFor, waveBonus } from './scoring';
import { finishWave, newRun, startWave, waveSpec } from './waves';
import type { GameState, Missile } from './types';

function cleared(over: Partial<GameState> = {}): GameState {
  return { ...newRun(3), spawnQueue: [], missiles: [], phase: 'wave-clear', ...over };
}

describe('waveSpec', () => {
  it('matches the table rows', () => {
    expect(waveSpec(1)).toEqual({ count: 10, speed: MISSILE_SPEED, splitChance: 0, interval: 90, ammo: 10 });
    const w3 = waveSpec(3);
    expect(w3.count).toBe(14);
    expect(w3.speed).toBeCloseTo(MISSILE_SPEED * 1.16);
    expect(w3.splitChance).toBeGreaterThan(0);
    expect(waveSpec(2).splitChance).toBe(0);
    expect(waveSpec(10).count).toBe(28);
    expect(waveSpec(10).speed).toBeCloseTo(MISSILE_SPEED * 1.72);
    expect(waveSpec(20).count).toBe(30);
    expect(waveSpec(20).ammo).toBe(10);
    expect(waveSpec(99).speed).toBeCloseTo(MISSILE_SPEED * 3);
  });
});

describe('scoring', () => {
  it('multiplier caps at ×6', () => {
    expect([1, 2, 3, 4, 5, 10, 11, 12, 50].map(multiplier)).toEqual([1, 1, 2, 2, 3, 5, 6, 6, 6]);
  });
  it('missilePoints doubles for splitters and scales with the multiplier', () => {
    expect(missilePoints(1, false)).toBe(25);
    expect(missilePoints(1, true)).toBe(50);
    expect(missilePoints(5, false)).toBe(75);
    expect(missilePoints(20, true)).toBe(300);
  });
  it('wave bonus with 4 cities and 7 unused ammo at wave 1 is 435', () => {
    const s = { ...newRun(1), cities: [true, true, true, true, false, false], ammo: [7, 0, 0] as [number, number, number] };
    expect(waveBonus(s)).toBe(435);
  });
  it('scoringFor pays splitter points for a splitter and normal points for its children', () => {
    const base = { id: 1, x0: 0, y0: 0, x: 0, y: 0, tx: 0, ty: GROUND_Y, speed: 1 };
    const s = { ...newRun(1), wave: 3 };
    const score = scoringFor();
    expect(score({ ...base, splitAt: 100 } as Missile, s)).toBe(100);
    expect(score({ ...base, splitAt: null } as Missile, s)).toBe(50);
  });
  it('a kill in the engine uses the wave score', () => {
    let s: GameState = { ...newRun(1), wave: 3, spawnQueue: [], bursts: [{ x: 160, y: 120, r: 10, age: 10 }] };
    s = { ...s, missiles: [{ id: 9, x0: 160, y0: 120, x: 160, y: 120, tx: 160, ty: GROUND_Y, speed: 1, splitAt: null }] };
    expect(step(s, scoringFor()).score).toBe(50);
  });
  it('clamps at MAX_SCORE in the wave bonus', () => {
    expect(finishWave(cleared({ score: MAX_SCORE - 5 })).score).toBe(MAX_SCORE);
  });
});

describe('startWave / newRun', () => {
  it('newRun fills the queue for wave 1 and plays', () => {
    const s = newRun(5);
    expect(s.phase).toBe('playing');
    expect(s.spawnQueue).toHaveLength(10);
    expect(s.spawnQueue.every((q) => q.missile.splitAt === null)).toBe(true);
    expect(s.nextId).toBe(11);
    expect(newRun(5)).toEqual(s);
  });
  it('rebuilds sites and ammo but keeps cities and score', () => {
    const s0: GameState = {
      ...cleared({ score: 777, wave: 1 }),
      cities: [true, false, true, true, false, true],
      sitesAlive: [false, true, false],
      ammo: [0, 2, 0],
    };
    const s = startWave(s0, 2);
    expect(s.wave).toBe(2);
    expect(s.phase).toBe('playing');
    expect(s.cities).toEqual(s0.cities);
    expect(s.sitesAlive).toEqual([true, true, true]);
    expect(s.ammo).toEqual([10, 10, 10]);
    expect(s.score).toBe(777);
    expect(s.spawnQueue).toHaveLength(12);
    const targets = new Set([...CITY_X.filter((_, i) => s.cities[i]), 24, 160, 296]);
    expect(s.spawnQueue.every((q) => targets.has(q.missile.tx))).toBe(true);
  });
  it('plays wave 3 with splitters', () => {
    const s = startWave(newRun(9), 12);
    expect(s.spawnQueue.some((q) => q.missile.splitAt !== null)).toBe(true);
  });
});

describe('finishWave', () => {
  it('adds the bonus and stays wave-clear', () => {
    const s = finishWave(cleared({ cities: [true, true, true, true, false, false], ammo: [7, 0, 0] }));
    expect(s.score).toBe(435);
    expect(s.phase).toBe('wave-clear');
  });
  it('is a no-op outside wave-clear', () => {
    const s = newRun(1);
    expect(finishWave(s)).toBe(s);
  });
  it('rebuilds the leftmost destroyed city at 10 000, once per threshold', () => {
    const base = cleared({ score: 9900, cities: [true, false, true, false, true, true], ammo: [0, 0, 0] });
    const a = finishWave(base); // 9900 + 400 -> 10300
    expect(a.score).toBe(10300);
    expect(a.cities).toEqual([true, true, true, false, true, true]);
    expect(a.bonusCitiesEarned).toBe(1);
    const b = finishWave({ ...a, phase: 'wave-clear', ammo: [0, 0, 0] });
    expect(b.cities).toEqual(a.cities); // same threshold: no second city
    expect(b.bonusCitiesEarned).toBe(1);
  });
  it('rebuilds one city per threshold crossed at once', () => {
    const s = finishWave(cleared({ score: 19900, cities: [false, false, false, true, true, true], ammo: [0, 0, 0] }));
    expect(s.bonusCitiesEarned).toBe(2);
    expect(s.cities).toEqual([true, true, false, true, true, true]);
  });
});

describe('finishWave banks once', () => {
  it('a second call changes neither score nor cities', () => {
    const a = finishWave(cleared({ score: 9900, cities: [true, false, true, true, true, true], ammo: [3, 0, 0] }));
    expect(a.bonusBanked).toBe(true);
    const b = finishWave(a);
    expect(b).toBe(a);
    expect(b.score).toBe(a.score);
    expect(b.cities).toEqual(a.cities);
  });
  it('startWave clears the flag', () => {
    expect(startWave(finishWave(cleared()), 2).bonusBanked).toBe(false);
    expect(newRun(1).bonusBanked).toBe(false);
  });
  it('a reload from a wave-clear save does not pay the bonus again', () => {
    const banked = finishWave(cleared({ ammo: [5, 5, 5] }));
    const back = fromSaved(JSON.parse(JSON.stringify(toSaved(banked)))) as GameState;
    expect(back.bonusBanked).toBe(true);
    expect(finishWave(back).score).toBe(banked.score);
  });
  it('fromSaved rejects a missing or non-boolean flag', () => {
    const good = toSaved(finishWave(cleared()));
    expect(fromSaved(good)).not.toBeNull();
    const missing: Record<string, unknown> = { ...good };
    delete missing.bonusBanked;
    expect(fromSaved(missing)).toBeNull();
    expect(fromSaved({ ...good, bonusBanked: 1 })).toBeNull();
    expect(fromSaved({ ...good, bonusBanked: 'true' })).toBeNull();
  });
});

describe('game over', () => {
  it('losing the last city ends the run', () => {
    const m: Missile = { id: 1, x0: 58, y0: 0, x: 58, y: GROUND_Y - 1, tx: CITY_X[0], ty: GROUND_Y, speed: 5, splitAt: null };
    const s = step({ ...newRun(1), spawnQueue: [], cities: [true, false, false, false, false, false], missiles: [m] });
    expect(s.phase).toBe('over');
  });
});

describe('persist', () => {
  function midWave(): GameState {
    let s = startWave(newRun(11), 5);
    for (let i = 0; i < 400; i += 1) {
      if (i % 20 === 0) s = fire(s, 40 + ((i * 29) % 240), 100 + ((i * 7) % 120)).state;
      s = step(s, scoringFor());
    }
    return s;
  }
  it('round-trips mid-wave with bursts and interceptors in flight', () => {
    const s = fire(midWave(), 150, 150).state;
    expect(s.bursts.length + s.interceptors.length).toBeGreaterThan(0);
    expect(s.missiles.length).toBeGreaterThan(0);
    expect(s.spawnQueue.length).toBeGreaterThan(0);
    const back = fromSaved(JSON.parse(JSON.stringify(toSaved(s))));
    expect(back).toEqual(s);
    // and it resumes identically
    expect(step(back as GameState)).toEqual(step(s));
  });
  it('rejects malformed saves', () => {
    const good = toSaved(midWave());
    const bad: unknown[] = [
      null,
      42,
      'x',
      [],
      {},
      { ...good, phase: 'paused' },
      { ...good, cities: good.cities.slice(1) },
      { ...good, ammo: [1, 2] },
      { ...good, sitesAlive: [true, true] },
      { ...good, score: NaN },
      { ...good, score: MAX_SCORE + 1 },
      { ...good, rngState: -1 },
      { ...good, tick: 1.5 },
      { ...good, nextId: undefined },
      { ...good, missiles: [{ ...good.missiles[0], x: Infinity }] },
      { ...good, missiles: [{ id: 1 }] },
      { ...good, spawnQueue: [{ at: 1 }] },
      { ...good, interceptors: [{ id: 1, site: 5, x: 0, y: 0, tx: 0, ty: 0 }] },
      { ...good, bursts: 'x' },
      { ...good, phase: 'over' },
    ];
    for (const b of bad) expect(fromSaved(b)).toBeNull();
  });
});
