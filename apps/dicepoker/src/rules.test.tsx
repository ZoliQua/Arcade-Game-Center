import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, formatNumber } from './arcade';
import { DicePokerGame } from './DicePokerGame';
import { DIAGRAM_FIRST, DIAGRAM_HELD, DIAGRAM_ROWS, DIAGRAM_SECOND } from './logic/diagram';
import { roll } from './logic/dice';
import { makeRng } from './logic/rng';
import { MAX_SCORE, maxSheetTotal, WIN_BONUS } from './logic/scoring';
import { rowScore, UPPER_BONUS, UPPER_BONUS_AT } from './logic/sheet';
import { die, faces, key } from './test/dice';
import { setCoarsePointer } from './test/touchEnv';

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
  applyLang('hu', { silent: true });
  vi.useFakeTimers();
  setCoarsePointer(false);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  applyLang('en', { silent: true });
});

const hu = (n: number) => formatNumber(n, 'hu');
const openRules = () => fireEvent.click(screen.getByRole('button', { name: /Szabályok/ }));
const dialog = () => screen.getByRole('dialog', { name: /szabályok/ });
const headings = () =>
  within(dialog())
    .getAllByRole('heading', { level: 3 })
    .map((h) => h.textContent);
const LEVEL_HU = { easy: 'Könnyű', medium: 'Közepes', hard: 'Nehéz' } as const;

