import { describe, expect, it } from 'vitest';
import { DEMO_CLEAR_FRAMES, DEMO_LAST_WAVE, DEMO_OVER_FRAMES, DEMO_TICKS_PER_FRAME, demoFrame, freshDemo, type DemoSim } from './demo';
import { GROUND_Y } from './constants';
import { newRun, waveSpec } from './waves';

const run = (sim: DemoSim, frames: number) => {
  let s = sim;
  for (let i = 0; i < frames; i += 1) s = demoFrame(s);
  return s;
};

describe('demoFrame', () => {
  it('is deterministic and runs three ticks a frame', () => {
    const a = run(freshDemo(1), 40);
    const b = run(freshDemo(1), 40);
    expect(a.state).toEqual(b.state);
    expect(a.state.tick).toBe(40 * DEMO_TICKS_PER_FRAME);
  });

  it('fires at most one interceptor per missile and plays wave 1 to its end', () => {
    let s = freshDemo(3);
    let frames = 0;
    while (s.state.phase === 'playing' && frames < 5000) {
      s = demoFrame(s);
      frames += 1;
    }
    expect(s.state.phase).toBe('wave-clear');
    expect(s.shots).toBeGreaterThan(0);
    expect(s.shots).toBeLessThanOrEqual(waveSpec(1).count);
    expect(s.state.cities.some(Boolean)).toBe(true);
  });

  it('shows the cleared wave for a moment, then starts the next one', () => {
    let s = freshDemo(3);
    while (s.state.phase === 'playing') s = demoFrame(s);
    s = demoFrame(s);
    expect(s.state.bonusBanked).toBe(true);
    const score = s.state.score;
    s = run(s, DEMO_CLEAR_FRAMES - 2);
    expect(s.state.wave).toBe(1);
    s = demoFrame(s);
    expect(s.state.wave).toBe(2);
    expect(s.state.phase).toBe('playing');
    expect(s.state.score).toBe(score);
    expect(s.targeted.size).toBe(0);
  });

  it('starts over with the next seed once wave 5 is cleared', () => {
    expect(DEMO_LAST_WAVE).toBe(5);
    const cleared: DemoSim = { ...freshDemo(1), state: { ...newRun(1), wave: DEMO_LAST_WAVE, phase: 'wave-clear', missiles: [], spawnQueue: [] } };
    let s = run(cleared, DEMO_CLEAR_FRAMES - 1);
    expect(s.state.wave).toBe(DEMO_LAST_WAVE);
    expect(s.run).toBe(1);
    s = demoFrame(s);
    expect(s.run).toBe(2);
    expect(s.state).toEqual(newRun(2));
    // Wave 4 still goes on to wave 5.
    const four: DemoSim = { ...cleared, state: { ...cleared.state, wave: 4 } };
    expect(run(four, DEMO_CLEAR_FRAMES).state.wave).toBe(5);
  });

  it('restarts with the next seed after a game over', () => {
    const lost: DemoSim = { ...freshDemo(1), state: { ...newRun(1), phase: 'over', cities: [false, false, false, false, false, false], score: 400 } };
    let s = run(lost, DEMO_OVER_FRAMES - 1);
    expect(s.state.phase).toBe('over');
    expect(s.state.score).toBe(400);
    s = demoFrame(s);
    expect(s.run).toBe(2);
    expect(s.state).toEqual(newRun(2));
    expect(s.shots).toBe(0);
  });

  it('a missile is shot at once even when it was targeted by an old run id', () => {
    const base = freshDemo(1);
    const s: DemoSim = {
      ...base,
      state: { ...base.state, spawnQueue: [], missiles: [{ id: 77, x0: 160, y0: 0, x: 160, y: 60, tx: 160, ty: GROUND_Y, speed: 0.35, splitAt: null }] },
    };
    const next = demoFrame(s);
    expect(next.shots).toBe(1);
    expect(next.targeted.has(77)).toBe(true);
    expect(demoFrame(next).shots).toBe(1);
  });
});
