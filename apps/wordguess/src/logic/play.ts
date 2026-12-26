import { ALPHABET, backspace as dropUnit, typeLetter, WORD_LENGTH, type WordLang } from './letters';
import { markGuess, type Mark } from './mark';
import { seededRng } from './rng';
import { clampTotal, wordScore } from './scoring';
import type { WordLists } from './words';

export const MAX_TRIES = 6;

export type Words = Pick<WordLists, 'answers' | 'accepted' | 'dental'>;

export type Round = {
  answer: string[];
  guesses: string[][];
  marks: Mark[][];
  /** The guess being typed (letter units). */
  current: string[];
};

/** One run = one streak of words. */
export type PlayState = {
  lang: WordLang;
  dental: boolean;
  hard: boolean;
  /** Seeded shuffle of the answer indices of this run's language (and list). */
  order: number[];
  index: number;
  round: Round;
  solved: number;
  score: number;
  over: boolean;
};

export type SubmitResult = 'ok' | 'short' | 'unknown' | 'hard-rule' | 'closed';
export type RoundStatus = 'playing' | 'won' | 'lost';
export type HardViolation = { kind: 'place'; index: number; unit: string } | { kind: 'use'; unit: string };

const pool = (words: Words, dental: boolean): string[][] => (dental ? words.dental : words.answers);
const freshRound = (answer: string[]): Round => ({ answer, guesses: [], marks: [], current: [] });

/** Fisher–Yates shuffle of 0..size-1 from a seed. */
export function shuffledOrder(size: number, seed: number): number[] {
  const rng = seededRng(seed);
  const order = Array.from({ length: size }, (_, i) => i);
  for (let i = size - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

export function roundStatus(round: Round): RoundStatus {
  const last = round.marks[round.marks.length - 1];
  if (last && last.every((m) => m === 'right')) return 'won';
  return round.guesses.length >= MAX_TRIES ? 'lost' : 'playing';
}

/** Whether anything was typed or guessed in the round yet. */
export const roundTouched = (round: Round): boolean => round.guesses.length > 0 || round.current.length > 0;

export function newPlay(input: { lang: WordLang; dental: boolean; hard: boolean; words: Words; seed: number }): PlayState {
  const { lang, dental, hard, words, seed } = input;
  const list = pool(words, dental);
  const order = shuffledOrder(list.length, seed);
  return { lang, dental, hard, order, index: 0, round: freshRound(list[order[0]!]!), solved: 0, score: 0, over: false };
}

const open = (state: PlayState): boolean => !state.over && roundStatus(state.round) === 'playing';

/**
 * A physical key (`whole` false: Hungarian `c`,`s` merge into `cs`) or an on-screen key
 * (`whole` true: the key is a whole unit and is appended as it is).
 */
export function type(state: PlayState, key: string, whole = false): PlayState {
  if (!open(state)) return state;
  const { current } = state.round;
  let next: string[];
  if (whole) {
    const unit = key.normalize('NFC').toLowerCase();
    next = ALPHABET[state.lang].includes(unit) && current.length < WORD_LENGTH ? [...current, unit] : current;
  } else {
    next = typeLetter(current, key, state.lang);
  }
  return next === current ? state : { ...state, round: { ...state.round, current: next } };
}

export function backspace(state: PlayState): PlayState {
  if (!open(state) || state.round.current.length === 0) return state;
  return { ...state, round: { ...state.round, current: dropUnit(state.round.current) } };
}

/** Hard mode: every right unit stays in place, every present unit is used again. */
export function hardViolation(round: Round, guess: string[]): HardViolation | null {
  for (let g = 0; g < round.guesses.length; g++) {
    const prev = round.guesses[g]!;
    const marks = round.marks[g]!;
    for (let i = 0; i < prev.length; i++) {
      if (marks[i] === 'right' && guess[i] !== prev[i]) return { kind: 'place', index: i, unit: prev[i]! };
    }
  }
  for (let g = 0; g < round.guesses.length; g++) {
    const prev = round.guesses[g]!;
    const marks = round.marks[g]!;
    const need = new Map<string, number>();
    prev.forEach((u, i) => marks[i] !== 'absent' && need.set(u, (need.get(u) ?? 0) + 1));
    for (const [unit, n] of need) {
      if (guess.filter((u) => u === unit).length < n) return { kind: 'use', unit };
    }
  }
  return null;
}

/**
 * Checks the guess in progress. Short, unknown and hard-rule guesses are refused and cost no try.
 * A solved word scores; a sixth miss ends the run.
 */
export function submit(state: PlayState, words: Pick<Words, 'accepted'>): { state: PlayState; result: SubmitResult } {
  if (!open(state)) return { state, result: 'closed' };
  const { round } = state;
  const guess = round.current;
  if (guess.length < WORD_LENGTH) return { state, result: 'short' };
  if (!words.accepted.has(guess.join('|'))) return { state, result: 'unknown' };
  if (state.hard && hardViolation(round, guess)) return { state, result: 'hard-rule' };
  const next: Round = {
    ...round,
    guesses: [...round.guesses, guess],
    marks: [...round.marks, markGuess(guess, round.answer)],
    current: [],
  };
  const status = roundStatus(next);
  let { solved, score, over } = state;
  if (status === 'won') {
    solved += 1;
    score = clampTotal(score + wordScore({ tries: next.guesses.length, streak: solved, hard: state.hard }));
  } else if (status === 'lost') over = true;
  return { state: { ...state, round: next, solved, score, over }, result: 'ok' };
}

/** A fresh round in another language: new order, same streak and score. */
export function switchLang(state: PlayState, words: Words, lang: WordLang, seed: number): PlayState {
  const list = pool(words, state.dental);
  const order = shuffledOrder(list.length, seed);
  return { ...state, lang, order, index: 0, round: freshRound(list[order[0]!]!) };
}

/**
 * After a solved round: the next answer of the order (in `lang`, default the current language; `words`
 * are that language's lists). The run is over once the list is used up. An open round is left alone.
 */
export function nextRound(state: PlayState, words: Words, seed: number, lang: WordLang = state.lang): PlayState {
  if (state.over || roundStatus(state.round) !== 'won') return state;
  if (lang !== state.lang) return switchLang(state, words, lang, seed);
  const list = pool(words, state.dental);
  const index = state.index + 1;
  if (index >= state.order.length) return { ...state, over: true };
  return { ...state, index, round: freshRound(list[state.order[index]!]!) };
}

/** Finish early: the run ends and keeps its total. */
export function finish(state: PlayState): PlayState {
  return state.over ? state : { ...state, over: true };
}
