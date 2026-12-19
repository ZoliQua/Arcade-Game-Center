import { beforeEach, describe, expect, it } from 'vitest';
import { SOLVED_KEY, markSolved, readSolved } from './solved';

beforeEach(() => localStorage.clear());

describe('solved pictures record', () => {
  it('starts empty and keeps the best score per picture', () => {
    expect(readSolved()).toEqual({});
    markSolved('heart', 400);
    markSolved('heart', 250);
    markSolved('house', 100);
    expect(readSolved()).toEqual({ heart: 400, house: 100 });
    markSolved('heart', 500);
    expect(readSolved().heart).toBe(500);
  });
  it('ignores garbage in storage', () => {
    localStorage.setItem(SOLVED_KEY, '{"a":"x","b":-3,"c":7}');
    expect(readSolved()).toEqual({ c: 7 });
    localStorage.setItem(SOLVED_KEY, '[1,2]');
    expect(readSolved()).toEqual({});
  });
  it('stores under arcade.nonogram.solved', () => {
    markSolved('heart', 1);
    expect(localStorage.getItem('arcade.nonogram.solved')).toContain('heart');
  });
});
