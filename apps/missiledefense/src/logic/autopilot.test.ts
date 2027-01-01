import { describe, expect, it } from 'vitest';
import { chooseShot, missileAt } from './autopilot';
import { GROUND_Y, MIN_AIM_Y, SITE_X } from './constants';
import { fire, step } from './game';
import { scoringFor } from './scoring';
import type { GameState, Missile } from './types';
import { newRun } from './waves';

const SCORING = scoringFor();
const missile = (over: Partial<Missile> = {}): Missile => ({ id: 1, x0: 100, y0: 0, x: 100, y: 100, tx: 160, ty: GROUND_Y, speed: 0.35, splitAt: null, ...over });
const withMissiles = (...ms: Missile[]): GameState => ({ ...newRun(1), spawnQueue: [], missiles: ms });

/** Plays a run with the pilot, one shot a tick at most, until the wave clears or the run ends. */
function playWave(seed: number): GameState {
  let s = newRun(seed);
  const targeted = new Set<number>();
  for (let i = 0; i < 20000 && s.phase === 'playing'; i += 1) {
    const shot = chooseShot(s, targeted);
    if (shot) {
      const r = fire(s, shot.x, shot.y, shot.site);
      if (r.fired) {
        s = r.state;
        targeted.add(shot.id);
      }
    }
    s = step(s, SCORING);
  }
  return s;
}

describe('autopilot', () => {
  it('fires at a point further along the missile path, not at where it is', () => {
    const m = missile();
    const shot = chooseShot(withMissiles(m))!;
    expect(shot.id).toBe(1);
    expect(shot.y).toBeGreaterThan(m.y);
    expect(shot.x).toBeGreaterThan(m.x);
    // The point is on the missile's path.
    const p = missileAt(m, Math.hypot(shot.x - m.x, shot.y - m.y) / m.speed);
    expect(p.x).toBeCloseTo(shot.x, 3);
    expect(p.y).toBeCloseTo(shot.y, 3);
  });

  it('chooses the lowest threat and the site that arrives first', () => {
    const high = missile({ id: 1, x: 40, y: 20, tx: 24 });
    const low = missile({ id: 2, x: 290, y: 180, tx: 296 });
    const shot = chooseShot(withMissiles(high, low))!;
    expect(shot.id).toBe(2);
    expect(shot.site).toBe(2);
    expect(SITE_X[shot.site]).toBe(296);
  });

  it('leaves a missile that already has an interceptor on the way', () => {
    const state = withMissiles(missile({ id: 1, y: 150 }), missile({ id: 2, x: 200, y: 60, tx: 228 }));
    expect(chooseShot(state, new Set([1]))!.id).toBe(2);
    expect(chooseShot(state, new Set([1, 2]))).toBeNull();
  });

  it('returns null with nothing to shoot at, nothing to shoot with, or nothing within reach', () => {
    expect(chooseShot(withMissiles())).toBeNull();
    expect(chooseShot({ ...withMissiles(missile()), ammo: [0, 0, 0] })).toBeNull();
    expect(chooseShot({ ...withMissiles(missile()), sitesAlive: [false, false, false] })).toBeNull();
    expect(chooseShot(withMissiles(missile({ y: MIN_AIM_Y + 5 })))).toBeNull();
    expect(chooseShot({ ...withMissiles(missile()), phase: 'wave-clear' })).toBeNull();
  });

  it('only uses sites that can fire', () => {
    const state = { ...withMissiles(missile({ x: 30, tx: 24, y: 120 })), ammo: [0, 4, 4] as [number, number, number] };
    expect(chooseShot(state)!.site).not.toBe(0);
  });

  it('never aims below the aim line and is deterministic', () => {
    for (let seed = 1; seed <= 5; seed += 1) {
      let s = newRun(seed);
      for (let i = 0; i < 1500; i += 1) {
        const shot = chooseShot(s);
        expect(chooseShot(s)).toEqual(shot);
        if (shot) expect(shot.y).toBeLessThanOrEqual(MIN_AIM_Y);
        s = step(s, SCORING);
      }
    }
  });

  it('survives wave 1 in at least 9 of 10 seeds', () => {
    const survived = Array.from({ length: 10 }, (_, i) => playWave(i + 1)).filter((s) => s.phase === 'wave-clear' && s.cities.some(Boolean));
    expect(survived.length).toBeGreaterThanOrEqual(9);
  });
});
