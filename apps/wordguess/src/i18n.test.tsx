import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, gameName, LANGS } from './arcade';
import { KIT_MESSAGES } from './arcade/i18n';
import { MARK_KEY, MARK_SYMBOL, MESSAGES } from './i18n';
import { click, keyButton, pinRandom, renderGame, rowText, stats, typeWord } from './test/wordguess';

vi.mock('./logic/words', async () => (await import('./test/words')).wordsModule);

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
  applyLang('en', { silent: true });
  vi.useFakeTimers();
  pinRandom();
});
afterEach(() => {
  act(() => applyLang('en'));
  vi.restoreAllMocks();
  vi.useRealTimers();
});

/** Keys whose value may legitimately read the same in English (the key itself is still translated). */
const SAME_AS_EN = new Set<string>(['keyEnter', 'keyLabel', 'keyPause']);

describe('Word guess i18n', () => {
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
    // Each placeholder is used (a translation may name one fewer times than English does).
    const vars = (s: string) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join();
    for (const lang of ['hu', 'de'] as const) {
      const m = MESSAGES[lang] as Record<string, string>;
      for (const k of Object.keys(en)) {
        if (!SAME_AS_EN.has(k)) expect(m[k], `${lang}.${k}`).not.toBe(en[k]);
        expect(vars(m[k]!), `${lang}.${k} placeholders`).toBe(vars(en[k]!));
      }
    }
  });

  it('calls dental mode by the name the kit toggle uses, in every note and rule', () => {
    for (const lang of LANGS) {
      const name = KIT_MESSAGES[lang].dental; // e.g. "Fogas mód"
      const stem = name.replace(/( mode| mód|modus)$/i, ''); // "Fogas", "Zahn", "Dental"
      expect(MESSAGES[lang].noteDental.toLowerCase(), `${lang}.noteDental`).toContain(name.toLowerCase());
      expect(MESSAGES[lang].rulesDentalText.toLowerCase(), `${lang}.rulesDentalText`).toContain(stem.toLowerCase());
    }
    expect(MESSAGES.hu.noteDental).not.toMatch(/Fogászati mód/);
  });

  it('names the game „Szókitaláló” and „Worträtsel”, and never by a commercial name', () => {
    expect(gameName('wordguess', 'en')).toBe('Word Guess');
    expect(gameName('wordguess', 'hu')).toBe('Szókitaláló');
    expect(gameName('wordguess', 'de')).toBe('Worträtsel');
    for (const lang of LANGS) {
      for (const value of Object.values(MESSAGES[lang])) expect(value).not.toMatch(/wordle/i);
    }
  });

  it('uses the natural terms for the three marks and keeps their symbols', () => {
    const { hu, de } = MESSAGES;
    expect(hu.markRight).toBe('jó helyen van');
    expect(hu.markAbsent).toBe('nincs benne a szóban');
    expect(de.markRight).toBe('richtiger Platz');
    expect(de.markAbsent).toBe('nicht im Wort');
    expect(Object.keys(MARK_KEY).sort()).toEqual(['absent', 'elsewhere', 'right']);
    expect(Object.values(MARK_SYMBOL)).toEqual(['✓', '•', '✕']);
    for (const lang of LANGS) {
      const m = MESSAGES[lang];
      expect(m.rulesMarkRight).toContain('✓');
      expect(m.rulesMarkElsewhere).toContain('•');
      expect(m.rulesMarkAbsent).toContain('✕');
    }
  });

  it('renders the German start card, panels and keyboard', async () => {
    applyLang('de', { silent: true });
    await renderGame();
    expect(screen.getByRole('dialog', { name: 'Worträtsel' }).textContent).toMatch(/Finde das Wort in sechs Versuchen/);
    expect(screen.getByRole('checkbox', { name: /Schwerer Modus/ })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: /Zahnmodus/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Regeln/ })).toBeTruthy();
    click('Start');
    expect(keyButton('ß')).toBeTruthy();
    expect(screen.getByRole('grid', { name: 'Ratefeld, 6 Zeilen mit je 5 Buchstaben' })).toBeTruthy();
  });

  it('renders the Hungarian start card, panels and keyboard', async () => {
    applyLang('hu', { silent: true });
    await renderGame();
    expect(screen.getByRole('dialog', { name: 'Szókitaláló' })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: /Nehéz mód/ })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: /Fogas mód/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Szabályok/ })).toBeTruthy();
    click('Indítás');
    expect(keyButton('dzs')).toBeTruthy();
    expect(document.body.textContent).toContain('a c, majd s lenyomása cs-t ad');
  });

  it('switching the language before typing moves the round to the new language and keeps the clock', async () => {
    await renderGame();
    click('Start');
    act(() => void vi.advanceTimersByTime(2100));
    expect(stats()).toContain('00:02');
    act(() => applyLang('hu'));
    await act(async () => {});
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(keyButton('cs')).toBeTruthy();
    expect(stats()).toContain('00:02');
    expect(stats()).toMatch(/Széria\s*0/);
  });

  it('switching the language mid-word keeps the typed letters on the card', async () => {
    await renderGame();
    click('Start');
    typeWord('cr');
    act(() => applyLang('de'));
    await act(async () => {});
    expect(screen.getByRole('dialog', { name: 'Sprache geändert' })).toBeTruthy();
    expect(rowText(0)).toBe('CR');
  });
});

describe('stat labels', () => {
  it('are short enough for the five-column strip on a 375 px phone', () => {
    // Labels are single words; the kit lets a column grow to its longest word on phones, so keep them at
    // six letters or fewer (checked unclipped in the portal at 375 and 320 px in en/hu/de).
    for (const lang of LANGS) {
      for (const key of ['statScore', 'statBest', 'statStreak', 'statTry'] as const) {
        expect(MESSAGES[lang][key], `${lang}.${key}`).not.toMatch(/\s|\./);
        expect(MESSAGES[lang][key].length, `${lang}.${key}`).toBeLessThanOrEqual(6);
      }
    }
    expect(MESSAGES.de.statScore).toBe('Punkte');
    expect(MESSAGES.hu.statStreak).toBe('Széria');
    expect(MESSAGES.de.statBest).not.toBe('Bestwert');
    expect(MESSAGES.de.statTry).not.toBe('Versuch');
  });
});
