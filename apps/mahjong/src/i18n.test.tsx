import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, LANGS } from './arcade';
import { LAYOUT_KEY, MESSAGES } from './i18n';
import { LAYOUTS } from './logic/layouts';
import { MahjongGame } from './MahjongGame';
import { freePairInDom, key, tileEls } from './test/mahjong';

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
const SAME_AS_EN = new Set<string>(['keyPause', 'hintButton', 'tileHint', 'tileLabel', 'panelLayout', 'layoutGroup']);

describe('Mahjong i18n', () => {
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

  it('translates the five layout names', () => {
    const names = (lang: 'hu' | 'de') => LAYOUTS.map((l) => (MESSAGES[lang] as Record<string, string>)[LAYOUT_KEY[l.id]]);
    expect(names('hu')).toEqual(['Teknős', 'Piramis', 'Erőd', 'Híd', 'Kereszt']);
    expect(names('de')).toEqual(['Schildkröte', 'Pyramide', 'Festung', 'Brücke', 'Kreuz']);
  });

  it('shows the game name in the active language', () => {
    render(<MahjongGame />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Mahjong Solitaire');
    act(() => applyLang('hu'));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Mahjong pasziánsz');
    act(() => applyLang('de'));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Mahjong-Solitär');
  });

  it('switching the language keeps the board, the selection and the clock, and re-labels everything', () => {
    const { container } = render(<MahjongGame />);
    act(() => key(' '));
    const [a, b] = freePairInDom(container);
    act(() => void fireEvent.click(a));
    act(() => void vi.advanceTimersByTime(4100));
    const ids = tileEls(container).map((el) => el.dataset.tile);
    const stats = () => container.querySelector('.arc-stats')?.textContent ?? '';
    expect(stats()).toContain('00:04');

    for (const lang of ['hu', 'de'] as const) {
      act(() => applyLang(lang));
      expect(tileEls(container).map((el) => el.dataset.tile)).toEqual(ids);
      expect(a.getAttribute('aria-pressed')).toBe('true');
      expect(stats()).toContain('00:04');
      expect(screen.getByTestId('mahjong-board').getAttribute('aria-label')).toBe(
        (MESSAGES[lang] as Record<string, string>).boardLabel!.replace('{layout}', (MESSAGES[lang] as Record<string, string>).layoutTurtle!).replace('{tiles}', '144'),
      );
    }
    expect(a.getAttribute('aria-label')).toMatch(/ausgewählt/);
    act(() => void fireEvent.click(b));
    expect(tileEls(container)).toHaveLength(142);
  });

  it('prints the compass letters of the winds in the active language', () => {
    const { container } = render(<MahjongGame />);
    act(() => applyLang('hu'));
    const labels = tileEls(container).map((el) => el.getAttribute('aria-label')!);
    expect(labels.some((l) => /^(Északi|Keleti|Déli|Nyugati) szél, /.test(l))).toBe(true);
  });
});

describe('German best wording', () => {
  // Review Polish: the stat says "Rekord", so the result card and the rules do too.
  it('calls the best score "Rekord" everywhere', () => {
    const de = MESSAGES.de as Record<string, string>;
    expect(de.statBest).toBe('Rekord');
    for (const key of ['resultRanked', 'resultRankedBest', 'rulesScoreCap']) {
      expect(de[key], key).toMatch(/Rekord/);
      expect(de[key], key).not.toMatch(/Bestwert/);
    }
  });
});
