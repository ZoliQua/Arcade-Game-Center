import { describe, expect, it } from 'vitest';
import { MAX_SCORE, mahjongScore } from './scoring';

const base = { tiles: 144, pairs: 72, seconds: 360, par: 360, hints: 0, shuffles: 0, cleared: true };

describe('mahjongScore', () => {
  it('turtle cleared at par without aids: 720 + 720 + 720', () => {
    expect(mahjongScore(base)).toBe(2880);
  });

  it('is capped at 3000', () => {
    expect(MAX_SCORE).toBe(3000);
    expect(mahjongScore({ ...base, seconds: 0 })).toBeLessThanOrEqual(3000);
    expect(mahjongScore({ ...base, tiles: 200, pairs: 100, par: 500, seconds: 1 })).toBe(3000);
  });

  it('finishing early keeps 10 per pair: 20 pairs make 200', () => {
    expect(mahjongScore({ ...base, pairs: 20, cleared: false })).toBe(200);
  });

  it('each hint costs 30 and each shuffle 100', () => {
    expect(mahjongScore({ ...base, hints: 2 })).toBe(2820);
    expect(mahjongScore({ ...base, shuffles: 1 })).toBe(2780);
    expect(mahjongScore({ ...base, pairs: 20, cleared: false, hints: 1, shuffles: 1 })).toBe(70);
  });

  it('never drops below 0', () => {
    expect(mahjongScore({ ...base, pairs: 1, cleared: false, hints: 5, shuffles: 3 })).toBe(0);
  });

  it('a slower clear earns a smaller time bonus (par / time of the 10 per tile)', () => {
    expect(mahjongScore({ ...base, seconds: 720 })).toBe(720 + 720 + 720);
    expect(mahjongScore({ ...base, seconds: 7200 })).toBe(720 + 720 + 72);
    expect(mahjongScore({ ...base, seconds: 0 })).toBe(2880); // faster than par: the bonus stops at par
  });

  it('a smaller board pays proportionally', () => {
    expect(mahjongScore({ tiles: 62, pairs: 31, seconds: 155, par: 155, hints: 0, shuffles: 0, cleared: true })).toBe(310 + 310 + 620);
  });
});
