import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, LANGS } from './arcade';
import { MESSAGES } from './i18n';
import { SudokuGame } from './SudokuGame';
import { EMPTY_CELLS, SOLUTION } from './test/fixture';
import { cell, key } from './test/ui';

vi.mock('./logic/generator', async () => {
  const f = await import('./test/fixture');
  return { generate: () => ({ puzzle: [...f.PUZZLE], solution: [...f.SOLUTION] }) };
});

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
  applyLang('en', { silent: true });
  vi.useFakeTimers();
});
afterEach(() => {
  act(() => applyLang('en'));
  vi.useRealTimers();
});

/** Keys whose value may legitimately read the same in English (the key itself is still translated). */
const SAME_AS_EN = new Set<string>([]);
const [A, B] = EMPTY_CELLS;

describe('Sudoku i18n', () => {
  it('has every key in en, hu and de with a non-empty value', () => {
    const keys = Object.keys(MESSAGES.en).sort();
    expect(keys.length).toBeGreaterThan(70);
    for (const lang of LANGS) {
      expect(Object.keys(MESSAGES[lang]).sort()).toEqual(keys);
      for (const k of keys) expect((MESSAGES[lang] as Record<string, string>)[k]!.trim()).not.toBe('');
    }
  });

  it('leaves no English text in hu and de, and keeps every placeholder', () => {
    const en = MESSAGES.en as Record<string, string>;
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const lang of ['hu', 'de'] as const) {
      const m = MESSAGES[lang] as Record<string, string>;
      for (const k of Object.keys(en)) {
        if (!SAME_AS_EN.has(k)) expect(m[k], `${lang}.${k}`).not.toBe(en[k]);
        expect(vars(m[k]!), `${lang}.${k} placeholders`).toBe(vars(en[k]!));
      }
    }
  });

  it('uses the natural Sudoku terms', () => {
    const hu = MESSAGES.hu;
    const de = MESSAGES.de;
    expect([hu.diffEasy, hu.diffMedium, hu.diffHard, hu.diffExpert]).toEqual(['Könnyű', 'Közepes', 'Nehéz', 'Mester']);
    expect(hu.padNotes).toBe('Jegyzet mód');
    expect(hu.hint).toBe('Segítség');
    expect(hu.statMistakes).toBe('Hibák');
    expect([de.diffEasy, de.diffMedium, de.diffHard, de.diffExpert]).toEqual(['Leicht', 'Mittel', 'Schwer', 'Experte']);
    expect(de.padNotes).toBe('Notizmodus');
    expect(de.hint).toBe('Tipp');
    expect(de.statMistakes).toBe('Fehler');
  });

  it('renders the German start card and setup', () => {
    applyLang('de');
    render(<SudokuGame />);
    expect(screen.getByRole('dialog', { name: 'Sudoku' }).textContent).toMatch(/Ein frisches Rätsel \(Mittel\) wartet/);
    expect(screen.getByRole('button', { name: 'Mittel' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Experte' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Fehler prüfen' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Sudoku-Raster' })).toBeTruthy();
  });

  it('uses the Hungarian game name and labels', () => {
    applyLang('hu');
    render(<SudokuGame />);
    expect(screen.getByRole('dialog', { name: 'Szudoku' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mester' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Új feladvány' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Szudoku rács' })).toBeTruthy();
  });

  it('digit buttons keep their note-mode look in every language (no English selector)', () => {
    applyLang('hu');
    render(<SudokuGame />);
    act(() => key(' '));
    expect(screen.getByRole('button', { name: 'Szám: 1' }).getAttribute('data-digit')).toBe('1');
  });

  it('switching language mid-game keeps the puzzle: digits, notes, selection and the clock', () => {
    const { container } = render(<SudokuGame />);
    act(() => key(' '));
    act(() => void fireEvent.click(cell(container, A!)));
    act(() => key(String(SOLUTION[A!])));
    act(() => void fireEvent.click(cell(container, B!)));
    act(() => key('n'));
    act(() => key('1'));
    act(() => key('2'));
    act(() => void vi.advanceTimersByTime(2100));

    act(() => applyLang('hu'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(cell(container, A!).dataset.value).toBe(String(SOLUTION[A!]));
    expect(cell(container, B!).dataset.notes).toBe('12');
    expect(cell(container, B!).dataset.selected).toBe('true');
    const stats = container.querySelector('.arc-stats')?.textContent ?? '';
    expect(stats).toContain('00:02');
    expect(cell(container, B!).getAttribute('aria-label')).toMatch(/^\d+\. sor, \d+\. oszlop, .*jegyzet 12/);
    act(() => applyLang('de'));
    expect(cell(container, B!).getAttribute('aria-label')).toMatch(/^Zeile \d+, Spalte \d+, .*Notizen 12/);
    expect(cell(container, A!).dataset.value).toBe(String(SOLUTION[A!]));
  });
});
