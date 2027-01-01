import { describe, expect, it } from 'vitest';
import { roll, type Dice } from './dice';
import { makeRng, makeRngFrom } from './rng';

describe('roll', () => {
  it('rolls all five dice when there are none yet, each 1–6', () => {
    const d = roll(null, [false, false, false, false, false], makeRng(3));
    expect(d).toHaveLength(5);
    for (const f of d) expect([1, 2, 3, 4, 5, 6]).toContain(f);
  });

  it('keeps held dice and only rerolls the rest', () => {
    const start: Dice = [6, 5, 4, 3, 2];
    const rng = makeRng(99);
    for (let i = 0; i < 50; i++) {
      const held = [true, false, true, false, true];
      const next = roll(start, held, rng);
      expect([next[0], next[2], next[4]]).toEqual([6, 4, 2]);
    }
  });

  it('is reproducible from the same seed and from a resumed state', () => {
    const a = makeRng(5);
    const b = makeRng(5);
    const none = [false, false, false, false, false];
    expect(roll(null, none, a)).toEqual(roll(null, none, b));
    const resumed = makeRngFrom(a.state());
    expect(roll(null, none, resumed)).toEqual(roll(null, none, a));
  });

  it('uses every face over many rolls', () => {
    const rng = makeRng(1);
    const seen = new Set<number>();
    for (let i = 0; i < 40; i++) roll(null, [false, false, false, false, false], rng).forEach((f) => seen.add(f));
    expect(seen.size).toBe(6);
  });
});
