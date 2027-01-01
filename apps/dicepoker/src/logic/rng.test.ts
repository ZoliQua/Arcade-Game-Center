import { describe, expect, it } from 'vitest';
import { makeRng, makeRngFrom } from './rng';

describe('rng', () => {
  it('is deterministic per seed and stays in [0, 1)', () => {
    const a = makeRng(42);
    const b = makeRng(42);
    for (let i = 0; i < 200; i++) {
      const v = a.next();
      expect(v).toBe(b.next());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    expect(makeRng(1).next()).not.toBe(makeRng(2).next());
  });

  it('resumes the exact sequence from a saved state', () => {
    const rng = makeRng(7);
    for (let i = 0; i < 13; i++) rng.next();
    const saved = rng.state();
    expect(Number.isInteger(saved)).toBe(true);
    const expected = Array.from({ length: 20 }, () => rng.next());
    const resumed = makeRngFrom(saved);
    expect(Array.from({ length: 20 }, () => resumed.next())).toEqual(expected);
    expect(resumed.state()).toBe(rng.state());
  });
});
