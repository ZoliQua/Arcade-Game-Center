import { describe, expect, it } from 'vitest';
import { toLetters } from './letters';
import { markGuess } from './mark';

const L = (w: string, lang: 'en' | 'hu' | 'de' = 'en') => toLetters(w, lang);

describe('markGuess', () => {
  it('marks every letter right when the guess equals the answer', () => {
    expect(markGuess(L('kaput'), L('kaput'))).toEqual(['right', 'right', 'right', 'right', 'right']);
  });

  it('marks every letter absent when nothing is shared', () => {
    expect(markGuess(L('blind'), L('kaput'))).toEqual(['absent', 'absent', 'absent', 'absent', 'absent']);
  });

  it('marks letters in the wrong place as elsewhere', () => {
    expect(markGuess(L('tkapu'), L('kaput'))).toEqual(['elsewhere', 'elsewhere', 'elsewhere', 'elsewhere', 'elsewhere']);
    expect(markGuess(L('kapta'), L('kaput'))).toEqual(['right', 'right', 'right', 'elsewhere', 'absent']);
  });

  it('marks only one of two guessed copies when the answer has one', () => {
    // answer kaput has one a; guess "aaxxx" has two
    expect(markGuess(['a', 'a', 'x', 'y', 'z'], L('kaput'))).toEqual(['absent', 'right', 'absent', 'absent', 'absent']);
    // neither in place: first (left-most) copy is elsewhere, second absent
    expect(markGuess(['a', 'x', 'a', 'y', 'z'], ['k', 'a', 'p', 'u', 't'])).toEqual([
      'elsewhere',
      'absent',
      'absent',
      'absent',
      'absent',
    ]);
    expect(markGuess(['a', 'a', 'x', 'y', 'z'], ['k', 'k', 'a', 'u', 't'])).toEqual([
      'elsewhere',
      'absent',
      'absent',
      'absent',
      'absent',
    ]);
  });

  it('gives the right place priority over an earlier copy', () => {
    // answer has one a at index 3; guess has a at 0 and 3
    expect(markGuess(['a', 'b', 'c', 'a', 'd'], ['x', 'y', 'z', 'a', 'w'])).toEqual([
      'absent',
      'absent',
      'absent',
      'right',
      'absent',
    ]);
  });

  it('allows as many elsewhere marks as the answer has unmatched copies', () => {
    // answer has two e; guess has three e, none in place
    expect(markGuess(['x', 'e', 'e', 'e', 'y'], ['e', 'q', 'q', 'q', 'e'])).toEqual([
      'absent',
      'elsewhere',
      'elsewhere',
      'absent',
      'absent',
    ]);
    // one e right, one copy left for the leftmost other e
    expect(markGuess(['e', 'e', 'x', 'e', 'y'], ['q', 'e', 'e', 'q', 'q'])).toEqual([
      'elsewhere',
      'right',
      'absent',
      'absent',
      'absent',
    ]);
  });

  it('keeps the classic crane/speed style cases straight', () => {
    expect(markGuess(L('speed'), L('abide'))).toEqual(['absent', 'absent', 'elsewhere', 'absent', 'elsewhere']);
    expect(markGuess(L('geese'), L('these'))).toEqual(['absent', 'absent', 'right', 'right', 'right']);
  });

  it('treats Hungarian digraph units as single letters: sz never matches s', () => {
    const answer = L('asztal', 'hu'); // a sz t a l
    expect(markGuess(L('sakál', 'hu'), answer)).toEqual(['absent', 'elsewhere', 'absent', 'absent', 'right']);
    // a lone s in the guess is absent against an sz answer
    expect(markGuess(['s', 'x', 'x', 'x', 'x'], ['sz', 'a', 'b', 'c', 'd'])).toEqual([
      'absent',
      'absent',
      'absent',
      'absent',
      'absent',
    ]);
    // and sz is absent against an answer that only has s
    expect(markGuess(['sz', 'x', 'x', 'x', 'x'], ['s', 'a', 'b', 'c', 'd'])).toEqual([
      'absent',
      'absent',
      'absent',
      'absent',
      'absent',
    ]);
    expect(markGuess(['sz', 'a', 'x', 'x', 'x'], ['q', 'sz', 'b', 'c', 'd'])).toEqual([
      'elsewhere',
      'absent',
      'absent',
      'absent',
      'absent',
    ]);
  });

  it('does not mutate its inputs', () => {
    const g = ['a', 'b', 'c', 'd', 'e'];
    const a = ['e', 'd', 'c', 'b', 'a'];
    markGuess(g, a);
    expect(g).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(a).toEqual(['e', 'd', 'c', 'b', 'a']);
  });
});
