import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, formatNumber } from './arcade';
import { toLetters } from './logic/letters';
import { markGuess } from './logic/mark';
import { MAX_SCORE, wordScore } from './logic/scoring';
import { DIAGRAM } from './logic/example';
import { click, pinRandom, press, renderGame, rowText, stats, typeWord } from './test/wordguess';
import { setCoarsePointer } from './test/touchEnv';

vi.mock('./logic/words', async () => (await import('./test/words')).wordsModule);

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
  applyLang('hu', { silent: true });
  vi.useFakeTimers();
  setCoarsePointer(false);
  pinRandom();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  applyDental(false, { silent: true });
  applyLang('en', { silent: true });
});

const hu = (n: number) => formatNumber(n, 'hu');
const openRules = () => act(() => void fireEvent.click(screen.getByRole('button', { name: /Szabályok/ })));
const dialog = () => screen.getByRole('dialog', { name: /szabályok/ });
const headings = () =>
  within(dialog())
    .getAllByRole('heading', { level: 3 })
    .map((h) => h.textContent);

describe('Word guess rules dialog', () => {
  it('shows a Rules button; opening mid-run pauses and closing leaves it paused', async () => {
    await renderGame();
    expect(screen.getByRole('button', { name: /Szabályok/ })).toBeTruthy();
    click('Indítás');
    typeWord('cs');
    openRules();
    expect(screen.getByRole('dialog', { name: 'Szókitaláló — szabályok' })).toBeTruthy();
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Bezárás' })));
    expect(screen.getByRole('dialog', { name: 'Szünet' })).toBeTruthy();
    click('Folytatás');
    expect(rowText(0)).toBe('CS');
  });

  it('has no R hotkey: R is a letter', async () => {
    await renderGame();
    expect(screen.getByRole('button', { name: /Szabályok/ }).getAttribute('aria-keyshortcuts')).toBeNull();
    press('r');
    expect(screen.queryByRole('dialog', { name: /szabályok/ })).toBeNull();
  });

  it('lists goal, play, rules, scoring, dental in order; mobile only on touch', async () => {
    const { unmount } = await renderGame();
    openRules();
    expect(headings()).toEqual(['Cél', 'Így játssz', 'Szabályok', 'Pontozás', 'Fogas mód']);
    expect(dialog().textContent).toContain('a Backspace töröl, az Enter beküld');
    unmount();
    setCoarsePointer(true);
    await renderGame();
    openRules();
    expect(headings()).toEqual(['Cél', 'Így játssz', 'Szabályok', 'Pontozás', 'Fogas mód', 'Mobilon']);
    expect(dialog().textContent).toContain('Koppints a képernyő-billentyűkre az íráshoz');
  });

  it('states the marks, the repeated-letter rule, the word list and the run', async () => {
    await renderGame();
    openRules();
    const text = dialog().textContent ?? '';
    expect(text).toContain('✓ kitöltött mező');
    expect(text).toContain('• körvonalas mező');
    expect(text).toContain('✕ halvány, szaggatott szélű mező');
    expect(text).toContain('csak annyiszor jelöli meg, ahányszor a titkos szóban szerepel');
    expect(text).toContain('nem von le próbát');
    expect(text).toContain('A menet akkor ér véget');
  });

  it('explains the Hungarian digraph letters in Hungarian only', async () => {
    const { unmount } = await renderGame();
    openRules();
    expect(dialog().textContent).toContain('cs, dz, dzs, gy, ly, ny, sz, ty és zs egy-egy betű');
    expect(screen.getByTestId('wordguess-rules-digraph')).toBeTruthy();
    unmount();
    for (const lang of ['en', 'de'] as const) {
      applyLang(lang, { silent: true });
      const view = await renderGame();
      act(() => void fireEvent.click(screen.getByRole('button', { name: lang === 'en' ? /Rules/ : /Regeln/ })));
      expect(screen.queryByTestId('wordguess-rules-digraph')).toBeNull();
      view.unmount();
    }
  });

  it('credits the word-list sources and licences in every language', async () => {
    for (const lang of ['hu', 'en', 'de'] as const) {
      applyLang(lang, { silent: true });
      const view = await renderGame();
      act(() => void fireEvent.click(screen.getByRole('button', { name: lang === 'hu' ? /Szabályok/ : lang === 'en' ? /Rules/ : /Regeln/ })));
      const d = screen.getByRole('dialog', { name: /szabályok|rules|regeln/i });
      expect(within(d).getByTestId('wordguess-rules-lists').textContent).toBe({ hu: 'Szólisták', en: 'Word lists', de: 'Wortlisten' }[lang]);
      const text = d.textContent ?? '';
      expect(text).toContain('SCOWL');
      expect(text).toContain('Kevin Atkinson');
      expect(text).toContain('Magyar Ispell 1.9');
      expect(text).toContain('MPL');
      expect(text).toContain('Trennmuster wortliste');
      expect(text).toContain('MIT');
      expect(within(d).getByRole('link', { name: /tree\/main\/src\/words/ }).getAttribute('href')).toBe('https://github.com/ZoliQua/Word-Guess-Game/tree/main/src/words');
      view.unmount();
    }
  });

  it('prints every scoring number from the real scoring helper', async () => {
    await renderGame();
    openRules();
    const text = dialog().textContent ?? '';
    for (let tries = 1; tries <= 6; tries += 1) {
      const first = hu(wordScore({ tries, streak: 1, hard: false }));
      const top = hu(wordScore({ tries, streak: 21, hard: false }));
      expect(text).toContain(`${tries}. próbából: ${first} pont az első szónál, ${top} pont ×3 sorozatnál.`);
    }
    expect(text).toContain(`egy próbából ${hu(wordScore({ tries: 1, streak: 1, hard: true }))} pontot ér`);
    expect(text).toContain(`Egy menet legfeljebb ${hu(MAX_SCORE)} pontot hozhat.`);
  });

  it.each(['en', 'hu', 'de'] as const)('draws one guess with all three marks, each with its symbol, as the engine marks it (%s)', async (lang) => {
    applyLang(lang, { silent: true });
    await renderGame();
    act(() => void fireEvent.click(screen.getByRole('button', { name: lang === 'en' ? /Rules/ : lang === 'hu' ? /Szabályok/ : /Regeln/ })));
    const img = within(screen.getByRole('dialog', { name: /rules|szabályok|regeln/i })).getByRole('img');
    const tiles = Array.from(img.querySelectorAll<HTMLElement>('[data-testid="wordguess-diagram-tile"]'));
    expect(tiles).toHaveLength(5);
    const { guess, answer } = DIAGRAM[lang];
    const expected = markGuess(toLetters(guess, lang), toLetters(answer, lang));
    expect(tiles.map((t) => t.dataset.mark)).toEqual(expected);
    expect(new Set(expected)).toEqual(new Set(['right', 'elsewhere', 'absent']));
    expect(tiles.map((t) => t.firstChild?.textContent)).toEqual(toLetters(guess, lang).map((u) => u.toUpperCase()));
    for (const t of tiles) expect(t.textContent).toContain({ right: '✓', elsewhere: '•', absent: '✕' }[t.dataset.mark as 'right']);
    const label = img.getAttribute('aria-label') ?? '';
    expect(label).toContain(guess.toUpperCase());
    expect(label).toContain(answer.toUpperCase());
  });

  it('shows the Hungarian digraph as one tile in the diagram', async () => {
    await renderGame();
    openRules();
    const tiles = within(dialog()).getAllByTestId('wordguess-diagram-tile');
    expect(tiles.map((t) => t.firstChild?.textContent)).toEqual(['A', 'G', 'A', 'N', 'CS']);
  });

  it('follows dental mode in the diagram', async () => {
    applyDental(true, { silent: true });
    await renderGame();
    openRules();
    expect(dialog().querySelector('figure')?.getAttribute('data-dental')).toBe('true');
    expect(dialog().textContent).toContain('A jelek megtartják a szimbólumukat');
  });

  it('keeps the run when the language changes inside the rules', async () => {
    await renderGame();
    click('Indítás');
    typeWord('cs');
    openRules();
    act(() => applyLang('de'));
    await act(async () => {});
    expect(screen.getByRole('heading', { level: 2, name: 'Worträtsel — Regeln' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'Ziel' })).toBeTruthy();
    expect(screen.getByRole('dialog', { name: /Regeln/ }).textContent).toContain('Die Zeichen behalten ihre Symbole');
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Schließen' })));
    // The typed letters belong to a Hungarian round: German asks whether to keep it.
    expect(screen.getByRole('dialog', { name: 'Sprache geändert' })).toBeTruthy();
    expect(stats()).toMatch(/Wörter\s*0/);
  });
});
