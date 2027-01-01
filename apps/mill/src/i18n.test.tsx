import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, gameName, LANGS } from './arcade';
import { MESSAGES } from './i18n';
import { MillGame } from './MillGame';
import { key, point } from './test/mill';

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

describe('Mill i18n', () => {
  it('has every key in en, hu and de with a non-empty value', () => {
    const keys = Object.keys(MESSAGES.en).sort();
    expect(keys.length).toBeGreaterThan(90);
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

  it('uses the natural Mill terms and names', () => {
    const { hu, de } = MESSAGES;
    expect(gameName('mill', 'en')).toBe('Mill');
    expect(gameName('mill', 'hu')).toBe('Malom');
    expect(gameName('mill', 'de')).toBe('Mühle');
    expect(hu.millBanner).toBe('Malom!');
    expect(de.millBanner).toBe('Mühle!');
    expect(hu.pieceDark).toBe('sötét bábu');
    expect(de.pieceLight).toBe('heller Stein');
    expect(hu.pieceDarkDental).toBe('szuvas fog');
    expect(de.pieceLightDental).toBe('gesunder Zahn');
    expect(hu.turnAiRemove).toBe('A gép levesz egy bábut');
    expect(de.turnAiRemove).toBe('Der Computer nimmt einen Stein');
    expect(MESSAGES.en.turnAiRemove).toBe('Computer removes a piece');
  });

  it('renders the German start card and setup', () => {
    applyLang('de');
    render(<MillGame />);
    expect(screen.getByRole('dialog', { name: 'Mühle' }).textContent).toMatch(/Du spielst Hell; Hell beginnt/);
    expect(screen.getByRole('button', { name: 'Leicht' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Zwei Spieler' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Mühlebrett, 24 Punkte' })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: /Zahnmodus/ })).toBeTruthy();
  });

  it('uses the Hungarian game name and labels', () => {
    applyLang('hu');
    render(<MillGame />);
    expect(screen.getByRole('dialog', { name: 'Malom' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Közepes' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Két játékos' })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: /Fogas mód/ })).toBeTruthy();
  });

  it('keeps the stat labels short enough for the 375 px phone strip', () => {
    for (const lang of LANGS) {
      for (const k of ['statBest', 'statInHand', 'statOnBoard'] as const) {
        expect(MESSAGES[lang][k].length, `${lang}.${k}`).toBeLessThanOrEqual(8);
      }
    }
  });

  it('switching language mid-game keeps the position, the turn and the clock', () => {
    const { container } = render(<MillGame />);
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Two players' })));
    act(() => key(' '));
    act(() => void fireEvent.click(point(container, 0)));
    act(() => void vi.advanceTimersByTime(2100));

    act(() => applyLang('hu'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(point(container, 0).dataset.piece).toBe('light');
    const stats = container.querySelector('.arc-stats')?.textContent ?? '';
    expect(stats).toMatch(/Sötét lép/);
    expect(stats).toContain('00:02');
    expect(point(container, 0).getAttribute('aria-label')).toBe('a7 pont, világos bábu, ide érkezett az utolsó lépés'.replace('ide érkezett az utolsó lépés', 'ide érkezett az utolsó lépés'));
  });
});
