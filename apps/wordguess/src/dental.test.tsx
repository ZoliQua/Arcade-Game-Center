import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang } from './arcade';
import { answerOf, click, enter, keyButton, pinRandom, renderGame, rowText, stats, tiles, typeWord, wait, word } from './test/wordguess';

vi.mock('./logic/words', async () => (await import('./test/words')).wordsModule);

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
  applyLang('en', { silent: true });
  vi.useFakeTimers();
  pinRandom();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  applyDental(false, { silent: true });
});

const frame = () => screen.getByTestId('wordguess-frame');
const gridFrame = () => screen.getByTestId('wordguess-grid-frame');

describe('dental mode', () => {
  it('takes the secret words from the dental list', async () => {
    applyDental(true);
    await renderGame();
    click('Start');
    const answer = word(answerOf('en', 0, true));
    expect(['crown', 'molar']).toContain(answer);
    typeWord(answer);
    enter();
    wait(800);
    expect(screen.getByRole('dialog', { name: 'Solved!' })).toBeTruthy();
  });

  it('without dental mode the words come from the ordinary list', async () => {
    await renderGame();
    click('Start');
    const answer = word(answerOf('en', 0, false));
    expect(['crane', 'pilot', 'stone', 'mount', 'flame']).toContain(answer);
    typeWord(answer);
    enter();
    wait(800);
    expect(screen.getByRole('dialog', { name: 'Solved!' })).toBeTruthy();
  });

  it('puts a tooth frame and the clinic palette on the grid, and nothing of it otherwise', async () => {
    await renderGame();
    expect(frame().getAttribute('data-dental')).toBe('false');
    expect(gridFrame().getAttribute('data-dental')).toBe('false');
    expect(screen.queryByTestId('wordguess-teeth-top')).toBeNull();
    act(() => applyDental(true));
    expect(frame().getAttribute('data-dental')).toBe('true');
    expect(gridFrame().getAttribute('data-dental')).toBe('true');
    for (const place of ['top', 'bottom']) {
      const teeth = screen.getByTestId(`wordguess-teeth-${place}`);
      expect(teeth.getAttribute('aria-hidden')).toBe('true');
      expect(teeth.querySelectorAll('svg')).toHaveLength(5);
    }
    // The motif is decoration: the frame holds the grid itself, whose cells are untouched.
    expect(gridFrame().querySelectorAll('[role="gridcell"]')).toHaveLength(30);
  });

  it('keeps the marks and their symbols in the dental skin', async () => {
    applyDental(true);
    await renderGame();
    click('Start');
    const answer = word(answerOf('en', 0, true));
    typeWord(answer === 'crown' ? 'crane' : 'plain');
    enter();
    const marks = tiles(0).map((t) => t.dataset.mark);
    expect(new Set(marks).size).toBeGreaterThanOrEqual(2);
    for (const t of tiles(0)) {
      const symbol = { right: '✓', elsewhere: '•', absent: '✕' }[t.dataset.mark as 'right'];
      expect(t.textContent).toContain(symbol);
      expect(t.getAttribute('aria-label')).toMatch(/right place|wrong place|not in the word/);
    }
    expect(keyButton('c').getAttribute('data-mark')).toBeTruthy();
  });

  it('toggling dental mode mid-run changes the look only: the round, the typed letters and the clock stay', async () => {
    await renderGame();
    click('Start');
    const answer = word(answerOf('en', 0, false));
    typeWord('cr');
    wait(3100);
    expect(rowText(0)).toBe('CR');
    expect(stats()).toContain('00:03');
    act(() => void fireEvent.click(screen.getByRole('checkbox', { name: /Dental mode/ })));
    expect(frame().getAttribute('data-dental')).toBe('true');
    expect(screen.getByTestId('wordguess-teeth-top')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(rowText(0)).toBe('CR');
    expect(stats()).toContain('00:03');
    expect(localStorage.getItem('arcade.dental')).toBe('1');
    // The run keeps the list it started with.
    typeWord(answer.slice(2));
    enter();
    wait(800);
    expect(screen.getByRole('dialog', { name: 'Solved!' })).toBeTruthy();
  });

  it('explains the dental words in the mode panel', async () => {
    applyDental(true);
    await renderGame();
    expect(document.body.textContent).toContain('Dental mode: the secret words are dental words');
  });
});
