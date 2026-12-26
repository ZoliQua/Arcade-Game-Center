import { beforeEach, describe, expect, it } from 'vitest';
import { BEST_KEY, readBest, recordBest } from './best';

beforeEach(() => localStorage.clear());

describe('best per layout', () => {
  it('starts at zero for every layout', () => {
    expect(readBest()).toEqual({ turtle: 0, pyramid: 0, fortress: 0, bridge: 0, cross: 0 });
  });

  it('keeps the higher score per layout and says when it is a new best', () => {
    expect(recordBest('cross', 500)).toBe(true);
    expect(recordBest('cross', 300)).toBe(false);
    expect(recordBest('turtle', 900)).toBe(true);
    expect(readBest()).toMatchObject({ cross: 500, turtle: 900, bridge: 0 });
    expect(localStorage.getItem(BEST_KEY)).toBeTruthy();
    expect(BEST_KEY).toBe('arcade.mahjong.best');
  });

  it('a zero score is never a best', () => {
    expect(recordBest('cross', 0)).toBe(false);
  });

  it('ignores garbage in storage', () => {
    localStorage.setItem(BEST_KEY, JSON.stringify({ turtle: 'x', cross: -5, bridge: 120.7, nope: 3 }));
    expect(readBest()).toEqual({ turtle: 0, pyramid: 0, fortress: 0, bridge: 0, cross: 0 });
    localStorage.setItem(BEST_KEY, '{oops');
    expect(readBest().turtle).toBe(0);
  });
});
