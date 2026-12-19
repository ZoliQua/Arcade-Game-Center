import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, LANGS } from './arcade';
import { DamaGame } from './DamaGame';
import { MESSAGES } from './i18n';
import { cell, key } from './test/dama';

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
const SAME_AS_EN = new Set<string>([]);

describe('Dáma i18n', () => {
  it('has every key in en, hu and de with a non-empty value', () => {
    const keys = Object.keys(MESSAGES.en).sort();
    expect(keys.length).toBeGreaterThan(100);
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

  it('uses the natural draughts terms', () => {
    const hu = MESSAGES.hu;
    const de = MESSAGES.de;
    expect(hu.cellWhiteKing).toBe('világos dáma');
    expect(hu.cellWhiteMan).toBe('világos gyalog');
    expect(hu.noticeMustCapture).toMatch(/^Ütéskényszer/);
    expect(de.cellWhiteKing).toBe('weiße Dame');
    expect(de.cellWhiteMan).toBe('weißer Stein');
    expect(de.noticeMustCapture).toMatch(/^Schlagzwang/);
  });

  it('renders the German start card and setup', () => {
    applyLang('de');
    render(<DamaGame />);
    expect(screen.getByRole('dialog', { name: 'Dame' }).textContent).toMatch(/Du spielst Weiß und beginnst/);
    expect(screen.getByRole('button', { name: '8×8 ungarisch' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: '10×10 international' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Leicht' })).toBeTruthy();
    expect(screen.getByRole('group', { name: '8×8 Damebrett' })).toBeTruthy();
  });

  it('uses the Hungarian game name and labels', () => {
    applyLang('hu');
    render(<DamaGame />);
    expect(screen.getByRole('dialog', { name: 'Dáma' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '10×10 nemzetközi' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Két játékos' })).toBeTruthy();
  });

  it('switching language mid-game keeps the position, the turn and the clock', () => {
    const { container } = render(<DamaGame />);
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Two players' })));
    act(() => key(' '));
    act(() => void fireEvent.click(cell(container, 5, 0)));
    act(() => void fireEvent.click(cell(container, 4, 1)));
    act(() => void vi.advanceTimersByTime(2100));

    act(() => applyLang('hu'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(cell(container, 4, 1).dataset.piece).toBe('white');
    expect(cell(container, 5, 0).dataset.piece).toBeUndefined();
    const stats = container.querySelector('.arc-stats')?.textContent ?? '';
    expect(stats).toMatch(/Sötét lép/);
    expect(stats).toContain('00:02');
    expect(cell(container, 4, 1).getAttribute('aria-label')).toMatch(/^5\. sor, 2\. oszlop, világos gyalog/);
  });
});
