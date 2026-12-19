import { describe, expect, it } from 'vitest';
import { MAX_SCORE, nonogramScore } from './scoring';

const base = { mistakes: 0, hints: 0 };

describe('nonogramScore', () => {
  it('pays the full base within the par time', () => {
    expect(nonogramScore({ size: 20, seconds: 15 * 60, ...base })).toBe(3000);
    expect(nonogramScore({ size: 15, seconds: 8 * 60, ...base })).toBe(1500);
    expect(nonogramScore({ size: 10, seconds: 60, ...base })).toBe(600);
    expect(MAX_SCORE).toBe(3000);
  });
  it('pays proportionally less when slower, down to a quarter', () => {
    expect(nonogramScore({ size: 10, seconds: 6 * 60, ...base })).toBe(300);
    expect(nonogramScore({ size: 10, seconds: 3 * 3600, ...base })).toBe(150);
  });
  it('subtracts 50 per mistake and 100 per hint, never below 0', () => {
    expect(nonogramScore({ size: 10, seconds: 30, mistakes: 2, hints: 1 })).toBe(600 - 100 - 100);
    expect(nonogramScore({ size: 10, seconds: 30, mistakes: 50, hints: 9 })).toBe(0);
  });
  it('treats 0 seconds as 1', () => {
    expect(nonogramScore({ size: 10, seconds: 0, ...base })).toBe(600);
  });
});
