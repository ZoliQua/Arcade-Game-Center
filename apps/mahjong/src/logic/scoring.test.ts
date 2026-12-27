import { describe, expect, it } from 'vitest';
import { LAYOUTS, layoutById } from './layouts';
import { BEST_POSSIBLE, MAX_SCORE, mahjongScore, maxScoreFor, PERFECT_POINTS_PER_TILE } from './scoring';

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

describe('maxScoreFor', () => {
  // Review Focus: the texts state the real maximum, not the 3000 cap.
  it('is a perfect clear of the layout: 20 points per tile, under the cap', () => {
    expect(PERFECT_POINTS_PER_TILE).toBe(20);
    for (const l of LAYOUTS) {
      const perfect = mahjongScore({ tiles: l.slots.length, pairs: l.slots.length / 2, seconds: 1, par: l.par, hints: 0, shuffles: 0, cleared: true });
      expect(maxScoreFor(l.slots.length), l.id).toBe(perfect);
      expect(perfect).toBeLessThanOrEqual(MAX_SCORE);
    }
    expect(maxScoreFor(layoutById('turtle').slots.length)).toBe(2880);
    expect(maxScoreFor(layoutById('pyramid').slots.length)).toBe(2880);
    expect(maxScoreFor(layoutById('bridge').slots.length)).toBe(1280);
    expect(BEST_POSSIBLE).toBe(2880);
  });
});
