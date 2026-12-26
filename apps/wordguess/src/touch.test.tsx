import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang } from './arcade';
import { LAYOUTS } from './components/layouts';
import { ALPHABET } from './logic/letters';
import { setCoarsePointer } from './test/touchEnv';
import { answerOf, keyButton, notice, pinRandom, renderGame, rowText, stats, tiles, wait, word } from './test/wordguess';

vi.mock('./logic/words', async () => (await import('./test/words')).wordsModule);

beforeEach(() => {
  localStorage.clear();
  applyLang('en', { silent: true });
  vi.useFakeTimers();
  pinRandom();
  setCoarsePointer(true);
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const tap = (el: Element) =>
  act(() => {
    fireEvent.pointerDown(el, { pointerId: 1, pointerType: 'touch', button: 0 });
    fireEvent.pointerUp(el, { pointerId: 1, pointerType: 'touch', button: 0 });
    fireEvent.click(el);
  });
const tapKey = (unit: string) => tap(keyButton(unit));
const tapWord = (text: string) => [...text].forEach(tapKey);
const tapEnter = () => tap(screen.getByRole('button', { name: 'Enter' }));
const tapDelete = () => tap(screen.getByRole('button', { name: 'Delete' }));

async function started() {
  const view = await renderGame();
  tap(screen.getAllByRole('button', { name: 'Start' })[0]!);
  return view;
}

describe('Word Guess touch controls', () => {
  it('the board sits in a tap frame with the grid and the keyboard', async () => {
    await renderGame();
    const frame = screen.getByTestId('wordguess-frame');
    expect(frame.classList.contains('arc-board-tap')).toBe(true);
    expect(frame.contains(screen.getByTestId('wordguess-grid'))).toBe(true);
    expect(frame.contains(screen.getByTestId('wordguess-keyboard'))).toBe(true);
  });

  it('tapping keys types, Delete removes, Enter submits', async () => {
    await started();
    tapWord('slate');
    expect(rowText(0)).toBe('SLATE');
    tapDelete();
    expect(rowText(0)).toBe('SLAT');
    tapKey('e');
    tapEnter();
    expect(tiles(0)[2]!.getAttribute('data-mark')).toBe('right');
    expect(stats()).toMatch(/Try\s*2\/6/);
  });

  it('a tapped unknown word shows the message and costs no try', async () => {
    await started();
    tapWord('zzzzz');
    tapEnter();
    expect(notice()).toBe('Not in the word list');
    expect(stats()).toMatch(/Try\s*1\/6/);
  });

  it('a whole word can be solved by touch alone', async () => {
    await started();
    tapWord(word(answerOf('en')));
    tapEnter();
    wait(900);
    expect(screen.getByRole('dialog', { name: 'Solved!' })).toBeTruthy();
  });

  it('shows touch help instead of the key list', async () => {
    await renderGame();
    expect(screen.getByRole('list', { name: 'Touch controls' }).textContent).toContain('Tap a key');
    expect(screen.queryByText('Delete the last letter')).toBeNull();
  });

  it('the full-screen button toggles the immersive mode', async () => {
    await renderGame();
    fireEvent.click(screen.getByRole('button', { name: /Full screen/ }));
    expect(document.documentElement.dataset.arcadeImmersive).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: /Exit full screen/ }));
    expect(document.documentElement.dataset.arcadeImmersive).toBeUndefined();
  });
});

describe('Word Guess keyboard layouts', () => {
  it.each(['en', 'hu', 'de'] as const)('%s: every letter unit has exactly one key', (lang) => {
    const keys = LAYOUTS[lang].flat().filter((k) => k !== '⏎' && k !== '⌫');
    expect([...keys].sort()).toEqual([...ALPHABET[lang]].sort());
  });

  it('hu has all 44 units and no row wider than 10 keys, so 30 px keys fit 375 px', () => {
    expect(LAYOUTS.hu.flat().filter((k) => k !== '⏎' && k !== '⌫')).toHaveLength(44);
    for (const lang of ['en', 'hu', 'de'] as const) for (const row of LAYOUTS[lang]) expect(row.length).toBeLessThanOrEqual(10);
  });

  it('hu has the accented vowels and the digraphs as their own keys', async () => {
    applyLang('hu', { silent: true });
    await renderGame();
    for (const unit of ['á', 'é', 'í', 'ó', 'ö', 'ő', 'ú', 'ü', 'ű', 'cs', 'dz', 'dzs', 'gy', 'ly', 'ny', 'sz', 'ty', 'zs']) {
      expect(keyButton(unit), unit).toBeTruthy();
    }
  });

  it('de has ä ö ü ß keys and QWERTZ order', async () => {
    applyLang('de', { silent: true });
    await renderGame();
    for (const unit of ['ä', 'ö', 'ü', 'ß']) expect(keyButton(unit), unit).toBeTruthy();
    expect(LAYOUTS.de[0]!.slice(0, 6).join('')).toBe('qwertz');
  });
});
