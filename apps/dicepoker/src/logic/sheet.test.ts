import { describe, expect, it } from 'vitest';
import type { Dice } from './dice';
import { ROWS, isComplete, rowScore, sheetTotal, upperBonus, upperTotal, write, type Sheet } from './sheet';

const d = (...f: number[]) => f as unknown as Dice;

describe('rowScore', () => {
  it('has the 13 rows in order', () => {
    expect(ROWS).toEqual(['ones', 'twos', 'threes', 'fours', 'fives', 'sixes', 'pair', 'three', 'full', 'small', 'large', 'poker', 'chance']);
  });

  it('scores five sixes', () => {
    const x = d(6, 6, 6, 6, 6);
    expect(rowScore('pair', x)).toBe(12);
    expect(rowScore('three', x)).toBe(18);
    expect(rowScore('full', x)).toBe(30);
    expect(rowScore('poker', x)).toBe(50);
    expect(rowScore('chance', x)).toBe(30);
    expect(rowScore('sixes', x)).toBe(30);
    expect(rowScore('ones', x)).toBe(0);
  });

  it('scores straights', () => {
    expect(rowScore('small', d(1, 2, 3, 4, 5))).toBe(15);
    expect(rowScore('large', d(1, 2, 3, 4, 5))).toBe(0);
    expect(rowScore('large', d(2, 3, 4, 5, 6))).toBe(20);
    expect(rowScore('small', d(5, 4, 3, 2, 1))).toBe(15);
    expect(rowScore('small', d(2, 3, 4, 5, 6))).toBe(0);
    expect(rowScore('small', d(1, 2, 3, 4, 4))).toBe(0);
  });

  it('scores full house', () => {
    expect(rowScore('full', d(3, 3, 3, 5, 5))).toBe(19);
    expect(rowScore('full', d(5, 3, 5, 3, 3))).toBe(19);
    expect(rowScore('full', d(3, 3, 3, 5, 6))).toBe(0);
    expect(rowScore('full', d(4, 4, 4, 4, 2))).toBe(0);
  });

  it('counts four alike as pair and three', () => {
    const x = d(4, 4, 4, 4, 2);
    expect(rowScore('pair', x)).toBe(8);
    expect(rowScore('three', x)).toBe(12);
    expect(rowScore('poker', x)).toBe(0);
  });

  it('picks the highest pair and 3 × the tripled face', () => {
    expect(rowScore('pair', d(2, 2, 5, 5, 3))).toBe(10);
    expect(rowScore('pair', d(1, 2, 3, 4, 6))).toBe(0);
    expect(rowScore('three', d(2, 2, 5, 5, 5))).toBe(15);
    expect(rowScore('three', d(2, 2, 5, 5, 3))).toBe(0);
  });

  it('sums upper rows and chance', () => {
    expect(rowScore('threes', d(3, 3, 1, 3, 6))).toBe(9);
    expect(rowScore('chance', d(1, 2, 3, 4, 6))).toBe(16);
  });
});

describe('sheet', () => {
  const upper = (n: number): Sheet => ({ ones: n });

  it('awards the bonus at 63 and not at 62', () => {
    const s62: Sheet = { ones: 2, twos: 6, threes: 9, fours: 12, fives: 15, sixes: 18 };
    expect(upperTotal(s62)).toBe(62);
    expect(upperBonus(s62)).toBe(0);
    const s63: Sheet = { ...s62, ones: 3 };
    expect(upperTotal(s63)).toBe(63);
    expect(upperBonus(s63)).toBe(35);
    expect(sheetTotal(s63)).toBe(63 + 35);
    expect(upperTotal(upper(0))).toBe(0);
  });

  it('write returns a new sheet and throws on a filled row', () => {
    const s: Sheet = {};
    const s2 = write(s, 'chance', d(1, 2, 3, 4, 6));
    expect(s).toEqual({});
    expect(s2).toEqual({ chance: 16 });
    expect(() => write(s2, 'chance', d(6, 6, 6, 6, 6))).toThrow();
  });

  it('allows a zero in any empty row', () => {
    expect(write({}, 'poker', d(1, 2, 3, 4, 6))).toEqual({ poker: 0 });
    expect(write({}, 'sixes', d(1, 1, 1, 1, 1))).toEqual({ sixes: 0 });
  });

  it('is complete only with all 13 rows', () => {
    let s: Sheet = {};
    for (const r of ROWS) {
      expect(isComplete(s)).toBe(false);
      s = write(s, r, d(1, 1, 1, 1, 1));
    }
    expect(isComplete(s)).toBe(true);
  });

  it('reaches the best possible total of 315', () => {
    let s: Sheet = {};
    const best: Record<string, Dice> = {
      ones: d(1, 1, 1, 1, 1), twos: d(2, 2, 2, 2, 2), threes: d(3, 3, 3, 3, 3), fours: d(4, 4, 4, 4, 4),
      fives: d(5, 5, 5, 5, 5), sixes: d(6, 6, 6, 6, 6), pair: d(6, 6, 6, 6, 6), three: d(6, 6, 6, 6, 6),
      full: d(6, 6, 6, 6, 6), small: d(1, 2, 3, 4, 5), large: d(2, 3, 4, 5, 6), poker: d(6, 6, 6, 6, 6),
      chance: d(6, 6, 6, 6, 6),
    };
    for (const r of ROWS) s = write(s, r, best[r]);
    expect(upperTotal(s)).toBe(105);
    expect(sheetTotal(s)).toBe(315);
  });
});
