import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, LANGS } from './arcade';
import { MESSAGES } from './i18n';
import { ReversiGame } from './ReversiGame';
import { cell, key, OPENING } from './test/reversi';

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
  vi.useFakeTimers();
});
afterEach(() => {
  act(() => applyLang('en'));
  vi.useRealTimers();
});

/** Keys whose value may legitimately read the same in English (the key itself is still translated). */
const SAME_AS_EN = new Set<string>(['keyPause']);

describe('Reversi i18n', () => {
  it('has every key in en, hu and de with a non-empty value', () => {
    const keys = Object.keys(MESSAGES.en).sort();
    expect(keys.length).toBeGreaterThan(80);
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

  it('uses the natural Reversi terms', () => {
    const { hu, de } = MESSAGES;
    expect(hu.cellDark).toBe('sötét korong');
    expect(hu.cellLight).toBe('világos korong');
    expect(hu.passBanner).toMatch(/passzol/);
    expect(de.cellDark).toBe('dunkler Stein');
    expect(de.cellLight).toBe('heller Stein');
    expect(de.passBanner).toMatch(/setzt aus/);
    expect(hu.cellDarkDental).toBe('szuvas fog');
    expect(de.cellLightDental).toBe('gesunder Zahn');
  });

  it('renders the German start card and setup', () => {
    applyLang('de');
    render(<ReversiGame />);
    expect(screen.getByRole('dialog', { name: 'Reversi' }).textContent).toMatch(/Du spielst Dunkel; Dunkel beginnt/);
    expect(screen.getByRole('button', { name: 'Leicht' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Zwei Spieler' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Reversi-Brett, 8×8' })).toBeTruthy();
  });

  it.each([
    ['en', 'Light', /You play light; dark moves first/],
    ['hu', 'Világos', /Te világos színnel játszol; a sötét kezd/],
    ['de', 'Hell', /Du spielst Hell; Dunkel beginnt/],
  ] as const)('names the chosen colour in the start card with the right grammar (%s)', (lang, button, text) => {
    applyLang(lang);
    render(<ReversiGame />);
    act(() => void fireEvent.click(screen.getByRole('button', { name: button })));
    expect(screen.getByRole('dialog', { name: 'Reversi' }).textContent).toMatch(text);
  });

  it('keeps the stat labels short enough for the 375 px phone strip', () => {
    for (const lang of LANGS) {
      for (const key of ['statBest', 'statDiscs', 'statMoves'] as const) {
        expect(MESSAGES[lang][key].length, `${lang}.${key}`).toBeLessThanOrEqual(7);
      }
    }
  });

  it('has a natural Hungarian subtitle', () => {
    applyLang('hu');
    render(<ReversiGame />);
    expect(document.querySelector('.arc-game__sub')?.textContent).toBe('Fordítsd át az ellenfél korongjait, és foglald el a táblát');
  });

  it('uses the Hungarian game name and labels', () => {
    applyLang('hu');
    render(<ReversiGame />);
    expect(screen.getByRole('dialog', { name: 'Reversi' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Közepes' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Két játékos' })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: /Fogas mód/ })).toBeTruthy();
  });

  it('switching language mid-game keeps the position, the turn and the clock', () => {
    const { container } = render(<ReversiGame />);
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Two players' })));
    act(() => key(' '));
    const [r, c] = OPENING[0]!;
    act(() => void fireEvent.click(cell(container, r, c)));
    act(() => void vi.advanceTimersByTime(2100));

    act(() => applyLang('hu'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(cell(container, r, c).dataset.disc).toBe('dark');
    const stats = container.querySelector('.arc-stats')?.textContent ?? '';
    expect(stats).toMatch(/Világos lép/);
    expect(stats).toContain('00:02');
    expect(cell(container, r, c).getAttribute('aria-label')).toMatch(new RegExp(`^${r + 1}\\. sor, ${c + 1}\\. oszlop, sötét korong`));
  });
});
