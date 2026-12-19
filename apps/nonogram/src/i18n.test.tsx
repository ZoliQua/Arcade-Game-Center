import { act, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, LANGS } from './arcade';
import { MESSAGES } from './i18n';
import { NonogramGame } from './NonogramGame';
import { DENTAL_PICTURES } from './pictures/dental';
import { NORMAL_PICTURES } from './pictures/normal';
import { HEART } from './test/fixture';
import { cell, key, tap } from './test/ui';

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

/** Keys whose value reads the same in English (the key itself is still translated). */
const SAME_AS_EN = new Set<string>(['sizeGroup']);

describe('Nonogram i18n', () => {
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

  it('never hard-codes a penalty: strings that talk about points use placeholders', () => {
    for (const lang of LANGS) {
      for (const [k, v] of Object.entries(MESSAGES[lang] as Record<string, string>)) {
        // Digits are allowed only as the clue example (3), the 5 cells of the example and the 0 clue.
        const stray = v.replace(/\{\w+\}/g, '').match(/\d+/g) ?? [];
        const ok = stray.every((d) => ['0', '3', '5', '1'].includes(d));
        expect(ok, `${lang}.${k}: ${stray.join(',')}`).toBe(true);
      }
    }
  });

  it('uses the natural Nonogram terms', () => {
    const hu = MESSAGES.hu;
    const de = MESSAGES.de;
    expect([hu.toolFill, hu.toolCross, hu.undo, hu.hint, hu.checkMistakes]).toEqual(['Kitöltés', 'Kizárás', 'Visszavonás', 'Segítség', 'Hibák ellenőrzése']);
    expect(hu.touchScroll).toBe('Húzd el a számokon');
    expect([de.toolFill, de.toolCross, de.undo, de.hint, de.checkMistakes]).toEqual(['Füllen', 'Kreuz', 'Rückgängig', 'Tipp', 'Fehler prüfen']);
  });

  it('renders the German start card, tools and board label', () => {
    applyLang('de');
    render(<NonogramGame />);
    expect(screen.getByRole('dialog', { name: 'Nonogramm' }).textContent).toMatch(/ist bereit/);
    expect(screen.getByRole('button', { name: 'Füllen' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Kreuz' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Fehler prüfen' })).toBeTruthy();
    expect(screen.getByRole('grid', { name: 'Nonogramm-Raster' })).toBeTruthy();
  });

  it('uses the Hungarian game name and labels', () => {
    applyLang('hu');
    render(<NonogramGame />);
    expect(screen.getByRole('dialog', { name: 'Nonogram' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Kitöltés' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Kizárás' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Hibák ellenőrzése' })).toBeTruthy();
    expect(screen.getByRole('grid', { name: 'Nonogram rács' })).toBeTruthy();
  });

  it('picture names in the picker follow the language, in both sets', () => {
    for (const lang of ['hu', 'de'] as const) {
      act(() => applyLang(lang));
      const { unmount } = render(<NonogramGame />);
      const g10 = screen.getByRole('group', { name: '10 × 10' });
      const names = within(g10).getAllByRole('button').map((b) => b.textContent ?? '');
      for (const p of NORMAL_PICTURES.filter((q) => q.size === 10)) expect(names.some((n) => n.startsWith(p.names[lang]))).toBe(true);
      unmount();
      act(() => applyDental(true));
      const again = render(<NonogramGame />);
      const d10 = within(screen.getByRole('group', { name: '10 × 10' })).getAllByRole('button').map((b) => b.textContent ?? '');
      for (const p of DENTAL_PICTURES.filter((q) => q.size === 10)) expect(d10.some((n) => n.startsWith(p.names[lang]))).toBe(true);
      again.unmount();
      act(() => applyDental(false));
    }
  });

  it('switching language mid-game keeps the marks and the clock', () => {
    const { container } = render(<NonogramGame />);
    act(() => key(' '));
    act(() => tap(cell(container, 12)));
    act(() => tap(cell(container, 13), { button: 2 }));
    act(() => void vi.advanceTimersByTime(2100));
    act(() => applyLang('hu'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(cell(container, 12).dataset.mark).toBe('1');
    expect(cell(container, 13).dataset.mark).toBe('2');
    expect(container.querySelector('.arc-stats')?.textContent).toContain('00:02');
    expect(cell(container, 12).getAttribute('aria-label')).toMatch(/^2\. sor, 3\. oszlop, kitöltött/);
    act(() => applyLang('de'));
    expect(cell(container, 13).getAttribute('aria-label')).toMatch(/^Zeile 2, Spalte 4, Kreuz/);
    expect(container.querySelector('[data-picture]')!.getAttribute('data-picture')).toBe(HEART.id);
  });
});
