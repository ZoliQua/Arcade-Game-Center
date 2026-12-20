import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, formatNumber } from './arcade';
import { DIFFICULTIES } from './logic/grid';
import { HINT_PENALTY, MAX_SCORE, MISTAKE_PENALTY, PAR_MINUTES, sudokuScore } from './logic/scoring';
import { DIAGRAM_DIGIT } from './rules';
import { SudokuGame } from './SudokuGame';
import { EMPTY_CELLS, SOLUTION } from './test/fixture';
import { setCoarsePointer } from './test/touchEnv';
import { cell, key } from './test/ui';

vi.mock('./logic/generator', async () => {
  const f = await import('./test/fixture');
  return { generate: () => ({ puzzle: [...f.PUZZLE], solution: [...f.SOLUTION] }) };
});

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

const [A] = EMPTY_CELLS;
const hu = (n: number) => formatNumber(n, 'hu');
const openRules = () => fireEvent.click(screen.getByRole('button', { name: /Szabályok/ }));
const dialog = () => screen.getByRole('dialog', { name: /szabályok/ });
const headings = () =>
  within(dialog())
    .getAllByRole('heading', { level: 3 })
    .map((h) => h.textContent);
const LEVEL_HU = { easy: 'Könnyű', medium: 'Közepes', hard: 'Nehéz', expert: 'Mester' } as const;

