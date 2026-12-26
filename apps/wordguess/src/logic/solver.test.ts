import { describe, expect, it } from 'vitest';
import { toLetters } from './letters';
import { markGuess } from './mark';
import { consistent, narrow, pickGuess, wordsFrom } from './solver';
import { seededRng } from './rng';

const w = (text: string) => toLetters(text, 'en');
const LIST = ['crane', 'slate', 'stone', 'crate', 'plane', 'grace', 'trace', 'brick', 'aaaaa'].map(w);

describe('autopilot solver', () => {
  it('lists the words of an accepted set as units', () => {
    const set = new Set(LIST.map((u) => u.join('|')));
    expect(wordsFrom(set)).toEqual(LIST);
    expect(wordsFrom(set)).toBe(wordsFrom(set));
    expect(wordsFrom(new Set(['sz|a|l|m|a'])).at(0)).toEqual(['sz', 'a', 'l', 'm', 'a']);
  });

  it('keeps exactly the words that would have produced the same marks', () => {
    const guess = w('stone');
    const marks = markGuess(guess, w('crane'));
    const left = narrow(LIST, guess, marks).map((u) => u.join(''));
    expect(left).toContain('crane');
    expect(left).not.toContain('stone');
    for (const c of LIST) expect(consistent(c, guess, marks)).toBe(markGuess(guess, c).join() === marks.join());
  });

  it('prefers the word covering the most common untried letters', () => {
    const rng = seededRng(1);
    const pick = pickGuess(LIST, new Set(), rng);
    expect(pick.join('')).not.toBe('aaaaa');
    // After 'crane' was tried, its letters no longer count: a word of fresh letters wins over a repeat.
    const tried = new Set(['c', 'r', 'a', 'n', 'e']);
    const next = pickGuess(['crate', 'brick', 'stone'].map(w), tried, rng).join('');
    expect(next).toBe('stone');
  });

  it('samples at most 300 words for scoring but still returns a candidate', () => {
    const big: string[][] = [];
    for (let i = 0; i < 5000; i += 1) big.push(w(`${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + ((i >> 5) % 26))}abc`));
    const pick = pickGuess(big, new Set(), seededRng(3));
    expect(big.some((u) => u.join('|') === pick.join('|'))).toBe(true);
  });

  it('returns the only candidate left', () => {
    expect(pickGuess([w('crane')], new Set(), seededRng(1)).join('')).toBe('crane');
  });
});