describe('Dice poker rules dialog', () => {
  it('shows a Rules button; opening mid-game pauses and closing leaves it paused', () => {
    const onStatusChange = vi.fn();
    const { container } = render(<DicePokerGame onStatusChange={onStatusChange} />);
    expect(screen.getByRole('button', { name: /Szabályok/ })).toBeTruthy();
    act(() => key(' '));
    act(() => void fireEvent.click(screen.getByTestId('roll')));
    const before = faces(container);
    expect(onStatusChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'running' }));
    openRules();
    expect(screen.getByRole('dialog', { name: 'Kockapóker — szabályok' })).toBeTruthy();
    expect(onStatusChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'paused' }));
    fireEvent.click(screen.getByRole('button', { name: 'Bezárás' }));
    expect(screen.getByRole('dialog', { name: 'Szünet' })).toBeTruthy();
    expect(faces(container)).toEqual(before);
  });

  it('has no R hotkey of its own: R rolls, it does not open the rules', () => {
    render(<DicePokerGame />);
    expect(screen.getByRole('button', { name: /Szabályok/ }).getAttribute('aria-keyshortcuts')).toBeNull();
    act(() => key(' '));
    act(() => key('r'));
    expect(screen.queryByRole('dialog', { name: /szabályok/ })).toBeNull();
    expect(screen.getByTestId('roll').textContent).toBe('Dobás (még 2)');
  });

  it('lists goal, play, rules, scoring, dental in order; mobile only on touch', () => {
    const { unmount } = render(<DicePokerGame />);
    openRules();
    expect(headings()).toEqual(['Cél', 'Így játssz', 'Szabályok', 'Pontozás', 'Fogas mód']);
    expect(dialog().textContent).toContain('Az R vagy a Szóköz dob');
    unmount();
    setCoarsePointer(true);
    render(<DicePokerGame />);
    openRules();
    expect(headings()).toEqual(['Cél', 'Így játssz', 'Szabályok', 'Pontozás', 'Fogas mód', 'Mobilon']);
    const text = dialog().textContent ?? '';
    expect(text).toContain('Koppints a Dobásra');
    expect(text).toContain('Koppints egy kockára a tartásához');
  });

  it('states the turn, the rows and every row score from the real helper', () => {
    render(<DicePokerGame />);
    openRules();
    const text = dialog().textContent ?? '';
    expect(text).toContain('Egy kör: dobj mind az öt kockával, majd még legfeljebb kétszer');
    expect(text).toContain('Tizenhárom sor van, mindegyik egyszer használható');
    expect(text).toContain('Egyesek–Hatosok: az adott számot mutató kockák összege.');
    expect(text).toContain('Pár: a legnagyobb legalább kétszer szereplő szám kétszerese.');
    expect(text).toContain('Drill: a legnagyobb legalább háromszor szereplő szám háromszorosa.');
    expect(text).toContain('Full: három egyforma és két másik egyforma kocka, vagy öt egyforma: mind az öt kocka összege.');
    expect(text).toContain(`Kis sor (1-2-3-4-5): ${hu(rowScore('small', [1, 2, 3, 4, 5]))} pont.`);
    expect(text).toContain(`Nagy sor (2-3-4-5-6): ${hu(rowScore('large', [2, 3, 4, 5, 6]))} pont.`);
    expect(text).toContain(`Póker (öt egyforma): ${hu(rowScore('poker', [4, 4, 4, 4, 4]))} pont.`);
    expect(text).toContain('Esély: mind az öt kocka összege');
    expect(text).toContain(`eléri a ${hu(UPPER_BONUS_AT)}-at, ${hu(UPPER_BONUS)} pont jár az összeghez`);
    // The numbers themselves, as agreed with the scoring spec.
    expect([rowScore('small', [1, 2, 3, 4, 5]), rowScore('large', [2, 3, 4, 5, 6]), rowScore('poker', [1, 1, 1, 1, 1]), UPPER_BONUS_AT, UPPER_BONUS]).toEqual([15, 20, 50, 63, 35]);
  });

  it('prints the scoring numbers from the real scoring helpers', () => {
    render(<DicePokerGame />);
    openRules();
    const text = dialog().textContent ?? '';
    expect(maxSheetTotal()).toBe(315);
    expect(text).toContain(`Egyedül: a pontszámod a lap összege, legfeljebb ${hu(maxSheetTotal())} pont.`);
    for (const level of ['easy', 'medium', 'hard'] as const) {
      expect(text).toContain(`${LEVEL_HU[level]}: a lapod összege, plusz ${hu(WIN_BONUS[level])} pont, ha legyőzöd a gépet.`);
    }
    expect([WIN_BONUS.easy, WIN_BONUS.medium, WIN_BONUS.hard]).toEqual([100, 200, 300]);
    expect(text).toContain(`Egy játék legfeljebb ${hu(MAX_SCORE)} pontot hozhat.`);
    expect(text).toContain('Döntetlenért és vereségért nem jár bónusz');
  });

  it('has a described diagram: a hold, a roll of the rest and the sheet preview, following dental mode', () => {
    const { unmount } = render(<DicePokerGame />);
    openRules();
    const img = within(dialog()).getByRole('img', { name: /Ábra/ });
    expect(img.getAttribute('aria-label')).toContain('Drill 9, Full 21 és Esély 21');
    expect(img.querySelectorAll('[data-testid="die-pip"]')).toHaveLength(DIAGRAM_FIRST.reduce((a, f) => a + f, 0) + DIAGRAM_SECOND.reduce((a, f) => a + f, 0));
    expect(img.querySelectorAll('[data-diagram="first"] [data-held]')).toHaveLength(3);
    expect(img.querySelectorAll('[data-diagram="first"] text')).toHaveLength(3);
    expect(dialog().textContent).toContain('Tartsd meg, amit akarsz');
    unmount();
    applyDental(true, { silent: true });
    render(<DicePokerGame />);
    openRules();
    const tooth = within(dialog()).getByRole('img', { name: /Ábra/ });
    expect(tooth.getAttribute('aria-label')).toContain('fogakkal');
    expect(tooth.querySelectorAll('[data-testid="die-pip-tooth"]')).toHaveLength(DIAGRAM_FIRST.reduce((a, f) => a + f, 0) + DIAGRAM_SECOND.reduce((a, f) => a + f, 0));
    expect(tooth.querySelectorAll('[data-testid="die-pip"]')).toHaveLength(0);
    expect(dialog().textContent).toContain('Tartsd meg a kívánt fogakat');
  });

  it('draws a roll the engine agrees with: held dice keep their faces and the preview scores are real', () => {
    render(<DicePokerGame />);
    openRules();
    const img = within(dialog()).getByRole('img', { name: /Ábra/ });
    const read = (panel: string) => Array.from(img.querySelectorAll(`[data-diagram="${panel}"] [data-die]`)).map((g) => Number(g.getAttribute('data-face')));
    const first = read('first');
    const second = read('second');
    expect(first).toEqual(DIAGRAM_FIRST);
    // The held dice are the same in both panels; rolling the rest never changes them.
    DIAGRAM_HELD.forEach((held, i) => {
      if (held) expect(second[i]).toBe(first[i]);
      expect(img.querySelector(`[data-diagram="first"] [data-die="${i}"]`)?.hasAttribute('data-held')).toBe(held);
    });
    expect(roll(DIAGRAM_FIRST, [...DIAGRAM_HELD], makeRng(5)).filter((_, i) => DIAGRAM_HELD[i])).toEqual(first.filter((_, i) => DIAGRAM_HELD[i]));
    // The preview lists exactly what the dice are worth.
    const rows = Array.from(img.querySelectorAll('[data-diagram="sheet"] [data-row]'));
    expect(rows.map((r) => r.getAttribute('data-row'))).toEqual([...DIAGRAM_ROWS]);
    for (const r of rows) {
      expect(Number(r.getAttribute('data-score'))).toBe(rowScore(r.getAttribute('data-row') as 'three', second as never));
      expect(r.textContent).toContain(`+${r.getAttribute('data-score')}`);
    }
    expect(rows.map((r) => r.getAttribute('data-score'))).toEqual(['9', '21', '21']);
  });

  it('keeps the game when the language changes inside the rules', () => {
    const { container } = render(<DicePokerGame />);
    act(() => key(' '));
    act(() => void fireEvent.click(screen.getByTestId('roll')));
    const before = faces(container);
    act(() => void fireEvent.click(die(container, 0)));
    openRules();
    act(() => applyLang('de'));
    expect(screen.getByRole('heading', { level: 2, name: 'Würfelpoker — Regeln' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'Ziel' })).toBeTruthy();
    expect(screen.getByRole('dialog', { name: /Regeln/ }).textContent).toContain('Eine Runde: Wirf alle fünf Würfel');
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }));
    expect(screen.getByRole('dialog', { name: 'Pausiert' })).toBeTruthy();
    expect(faces(container)).toEqual(before);
    expect(die(container, 0).dataset.held).toBe('true');
  });
});
