import { describe, expect, it } from 'vitest';
import { newPlay, submit } from './play';
import { isWordGuessSession, playFitsLists, toSession } from './session';

const words = {
  answers: [['c', 'r', 'a', 'n', 'e'], ['s', 'l', 'a', 't', 'e']],
  dental: [['c', 'r', 'a', 'n', 'e']],
  accepted: new Set(['c|r|a|n|e', 's|l|a|t|e', 'h|e|l|l|o']),
};
const play = newPlay({ lang: 'en', dental: false, hard: false, words, seed: 1 });

describe('word guess session', () => {
  it('round-trips through JSON', () => {
    const s = submit({ ...play, round: { ...play.round, current: ['h', 'e', 'l', 'l', 'o'] } }, words).state;
    const saved = JSON.parse(JSON.stringify(toSession(s, 12)));
    expect(isWordGuessSession(saved)).toBe(true);
    expect(saved).toMatchObject({ v: 1, seconds: 12, play: { lang: 'en', solved: 0 } });
  });

  it('rejects a wrong shape', () => {
    const ok = JSON.parse(JSON.stringify(toSession(play, 0)));
    expect(isWordGuessSession(null)).toBe(false);
    expect(isWordGuessSession({ ...ok, v: 2 })).toBe(false);
    expect(isWordGuessSession({ ...ok, seconds: -1 })).toBe(false);
    expect(isWordGuessSession({ ...ok, play: { ...ok.play, lang: 'fr' } })).toBe(false);
    expect(isWordGuessSession({ ...ok, play: { ...ok.play, index: 99 } })).toBe(false);
    expect(isWordGuessSession({ ...ok, play: { ...ok.play, round: { ...ok.play.round, current: ['a', 'b', 'c', 'd', 'e', 'f'] } } })).toBe(false);
    expect(isWordGuessSession({ ...ok, play: { ...ok.play, round: { ...ok.play.round, answer: ['x'] } } })).toBe(false);
    expect(isWordGuessSession({ ...ok, play: { ...ok.play, score: 5001 } })).toBe(false);
  });

  it('rejects marks that do not match the guess', () => {
    const s = submit({ ...play, round: { ...play.round, current: ['h', 'e', 'l', 'l', 'o'] } }, words).state;
    const ok = JSON.parse(JSON.stringify(toSession(s, 0)));
    ok.play.round.marks[0] = ['right', 'right', 'right', 'right', 'right'];
    expect(isWordGuessSession(ok)).toBe(false);
  });

  it('rejects letters outside the alphabet of the saved language', () => {
    const ok = JSON.parse(JSON.stringify(toSession(play, 0)));
    ok.play.round.current = ['cs'];
    expect(isWordGuessSession(ok)).toBe(false);
  });
});

describe('a restored play against the loaded lists', () => {
  it('fits lists it was made from', () => {
    expect(playFitsLists(play, words)).toBe(true);
  });

  it('does not fit once the order points past a list that shrank', () => {
    const grown = { ...play, order: [0, 1, 2, 3] };
    expect(isWordGuessSession(JSON.parse(JSON.stringify(toSession(grown, 0))))).toBe(true);
    expect(playFitsLists(grown, words)).toBe(false);
  });

  it('does not fit once the answer in play left the accepted list', () => {
    const gone = { ...play, round: { ...play.round, answer: ['q', 'u', 'e', 'e', 'r'] } };
    expect(isWordGuessSession(JSON.parse(JSON.stringify(toSession(gone, 0))))).toBe(true);
    expect(playFitsLists(gone, words)).toBe(false);
  });

  it('checks the dental pool of a dental run', () => {
    const dental = { ...play, dental: true, order: [0, 1] };
    expect(playFitsLists(dental, words)).toBe(false);
    expect(playFitsLists({ ...dental, order: [0] }, words)).toBe(true);
  });
});