describe('Sudoku rules dialog', () => {
  it('shows a Rules button; opening mid-game pauses and closing leaves it paused', () => {
    const onStatusChange = vi.fn();
    const { container } = render(<SudokuGame onStatusChange={onStatusChange} />);
    expect(screen.getByRole('button', { name: /Szabályok/ })).toBeTruthy();
    act(() => key(' '));
    act(() => void fireEvent.click(cell(container, A!)));
    act(() => key(String(SOLUTION[A!])));
    expect(onStatusChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'running' }));
    openRules();
    expect(screen.getByRole('dialog', { name: 'Szudoku — szabályok' })).toBeTruthy();
    expect(onStatusChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'paused' }));
    fireEvent.click(screen.getByRole('button', { name: 'Bezárás' }));
    expect(screen.getByRole('dialog', { name: 'Szünet' })).toBeTruthy();
    expect(cell(container, A!).dataset.value).toBe(String(SOLUTION[A!]));
  });

  it('keeps R for a new puzzle: the Rules dialog has no R hotkey', () => {
    render(<SudokuGame />);
    expect(screen.getByRole('button', { name: /Szabályok/ }).getAttribute('aria-keyshortcuts')).toBeNull();
    act(() => key('r'));
    expect(screen.queryByRole('dialog', { name: /szabályok/ })).toBeNull();
  });

  it('lists goal, play, rules, scoring, dental in order; mobile only on touch', () => {
    const { unmount } = render(<SudokuGame />);
    openRules();
    expect(headings()).toEqual(['Cél', 'Így játssz', 'Szabályok', 'Pontozás', 'Fogas mód']);
    expect(dialog().textContent).toContain('Kattints egy mezőre, vagy a nyilakkal mozogj');
    unmount();
    setCoarsePointer(true);
    render(<SudokuGame />);
    openRules();
    expect(headings()).toEqual(['Cél', 'Így játssz', 'Szabályok', 'Pontozás', 'Fogas mód', 'Mobilon']);
    const text = dialog().textContent ?? '';
    expect(text).toContain('Koppints egy mezőre, majd egy számra a számbillentyűkön.');
    expect(text).toContain('Jegyzet mód gomb: a számbillentyűk ekkor kis ceruzajegyzetet írnak szám helyett.');
    expect(text).toContain('Teljes képernyő gomb');
  });

  it('lists the rules with the real penalty numbers', () => {
    render(<SudokuGame />);
    openRules();
    const text = dialog().textContent ?? '';
    expect(text).toContain('Minden sor, minden oszlop és minden 3×3-as doboz az 1–9 számok mindegyikét egyszer tartalmazza');
    expect(text).toContain('pontosan egy megoldása van');
    expect(text).toContain('Könnyű: egyetlen jelölt; Közepes: párok, mutató és doboz–sor technika is; Nehéz: hármasok és X-wing; Mester: ezeknél is több kell.');
    expect(text).toContain(`mindegyik ${hu(MISTAKE_PENALTY)} pontba kerül.`);
    expect(text).toContain(`Ha játék közben kapcsolod be, a rácson már ott lévő minden rossz szám ${hu(MISTAKE_PENALTY)} pontba kerül, valahányszor bekapcsolod.`);
    expect(text).toContain(`A segítség egy mezőt helyesen kitölt, és ${hu(HINT_PENALTY)} pontba kerül.`);
  });

  it('prints every scoring number from the real scoring helpers', () => {
    render(<SudokuGame />);
    openRules();
    const text = dialog().textContent ?? '';
    for (const d of DIFFICULTIES) {
      const base = sudokuScore({ difficulty: d, seconds: PAR_MINUTES[d] * 60, mistakes: 0, hints: 0 });
      const min = sudokuScore({ difficulty: d, seconds: 10 ** 9, mistakes: 0, hints: 0 });
      expect(min).toBe(base / 4);
      expect(text).toContain(`${LEVEL_HU[d]}: ${hu(base)} pont ${hu(PAR_MINUTES[d])} percen belül, büntetések előtt sosem kevesebb, mint ${hu(min)}.`);
    }
    expect(text).toContain(`Minden hiba (bekapcsolt hibaellenőrzéssel) ${hu(MISTAKE_PENALTY)} pontba, minden segítség ${hu(HINT_PENALTY)} pontba kerül`);
    expect(text).toContain(`egy feladvány legfeljebb ${hu(MAX_SCORE)} pontot hozhat.`);
    expect(text).toContain('Az idő előtti befejezés 0 pontot ér');
  });

  it('has a described diagram of a row, a column and a box with one missing digit', () => {
    render(<SudokuGame />);
    openRules();
    const img = within(dialog()).getByRole('img', { name: /Ábra/ });
    expect(img.getAttribute('aria-label')).toContain(`ez a szám kerül: ${DIAGRAM_DIGIT}`);
    const at = (kind: string) => Array.from(img.querySelectorAll<SVGElement>(`[data-diagram="${kind}"]`));
    expect(at('missing')).toHaveLength(1);
    // Row 1 + column 1 + box 1 around the empty cell: 21 cells, 20 of them with a digit.
    expect(at('digit')).toHaveLength(20);
    const [m] = at('missing');
    const r = Number(m!.dataset.r);
    const c = Number(m!.dataset.c);
    const digits = (pick: (el: SVGElement) => boolean) => at('digit').filter(pick).map((el) => Number(el.textContent));
    const units = {
      row: digits((el) => Number(el.dataset.r) === r),
      col: digits((el) => Number(el.dataset.c) === c),
      box: digits((el) => Math.floor(Number(el.dataset.r) / 3) === Math.floor(r / 3) && Math.floor(Number(el.dataset.c) / 3) === Math.floor(c / 3)),
    };
    for (const [name, list] of Object.entries(units)) {
      expect(new Set(list).size, `${name} has no repeated digit`).toBe(8);
      expect(list, `${name} lacks the digit`).not.toContain(DIAGRAM_DIGIT);
    }
    expect(dialog().textContent).toContain(`egyedül ez a szám hiányzik: ${DIAGRAM_DIGIT}.`);
    // Not colour alone: the empty cell has a dashed frame and a question mark.
    expect(img.querySelector('rect[stroke-dasharray]')).not.toBeNull();
    expect(img.textContent).toContain('?');
  });

  it('keeps the diagram a flat svg (the kit sizes nested svgs) and adds a pinned molar in dental mode', () => {
    const { unmount } = render(<SudokuGame />);
    openRules();
    expect(within(dialog()).getByRole('img', { name: /Ábra/ }).querySelectorAll('svg')).toHaveLength(0);
    unmount();
    applyDental(true, { silent: true });
    render(<SudokuGame />);
    openRules();
    const tooth = within(dialog()).getByRole('img', { name: /Ábra/ });
    expect(tooth.getAttribute('aria-label')).toContain('zápfog');
    const nested = Array.from(tooth.querySelectorAll<SVGElement>('svg'));
    expect(nested).toHaveLength(1);
    expect(nested[0]!.getAttribute('viewBox')).toBe('0 0 100 100');
    // The kit's `svg { height: auto }` must not resize the molar: its box pins its own size.
    expect(nested[0]!.style.height).toBe(`${nested[0]!.getAttribute('height')}px`);
    expect(nested[0]!.style.maxWidth).toBe('none');
    expect(tooth.querySelectorAll('[data-diagram="molar"]')).toHaveLength(1);
  });

  it('keeps the puzzle when the language changes inside the rules', () => {
    const { container } = render(<SudokuGame />);
    act(() => key(' '));
    act(() => void fireEvent.click(cell(container, A!)));
    act(() => key(String(SOLUTION[A!])));
    openRules();
    act(() => applyLang('de'));
    expect(screen.getByRole('heading', { level: 2, name: 'Sudoku — Regeln' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'Ziel' })).toBeTruthy();
    expect(screen.getByRole('dialog', { name: /Regeln/ }).textContent).toContain('Bleistiftnotizen');
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }));
    expect(screen.getByRole('dialog', { name: 'Pausiert' })).toBeTruthy();
    expect(cell(container, A!).dataset.value).toBe(String(SOLUTION[A!]));
  });
});
