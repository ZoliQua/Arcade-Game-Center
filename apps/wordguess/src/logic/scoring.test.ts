import { describe, expect, it } from 'vitest';
import { clampTotal, MAX_SCORE, wordScore } from './scoring';

describe('word guess scoring', () => {
  it('the first word in 3 tries pays 80', () => {
    expect(wordScore({ tries: 3, streak: 1, hard: false })).toBe(80);
  });

  it('the 21st word in 1 try on hard pays 450', () => {
    expect(wordScore({ tries: 1, streak: 21, hard: true })).toBe(450);
  });

  it('the streak bonus stops at x3 and fewer tries pay more', () => {
    expect(wordScore({ tries: 6, streak: 1, hard: false })).toBe(20);
    expect(wordScore({ tries: 1, streak: 1, hard: false })).toBe(120);
    expect(wordScore({ tries: 1, streak: 3, hard: false })).toBe(144);
    expect(wordScore({ tries: 1, streak: 100, hard: false })).toBe(360);
  });

  it('the run total is clamped at 5000', () => {
    expect(MAX_SCORE).toBe(5000);
    expect(clampTotal(4999)).toBe(4999);
    expect(clampTotal(12000)).toBe(5000);
    expect(clampTotal(-3)).toBe(0);
  });
});
