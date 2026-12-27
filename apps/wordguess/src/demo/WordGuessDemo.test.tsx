import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, readStats } from '../arcade';
import { markGuess, type Mark } from '../logic/mark';
import { loadWords } from '../logic/words';
import { DEMO_TYPE_MS, WordGuessDemo } from './WordGuessDemo';

beforeEach(async () => {
  applyDental(false, { silent: true });
  applyLang('en', { silent: true });
  localStorage.clear();
  // The lists are real (and cached): load them before the fake clock starts.
  await Promise.all([loadWords('en'), loadWords('hu'), loadWords('de')]);
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-26T14:30:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
  applyLang('en', { silent: true });
  applyDental(false, { silent: true });
});

type Row = { units: string[]; marks: Mark[] };
const root = (c: HTMLElement) => c.querySelector<HTMLElement>('.arc-demo')!;
const round = (c: HTMLElement) => Number(root(c).dataset.round);
const settle = () => act(async () => {});
const tick = (ms = DEMO_TYPE_MS) => act(() => void vi.advanceTimersByTime(ms));

/** The rows of the grid that were submitted (their tiles carry a mark). */
const submitted = (c: HTMLElement): Row[] =>
  Array.from(c.querySelectorAll<HTMLElement>('[data-row]'))
    .map((row) => Array.from(row.querySelectorAll<HTMLElement>('[role="gridcell"]')))
    .filter((tiles) => tiles.every((t) => t.dataset.mark))
    .map((tiles) => ({ units: tiles.map((t) => (t.firstChild?.textContent ?? '').toLowerCase()), marks: tiles.map((t) => t.dataset.mark as Mark) }));
const typed = (c: HTMLElement): string[] =>
  Array.from(c.querySelectorAll<HTMLElement>('[data-active] [role="gridcell"]'))
    .map((t) => (t.firstChild?.textContent ?? '').toLowerCase())
    .filter(Boolean);

/** Every submitted row must be a possible answer to all the rows above it. */
function expectConsistent(rows: Row[]) {
  rows.forEach((row, r) => {
    for (let p = 0; p < r; p += 1) {
      const prev = rows[p]!;
      expect(markGuess(prev.units, row.units), `row ${r + 1} against row ${p + 1}`).toEqual(prev.marks);
    }
  });
}

describe('<WordGuessDemo />', () => {
  it('types one letter per 150 ms, submits, restarts after the round and writes nothing', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const { container } = render(<WordGuessDemo />);
    await settle();
    expect(root(container).getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('button, input, [tabindex]:not([tabindex="-1"])')).toBeNull();
    expect(container.querySelectorAll('[role="gridcell"]')).toHaveLength(30);
    expect(typed(container)).toHaveLength(0);
    for (let n = 1; n <= 5; n += 1) {
      tick();
      expect(typed(container)).toHaveLength(n);
    }
    tick();
    expect(submitted(container)).toHaveLength(1);
    expect(submitted(container)[0]!.marks).toHaveLength(5);
    for (let i = 0; i < 1200 && round(container) === 0; i += 1) tick();
    expect(round(container)).toBe(1);
    expect(submitted(container).length).toBeLessThanOrEqual(1);
    expect(readStats('wordguess').plays).toBe(0);
    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });

  it.each(['en', 'hu', 'de'] as const)('never guesses a word that contradicts the earlier marks, and only curated words of the %s lists', async (lang) => {
    applyLang(lang, { silent: true });
    const lists = await loadWords(lang);
    // The landing page shows its guesses: only hand-curated answers and dental words, never the whole accepted list.
    const curated = new Set([...lists.answers, ...lists.dental].map((u) => u.join('|')));
    const { container } = render(<WordGuessDemo />);
    await settle();
    let checked = 0;
    for (let i = 0; i < 2500 && round(container) < 6; i += 1) {
      tick();
      const rows = submitted(container);
      expectConsistent(rows);
      for (const row of rows) expect(curated.has(row.units.join('|')), row.units.join('')).toBe(true);
      checked = Math.max(checked, rows.length);
    }
    expect(round(container)).toBeGreaterThanOrEqual(6);
    expect(checked).toBeGreaterThanOrEqual(3);
  });

  it('solves most rounds within six tries on the real lists', async () => {
    const { container } = render(<WordGuessDemo />);
    await settle();
    let wins = 0;
    let seen = 0;
    for (let i = 0; i < 4000 && seen < 8; i += 1) {
      tick();
      if (round(container) > seen) {
        seen = round(container);
      }
      const rows = submitted(container);
      const last = rows.at(-1);
      if (last?.marks.every((m) => m === 'right') && root(container).dataset.result === 'won') {
        wins += 1;
        // count each won round once: wait for the restart
        for (let j = 0; j < 200 && round(container) === seen; j += 1) tick();
      }
    }
    expect(wins).toBeGreaterThanOrEqual(4);
  });

  it('takes the answers from the dental list in dental mode and wears the tooth frame', async () => {
    applyDental(true, { silent: true });
    const dental = new Set((await loadWords('en')).dental.map((u) => u.join('|')));
    const { container } = render(<WordGuessDemo />);
    await settle();
    expect(container.querySelector('[data-testid="wordguess-teeth-top"]')).not.toBeNull();
    let won = 0;
    for (let i = 0; i < 6000 && won < 3; i += 1) {
      tick();
      if (root(container).dataset.result === 'won') {
        const last = submitted(container).at(-1)!;
        expect(dental.has(last.units.join('|'))).toBe(true);
        won += 1;
        const r = round(container);
        for (let j = 0; j < 200 && round(container) === r; j += 1) tick();
      }
    }
    expect(won).toBeGreaterThanOrEqual(1);
  });

  it('freezes when inactive and goes on when active again', async () => {
    const { container, rerender } = render(<WordGuessDemo active={false} />);
    await settle();
    tick(10_000);
    expect(typed(container)).toHaveLength(0);
    expect(submitted(container)).toHaveLength(0);
    rerender(<WordGuessDemo active />);
    tick();
    expect(typed(container)).toHaveLength(1);
    rerender(<WordGuessDemo active={false} />);
    tick(10_000);
    expect(typed(container)).toHaveLength(1);
  });
});
