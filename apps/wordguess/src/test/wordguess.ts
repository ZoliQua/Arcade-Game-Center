import { createElement, type FunctionComponent } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { saveSession, type ArcadeGameProps } from '../arcade';
import { ALPHABET, type WordLang } from '../logic/letters';
import { newPlay, shuffledOrder, type PlayState } from '../logic/play';
import { SESSION_SCHEMA, toSession } from '../logic/session';
import { LISTS } from './words';
import { WordGuessGame } from '../WordGuessGame';

export const RANDOM = 0.5;
export const SEED = Math.floor(RANDOM * 0x100000000);

/** Pins Math.random so the order of every run is known; undone by `vi.restoreAllMocks`. */
export const pinRandom = () => vi.spyOn(Math, 'random').mockReturnValue(RANDOM);

/** The `nth` answer of a fresh run in `lang` when Math.random is pinned. */
export function answerOf(lang: WordLang, nth = 0, dental = false): string[] {
  const pool = dental ? LISTS[lang].dental : LISTS[lang].answers;
  return pool[shuffledOrder(pool.length, SEED)[nth]!]!;
}

export const word = (units: string[]): string => units.join('');

/** A play state on a known answer, as a run just started. */
export const freshPlay = (lang: WordLang, over: Partial<PlayState> = {}): PlayState => ({
  ...newPlay({ lang, dental: false, hard: false, words: LISTS[lang], seed: SEED }),
  ...over,
});

export function saveRun(play: PlayState, seconds = 5): void {
  saveSession('wordguess', { schema: SESSION_SCHEMA, data: toSession(play, seconds), seconds, score: 0 });
}

/** Renders the game and lets the word lists load. */
export async function renderGame(props: ArcadeGameProps = {}) {
  const view = render(createElement(WordGuessGame as FunctionComponent<ArcadeGameProps>, props));
  await act(async () => {});
  return view;
}

export const press = (k: string) => act(() => void fireEvent.keyDown(window, { key: k }));
/** Types a word with the physical keyboard, one character at a time (so Hungarian digraphs merge). */
export const typeWord = (text: string) => {
  for (const ch of [...text]) press(ch);
};
export const enter = () => press('Enter');

export const grid = () => screen.getByTestId('wordguess-grid');
export const tiles = (row: number): HTMLElement[] => [...grid().querySelectorAll<HTMLElement>(`[data-row="${row}"] [role="gridcell"]`)];
export const rowText = (row: number): string => tiles(row).map((t) => t.firstChild?.textContent ?? '').join('');
export const notice = () => screen.getByTestId('wordguess-notice').textContent ?? '';
export const keyButton = (unit: string) => screen.getByTestId('wordguess-keyboard').querySelector<HTMLElement>(`[data-unit="${unit}"]`)!;
export const stats = () => document.querySelector('.arc-stats')?.textContent ?? '';

/** The first button by name (a card comes before the side panel); a card button also carries its key hint ("Next wordSpace"), which the match allows. */
export const buttonNamed = (name: string | RegExp): HTMLElement =>
  screen.getAllByRole('button', { name: typeof name === 'string' ? new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(Space|Enter|Esc)?$`) : name })[0]!;
export const click = (name: string | RegExp) => act(() => void fireEvent.click(buttonNamed(name)));
export const tap = (el: Element) => act(() => void fireEvent.click(el));
export const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

/** Starts a run and types nothing. */
export function start() {
  click('Start');
}

export const ALPHABETS = ALPHABET;
