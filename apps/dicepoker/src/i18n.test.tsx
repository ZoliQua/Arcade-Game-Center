import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, gameName, LANGS } from './arcade';
import { DicePokerGame } from './DicePokerGame';
import { MESSAGES, ROW_KEY } from './i18n';
import { ROWS } from './logic/sheet';
import { cell, die, key, rolled, saveGame } from './test/dice';

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
  vi.useFakeTimers();
});
afterEach(() => {
  act(() => applyLang('en'));
  vi.useRealTimers();
});

/** Keys whose value may legitimately read the same in English. */
const SAME_AS_EN = new Set<string>(['modeGroup', 'keyPause', 'colAi', 'statAi', 'rowPoker', 'rowBonus', 'rowChance', 'rowFull', 'rulesRowPoker', 'modeSolo', 'resultTotals']);

describe('Dice poker i18n', () => {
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

  it('uses the agreed names and row names', () => {
    expect(gameName('dicepoker', 'en')).toBe('Dice Poker');
    expect(gameName('dicepoker', 'hu')).toBe('Kockapóker');
    expect(gameName('dicepoker', 'de')).toBe('Würfelpoker');
    const names = (lang: 'hu' | 'de') => ROWS.map((r) => (MESSAGES[lang] as Record<string, string>)[ROW_KEY[r]]);
    expect(names('hu')).toEqual(['Egyesek', 'Kettesek', 'Hármasok', 'Négyesek', 'Ötösök', 'Hatosok', 'Pár', 'Drill', 'Full', 'Kis sor', 'Nagy sor', 'Póker', 'Esély']);
    expect(names('de')).toEqual(['Einser', 'Zweier', 'Dreier', 'Vierer', 'Fünfer', 'Sechser', 'Paar', 'Drilling', 'Full House', 'Kleine Straße', 'Große Straße', 'Poker', 'Chance']);
  });

  it('reads naturally: the reviewed confirm and idle lines', () => {
    expect(MESSAGES.hu.zeroTitle).toBe('Beírod a 0-t ide: {row}?');
    expect(MESSAGES.de.idleAi).toBe('Gegen die KI ({level}): Du wirfst zuerst, ihr wechselt euch ab, die höhere Summe gewinnt.');
    expect(MESSAGES.en.keySpace).toBe('Roll, or press the focused die or row');
  });

  it('never uses the name of a commercial dice game', () => {
    const banned = new RegExp(['yah' + 'tzee', 'yat' + 'zy', 'knif' + 'fel'].join('|'), 'i');
    for (const lang of LANGS) {
      for (const v of Object.values(MESSAGES[lang]) as string[]) expect(v).not.toMatch(banned);
    }
  });

  it('keeps the stat labels short enough for the 375 px phone strip', () => {
    for (const lang of LANGS) {
      for (const k of ['statTurn', 'statRolls', 'statTotal', 'statAi', 'statBest'] as const) {
        expect(MESSAGES[lang][k].length, `${lang}.${k}`).toBeLessThanOrEqual(10);
      }
    }
  });

  it('keeps every row name within the sheet column budget', () => {
    for (const lang of LANGS) {
      for (const r of ROWS) expect((MESSAGES[lang] as Record<string, string>)[ROW_KEY[r]]!.length, `${lang}.${r}`).toBeLessThanOrEqual(14);
    }
  });

  it('renders the German start card, setup and sheet', () => {
    applyLang('de');
    render(<DicePokerGame />);
    expect(screen.getByRole('dialog', { name: 'Würfelpoker' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Schwer' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Regeln/ })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: /Zahnmodus/ })).toBeTruthy();
    expect(document.body.textContent).toContain('Große Straße');
    expect(document.body.textContent).toContain('Wirf fünf Würfel');
  });

  it('uses the Hungarian game name and labels', () => {
    applyLang('hu');
    render(<DicePokerGame />);
    expect(screen.getByRole('dialog', { name: 'Kockapóker' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Közepes' })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: /Fogas mód/ })).toBeTruthy();
    expect(document.body.textContent).toContain('Kis sor');
  });

  it('switching language mid-game keeps the dice, the holds, the sheet and the clock', () => {
    saveGame(rolled([4, 4, 1, 6, 2], { rollsLeft: 1, held: [true, true, false, false, false], human: { sixes: 12 } }), 5);
    const { container } = render(<DicePokerGame />);
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Resume' })));
    act(() => void vi.advanceTimersByTime(2100));
    act(() => applyLang('hu'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect([0, 1, 2, 3, 4].map((i) => die(container, i).dataset.face).join('')).toBe('44162');
    expect(die(container, 0).dataset.held).toBe('true');
    expect(cell(container, 'sixes')).toContain('12');
    expect(container.querySelector('.arc-stats')?.textContent).toContain('00:07');
    expect(screen.getByTestId('roll').textContent).toBe('Dobás (még 1)');
    expect(die(container, 0).getAttribute('aria-label')).toBe('1. kocka: 4, tartva');
    act(() => key('r'));
    expect(screen.getByTestId('roll').textContent).toBe('Dobás (még 0)');
  });
});
