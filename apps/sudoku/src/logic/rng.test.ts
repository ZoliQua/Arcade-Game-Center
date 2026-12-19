import { describe, expect, it } from 'vitest';
import { seededRng } from './rng';

describe('seededRng', () => {
  it('repeats for the same seed and differs between seeds', () => {
    const a = seededRng(42), b = seededRng(42), c = seededRng(43);
    const xs = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(xs);
    expect(c()).not.toBe(xs[0]);
  });
  it('stays in [0, 1)', () => {
    const r = seededRng(7);
    for (let i = 0; i < 1000; i++) {
      const x = r();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});
