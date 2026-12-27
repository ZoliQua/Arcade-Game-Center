import { ALPHABET, WORD_LENGTH, type WordLang } from './letters';
import { markGuess } from './mark';
import { MAX_TRIES, type PlayState, type Round, type Words } from './play';
import { MAX_SCORE } from './scoring';

/** Bump when the saved shape changes; older saves are then discarded. */
export const SESSION_SCHEMA = 1;

export type WordGuessSession = { v: 1; play: PlayState; seconds: number };

export const toSession = (play: PlayState, seconds: number): WordGuessSession => ({ v: 1, play, seconds });

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
export const isLang = (v: unknown): v is WordLang => v === 'en' || v === 'hu' || v === 'de';
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

function isUnits(v: unknown, lang: WordLang, max: number): v is string[] {
  return Array.isArray(v) && v.length <= max && v.every((u) => typeof u === 'string' && ALPHABET[lang].includes(u));
}

function isRound(v: unknown, lang: WordLang): v is Round {
  if (!isRecord(v) || !isUnits(v.answer, lang, WORD_LENGTH) || v.answer.length !== WORD_LENGTH) return false;
  if (!isUnits(v.current, lang, WORD_LENGTH)) return false;
  const { guesses, marks } = v;
  if (!Array.isArray(guesses) || !Array.isArray(marks) || guesses.length > MAX_TRIES || marks.length !== guesses.length) return false;
  return guesses.every((g, i) => {
    if (!isUnits(g, lang, WORD_LENGTH) || g.length !== WORD_LENGTH) return false;
    const expected = markGuess(g, v.answer as string[]);
    const m = marks[i];
    return Array.isArray(m) && m.length === WORD_LENGTH && m.every((x, j) => x === expected[j]);
  });
}

function isPlay(v: unknown): v is PlayState {
  if (!isRecord(v) || !isLang(v.lang)) return false;
  if (typeof v.dental !== 'boolean' || typeof v.hard !== 'boolean' || typeof v.over !== 'boolean') return false;
  if (!Array.isArray(v.order) || v.order.length === 0 || !v.order.every(isCount)) return false;
  if (!isCount(v.index) || v.index >= v.order.length) return false;
  if (!isCount(v.solved) || !isCount(v.score) || v.score > MAX_SCORE) return false;
  return isRound(v.round, v.lang);
}

export function isWordGuessSession(v: unknown): v is WordGuessSession {
  if (!isRecord(v) || v.v !== 1) return false;
  if (typeof v.seconds !== 'number' || !Number.isFinite(v.seconds) || v.seconds < 0) return false;
  return isPlay(v.play);
}

/**
 * Whether a restored play still matches the word lists now loaded (they change between versions): every index of
 * its order must lie inside the pool of its mode, or `nextRound` would read past the list, and the answer of the
 * round in play must still be an accepted word (a word since removed, e.g. by the blocklist, is not played on).
 * `isRound` already checked the answer to be five units.
 */
export function playFitsLists(play: PlayState, words: Pick<Words, 'answers' | 'dental' | 'accepted'>): boolean {
  const size = (play.dental ? words.dental : words.answers).length;
  return play.order.every((i) => i < size) && words.accepted.has(play.round.answer.join('|'));
}
