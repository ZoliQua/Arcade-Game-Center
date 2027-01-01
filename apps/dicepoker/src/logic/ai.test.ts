import { describe, expect, it } from 'vitest';
import type { DuelDifficulty } from '../arcade';
import { chooseHold, chooseRow } from './ai';
import { roll, type Dice } from './dice';
import { makeRng } from './rng';
import { ROWS, write, type RowId, type Sheet } from './sheet';

const LEVELS: DuelDifficulty[] = ['easy', 'medium', 'hard'];

/** A sheet with every row filled (score 0 is fine for these tests) except `open`. */
function onlyOpen(...open: RowId[]): Sheet {
  const s: Sheet = {};
  for (const r of ROWS) if (!open.includes(r)) s[r] = 0;
  return s;
}

describe('chooseHold', () => {
  it('always returns five booleans at every level and roll count', () => {
    const rng = makeRng(5);
    for (const level of LEVELS) {
      for (let i = 0; i < 20; i++) {
        const dice = roll(null, [], rng);
        for (const left of [1, 2] as const) {
          const held = chooseHold(dice, left, {}, level, rng);
          expect(held).toHaveLength(5);
          for (const h of held) expect(typeof h).toBe('boolean');
        }
      }
    }
  });

  it('holds the four sixes when poker is open', () => {
    const dice: Dice = [6, 6, 6, 6, 2];
    for (const level of ['medium', 'hard'] as const) {
      for (const left of [1, 2] as const) {
        expect(chooseHold(dice, left, {}, level, makeRng(1))).toEqual([true, true, true, true, false]);
        expect(chooseHold(dice, left, onlyOpen('poker', 'ones'), level, makeRng(1))).toEqual([
          true, true, true, true, false,
        ]);
      }
    }
  });

  it('chases the small run from 1-2-3-4-6 and never rerolls everything', () => {
    const dice: Dice = [1, 2, 3, 4, 6];
    for (const level of ['medium', 'hard'] as const) {
      for (const left of [1, 2] as const) {
        expect(chooseHold(dice, left, onlyOpen('small', 'ones'), level, makeRng(1))).toEqual([
          true, true, true, true, false,
        ]);
        expect(chooseHold(dice, left, onlyOpen('small', 'large', 'pair', 'twos'), level, makeRng(1)).slice(1, 4)).toEqual(
          [true, true, true],
        );
        // On a fresh sheet a 15-point run is not worth chasing over the six, but it never rerolls all.
        expect(chooseHold(dice, left, {}, level, makeRng(1)).some(Boolean)).toBe(true);
      }
    }
  });

  it('easy keeps the most common face (unless its 25 % random hold kicks in)', () => {
    let kept = 0;
    const rng = makeRng(11);
    for (let i = 0; i < 400; i++) {
      const held = chooseHold([3, 5, 3, 1, 3], 2, {}, 'easy', rng);
      if (held.join() === [true, false, true, false, true].join()) kept++;
    }
    // 75 % deliberate + a sliver of random holds that happen to match.
    expect(kept / 400).toBeGreaterThan(0.65);
    expect(kept / 400).toBeLessThan(0.9);
  });

  it('is deterministic: the same rng state gives the same choice', () => {
    for (const level of LEVELS) {
      const a = makeRng(42);
      const b = makeRng(42);
      for (let i = 0; i < 30; i++) {
        const dice = roll(null, [], makeRng(100 + i));
        expect(chooseHold(dice, 2, {}, level, a)).toEqual(chooseHold(dice, 2, {}, level, b));
        expect(chooseRow(dice, {}, level, a)).toBe(chooseRow(dice, {}, level, b));
      }
    }
  });

  it('hard decides a whole turn in under 50 ms on a cold sheet', () => {
    const sheet: Sheet = { twos: 6, full: 18 };
    const rng = makeRng(9);
    const t0 = performance.now();
    let dice = roll(null, [], rng);
    dice = roll(dice, chooseHold(dice, 2, sheet, 'hard', rng), rng);
    dice = roll(dice, chooseHold(dice, 1, sheet, 'hard', rng), rng);
    chooseRow(dice, sheet, 'hard', rng);
    expect(performance.now() - t0).toBeLessThan(50);
  });
});

describe('chooseRow', () => {
  it('always returns an empty row', () => {
    const rng = makeRng(3);
    for (const level of LEVELS) {
      let sheet: Sheet = {};
      for (let turn = 0; turn < ROWS.length; turn++) {
        const dice = roll(null, [], rng);
        const row = chooseRow(dice, sheet, level, rng);
        expect(sheet[row]).toBeUndefined();
        sheet = write(sheet, row, dice);
      }
    }
  });

  it('picks poker for five alike when it is open', () => {
    for (const level of LEVELS) {
      expect(chooseRow([5, 5, 5, 5, 5], {}, level, makeRng(1))).toBe('poker');
      expect(chooseRow([2, 2, 2, 2, 2], {}, level, makeRng(1))).toBe('poker');
    }
  });

  it('easy takes the highest immediate score', () => {
    expect(chooseRow([2, 3, 4, 5, 6], {}, 'easy', makeRng(1))).toBe('large');
    expect(chooseRow([6, 6, 6, 2, 4], onlyOpen('ones', 'pair', 'three'), 'easy', makeRng(1))).toBe('three');
  });

  it('hard dumps a hopeless roll where it costs least, not into chance', () => {
    const row = chooseRow([1, 1, 2, 3, 5], {}, 'hard', makeRng(1));
    expect(row).not.toBe('chance');
    expect(row).not.toBe('poker');
  });

  it('throws when the sheet is full', () => {
    expect(() => chooseRow([1, 2, 3, 4, 5], onlyOpen(), 'hard', makeRng(1))).toThrow();
  });
});
